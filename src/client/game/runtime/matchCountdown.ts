// =============================
// 경기 시작 카운트다운
// 서버 시각의 차이만 사용해 브라우저 시계가 틀려도 양쪽이 같은 순간에 시작하도록 한다.
// =============================

/**
 * 서버가 정한 시작 시각까지 남은 초를 알리고 0이 되면 한 번 시작을 알린다.
 *
 * @param onWaiting 상대가 아직 참가하지 않아 시작 시각이 정해지지 않았을 때
 * @param onTick 남은 초를 표시할 때
 * @param onStart 카운트다운이 끝났을 때
 */
export function createMatchCountdown({ onWaiting, onTick, onStart }: {
    onWaiting: () => void;
    onTick: (seconds: number) => void;
    onStart: () => void;
}) {
    let timer: number | null = null;
    let currentStartsAt: number | null | undefined;

    function clearTimer(): void {
        if (timer !== null) window.clearInterval(timer);
        timer = null;
    }

    /** 같은 시작 시각이 다시 오면 무시한다. null은 상대 참가 대기, undefined는 즉시 시작이다. */
    function show(startsAt: number | null | undefined, serverNow: number): void {
        if (startsAt !== undefined && currentStartsAt === startsAt) return;
        clearTimer();
        currentStartsAt = startsAt;
        if (startsAt === null) {
            onWaiting();
            return;
        }
        const deadline = performance.now() + Math.max(0, (startsAt ?? serverNow) - serverNow);
        const update = () => {
            const seconds = Math.ceil((deadline - performance.now()) / 1000);
            if (seconds <= 0) {
                clearTimer();
                onStart();
                return;
            }
            onTick(seconds);
        };
        update();
        if (deadline > performance.now()) timer = window.setInterval(update, 100);
    }

    function stop(): void {
        clearTimer();
        currentStartsAt = undefined;
    }

    return { show, stop };
}
