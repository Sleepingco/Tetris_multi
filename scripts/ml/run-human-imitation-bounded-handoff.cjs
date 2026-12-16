const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const experiment = "human-imitation-bounded-handoff";
const evidence = "data/ml-experiments/human-imitation-drop-exclusion/run2";
const spec = `ai-harness/ml-experiments/experiments/${experiment}.md`;
const pins = {
    [`${evidence}/full.json`]: "9626b4026d05c54ea188a31a0f3a624966702b5e2e68c2bf9644cfd322f5f841",
    [`${evidence}/manifest.json`]: "e234385476d195f1a7e9ca2b20b0a8ba0ed7df9675697852e19adc4bb6ce7029",
};
const encode = JSON.stringify;
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const hash = file => sha(fs.readFileSync(file));
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const pieceId = s => `${s.seed}/${s.turn}`;
const stateId = (seed, s) => `${seed}/${s.turn}/${s.number}`;
const arms = ["K2", "K3"];
const close = (w, reason, frame) => { w.returned ??= { reason, frame }; };

function original() {
    for (const [file, digest] of Object.entries(pins)) assert.equal(hash(file), digest, file);
    const manifest = read(`${evidence}/manifest.json`);
    const old = read(`${evidence}/full.json`);
    assert.equal(old.games.length, 24);
    const rows = old.games.flatMap(game => game.states.map(row => ({
        ...row, seed: game.seed, id: stateId(game.seed, row.state),
    })));
    assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
    const hard = [], protectedRows = [], single = [];
    for (const row of rows) {
        const buttons = Object.values(row.buttons);
        assert.equal(buttons.length, 7);
        const outcomes = buttons.flatMap(b => [b.B.exact, b.C.exact]);
        assert.ok([row.A.exact, ...outcomes].every(x => typeof x === "boolean"));
        (row.A.exact ? protectedRows : outcomes.includes(true) ? single : hard).push(row);
    }
    assert.deepEqual([hard.length, protectedRows.length, single.length], [20, 13, 5]);
    assert.deepEqual([new Set(hard.map(r => r.seed)).size,
        new Set(hard.map(r => pieceId({ seed: r.seed, turn: r.state.turn }))).size], [12, 12]);
    const pairs = hard.filter(r => r.state.group.includes("main")).flatMap(early =>
        hard.filter(late => early.seed === late.seed && early.state.turn === late.state.turn &&
            early.state.number < late.state.number && late.state.group.includes("repeat"))
            .map(late => ({ early: early.id, late: late.id })));
    assert.equal(pairs.length, 8);
    assert.equal(new Set(pairs.flatMap(p => [p.early, p.late])).size, 16);
    return { manifest, rows: [...hard, ...protectedRows], hard, protectedRows, single, pairs };
}

function dependencies() {
    return {
        ...require("./audit-local-human-imitation-pve.cjs"),
        ...require("../../dist/server/server/services/playerGameplayStep.js"),
        ...require("../../dist/server/client/game/ai/heuristic/reachablePlacementPlanner.js"),
        ...require("../../dist/server/server/services/humanImitationModel.js"),
    };
}

function coreInput(d, core, state, action) {
    return d.applyAuthoritativeInput(state, { action, pieceIndex: state.pieceIndex, tick: state.currentTick }, core);
}

function landing(d, core, state, action) {
    const result = coreInput(d, core, structuredClone(state), action);
    return { ok: result.ok, reason: result.reason ?? null, landing: result.placementResult
        ? d.key(result.placementResult.lockedPiece, state.holdUsedThisDrop) : null };
}

// Freeze the first deterministic BFS route using the known board and at most one public Next.
function route(d, core, row) {
    const state = structuredClone(row.state.state);
    const mustHold = row.state.goal.startsWith("1|");
    if (!mustHold && state.holdUsedThisDrop) return null;
    const prefix = [];
    if (mustHold && !state.holdUsedThisDrop) {
        state.pieceQueue = state.pieceQueue.slice(0, 1);
        const applied = coreInput(d, core, state, "hold");
        if (!applied.holdResult || applied.holdResult.gameOver || state.gameOver) return null;
        prefix.push("hold");
    }
    const candidate = d.generateReachablePlacements(state.board, state.activePiece, state.spinRotation ?? null)
        .find(({ placement }) => d.key(placement, state.holdUsedThisDrop) === row.state.goal);
    return candidate ? [...prefix, ...candidate.plannedActions] : null;
}

