import { INITIAL_FALL_INTERVAL_MS } from "../state/config.ts";

// =============================
// 싱글 플레이 레벨
// 레벨은 누적 줄 수에서만 계산한다. 대전의 중력은 서버가 고정 간격으로 소유하므로 사용하지 않으며,
// 서버·AI 학습과 공유하는 core 규칙에 섞이지 않도록 runtime에 둔다.
// =============================
const LINES_PER_LEVEL = 10;
const SPEED_UP_RATIO = 0.85;
const MIN_FALL_INTERVAL_MS = 50;

export function levelForLines(lines: number): number {
    return Math.floor(lines / LINES_PER_LEVEL) + 1;
}

/** 레벨마다 하강 간격을 15% 줄이고, 고정 유예 안에 조작할 수 있도록 최소 간격에서 멈춘다. */
export function fallIntervalForLevel(level: number): number {
    return Math.max(MIN_FALL_INTERVAL_MS, Math.round(INITIAL_FALL_INTERVAL_MS * SPEED_UP_RATIO ** (level - 1)));
}
