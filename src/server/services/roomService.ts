import { randomUUID } from "node:crypto";
import {
    AI_DIFFICULTY,
    AI_POLICY,
    DEFAULT_AI_DIFFICULTY,
    DEFAULT_AI_POLICY,
    isValidAiDifficulty,
    isValidAiPolicy,
} from "./aiDifficulty.js";
import type { AiDifficulty, AiPolicy } from "./aiDifficulty.js";

// =============================
// 메모리 기반 방 상태 저장소
// 현재 MVP에서는 단일 Node 프로세스 메모리에 membership과 room lifecycle을 저장한다.
// board와 조각 같은 실행 중 gameplay state는 matchService가 별도로 소유한다.
// Map 안의 RoomState는 내부 원본이며 lifecycle 함수가 같은 객체를 제자리에서 변경한다.
// =============================
const rooms = new Map<string, RoomState>()
const MAX_ROOM_ID_GENERATION_ATTEMPTS = 5
export const ROOM_MODE = Object.freeze({
    PVP: "pvp",
    PVE: "pve",
} as const)
export const PLAYER_TYPE = Object.freeze({
    HUMAN: "human",
    HEURISTIC_AI: "heuristic_ai",
} as const)

export type RoomMode = typeof ROOM_MODE[keyof typeof ROOM_MODE];
export type PlayerType = typeof PLAYER_TYPE[keyof typeof PLAYER_TYPE];
export type RoomStatus = "waiting" | "playing" | "finished";
export type RoomPlayer = {
    playerId: string;
    nickname: string;
    playerType: "human";
} | {
    playerId: string;
    nickname: "Heuristic AI" | "My Imitation AI (Experimental)" | "Human Imitation AI (Preview)" | "CNN P4 AI";
    playerType: "heuristic_ai";
};
export type RoomState = {
    roomId: string;
    mode: RoomMode;
    aiDifficulty: AiDifficulty | null;
    aiPolicy: AiPolicy | null;
    hostPlayerId: string;
    players: RoomPlayer[];
    status: RoomStatus;
    createdAt: number;
    lobbyPlayerIds?: string[];
    rematchPlayerIds?: string[];
};
export type RoomResult = {
    ok: boolean;
    room: RoomState | null;
    reason: string | null;
    roomId?: string | null;
    player?: RoomPlayer | null;
    winnerPlayerId?: string | null;
    loserPlayerId?: string | null;
    finishReason?: string;
};
export type FinishGameResult = {
    ok: true;
    room: RoomState;
    reason: null;
    winnerPlayerId: string;
    loserPlayerId: string;
    finishReason: string;
} | {
    ok: false;
    room: null;
    reason: string;
    winnerPlayerId: string | null;
    loserPlayerId: string | null;
    finishReason: string;
};
export type RoomMembership = { room: RoomState; player: RoomPlayer };
type PlayerIdentity = { playerId: string; nickname: string };
type RoomOptions = {
    mode?: unknown;
    aiDifficulty?: unknown;
    aiPolicy?: unknown;
    generateRoomId?: () => string;
};

function success(room: RoomState | null, meta: Partial<RoomResult> = {}): RoomResult {
    return {
        ok: true,
        room,
        reason: null,
        ...meta,
    }
}

function failure(reason: string, meta: Partial<RoomResult> = {}): RoomResult {
    return {
        ok: false,
        room: null,
        reason,
        ...meta,
    }
}

/**
 * service 내부에서 사용할 RoomState 원본 참조를 조회한다.
 * client 전송에는 이 값을 직접 쓰지 말고 roomPublicDto의 whitelist 복사본을 사용한다.
 */
export function getRoomState(roomId: string): RoomState | null {
    return rooms.get(roomId) || null
}

export function clearRoomsForTest(): void {
    rooms.clear()
}

function generateRoomId(): string {
    return randomUUID().slice(0, 8).toUpperCase()
}

function createUniqueRoomId(roomIdGenerator = generateRoomId): string | null {
    for (let attempt = 0; attempt < MAX_ROOM_ID_GENERATION_ATTEMPTS; attempt += 1) {
        const roomId = roomIdGenerator()

        if (!rooms.has(roomId)) {
            return roomId
        }
    }

    return null
}

function normalizeRoomMode(mode: unknown): RoomMode {
    return mode === ROOM_MODE.PVE ? ROOM_MODE.PVE : ROOM_MODE.PVP
}

function createHumanPlayer(player: PlayerIdentity): RoomPlayer {
    return {
        playerId: player.playerId,
        nickname: player.nickname,
        playerType: PLAYER_TYPE.HUMAN,
    }
}

