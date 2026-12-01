import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { isAbsolute } from "node:path";
import BLOCKS, { type PieceType } from "../../client/game/state/blocks.js";
import { BUFFER_GAMEPLAY_RULES_VERSION } from "../../shared/gameplayLogContext.js";

// Keep the historical, SHA-pinned replay scorer unchanged. This file owns the serving contract.
export const HUMAN_IMITATION_MODEL_ID = "human-imitation-frozen-v1";
export const HUMAN_IMITATION_MODEL_SHA256 = "b5b896242d7ea34b9956013880450e9732115fcc8c556e21312783bda09e5a56";
const MODEL_BYTES = 2_858_623;
const FEATURE_CONTRACT = "turn-proxy-pat-gru6224-v1";
const TRAINING_UPDATES = 6_224;
const SOURCE_SHA256 = {
    pt: "d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f",
    a: "3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60",
} as const;
export const HUMAN_IMITATION_ACTIONS = [
    "hard_drop", "move_left", "move_right", "rotate", "rotate_ccw", "soft_drop", "hold",
] as const;
const actions = HUMAN_IMITATION_ACTIONS;
const tokens = ["<PAD>", "<BOS>", ...actions];
const pieces = ["bar", "eleft", "eright", "ess", "square", "tree", "zee"] as const;
const phases = ["no_hold", "pre_attempt", "post_attempt"];
const f32 = Math.fround;

export type HumanImitationAction = typeof actions[number];
type Action = HumanImitationAction;
export interface HumanImitationContext {
    readonly boardOccupancy40: readonly (readonly number[])[];
    readonly currentPiece: PieceType;
    readonly heldPiece: PieceType | null;
    readonly nextPiece: PieceType;
}
export interface HumanImitationGoal {
    readonly key: string;
    readonly useHold: boolean;
    readonly pieceType: PieceType;
    readonly positions: readonly number[];
}
export interface HumanImitationAttempt {
    readonly action: Action;
    readonly recordedIntervalMs: number | null;
}
interface Prediction {
    action: Action;
    actionIndex: number;
    actionProbabilities: number[];
    timeProbabilities: number[] | null;
    delayMs: number | null;
    uniform: number;
    features: { base: number[]; raw: number[]; sequence: number[][] };
}
export interface HumanImitationModel {
    readonly id: typeof HUMAN_IMITATION_MODEL_ID;
    readonly sha256: typeof HUMAN_IMITATION_MODEL_SHA256;
    readonly ruleset: typeof BUFFER_GAMEPLAY_RULES_VERSION;
    rank(context: HumanImitationContext, candidates: readonly HumanImitationGoal[], reachableKeys: readonly string[]):
        { scores: number[]; selected: HumanImitationGoal | null };
    predict(context: HumanImitationContext, goal: HumanImitationGoal, history: readonly HumanImitationAttempt[],
        seed: string, episode: number, step: number, selectAction?: (probabilities: readonly number[]) => Action): Prediction;
}

type Transform = "x_over_scale" | "center_and_scale";
type Network = { weights: number[][][]; biases: number[][] };
type Mlp = {
    inputDimension: number; outputDimension: number; transform: Transform;
    mean: number[]; scale: number[]; network: Network;
};
type TimedMlp = Mlp & { supportMs: number[] };
type Gru = { baseMean: number[]; baseScale: number[]; state: Record<string, number[] | number[][]> };
const GRU_LAYOUT = [
    ["goal_init.weight", "goal_init.bias", 32, 16],
    ["gru.weight_ih_l0", "gru.bias_ih_l0", 96, 11], ["gru.weight_hh_l0", "gru.bias_hh_l0", 96, 32],
    ["head.0.weight", "head.0.bias", 64, 586], ["head.2.weight", "head.2.bias", 7, 64],
] as const;

