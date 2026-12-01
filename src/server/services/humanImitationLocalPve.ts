import { generateReachablePlacements } from "../../client/game/ai/heuristic/reachablePlacementPlanner.js";
import { normalizePlacement } from "../../client/game/ai/heuristic/placementGenerator.js";
import { BOARD_COLS, BOARD_ROWS } from "../../client/game/state/config.js";
import { HUMAN_IMITATION_ACTIONS, loadHumanImitationModel } from "./humanImitationModel.js";
import { createHumanImitationPendingInputPreflight } from "./humanImitationPendingInputPreflight.js";
import {
    applyAuthoritativeInputToMatchPlayerState, ensurePlayerBagQueue, getMatchState,
} from "./matchService.js";
import { applyAuthoritativeInput } from "./playerGameplayStep.js";
import type { GameCore } from "./gameCoreLoader.js";
import type { HumanImitationAttempt, HumanImitationContext, HumanImitationGoal } from "./humanImitationModel.js";
import type { AuthoritativeInput, AuthoritativePlayerState, MatchPlayer, MatchState } from "./matchService.js";
import type { PlaceablePieceState } from "../../client/game/core/piece.js";
import type { PveAiStepResult } from "./pveAiPlayerService.js";

type Action = AuthoritativeInput["action"];

export type LocalHumanImitationOptions = {
    modelPath: string;
    loadModel?: typeof loadHumanImitationModel;
    record?: (event: "selected" | "ready" | "fallback", reason?: string) => void | Promise<void>;
};

function physicalGoal(piece: PlaceablePieceState, useHold: boolean): HumanImitationGoal | null {
    const placement = normalizePlacement(piece);
    if (!placement || placement.cells.some(({row, col}) => row < 0 || row >= BOARD_ROWS || col < 0 || col >= BOARD_COLS)) return null;
    const positions = placement.cells.map(({row, col}) => row * BOARD_COLS + col).sort((a, b) => a - b);
    const cells = positions.map(pos => `${Math.floor(pos / BOARD_COLS)}:${pos % BOARD_COLS}`).join(";");
    return {key: `${Number(useHold)}|${piece.pieceType}|${cells}`, useHold, pieceType: piece.pieceType, positions};
}

function reachable(state: AuthoritativePlayerState, useHold: boolean) {
    return generateReachablePlacements(state.board, state.activePiece)
        .flatMap(({placement}) => {
            const goal = physicalGoal(placement, useHold);
            return goal ? [goal] : [];
        });
}

