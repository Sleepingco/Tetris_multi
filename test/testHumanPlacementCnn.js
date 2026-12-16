const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, mkdtempDisposableSync, writeFileSync } = require("node:fs");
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

const path = resolve("data/models/human-placement-cnn-p4-v1/weights.f32");
test("P4 단일 작업자는 전체·Hold·교체 후 후보를 구분하고 중복 요청과 종료 후 요청을 막는다", {
    skip: !existsSync(path) && "로컬 P4 가중치 필요",
}, async t => {
    const board = Array.from({length: 40}, () => Array(10).fill(null));
    board[39].fill("bar", 0, 6);
    const request = {
        context: {
            currentPiece: "tree", heldPiece: null, nextPiece: "bar",
            boardOccupancy40: board.map(row => row.map(x => Number(x !== null))),
        },
        active: getSpawnedPiece(board, "tree"),
        swapped: getSpawnedPiece(board, "bar"),
        held: false,
    };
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
    await assert.rejects(worker.select(request), /P4_WORKER_UNAVAILABLE/);
    assert.deepEqual(await first, result.selected);
    const afterHold = {...request, held: true, active: request.swapped, swapped: null};
    assert.equal((await worker.select(afterHold)).key, "1|bar|39:6;39:7;39:8;39:9");
    assert.equal(rank({...request, swapped: null}).keys.length, 34);
    assert.deepEqual(rank(request), result);
    assert.deepEqual(request, initial);
    await worker.close();
    assert.equal(worker.available, false);
    await assert.rejects(worker.select(request), /P4_WORKER_UNAVAILABLE/);
});