function record(value: unknown): asserts value is Record<string, unknown> {
    assert(typeof value === "object" && value !== null && !Array.isArray(value), "HUMAN_IMITATION_MODEL_SCHEMA");
}
function array(value: unknown, size: number): asserts value is unknown[] {
    assert(Array.isArray(value) && value.length === size, "HUMAN_IMITATION_MODEL_SHAPE");
}
function vector(values: unknown, size: number): asserts values is number[] {
    array(values, size);
    for (const value of values) assert(Number.isFinite(value), "INVALID_VECTOR");
}
function matrix(values: unknown, rows: number, cols: number): asserts values is number[][] {
    array(values, rows);
    for (const row of values) vector(row, cols);
}
function sha256(bytes: Uint8Array): string {
    return createHash("sha256").update(bytes).digest("hex");
}
function parsePinnedJson(bytes: Uint8Array, expectedSha256: string): Record<string, unknown> {
    assert(sha256(bytes) === expectedSha256, "HUMAN_IMITATION_MODEL_SHA_MISMATCH");
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    record(parsed);
    return parsed;
}

function readMlp(value: unknown, inputDimension: number, outputDimension: number, transform: Transform): Mlp {
    record(value);
    assert(value.inputDimension === inputDimension && value.outputDimension === outputDimension
        && value.transform === transform, "HUMAN_IMITATION_MODEL_SCHEMA");
    const { mean, scale, network } = value;
    vector(mean, inputDimension);
    vector(scale, inputDimension);
    assert(scale.every(item => item > 0), "INVALID_SCALE");
    record(network);
    array(network.weights, 2);
    array(network.biases, 2);
    const [hiddenWeights, outputWeights] = network.weights;
    const [hiddenBiases, outputBiases] = network.biases;
    matrix(hiddenWeights, inputDimension, 64);
    matrix(outputWeights, 64, outputDimension);
    vector(hiddenBiases, 64);
    vector(outputBiases, outputDimension);
    return { inputDimension, outputDimension, transform, mean, scale,
        network: { weights: [hiddenWeights, outputWeights], biases: [hiddenBiases, outputBiases] } };
}
function readTiming(value: unknown): TimedMlp {
    record(value);
    const { supportMs } = value;
    vector(supportMs, 16);
    assert(supportMs.every((v, i) => Number.isSafeInteger(v) && v >= 0 && (i === 0 || v > supportMs[i - 1])), "INVALID_SUPPORT");
    return { ...readMlp(value, 543, 16, "center_and_scale"), supportMs };
}
function readGru(value: unknown): Gru {
    record(value);
    const { baseMean, baseScale, state } = value;
    vector(baseMean, 554);
    vector(baseScale, 554);
    assert(baseScale.every(item => item > 0), "INVALID_SCALE");
    record(state);
    assert(Object.keys(state).length === 2 * GRU_LAYOUT.length, "HUMAN_IMITATION_MODEL_SCHEMA");
    for (const [weight, bias, rows, cols] of GRU_LAYOUT) {
        matrix(state[weight], rows, cols);
        vector(state[bias], rows);
    }
    // All and only the GRU layout keys have been validated above.
    return { baseMean, baseScale, state: state as Gru["state"] };
}
const oneHot = (vocabulary: readonly unknown[], value: unknown): number[] => vocabulary.map(entry => Number(entry === value));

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

function contextVector(context: HumanImitationContext): number[] {
    const { boardOccupancy40, currentPiece, heldPiece, nextPiece } = context;
    matrix(boardOccupancy40, 40, 10);
    const board = boardOccupancy40.flat();
    assert(board.every(value => value === 0 || value === 1) && pieces.includes(currentPiece)
        && (heldPiece === null || pieces.includes(heldPiece)) && pieces.includes(nextPiece), "INVALID_CONTEXT");
    return [...board, ...oneHot(pieces, currentPiece), ...oneHot([null, ...pieces], heldPiece), ...oneHot(pieces, nextPiece)];
}

