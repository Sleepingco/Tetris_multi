import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import BLOCKS from "../../src/client/game/state/blocks.ts";
import type { PieceType } from "../../src/client/game/state/blocks.ts";

export const HUMAN_IMITATION_ACTIONS = [
    "hard_drop", "move_left", "move_right", "rotate", "rotate_ccw", "soft_drop", "hold",
] as const;
const actions = HUMAN_IMITATION_ACTIONS;
const tokens = ["<PAD>", "<BOS>", ...actions];
const pieces = ["bar", "eleft", "eright", "ess", "square", "tree", "zee"] as const;
const phases = ["no_hold", "pre_attempt", "post_attempt"];
const f32 = Math.fround;
type Action = typeof actions[number];
type Context = {
    boardOccupancy40: number[][];
    currentPiece: PieceType;
    heldPiece: PieceType | null;
    nextPiece: PieceType;
};
type Goal = { key: string; useHold: boolean; pieceType: PieceType; positions: number[] };
type Attempt = { action: Action; recordedIntervalMs: number | null };
type Network = { weights: number[][][]; biases: number[][] };
type Mlp = {
    inputDimension: number; outputDimension: number; transform: string;
    mean: number[]; scale: number[]; network: Network; supportMs?: number[];
};
type Gru = { baseMean: number[]; baseScale: number[]; state: Record<string, number[] | number[][]> };

const oneHot = (vocabulary: readonly unknown[], value: unknown) => vocabulary.map(entry => Number(entry === value));

function vector(values: unknown, size: number): asserts values is number[] {
    assert(Array.isArray(values) && values.length === size && values.every(Number.isFinite), "INVALID_VECTOR");
}

function matrix(values: unknown, rows: number, cols: number): asserts values is number[][] {
    assert(Array.isArray(values) && values.length === rows, "INVALID_MATRIX");
    values.forEach(row => vector(row, cols));
}

