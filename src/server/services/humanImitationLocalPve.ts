import { createHash } from "node:crypto";
import { generateReachablePlacements } from "../../client/game/ai/heuristic/reachablePlacementPlanner.js";
import { physicalGoal } from "./humanImitationGoal.js";
import { HUMAN_IMITATION_ACTIONS, loadHumanImitationModel } from "./humanImitationModel.js";
import { createHumanImitationPendingInputPreflight } from "./humanImitationPendingInputPreflight.js";
import {
    applyAuthoritativeInputToMatchPlayerState, ensurePlayerBagQueue, getMatchState,
} from "./matchService.js";
import { applyAuthoritativeInput } from "./playerGameplayStep.js";
import type { GameCore } from "./gameCoreLoader.js";
import type { HumanImitationAttempt, HumanImitationContext, HumanImitationGoal } from "./humanImitationModel.js";
import type { AuthoritativeInput, AuthoritativePlayerState, MatchPlayer, MatchState } from "./matchService.js";
import type { PlacementWorker } from "./humanPlacementWorker.js";
import type { PveAiStepResult } from "./pveAiPlayerService.js";

type Action = AuthoritativeInput["action"];
type LocalImitationEvent = "selected" | "ready" | "fallback" | "pace" | "blocked" | "parked" | "reselected" | "loop_assist";
const HORIZONTAL_RUN = 6;
const MAX_ASSIST_PROPOSALS = 24;

export type LocalHumanImitationOptions = {
    modelPath: string;
    cnn?: Pick<PlacementWorker, "select" | "available">;
    eventTiming?: boolean;
    recoverNoOpsByTurn?: boolean;
    loopRecovery?: boolean;
    loadModel?: typeof loadHumanImitationModel;
    record?: (event: LocalImitationEvent, reason?: string) => void | Promise<void>;
    // Only an injected offline runner supplies this; the lobby never changes the G selector.
    compareBlockedRetry?: (original: Action, replacement: Action) => boolean;
};

// T2 uses 1,024 quantiles per action and clear condition. Identical distributions share a row.
const firstInput: { lookup: Record<Action, [number, number]>; tables: number[][] } =
    require("../assets/first-input-t2.json");

/** Sample once per piece using the experiment's counter, independently of the follow-up T model. */
export function firstInputDelay(gameId: string, pieceIndex: number, action: Action, cleared: boolean): number {
    const bucket = createHash("sha256").update(`${gameId}|first|${pieceIndex - 1}`).digest().readUInt32BE(0) >>> 22;
    return firstInput.tables[firstInput.lookup[action][Number(cleared)]][bucket];
}

function reachable(state: AuthoritativePlayerState, useHold: boolean) {
    return generateReachablePlacements(state.board, state.activePiece)
        .flatMap(({placement}) => {
            const goal = physicalGoal(placement, useHold);
            return goal ? [goal] : [];
        });
}

