/**
 * 한 경기의 server-authoritative 상태를 소유하는 `matchService`의 공개 경계를 검증한다.
 *
 * 준비: room fixture로 match를 만들고 각 테스트 전에 메모리 Map을 초기화한다.
 * 실행: match 생성/조회/삭제, bag·garbage 추가, input/gravity 적용과 snapshot DTO 조회를 수행한다.
 * 검증: player별 상태가 분리되고 client sequence는 단조 증가하며, 잘못된 match/player/piece는
 * 원본 상태를 건드리지 않고 명시적인 실패 이유를 반환해야 한다.
 *
 * roomService가 참가자 lifecycle을 맡는 반면, 이 테스트의 중심은 "한 판 안의 게임 상태"다.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const matchService = require("../dist/server/server/services/matchService.js");
const {
    appendPlayerBagChunk,
    appendPendingGarbageToOpponent,
    applyAuthoritativeInputToMatchPlayerState,
    applyGravityStepToMatchPlayerState,
    authenticateHumanPlacementReceipt,
    createMatch,
    createMatchSummary,
    deleteMatch,
    getAuthoritativePlayerSnapshotDto,
    getMatchState,
    HUMAN_PLACEMENT_RECEIPT_MAX_PER_PLAYER,
    HUMAN_PLACEMENT_RECEIPT_TTL_MS,
    recordAiPlacementEventTarget,
    recordHumanPlacementReceipt,
    resetMatches,
} = matchService;
const { loadGameCore } = require("../dist/server/server/services/gameCoreLoader.js");

/**
 * match 생성에 필요한 최소 playing room을 제공한다.
 * host/guest를 고정해 player별 bag, garbage, snapshot 격리를 쉽게 비교한다.
 */
function createPlayingRoom(roomId = "ROOM001") {
    return {
        roomId,
        status: "playing",
        players: [
            {
                playerId: "host-player",
                nickname: "Host",
                socketId: "host-socket",
            },
            {
                playerId: "guest-player",
                nickname: "Guest",
                socketId: "guest-socket",
            },
        ],
    };
}

test("createMatch는 room 정보를 기준으로 authoritative match를 만든다", () => {
    resetMatches();

    const result = createMatch(createPlayingRoom());

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.match.roomId, "ROOM001");
    assert.equal(result.match.aiDifficulty, null);
    assert.equal(result.match.aiPolicy, null);
    assert.equal(result.match.aiPolicyRuntime, null);
    assert.equal(result.match.status, "playing");
    assert.equal(result.match.players.length, 2);
    assert.equal(result.match.players[0].playerId, "host-player");
    assert.equal(result.match.players[0].lastProcessedClientSequence, 0);
    assert.equal(result.match.players[0].expectedPlacementEventCount, 0);
    assert.match(
        result.match.gameId,
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    assert.equal(
        Object.hasOwn(result.match.players[0].authoritativeState, "lastProcessedClientSequence"),
        false,
    );
    assert.equal(result.match.players[0].aiPlan, null);
    assert.equal(typeof result.match.createdAt, "number");
});

