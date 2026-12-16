// Offline only. The existing audit runner owns the room, clocks and all game mutations.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const fs = require("node:fs");
const audit = require("./audit-local-human-imitation-pve.cjs");
const {generateBagStream} = require("../run-placement-v4-pve-gameplay-benchmark.js");
const {generateReachablePlacements} = require("../../dist/server/client/game/ai/heuristic/reachablePlacementPlanner.js");
const {applyAuthoritativeInput} = require("../../dist/server/server/services/playerGameplayStep.js");
const {HUMAN_IMITATION_ACTIONS: actions} = require("../../dist/server/server/services/humanImitationModel.js");

const locks = 50;
const limit = 24;
const horizontal = action => action === "move_left" || action === "move_right";
const hash = value => audit.sha(JSON.stringify(value));

function pinFor(seed) {
    const bag = generateBagStream(seed, 1100);
    return {
        seed, id: "ad14e000-0000-4000-8000-" + audit.sha(seed).slice(0, 12),
        bagSha: hash(bag), prefix14Sha: hash(bag.slice(0, 14)),
    };
}

function eligible(history, raw, original, sameBranch) {
    return sameBranch && raw === "hard_drop" && original !== raw && history.length >= 6
        && history.slice(-6).every(row => horizontal(row.action));
}

function offTarget(core, state, goal) {
    const copy = structuredClone(state);
    const drop = applyAuthoritativeInput(copy, {
        action: "hard_drop", tick: state.currentTick, pieceIndex: state.pieceIndex,
    }, core);
    const locked = drop.placementResult?.lockedPiece;
    return Boolean(locked && audit.key(locked, state.holdUsedThisDrop) !== goal);
}

// Search only from the current pose. Never change the Hold branch or look at a future bag.
function nextStep(state, goal) {
    const routes = generateReachablePlacements(state.board, state.activePiece, state.spinRotation ?? null);
    const path = routes.find(item => audit.key(item.placement, state.holdUsedThisDrop) === goal);
    return path?.plannedActions[0] ?? null;
}

/** Record both the unassisted G choice and the actual proposal before sampling its timing. */
async function play(core, model, pin, enabled, maxLocks = locks) {
    const prefix = createHash("sha256");
    const proposals = [];
    const activations = [];
    const goals = new Map();
    let current = null;
    let gate = null;
    let rejected = null;

    function endAssist(reason) {
        if (gate && !gate.stop) gate.stop = reason;
    }

    const result = await audit.run(core, model, pin, "G", null, maxLocks, {
        retry(action) {
            rejected = action;
            return false;
        },
        stop(rows) {
            return rows.length >= maxLocks;
        },
        predict(env, call) {
            const {state, history, goal, now} = env;
            const turn = state.pieceIndex;
            if (!goals.has(turn)) goals.set(turn, goal.key);
            if (gate?.turn !== turn) gate = null;
            rejected = null;
            current = {turn, at: now, assisted: false, checked: null, sent: null};
            const prediction = call(probabilities => {
                const raw = actions[probabilities.indexOf(Math.max(...probabilities))];
                const original = env.select(probabilities);
                current.raw = raw;
                current.original = original;
                if (!gate && eligible(history, raw, original, goal.useHold === state.holdUsedThisDrop)
                    && offTarget(core, state, goal.key)) {
                    gate = {
                        turn, goal: goal.key, at: now, pose: {...state.activePiece}, step: history.length,
                        prefix: prefix.copy().digest("hex"),
                        mark: hash([state, history, goal, env.seed, env.episode, env.turnStep, env.now,
                            env.last, env.lockClock, env.gravityMs, env.timer, probabilities]),
                        count: 0, stop: null,
                    };
                    activations.push(gate);
                }
                if (!enabled || !gate || gate.stop) return original;
                if (gate.goal !== goal.key) endAssist("changed_goal");
                if (gate.count >= limit) endAssist("budget");
                if (gate.stop) return original;
                const step = nextStep(state, gate.goal);
                if (!step) endAssist("no_path");
                else if (step === rejected) endAssist("retry_excluded");
                else if (step === "hard_drop" && offTarget(core, state, gate.goal)) endAssist("drop_excluded");
                if (gate.stop) return original;
                gate.count++;
                current.assisted = true;
                return step;
            });
            Object.assign(current, {chosen: prediction.action, delay: prediction.delayMs, draw: prediction.uniform});
            proposals.push(current);
            return prediction;
        },
        trace(kind, data, frame) {
            if (!activations.length) prefix.update(JSON.stringify([kind, data, frame]) + "\n");
            if (kind === "fixed") {
                endAssist("locked");
                return;
            }
            if (!current) return;
            if (kind === "guard") {
                assert.equal(current.chosen, data.action);
                current.checked = {at: frame.now, ok: data.ok, due: data.due};
                if (!data.ok) endAssist("blocked");
            }
            if (kind === "apply") {
                assert.equal(current.turn, data.input.pieceIndex);
                assert.equal(current.chosen, data.input.action);
                assert.equal(current.sent, null);
                if (!data.expired) current.sent = frame.now;
                if (!data.ok || data.expired) endAssist("expired_or_rejected");
            }
        },
    });
    assert.equal(result.fallback, null);
    assert.equal(result.bagSha, pin.bagSha);
    assert.ok(result.finishEvents === 1 || result.lockRows.length === maxLocks);
    assert.deepEqual(proposals.filter(p => p.sent !== null).map(p => ({
        turn: p.turn, at: p.sent, action: p.chosen,
    })), result.headings);
    const records = result.lockRows.map(row => ({
        turn: row.index, actual: row.actual, goal: goals.get(row.index) ?? null,
        cause: row.cause, at: row.at, ended: row.ended, lines: row.lines,
    }));
    assert.ok(records.every(row => row.goal));
    assert.ok(activations.every(entry => records.some(row => row.turn === entry.turn)));
    return {activations, proposals, records, terminal: result.terminal, finished: result.finishEvents === 1};
}

