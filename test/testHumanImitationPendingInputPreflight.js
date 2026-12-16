const test = require("node:test");
const assert = require("node:assert/strict");
const { createHumanImitationPendingInputPreflight } = require(
    "../dist/server/server/services/humanImitationPendingInputPreflight.js"
);
const { createAuthoritativeTickerService } = require("../dist/server/server/services/authoritativeTickerService.js");
const { loadGameCore } = require("../dist/server/server/services/gameCoreLoader.js");
const {
    appendPendingGarbageToOpponent, createMatch, deleteMatch, getMatchState, resetMatches,
} = require("../dist/server/server/services/matchService.js");
const {
    advanceAuthoritativeLockDelay, applyAuthoritativeGravityStep, applyAuthoritativeInput,
} = require("../dist/server/server/services/playerGameplayStep.js");
const { stillBlockedLateral, retryComparisonCohorts, compareLegacyTiming } = require("../scripts/ml/run-human-imitation-pve-smoke.cjs");

test.beforeEach(resetMatches);

async function fixture(roomId, options = {}) {
    const core = await loadGameCore();
    const { match } = createMatch({
        roomId, mode: "pve", status: "playing",
        players: [{ playerId: "human", playerType: "human" }, { playerId: "ai", playerType: "heuristic_ai" }],
    });
    const player = match.players[1];
    const state = player.authoritativeState;
    state.activePiece = { pieceType: "square", row: 22, col: 3, rotation: 0 };
    state.pendingPiece = { ...state.activePiece };
    state.pieceQueue = ["bar", "tree", "zee"];
    state.lockDelay = core.createLockDelay(22);
    const dispatched = [];
    const applied = [];
    const evidence = [];
    const requests = [];
    let now = 100;
    let stopRoom = false;
    let elapsedBeforeDispatch = 0;
    function apply(action) {
        return applyAuthoritativeInput(state, { action, pieceIndex: state.pieceIndex, tick: state.currentTick }, core);
    }
    const controller = createHumanImitationPendingInputPreflight({
        gameId: match.gameId,
        now: () => now,
        timingMode: options.timingMode,
        recoverNoOpsByTurn: options.recoverNoOpsByTurn,
        observe() {
            const live = getMatchState(roomId).match;
            const livePlayer = live?.players.find(({ playerId }) => playerId === "ai");
            return !stopRoom && live && livePlayer ? { gameId: live.gameId, state: livePlayer.authoritativeState } : null;
        },
        predict(snapshot, goalKey) {
            requests.push(goalKey);
            return options.predict?.(snapshot, goalKey) ?? {
                action: options.action ?? "move_left", delayMs: options.delayMs ?? 25, goalKey: "fixture-goal",
            };
        },
        canDispatch(snapshot, action) {
            return applyAuthoritativeInput(snapshot, {
                action, pieceIndex: snapshot.pieceIndex, tick: snapshot.currentTick,
            }, core).ok;
        },
        dispatch(input) {
            dispatched.push(input);
            const expiry = advanceAuthoritativeLockDelay(state, core, elapsedBeforeDispatch);
            if (expiry.placementResult) return "expired_before_input";
            const result = applyAuthoritativeInput(state, input, core);
            if (!result.ok) return "rejected";
            applied.push(input);
            if (result.holdResult) return "hold_applied";
            return result.placementResult ? "locked" : "applied";
        },
        canKeepHoldGoal: options.canKeepHoldGoal ?? (() => false),
        record(entry) {
            evidence.push(entry);
            return options.record?.(entry);
        },
    });
    return {
        controller, core, match, state, dispatched, applied, evidence, requests, apply,
        tick: controller.tick,
        async schedule() {
            assert.equal(controller.tick().kind, "predicting");
            await Promise.resolve();
            assert.equal(controller.tick().kind, "scheduled");
        },
        advance(ms) { now += ms; },
        stopRoom() { stopRoom = true; },
        setElapsedBeforeDispatch(ms) { elapsedBeforeDispatch = ms; },
    };
}