function createHeuristicAiPlayer(roomId: string, aiPolicy: AiPolicy): RoomPlayer {
    return {
        playerId: `heuristic-ai-${roomId}`,
        nickname: aiPolicy === AI_POLICY.HUMAN_IMITATION_CNN ? "CNN P4 AI"
            : aiPolicy === AI_POLICY.HUMAN_IMITATION ? "Human Imitation AI (Preview)"
            : aiPolicy === AI_POLICY.PLACEMENT_V4 ? "My Imitation AI (Experimental)" : "Heuristic AI",
        playerType: PLAYER_TYPE.HEURISTIC_AI,
    }
}

function getRoomPlayerContext(roomId: string, playerId: string): {
    ok: true;
    roomState: RoomState;
    player: RoomPlayer;
    reason: null;
} | {
    ok: false;
    roomState: RoomState | null;
    player: null;
    reason: string;
} {
    const roomState = getRoomState(roomId)
    if (!roomId || !roomState) {
        return {
            ok: false,
            roomState: null,
            player: null,
            reason: "ROOM_NOT_FOUND",
        }
    }

    if (!playerId) {
        return {
            ok: false,
            roomState,
            player: null,
            reason: "PLAYER_ID_REQUIRED",
        }
    }

    const player = roomState.players.find(player => player.playerId === playerId)
    if (!player) {
        return {
            ok: false,
            roomState,
            player: null,
            reason: "NOT_AUTHORIZED",
        }
    }

    return {
        ok: true,
        roomState,
        player,
        reason: null,
    }
}

/**
 * 아직 어떤 room에도 속하지 않은 human을 host로 하는 waiting room을 만든다.
 * PVE에서는 같은 room에 synthetic AI를 함께 넣지만 match와 board는 아직 만들지 않는다.
 */
export function createRoom(
    hostPlayer: PlayerIdentity | null | undefined,
    options: RoomOptions = {},
): RoomResult {
    if (!hostPlayer) {
        return failure("HOST_PLAYER_REQUIRED")
    }
    if (!hostPlayer.playerId) {
        return failure("HOST_PLAYER_ID_REQUIRED")
    }
    if (findRoomByPlayerId(hostPlayer.playerId)) {
        return failure("PLAYER_ALREADY_IN_ROOM")
    }

    const mode = normalizeRoomMode(options.mode)
    let aiDifficulty: AiDifficulty | null = null;
    let aiPolicy: AiPolicy | null = null;
    if (mode === ROOM_MODE.PVE) {
        const requestedDifficulty = options.aiDifficulty ?? DEFAULT_AI_DIFFICULTY;
        if (!isValidAiDifficulty(requestedDifficulty)) {
            return failure("INVALID_AI_DIFFICULTY")
        }
        aiDifficulty = requestedDifficulty;

        const requestedPolicy = options.aiPolicy ?? DEFAULT_AI_POLICY;
        if (!isValidAiPolicy(requestedPolicy)) {
            return failure("INVALID_AI_POLICY")
        }
        aiPolicy = requestedPolicy;
    }

    const roomId = createUniqueRoomId(options.generateRoomId)
    if (!roomId) {
        return failure("ROOM_ID_GENERATION_FAILED")
    }

    const humanHost = createHumanPlayer(hostPlayer)
    const players = mode === ROOM_MODE.PVE
        ? [humanHost, createHeuristicAiPlayer(roomId, aiPolicy ?? DEFAULT_AI_POLICY)]
        : [humanHost]
    const room: RoomState = {
        roomId,
        mode,
        aiDifficulty,
        aiPolicy,
        hostPlayerId: humanHost.playerId,
        players,
        status: "waiting",
        createdAt: Date.now(),
    }

    rooms.set(roomId, room)

    return success(room)
}

/**
 * waiting PVP room에 두 번째 human player를 추가한다.
 * room 정원과 중복 membership은 여기서 검사하므로 socket handler는 결과를 전달만 한다.
 */
export function joinRoom(
    roomId: string,
    guestPlayer: PlayerIdentity | null | undefined,
): RoomResult {
    if (!guestPlayer) {
        return failure("GUEST_PLAYER_REQUIRED")
    }

    if (!guestPlayer.playerId) {
        return failure("GUEST_PLAYER_ID_REQUIRED")
    }

    if (!roomId) {
        return failure("ROOM_ID_REQUIRED")
    }

    const existingMembership = findRoomByPlayerId(guestPlayer.playerId)
    if (existingMembership) {
        return failure(existingMembership.room.roomId === roomId
            ? "PLAYER_ALREADY_JOINED"
            : "PLAYER_ALREADY_IN_ROOM")
    }

    const roomState = getRoomState(roomId)
    if (!roomState) {
        return failure("ROOM_NOT_FOUND")
    }
    if (roomState.mode === ROOM_MODE.PVE) {
        return failure("PVE_ROOM_NOT_JOINABLE")
    }
    if (roomState.players.length >= 2) {
        return failure("ROOM_FULL")
    }

    const alreadyJoined = roomState.players.some(player => player.playerId === guestPlayer.playerId)
    if (alreadyJoined) {
        return failure("PLAYER_ALREADY_JOINED")
    }

    roomState.players.push(createHumanPlayer(guestPlayer))
    roomState.status = "waiting"

    return success(roomState)
}

