import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { loadP4, type PlacementRequest } from "./humanPlacementCnn.js";
import type { HumanImitationGoal } from "./humanImitationModel.js";

type Goal = HumanImitationGoal | null;
export type PlacementWorker = {
    readonly available: boolean;
    select(request: PlacementRequest): Promise<Goal>;
    close(): Promise<void>;
};

if (!isMainThread && workerData?.type === "human-placement-p4" && parentPort) {
    const port = parentPort;
    const rank = loadP4(workerData.path);
    port.on("message", (request: PlacementRequest) => port.postMessage(rank(request).selected));
    port.postMessage("ready");
}

/** One resident model per preview server. The ticker allows one match and never queues score requests. */
export async function startPlacementWorker(path: string): Promise<PlacementWorker> {
    const worker = new Worker(__filename, {
        workerData: {type: "human-placement-p4", path},
        resourceLimits: {maxOldGenerationSizeMb: 32, maxYoungGenerationSizeMb: 8},
    });
    let available = false;
    let pending: {resolve: (goal: Goal) => void; reject: (reason: Error) => void; timer: NodeJS.Timeout} | undefined;
    let closed: Promise<void> | undefined;
    let ready!: () => void;
    let rejectStartup!: (reason: Error) => void;
    const startup = new Promise<void>((resolve, reject) => {
        ready = resolve;
        rejectStartup = reject;
    });
    const deadline = setTimeout(() => fail(new Error("P4_START_TIMEOUT")), 5_000);

    function fail(error: Error) {
        available = false;
        clearTimeout(deadline);
        rejectStartup(error);
        if (pending) {
            clearTimeout(pending.timer);
            pending.reject(error);
            pending = undefined;
        }
        closed ??= worker.terminate().then(() => {});
    }
    worker.on("error", fail);
    worker.on("exit", () => {
        if (!closed) fail(new Error("P4_WORKER_EXIT"));
    });
    worker.on("message", (result: Goal | "ready") => {
        if (closed) return;
        if (result === "ready") {
            clearTimeout(deadline);
            available = true;
            ready();
        } else if (pending) {
            clearTimeout(pending.timer);
            pending.resolve(result);
            pending = undefined;
        }
    });
    await startup;
    worker.unref();
    return {
        get available() { return available; },
        select(request) {
            if (!available || pending) return Promise.reject(new Error("P4_WORKER_UNAVAILABLE"));
            return new Promise<Goal>((resolve, reject) => {
                const timer = setTimeout(() => fail(new Error("P4_TIMEOUT")), 1_500);
                pending = {resolve, reject, timer};
                try {
                    worker.postMessage(request);
                } catch {
                    fail(new Error("P4_REQUEST_FAILED"));
                }
            });
        },
        async close() {
            fail(new Error("P4_WORKER_CLOSED"));
            await closed;
        },
    };
}
