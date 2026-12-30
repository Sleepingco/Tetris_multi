/**
 * roomService가 PVP 방과 synthetic AI가 포함된 PVE 방의 lifecycle을 구분하는 테스트다.
 *
 * human fixture로 방을 만들고 join·게임 종료·로비 복귀·퇴장을 실행한 뒤 mode별 player와 상태를 검증한다.
 * PVE의 AI는 서버가 소유하므로 외부 guest로 참가할 수 없고 마지막 human이 나가면 방과 함께 정리되어야 한다.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    AI_DIFFICULTY,
    AI_POLICY,
    clearRoomsForTest,
    createRoom,
    finishGame,
    getRoomState,
    joinRoom,
    leaveRoom,
    requestRematch,
    startGame,
    syncRoom,
} = require("../dist/server/server/services/roomService.js");

test.beforeEach(clearRoomsForTest);

function createHuman(playerId, socketId) {
    return {
        playerId,
        nickname: "Human",
        socketId,
    };
}

test("PVP room은 기본 mode와 human player만 생성한다", () => {
    const result = createRoom(createHuman("pvp-human", "pvp-socket"), {
        generateRoomId: () => "PVPROOM1",
    });

    assert.equal(result.ok, true);
    assert.equal(result.room.mode, "pvp");
    assert.equal(result.room.aiDifficulty, null);
    assert.equal(result.room.aiPolicy, null);
    assert.equal(result.room.players.length, 1);
    assert.equal(result.room.players[0].playerType, "human");
});

test("PVE room은 서버가 heuristic AI player를 두 번째 player로 생성한다", () => {
    const result = createRoom(createHuman("pve-human", "pve-socket"), {
        mode: "pve",
        generateRoomId: () => "PVEROOM1",
    });

    assert.equal(result.ok, true);
    assert.equal(result.room.mode, "pve");
    assert.equal(result.room.aiDifficulty, AI_DIFFICULTY.NORMAL);
    assert.equal(result.room.aiPolicy, AI_POLICY.HEURISTIC);
    assert.equal(result.room.players.length, 2);
    assert.deepEqual(result.room.players.map(player => player.playerType), [
        "human",
        "heuristic_ai",
    ]);
    assert.equal(result.room.players[1].socketId, undefined);
    assert.equal(result.room.players[1].nickname, "Heuristic AI");
});

test("PVE room은 사용자가 선택한 experimental AI 정책을 표시한다", () => {
    const result = createRoom(createHuman("pve-v4", "pve-v4-socket"), {
        mode: "pve",
        aiPolicy: "placement_v4",
        generateRoomId: () => "PVEV4R01",
    });

    assert.equal(result.ok, true);
    assert.equal(result.room.aiPolicy, AI_POLICY.PLACEMENT_V4);
    assert.equal(result.room.players[1].playerType, "heuristic_ai");
    assert.equal(result.room.players[1].nickname, "My Imitation AI (Experimental)");
});

test("PVE room은 잘못된 AI 정책을 거부한다", () => {
    const result = createRoom(createHuman("pve-policy-invalid", "pve-policy-socket"), {
        mode: "pve",
        aiPolicy: "strong_ai",
        generateRoomId: () => "PVEPOL01",
    });

    assert.equal(result.ok, false);
    assert.equal(result.reason, "INVALID_AI_POLICY");
    assert.equal(getRoomState("PVEPOL01"), null);
});

test("PVE room은 normal과 hard 난이도를 허용한다", () => {
    const normalResult = createRoom(createHuman("pve-normal", "pve-normal-socket"), {
        mode: "pve",
        aiDifficulty: "normal",
        generateRoomId: () => "PVENORM1",
    });
    const hardResult = createRoom(createHuman("pve-hard", "pve-hard-socket"), {
        mode: "pve",
        aiDifficulty: "hard",
        generateRoomId: () => "PVEHARD1",
    });

    assert.equal(normalResult.ok, true);
    assert.equal(normalResult.room.aiDifficulty, AI_DIFFICULTY.NORMAL);
    assert.equal(hardResult.ok, true);
    assert.equal(hardResult.room.aiDifficulty, AI_DIFFICULTY.HARD);
});

test("PVE room은 잘못된 난이도를 거부하고 room을 만들지 않는다", () => {
    const result = createRoom(createHuman("pve-invalid", "pve-invalid-socket"), {
        mode: "pve",
        aiDifficulty: "expert",
        generateRoomId: () => "PVEINV01",
    });

    assert.equal(result.ok, false);
    assert.equal(result.reason, "INVALID_AI_DIFFICULTY");
    assert.equal(getRoomState("PVEINV01"), null);
});

test("PVP room은 전달된 AI 난이도와 정책을 사용하지 않는다", () => {
    const result = createRoom(createHuman("pvp-ignore", "pvp-ignore-socket"), {
        mode: "pvp",
        aiDifficulty: "hard",
        aiPolicy: "placement_v4",
        generateRoomId: () => "PVPIGN01",
    });

    assert.equal(result.ok, true);
    assert.equal(result.room.aiDifficulty, null);
    assert.equal(result.room.aiPolicy, null);
});

test("PVE room은 외부 guest join을 허용하지 않는다", () => {
    const createResult = createRoom(createHuman("pve-join-human", "pve-join-socket"), {
        mode: "pve",
        generateRoomId: () => "PVEROOM2",
    });

    const result = joinRoom(
        createResult.room.roomId,
        createHuman("pve-guest", "pve-guest-socket"),
    );

    assert.equal(result.ok, false);
    assert.equal(result.reason, "PVE_ROOM_NOT_JOINABLE");
});

test("PVE match 종료 후 human이 로비로 돌아오면 room을 다시 시작할 수 있다", () => {
    const human = createHuman("pve-reset-human", "pve-reset-socket");
    const createResult = createRoom(human, {
        mode: "pve",
        generateRoomId: () => "PVEROOM3",
    });
    const roomId = createResult.room.roomId;
    const aiPlayer = createResult.room.players.find(player => player.playerType === "heuristic_ai");

    assert.equal(startGame(roomId, human.playerId, human.socketId).ok, true);
    assert.equal(finishGame(roomId, aiPlayer.playerId, "ai_no_legal_placement").ok, true);

    const syncResult = syncRoom(roomId, human.playerId, {
        location: "lobby",
    });

    assert.equal(syncResult.ok, true);
    assert.equal(syncResult.room.status, "waiting");
    assert.equal(startGame(roomId, human.playerId, human.socketId).ok, true);
});

test("PVE 재대결은 human의 요청만으로 바로 시작한다", () => {
    const human = createHuman("pve-rematch-human", "pve-rematch-socket");
    const { room } = createRoom(human, { mode: "pve", generateRoomId: () => "PVEROOM5" });
    startGame(room.roomId, human.playerId);
    finishGame(room.roomId, human.playerId);

    const result = requestRematch(room.roomId, human.playerId);

    assert.equal(result.ok, true);
    assert.equal(result.room.status, "playing");
    assert.equal(requestRematch(room.roomId, "outsider").reason, "NOT_AUTHORIZED");
});

test("PVE human이 room을 나가면 synthetic AI와 room도 함께 삭제한다", () => {
    const human = createHuman("pve-leave-human", "pve-leave-socket");
    const createResult = createRoom(human, {
        mode: "pve",
        generateRoomId: () => "PVEROOM4",
    });

    const result = leaveRoom(createResult.room.roomId, human.playerId);

    assert.equal(result.ok, true);
    assert.equal(result.room, null);
    assert.equal(getRoomState(createResult.room.roomId), null);
});
