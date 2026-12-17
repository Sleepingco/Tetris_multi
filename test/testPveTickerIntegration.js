/**
 * authoritative ticker가 human gravity와 PVE AI action을 서로 다른 cadence로 조율하는 통합 테스트다.
 *
 * 실제 room/match와 가짜 socket emitter를 준비해 tick을 실행하고 snapshot 순서와 종료 결과를 검증한다.
 * AI action 하나마다 확정 state를 emit하되 human gravity 진행과 섞이지 않고, AI game over는 match 승패로
 * 한 번만 연결되어야 한다.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const { createAuthoritativeTickerService } = require(
    "../dist/server/server/services/authoritativeTickerService.js"
);
const { createPveAiPlayerService } = require(
    "../dist/server/server/services/pveAiPlayerService.js"
);
const {
    createMatch,
    getMatchState,
    resetMatches,
} = require("../dist/server/server/services/matchService.js");
const { loadGameCore } = require("../dist/server/server/services/gameCoreLoader.js");
const {
    clearRoomsForTest,
    createRoom,
    getRoomState,
    startGame,
} = require("../dist/server/server/services/roomService.js");

test.beforeEach(clearRoomsForTest);

test("PVE ticker는 human gravity와 AI action cadence를 분리해 순서대로 snapshot을 전송한다", async () => {
    resetMatches();
    createMatch({
        roomId: "PVE-TICKER-1",
        mode: "pve",
        status: "playing",
        players: [
            { playerId: "human", playerType: "human" },
            { playerId: "ai", playerType: "heuristic_ai" },
        ],
    });
    const createdMatch = getMatchState("PVE-TICKER-1").match;
    const initialAi = createdMatch.players.find(player => player.playerId === "ai");
    initialAi.authoritativeState.activePiece = {
        pieceType: "square",
        rotation: 0,
        row: 19,
        col: 3,
    };
    initialAi.authoritativeState.pendingPiece = {
        ...initialAi.authoritativeState.activePiece,
    };
    const savedLogs = [];
    const aiService = createPveAiPlayerService({
        savePlacementDecisionLog(log) {
            savedLogs.push(log);
            return { ok: true, log, reason: null };
        },
    });
    const emitted = [];
    const socketServer = {
        to(roomId) {
            return {
                emit(eventName, payload) {
                    emitted.push({ roomId, eventName, payload });
                },
            };
        },
    };
    const ticker = createAuthoritativeTickerService({
        pveAiPlayerService: aiService,
        setIntervalFn() {
            return { unref() {} };
        },
        clearIntervalFn() {},
    });
    ticker.startRoomTicker("PVE-TICKER-1", socketServer);

    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);

    assert.equal(initialAi.aiPlan.remainingActions.length, 4);
    assert.equal(initialAi.authoritativeState.pieceIndex, 1);
    assert.deepEqual(emitted, [{
        roomId: "PVE-TICKER-1",
        eventName: "pve:ai-policy",
        payload: {
            roomId: "PVE-TICKER-1",
            playerId: "ai",
            policyRequested: "heuristic",
            policyUsed: "heuristic",
            fallbackReason: null,
            modelSha256: null,
            fallbackCount: 0,
            lastFallbackReason: null,
        },
    }]);
    assert.deepEqual(
        getMatchState("PVE-TICKER-1").match.aiPolicyRuntime,
        emitted[0].payload,
    );

    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);
    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);
    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);

    assert.equal(initialAi.authoritativeState.pieceIndex, 1);
    assert.equal(initialAi.authoritativeState.activePiece.col, 0);
    assert.equal(initialAi.authoritativeState.board.flat().every(cell => cell === null), true);

    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);
    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);
    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);
    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);
    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);

    const softDropSnapshots = emitted.filter(event => {
        return event.eventName === "game:authoritative:snapshot" &&
            event.payload.playerId === "ai" &&
            event.payload.snapshot.pieceIndex === 1 &&
            event.payload.snapshot.activePiece.row >= 20;
    });
    assert.deepEqual(
        softDropSnapshots.map(event => event.payload.snapshot.activePiece.row),
        [20, 21, 22, 23, 24],
    );
    assert.equal(initialAi.authoritativeState.board.flat().every(cell => cell === null), true);
    assert.equal(initialAi.authoritativeState.pieceIndex, 1);

    await ticker.tickRoom("PVE-TICKER-1", socketServer, 100);

    const match = getMatchState("PVE-TICKER-1").match;
    const human = match.players.find(player => player.playerId === "human");
    const ai = match.players.find(player => player.playerId === "ai");
    const aiSnapshotEvents = emitted.filter(event => {
        return event.eventName === "game:authoritative:snapshot" &&
            event.payload.playerId === "ai";
    });

    assert.equal(human.authoritativeState.activePiece.row, 21);
    assert.equal(ai.authoritativeState.pieceIndex, 2);
    assert.ok(ai.authoritativeState.board.flat().some(cell => cell !== null));
    assert.equal(aiSnapshotEvents.length, 9);
    assert.deepEqual(
        aiSnapshotEvents.slice(0, 3).map(event => event.payload.snapshot.activePiece.col),
        [2, 1, 0],
    );
    assert.equal(aiSnapshotEvents.at(-1).payload.snapshot.pieceIndex, 2);
    assert.equal(aiSnapshotEvents.at(-1).payload.snapshot.gameOver, false);
    assert.equal(Object.hasOwn(aiSnapshotEvents.at(-1).payload.snapshot, "evaluation"), false);
    assert.equal(savedLogs.length, 1);
    assert.deepEqual(
        savedLogs[0].inputSequence.map(input => input.action),
        [
            "move_left",
            "move_left",
            "move_left",
            "soft_drop",
            "soft_drop",
            "soft_drop",
            "soft_drop",
            "soft_drop",
            "hard_drop",
        ],
    );

    ticker.stopRoomTicker("PVE-TICKER-1");
});

test("PVE ticker는 experimental policy의 실제 fallback 상태를 전송한다", async () => {
    resetMatches();
    createMatch({
        roomId: "PVE-TICKER-POLICY",
        mode: "pve",
        aiPolicy: "placement_v4",
        status: "playing",
        players: [
            { playerId: "human", playerType: "human" },
            { playerId: "ai", playerType: "heuristic_ai" },
        ],
    });
    const emitted = [];
    const socketServer = {
        to(roomId) {
            return {
                emit(eventName, payload) {
                    emitted.push({ roomId, eventName, payload });
                },
            };
        },
    };
    const ticker = createAuthoritativeTickerService({
        loadGameCore: async () => ({}),
        pveAiPlayerService: {
            async processAiStep() {
                return {
                    ok: true,
                    skipped: true,
                    reason: "AI_PLAN_CREATED",
                    decision: {
                        policyRequested: "placement_v4",
                        policyUsed: "heuristic",
                        fallbackReason: "MODEL_NOT_FOUND",
                    },
                };
            },
        },
        setIntervalFn() {
            return { unref() {} };
        },
        clearIntervalFn() {},
    });
    ticker.startRoomTicker("PVE-TICKER-POLICY", socketServer);

    await ticker.tickRoom("PVE-TICKER-POLICY", socketServer, 100);

    assert.deepEqual(emitted, [{
        roomId: "PVE-TICKER-POLICY",
        eventName: "pve:ai-policy",
        payload: {
            roomId: "PVE-TICKER-POLICY",
            playerId: "ai",
            policyRequested: "placement_v4",
            policyUsed: "heuristic",
            fallbackReason: "MODEL_NOT_FOUND",
            modelSha256: null,
            fallbackCount: 1,
            lastFallbackReason: "MODEL_NOT_FOUND",
        },
    }]);
    assert.deepEqual(
        getMatchState("PVE-TICKER-POLICY").match.aiPolicyRuntime,
        emitted[0].payload,
    );
    ticker.stopRoomTicker("PVE-TICKER-POLICY");
});

test("hard PVE ticker는 terminal soft_drop 없이 action별 snapshot 후 hard_drop한다", async () => {
    resetMatches();
    const match = createMatch({
        roomId: "PVE-TICKER-HARD",
        mode: "pve",
        aiDifficulty: "hard",
        status: "playing",
        players: [
            { playerId: "human", playerType: "human" },
            { playerId: "ai", playerType: "heuristic_ai" },
        ],
    }).match;
    const aiPlayer = match.players.find(player => player.playerId === "ai");
    aiPlayer.authoritativeState.activePiece = {
        pieceType: "square",
        rotation: 0,
        row: 19,
        col: 3,
    };
    aiPlayer.authoritativeState.pendingPiece = {
        ...aiPlayer.authoritativeState.activePiece,
    };
    const savedLogs = [];
    const emitted = [];
    const ticker = createAuthoritativeTickerService({
        pveAiPlayerService: createPveAiPlayerService({
            savePlacementDecisionLog(log) {
                savedLogs.push(log);
                return { ok: true, log, reason: null };
            },
        }),
        setIntervalFn() {
            return { unref() {} };
        },
        clearIntervalFn() {},
    });
    const socketServer = {
        to(roomId) {
            return {
                emit(eventName, payload) {
                    emitted.push({ roomId, eventName, payload });
                },
            };
        },
    };
    ticker.startRoomTicker("PVE-TICKER-HARD", socketServer);

    for (let callback = 0; callback < 5; callback += 1) {
        await ticker.tickRoom("PVE-TICKER-HARD", socketServer, 100);
    }

    const aiSnapshots = emitted.filter(event => {
        return event.eventName === "game:authoritative:snapshot" &&
            event.payload.playerId === "ai";
    });
    assert.equal(aiSnapshots.length, 4);
    assert.deepEqual(
        aiSnapshots.slice(0, 3).map(event => event.payload.snapshot.activePiece.col),
        [2, 1, 0],
    );
    assert.equal(aiSnapshots.at(-1).payload.snapshot.pieceIndex, 2);
    assert.equal(aiPlayer.authoritativeState.score, 38);
    assert.equal(savedLogs.length, 1);
    assert.equal(savedLogs[0].aiDifficulty, "hard");
    assert.deepEqual(
        savedLogs[0].inputSequence.map(input => input.action),
        ["move_left", "move_left", "move_left", "hard_drop"],
    );

    ticker.stopRoomTicker("PVE-TICKER-HARD");
});

test("PVE ticker는 AI 후보가 없으면 human 승리로 match를 종료한다", async () => {
    resetMatches();
    const human = {
        playerId: "pve-finish-human",
        nickname: "Human",
        socketId: "pve-finish-socket",
    };
    const roomResult = createRoom(human, {
        mode: "pve",
        generateRoomId: () => "PVETICK2",
    });
    const roomId = roomResult.room.roomId;
    const aiRoomPlayer = roomResult.room.players.find(player => {
        return player.playerType === "heuristic_ai";
    });
    startGame(roomId, human.playerId, human.socketId);
    const match = createMatch(getRoomState(roomId)).match;
    const aiPlayer = match.players.find(player => player.playerId === aiRoomPlayer.playerId);
    aiPlayer.authoritativeState.board = Array.from(
        { length: 40 },
        () => Array(10).fill("garbage"),
    );

    const emitted = [];
    const socketServer = {
        to(targetRoomId) {
            return {
                emit(eventName, payload) {
                    emitted.push({ roomId: targetRoomId, eventName, payload });
                },
            };
        },
    };
    const ticker = createAuthoritativeTickerService({
        setIntervalFn() {
            return { unref() {} };
        },
        clearIntervalFn() {},
        saveGameEventLog() {
            return { ok: true };
        },
    });
    ticker.startRoomTicker(roomId, socketServer);

    await ticker.tickRoom(roomId, socketServer, 500);

    const finishEvent = emitted.find(event => event.eventName === "match:finish");
    assert.ok(finishEvent);
    assert.equal(finishEvent.payload.winnerPlayerId, human.playerId);
    assert.equal(finishEvent.payload.loserPlayerId, aiRoomPlayer.playerId);
    assert.equal(finishEvent.payload.reason, "ai_no_legal_placement");
    assert.equal(getRoomState(roomId).status, "finished");
    assert.equal(getMatchState(roomId).ok, false);
});

test("AI executor는 고정 fixture의 authoritative input 결과를 유지한다", async () => {
    resetMatches();
    const gameCore = await loadGameCore();
    const match = createMatch({
        roomId: "PVE-EXECUTOR",
        mode: "pve",
        status: "playing",
        players: [
            { playerId: "human", playerType: "human" },
            { playerId: "ai", playerType: "heuristic_ai" },
        ],
    }).match;
    const executorPlayer = match.players.find(player => player.playerId === "ai");
    const fixtureState = {
        ...structuredClone(executorPlayer.authoritativeState),
        board: Array.from({ length: 40 }, () => Array(10).fill(null)),
        activePiece: { pieceType: "square", rotation: 0, row: 19, col: 3 },
        pendingPiece: { pieceType: "square", rotation: 0, row: 19, col: 3 },
        pieceQueue: ["tree", "bar", "zee", "ess", "eleft", "eright", "square", "tree"],
        pieceIndex: 1,
    };
    executorPlayer.authoritativeState = structuredClone(fixtureState);
    const savedLogs = [];
    const service = createPveAiPlayerService({
        savePlacementDecisionLog(log) {
            savedLogs.push(log);
            return { ok: true, log, reason: null };
        },
    });

    const planResult = await service.processAiStep("PVE-EXECUTOR", "ai", gameCore);
    let executorResult;
    const actions = [];
    for (let step = 0; step < 20; step += 1) {
        executorResult = await service.processAiStep("PVE-EXECUTOR", "ai", gameCore);
        actions.push(executorResult.action);
        if (executorResult.placementResult) break;
    }

    assert.equal(planResult.reason, "AI_PLAN_CREATED");
    assert.equal(executorResult.ok, true);
    assert.deepEqual(actions, [
        "move_left",
        "move_left",
        "move_left",
        "soft_drop",
        "soft_drop",
        "soft_drop",
        "soft_drop",
        "soft_drop",
        "hard_drop",
    ]);
    assert.deepEqual(executorResult.placementResult.lockedPiece, {
        pieceType: "square",
        rotation: 0,
        row: 38,
        col: 0,
    });
    assert.equal(executorPlayer.authoritativeState.board[38][0], "square");
    assert.equal(executorPlayer.authoritativeState.board[38][1], "square");
    assert.equal(executorPlayer.authoritativeState.board[39][0], "square");
    assert.equal(executorPlayer.authoritativeState.board[39][1], "square");
    assert.equal(executorPlayer.authoritativeState.score, 28);
    assert.equal(executorPlayer.authoritativeState.lines, 0);
    assert.equal(executorPlayer.authoritativeState.pieceIndex, 2);
    assert.deepEqual(executorPlayer.authoritativeState.activePiece, {
        pieceType: "tree",
        rotation: 0,
        row: 19,
        col: 3,
    });
    assert.equal(executorPlayer.aiPlan, null);
    assert.equal(savedLogs.length, 1);
    assert.deepEqual(
        savedLogs[0].inputSequence.map(input => input.action),
        [
            "move_left",
            "move_left",
            "move_left",
            "soft_drop",
            "soft_drop",
            "soft_drop",
            "soft_drop",
            "soft_drop",
            "hard_drop",
        ],
    );
});

test("실제 PVE AI의 줄 삭제 없는 garbage 적용은 독립 combatEffect로 전달된다", async () => {
    resetMatches();
    const roomId = "PVE-COMBAT";
    createMatch({ roomId, mode: "pve", status: "playing", players: [
        { playerId: "human", playerType: "human" },
        { playerId: "ai", playerType: "heuristic_ai" },
    ] });
    const match = getMatchState(roomId).match;
    const ai = match.players.find(player => player.playerId === "ai");
    ai.authoritativeState.pendingGarbageQueue = [{ lines: 3, holeCol: 5 }];
    const events = [];
    const socketServer = { to() { return { emit(eventName, payload) { events.push({ eventName, payload }); } }; } };
    const ticker = createAuthoritativeTickerService({
        pveAiPlayerService: createPveAiPlayerService({ savePlacementDecisionLog: log => ({ ok: true, log, reason: null }) }),
        setIntervalFn: () => ({ unref() {} }), clearIntervalFn() {},
    });
    ticker.startRoomTicker(roomId, socketServer);
    try {
        for (let i = 0; i < 80 && ai.authoritativeState.pieceIndex === 1; i++) {
            await ticker.tickRoom(roomId, socketServer, 100);
        }
        const event = events.find(event => event.payload.combatEffect?.appliedLines > 0);
        assert.ok(event);
        assert.equal(event.payload.playerId, "ai");
        assert.equal(event.payload.combatEffect.gameId, match.gameId);
        assert.equal(event.payload.combatEffect.linesCleared, 0);
        assert.equal(event.payload.combatEffect.appliedLines, 3);
        assert.equal(event.payload.combatEffect.sentLines, 0);
        assert.equal(event.payload.presentationEffect, undefined);
        assert.equal(ai.authoritativeState.pendingGarbageQueue.length, 0);
    } finally {
        ticker.stopRoomTicker(roomId);
    }
});

function pilotMatch(roomId, aiPolicy = "human_imitation", aiDifficulty = "normal") {
    const { match } = createMatch({ roomId, mode: "pve", status: "playing", aiPolicy, aiDifficulty, players: [
        { playerId: "human", playerType: "human" },
        { playerId: "ai", playerType: "heuristic_ai" },
    ] });
    const ai = match.players[1];
    Object.assign(ai.authoritativeState, {
        activePiece: {pieceType: "square", rotation: 0, row: 19, col: 4},
        pendingPiece: {pieceType: "square", rotation: 0, row: 19, col: 4},
        holdPieceType: "square",
        pieceQueue: Array(14).fill("tree"),
    });
    return ai;
}

function localPilot(loadModel, options = {}, eventTiming = false, pilotOptions = {}) {
    // An integer origin prevents floating point jitter from adding a millisecond to a rounded wake.
    let now = Math.ceil(performance.now()) + 100;
    const policyEvents = [], snapshots = [], defaultCalls = [];
    const timers = new Map();
    const socket = { to(room) { return { emit(event, payload) { snapshots.push({room, event, payload}); } }; } };
    const ticker = createAuthoritativeTickerService({
        now: () => now,
        setIntervalFn: () => ({ unref() {} }), clearIntervalFn() {},
        setTimeoutFn(run, delay) {
            const timer = { unref() {} };
            timers.set(timer, {run, at: now + delay});
            return timer;
        },
        clearTimeoutFn(timer) { timers.delete(timer); },
        localHumanImitation: {
            modelPath: "/test-model.json", loadModel, eventTiming,
            record: (event, reason) => policyEvents.push([event, reason]),
            ...pilotOptions,
        },
        pveAiPlayerService: { async processAiStep(room) {
            defaultCalls.push(room);
            return {ok: true, skipped: true, reason: null};
        } },
        ...options,
    });
    return {
        policyEvents, snapshots, defaultCalls, ticker, timers, now: () => now,
        start: room => ticker.startRoomTicker(room, socket),
        tick: room => ticker.tickRoom(room, socket, 100),
        async step(room, times = 1) {
            for (let i = 0; i < times; i++) {
                now += 100;
                await ticker.tickRoom(room, socket, 100);
            }
        },
        async advance(ms) {
            const end = now + ms;
            for (let limit = 0; ; limit++) {
                assert.ok(limit < 1_000, "too many scheduled wakes");
                const [timer, next] = [...timers].sort((a,b) => a[1].at - b[1].at)[0] ?? [];
                if (!next || next.at > end) break;
                assert.equal(timers.size, 1);
                timers.delete(timer);
                now = Math.max(now, next.at);
                await next.run();
            }
            now = end;
        },
    };
}

test("명시적으로 선택된 로컬 경기만 Hold·hard drop을 적용하고 기본·V4·Hard에는 개입하지 않는다", async t => {
    resetMatches();
    const active = pilotMatch("local");
    const other = pilotMatch("other", "heuristic");
    pilotMatch("v4", "placement_v4");
    pilotMatch("hard", "heuristic", "hard");
    const reads = [], steps = [], logged = [];
    const pilot = localPilot(async (...args) => {
        reads.push(args);
        return {
            rank(_context, goals) {
                return {selected: goals.find(g => g.useHold && g.positions[0] % 10 === 4)};
            },
            predict(_context, _goal, history, _seed, _episode, _step, select) {
                steps.push(history.map(x => x.action));
                const score = history.length ? [1, 0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 1];
                return {action: select(score), delayMs: history.length ? 250 : null};
            },
        };
    }, {savePlacementDecisionLog(log) { logged.push(log); return {ok: true, log, reason: null}; }});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    ["local", "other", "v4", "hard"].forEach(pilot.start);
    await pilot.step("v4");
    await pilot.step("hard");
    assert.equal(reads.length, 0);
    await pilot.step("local", 2);
    assert.equal(active.authoritativeState.holdUsedThisDrop, false);
    await pilot.step("local"); // Hold follows the 0ms reservation on the next check.
    assert.equal(active.authoritativeState.holdUsedThisDrop, true);
    assert.equal(active.authoritativeState.activePiece.pieceType, "square");
    await pilot.step("local", 2);
    assert.equal(active.authoritativeState.pieceIndex, 1);
    await pilot.step("other");
    await pilot.step("local");
    assert.equal(active.authoritativeState.pieceIndex, 2);
    assert.equal(active.expectedPlacementEventCount, 0);
    assert.equal(other.authoritativeState.pieceIndex, 1);
    assert.equal(logged.length, 0);
    assert.deepEqual(reads, [["/test-model.json", "buffer20-v1"]]);
    assert.deepEqual(steps, [[], ["hold"]]);
    assert.deepEqual(pilot.defaultCalls, ["v4", "hard", "other"]);
    assert.deepEqual(pilot.policyEvents.map(([event]) => event), ["selected", "ready"]);
    assert.ok(pilot.snapshots.some(s => s.event === "pve:ai-policy" && s.payload.policyUsed === "human_imitation"));
    assert.ok(pilot.snapshots.some(s => s.room === "local" && s.payload.snapshot?.pieceIndex === 2 && s.payload.playerId === "ai"));
});

test("공격 문맥이 바뀌면 만기 전에 기존 입력을 폐기하고 최신 상태에서 다시 예측한다", async t => {
    resetMatches();
    const ai = pilotMatch("attack");
    let ranked = 0;
    const pilot = localPilot(async () => ({
        rank(_context, goals) {
            ranked++;
            return {selected: goals.find(g => !g.useHold && g.positions[0] % 10 === 4)};
        },
        predict() {
            return ranked === 1 ? {action: "hard_drop", delayMs: 100} : {action: "move_left", delayMs: 0};
        },
    }));
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("attack");
    await pilot.step("attack", 2);
    ai.authoritativeState.pendingGarbageQueue = [{lines: 1, holeCol: 3}];
    await pilot.step("attack"); // Old hard drop reached its original deadline.
    assert.equal(ai.authoritativeState.pieceIndex, 1);
    await pilot.step("attack", 3);
    assert.equal(ranked, 2);
    assert.equal(ai.authoritativeState.pieceIndex, 1);
    assert.equal(ai.authoritativeState.activePiece.col, 3);
});

test("고정이 예약보다 먼저 오면 새 조각에 오래된 입력을 보내지 않으며 그 고정도 저장 대상이 아니다", async t => {
    resetMatches();
    const ai = pilotMatch("gravity");
    const proposals = [];
    const pilot = localPilot(async () => ({
        rank(_context, goals) {
            return {selected: goals.find(g => !g.useHold)};
        },
        predict(_context, _goal, _history, _seed, episode) {
            proposals.push(episode);
            return {action: "move_right", delayMs: 3_437};
        },
    }));
    t.after(() => pilot.ticker.stopAllRoomTickers());
    const state = ai.authoritativeState;
    const core = await loadGameCore();
    const row = core.getHardDropRow(state.activePiece, r => core.canPlacePiece(state.board, {...state.activePiece, row:r}, core.BLOCKS));
    state.activePiece.row = state.pendingPiece.row = row;
    state.lockDelay = core.createLockDelay(row);
    pilot.start("gravity");
    await pilot.step("gravity", 40);
    assert.equal(state.pieceIndex, 2);
    assert.equal(ai.expectedPlacementEventCount, 0);
    assert.deepEqual(proposals, [0, 1]);
    assert.equal(state.activePiece.col, 3); // The next turn's own 3,437ms reservation is still pending.
});

test("로더 오류는 휴리스틱으로 복귀하고 경기 종료 뒤 늦은 로더 결과는 재시작한 방에 새 예약을 만들지 않는다", async t => {
    resetMatches();
    pilotMatch("fallback");
    const failed = localPilot(async () => { throw Error("artifact rejected"); });
    t.after(() => failed.ticker.stopAllRoomTickers());
    failed.start("fallback");
    await failed.step("fallback", 4);
    assert.deepEqual(failed.policyEvents, [["selected", undefined], ["fallback", "MODEL_LOAD_FAILED"]]);
    assert.deepEqual(failed.defaultCalls, ["fallback", "fallback"]);
    assert.deepEqual(failed.snapshots.filter(x => x.event === "pve:ai-policy")
        .map(x => [x.payload.policyUsed, x.payload.fallbackReason, x.payload.fallbackCount]),
    [["heuristic", "MODEL_LOAD_FAILED", 1]]);

    let resolveModel;
    let inference = 0;
    pilotMatch("ending");
    const late = localPilot(() => new Promise(resolve => { resolveModel = resolve; }));
    t.after(() => late.ticker.stopAllRoomTickers());
    late.start("ending");
    await late.step("ending");
    late.ticker.stopRoomTicker("ending");
    resetMatches();
    const newAi = pilotMatch("ending", "heuristic");
    late.start("ending");
    resolveModel({rank() { inference++; }});
    await late.step("ending", 3);
    assert.equal(inference, 0);
    assert.deepEqual(late.policyEvents, [["selected", undefined]]);
    assert.deepEqual(late.defaultCalls, ["ending", "ending", "ending"]);
    assert.equal(newAi.authoritativeState.pieceIndex, 1);
});

test("CNN 실패는 기존 P를 호출하지 않고 한 번만 휴리스틱으로 전환한다", async t => {
    resetMatches();
    pilotMatch("cnn-failed", "human_imitation_cnn");
    let requests = 0;
    let oldCalls = 0;
    const cnn = {available: true, async select() { requests++; throw new Error("worker offline"); }};
    const pilot = localPilot(async () => ({rank() { oldCalls++; }}), {}, false, {cnn});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("cnn-failed");
    await pilot.step("cnn-failed", 6);
    assert.equal(requests, 1);
    assert.equal(oldCalls, 0);
    assert.ok(pilot.defaultCalls.length > 0);
    assert.deepEqual(pilot.snapshots.filter(x => x.event === "pve:ai-policy").map(x =>
        [x.payload.policyRequested, x.payload.policyUsed, x.payload.fallbackCount]),
    [["human_imitation_cnn", "heuristic", 1]]);
});

test("CNN 응답 전에 경기 종료 시 버튼이나 동작 중 알림을 만들지 않는다", async t => {
    resetMatches();
    pilotMatch("cnn-ending", "human_imitation_cnn");
    let resolveGoal;
    let calls = 0;
    const cnn = {available: true, select() { return new Promise(resolve => { resolveGoal = resolve; }); }};
    const pilot = localPilot(async () => ({predict() { calls++; }}), {}, false, {cnn});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("cnn-ending");
    await pilot.step("cnn-ending");
    assert.equal(typeof resolveGoal, "function");
    pilot.ticker.stopRoomTicker("cnn-ending");
    resolveGoal({key: "late"});
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls, 0);
    assert.deepEqual(pilot.policyEvents, [["selected", undefined]]);
});

test("CNN T2는 첫 조각을 즉시 시작하고 다음 조각의 첫 버튼만 지연한다", async t => {
    resetMatches();
    const room = "cnn-t2";
    const ai = pilotMatch(room, "human_imitation_cnn");
    getMatchState(room).match.gameId = "t2";
    const cnn = {available: true, select: () => ({key: "fixture"})};
    const pilot = localPilot(async () => ({
        predict(_context, _goal, history, _seed, episode) {
            if (episode === 1 && !history.length) return {action: "move_right", delayMs: null};
            return {action: "hard_drop", delayMs: history.length ? 80 : null};
        },
    }), {}, true, {cnn});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.pieceIndex, 2);
    const col = ai.authoritativeState.activePiece.col;
    await pilot.advance(49);
    assert.equal(ai.authoritativeState.activePiece.col, col);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.activePiece.col, col + 1);
    await pilot.advance(79);
    assert.equal(ai.authoritativeState.pieceIndex, 2);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.pieceIndex, 3);
    await pilot.advance(1215);
    assert.equal(ai.authoritativeState.pieceIndex, 3);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.pieceIndex, 4);
    assert.deepEqual(pilot.defaultCalls, []);
});

test("CNN T2는 줄 삭제 연출을 한 번만 기다린 뒤 삭제 조건의 잔여 시간을 적용한다", async t => {
    resetMatches();
    const room = "cnn-clear";
    const ai = pilotMatch(room, "human_imitation_cnn");
    getMatchState(room).match.gameId = "t2";
    const row = ai.authoritativeState.board.at(-1);
    row.fill("bar");
    row[4] = row[5] = null;
    const cnn = {available: true, select: () => ({key: "fixture"})};
    const pilot = localPilot(async () => ({
        predict: () => ({action: "hard_drop", delayMs: null}),
    }), {}, true, {cnn});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.lines, 1);
    await pilot.advance(350 + 34);
    assert.equal(ai.authoritativeState.pieceIndex, 2);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.pieceIndex, 3);
});

test("CNN 두 방은 독립적으로 요청하고 종료한 방의 신호만 취소한다", async t => {
    resetMatches();
    const signals = [];
    const cnn = {available: true, select(_request, signal) {
        signals.push(signal);
        return new Promise((_, reject) => signal.addEventListener("abort", () => reject(Error("cancelled"))));
    }};
    const pilot = localPilot(async () => ({}), {}, true, {cnn});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    for (const room of ["cnn-first", "cnn-next"]) {
        pilotMatch(room, "human_imitation_cnn");
        pilot.start(room);
        await pilot.step(room);
    }
    assert.equal(signals.length, 2);
    pilot.ticker.stopRoomTicker("cnn-first");
    assert.equal(signals[0].aborted, true);
    assert.equal(signals[1].aborted, false);
    assert.deepEqual(pilot.defaultCalls, []);
    pilot.ticker.stopAllRoomTickers();
    assert.equal(signals[1].aborted, true);
});

test("기존 로컬 P 경기 슬롯은 한 개이며 종료 후 새 경기에서만 다시 선택할 수 있다", async t => {
    resetMatches();
    const pilot = localPilot(() => new Promise(() => {}));
    t.after(() => pilot.ticker.stopAllRoomTickers());
    for (const room of ["first", "busy", "next"]) {
        pilotMatch(room);
        pilot.start(room);
    }
    await pilot.step("first");
    await pilot.step("busy");
    pilot.ticker.stopRoomTicker("first");
    await pilot.step("busy"); // 이미 시작한 경기는 중간에 정책을 바꾸지 않는다.
    await pilot.step("next");
    assert.deepEqual(pilot.policyEvents, [["selected", undefined], ["selected", undefined]]);
    assert.deepEqual(pilot.defaultCalls, ["busy", "busy"]);
    assert.deepEqual(pilot.snapshots.filter(x => x.event === "pve:ai-policy")
        .map(x => [x.room, x.payload.policyUsed, x.payload.fallbackReason]),
    [["busy", "heuristic", "HUMAN_IMITATION_BUSY"]]);
});

test("로컬 G는 회전·소프트드롭·하드드롭을 100ms 확인 없이 모델 만기에 실행하고 종료 시 timer를 지운다", async t => {
    resetMatches();
    const ai = pilotMatch("event-mix");
    ai.authoritativeState.holdPieceType = "tree";
    const histories = [];
    const actions = ["hold", "rotate", "soft_drop", "hard_drop"];
    const pilot = localPilot(async () => ({
        rank(_context, goals) { return {selected: goals.find(g => g.useHold) ?? goals[0]}; },
        predict(_context, _goal, history, _seed, episode) {
            histories.push(history.map(x => ({...x})));
            return episode > 0 ? {action: "move_left", delayMs: 3_437}
                : {action: actions[history.length], delayMs: [0,20,30,35][history.length]};
        },
    }), {}, true, {recoverNoOpsByTurn:true});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("event-mix");
    const started = pilot.now();
    await pilot.step("event-mix");
    await pilot.advance(85);
    assert.equal(ai.authoritativeState.pieceIndex, 1);
    assert.equal(ai.authoritativeState.activePiece.pieceType, "tree");
    assert.equal(ai.authoritativeState.activePiece.rotation, 1);
    await pilot.advance(1);
    assert.equal(ai.authoritativeState.pieceIndex, 2);
    assert.ok(pilot.now() < started+200); // No second physics/ticker check.
    assert.deepEqual(histories[3].map(x => x.recordedIntervalMs), [null,20,30]);
    assert.equal(ai.expectedPlacementEventCount, 0);
    pilot.ticker.stopRoomTicker("event-mix");
    assert.equal(pilot.timers.size, 0);
    assert.deepEqual(pilot.policyEvents.at(-1), ["pace","under100ms=3 adjacentInputs=3"]);
    const updated = pilot.snapshots.length;
    await pilot.advance(4_000);
    assert.equal(pilot.snapshots.length, updated);
});

test("로컬 G는 벽에서 막힌 입력을 중력이나 자세가 달라질 때까지 반복하지 않는다", async t => {
    resetMatches();
    const ai = pilotMatch("event-wall");
    const state = ai.authoritativeState;
    state.activePiece.col = state.pendingPiece.col = 0;
    let predictions = 0;
    const pilot = localPilot(async () => ({
        rank(_context, goals) { return {selected: goals.find(g => !g.useHold)}; },
        predict() { predictions++; return {action: "move_left", delayMs: 0}; },
    }), {}, true);
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("event-wall");
    await pilot.step("event-wall");
    await pilot.advance(250);
    await pilot.step("event-wall", 2);
    assert.equal(predictions, 1);
    assert.equal(pilot.timers.size, 0);
    assert.equal(state.activePiece.col, 0);
    state.activePiece.col = state.pendingPiece.col = 1;
    await pilot.step("event-wall");
    await pilot.advance(8);
    assert.equal(state.activePiece.col, 0);
    assert.equal(predictions, 3); // One accepted after the state change, then blocked again.
    assert.equal(pilot.timers.size, 0);
});

test("G는 한 줄 내려가도 여전히 막힌 좌우 버튼만 제외하고 열리면 원래 선택을 유지한다", async t => {
    for (const opensAfterFall of [false, true]) {
        await t.test(opensAfterFall ? "아래에서 열리는 왼쪽" : "계속 닫힌 왼쪽 벽", async t => {
            resetMatches();
            const room = "event-wall-recheck";
            const state = pilotMatch(room).authoritativeState;
            state.activePiece.col = state.pendingPiece.col = opensAfterFall ? 4 : 0;
            if (opensAfterFall) state.board[19][3] = "bar";
            const predictions = [];
            const pilot = localPilot(async () => ({
                rank(_context, goals) { return {selected: goals.find(g => !g.useHold)}; },
                predict(_context, _goal, history, _seed, _episode, _step, select) {
                    if (history.length) return {action: "soft_drop", delayMs: 3_437};
                    const action = select([0, 1, 0.9, 0, 0, 0, 0]);
                    predictions.push(action);
                    return {action, delayMs: predictions.length === 1 ? null : 37};
                },
            }), {}, true, {recoverNoOpsByTurn:true});
            t.after(() => pilot.ticker.stopAllRoomTickers());
            pilot.start(room);
            await pilot.step(room);
            await pilot.advance(5);
            assert.deepEqual(predictions, ["move_left"]);
            await pilot.step(room, 4);
            assert.equal(state.activePiece.row, 20);
            const priorColumn = state.activePiece.col;
            await pilot.advance(36);
            assert.equal(state.activePiece.col, priorColumn, "재선택 입력도 모델 T의 대기를 지킨다");
            await pilot.advance(5);
            assert.deepEqual(predictions, ["move_left", opensAfterFall ? "move_left" : "move_right"]);
            assert.equal(state.activePiece.col, opensAfterFall ? 3 : 1);
            const reselections = pilot.policyEvents.filter(([event])=>event==="reselected");
            assert.equal(reselections.length, opensAfterFall ? 0 : 1);
        });
    }
});

test("로컬 G의 만기 이벤트는 고정을 먼저 처리하고 이전 조각의 버튼을 새 조각에 보내지 않는다", async t => {
    resetMatches();
    const ai = pilotMatch("event-lock");
    const state = ai.authoritativeState;
    const core = await loadGameCore();
    const row = core.getHardDropRow(state.activePiece, r => core.canPlacePiece(state.board, {...state.activePiece,row:r}, core.BLOCKS));
    state.activePiece.row = state.pendingPiece.row = row;
    state.lockDelay = {...core.createLockDelay(row), hasTouchedGround:true, remainingMs:30};
    const pilot = localPilot(async () => ({
        rank(_context, goals) { return {selected: goals.find(g => !g.useHold)}; },
        predict(_context, _goal, _history, _seed, episode) {
            return {action:"move_left", delayMs:episode===0 ? 65 : 3_437};
        },
    }), {}, true);
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("event-lock");
    await pilot.step("event-lock");
    await pilot.advance(65);
    assert.equal(state.pieceIndex, 1);
    await pilot.advance(1);
    assert.equal(state.pieceIndex, 2);
    assert.equal(state.activePiece.col, 3);
    assert.equal(ai.expectedPlacementEventCount, 0);
    assert.equal(pilot.snapshots.filter(s => s.payload.playerId==="ai" && s.payload.snapshot).length, 1);
});

test("오프라인 만기 대조는 원래 버튼의 T를 사용하고 만기 때 열린 길을 통과한다", async t => {
    resetMatches();
    const room = "test-compare-retry";
    const state = pilotMatch(room).authoritativeState;
    state.board[20][3] = "bar"; // row 19/20에서는 왼쪽이 막히고 row 21에서는 열린다.
    const delays = [];
    const switches = [];
    const pilot = localPilot(async () => ({
        rank(_context, goals) { return {selected:goals.find(g=>!g.useHold)}; },
        predict(_context, _goal, history, _seed, _episode, _step, select) {
            if (history.length) return { action:"soft_drop", delayMs:3_437 };
            const action = select([0, 1, 0.9, 0, 0, 0, 0]);
            const delayMs = delays.length===0 ? null : action==="move_left" ? 550 : 37;
            delays.push(delayMs);
            return {action,delayMs};
        },
    }), {}, true, {
        recoverNoOpsByTurn:true,
        compareBlockedRetry(original,replacement) {switches.push([original,replacement]);return true;},
    });
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    await pilot.advance(5);
    await pilot.step(room,4);
    await pilot.advance(5);
    assert.deepEqual(delays,[null,550]);
    assert.deepEqual(switches,[["move_left","move_right"]]);
    await pilot.step(room,5);
    assert.equal(state.activePiece.row,21);
    assert.equal(state.activePiece.col,4);
    await pilot.advance(60);
    assert.equal(state.activePiece.col,3);
});

test("로컬 G는 사용한 Hold를 반복하지 않고 다음 유효 입력의 원래 대기시간을 보존한다", async t => {
    for (const repair of [false,true]) {
        resetMatches();
        const ai = pilotMatch("hold-repeat");
        const pilot = localPilot(async () => ({
            rank(_context, goals) { return {selected:goals.find(g => g.useHold && g.positions[0]%10===4) ?? goals[0]}; },
            predict(_context, _goal, history, _seed, _episode, _step, pick) {
                return {action:pick([0.8,0,0,0,0,0,0.9]),delayMs:history.length ? 35 : 0};
            },
        }), {}, true, {recoverNoOpsByTurn:repair});
        t.after(() => pilot.ticker.stopAllRoomTickers());
        pilot.start("hold-repeat");
        await pilot.step("hold-repeat");
        await pilot.advance(35);
        assert.equal(ai.authoritativeState.holdUsedThisDrop,true);
        assert.equal(ai.authoritativeState.pieceIndex,1);
        await pilot.advance(1);
        if (repair) {
            assert.equal(ai.authoritativeState.pieceIndex,2);
            assert.ok(!pilot.policyEvents.some(([name])=>name==="fallback"));
            assert.equal(ai.expectedPlacementEventCount,0);
        } else {
            await pilot.advance(80);
            assert.ok(pilot.policyEvents.some(([name, reason])=>name==="fallback" && reason==="NO_OP_BUDGET"));
            assert.equal(ai.authoritativeState.pieceIndex,1);
        }
        pilot.ticker.stopAllRoomTickers();
    }
});

test("로컬 G는 같은 자세의 회전 실패를 기록하고 타이머로 반복하지 않는다", async t => {
    resetMatches();
    const ai = pilotMatch("rotate-block");
    const state = ai.authoritativeState;
    const core = await loadGameCore();
    const {normalizePlacement} = require("../dist/server/client/game/ai/heuristic/placementGenerator.js");
    const {applyAuthoritativeInput} = require("../dist/server/server/services/playerGameplayStep.js");
    state.activePiece = {pieceType:"bar",rotation:0,row:23,col:3};
    state.pendingPiece = {...state.activePiece};
    const cells = new Set(normalizePlacement(state.activePiece).cells.map(({row,col}) => row*10+col));
    for (let row=18; row<=28; row++) {
        for (let col=0; col<10; col++) if (!cells.has(row*10+col)) state.board[row][col]="square";
    }
    state.lockDelay = core.createLockDelay(23);
    assert.equal(applyAuthoritativeInput(structuredClone(state),{action:"rotate"},core).reason,"MOVE_RETRY");
    let predicted = 0;
    const pilot = localPilot(async () => ({
        rank(_context, goals) { return {selected:goals.find(g=>!g.useHold)}; },
        predict() { predicted++; return {action:"rotate",delayMs:0}; },
    }), {}, true, {recoverNoOpsByTurn:true});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start("rotate-block");
    await pilot.step("rotate-block");
    await pilot.advance(300);
    assert.equal(predicted,1);
    assert.equal(pilot.timers.size,0);
    assert.deepEqual(pilot.policyEvents.filter(([event])=>event==="blocked"),[["blocked","rotate:MOVE_RETRY"]]);
    assert.ok(!pilot.policyEvents.some(([event])=>event==="fallback"));
});

test("하이브리드는 여섯 번의 좌우 이동 뒤 목표 밖 드롭만 보조하고 다음 조각에서 A로 돌아간다", async t => {
    resetMatches();
    const room = "hybrid-return";
    const ai = pilotMatch(room);
    const state = ai.authoritativeState;
    const choices = [];
    const pilot = localPilot(async () => ({
        rank(_context, goals) {
            return { selected: goals.find(g => !g.useHold && g.positions[0] % 10 === 2) };
        },
        predict(_context, _goal, history, _seed, episode, step, select) {
            // Start every decision with an off-goal drop. After six moves A would keep moving right.
            const scores = episode ? [0, 0, 0, 1, 0, 0, 0]
                : step < 6 && step % 2 ? [1, 0.9, 0, 0, 0, 0, 0] : [1, 0, 0.9, 0, 0, 0, 0];
            if (step > 6) scores[0] = 0;
            const action = select(scores);
            choices.push([episode, history.length, action]);
            return { action, delayMs: episode ? 1_000 : !step ? null : step >= 6 && action === "move_left" ? 70 : 10 };
        },
    }), {}, true, {recoverNoOpsByTurn: true, loopRecovery: true});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    await pilot.advance(120);
    assert.equal(state.activePiece.col, 4);
    assert.deepEqual(choices.slice(0, 6).map(row => row[2]),
        ["move_right", "move_left", "move_right", "move_left", "move_right", "move_left"]);
    await pilot.advance(1);
    assert.equal(state.activePiece.col, 3);
    await pilot.advance(90);
    assert.deepEqual(choices.slice(6), [
        [0, 6, "move_left"], [0, 7, "move_left"], [0, 8, "hard_drop"], [1, 0, "rotate"],
    ]);
    assert.equal(state.pieceIndex, 2);
    assert.deepEqual(state.board[39].slice(2, 4), ["square", "square"]);
    assert.deepEqual(pilot.policyEvents.filter(([e]) => e === "loop_assist"), [["loop_assist", "piece=1"]]);
    assert.equal(ai.expectedPlacementEventCount, 0);
    assert.deepEqual(pilot.defaultCalls, []);
    pilot.ticker.stopRoomTicker(room);
    assert.equal(pilot.timers.size, 0);
});

test("하이브리드는 Hold 불일치·이미 목표인 드롭·다른 1위 버튼과 비활성 G에 개입하지 않는다", async t => {
    for (const scenario of ["hold", "onGoal", "otherTop", "disabled", "interrupted"]) {
        await t.test(scenario, async t => {
            resetMatches();
            const room = "hybrid-" + scenario;
            pilotMatch(room);
            const choices = [];
            const pilot = localPilot(async () => ({
                rank(_context, goals) {
                    const col = scenario === "onGoal" ? 4 : 2;
                    return { selected: goals.find(g => g.useHold === (scenario === "hold") && g.positions[0] % 10 === col) };
                },
                predict(_context, _goal, _history, _seed, _episode, step, select) {
                    const scores = [0, 0, 0, 0, 0, 0, 0];
                    if (step < 6) scores[step === 3 && scenario === "interrupted" ? 3 : 1 + step % 2] = 1;
                    else {
                        scores[0] = scenario === "otherTop" ? 0 : 1;
                        scores[2] = 0.8;
                    }
                    const action = select(scores);
                    choices.push(action);
                    return { action, delayMs: step < 6 ? 10 : 500 };
                },
            }), {}, true, {recoverNoOpsByTurn: true, loopRecovery: scenario !== "disabled"});
            t.after(() => pilot.ticker.stopAllRoomTickers());
            pilot.start(room);
            await pilot.step(room);
            await pilot.advance(100);
            assert.equal(choices[6], scenario === "onGoal" ? "hard_drop" : "move_right");
            assert.ok(!pilot.policyEvents.some(([e]) => e === "loop_assist" || e === "fallback"));
        });
    }
});

test("경로가 길어도 보조는 조각당 24제안에서 끝나며 같은 조각에서 다시 켜지지 않는다", async t => {
    resetMatches();
    const room = "hybrid-budget";
    const state = pilotMatch(room).authoritativeState;
    // The square must descend past the overhang before it can enter the last two columns.
    state.activePiece.row = state.pendingPiece.row = 8;
    state.board[36][8] = "bar";
    const choices = [];
    const pilot = localPilot(async () => ({
        rank(_context, goals) {
            return {selected: goals.find(g => !g.useHold && g.positions[0] === 388)};
        },
        predict(_context, _goal, _history, _seed, _episode, step, select) {
            const action = select(step % 2 ? [1, 0, 0.9, 0, 0, 0, 0] : [1, 0.9, 0, 0, 0, 0, 0]);
            choices.push(action);
            return {action, delayMs: step === 0 ? null : step < 37 ? 5 : 500};
        },
    }), {}, true, {recoverNoOpsByTurn: true, loopRecovery: true});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    await pilot.advance(200);
    assert.deepEqual(choices.slice(6, 30), ["move_right", "move_right", ...Array(22).fill("soft_drop")]);
    assert.deepEqual(choices.slice(30), Array(4).fill(["move_left", "move_right"]).flat());
    assert.deepEqual(pilot.policyEvents.filter(([e]) => e === "loop_assist"), [["loop_assist", "piece=1"]]);
    assert.equal(state.pieceIndex, 1);
    assert.deepEqual(pilot.defaultCalls, []);
});

test("동결 하이브리드는 실험 14번 경기의 두 번째 조각을 같은 입력과 시각으로 고정한다", {
    skip: process.env.HUMAN_IMITATION_VERIFY_FROZEN !== "1" && "로컬 동결 모델 필요",
}, async t => {
    const {resolve} = require("node:path");
    const {loadHumanImitationModel} = require("../dist/server/server/services/humanImitationModel.js");
    const core = await loadGameCore();
    const model = await loadHumanImitationModel(resolve("data/models/human-imitation-frozen-v1/model.json"), "buffer20-v1");
    resetMatches();
    const room = "hybrid-frozen";
    const state = pilotMatch(room).authoritativeState;
    getMatchState(room).match.gameId = "ad14e000-0000-4000-8000-38db93348e78";
    const bag = require("../scripts/run-placement-v4-pve-gameplay-benchmark.js").generateBagStream("hi5-loop-20261214-14", 28);
    state.activePiece = core.getSpawnedPiece(state.board, bag[0]);
    state.pendingPiece = {...state.activePiece};
    state.holdPieceType = null;
    state.pieceQueue = bag.slice(1);
    state.lockDelay = core.createLockDelay(state.activePiece.row);
    const proposals = [];
    const pilot = localPilot(async () => ({
        ...model,
        predict(...args) {
            const prediction = model.predict(...args);
            if (args[4] === 1) proposals.push(prediction.action);
            return prediction;
        },
    }), {}, true, {recoverNoOpsByTurn: true, loopRecovery: true});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    for (let i = 0; i < 34; i++) {
        await pilot.advance(100);
        await pilot.tick(room);
    }
    await pilot.advance(26);
    assert.equal(state.pieceIndex, 2);
    await pilot.advance(1);
    assert.equal(state.pieceIndex, 3);
    assert.deepEqual(proposals.slice(7), ["move_right", ...Array(14).fill("soft_drop"), "move_left", "hard_drop"]);
    assert.deepEqual(state.board[39].slice(2, 5), ["eright", "eright", "eright"]);
    assert.equal(state.board[38][4], "eright");
    assert.deepEqual(pilot.policyEvents.filter(([e]) => e === "loop_assist"), [["loop_assist", "piece=2"]]);
    assert.deepEqual(pilot.defaultCalls, []);
});

test("동결 모델: 오른쪽 I자 4줄을 둘 수 있어도 G가 학습된 배치 목표를 덮어쓰지 않는다", {
    skip: process.env.HUMAN_IMITATION_VERIFY_FROZEN !== "1" && "로컬 동결 모델 필요",
}, async t => {
    const {resolve} = require("node:path");
    const {loadHumanImitationModel} = require("../dist/server/server/services/humanImitationModel.js");
    const core = await loadGameCore();
    const model = await loadHumanImitationModel(resolve("data/models/human-imitation-frozen-v1/model.json"),"buffer20-v1");
    resetMatches();
    const room = "right-i-well";
    const state = pilotMatch(room).authoritativeState;
    getMatchState(room).match.gameId = "a1100010-0000-4000-8000-000000000001";
    for (let row=36; row<40; row++) {
        for (let col=0; col<9; col++) state.board[row][col]="square";
    }
    state.activePiece=core.getSpawnedPiece(state.board,"tree");
    state.pendingPiece={...state.activePiece};
    state.lockDelay=core.createLockDelay(state.activePiece.row);
    state.holdPieceType="bar";
    state.pieceQueue=Array(14).fill("square");
    let learned, actual;
    const pilot = localPilot(async () => ({
        rank(...args) {
            const result = model.rank(...args);
            if (learned === undefined) {
                assert.ok(args[2].includes("1|bar|36:9;37:9;38:9;39:9"));
                learned = result.selected?.key;
            }
            return result;
        },
        predict(...args) {
            actual ??= args[1].key;
            return model.predict(...args);
        },
    }), {}, true, {recoverNoOpsByTurn:true});
    t.after(() => pilot.ticker.stopAllRoomTickers());
    pilot.start(room);
    await pilot.step(room);
    for (let tick=0; tick<160 && state.pieceIndex===1 && !pilot.policyEvents.some(([name])=>name==="fallback"); tick++) {
        await pilot.advance(100);
        if (state.pieceIndex===1) await pilot.tick(room);
    }
    assert.ok(learned?.startsWith("0|tree|"));
    assert.equal(actual,learned);
    assert.equal(state.pieceIndex,2);
    assert.equal(state.lines,0);
    assert.ok(!pilot.policyEvents.some(([name])=>name==="fallback"));
});