test("100개 재시도 비교는 기존 10개와 겹치지 않는 새 90개를 결정적으로 고정한다", () => {
    const cohorts = retryComparisonCohorts();
    assert.deepEqual(cohorts, retryComparisonCohorts());
    assert.equal(cohorts.regression.length, 10);
    assert.equal(cohorts.fresh.length, 90);
    assert.equal(new Set([...cohorts.regression, ...cohorts.fresh]).size, 100);
    assert.equal(cohorts.regression.at(-1), "human-imitation-pve-frozen-v1-010");
    assert.equal(cohorts.fresh.at(-1), "human-imitation-pve-retry-holdout-v1-090");
});

test("재시도 검사: 낙하 뒤 벽은 계속 막히고, 지나친 장애물은 더 이상 막지 않는다", async () => {
    const wall = await fixture("retry-wall");
    wall.state.activePiece.col = 0;
    wall.state.pendingPiece.col = 0;
    const obstacle = await fixture("retry-obstacle");
    obstacle.state.board[22][2] = "square";
    for (const f of [wall, obstacle]) {
        const before = structuredClone(f.state);
        assert.equal(stillBlockedLateral(f.state, "move_left", f.core), true);
        assert.deepEqual(f.state, before);
        assert.equal(applyAuthoritativeGravityStep(f.state, f.core).gravityResult.kind, "move");
    }
    assert.equal(stillBlockedLateral(wall.state, "move_left", wall.core), true);
    assert.equal(stillBlockedLateral(obstacle.state, "move_left", obstacle.core), false);
});

test("상대 만기: 직전 전송이 기준이며 100ms 확인에서 이미 지난 만기는 한 번만 실행한다", async () => {
    let wait = 0;
    const f = await fixture("deadline-immediate", { timingMode: "dispatchDeadline",
        predict: () => ({ action: "move_left", delayMs: wait, goalKey: "goal" }) });
    await f.schedule();
    f.advance(100);
    assert.equal(f.tick().kind, "dispatched");
    wait = 179;
    f.advance(100);
    assert.equal(f.tick().kind, "predicting");
    await Promise.resolve();
    f.advance(100);
    assert.equal(f.tick().kind, "dispatched");
    assert.equal(f.dispatched.length, 2);
    assert.equal(f.tick().kind, "predicting");
    assert.equal(f.dispatched.length, 2);
});

test("타이밍 기준선: 전송되지 않고 취소된 입력의 예약 표기만 비교에서 분리한다", () => {
    const proposal = { outcome: "cancelled", action: "move_left", proposedAt: 18400, delayMs: 169 };
    const actual = { seed: "088", reached: 28, proposals: [proposal] };
    const archived = { ...actual, proposals: [{ ...proposal, dueAt: 18669 }] };
    assert.deepEqual(compareLegacyTiming(actual, archived), [0]);
    assert.throws(() => compareLegacyTiming({ ...actual, reached: 29 }, archived), /LEGACY_TIMING_NOT_REPRODUCED/);
    assert.throws(() => compareLegacyTiming(actual, { ...archived,
        proposals: [{ ...proposal, dueAt: 18670 }] }), /INVALID_CANCELLED_DEADLINE/);
    assert.throws(() => compareLegacyTiming(actual, { ...archived,
        proposals: [{ ...proposal, dueAt: 18669, dispatchedAt: 18700 }] }), /LEGACY_TIMING_NOT_REPRODUCED/);
});

test("상대 만기: 50ms 확인도 만기 전엔 기다리고 맥락이 바뀌면 폐기한다", async () => {
    let wait = 0;
    const f = await fixture("deadline-50", { timingMode: "dispatchDeadline",
        predict: () => ({ action: "move_left", delayMs: wait, goalKey: "goal" }) });
    await f.schedule();
    f.advance(50);
    assert.equal(f.tick().kind, "dispatched");
    wait = 130;
    f.advance(50);
    assert.equal(f.tick().kind, "predicting");
    await Promise.resolve();
    f.advance(50);
    assert.deepEqual(f.tick(), { kind: "scheduled", dueAt: 280 });
    f.advance(20);
    assert.equal(f.tick().kind, "waiting");
    f.state.board[39][0] = "square";
    f.advance(30);
    assert.equal(f.tick().kind, "cancelled");
    assert.equal(f.dispatched.length, 1);
});

