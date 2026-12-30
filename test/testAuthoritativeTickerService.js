/**
 * room별 authoritative ticker가 gravity, AI, snapshot, garbage, 경기 종료를 올바른 순서로 조율하는지 검증한다.
 *
 * 준비: 실제 clock과 Socket.IO 대신 호출을 기록하는 scheduler/socket fake를 주입한다.
 * 실행: 저장된 interval callback을 필요한 횟수만큼 직접 호출해 100ms tick과 500ms gravity를 진행한다.
 * 검증: player별 시간 누적, grounded 유예, AI cadence, snapshot 전송, 중복 방지와 정리 동작을 확인한다.
 *
 * 실제 시간을 기다리지 않기 때문에 테스트가 빠르고, 같은 입력에서 항상 같은 사건 순서를 재현한다.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createAuthoritativeTickerService,
} = require("../dist/server/server/services/authoritativeTickerService.js");
const {
    finishAuthoritativeMatch,
} = require("../dist/server/server/services/authoritativeMatchFinish.js");

/**
 * `setInterval`을 실행하지 않고 callback과 delay만 보관하는 가짜 clock이다.
 * 테스트는 `runTickerCallbacks`로 시간을 명시적으로 전진시킨다.
 */
function createFakeScheduler() {
    let nextId = 1;
    const intervals = new Map();
    const clearedIds = [];

    return {
        intervals,
        clearedIds,
        setInterval(callback, delayMs) {
            const id = nextId;
            nextId += 1;
            intervals.set(id, { callback, delayMs });
            return id;
        },
        clearInterval(id) {
            clearedIds.push(id);
            intervals.delete(id);
        },
    };
}

/**
 * 네트워크 전송 대신 roomId·eventName·payload를 배열에 기록한다.
 * 따라서 "무엇을 누구에게 몇 번 보냈는가"를 socket 연결 없이 검증할 수 있다.
 */
function createFakeSocketServer() {
    return {
        roomEvents: [],
        to(roomId) {
            return {
                emit: (eventName, payload) => {
                    this.roomEvents.push({ roomId, eventName, payload });
                },
            };
        },
    };
}

async function runTickerCallbacks(scheduler, count) {
    for (let index = 0; index < count; index += 1) {
        const interval = [...scheduler.intervals.values()][0];
        await interval.callback();
    }
}

test("startRoomTicker는 room마다 100ms ticker를 하나만 시작한다", () => {
    const scheduler = createFakeScheduler();
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
    });
    const socketServer = createFakeSocketServer();

    const firstResult = tickerService.startRoomTicker("room-1", socketServer);
    const secondResult = tickerService.startRoomTicker("room-1", socketServer);

    assert.equal(firstResult.ok, true);
    assert.equal(firstResult.started, true);
    assert.equal(secondResult.ok, true);
    assert.equal(secondResult.started, false);
    assert.equal(scheduler.intervals.size, 1);
    assert.equal([...scheduler.intervals.values()][0].delayMs, 100);
    assert.equal(tickerService.hasRoomTicker("room-1"), true);
});

test("참가 대기와 3초 countdown 동안 gravity와 AI가 멈추고 시작 후 새 주기를 센다", async () => {
    const scheduler = createFakeScheduler();
    const server = createFakeSocketServer();
    let now = 1000;
    const match = {
        startsAt: null,
        players: [{ playerId: "human", playerType: "human" }, { playerId: "ai", playerType: "heuristic_ai" }],
    };
    const calls = [];
    const ticker = createAuthoritativeTickerService({
        now: () => now,
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        getMatchState: () => ({ ok: true, match }),
        loadGameCore: async () => ({}),
        applyGravityStepToMatchPlayerState() { calls.push("gravity"); return { ok: false }; },
        pveAiPlayerService: {
            async processAiStep() { calls.push("ai"); return { ok: false }; },
        },
    });
    ticker.startRoomTicker("room", server);
    await runTickerCallbacks(scheduler, 40);
    assert.deepEqual(calls, []);
    match.startsAt = 4000;
    now = 3999;
    await ticker.tickRoom("room", server, 10000);
    assert.deepEqual(calls, []);
    now = 4000;
    await ticker.tickRoom("room", server, 10000);
    assert.deepEqual(calls, []);
    await runTickerCallbacks(scheduler, 4);
    assert.deepEqual(calls, ["ai", "ai", "ai", "ai"]);
    await runTickerCallbacks(scheduler, 1);
    assert.equal(calls.filter(call => call === "gravity").length, 1);
    ticker.stopRoomTicker("room");
    match.startsAt = 9000;
    ticker.startRoomTicker("room", server);
    await runTickerCallbacks(scheduler, 5);
    assert.equal(calls.filter(call => call === "gravity").length, 1);
    ticker.stopAllRoomTickers();
});