/** Check that both arms used exactly the same history through the first decision point. */
async function pair(core, model, pin) {
    const base = await play(core, model, pin, false);
    const candidate = await play(core, model, pin, true);
    const start = arm => {
        const first = arm.activations[0];
        if (!first) return null;
        const {turn, goal, at, pose, step, prefix, mark} = first;
        return {turn, goal, at, pose, step, prefix, mark};
    };
    assert.deepEqual(start(candidate), start(base));
    if (!start(base)) assert.deepEqual(candidate, base);
    return {seed: pin.seed, base, candidate};
}

async function check(core, model) {
    const six = Array.from({length: 6}, () => ({action: "move_left"}));
    assert.ok(eligible(six, "hard_drop", "move_right", true));
    assert.ok(!eligible(six.slice(1), "hard_drop", "move_right", true));
    assert.ok(!eligible([...six, {action: "rotate"}], "hard_drop", "move_right", true));
    assert.ok(!eligible(six, "hard_drop", "move_right", false));
    assert.ok(!eligible(six, "hard_drop", "hard_drop", true));
    const previous = JSON.parse(fs.readFileSync(
        "data/ml-experiments/human-imitation-sequential/run2/actionFinal.json", "utf8")).rows[2].base;
    const pin = {...pinFor(previous.seed), id: "ae000000-0000-4000-8000-" + audit.sha("action-final|2").slice(0, 12)};
    const base = await play(core, model, pin, false, 2);
    const trace = base.proposals.filter(row => row.turn === 2);
    assert.equal(trace.length, 75);
    assert.equal(trace.filter(row => row.raw === "hard_drop").length, 55);
    assert.equal(base.activations[0].turn, 2);
    assert.deepEqual(base.proposals.filter(p => p.sent !== null).map(p => ({
        turn: p.turn, at: p.sent, action: p.chosen,
    })), previous.inputs.filter(p => p.turn <= 2));
    assert.deepEqual(base.records.map(row => row.goal === row.actual), previous.exact.slice(0, 2));
    return {seed: pin.seed, proposals: trace.length, verified: true};
}

async function main() {
    assert.equal(process.version, "v" + fs.readFileSync(".nvmrc", "utf8").trim());
    const pins = Array.from({length: 24}, (_, i) => pinFor("hi5-loop-20261214-" + String(i + 1).padStart(2, "0")));
    const [core, model] = await Promise.all([
        audit.loadGameCore(), audit.loadHumanImitationModel(audit.modelPath, "buffer20-v1"),
    ]);
    if (process.argv[2] === "preflight") {
        console.log(JSON.stringify({pins, locks, limit, check: await check(core, model)}));
        return;
    }
    assert.equal(process.argv[2], "pairs");
    assert.deepEqual(JSON.parse(fs.readFileSync(0, "utf8")), pins);
    for (const pin of pins) console.log(JSON.stringify(await pair(core, model, pin)));
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