test("human placement receipt는 exact tuple, 1회 사용, TTL과 player별 128개 상한을 강제한다", () => {
    resetMatches();
    const matchResult = createMatch(createPlayingRoom("RECEIPT1"));
    const gameId = matchResult.match.gameId;
    const first = recordHumanPlacementReceipt(
        "RECEIPT1",
        "host-player",
        1,
        1,
        1_000,
    );
    const duplicate = recordHumanPlacementReceipt(
        "RECEIPT1",
        "host-player",
        1,
        1,
        1_001,
    );

    assert.equal(first.ok, true);
    assert.equal(first.receipt.gameId, gameId);
    assert.strictEqual(first.receipt, duplicate.receipt);
    assert.equal(matchResult.match.players[0].expectedPlacementEventCount, 0);
    assert.equal(
        authenticateHumanPlacementReceipt("RECEIPT1", "host-player", 1, 1, 1_002).ok,
        true,
    );
    assert.equal(
        authenticateHumanPlacementReceipt("RECEIPT1", "host-player", 1, 1, 1_002).reason,
        "PLACEMENT_RECEIPT_NOT_FOUND",
    );
    assert.equal(
        authenticateHumanPlacementReceipt("RECEIPT1", "host-player", 2, 1, 1_002).reason,
        "PLACEMENT_RECEIPT_NOT_FOUND",
    );
    recordHumanPlacementReceipt("RECEIPT1", "host-player", 2, 2, 1_000);
    assert.equal(
        authenticateHumanPlacementReceipt(
            "RECEIPT1",
            "host-player",
            2,
            2,
            1_000 + HUMAN_PLACEMENT_RECEIPT_TTL_MS,
        ).reason,
        "PLACEMENT_RECEIPT_NOT_FOUND",
    );

    for (let index = 0; index <= HUMAN_PLACEMENT_RECEIPT_MAX_PER_PLAYER; index += 1) {
        recordHumanPlacementReceipt(
            "RECEIPT1",
            "guest-player",
            index + 1,
            index,
            2_000,
        );
    }
    assert.equal(
        authenticateHumanPlacementReceipt("RECEIPT1", "guest-player", 1, 0, 2_001).ok,
        false,
    );
    assert.equal(
        authenticateHumanPlacementReceipt(
            "RECEIPT1",
            "guest-player",
            HUMAN_PLACEMENT_RECEIPT_MAX_PER_PLAYER + 1,
            HUMAN_PLACEMENT_RECEIPT_MAX_PER_PLAYER,
            2_001,
        ).ok,
        true,
    );
});

test("AI expected placement count는 같은 pieceIndex를 중복 집계하지 않는다", () => {
    resetMatches();
    const result = createMatch({
        ...createPlayingRoom("AI_COUNT"),
        mode: "pve",
        players: [
            createPlayingRoom().players[0],
            {
                playerId: "heuristic-ai-AI_COUNT",
                nickname: "Heuristic AI",
                playerType: "heuristic_ai",
            },
        ],
    });

    recordAiPlacementEventTarget("AI_COUNT", "heuristic-ai-AI_COUNT", 1);
    recordAiPlacementEventTarget("AI_COUNT", "heuristic-ai-AI_COUNT", 1);
    recordAiPlacementEventTarget("AI_COUNT", "heuristic-ai-AI_COUNT", 2);

    assert.equal(result.match.players[1].expectedPlacementEventCount, 2);
});

test("receipt는 match 삭제 뒤에도 서버 규칙 문맥을 보존하고 version 거부로 소비되지 않는다", () => {
    resetMatches();
    const created = createMatch(createPlayingRoom("RULES001"));
    assert.equal(created.match.gameplayRulesVersion, "buffer20-v1");
    const recorded = recordHumanPlacementReceipt("RULES001", "host-player", 1, 1, 1_000);
    deleteMatch("RULES001");
    assert.equal(recorded.receipt.gameplayRulesVersion, "buffer20-v1");
    const mismatch = authenticateHumanPlacementReceipt("RULES001", "host-player", 1, 1, 1_001, "legacy20-v1");
    assert.equal(mismatch.reason, "GAMEPLAY_RULES_VERSION_MISMATCH");
    const accepted = authenticateHumanPlacementReceipt("RULES001", "host-player", 1, 1, 1_001, "buffer20-v1");
    assert.equal(accepted.ok, true);
    assert.equal(accepted.receipt.gameId, created.match.gameId);
});

test("createMatch는 PVE room 난이도를 match 단일 실행 설정으로 복사한다", () => {
    resetMatches();

    const hardResult = createMatch({
        ...createPlayingRoom("PVE_MATCH_HARD"),
        mode: "pve",
        aiDifficulty: "hard",
        aiPolicy: "placement_v4",
    });
    const defaultResult = createMatch({
        ...createPlayingRoom("PVE_MATCH_DEFAULT"),
        mode: "pve",
    });

    assert.equal(hardResult.match.aiDifficulty, "hard");
    assert.equal(hardResult.match.aiPolicy, "placement_v4");
    assert.equal(hardResult.match.aiPolicyRuntime, null);
    assert.equal(defaultResult.match.aiDifficulty, "normal");
    assert.equal(defaultResult.match.aiPolicy, "heuristic");
    assert.equal(defaultResult.match.aiPolicyRuntime, null);
    hardResult.match.players.forEach((player) => {
        assert.equal(Object.hasOwn(player, "aiDifficulty"), false);
        assert.equal(Object.hasOwn(player, "aiPolicy"), false);
        assert.equal(Object.hasOwn(player.authoritativeState, "aiDifficulty"), false);
        assert.equal(Object.hasOwn(player.authoritativeState, "aiPolicy"), false);
        assert.equal(Object.hasOwn(player.aiPlan || {}, "aiDifficulty"), false);
        assert.equal(Object.hasOwn(player.aiPlan || {}, "aiPolicy"), false);
    });
});