function makeManifest(d, core, source) {
    assert.equal(process.version, source.manifest.node);
    for (const [file, digest] of Object.entries(source.manifest.fingerprints)) assert.equal(hash(file), digest, file);
    assert.equal(hash(d.modelPath), d.HUMAN_IMITATION_MODEL_SHA256);
    const fingerprints = { ...pins, ...source.manifest.fingerprints, [spec]: hash(spec),
        [path.relative(process.cwd(), __filename)]: hash(__filename) };
    return { schema: 1, experiment,
        head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
        node: process.version, fingerprints, clock: source.manifest.clock,
        pins: source.manifest.pins.filter(p => source.rows.some(r => r.seed === p.seed)),
        states: source.rows.map(row => ({ id: row.id, seed: row.seed, turn: row.state.turn,
            proposal: row.state.number, goal: row.state.goal, mark: row.state.mark, prefix: row.state.prefix,
            group: row.state.group, cohort: row.A.exact ? "protected" : "hard", route: route(d, core, row) })),
        pairs: source.pairs, singleNotRetested: source.single.map(r => ({ id: r.id, mark: r.state.mark,
            rescuedBy: Object.keys(r.buttons).filter(a => r.buttons[a].B.exact || r.buttons[a].C.exact) })) };
}

function finish(w, fallback = null, terminal = null) {
    const exact = w.fixed ? w.fixed.actual === w.start.goal : null;
    const assisted = w.attempts.filter(a => a.assist);
    const applied = a => a.applied?.result === "applied" && !a.applied.expired;
    const autonomous = w.attempts.filter(a => a.autonomous);
    const autonomousApplied = autonomous.filter(applied).length;
    const outcome = exact === null ? "unresolved" : !exact ? "wrong_lock" :
        w.assistLocked ? "assisted_lock" : !assisted.length ? "unchanged_without_assist" :
            !w.returned ? "natural_before_return" : autonomousApplied ? "handoff_success" : "passive_after_return";
    return { ...w, exact, outcome, fallback, terminal, designated: assisted.length,
        plannedAssistCount: Math.min(w.budget ?? 0, w.target?.route?.length ?? 0),
        applied: assisted.filter(applied).length, changed: assisted.filter(a => a.selected !== a.original).length,
        changedApplied: assisted.filter(a => a.selected !== a.original && applied(a)).length,
        firstAutonomous: autonomous[0] ?? null, autonomousApplied };
}

function comparePrefix(k2, k3) {
    assert.deepEqual(k2.start, k3.start, "K2_K3_DIVERGENT_START");
    assert.deepEqual(k2.attempts.filter(a => a.assist).slice(0, 2),
        k3.attempts.filter(a => a.assist).slice(0, 2), "K2_K3_DIVERGENT_ASSIST_PREFIX");
}

