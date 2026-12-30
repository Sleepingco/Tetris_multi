import { useTouchMode } from "../game/ui/touchControls.tsx";
import { BrandLogo } from "../game/ui/brandLogo.tsx";
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { applySavedTheme, toggleTheme } from "../game/entry/theme";
import { initLobbySound } from "../game/runtime/sound.ts";

// =============================
// 시작 페이지 React shell
// 모드별 진입, 멀티 nickname, theme/sound 수명주기만 소유하며 게임 규칙은 실행하지 않는다.
// 멀티 lobby가 읽을 nickname은 이동 직전에 sessionStorage에 저장한다.
// =============================

/** nickname을 비워 둔 사용자가 멀티 lobby에 들어갈 때 사용할 짧은 임시 이름을 만든다. */
function createGuestNickname(): string {
    return `Guest${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * 시작 페이지 UI와 브라우저 부수효과의 수명주기를 연결한다.
 * - mount 시 저장 theme과 lobby BGM을 적용한다.
 * - unmount/pagehide 시 sound listener를 한 번만 정리한다.
 * - bfcache에서 돌아오면 오래된 effect 상태를 재사용하지 않도록 페이지를 새로 읽는다.
 */
function IndexPage() {
    const { touch, picker } = useTouchMode();
    const [nickname, setNickname] = useState("");
    const themeToggleRef = useRef<HTMLButtonElement>(null);
    const soundToggleRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        applySavedTheme(themeToggleRef.current);
        const cleanupSound = initLobbySound(soundToggleRef.current);
        let disposed = false;
        const dispose = () => {
            if (disposed) return;
            disposed = true;
            cleanupSound?.();
        };
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted) window.location.reload();
        };
        window.addEventListener("pagehide", dispose, { once: true });
        window.addEventListener("pageshow", onPageShow);
        return () => {
            window.removeEventListener("pagehide", dispose);
            window.removeEventListener("pageshow", onPageShow);
            dispose();
        };
    }, []);

    // 아래 navigation handler는 nickname 전달만 담당하고 실제 room/session 생성은 lobby가 소유한다.
    const enterMultiLobby = (event: React.SyntheticEvent) => {
        event.preventDefault();
        sessionStorage.setItem(
            "tetris:nickname",
            nickname.trim() || createGuestNickname(),
        );
        window.location.href = "./multiLobby.html";
    };
    const rememberTypedNickname = () => {
        const typedNickname = nickname.trim();
        if (typedNickname) sessionStorage.setItem("tetris:nickname", typedNickname);
    };
    return (
        <div className="container home-page">
            <header className="header page-header">
                <h1 className="brand"><BrandLogo /></h1>
                <nav className="nav">
                    {picker}
                    <button ref={soundToggleRef} id="soundToggle" type="button" className="btn ghost"
                        aria-pressed="false">사운드 켜기</button>
                    <button ref={themeToggleRef} id="themeToggle" type="button" className="btn ghost"
                        aria-pressed="false" onClick={() => toggleTheme(themeToggleRef.current)}>
                        다크 모드
                    </button>
                </nav>
            </header>

            <main className="main home-main">
                <section className="home-modes" aria-labelledby="homeTitle">
                    <div className="home-heading">
                        <p className="home-eyebrow">한 판의 몰입, 한 줄의 역전.</p>
                        <h2 id="homeTitle" className="hero-title">TETRA <span>ARENA</span></h2>
                        <p className="home-intro">혼자 연습하거나, 상대와 한 판.</p>
                    </div>
                    <a id="btnQuickAi" className="btn quick-ai" href="./multiLobby.html?play=ai"
                        onClick={rememberTypedNickname}>
                        <span className="quick-ai-text">
                            <strong>사람 모방 AI와 바로 대전</strong>
                            <small>사람의 플레이 기록으로 학습한 상대</small>
                        </span>
                        <span aria-hidden="true">↗</span>
                    </a>
                    <div className="mode-grid">
                        <article className="mode-option">
                            <div>
                                <span className="mode-caption">01 / SOLO</span>
                                <h3>싱글 플레이</h3>
                                <p>혼자 연습하기</p>
                            </div>
                            <a id="btnSingle" className="btn mode-button" href="./tetrisSingle.html">
                                바로 시작 <span aria-hidden="true">↗</span>
                            </a>
                        </article>

                        <article className="mode-option mode-option-multi">
                            <div>
                                <span className="mode-caption">02 / VERSUS</span>
                                <h3>멀티 플레이</h3>
                                <p>사람 또는 AI와 대전</p>
                            </div>
                            <form id="nicknameEntryForm" onSubmit={enterMultiLobby}>
                                <label htmlFor="nicknameInput">닉네임 <span>(선택)</span></label>
                                <input id="nicknameInput" className="input-box" type="text" maxLength={16}
                                    placeholder="비우면 Guest로 입장" autoComplete="nickname"
                                    value={nickname} onChange={event => setNickname(event.target.value)} />
                                <button type="submit" id="btnMulti" className="btn mode-button">
                                    로비 입장 <span aria-hidden="true">↗</span>
                                </button>
                            </form>
                        </article>
                    </div>
                    <p className="home-data-note">플레이 기록은 AI 학습에 사용될 수 있습니다.</p>
                </section>

                <section className="home-guide">
                    <details id="guide" className="guide-disclosure">
                        <summary>{touch ? "키보드 조작법 보기" : "조작법 보기"}</summary>
                        <ul>
                            <li><kbd>←</kbd><span>왼쪽 이동</span></li>
                            <li><kbd>→</kbd><span>오른쪽 이동</span></li>
                            <li><kbd>↑ / X</kbd><span>시계방향 회전</span></li>
                            <li><kbd>Z</kbd><span>반시계방향 회전</span></li>
                            <li><kbd>↓</kbd><span>한 칸 하강(소프트 드롭)</span></li>
                            <li><kbd>Space</kbd><span>하드 드롭</span></li>
                            <li><kbd>C</kbd><span>홀드 / 교체</span></li>
                        </ul>
                    </details>
                </section>
            </main>

            <footer className="footer">
                <span>© <span id="year">{new Date().getFullYear()}</span> Tetra Arena</span>
                <span className="dot">•</span>
                <a href="https://github.com/Sleepingco/Tetris_multi" target="_blank" rel="noreferrer">GitHub</a>
            </footer>
        </div>
    );
}

const root = document.getElementById("indexRoot");
if (!root) throw new Error("Missing #indexRoot");
createRoot(root).render(<StrictMode><IndexPage /></StrictMode>);