test("createMatch는 invalid PVE 정책을 거부하고 match를 저장하지 않는다", () => {
    resetMatches();

    const result = createMatch({
        ...createPlayingRoom("PVE_POLICY_INVALID"),
        mode: "pve",
        aiPolicy: "strong_ai",
    });

    assert.equal(result.ok, false);
    assert.equal(result.reason, "INVALID_AI_POLICY");
    assert.equal(getMatchState("PVE_POLICY_INVALID").reason, "MATCH_NOT_FOUND");
});

test("createMatch는 invalid PVE 난이도를 거부하고 match를 저장하지 않는다", () => {
    resetMatches();

    const result = createMatch({
        ...createPlayingRoom("PVE_MATCH_INVALID"),
        mode: "pve",
        aiDifficulty: "expert",
    });

    assert.equal(result.ok, false);
    assert.equal(result.reason, "INVALID_AI_DIFFICULTY");
    assert.equal(getMatchState("PVE_MATCH_INVALID").reason, "MATCH_NOT_FOUND");
});

test("createMatch는 player별 server bag chunks를 만든다", () => {
    resetMatches();

    const result = createMatch(createPlayingRoom("BAG001"));
    const expectedPieces = ["bar", "eleft", "eright", "ess", "square", "tree", "zee"];

    assert.equal(result.ok, true);
    assert.equal(result.match.players.length, 2);

    result.match.players.forEach((player) => {
        const flattenedBag = player.bagChunks.flat();

        assert.equal(player.bagChunks.length, 3);

        player.bagChunks.forEach((chunk) => {
            assert.equal(chunk.length, 7);
            assert.deepEqual([...chunk].sort(), expectedPieces);
        });
        assert.equal(player.authoritativeState.activePiece.pieceType, flattenedBag[0]);
        assert.deepEqual(player.authoritativeState.pieceQueue, flattenedBag.slice(1));
        assert.equal(player.authoritativeState.pieceIndex, 1);
    });
});

test("createMatch는 player별 최소 authoritative state를 만든다", () => {
    resetMatches();

    const result = createMatch(createPlayingRoom("STATE001"));
    const [hostPlayer, guestPlayer] = result.match.players;
    const flattenedBag = hostPlayer.bagChunks.flat();
    const firstPieceType = flattenedBag[0];
    const expectedSpawnedPiece = {
        pieceType: firstPieceType,
        rotation: 0,
        row: 19,
        col: firstPieceType === "square" ? 4 : 3,
    };

    assert.equal(result.ok, true);
    assert.deepEqual(hostPlayer.authoritativeState, {
        lockDelay: { hasTouchedGround: false, remainingMs: 500, resetCount: 0, lowestRow: 19 },
        board: Array.from({ length: 40 }, () => Array(10).fill(null)),
        activePiece: expectedSpawnedPiece,
        pendingPiece: expectedSpawnedPiece,
        pieceQueue: flattenedBag.slice(1),
        holdPieceType: null,
        holdUsedThisDrop: false,
        score: 0,
        lines: 0,
        phase: "playing",
        gameOver: false,
        combo: -1,
        backToBack: false,
        currentTick: 0,
        pieceIndex: 1,
        pendingGarbageQueue: [],
        spinRotation: null,
    });
    assert.notEqual(hostPlayer.authoritativeState, guestPlayer.authoritativeState);
    assert.notEqual(hostPlayer.authoritativeState.board, guestPlayer.authoritativeState.board);
    assert.notEqual(hostPlayer.authoritativeState.activePiece, guestPlayer.authoritativeState.activePiece);
    assert.notEqual(hostPlayer.authoritativeState.pieceQueue, guestPlayer.authoritativeState.pieceQueue);
    assert.notEqual(hostPlayer.authoritativeState.pendingGarbageQueue, guestPlayer.authoritativeState.pendingGarbageQueue);
});

