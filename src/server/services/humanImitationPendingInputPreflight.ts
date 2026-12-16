import type { AuthoritativeInput, AuthoritativePlayerState } from "./matchService.js";

const ACTIONS = new Set<AuthoritativeInput["action"]>([
    "move_left", "move_right", "rotate", "rotate_ccw", "soft_drop", "hard_drop", "hold",
]);
const PREDICTION_TIMEOUT_MS = 2_000;
// The frozen timing model can sample 3,437ms; this is not an inference deadline.
const MAX_PENDING_DELAY_MS = 3_437;
const MAX_DISPATCHES = 128;
const MAX_NO_OPS = 8;
const MAX_REPLANS = 3;

type Action = AuthoritativeInput["action"];
type Proposal = { action: Action; delayMs: number; goalKey: string };
type DispatchResult = "applied" | "hold_applied" | "locked" | "expired_before_input" | "rejected";
type Observation = { gameId: string; state: AuthoritativePlayerState };
type Evidence = {
    policy: "human_imitation_preflight";
    trainingEligible: false;
    outcome: "cancelled" | "blocked" | "dispatched" | "core_progressed" | "failed";
    reason: string;
};
type Prediction = {
    key: string;
    deadline: number;
    discarded: boolean;
    outcome?: { proposal: Proposal } | { error: true };
};
type Dependencies = {
    gameId: string;
    now: () => number;
    timingMode?: "dispatchDeadline" | "eventDeadline";
    onPredictionReady?: () => void;
    recoverNoOpsByTurn?: boolean;
    observe: () => Observation | null;
    predict: (state: AuthoritativePlayerState, goalKey: string | null) => Proposal | Promise<Proposal>;
    canDispatch: (state: AuthoritativePlayerState, action: Action, dueAt: number) => boolean;
    dispatch: (input: AuthoritativeInput) => DispatchResult;
    canKeepHoldGoal: (state: AuthoritativePlayerState, goalKey: string) => boolean;
    record?: (evidence: Evidence) => void | Promise<void>;
};

// Pose and tick can change under gravity without invalidating the turn's plan.
function contextKey(state: AuthoritativePlayerState): string {
    return JSON.stringify([
        state.pieceIndex, state.activePiece.pieceType, state.holdPieceType, state.holdUsedThisDrop,
        state.pieceQueue[0], state.board, state.pendingGarbageQueue,
    ]);
}

