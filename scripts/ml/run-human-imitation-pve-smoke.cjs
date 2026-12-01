const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readdirSync, readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const {
    HUMAN_IMITATION_ACTIONS, humanImitationCounterUniform, loadFrozenHumanImitationOffline, selectHumanImitationInterval,
} = require("./humanImitationOfflineInference.mts");
const {
    createHumanImitationPendingInputPreflight,
} = require("../../dist/server/server/services/humanImitationPendingInputPreflight.js");
const { createAuthoritativeTickerService } = require("../../dist/server/server/services/authoritativeTickerService.js");
const { loadGameCore } = require("../../dist/server/server/services/gameCoreLoader.js");
const {
    applyAuthoritativeInputToMatchPlayerState, applyGravityStepToMatchPlayerState, createMatch, deleteMatch, getMatchState,
} = require("../../dist/server/server/services/matchService.js");
const {
    advanceAuthoritativeLockDelay, applyAuthoritativeGravityStep, applyAuthoritativeInput,
} = require("../../dist/server/server/services/playerGameplayStep.js");
const { generateReachablePlacements } = require("../../dist/server/client/game/ai/heuristic/reachablePlacementPlanner.js");
const { normalizePlacement } = require("../../dist/server/client/game/ai/heuristic/placementGenerator.js");
const { generateBagStream } = require("../run-placement-v4-pve-gameplay-benchmark.js");

const root = resolve(__dirname, "../..");
const ptPath = resolve(root, "data/ml-experiments/human-imitation-connected-learning/run1/models.json");
const aPath = resolve(root, "data/ml-experiments/human-action-goal-conditioned-budget/run1/candidate-model.json");
const TICK_MS = 100;
const SEED = "human-imitation-holdout-v1-012";
const TRACE_SEEDS = [SEED, "human-imitation-holdout-v1-015", "human-imitation-holdout-v1-018"];
const TRACE_PLACEMENTS = 12;
const EXTENDED_SEEDS = Array.from({ length: 10 }, (_, i) =>
    `human-imitation-pve-trace-v1-${String(i + 1).padStart(3, "0")}`);
const FROZEN_SEED_PREFIX = "human-imitation-pve-frozen-v1";
const FROZEN_EXPERIMENT_ID = "human-imitation-pve-frozen-new-seeds";
const RETRY_FRESH_SEED_PREFIX = "human-imitation-pve-retry-holdout-v1";
const FROZEN_SMOKE_SEED = "human-imitation-pve-frozen-smoke-v1-001";
const LATERAL = new Set(["move_left", "move_right"]);
const PATH_TIMING_015_AT = 14_000;

function frozenExecutionSha256() {
    const files = [
        ".nvmrc", "package-lock.json", "scripts/ml/run-human-imitation-pve-smoke.cjs",
        "scripts/ml/humanImitationOfflineInference.mts", "scripts/run-placement-v4-pve-gameplay-benchmark.js",
        "src/client/game/state/blocks.ts",
        ...readdirSync(resolve(root, "dist/server"), { recursive: true, withFileTypes: true })
            .filter(entry => entry.isFile())
            .map(entry => `dist/server/${resolve(entry.parentPath, entry.name).slice(resolve(root, "dist/server").length + 1)}`),
    ].sort();
    const hash = createHash("sha256").update(`${process.version}\n`);
    for (const file of files) {
        hash.update(`${file}\0`).update(createHash("sha256").update(readFileSync(resolve(root, file))).digest());
    }
    return hash.digest("hex");
}

function usesModelWait(condition, pathIndex) {
    return condition.wait === "model"
        && (condition.timedPathIndex === undefined || condition.timedPathIndex === pathIndex);
}