function goalPositions(goal: HumanImitationGoal): number[] {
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

function actionFeatures(context: HumanImitationContext, goal: HumanImitationGoal, history: readonly HumanImitationAttempt[]) {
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

function humanImitationCounterUniform(seed: string, episode: number, step: number): number {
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

/** Packages only the parameters used by the two pinned source artifacts. No fit or data access. */
export function packageFrozenHumanImitationModel(ptBytes: Uint8Array, aBytes: Uint8Array): Buffer {
    const pt = parsePinnedJson(ptBytes, SOURCE_SHA256.pt);
    const a = parsePinnedJson(aBytes, SOURCE_SHA256.a);
    assert(pt.artifactSchemaVersion === 1 && a.artifactSchemaVersion === 1
        && a.trainingUpdates === TRAINING_UPDATES, "HUMAN_IMITATION_SOURCE_SCHEMA");
    record(pt.models);
    const artifact = {
        artifactSchemaVersion: 1, modelId: HUMAN_IMITATION_MODEL_ID, ruleset: BUFFER_GAMEPLAY_RULES_VERSION,
        featureContract: FEATURE_CONTRACT, trainingUpdates: TRAINING_UPDATES, sourceSha256: SOURCE_SHA256,
        weights: { P: readMlp(pt.models.P, 830, 1, "x_over_scale"), A: readGru(a.model), T: readTiming(pt.models.T) },
    };
    const bytes = Buffer.from(JSON.stringify(artifact) + "\n");
    assert(bytes.length === MODEL_BYTES && sha256(bytes) === HUMAN_IMITATION_MODEL_SHA256, "HUMAN_IMITATION_PACKAGING_DRIFT");
    return bytes;
}

function createModel(bytes: Uint8Array): HumanImitationModel {
    const payload = parsePinnedJson(bytes, HUMAN_IMITATION_MODEL_SHA256);
    assert(payload.artifactSchemaVersion === 1 && payload.modelId === HUMAN_IMITATION_MODEL_ID
        && payload.ruleset === BUFFER_GAMEPLAY_RULES_VERSION && payload.featureContract === FEATURE_CONTRACT
        && payload.trainingUpdates === TRAINING_UPDATES, "HUMAN_IMITATION_MODEL_SCHEMA");
    record(payload.sourceSha256);
    assert(payload.sourceSha256.pt === SOURCE_SHA256.pt && payload.sourceSha256.a === SOURCE_SHA256.a,
        "HUMAN_IMITATION_MODEL_PROVENANCE");
    record(payload.weights);
    const placement = readMlp(payload.weights.P, 830, 1, "x_over_scale");
    const actionModel = readGru(payload.weights.A);
    const timing = readTiming(payload.weights.T);
    const timeSupport = timing.supportMs;

    function rank(context: HumanImitationContext, candidates: readonly HumanImitationGoal[], reachableKeys: readonly string[]) {
        const base = contextVector(context);
        assert(candidates.length <= 800, "HUMAN_IMITATION_CANDIDATE_LIMIT");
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
        context: HumanImitationContext, goal: HumanImitationGoal, history: readonly HumanImitationAttempt[], seed: string, episode: number, step: number,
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

    return { id: HUMAN_IMITATION_MODEL_ID, sha256: HUMAN_IMITATION_MODEL_SHA256,
        ruleset: BUFFER_GAMEPLAY_RULES_VERSION, rank, predict };
}

/** Reads one pinned server artifact, with no startup registration, scheduler, fallback or Notebook dependency. */
export async function loadHumanImitationModel(filePath: string, ruleset: string): Promise<HumanImitationModel> {
    assert(ruleset === BUFFER_GAMEPLAY_RULES_VERSION, "HUMAN_IMITATION_RULESET_UNSUPPORTED");
    assert(isAbsolute(filePath), "HUMAN_IMITATION_MODEL_ABSOLUTE_PATH_REQUIRED");
    const file = await open(filePath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    let bytes: Buffer;
    try {
        const stat = await file.stat();
        assert(stat.isFile() && stat.size === MODEL_BYTES, "HUMAN_IMITATION_MODEL_SIZE_MISMATCH");
        bytes = Buffer.alloc(MODEL_BYTES + 1);
        let length = 0;
        while (length < bytes.length) {
            const read = await file.read(bytes, length, bytes.length - length, length);
            if (read.bytesRead === 0) break;
            length += read.bytesRead;
        }
        assert(length === MODEL_BYTES, "HUMAN_IMITATION_MODEL_SIZE_MISMATCH");
    } finally {
        await file.close();
    }
    return createModel(bytes.subarray(0, MODEL_BYTES));
}
