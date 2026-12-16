import { normalizePlacement } from "../../client/game/ai/heuristic/placementGenerator.js";
import { BOARD_COLS, BOARD_ROWS } from "../../client/game/state/config.js";
import type { PlaceablePieceState } from "../../client/game/core/piece.js";
import type { HumanImitationGoal } from "./humanImitationModel.js";

/** Use a single physical key for ranking, dispatch checks and recovery paths. */
export function physicalGoal(piece: PlaceablePieceState, useHold: boolean): HumanImitationGoal | null {
    const placement = normalizePlacement(piece);
    if (!placement || placement.cells.some(({row, col}) => row < 0 || row >= BOARD_ROWS || col < 0 || col >= BOARD_COLS)) return null;
    const positions = placement.cells.map(({row, col}) => row * BOARD_COLS + col).sort((a, b) => a - b);
    const cells = positions.map(pos => `${Math.floor(pos / BOARD_COLS)}:${pos % BOARD_COLS}`).join(";");
    return {key: `${Number(useHold)}|${piece.pieceType}|${cells}`, useHold, pieceType: piece.pieceType, positions};
}