// Replay the preserved prefix through the same scheduler. Only the selector's returned action is substituted.
async function replay(d, core, model, pin, targets, budget, limit) {
    const before = createHash("sha256");
    const byNumber = new Map(targets.map(s => [s.proposal, s]));
    const windows = new Map();
    let ordinal = 0, recheck = null;
    const actions = d.HUMAN_IMITATION_ACTIONS;
    const run = await d.run(core, model, pin, "G", null, limit, {
        retry(original) { recheck = original; return false; },
        predict(e, call) {
            const target = byNumber.get(ordinal++);
            if (target) {
                const prefix = before.copy().digest("hex");
                const mark = sha(encode({ state: e.state, goal: e.goal, history: e.history, seed: e.seed,
                    episode: e.episode, turnStep: e.turnStep, now: e.now, lockClock: e.lockClock,
                    gravityMs: e.gravityMs, timer: e.timer, last: e.last }));
                assert.deepEqual([e.state.pieceIndex, e.goal.key, mark, prefix],
                    [target.turn, target.goal, target.mark, target.prefix], `FORK_IDENTITY ${target.id}`);
                windows.set(target.id, { target, budget, cursor: 0, attempts: [], returned: null, fixed: null,
                    assistLocked: false, goalChanges: [], start: { mark, prefix, goal: e.goal.key,
                        at: e.now, pose: { ...e.state.activePiece }, uniform: null } });
            }
            const active = [...windows.values()].filter(w => !w.fixed && w.target.turn === e.state.pieceIndex);
            assert.ok(!budget || active.length <= 1);
            recheck = null;
            let raw, original, attempt;
            const result = call(prob => {
                raw = actions[prob.indexOf(Math.max(...prob))];
                original = e.select(prob);
                const w = budget ? active[0] : null;
                let selected = original, block = null, assist = false;
                if (w && !w.returned) {
                    const next = w.target.route?.[w.cursor];
                    if (e.goal.key !== w.start.goal) block = "goal_changed";
                    else if (!next) block = "no_path";
                    else if (next === "hold" && e.state.holdUsedThisDrop) block = "hold_already_used";
                    else if (next === recheck) block = "g_retry_guard";
                    else if (next === "hard_drop" && landing(d, core, e.state, next).landing !== w.start.goal) {
                        block = "g_off_goal_drop_guard";
                    }
                    if (block) close(w, block, { now: e.now, pose: { ...e.state.activePiece } });
                    else { selected = next; assist = true; }
                }
                attempt = { number: ordinal - 1, proposalAt: e.now, goal: e.goal.key, raw, original,
                    selected, assist, autonomous: Boolean(w?.returned), block,
                    scheduled: null, guard: null, applied: null, outcome: null };
                return selected;
            });
            if (attempt) {
                attempt.delay = result.delayMs;
                attempt.uniform = result.uniform;
                for (const w of active) {
                    if (target?.id === w.target.id) w.start.uniform = result.uniform;
                    const last = w.attempts.at(-1);
                    if (last && !last.outcome) last.outcome = "new_proposal_without_application";
                    w.attempts.push({ ...attempt });
                }
            }
            return result;
        },
        trace(kind, fields, frame, state) {
            before.update(encode([kind, fields, frame]) + "\n");
            const turn = kind === "fixed" ? fields.index : kind === "apply" ? fields.input.pieceIndex : frame.pieceIndex;
            for (const w of windows.values()) {
                if (w.fixed || turn !== w.target.turn) continue;
                if ((kind === "target" || kind === "inference") && fields.goal !== w.start.goal &&
                    w.goalChanges.at(-1)?.goal !== fields.goal) w.goalChanges.push({ goal: fields.goal, at: frame.now });
                const attempt = w.attempts.at(-1);
                if (!attempt) continue;
                if (kind === "fixed") {
                    w.fixed = { turn, goalAtLock: fields.goal, actual: fields.actual, at: fields.at,
                        cause: fields.cause, ended: fields.ended };
                    w.assistLocked = attempt.assist && fields.cause === "input" &&
                        attempt.applied?.result === "applied" && !attempt.applied.expired;
                    attempt.outcome ??= "fixed_before_check";
                }
                if (attempt.outcome) continue;
                if (kind === "scheduled") attempt.scheduled = fields.due;
                if (kind === "guard") {
                    assert.equal(fields.action, attempt.selected);
                    attempt.guard = { at: frame.now, due: fields.due, ok: fields.ok, frame,
                        stateSha: sha(encode(state)), projection: landing(d, core, state, fields.action) };
                    if (!fields.ok) {
                        attempt.outcome = "blocked_by_core";
                        if (attempt.assist) close(w, attempt.outcome, frame);
                    }
                }
                if (kind === "apply" && attempt.guard) {
                    assert.equal(fields.input.action, attempt.selected);
                    attempt.applied = { at: frame.now, result: fields.ok ? "applied" : "rejected",
                        reason: fields.reason, expired: fields.expired, after: frame };
                    attempt.outcome = fields.expired ? "expired_before_apply" : attempt.applied.result;
                    if (attempt.assist) {
                        if (attempt.outcome !== "applied") close(w, attempt.outcome, frame);
                        else if (frame.pieceIndex === turn && state.phase === "playing") {
                            w.cursor++;
                            if (w.cursor >= Math.min(budget, w.target.route.length)) close(w, "prefix_done", frame);
                        }
                    }
                }
                if (kind === "controller" && fields.outcome === "cancelled") {
                    attempt.outcome = "cancelled_before_apply";
                    if (attempt.assist) close(w, attempt.outcome, frame);
                }
            }
        },
        stop() {
            return windows.size === targets.length && [...windows.values()].every(w => w.fixed);
        },
    });
    assert.equal(run.bagSha, pin.bagSha);
    assert.equal(windows.size, targets.length, "UNREACHED_PINNED_STATE");
    return Object.fromEntries([...windows].map(([id, w]) => [id, finish(w, run.fallback, !w.fixed ? run.terminal : null)]));
}