test("예약 전 dispatch 없음, 중력 이동 허용, 만기 이후 한 번만 실행", async () => {
    const f = await fixture("due");
    await f.schedule();
    f.advance(24);
    assert.equal(f.tick().kind, "waiting");
    assert.equal(f.requests.length, 1);
    assert.equal(f.dispatched.length, 0);
    assert.equal(applyAuthoritativeGravityStep(f.state, f.core).gravityResult.kind, "move");
    f.advance(200);
    assert.deepEqual(f.tick(), { kind: "dispatched", result: "applied" });
    assert.equal(f.state.activePiece.col, 2);
    assert.equal(f.tick().kind, "predicting");
    assert.equal(f.applied.length, 1);
});

test("예약 대기 3,437ms는 그대로 허용하고 3,438ms는 거부한다", async () => {
    const allowed = await fixture("model-max-delay", { delayMs: 3_437 });
    await allowed.schedule();
    allowed.advance(2_000);
    assert.equal(allowed.tick().kind, "waiting");
    allowed.advance(1_436);
    assert.equal(allowed.tick().kind, "waiting");
    assert.equal(allowed.dispatched.length, 0);
    allowed.advance(1);
    assert.deepEqual(allowed.tick(), { kind: "dispatched", result: "applied" });
    assert.equal(allowed.tick().kind, "predicting");
    assert.equal(allowed.dispatched.length, 1);

    const excessive = await fixture("excessive-delay", { delayMs: 3_438 });
    assert.equal(excessive.tick().kind, "predicting");
    await Promise.resolve();
    assert.deepEqual(excessive.tick(), { kind: "failed", reason: "INVALID_PROPOSAL" });
    assert.equal(excessive.dispatched.length, 0);
});

test("0ms도 예약과 같은 tick에서 실행하지 않고, 불법 입력 반복은 8번에서 멈춤", async () => {
    const f = await fixture("zero", { delayMs: 0 });
    await f.schedule();
    assert.equal(f.dispatched.length, 0);
    assert.equal(f.tick().kind, "dispatched");
    f.state.activePiece.col = 0;
    f.state.pendingPiece = { ...f.state.activePiece };
    for (let i = 0; i < 8; i++) {
        await f.schedule();
        assert.equal(f.tick().kind, "blocked");
    }
    assert.deepEqual(f.tick(), { kind: "failed", reason: "NO_OP_BUDGET" });
    assert.equal(f.dispatched.length, 1);
});

test("턴 복구는 8회에서 그 조각의 입력을 멈추고 자연 고정 뒤 추론을 재개한다", async () => {
    const f = await fixture("park-and-resume", {delayMs: 0, recoverNoOpsByTurn: true});
    f.state.activePiece.col = 0;
    f.state.pendingPiece = {...f.state.activePiece};
    for (let i=0; i<8; i++) {
        await f.schedule();
        assert.equal(f.tick().kind, "blocked");
    }
    assert.deepEqual(f.tick(), {kind:"parked",newlyParked:true});
    assert.equal(f.controller.nextWakeAt(),null);
    assert.deepEqual(f.tick(), {kind:"parked",newlyParked:false});
    assert.equal(f.requests.length,8);
    assert.equal(f.dispatched.length,0);
    const row = f.core.getHardDropRow(f.state.activePiece,
        target => f.core.canPlacePiece(f.state.board,{...f.state.activePiece,row:target},f.core.BLOCKS));
    const index = f.state.pieceIndex;
    f.state.activePiece.row = f.state.pendingPiece.row = row;
    f.state.lockDelay = {...f.core.createLockDelay(row),hasTouchedGround:true};
    const lock = advanceAuthoritativeLockDelay(f.state, f.core, 500);
    assert.ok(lock.placementResult);
    assert.equal(f.state.pieceIndex,index+1);
    await f.schedule();
    assert.equal(f.tick().kind, "dispatched");
    assert.equal(f.dispatched[0].pieceIndex,index+1);
    assert.equal(f.requests.length,9);
});

test("같은 pieceIndex와 조각 종류여도 실제 Hold 교체 후 이전 입력 취소", async () => {
    const f = await fixture("same-piece-hold");
    f.state.holdPieceType = "square";
    await f.schedule();
    const index = f.state.pieceIndex;
    assert.equal(f.apply("hold").ok, true);
    assert.equal(f.state.pieceIndex, index);
    assert.equal(f.state.activePiece.pieceType, "square");
    assert.equal(f.state.holdUsedThisDrop, true);
    f.advance(25);
    assert.equal(f.tick().kind, "cancelled");
    assert.equal(f.dispatched.length, 0);
});

