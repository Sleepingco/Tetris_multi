const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { cp, mkdtemp, readFile, rm, symlink, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { spawnSync } = require("node:child_process");
const {
    HUMAN_IMITATION_MODEL_ID, HUMAN_IMITATION_MODEL_SHA256, loadHumanImitationModel,
    packageFrozenHumanImitationModel, selectHumanImitationInterval,
} = require("../dist/server/server/services/humanImitationModel.js");

const ROOT = resolve(__dirname, "..");
const RULESET = "buffer20-v1";
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

test("서빙 artifact는 규칙, 명시 경로, 일반 파일 크기와 체크섬 검증에 실패하면 로드되지 않는다", async t => {
    const work = await mkdtemp(join(tmpdir(), "human-imitation-invalid-"));
    t.after(() => rm(work, { recursive: true, force: true }));
    const missing = join(work, "missing.json");
    await assert.rejects(loadHumanImitationModel(missing, "legacy20"), /HUMAN_IMITATION_RULESET_UNSUPPORTED/);
    await assert.rejects(loadHumanImitationModel("model.json", RULESET), /HUMAN_IMITATION_MODEL_ABSOLUTE_PATH_REQUIRED/);
    await assert.rejects(loadHumanImitationModel(missing, RULESET), { code: "ENOENT" });
    await assert.rejects(loadHumanImitationModel(work, RULESET), /HUMAN_IMITATION_MODEL_SIZE_MISMATCH/);

    const file = join(work, "model.json");
    await writeFile(file, "{}");
    await assert.rejects(loadHumanImitationModel(file, RULESET), /HUMAN_IMITATION_MODEL_SIZE_MISMATCH/);
    await writeFile(file, Buffer.alloc(2_858_623));
    await assert.rejects(loadHumanImitationModel(file, RULESET), /HUMAN_IMITATION_MODEL_SHA_MISMATCH/);
    const alias = join(work, "alias.json");
    await symlink(file, alias);
    await assert.rejects(loadHumanImitationModel(alias, RULESET), { code: "ELOOP" });
    assert.throws(() => packageFrozenHumanImitationModel(Buffer.from("{}"), Buffer.from("{}")),
        /HUMAN_IMITATION_MODEL_SHA_MISMATCH/);
});

test("서빙 모델의 시간 선택은 0ms와 CDF 경계를 보존한다", () => {
    assert.equal(selectHumanImitationInterval([0, 65, 3437], [0.25, 0.5, 0.25], 0), 0);
    assert.equal(selectHumanImitationInterval([0, 65, 3437], [0.25, 0.5, 0.25], 0.25), 65);
    assert.equal(selectHumanImitationInterval([0, 65, 3437], [0.25, 0.5, 0.25], 0.75), 3437);
    assert.throws(() => selectHumanImitationInterval([0, 65], [0.5, 0.5], 1), /INVALID_TIME_DRAW/);
});

function findTimeSeed(reference, attempt, support, requestedDelay) {
    const { context, goal, history, episode, step } = attempt;
    const { timeProbabilities } = reference.model.predict(context, goal, history, "probe", episode, step);
    for (let index = 0; index < 50_000; index++) {
        const seed = `serving-delay-${index}`;
        const uniform = reference.humanImitationCounterUniform(seed, episode, step);
        if (reference.selectHumanImitationInterval(support, timeProbabilities, uniform) === requestedDelay) return seed;
    }
    throw new Error("SERVING_DELAY_SEED_NOT_FOUND");
}

test("동결 가중치 2개로 만든 1파일은 분리한 서버 빌드에서 오프라인 P/A/T와 정확히 일치한다", {
    skip: process.env.HUMAN_IMITATION_VERIFY_FROZEN !== "1" && "로컬 동결 입력이 필요한 명시적 검증",
}, async t => {
    const work = await mkdtemp(join(tmpdir(), "human-imitation-serving-"));
    t.after(() => rm(work, { recursive: true, force: true }));
    const [ptPath, aPath] = [
        "data/ml-experiments/human-imitation-connected-learning/run1/models.json",
        "data/ml-experiments/human-action-goal-conditioned-budget/run1/candidate-model.json",
    ].map(file => join(ROOT, file));
    const [pt, action] = await Promise.all([readFile(ptPath), readFile(aPath)]);
    const modelPath = join(work, "model.json");
    const cli = join(ROOT, "scripts/ml/package-human-imitation-model.cjs");
    const runCli = () => spawnSync(process.execPath, [cli, ptPath, aPath, modelPath], { encoding: "utf8" });
    const packaged = runCli();
    assert.equal(packaged.status, 0, packaged.stderr);
    const bytes = await readFile(modelPath);
    assert.deepEqual(bytes, packageFrozenHumanImitationModel(pt, action));
    assert.equal(sha256(bytes), HUMAN_IMITATION_MODEL_SHA256);
    const repeat = runCli();
    assert.equal(repeat.status, 1);
    assert.match(repeat.stderr, /EEXIST/);
    assert.deepEqual(await readFile(modelPath), bytes);
    assert.deepEqual(await readFile(ptPath), pt);
    assert.deepEqual(await readFile(aPath), action);

    const parsed = JSON.parse(bytes);
    assert.deepEqual(Object.keys(parsed.weights), ["P", "A", "T"]);
    assert.deepEqual(Object.keys(parsed.weights.A), ["baseMean", "baseScale", "state"]);
    assert.equal(Object.hasOwn(parsed, "provenance"), false);
    assert.equal(Object.hasOwn(parsed, "models"), false);
    const reference = require("../scripts/ml/humanImitationOfflineInference.mts");
    const model = reference.loadFrozenHumanImitationOffline(pt, action);
    const { loadGameCore } = require("../dist/server/server/services/gameCoreLoader.js");
    const { generateReachablePlacements } = require("../dist/server/client/game/ai/heuristic/reachablePlacementPlanner.js");
    const core = await loadGameCore();
    const inputs = [
        { currentPiece: "square", heldPiece: null, nextPiece: "tree", columns: [] },
        { currentPiece: "tree", heldPiece: "zee", nextPiece: "bar", columns: [0, 3, 7] },
        { currentPiece: "bar", heldPiece: "square", nextPiece: "ess", columns: [2, 3, 4, 5, 6] },
    ].map(({ currentPiece, heldPiece, nextPiece, columns }, episode) => {
        const board = core.createEmptyBoard(40, 10);
        columns.forEach(col => { board[39][col] = "square"; });
        const context = { boardOccupancy40: board.map(row => row.map(value => Number(value !== null))),
            currentPiece, heldPiece, nextPiece };
        const uniqueGoals = new Map();
        for (const [useHold, pieceType] of [[false, currentPiece], [true, heldPiece ?? nextPiece]]) {
            const spawn = core.getSpawnedPiece(board, pieceType);
            for (const { placement } of generateReachablePlacements(board, spawn)) {
                const positions = placement.cells.map(({ row, col }) => row * 10 + col).sort((a, b) => a - b);
                const key = `${Number(useHold)}|${pieceType}|${positions.map(pos => `${Math.floor(pos / 10)}:${pos % 10}`).join(";")}`;
                uniqueGoals.set(key, { key, useHold, pieceType, positions });
            }
        }
        const candidates = [...uniqueGoals.values()].sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
        const all = candidates.map(goal => goal.key);
        const holdKeys = candidates.filter(goal => goal.useHold).map(goal => goal.key);
        const goal = model.rank(context, candidates, all).selected;
        const holdGoal = model.rank(context, candidates, holdKeys).selected;
        assert(goal && holdGoal?.useHold);
        const attempts = [[], ["move_left"], ["move_left", "rotate"],
            ["rotate", "hold", "rotate_ccw"], Array.from({ length: 10 }, (_, i) => i % 2 ? "move_left" : "soft_drop")]
            .map((names, index) => ({ context, goal: index === 3 ? holdGoal : goal, seed: `serving-${index}`, episode,
                step: names.length, history: names.map((name, i) => ({ action: name, recordedIntervalMs: i ? (i === 1 ? 0 : 65) : null })) }));
        for (const delay of [0, 3437]) {
            const attempt = attempts[2];
            const seed = findTimeSeed({ ...reference, model }, attempt, parsed.weights.T.supportMs, delay);
            attempts.push({ ...attempt, seed });
        }
        return { context, candidates, all, holdKeys, attempts };
    });

    const expected = inputs.map(({ context, candidates, all, holdKeys, attempts }) => ({
        rank: model.rank(context, candidates, all), holdOnly: model.rank(context, candidates, holdKeys),
        predictions: attempts.map(({ goal, history, seed, episode, step }) => model.predict(context, goal, history, seed, episode, step)),
    }));
    assert(expected.every(row => row.predictions[0].delayMs === null
        && row.predictions.at(-2).delayMs === 0 && row.predictions.at(-1).delayMs === 3437));

    await cp(join(ROOT, "dist/server"), join(work, "server"), { recursive: true });
    const isolated = spawnSync(process.execPath, ["-e", `
        const { readFileSync } = require("node:fs");
        const { resolve } = require("node:path");
        const { loadHumanImitationModel } = require("./server/server/services/humanImitationModel.js");
        (async () => {
            const model = await loadHumanImitationModel(resolve("model.json"), "buffer20-v1");
            const inputs = JSON.parse(readFileSync(0, "utf8"));
            const rows = inputs.map(({ context, candidates, all, holdKeys, attempts }) => ({
                rank: model.rank(context, candidates, all), holdOnly: model.rank(context, candidates, holdKeys),
                predictions: attempts.map(({ goal, history, seed, episode, step }) => model.predict(context, goal, history, seed, episode, step)),
            }));
            process.stdout.write(JSON.stringify({ id: model.id, sha256: model.sha256, rows }));
        })().catch(error => { process.stderr.write(error.message); process.exitCode = 1; });
    `], { cwd: work, input: JSON.stringify(inputs), encoding: "utf8", timeout: 15_000, maxBuffer: 2_000_000 });
    assert.equal(isolated.status, 0, isolated.error?.message ?? isolated.stderr);
    // Compare the wire representation: JSON normalizes negative zero in both results.
    assert.deepEqual(JSON.parse(isolated.stdout), JSON.parse(JSON.stringify({
        id: HUMAN_IMITATION_MODEL_ID, sha256: HUMAN_IMITATION_MODEL_SHA256, rows: expected,
    })));
    t.diagnostic(`${inputs.length} boards, ${inputs.reduce((sum, row) => sum + row.candidates.length, 0)} candidates, ${expected.flatMap(row => row.predictions).length} P/A/T predictions`);
});
