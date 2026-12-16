// Offline only. Load fixed definitions locally so historical runners retain their original digests.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createHash} = require("node:crypto");
const {createRequire} = require("node:module");
const {resolve} = require("node:path");
const {compileFunction} = require("node:vm");
const {generateBagStream} = require("../run-placement-v4-pve-gameplay-benchmark.js");

const prior = "data/ml-experiments/human-imitation-loop-recovery/run1/";
const validation = "data/datasets/human-mixed-training-ready-v1/run1/validation.jsonl";
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const hash = value => sha(JSON.stringify(value));
const digest = path => sha(fs.readFileSync(path));
const read = path => JSON.parse(fs.readFileSync(path, "utf8"));
assert.equal(process.version, "v24.18.0");
assert.equal(digest(prior + "manifest.json"), "42c4b6bfe75cce22e20a8bb474fcfcb97c170dd8bd03ff4079d9a9232fba5e66");
const reference = read(prior + "manifest.json");
const sources = {
    ...reference.sources,
    [prior + "pairs.json"]: "f2b677f361ae1c97d18badccb6d6303649cc9a3fff2ce58c57838d68f92c3ab6",
    [validation]: "b50b9e711cc33bf55e93c27d36572c74877ee006e26eb75b10918000fe0dc684",
};
for (const [file, expected] of Object.entries(sources)) assert.equal(digest(file), expected, file);

/** Only these SHA-pinned local files are used. Expose private definitions without changing dist or the repo. */
function definitions(file, prepare, extra = {}) {
    const source = fs.readFileSync(file, "utf8");
    assert.equal(sha(source), sources[file]);
    const localRequire = createRequire(resolve(file));
    const load = name => name === "./audit-local-human-imitation-pve.cjs" ? audit : localRequire(name);
    const fn = compileFunction(prepare(source), ["require", "exports", "module", ...Object.keys(extra)], {filename: file});
    const mod = {exports: {}};
    return fn(load, mod.exports, mod, ...Object.values(extra));
}

// Set only the initial board and visible queue for the one-piece human diagnostics.
function initialize(state, proxy, core) {
    if (!proxy) return;
    const board = proxy.boardOccupancy40.map(row => row.map(cell => cell ? "bar" : null));
    const active = core.getSpawnedPiece(board, proxy.currentPiece);
    assert.ok(active, "UNSUPPORTED_PROXY_SPAWN");
    state.board = board;
    state.activePiece = active;
    state.pendingPiece = {...active};
    state.holdPieceType = proxy.heldPiece;
    state.pieceQueue[0] = proxy.nextPiece;
    state.lockDelay = core.createLockDelay(active.row);
}

const audit = definitions("scripts/ml/audit-local-human-imitation-pve.cjs", source => {
    const anchor = "const goalByPiece=new Map()";
    assert.equal(source.split(anchor).length, 2);
    return source.replace(anchor, "initialize(state, pin.proxy, core);\n    " + anchor) + "\nreturn module.exports;";
}, {initialize});

const hybrid = definitions("scripts/ml/run-human-imitation-loop-recovery.cjs", source => {
    const end = source.indexOf("async function pair(");
    assert.ok(end > 0);
    return source.slice(0, end) + "\nreturn {play, nextStep};";
});
const timing = definitions("dist/server/server/services/humanImitationModel.js", source =>
    source + "\nreturn {actionFeatures, mlpOutput, softmax, oneHot, actions, humanImitationCounterUniform, selectHumanImitationInterval};");
const timeWeights = read(audit.modelPath).weights.T;

/** Evaluate the same T on a supplied action, without running the action GRU. */
function timeOnly(context, goal, history, seed, episode, step, action) {
    const {base} = timing.actionFeatures(context, goal, history);
    const uniform = timing.humanImitationCounterUniform(seed, episode, step);
    if (!step) return {action, uniform, delayMs: null, timeProbabilities: null};
    const input = [...base, ...timing.oneHot(timing.actions, action)];
    const timeProbabilities = timing.softmax(timing.mlpOutput(timeWeights, input));
    const delayMs = timing.selectHumanImitationInterval(timeWeights.supportMs, timeProbabilities, uniform);
    return {action, uniform, delayMs, timeProbabilities};
}

// When the timed path disappears, suppress further proposals until gravity advances the piece.
const preflight = require("../../dist/server/server/services/humanImitationPendingInputPreflight.js");
const createController = preflight.createHumanImitationPendingInputPreflight;
let parkedTurn = null;
preflight.createHumanImitationPendingInputPreflight = options => {
    let controller = createController(options);
    return {
        tick() {
            if (parkedTurn !== null) {
                if (options.observe()?.state.pieceIndex === parkedTurn) return {kind: "parked", newlyParked: false};
                controller.stop();
                controller = createController(options);
                parkedTurn = null;
            }
            return controller.tick();
        },
        nextWakeAt: () => parkedTurn === null ? controller.nextWakeAt() : null,
        stop: () => controller.stop(),
    };
};

function compact(records, inputs, extra) {
    const turns = records.map(({turn, goal, actual, at, lines, cause}) =>
        ({turn, goal, actual, at, lines, cause, inputs: []}));
    for (const {turn, action, at} of inputs) {
        assert.equal(turns[turn - 1].turn, turn);
        turns[turn - 1].inputs.push([action, at]);
    }
    return {turns, ...extra};
}