test("취소한 이전 ticker의 늦은 callback은 재시작한 match를 진행시키지 않는다", async () => {
    const scheduler = createFakeScheduler();
    const server = createFakeSocketServer();
    let releaseCore;
    const pendingCore = new Promise(resolve => { releaseCore = resolve; });
    let calls = 0;
    let match = { players: [{ playerId: "human", playerType: "human" }] };
    const ticker = createAuthoritativeTickerService({
        now: () => 0,
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        getMatchState: () => ({ ok: true, match }),
        loadGameCore: () => pendingCore,
        applyGravityStepToMatchPlayerState() { calls++; return { ok: false }; },
    });
    ticker.startRoomTicker("room", server);
    const oldTick = ticker.tickRoom("room", server, 500);
    await Promise.resolve();
    ticker.stopRoomTicker("room");
    match = { ...match, startsAt: 3000 };
    ticker.startRoomTicker("room", server);
    releaseCore({});
    await oldTick;
    await ticker.tickRoom("room", server, 500);
    assert.equal(calls, 0);
    assert.deepEqual(server.roomEvents, []);
    ticker.stopAllRoomTickers();
});

test("ticker callback은 500ms 누적 후 player별 gravity step과 authoritative full snapshot을 처리한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const calls = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-1",
                players: [
                    { playerId: "p1" },
                    { playerId: "p2" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId, gameCore) {
            calls.push({ roomId, playerId, gameCore });
            return {
                ok: true,
                gravityResult: { kind: "move" },
                placementResult: null,
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-1", socketServer);
    await runTickerCallbacks(scheduler, 4);

    assert.deepEqual(calls, []);
    assert.deepEqual(socketServer.roomEvents, []);

    await runTickerCallbacks(scheduler, 1);

    assert.deepEqual(calls.map(call => call.playerId), ["p1", "p2"]);
    assert.deepEqual(socketServer.roomEvents.map(event => ({
        roomId: event.roomId,
        eventName: event.eventName,
        playerId: event.payload.playerId,
        snapshot: event.payload.snapshot,
    })), [
        {
            roomId: "room-1",
            eventName: "game:authoritative:snapshot",
            playerId: "p1",
            snapshot: {
                board: [["p1"]],
                activePiece: null,
                pieceQueue: [],
                holdPieceType: null,
                holdUsedThisDrop: false,
                score: 0,
                lines: 0,
                phase: "playing",
                combo: -1,
                backToBack: false,
                tick: 1,
                pieceIndex: 1,
            },
        },
        {
            roomId: "room-1",
            eventName: "game:authoritative:snapshot",
            playerId: "p2",
            snapshot: {
                board: [["p2"]],
                activePiece: null,
                pieceQueue: [],
                holdPieceType: null,
                holdUsedThisDrop: false,
                score: 0,
                lines: 0,
                phase: "playing",
                combo: -1,
                backToBack: false,
                tick: 1,
                pieceIndex: 1,
            },
        },
    ]);

    await runTickerCallbacks(scheduler, 5);

    assert.deepEqual(calls.map(call => call.playerId), ["p1", "p2", "p1", "p2"]);
    assert.equal(socketServer.roomEvents.length, 4);
});

test("player gravity reset은 해당 player만 새 500ms를 시작하게 한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const gravityCalls = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-player-timing",
                players: [
                    { playerId: "p1" },
                    { playerId: "p2" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            gravityCalls.push(playerId);
            return {
                ok: true,
                gravityResult: { kind: "move" },
            };
        },
        getAuthoritativePlayerSnapshotDto() {
            return {
                ok: true,
                snapshot: {
                    phase: "playing",
                    pieceIndex: 1,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-player-timing", socketServer);
    await tickerService.tickRoom("room-player-timing", socketServer, 400);
    tickerService.resetPlayerGravity("room-player-timing", "p1");
    await tickerService.tickRoom("room-player-timing", socketServer, 100);

    assert.deepEqual(gravityCalls, ["p2"]);

    await tickerService.tickRoom("room-player-timing", socketServer, 400);

    assert.deepEqual(gravityCalls, ["p2", "p1"]);
});

test("line clear reset은 presentation 350ms 뒤에 새 500ms gravity interval을 보장한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const gravityCalls = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-line-clear-timing",
                players: [{ playerId: "p1" }],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            gravityCalls.push(playerId);
            return {
                ok: true,
                gravityResult: { kind: "move" },
            };
        },
        getAuthoritativePlayerSnapshotDto() {
            return {
                ok: true,
                snapshot: {
                    phase: "playing",
                    pieceIndex: 2,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-line-clear-timing", socketServer);
    tickerService.resetPlayerGravity("room-line-clear-timing", "p1", {
        lineClear: true,
    });

    await tickerService.tickRoom("room-line-clear-timing", socketServer, 849);
    assert.deepEqual(gravityCalls, []);

    await tickerService.tickRoom("room-line-clear-timing", socketServer, 1);
    assert.deepEqual(gravityCalls, ["p1"]);
});

test("ticker는 grounded 표시를 생략하고 core의 만료 lock 결과를 한 번 전달한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const gravityOptions = [];
    const player = {
        playerId: "p1",
        authoritativeState: {
            pieceIndex: 7,
        },
    };
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-grounded-grace",
                players: [player],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId, gameCore, options) {
            gravityOptions.push(options);
            if (gravityOptions.length === 1) {
                return {
                    ok: true,
                    gravityResult: { kind: "grounded" },
                };
            }

            player.authoritativeState.pieceIndex += 1;
            return {
                ok: true,
                gravityResult: { kind: "lock" },
                placementResult: {
                    linesCleared: 0,
                    attackLines: 0,
                    gameOver: false,
                },
            };
        },
        getAuthoritativePlayerSnapshotDto() {
            return {
                ok: true,
                snapshot: {
                    phase: "playing",
                    pieceIndex: player.authoritativeState.pieceIndex,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-grounded-grace", socketServer);
    await tickerService.tickRoom("room-grounded-grace", socketServer, 500);

    assert.deepEqual(gravityOptions, [{ gravityDue: true }]);
    assert.equal(player.authoritativeState.pieceIndex, 7);
    assert.equal(socketServer.roomEvents.length, 0);

    await tickerService.tickRoom("room-grounded-grace", socketServer, 500);

    assert.deepEqual(gravityOptions, [
        { gravityDue: true },
        { gravityDue: true },
    ]);
    assert.equal(player.authoritativeState.pieceIndex, 8);
    assert.equal(socketServer.roomEvents.length, 1);
});

test("ticker는 접지 기록을 소유하지 않고 core의 gravity 결과를 전달한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const lockOptions = [];
    const gravityKinds = ["grounded", "move", "grounded", "lock"];
    const player = {
        playerId: "p1",
        authoritativeState: {
            pieceIndex: 4,
        },
    };
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-grounded-release",
                players: [player],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId, gameCore, options) {
            lockOptions.push(options.gravityDue);
            const kind = gravityKinds.shift();
            if (kind === "lock") player.authoritativeState.pieceIndex += 1;
            return {
                ok: true,
                gravityResult: { kind },
                ...(kind === "lock"
                    ? {
                        placementResult: {
                            linesCleared: 0,
                            attackLines: 0,
                            gameOver: false,
                        },
                    }
                    : {}),
            };
        },
        getAuthoritativePlayerSnapshotDto() {
            return {
                ok: true,
                snapshot: {
                    phase: "playing",
                    pieceIndex: player.authoritativeState.pieceIndex,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-grounded-release", socketServer);
    for (let index = 0; index < 4; index += 1) {
        await tickerService.tickRoom("room-grounded-release", socketServer, 500);
    }

    assert.deepEqual(lockOptions, [true, true, true, true]);
    assert.equal(player.authoritativeState.pieceIndex, 5);
});

test("한 player gravity reject는 다른 player gravity와 snapshot을 막지 않는다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const gravityCalls = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-player-error",
                players: [
                    { playerId: "p1" },
                    { playerId: "p2" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            gravityCalls.push(playerId);
            if (playerId === "p1") {
                throw new Error("expected player failure");
            }

            return {
                ok: true,
                gravityResult: { kind: "move" },
                placementResult: null,
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-player-error", socketServer);

    await assert.doesNotReject(() => {
        return tickerService.tickRoom("room-player-error", socketServer, 500);
    });

    assert.deepEqual(gravityCalls, ["p1", "p2"]);
    assert.deepEqual(socketServer.roomEvents.map(event => event.payload.playerId), ["p2"]);
    assert.equal(tickerService.hasRoomTicker("room-player-error"), true);
});

test("ticker catch-up은 elapsedMs가 커도 callback당 gravity step을 최대 1회만 처리한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const calls = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-1",
                players: [
                    { playerId: "p1" },
                    { playerId: "p2" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            calls.push({ roomId, playerId });
            return {
                ok: true,
                gravityResult: { kind: "move" },
                placementResult: null,
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                    pendingGarbageLines: 0,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-1", socketServer);
    await tickerService.tickRoom("room-1", socketServer, 1500);

    assert.deepEqual(calls.map(call => call.playerId), ["p1", "p2"]);
    assert.equal(socketServer.roomEvents.length, 2);

    await tickerService.tickRoom("room-1", socketServer, 0);

    assert.deepEqual(calls.map(call => call.playerId), ["p1", "p2", "p1", "p2"]);
    assert.equal(socketServer.roomEvents.length, 4);
});

test("AI action cadence는 human gravity와 분리되고 성공 action마다 snapshot을 보낸다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const gravityCalls = [];
    const aiCalls = [];
    let lastAiAction = null;
    const aiResults = [
        { ok: true, skipped: true, reason: "AI_PLAN_CREATED" },
        { ok: true, skipped: false, stateChanged: true, action: "move_left" },
        { ok: true, skipped: false, stateChanged: true, action: "rotate" },
        {
            ok: true,
            skipped: false,
            stateChanged: true,
            action: "hard_drop",
            placementResult: { attackLines: 0, gameOver: false },
        },
        { ok: true, skipped: true, reason: "AI_PLAN_CREATED" },
    ];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-ai-cadence",
                players: [
                    { playerId: "human", playerType: "human" },
                    { playerId: "ai", playerType: "heuristic_ai" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            gravityCalls.push({ roomId, playerId });
            return { ok: true, gravityResult: { kind: "move" } };
        },
        pveAiPlayerService: {
            async processAiStep(roomId, playerId) {
                const result = aiResults[aiCalls.length];
                aiCalls.push({ roomId, playerId });
                lastAiAction = result.action ?? lastAiAction;
                return result;
            },
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: playerId === "ai" ? { action: lastAiAction } : null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: aiCalls.length,
                    pieceIndex: 1,
                    pendingGarbageLines: 0,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-ai-cadence", socketServer);
    await runTickerCallbacks(scheduler, 4);

    assert.equal(aiCalls.length, 4);
    assert.equal(gravityCalls.length, 0);
    const aiSnapshots = socketServer.roomEvents.filter(event => {
        return event.eventName === "game:authoritative:snapshot"
            && event.payload.playerId === "ai";
    });
    assert.deepEqual(
        aiSnapshots.map(event => event.payload.snapshot.activePiece.action),
        ["move_left", "rotate", "hard_drop"],
    );

    await runTickerCallbacks(scheduler, 1);

    assert.equal(aiCalls.length, 5);
    assert.deepEqual(gravityCalls, [
        { roomId: "room-ai-cadence", playerId: "human" },
    ]);
});

test("AI catch-up은 elapsedMs가 커도 callback당 action을 최대 1개만 실행한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    let aiCallCount = 0;
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-ai-catch-up",
                players: [{ playerId: "ai", playerType: "heuristic_ai" }],
            },
        }),
        pveAiPlayerService: {
            async processAiStep() {
                aiCallCount += 1;
                return {
                    ok: true,
                    skipped: false,
                    stateChanged: true,
                    action: "move_left",
                };
            },
        },
        getAuthoritativePlayerSnapshotDto: () => ({
            ok: true,
            snapshot: { phase: "playing", pieceIndex: 1 },
        }),
    });

    tickerService.startRoomTicker("room-ai-catch-up", socketServer);
    await tickerService.tickRoom("room-ai-catch-up", socketServer, 1500);

    assert.equal(aiCallCount, 1);
    assert.equal(socketServer.roomEvents.length, 1);

    await tickerService.tickRoom("room-ai-catch-up", socketServer, 0);

    assert.equal(aiCallCount, 2);
    assert.equal(socketServer.roomEvents.length, 2);
});

test("isProcessing 중복 callback은 같은 AI action을 두 번 실행하지 않는다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    let aiCallCount = 0;
    let resolveStep;
    let resolveStepStarted;
    const stepPromise = new Promise(resolve => {
        resolveStep = resolve;
    });
    const stepStartedPromise = new Promise(resolve => {
        resolveStepStarted = resolve;
    });
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-ai-processing",
                players: [{ playerId: "ai", playerType: "heuristic_ai" }],
            },
        }),
        pveAiPlayerService: {
            processAiStep() {
                aiCallCount += 1;
                resolveStepStarted();
                return stepPromise;
            },
        },
        getAuthoritativePlayerSnapshotDto: () => ({
            ok: true,
            snapshot: { phase: "playing", pieceIndex: 1 },
        }),
    });

    tickerService.startRoomTicker("room-ai-processing", socketServer);
    const firstTick = tickerService.tickRoom("room-ai-processing", socketServer, 100);
    await stepStartedPromise;
    const duplicateTick = tickerService.tickRoom("room-ai-processing", socketServer, 100);
    await duplicateTick;

    assert.equal(aiCallCount, 1);

    resolveStep({
        ok: true,
        skipped: false,
        stateChanged: true,
        action: "move_left",
    });
    await firstTick;

    assert.equal(aiCallCount, 1);
    assert.equal(socketServer.roomEvents.length, 1);
});

test("AI hard_drop은 기존 attack과 line clear presentation 경로를 유지한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const appendedGarbage = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        createGarbageHoleCol: () => 5,
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-ai-lock",
                gameId: "00000000-0000-4000-8000-000000000003",
                players: [
                    { playerId: "human", playerType: "human" },
                    { playerId: "ai", playerType: "heuristic_ai" },
                ],
            },
        }),
        pveAiPlayerService: {
            async processAiStep() {
                return {
                    ok: true,
                    skipped: false,
                    stateChanged: true,
                    action: "hard_drop",
                    placementResult: { attackLines: 2, gameOver: false, pieceIndex: 4,
                        linesCleared: 2, isTSpin: false, tSpinType: "none", combo: 0, backToBack: false,
                        canceledGarbageLines: 0, appliedGarbageLines: 0 },
                    presentationEffect: {
                        id: "ai:4:line_clear",
                        type: "line_clear",
                        pieceIndex: 4,
                        rows: [19],
                        boardBeforeClear: [["square"]],
                    },
                };
            },
        },
        appendPendingGarbageToOpponent(roomId, fromPlayerId, garbage) {
            appendedGarbage.push({ roomId, fromPlayerId, garbage });
            return { ok: true, targetPlayerId: "human", garbage };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    phase: "playing",
                    pieceIndex: playerId === "ai" ? 5 : 1,
                    pendingGarbageLines: playerId === "human" ? 2 : 0,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-ai-lock", socketServer);
    await tickerService.tickRoom("room-ai-lock", socketServer, 100);

    assert.deepEqual(appendedGarbage, [
        {
            roomId: "room-ai-lock",
            fromPlayerId: "ai",
            garbage: { lines: 2, holeCol: 5 },
        },
    ]);
    const aiSnapshot = socketServer.roomEvents.find(event => {
        return event.payload.playerId === "ai";
    });
    const humanSnapshot = socketServer.roomEvents.find(event => {
        return event.payload.playerId === "human";
    });
    assert.equal(aiSnapshot.payload.combatEffect.sentLines, 2);
    assert.equal(aiSnapshot.payload.combatEffect.targetPlayerId, "human");
    assert.equal(aiSnapshot.payload.combatEffect.pieceIndex, 4);
    assert.equal(Object.hasOwn(humanSnapshot.payload, "combatEffect"), false);
    assert.equal(aiSnapshot.payload.presentationEffect.id, "ai:4:line_clear");
    assert.deepEqual(aiSnapshot.payload.presentationEffect.rows, [19]);
    assert.equal(humanSnapshot.payload.snapshot.pendingGarbageLines, 2);
    assert.equal(Object.hasOwn(humanSnapshot.payload, "presentationEffect"), false);
});