function checkG0(old, w) {
    const first = w.attempts[0];
    assert.deepEqual([first.selected, first.raw, first.proposalAt, first.delay, first.uniform, first.guard?.due ?? first.scheduled],
        [old.A.button, "hard_drop", old.A.proposalAt,
            old.A.modelDelay, old.state.uniform, old.A.due], old.id);
    assert.deepEqual(first.guard, old.A.guard, old.id);
    const applied = a => a && { at: a.at, result: a.result, reason: a.reason, expired: a.expired };
    assert.deepEqual(applied(first.applied), old.A.applied, old.id);
    assert.deepEqual(w.fixed, old.A.fixed, old.id);
    assert.equal(w.exact, old.A.exact, old.id);
    assert.equal(first.outcome, old.A.outcome, old.id);
    assert.equal(w.goalChanges.length > 0 || w.fixed.goalAtLock !== w.start.goal, old.A.goalChanged, old.id);
    assert.deepEqual(w.attempts.filter(a => a.applied).map(a => ({
        at: a.applied.at, action: a.selected, ok: a.applied.result === "applied", expired: a.applied.expired,
    })), old.A.timeline.filter(t => t.kind === "apply").map(({ at, action, ok, expired }) =>
        ({ at, action, ok, expired })), old.id);
}

function fixtures(d, core, state) {
    const sample = structuredClone(state);
    sample.board = core.createEmptyBoard(40, 10);
    sample.activePiece = core.getSpawnedPiece(sample.board, "square");
    sample.pendingPiece = { ...sample.activePiece };
    sample.lockDelay = core.createLockDelay(sample.activePiece.row);
    sample.spinRotation = null;
    const forced = coreInput(d, core, structuredClone(sample), "hard_drop").placementResult;
    assert.ok(forced);
    const goal = d.key(forced.lockedPiece, false);
    const grounded = structuredClone(sample);
    grounded.activePiece = { ...forced.lockedPiece };
    grounded.pendingPiece = { ...grounded.activePiece };
    grounded.lockDelay = core.createLockDelay(grounded.activePiece.row);
    d.applyAuthoritativeGravityStep(grounded, core, { elapsedMs: 0, gravityDue: false });
    const expiry = d.applyAuthoritativeGravityStep(grounded, core, { elapsedMs: 1000, gravityDue: false });
    assert.equal(expiry.gravityResult.kind, "lock");
    assert.equal(d.key(expiry.placementResult.lockedPiece, false), goal);
    const baseline = { start: { goal }, fixed: { actual: goal }, attempts: [], returned: null };
    const sent = { assist: true, selected: "hard_drop", original: "move_left", applied: { result: "applied" } };
    assert.equal(finish({ ...baseline, attempts: [sent], assistLocked: true }).outcome, "assisted_lock");
    assert.equal(finish({ ...baseline, attempts: [sent], returned: {} }).outcome, "passive_after_return");
    assert.equal(finish({ ...baseline, attempts: [sent, { ...sent, assist: false, autonomous: true }],
        returned: {} }).outcome, "handoff_success");
    const moved = structuredClone(sample);
    let didBlock = false;
    for (let i = 0; i <= 10; i++) {
        if (coreInput(d, core, moved, "move_left").ok) continue;
        didBlock = true;
        break;
    }
    assert.ok(didBlock, "FIXTURE_EXPECTED_CORE_BLOCK");
    const blocked = { returned: null };
    close(blocked, "blocked_by_core", { now: 1 });
    close(blocked, "prefix_done", { now: 2 });
    assert.equal(blocked.returned.reason, "blocked_by_core");
    const held = structuredClone(sample);
    assert.ok(!held.holdUsedThisDrop && coreInput(d, core, held, "hold").holdResult);
    const locked = coreInput(d, core, held, "hard_drop").placementResult;
    assert.ok(locked);
    const actual = d.key(locked.lockedPiece, true);
    assert.equal(finish({ ...baseline, start: { goal: actual.replace(/^1/, "0") }, fixed: { actual },
        goalChanges: [{ goal: actual }] }).outcome, "wrong_lock");
    const prefixFixture = budget => {
        const player = structuredClone(sample);
        return { start: { pose: player.activePiece }, attempts: ["move_left", "move_left", "hard_drop"]
            .slice(0, budget).map((selected, i) => {
                const result = coreInput(d, core, player, selected);
                assert.ok(result.ok);
                return { assist: true, selected, scheduled: 5 * i, applied: { after: { ...player.activePiece } } };
            }) };
    };
    const a = prefixFixture(2), b = prefixFixture(3);
    comparePrefix(a, b);
    b.attempts[1].scheduled++;
    assert.throws(() => comparePrefix(a, b), /DIVERGENT_ASSIST/);
    return ["assisted_lock", "passive_after_return", "autonomous_finishing_input",
        "core_block_and_release", "hold_replan_scores_original", "shared_prefix_controls"];
}

