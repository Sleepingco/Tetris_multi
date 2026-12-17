import { BrandLogo } from "../game/ui/brandLogo.tsx";
import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { ServerToClientParsedPayload } from "../../shared/socketContractTypes";
import { roomPublicSchema, roomIdSchema } from "../../shared/socketContracts.mjs";
import { applySavedTheme, toggleTheme } from "../game/entry/theme";
import { initLobbySound } from "../game/runtime/sound.ts";
import {
    getPlayerSession,
    onChatResult,
    onGlobalMessage,
    onRoomMessage,
    onRoomResult,
    onRoomUpdated,
    onSessionDisconnected,
    onSessionError,
    onSessionReady,
    requestCreateRoom,
    requestJoinRoom,
    requestLeaveRoom,
    requestRoomSync,
    requestStartGame,
    sendGlobalChat,
    sendRoomChat,
} from "../net/roomClient.ts";
import type { PlayerSession } from "../net/roomClient.ts";

/**
 * 멀티 로비의 React page shell이다.
 *
 * React state는 입력 폼, 현재 화면과 채팅처럼 표시할 값을 소유한다. room lifecycle의
 * 최종 상태는 서버가 소유하며, 이 페이지는 roomClient의 검증된 event를 React state로
 * 반영한다. 저장된 roomId는 새 연결에서 room:sync를 요청하기 위한 routing 힌트일 뿐이다.
 *
 * 주요 흐름:
 * session:ready → 이전 room 동기화 또는 새 room 생성/참가
 * → room:updated(playing) → multiplayer game page 이동
 */
type Room = ServerToClientParsedPayload<"room:updated">;
type RoomResult = ServerToClientParsedPayload<"room:result">;
type RoomMessage = ServerToClientParsedPayload<"room:message">;
type GlobalMessage = ServerToClientParsedPayload<"global:message">;
type ChatResult = ServerToClientParsedPayload<"chat:result">;
type Session = PlayerSession;
type RequestType = "create" | "join" | "leave" | "start" | "sync" | null;
type View = "join" | "pve" | "room";
const tabbedLobby = "(max-width: 768px), (pointer: coarse) and (orientation: landscape) and (max-height: 700px)";
type DisplayMessage = {
    id: number;
    sender: string;
    text: string;
    scope: "global" | "room" | null;
    playerId?: string;
};

function createGuestNickname(): string {
    return `Guest${Math.floor(1000 + Math.random() * 9000)}`;
}

function getSavedNickname(): string {
    const savedNickname = sessionStorage.getItem("tetris:nickname")?.trim();
    if (savedNickname) return savedNickname;

    const guestNickname = createGuestNickname();
    sessionStorage.setItem("tetris:nickname", guestNickname);
    return guestNickname;
}

/**
 * 페이지 이동 뒤 game page가 어떤 room에 다시 join할지 알 수 있도록 공개 room DTO를 저장한다.
 *
 * 이 값은 권한 근거가 아니다. 다음 페이지와 서버는 credential, membership과
 * game:join 응답을 다시 검증한다.
 *
 * @returns void
 */
function saveRoomSession(room: Room): void {
    sessionStorage.setItem("tetris:roomId", room.roomId);
    sessionStorage.setItem("room", JSON.stringify(room));
}

function clearRoomSession(): void {
    sessionStorage.removeItem("tetris:roomId");
    sessionStorage.removeItem("room");
}

const initialNickname = getSavedNickname();

/**
 * room 생성·참가·채팅 화면과 Socket.IO 구독 생명주기를 조율한다.
 *
 * 서버 event를 받으면 React state를 갱신하고, 컴포넌트가 사라질 때 모든 listener와
 * sound effect를 해제한다. 게임 판정이나 room 상태 전이는 이 컴포넌트에서 결정하지 않는다.
 */