/**
 * room에서 player를 제거하고, 빈 방 삭제/host 위임/waiting 복귀까지 처리한다.
 * 반환한 room이 null이면 저장소에서도 방이 삭제됐다는 뜻이다.
 */
export function removePlayer(roomId: string, playerId: string): RoomResult {
    const roomState = getRoomState(roomId)

    if (!roomState) {
        return failure("ROOM_NOT_FOUND")
    }

    const playerIndex = roomState.players.findIndex(player => player.playerId === playerId)

    if (playerIndex === -1) {
        return failure("PLAYER_NOT_FOUND")
    }

    const removedPlayer = roomState.players[playerIndex]
    roomState.players.splice(playerIndex, 1)

    if (
        roomState.mode === ROOM_MODE.PVE &&
        removedPlayer.playerType === PLAYER_TYPE.HUMAN
    ) {
        rooms.delete(roomId)
        return success(null)
    }

    if (roomState.players.length === 0) {
        rooms.delete(roomId)
        return success(null)
    }

    if (roomState.hostPlayerId === removedPlayer.playerId) {
        const nextHost = roomState.players[0];
        if (nextHost) roomState.hostPlayerId = nextHost.playerId
    }

    roomState.status = "waiting"

    return success(roomState)
}

export function findRoomByPlayerId(playerId: string): RoomMembership | null {
    for (const room of rooms.values()) {
        const player = room.players.find(player => player.playerId === playerId)

        if (player) {
            return {
                room,
                player,
            }
        }
    }

    return null
}

export function leaveRoom(roomId: string, playerId: string): RoomResult {
    const context = getRoomPlayerContext(roomId, playerId)
    if (!context.ok) {
        return failure(context.reason, {
            roomId: roomId || null,
            player: null,
        })
    }
    if (context.roomState.status === "playing") {
        return failure("GAME_IN_PROGRESS", {
            roomId,
            player: context.player,
        })
    }

    const result = removePlayer(roomId, playerId)
    const meta = {
        roomId,
        player: context.player,
    }

    return result.ok
        ? success(result.room, meta)
        : failure(result.reason ?? "UNKNOWN_ERROR", meta)
}

/**
 * host 권한과 두 player 구성을 확인한 뒤 room lifecycle만 `playing`으로 바꾼다.
 * authoritative match 생성과 ticker 시작은 이 결과를 받은 Socket.IO handler가 이어서 수행한다.
 */
export function startGame(roomId: string, playerId: string): RoomResult {
    const context = getRoomPlayerContext(roomId, playerId)
    if (!context.ok) {
        return failure(context.reason)
    }

    const { roomState } = context

    if (roomState.status === "finished") {
        return failure("GAME_NOT_READY")
    }

    if (roomState.status !== "waiting") {
        return failure("GAME_ALREADY_STARTED")
    }

    if (roomState.hostPlayerId !== playerId) {
        return failure("NOT_AUTHORIZED")
    }

    const hasValidPvePlayers = roomState.mode === ROOM_MODE.PVE &&
        roomState.players.filter(player => player.playerType === PLAYER_TYPE.HUMAN).length === 1 &&
        roomState.players.filter(player => player.playerType === PLAYER_TYPE.HEURISTIC_AI).length === 1
    if (roomState.players.length !== 2 || (roomState.mode === ROOM_MODE.PVE && !hasValidPvePlayers)) {
        return failure("NOT_ENOUGH_PLAYERS")
    }

    roomState.status = "playing"

    return success(roomState)
}

export function leaveGame(roomId: string, playerId: string): RoomResult {
    const context = getRoomPlayerContext(roomId, playerId)
    if (!context.ok) {
        return failure(context.reason)
    }

    const { roomState } = context

    if (roomState.status !== "playing") {
        return failure("GAME_NOT_PLAYING")
    }

    if (roomState.players.length !== 2) {
        return failure("NOT_ENOUGH_PLAYERS")
    }

    return removePlayer(roomId, playerId)
}

/**
 * 현재 room 상태를 반환하면서 로비 복귀 상태를 동기화한다.
 * - finished room에서 양쪽이 로비에 복귀하면 다시 waiting 상태로 되돌린다.
 * - PVE의 synthetic AI는 화면을 이동하지 않으므로 human 복귀만 기다린다.
 */