test("getMatchState는 roomId로 생성된 match를 다시 조회한다", () => {
    resetMatches();

    createMatch(createPlayingRoom("ROOM002"));
    const result = getMatchState("ROOM002");

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.match.roomId, "ROOM002");
});

test("deleteMatch는 roomId에 해당하는 match를 개별 삭제한다", () => {
    resetMatches();

    createMatch(createPlayingRoom("DELETE001"));
    const result = deleteMatch("DELETE001");
    const lookupResult = getMatchState("DELETE001");

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.match.roomId, "DELETE001");
    assert.deepEqual(lookupResult, {
        ok: false,
        match: null,
        reason: "MATCH_NOT_FOUND",
    });
});

test("deleteMatch는 없는 match면 MATCH_NOT_FOUND를 반환한다", () => {
    resetMatches();

    const result = deleteMatch("MISSING_DELETE");

    assert.deepEqual(result, {
        ok: false,
        match: null,
        reason: "MATCH_NOT_FOUND",
    });
});

test("appendPlayerBagChunk는 player의 bagChunks에 새 server bag chunk를 추가한다", () => {
    resetMatches();

    createMatch(createPlayingRoom("BAG002"));
    const result = appendPlayerBagChunk("BAG002", "host-player");
    const expectedPieces = ["bar", "eleft", "eright", "ess", "square", "tree", "zee"];
    const hostPlayer = result.match.players.find(player => player.playerId === "host-player");

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(hostPlayer.bagChunks.length, 4);
    assert.equal(hostPlayer.authoritativeState.pieceQueue.length, 27);
    assert.equal(result.bagChunk.length, 7);
    assert.deepEqual([...result.bagChunk].sort(), expectedPieces);
    assert.deepEqual(hostPlayer.bagChunks[3], result.bagChunk);
    assert.deepEqual(hostPlayer.authoritativeState.pieceQueue.slice(-7), result.bagChunk);
});

test("appendPendingGarbageToOpponent는 server attackLines를 상대 pendingGarbageQueue에 추가한다", () => {
    resetMatches();

    createMatch(createPlayingRoom("GARBAGE_AUTH_001"));
    const result = appendPendingGarbageToOpponent("GARBAGE_AUTH_001", "host-player", {
        lines: 3,
        holeCol: 4,
    });
    const guestPlayer = result.match.players.find(player => player.playerId === "guest-player");

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.targetPlayerId, "guest-player");
    assert.deepEqual(guestPlayer.authoritativeState.pendingGarbageQueue, [
        { lines: 3, holeCol: 4 },
    ]);
});

test("appendPendingGarbageToOpponent는 invalid garbage면 상대 state를 변경하지 않는다", () => {
    resetMatches();

    createMatch(createPlayingRoom("GARBAGE_AUTH_INVALID"));
    const beforeMatch = getMatchState("GARBAGE_AUTH_INVALID").match;
    const guestPlayer = beforeMatch.players.find(player => player.playerId === "guest-player");
    const result = appendPendingGarbageToOpponent("GARBAGE_AUTH_INVALID", "host-player", {
        lines: 0,
        holeCol: 4,
    });

    assert.deepEqual(result, {
        ok: false,
        match: null,
        reason: "INVALID_GARBAGE",
    });
    assert.deepEqual(guestPlayer.authoritativeState.pendingGarbageQueue, []);
});

test("matchService public entry는 authoritative input acknowledgment와 gravity 경계를 노출한다", () => {
    const legacyExport = ["apply", "Authoritative", "Placement", "ToMatchPlayerState"].join("");

    assert.equal(matchService.applyInputToMatchPlayerState, undefined);
    assert.equal(Object.hasOwn(matchService, legacyExport), false);
    assert.equal(typeof matchService.acknowledgeClientInputSequence, "function");
    assert.equal(typeof matchService.applyAuthoritativeInputToMatchPlayerState, "function");
    assert.equal(typeof matchService.applyGravityStepToMatchPlayerState, "function");
    assert.equal(typeof matchService.validateClientInputSequence, "function");
});

