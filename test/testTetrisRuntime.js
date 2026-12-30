/**
 * 브라우저 Tetris runtime의 입력 queue, gravity, snapshot 보정, UI preview와 placement log를 검증한다.
 *
 * `installBrowserStubs`와 fake element는 Node에서 필요한 Audio/DOM 경계만 재현한다. 각 테스트는 runtime을
 * 준비해 입력 또는 snapshot을 실행하고 state와 outcome을 검증한다. 로컬 prediction 입력이 다른 piece에
 * 재사용되지 않고, authoritative correction 뒤에도 stale queue·animation callback이 남지 않는 것이 핵심이다.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { validatePlacementDecisionLog } = require(
    "../dist/server/server/validators/gameLogValidator.js"
);

function installBrowserStubs() {
    globalThis.__audioPlayCalls = [];
    globalThis.Audio = class {
        constructor(src) {
            this.src = src;
            this.loop = false;
            this.volume = 1;
            this.currentTime = 0;
        }

        play() {
            globalThis.__audioPlayCalls.push(this.src);
            return Promise.resolve();
        }

        pause() {}
    };

    globalThis.localStorage = {
        getItem() {
            return null;
        },
        setItem() {},
    };
}

async function loadRuntime() {
    installBrowserStubs();
    const [{ createTetrisRuntime: createRuntime }, { INPUT_ACTION }] = await Promise.all([
        import("../src/client/game/runtime/tetris.ts"),
        import("../src/client/game/runtime/input.ts"),
    ]);

    function createTetrisRuntime(options = {}) {
        const placementLogs = [];
        const game = createRuntime({ ...options, placementDecisionRecorder(log) {
            placementLogs.push(log);
            options.placementDecisionRecorder?.(log);
        } });
        const init = game.init;
        game.init = options => { placementLogs.length = 0; init(options); };
        return Object.assign(game, { placementLogs });
    }
    return { createTetrisRuntime, INPUT_ACTION };
}

test("같은 runtime 재시작은 이전 combo/B2B를 초기화하고 snapshot 복구는 보존한다", async t => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init({ autoStart: false });
    game.applySnapshot({ ...game.getSnapshot(), score: 999, combo: 3, backToBack: true });
    assert.equal(game.getSnapshot().combo, 3);
    assert.equal(game.getSnapshot().backToBack, true);
    game.init({ autoStart: false });
    assert.equal(game.getSnapshot().score, 0);
    assert.equal(game.getSnapshot().combo, -1);
    assert.equal(game.getSnapshot().backToBack, false);
});

function waitForTick(game, targetTick) {
    return new Promise((resolve, reject) => {
        const startedAt = Date.now();
        const timer = setInterval(() => {
            if (game.runtime.currentTick >= targetTick) {
                clearInterval(timer);
                resolve();
                return;
            }

            if (Date.now() - startedAt > 200) {
                clearInterval(timer);
                reject(new Error(`Timed out waiting for tick ${targetTick}`));
            }
        }, 5);
    });
}

function createEmptyBoard() {
    return Array.from({ length: 40 }, () => Array(10).fill(null));
}

async function advanceAutomaticGravity(game, elapsedMs = 500) {
    const targetTick = game.runtime.currentTick + 1;
    game.runtime.lastTickAt -= elapsedMs;
    game.runtime.lockUpdatedAt -= elapsedMs;
    await waitForTick(game, targetTick);
}

function createFakeCanvas() {
    const canvas = {};
    const context = {
        canvas,
        beginPath() {},
        clearRect() {},
        fill() {},
        fillRect() {},
        lineTo() {},
        moveTo() {},
        restore() {},
        roundRect() {},
        save() {},
        scale() {},
        stroke() {},
        translate() {},
    };
    canvas.getContext = () => context;
    return canvas;
}

test("enqueueInput은 현재 조각과 다른 pieceIndex 입력을 적용하지 않는다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const before = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, before.pieceIndex + 1);

    await waitForTick(game, targetTick);

    const after = game.getSnapshot();
    assert.equal(after.activePiece.col, before.activePiece.col);
    assert.equal(after.pieceIndex, before.pieceIndex);
    assert.equal(outcomes.length, 1);
    assert.equal(outcomes[0].applied, false);
    assert.equal(outcomes[0].reason, "PIECE_INDEX_MISMATCH");
    assert.deepEqual(outcomes[0].activePieceBefore, before.activePiece);
    assert.deepEqual(outcomes[0].activePieceAfter, before.activePiece);
});

test("enqueueInput은 현재 조각과 같은 pieceIndex 입력을 적용한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const before = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, before.pieceIndex);

    await waitForTick(game, targetTick);

    const after = game.getSnapshot();
    assert.equal(after.activePiece.col, before.activePiece.col - 1);
    assert.equal(after.pieceIndex, before.pieceIndex);
    assert.equal(outcomes.length, 1);
    assert.deepEqual(outcomes[0], {
        input: {
            action: INPUT_ACTION.MOVE_LEFT,
            tick: targetTick,
            pieceIndex: before.pieceIndex,
        },
        applied: true,
        placementCommitted: false,
        reason: null,
        activePieceBefore: before.activePiece,
        activePieceAfter: after.activePiece,
    });
});

test("벽에 막힌 move_left는 applied false outcome을 남긴다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const baseSnapshot = game.getSnapshot();
    const activePiece = {
        pieceType: "square",
        rotation: 0,
        row: 20,
        col: 0,
    };
    game.applySnapshot({
        ...baseSnapshot,
        board: createEmptyBoard(),
        activePiece,
        pieceQueue: ["bar", "tree"],
        phase: "playing",
    }, { resumeGravity: true });
    const targetTick = game.runtime.currentTick + 1;

    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, game.runtime.pieceIndex);
    await waitForTick(game, targetTick);

    assert.equal(outcomes.length, 1);
    assert.equal(outcomes[0].applied, false);
    assert.equal(outcomes[0].reason, "MOVE_RETRY");
    assert.deepEqual(outcomes[0].activePieceBefore, activePiece);
    assert.deepEqual(outcomes[0].activePieceAfter, activePiece);
});

test("enqueueInput은 pieceIndex가 없는 로컬 입력을 기존처럼 적용한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const before = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick);

    await waitForTick(game, targetTick);

    const after = game.getSnapshot();
    assert.equal(after.activePiece.col, before.activePiece.col - 1);
    assert.equal(after.pieceIndex, before.pieceIndex);
});

test("enqueueInput은 soft drop 입력으로 현재 조각을 한 칸 내린다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const before = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.SOFT_DROP, targetTick, before.pieceIndex);

    await waitForTick(game, targetTick);

    const after = game.getSnapshot();
    assert.equal(after.activePiece.row, before.activePiece.row + 1);
    assert.equal(outcomes[0].applied, true);
    assert.equal(outcomes[0].placementCommitted, false);
});

test("automatic gravity는 착지 후 500ms 고정 예산을 소비한다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const initialSnapshot = game.getSnapshot();
    const groundedPiece = {
        pieceType: "square",
        rotation: 0,
        row: 38,
        col: 4,
    };
    game.applySnapshot({
        ...initialSnapshot,
        board: createEmptyBoard(),
        activePiece: groundedPiece,
        pieceQueue: ["bar", "tree"],
        phase: "playing",
    }, { resumeGravity: true });
    const pieceIndex = game.runtime.pieceIndex;

    await advanceAutomaticGravity(game, 100);

    const afterFirstBlocked = game.getSnapshot();
    assert.deepEqual(afterFirstBlocked.activePiece, groundedPiece);
    assert.equal(afterFirstBlocked.pieceIndex, pieceIndex);
    assert.equal(afterFirstBlocked.board.flat().includes("square"), false);
    assert.equal(game.getSnapshot().lockDelay.hasTouchedGround, true);

    await advanceAutomaticGravity(game);

    const afterSecondBlocked = game.getSnapshot();
    assert.equal(afterSecondBlocked.pieceIndex, pieceIndex + 1);
    assert.equal(afterSecondBlocked.activePiece.pieceType, "bar");
    assert.equal(game.getSnapshot().lockDelay.resetCount, 0);
    assert.deepEqual(
        afterSecondBlocked.board.slice(38).map(row => row.slice(4, 6)),
        [["square", "square"], ["square", "square"]],
    );
});

test("새 최저 row로 하강하면 고정 예산을 갱신한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const ledgeBoard = createEmptyBoard();
    ledgeBoard[39][5] = "stack";
    const ledgePiece = {
        pieceType: "square",
        rotation: 0,
        row: 37,
        col: 4,
    };
    game.applySnapshot({
        ...game.getSnapshot(),
        board: ledgeBoard,
        activePiece: ledgePiece,
        pieceQueue: ["bar", "tree"],
        phase: "playing",
    }, { resumeGravity: true });
    const pieceIndex = game.runtime.pieceIndex;

    await advanceAutomaticGravity(game, 100);
    assert.equal(game.getSnapshot().pieceIndex, pieceIndex);
    assert.equal(game.getSnapshot().lockDelay.hasTouchedGround, true);

    const moveTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, moveTick, pieceIndex);
    await waitForTick(game, moveTick);
    assert.equal(game.getSnapshot().activePiece.col, 3);

    await advanceAutomaticGravity(game);
    assert.equal(game.getSnapshot().activePiece.row, 38);
    assert.equal(game.getSnapshot().lockDelay.resetCount, 0);

    await advanceAutomaticGravity(game, 100);
    assert.equal(game.getSnapshot().pieceIndex, pieceIndex);
    assert.equal(game.getSnapshot().board.flat().includes("square"), false);
    assert.equal(game.getSnapshot().lockDelay.hasTouchedGround, true);

    await advanceAutomaticGravity(game);
    assert.equal(game.getSnapshot().pieceIndex, pieceIndex + 1);
    assert.equal(game.getSnapshot().activePiece.pieceType, "bar");
    assert.equal(game.getSnapshot().lockDelay.resetCount, 0);
});

test("enqueueInput은 rotate 입력으로 현재 조각을 회전한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const before = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.ROTATE, targetTick, before.pieceIndex);

    await waitForTick(game, targetTick);

    const after = game.getSnapshot();
    assert.equal(after.activePiece.rotation, (before.activePiece.rotation + 1) % 4);
    assert.equal(outcomes[0].applied, true);
    assert.equal(outcomes[0].reason, null);
});

test("enqueueInput은 rotate_ccw 입력으로 현재 조각을 반시계 방향 회전한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const before = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.ROTATE_CCW, targetTick, before.pieceIndex);

    await waitForTick(game, targetTick);

    assert.equal(game.getSnapshot().activePiece.rotation, (before.activePiece.rotation + 3) % 4);
});

test("wall kick 회전 성공은 applied true outcome을 남긴다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const baseSnapshot = game.getSnapshot();
    game.applySnapshot({
        ...baseSnapshot,
        board: createEmptyBoard(),
        activePiece: {
            pieceType: "tree",
            rotation: 1,
            row: 20,
            col: -1,
        },
        pieceQueue: ["bar", "square"],
        phase: "playing",
    }, { resumeGravity: true });
    const targetTick = game.runtime.currentTick + 1;

    game.enqueueInput(INPUT_ACTION.ROTATE, targetTick, game.runtime.pieceIndex);
    await waitForTick(game, targetTick);

    assert.equal(outcomes[0].applied, true);
    assert.equal(outcomes[0].reason, null);
    assert.equal(outcomes[0].activePieceAfter.rotation, 2);
    assert.equal(outcomes[0].activePieceAfter.col, 0);
});

test("모든 wall kick이 막힌 rotate는 applied false outcome을 남긴다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const activePiece = {
        pieceType: "tree",
        rotation: 0,
        row: 24,
        col: 3,
    };
    const blockedBoard = Array.from({ length: 40 }, () => Array(10).fill("garbage"));
    for (const [row, col] of [[24, 4], [25, 3], [25, 4], [25, 5]]) {
        blockedBoard[row][col] = null;
    }
    game.applySnapshot({
        ...game.getSnapshot(),
        board: blockedBoard,
        activePiece,
        pieceQueue: ["bar", "square"],
        phase: "playing",
    }, { resumeGravity: true });
    const targetTick = game.runtime.currentTick + 1;

    game.enqueueInput(INPUT_ACTION.ROTATE, targetTick, game.runtime.pieceIndex);
    await waitForTick(game, targetTick);

    assert.equal(outcomes[0].applied, false);
    assert.equal(outcomes[0].reason, "MOVE_RETRY");
    assert.deepEqual(outcomes[0].activePieceAfter, activePiece);
});

test("막힌 soft_drop은 유예를 유지하고 hard_drop은 고정 outcome을 남긴다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();

    await t.test("soft_drop 유예", async () => {
        const outcomes = [];
        const game = createTetrisRuntime({
            rng: () => 0,
            inputOutcomeRecorder(outcome) {
                outcomes.push(outcome);
            },
        });
        try {
            game.init({ autoStart: true });
            game.applySnapshot({
                ...game.getSnapshot(),
                board: createEmptyBoard(),
                activePiece: {
                    pieceType: "square",
                    rotation: 0,
                    row: 38,
                    col: 4,
                },
                pieceQueue: ["bar", "tree"],
                phase: "playing",
            }, { resumeGravity: true });
            const pieceIndex = game.runtime.pieceIndex;
            const targetTick = game.runtime.currentTick + 1;

            game.enqueueInput(INPUT_ACTION.SOFT_DROP, targetTick, pieceIndex);
            await waitForTick(game, targetTick);

            assert.equal(outcomes[0].applied, true);
            assert.equal(outcomes[0].placementCommitted, false);
            assert.equal(game.getSnapshot().pieceIndex, pieceIndex);
            assert.equal(game.getSnapshot().lockDelay.hasTouchedGround, true);
            assert.equal(outcomes[0].reason, null);
            assert.equal(outcomes[0].input.pieceIndex, pieceIndex);
        } finally {
            game.destroy();
        }
    });

    await t.test("hard_drop", async () => {
        const outcomes = [];
        const game = createTetrisRuntime({
            rng: () => 0,
            inputOutcomeRecorder(outcome) {
                outcomes.push(outcome);
            },
        });
        try {
            game.init({ autoStart: true });
            const pieceIndex = game.runtime.pieceIndex;
            const targetTick = game.runtime.currentTick + 1;

            game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, pieceIndex);
            await waitForTick(game, targetTick);

            assert.equal(outcomes[0].applied, true);
            assert.equal(outcomes[0].placementCommitted, true);
            assert.equal(outcomes[0].reason, null);
            assert.equal(outcomes[0].input.pieceIndex, pieceIndex);
        } finally {
            game.destroy();
        }
    });
});

test("정상 hold는 true이고 같은 drop의 두 번째 hold는 false다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const outcomes = [];
    const game = createTetrisRuntime({
        rng: () => 0,
        inputOutcomeRecorder(outcome) {
            outcomes.push(outcome);
        },
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const pieceIndex = game.runtime.pieceIndex;
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HOLD, targetTick, pieceIndex);
    game.enqueueInput(INPUT_ACTION.HOLD, targetTick, pieceIndex);

    await waitForTick(game, targetTick);

    assert.deepEqual(outcomes.map(outcome => ({
        applied: outcome.applied,
        placementCommitted: outcome.placementCommitted,
        reason: outcome.reason,
    })), [
        { applied: true, placementCommitted: false, reason: null },
        { applied: false, placementCommitted: false, reason: "HOLD_NOT_AVAILABLE" },
    ]);
    assert.equal(game.getSnapshot().lockDelay.resetCount, 0);
});

test("enqueueInput은 같은 tick에 과도하게 입력을 쌓지 않는다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });

    const snapshot = game.getSnapshot();
    const targetTick = game.runtime.currentTick + 1;
    const acceptedInputs = [
        game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, snapshot.pieceIndex),
        game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, snapshot.pieceIndex),
        game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, snapshot.pieceIndex),
        game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, snapshot.pieceIndex),
    ];
    const rejectedInput = game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, snapshot.pieceIndex);

    assert.equal(acceptedInputs.every(Boolean), true);
    assert.equal(rejectedInput, null);
});

test("applySnapshot은 snapshot의 pieceIndex를 runtime에 반영한다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({
        rng: () => 0,
    });
    t.after(() => game.destroy());

    game.init({ autoStart: false });

    const before = game.getSnapshot();
    game.applySnapshot({
        ...before,
        score: 40,
        lines: 3,
        tick: before.tick + 10,
        pieceIndex: before.pieceIndex + 3,
    });

    const after = game.getSnapshot();
    assert.equal(after.score, 40);
    assert.equal(after.lines, 3);
    assert.equal(game.getDisplaySnapshot().score, 40);
    assert.equal(game.getDisplaySnapshot().lines, 3);
    assert.equal(after.tick, before.tick + 10);
    assert.equal(after.pieceIndex, before.pieceIndex + 3);
    assert.equal(game.runtime.pieceIndex, before.pieceIndex + 3);
    assert.equal(game.getSnapshot().lockDelay.resetCount, 0);
});

test("applySnapshot은 resumeGravity 옵션과 playing phase가 함께 있을 때만 중력을 재개한다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        phase: "playing",
    }, { resumeGravity: true });

    assert.equal(game.runtime.gravityRunning, true);
});

test("line clear presentation은 gameplay state와 중력을 바꾸지 않고 효과음 없이 끝난다", async (t) => {
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;
    const originalGetComputedStyle = globalThis.getComputedStyle;
    let animationCallback = null;
    globalThis.requestAnimationFrame = (callback) => {
        animationCallback = callback;
        return 1;
    };
    globalThis.cancelAnimationFrame = () => {};
    globalThis.getComputedStyle = () => ({
        getPropertyValue() {
            return "";
        },
    });
    t.after(() => {
        globalThis.requestAnimationFrame = originalRequestAnimationFrame;
        globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
        globalThis.getComputedStyle = originalGetComputedStyle;
    });

    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        boardCanvasEl: createFakeCanvas(),
        rng: () => 0,
    });
    t.after(() => game.destroy());
    game.init({ autoStart: false });
    const pieceIndex = game.getSnapshot().pieceIndex;
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, 10, pieceIndex);
    const stateBefore = game.getSnapshot();
    const pendingInputCountBefore = game.getPendingInputCount();
    const boardBeforeClear = createEmptyBoard();
    boardBeforeClear[39] = Array(10).fill("bar");
    const audioCallCountBefore = globalThis.__audioPlayCalls.length;

    const didPlay = game.playLineClearPresentation({
        rows: [39],
        board: boardBeforeClear,
    });

    assert.equal(didPlay, true);
    assert.deepEqual(game.getSnapshot(), stateBefore);
    assert.equal(game.getPendingInputCount(), pendingInputCountBefore);
    assert.equal(game.runtime.gravityRunning, false);
    assert.equal(globalThis.__audioPlayCalls.length, audioCallCountBefore);

    animationCallback(performance.now() + 400);

    assert.deepEqual(game.getSnapshot(), stateBefore);
    assert.equal(game.getPendingInputCount(), pendingInputCountBefore);
    assert.equal(game.runtime.gravityRunning, false);
    assert.equal(globalThis.__audioPlayCalls.length, audioCallCountBefore);
});

test("authoritative correction은 local tick을 되감거나 이전 입력으로 새 hard drop을 막지 않는다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const correctionBase = {
        ...game.getSnapshot(),
        board: createEmptyBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 20,
            col: 4,
        },
        pieceQueue: ["bar", "tree"],
        phase: "playing",
        tick: 100,
        pieceIndex: 5,
    };
    game.applySnapshot(correctionBase, { resumeGravity: true });
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, null, 5);

    game.applySnapshot({
        ...correctionBase,
        tick: 1,
    }, { resumeGravity: true });
    const hardDropInput = game.enqueueInput(INPUT_ACTION.HARD_DROP, null, 5);

    assert.ok(hardDropInput.tick > 100);
    await waitForTick(game, hardDropInput.tick);
    assert.equal(game.getSnapshot().board[38][3], "square");
});

test("playing authoritative correction은 중단된 local input loop를 복구한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    game.stop();
    game.applySnapshot({
        ...game.getSnapshot(),
        board: createEmptyBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 20,
            col: 4,
        },
        pieceQueue: ["bar", "tree"],
        phase: "playing",
        tick: 20,
        pieceIndex: 3,
    }, { resumeGravity: true });
    const hardDropInput = game.enqueueInput(INPUT_ACTION.HARD_DROP, null, 3);

    assert.ok(game.runtime.inputTimer);
    await waitForTick(game, hardDropInput.tick);
    assert.equal(game.getSnapshot().board.flat().some(cell => cell === "square"), true);
});

test("applySnapshot은 gameOver snapshot에서 resumeGravity 요청을 무시한다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        phase: "gameOver",
    }, { resumeGravity: true });

    assert.equal(game.runtime.gravityRunning, false);
});

test("forced snapshot은 stale inputQueue와 진행 중 line clear callback을 무효화한다", async (t) => {
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;
    const originalGetComputedStyle = globalThis.getComputedStyle;
    const animationCallbacks = new Map();
    let nextAnimationFrameId = 1;
    globalThis.requestAnimationFrame = (callback) => {
        const frameId = nextAnimationFrameId;
        nextAnimationFrameId += 1;
        animationCallbacks.set(frameId, callback);
        return frameId;
    };
    globalThis.cancelAnimationFrame = (frameId) => {
        animationCallbacks.delete(frameId);
    };
    globalThis.getComputedStyle = () => ({
        getPropertyValue() {
            return "";
        },
    });
    t.after(() => {
        globalThis.requestAnimationFrame = originalRequestAnimationFrame;
        globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
        globalThis.getComputedStyle = originalGetComputedStyle;
    });

    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        boardCanvasEl: createFakeCanvas(),
        rng: () => 0,
    });
    t.after(() => game.destroy());

    const board = createEmptyBoard();
    board[39] = Array(10).fill("bar");
    board[39][4] = null;
    board[39][5] = null;
    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board,
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pieceQueue: ["bar", "tree"],
        phase: "playing",
        tick: 40,
        pieceIndex: 8,
    }, { resumeGravity: true });
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, 8);
    await waitForTick(game, targetTick);

    assert.equal(game.getSnapshot().phase, "lineClearing");
    const staleAnimationCallback = [...animationCallbacks.values()][0];
    assert.equal(typeof staleAnimationCallback, "function");

    const authoritativeBoard = createEmptyBoard();
    authoritativeBoard[39][9] = "garbage";
    game.applySnapshot({
        ...game.getSnapshot(),
        board: authoritativeBoard,
        activePiece: {
            pieceType: "tree",
            rotation: 0,
            row: 22,
            col: 3,
        },
        inputQueue: [{ action: "move_left", tick: 999, pieceIndex: 8 }],
        phase: "playing",
        score: 7,
        lines: 0,
        tick: 50,
        pieceIndex: 8,
    }, {
        resumeGravity: true,
        clearInputQueue: true,
        cancelPresentation: true,
    });
    const correctedSnapshot = game.getSnapshot();

    staleAnimationCallback(performance.now() + 400);

    assert.deepEqual(game.getSnapshot(), correctedSnapshot);
    assert.deepEqual(game.getSnapshot().board, authoritativeBoard);
    assert.equal(game.getPendingInputCount(), 0);
    assert.equal(game.runtime.gravityRunning, true);
});

test("server bag runtime은 authoritative pieceQueue 적용 시 숨은 대기 queue를 중복 보존하지 않는다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({
        autoStart: true,
        serverBagChunks: [["tree", "bar", "square", "zee", "eleft", "eright", "ess"]],
    });
    game.applySnapshot({
        ...game.getSnapshot(),
        pieceQueue: ["square", "zee"],
    }, { resumeGravity: true });

    assert.equal(game.getServerBagRemainingCount(), 2);
    assert.equal(game.runtime.gravityRunning, true);
});

test("authoritative snapshot 이후 placement_decision은 시작 조각과 최종 배치를 분리한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const placementLogs = [];
    const game = createTetrisRuntime({
        mode: "multi",
        gameId: "game-001",
        roomId: "room-001",
        playerId: "player-001",
        placementDecisionRecorder(log) {
            placementLogs.push(log);
        },
        rng: () => 0,
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board: createEmptyBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 30,
            col: 4,
        },
        pendingPiece: {
            pieceType: "square",
            rotation: 0,
            row: 30,
            col: 4,
        },
        pieceQueue: ["bar", "tree"],
        holdPieceType: "zee",
        tick: 30,
        pieceIndex: 7,
        score: 100,
        phase: "playing",
    });

    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, 7);

    await waitForTick(game, targetTick);

    const [log] = placementLogs;
    assert.equal(placementLogs.length, 1);
    assert.equal(log.eventType, "placement_decision");
    assert.equal(log.schemaVersion, 3);
    assert.equal(log.mode, "multi");
    assert.equal(log.gameId, "game-001");
    assert.equal(log.roomId, "room-001");
    assert.equal(log.playerId, "player-001");
    assert.equal(log.source, "human");
    assert.equal(log.modelType, null);
    assert.equal(log.tick, targetTick);
    assert.equal(log.pieceIndex, 7);
    assert.equal(log.boardBefore[38][4], null);
    assert.equal(log.boardAfter[38][4], "square");
    assert.equal(log.boardAfter[39][5], "square");
    assert.equal(log.activePiece.pieceType, "square");
    assert.equal(log.activePiece.row, 30);
    assert.equal(log.activePiece.col, 4);
    assert.deepEqual(log.nextQueue, ["bar", "tree"]);
    assert.equal(log.holdPiece, "zee");
    assert.deepEqual(log.inputSequence.map(input => input.action), [INPUT_ACTION.HARD_DROP]);
    assert.equal(log.inputSequence[0].pieceIndex, 7);
    assert.equal(log.selectedPlacement.pieceType, "square");
    assert.equal(log.selectedPlacement.row, 38);
    assert.equal(log.selectedPlacement.col, 4);
    assert.equal(log.placementResult.linesCleared, 0);
    assert.equal(log.placementResult.scoreBefore, 100);
    assert.equal(log.placementResult.scoreAfter, 116);
    assert.equal(log.placementResult.scoreDelta, 16);
    assert.equal(log.placementResult.gameOver, false);
    assert.deepEqual(log.metricsBefore.columnHeights, Array(10).fill(0));
    assert.equal(log.metricsAfter.aggregateHeight, 4);
    assert.equal(Number.isFinite(log.evaluation.score), true);
    assert.equal(log.evaluation.candidateCount > 0, true);
    assert.ok(log.evaluation.reason);
    assert.ok(log.aiComparison.heuristicPlacement);
    assert.equal(Number.isFinite(log.aiComparison.heuristicScore), true);
    assert.equal(log.aiComparison.userScore, log.evaluation.score);
    assert.equal(
        log.aiComparison.betterBy,
        log.aiComparison.heuristicScore - log.aiComparison.userScore,
    );
    assert.equal(typeof log.aiComparison.samePlacement, "boolean");
    assert.equal(validatePlacementDecisionLog(log).ok, true);
});

test("일반 spawn 후 hard drop 로그는 spawn 상태와 최종 locked 위치를 기록한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        mode: "multi",
        gameId: "game-spawn",
        roomId: "room-spawn",
        playerId: "player-spawn",
        rng: () => 0,
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    const spawnedPiece = game.getSnapshot().activePiece;
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, game.runtime.pieceIndex);

    await waitForTick(game, targetTick);

    const [log] = game.placementLogs;
    assert.equal(log.schemaVersion, 3);
    assert.deepEqual(
        {
            pieceType: log.activePiece.pieceType,
            rotation: log.activePiece.rotation,
            row: log.activePiece.row,
            col: log.activePiece.col,
        },
        spawnedPiece,
    );
    assert.equal(log.activePiece.row, 19);
    assert.equal(log.activePiece.col, 3);
    assert.equal(log.selectedPlacement.pieceType, spawnedPiece.pieceType);
    assert.notEqual(log.selectedPlacement.row, log.activePiece.row);
    assert.equal(validatePlacementDecisionLog(log).ok, true);
});

test("hold 후 로그는 incoming piece의 spawn 상태를 판단 시작 상태로 사용한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        mode: "multi",
        gameId: "game-hold",
        roomId: "room-hold",
        playerId: "player-hold",
    });
    t.after(() => game.destroy());

    game.init({
        autoStart: true,
        serverBagChunks: [["tree", "bar", "square", "zee", "eleft", "eright", "ess"]],
    });
    const pieceIndex = game.runtime.pieceIndex;
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HOLD, targetTick, pieceIndex);
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, pieceIndex);

    await waitForTick(game, targetTick);

    const [log] = game.placementLogs;
    assert.equal(log.activePiece.pieceType, "bar");
    assert.equal(log.activePiece.rotation, 0);
    assert.equal(log.activePiece.row, 19);
    assert.equal(log.activePiece.col, 3);
    assert.equal(log.selectedPlacement.pieceType, "bar");
    assert.notEqual(log.selectedPlacement.row, log.activePiece.row);
    assert.deepEqual(
        log.inputSequence.map(input => input.action),
        [INPUT_ACTION.HOLD, INPUT_ACTION.HARD_DROP],
    );
});

test("새 조각 spawn은 이전 조각의 판단 시작 상태를 재사용하지 않는다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        mode: "multi",
        gameId: "game-sequence",
        roomId: "room-sequence",
        playerId: "player-sequence",
    });
    t.after(() => game.destroy());

    game.init({
        autoStart: true,
        serverBagChunks: [["tree", "bar", "square", "zee", "eleft", "eright", "ess"]],
    });
    const firstTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, firstTick, game.runtime.pieceIndex);
    await waitForTick(game, firstTick);

    const secondStart = game.getSnapshot().activePiece;
    const secondPieceIndex = game.runtime.pieceIndex;
    const secondTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, secondTick, secondPieceIndex);
    await waitForTick(game, secondTick);

    const [firstLog, secondLog] = game.placementLogs;
    assert.equal(firstLog.activePiece.pieceType, "tree");
    assert.equal(secondStart.pieceType, "bar");
    assert.deepEqual(
        {
            pieceType: secondLog.activePiece.pieceType,
            rotation: secondLog.activePiece.rotation,
            row: secondLog.activePiece.row,
            col: secondLog.activePiece.col,
        },
        secondStart,
    );
});

test("init reset과 gameOver snapshot은 판단 시작 메타데이터를 정리한다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    assert.ok(game.runtime.decisionStartPiece);

    game.init({ autoStart: false });
    assert.equal(game.runtime.decisionStartPiece, null);

    game.applySnapshot({
        ...game.getSnapshot(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 24,
            col: 3,
        },
        phase: "playing",
    });
    assert.equal(game.runtime.decisionStartPiece.row, 24);

    game.applySnapshot({
        ...game.getSnapshot(),
        phase: "gameOver",
    });
    assert.equal(game.runtime.decisionStartPiece, null);
});

test("판단 시작 상태가 없어도 40행 로그를 구버전으로 낮추지 않는다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        mode: "multi",
        gameId: "game-fallback",
        roomId: "room-fallback",
        playerId: "player-fallback",
        rng: () => 0,
    });
    t.after(() => game.destroy());

    game.init({ autoStart: true });
    game.runtime.decisionStartPiece = null;
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, game.runtime.pieceIndex);

    await waitForTick(game, targetTick);

    const [log] = game.placementLogs;
    assert.equal(log.schemaVersion, 3);
    assert.equal(log.activePiece, undefined);
    assert.ok(log.selectedPlacement);
    assert.equal(log.source, "human");
    assert.equal(log.evaluation, undefined);
    assert.equal(log.aiComparison, undefined);
    assert.equal(validatePlacementDecisionLog(log).ok, false);
});

test("placement_decision boardAfter는 line clear 반영 후 보드를 저장한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        rng: () => 0,
    });
    t.after(() => game.destroy());

    const board = createEmptyBoard();
    board[39] = Array(10).fill("bar");
    board[39][4] = null;
    board[39][5] = null;

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board,
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pendingPiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        tick: 40,
        pieceIndex: 8,
        score: 0,
        phase: "playing",
    });

    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, 8);

    await waitForTick(game, targetTick);

    const [log] = game.placementLogs;
    assert.equal(log.boardBefore[39][0], "bar");
    assert.equal(log.boardBefore[39][4], null);
    assert.equal(log.placementResult.linesCleared, 1);
    assert.equal(log.placementResult.scoreBefore, 0);
    assert.equal(log.placementResult.scoreAfter, 10);
    assert.equal(log.placementResult.scoreDelta, 10);
    assert.equal(game.getDisplaySnapshot().score, 10);
    assert.equal(game.getDisplaySnapshot().lines, 1);
    assert.equal(game.getSnapshot().lines, 1);
    assert.equal(log.boardAfter[39][4], "square");
    assert.equal(log.boardAfter[39][5], "square");
});

test("authoritative pending garbage는 React 표시 snapshot의 incoming 수를 갱신한다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({
        rng: () => 0,
    });
    t.after(() => game.destroy());

    game.init({ autoStart: false });
    game.setAuthoritativePendingGarbageLines(3);

    assert.equal(game.getDisplaySnapshot().pendingGarbageLines, 3);

    game.setAuthoritativePendingGarbageLines(0);

    assert.equal(game.getDisplaySnapshot().pendingGarbageLines, 0);
});

test("placement_decision은 line clear 결과로 garbage attackLines를 기록한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    const board = createEmptyBoard();
    for (let row = 36; row <= 39; row++) {
        board[row] = Array(10).fill("square");
        board[row][4] = null;
    }

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board,
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pendingPiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        tick: 50,
        pieceIndex: 9,
        phase: "playing",
    });

    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, 9);

    await waitForTick(game, targetTick);

    const [log] = game.placementLogs;

    assert.equal(log.placementResult.linesCleared, 4);
    assert.equal(log.placementResult.rawAttackLines, 4);
    assert.equal(log.placementResult.attackLines, 4);
    assert.equal(log.placementResult.canceledGarbageLines, 0);
    assert.equal(log.placementResult.incomingGarbageLines, 0);
    assert.equal(log.placementResult.appliedGarbageLines, 0);
});

test("실제 회전 뒤 낙하한 hard drop은 T-Spin 자격을 해제하고 제자리 확정은 유지한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    for (const mode of ["single", "multiplayer"]) {
        for (const distance of [0, 1, 13]) {
            for (const drop of ["hard", "soft"]) {
                await t.test(`${mode} ${drop} ${distance}칸`, async () => {
                    const game = createTetrisRuntime({ mode, rng: () => 0 });
                    try {
                        game.init({ autoStart: true });
                        const board = createEmptyBoard();
                        board[37][3] = board[39][3] = board[39][5] = "square";
                        const piece = { pieceType: "tree", rotation: 0, row: 37 - distance, col: 3 };
                        game.applySnapshot({
                            ...game.getSnapshot(), board, activePiece: piece, pendingPiece: piece,
                            score: 0, phase: "playing",
                        });
                        const press = async action => {
                            const tick = game.runtime.currentTick + 1;
                            game.enqueueInput(action, tick, game.getSnapshot().pieceIndex);
                            await waitForTick(game, tick);
                        };
                        await press(INPUT_ACTION.ROTATE);
                        assert.equal(game.getSnapshot().activePiece.rotation, 1);
                        if (drop === "soft") {
                            for (let row = 0; row < distance; row++) await press(INPUT_ACTION.SOFT_DROP);
                        }
                        await press(INPUT_ACTION.HARD_DROP);
                        const [log] = game.placementLogs;
                        assert.equal(log.selectedPlacement.row, 37);
                        assert.equal(log.placementResult.isTSpin, distance === 0);
                        assert.equal(log.placementResult.scoreDelta,
                            drop === "hard" ? distance * 2 : 0);
                    } finally {
                        game.destroy();
                    }
                });
            }
        }
    }
});

test("placement_decision은 T-Spin Single 결과로 garbage attackLines를 기록한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    const board = createEmptyBoard();
    board[38][4] = "square";
    board[38][6] = "square";
    board[39] = Array(10).fill("square");
    board[39][4] = null;
    board[39][5] = null;
    board[39][6] = null;

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board,
        activePiece: {
            pieceType: "tree",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pendingPiece: {
            pieceType: "tree",
            rotation: 0,
            row: 38,
            col: 4,
        },
        spinRotation: { lastKickIndex: 0, usedKick5: false },
        tick: 55,
        pieceIndex: 10,
        score: 0,
        phase: "playing",
    });

    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, 10);

    await waitForTick(game, targetTick);

    const [log] = game.placementLogs;

    assert.equal(log.placementResult.linesCleared, 1);
    assert.equal(log.placementResult.isTSpin, true);
    assert.equal(log.placementResult.rawAttackLines, 2);
    assert.equal(log.placementResult.attackLines, 2);
    assert.equal(log.placementResult.scoreDelta, 50);
});

test("실제 T 회전의 Mini·Full 결과와 보상은 싱글·멀티 예측·서버가 일치한다", async () => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const { loadGameCore } = require("../dist/server/server/services/gameCoreLoader.js");
    const { applyAuthoritativeInput } = require("../dist/server/server/services/playerGameplayStep.js");
    const core = await loadGameCore();
    for (const mode of ["single", "multiplayer"]) {
        for (const fixture of [
            { type: "mini", lines: 0, score: 0, attack: 0 },
            { type: "mini", lines: 1, score: 10, attack: 1 },
            { type: "full", lines: 1, score: 50, attack: 2 },
            { type: "mini", lines: 2, score: 20, attack: 2 },
        ]) {
            const game = createTetrisRuntime({ mode, rng: () => 0 });
            try {
                game.init({ autoStart: true });
                const board = createEmptyBoard();
                let piece = { pieceType: "tree", rotation: 0, row: 37, col: 3 };
                if (fixture.lines === 0) {
                    board[37][3] = board[39][3] = board[39][5] = "square";
                } else if (fixture.lines === 1) {
                    piece.rotation = 3;
                    board[38] = Array(10).fill("square");
                    for (const col of [3, 4, 5]) board[38][col] = null;
                    board[37][3] = board[39][3] = board[39][5] = "square";
                    if (fixture.type === "full") board[37][5] = "square";
                } else {
                    piece = { pieceType: "tree", rotation: 0, row: 38, col: 4 };
                    board[37] = Array(10).fill("square");
                    board[37][4] = null;
                    board[38] = Array(10).fill("square");
                    board[38][4] = board[38][5] = null;
                    board[39][3] = "square";
                }
                game.applySnapshot({ ...game.getSnapshot(), board, activePiece: piece, pendingPiece: piece,
                    score: 0, combo: -1, backToBack: false });
                const server = { ...game.getSnapshot(), board: board.map(row => [...row]),
                    activePiece: { ...piece }, pendingPiece: { ...piece }, pendingGarbageQueue: [], currentTick: 0 };
                let expected;
                for (const [action, serverAction] of [[INPUT_ACTION.ROTATE, "rotate"], [INPUT_ACTION.HARD_DROP, "hard_drop"]]) {
                    expected = applyAuthoritativeInput(server, { action: serverAction }, core);
                    const tick = game.runtime.currentTick + 1;
                    game.enqueueInput(action, tick, game.getSnapshot().pieceIndex);
                    await waitForTick(game, tick);
                }
                const [log] = game.placementLogs;
                for (const result of [log.placementResult, expected.placementResult]) {
                    assert.equal(result.tSpinType, fixture.type, `${mode} ${fixture.lines}줄`);
                    assert.equal(result.isTSpin, true);
                    assert.equal(result.linesCleared, fixture.lines);
                    assert.equal(result.scoreDelta, fixture.score);
                    assert.equal(result.rawAttackLines, fixture.attack);
                }
                assert.deepEqual(log.boardAfter, server.board);
            } finally { game.destroy(); }
        }
    }
});

test("5번째 킥 승격은 연속 회전·실패 입력에 유지되고 이동·hold·재시작에 해제된다", async () => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    try {
        game.init({ autoStart: true });
        const board = createEmptyBoard();
        for (const [col, row] of [[4, 26], [3, 24], [2, 26], [2, 28]]) board[row][col] = "square";
        const piece = { pieceType: "tree", rotation: 0, row: 24, col: 3 };
        game.applySnapshot({ ...game.getSnapshot(), board, activePiece: piece, pendingPiece: piece });
        const press = async action => {
            const tick = game.runtime.currentTick + 1;
            game.enqueueInput(action, tick, game.getSnapshot().pieceIndex);
            await waitForTick(game, tick);
        };
        await press(INPUT_ACTION.ROTATE);
        assert.deepEqual(game.getSnapshot().spinRotation, { lastKickIndex: 4, usedKick5: true });
        const saved = game.getSnapshot();
        await press(INPUT_ACTION.ROTATE);
        assert.deepEqual(game.getSnapshot().spinRotation, { lastKickIndex: 0, usedKick5: true });
        await press(INPUT_ACTION.MOVE_LEFT);
        assert.deepEqual(game.getSnapshot().spinRotation, { lastKickIndex: 0, usedKick5: true });
        await press(INPUT_ACTION.HARD_DROP);
        assert.equal(game.placementLogs[0].placementResult.tSpinType, "full");
        assert.equal(game.getSnapshot().spinRotation, null);
        game.applySnapshot(saved);
        saved.spinRotation.usedKick5 = false;
        assert.equal(game.getSnapshot().spinRotation.usedKick5, true);
        await press(INPUT_ACTION.SOFT_DROP);
        assert.equal(game.getSnapshot().spinRotation, null);
        game.applySnapshot({ ...saved, board: createEmptyBoard(),
            spinRotation: { lastKickIndex: 4, usedKick5: true } });
        await press(INPUT_ACTION.MOVE_RIGHT);
        assert.equal(game.getSnapshot().spinRotation, null);
        game.applySnapshot({ ...saved, spinRotation: { lastKickIndex: 4, usedKick5: true } });
        await press(INPUT_ACTION.HOLD);
        assert.equal(game.getSnapshot().spinRotation, null);
        game.init({ autoStart: false });
        assert.equal(game.getSnapshot().spinRotation, null);
    } finally { game.destroy(); }
});

test("runtime은 back-to-back Tetris bonus를 placementResult에 반영한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    const firstTetrisBoard = createEmptyBoard();
    for (let row = 36; row <= 39; row++) {
        firstTetrisBoard[row] = Array(10).fill("square");
        firstTetrisBoard[row][4] = null;
    }

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board: firstTetrisBoard,
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pendingPiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        tick: 75,
        pieceIndex: 12,
        phase: "playing",
    });

    const firstTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, firstTick, 12);

    await waitForTick(game, firstTick);

    game.applySnapshot({
        ...game.getSnapshot(),
        board: createEmptyBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pendingPiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        tick: game.runtime.currentTick,
        pieceIndex: 13,
        phase: "playing",
    });

    const noClearTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, noClearTick, 13);

    await waitForTick(game, noClearTick);

    const secondTetrisBoard = createEmptyBoard();
    for (let row = 36; row <= 39; row++) {
        secondTetrisBoard[row] = Array(10).fill("square");
        secondTetrisBoard[row][4] = null;
    }

    game.applySnapshot({
        ...game.getSnapshot(),
        board: secondTetrisBoard,
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pendingPiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        tick: game.runtime.currentTick,
        pieceIndex: 14,
        phase: "playing",
    });

    const secondTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, secondTick, 14);

    await waitForTick(game, secondTick);

    const logs = game.placementLogs;
    const firstLog = logs[0];
    const secondLog = logs[2];

    assert.equal(firstLog.placementResult.rawAttackLines, 4);
    assert.equal(secondLog.placementResult.rawAttackLines, 5);
    assert.equal(secondLog.placementResult.backToBack, true);
});

test("runtime은 일반 line clear로 back-to-back이 끊긴 뒤 다음 Tetris에 bonus를 붙이지 않는다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    function createTetrisBoard() {
        const board = createEmptyBoard();
        for (let row = 36; row <= 39; row++) {
            board[row] = Array(10).fill("square");
            board[row][4] = null;
        }
        return board;
    }

    function createDoubleClearBoard() {
        const board = createEmptyBoard();
        board[38] = Array(10).fill("square");
        board[39] = Array(10).fill("square");
        board[38][4] = null;
        board[38][5] = null;
        board[39][4] = null;
        board[39][5] = null;
        return board;
    }

    async function lockPiece({ board, activePiece, pieceIndex }) {
        game.applySnapshot({
            ...game.getSnapshot(),
            board,
            activePiece,
            pendingPiece: activePiece,
            tick: game.runtime.currentTick,
            pieceIndex,
            phase: "playing",
        });

        const targetTick = game.runtime.currentTick + 1;
        game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, pieceIndex);

        await waitForTick(game, targetTick);
    }

    game.init({ autoStart: true });

    await lockPiece({
        board: createTetrisBoard(),
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pieceIndex: 17,
    });

    await lockPiece({
        board: createDoubleClearBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pieceIndex: 18,
    });

    await lockPiece({
        board: createEmptyBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pieceIndex: 19,
    });

    await lockPiece({
        board: createTetrisBoard(),
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pieceIndex: 20,
    });

    const logs = game.placementLogs;
    const firstTetrisLog = logs[0];
    const doubleLog = logs[1];
    const finalTetrisLog = logs[3];

    assert.equal(firstTetrisLog.placementResult.rawAttackLines, 4);
    assert.equal(doubleLog.placementResult.linesCleared, 2);
    assert.equal(doubleLog.placementResult.backToBack, true);
    assert.equal(finalTetrisLog.placementResult.rawAttackLines, 4);
    assert.equal(finalTetrisLog.placementResult.backToBack, false);
});

test("runtime은 combo bonus를 placementResult rawAttackLines에 반영한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    function createDoubleClearBoard() {
        const board = createEmptyBoard();
        board[38] = Array(10).fill("square");
        board[39] = Array(10).fill("square");
        board[38][4] = null;
        board[38][5] = null;
        board[39][4] = null;
        board[39][5] = null;
        return board;
    }

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board: createDoubleClearBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pendingPiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        tick: 76,
        pieceIndex: 15,
        phase: "playing",
    });

    const firstTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, firstTick, 15);

    await waitForTick(game, firstTick);

    game.applySnapshot({
        ...game.getSnapshot(),
        board: createDoubleClearBoard(),
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pendingPiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        tick: game.runtime.currentTick,
        pieceIndex: 16,
        phase: "playing",
    });

    const secondTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, secondTick, 16);

    await waitForTick(game, secondTick);

    const logs = game.placementLogs;
    const firstLog = logs[0];
    const secondLog = logs[1];

    assert.equal(firstLog.placementResult.linesCleared, 2);
    assert.equal(firstLog.placementResult.rawAttackLines, 1);
    assert.equal(firstLog.placementResult.backToBack, false);
    assert.equal(secondLog.placementResult.linesCleared, 2);
    assert.equal(secondLog.placementResult.rawAttackLines, 2);
    assert.equal(secondLog.placementResult.backToBack, false);
});

test("runtime은 연속 Tetris에 combo와 back-to-back 보너스를 적용한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());

    function createTetrisSetupBoard() {
        const board = createEmptyBoard();
        for (let row = 36; row <= 39; row++) {
            board[row] = Array(10).fill("square");
            board[row][4] = null;
        }
        return board;
    }

    game.init({ autoStart: true });
    game.applySnapshot({
        ...game.getSnapshot(),
        board: createTetrisSetupBoard(),
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pendingPiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        tick: 80,
        pieceIndex: 12,
        phase: "playing",
    });

    const firstTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, firstTick, 12);

    await waitForTick(game, firstTick);

    game.applySnapshot({
        ...game.getSnapshot(),
        board: createTetrisSetupBoard(),
        activePiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        pendingPiece: {
            pieceType: "bar",
            rotation: 1,
            row: 36,
            col: 2,
        },
        tick: game.runtime.currentTick,
        pieceIndex: 13,
        phase: "playing",
    });

    const secondTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, secondTick, 13);

    await waitForTick(game, secondTick);

    const logs = game.placementLogs;
    const firstLog = logs[0];
    const secondLog = logs[1];

    assert.equal(firstLog.placementResult.rawAttackLines, 4);
    assert.equal(firstLog.placementResult.combo, 0);
    assert.equal(firstLog.placementResult.backToBack, false);
    assert.equal(secondLog.placementResult.rawAttackLines, 6);
    assert.equal(secondLog.placementResult.combo, 1);
    assert.equal(secondLog.placementResult.backToBack, true);
});

test("display bridge는 HUD 불변 이동을 알리지 않고 hold와 hard drop 최종 상태만 알린다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init({ autoStart: true });

    const snapshots = [];
    game.subscribeDisplay(() => {
        snapshots.push(game.getDisplaySnapshot());
    });

    let targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.MOVE_LEFT, targetTick, game.runtime.pieceIndex);
    await waitForTick(game, targetTick);
    assert.equal(snapshots.length, 0);

    targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HOLD, targetTick, game.runtime.pieceIndex);
    await waitForTick(game, targetTick);
    assert.equal(snapshots.length, 1);
    assert.notEqual(snapshots[0].holdPieceType, null);
    assert.equal(snapshots[0].holdUsedThisDrop, true);

    snapshots.length = 0;
    targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, game.runtime.pieceIndex);
    await waitForTick(game, targetTick);
    assert.equal(snapshots.length, 1);
});

test("display bridge는 applySnapshot과 init의 최종 표시 상태만 한 번 알린다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init({ autoStart: false });

    let calls = 0;
    game.subscribeDisplay(() => {
        calls += 1;
    });
    game.applySnapshot({
        ...game.getSnapshot(),
        score: 20,
        lines: 2,
        holdPieceType: "tree",
        pieceQueue: ["bar", "square"],
        phase: "gameOver",
    });
    assert.equal(calls, 1);
    assert.deepEqual(game.getDisplaySnapshot(), {
        holdUsedThisDrop: false,
        stackRisk: "안정",
        score: 20,
        lines: 2,
        holdPieceType: "tree",
        nextPieceTypes: ["bar", "square", null, null],
        pendingGarbageLines: 0,
        phase: "gameOver",
        paused: false,
    });

    calls = 0;
    game.init({ autoStart: false });
    assert.equal(calls, 1);
    assert.equal(game.getDisplaySnapshot().phase, "playing");
});

test("pending garbage setter와 applySnapshot은 최종 display를 한 번만 알린다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init({ autoStart: false });

    const initialSnapshot = game.getDisplaySnapshot();
    let calls = 0;
    game.subscribeDisplay(() => {
        calls += 1;
    });

    game.setAuthoritativePendingGarbageLines(0);
    assert.equal(calls, 0);
    assert.equal(game.getDisplaySnapshot(), initialSnapshot);

    game.setAuthoritativePendingGarbageLines(4);
    assert.equal(calls, 1);
    assert.equal(game.getDisplaySnapshot().pendingGarbageLines, 4);

    calls = 0;
    game.applySnapshot({
        ...game.getSnapshot(),
        score: 40,
        pendingGarbageLines: 2,
    });
    assert.equal(calls, 1);
    assert.equal(game.getDisplaySnapshot().score, 40);
    assert.equal(game.getDisplaySnapshot().pendingGarbageLines, 2);
});

test("비동기 line clear와 server bag 고갈은 lineClearing과 최종 playing을 각각 알린다", async (t) => {
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;
    const originalGetComputedStyle = globalThis.getComputedStyle;
    const animationCallbacks = new Map();
    let nextAnimationFrameId = 1;
    globalThis.requestAnimationFrame = (callback) => {
        const frameId = nextAnimationFrameId++;
        animationCallbacks.set(frameId, callback);
        return frameId;
    };
    globalThis.cancelAnimationFrame = frameId => animationCallbacks.delete(frameId);
    globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({
        boardCanvasEl: createFakeCanvas(),
        rng: () => 0,
    });
    t.after(() => {
        game.destroy();
        globalThis.requestAnimationFrame = originalRequestAnimationFrame;
        globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
        globalThis.getComputedStyle = originalGetComputedStyle;
    });

    const board = createEmptyBoard();
    board[39] = Array(10).fill("bar");
    board[39][4] = null;
    board[39][5] = null;
    game.init({ autoStart: true, serverBagChunks: [["square"]] });
    game.applySnapshot({
        ...game.getSnapshot(),
        board,
        activePiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pendingPiece: {
            pieceType: "square",
            rotation: 0,
            row: 38,
            col: 4,
        },
        pieceQueue: [],
        phase: "playing",
        tick: 90,
        pieceIndex: 20,
    }, { resumeGravity: true });

    const phases = [];
    game.subscribeDisplay(() => {
        phases.push(game.getDisplaySnapshot().phase);
    });
    const targetTick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, 20);
    await waitForTick(game, targetTick);

    assert.deepEqual(phases, ["lineClearing"]);
    const animationCallback = animationCallbacks.get(game.runtime.animationFrameId);
    assert.equal(typeof animationCallback, "function");
    animationCallback(performance.now() + 400);
    assert.deepEqual(phases, ["lineClearing", "playing"]);
    assert.equal(game.getDisplaySnapshot().lines, 1);
});

for (const { mode, expectedInterval } of [
    { mode: "single", expectedInterval: 425 },
    { mode: "multi", expectedInterval: 500 },
]) {
    test(`${mode} 모드에서 10줄을 넘기면 하강 간격은 ${expectedInterval}ms다`, async (t) => {
        const originals = ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]
            .map(name => [name, globalThis[name]]);
        const frames = new Map();
        let nextFrameId = 1;
        globalThis.requestAnimationFrame = callback => { frames.set(nextFrameId, callback); return nextFrameId++; };
        globalThis.cancelAnimationFrame = frameId => frames.delete(frameId);
        globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
        const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
        const game = createTetrisRuntime({ boardCanvasEl: createFakeCanvas(), rng: () => 0, mode });
        t.after(() => {
            game.destroy();
            originals.forEach(([name, value]) => { globalThis[name] = value; });
        });

        const board = createEmptyBoard();
        board[39] = Array(10).fill("bar");
        board[39][4] = null;
        board[39][5] = null;
        const piece = { pieceType: "square", rotation: 0, row: 38, col: 4 };
        game.init({ autoStart: true, serverBagChunks: [["square"]] });
        game.applySnapshot({
            ...game.getSnapshot(),
            board,
            activePiece: piece,
            pendingPiece: piece,
            lines: 9,
            phase: "playing",
        }, { resumeGravity: true });
        assert.equal(game.getSnapshot().fallIntervalMs, 500);

        const targetTick = game.runtime.currentTick + 1;
        game.enqueueInput(INPUT_ACTION.HARD_DROP, targetTick, game.runtime.pieceIndex);
        await waitForTick(game, targetTick);
        frames.get(game.runtime.animationFrameId)(performance.now() + 400);

        assert.equal(game.getDisplaySnapshot().lines, 10);
        assert.equal(game.getSnapshot().fallIntervalMs, expectedInterval);
    });
}

test("일시정지는 중력·입력·고정 유예를 멈추고 이어서 하면 같은 상태에서 진행한다", async (t) => {
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init({ autoStart: true });
    await waitForTick(game, 1);

    game.pause();
    const paused = game.getSnapshot();
    assert.equal(game.getDisplaySnapshot().paused, true);
    game.enqueueInput(INPUT_ACTION.HARD_DROP, paused.tick + 1, paused.pieceIndex);
    await new Promise(resolve => setTimeout(resolve, 60));
    assert.deepEqual(game.getSnapshot(), paused);

    const resumedAt = performance.now();
    game.resume();
    assert.equal(game.getDisplaySnapshot().paused, false);
    assert.ok(game.runtime.lockUpdatedAt >= resumedAt);
    await waitForTick(game, paused.tick + 1);
    assert.equal(game.getSnapshot().pieceIndex, paused.pieceIndex);
});

test("종료된 게임은 일시정지하지 않고 재시작은 일시정지를 푼다", async (t) => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init({ autoStart: true });
    game.pause();
    game.init({ autoStart: true });
    assert.equal(game.getDisplaySnapshot().paused, false);
    assert.ok(game.runtime.inputTimer);

    game.stop();
    game.pause();
    assert.equal(game.getDisplaySnapshot().paused, false);
});

test("착지 효과 종료·보정·destroy는 gameplay를 다시 실행하지 않는다", async (t) => {
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancel = globalThis.cancelAnimationFrame;
    const originalStyle = globalThis.getComputedStyle;
    const frames = new Map();
    let id = 0;
    globalThis.requestAnimationFrame = callback => { frames.set(++id, callback); return id; };
    globalThis.cancelAnimationFrame = frame => frames.delete(frame);
    globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
    t.mock.method(performance, "now", () => 0);
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ boardCanvasEl: createFakeCanvas(), rng: () => 0 });
    t.after(() => {
        game.destroy();
        globalThis.requestAnimationFrame = originalRaf;
        globalThis.cancelAnimationFrame = originalCancel;
        globalThis.getComputedStyle = originalStyle;
    });
    game.init();
    async function drop() {
        const tick = game.runtime.currentTick + 1;
        game.enqueueInput(INPUT_ACTION.HARD_DROP, tick);
        await waitForTick(game, tick);
    }
    await drop();
    assert.equal(frames.size, 1);
    const afterLock = game.getSnapshot();
    assert.equal(afterLock.board.flat().filter(Boolean).length, 4);
    assert.equal(game.runtime.gravityRunning, true);
    const complete = [...frames.values()][0];
    complete(120);
    assert.equal(frames.size, 0);
    assert.deepEqual(game.getSnapshot(), afterLock);
    assert.equal(game.placementLogs.length, 1);

    await drop();
    const stale = [...frames.values()][0];
    game.applySnapshot(game.getSnapshot(), { cancelPresentation: true, resumeGravity: true });
    const corrected = game.getSnapshot();
    stale(200);
    assert.equal(frames.size, 0);
    assert.deepEqual(game.getSnapshot(), corrected);

    await drop();
    assert.equal(game.placementLogs.length, 3);
    const destroyedFrame = [...frames.values()][0];
    game.destroy();
    const destroyed = game.getSnapshot();
    destroyedFrame(200);
    assert.equal(frames.size, 0);
    assert.deepEqual(game.getSnapshot(), destroyed);
});

test("줄 삭제 효과는 350ms 뒤 한 번만 gameplay를 완료한다", async (t) => {
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancel = globalThis.cancelAnimationFrame;
    const originalStyle = globalThis.getComputedStyle;
    const frames = new Map();
    let frameId = 0;
    globalThis.requestAnimationFrame = next => { frames.set(++frameId, next); return frameId; };
    globalThis.cancelAnimationFrame = id => frames.delete(id);
    globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
    t.mock.method(performance, "now", () => 0);
    const { createTetrisRuntime, INPUT_ACTION } = await loadRuntime();
    const game = createTetrisRuntime({ boardCanvasEl: createFakeCanvas() });
    t.after(() => {
        game.destroy();
        globalThis.requestAnimationFrame = originalRaf;
        globalThis.cancelAnimationFrame = originalCancel;
        globalThis.getComputedStyle = originalStyle;
    });
    game.init();
    const board = createEmptyBoard();
    for (const row of [38, 39]) {
        board[row].fill("bar");
        board[row][4] = board[row][5] = null;
    }
    game.applySnapshot({
        ...game.getSnapshot(), board,
        activePiece: { pieceType: "square", rotation: 0, row: 20, col: 4 },
    }, { resumeGravity: true });
    const tick = game.runtime.currentTick + 1;
    game.enqueueInput(INPUT_ACTION.HARD_DROP, tick);
    await waitForTick(game, tick);
    assert.equal(game.getSnapshot().phase, "lineClearing");
    const locked = game.getSnapshot();
    frames.get(game.runtime.animationFrameId)(349);
    assert.deepEqual(game.getSnapshot(), locked);
    frames.get(game.runtime.animationFrameId)(350);
    assert.equal(game.getSnapshot().lines, 2);
    assert.equal(game.getSnapshot().score, locked.score + 20);
    assert.equal(game.getSnapshot().phase, "playing");
    assert.equal(game.runtime.gravityRunning, true);
    assert.equal(game.placementLogs.length, 1);
});

test("runtime destroy는 중복 호출과 이후 display 변경을 무시한다", async () => {
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    game.init({ autoStart: false });
    let calls = 0;
    game.subscribeDisplay(() => {
        calls += 1;
    });

    game.destroy();
    game.destroy();
    game.applySnapshot({
        ...game.getSnapshot(),
        score: 100,
        phase: "gameOver",
    });
    assert.equal(calls, 0);
});

test("입력·placement 기록은 완료 조각마다 해제되고 경기 sequence는 계속 증가한다", async t => {
    let now = 0;
    let tick;
    t.mock.method(globalThis, 'setInterval', callback => { tick = callback; return 1; });
    t.mock.method(globalThis, 'clearInterval', () => {});
    t.mock.method(performance, 'now', () => now);
    const { createTetrisRuntime } = await loadRuntime();
    const game = createTetrisRuntime({ rng: () => 0 });
    t.after(() => game.destroy());
    game.init();
    for (let index = 0; index < 1000; index++) {
        game.applySnapshot({ ...game.getSnapshot(), board: createEmptyBoard(),
            activePiece: { pieceType: 'square', rotation: 0, row: 20, col: 4 }, pieceIndex: index + 1 });
        game.enqueueInput('hard_drop'); now += 16; tick();
        assert.equal(game.runtime.inputLog.length, 0);
    }
    assert.equal(game.runtime.inputSequence, 1000);
    assert.equal(game.placementLogs.length, 1000);
    assert.equal(game.placementLogs[999].inputSequence[0].sequence, 1000);
    assert.equal(Object.hasOwn(game.runtime, 'placementDecisionLog'), false);
    assert.equal(Object.hasOwn(game, 'getPlacementDecisionLog'), false);
});

test("한 조각의 기록 상한 초과는 한 번 보고하고 잘린 로그는 저장하지 않는다", async t => {
    let now = 0;
    let tick;
    t.mock.method(globalThis, 'setInterval', callback => { tick = callback; return 1; });
    t.mock.method(globalThis, 'clearInterval', () => {});
    t.mock.method(performance, 'now', () => now);
    const { createTetrisRuntime } = await loadRuntime();
    const failures = [];
    const game = createTetrisRuntime({ rng: () => 0, onCollectionFailure: reason => failures.push(reason) });
    t.after(() => game.destroy());
    game.init();
    const snapshot = game.getSnapshot();
    for (let index = 0; index < 2000; index++) {
        game.applySnapshot(snapshot, { resumeGravity: false });
        game.enqueueInput('move_left'); now += 16; tick();
    }
    assert.deepEqual(failures, ['INPUT_LOG_TOO_LARGE']);
    assert.ok(game.runtime.inputLog.length <= 1024);
    assert.ok(game.runtime.inputLogBytes <= 128 * 1024);
    game.enqueueInput('hard_drop'); now += 16; tick();
    assert.equal(game.placementLogs.length, 0);
    assert.equal(game.runtime.inputLog.length, 0);
    game.applySnapshot({ ...game.getSnapshot(), board: createEmptyBoard() });
    game.enqueueInput('hard_drop'); now += 16; tick();
    assert.equal(game.placementLogs.length, 1);
    assert.equal(game.placementLogs[0].inputSequence[0].sequence, 2002);
});
