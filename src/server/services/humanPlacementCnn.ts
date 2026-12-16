import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { endianness } from "node:os";
import { isAbsolute } from "node:path";
import { generateReachablePlacements } from "../../client/game/ai/heuristic/reachablePlacementPlanner.js";
import { simulatePlacement } from "../../client/game/ai/heuristic/simulatePlacement.js";
import { getBoardMetrics } from "../../client/game/core/boardMetrics.js";
import type { Board } from "../../client/game/core/board.js";
import type { PieceState } from "../../client/game/core/piece.js";
import { physicalGoal } from "./humanImitationGoal.js";
import type { HumanImitationContext, HumanImitationGoal } from "./humanImitationModel.js";

// P4 epoch 8. Two 5-value scaler buffers precede 37,585 little-endian FP32 parameters.
export const P4_SHA256 = "41c285b9bd1b224034e614e020e786f8d54730a02da44748e7e9b3b0dec94254";
const BYTES = 150_380;
const pieces = ["bar", "eleft", "eright", "ess", "square", "tree", "zee"];

export type PlacementRequest = {
    context: HumanImitationContext;
    active: PieceState;
    swapped: PieceState | null;
    held: boolean;
};

function loadWeights(path: string): Float32Array {
    assert(isAbsolute(path) && endianness() === "LE", "P4_UNSUPPORTED_SOURCE");
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const stat = fstatSync(fd);
        assert(stat.isFile() && stat.size === BYTES, "P4_SIZE");
        const bytes = Buffer.alloc(BYTES);
        let offset = 0;
        while (offset < BYTES) {
            const read = readSync(fd, bytes, offset, BYTES - offset, offset);
            assert(read > 0, "P4_TRUNCATED");
            offset += read;
        }
        assert(createHash("sha256").update(bytes).digest("hex") === P4_SHA256, "P4_DIGEST");
        return new Float32Array(bytes.buffer, bytes.byteOffset, BYTES / 4);
    } finally {
        closeSync(fd);
    }
}

function adjacent(board: Board): number {
    let pairs = 0;
    for (const row of board) {
        for (let i = 1; i < row.length; i++) if (row[i] !== null && row[i - 1] !== null) pairs++;
    }
    return pairs;
}

