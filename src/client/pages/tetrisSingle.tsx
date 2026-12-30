import { BrandLogo } from "../game/ui/brandLogo.tsx";
import { TouchControls, useTouchMode } from "../game/ui/touchControls.tsx";
import type { InputController } from "../game/runtime/input.ts";
import { StrictMode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { PiecePreview } from "../game/ui/piecePreview.tsx";
import { levelForLines } from "../game/runtime/level.ts";
import { readBestScore, saveBestScore } from "../game/entry/bestScore.ts";
import { applySavedTheme, toggleTheme } from "../game/entry/theme";
import { attachKeyboardInput, createInputController } from "../game/runtime/input.ts";
import { initGameSound, tryPlayMusic } from "../game/runtime/sound.ts";
import { createTetrisRuntime } from "../game/runtime/tetris.ts";
import type { TetrisRuntime } from "../game/runtime/tetris.ts";
import type { RuntimeDisplayHandle, RuntimeDisplaySnapshot } from "../game/runtime/displayBridge.ts";

// =============================
// 싱글 플레이 React shell
// React는 페이지 수명주기와 HUD만 소유하고, board 규칙·입력 queue·Canvas drawing은 Tetris runtime이 소유한다.
// runtime 표시 snapshot → useSyncExternalStore → 기존 HTML 위치의 portal 순서로 HUD가 갱신된다.
// =============================

/**
 * runtime 외부 store를 구독해 점수, 레벨, next, hold, 일시정지·game-over UI를 갱신한다.
 * portal은 React 상태 관리를 유지하면서 기존 HTML layout의 각 자리에 결과를 그리기 위해 사용한다.
 * board 이동처럼 HUD 값이 그대로인 변경은 display bridge가 알리지 않으므로 불필요하게 다시 렌더하지 않는다.
 */
function SingleHud({
    handle,
    scoreRoot,
    statsRoot,
    nextRoot,
    holdRoot,
    overlayRoot,
    onRestart,
    onTogglePause,
}: {
    handle: Pick<RuntimeDisplayHandle, "getDisplaySnapshot" | "subscribeDisplay">;
    scoreRoot: HTMLElement;
    statsRoot: HTMLElement;
    nextRoot: HTMLElement;
    holdRoot: HTMLElement;
    overlayRoot: HTMLElement;
    onRestart: () => void;
    onTogglePause: () => void;
}) {
    const snapshot: RuntimeDisplaySnapshot = useSyncExternalStore(
        handle.subscribeDisplay,
        handle.getDisplaySnapshot,
    );
    // 이번 게임을 시작하기 전의 최고 점수다. 경기 중 넘어서면 화면과 저장소만 새 점수를 따른다.
    const [previousBest, setPreviousBest] = useState(readBestScore);
    const isNewBest = snapshot.score > previousBest;
    useEffect(() => {
        if (isNewBest) saveBestScore(snapshot.score);
    }, [isNewBest, snapshot.score]);
    const restart = () => {
        setPreviousBest(Math.max(previousBest, snapshot.score));
        onRestart();
    };
    const level = levelForLines(snapshot.lines);
    const gameOver = snapshot.phase === "gameOver";

    return (
        <>
            {createPortal(String(snapshot.score), scoreRoot, "score")}
            {createPortal(
                <>
                    <dl>
                        <div><dt>레벨</dt><dd data-stat="level">{level}</dd></div>
                        <div><dt>줄</dt><dd data-stat="lines">{snapshot.lines}</dd></div>
                        <div><dt>최고</dt><dd data-stat="best">{Math.max(previousBest, snapshot.score)}</dd></div>
                    </dl>
                    <button className="pause-toggle" type="button" disabled={gameOver} onClick={event => {
                        // 버튼에 초점이 남으면 이어서 누른 Space가 하드 드롭 대신 버튼을 누른다.
                        event.currentTarget.blur();
                        onTogglePause();
                    }}>
                        {snapshot.paused ? "계속하기" : "일시정지"}
                    </button>
                </>,
                statsRoot,
                "stats",
            )}
            {createPortal(
                snapshot.nextPieceTypes.map((pieceType, index) => (
                    <div className="next-slot" key={index}>
                        <PiecePreview pieceType={pieceType} shapeOnly />
                    </div>
                )),
                nextRoot,
                "next",
            )}
            {createPortal(
                <PiecePreview pieceType={snapshot.holdPieceType} />,
                holdRoot,
                "hold",
            )}
            {createPortal(
                <div
                    className={`game-text${snapshot.paused ? " is-paused" : ""}`}
                    style={{ display: gameOver || snapshot.paused ? "flex" : "none" }}
                >
                    <span>{snapshot.paused ? "일시정지" : "게임 종료"}</span>
                    {gameOver && (
                        <p className="single-result">
                            레벨 {level} · {snapshot.lines}줄 · {snapshot.score}점
                            {isNewBest && previousBest > 0 && <strong>새 최고 점수!</strong>}
                        </p>
                    )}
                    {snapshot.paused && <button type="button" onClick={onTogglePause}>계속하기</button>}
                    <button type="button" onClick={restart}>다시 시작</button>
                </div>,
                overlayRoot,
                "overlay",
            )}
        </>
    );
}

function isStopped(game: TetrisRuntime): boolean {
    const { phase, paused } = game.getDisplaySnapshot();
    return paused || phase === "gameOver";
}

function togglePause(game: TetrisRuntime): void {
    if (game.getDisplaySnapshot().paused) game.resume();
    else game.pause();
}

/**
 * 한 페이지에 Tetris runtime 하나를 만들고 React mount/unmount와 수명을 맞춘다.
 * - Canvas ref가 준비된 effect 안에서 runtime, sound, keyboard를 차례로 연결한다.
 * - runtime이 gameplay와 Canvas를 소유하고 React state에는 HUD 구독 handle만 둔다.
 * - cleanup은 StrictMode 재실행, 일반 unmount, pagehide 어느 경로에서도 한 번만 실제 자원을 해제한다.
 */
function SingleGamePage() {
    const boardCanvasRef = useRef<HTMLCanvasElement>(null);
    const scoreRootRef = useRef<HTMLSpanElement>(null);
    const nextRootRef = useRef<HTMLDivElement>(null);
    const holdRootRef = useRef<HTMLDivElement>(null);
    const statsRootRef = useRef<HTMLElement>(null);
    const overlayRootRef = useRef<HTMLDivElement>(null);
    const { touch, mode, picker, layout } = useTouchMode();
    const soundToggleRef = useRef<HTMLButtonElement>(null);
    const themeToggleRef = useRef<HTMLButtonElement>(null);
    const runtimeRef = useRef<TetrisRuntime | null>(null);
    const [inputController, setInputController] = useState<InputController | null>(null);
    const [displayHandle, setDisplayHandle] = useState<TetrisRuntime | null>(null);

    useEffect(() => {
        const boardCanvasEl = boardCanvasRef.current;
        if (!boardCanvasEl) return;

        applySavedTheme(themeToggleRef.current);
        const game = createTetrisRuntime({ boardCanvasEl });
        const cleanupSound = initGameSound(soundToggleRef.current);
        const controller = createInputController({ enqueueAction: game.enqueueInput, onUserInteract: tryPlayMusic,
            isActive: () => !isStopped(game) });
        const detachDisplay = game.subscribeDisplay(() => { if (isStopped(game)) controller.reset(); });
        setInputController(controller);
        game.runtime.detachKeyboard = attachKeyboardInput({
            controller,
            enqueueAction: game.enqueueInput,
            onUserInteract: tryPlayMusic,
        });
        runtimeRef.current = game;
        game.init();
        setDisplayHandle(game);

        let disposed = false;
        const dispose = () => {
            if (disposed) return;
            disposed = true;
            cleanupSound?.();
            detachDisplay();
            game.destroy();
            setInputController(null);
            if (runtimeRef.current === game) runtimeRef.current = null;
            setDisplayHandle(current => current === game ? null : current);
        };
        const onPauseKey = (event: KeyboardEvent) => {
            if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
            if (event.code === "KeyP" || event.key === "Escape") togglePause(game);
        };
        // 다른 탭이나 앱으로 이동한 동안 조각이 쌓이지 않도록 자동으로 멈춘다.
        const onVisibilityChange = () => { if (document.hidden) game.pause(); };
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted) window.location.reload();
        };
        window.addEventListener("pagehide", dispose, { once: true });
        window.addEventListener("pageshow", onPageShow);
        document.addEventListener("keydown", onPauseKey);
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            document.removeEventListener("keydown", onPauseKey);
            document.removeEventListener("visibilitychange", onVisibilityChange);
            window.removeEventListener("pagehide", dispose);
            window.removeEventListener("pageshow", onPageShow);
            dispose();
        };
    }, []);

    // 아래 handler는 외부 runtime API만 호출하며 React가 gameState를 따로 복제하지 않는다.
    const restart = () => { inputController?.reset(); runtimeRef.current?.init(); };
    const toggleGameTheme = () => {
        toggleTheme(themeToggleRef.current);
        runtimeRef.current?.render();
    };
    const hudRoots = displayHandle
        && scoreRootRef.current
        && statsRootRef.current
        && nextRootRef.current
        && holdRootRef.current
        && overlayRootRef.current;

    return (
        <div className="single-wrapper">
            <header className="single-header page-header">
                <h1 className="page-title"><BrandLogo context="싱글 플레이" /></h1>
                <div className="scoreboard">
                    <span className="score-label">Score</span>
                    <span ref={scoreRootRef} className="score" />
                </div>
                <div className="header-actions">
                    {picker}
                    <button ref={soundToggleRef} id="soundToggle" className="sound-toggle"
                        type="button" aria-pressed="false">사운드 켜기</button>
                    <button ref={themeToggleRef} id="themeToggle" className="sound-toggle"
                        type="button" aria-pressed="false" onClick={toggleGameTheme}>다크 모드</button>
                    <a className="home-btn" href="./index.html">홈으로</a>
                </div>
            </header>

            <main className="single-layout">
                <aside className="next-strip" aria-label="다음 조각">
                    <h2>NEXT</h2>
                    <div ref={nextRootRef} className="next-preview" />
                </aside>

                <section className="playfield">
                    <div ref={overlayRootRef} />
                    <div className="playground">
                        <canvas ref={boardCanvasRef} id="tetrisBoardCanvas" width="300" height="720" />
                    </div>
                </section>

                <aside className="panel single-hold">
                    <h2>Hold</h2>
                    <div ref={holdRootRef} className="hold-preview" />
                    <details className="controls-details">
                        <summary onKeyDown={event => {
                            if (event.key === " ") event.stopPropagation();
                        }}>조작법</summary>
                        <ul className="controls-list">
                            <li><kbd>←</kbd><span>왼쪽 이동</span></li>
                            <li><kbd>→</kbd><span>오른쪽 이동</span></li>
                            <li><kbd>↑ / X</kbd><span>시계 회전</span></li>
                            <li><kbd>Z</kbd><span>반시계 회전</span></li>
                            <li><kbd>↓</kbd><span>소프트 드롭</span></li>
                            <li><kbd>Space</kbd><span>하드 드롭</span></li>
                            <li><kbd>C</kbd><span>홀드 / 교체</span></li>
                            <li><kbd>P / Esc</kbd><span>일시정지</span></li>
                        </ul>
                    </details>
                </aside>
                <section ref={statsRootRef} className="single-stats" aria-label="기록" />
            </main>

            {touch && displayHandle && boardCanvasRef.current &&
                <TouchControls key={layout} mode={mode} controller={inputController}
                    display={displayHandle} board={boardCanvasRef.current} />}
            {hudRoots && (
                <SingleHud
                    handle={displayHandle}
                    scoreRoot={scoreRootRef.current!}
                    nextRoot={nextRootRef.current!}
                    holdRoot={holdRootRef.current!}
                    statsRoot={statsRootRef.current!}
                    overlayRoot={overlayRootRef.current!}
                    onRestart={restart}
                    onTogglePause={() => togglePause(displayHandle)}
                />
            )}
        </div>
    );
}

const root = document.getElementById("singleRoot");
if (!root) throw new Error("Missing #singleRoot");
createRoot(root).render(<StrictMode><SingleGamePage /></StrictMode>);