function countBy(items, value) {
    const counts = {};
    for (const item of items) {
        const k = value(item);
        counts[k] = (counts[k] ?? 0) + 1;
    }
    return counts;
}

function aggregate(manifest, ledger) {
    assert.deepEqual(ledger.map(r => r.id), manifest.states.map(s => s.id));
    const items = ledger.map((r, i) => ({ ...manifest.states[i], ...r }));
    const byId = new Map(items.map(r => [r.id, r]));
    const success = w => w.outcome === "handoff_success";
    for (const r of items) {
        assert.equal(r.G0.exact, r.cohort === "protected");
        for (const arm of ["G0", ...arms]) {
            const w = r[arm];
            const fresh = finish(w, w.fallback, w.terminal);
            for (const k of ["exact", "outcome", "plannedAssistCount", "designated", "applied", "changed", "changedApplied",
                "firstAutonomous", "autonomousApplied"]) assert.deepEqual(fresh[k], w[k]);
            assert.deepEqual(w.start, r.G0.start);
            assert.deepEqual([w.start.mark, w.start.prefix], [r.mark, r.prefix]);
            assert.equal(w.budget, arm === "G0" ? 0 : Number(arm[1]));
            const assisted = w.attempts.filter(a => a.assist).map(a => a.selected);
            assert.deepEqual(assisted, (r.route ?? []).slice(0, assisted.length));
            assert.ok(assisted.length <= w.budget);
        }
        comparePrefix(r.K2, r.K3);
    }
    const hard = items.filter(r => r.cohort === "hard");
    const protectedRows = items.filter(r => r.cohort === "protected");
    const pair = (a, b, labels) => a ? b ? "both" : labels[0] : b ? labels[1] : "neither";
    const totals = {};
    for (const arm of arms) {
        const rescues = hard.filter(r => success(r[arm]));
        totals[arm] = { rescuedStates: rescues.length, rescuedGames: new Set(rescues.map(r => r.seed)).size,
            rescuedPieces: new Set(rescues.map(pieceId)).size, rescueIds: rescues.map(r => r.id),
            hardOutcome: countBy(hard, r => r[arm].outcome),
            protectedOutcome: countBy(protectedRows, r => r[arm].outcome),
            lostIds: protectedRows.filter(r => r[arm].exact === false).map(r => r.id),
            unresolvedProtected: protectedRows.filter(r => r[arm].exact === null).map(r => r.id),
            pairs: countBy(manifest.pairs, p => pair(success(byId.get(p.early)[arm]),
                success(byId.get(p.late)[arm]), ["early_only", "late_only"])),
            unresolvedPairs: manifest.pairs.filter(p => [p.early, p.late].some(id => byId.get(id)[arm].exact === null)),
            returns: countBy(items, r => r[arm].returned?.reason ?? "no_return"),
            assist: Object.fromEntries(["designated", "applied", "changed", "changedApplied"].map(k =>
                [k, items.reduce((n, r) => n + r[arm][k], 0)])) };
    }
    return { denominators: { hard: hard.length, pieces: new Set(hard.map(pieceId)).size,
        protected: protectedRows.length, excludedSingle: manifest.singleNotRetested.length,
        pairs: manifest.pairs.length }, routeLengths: countBy(items, r => r.route?.length ?? "missing"), totals,
        k2k3Hard: countBy(hard, r => pair(success(r.K2), success(r.K3), ["K2_only", "K3_only"])),
        k2Only: hard.filter(r => success(r.K2) && !success(r.K3)).map(r => ({ id: r.id, K3: r.K3.outcome })),
        k3Only: hard.filter(r => success(r.K3) && !success(r.K2)).map(r => ({ id: r.id, K2: r.K2.outcome })) };
}