test("applyAuthoritativeInputToMatchPlayerState는 move_left를 player authoritativeState에 적용한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("INPUT001"));
    const matchBefore = getMatchState("INPUT001").match;
    const hostPlayer = matchBefore.players.find(player => player.playerId === "host-player");
    hostPlayer.authoritativeState.activePiece = {
        pieceType: "tree",
        rotation: 0,
        row: 20,
        col: 4,
    };
    hostPlayer.authoritativeState.pendingPiece = { ...hostPlayer.authoritativeState.activePiece };

    const result = applyAuthoritativeInputToMatchPlayerState("INPUT001", "host-player", {
        action: "move_left",
        pieceIndex: hostPlayer.authoritativeState.pieceIndex,
    }, gameCore);

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.gameplayResult.ok, true);
    assert.equal(result.gameplayResult.moveIntent.kind, "ok");
    assert.deepEqual(hostPlayer.authoritativeState.activePiece, {
        pieceType: "tree",
        rotation: 0,
        row: 20,
        col: 3,
    });
});

test("applyAuthoritativeInputToMatchPlayerState는 pieceIndex가 다르면 state를 변경하지 않는다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("INPUT_MISMATCH"));
    const matchBefore = getMatchState("INPUT_MISMATCH").match;
    const hostPlayer = matchBefore.players.find(player => player.playerId === "host-player");
    const beforeState = structuredClone(hostPlayer.authoritativeState);

    const result = applyAuthoritativeInputToMatchPlayerState("INPUT_MISMATCH", "host-player", {
        action: "move_left",
        pieceIndex: hostPlayer.authoritativeState.pieceIndex + 1,
        clientSequence: 1,
    }, gameCore);

    assert.equal(result.ok, false);
    assert.equal(result.match.roomId, "INPUT_MISMATCH");
    assert.equal(result.reason, "PIECE_INDEX_MISMATCH");
    assert.deepEqual(hostPlayer.authoritativeState.activePiece, beforeState.activePiece);
    assert.deepEqual(hostPlayer.authoritativeState.pendingPiece, beforeState.pendingPiece);
    assert.deepEqual(hostPlayer.authoritativeState.pieceQueue, beforeState.pieceQueue);
    assert.equal(hostPlayer.lastProcessedClientSequence, 1);
});

test("client input acknowledgment는 player metadata와 snapshot DTO에서 단조 증가한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("INPUT_ACK"));
    const match = getMatchState("INPUT_ACK").match;
    const hostPlayer = match.players.find(player => player.playerId === "host-player");
    const pieceIndex = hostPlayer.authoritativeState.pieceIndex;

    const firstResult = applyAuthoritativeInputToMatchPlayerState("INPUT_ACK", "host-player", {
        action: "move_left",
        pieceIndex,
        clientSequence: 1,
    }, gameCore);
    const secondResult = applyAuthoritativeInputToMatchPlayerState("INPUT_ACK", "host-player", {
        action: "move_right",
        pieceIndex,
        clientSequence: 2,
    }, gameCore);
    const snapshotResult = getAuthoritativePlayerSnapshotDto("INPUT_ACK", "host-player");

    assert.equal(firstResult.ok, true);
    assert.equal(secondResult.ok, true);
    assert.equal(hostPlayer.lastProcessedClientSequence, 2);
    assert.equal(snapshotResult.snapshot.lastProcessedClientSequence, 2);
    assert.equal(
        Object.hasOwn(hostPlayer.authoritativeState, "lastProcessedClientSequence"),
        false,
    );
});