test("ticker callback은 server lock attackLines를 상대 pending garbage로 추가하고 snapshot scalar를 emit한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const appendedGarbage = [];
    const processingOrder = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        createGarbageHoleCol: () => 6,
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-1",
                gameId: "00000000-0000-4000-8000-000000000003",
                players: [
                    { playerId: "p1" },
                    { playerId: "p2" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            processingOrder.push(`apply:${playerId}`);
            return {
                ok: true,
                gravityResult: { kind: "lock" },
                placementResult: {
                    attackLines: playerId === "p1" ? 2 : 0,
                    gameOver: false,
                    pieceIndex: 3, linesCleared: playerId === "p1" ? 2 : 0,
                    isTSpin: false, tSpinType: "none", combo: 0, backToBack: false,
                    canceledGarbageLines: 0, appliedGarbageLines: playerId === "p2" ? 2 : 0,
                },
                presentationEffect: playerId === "p1"
                    ? {
                        id: "p1:3:line_clear",
                        type: "line_clear",
                        pieceIndex: 3,
                        rows: [19],
                        boardBeforeClear: [["bar"]],
                    }
                    : undefined,
            };
        },
        appendPendingGarbageToOpponent(roomId, fromPlayerId, garbage) {
            processingOrder.push(`garbage:${fromPlayerId}`);
            appendedGarbage.push({ roomId, fromPlayerId, garbage });
            return {
                ok: true,
                targetPlayerId: "p2",
                garbage,
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            processingOrder.push(`snapshot:${playerId}`);
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                    pendingGarbageLines: playerId === "p2" ? 2 : 0,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-1", socketServer);
    await runTickerCallbacks(scheduler, 5);

    const combatEvents = socketServer.roomEvents.filter(event => event.payload.combatEffect);
    assert.equal(combatEvents[0].payload.combatEffect.sentLines, 2);
    assert.equal(combatEvents[0].payload.combatEffect.targetPlayerId, "p2");
    assert.equal(combatEvents[1].payload.combatEffect.appliedLines, 2);
    assert.equal(combatEvents[1].payload.combatEffect.linesCleared, 0);
    assert.equal(combatEvents[1].payload.presentationEffect, undefined);
    assert.deepEqual(appendedGarbage, [
        {
            roomId: "room-1",
            fromPlayerId: "p1",
            garbage: { lines: 2, holeCol: 6 },
        },
    ]);
    assert.deepEqual(processingOrder, [
        "apply:p1",
        "garbage:p1",
        "snapshot:p1",
        "snapshot:p2",
        "apply:p2",
        "snapshot:p2",
    ]);
    const garbageEvent = socketServer.roomEvents.find(event => {
        return event.eventName === "game:garbage:append";
    });
    const p2SnapshotEvent = socketServer.roomEvents.find(event => {
        return event.eventName === "game:authoritative:snapshot"
            && event.payload.playerId === "p2";
    });
    const p1SnapshotEvent = socketServer.roomEvents.find(event => {
        return event.eventName === "game:authoritative:snapshot"
            && event.payload.playerId === "p1";
    });

    assert.equal(garbageEvent, undefined);
    assert.equal(p1SnapshotEvent.payload.presentationEffect.id, "p1:3:line_clear");
    assert.deepEqual(p1SnapshotEvent.payload.presentationEffect.rows, [19]);
    assert.equal(p2SnapshotEvent.payload.snapshot.pendingGarbageLines, 2);
    assert.equal(Object.hasOwn(p2SnapshotEvent.payload.snapshot, "pendingGarbageQueue"), false);
    assert.equal(Object.hasOwn(p2SnapshotEvent.payload, "presentationEffect"), false);
});

test("ticker callback은 마지막 player attack도 target snapshot을 즉시 emit한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    let p1PendingGarbageLines = 0;
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        createGarbageHoleCol: () => 4,
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-1",
                players: [
                    { playerId: "p1" },
                    { playerId: "p2" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            return {
                ok: true,
                gravityResult: { kind: "lock" },
                placementResult: {
                    attackLines: playerId === "p2" ? 3 : 0,
                    gameOver: false,
                },
            };
        },
        appendPendingGarbageToOpponent(roomId, fromPlayerId, garbage) {
            p1PendingGarbageLines += garbage.lines;
            return {
                ok: true,
                targetPlayerId: "p1",
                garbage,
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                    pendingGarbageLines: playerId === "p1" ? p1PendingGarbageLines : 0,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-1", socketServer);
    await runTickerCallbacks(scheduler, 5);

    const p1SnapshotEvents = socketServer.roomEvents.filter(event => {
        return event.eventName === "game:authoritative:snapshot"
            && event.payload.playerId === "p1";
    });
    const garbageEvent = socketServer.roomEvents.find(event => {
        return event.eventName === "game:garbage:append";
    });

    assert.equal(garbageEvent, undefined);
    assert.equal(p1SnapshotEvents.length, 2);
    assert.equal(p1SnapshotEvents[0].payload.snapshot.pendingGarbageLines, 0);
    assert.equal(p1SnapshotEvents[1].payload.snapshot.pendingGarbageLines, 3);
    assert.equal(Object.hasOwn(p1SnapshotEvents[1].payload.snapshot, "pendingGarbageQueue"), false);
});

test("ticker callback은 block-out reason으로 match finish를 emit하고 ticker를 정리한다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const finishedGames = [];
    const savedLogs = [];
    const deletedRoomIds = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-1",
                gameId: "11111111-1111-4111-8111-111111111111",
                createdAt: 1000,
                players: [
                    {
                        playerId: "p1",
                        playerType: "human",
                        expectedPlacementEventCount: 1,
                        placedPieces: 1,
                        sentLines: 0,
                        authoritativeState: { score: 0, lines: 0 },
                    },
                    {
                        playerId: "p2",
                        playerType: "human",
                        expectedPlacementEventCount: 0,
                        placedPieces: 1,
                        sentLines: 0,
                        authoritativeState: { score: 0, lines: 0 },
                    },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            return {
                ok: true,
                gravityResult: { kind: "lock" },
                placementResult: {
                    attackLines: 0,
                    gameOver: playerId === "p1",
                    gameOverReason: playerId === "p1" ? "block_out" : undefined,
                },
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: playerId === "p1" ? "gameOver" : "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                },
            };
        },
        finishGame(roomId, loserPlayerId, reason) {
            finishedGames.push({ roomId, loserPlayerId, reason });
            return {
                ok: true,
                room: { roomId, status: "finished" },
                winnerPlayerId: "p2",
                loserPlayerId,
                finishReason: reason,
            };
        },
        saveGameEventLog(log) {
            savedLogs.push(log);
            return Promise.resolve({
                ok: true,
                log,
                reason: null,
            });
        },
        deleteMatch(roomId) {
            deletedRoomIds.push(roomId);
            return {
                ok: true,
                match: null,
                reason: null,
            };
        },
    });

    tickerService.startRoomTicker("room-1", socketServer);
    const intervalId = [...scheduler.intervals.keys()][0];
    await runTickerCallbacks(scheduler, 5);

    assert.deepEqual(finishedGames, [
        { roomId: "room-1", loserPlayerId: "p1", reason: "block_out" },
    ]);
    assert.deepEqual(deletedRoomIds, ["room-1"]);
    assert.deepEqual(scheduler.clearedIds, [intervalId]);
    assert.equal(tickerService.hasRoomTicker("room-1"), false);
    const finishEvent = socketServer.roomEvents.findLast(event => {
        return event.eventName === "match:finish";
    });
    const { summary, ...finishPayload } = finishEvent.payload;
    assert.deepEqual(finishPayload, {
        room: { roomId: "room-1", status: "finished" },
        winnerPlayerId: "p2",
        loserPlayerId: "p1",
        reason: "block_out",
    });
    assert.deepEqual(summary.players.map(player => player.playerId), ["p1", "p2"]);
    assert.deepEqual(savedLogs.map(log => ({
        eventType: log.eventType,
        gameId: log.gameId,
        roomId: log.roomId,
        mode: log.mode,
        winnerPlayerId: log.winnerPlayerId,
        loserPlayerId: log.loserPlayerId,
        reason: log.reason,
        finishType: log.finishType,
    })), [
        {
            eventType: "game_over",
            gameId: "11111111-1111-4111-8111-111111111111",
            roomId: "room-1",
            mode: "multi",
            winnerPlayerId: "p2",
            loserPlayerId: "p1",
            reason: "block_out",
            finishType: "normal",
        },
    ]);
    assert.equal(typeof savedLogs[0].endedAt, "number");
});

test("같은 callback의 복수 gameOver 결과도 match finish와 log를 한 번만 만든다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const finishedPlayers = [];
    const deletedRoomIds = [];
    const savedLogs = [];
    let roomStatus = "playing";
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-double-game-over",
                gameId: "22222222-2222-4222-8222-222222222222",
                createdAt: 1000,
                players: [
                    {
                        playerId: "p1",
                        playerType: "human",
                        expectedPlacementEventCount: 1,
                        placedPieces: 1,
                        sentLines: 0,
                        authoritativeState: { score: 0, lines: 0 },
                    },
                    {
                        playerId: "p2",
                        playerType: "human",
                        expectedPlacementEventCount: 0,
                        placedPieces: 1,
                        sentLines: 0,
                        authoritativeState: { score: 0, lines: 0 },
                    },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState() {
            return {
                ok: true,
                gravityResult: { kind: "lock" },
                placementResult: {
                    attackLines: 0,
                    gameOver: true,
                },
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "gameOver",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                },
            };
        },
        finishGame(roomId, loserPlayerId, reason) {
            if (roomStatus !== "playing") {
                return {
                    ok: false,
                    room: null,
                    reason: "GAME_NOT_PLAYING",
                    winnerPlayerId: null,
                    loserPlayerId,
                    finishReason: reason,
                };
            }

            roomStatus = "finished";
            finishedPlayers.push(loserPlayerId);
            return {
                ok: true,
                room: { roomId, status: roomStatus },
                winnerPlayerId: loserPlayerId === "p1" ? "p2" : "p1",
                loserPlayerId,
                finishReason: reason,
            };
        },
        deleteMatch(roomId) {
            deletedRoomIds.push(roomId);
            return { ok: true, match: null, reason: null };
        },
        saveGameEventLog(log) {
            savedLogs.push(log);
            return Promise.resolve({ ok: true, log, reason: null });
        },
    });

    tickerService.startRoomTicker("room-double-game-over", socketServer);
    await tickerService.tickRoom("room-double-game-over", socketServer, 500);

    const finishEvents = socketServer.roomEvents.filter(event => {
        return event.eventName === "match:finish";
    });
    assert.deepEqual(finishedPlayers, ["p1"]);
    assert.deepEqual(deletedRoomIds, ["room-double-game-over"]);
    assert.equal(finishEvents.length, 1);
    assert.equal(savedLogs.length, 1);
    assert.equal(tickerService.hasRoomTicker("room-double-game-over"), false);
});