async function main() {
    const [mode, revision] = process.argv.slice(2);
    assert.ok(["manifest", "internal", "full", "read"].includes(mode) && /^run[1-9][0-9]*$/.test(revision ?? ""));
    const dir = `data/ml-experiments/${experiment}/${revision}`;
    const output = n => path.join(dir, `${n}.json`);
    const save = (n, value) => fs.writeFileSync(output(n), JSON.stringify(value, null, 2) + "\n", { flag: "wx" });
    if (mode === "read") {
        const summary = aggregate(read(output("manifest")), read(output("ledger")));
        assert.deepEqual(summary, read(output("summary")));
        console.log(JSON.stringify(summary, null, 2));
        return;
    }
    const source = original();
    const d = dependencies();
    const core = await d.loadGameCore();
    if (mode === "manifest") {
        const manifest = makeManifest(d, core, source);
        fs.mkdirSync(path.dirname(dir), { recursive: true });
        fs.mkdirSync(dir);
        save("manifest", manifest);
        console.log(`pinned ${manifest.states.length} states, ${manifest.pairs.length} pairs: ${hash(output("manifest"))}`);
        return;
    }
    const m = read(output("manifest"));
    assert.equal(m.node, process.version);
    for (const [file, digest] of Object.entries(m.fingerprints)) assert.equal(hash(file), digest, file);
    assert.equal(hash(d.modelPath), d.HUMAN_IMITATION_MODEL_SHA256);
    for (const name of mode === "internal" ? ["internal"] : ["full-start", "ledger", "summary"]) {
        assert.ok(!fs.existsSync(output(name)), `OUTPUT_ALREADY_EXISTS: ${output(name)}`);
    }
    const model = await d.loadHumanImitationModel(d.modelPath, "buffer20-v1");
    if (mode === "internal") {
        const sample = source.rows.find(row => !row.state.state.holdUsedThisDrop).state.state;
        const small = fixtures(d, core, sample);
        const base = {};
        for (const pin of m.pins) {
            const targets = m.states.filter(r => r.seed === pin.seed);
            Object.assign(base, await replay(d, core, model, pin, targets, 0, m.clock.lockCap));
            for (const target of targets) checkG0(source.rows.find(row => row.id === target.id), base[target.id]);
            console.log(`G0: ${pin.seed} / ${targets.length} matched`);
        }
        save("internal", { manifestSha: hash(output("manifest")), small, base });
        return;
    }
    const checked = read(output("internal"));
    assert.equal(checked.manifestSha, hash(output("manifest")));
    assert.equal(Object.keys(checked.base).length, m.states.length);
    save("full-start", { manifestSha: checked.manifestSha, internalSha: hash(output("internal")) });
    const ledger = [];
    for (const state of m.states) {
        const row = { id: state.id, G0: checked.base[state.id] };
        const pin = m.pins.find(p => p.seed === state.seed);
        for (const arm of arms) {
            row[arm] = (await replay(d, core, model, pin, [state], Number(arm[1]), m.clock.lockCap))[state.id];
        }
        comparePrefix(row.K2, row.K3);
        ledger.push(row);
        console.log(`${ledger.length}/${m.states.length} ${state.id} ${row.K2.outcome} ${row.K3.outcome}`);
    }
    for (const [file, digest] of Object.entries(m.fingerprints)) assert.equal(hash(file), digest, file);
    save("ledger", ledger);
    save("summary", aggregate(m, read(output("ledger"))));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