/** Isolated per-player probe. A tick never awaits inference, evidence, or a timer. */
export function createHumanImitationPendingInputPreflight(deps: Dependencies) {
    let pending: (Proposal & { key: string; dueAt: number }) | null = null;
    let prediction: Prediction | null = null;
    let goalKey: string | null = null;
    let stopped = false;
    let pieceIndex: number | null = null;
    let dispatches = 0;
    let noOps = 0;
    let parked = false;
    let replans = 0;
    let lastDispatchAt: number | null = null;

    function record(outcome: Evidence["outcome"], reason: string): void {
        try {
            void Promise.resolve(deps.record?.({
                policy: "human_imitation_preflight", trainingEligible: false, outcome, reason,
            })).catch(() => {});
        } catch {
            // Evidence must not affect dispatch even if the callback throws synchronously.
        }
    }

    function stop(): void {
        stopped = true;
        pending = null;
        prediction = null;
        goalKey = null;
    }

    function fail(reason: string) {
        stop();
        record("failed", reason);
        return { kind: "failed" as const, reason };
    }

    function currentState(): AuthoritativePlayerState | null {
        const observed = deps.observe();
        return observed?.gameId === deps.gameId && observed.state.phase === "playing"
            ? observed.state : null;
    }

    function tick() {
        if (stopped) return { kind: "stopped" as const };
        try {
            const state = currentState();
            if (!state) {
                stop();
                record("cancelled", "MATCH_INACTIVE");
                return { kind: "stopped" as const };
            }
            const now = deps.now();
            const key = contextKey(state);
            const samePieceIndex = pieceIndex === state.pieceIndex;
            if (!samePieceIndex) {
                pieceIndex = state.pieceIndex;
                dispatches = noOps = replans = 0;
                goalKey = null;
                lastDispatchAt = null;
                parked = false;
            }
            if (parked) return { kind: "parked" as const, newlyParked: false };

            if ((pending && pending.key !== key)
                || (prediction && !prediction.discarded && prediction.key !== key)) {
                pending = null;
                if (prediction) prediction.discarded = true;
                goalKey = null;
                if (samePieceIndex && ++replans > MAX_REPLANS) return fail("REPLAN_BUDGET");
                record("cancelled", "CONTEXT_CHANGED");
                return { kind: "cancelled" as const };
            }

            if (prediction) {
                if (now >= prediction.deadline) return fail("PREDICTION_TIMEOUT");
                if (!prediction.outcome) return { kind: "predicting" as const };
                const { outcome, discarded } = prediction;
                prediction = null;
                if (discarded) return { kind: "cancelled" as const };
                if ("error" in outcome) return fail("PREDICTION_FAILED");
                const { proposal } = outcome;
                if (!proposal || !ACTIONS.has(proposal.action) || !Number.isFinite(proposal.delayMs)
                    || proposal.delayMs < 0 || proposal.delayMs > MAX_PENDING_DELAY_MS
                    || typeof proposal.goalKey !== "string" || !proposal.goalKey) {
                    return fail("INVALID_PROPOSAL");
                }
                goalKey = proposal.goalKey;
                const anchor = deps.timingMode ? lastDispatchAt : null;
                pending = { ...proposal, key, dueAt: (anchor ?? now) + proposal.delayMs };
                if ((anchor === null && deps.timingMode !== "eventDeadline") || now < pending.dueAt) {
                    return { kind: "scheduled" as const, dueAt: pending.dueAt };
                }
                // The deadline passed while predicting. Use the same guard path, only once on this tick.
            } else if (!pending) {
                if (dispatches >= MAX_DISPATCHES) return fail("DISPATCH_BUDGET");
                if (noOps >= MAX_NO_OPS) {
                    if (!deps.recoverNoOpsByTurn) return fail("NO_OP_BUDGET");
                    goalKey = null;
                    parked = true;
                    return { kind: "parked" as const, newlyParked: true };
                }
                const request: Prediction = { key, deadline: now + PREDICTION_TIMEOUT_MS, discarded: false };
                prediction = request;
                function complete(outcome: NonNullable<Prediction["outcome"]>) {
                    if (prediction !== request) return;
                    request.outcome = outcome;
                    deps.onPredictionReady?.();
                }
                void Promise.resolve(deps.predict(structuredClone(state), goalKey)).then(
                    proposal => complete({ proposal }),
                    () => complete({ error: true }),
                );
                return { kind: "predicting" as const };
            }
            if (now < pending.dueAt) return { kind: "waiting" as const };

            const { action, dueAt } = pending;
            pending = null;
            if (!deps.canDispatch(structuredClone(state), action, dueAt)) {
                noOps++;
                record("blocked", "ACTION_NOT_ALLOWED");
                return { kind: "blocked" as const };
            }
            dispatches++;
            lastDispatchAt = now;
            const result = deps.dispatch({ action, pieceIndex: state.pieceIndex, tick: state.currentTick });
            if (result === "rejected") noOps++;
            else noOps = 0;
            if (result === "hold_applied") {
                const after = currentState();
                if (!after || !goalKey || !deps.canKeepHoldGoal(structuredClone(after), goalKey)) goalKey = null;
            } else if (result === "locked" || result === "expired_before_input") {
                goalKey = null;
            }
            record(result === "expired_before_input" ? "core_progressed"
                : result === "rejected" ? "blocked" : "dispatched", result);
            return { kind: "dispatched" as const, result };
        } catch {
            return fail("PREFLIGHT_STEP_FAILED");
        }
    }

    return {
        tick, stop,
        nextWakeAt(): number | null {
            if (stopped || parked) return null;
            if (prediction && !prediction.outcome) return prediction.deadline;
            return pending?.dueAt ?? deps.now();
        },
    };
}