/** Adapts frozen P/A/T to the existing pending-input probe for one local match. */
export function createLocalHumanImitation(
    match: MatchState,
    player: MatchPlayer,
    core: GameCore,
    now: () => number,
    options: LocalHumanImitationOptions,
    readMatch: typeof getMatchState,
) {
    let goal: HumanImitationGoal | null = null;
    let context: HumanImitationContext | null = null;
    let history: HumanImitationAttempt[] = [];
    let lastDispatch: number | null = null;
    let currentPieceIndex: number | null = null;
    let rejected: {action: Action; pose: string} | null = null;
    let stepResult: PveAiStepResult | null = null;
    let loadFailed = false;
    let stopped = false;
    let modelPromise: ReturnType<typeof loadHumanImitationModel> | undefined;
    const {roomId, gameId} = match;
    const {playerId} = player;
    const pose = (state: AuthoritativePlayerState) => JSON.stringify([
        goal?.key, state.pieceIndex, state.activePiece, state.board, state.holdPieceType,
        state.holdUsedThisDrop, state.pieceQueue.slice(0, 2), state.pendingGarbageQueue,
    ]);
    function preview(state: AuthoritativePlayerState, action: Action) {
        return applyAuthoritativeInput(state, {action, pieceIndex: state.pieceIndex, tick: state.currentTick}, core);
    }
    const controller = createHumanImitationPendingInputPreflight({
        gameId,
        now,
        timingMode: "dispatchDeadline",
        observe() {
            const latest = readMatch(roomId).match;
            return latest === match && latest.status === "playing" && latest.players.includes(player)
                ? {gameId, state: player.authoritativeState} : null;
        },
        async predict(state, goalKey) {
            modelPromise ??= (options.loadModel ?? loadHumanImitationModel)(options.modelPath, match.gameplayRulesVersion)
                .then(model => {
                    if (!stopped && match.status === "playing" && readMatch(roomId).match === match) {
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
                history = [];
                lastDispatch = null;
                rejected = null;
            }
            if (!goalKey || goal?.key !== goalKey || !context) {
                const nextPiece = state.pieceQueue[0];
                if (!state.activePiece.pieceType || !nextPiece) throw new Error("INVALID_GOAL_CONTEXT");
                context = {
                    boardOccupancy40: state.board.map(row => row.map(cell => Number(cell !== null))),
                    currentPiece: state.activePiece.pieceType, heldPiece: state.holdPieceType, nextPiece,
                };
                const goals = reachable(state, false);
                if (!state.holdUsedThisDrop) {
                    const swapped = structuredClone(state);
                    const hold = preview(swapped, "hold");
                    if (hold.holdResult && !swapped.gameOver) goals.push(...reachable(swapped, true));
                }
                const unique = [...new Map(goals.map(g => [g.key, g])).values()]
                    .sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
                goal = model.rank(context, unique, unique.map(g => g.key)).selected;
            }
            if (!goal) throw new Error("NO_REACHABLE_GOAL");
            const selected = goal;
            const repeated = rejected?.pose === pose(state) ? rejected.action : null;
            rejected = null;
            const prediction = model.predict(context, selected, history, gameId, state.pieceIndex - 1, history.length, probabilities => {
                const scores = [...probabilities];
                const top = () => scores.reduce((best, score, i) => score > scores[best] ? i : best, 0);
                const maskOffGoalDrop = () => {
                    if (HUMAN_IMITATION_ACTIONS[top()] !== "hard_drop") return;
                    const drop = preview(structuredClone(state), "hard_drop").placementResult?.lockedPiece;
                    if (drop && physicalGoal(drop, state.holdUsedThisDrop)?.key !== selected.key) {
                        scores[HUMAN_IMITATION_ACTIONS.indexOf("hard_drop")] = -1;
                    }
                };
                maskOffGoalDrop();
                if (HUMAN_IMITATION_ACTIONS[top()] === repeated) {
                    scores[top()] = -1;
                    maskOffGoalDrop();
                }
                return HUMAN_IMITATION_ACTIONS[top()];
            });
            return {action: prediction.action, delayMs: prediction.delayMs ?? 0, goalKey: selected.key};
        },
        canDispatch(state, action) {
            const before = pose(state);
            const check = preview(state, action);
            if (check.reason === "MOVE_RETRY" && (action === "move_left" || action === "move_right")) {
                rejected = {action, pose: before};
            }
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
                history.push({action: input.action, recordedIntervalMs: lastDispatch === null ? null : at - lastDispatch});
                lastDispatch = at;
            }
            if (!result.ok) {
                if (result.reason === "MOVE_RETRY" && (input.action === "move_left" || input.action === "move_right")) {
                    rejected = {action: input.action, pose: before};
                }
                return "rejected";
            }
            const placementResult = gameplayResult?.placementResult;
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
        step(): PveAiStepResult & {fallback?: string} {
            stepResult = null;
            if (stopped) return {ok: true, skipped: true, reason: null};
            if (!ensurePlayerBagQueue(roomId, playerId).ok) {
                return {ok: false, reason: "BAG_QUEUE_FAILED", fallback: "BAG_QUEUE_FAILED"};
            }
            const result = controller.tick();
            if (result.kind === "failed") {
                const reason = loadFailed ? "MODEL_LOAD_FAILED" : result.reason;
                return {ok: false, reason, fallback: reason};
            }
            return stepResult ?? {ok: true, skipped: true, reason: null};
        },
        stop() {
            stopped = true;
            controller.stop();
            history = [];
            goal = context = rejected = null;
        },
    };
}

export function reportLocalHumanImitation(
    options: LocalHumanImitationOptions, event: "selected" | "ready" | "fallback", reason?: string,
): void {
    try {
        if (options.record) void Promise.resolve(options.record(event, reason)).catch(() => {});
        else console.info(`[human-imitation-local] ${event}${reason ? ` reason=${reason}` : ""}`);
    } catch {
        // Local diagnostic output must not block gameplay.
    }
}