function readPinnedJson(bytes: Uint8Array, sha: string): unknown {
    assert(createHash("sha256").update(bytes).digest("hex") === sha, "FROZEN_MODEL_SHA_MISMATCH");
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

function validateMlp(model: Mlp, input: number, output: number, transform: string): void {
    assert(model.inputDimension === input && model.outputDimension === output && model.transform === transform,
        "MLP_CONTRACT_MISMATCH");
    vector(model.mean, input);
    vector(model.scale, input);
    assert(model.scale.every(value => value > 0), "INVALID_SCALE");
    matrix(model.network.weights[0], input, 64);
    matrix(model.network.weights[1], 64, output);
    vector(model.network.biases[0], 64);
    vector(model.network.biases[1], output);
}

function softmax(logits: number[]): number[] {
    vector(logits, logits.length);
    const peak = Math.max(...logits);
    const terms = logits.map(value => Math.exp(value - peak));
    const sum = terms.reduce((acc, value) => acc + value, 0);
    return terms.map(value => value / sum);
}

function mlpOutput(model: Mlp, raw: number[]): number[] {
    const { weights, biases } = model.network;
    const inputs = raw.map((value, i) => (value - (model.transform === "center_and_scale" ? model.mean[i] : 0)) / model.scale[i]);
    const addLayer = (values: number[], index: number) => biases[index].map((bias, col) =>
        bias + values.reduce((sum, value, row) => sum + value * weights[index][row][col], 0));
    return addLayer(addLayer(inputs, 0).map(value => Math.max(value, 0)), 1);
}

function argmax(scores: number[]): number {
    assert(scores.length > 0, "EMPTY_SCORES");
    vector(scores, scores.length);
    return scores.reduce((best, value, index) => value > scores[best] ? index : best, 0);
}

function contextVector(context: Context): number[] {
    const { boardOccupancy40, currentPiece, heldPiece, nextPiece } = context;
    matrix(boardOccupancy40, 40, 10);
    const board = boardOccupancy40.flat();
    assert(board.every(value => value === 0 || value === 1) && pieces.includes(currentPiece)
        && (heldPiece === null || pieces.includes(heldPiece)) && pieces.includes(nextPiece), "INVALID_CONTEXT");
    return [...board, ...oneHot(pieces, currentPiece), ...oneHot([null, ...pieces], heldPiece), ...oneHot(pieces, nextPiece)];
}

function goalPositions(goal: Goal): number[] {
    const sorted = [...goal.positions].sort((a, b) => a - b);
    assert(typeof goal.key === "string" && goal.key.length > 0 && typeof goal.useHold === "boolean"
        && pieces.includes(goal.pieceType) && sorted.length === 4 && new Set(sorted).size === 4
        && sorted.every(pos => Number.isInteger(pos) && pos >= 0 && pos < 400), "INVALID_GOAL");
    return sorted;
}

function shapeKey(cells: number[][]): string {
    const row = Math.min(...cells.map(([r]) => r));
    const col = Math.min(...cells.map(([, c]) => c));
    return cells.map(([r, c]) => (r - row) * 10 + c - col).sort((a, b) => a - b).join(",");
}

function actionFeatures(context: Context, goal: Goal, history: Attempt[]) {
    assert(Array.isArray(history) && history.length <= 128 && history.every(({ action, recordedIntervalMs }, i) =>
        actions.includes(action) && (i === 0 ? recordedIntervalMs === null
            : recordedIntervalMs !== null && Number.isFinite(recordedIntervalMs) && recordedIntervalMs >= 0)), "INVALID_HISTORY");
    const positions = goalPositions(goal);
    const cells = positions.map(pos => [Math.floor(pos / 10), pos % 10]);
    const names = history.length ? history.map(row => row.action) : ["<BOS>"];
    const recent = [...Array<string>(Math.max(8 - names.length, 0)).fill("<PAD>"), ...names.slice(-8)];
    const times = history.slice(1).slice(-8).map(row => row.recordedIntervalMs);
    const intervals = [...Array<null>(8 - times.length).fill(null), ...times];
    const phase = !goal.useHold ? "no_hold" : names.includes("hold") ? "post_attempt" : "pre_attempt";
    const logs = (ms: number | null) => ms === null ? 0 : Math.log1p(ms);
    const base = [
        ...contextVector(context), ...oneHot(pieces, goal.pieceType),
        ...cells.flatMap(([r, c]) => [r / 39, c / 9]), Number(goal.useHold), ...oneHot(phases, phase),
        ...recent.flatMap(token => oneHot(tokens, token)), ...actions.map(action => Math.log1p(names.filter(name => name === action).length)),
        ...intervals.map(logs), ...intervals.map(ms => Number(ms !== null)),
    ];
    const shape = shapeKey(cells);
    const mask = BLOCKS[goal.pieceType].map(rotation => Number(shapeKey(rotation.map(([x, y]) => [y, x])) === shape));
    assert(mask.some(Boolean), "UNSUPPORTED_GOAL_SHAPE");
    let residue = 0;
    for (const action of names) {
        if (action === "hold") residue = 0;
        if (action === "rotate") residue = (residue + 1) % 4;
        if (action === "rotate_ccw") residue = (residue + 3) % 4;
    }
    const raw = [...base, ...mask, ...oneHot([0, 1, 2, 3], residue), mask[residue], 0, 1, 0, 0, 1, 0, 0, 1, 0].map(f32);
    const sequence = history.length ? history.map(({ action, recordedIntervalMs }) => [
        ...oneHot(tokens, action), f32(logs(recordedIntervalMs) / Math.log(1001)), Number(recordedIntervalMs !== null),
    ]) : [[...oneHot(tokens, "<BOS>"), 0, 0]];
    return { base, raw, sequence };
}

function gruProbabilities(model: Gru, raw: number[], sequence: number[][]): number[] {
    const { state } = model;
    const context = raw.map((value, i) => f32((value - model.baseMean[i]) / model.baseScale[i]));
    const linear = (values: number[], name: string, bias: string) => (state[name] as number[][]).map((row, i) =>
        f32((state[bias] as number[])[i] + row.reduce((sum, weight, j) => sum + weight * values[j], 0)));
    let hidden = linear(context.slice(422, 438), "goal_init.weight", "goal_init.bias").map(value => f32(Math.tanh(value)));
    const sigmoid = (value: number) => f32(1 / (1 + Math.exp(-value)));
    for (const step of sequence) {
        const x = linear(step, "gru.weight_ih_l0", "gru.bias_ih_l0");
        const h = linear(hidden, "gru.weight_hh_l0", "gru.bias_hh_l0");
        hidden = hidden.map((current, i) => {
            const reset = sigmoid(f32(x[i] + h[i]));
            const update = sigmoid(f32(x[i + 32] + h[i + 32]));
            const candidate = f32(Math.tanh(f32(x[i + 64] + f32(reset * h[i + 64]))));
            return f32(candidate + f32(update * f32(current - candidate)));
        });
    }
    const layer = linear([...context, ...hidden], "head.0.weight", "head.0.bias").map(value => Math.max(0, value));
    return softmax(linear(layer, "head.2.weight", "head.2.bias"));
}

export function humanImitationCounterUniform(seed: string, episode: number, step: number): number {
    assert(typeof seed === "string" && seed.length > 0 && seed.length <= 256
        && [episode, step].every(value => Number.isSafeInteger(value) && value >= 0), "INVALID_COUNTER");
    const digest = createHash("sha256").update(`${seed}|time|${episode}|${step}`).digest();
    return (digest.readUInt32BE(0) * 2 ** 21 + (digest.readUInt32BE(4) >>> 11)) / 2 ** 53;
}

/** Selects the CDF bin to the right on an exact boundary, matching NumPy. */
export function selectHumanImitationInterval(support: readonly number[], probabilities: readonly number[], uniform: number): number {
    assert(support.length > 0 && support.length === probabilities.length
        && support.every((value, i) => Number.isSafeInteger(value) && value >= 0 && (i === 0 || value > support[i - 1]))
        && probabilities.every(value => Number.isFinite(value) && value >= 0)
        && Math.abs(probabilities.reduce((sum, value) => sum + value, 0) - 1) < 1e-12
        && Number.isFinite(uniform) && uniform >= 0 && uniform < 1, "INVALID_TIME_DRAW");
    let cumulative = 0;
    for (let i = 0; i < probabilities.length; i++) {
        cumulative += probabilities[i];
        if (uniform < cumulative) return support[i];
    }
    return support[support.length - 1];
}

/** Offline only: this loads exactly the locally frozen P/T and 6,224-update A artifacts. */
export function loadFrozenHumanImitationOffline(ptBytes: Uint8Array, aBytes: Uint8Array) {
    const pt = readPinnedJson(ptBytes, "d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f") as {
        models: { P: Mlp; T: Mlp };
    };
    const { P: placement, T: timing } = pt.models;
    const { model: actionModel } = readPinnedJson(aBytes, "3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60") as {
        model: Gru;
    };
    validateMlp(placement, 830, 1, "x_over_scale");
    validateMlp(timing, 543, 16, "center_and_scale");
    const support = timing.supportMs;
    vector(support, 16);
    assert(support.every((v, i) => Number.isSafeInteger(v) && v >= 0 && (i === 0 || v > support[i - 1])), "INVALID_SUPPORT");
    const timeSupport: number[] = support;
    vector(actionModel.baseMean, 554);
    vector(actionModel.baseScale, 554);
    assert(actionModel.baseScale.every(value => value > 0), "INVALID_SCALE");
    for (const [weight, bias, rows, cols] of [
        ["goal_init.weight", "goal_init.bias", 32, 16],
        ["gru.weight_ih_l0", "gru.bias_ih_l0", 96, 11], ["gru.weight_hh_l0", "gru.bias_hh_l0", 96, 32],
        ["head.0.weight", "head.0.bias", 64, 586], ["head.2.weight", "head.2.bias", 7, 64],
    ] as const) {
        matrix(actionModel.state[weight], rows, cols);
        vector(actionModel.state[bias], rows);
    }

    function rank(context: Context, candidates: Goal[], reachableKeys: string[]) {
        const base = contextVector(context);
        assert(candidates.every((candidate, i) => i === 0 || candidate.key > candidates[i - 1].key), "CANDIDATE_ORDER_INVALID");
        assert(reachableKeys.every((key, i) => typeof key === "string" && (i === 0 || key > reachableKeys[i - 1])), "REACHABLE_ORDER_INVALID");
        const reachable = new Set(reachableKeys);
        const scores = candidates.map(goal => {
            const cells = Array<number>(400).fill(0);
            goalPositions(goal).forEach(pos => { cells[pos] = 1; });
            return mlpOutput(placement, [...base, Number(goal.useHold), ...oneHot(pieces, goal.pieceType), ...cells])[0];
        });
        vector(scores, candidates.length);
        const eligible = candidates.map((_, i) => i).filter(i => reachable.has(candidates[i].key));
        const selected = eligible.length ? candidates[eligible[argmax(eligible.map(i => scores[i]))]] : null;
        return { scores, selected };
    }

    function predict(
        context: Context, goal: Goal, history: Attempt[], seed: string, episode: number, step: number,
        selectAction?: (probabilities: readonly number[]) => Action,
    ) {
        assert(step >= history.length, "COUNTER_BEFORE_HISTORY");
        const { base, raw, sequence } = actionFeatures(context, goal, history);
        const actionProbabilities = gruProbabilities(actionModel, raw, sequence);
        const action = selectAction ? selectAction(actionProbabilities.slice()) : actions[argmax(actionProbabilities)];
        const actionIndex = actions.indexOf(action);
        assert(actionIndex >= 0, "INVALID_SELECTED_ACTION");
        const uniform = humanImitationCounterUniform(seed, episode, step);
        const timeProbabilities = step === 0 ? null : softmax(mlpOutput(timing, [...base, ...oneHot(actions, action)]));
        const delayMs = timeProbabilities ? selectHumanImitationInterval(timeSupport, timeProbabilities, uniform) : null;
        return { action, actionIndex, actionProbabilities, timeProbabilities, delayMs, uniform, features: { base, raw, sequence } };
    }

    return { rank, predict };
}