async function runBfs(core, model, pin, cap, parity = false, route = hybrid.nextStep) {
    const goals = new Map();
    const missing = [];
    let checks = 0;
    const planner = {
        rank: model.rank,
        predict(context, goal, history, seed, episode, step, choose) {
            const action = choose();
            if (!action) {
                parkedTurn = episode + 1;
                missing.push(parkedTurn);
                return {action: null, delayMs: null};
            }
            const result = timeOnly(context, goal, history, seed, episode, step, action);
            if (parity) {
                const ref = model.predict(context, goal, history, seed, episode, step, () => action);
                assert.deepEqual(result.timeProbabilities, ref.timeProbabilities);
                assert.equal(result.delayMs, ref.delayMs);
                assert.equal(result.uniform, ref.uniform);
                checks++;
            }
            return result;
        },
    };
    const game = await audit.run(core, planner, pin, "G", null, cap, {
        stop: rows => rows.length >= cap,
        predict(env, call) {
            const {state, goal} = env;
            if (!goals.has(state.pieceIndex)) goals.set(state.pieceIndex, goal.key);
            const target = goals.get(state.pieceIndex);
            assert.equal(goal.key, target, "ORIGINAL_GOAL_CHANGED");
            const action = goal.useHold && !state.holdUsedThisDrop ? "hold" : route(state, target);
            return call(() => action);
        },
    });
    parkedTurn = null;
    assert.equal(game.fallback, null);
    assert.equal(game.bagSha, pin.bagSha);
    assert.ok(game.finishEvents === 1 || game.lockRows.length === cap);
    assert.ok(game.headings.every(h => timing.actions.includes(h.action)));
    const rows = game.lockRows.map(l => ({
        turn: l.index, goal: goals.get(l.index), actual: l.actual, lines: l.lines, at: l.at, cause: l.cause,
    }));
    assert.ok(rows.every(r => r.goal));
    return compact(rows, game.headings, {missing, checks, finished: Boolean(game.finishEvents)});
}

function compactHybrid(game) {
    const sent = game.proposals.filter(p => p.sent !== null).map(p => ({
        turn: p.turn, at: p.sent, action: p.chosen,
    }));
    return compact(game.records, sent, {gates: game.activations.length, finished: game.finished});
}

function makePin(seed) {
    const bag = generateBagStream(seed, 1100);
    return {seed, id: "ad14e001-0000-4000-8000-" + audit.sha(seed).slice(0, 12),
        bagSha: hash(bag), prefix14Sha: hash(bag.slice(0, 14))};
}

async function compare(core, model, pin, cap) {
    assert.equal(parkedTurn, null);
    let ranks = 0;
    const scorer = pin.proxy ? {...model, rank(context, candidates, keys) {
        ranks++;
        assert.ok(ranks <= 2, "PROXY_REPLAN");
        for (const key of ["boardOccupancy40", "currentPiece", "heldPiece", "nextPiece"]) {
            assert.deepEqual(context[key], pin.proxy[key]);
        }
        return model.rank(context, candidates, keys);
    }} : model;
    const control = compactHybrid(await hybrid.play(core, scorer, pin, true, cap));
    const bfs = await runBfs(core, scorer, pin, cap);
    if (pin.proxy) assert.equal(ranks, 2);
    assert.equal(bfs.checks, 0);
    assert.equal(control.turns[0].goal, bfs.turns[0].goal);
    return {hybrid: control, bfs};
}

async function main() {
    const [core, model] = await Promise.all([
        audit.loadGameCore(), audit.loadHumanImitationModel(audit.modelPath, "buffer20-v1"),
    ]);
    const pins = Array.from({length: 24}, (_, i) => makePin("hi6-bfs-hybrid-20261214-" + String(i + 1).padStart(2, "0")));
    if (process.argv[2] === "check") {
        const old = read(prior + "pairs.json");
        const pin = reference.pins[6];
        const control = await hybrid.play(core, model, pin, true, 50);
        assert.deepEqual(control, old[6].candidate);
        const timed = await runBfs(core, model, pin, 12, true);
        assert.ok(timed.checks > 12);
        const gap = await runBfs(core, model, pin, 2, false, (state, goal) =>
            state.pieceIndex === 1 ? null : hybrid.nextStep(state, goal));
        assert.deepEqual(gap.missing, [1]);
        assert.equal(gap.turns[0].cause, "gravity");
        assert.ok(gap.turns[1].inputs.length > 0);
        const fixture = makePin("hi6-fixture");
        fixture.proxy = {boardOccupancy40: core.createEmptyBoard(40, 10).map(row => row.map(() => 0)),
            currentPiece: "bar", heldPiece: "tree", nextPiece: "zee"};
        await compare(core, model, fixture, 1);
        console.log(JSON.stringify({pins, parityChecks: timed.checks, hybridReplay: pin.seed}));
        return;
    }
    if (process.argv[2] === "games") {
        assert.deepEqual(pins, JSON.parse(fs.readFileSync(0, "utf8")));
        for (const pin of pins) {
            const arms = await compare(core, model, pin, 120);
            console.log(JSON.stringify({seed: pin.seed, ...arms}));
        }
        return;
    }
    assert.equal(process.argv[2], "human");
    const samples = fs.readFileSync(validation, "utf8").trim().split("\n").map(JSON.parse)
        .filter(row => row.cohort === "primary40" && row.eligibility.A.eligible && row.eligibility.P.eligible);
    assert.equal(samples.length, 1378);
    for (const [index, row] of samples.entries()) {
        const pin = makePin("hi6-proxy-" + index);
        pin.proxy = row.observations.turnStartProxy;
        assert.equal(pin.proxy.nativeRows, 40);
        const arms = await compare(core, model, pin, 1);
        console.log(JSON.stringify({index, ...arms}));
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