function numberedSeeds(prefix, count) {
    return Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(3, "0")}`);
}

function bagPrefix(seed) {
    return JSON.stringify(generateBagStream(seed, 14).slice(0, 14));
}

function previousTraceSeeds() {
    return [...numberedSeeds("human-imitation-dev-v1", 30),
        ...numberedSeeds("human-imitation-holdout-v1", 30), ...EXTENDED_SEEDS];
}

function retryComparisonCohorts() {
    const regression = numberedSeeds(FROZEN_SEED_PREFIX, 10);
    const fresh = numberedSeeds(RETRY_FRESH_SEED_PREFIX, 90);
    const known = new Set([...previousTraceSeeds(), ...regression, FROZEN_SMOKE_SEED]);
    const prefixes = new Set(Array.from(known, bagPrefix));
    for (const seed of fresh) {
        const prefix = bagPrefix(seed);
        assert(!known.has(seed) && !prefixes.has(prefix), "RETRY_FRESH_SEED_OR_BAG_OVERLAP");
        known.add(seed);
        prefixes.add(prefix);
    }
    return { regression, fresh };
}

function freshAgManifest(modelSha256, executionSha256, cycleAssist = false) {
    const definitions = [...previousTraceSeeds(), ...TRACE_SEEDS, ...EXTENDED_SEEDS,
        ...numberedSeeds(FROZEN_SEED_PREFIX, 10), ...retryComparisonCohorts().fresh, FROZEN_SMOKE_SEED];
    const sources = [["scripts/ml/run-human-imitation-pve-smoke.cjs", new Set(definitions).size],
        ["scripts/ml/notebooks/human_imitation_core_rollout.ipynb", 1]].map(([path, seedCount]) => ({ path, seedCount,
        sha256: createHash("sha256").update(readFileSync(resolve(root, path))).digest("hex") }));
    const historical = new Set([...definitions, "human-imitation-core-smoke-v1"]);
    for (const [id, file, pick, count, expected] of [
        ["human-imitation-core-rollout", "run1/full-report.json", r => r.runs.p_at, 30],
        ["human-action-unseen-core-seeds", "run1/full-report.json", r => r.pairs, 30],
        ["human-imitation-pve-frozen-new-seeds", "run1.json", r => r.streams, 10],
        ["human-imitation-pve-retry-recheck-100", "run1.json", r => r.pairs, 100],
        ["human-imitation-pve-timing-deadline", "run1.json", r => r.pairs, 90, "fe9d3693715554e01ee7c2d34e09e865cf8afc24749472f42a8a8f31149cc18a"],
        ["human-imitation-pve-event-retry-gate", "run1.json", r => r.pairs, 90, "3286631cf37981f460d8f44535f3baa713694115d1e500ce1871b72cd10328a1"],
        ["human-imitation-pve-single-reselection", "run1.json", r => r.pairs, 90],
        ...(cycleAssist ? [["human-imitation-pve-fresh-ag-comparison", "run1.json", r => r.pairs, 90,
            "440dc6f65a0674297e786983819d9a12f03c9e4bd2eb504f0b9b498eed70c668"]] : []),
    ]) {
        const path = `data/ml-experiments/${id}/${file}`;
        const bytes = readFileSync(resolve(root, path));
        const sha256 = createHash("sha256").update(bytes).digest("hex");
        const report = JSON.parse(bytes);
        if (expected) {
            assert.equal(sha256, expected);
            assert.deepEqual(report.modelSha256, modelSha256);
        }
        const seeds = new Set(pick(report).map(row => row.seed));
        assert(seeds.size === count && [...seeds].every(s => typeof s === "string" && s.startsWith("human-imitation-")),
            `HISTORICAL_SEED_EVIDENCE_INVALID:${id}`);
        for (const s of seeds) historical.add(s);
        sources.push({ path, sha256, seedCount: seeds.size });
    }
    const priorSeeds = [...historical].sort();
    const prefixes = new Map(priorSeeds.map(seed => [bagPrefix(seed), seed]));
    const seedPrefix = cycleAssist ? "human-imitation-pve-cycle-assist-v1" : "human-imitation-pve-ag-unseen-v1";
    const seeds = [], excluded = [];
    for (let i = 1; seeds.length < 90; i++) {
        const seed = `${seedPrefix}-${String(i).padStart(3, "0")}`;
        const prefix = bagPrefix(seed);
        if (historical.has(seed) || prefixes.has(prefix)) {
            excluded.push({ seed, reason: historical.has(seed) ? "seed_collision" : "bag_prefix_collision",
                matchedSeed: historical.has(seed) ? seed : prefixes.get(prefix) });
            continue;
        }
        prefixes.set(prefix, seed);
        const bag = generateBagStream(seed, 67);
        assert.equal(JSON.stringify(bag.slice(0, 14)), prefix);
        seeds.push({ seed, bag });
    }
    return { schemaVersion: 1, experimentId: cycleAssist ? "human-imitation-pve-bounded-cycle-assist" : "human-imitation-pve-fresh-ag-comparison",
        seedPrefix, bagPrefixPieces: 14,
        executionSha256, modelSha256, nodeVersion: process.version, maxPlacementsPerSeed: 30, maxVirtualMsPerSeed: 150_000,
        priorSeeds, sources, excluded, seeds };
}

function placementGoal(placement, useHold) {
    const positions = placement.cells.map(({ row, col }) => row * 10 + col).sort((a, b) => a - b);
    const cells = positions.map(pos => `${Math.floor(pos / 10)}:${pos % 10}`).join(";");
    return { key: `${Number(useHold)}|${placement.pieceType}|${cells}`, useHold, pieceType: placement.pieceType, positions };
}

function reachableGoals(state, useHold) {
    const goals = generateReachablePlacements(state.board, state.activePiece)
        .map(({ placement }) => placementGoal(placement, useHold));
    return [...new Map(goals.map(goal => [goal.key, goal])).values()];
}

function seedForLongWait(probabilities, support, step) {
    for (let i = 0; i < 50_000; i++) {
        const seed = `pve-smoke-long-${i}`;
        const draw = humanImitationCounterUniform(seed, 0, step);
        if (selectHumanImitationInterval(support, probabilities, draw) === 3437) return seed;
    }
    throw new Error("NO_LONG_WAIT_FIXTURE_SEED");
}

function chooseGoal(model, state, core) {
    const context = {
        boardOccupancy40: state.board.map(row => row.map(value => Number(value !== null))),
        currentPiece: state.activePiece.pieceType,
        heldPiece: state.holdPieceType,
        nextPiece: state.pieceQueue[0],
    };
    const candidates = reachableGoals(state, false);
    if (!state.holdUsedThisDrop) {
        const swapped = structuredClone(state);
        const hold = applyAuthoritativeInput(swapped, { action: "hold" }, core);
        if (hold.ok && hold.holdResult && !swapped.gameOver) candidates.push(...reachableGoals(swapped, true));
    }
    candidates.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    // Reachable hard-drop landings are already grounded physical classes; score only eligible candidates.
    return {
        context, goal: model.rank(context, candidates, candidates.map(candidate => candidate.key)).selected,
        candidateCount: candidates.length,
    };
}

function guardStateKey(state, goalKey) {
    const { pieceType, rotation, row, col } = state.activePiece;
    return JSON.stringify([
        goalKey, state.pieceIndex, state.board, pieceType, rotation, row, col, state.holdPieceType,
        state.holdUsedThisDrop, state.pieceQueue.slice(0, 2), state.pendingGarbageQueue.map(({ lines, holeCol }) => [lines, holeCol]),
    ]);
}

function selectGuardedAction(probabilities, goalKey, rejectedAction, project) {
    const scores = probabilities.slice();
    const top = () => HUMAN_IMITATION_ACTIONS[scores.reduce(
        (best, value, i) => value > scores[best] ? i : best, 0)];
    const rawAction = top(), masks = [];
    function excludeWrongDrop(label) {
        if (top() !== "hard_drop") return;
        const projected = project();
        if (projected !== null && projected !== goalKey) {
            scores[HUMAN_IMITATION_ACTIONS.indexOf("hard_drop")] = -1;
            masks.push(label);
        }
    }
    excludeWrongDrop("off_goal_hard_drop");
    if (LATERAL.has(rejectedAction) && top() === rejectedAction) {
        scores[HUMAN_IMITATION_ACTIONS.indexOf(rejectedAction)] = -1;
        masks.push("rejected_move_retry");
        excludeWrongDrop("final_hard_drop_check");
    }
    return { action: top(), rawAction, masks };
}

function stillBlockedLateral(snapshot, action, core) {
    assert(LATERAL.has(action), "RETRY_RECHECK_REQUIRES_LATERAL_ACTION");
    return applyAuthoritativeInput(structuredClone(snapshot), {
        action, pieceIndex: snapshot.pieceIndex, tick: snapshot.currentTick,
    }, core).reason === "MOVE_RETRY";
}

function compareLegacyTiming(actual, archived) {
    const indices = new Set();
    for (const [i, action] of actual.proposals.entries()) {
        const old = archived.proposals[i];
        if (action.outcome !== "cancelled" || old?.outcome !== "cancelled"
            || action.dispatchedAt !== undefined || old.dispatchedAt !== undefined
            || (action.dueAt === undefined) === (old.dueAt === undefined)) continue;
        const dueAt = action.dueAt ?? old.dueAt;
        assert.equal(dueAt, action.proposedAt + TICK_MS + (action.delayMs ?? 0), "INVALID_CANCELLED_DEADLINE");
        indices.add(i);
    }
    const normalize = trace => ({ ...trace, proposals: trace.proposals.map((action, i) => {
        if (!indices.has(i)) return action;
        const { dueAt, ...rest } = action;
        return rest;
    }) });
    assert.deepEqual(normalize(actual), normalize(archived), `LEGACY_TIMING_NOT_REPRODUCED:${actual.seed}`);
    return [...indices];
}

function replaySingleInput(snapshot, proposal, checkAt, core) {
    const state = structuredClone(snapshot);
    const startPiece = state.pieceIndex;
    let clock = proposal.proposedAt;
    let lockKey = null;
    function live() { return state.pieceIndex === startPiece && state.phase === "playing"; }
    const record = (result, usedHold) => {
        assert(result.ok);
        if (result.placementResult) {
            lockKey = placementGoal(normalizePlacement(result.placementResult.lockedPiece), usedHold).key;
        }
    };
    for (let tick = clock + TICK_MS; tick <= checkAt && live(); tick += TICK_MS) {
        const usedHold = state.holdUsedThisDrop;
        record(applyAuthoritativeGravityStep(state, core, { elapsedMs: tick - clock, gravityDue: tick % 500 === 0 }), usedHold);
        clock = tick;
    }
    if (live() && checkAt > clock) {
        const usedHold = state.holdUsedThisDrop;
        record(advanceAuthoritativeLockDelay(state, core, checkAt - clock), usedHold);
    }
    if (lockKey || !live()) {
        return { checkAt, outcome: "cancelled", reason: "CONTEXT_CHANGED", dispatchedAt: null,
            checkedPose: null, lockedKey: lockKey, lockSource: lockKey ? "gravity" : null };
    }
    const checkedPose = { ...state.activePiece };
    const usedHold = state.holdUsedThisDrop;
    const input = { action: proposal.action, pieceIndex: startPiece, tick: state.currentTick };
    const preview = applyAuthoritativeInput(structuredClone(state), input, core);
    if (!preview.ok) {
        return { checkAt, outcome: "blocked", reason: preview.reason, dispatchedAt: null,
            checkedPose, lockedKey: null, lockSource: null };
    }
    record(applyAuthoritativeInput(state, input, core), usedHold);
    return { checkAt, outcome: "accepted", reason: null, dispatchedAt: checkAt, checkedPose, lockedKey: lockKey,
        lockSource: lockKey ? "input" : null, afterPose: { ...state.activePiece } };
}

function compareSingleInput(snapshot, proposal, core) {
    const { anchorAt, delayMs, proposedAt, readyAt } = proposal;
    assert(Number.isInteger(proposedAt) && proposedAt % TICK_MS === 0 && anchorAt <= proposedAt && readyAt >= proposedAt);
    const intendedAt = anchorAt + delayMs;
    const eventAt = Math.max(intendedAt, readyAt);
    const pollAt = Math.max(proposedAt + TICK_MS, Math.ceil(eventAt / TICK_MS) * TICK_MS);
    return { intendedAt,
        poll100: replaySingleInput(snapshot, proposal, pollAt, core),
        event: replaySingleInput(snapshot, proposal, eventAt, core) };
}

function replayRecoveryPath({ snapshot, context, goal, history: initialHistory, at, previousDispatch,
    firstReadyAt = at + 1, endAt = 150_000 }, path, model, seed, timed, core) {
    const state = structuredClone(snapshot), history = structuredClone(initialHistory);
    const pieceIndex = state.pieceIndex;
    let clock = at, lastSent = previousDispatch;
    const steps = [];
    function finish(result, usedHold, source) {
        const lockedKey = placementGoal(normalizePlacement(result.placementResult.lockedPiece), usedHold).key;
        return { end: lockedKey === goal.key ? "TARGET_REACHED" : "WRONG_LOCK", at: clock, lockSource: source, lockedKey, steps };
    }
    for (const action of path) {
        const readyAt = steps.length ? clock + 1 : firstReadyAt;
        const prediction = model.predict(context, goal, history, seed, pieceIndex - 1, history.length, () => action);
        const delayMs = timed ? prediction.delayMs ?? 0 : 0;
        assert(Number.isSafeInteger(delayMs) && delayMs >= 0);
        const dueAt = (lastSent ?? readyAt) + delayMs;
        const checkAt = Math.max(readyAt, dueAt);
        const step = { action, delayMs, readyAt, dueAt, checkAt, appliedAt: null };
        steps.push(step);
        while (clock < checkAt) {
            const boundary = (Math.floor(clock / TICK_MS) + 1) * TICK_MS;
            const next = Math.min(boundary, checkAt, endAt);
            if (next <= clock) return { end: "TIME_LIMIT", at: clock, steps };
            const usedHold = state.holdUsedThisDrop;
            const result = next === boundary ? applyAuthoritativeGravityStep(state, core, {
                elapsedMs: next - clock, gravityDue: next % 500 === 0,
            }) : advanceAuthoritativeLockDelay(state, core, next - clock);
            assert(result.ok);
            clock = next;
            if (result.placementResult) return finish(result, usedHold, "gravity");
        }
        assert.equal(state.pieceIndex, pieceIndex);
        const usedHold = state.holdUsedThisDrop;
        const result = applyAuthoritativeInput(state, { action, pieceIndex, tick: state.currentTick }, core);
        if (!result.ok) return { end: "BLOCKED", at: clock, reason: result.reason, steps };
        step.appliedAt = clock;
        if (result.placementResult) return finish(result, usedHold, "input");
        history.push({ action, recordedIntervalMs: lastSent === null ? null : clock - lastSent });
        lastSent = clock;
    }
    return { end: "NO_LOCK", at: clock, steps };
}

function poseKey({ pieceType, row, col, rotation }) {
    return `${pieceType}:${row}:${col}:${rotation}`;
}

function continuingLateralCycle(trail, active, nominal) {
    if (trail.length !== 4 || nominal !== trail[0].action) return false;
    const [a, b, c, d] = trail;
    return a.from !== a.to && a.action === c.action && b.action === d.action && a.action !== b.action
        && a.to === b.from && b.to === a.from && a.from === c.from && a.to === c.to
        && b.from === d.from && b.to === d.to && d.to === poseKey(active);
}

async function smoke(
    model, support, scenario, seed = SEED, guarded = false, placements = TRACE_PLACEMENTS, focusTurn = null, interveneAt = null,
    pathTiming = null, recheckRetry = false, timing = null,
) {
    const roomId = `imitation-pve-${scenario}`;
    const trace = scenario === "trace";
    const longWait = scenario === "long-wait" || scenario === "lock-during-wait";
    const lockDuringWait = scenario === "lock-during-wait";
    const playerId = "smoke-ai";
    const core = await loadGameCore();
    const created = createMatch({
        roomId, mode: "pve", status: "playing",
        players: [{ playerId: "smoke-human", playerType: "human" }, { playerId, playerType: "heuristic_ai" }],
    });
    assert(created.ok);
    const { match } = created;
    const state = match.players[1].authoritativeState;
    const bag = trace ? generateBagStream(seed, 2 * placements + 7) : ["square", "tree", "bar", "ess"];
    state.activePiece = core.getSpawnedPiece(state.board, bag[0]);
    state.pendingPiece = { ...state.activePiece };
    state.pieceQueue = bag.slice(1);
    state.lockDelay = core.createLockDelay(state.activePiece.row);

    let { context, goal, candidateCount } = chooseGoal(model, state, core);
    assert(goal, "INITIAL_GOAL_MISSING");
    if (!trace) {
        assert.equal(candidateCount, 43);
        assert.equal(goal.key, "0|square|38:2;38:3;39:2;39:3");
    }
    const initialGoal = goal.key;

    if (lockDuringWait) {
        const active = state.activePiece;
        active.row = core.getHardDropRow(active, row => core.canPlacePiece(state.board, { ...active, row }, core.BLOCKS));
        state.pendingPiece = { ...active };
        state.lockDelay = core.createLockDelay(active.row);
    }

    const history = [], proposals = [], inputs = [], aiSnapshots = [], evidence = [];
    const turns = [];
    const reachability = [];
    // A fractional offset can leave a positive remainder at an exact virtual lock deadline.
    const eventMode = timing?.event === true;
    // In E, the live input helper's wall clock must not advance the already-updated virtual lock clock.
    const clockBase = timing ? Math.ceil(performance.now()) + (eventMode ? 150_000 : 0) : performance.now();
    let observedPieceIndex = state.pieceIndex;
    let traceEnd = null;
    let now = 0;
    let previousDispatch = null;
    let lastResult = null;
    let dueAt = null;
    let lockedKey = null;
    let failure = null;
    let storageCalls = 0;
    let longDueAt = null;
    let gravityMoves = 0;
    let naturalLockAt = null;
    let cancelledAt = null;
    let lastRejectedMove = null;
    let holdSuccesses = 0;
    const pollMs = timing?.pollMs ?? TICK_MS;
    let nextEventAt = TICK_MS;
    let waitingForDue = false;
    let eventProcessedAt = null;
    let retryWait = null;
    let alternative = null;
    const tickDurationsMs = [];
    let aiPolls = 0, physicsSteps = 0;
    let fixedPath = null;
    const lockAudit = [];
    const pathCache = new Map();
    const recovery = timing?.recoverOnce;
    const cycleMoves = [];
    let cycleChecks = 0, cycleCheckedPiece = null;
    function goalPath(snapshot) {
        const key = guardStateKey(snapshot, goal.key);
        if (!pathCache.has(key)) {
            const holdNeeded = goal.useHold && !snapshot.holdUsedThisDrop;
            const searchState = holdNeeded ? structuredClone(snapshot) : snapshot;
            const hold = holdNeeded ? applyAuthoritativeInput(searchState, { action: "hold", pieceIndex: snapshot.pieceIndex }, core) : null;
            const entry = (!holdNeeded || (hold.ok && hold.holdResult && !searchState.gameOver))
                && generateReachablePlacements(searchState.board, searchState.activePiece).find(({ placement }) =>
                    placementGoal(placement, searchState.holdUsedThisDrop).key === goal.key);
            pathCache.set(key, entry ? [...(holdNeeded ? ["hold"] : []), ...entry.plannedActions] : null);
        }
        return pathCache.get(key);
    }
    function auditLockWindow(stage, snapshot) {
        if (!timing?.lockAudit?.has(snapshot.pieceIndex) || snapshot.pieceIndex !== observedPieceIndex) return;
        const key = guardStateKey(snapshot, goal.key);
        const path = goalPath(snapshot);
        let instantLock = null;
        if (stage === "before_lock" && path) {
            const copy = structuredClone(snapshot);
            for (const action of path) {
                const usedHold = copy.holdUsedThisDrop;
                const outcome = applyAuthoritativeInput(copy, { action, pieceIndex: copy.pieceIndex, tick: copy.currentTick }, core);
                if (!outcome.ok || !outcome.placementResult) {
                    if (!outcome.ok) { instantLock = { reason: outcome.reason }; break; }
                    continue;
                }
                const lockedKey = placementGoal(normalizePlacement(outcome.placementResult.lockedPiece), usedHold).key;
                instantLock = { lockedKey, reached: lockedKey === goal.key };
                break;
            }
            assert(instantLock, "AUDIT_PATH_NO_TERMINAL_RESULT");
        }
        const proposal = proposals.at(-1);
        lockAudit.push({ stage, at: now, pieceIndex: snapshot.pieceIndex, goal: goal.key, pose: { ...snapshot.activePiece },
            stateSha256: createHash("sha256").update(key).digest("hex"), path, instantLock,
            ...(timing?.freshAg ? { boardSha256: createHash("sha256").update(JSON.stringify(snapshot.board)).digest("hex") } : {}),
            lockMs: snapshot.lockDelay.remainingMs, retryWaiting: retryWait !== null,
            proposalIndex: proposal?.pieceIndex === snapshot.pieceIndex ? proposals.length - 1 : null,
            pending: proposal?.pieceIndex === snapshot.pieceIndex && proposal.outcome === "pending",
        });
    }
    function probeFocus(stage, snapshot) {
        if (focusTurn === null || snapshot.pieceIndex !== focusTurn || observedPieceIndex !== focusTurn) return;
        const proposal = proposals.at(-1);
        const entry = generateReachablePlacements(snapshot.board, snapshot.activePiece).find(({ placement }) =>
            placementGoal(placement, snapshot.holdUsedThisDrop).key === goal.key);
        const preview = stage === "selected" ? applyAuthoritativeInput(structuredClone(snapshot), {
            action: proposal.action, pieceIndex: snapshot.pieceIndex, tick: snapshot.currentTick,
        }, core) : null;
        reachability.push({
            stage, at: now, pose: { ...snapshot.activePiece },
            path: entry?.plannedActions ?? null,
            lockMs: snapshot.lockDelay.remainingMs,
            ...(preview ? { selectedInputAllowed: preview.ok, selectedInputReason: preview.reason } : {}),
            ...(proposal?.pieceIndex === focusTurn ? {
                proposal: proposals.length,
                action: proposal.action,
                dueAt: proposal.dueAt ?? null,
            } : {}),
        });
    }
    const recordLock = (placement, usedHold, source, action = null) => {
        const key = placementGoal(normalizePlacement(placement.lockedPiece), usedHold).key;
        if (recovery?.afterPiece === placement.pieceIndex) {
            assert.notEqual(key, goal.key);
            recovery.start = { at: now, nextPiece: state.pieceIndex, proposalCount: proposals.length,
                snapshotSha256: createHash("sha256").update(JSON.stringify(state)).digest("hex") };
        }
        if (trace) turns.push({ pieceIndex: placement.pieceIndex, goal: goal.key, lockedKey: key, source, action,
            reached: key === goal.key, ...(placement.pieceIndex === focusTurn ? { at: now } : {}) });
        else if (source === "input") lockedKey = key;
    };
    function waitUntilStateChange(proposal, key) {
        const blockedState = createHash("sha256").update(key).digest("hex");
        proposal.retryGate = { blockedState, releasedAt: null };
        retryWait = { key, record: proposal.retryGate };
        nextEventAt = null;
    }
    function eligibleAlternativeActions(snapshot, rejectedAction, progress = null) {
        if (progress && progress.before === null) return [];
        return HUMAN_IMITATION_ACTIONS.filter(action => {
            if (action === rejectedAction || (action === "hold" && !goal.useHold)) return false;
            const copy = structuredClone(snapshot);
            const result = applyAuthoritativeInput(copy, { action, pieceIndex: copy.pieceIndex, tick: copy.currentTick }, core);
            if (!result.ok || !alternativeKeepsGoal(action, copy, result, snapshot.holdUsedThisDrop)) return false;
            if (!progress) return true;
            const remaining = result.placementResult ? 0 : goalPath(copy)?.length ?? null;
            if (remaining === null || remaining >= progress.before) return false;
            progress.after[action] = remaining;
            return true;
        });
    }
    function alternativeKeepsGoal(action, snapshot, result, usedHold) {
        if (snapshot.gameOver || (action === "hold" && (!result.holdResult || snapshot.activePiece.pieceType !== goal.pieceType))) return false;
        return !result.placementResult || placementGoal(normalizePlacement(result.placementResult.lockedPiece), usedHold).key === goal.key;
    }
    function chooseCycleEscape(snapshot, nominal, probabilities) {
        if (cycleChecks >= 3 || cycleCheckedPiece === snapshot.pieceIndex
            || !continuingLateralCycle(cycleMoves, snapshot.activePiece, nominal)) return null;
        cycleChecks++;
        cycleCheckedPiece = snapshot.pieceIndex;
        const repeated = new Set([cycleMoves[0].from, cycleMoves[0].to]);
        const ordered = HUMAN_IMITATION_ACTIONS.filter(a => a !== nominal).sort((a, b) =>
            probabilities[HUMAN_IMITATION_ACTIONS.indexOf(b)] - probabilities[HUMAN_IMITATION_ACTIONS.indexOf(a)]);
        const tested = [];
        for (const action of ordered) {
            if (action === "hold" && !goal.useHold) continue;
            const copy = structuredClone(snapshot);
            const result = applyAuthoritativeInput(copy, { action, pieceIndex: copy.pieceIndex, tick: copy.currentTick }, core);
            if (!result.ok || !alternativeKeepsGoal(action, copy, result, snapshot.holdUsedThisDrop)) continue;
            if (!result.placementResult && repeated.has(poseKey(copy.activePiece))) continue;
            const path = result.placementResult ? [action] : [action, ...(goalPath(copy) ?? [])];
            if (path.at(-1) !== "hard_drop" && !result.placementResult) continue;
            if (path.length > 28) continue;
            const test = replayRecoveryPath({ snapshot, context, goal, history, at: now, previousDispatch,
                firstReadyAt: now, endAt: Math.min(now + 4_000, 150_000) }, path, model, seed, true, core);
            tested.push({ action, pathInputs: path.length, end: test.end });
            if (test.end === "TARGET_REACHED" && test.steps[0].appliedAt !== null) {
                return { nominal, tested, chosen: action, path, from: cycleMoves[0].from, via: cycleMoves[0].to,
                    predictedLockAt: test.at, firstAppliedAt: test.steps[0].appliedAt };
            }
        }
        return { nominal, tested, chosen: null };
    }
    const controller = createHumanImitationPendingInputPreflight({
        gameId: match.gameId,
        now: () => now,
        ...(timing?.deadline ? { timingMode: "dispatchDeadline" } : {}),
        observe() {
            const live = getMatchState(roomId).match;
            const player = live?.players.find(entry => entry.playerId === playerId);
            return player ? { gameId: live.gameId, state: player.authoritativeState } : null;
        },
        predict(snapshot) {
            if (trace && snapshot.pieceIndex !== observedPieceIndex) {
                observedPieceIndex = snapshot.pieceIndex;
                history.length = 0;
                cycleMoves.length = 0;
                previousDispatch = null;
                lastRejectedMove = null;
                ({ context, goal, candidateCount } = chooseGoal(model, snapshot, core));
                if (!goal) {
                    traceEnd = "NO_REACHABLE_GOAL";
                    throw new Error(traceEnd);
                }
            }
            const step = history.length;
            if (pathTiming && snapshot.pieceIndex === focusTurn && now === PATH_TIMING_015_AT) {
                const path = generateReachablePlacements(snapshot.board, snapshot.activePiece).find(({ placement }) =>
                    placementGoal(placement, snapshot.holdUsedThisDrop).key === goal.key);
                assert(path?.plannedActions.length, "PATH_TIMING_REFERENCE_NOT_REACHABLE");
                if (pathTiming.dropCount !== undefined) {
                    assert.deepEqual(path.plannedActions, ["rotate_ccw", "move_right", "soft_drop", "soft_drop", "rotate", "hard_drop"]);
                }
                fixedPath = { goal: goal.key, at: now, pose: { ...snapshot.activePiece }, lockMs: snapshot.lockDelay.remainingMs,
                    actions: pathTiming.dropCount === undefined ? path.plannedActions
                        : [...path.plannedActions.slice(0, 2 + pathTiming.dropCount), ...path.plannedActions.slice(4)],
                    startStep: step };
            }
            const pathIndex = fixedPath && snapshot.pieceIndex === focusTurn ? step - fixedPath.startStep : null;
            const pathAction = pathIndex === null ? null : fixedPath.actions[pathIndex];
            if (pathIndex !== null && !pathAction) {
                traceEnd = "PATH_ENDED_WITHOUT_LOCK";
                throw new Error(traceEnd);
            }
            let guard = null, retryRecheck = null, cycleAssist = null;
            const retryChoice = alternative && alternative.key === guardStateKey(snapshot, goal.key) ? alternative : null;
            alternative = null;
            const choose = retryChoice ? probabilities => {
                const allowed = retryChoice.allowed;
                const best = actions => actions.reduce((a, b) => probabilities[HUMAN_IMITATION_ACTIONS.indexOf(b)]
                    > probabilities[HUMAN_IMITATION_ACTIONS.indexOf(a)] ? b : a);
                guard = { action: best(allowed), rawAction: best(HUMAN_IMITATION_ACTIONS), masks: ["single_blocked_alternative"] };
                lastRejectedMove = null;
                return guard.action;
            } : pathAction ? () => pathAction : guarded ? probabilities => {
                let rejected = null;
                if (lastRejectedMove) {
                    const { action, key } = lastRejectedMove;
                    const sameState = key === guardStateKey(snapshot, goal.key);
                    const blocked = recheckRetry ? stillBlockedLateral(snapshot, action, core) : sameState;
                    if (recheckRetry) retryRecheck = { action, sameState, blocked };
                    if (blocked) rejected = action;
                }
                lastRejectedMove = null;
                guard = selectGuardedAction(probabilities, goal.key, rejected, () => {
                    const probe = structuredClone(snapshot);
                    const result = applyAuthoritativeInput(probe, { action: "hard_drop", pieceIndex: probe.pieceIndex }, core);
                    return result.placementResult
                        ? placementGoal(normalizePlacement(result.placementResult.lockedPiece), snapshot.holdUsedThisDrop).key : null;
                });
                return guard.action;
            } : undefined;
            const select = timing?.cycleAssist && choose ? probabilities => {
                const nominal = choose(probabilities);
                cycleAssist = chooseCycleEscape(snapshot, nominal, probabilities);
                if (!cycleAssist?.chosen) return nominal;
                guard = { ...guard, action: cycleAssist.chosen, masks: [...guard.masks, "bounded_cycle_assist"] };
                return guard.action;
            } : choose;
            let decision = model.predict(context, goal, history, seed, observedPieceIndex - 1, step, select);
            if (longWait && step === 1) {
                const seed = seedForLongWait(decision.timeProbabilities, support, step);
                decision = model.predict(context, goal, history, seed, 0, step);
                assert.equal(decision.delayMs, 3437);
            }
            let timingChange = null;
            if (step > 0 && guard && guard.action !== guard.rawAction) {
                const raw = model.predict(context, goal, history, seed, observedPieceIndex - 1, step);
                assert.equal(raw.action, guard.rawAction);
                assert.equal(raw.uniform, decision.uniform);
                timingChange = { changed: decision.timeProbabilities.some((value, i) => value !== raw.timeProbabilities[i]),
                    rawDelayMs: raw.delayMs };
            }
            let action = decision.action;
            let intervention = null;
            if (snapshot.pieceIndex === focusTurn && now === interveneAt) {
                assert(guarded && action === "move_right" && decision.delayMs === 289, "INTERVENTION_REFERENCE_CHANGED");
                intervention = { from: action, to: "rotate_ccw" };
                // Keep the original delay to isolate the action change in this one replay.
                action = intervention.to;
            }
            // T first conditions on the injected action. Only the reservation override differs between arms.
            const delayMs = pathAction && !usesModelWait(pathTiming, pathIndex) ? 0 : decision.delayMs;
            proposals.push({ action, delayMs, ...(trace ? {
                pieceIndex: snapshot.pieceIndex, goal: goal.key, proposedAt: now, outcome: "pending",
                ...(eventMode || timing?.freshAg ? { readyAt: now } : {}),
                ...(cycleAssist ? { cycleAssist } : {}),
                ...(retryChoice ? { reselection: { from: retryChoice.from, state: retryChoice.sha, allowed: retryChoice.allowed } } : {}),
                ...(guard ? { rawAction: guard.rawAction, masks: guard.masks } : {}),
                ...(retryRecheck ? { retryRecheck } : {}),
                ...(pathAction ? { pathIndex, modelDelayMs: decision.delayMs } : {}),
                ...(timingChange ? { timingChange } : {}),
                ...(intervention ? { intervention } : {}),
            } : {}) });
            timing?.capture?.(proposals.length - 1, snapshot, previousDispatch);
            auditLockWindow("selected", snapshot);
            probeFocus("selected", snapshot);
            return { action, delayMs: delayMs ?? 0, goalKey: goal.key };
        },
        canDispatch(snapshot, action, deadline) {
            dueAt = deadline;
            auditLockWindow("checked", snapshot);
            probeFocus("due", snapshot);
            if (eventMode) {
                const proposal = proposals.at(-1);
                assert.equal(snapshot.pieceIndex, proposal.pieceIndex, "STALE_INPUT_CHECKED");
                assert.equal(now, Math.max(proposal.readyAt, deadline), "EVENT_NOT_AT_READY_DEADLINE");
                proposal.checkedAt = now;
            }
            if (timing?.freshAg) {
                const proposal = proposals.at(-1);
                assert.equal(snapshot.pieceIndex, proposal.pieceIndex, "STALE_AG_INPUT_CHECKED");
                proposal.checkedAt = now;
            }
            const pose = trace ? { ...snapshot.activePiece } : null;
            const usedHold = snapshot.holdUsedThisDrop;
            const preview = applyAuthoritativeInput(snapshot, {
                action, pieceIndex: snapshot.pieceIndex, tick: snapshot.currentTick,
            }, core);
            const selected = proposals.at(-1);
            const alternativeInvalid = preview.ok && (selected?.reselection || selected?.cycleAssist?.chosen)
                && !alternativeKeepsGoal(action, snapshot, preview, usedHold);
            if (trace) {
                const proposal = proposals.at(-1);
                if (timing?.deadline) proposal.dueAt = deadline;
                Object.assign(proposal, { checkedPose: pose, reason: alternativeInvalid ? "ALTERNATIVE_CHANGED_CONTEXT" : preview.reason });
                if (guarded && preview.reason === "MOVE_RETRY" && LATERAL.has(action)) {
                    // The preflight previews before dispatch, so record the core rejection without adding to input history.
                    lastRejectedMove = { action, key: guardStateKey(state, goal.key) };
                }
                if (action === "hard_drop" && preview.placementResult) {
                    proposal.projectedKey = placementGoal(normalizePlacement(preview.placementResult.lockedPiece), usedHold).key;
                    if (proposal.projectedKey !== goal.key) {
                        proposal.goalReachableWithoutHold = reachableGoals(state, usedHold).some(candidate => candidate.key === goal.key);
                    }
                }
            }
            return preview.ok && !alternativeInvalid;
        },
        dispatch(input) {
            assert(dueAt !== null && now >= dueAt && now !== previousDispatch);
            if (timing?.freshAg) {
                const proposal = proposals.at(-1);
                assert.equal(input.pieceIndex, proposal.pieceIndex, "STALE_AG_INPUT_SELECTED");
                assert.equal(input.pieceIndex, state.pieceIndex, "STALE_AG_INPUT_DISPATCHED");
                proposal.dispatchedPieceIndex = state.pieceIndex;
            }
            if (eventMode) {
                assert.equal(state.pieceIndex, proposals.at(-1).pieceIndex, "STALE_INPUT_DISPATCHED");
                assert(performance.now() <= clockBase + now, "WALL_CLOCK_OVERRAN_VIRTUAL_INPUT");
            }
            dueAt = null;
            const usedHold = state.holdUsedThisDrop;
            lastResult = applyAuthoritativeInputToMatchPlayerState(roomId, playerId, input, core);
            const interval = previousDispatch === null ? null : now - previousDispatch;
            previousDispatch = now;
            history.push({ action: input.action, recordedIntervalMs: interval });
            inputs.push({ action: input.action, tickMs: now, accepted: lastResult.ok });
            if (trace) Object.assign(proposals.at(-1), {
                dispatchedAt: now, outcome: lastResult.ok ? "accepted" : "rejected", reason: lastResult.reason,
            });
            if (!lastResult.ok) {
                if (proposals.at(-1).pathIndex !== undefined) traceEnd = "PATH_INPUT_REJECTED";
                if (guarded && lastResult.reason === "MOVE_RETRY" && LATERAL.has(input.action)) {
                    lastRejectedMove = { action: input.action, key: guardStateKey(state, goal.key) };
                }
                return "rejected";
            }
            const result = lastResult.gameplayResult;
            if (timing?.cycleAssist) {
                const before = proposals.at(-1)?.checkedPose, after = state.activePiece;
                if (LATERAL.has(input.action) && before && state.pieceIndex === input.pieceIndex && before.row === after.row
                    && before.rotation === after.rotation && before.pieceType === after.pieceType
                    && after.col - before.col === (input.action === "move_left" ? -1 : 1)) {
                    cycleMoves.push({ action: input.action, from: poseKey(before), to: poseKey(after) });
                    if (cycleMoves.length > 4) cycleMoves.shift();
                } else {
                    cycleMoves.length = 0;
                }
            }
            if (result.holdResult && !state.gameOver) holdSuccesses++;
            if (result.placementResult) {
                recordLock(result.placementResult, usedHold, "input", input.action);
                return "locked";
            }
            auditLockWindow("after_input", state);
            probeFocus("applied", state);
            if (pathTiming?.smoke && proposals.at(-1).pathIndex === (pathTiming.dropCount === undefined ? 0 : 1)) {
                traceEnd = pathTiming.dropCount === undefined ? "PATH_FIRST_INPUT_APPLIED" : "PATH_SHARED_INPUTS_APPLIED";
            }
            if (trace && result.holdResult && (!goal.useHold || state.activePiece.pieceType !== goal.pieceType)) {
                traceEnd = "UNEXPECTED_HOLD";
            }
            return result.holdResult ? "hold_applied" : "applied";
        },
        canKeepHoldGoal(snapshot) {
            const reachable = reachableGoals(snapshot, true).some(candidate => candidate.key === goal.key);
            if (trace && !reachable) traceEnd ??= "HOLD_GOAL_UNREACHABLE";
            return reachable;
        },
        record: event => evidence.push(event),
    });
    const socket = {
        to(target) {
            return { emit(event, payload) {
                assert.equal(target, roomId);
                if (event === "game:authoritative:snapshot" && payload.playerId === playerId) aiSnapshots.push(payload.snapshot);
            } };
        },
    };
    const ticker = createAuthoritativeTickerService({
        setIntervalFn: () => ({ unref() {} }),
        clearIntervalFn() {},
        ...(timing ? { aiActionIntervalMs: eventMode ? 1 : pollMs } : {}),
        ...(eventMode || pollMs !== TICK_MS ? {
            applyGravityStepToMatchPlayerState(...args) {
                return now % TICK_MS === 0 ? applyGravityStepToMatchPlayerState(...args)
                    : { ok: true, gravityResult: { kind: "skipped" } };
            },
        } : {}),
        saveGameEventLog() { storageCalls++; },
        savePlacementDecisionLog() { storageCalls++; },
        pveAiPlayerService: {
            async processAiStep(activeRoom, activePlayer) {
                assert.equal(activeRoom, roomId);
                assert.equal(activePlayer, playerId);
                lastResult = null;
                if (timing) aiPolls++;
                let gravity;
                if (trace && (eventMode || now % TICK_MS === 0)) {
                    if (timing && now % TICK_MS === 0) physicsSteps++;
                    const usedHold = state.holdUsedThisDrop;
                    const beforeLock = timing?.lockAudit?.has(state.pieceIndex) && state.lockDelay.hasTouchedGround
                        ? structuredClone(state) : null;
                    if (state.lockDelay.hasTouchedGround) probeFocus("before_grounded_tick", state);
                    const result = applyGravityStepToMatchPlayerState(roomId, playerId, core, {
                        now: clockBase + now, gravityDue: now % 500 === 0,
                    });
                    assert(result.ok);
                    gravity = result.gravityStepResult;
                    if (gravity.gravityResult.kind === "move") {
                        gravityMoves++;
                        auditLockWindow("gravity_move", state);
                        probeFocus("gravity", state);
                    }
                    if (gravity.placementResult) {
                        if (beforeLock) auditLockWindow("before_lock", beforeLock);
                        recordLock(gravity.placementResult, usedHold, "gravity");
                    }
                } else if (longDueAt !== null && cancelledAt === null) {
                    // The existing heuristic AI branch has no gravity driver. Advance the real core on the fixture clock.
                    gravity = applyAuthoritativeGravityStep(state, core, {
                        elapsedMs: TICK_MS, gravityDue: now % 500 === 0,
                    });
                    assert(gravity.ok);
                    if (gravity.gravityResult.kind === "move") gravityMoves++;
                    if (gravity.placementResult) naturalLockAt = now;
                }
                if (retryWait) {
                    const key = guardStateKey(state, goal.key);
                    if (key !== retryWait.key) {
                        Object.assign(retryWait.record, { releasedAt: now, releasePiece: state.pieceIndex,
                            releaseState: createHash("sha256").update(key).digest("hex") });
                        retryWait = null;
                        nextEventAt = now;
                    }
                }
                let tick;
                if (!eventMode) {
                    tick = controller.tick();
                } else if (gravity?.placementResult && !waitingForDue) {
                    nextEventAt = now + 1;
                } else if (now === nextEventAt || gravity?.placementResult) {
                    tick = controller.tick();
                    if (tick.kind === "predicting") {
                        // The offline model returns synchronously; drain its result without virtual delay.
                        await Promise.resolve();
                        tick = controller.tick();
                    }
                    if (tick.kind === "scheduled" && tick.dueAt === now) tick = controller.tick();
                    assert(!["predicting", "waiting"].includes(tick.kind), "UNHANDLED_EVENT_WAKE");
                    waitingForDue = tick.kind === "scheduled";
                    nextEventAt = waitingForDue ? tick.dueAt : now + 1;
                    assert(Number.isSafeInteger(nextEventAt) && nextEventAt > now, "INVALID_NEXT_WAKE");
                }
                tick ??= { kind: "physics_only" };
                if (tick.kind === "scheduled") {
                    dueAt = tick.dueAt;
                    if (trace) proposals.at(-1).dueAt = dueAt;
                    if (focusTurn !== null && state.pieceIndex === focusTurn) proposals.at(-1).scheduledAt = now;
                    if (longWait && proposals.at(-1).delayMs === 3437) {
                        assert.equal(dueAt - now, 3437);
                        longDueAt = dueAt;
                    }
                }
                if (tick.kind === "cancelled" || tick.kind === "blocked") {
                    dueAt = null;
                    const proposal = proposals.at(-1);
                    if (trace && proposal?.outcome === "pending") proposal.outcome = tick.kind;
                    if (tick.kind === "blocked" && proposal?.pathIndex !== undefined) traceEnd = "PATH_ACTION_BLOCKED";
                    if (timing?.retryGate && tick.kind === "blocked" && (proposal.reselection
                        || (proposal.reason === "MOVE_RETRY" && LATERAL.has(proposal.action)))) {
                        const key = guardStateKey(state, goal.key);
                        if (!proposal.reselection) assert.equal(lastRejectedMove?.key, key);
                        let progress = null;
                        if (recovery && !recovery.block && !proposal.reselection && state.pieceIndex === recovery.afterPiece + 1) {
                            recovery.block = { at: now, index: proposals.length - 1, action: proposal.action,
                                snapshotSha256: createHash("sha256").update(JSON.stringify(state)).digest("hex"),
                                pathInputs: goalPath(state)?.length ?? null };
                            recovery.onBlock?.({ snapshot: structuredClone(state), context: structuredClone(context),
                                goal: structuredClone(goal), history: structuredClone(history), at: now, previousDispatch }, goalPath);
                            if (recovery.tryAlternative) progress = recovery.progress = { before: recovery.block.pathInputs, after: {} };
                        }
                        const allowed = (timing.singleReselection && !proposal.reselection) || progress
                            ? eligibleAlternativeActions(state, proposal.action, progress) : [];
                        if (allowed.length) {
                            const sha = createHash("sha256").update(key).digest("hex");
                            proposal.alternativeOffer = { state: sha, allowed };
                            alternative = { key, sha, allowed, from: proposals.length - 1 };
                        } else {
                            waitUntilStateChange(proposal, key);
                        }
                    }
                }
                if ((timing?.singleReselection || recovery?.tryAlternative) && tick.kind === "dispatched" && proposals.at(-1)?.reselection) {
                    const proposal = proposals.at(-1);
                    const key = guardStateKey(state, goal.key);
                    if (tick.result === "rejected" || createHash("sha256").update(key).digest("hex") === proposal.reselection.state) {
                        waitUntilStateChange(proposal, key);
                    }
                }
                if (eventMode && tick.kind === "stopped" && proposals.at(-1)?.outcome === "pending") {
                    proposals.at(-1).outcome = "cancelled";
                }
                if (tick.kind === "cancelled" && naturalLockAt !== null) {
                    cancelledAt = now;
                    controller.stop();
                }
                if (tick.kind === "failed") failure = tick.reason;
                if (eventMode) eventProcessedAt = now;
                const gameplayResult = lastResult?.gameplayResult;
                if (lastResult?.ok) {
                    return { ok: true, skipped: false, stateChanged: true, gameplayResult, placementResult: gameplayResult.placementResult };
                }
                if (gravity?.placementResult || gravity?.gravityResult.kind === "move") {
                    return { ok: true, stateChanged: true, gameplayResult: gravity, placementResult: gravity.placementResult };
                }
                return { ok: true, skipped: true, reason: tick.kind };
            },
        },
    });
    try {
        assert(ticker.startRoomTicker(roomId, socket).ok);
        const cpuStart = timing ? process.cpuUsage() : null;
        const tickLimit = eventMode ? placements * 50 * TICK_MS : trace ? placements * 50 * TICK_MS / pollMs : 75;
        for (let i = 0; i < tickLimit && !lockedKey && !failure; i++) {
            const prior = now;
            now = eventMode ? Math.min(nextEventAt ?? Infinity, (Math.floor(now / TICK_MS) + 1) * TICK_MS) : now + pollMs;
            if (eventMode && now > tickLimit) break;
            const wallStart = timing ? performance.now() : 0;
            await ticker.tickRoom(roomId, socket, now - prior);
            if (eventMode) assert.equal(eventProcessedAt, now, "EVENT_CALLBACK_FAILED");
            if (timing) tickDurationsMs.push(performance.now() - wallStart);
            if (trace && (traceEnd || state.gameOver || turns.length >= placements)) break;
            if (longWait && !lockDuringWait && inputs.length === 2) break;
            if (lockDuringWait && cancelledAt !== null && now >= longDueAt + TICK_MS) break;
        }
        if (timing) {
            const { user, system } = process.cpuUsage(cpuStart);
            Object.assign(timing.stats, {
                elapsedVirtualMs: now, roomCallbacks: tickDurationsMs.length, aiPolls, physicsSteps,
                cpuMs: (user + system) / 1000,
                callbackP95Ms: tickDurationsMs.sort((a, b) => a - b)[Math.ceil(tickDurationsMs.length * 0.95) - 1],
            });
        }
        if (timing?.singleReselection || timing?.freshAg) {
            // A core top-out in this fixture can occur without the room-service finish hook.
            assert(storageCalls === 0 || (state.gameOver && storageCalls === 1));
        } else {
            assert.equal(storageCalls, eventMode && state.gameOver ? 1 : 0);
        }
        assert(evidence.every(event => event.trainingEligible === false));
        if (trace) {
            const sent = proposals.filter(row => row.dispatchedAt !== undefined);
            assert.equal(sent.length, inputs.length);
            sent.forEach((row, i) => {
                assert.equal(row.action, inputs[i].action);
                assert(row.dispatchedAt >= row.dueAt);
            });
            assert(turns.length <= placements);
            const dispatches = outcome => Object.fromEntries([...new Set(proposals.map(row => row.action))].map(action =>
                [action, proposals.filter(row => row.action === action && (!outcome || row.outcome === outcome)).length]));
            return {
                seed, end: traceEnd ?? failure ?? (state.gameOver ? "GAME_OVER" :
                    turns.length === placements ? "PLACEMENT_LIMIT" : "TICK_LIMIT"),
                reached: turns.filter(turn => turn.reached).length, locked: turns.length,
                proposed: dispatches(), accepted: dispatches("accepted"),
                blocked: proposals.filter(row => row.outcome === "blocked").length,
                cancelled: proposals.filter(row => row.outcome === "cancelled").length,
                rejected: proposals.filter(row => row.outcome === "rejected").length,
                holdProposals: proposals.filter(row => (row.rawAction ?? row.action) === "hold").length,
                holdSuccesses,
                interventions: proposals.flatMap(row => row.masks ?? []).length,
                timingDistributionChanges: proposals.filter(row => row.timingChange?.changed).length,
                storageCalls, turns, proposals, ...(eventMode ? { elapsedVirtualMs: Math.min(now, tickLimit) } : {}),
                ...(timing?.freshAg ? { elapsedVirtualMs: Math.min(now, 150_000), bagSha256: createHash("sha256").update(JSON.stringify(bag)).digest("hex") } : {}),
                ...(focusTurn === null ? {} : { reachability }),
                ...(timing?.lockAudit ? { lockAudit } : {}),
                ...(pathTiming ? { fixedPath } : {}),
            };
        }
        assert(inputs.every((input, i) => input.accepted && input.action === proposals[i].action));
        assert.equal(failure, null);
        if (lockDuringWait) {
            assert(cancelledAt !== null && cancelledAt === naturalLockAt && cancelledAt < longDueAt);
            assert(now >= longDueAt + TICK_MS);
            assert.equal(inputs.length, 1);
            assert.equal(state.pieceIndex, 2);
            assert.equal(aiSnapshots.at(-1).pieceIndex, 2);
            assert.equal(lockedKey, null);
            assert(evidence.some(event => event.outcome === "cancelled" && event.reason === "CONTEXT_CHANGED"));
        } else if (longWait) {
            assert(longDueAt !== null && naturalLockAt === null && cancelledAt === null);
            assert.equal(proposals.at(-1).delayMs, 3437);
            assert.equal(inputs.length, 2);
            assert(inputs[1].tickMs >= longDueAt && inputs[1].tickMs < longDueAt + TICK_MS);
            assert(gravityMoves > 0 && aiSnapshots.length > inputs.length);
            assert.equal(state.pieceIndex, 1);
        } else {
            assert.equal(aiSnapshots.length, inputs.length);
            assert.equal(lockedKey, goal.key);
            assert.equal(state.pieceIndex, 2);
            assert.equal(aiSnapshots.at(-1).pieceIndex, 2);
        }
        return {
            goal: initialGoal, lockedKey, failure, proposals, inputs, longDueAt, gravityMoves,
            naturalLockAt, cancelledAt, aiSnapshots: aiSnapshots.length, storageCalls,
        };
    } finally {
        controller.stop();
        ticker.stopRoomTicker(roomId);
        deleteMatch(roomId);
    }
}

async function main() {
    const ptBytes = readFileSync(ptPath), aBytes = readFileSync(aPath);
    if (["--fresh-ag-manifest", "--fresh-ag-full", "--cycle-assist-manifest", "--cycle-assist-full"].includes(process.argv[2])) {
        const cycleAssist = process.argv[2].startsWith("--cycle-assist-");
        const executionSha256 = frozenExecutionSha256();
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        const draft = freshAgManifest(modelSha256, executionSha256, cycleAssist);
        if (process.argv[2].endsWith("-manifest")) {
            assert.equal(process.argv.length, 3);
            if (cycleAssist) {
                const at = { pieceType: "bar", row: 20, col: 0, rotation: 0 };
                const a = poseKey(at), b = poseKey({ ...at, col: 1 });
                const trial = [{ action: "move_right", from: a, to: b }, { action: "move_left", from: b, to: a }];
                assert(continuingLateralCycle([...trial, ...trial], at, "move_right"));
                assert(!continuingLateralCycle([...trial, ...trial], at, "rotate"));
                assert(!continuingLateralCycle([...trial, ...trial], { ...at, row: 21 }, "move_right"));
            }
            console.log(JSON.stringify(draft));
            return;
        }
        assert.equal(process.argv.length, 4);
        const manifestBytes = readFileSync(process.argv[3]);
        assert.deepEqual(JSON.parse(manifestBytes), draft, "FRESH_AG_MANIFEST_CHANGED");
        const model = loadFrozenHumanImitationOffline(ptBytes, aBytes);
        const support = JSON.parse(ptBytes).models.T.supportMs;
        const pairs = [];
        for (const { seed, bag } of draft.seeds) {
            const config = { deadline: true, stats: {}, freshAg: true };
            const baseline = cycleAssist ? { ...config, event: true, retryGate: true } : config;
            const a = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, baseline);
            const g = await smoke(model, support, "trace", seed, true, 30, null, null, null, true,
                { ...config, event: true, retryGate: true, cycleAssist });
            assert.equal(a.bagSha256, createHash("sha256").update(JSON.stringify(bag)).digest("hex"));
            assert.equal(g.bagSha256, a.bagSha256);
            pairs.push({ seed, arms: cycleAssist ? { G: a, H: g } : { A: a, G: g } });
            if (pairs.length % 10 === 0) console.error(`[${draft.experimentId}] ${pairs.length}/90`);
        }
        assert.equal(frozenExecutionSha256(), executionSha256);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        assert(manifestBytes.equals(readFileSync(process.argv[3])));
        for (const s of draft.sources.filter(s => s.sha256)) {
            assert.equal(createHash("sha256").update(readFileSync(resolve(root, s.path))).digest("hex"), s.sha256);
        }
        console.log(JSON.stringify({ schemaVersion: 1, experimentId: draft.experimentId, runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            manifestSha256: createHash("sha256").update(manifestBytes).digest("hex"), executionSha256, modelSha256, pairs }));
        return;
    }
    const model = loadFrozenHumanImitationOffline(ptBytes, aBytes);
    const support = JSON.parse(ptBytes).models.T.supportMs;
    if (process.argv[2] === "--recovery-timed-path") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const files = [
            ["human-imitation-pve-fresh-ag-comparison", "440dc6f65a0674297e786983819d9a12f03c9e4bd2eb504f0b9b498eed70c668"],
            ["human-imitation-pve-recovery-once", "b9e4125100d92b621f139c7b5becd5210fd7048c1296e3bf392e69211710ee3d"],
        ].map(([id, sha]) => {
            const path = resolve(root, "data/ml-experiments", id, "run1.json"), bytes = readFileSync(path);
            assert.equal(createHash("sha256").update(bytes).digest("hex"), sha);
            return { path, sha, bytes };
        });
        const [base, recovery] = files.map(f => JSON.parse(f.bytes));
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        assert.deepEqual(base.modelSha256, modelSha256);
        assert.deepEqual(recovery.modelSha256, modelSha256);
        const cases = [];
        for (const { seed, firstMiss, block, progress, candidate } of recovery.pairs) {
            const selected = candidate.proposals.find(p => p.reselection);
            if (!selected) continue;
            assert.equal(selected.outcome, "accepted");
            let start, path;
            const core = await loadGameCore();
            const capture = { afterPiece: firstMiss, tryAlternative: false, onBlock(available, goalPath) {
                start = available;
                const next = structuredClone(available.snapshot);
                const result = applyAuthoritativeInput(next, { action: selected.action, pieceIndex: next.pieceIndex, tick: next.currentTick }, core);
                assert(result.ok);
                const suffix = result.placementResult ? [] : goalPath(next);
                assert(suffix && suffix.length === progress.after[selected.action]);
                path = [selected.action, ...suffix];
            } };
            const g = await smoke(model, support, "trace", seed, true, 30, null, null, null, true,
                { deadline: true, stats: {}, freshAg: true, event: true, retryGate: true, recoverOnce: capture });
            assert(isDeepStrictEqual(g, base.pairs.find(p => p.seed === seed).arms.G));
            assert(isDeepStrictEqual(capture.block, block) && start && path?.length);
            const z = replayRecoveryPath(start, path, model, seed, false, core);
            const t = replayRecoveryPath(start, path, model, seed, true, core);
            assert(t.steps[0].delayMs === selected.delayMs && t.steps[0].appliedAt === selected.dispatchedAt, "FIRST_S_INPUT_NOT_REPRODUCED");
            const actual = candidate.proposals.filter(p => p.pieceIndex === firstMiss + 1 && p.proposedAt > block.at);
            cases.push({ seed, block, goal: start.goal.key, path, initialLock: { ...start.snapshot.lockDelay },
                previousDispatch: start.previousDispatch, arms: { Z: z, T: t }, actualS: { reached: candidate.turns[firstMiss].reached,
                    inputs: actual.map(p => ({ action: p.action, outcome: p.outcome, at: p.dispatchedAt ?? p.checkedAt ?? null })) } });
        }
        assert.deepEqual(cases.map(c => c.seed.slice(-3)), ["006", "021", "035", "056", "070"]);
        assert.equal(frozenExecutionSha256(), executionSha256);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)) && files.every(f => f.bytes.equals(readFileSync(f.path))));
        console.log(JSON.stringify({ schemaVersion: 1, experimentId: "human-imitation-pve-recovery-timed-path", runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            executionSha256, modelSha256, references: files.map(f => f.sha), controlMatches: 5, cases }));
        return;
    }
    if (process.argv[2] === "--recovery-once") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const files = [
            ["human-imitation-pve-fresh-ag-comparison/run1.json", "440dc6f65a0674297e786983819d9a12f03c9e4bd2eb504f0b9b498eed70c668"],
            ["human-imitation-pve-topout-recovery-audit/run1.json", "2b238089dddceefa3c1ab1de6a6c25befd35607946f6e48b6915992409e7c64d"],
        ].map(([file, sha]) => {
            const path = resolve(root, "data/ml-experiments", file), bytes = readFileSync(path);
            assert.equal(createHash("sha256").update(bytes).digest("hex"), sha);
            return { path, sha, bytes };
        });
        const ref = JSON.parse(files[0].bytes), audit = JSON.parse(files[1].bytes);
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        assert.equal(audit.referenceSha256, files[0].sha);
        assert.deepEqual(ref.modelSha256, modelSha256);
        assert.deepEqual(audit.modelSha256, modelSha256);
        const failures = ref.pairs.filter(pair => pair.arms.G.end === "GAME_OVER");
        assert.equal(failures.length, 8);
        assert.deepEqual(failures.map(p => p.seed), audit.pairs.map(p => p.seed));
        const pairs = [];
        for (const { seed, arms: { G: archived } } of failures) {
            const firstMiss = archived.turns.find(t => !t.reached).pieceIndex;
            const config = { deadline: true, stats: {}, freshAg: true, event: true, retryGate: true };
            const control = { afterPiece: firstMiss, tryAlternative: false };
            const treatment = { afterPiece: firstMiss, tryAlternative: true };
            const g = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, { ...config, recoverOnce: control });
            const s = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, { ...config, recoverOnce: treatment });
            assert(isDeepStrictEqual(g, archived), `RECOVERY_CONTROL_NOT_REPRODUCED:${seed}`);
            assert(control.start && isDeepStrictEqual(treatment.start, control.start), `RECOVERY_START_MISMATCH:${seed}`);
            assert(isDeepStrictEqual(treatment.block, control.block), `RECOVERY_BLOCK_MISMATCH:${seed}`);
            assert.equal(s.bagSha256, g.bagSha256);
            assert.deepEqual(s.turns.slice(0, firstMiss), g.turns.slice(0, firstMiss));
            const prefixLength = control.block?.index ?? control.start.proposalCount;
            assert(isDeepStrictEqual(s.proposals.slice(0, prefixLength), g.proposals.slice(0, prefixLength)), `RECOVERY_PREFIX_MISMATCH:${seed}`);
            const alt = s.proposals.filter(p => p.reselection);
            assert(alt.length <= 1);
            if (!alt.length && !Object.keys(treatment.progress?.after ?? {}).length) {
                assert(isDeepStrictEqual(s, g), `RECOVERY_NO_ELIGIBLE_INPUT_CHANGED_TRACE:${seed}`);
            }
            pairs.push({ seed, firstMiss, start: control.start, block: control.block ?? null,
                progress: treatment.progress ?? null, candidate: s });
        }
        assert.equal(frozenExecutionSha256(), executionSha256);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        assert(files.every(f => f.bytes.equals(readFileSync(f.path))));
        console.log(JSON.stringify({ schemaVersion: 1, experimentId: "human-imitation-pve-recovery-once", runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            executionSha256, modelSha256, references: files.map(f => f.sha), controlMatches: 8, identicalStarts: 8, pairs }));
        return;
    }
    if (process.argv[2] === "--topout-recovery-audit") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const dir = resolve(root, "data/ml-experiments/human-imitation-pve-fresh-ag-comparison");
        const bytes = readFileSync(resolve(dir, "run1.json"));
        const manifestBytes = readFileSync(resolve(dir, "run1-manifest.json"));
        const referenceSha256 = createHash("sha256").update(bytes).digest("hex");
        const manifestSha256 = createHash("sha256").update(manifestBytes).digest("hex");
        assert.equal(referenceSha256, "440dc6f65a0674297e786983819d9a12f03c9e4bd2eb504f0b9b498eed70c668");
        assert.equal(manifestSha256, "9128ec1aee88cc4e5082227ee0e528192340be64cf26041072727ed2d858263d");
        const saved = JSON.parse(bytes), manifest = JSON.parse(manifestBytes);
        assert.equal(saved.manifestSha256, manifestSha256);
        assert.deepEqual(saved.pairs.map(p => p.seed), manifest.seeds.map(p => p.seed));
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        assert.deepEqual(saved.modelSha256, modelSha256);
        assert.deepEqual(manifest.modelSha256, modelSha256);
        const failures = saved.pairs.filter(p => p.arms.G.end === "GAME_OVER");
        assert.equal(failures.length, 8);
        const pairs = [];
        for (const { seed, arms: { A, G } } of failures) {
            const firstMiss = G.turns.find(t => !t.reached).pieceIndex;
            const firstSplit = G.turns.find(t => t.pieceIndex > firstMiss && A.turns[t.pieceIndex - 1]
                && A.turns[t.pieceIndex - 1].reached !== t.reached)?.pieceIndex ?? null;
            const recovery = Object.fromEntries([["A", A], ["G", G]].map(([arm, trace]) => [arm,
                trace.turns.find(t => t.pieceIndex > firstMiss && t.reached)?.pieceIndex ?? null]));
            const focusPieces = [...new Set([firstMiss, firstMiss + 1, firstMiss + 2, firstMiss + 3, firstSplit,
                recovery.A, recovery.G].filter(t => t !== null && t <= Math.max(A.locked, G.locked)))].sort((a, b) => a - b);
            const bag = manifest.seeds.find(p => p.seed === seed).bag;
            assert.deepEqual(generateBagStream(seed, 67), bag);
            const arms = {};
            for (const [arm, archived] of [["A", A], ["G", G]]) {
                const { lockAudit, ...replay } = await smoke(model, support, "trace", seed, true, 30, null, null, null, true,
                    { deadline: true, stats: {}, freshAg: true, event: arm === "G", retryGate: arm === "G", lockAudit: new Set(focusPieces) });
                assert(isDeepStrictEqual(replay, archived), `TOPOUT_AUDIT_REFERENCE_NOT_REPRODUCED:${arm}:${seed}`);
                arms[arm] = lockAudit;
            }
            pairs.push({ seed, firstMiss, firstSplit, recovery, focusPieces, arms });
        }
        assert.equal(frozenExecutionSha256(), executionSha256);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        assert(bytes.equals(readFileSync(resolve(dir, "run1.json"))) && manifestBytes.equals(readFileSync(resolve(dir, "run1-manifest.json"))));
        console.log(JSON.stringify({ schemaVersion: 1, experimentId: "human-imitation-pve-topout-recovery-audit", runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            executionSha256, modelSha256, referenceSha256, manifestSha256, replayMatchCount: pairs.length * 2, pairs }));
        return;
    }
    if (process.argv[2] === "--gravity-lock-audit-067-073") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const refs = Object.fromEntries([
            ["A", "timing-deadline", "fe9d3693715554e01ee7c2d34e09e865cf8afc24749472f42a8a8f31149cc18a"],
            ["G", "event-retry-gate", "3286631cf37981f460d8f44535f3baa713694115d1e500ce1871b72cd10328a1"],
        ].map(([arm, id, sha]) => {
            const path = resolve(root, `data/ml-experiments/human-imitation-pve-${id}/run1.json`);
            const bytes = readFileSync(path);
            assert.equal(createHash("sha256").update(bytes).digest("hex"), sha);
            return [arm, { path, bytes, sha, report: JSON.parse(bytes) }];
        }));
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        const pairs = [];
        for (const suffix of ["067", "073"]) {
            const seed = `${RETRY_FRESH_SEED_PREFIX}-${suffix}`;
            const a = refs.A.report.pairs.find(p => p.seed === seed).arms.deadline100;
            const g = refs.G.report.pairs.find(p => p.seed === seed).gate;
            const wrong = g.turns.filter(t => !t.reached);
            assert.equal(wrong.length, suffix === "067" ? 18 : 10);
            assert(wrong.every(t => t.source === "gravity"));
            const focus = new Set(wrong.map(t => t.pieceIndex));
            const arms = {};
            for (const [arm, archived] of [["A", a], ["G", g]]) {
                assert.deepEqual(modelSha256, refs[arm].report.modelSha256);
                const { lockAudit, ...replay } = await smoke(model, support, "trace", seed, true, 30, null, null, null, true,
                    { deadline: true, stats: {}, event: arm === "G", retryGate: arm === "G", lockAudit: focus });
                assert(isDeepStrictEqual(replay, archived), `GRAVITY_AUDIT_REFERENCE_NOT_REPRODUCED:${arm}:${seed}`);
                arms[arm] = lockAudit;
            }
            pairs.push({ seed, pieces: [...focus], arms });
        }
        assert.equal(frozenExecutionSha256(), executionSha256);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        assert(Object.values(refs).every(r => r.bytes.equals(readFileSync(r.path))));
        console.log(JSON.stringify({ schemaVersion: 1, experimentId: "human-imitation-pve-gravity-lock-audit", runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            executionSha256, modelSha256, references: { A: refs.A.sha, G: refs.G.sha }, replayMatchCount: 4, pairs }));
        return;
    }
    if (["--event-retry-gate-90", "--single-reselection-90"].includes(process.argv[2])) {
        assert.equal(process.argv.length, 3);
        const singleReselection = process.argv[2] === "--single-reselection-90";
        const experimentId = singleReselection ? "human-imitation-pve-single-reselection" : "human-imitation-pve-event-retry-gate";
        const executionSha256 = frozenExecutionSha256();
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        const pairs = [];
        for (const seed of retryComparisonCohorts().fresh) {
            const gate = await smoke(model, support, "trace", seed, true, 30, null, null, null, true,
                { deadline: true, stats: {}, event: true, retryGate: true, singleReselection });
            pairs.push(singleReselection ? { seed, candidate: gate } : { seed, gate });
            if (pairs.length % 10 === 0) console.error(`[${experimentId}] ${pairs.length}/90`);
        }
        assert(executionSha256 === frozenExecutionSha256() && ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({ schemaVersion: 1, experimentId, runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            executionSha256, modelSha256, nodeVersion: process.version, physicsTickMs: TICK_MS, gravityMs: 500,
            maxPlacementsPerSeed: 30, maxVirtualMsPerSeed: 150_000, pairs }));
        return;
    }
    if (process.argv[2] === "--event-rollout-90") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const referencePath = resolve(root, "data/ml-experiments/human-imitation-pve-timing-deadline/run1.json");
        const bytes = readFileSync(referencePath);
        const referenceSha256 = createHash("sha256").update(bytes).digest("hex");
        assert.equal(referenceSha256, "fe9d3693715554e01ee7c2d34e09e865cf8afc24749472f42a8a8f31149cc18a");
        const reference = JSON.parse(bytes);
        const modelSha256 = { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") };
        assert.deepEqual(modelSha256, reference.modelSha256);
        assert.deepEqual(reference.pairs.map(p => p.seed), retryComparisonCohorts().fresh);
        const pairs = [];
        for (const { seed, arms } of reference.pairs) {
            const timing = { deadline: true, stats: {} };
            const a = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, timing);
            assert(isDeepStrictEqual(a, arms.deadline100), `EVENT_A_REFERENCE_NOT_REPRODUCED:${seed}`);
            const event = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, { ...timing, event: true });
            pairs.push({ seed, event }); // A is read from the pinned archive; do not duplicate its traces.
            if (pairs.length % 10 === 0) console.error(`[event-rollout] ${pairs.length}/${reference.pairs.length} pairs`);
        }
        assert(executionSha256 === frozenExecutionSha256() && bytes.equals(readFileSync(referencePath)));
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({ schemaVersion: 1, experimentId: "human-imitation-pve-event-rollout", runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            aReproducedCount: pairs.length, executionSha256, referenceSha256, modelSha256, nodeVersion: process.version,
            physicsTickMs: TICK_MS, gravityMs: 500, maxPlacementsPerSeed: 30, maxVirtualMsPerSeed: 150_000, pairs }));
        return;
    }
    if (process.argv[2] === "--single-input-event-064") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const bytes = readFileSync(resolve(root, "data/ml-experiments/human-imitation-pve-timing-deadline/run1.json"));
        const referenceSha256 = createHash("sha256").update(bytes).digest("hex");
        assert.equal(referenceSha256, "fe9d3693715554e01ee7c2d34e09e865cf8afc24749472f42a8a8f31149cc18a");
        const { seed, arms } = JSON.parse(bytes).pairs.find(p => p.seed === `${RETRY_FRESH_SEED_PREFIX}-064`);
        const archived = arms.deadline100;
        assert(archived.end === "NO_OP_BUDGET" && archived.locked === 17);
        const start = archived.proposals.length - 8;
        assert(archived.proposals.slice(start).every(p => p.pieceIndex === 18 && p.outcome === "blocked"));
        const captured = new Map();
        const current = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, {
            pollMs: 100, deadline: true, stats: {},
            capture(index, snapshot, anchorAt) {
                if (index >= start) captured.set(index, { snapshot: structuredClone(snapshot), anchorAt });
            },
        });
        assert.deepEqual(current, archived, "SINGLE_INPUT_A_REFERENCE_NOT_REPRODUCED");
        assert.equal(captured.size, 8);
        const core = await loadGameCore();
        const results = [];
        const add = (id, kind, snapshot, proposal, goal = null) => {
            const before = JSON.stringify(snapshot);
            results.push({
                id, kind, pieceIndex: snapshot.pieceIndex, initialPose: snapshot.activePiece,
                remainingLockMs: snapshot.lockDelay.remainingMs, goal, proposal,
                snapshotSha256: createHash("sha256").update(before).digest("hex"),
                ...compareSingleInput(snapshot, proposal, core),
            });
            assert.equal(JSON.stringify(snapshot), before, "SOURCE_SNAPSHOT_CHANGED");
        };
        for (const [index, { snapshot, anchorAt }] of captured) {
            const p = archived.proposals[index];
            assert.equal(anchorAt + p.delayMs, p.dueAt);
            add(`064-${index - start + 1}`, "replayed_064", snapshot,
                { action: p.action, anchorAt, delayMs: p.delayMs, proposedAt: p.proposedAt, readyAt: p.proposedAt }, p.goal);
            const { poll100 } = results.at(-1);
            assert.equal(poll100.outcome, p.outcome);
            assert.equal(poll100.reason, p.reason);
            assert.deepEqual(poll100.checkedPose, p.checkedPose);
        }
        const roomId = "single-input-safety";
        const fixture = createMatch({ roomId, mode: "pve", status: "playing",
            players: [{ playerId: "fixture-human", playerType: "human" }, { playerId: "fixture-ai", playerType: "heuristic_ai" }] });
        assert(fixture.ok);
        try {
            const state = fixture.match.players[1].authoritativeState;
            const active = core.getSpawnedPiece(state.board, "tree");
            active.row = core.getHardDropRow(active, row => core.canPlacePiece(state.board, { ...active, row }, core.BLOCKS));
            state.activePiece = active;
            state.pendingPiece = { ...active };
            state.pieceQueue = ["bar", "square", "zee"];
            for (const [id, remainingMs, delayMs, readyAt, expectedA, expectedE] of [
                ["legal_window", 190, 179, 0, "cancelled", "accepted"],
                ["expired_before_both", 160, 179, 0, "cancelled", "cancelled"],
                ["physics_input_tie", 200, 200, 0, "cancelled", "cancelled"],
                ["late_ready", 500, 179, 210, "accepted", "accepted"],
            ]) {
                state.lockDelay = { ...core.createLockDelay(active.row), hasTouchedGround: true, remainingMs };
                add(id, "fixture", structuredClone(state), { action: "rotate", anchorAt: 0, delayMs, proposedAt: 0, readyAt });
                const row = results.at(-1);
                assert.equal(row.poll100.outcome, expectedA, id);
                assert.equal(row.event.outcome, expectedE, id);
            }
        } finally {
            deleteMatch(roomId);
        }
        assert.equal(frozenExecutionSha256(), executionSha256);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            schemaVersion: 1, experimentId: "human-imitation-pve-single-input-event", runMode: "full",
            fullCohortCovered: true, modelFitCount: 0, productionIntegration: false, policyDecisionEligible: false,
            executionSha256, referenceSha256, seed, cases: results,
            modelSha256: { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") },
        }));
        return;
    }
    if (process.argv[2] === "--timing-deadline-90") {
        assert.equal(process.argv.length, 3);
        const executionSha256 = frozenExecutionSha256();
        const referenceBytes = readFileSync(resolve(root, "data/ml-experiments/human-imitation-pve-retry-recheck-100/run1.json"));
        const referenceSha256 = createHash("sha256").update(referenceBytes).digest("hex");
        assert.equal(referenceSha256, "14cf44669c8e23a725934a407385d23fbd3013c04059115700a7df5494f8d98f");
        const fresh = JSON.parse(referenceBytes).pairs.filter(pair => pair.cohort === "fresh");
        assert.deepEqual(fresh.map(pair => pair.seed), retryComparisonCohorts().fresh);
        const modes = [
            { name: "legacy100", pollMs: 100, deadline: false },
            { name: "deadline100", pollMs: 100, deadline: true },
            { name: "deadline50", pollMs: 50, deadline: true },
        ];
        const pairs = [];
        for (const { seed, candidate: archived } of fresh) {
            const arms = {}, localLoad = {};
            let legacyCancelledDeadlineDifferences = [];
            for (const mode of modes) {
                const stats = {};
                const result = await smoke(model, support, "trace", seed, true, 30, null, null, null, true, { ...mode, stats });
                if (!mode.deadline) legacyCancelledDeadlineDifferences = compareLegacyTiming(result, archived);
                arms[mode.name] = result;
                localLoad[mode.name] = stats;
            }
            pairs.push({ seed, arms, localLoad, legacyCancelledDeadlineDifferences });
            if (pairs.length % 10 === 0) console.error(`[timing-deadline] ${pairs.length}/${fresh.length} triplets`);
        }
        assert.equal(frozenExecutionSha256(), executionSha256, "EXECUTION_CHANGED_DURING_RUN");
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            schemaVersion: 1, experimentId: "human-imitation-pve-timing-deadline", runMode: "full",
            fullCohortCovered: true, policyDecisionEligible: false, canonicalResultEligible: false, modelFitCount: 0,
            executionSha256, referenceSha256, nodeVersion: process.version, physicsTickMs: TICK_MS, gravityMs: 500,
            maxPlacementsPerSeed: 30, maxVirtualMsPerSeed: 150000,
            loadEvidence: "local_serial_fixture", modes, pairs,
            modelSha256: { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") },
        }));
        return;
    }
    if (["--retry-recheck-004-010", "--retry-recheck-100"].includes(process.argv[2])) {
        assert.equal(process.argv.length, 3);
        const expanded = process.argv[2] === "--retry-recheck-100";
        const cohorts = expanded ? retryComparisonCohorts()
            : { regression: ["004", "010"].map(suffix => `${FROZEN_SEED_PREFIX}-${suffix}`), fresh: [] };
        const regressionSeeds = new Set(cohorts.regression);
        const seeds = [...cohorts.regression, ...cohorts.fresh];
        const references = expanded ? {
            controls: JSON.parse(readFileSync(resolve(root, "data/ml-experiments/human-imitation-pve-frozen-new-seeds/run1.json"))).streams,
            pairs: JSON.parse(readFileSync(resolve(root, "data/ml-experiments/human-imitation-pve-retry-recheck/run1.json"))).pairs,
        } : null;
        const executionSha256 = frozenExecutionSha256();
        const pairs = [];
        for (const seed of seeds) {
            const control = await smoke(model, support, "trace", seed, true, 30);
            const candidate = await smoke(model, support, "trace", seed, true, 30, null, null, null, true);
            const bagPrefixSha256 = createHash("sha256").update(bagPrefix(seed)).digest("hex");
            const pair = { seed, bagPrefixSha256, control, candidate };
            if (references && regressionSeeds.has(seed)) {
                assert.deepEqual({ ...control, bagPrefixSha256 }, references.controls.find(row => row.seed === seed),
                    `CONTROL_NOT_REPRODUCED:${seed}`);
                const referencePair = references.pairs.find(row => row.seed === seed);
                if (referencePair) assert.deepEqual(pair, referencePair, `PAIR_NOT_REPRODUCED:${seed}`);
            }
            pairs.push({ ...pair,
                ...(expanded ? { cohort: regressionSeeds.has(seed) ? "regression" : "fresh" } : {}) });
            if (expanded && pairs.length % 10 === 0) console.error(`[retry-recheck] ${pairs.length}/${seeds.length} pairs`);
        }
        assert.equal(frozenExecutionSha256(), executionSha256, "EXECUTION_CHANGED_DURING_RUN");
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            schemaVersion: 1, experimentId: expanded ? "human-imitation-pve-retry-recheck-100"
                : "human-imitation-pve-retry-recheck", runMode: "full",
            fullCohortCovered: true, policyDecisionEligible: false, canonicalResultEligible: false, modelFitCount: 0,
            executionSha256, nodeVersion: process.version, tickMs: TICK_MS, maxPlacementsPerSeed: 30,
            modelSha256: { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") },
            pairs,
        }));
        return;
    }
    if (process.argv[2] === "--frozen-seeds") {
        const [mode, expected, ...extra] = process.argv.slice(3);
        assert(extra.length === 0 && ["fingerprint", "smoke", "full"].includes(mode), "FROZEN_SEED_MODE_REQUIRED");
        const executionSha256 = frozenExecutionSha256();
        const identity = {
            executionSha256, nodeVersion: process.version,
            modelSha256: { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") },
        };
        if (mode === "fingerprint") {
            assert.equal(expected, undefined);
            console.log(JSON.stringify(identity));
            return;
        }
        assert.equal(executionSha256, expected, "FROZEN_EXECUTION_SHA_MISMATCH");
        const fullSeeds = numberedSeeds(FROZEN_SEED_PREFIX, 10);
        const smokeSeed = FROZEN_SMOKE_SEED;
        const previousSeeds = previousTraceSeeds();
        const usedPrefixes = new Set(previousSeeds.map(bagPrefix));
        for (const seed of [...fullSeeds, smokeSeed]) {
            const prefix = bagPrefix(seed);
            assert(!previousSeeds.includes(seed) && !usedPrefixes.has(prefix), "SEED_OR_BAG_PREFIX_OVERLAP");
            usedPrefixes.add(prefix);
        }
        const placements = mode === "full" ? 30 : 3;
        const streams = [];
        for (const seed of mode === "full" ? fullSeeds : [smokeSeed]) {
            const trace = await smoke(model, support, "trace", seed, true, placements);
            assert(trace.proposals.every(row => row.pathIndex === undefined && row.intervention === undefined),
                "FROZEN_POLICY_PATH_INJECTION");
            streams.push({ ...trace, bagPrefixSha256: createHash("sha256").update(bagPrefix(seed)).digest("hex") });
        }
        assert.equal(frozenExecutionSha256(), executionSha256, "FROZEN_EXECUTION_CHANGED_DURING_RUN");
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            schemaVersion: 1, experimentId: FROZEN_EXPERIMENT_ID, runMode: mode, fullCohortCovered: mode === "full",
            policyDecisionEligible: false, canonicalResultEligible: false, modelFitCount: 0, guarded: true,
            tickMs: TICK_MS, maxPlacementsPerSeed: placements, maxTicksPerSeed: placements * 50,
            priorSeedPrefixesChecked: previousSeeds.length, bagPrefixPieces: 14, ...identity, streams,
        }));
        return;
    }
    if (["--path-timing-015", "--gravity-path-015", "--short-path-timing-015", "--isolated-wait-015"].includes(process.argv[2])) {
        const args = process.argv.slice(3);
        assert(args.length === 1 && ["smoke", "full"].includes(args[0]), "PATH_TIMING_MODE_REQUIRED");
        const [runMode] = args;
        const pieceIndex = 6, seed = TRACE_SEEDS[1], isSmoke = runMode === "smoke";
        const gravityComparison = process.argv[2] === "--gravity-path-015";
        const isolatedWait = process.argv[2] === "--isolated-wait-015";
        const shortPathTiming = process.argv[2] === "--short-path-timing-015" || isolatedWait;
        const hasDropCount = gravityComparison || shortPathTiming;
        const conditions = gravityComparison
            ? [2, 1, 0].map(dropCount => ({ wait: "zero", dropCount }))
            : isolatedWait
                ? [{ wait: "zero", dropCount: 1 },
                    ...[0, 2].map(timedPathIndex => ({ wait: "model", dropCount: 1, timedPathIndex }))]
                : ["model", "zero"].map(wait => shortPathTiming ? { wait, dropCount: 1 } : { wait });
        const results = [];
        for (const condition of conditions) {
            results.push(await smoke(model, support, "trace", seed, true, pieceIndex, pieceIndex, null,
                { ...condition, smoke: isSmoke }));
        }
        const [control] = results;
        assert(control.fixedPath, "PATH_TIMING_CUTOVER_NOT_REACHED");
        if (!shortPathTiming) {
            assert.deepEqual(control.fixedPath.actions, ["rotate_ccw", "move_right", "soft_drop", "soft_drop", "rotate", "hard_drop"]);
        }
        const firstPathIndex = control.proposals.findIndex(row => row.pathIndex === 0);
        assert.equal(firstPathIndex, 35);
        const arms = results.map((result, i) => {
            const condition = conditions[i];
            const { wait, dropCount, timedPathIndex } = condition;
            const expectedActions = hasDropCount
                ? ["rotate_ccw", "move_right", ...Array(dropCount).fill("soft_drop"), "rotate", "hard_drop"]
                : control.fixedPath.actions;
            assert.deepEqual(result.fixedPath, { ...control.fixedPath, actions: expectedActions });
            assert.deepEqual(result.proposals.slice(0, firstPathIndex), control.proposals.slice(0, firstPathIndex));
            assert.deepEqual(result.turns.slice(0, 5), control.turns.slice(0, 5));
            const steps = result.proposals.filter(row => row.pathIndex !== undefined);
            const lock = result.turns.find(row => row.pieceIndex === pieceIndex) ?? null;
            const expectedEnds = isSmoke ? [hasDropCount ? "PATH_SHARED_INPUTS_APPLIED" : "PATH_FIRST_INPUT_APPLIED"]
                : lock ? ["PLACEMENT_LIMIT", "GAME_OVER"]
                    : ["PATH_ACTION_BLOCKED", "PATH_INPUT_REJECTED", "PATH_ENDED_WITHOUT_LOCK"];
            assert(steps.length > 0 && expectedEnds.includes(result.end), `UNEXPECTED_PATH_TIMING_END:${result.end}`);
            if (isSmoke) assert(steps.length === (hasDropCount ? 2 : 1)
                && steps.every(step => step.outcome === "accepted") && lock === null);
            steps.forEach((step, i) => {
                assert.equal(step.pathIndex, i);
                assert.equal(step.action, result.fixedPath.actions[i]);
                assert(Number.isFinite(step.modelDelayMs));
                assert.equal(step.delayMs, usesModelWait(condition, i) ? step.modelDelayMs : 0);
                if (step.scheduledAt !== undefined) assert.equal(step.dueAt, step.scheduledAt + step.delayMs);
                if (step.dispatchedAt !== undefined) assert(step.dispatchedAt > step.scheduledAt);
            });
            return {
                wait, end: result.end, lock, steps,
                ...(isolatedWait ? { timedPathIndex: timedPathIndex ?? null } : {}),
                ...(hasDropCount ? {
                    dropCount,
                    actions: result.fixedPath.actions,
                    gravityMoves: result.reachability.filter(row => row.stage === "gravity" && row.at > control.fixedPath.at)
                        .map(({ at, pose }) => ({ at, row: pose.row, col: pose.col, rotation: pose.rotation })),
                } : {}),
            };
        });
        assert.equal(arms[0].steps[0].modelDelayMs, arms[1].steps[0].modelDelayMs);
        assert.equal(arms[0].steps[0].scheduledAt, arms[1].steps[0].scheduledAt);
        if (gravityComparison) {
            for (const arm of arms.slice(1)) assert.deepEqual(arm.steps.slice(0, 2), arms[0].steps.slice(0, 2));
        }
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            schemaVersion: 1, runMode, fullCohortCovered: !isSmoke, policyDecisionEligible: false,
            canonicalResultEligible: false, seed, pieceIndex, tickMs: TICK_MS, modelFitCount: 0,
            modelSha256: { pt: createHash("sha256").update(ptBytes).digest("hex"), a: createHash("sha256").update(aBytes).digest("hex") },
            unchangedProposals: firstPathIndex, unchangedLocks: 5, path: control.fixedPath, arms,
            ...(gravityComparison ? { experimentId: "human-imitation-pve-gravity-path-015" } : {}),
            ...(shortPathTiming ? { experimentId: isolatedWait
                ? "human-imitation-pve-isolated-wait-015" : "human-imitation-pve-short-path-timing-015" } : {}),
        }, null, 2));
        return;
    }
    if (process.argv[2] === "--intervene-015") {
        const pieceIndex = 6, at = 14_000, seed = TRACE_SEEDS[1];
        const control = await smoke(model, support, "trace", seed, true, pieceIndex, pieceIndex);
        const variant = await smoke(model, support, "trace", seed, true, pieceIndex, pieceIndex, at);
        const index = control.proposals.findIndex(row => row.pieceIndex === pieceIndex && row.proposedAt === at);
        assert(index >= 0, "CONTROL_PROPOSAL_MISSING");
        const original = control.proposals[index], replacement = variant.proposals[index];
        assert.equal(original.action, "move_right");
        assert.equal(original.outcome, "blocked");
        assert.equal(original.reason, "MOVE_RETRY");
        assert.deepEqual(variant.proposals.slice(0, index), control.proposals.slice(0, index));
        assert.deepEqual(variant.turns.slice(0, 5), control.turns.slice(0, 5));
        assert.deepEqual(replacement.intervention, { from: "move_right", to: "rotate_ccw" });
        assert.equal(variant.proposals.filter(row => row.intervention).length, 1);
        assert.equal(replacement.delayMs, original.delayMs);
        assert.equal(replacement.dueAt, original.dueAt);
        assert.deepEqual(replacement.checkedPose, original.checkedPose);
        assert.equal(replacement.outcome, "accepted");
        const originalLock = control.turns.find(turn => turn.pieceIndex === pieceIndex);
        const variantLock = variant.turns.find(turn => turn.pieceIndex === pieceIndex) ?? null;
        assert(originalLock?.source === "gravity" && !originalLock.reached, "CONTROL_FAILURE_NOT_REPRODUCED");
        assert(variant.end !== "PREFLIGHT_STEP_FAILED", "VARIANT_HARNESS_FAILED");
        if (variantLock) assert.equal(variantLock.goal, originalLock.goal);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            seed, pieceIndex, unchangedProposals: index, unchangedLocks: 5, original, replacement,
            control: { lock: originalLock, end: control.end },
            variant: { lock: variantLock, end: variant.end, laterProposals: variant.proposals.slice(index + 1),
                laterReachability: variant.reachability.filter(row => row.at >= replacement.dispatchedAt) },
        }, null, 2));
        return;
    }
    if (process.argv[2] === "--diagnose-015") {
        const turnIndex = 6;
        const result = await smoke(model, support, "trace", TRACE_SEEDS[1], true, turnIndex, turnIndex);
        const turn = result.turns.find(entry => entry.pieceIndex === turnIndex);
        assert(turn && !turn.reached && turn.source === "gravity", "FOCUS_FAILURE_NOT_REPRODUCED");
        const { reachability } = result;
        assert(reachability.length > 0 && reachability[0].path !== null, "FOCUS_GOAL_NOT_INITIALLY_REACHABLE");
        const lastReachable = reachability.findLastIndex(entry => entry.path !== null);
        const losses = reachability.filter((entry, i) => i > 0 && entry.path === null && reachability[i - 1].path !== null);
        assert.equal(reachability.at(-1).at, turn.at, "FOCUS_PRE_LOCK_CHECK_MISSING");
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({
            turn, firstLoss: losses[0] ?? null, lastReachable: reachability[lastReachable],
            finalLoss: reachability[lastReachable + 1] ?? null, losses, reachability,
            proposals: result.proposals.map((proposal, i) => ({ index: i + 1, ...proposal }))
                .filter(proposal => proposal.pieceIndex === turnIndex),
        }, null, 2));
        return;
    }
    if (process.argv[2] === "--paired") {
        const wrongLocks = stream => stream.locked - stream.reached;
        assert.deepEqual(selectGuardedAction([0.3, 0.5, 0, 0.2, 0, 0, 0], "goal", "move_left", () => "elsewhere"),
            { action: "rotate", rawAction: "move_left", masks: ["rejected_move_retry", "final_hard_drop_check"] });
        assert.deepEqual(selectGuardedAction([0.5, 0.3, 0, 0.2, 0, 0, 0], "goal", null, () => "elsewhere"),
            { action: "move_left", rawAction: "hard_drop", masks: ["off_goal_hard_drop"] });
        async function pair(seeds, placements) {
            const pairs = [];
            for (const seed of seeds) {
                const raw = await smoke(model, support, "trace", seed, false, placements);
                const guarded = await smoke(model, support, "trace", seed, true, placements);
                assert([raw, guarded].every(stream => stream.proposals.length > 0 && stream.end !== "PREFLIGHT_STEP_FAILED"));
                pairs.push({ seed, raw, guarded });
            }
            return pairs;
        }
        const short = await pair(TRACE_SEEDS, TRACE_PLACEMENTS);
        assert(short.some(({ guarded }) => guarded.timingDistributionChanges > 0), "TIMING_NOT_RECONDITIONED");
        const [repeat, drop, control] = short;
        const reasons = [];
        if (repeat.raw.end !== "NO_OP_BUDGET" || repeat.guarded.end === "NO_OP_BUDGET"
            || repeat.guarded.locked <= repeat.raw.locked || repeat.guarded.blocked >= repeat.raw.blocked) {
            reasons.push("012_REPEAT_NOT_RESOLVED");
        }
        if (wrongLocks(drop.raw) === 0 || wrongLocks(drop.guarded) >= wrongLocks(drop.raw)
            || drop.guarded.locked < drop.raw.locked) reasons.push("015_WRONG_LOCK_NOT_REDUCED");
        if (control.guarded.locked < control.raw.locked || control.guarded.reached < control.raw.reached) {
            reasons.push("018_CONTROL_REGRESSED");
        }
        if (short.some(({ guarded }) => guarded.rejected > 0)) reasons.push("CORE_REJECTED_GUARDED_INPUT");
        const extended = reasons.length === 0 ? await pair(EXTENDED_SEEDS, 30) : null;
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({ short, gate: { passed: reasons.length === 0, reasons }, extended }, null, 2));
        return;
    }
    if (process.argv[2] === "--trace") {
        const streams = [];
        for (const seed of TRACE_SEEDS) streams.push(await smoke(model, support, "trace", seed));
        assert(streams.every(stream => stream.proposals.length > 0 && stream.end !== "PREFLIGHT_STEP_FAILED"));
        assert(streams.reduce((total, stream) => total + stream.locked, 0) > TRACE_SEEDS.length);
        assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
        console.log(JSON.stringify({ streams }, null, 2));
        return;
    }
    const normal = await smoke(model, support, "normal");
    const longDelay = await smoke(model, support, "long-wait");
    const lockDuringDelay = await smoke(model, support, "lock-during-wait");
    assert(ptBytes.equals(readFileSync(ptPath)) && aBytes.equals(readFileSync(aPath)));
    console.log(JSON.stringify({ normal, longDelay, lockDuringDelay }, null, 2));
}

module.exports = { stillBlockedLateral, retryComparisonCohorts, compareLegacyTiming };
if (require.main === module) {
    main().catch(error => {
        console.error(error);
        process.exitCode = 1;
    });
}