function MultiLobbyPage() {
    const [invitation] = useState(() => {
        const values = new URL(window.location.href).searchParams.getAll("join");
        const parsed = roomIdSchema.safeParse(values[0]?.trim().toUpperCase());
        return { roomId: values.length === 1 && parsed.success ? parsed.data : null, invalid: values.length > 0 && (values.length !== 1 || !parsed.success) };
    });
    const invitationAttempted = useRef(false);
    const invitationDismissedRef = useRef(false);
    const shouldRestoreGame = (nextRoom: Room) => nextRoom.status === "playing" && (!invitation.roomId || invitation.roomId === nextRoom.roomId || invitationDismissedRef.current);
    const [invitationDismissed, setInvitationDismissed] = useState(false);
    const clearInvitationQuery = useCallback(() => {
        const url = new URL(window.location.href);
        url.searchParams.delete("join");
        window.history.replaceState(null, "", url);
    }, []);
    const [playerId, setPlayerId] = useState<string | null>(null);
    const [nickname, setNickname] = useState(initialNickname);
    const [room, setRoom] = useState<Room | null>(null);
    const [view, setView] = useState<View>("join");
    const [mobileLayout, setMobileLayout] = useState(() => window.matchMedia(tabbedLobby).matches);
    const [lobbyTab, setLobbyTab] = useState<"room" | "chat">("room");
    const [sessionReady, setSessionReady] = useState(false);
    const [pendingRequest, setPendingRequest] = useState<RequestType>(null);
    const [needsRoomSync, setNeedsRoomSync] = useState(false);
    const pendingRequestRef = useRef<RequestType>(null);
    const [chatScope, setChatScope] = useState<"global" | "room">("global");
    const [chatInput, setChatInput] = useState("");
    const [roomCodeInput, setRoomCodeInput] = useState("");
    const [aiPolicy, setAiPolicy] = useState<NonNullable<Room["aiPolicy"]>>("heuristic");
    const [preview, setPreview] = useState({enabled: false, cnn: false});
    const imitation = aiPolicy === "human_imitation" || aiPolicy === "human_imitation_cnn";
    const [aiDifficulty, setAiDifficulty] = useState<"normal" | "hard">("normal");
    const [messages, setMessages] = useState<DisplayMessage[]>([{
        id: 0,
        sender: "system",
        text: "전체 채팅 또는 방 채팅을 선택해서 메시지를 보낼 수 있습니다.",
        scope: null,
    }]);
    const systemMessage = messages.reduce<DisplayMessage | null>(
        (last, message) => message.scope === null && message.id > 0 ? message : last, null,
    );
    const nextMessageId = useRef(1);
    const messagesRef = useRef<HTMLDivElement>(null);
    const themeToggleRef = useRef<HTMLButtonElement>(null);
    const soundToggleRef = useRef<HTMLButtonElement>(null);

    const appendMessage = useCallback((
        sender: string,
        text: string,
        scope: "global" | "room" | null = null,
        senderId?: string,
    ) => {
        const message = { id: nextMessageId.current, sender, text, scope, playerId: senderId };
        nextMessageId.current += 1;
        setMessages(current => [...current, message]);
    }, []);

    const renderRoom = useCallback((nextRoom: Room) => {
        saveRoomSession(nextRoom);
        setRoom(nextRoom);
        setView("room");
    }, []);

    const clearRoom = useCallback(() => {
        clearRoomSession();
        setRoom(null);
        setView("join");
        setNeedsRoomSync(false);
    }, []);

    const sendRoomRequest = useCallback((type: RequestType, send: () => boolean) => {
        if (pendingRequestRef.current) return false;
        pendingRequestRef.current = type;
        setPendingRequest(type);
        if (send()) return true;
        pendingRequestRef.current = null;
        setPendingRequest(null);
        appendMessage("system", "연결 상태를 확인한 뒤 다시 시도해 주세요.");
        return false;
    }, [appendMessage]);

    const releaseRequest = useCallback(() => {
        pendingRequestRef.current = null;
        setPendingRequest(null);
    }, []);

    useEffect(() => {
        const query = window.matchMedia(tabbedLobby);
        const update = () => setMobileLayout(query.matches);
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, []);

    useEffect(() => {
        messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight });
    }, [messages, lobbyTab, mobileLayout]);

    useEffect(() => {
        if (invitation.invalid && !invitationAttempted.current) {
            invitationAttempted.current = true;
            clearInvitationQuery();
            appendMessage("system", "초대 링크의 방 코드가 올바르지 않습니다. 방 코드를 직접 입력해 주세요.");
        }
        if (!invitation.roomId || invitationDismissed || invitationAttempted.current
            || !sessionReady || !playerId || needsRoomSync || pendingRequest) return;
        if (room && room.roomId !== invitation.roomId) return;
        invitationAttempted.current = true;
        clearInvitationQuery();
        setRoomCodeInput(invitation.roomId);
        if (!room && !sendRoomRequest("join", () => requestJoinRoom(invitation.roomId!, { playerId, nickname }))) {
            appendMessage("system", "초대 참가 요청을 보내지 못했습니다. 방 입장 버튼으로 다시 시도해 주세요.");
        }
    }, [invitation, invitationDismissed, sessionReady, playerId, needsRoomSync, pendingRequest, room, nickname, appendMessage, sendRoomRequest, clearInvitationQuery]);

    // =============================
    // 로비 소켓 생명주기
    // 한 번 구독하고 cleanup에서 모두 해제해 StrictMode 재마운트와 BFCache 복원을 안전하게 처리한다.
    // =============================

    useEffect(() => {
        applySavedTheme(themeToggleRef.current);
        const cleanupSound = initLobbySound(soundToggleRef.current);
        const disposers = [
            onRoomUpdated((nextRoom: Room) => {
                // 서버가 playing 전이를 확정한 뒤에만 game page로 이동한다.
                if (shouldRestoreGame(nextRoom)) {
                    saveRoomSession(nextRoom);
                    window.location.href = `/pages/tetrisMulti.html?roomId=${nextRoom.roomId}`;
                    return;
                }
                renderRoom(nextRoom);
            }),
            onRoomMessage((message: RoomMessage) => {
                if (message.type === "chat") {
                    appendMessage(message.nickname || "Guest", message.text || "", "room", message.playerId);
                    return;
                }
                appendMessage("system", message.text || "");
            }),
            onRoomResult((result: RoomResult, requestType: RequestType) => {
                if (!result.ok || requestType !== "start") releaseRequest();
                if (!result.ok) {
                    if (result.reason === "ROOM_NOT_FOUND"
                        || (requestType === "sync" && result.reason === "NOT_AUTHORIZED")) {
                        clearRoom();
                    }
                    const currentPlayerId = getPlayerSession()?.playerId;
                    if (requestType === "start" && result.reason === "GAME_ALREADY_STARTED" && currentPlayerId) {
                        setNeedsRoomSync(true);
                        sendRoomRequest("sync", () => requestRoomSync(
                            sessionStorage.getItem("tetris:roomId") || "", currentPlayerId,
                        ));
                    }
                    appendMessage("system", result.reason === "RATE_LIMITED"
                        ? "요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요."
                        : result.reason === "HUMAN_IMITATION_UNAVAILABLE"
                            ? "이 서버에서는 사람 모방 AI 미리보기를 사용할 수 없습니다."
                            : result.reason || "ROOM_ERROR");
                    return;
                }
                if (requestType === "sync") setNeedsRoomSync(false);
                if (requestType === "leave") {
                    appendMessage("system", "방에서 퇴장했습니다.");
                    clearRoom();
                    return;
                }
                if (!result.room) return;
                if (requestType === "sync" && shouldRestoreGame(result.room)) {
                    saveRoomSession(result.room);
                    window.location.href = `/pages/tetrisMulti.html?roomId=${result.room.roomId}`;
                    return;
                }
                renderRoom(result.room);
                if (requestType === "create") {
                    appendMessage("system", `방이 생성되었습니다. 코드: ${result.room.roomId}`);
                }
                if (requestType === "join") {
                    appendMessage("system", `방에 입장했습니다. 코드: ${result.room.roomId}`);
                }
            }),
            onGlobalMessage((message: GlobalMessage) => {
                appendMessage(message.nickname || "Guest", message.text || "", "global", message.playerId);
            }),
            onChatResult((result: ChatResult) => {
                if (!result.ok) appendMessage("system", result.reason || "CHAT_ERROR");
            }),
            onSessionReady((session: Session) => {
                const { playerId: readyPlayerId, nickname: readyNickname } = session;
                setPlayerId(readyPlayerId);
                setNickname(readyNickname);
                setSessionReady(true);
                // sessionStorage만 믿지 않고 새 active session으로 membership을 다시 확인한다.
                const savedRoomId = sessionStorage.getItem("tetris:roomId");
                releaseRequest();
                if (savedRoomId) {
                    try {
                        const savedRoom = roomPublicSchema.safeParse(JSON.parse(sessionStorage.getItem("room") || "null"));
                        if (savedRoom.success && savedRoom.data.roomId === savedRoomId) renderRoom(savedRoom.data);
                    } catch { /* 손상된 표시 캐시는 서버 응답으로 복구한다. */ }
                    setNeedsRoomSync(true);
                    sendRoomRequest("sync", () => requestRoomSync(savedRoomId, readyPlayerId));
                }
            }),
            onSessionError(({ code, terminal }) => {
                if (terminal) clearRoom();
                if (code === "GAMEPLAY_PROTOCOL_INCOMPATIBLE") {
                    appendMessage("system", "게임 규칙이 업데이트되었습니다. 페이지를 새로고침해 주세요.");
                }
            }),
            onSessionDisconnected(({ terminal }: { terminal: boolean }) => {
                releaseRequest();
                setSessionReady(false);
                appendMessage("system", terminal
                    ? "세션이 만료되었거나 다른 탭으로 이동했습니다. 새로고침해 주세요."
                    : "서버 연결이 끊겨 재연결 중입니다.");
            }),
        ];
        let disposed = false;
        const dispose = () => {
            if (disposed) return;
            disposed = true;
            disposers.forEach(detach => detach());
            cleanupSound?.();
        };
        const onPageShow = (event: PageTransitionEvent) => {
            // BFCache는 이전 socket listener까지 복원할 수 있으므로 새 연결 상태로 다시 시작한다.
            if (event.persisted) window.location.reload();
        };
        window.addEventListener("pagehide", dispose, { once: true });
        window.addEventListener("pageshow", onPageShow);
        return () => {
            window.removeEventListener("pagehide", dispose);
            window.removeEventListener("pageshow", onPageShow);
            dispose();
        };
    }, [appendMessage, clearRoom, renderRoom, releaseRequest, sendRoomRequest, invitation]);

    const submitChat = (event: FormEvent) => {
        event.preventDefault();
        const text = chatInput.trim();
        if (!text) return;
        if (chatScope === "room") {
            if (!room) {
                appendMessage("system", "방에 입장한 뒤 방 채팅을 사용할 수 있습니다.");
                return;
            }
            sendRoomChat(room.roomId, playerId, text);
        } else {
            sendGlobalChat({ playerId, nickname }, text);
        }
        setChatInput("");
    };

    const copyRoomCode = async () => {
        if (!room) {
            appendMessage("system", "복사할 방 코드가 없습니다.");
            return;
        }
        try {
            const invitationUrl = new URL(window.location.pathname, window.location.origin);
            invitationUrl.searchParams.set("join", room.roomId);
            await navigator.clipboard.writeText(invitationUrl.href);
            appendMessage("system", `방 ${room.roomId}의 초대 링크를 복사했습니다.`);
        } catch {
            appendMessage("system", `복사에 실패했습니다. 방 코드: ${room.roomId}`);
        }
    };

    let primaryDescription = "방을 만들거나 초대 코드로 참가하세요.";
    let primaryText = "방 대기 중";
    let primaryDisabled = true;
    const isHost = room?.hostPlayerId === playerId;
    if (!sessionReady) {
        primaryDescription = "연결이 준비될 때까지 잠시 기다려주세요.";
        primaryText = "연결 중";
    } else if (room) {
        primaryText = "게임 시작";
        if (room.status === "finished") {
            primaryDescription = "상대가 로비로 돌아오면 다시 시작할 수 있습니다.";
            primaryText = "상대 로비 대기중";
        } else if (!isHost) {
            primaryDescription = "방장이 게임을 시작할 수 있습니다.";
            primaryText = "방장 대기중";
        } else if (room.status !== "waiting" || room.players.length !== 2) {
            primaryDescription = "상대가 입장하면 게임을 시작할 수 있습니다.";
            primaryText = room.players.length < 2 ? "상대 입장 대기 중" : "게임 준비 중";
        } else {
            primaryDescription = room.mode === "pve"
                ? room.aiPolicy === "human_imitation_cnn"
                    ? "CNN P4가 배치를 고르고 사람의 조작과 입력 리듬을 모방합니다."
                    : room.aiPolicy === "human_imitation"
                    ? "배치·조작·입력 리듬을 학습한 사람 모방 AI와 게임을 시작할 수 있습니다."
                    : room.aiPolicy === "placement_v4"
                    ? "내 배치 선택을 학습한 실험 AI와 게임을 시작할 수 있습니다."
                    : "휴리스틱 AI 상대와 게임을 시작할 수 있습니다."
                : "두 명이 모였습니다. 게임 시작 준비가 가능합니다.";
            primaryDisabled = false;
        }
    }
    if (needsRoomSync) {
        primaryText = "방 상태 확인 필요";
        primaryDisabled = true;
    }
    if (pendingRequest) {
        primaryText = pendingRequest === "start" ? "시작 요청 중" : "요청 처리 중";
        primaryDisabled = true;
    }

    return (
        <div className="container">
            <header className="header page-header">
                <h1 className="brand"><BrandLogo context="멀티 로비" /></h1>
                <div className="profile-box">
                    <div className="avatar"><span id="playerAvatarChar">{nickname.charAt(0).toUpperCase()}</span></div>
                    <div className="profile-details">
                        <span className="profile-meta">My Profile</span>
                        <div className="profile-name-row">
                            <span className="profile-name" id="playerNicknameText">{nickname}</span>
                            <span className="host-badge" id="playerHostBadge" hidden={!isHost}>방장</span>
                        </div>
                        <div className={`room-badge${room ? " active" : ""}`} id="lobbyRoomBadge">
                            <span className="room-badge-dot"></span>
                            <span className="room-badge-text" id="lobbyRoomBadgeText">
                                {room ? `방 코드: ${room.roomId}` : "로비 대기 중"}
                            </span>
                        </div>
                    </div>
                </div>
                <nav className="nav">
                    <button ref={soundToggleRef} id="soundToggle" type="button" className="btn ghost"
                        aria-pressed="false">사운드 켜기</button>
                    <button ref={themeToggleRef} id="themeToggle" type="button" className="btn ghost"
                        aria-pressed="false" onClick={() => toggleTheme(themeToggleRef.current)}>
                        다크 모드
                    </button>
                    <a href="./index.html" className="btn ghost home-btn">홈으로</a>
                </nav>
            </header>

            <main className="main">
                <div className="lobby-tabs" role="tablist" aria-label="로비 화면" hidden={!mobileLayout}
                    onKeyDown={event => {
                        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                        event.preventDefault();
                        const next = event.key === "Home" ? "room" : event.key === "End" ? "chat" : lobbyTab === "room" ? "chat" : "room";
                        setLobbyTab(next);
                        document.getElementById(`lobby-tab-${next}`)?.focus();
                    }}>
                    <button id="lobby-tab-room" type="button" role="tab" aria-selected={lobbyTab === "room"}
                        aria-controls="lobby-room-panel" tabIndex={lobbyTab === "room" ? 0 : -1}
                        onClick={() => setLobbyTab("room")}>대기실</button>
                    <button id="lobby-tab-chat" type="button" role="tab" aria-selected={lobbyTab === "chat"}
                        aria-controls="lobby-chat-panel" tabIndex={lobbyTab === "chat" ? 0 : -1}
                        onClick={() => setLobbyTab("chat")}>채팅</button>
                </div>
                {mobileLayout && lobbyTab === "room" && systemMessage && (
                    <p className="lobby-feedback" role="status">{systemMessage.text}</p>
                )}
                <div className="lobby-grid">
                    <section className="action-panel" id="lobby-room-panel" hidden={mobileLayout && lobbyTab !== "room"}
                        role={mobileLayout ? "tabpanel" : undefined} aria-labelledby={mobileLayout ? "lobby-tab-room" : undefined}>
                        <div className="action-box" data-idle={!room && sessionReady && !pendingRequest && !needsRoomSync}>
                            <h2>{room ? "대기실" : "친구와 대전"}</h2>
                            <p id="primaryActionDesc">{primaryDescription}</p>
                            <div id="roomStatus" className="room-status" hidden={view !== "room" || !room}>
                                <div className="room-status-row">
                                    <span>방 코드</span>
                                    <div className="room-code-group">
                                        <strong id="roomCodeText">{room?.roomId || "-"}</strong>
                                        <button id="btnCopyRoomCode" className="room-copy-btn" type="button"
                                            onClick={copyRoomCode}>초대 링크 복사</button>
                                    </div>
                                </div>
                                <div className="room-status-row">
                                    <span>상태</span><strong id="roomStateText">{room?.status || "-"}</strong>
                                </div>
                                <div className="room-status-row">
                                    <span>플레이어</span>
                                    <strong><span id="roomPlayerCountText">{room?.players.length || 0}</span> / 2</strong>
                                </div>
                                <ul className="room-players" aria-label="방 플레이어">
                                    {room?.players.map(player => (
                                        <li key={player.playerId}>
                                            <span className="room-player-avatar" aria-hidden="true">{player.nickname.charAt(0).toUpperCase()}</span>
                                            <strong>{player.nickname}</strong>
                                            {player.playerId === room.hostPlayerId && <span>방장</span>}
                                        </li>
                                    ))}
                                    {room && room.players.length < 2 && <li>상대 대기 중</li>}
                                </ul>
                            </div>
                            {invitation.roomId && !invitationDismissed && !invitationAttempted.current && room && room.roomId !== invitation.roomId && (
                                <div role="status">
                                    <p>다른 방에 참가 중입니다. 현재 방을 유지하거나 나간 뒤 초대 방 {invitation.roomId}에 참가할 수 있습니다.</p>
                                    <button type="button" className="btn" disabled={!sessionReady || !!pendingRequest || needsRoomSync}
                                        onClick={() => sendRoomRequest("leave", () => requestLeaveRoom(room.roomId, playerId))}>현재 방 나가고 초대 참가</button>
                                    <button type="button" className="btn ghost" onClick={() => { invitationDismissedRef.current = true; setInvitationDismissed(true); clearInvitationQuery(); if (room.status === "playing") window.location.href = `/pages/tetrisMulti.html?roomId=${room.roomId}`; }}>현재 방 유지</button>
                                </div>
                            )}
                            <button id="btnPrimaryAction" className="btn primary btn-match" type="button"
                                disabled={primaryDisabled} onClick={() => {
                                    if (!room || needsRoomSync) return;
                                    if (sendRoomRequest("start", () => requestStartGame(room.roomId, playerId))) {
                                        appendMessage("system", "게임 시작을 요청했습니다.");
                                    }
                                }}>{primaryText}</button>
                            <button id="btnLeaveRoom" className="btn ghost" type="button" hidden={!room}
                                    disabled={!sessionReady || !!pendingRequest || needsRoomSync} onClick={() => {
                                        if (!room) {
                                            appendMessage("system", "존재하지 않는 방입니다.");
                                            return;
                                        }
                                        sendRoomRequest("leave", () => requestLeaveRoom(room.roomId, playerId));
                                    }}>방 나가기</button>
                        </div>

                        <div className="action-box room-join-box" hidden={view === "room" && !needsRoomSync}>
                            <h3>방 참가 / 생성</h3>
                            <p>상대가 만든 방 코드로 참가할 수 있습니다.</p>
                            <div id="joinByCodeControls" className="join-group" hidden={view === "room"}>
                                <input type="text" id="roomCodeInput" className="input-box input-code"
                                    placeholder="ENTER CODE" maxLength={8} value={roomCodeInput}
                                    disabled={!sessionReady} onChange={event => setRoomCodeInput(event.target.value)} />
                                <button id="btnJoinCode" className="btn" type="button" disabled={!sessionReady || !!pendingRequest || needsRoomSync}
                                    onClick={() => {
                                        const roomId = roomCodeInput.trim().toUpperCase();
                                        if (!roomId) {
                                            appendMessage("system", "방 코드를 입력해주세요.");
                                            return;
                                        }
                                        sendRoomRequest("join", () => requestJoinRoom(roomId, { playerId, nickname }));
                                    }}>방 입장</button>
                            </div>
                            <div id="createRoomControls" className="join-group" hidden={view === "room"}>
                                <div className="room-mode-buttons">
                                    <button id="btnCreateRoom" className="btn ghost" type="button"
                                        disabled={!sessionReady || !!pendingRequest || needsRoomSync}
                                        onClick={() => sendRoomRequest("create", () => requestCreateRoom({ playerId, nickname }, "pvp"))}>
                                        PVP 방 생성
                                    </button>
                                    <button id="btnOpenPveCreate" className="btn" type="button"
                                        aria-expanded={view === "pve"} aria-controls="pveCreateControls"
                                        disabled={!sessionReady || !!pendingRequest || needsRoomSync}
                                        onClick={() => {
                                            setView(current => current === "pve" ? "join" : "pve");
                                            if (view !== "pve") {
                                                void fetch("/_features/human-imitation")
                                                    .then(response => response.ok ? response.json() : null)
                                                    .catch(() => null)
                                                    .then(result => {
                                                        const enabled = result?.enabled === true;
                                                        const cnn = enabled && result?.cnn === true;
                                                        setPreview({enabled, cnn});
                                                        setAiPolicy(policy => (policy === "human_imitation" && !enabled)
                                                            || (policy === "human_imitation_cnn" && !cnn) ? "heuristic" : policy);
                                                    });
                                            }
                                        }}>AI PVE</button>
                                </div>
                                <div id="pveCreateControls" className="join-group" hidden={view !== "pve"}>
                                    <fieldset id="aiPolicySelector" className="difficulty-selector">
                                        <legend>AI 정책</legend>
                                        <div className="difficulty-options">
                                            <label className="difficulty-option">
                                                <input type="radio" name="aiPolicy" value="heuristic"
                                                    checked={aiPolicy === "heuristic"}
                                                    onChange={() => setAiPolicy("heuristic")} />
                                                <span>휴리스틱 AI (기본)</span>
                                            </label>
                                            {preview.cnn && <label className="difficulty-option">
                                                <input type="radio" name="aiPolicy" value="human_imitation_cnn"
                                                    checked={aiPolicy === "human_imitation_cnn"}
                                                    onChange={() => {
                                                        setAiPolicy("human_imitation_cnn");
                                                        setAiDifficulty("normal");
                                                    }} />
                                                <span>사람 모방 AI</span>
                                            </label>}
                                        </div>
                                    </fieldset>
                                    <fieldset id="aiDifficultySelector" className="difficulty-selector">
                                        <legend>AI 난이도</legend>
                                        <div className="difficulty-options">
                                            <label className="difficulty-option">
                                                <input type="radio" name="aiDifficulty" value="normal"
                                                    checked={aiDifficulty === "normal"}
                                                    onChange={() => setAiDifficulty("normal")} />
                                                <span>보통</span>
                                            </label>
                                            <label className="difficulty-option">
                                                <input type="radio" name="aiDifficulty" value="hard"
                                                    disabled={imitation}
                                                    checked={aiDifficulty === "hard"}
                                                    onChange={() => setAiDifficulty("hard")} />
                                                <span>어려움</span>
                                            </label>
                                        </div>
                                    </fieldset>
                                    {imitation && <p role="note">
                                        {aiPolicy === "human_imitation_cnn" && "CNN P4가 배치 위치와 홀드를 결정합니다. "}
                                        보통 난이도 전용입니다. 좌우 이동이 반복되면 그 조각만 경로 탐색으로 돕습니다.
                                        다음 조각부터는 모방 AI가 다시 조작합니다. 모델 오류 시 휴리스틱 AI로 전환됩니다.
                                    </p>}
                                    <button id="btnCreatePveRoom" className="btn" type="button"
                                        disabled={!sessionReady || !!pendingRequest || needsRoomSync}
                                        onClick={() => sendRoomRequest("create", () => requestCreateRoom(
                                            { playerId, nickname },
                                            "pve",
                                            aiDifficulty,
                                            aiPolicy,
                                        ))}>PVE 방 생성</button>
                                </div>
                            </div>
                            {needsRoomSync && <button id="btnRetryRoomSync" className="btn" type="button"
                                disabled={!sessionReady || !!pendingRequest} onClick={() => {
                                    const savedRoomId = sessionStorage.getItem("tetris:roomId");
                                    if (savedRoomId && playerId) sendRoomRequest("sync", () => requestRoomSync(savedRoomId, playerId));
                                }}>방 상태 다시 확인</button>}
                        </div>
                    </section>

                    <section className="card chat-panel" id="lobby-chat-panel" hidden={mobileLayout && lobbyTab !== "chat"}
                        role={mobileLayout ? "tabpanel" : undefined} aria-labelledby={mobileLayout ? "lobby-tab-chat" : undefined}>
                        <h2 className="card-title">채팅</h2>
                        <fieldset className="chat-scopes" aria-label="채팅 전송 범위" disabled={!sessionReady}>
                            <label><input type="radio" name="chatScope" value="global" checked={chatScope === "global"}
                                onChange={() => setChatScope("global")} /><span>전체</span></label>
                            <label><input type="radio" name="chatScope" value="room" checked={chatScope === "room"}
                                onChange={() => setChatScope("room")} /><span>방</span></label>
                        </fieldset>
                        <div ref={messagesRef} className="chat-messages" id="chatMessages">
                            {messages.map(message => {
                                const scopeLabel = message.scope === "global"
                                    ? "전체 "
                                    : message.scope === "room" ? "방 " : "";
                                return (
                                    <div className={`chat-msg${message.playerId && message.playerId === playerId ? " is-mine" : ""}`} key={message.id}>
                                        <span className="chat-avatar" aria-hidden="true">{message.sender.charAt(0).toUpperCase()}</span>
                                        <div className="chat-bubble">
                                            <strong>{message.scope === null ? "System" : `${scopeLabel}${message.sender}`}</strong>
                                            <p>{message.text}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <form className="chat-input-group" id="chatForm" onSubmit={submitChat}>
                            <input type="text" id="chatInput" className="input-box"
                                placeholder="메시지를 입력하세요..." autoComplete="off" value={chatInput}
                                disabled={!sessionReady} onChange={event => setChatInput(event.target.value)} />
                            <button type="submit" className="btn primary" disabled={!sessionReady}>전송</button>
                        </form>
                    </section>
                </div>
            </main>
        </div>
    );
}

const root = document.getElementById("multiLobbyRoot");
if (!root) throw new Error("Missing #multiLobbyRoot");
createRoot(root).render(<StrictMode><MultiLobbyPage /></StrictMode>);
