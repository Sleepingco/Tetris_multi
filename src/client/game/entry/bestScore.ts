const BEST_SCORE_KEY = "tetris:singleBestScore";

/** 이 브라우저에 저장한 싱글 최고 점수다. 값이 없거나 손상됐으면 0으로 시작한다. */
export function readBestScore(): number {
    try {
        const saved = Number(localStorage.getItem(BEST_SCORE_KEY));
        return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
    } catch {
        return 0;
    }
}

export function saveBestScore(score: number): void {
    try {
        localStorage.setItem(BEST_SCORE_KEY, String(score));
    } catch {
        // 저장소가 막힌 환경에서는 현재 페이지에서만 최고 점수를 보여 준다.
    }
}