test("계획된 Hold의 적용 후에만 목표 유지 여부를 판정", async () => {
    for (const keep of [false, true]) {
        const f = await fixture(`planned-hold-${keep}`, {
            action: "hold", delayMs: 0,
            canKeepHoldGoal(state, goalKey) {
                assert.equal(state.activePiece.pieceType, "bar");
                assert(state.holdUsedThisDrop);
                assert.equal(goalKey, "fixture-goal");
                return keep;
            },
        });
        await f.schedule();
        assert.equal(f.tick().result, "hold_applied");
        await f.schedule();
        assert.deepEqual(f.requests, [null, keep ? "fixture-goal" : null]);
        assert.equal(f.tick().kind, "blocked");
        assert.equal(f.applied.length, 1);
    }
});

test("lock/spawn 뒤 새 조각에 dispatch하지 않고, 입력 경계 만료는 적용 성공이 아님", async () => {
    const locked = await fixture("lock");
    await locked.schedule();
    assert(locked.apply("hard_drop").placementResult);
    assert.equal(locked.tick().kind, "cancelled");
    assert.equal(locked.dispatched.length, 0);

    const expiry = await fixture("expiry", { action: "hard_drop" });
    expiry.state.activePiece.row = expiry.core.getHardDropRow(expiry.state.activePiece, row => {
        return expiry.core.canPlacePiece(expiry.state.board, { ...expiry.state.activePiece, row }, expiry.core.BLOCKS);
    });
    expiry.state.lockDelay = {
        ...expiry.core.createLockDelay(expiry.state.activePiece.row), hasTouchedGround: true, remainingMs: 10,
    };
    await expiry.schedule();
    expiry.setElapsedBeforeDispatch(25);
    expiry.advance(25);
    assert.equal(expiry.tick().result, "expired_before_input");
    assert.equal(expiry.state.pieceIndex, 2);
    assert.equal(expiry.applied.length, 0);
    assert.equal(expiry.evidence.at(-1).outcome, "core_progressed");
});

test("같은 턴에서 보드·대기 공격 변경은 예약을 폐기하며 재계획 예산을 보존", async () => {
    const f = await fixture("garbage");
    for (let i = 0; i < 4; i++) {
        await f.schedule();
        if (i === 0) f.state.board[39][0] = "square";
        else assert.equal(appendPendingGarbageToOpponent("garbage", "human", { lines: 1, holeCol: 0 }).ok, true);
        const result = f.tick();
        if (i < 3) assert.equal(result.kind, "cancelled");
        else assert.deepEqual(result, { kind: "failed", reason: "REPLAN_BUDGET" });
    }
    assert.equal(f.state.pieceIndex, 1);
    assert.equal(f.dispatched.length, 0);
});

test("같은 턴에 허용한 128회 뒤 dispatch 한도를 초과하지 않음", async () => {
    const f = await fixture("dispatch-budget", { action: "rotate", delayMs: 0 });
    for (let i = 0; i < 128; i++) {
        await f.schedule();
        assert.equal(f.tick().kind, "dispatched");
    }
    assert.deepEqual(f.tick(), { kind: "failed", reason: "DISPATCH_BUDGET" });
    assert.equal(f.dispatched.length, 128);
});

test("공격으로 취소된 추론의 지연 결과는 예약하지 않고 동시에 새 추론도 시작하지 않음", async () => {
    const model = Promise.withResolvers();
    const f = await fixture("stale-model", { predict: () => model.promise });
    assert.equal(f.tick().kind, "predicting");
    assert.equal(appendPendingGarbageToOpponent("stale-model", "human", { lines: 1, holeCol: 0 }).ok, true);
    assert.equal(f.tick().kind, "cancelled");
    assert.equal(f.tick().kind, "predicting");
    assert.equal(f.requests.length, 1);
    model.resolve({ action: "hard_drop", delayMs: 0, goalKey: "stale" });
    await model.promise;
    assert.equal(f.tick().kind, "cancelled");
    assert.equal(f.tick().kind, "predicting");
    assert.equal(f.dispatched.length, 0);
});