/** Synchronous, single-worker scorer. Reuse scratch space across candidates and requests. */
export function loadP4(path: string) {
    const weights = loadWeights(path);
    let offset = 0;
    function take(n: number) {
        const start = offset;
        offset += n;
        return weights.subarray(start, offset);
    }
    const center = take(5), spread = take(5);
    const full = take(16 * 1200), fullBias = take(16);
    const conv = take(48 * 75), convBias = take(48);
    const point = take(64 * 48), pointBias = take(64);
    const head = take(64 * 179), headBias = take(64);
    const out = take(64), bias = take(1)[0];
    assert(offset === weights.length, "P4_LAYOUT");

    const planes = new Uint8Array(1200);
    const occupied = new Uint16Array(1200);
    const patch = new Uint8Array(75);
    const first = new Float32Array(48);
    const features = new Float32Array(179);

    // The following 1x1 convolution only reads the four occupied candidate cells.
    // Gather their 5x5 receptive fields directly, with zero padding and channel-first layout.
    function local(pos: number) {
        const top = Math.floor(pos / 10) - 2;
        const left = pos % 10 - 2;
        let count = 0;
        for (let ch = 0; ch < 3; ch++) {
            for (let y = 0; y < 5; y++) {
                const row = top + y;
                if (row < 0 || row >= 40) continue;
                for (let x = 0; x < 5; x++) {
                    const col = left + x;
                    if (col >= 0 && col < 10 && planes[ch * 400 + row * 10 + col]) {
                        patch[count++] = ch * 25 + y * 5 + x;
                    }
                }
            }
        }
        for (let i = 0; i < 48; i++) {
            let v = convBias[i];
            for (let j = 0; j < count; j++) v += conv[i * 75 + patch[j]];
            first[i] = Math.max(0, v);
        }
        for (let i = 0; i < 64; i++) {
            let v = pointBias[i];
            for (let j = 0; j < 48; j++) v += point[i * 48 + j] * first[j];
            v = Math.max(0, Math.fround(v));
            features[16 + i] += v / 4;
            features[80 + i] = Math.max(features[80 + i], v);
        }
    }

    function score(goal: HumanImitationGoal, after: Board, deltas: number[]): number {
        planes.fill(0, 400, 800);
        for (const pos of goal.positions) planes[400 + pos] = 1;
        for (let row = 0; row < 40; row++) {
            for (let col = 0; col < 10; col++) planes[800 + 10 * row + col] = Number(after[row][col] !== null);
        }
        let count = 0;
        for (let i = 0; i < planes.length; i++) if (planes[i]) occupied[count++] = i;
        for (let i = 0; i < 16; i++) {
            let v = fullBias[i];
            for (let j = 0; j < count; j++) v += full[i * 1200 + occupied[j]];
            features[i] = Math.max(0, v);
        }
        features.fill(0, 16, 144);
        for (const pos of goal.positions) local(pos);
        features.fill(0, 166, 173);
        features[166 + pieces.indexOf(goal.pieceType)] = 1;
        features[173] = Number(goal.useHold);
        for (let i = 0; i < 5; i++) features[174 + i] = Math.fround(deltas[i] - center[i]) / spread[i];
        let result = bias;
        for (let i = 0; i < 64; i++) {
            let v = headBias[i];
            for (let j = 0; j < 179; j++) v += head[i * 179 + j] * features[j];
            result += Math.max(0, Math.fround(v)) * out[i];
        }
        assert(Number.isFinite(result), "P4_SCORE");
        return Math.fround(result);
    }

    /** Rank legal, non-lock-out placements using only the visible context and actual poses. */
    function rank({context, active, swapped, held}: PlacementRequest) {
        const {boardOccupancy40, currentPiece, heldPiece, nextPiece} = context;
        assert(boardOccupancy40.length === 40 && boardOccupancy40.every(row =>
            row.length === 10 && row.every(x => x === 0 || x === 1)), "P4_BOARD");
        assert(pieces.includes(currentPiece) && pieces.includes(nextPiece)
            && (heldPiece === null || pieces.includes(heldPiece)) && (!held || !swapped), "P4_CONTEXT");
        const board = boardOccupancy40.map((row, i) => {
            planes.set(row, i * 10);
            return row.map(cell => cell ? "bar" : null);
        });
        features.fill(0, 144, 166);
        features[144 + pieces.indexOf(currentPiece)] = 1;
        features[151 + (heldPiece === null ? 0 : 1 + pieces.indexOf(heldPiece))] = 1;
        features[159 + pieces.indexOf(nextPiece)] = 1;
        const before = getBoardMetrics(board);
        const horizontal = adjacent(board);
        const options = new Map<string, {goal: HumanImitationGoal; score: number}>();
        function collect(piece: PieceState, useHold: boolean) {
            for (const {placement} of generateReachablePlacements(board, piece)) {
                const goal = physicalGoal(placement, useHold);
                if (!goal || options.has(goal.key)) continue;
                const sim = simulatePlacement(board, placement);
                if (!sim || sim.gameOver) continue;
                const after = getBoardMetrics(sim.boardAfter);
                const deltas = [sim.linesCleared, after.holes - before.holes, after.maxHeight - before.maxHeight,
                    after.bumpiness - before.bumpiness, adjacent(sim.boardAfter) - horizontal];
                options.set(goal.key, {goal, score: score(goal, sim.boardAfter, deltas)});
                assert(options.size <= 800, "P4_LIMIT");
            }
        }
        collect(active, held);
        if (swapped) collect(swapped, true);
        const keys = [...options.keys()].sort();
        const scores = keys.map(key => options.get(key)!.score);
        const best = scores.reduce((j, x, i) => x > scores[j] ? i : j, 0);
        return {selected: options.get(keys[best])?.goal ?? null, keys, scores};
    }
    return rank;
}