test("처리된 clientSequence 이하 입력은 authoritative state에 다시 적용하지 않는다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("INPUT_ACK_ORDER"));
    const match = getMatchState("INPUT_ACK_ORDER").match;
    const hostPlayer = match.players.find(player => player.playerId === "host-player");
    const pieceIndex = hostPlayer.authoritativeState.pieceIndex;

    const latestResult = applyAuthoritativeInputToMatchPlayerState("INPUT_ACK_ORDER", "host-player", {
        action: "move_left",
        pieceIndex,
        clientSequence: 2,
    }, gameCore);
    const stateAfterLatest = structuredClone(hostPlayer.authoritativeState);
    const staleResult = applyAuthoritativeInputToMatchPlayerState("INPUT_ACK_ORDER", "host-player", {
        action: "move_left",
        pieceIndex,
        clientSequence: 1,
    }, gameCore);

    assert.equal(latestResult.ok, true);
    assert.equal(staleResult.ok, false);
    assert.equal(staleResult.reason, "CLIENT_SEQUENCE_OUT_OF_ORDER");
    assert.equal(hostPlayer.lastProcessedClientSequence, 2);
    assert.deepEqual(hostPlayer.authoritativeState, stateAfterLatest);
});

test("applyAuthoritativeInputToMatchPlayerState는 hard_drop을 player authoritativeState에 적용한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("GAMEPLAY001"));
    const matchBefore = getMatchState("GAMEPLAY001").match;
    const hostPlayer = matchBefore.players.find(player => player.playerId === "host-player");
    hostPlayer.authoritativeState.activePiece = {
        pieceType: "square",
        rotation: 0,
        row: 19,
        col: 3,
    };
    hostPlayer.authoritativeState.pendingPiece = { ...hostPlayer.authoritativeState.activePiece };
    hostPlayer.authoritativeState.pieceQueue = ["tree"];
    hostPlayer.authoritativeState.pieceIndex = 1;

    const result = applyAuthoritativeInputToMatchPlayerState("GAMEPLAY001", "host-player", {
        action: "hard_drop",
        pieceIndex: hostPlayer.authoritativeState.pieceIndex,
    }, gameCore);

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.gameplayResult.ok, true);
    assert.equal(result.gameplayResult.placementResult.lockedPiece.pieceType, "square");
    assert.equal(hostPlayer.authoritativeState.pieceIndex, 2);
    assert.deepEqual(hostPlayer.authoritativeState.activePiece, {
        pieceType: "tree",
        rotation: 0,
        row: 19,
        col: 3,
    });
});

test("internal soft_drop은 expectedTransform 없이 기존 authoritative 규칙을 사용한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("INTERNAL_SOFT_DROP"));
    const match = getMatchState("INTERNAL_SOFT_DROP").match;
    const hostPlayer = match.players.find(player => player.playerId === "host-player");
    hostPlayer.authoritativeState.activePiece = {
        pieceType: "square",
        rotation: 0,
        row: 20,
        col: 4,
    };
    hostPlayer.authoritativeState.pendingPiece = { ...hostPlayer.authoritativeState.activePiece };

    const result = applyAuthoritativeInputToMatchPlayerState("INTERNAL_SOFT_DROP", "host-player", {
        action: "soft_drop",
        pieceIndex: hostPlayer.authoritativeState.pieceIndex,
    }, gameCore);

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(hostPlayer.authoritativeState.activePiece.row, 21);
});

test("applyAuthoritativeInputToMatchPlayerState는 없는 match면 실패 결과를 반환한다", () => {
    resetMatches();

    const result = applyAuthoritativeInputToMatchPlayerState("MISSING", "host-player", {
        action: "hard_drop",
    }, null);

    assert.deepEqual(result, {
        ok: false,
        match: null,
        reason: "MATCH_NOT_FOUND",
    });
});

test("applyAuthoritativeInputToMatchPlayerState는 match에 없는 player면 실패 결과를 반환한다", () => {
    resetMatches();

    createMatch(createPlayingRoom("GAMEPLAY002"));
    const result = applyAuthoritativeInputToMatchPlayerState("GAMEPLAY002", "unknown-player", {
        action: "hard_drop",
    }, null);

    assert.deepEqual(result, {
        ok: false,
        match: null,
        reason: "PLAYER_NOT_FOUND",
    });
});