test("종료·퇴장·같은 방 재시작에서 대기 입력과 늦게 도착한 추론을 폐기", async () => {
    const ended = await fixture("ended");
    await ended.schedule();
    ended.state.phase = "gameOver";
    ended.advance(25);
    assert.equal(ended.tick().kind, "stopped");
    assert.equal(ended.dispatched.length, 0);

    const left = await fixture("left");
    await left.schedule();
    left.stopRoom();
    assert.equal(left.tick().kind, "stopped");
    assert.equal(left.dispatched.length, 0);

    const model = Promise.withResolvers();
    const old = await fixture("restart", { predict: () => model.promise });
    assert.equal(old.tick().kind, "predicting");
    assert.equal(deleteMatch("restart").ok, true);
    const fresh = await fixture("restart", { delayMs: 0 });
    assert.notEqual(fresh.match.gameId, old.match.gameId);
    model.resolve({ action: "hard_drop", delayMs: 0, goalKey: "old" });
    await model.promise;
    assert.equal(old.tick().kind, "stopped");
    assert.equal(old.dispatched.length, 0);
    await fresh.schedule();
    assert.equal(fresh.tick().kind, "dispatched");
});

test("실제 ticker fixture에서 한 방의 pending 모델, 다른 방의 pending evidence가 진행을 막지 않음", async () => {
    const never = new Promise(() => {});
    const slow = await fixture("slow", { predict: () => never });
    const live = await fixture("live", { delayMs: 0, record: () => never });
    const emitted = [];
    const socket = { to: roomId => ({ emit: (...args) => emitted.push([roomId, ...args]) }) };
    const ticker = createAuthoritativeTickerService({
        setIntervalFn: () => ({ unref() {} }), clearIntervalFn() {},
        pveAiPlayerService: {
            async processAiStep(roomId) {
                const decision = (roomId === "slow" ? slow : live).tick();
                return decision.kind === "dispatched"
                    ? { ok: true, skipped: false, stateChanged: true, reason: null }
                    : { ok: true, skipped: true, reason: decision.kind };
            },
        },
    });
    for (const roomId of ["slow", "live"]) ticker.startRoomTicker(roomId, socket);
    await ticker.tickRoom("slow", socket, 100);
    for (let i = 0; i < 6; i++) await ticker.tickRoom("live", socket, 100);
    assert.equal(live.applied.length, 2);
    assert.equal(emitted.filter(([roomId, event, payload]) => roomId === "live"
        && event === "game:authoritative:snapshot" && payload.playerId === "ai").length, 2);
    assert.equal(slow.dispatched.length, 0);
    slow.advance(2_000);
    await ticker.tickRoom("slow", socket, 100);
    assert.equal(slow.evidence.at(-1).reason, "PREDICTION_TIMEOUT");
    ticker.stopRoomTicker("slow");
    deleteMatch("slow");
    const emittedBeforeStop = emitted.length;
    await ticker.tickRoom("slow", socket, 100);
    assert.equal(emitted.length, emittedBeforeStop);
});

test("실패/격리 증거는 학습 제외이며 reject나 throw가 별도 dispatch를 만들지 않음", async () => {
    const failed = await fixture("rejected-model", {
        predict: () => Promise.reject(new Error("load failed")),
        record: () => Promise.reject(new Error("evidence failed")),
    });
    assert.equal(failed.tick().kind, "predicting");
    await Promise.resolve();
    assert.deepEqual(failed.tick(), { kind: "failed", reason: "PREDICTION_FAILED" });
    assert.equal(failed.tick().kind, "stopped");
    assert.equal(failed.dispatched.length, 0);
    assert.deepEqual(failed.evidence, [{
        policy: "human_imitation_preflight", trainingEligible: false,
        outcome: "failed", reason: "PREDICTION_FAILED",
    }]);

    const malformed = await fixture("bad-model", {
        predict: () => ({ action: "hard_drop", delayMs: Infinity, goalKey: "bad" }),
        record() { throw new Error("evidence failed"); },
    });
    assert.equal(malformed.tick().kind, "predicting");
    await Promise.resolve();
    assert.deepEqual(malformed.tick(), { kind: "failed", reason: "INVALID_PROPOSAL" });
    assert.equal(malformed.dispatched.length, 0);
});
