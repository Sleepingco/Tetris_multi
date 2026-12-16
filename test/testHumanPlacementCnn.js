const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempDisposableSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { getSpawnedPiece } = require("../dist/server/client/game/core/piece.js");
const { loadP4 } = require("../dist/server/server/services/humanPlacementCnn.js");
const { startPlacementWorker } = require("../dist/server/server/services/humanPlacementWorker.js");

test("P4는 경로와 크기 및 지문이 다른 파일을 모델로 사용하지 않는다", async t => {
    const temp = mkdtempDisposableSync(join(tmpdir(), "cnn-invalid-"));
    t.after(() => temp.remove());
    const file = join(temp.path, "weights.f32");
    assert.throws(() => loadP4("weights.f32"), /P4_UNSUPPORTED_SOURCE/);
    writeFileSync(file, "invalid");
    assert.throws(() => loadP4(file), /P4_SIZE/);
    writeFileSync(file, Buffer.alloc(150380));
    await assert.rejects(startPlacementWorker(file), /P4_DIGEST/);
});

const path = resolve("serving-models/weights.f32");
function sampleRequest() {
    const board = Array.from({length: 40}, () => Array(10).fill(null));
    board[39].fill("bar", 0, 6);
    return {
        context: {
            currentPiece: "tree", heldPiece: null, nextPiece: "bar",
            boardOccupancy40: board.map(row => row.map(x => Number(x !== null))),
        },
        active: getSpawnedPiece(board, "tree"),
        swapped: getSpawnedPiece(board, "bar"),
        held: false,
    };
}

test("P4 실제 가중치로 서로 다른 경기의 Hold 후보와 응답 순서를 보존한다", async t => {
    const request = sampleRequest();
    const initial = structuredClone(request);
    const rank = loadP4(path);
    const result = rank(request);
    assert.equal(result.keys.length, 51);
    assert.deepEqual(result.keys, [...new Set(result.keys)].sort());
    assert.equal(result.selected.key, "0|tree|38:7;39:6;39:7;39:8");
    assert.ok(Math.abs(Math.max(...result.scores) - 2.516383) < 1e-4);
    const worker = await startPlacementWorker(path);
    t.after(() => worker.close());
    const first = worker.select(request);

    const afterHold = {...request, held: true, active: request.swapped, swapped: null};
    const second = worker.select(afterHold);
    assert.equal(worker.depth, 2);
    assert.deepEqual(await first, result.selected);
    assert.equal((await second).key, "1|bar|39:6;39:7;39:8;39:9");
    assert.equal(rank({...request, swapped: null}).keys.length, 34);
    assert.deepEqual(rank(request), result);
    assert.deepEqual(request, initial);
    await worker.close();
    assert.equal(worker.available, false);
    await assert.rejects(worker.select(request), /P4_WORKER_UNAVAILABLE/);
});

test("대기열 상한, 대기 및 실행 중 취소, 다른 경기로 응답 누출 방지와 종료", async t => {
    const worker = await startPlacementWorker(path);
    t.after(() => worker.close());
    const input = sampleRequest();
    const first = new AbortController();
    const queued = new AbortController();
    const active = worker.select(input, first.signal);
    const waiting = worker.select(input, queued.signal);
    const next = worker.select({...input, held: true, active: input.swapped, swapped: null});
    const remaining = Array.from({length: 29}, () => worker.select(input));
    const drained = Promise.allSettled(remaining);
    await assert.rejects(worker.select(input), /P4_QUEUE_FULL/);
    first.abort();
    queued.abort();
    await Promise.all([assert.rejects(active, /P4_CANCELLED/), assert.rejects(waiting, /P4_CANCELLED/)]);
    assert.equal(worker.depth, 31);
    assert.equal((await next).key, "1|bar|39:6;39:7;39:8;39:9");
    await worker.close();
    assert.equal(worker.depth, 0);
    assert.ok((await drained).every(r => r.status === "rejected" && r.reason.message === "P4_WORKER_CLOSED"));
});

test("작업 스레드 예외 후 다른 경기의 대기 요청과 새 요청을 자동 처리한다", async t => {
    const worker = await startPlacementWorker(path);
    t.after(() => worker.close());
    const failed = worker.select({});
    const waiting = worker.select(sampleRequest());
    await assert.rejects(failed, /P4_WORKER_ERROR/);
    assert.equal(worker.available, false);
    const recovered = await waiting;
    assert.equal(worker.available, true);
    assert.deepEqual(await worker.select(sampleRequest()), recovered);
});

test("응답이 사라지면 1.5초 후 교체하고 서버 재시작 없이 다음 요청을 처리한다", async t => {
    const { Worker } = require("node:worker_threads");
    const worker = await startPlacementWorker(path);
    t.after(() => worker.close());
    const stub = t.mock.method(Worker.prototype, "postMessage", () => {});
    const failed = worker.select(sampleRequest());
    stub.mock.restore();
    await assert.rejects(failed, /P4_TIMEOUT/);
    assert.equal((await worker.select(sampleRequest())).key, "0|tree|38:7;39:6;39:7;39:8");
    assert.equal(worker.available, true);
});

test("복구 대기 중 종료는 재생성과 미완료 요청을 막는다", async () => {
    const worker = await startPlacementWorker(path);
    await assert.rejects(worker.select({}), /P4_WORKER_ERROR/);
    const pending = worker.select(sampleRequest());
    const rejected = assert.rejects(pending, /P4_WORKER_CLOSED/);
    await worker.close();
    await rejected;
    await new Promise(resolve => setTimeout(resolve, 250));
    assert.equal(worker.available, false);
    assert.equal(worker.depth, 0);
});

test("메인 스레드 지연으로 만료된 응답과 대기 작업은 폐기하고 정상 Worker를 유지한다", async t => {
    const worker = await startPlacementWorker(path);
    t.after(() => worker.close());
    const first = worker.select(sampleRequest());
    const stale = worker.select({}); // 실행되면 Worker 오류가 발생하는 입력
    const now = performance.now();
    const clock = t.mock.method(performance, "now", () => now + 1900);
    const current = worker.select(sampleRequest());
    await Promise.all([assert.rejects(first, /P4_REQUEST_TIMEOUT/), assert.rejects(stale, /P4_REQUEST_TIMEOUT/)]);
    assert.equal((await current).key, "0|tree|38:7;39:6;39:7;39:8");
    clock.mock.restore();
    assert.equal(worker.depth, 0);
    assert.equal(worker.available, true);
});
