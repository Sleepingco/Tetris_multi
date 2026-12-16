import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { createEmptyBoard } from "../../client/game/core/board.js";
import { getSpawnedPiece } from "../../client/game/core/piece.js";
import { loadP4, type PlacementRequest } from "./humanPlacementCnn.js";
import type { HumanImitationGoal } from "./humanImitationModel.js";

type Goal = HumanImitationGoal | null;
export type PlacementWorker = {
    readonly available: boolean;
    select(request: PlacementRequest, signal?: AbortSignal): Promise<Goal>;
    readonly depth: number;
    close(): Promise<void>;
};

if (!isMainThread && workerData?.type === "human-placement-p4" && parentPort) {
    const port = parentPort;
    const rank = loadP4(workerData.path);
    // Exercise both candidate branches before a simultaneous first wave of matches.
    const board = createEmptyBoard(40, 10);
    const active = getSpawnedPiece(board, "tree");
    if (!active) throw new Error("P4_WARMUP_FAILED");
    const sample: PlacementRequest = {
        context: {
            boardOccupancy40: board.map(row => row.map(() => 0)),
            currentPiece: "tree", heldPiece: null, nextPiece: "bar",
        },
        active, swapped: getSpawnedPiece(board, "bar"), held: false,
    };
    for (let i = 0; i < 8; i++) rank(sample);
    port.on("message", (request: PlacementRequest) => port.postMessage(rank(request).selected));
    port.postMessage("ready");
}

type Job = {
    expiresAt: number;
    request: PlacementRequest;
    finish: (error: Error | null, result?: Goal) => void;
};
const MAX_REQUESTS = 32;
const REQUEST_MS = 1_850; // Leave time for the controller's 2s prediction deadline.
const INFERENCE_MS = 1_500;

/** Share one worker across matches. Only the active job can have a reply in flight. */
export async function startPlacementWorker(path: string): Promise<PlacementWorker> {
    const queue: Job[] = [];
    let active: Job | undefined;
    let worker: Worker | undefined;
    let available = false;
    let closed = false;
    let failures = 0;
    let watchdog: NodeJS.Timeout | undefined;
    let restart: NodeJS.Timeout | undefined;
    let termination = Promise.resolve();
    let ready!: () => void;
    let rejectStartup!: (error: Error) => void;
    const startup = new Promise<void>((resolve, reject) => {
        ready = resolve;
        rejectStartup = reject;
    });

    function detach(error: Error) {
        available = false;
        clearTimeout(watchdog);
        active?.finish(error);
        active = undefined;
        const old = worker;
        worker = undefined;
        if (old) termination = old.terminate().then(() => {});
    }

    // Wait for termination before allocating another model. Repeated failures back off
    // until a successful inference, including failures immediately after 'ready'.
    function recover(error: Error) {
        detach(error);
        const delay = Math.min(30_000, 100 * 2 ** Math.min(failures++, 9));
        console.warn("P4_RESTART", error.message, delay);
        void termination.then(() => {
            if (!closed) restart = setTimeout(() => launch(false), delay);
        });
    }

    function pump() {
        if (!available || !worker || active) return;
        // A busy main thread can receive a worker reply before an overdue timer runs.
        while (queue.length && queue[0].expiresAt <= performance.now()) {
            queue[0].finish(new Error("P4_REQUEST_TIMEOUT"));
        }
        active = queue.shift();
        if (!active) return;
        watchdog = setTimeout(() => recover(new Error("P4_TIMEOUT")), INFERENCE_MS);
        try {
            worker.postMessage(active.request);
        } catch {
            recover(new Error("P4_REQUEST_FAILED"));
        }
    }

    function launch(initial: boolean) {
        if (closed) return;
        function failed(error: Error) {
            if (initial && !available) {
                detach(error);
                rejectStartup(error);
            } else {
                recover(error);
            }
        }
        try {
            worker = new Worker(__filename, {
                workerData: {type: "human-placement-p4", path},
                resourceLimits: {maxOldGenerationSizeMb: 32, maxYoungGenerationSizeMb: 8},
            });
        } catch {
            failed(new Error("P4_CREATE_FAILED"));
            return;
        }
        const current = worker;
        watchdog = setTimeout(() => failed(new Error("P4_START_TIMEOUT")), 5_000);
        current.on("error", error => {
            if (worker === current) failed(initial && !available ? error : new Error("P4_WORKER_ERROR"));
        });
        current.on("exit", () => {
            if (worker === current) failed(new Error("P4_WORKER_EXIT"));
        });
        current.on("message", (result: Goal | "ready") => {
            if (worker !== current) return;
            clearTimeout(watchdog);
            if (result === "ready") {
                available = true;
                if (initial) ready();
                else console.info("P4_RECOVERED");
                current.unref();
            } else {
                failures = 0;
                if (active) {
                    const expired = performance.now() >= active.expiresAt;
                    active.finish(expired ? new Error("P4_REQUEST_TIMEOUT") : null, result);
                }
                active = undefined;
            }
            pump();
        });
    }

    launch(true);
    await startup;
    return {
        get available() { return available; },
        get depth() { return queue.length + Number(Boolean(active)); },
        select(request, signal) {
            if (closed) return Promise.reject(new Error("P4_WORKER_UNAVAILABLE"));
            if (signal?.aborted) return Promise.reject(new Error("P4_CANCELLED"));
            if (queue.length + Number(Boolean(active)) >= MAX_REQUESTS) {
                return Promise.reject(new Error("P4_QUEUE_FULL"));
            }
            return new Promise<Goal>((resolve, reject) => {
                const snapshot = structuredClone(request);
                const cancel = () => job.finish(new Error("P4_CANCELLED"));
                const deadline = setTimeout(() => job.finish(new Error("P4_REQUEST_TIMEOUT")), REQUEST_MS);
                const job: Job = {
                    expiresAt: performance.now() + REQUEST_MS,
                    request: snapshot,
                    finish(error, result) {
                        clearTimeout(deadline);
                        signal?.removeEventListener("abort", cancel);
                        // A cancelled active job keeps its slot until its reply or watchdog.
                        const index = queue.indexOf(job);
                        if (index >= 0) queue.splice(index, 1);
                        if (error) reject(error);
                        else resolve(result ?? null);
                    },
                };
                signal?.addEventListener("abort", cancel, {once: true});
                queue.push(job);
                pump();
            });
        },
        async close() {
            closed = true;
            clearTimeout(restart);
            const error = new Error("P4_WORKER_CLOSED");
            detach(error);
            for (const job of [...queue]) job.finish(error);
            await termination;
        },
    };
}
