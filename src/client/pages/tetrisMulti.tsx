import { BrandLogo } from "../game/ui/brandLogo.tsx";
import { TouchControls, useTouchMode } from "../game/ui/touchControls.tsx";
import type { InputController } from "../game/runtime/input.ts";
import {
    StrictMode,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
    type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import type { ServerToClientParsedPayload } from "../../shared/socketContractTypes";
import { roomPublicSchema } from "../../shared/socketContracts.mjs";
import { startMultiplayerGame } from "../game/entry/multiplayerGameSession.ts";
import type { CombatPresentation, MultiplayerGameSession } from "../game/entry/multiplayerGameSession.ts";
import { applySavedTheme, toggleTheme } from "../game/entry/theme";
import type {
    RuntimeDisplayHandle,
    RuntimeDisplaySnapshot,
} from "../game/runtime/displayBridge.ts";
import { createCombatEffects, type CombatNotice } from "../game/render/combatEffects.ts";
import { createMatchCountdown } from "../game/runtime/matchCountdown.ts";
import { initGameSound, tryPlayMusic } from "../game/runtime/sound.ts";
import { MatchSummaryTable, RematchControl, type MatchSummary, type RematchState } from "../game/ui/matchResult.tsx";
import { PiecePreview } from "../game/ui/piecePreview.tsx";
import { onPlacementDecisionLogResult } from "../net/logClient.ts";
import {
    getPlayerSession,
    leaveGame,
    onGameJoinResult,
    onGameLeaveResult,
    onGameCountdown,
    onGameOpponentLeft,
    onMatchFinish,
    onPveAiPolicy,
    onRematchUpdated,
    onRoomResult,
    onRoomUpdated,
    onSessionDisconnected,
    onSessionError,
    onSessionReady,
    requestJoinGameRoom,
    requestLeaveRoom,
    requestRematch,
} from "../net/roomClient.ts";
import type {
    PlayerSession,
    SessionDisconnect,
    SessionError,
} from "../net/roomClient.ts";

import { aiPolicyBadge, pendingAiBadge, type Badge } from "./aiPolicyBadge.ts";

/**
 * multiplayer game의 React page shell이다.
 *
 * React는 player 이름, badge, overlay와 HUD mount 위치를 관리한다. 실제 board, 입력,
 * gravity와 snapshot 보정은 startMultiplayerGame이 만든 Canvas runtime이 소유한다.
 * 따라서 React state를 gameplay의 두 번째 원천으로 사용하지 않는다.
 *
 * 페이지 시작 흐름:
 * 저장된 공개 room 확인 → session:ready → game:join
 * → 최신 authoritative match 수신 → 두 Canvas runtime 생성 → HUD 구독
 */
type PublicRoom = ServerToClientParsedPayload<"room:updated">;
type SessionReady = PlayerSession;
type GameJoinResult = ServerToClientParsedPayload<"game:join:result">;
type PveAiPolicy = ServerToClientParsedPayload<"pve:ai-policy">;
type MatchFinish = ServerToClientParsedPayload<"match:finish">;
type OpponentLeft = ServerToClientParsedPayload<"game:opponent-left">;
type PlacementLogResult = ServerToClientParsedPayload<"game:log:result">;
type Disposer = () => void;
type PlayerNumber = 1 | 2;
type DisplayHandle = Pick<RuntimeDisplayHandle, "getDisplaySnapshot" | "subscribeDisplay">;
type DisplayHandles = {
    player1: DisplayHandle;
    player2: DisplayHandle;
};
type Overlay = { text: string; showLobby: boolean; showRetry?: boolean } | null;
type PageInfo = {
    roomId: string | null;
    player1Name: string;
    player2Name: string;
    player1Badge: Badge;
    player2Badge: Badge;
    mine: PlayerNumber | null;
};

const EMPTY_PAGE_INFO: PageInfo = {
    roomId: null,
    player1Name: "Player 1",
    player2Name: "Player 2",
    player1Badge: { text: "-" },
    player2Badge: { text: "-" },
    mine: null,
};
const INITIAL_REMATCH: RematchState = { requested: false, opponent: "undecided", message: null };
const WAITING_OVERLAYS: [Overlay, Overlay] = [
    { text: "대기중", showLobby: false },
    { text: "대기중", showLobby: false },
];

function createDisplayHandle(game: DisplayHandle): DisplayHandle {
    return {
        getDisplaySnapshot: () => game.getDisplaySnapshot(),
        subscribeDisplay: callback => game.subscribeDisplay(callback),
    };
}

function clearRoomSession() {
    sessionStorage.removeItem("tetris:roomId");
    sessionStorage.removeItem("room");
}

/**
 * 로비가 남긴 공개 room DTO를 game page routing 정보로 읽는다.
 *
 * Zod 검증에 실패하면 손상된 값을 제거한다. 성공하더라도 이 값만으로 게임을 시작하지
 * 않고, 현재 session으로 game:join을 보내 서버의 최신 membership과 match를 다시 받는다.
 *
 * @returns 검증된 공개 room 또는 사용할 수 없으면 null
 */
function readStoredRoom(): PublicRoom | null {
    const roomJson = sessionStorage.getItem("room");
    if (!roomJson) return null;

    try {
        const parsed = roomPublicSchema.safeParse(JSON.parse(roomJson));
        if (parsed.success) return parsed.data;
    } catch {
        // 아래에서 기존 room routing 값만 정리한다.
    }
    clearRoomSession();
    return null;
}

function storeRoom(room: PublicRoom) {
    sessionStorage.setItem("tetris:roomId", room.roomId);
    sessionStorage.setItem("room", JSON.stringify(room));
}


function IncomingMeter({ lines, playerNumber }: { lines: number; playerNumber: PlayerNumber }) {
    const filled = Math.min(lines, 20);
    return (
        <aside className={`incoming-rail${lines > 0 ? " is-danger" : ""}`}>
            <span className="incoming-rail-label" aria-hidden="true">대기<strong>{lines}</strong></span>
            <div className="incoming-meter" role="meter" aria-label={`플레이어 ${playerNumber} 대기 공격량`}
                aria-valuemin={0} aria-valuemax={20} aria-valuenow={filled}
                aria-valuetext={`${lines}줄 대기, 한 칸당 1줄, 표시 최대 20줄`}>
                {Array.from({ length: 20 }, (_, index) => (
                    <span className={`incoming-segment${index >= 20 - filled ? " is-filled" : ""}`}
                        aria-hidden="true" key={index} />
                ))}
            </div>
            {lines > 20 && <span className="incoming-overflow" aria-hidden="true">+{lines - 20}</span>}
        </aside>
    );
}

/**
 * Canvas runtime의 파생 display snapshot을 React HUD portal로 보여 준다.
 *
 * runtime 표시 값의 변경은 publish 알림을 통해 React에 전달된다. score와 next/hold를
 * React가 별도 gameplay state로 복사하지 않으므로 runtime이 계속 단일 원천으로 남는다.
 */
function PlayerHud({
    handle,
    playerNumber,
    statsRoot,
    holdRoot,
    nextRoot,
    incomingRoot,
}: {
    handle: DisplayHandle;
    playerNumber: PlayerNumber;
    statsRoot: HTMLDivElement;
    holdRoot: HTMLDivElement;
    nextRoot: HTMLDivElement;
    incomingRoot: HTMLDivElement;
}) {
    const snapshot: RuntimeDisplaySnapshot = useSyncExternalStore(
        handle.subscribeDisplay,
        handle.getDisplaySnapshot,
    );

    return (
        <>
            {createPortal(
                <>
                    <div className="stat">
                        <span className="label">Score</span>
                        <span className="score">{snapshot.score}</span>
                    </div>
                    <div className="stat">
                        <span className="label">Lines</span>
                        <span className="lines">{snapshot.lines}</span>
                    </div>
                    <div
                        className={`stat stat--incoming${snapshot.pendingGarbageLines > 0
                            ? " is-danger"
                            : ""}`}
                        aria-live="polite"
                        aria-atomic="true"
                    >
                        <span className="label">Incoming</span>
                        <span className="pending-garbage" data-player={playerNumber}>
                            {snapshot.pendingGarbageLines}
                        </span>
                    </div>
                </>,
                statsRoot,
                "stats",
            )}
            {createPortal(
                <IncomingMeter lines={snapshot.pendingGarbageLines} playerNumber={playerNumber} />,
                incomingRoot,
                "incoming",
            )}
            {createPortal(
                <PiecePreview pieceType={snapshot.holdPieceType} />,
                holdRoot,
                "hold",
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
        </>
    );
}

/** 상대 runtime의 표시 snapshot을 구독하며 별도의 경기 상태를 저장하지 않는다. */
function OpponentSummary({ handle, name, status, badge }: { handle: DisplayHandle; name: string; status?: string; badge: Badge }) {
    const snapshot = useSyncExternalStore(handle.subscribeDisplay, handle.getDisplaySnapshot);
    return <aside className="opponent-summary" aria-label="상대 요약">
        <strong>상대 · {name}</strong>
        <span data-opponent-stat="status" className="stack-risk" data-risk={snapshot.stackRisk}>
            {status || (snapshot.phase === "gameOver" ? "종료" : snapshot.stackRisk)}
        </span>
        {badge.title && <span className="mobile-fallback" role="status">{badge.text} · {badge.title}</span>}
        <div className="opponent-summary-stats">
            <span>점수 <b data-opponent-stat="score">{snapshot.score}</b></span>
            <span>줄 <b data-opponent-stat="lines">{snapshot.lines}</b></span>
        </div>
    </aside>;
}

function PlayerColumn({
    playerNumber,
    name,
    badge,
    isMine,
    handle,
    canvasRef,
    overlay,
    result,
    combatNotice,
    onReturnToLobby,
    onRetryJoin,
    retryPending,
}: {
    playerNumber: PlayerNumber;
    name: string;
    badge: Badge;
    isMine: boolean;
    handle: DisplayHandle | null;
    canvasRef: RefObject<HTMLCanvasElement | null>;
    overlay: Overlay;
    /** 경기가 끝난 내 보드에만 보여 줄 기록과 재대결 버튼이다. */
    result: ReactNode;
    combatNotice: CombatNotice | null;
    onReturnToLobby: () => void;
    onRetryJoin: () => void;
    retryPending: boolean;
}) {
    const statsRootRef = useRef<HTMLDivElement>(null);
    const holdRootRef = useRef<HTMLDivElement>(null);
    const nextRootRef = useRef<HTMLDivElement>(null);
    const incomingRootRef = useRef<HTMLDivElement>(null);
    const hudRoots = handle
        && statsRootRef.current
        && holdRootRef.current
        && nextRootRef.current
        && incomingRootRef.current;

    return (
        <section
            className={`player-column${isMine ? " is-mine" : ""}`}
            data-player={playerNumber}
        >
            <div className="player-header">
                <div className="player-id-wrap">
                    <div className="player-id" id={`player${playerNumber}Name`}>{name}</div>
                    <span
                        id={`player${playerNumber}RoleBadge`}
                        title={badge.title}
                        aria-live={playerNumber === 2 ? "polite" : undefined}
                    >
                        {badge.text}
                        {badge.title && <span className="ai-fallback-reason">{badge.title}</span>}
                    </span>
                </div>
                <div className="player-stats" ref={statsRootRef}>
                    {!handle && (
                        <>
                            <div className="stat">
                                <span className="label">Score</span>
                                <span className="score">0</span>
                            </div>
                            <div className="stat">
                                <span className="label">Lines</span>
                                <span className="lines">0</span>
                            </div>
                            <div className="stat stat--incoming" aria-live="polite" aria-atomic="true">
                                <span className="label">Incoming</span>
                                <span className="pending-garbage" data-player={playerNumber}>0</span>
                            </div>
                        </>
                    )}
                </div>
            </div>

            <div className="combat-feedback" role="status" aria-live="polite" aria-atomic="true">
                {combatNotice && <span className={`combat-notice combat-notice--${combatNotice.kind}`}>
                    {combatNotice.text}
                </span>}
            </div>
            <div className="player-panels">
                <aside className="panel panel--left">
                    <div className="panel-section">
                        <h2>Hold</h2>
                        <div className="hold-preview" data-player={playerNumber} ref={holdRootRef} />
                    </div>
                    <section className="next-strip panel-section" aria-label="다음 조각">
                        <h2>NEXT</h2>
                        <div className="next-preview" data-player={playerNumber} ref={nextRootRef} />
                    </section>
                </aside>

                <div className="board-with-incoming">
                    <div className="incoming-root" ref={incomingRootRef}>
                        {!handle && <IncomingMeter lines={0} playerNumber={playerNumber} />}
                    </div>
                    <section className="playfield playfield--multi">
                        <div
                            className="game-text"
                            data-player={playerNumber}
                            style={{ display: overlay ? "flex" : "none" }}
                            aria-live={isMine ? "polite" : undefined}
                            aria-atomic={isMine ? true : undefined}
                        >
                            <span>{overlay?.text ?? ""}</span>
                            {overlay?.showLobby && result}
                            {overlay?.showLobby && (
                                <button className="match-lobby-btn" type="button" onClick={onReturnToLobby}>
                                    로비로
                                </button>
                            )}
                            {isMine && overlay?.showRetry && (
                                <button className="match-lobby-btn" type="button" disabled={retryPending} onClick={onRetryJoin}>
                                    {retryPending ? "참가 요청 중" : "참가 다시 시도"}
                                </button>
                            )}
                        </div>
                        <div className="playground" data-player={playerNumber}>
                            <canvas
                                ref={canvasRef}
                                className="tetrisBoardCanvas"
                                width="300"
                                height="720"
                            />
                        </div>
                    </section>
                </div>
            </div>

            {hudRoots && (
                <PlayerHud
                    handle={handle}
                    playerNumber={playerNumber}
                    statsRoot={statsRootRef.current!}
                    holdRoot={holdRootRef.current!}
                    nextRoot={nextRootRef.current!}
                    incomingRoot={incomingRootRef.current!}
                />
            )}
        </section>
    );
}

/**
 * 저장 room 검증, session 재연결, game join과 multiplayer runtime 생명주기를 조율한다.
 *
 * 이 컴포넌트의 boolean flag는 같은 effect 안에서 중복 join과 늦은 event를 막기 위한
 * 생명주기 상태다. board나 승패를 직접 판정하지 않으며 서버 event를 화면 상태로 옮긴다.
 */
function MultiplayerGamePage() {
    const player1CanvasRef = useRef<HTMLCanvasElement>(null);
    const player2CanvasRef = useRef<HTMLCanvasElement>(null);
    const { touch, mode, picker, layout } = useTouchMode();
    const soundToggleRef = useRef<HTMLButtonElement>(null);
    const themeToggleRef = useRef<HTMLButtonElement>(null);
    const homeButtonRef = useRef<HTMLAnchorElement>(null);
    const combatLayerRef = useRef<HTMLDivElement>(null);
    const [pageInfo, setPageInfo] = useState<PageInfo>(EMPTY_PAGE_INFO);
    const [inputController, setInputController] = useState<InputController | null>(null);
    const [displayHandles, setDisplayHandles] = useState<DisplayHandles | null>(null);
    const [overlays, setOverlays] = useState<[Overlay, Overlay]>(WAITING_OVERLAYS);
    const [homeDisabled, setHomeDisabled] = useState(true);
    const [retryPending, setRetryPending] = useState(false);
    const [collectionFailureCount, setCollectionFailureCount] = useState(0);
    const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
    const [rematch, setRematch] = useState(INITIAL_REMATCH);
    const retryJoinRef = useRef<() => void>(() => {});
    const rematchRef = useRef<() => void>(() => {});
    const [combatNotices, setCombatNotices] = useState<[CombatNotice | null, CombatNotice | null]>([null, null]);

    // =============================
    // 멀티플레이 페이지 생명주기
    // session 인증과 game:join 성공 뒤 runtime을 만들고, disconnect/pagehide에서 모두 해제한다.
    // =============================

    useEffect(() => {
        const player1Canvas = player1CanvasRef.current;
        const player2Canvas = player2CanvasRef.current;
        const soundToggle = soundToggleRef.current;
        const themeToggle = themeToggleRef.current;
        const homeButton = homeButtonRef.current;
        if (!player1Canvas || !player2Canvas) return;

        applySavedTheme(themeToggle);
        // 저장 room은 이동을 위한 힌트다. 아래 game:join 응답이 실제 match 시작 기준이다.
        const room = readStoredRoom();
        const playerId = getPlayerSession()?.playerId ?? null;
        if (
            !room
            || !playerId
            || !room.players.some(player => player.playerId === playerId)
        ) {
            clearRoomSession();
            window.location.replace("./multiLobby.html");
            return;
        }

        const roomId = room.roomId;
        const hostPlayer = room.players.find(player => player.playerId === room.hostPlayerId);
        const guestPlayer = room.players.find(player => player.playerId !== room.hostPlayerId);
        const myRole = playerId === room.hostPlayerId ? "host" : "guest";
        const isPveMode = room.mode === "pve";
        if (!hostPlayer || !guestPlayer) {
            clearRoomSession();
            window.location.replace("./multiLobby.html");
            return;
        }

        const initialPlayer2Badge = myRole === "guest"
            ? { text: "내 보드" }
            : isPveMode ? pendingAiBadge(room.aiPolicy) : { text: "상대 보드" };
        setPageInfo({
            roomId,
            player1Name: hostPlayer.nickname || "Host",
            player2Name: guestPlayer.nickname || "Guest",
            player1Badge: { text: myRole === "host" ? "내 보드" : "상대 보드" },
            player2Badge: initialPlayer2Badge,
            mine: myRole === "host" ? 1 : 2,
        });

        let disposed = false;
        let terminal = false;
        let matchFinished = false;
        let joinPending = false;
        let isSessionReady = false;
        let leavePending = false;
        let rematchRequested = false;
        let activeGameSession: MultiplayerGameSession | null = null;
        let navigationTimer: number | null = null;
        let activeMatchId: string | null = null;
        const disposers: Disposer[] = [];
        const cleanupSound = initGameSound(soundToggle);

        const combatEffects = createCombatEffects({
            canvases: [player1Canvas, player2Canvas],
            getLayer: () => combatLayerRef.current,
            setNotice: (index, notice) => setCombatNotices(current => (
                index === 0 ? [notice, current[1]] : [current[0], notice]
            )),
        });
        disposers.push(combatEffects.destroy);

        function showCombatEffect({ playerId: actorId, effect }: CombatPresentation): void {
            if (disposed || terminal || matchFinished) return;
            combatEffects.show(actorId === hostPlayer!.playerId ? 0 : 1, effect, actorId === playerId);
        }

        const updatePveAiPolicyBadge = (policy: PveAiPolicy) => {
            if (!isPveMode || policy.roomId !== roomId || policy.playerId !== guestPlayer.playerId) return;
            if (policy.fallbackReason) console.warn("AI policy fallback:", policy.fallbackReason);
            setPageInfo(current => ({ ...current, player2Badge: aiPolicyBadge(policy) }));
        };

        const setBothOverlays = (text: string, showRetry = false) => {
            const overlay = { text, showLobby: false, showRetry };
            setOverlays([overlay, overlay]);
        };
        const countdown = createMatchCountdown({
            onWaiting: () => setBothOverlays("상대 참가 대기 중"),
            onTick: seconds => setBothOverlays(String(seconds)),
            onStart: () => {
                activeGameSession?.start();
                setOverlays([null, null]);
            },
        });

        const destroyGameSession = () => {
            countdown.stop();
            activeMatchId = null;
            combatEffects.clear();
            activeGameSession?.destroy();
            activeGameSession = null;
            setInputController(null);
        };

        function requestGameJoin(): void {
            if (!roomId || !playerId || disposed || terminal || matchFinished || joinPending || activeGameSession || !isSessionReady) return;
            joinPending = requestJoinGameRoom(roomId, playerId);
            setRetryPending(joinPending);
        }
        retryJoinRef.current = requestGameJoin;

        // =============================
        // 재대결
        // 모든 참가자가 동의하면 서버가 같은 방에 새 경기를 만들고, 이 페이지는 새로 불러와 참가한다.
        // =============================
        function sendRematchRequest(): void {
            if (disposed || !matchFinished) return;
            rematchRequested = requestRematch(roomId);
            setRematch(current => ({
                ...current,
                requested: rematchRequested,
                message: rematchRequested ? null : "연결이 끊겼습니다. 잠시 후 다시 시도해 주세요.",
            }));
        }
        rematchRef.current = sendRematchRequest;

        function joinNextMatch(): void {
            disposePageEffects();
            window.location.reload();
        }

        function handleRematchResult(result: ServerToClientParsedPayload<"room:result">): void {
            if (disposed || result.ok) return;
            if (result.reason === "GAME_ALREADY_STARTED") {
                joinNextMatch();
                return;
            }
            rematchRequested = false;
            setRematch(current => ({
                requested: false,
                opponent: result.reason === "OPPONENT_IN_LOBBY" ? "lobby"
                    : result.reason === "GAME_NOT_FINISHED" ? "left" : current.opponent,
                message: result.reason === "RATE_LIMITED"
                    ? "요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요." : null,
            }));
        }
        const disposePageEffects = () => {
            // listener → DOM event → sound → runtime 순서로 이 page가 만든 부수효과를 정리한다.
            if (disposed) return;
            disposed = true;
            retryJoinRef.current = () => {};
            rematchRef.current = () => {};
            joinPending = false;
            if (navigationTimer !== null) window.clearTimeout(navigationTimer);
            navigationTimer = null;
            disposers.splice(0).forEach(dispose => dispose());
            themeToggle?.removeEventListener("click", handleThemeToggle);
            homeButton?.removeEventListener("click", handleHomeClick);
            cleanupSound?.();
            destroyGameSession();
        };
        const redirectToLobby = () => {
            disposePageEffects();
            clearRoomSession();
            window.location.replace("./multiLobby.html");
        };

        function handleThemeToggle() {
            toggleTheme(themeToggle);
        }
        function handleHomeClick(event: MouseEvent) {
            event.preventDefault();
            if (disposed || !isSessionReady || leavePending) return;
            leavePending = matchFinished
                ? requestLeaveRoom(roomId, playerId)
                : leaveGame(roomId, playerId);
            setHomeDisabled(leavePending);
        }
        function handleLeaveResult(result: ServerToClientParsedPayload<"game:leave:result">): void {
            if (disposed || !leavePending) return;
            leavePending = false;
            if (!result.ok) {
                setHomeDisabled(false);
                setBothOverlays(result.reason === "RATE_LIMITED"
                    ? "퇴장 요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요."
                    : "퇴장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
                return;
            }
            terminal = true;
            joinPending = false;
            isSessionReady = false;
            destroyGameSession();
            clearRoomSession();
            navigationTimer = window.setTimeout(() => {
                window.location.replace("./index.html");
            }, 50);
        }
        themeToggle?.addEventListener("click", handleThemeToggle);
        homeButton?.addEventListener("click", handleHomeClick);
        disposers.push(onGameLeaveResult(handleLeaveResult));
        disposers.push(onRoomResult((result, type) => {
            if (type === "leave") handleLeaveResult(result);
            else if (type === "rematch") handleRematchResult(result);
        }));
        disposers.push(onRematchUpdated(({ roomId: updatedRoomId, readyPlayerIds, lobbyPlayerIds }) => {
            if (disposed || !matchFinished || updatedRoomId !== roomId) return;
            const isOpponent = (id: string) => id !== playerId;
            setRematch(current => ({
                ...current,
                opponent: lobbyPlayerIds.some(isOpponent) ? "lobby"
                    : readyPlayerIds.some(isOpponent) ? "ready" : "undecided",
            }));
        }));
        disposers.push(onRoomUpdated(updatedRoom => {
            if (disposed || !matchFinished || updatedRoom.roomId !== roomId) return;
            storeRoom(updatedRoom);
            if (updatedRoom.status === "playing") joinNextMatch();
            else if (updatedRoom.players.length < 2) setRematch({ requested: false, opponent: "left", message: null });
        }));

        disposers.push(onPlacementDecisionLogResult((result: PlacementLogResult) => {
            if (!result.ok) {
                reportCollectionFailure(result.reason ?? "LOG_SAVE_FAILED");
            }
        }));
        disposers.push(onGameJoinResult((result: GameJoinResult) => {
            // 저장값이 아니라 서버가 돌려준 최신 room/match가 두 runtime의 초기 상태다.
            if (disposed || !joinPending) return;
            joinPending = false;
            setRetryPending(false);
            if (!result.ok && result.reason === "RATE_LIMITED") {
                setBothOverlays("요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.", true);
                return;
            }
            if (!result.ok && result.reason === "GAME_NOT_PLAYING" && result.room) {
                storeRoom(result.room);
                disposePageEffects();
                window.location.replace("./multiLobby.html");
                return;
            }
            if (
                !result.ok
                || result.room?.roomId !== roomId
                || result.match?.roomId !== roomId
            ) {
                redirectToLobby();
                return;
            }

            storeRoom(result.room);
            if (isPveMode && result.match.aiPolicyRuntime) {
                updatePveAiPolicyBadge(result.match.aiPolicyRuntime);
            }
            const opponentPlayerId = myRole === "host"
                ? guestPlayer.playerId
                : hostPlayer.playerId;
            const session = startMultiplayerGame({
                roomId,
                playerId,
                opponentPlayerId,
                mode: isPveMode ? "pve" : "multi",
                match: result.match,
                myCanvas: myRole === "host" ? player1Canvas : player2Canvas,
                opponentCanvas: myRole === "host" ? player2Canvas : player1Canvas,
                onUserInteract: tryPlayMusic,
                onCombatEffect: showCombatEffect,
                onCollectionFailure: reportCollectionFailure,
                deferStart: true,
            });
            activeGameSession = session;
            setInputController(session.inputController);
            activeMatchId = result.match.gameId ?? null;
            setDisplayHandles(myRole === "host"
                ? {
                    player1: createDisplayHandle(session.myGame),
                    player2: createDisplayHandle(session.opponentGame),
                }
                : {
                    player1: createDisplayHandle(session.opponentGame),
                    player2: createDisplayHandle(session.myGame),
                });
            countdown.show(result.match.startsAt, result.serverNow ?? Date.now());
            setHomeDisabled(false);
        }));
        disposers.push(onGameCountdown(({ roomId: countdownRoomId, gameId, startsAt, serverNow }) => {
            if (disposed || !activeGameSession || countdownRoomId !== roomId || gameId !== activeMatchId) return;
            countdown.show(startsAt, serverNow);
        }));
        disposers.push(onPveAiPolicy(updatePveAiPolicyBadge));
        disposers.push(onMatchFinish((result: MatchFinish) => {
            if (disposed || matchFinished || result.room.roomId !== roomId) return;
            matchFinished = true;
            joinPending = false;
            destroyGameSession();
            storeRoom(result.room);
            setMatchSummary(result.summary);
            setOverlays([
                {
                    text: result.winnerPlayerId === hostPlayer.playerId ? "승리" : "패배",
                    showLobby: myRole === "host",
                },
                {
                    text: result.winnerPlayerId === guestPlayer.playerId ? "승리" : "패배",
                    showLobby: myRole === "guest",
                },
            ]);
        }));
        disposers.push(onGameOpponentLeft(({ room: updatedRoom }: OpponentLeft) => {
            if (disposed) return;
            joinPending = false;
            destroyGameSession();
            if (updatedRoom) storeRoom(updatedRoom);
            window.location.replace("./multiLobby.html");
        }));
        disposers.push(onSessionReady((session: SessionReady) => {
            if (disposed || terminal || joinPending || activeGameSession) return;
            if (session.playerId !== playerId) {
                redirectToLobby();
                return;
            }
            isSessionReady = true;
            setHomeDisabled(false);
            if (matchFinished) {
                // 연결이 끊긴 사이 시작했을 수 있으므로 이미 보낸 재대결 의사를 새 socket으로 다시 보낸다.
                if (rematchRequested) sendRematchRequest();
                return;
            }
            // reconnect 때도 새 socket을 room에 다시 join시키고 최신 match를 받는다.
            requestGameJoin();
        }));
        disposers.push(onSessionError(({ terminal: isTerminal }: SessionError) => {
            if (disposed || !isTerminal) return;
            terminal = true;
            joinPending = false;
            setRetryPending(false);
            isSessionReady = false;
            setHomeDisabled(true);
            destroyGameSession();
            redirectToLobby();
        }));
        disposers.push(onSessionDisconnected(({ terminal: isTerminal }: SessionDisconnect) => {
            if (disposed) return;
            terminal = isTerminal;
            joinPending = false;
            leavePending = false;
            setRetryPending(false);
            isSessionReady = false;
            setHomeDisabled(true);
            destroyGameSession();
            if (matchFinished) return;
            setBothOverlays(isTerminal
                ? "세션이 만료되었거나 다른 탭으로 이동했습니다. 새로고침해 주세요."
                : "재연결 중");
        }));

        const handlePageHide = () => disposePageEffects();
        const handlePageShow = (event: PageTransitionEvent) => {
            // BFCache가 닫힌 socket/runtime을 복원하지 않도록 현재 서버 상태에서 다시 시작한다.
            if (event.persisted) window.location.reload();
        };
        window.addEventListener("pagehide", handlePageHide, { once: true });
        window.addEventListener("pageshow", handlePageShow);
        return () => {
            window.removeEventListener("pagehide", handlePageHide);
            window.removeEventListener("pageshow", handlePageShow);
            disposePageEffects();
        };
    }, []);

    const ownCanvas = pageInfo.mine === 1 ? player1CanvasRef.current : player2CanvasRef.current;
    const returnToLobby = () => window.location.replace("./multiLobby.html");
    const myPlayerId = getPlayerSession()?.playerId;
    const matchResult = (
        <>
            {matchSummary && myPlayerId && <MatchSummaryTable summary={matchSummary} myPlayerId={myPlayerId} />}
            <RematchControl state={rematch} onRematch={() => rematchRef.current()} />
        </>
    );

    function reportCollectionFailure(reason: string): void {
        console.warn("placement_decision collection failed:", reason);
        setCollectionFailureCount(current => current + 1);
    }

    return (
        <div className="multi-wrapper">
            <header className="multi-header page-header">
                <div className="multi-title">
                    <h1><BrandLogo context="멀티 대전" /></h1>
                    <div
                        className="room-info-badge"
                        id="multiRoomBadge"
                        hidden={!pageInfo.roomId}
                    >
                        <span className="room-dot" />
                        <span id="roomCodeText">방 코드: {pageInfo.roomId ?? "-"}</span>
                    </div>
                    {collectionFailureCount > 0 && <p role="status">
                        플레이 기록 저장 실패 {collectionFailureCount}건. 게임은 계속할 수 있습니다.
                    </p>}
                </div>
                <div className="multi-actions">
                    {picker}
                    <button
                        ref={soundToggleRef}
                        id="soundToggle"
                        className="sound-toggle"
                        type="button"
                        aria-pressed="false"
                    >
                        사운드 켜기
                    </button>
                    <button
                        ref={themeToggleRef}
                        id="themeToggle"
                        className="sound-toggle"
                        type="button"
                        aria-pressed="false"
                    >
                        다크 모드
                    </button>
                    <a
                        ref={homeButtonRef}
                        className="home-btn"
                        href="./index.html"
                        aria-disabled={homeDisabled}
                    >
                        홈으로
                    </a>
                </div>
            </header>

            {pageInfo.mine && displayHandles && <OpponentSummary
                handle={pageInfo.mine === 1 ? displayHandles.player2 : displayHandles.player1}
                name={pageInfo.mine === 1 ? pageInfo.player2Name : pageInfo.player1Name}
                badge={pageInfo.mine === 1 ? pageInfo.player2Badge : pageInfo.player1Badge}
                status={overlays[pageInfo.mine === 1 ? 1 : 0]?.text}
            />}
            <main className="multi-grid">
                <PlayerColumn
                    playerNumber={1}
                    name={pageInfo.player1Name}
                    badge={pageInfo.player1Badge}
                    isMine={pageInfo.mine === 1}
                    handle={displayHandles?.player1 ?? null}
                    canvasRef={player1CanvasRef}
                    overlay={overlays[0]}
                    result={matchResult}
                    combatNotice={combatNotices[0]}
                    onReturnToLobby={returnToLobby}
                    onRetryJoin={() => retryJoinRef.current()}
                    retryPending={retryPending}
                />
                <PlayerColumn
                    playerNumber={2}
                    name={pageInfo.player2Name}
                    badge={pageInfo.player2Badge}
                    isMine={pageInfo.mine === 2}
                    handle={displayHandles?.player2 ?? null}
                    canvasRef={player2CanvasRef}
                    overlay={overlays[1]}
                    result={matchResult}
                    combatNotice={combatNotices[1]}
                    onReturnToLobby={returnToLobby}
                    onRetryJoin={() => retryJoinRef.current()}
                    retryPending={retryPending}
                />
            </main>
            {touch && pageInfo.mine && displayHandles && ownCanvas &&
                <TouchControls key={layout} mode={mode} board={ownCanvas}
                    controller={overlays[pageInfo.mine - 1] ? null : inputController}
                    display={pageInfo.mine === 1 ? displayHandles.player1 : displayHandles.player2} />}
            <div ref={combatLayerRef} className="combat-layer" aria-hidden="true" />
        </div>
    );
}

const root = document.getElementById("multiplayerRoot");
if (!root) throw new Error("Missing #multiplayerRoot");
createRoot(root).render(<StrictMode><MultiplayerGamePage /></StrictMode>);
