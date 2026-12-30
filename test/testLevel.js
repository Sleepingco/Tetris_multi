const test = require("node:test");
const assert = require("node:assert/strict");

test("레벨은 10줄마다 오르고 첫 레벨은 기존 하강 속도를 유지한다", async () => {
    const { levelForLines, fallIntervalForLevel } = await import("../src/client/game/runtime/level.ts");
    const { INITIAL_FALL_INTERVAL_MS } = await import("../src/client/game/state/config.ts");

    assert.deepEqual([0, 9, 10, 19, 20, 135].map(levelForLines), [1, 1, 2, 2, 3, 14]);
    assert.equal(fallIntervalForLevel(1), INITIAL_FALL_INTERVAL_MS);
    assert.deepEqual([2, 3, 5, 10].map(fallIntervalForLevel), [425, 361, 261, 116]);
});

test("하강 간격은 레벨이 오를수록 짧아지고 최소 50ms에서 멈춘다", async () => {
    const { fallIntervalForLevel } = await import("../src/client/game/runtime/level.ts");
    const intervals = Array.from({ length: 40 }, (_, index) => fallIntervalForLevel(index + 1));

    intervals.slice(1).forEach((interval, index) => assert.ok(interval <= intervals[index]));
    assert.equal(intervals.at(-1), 50);
});