test("finishAuthoritativeMatch는 이미 처리된 finish의 emit과 log를 중복하지 않는다", async () => {
    let finishCallCount = 0;
    const stoppedRoomIds = [];
    const finishEvents = [];
    const savedLogs = [];
    const deletedRoomIds = [];
    let matchState = {
        roomId: "room-1",
        gameId: "33333333-3333-4333-8333-333333333333",
        mode: "pve",
        aiDifficulty: "normal",
        aiPolicy: "placement_v4",
        aiPolicyRuntime: {
            policyUsed: "heuristic",
            fallbackCount: 2,
            lastFallbackReason: "MODEL_SHA_MISMATCH",
            modelSha256: "ff64b0d3e4cd9eb6c6d7920f2cbe961f1d70e4c90ccc69a5d9ab8bcd410cb33d",
        },
        createdAt: 1000,
        players: [
            {
                playerId: "p1",
                playerType: "human",
                expectedPlacementEventCount: 1,
                placedPieces: 1,
                sentLines: 0,
                authoritativeState: { score: 0, lines: 0 },
            },
            {
                playerId: "p2",
                playerType: "ai",
                expectedPlacementEventCount: 2,
                placedPieces: 1,
                sentLines: 0,
                authoritativeState: { score: 0, lines: 0 },
            },
        ],
    };

    const finishGame = (roomId, loserPlayerId, reason) => {
        finishCallCount += 1;
        if (finishCallCount > 1) {
            return {
                ok: false,
                room: null,
                reason: "GAME_NOT_PLAYING",
                winnerPlayerId: null,
                loserPlayerId,
                finishReason: reason,
            };
        }

        return {
            ok: true,
            room: { roomId, status: "finished" },
            winnerPlayerId: "p2",
            loserPlayerId,
            finishReason: reason,
        };
    };

    const firstResult = await finishAuthoritativeMatch({
        roomId: "room-1",
        loserPlayerId: "p1",
        finishGame,
        stopRoomTicker(roomId) {
            stoppedRoomIds.push(roomId);
        },
        emitMatchFinish(payload) {
            finishEvents.push(payload);
        },
        saveGameEventLog(log) {
            savedLogs.push(log);
            return Promise.resolve({ ok: true, log, reason: null });
        },
        getMatchState() {
            return matchState
                ? { ok: true, match: matchState, reason: null }
                : { ok: false, match: null, reason: "MATCH_NOT_FOUND" };
        },
        deleteMatch(roomId) {
            deletedRoomIds.push(roomId);
            matchState = null;
            return { ok: true, match: null, reason: null };
        },
    });
    const secondResult = await finishAuthoritativeMatch({
        roomId: "room-1",
        loserPlayerId: "p1",
        finishGame,
        stopRoomTicker(roomId) {
            stoppedRoomIds.push(roomId);
        },
        emitMatchFinish(payload) {
            finishEvents.push(payload);
        },
        saveGameEventLog(log) {
            savedLogs.push(log);
            return Promise.resolve({ ok: true, log, reason: null });
        },
        getMatchState() {
            return matchState
                ? { ok: true, match: matchState, reason: null }
                : { ok: false, match: null, reason: "MATCH_NOT_FOUND" };
        },
        deleteMatch(roomId) {
            deletedRoomIds.push(roomId);
            matchState = null;
            return { ok: true, match: null, reason: null };
        },
    });

    assert.equal(firstResult.ok, true);
    assert.equal(firstResult.finished, true);
    assert.deepEqual(secondResult, {
        ok: true,
        finished: false,
        reason: "ALREADY_FINISHED",
    });
    assert.deepEqual(stoppedRoomIds, ["room-1"]);
    assert.equal(finishEvents.length, 1);
    assert.equal(savedLogs.length, 1);
    assert.deepEqual(deletedRoomIds, ["room-1"]);
    assert.equal(savedLogs[0].eventType, "game_over");
    assert.equal(savedLogs[0].gameId, "33333333-3333-4333-8333-333333333333");
    assert.equal(savedLogs[0].aiPolicyRequested, "placement_v4");
    assert.equal(savedLogs[0].aiPolicyLastUsed, "heuristic");
    assert.equal(savedLogs[0].aiPolicyFallbackCount, 2);
    assert.equal(savedLogs[0].aiPolicyLastFallbackReason, "MODEL_SHA_MISMATCH");
    assert.equal(
        savedLogs[0].aiModelSha256,
        "ff64b0d3e4cd9eb6c6d7920f2cbe961f1d70e4c90ccc69a5d9ab8bcd410cb33d",
    );
});