test("applyAuthoritativeInputToMatchPlayerState는 player authoritativeState가 없으면 실패 결과를 반환한다", () => {
    resetMatches();

    createMatch(createPlayingRoom("GAMEPLAY003"));
    const matchBefore = getMatchState("GAMEPLAY003").match;
    const hostPlayer = matchBefore.players.find(player => player.playerId === "host-player");
    hostPlayer.authoritativeState = null;

    const result = applyAuthoritativeInputToMatchPlayerState("GAMEPLAY003", "host-player", {
        action: "hard_drop",
    }, null);

    assert.equal(result.ok, false);
    assert.equal(result.match.roomId, "GAMEPLAY003");
    assert.equal(result.reason, "AUTHORITATIVE_STATE_NOT_FOUND");
});

test("applyGravityStepToMatchPlayerState는 player authoritativeState에 gravity 1회를 적용한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("GRAVITY001"));
    const matchBefore = getMatchState("GRAVITY001").match;
    const hostPlayer = matchBefore.players.find(player => player.playerId === "host-player");
    hostPlayer.authoritativeState.activePiece = {
        pieceType: "square",
        rotation: 0,
        row: 20,
        col: 3,
    };
    hostPlayer.authoritativeState.pendingPiece = { ...hostPlayer.authoritativeState.activePiece };

    const result = applyGravityStepToMatchPlayerState("GRAVITY001", "host-player", gameCore);
    const snapshotResult = getAuthoritativePlayerSnapshotDto("GRAVITY001", "host-player");

    assert.equal(result.ok, true);
    assert.equal(result.reason, null);
    assert.equal(result.gravityResult.kind, "move");
    assert.deepEqual(hostPlayer.authoritativeState.activePiece, {
        pieceType: "square",
        rotation: 0,
        row: 21,
        col: 3,
    });
    assert.equal(hostPlayer.authoritativeState.currentTick, 1);
    assert.equal(snapshotResult.ok, true);
    assert.equal(snapshotResult.snapshot.tick, 1);
    assert.deepEqual(snapshotResult.snapshot.activePiece, hostPlayer.authoritativeState.activePiece);
});

test("getAuthoritativePlayerSnapshotDto는 pendingGarbageLines만 client snapshot에 포함한다", () => {
    resetMatches();
    createMatch(createPlayingRoom("SNAPSHOT_GARBAGE_001"));
    const match = getMatchState("SNAPSHOT_GARBAGE_001").match;
    const guestPlayer = match.players.find(player => player.playerId === "guest-player");
    guestPlayer.authoritativeState.pendingGarbageQueue.push({ lines: 2, holeCol: 3 });
    guestPlayer.authoritativeState.pendingGarbageQueue.push({ lines: 1, holeCol: 5 });

    const snapshotResult = getAuthoritativePlayerSnapshotDto("SNAPSHOT_GARBAGE_001", "guest-player");

    assert.equal(snapshotResult.ok, true);
    assert.equal(snapshotResult.snapshot.pendingGarbageLines, 3);
    assert.equal(Object.hasOwn(snapshotResult.snapshot, "pendingGarbageQueue"), false);
    assert.equal(Object.hasOwn(snapshotResult.snapshot, "aiPlan"), false);
    assert.equal(Object.hasOwn(snapshotResult.snapshot, "aiDifficulty"), false);
    assert.deepEqual(guestPlayer.authoritativeState.pendingGarbageQueue, [
        { lines: 2, holeCol: 3 },
        { lines: 1, holeCol: 5 },
    ]);
});

test("applyGravityStepToMatchPlayerState는 없는 match면 실패 결과를 반환한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    const result = applyGravityStepToMatchPlayerState("MISSING", "host-player", gameCore);

    assert.deepEqual(result, {
        ok: false,
        match: null,
        reason: "MATCH_NOT_FOUND",
    });
});

test("applyGravityStepToMatchPlayerState는 match에 없는 player면 실패 결과를 반환한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("GRAVITY002"));
    const result = applyGravityStepToMatchPlayerState("GRAVITY002", "unknown-player", gameCore);

    assert.deepEqual(result, {
        ok: false,
        match: null,
        reason: "PLAYER_NOT_FOUND",
    });
});