/** Use one placement policy and the frozen action/timing models for this match. */
export function createLocalHumanImitation(
    match: MatchState,
    player: MatchPlayer,
    core: GameCore,
    now: () => number,
    options: LocalHumanImitationOptions,
    readMatch: typeof getMatchState,
    wakeAt?: (at: number) => void,
) {
    let goal: HumanImitationGoal | null = null;
    let context: HumanImitationContext | null = null;
    let history: HumanImitationAttempt[] = [];
    let lastDispatch: number | null = null;
    let previous: {startAt: number; cleared: boolean} | undefined;
    let currentPieceIndex: number | null = null;
    let rejected: {action: Action; pose: string} | null = null;
    // A stopped assist cannot be armed again before the next piece, even after a replan.
    let assist: {goalKey: string; count: number} | "stopped" | null = null;
    let stepResult: PveAiStepResult | null = null;
    let loadFailed = false;
    let stopped = false;
    const lifetime = new AbortController();
    let adjacentDispatches = 0;
    let fasterThan100ms = 0;
    let reportedReselection = false;
    const reportedBlocks = new Set<string>();
    let modelPromise: ReturnType<typeof loadHumanImitationModel> | undefined;
    const {roomId, gameId} = match;
    const useCnn = match.aiPolicy === "human_imitation_cnn";
    let announced = false;
    const {playerId} = player;
    const pose = (state: AuthoritativePlayerState) => JSON.stringify([
        goal?.key, state.pieceIndex, state.activePiece, state.board, state.holdPieceType,
        state.holdUsedThisDrop, state.pieceQueue.slice(0, 2), state.pendingGarbageQueue,
    ]);
    const waitingForPose = () => rejected !== null && rejected.pose === pose(player.authoritativeState);
    function preview(state: AuthoritativePlayerState, action: Action) {
        return applyAuthoritativeInput(state, {action, pieceIndex: state.pieceIndex, tick: state.currentTick}, core);
    }
    const recoverNoOps = Boolean(wakeAt && options.recoverNoOpsByTurn);
    const loopRecovery = recoverNoOps && options.loopRecovery;

    function dropMissesGoal(state: AuthoritativePlayerState, selected: HumanImitationGoal) {
        const drop = preview(structuredClone(state), "hard_drop").placementResult?.lockedPiece;
        return Boolean(drop && physicalGoal(drop, state.holdUsedThisDrop)?.key !== selected.key);
    }

    /** Override one proposal at a time, before T samples the delay for the actual button. */
    function selectWithLoopRecovery(
        state: AuthoritativePlayerState, selected: HumanImitationGoal, original: Action,
        rejectedAction: Action | null, excludedTopDrop: boolean,
    ): Action {
        if (assist === "stopped") return original;
        if (!assist) {
            if (!excludedTopDrop || selected.useHold !== state.holdUsedThisDrop || history.length < HORIZONTAL_RUN
                || !history.slice(-HORIZONTAL_RUN).every(({action}) => action === "move_left" || action === "move_right")) {
                return original;
            }
            assist = {goalKey: selected.key, count: 0};
        }
        if (assist.goalKey !== selected.key || assist.count >= MAX_ASSIST_PROPOSALS) {
            assist = "stopped";
            return original;
        }
        const route = generateReachablePlacements(state.board, state.activePiece, state.spinRotation)
            .find(({placement}) => physicalGoal(placement, state.holdUsedThisDrop)?.key === selected.key);
        const step = route?.plannedActions[0];
        if (!step || step === rejectedAction || (step === "hard_drop" && dropMissesGoal(state, selected))) {
            assist = "stopped";
            return original;
        }
        if (assist.count === 0) reportLocalHumanImitation(options, "loop_assist", `piece=${state.pieceIndex}`);
        assist.count++;
        return step;
    }

    function rememberBlocked(action: Action, before: string, reason: string | null) {
        if (assist) assist = "stopped";
        if (recoverNoOps && reason) {
            const line = `${action}:${reason}`;
            if (!reportedBlocks.has(line) && reportedBlocks.size < 12) {
                reportedBlocks.add(line);
                reportLocalHumanImitation(options, "blocked", line);
            }
            if (reason === "MOVE_RETRY" || reason === "MOVE_NOT_HANDLED" || reason === "HOLD_NOT_AVAILABLE") {
                rejected = {action, pose: before};
                return;
            }
        }
        if (reason === "MOVE_RETRY" && (action === "move_left" || action === "move_right")) {
            rejected = {action, pose: before};
        }
    }
    const controller = createHumanImitationPendingInputPreflight({
        gameId,
        now,
        timingMode: wakeAt ? "eventDeadline" : "dispatchDeadline",
        recoverNoOpsByTurn: recoverNoOps,
        onPredictionReady: wakeAt && (() => wakeAt(now())),
        observe() {
            const latest = readMatch(roomId).match;
            return latest === match && latest.status === "playing" && latest.players.includes(player)
                ? {gameId, state: player.authoritativeState} : null;
        },
        async predict(state, goalKey) {
            modelPromise ??= (options.loadModel ?? loadHumanImitationModel)(options.modelPath, match.gameplayRulesVersion)
                .then(model => {
                    if (!useCnn && !stopped && match.status === "playing" && readMatch(roomId).match === match) {
                        reportLocalHumanImitation(options, "ready");
                    }
                    return model;
                }, error => {
                    loadFailed = true;
                    throw error;
                });
            const model = await modelPromise;
            if (stopped || match.status !== "playing" || readMatch(roomId).match !== match) throw new Error("MATCH_INACTIVE");
            if (currentPieceIndex !== state.pieceIndex) {
                currentPieceIndex = state.pieceIndex;
                context = null;
                history = [];
                lastDispatch = null;
                rejected = null;
                assist = null;
            }
            if (!goalKey || goal?.key !== goalKey || !context) {
                const nextPiece = state.pieceQueue[0];
                if (!state.activePiece.pieceType || !nextPiece) throw new Error("INVALID_GOAL_CONTEXT");
                const boardOccupancy40 = state.board.map(row => row.map(cell => Number(cell !== null)));
                // On a post-Hold replan the CNN still sees the original turn's visible queue.
                context = useCnn && state.holdUsedThisDrop && context ? {...context, boardOccupancy40} : {
                    boardOccupancy40, currentPiece: state.activePiece.pieceType, heldPiece: state.holdPieceType, nextPiece,
                };
                let swapped: AuthoritativePlayerState | null = null;
                if (!state.holdUsedThisDrop) {
                    const candidate = structuredClone(state);
                    const hold = preview(candidate, "hold");
                    if (hold.holdResult && !candidate.gameOver) swapped = candidate;
                }
                if (useCnn) {
                    if (!options.cnn) throw new Error("P4_UNAVAILABLE");
                    const choice = await options.cnn.select({
                        context, active: state.activePiece, swapped: swapped?.activePiece ?? null, held: state.holdUsedThisDrop,
                    }, lifetime.signal);
                    if (stopped || match.status !== "playing" || readMatch(roomId).match !== match) throw new Error("MATCH_INACTIVE");
                    goal = choice;
                    if (goal && !announced) {
                        announced = true;
                        reportLocalHumanImitation(options, "ready", "CNN_P4");
                    }
                } else {
                    const goals = reachable(state, false);
                    if (swapped) goals.push(...reachable(swapped, true));
                    const candidates = [...new Map(goals.map(g => [g.key, g])).values()]
                        .sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
                    goal = model.rank(context, candidates, candidates.map(g => g.key)).selected;
                }
            }
            if (!goal) throw new Error("NO_REACHABLE_GOAL");
            const selected = goal;
            // A lower row can unblock the button, but passing the pose gate alone does not prove it.
            const recheck = recoverNoOps && (rejected?.action === "move_left" || rejected?.action === "move_right")
                && !preview(structuredClone(state), rejected.action).ok;
            const repeated = rejected && (recheck || rejected.pose === pose(state)) ? rejected.action : null;
            rejected = null;
            const prediction = model.predict(context, selected, history, gameId, state.pieceIndex - 1, history.length, probabilities => {
                const scores = [...probabilities];
                const top = () => scores.reduce((best, score, i) => score > scores[best] ? i : best, 0);
                const rawTop = HUMAN_IMITATION_ACTIONS[top()];
                if (recoverNoOps && state.holdUsedThisDrop) scores[HUMAN_IMITATION_ACTIONS.indexOf("hold")] = -1;
                const maskOffGoalDrop = () => {
                    if (HUMAN_IMITATION_ACTIONS[top()] !== "hard_drop" || !dropMissesGoal(state, selected)) return false;
                    scores[HUMAN_IMITATION_ACTIONS.indexOf("hard_drop")] = -1;
                    return true;
                };
                const excludedTopDrop = maskOffGoalDrop() && rawTop === "hard_drop";
                if (HUMAN_IMITATION_ACTIONS[top()] === repeated) {
                    scores[top()] = -1;
                    maskOffGoalDrop();
                    if (recheck && repeated && options.compareBlockedRetry?.(repeated, HUMAN_IMITATION_ACTIONS[top()])) {
                        return repeated;
                    }
                    if (recheck && !reportedReselection) {
                        reportedReselection = true;
                        reportLocalHumanImitation(options, "reselected", `${repeated}:${HUMAN_IMITATION_ACTIONS[top()]}`);
                    }
                }
                const original = HUMAN_IMITATION_ACTIONS[top()];
                return loopRecovery ? selectWithLoopRecovery(state, selected, original, repeated, excludedTopDrop) : original;
            });
            let delayMs = prediction.delayMs ?? 0;
            if (useCnn && previous && !history.length) {
                const due = previous.startAt + firstInputDelay(gameId, state.pieceIndex, prediction.action, previous.cleared);
                delayMs = Math.max(0, due - now());
            }
            return {action: prediction.action, delayMs, goalKey: selected.key};
        },
        canDispatch(state, action) {
            const before = pose(state);
            const check = preview(state, action);
            if (!check.ok) rememberBlocked(action, before, check.reason);
            return check.ok;
        },
        dispatch(input) {
            const before = pose(player.authoritativeState);
            const result = applyAuthoritativeInputToMatchPlayerState(roomId, playerId, input, core, {
                countPlacementEvent: false,
            });
            const gameplayResult = result.gameplayResult;
            if (!result.inputExpiredBeforeApply) {
                const at = now();
                const interval = lastDispatch === null ? null : at - lastDispatch;
                if (interval !== null) {
                    adjacentDispatches++;
                    if (interval > 0 && interval < 100) fasterThan100ms++;
                }
                history.push({action: input.action, recordedIntervalMs: interval});
                lastDispatch = at;
            }
            if (!result.ok) {
                rememberBlocked(input.action, before, result.reason);
                return "rejected";
            }
            const placementResult = gameplayResult?.placementResult;
            if (assist && (result.inputExpiredBeforeApply || placementResult)) assist = "stopped";
            stepResult = {ok: true, reason: null, stateChanged: true, gameplayResult, placementResult,
                action: result.inputExpiredBeforeApply ? undefined : input.action};
            return result.inputExpiredBeforeApply ? "expired_before_input"
                : placementResult ? "locked" : gameplayResult?.holdResult ? "hold_applied" : "applied";
        },
        canKeepHoldGoal(state, key) {
            return reachable(state, true).some(candidate => candidate.key === key);
        },
    });

    return {
        onPlacement(startAt: number, cleared: boolean) {
            previous = {startAt, cleared};
        },
        step(): PveAiStepResult & {fallback?: string} {
            stepResult = null;
            if (stopped) return {ok: true, skipped: true, reason: null};
            // A blocked button may only be reconsidered after the live pose/context changes.
            if (wakeAt && waitingForPose()) {
                return {ok: true, skipped: true, reason: null};
            }
            if (!ensurePlayerBagQueue(roomId, playerId).ok) {
                return {ok: false, reason: "BAG_QUEUE_FAILED", fallback: "BAG_QUEUE_FAILED"};
            }
            const result = controller.tick();
            if (result.kind === "failed") {
                const reason = loadFailed ? "MODEL_LOAD_FAILED" : result.reason;
                return {ok: false, reason, fallback: reason};
            }
            if (result.kind === "parked" && result.newlyParked) {
                reportLocalHumanImitation(options, "parked", "NO_OP_BUDGET");
            }
            const nextAt = controller.nextWakeAt();
            if (wakeAt && nextAt !== null && !waitingForPose()) wakeAt(nextAt);
            return stepResult ?? {ok: true, skipped: true, reason: null};
        },
        stop() {
            if (stopped) return;
            stopped = true;
            lifetime.abort();
            controller.stop();
            history = [];
            assist = null;
            goal = context = rejected = null;
            if (wakeAt) {
                reportLocalHumanImitation(options, "pace", `under100ms=${fasterThan100ms} adjacentInputs=${adjacentDispatches}`);
            }
        },
    };
}

export function reportLocalHumanImitation(
    options: LocalHumanImitationOptions, event: LocalImitationEvent, reason?: string,
): void {
    try {
        if (options.record) void Promise.resolve(options.record(event, reason)).catch(() => {});
        else console.info(`[human-imitation-local] ${event}${reason ? ` reason=${reason}` : ""}`);
    } catch {
        // Local diagnostic output must not block gameplay.
    }
}