test("stopRoomTicker 후 다시 start하면 gravity accumulator가 초기화된다", async () => {
    const scheduler = createFakeScheduler();
    const socketServer = createFakeSocketServer();
    const calls = [];
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
        loadGameCore: async () => ({ core: true }),
        getMatchState: () => ({
            ok: true,
            match: {
                roomId: "room-1",
                players: [
                    { playerId: "p1" },
                ],
            },
        }),
        applyGravityStepToMatchPlayerState(roomId, playerId) {
            calls.push({ roomId, playerId });
            return {
                ok: true,
                gravityResult: { kind: "move" },
                placementResult: null,
            };
        },
        getAuthoritativePlayerSnapshotDto(roomId, playerId) {
            return {
                ok: true,
                snapshot: {
                    board: [[playerId]],
                    activePiece: null,
                    pieceQueue: [],
                    holdPieceType: null,
                    holdUsedThisDrop: false,
                    score: 0,
                    lines: 0,
                    phase: "playing",
                    combo: -1,
                    backToBack: false,
                    tick: 1,
                    pieceIndex: 1,
                },
            };
        },
    });

    tickerService.startRoomTicker("room-1", socketServer);
    await runTickerCallbacks(scheduler, 4);
    tickerService.stopRoomTicker("room-1");
    tickerService.startRoomTicker("room-1", socketServer);
    await runTickerCallbacks(scheduler, 1);

    assert.deepEqual(calls, []);
    assert.deepEqual(socketServer.roomEvents, []);

    await runTickerCallbacks(scheduler, 4);

    assert.deepEqual(calls, [{ roomId: "room-1", playerId: "p1" }]);
    assert.equal(socketServer.roomEvents.length, 1);
});