test("applyGravityStepToMatchPlayerState는 player authoritativeState가 없으면 실패 결과를 반환한다", async () => {
    resetMatches();

    const gameCore = await loadGameCore();
    createMatch(createPlayingRoom("GRAVITY003"));
    const matchBefore = getMatchState("GRAVITY003").match;
    const hostPlayer = matchBefore.players.find(player => player.playerId === "host-player");
    hostPlayer.authoritativeState = null;

    const result = applyGravityStepToMatchPlayerState("GRAVITY003", "host-player", gameCore);

    assert.equal(result.ok, false);
    assert.equal(result.match.roomId, "GRAVITY003");
    assert.equal(result.reason, "AUTHORITATIVE_STATE_NOT_FOUND");
});

test("고정 횟수는 input·lock 만료·gravity commit에서 세며 receipt와 hold는 증가시키지 않는다", async () => {
    const core = await loadGameCore();
    for (const mode of ["hard_drop", "input_expiry", "gravity"]) {
        resetMatches();
        const roomId = `COUNT_${mode}`;
        const { match } = createMatch(createPlayingRoom(roomId));
        const player = match.players[0];
        const state = player.authoritativeState;
        state.activePiece = { pieceType: "square", rotation: 0, row: 38, col: 4 };
        state.pendingPiece = { ...state.activePiece };
        state.lockDelay = { hasTouchedGround: true, remainingMs: mode === "hard_drop" ? 500 : 0, resetCount: 0, lowestRow: 38 };
        player.lockUpdatedAt = performance.now();
        const pieceIndex = state.pieceIndex;
        const result = mode === "gravity"
            ? applyGravityStepToMatchPlayerState(roomId, player.playerId, core, { now: player.lockUpdatedAt, gravityDue: false })
            : applyAuthoritativeInputToMatchPlayerState(roomId, player.playerId,
                { action: mode === "hard_drop" ? "hard_drop" : "move_left", pieceIndex, clientSequence: 1 }, core);
        assert.equal(result.ok, true);
        assert.equal(player.expectedPlacementEventCount, 1, mode);
        recordHumanPlacementReceipt(roomId, player.playerId, 1, pieceIndex);
        recordHumanPlacementReceipt(roomId, player.playerId, 1, pieceIndex);
        assert.equal(player.expectedPlacementEventCount, 1, 'receipt must not count a placement again');
        assert.equal(applyAuthoritativeInputToMatchPlayerState(roomId, player.playerId,
            { action: "hold", pieceIndex: state.pieceIndex, clientSequence: 2 }, core).ok, true);
        assert.equal(player.expectedPlacementEventCount, 1, 'hold is not a placement');
    }
});

test("결과 요약은 로그 집계와 무관하게 고정한 조각과 상대에게 보낸 줄을 센다", async () => {
    const core = await loadGameCore();
    resetMatches();
    const { match } = createMatch(createPlayingRoom("SUMMARY1"));
    const [attacker, defender] = match.players;
    for (const [index, countPlacementEvent] of [undefined, false].entries()) {
        const state = attacker.authoritativeState;
        state.activePiece = { pieceType: "square", rotation: 0, row: 30, col: 4 };
        state.pendingPiece = { ...state.activePiece };
        assert.equal(applyAuthoritativeInputToMatchPlayerState("SUMMARY1", attacker.playerId,
            { action: "hard_drop", pieceIndex: state.pieceIndex, clientSequence: index + 1 }, core,
            { countPlacementEvent }).ok, true);
    }
    appendPendingGarbageToOpponent("SUMMARY1", attacker.playerId, { lines: 4, holeCol: 0 });
    appendPendingGarbageToOpponent("SUMMARY1", attacker.playerId, { lines: 2, holeCol: 1 });

    match.startsAt = 1_000;
    const summary = createMatchSummary(match, 61_000);

    assert.equal(summary.durationMs, 60_000);
    assert.equal(attacker.expectedPlacementEventCount, 1);
    assert.deepEqual(summary.players, [
        { playerId: attacker.playerId, score: attacker.authoritativeState.score, lines: 0, pieces: 2, sentLines: 6 },
        { playerId: defender.playerId, score: 0, lines: 0, pieces: 0, sentLines: 0 },
    ]);

    match.startsAt = null;
    assert.equal(createMatchSummary(match, 61_000).durationMs, 0, "시작 전에 끝난 경기");
});