export function syncRoom(
    roomId: string,
    playerId: string,
    options: { location?: string } = {},
): RoomResult {
    const context = getRoomPlayerContext(roomId, playerId)
    if (!context.ok) {
        return failure(context.reason)
    }

    if (options.location === "lobby" && context.roomState.status === "finished") {
        const lobbyPlayerIds = context.roomState.lobbyPlayerIds ??= []

        if (!lobbyPlayerIds.includes(playerId)) {
            lobbyPlayerIds.push(playerId)
        }
        // 로비로 나간 player의 재대결 의사는 취소한다.
        context.roomState.rematchPlayerIds = context.roomState.rematchPlayerIds?.filter(id => id !== playerId)

        const lobbyPlayers = context.roomState.mode === ROOM_MODE.PVE
            ? context.roomState.players.filter(player => player.playerType === PLAYER_TYPE.HUMAN)
            : context.roomState.players
        const allPlayersReturnedToLobby = lobbyPlayers.every(player => {
            return lobbyPlayerIds.includes(player.playerId)
        })

        if (allPlayersReturnedToLobby) {
            context.roomState.status = "waiting"
            delete context.roomState.lobbyPlayerIds
            delete context.roomState.rematchPlayerIds
        }
    }

    return success(context.roomState)
}

/**
 * 결과 화면에 남은 player의 재대결 의사를 모으고, 모든 human이 동의하면 방을 다시 `playing`으로 바꾼다.
 * 경기 생성은 startGame과 마찬가지로 결과를 받은 Socket.IO handler가 이어서 수행한다.
 */
export function requestRematch(roomId: string, playerId: string): RoomResult {
    const context = getRoomPlayerContext(roomId, playerId)
    if (!context.ok) {
        return failure(context.reason)
    }

    const { roomState } = context
    if (roomState.status === "playing") {
        return failure("GAME_ALREADY_STARTED")
    }
    if (roomState.status !== "finished") {
        return failure("GAME_NOT_FINISHED")
    }
    if (roomState.lobbyPlayerIds?.length) {
        return failure("OPPONENT_IN_LOBBY")
    }

    const rematchPlayerIds = roomState.rematchPlayerIds ??= []
    if (!rematchPlayerIds.includes(playerId)) {
        rematchPlayerIds.push(playerId)
    }

    const allHumansReady = roomState.players
        .filter(player => player.playerType === PLAYER_TYPE.HUMAN)
        .every(player => rematchPlayerIds.includes(player.playerId))
    if (allHumansReady) {
        roomState.status = "playing"
        delete roomState.lobbyPlayerIds
        delete roomState.rematchPlayerIds
    }

    return success(roomState)
}

/**
 * 패배자를 기준으로 승자를 계산하고 room을 finished 상태로 전환한다.
 * - player를 제거하지 않고, 두 플레이어가 결과 화면에서 로비로 돌아올 수 있게 유지한다.
 * - 이미 finished인 room은 실패하므로 상위 finish orchestration의 중복 emit/log 방지 gate가 된다.
 */
export function finishGame(
    roomId: string,
    loserPlayerId: string,
    finishReason = "top_out",
): FinishGameResult {
    const context = getRoomPlayerContext(roomId, loserPlayerId)
    if (!context.ok) {
        return {
            ok: false,
            room: null,
            reason: context.reason,
            winnerPlayerId: null,
            loserPlayerId: null,
            finishReason,
        }
    }

    const { roomState } = context

    if (roomState.status !== "playing") {
        return {
            ok: false,
            room: null,
            reason: "GAME_NOT_PLAYING",
            winnerPlayerId: null,
            loserPlayerId,
            finishReason,
        }
    }

    if (roomState.players.length !== 2) {
        return {
            ok: false,
            room: null,
            reason: "NOT_ENOUGH_PLAYERS",
            winnerPlayerId: null,
            loserPlayerId,
            finishReason,
        }
    }

    const winnerPlayer = roomState.players.find(player => player.playerId !== loserPlayerId)
    if (!winnerPlayer) {
        return {
            ok: false,
            room: null,
            reason: "NOT_ENOUGH_PLAYERS",
            winnerPlayerId: null,
            loserPlayerId,
            finishReason,
        }
    }

    roomState.status = "finished"
    roomState.lobbyPlayerIds = []
    roomState.rematchPlayerIds = []

    return {
        ok: true,
        room: roomState,
        reason: null,
        winnerPlayerId: winnerPlayer.playerId,
        loserPlayerId,
        finishReason,
    }
}

export { AI_DIFFICULTY, AI_POLICY };