test("stopRoomTicker는 여러 번 호출해도 안전하게 interval을 정리한다", () => {
    const scheduler = createFakeScheduler();
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
    });
    const socketServer = createFakeSocketServer();

    tickerService.startRoomTicker("room-1", socketServer);
    const intervalId = [...scheduler.intervals.keys()][0];
    const firstStop = tickerService.stopRoomTicker("room-1");
    const secondStop = tickerService.stopRoomTicker("room-1");

    assert.deepEqual(firstStop, { ok: true, stopped: true });
    assert.deepEqual(secondStop, { ok: true, stopped: false });
    assert.deepEqual(scheduler.clearedIds, [intervalId]);
    assert.equal(tickerService.hasRoomTicker("room-1"), false);
});

test("stopAllRoomTickers는 모든 ticker를 정리한다", () => {
    const scheduler = createFakeScheduler();
    const tickerService = createAuthoritativeTickerService({
        setIntervalFn: scheduler.setInterval,
        clearIntervalFn: scheduler.clearInterval,
    });
    const socketServer = createFakeSocketServer();
    tickerService.startRoomTicker("room-1", socketServer);
    tickerService.startRoomTicker("room-2", socketServer);
    const intervalIds = [...scheduler.intervals.keys()];

    tickerService.stopAllRoomTickers();
    tickerService.stopAllRoomTickers();

    assert.deepEqual(scheduler.clearedIds, intervalIds);
    assert.equal(tickerService.hasRoomTicker("room-1"), false);
    assert.equal(tickerService.hasRoomTicker("room-2"), false);
});
