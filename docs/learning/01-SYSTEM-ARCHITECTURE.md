# 01. 시스템 아키텍처와 실행 진입점

## A. 학습 목표

이 프로젝트에서 **누가 게임 상태를 바꾸고 누가 그 결과를 표시하는지** 설명한다. 웹 페이지가 열리는 경로, 방 생성부터 시작까지, 멀티플레이 조작 한 건의 왕복을 이어서 읽으면 이후에 어떤 버그가 어느 계층에 속하는지 판단할 수 있다.

- **권장 55분 · 목표 80점 · 핵심 단원.** 진입점 10분, PVP 이벤트 왕복 20분, 상태·저장 경계 10분, 과제와 설명 15분. D의 필수 경로를 먼저 따라가고 인증·운영·AI의 세부는 후속 단원 목차와 연결한다.
- 학습 결과물은 실행 위치를 적은 지도 한 장, `hard_drop`의 호출 순서, 저장 실패 시 경기와 분석 데이터에 미치는 영향을 설명하는 90초 답변이다.
- **분석 기준.** 2026-12-03, `main`의 Git HEAD `78bddf604cf763039d0f05deb2d41cf65e083c21` (`docs(pve): record local imitation rollout and rollback`). 본문의 코드와 줄 번호는 당시의 작업 트리를 읽은 결과다. `init.ts`, `vite.config.mjs`, `multiplayerHandlers.ts`, ticker, 로비·게임 화면과 관련 테스트에 기존 미커밋 변경이 있었다. 커밋만 열어서 비교할 때는 특히 로컬 모방 AI 행의 내용과 그 뒤의 줄 번호가 다를 수 있다.

## B. 사전 지식

| 개념 | 정의와 적용 위치 | 놓치면 생기는 문제 |
| --- | --- | --- |
| 이벤트와 비동기 응답 | 송신 측은 이름과 데이터로 이벤트를 보낸다. 수신 측은 미리 등록한 콜백에서 처리한다. Socket.IO에서 `room:start` 요청과 `room:result` 응답은 별개 이벤트다. 아래 예제의 `queueMicrotask`는 반환과 후속 실행의 순서를 보여 준다. | `emit` 호출이 반환되자마자 경기 시작이 확정됐다고 해석한다. |
| 런타임 입력 검증 | 실행 중 실제 데이터의 구조와 허용 범위를 검사하는 절차다. 서버의 Socket.IO payload는 `unknown`으로 받고 Zod `safeParse`를 통과시킨다. 아래 `parseAction`은 같은 개념을 JavaScript로만 표현한다. | TypeScript의 타입 표기만 보고 외부에서 들어온 값이 안전하다고 판단한다. |
| 상태 소유권과 snapshot | 소유자가 상태를 갱신하고 snapshot은 특정 시점의 내용을 읽기 위한 사본이다. 멀티에서는 서버 `MatchPlayer`의 상태가 판정 원본이고 브라우저 runtime은 그 결과를 받아 표시하거나 로컬 예측을 보정한다. | 사본을 변경한 결과를 서버 판정으로 설명하거나 과거 snapshot으로 화면의 최신 예측을 덮는다. |
| 빌드 산출물과 진입점 | 진입점은 실행이 시작되는 파일이며 산출물은 빌드가 만든 실행용 파일이다. 이 프로젝트의 Node 프로세스는 `dist/server/app.js`에서 시작하고 Vite는 페이지별 HTML과 자산을 `dist/client`에 만든다. 아래 `require.main` 예제는 실행과 import의 차이를 보여 준다. | 소스에서 고친 줄을 실행 중인 이전 `dist`에서 찾거나 Vite에 Express의 정적 파일을 기대하게 된다. |

다음 네 예제는 서로 독립적이다. 첫 예제는 콜백이 현재 호출 이후에 실행되는 순서를 보여 준다. `queueMicrotask`는 실행 순서를 관찰하기 위해 쓴 것으로, 네트워크 왕복은 구현하지 않는다.

```javascript
queueMicrotask(() => console.log("처리 결과"));
console.log("요청 반환");
```

검증 전에는 속성이 있어도 허용된 값인지 알 수 없다.

```javascript
function parseAction(value) {
    return value?.action === "right" ? { action: "right" } : null;
}
console.log(parseAction({ action: "right" }));
console.log(parseAction({ action: 42 })); // null
```

snapshot은 원천 상태가 나중에 바뀌어도 이전 값으로 남는다.

```javascript
const owner = { col: 0 };
const snapshot = { col: owner.col };
owner.col += 1;
console.log(snapshot.col, owner.col); // 0 1
```

실행 명령이 어떤 파일을 진입점으로 삼는지 다음 선언으로 관찰할 수 있다. 임시 디렉터리에서 파일에 저장한 뒤 `node app-entry.cjs`로 실행하면 `true`가 출력된다. 표준 입력으로 실행할 때는 파일 진입점이 없으므로 `false`다.

```javascript
console.log(require.main === module);
```

Spring Boot 경험이 있다면 `src/server/init.ts`는 앱과 프로세스 자원을 조립하는 시작점, `src/server/sockets/`는 이벤트 요청을 받는 컨트롤러에 비유할 수 있다. 실제 코드는 `init.ts`에서 서비스의 저장 함수를 주입하고, handshake를 통과한 소켓마다 callback을 등록한다. [서버 조립](../../src/server/init.ts#L70), [handler 등록](../../src/server/sockets/index.ts#L260)

## C. 전체 실행 흐름

### 실행 표면과 책임

| 위치 | 책임과 의존 관계 |
| --- | --- |
| 루트 `package.json`, `scripts/build.js`, `vite.config.mjs` | `npm run dev:server`는 서버만 빌드해 Node에서 실행한다. `npm run dev`는 Vite 페이지를 제공하며 기본 backend로 `/socket.io`의 polling·upgrade와 `/_features/human-imitation` 요청을 프록시한다. `npm run build`는 Vite 빌드, 서버 TS 컴파일, asset·SQL 복사를 하고 `npm start`는 만들어진 서버를 실행한다. [명령](../../package.json#L5), [프록시](../../vite.config.mjs#L30), [빌드](../../scripts/build.js#L46) |
| `src/client/pages/` | `index`, `multiLobby`, `tetrisSingle`, `tetrisMulti` 각각의 HTML이 해당 TSX를 실행한다. React는 페이지 전환, 구독의 생성·정리, HUD를 담당한다. 싱글·멀티 게임은 각각 runtime을 만들며 HUD는 표시용 snapshot을 구독한다. [네 HTML](../../vite.config.mjs#L47), [싱글](../../src/client/pages/tetrisSingle.tsx#L84), [멀티](../../src/client/pages/tetrisMulti.tsx#L392) |
| `src/client/game/` | `state/`는 상태·직렬화, `core/`는 충돌·이동·고정·줄·공격 판정, `runtime/`은 입력·timer·상태 적용, `entry/`는 페이지와 멀티 세션 조립, `render/`와 `ui/`는 표시를 맡는다. 서버는 `gameCoreLoader`로 DOM에 의존하지 않는 core 모듈 묶음을 로드한다. [브라우저 runtime](../../src/client/game/runtime/tetris.ts#L256), [서버 loader](../../src/server/services/gameCoreLoader.ts#L5) |
| `src/client/net/`, `src/shared/`, `src/server/sockets/` | `roomClient`는 브라우저 transport 및 이벤트 어댑터다. `socketContracts.mjs`는 양방향 payload의 런타임 schema를, `socketContractTypes.d.ts`는 타입 경계를 제공한다. 서버 socket handler는 인증된 주체와 payload를 받아 서비스를 호출하고 송신 대상을 정한다. [클라이언트 검증](../../src/client/net/roomClient.ts#L231), [계약](../../src/shared/socketContracts.mjs#L200), [서버](../../src/server/sockets/index.ts#L104) |
| `src/app.ts`, `src/server/init.ts`, `src/server/services/` | Node 진입점에서 Express와 Socket.IO가 같은 HTTP 서버 위에 조립된다. Express는 정적 페이지와 기능 상태 API, 404·오류 응답을 제공한다. 서비스는 세션·방·경기·tick·AI 정책을 담당한다. [진입](../../src/app.ts#L3), [조립](../../src/server/init.ts#L20), [서비스 등록](../../src/server/sockets/index.ts#L104) |
| `src/server/validators/`, `repositories/`, `db/` | 로그 입력 검증, 저장 방식별 I/O, PostgreSQL 접속·canonical event·migration을 다룬다. `runtimeEventStorage`가 서버 부팅 시 저장 방식 하나를 선택한다. [저장소 조립](../../src/server/services/runtimeEventStorage.ts#L150), [migration](../../src/server/db/migrate.ts#L153) |
| `test/`, `e2e/`, `test-artifact/`, `test-integration/` | Node 단위·handler·서버 테스트, Playwright Chromium 사용자 흐름, 배포 산출물·release 계약, 실제 PostgreSQL 계약을 각각 확인한다. [검증 스크립트](../../scripts/verify.sh#L8), [Playwright 설정](../../playwright.config.cjs#L23), [DB 통합](../../test-integration/postgresSchemaRepository.js#L2127) |

### 상태의 원천

| 데이터 모델 | 상태를 소유하는 곳과 읽기 표현 |
| --- | --- |
| `RoomState`, `RoomPlayer` | `roomService`의 `Map`이 방과 멤버십, 방장, `waiting`/`playing`/`finished`를 소유한다. `createRoomPublicDto`가 공개 응답을 만든다. Socket.IO room은 구독한 소켓에게 메시지를 전달하는 그룹이다. [방 모델](../../src/server/services/roomService.ts#L18), [공개 DTO](../../src/server/services/roomPublicDto.ts#L32) |
| `MatchState`, `MatchPlayer`, `AuthoritativePlayerState` | `matchService`의 `Map`에서 방 ID로 현재 경기를 찾는다. 매 경기의 `gameId`가 있고 참가자별 bag·보드·활성 조각·점수·garbage·lock delay·마지막 처리한 입력 sequence를 보관한다. 서버에서 브라우저로 공개 snapshot을 내보낸다. [타입](../../src/server/services/matchService.ts#L57), [경기 생성](../../src/server/services/matchService.ts#L204), [snapshot](../../src/server/services/matchService.ts#L936) |
| `GameState`, 표시용 snapshot | 싱글의 게임 진행은 브라우저 runtime이 소유한다. 멀티의 내 보드는 같은 runtime의 예측 값을 쓰고, 상대 runtime은 서버 snapshot을 표시한다. React HUD는 `useSyncExternalStore`로 구독한다. 규칙상 보드는 40행×10열이며 20행이 보이고 20행은 버퍼다. [클라이언트 상태](../../src/client/game/state/stateFactory.ts#L32), [보드 크기](../../src/client/game/state/config.ts#L7), [HUD](../../src/client/pages/tetrisSingle.tsx#L26) |
| 세션과 연결, `PlayerSessionContext` | 서버 메모리에서 플레이어와 활성 socket ID·generation 및 토큰 digest를 추적한다. 브라우저는 새 페이지나 재접속에 쓸 credential을 `sessionStorage`에서 읽는다. [세션](../../src/server/services/playerSessionService.ts#L99), [브라우저](../../src/client/net/roomClient.ts#L145) |
| `CanonicalGameEvent`와 `tetris_analytics.game_events` | PostgreSQL에 저장되는 분석 이벤트에는 `event_id`, 경기·조각 식별 정보, schema version·신뢰 수준·payload 등이 있다. 시작, 배치 결정, 종료 기록을 읽을 수 있다. 실시간 상태 조회는 위 서비스들의 메모리에서 이뤄진다. [canonical 타입](../../src/server/db/canonicalGameEvent.ts#L39), [migration SQL](../../src/server/db/migrations/001_game_events.sql#L1) |

### PVP 한 판의 시간 순서

브라우저와 서버 사이의 화살표는 네트워크 메시지를 나타낸다. 서비스 호출과 상태 갱신은 서버 코드 안에서 일어난다. 입력 중 기다리는 지점은 queue와 core 로딩이며, 경기 시작·종료 로그 저장은 별도의 비동기 부작용이다.

```mermaid
sequenceDiagram
    participant H as 방장 브라우저
    participant G as 상대 브라우저
    participant S as HTTP와 Socket.IO
    participant R as 세션과 방 서비스
    participant M as 경기와 ticker
    participant L as 분석 이벤트 저장소

    H->>S: HTTP GET /로 홈 열기
    S-->>H: 빌드된 HTML과 자산 제공
    H->>S: 로비 socket 연결과 handshake
    S->>R: 세션 발급 또는 재개
    S-->>H: session:ready
    H->>S: room:create
    S->>R: waiting 방 생성
    S-->>H: room:result
    Note over G,S: 상대도 인증 후 참가
    G->>S: room:join
    S->>R: 멤버십 갱신
    S-->>G: room:result
    S-->>H: room:updated
    H->>S: room:start
    S->>R: 방장과 참가자 확인 후 playing
    S-->>H: room:result와 room:updated
    S-->>G: room:updated
    S->>M: match 생성과 ticker 등록
    S-->>L: game_start 저장 요청
    Note over H,G: playing 결과를 보고 각자 게임 페이지로 이동
    H->>S: 재개 인증 후 game:join
    S-->>H: game:join:result
    G->>S: 재개 인증 후 game:join
    S->>M: 마지막 human 준비 시 startsAt 설정
    S-->>G: game:join:result
    S-->>H: game:countdown
    S-->>G: game:countdown
    H->>H: 시작 후 로컬 hard_drop 예측
    H->>S: game:input
    alt 서버 상태 판정 후 snapshot 발행
        S->>M: 입력 검증 후 player mutation queue에서 서버 판정
        M-->>S: authoritative snapshot
        S-->>H: 내 snapshot 확인과 보정
        S-->>G: 상대 snapshot 적용
        S-->>H: game:input:result
    else snapshot 발행 전 요청 거부
        S-->>H: 실패 game:input:result
    end
    Note over M: 입력이 없어도 ticker가 gravity와 고정을 진행
    M-->>S: 종료 시 match:finish 정보
    S-->>H: 결과 표시
    S-->>G: 결과 표시
    M-->>L: game_over 저장 요청
```

성공한 입력의 요청자는 `game:input:result`도 받는다. `room:start`에서 방 상태가 `playing`이 된 뒤에도 준비와 카운트다운을 지나야 조작이 시작된다. 실제 PVP 연결은 방 코드 또는 초대 링크로 이뤄진다. `joinRoom`은 방 ID로 멤버를 합치며, 로비와 socket 등록에서 자동 매칭 큐로 이어지는 경로는 찾지 못했다. PVE는 방을 만들 때 슬롯에 서버 AI를 넣는다. [시작과 참가](../../src/server/sockets/multiplayerHandlers.ts#L439), [방 생성·참가](../../src/server/services/roomService.ts#L205), [초대 처리](../../src/client/pages/multiLobby.tsx#L191)

PVE에서 ticker는 AI 플레이어의 차례에 `pveAiPlayerService.processAiStep`을 부른다. 기본 휴리스틱과 V4 경로에서 AI가 선택한 배치 계획은 행동으로 쪼개지고 `applyAuthoritativeInputToMatchPlayerState`에 들어간다. 로컬 모방 preview는 ticker의 별도 분기를 거친다. `package.json`의 `dataset:export`, `dataset:evaluate`, `model:compare-placement-parity`는 배치 로그 분석과 오프라인 평가 도구의 진입점이다. [ticker의 AI 분기](../../src/server/services/authoritativeTickerService.ts#L512), [AI 행동 적용](../../src/server/services/pveAiPlayerService.ts#L499), [분석 명령](../../package.json#L24)

### 분석 저장과 배포의 위치

```mermaid
flowchart LR
    B[브라우저] -->|HTTPS와 Socket.IO| C[Caddy]
    C -->|app 5500| A[Node HTTP 서버]
    A --> M[메모리 세션과 방 및 경기]
    A --> W[이벤트 저장 인터페이스]
    W -->|운영 Compose| P[(PostgreSQL 분석 이벤트)]
    W -->|로컬 기본 또는 명시 설정| J[(JSONL 파일)]
    P --> V[(PostgreSQL 데이터 볼륨)]
```

저장소는 실행 설정에 따라 P와 J 중 한 곳을 쓴다. 공개용 Compose에서는 Caddy가 80·443을 공개하고 앱과 PostgreSQL을 내부 네트워크로 연결한다. 앱 이미지는 빌드 산출물과 production 의존성을 복사해 `node` 사용자로 실행하며, `/`에 대한 HTTP 요청을 healthcheck로 쓴다. PostgreSQL 스키마 준비 검사는 앱 시작 시 따로 수행된다. CI에는 `fast`, `browser`, `docker`, `postgres` job이 있으며, 배포 workflow는 수동으로 실행해 지정 릴리스의 CI 근거와 artifact를 확인하고 원격 환경을 교체·검사한다. [Caddy](../../Caddyfile#L1), [Compose](../../compose.production.yml#L9), [Docker](../../Dockerfile#L20), [저장소 부팅](../../src/server/services/runtimeEventStorage.ts#L150), [CI](../../.github/workflows/ci.yml#L17), [배포](../../.github/workflows/deploy-production.yml#L3)

## D. 실제 코드 탐색 경로

| 순서 | 경로 · 줄 · 검색 키워드 | 누가 부르고 다음에 어디로 가는가 |
| --- | --- | --- |
| 1 | `package.json` 5행 · `dev:server`, `start` → `scripts/build.js` 46행 · `build` | npm에서 빌드의 두 호출과 산출물 위치를 찾는다. 브라우저 시작점은 `vite.config.mjs`의 `rollupOptions.input`, 서버는 `src/app.ts`다. [npm](../../package.json#L5), [빌드](../../scripts/build.js#L46), [Vite](../../vite.config.mjs#L43) |
| 2 | `src/app.ts` 3행 → `src/server/init.ts` 20·70행 · `startServer` | `app.ts`의 import로 조립이 실행된다. `startServer`는 저장 방식 준비를 기다린 후 `registerSocketHandlers`를 호출하고 listen한다. [진입](../../src/app.ts#L3), [조립](../../src/server/init.ts#L70) |
| 3 | `src/client/pages/multiLobby.tsx` 213·494·522·529행 · `onRoomUpdated`, `requestStartGame`, `requestJoinRoom`, `requestCreateRoom` | 로비 콜백과 버튼이 `roomClient`를 부른다. `roomClient.ts` 443·468·538행에서 이벤트 문자열을 찾아 서버 등록을 검색한다. [로비](../../src/client/pages/multiLobby.tsx#L213), [어댑터](../../src/client/net/roomClient.ts#L443) |
| 4 | `src/server/sockets/index.ts` 104·144·260행 · `registerSocketHandlers`, `socketServer.use`, `session:ready` → `src/server/sockets/multiplayerHandlers.ts` 300·338·439행 · `room:create`, `room:join`, `room:start` | transport 검사 뒤 서버 미들웨어가 세션을 인증한다. 연결 콜백은 handler를 등록한다. `room:start`는 `roomService.startGame`을 호출하고, 성공하면 `matchService.createMatch`와 `startRoomTicker`를 부른다. [세션](../../src/server/sockets/index.ts#L144), [시작](../../src/server/sockets/multiplayerHandlers.ts#L439), [match](../../src/server/services/matchService.ts#L204) |
| 5 | `src/client/pages/tetrisMulti.tsx` 746·815·849행 · `requestGameJoin`, `onGameJoinResult`, `startMultiplayerGame` → 서버 `multiplayerHandlers.ts` 481행 · `game:join` | 게임 페이지가 인증 후 참가를 요청한다. 서버의 `markMatchPlayerReady`와 `createGameJoinMatchDto`를 읽고, 응답으로 두 runtime을 만드는 `multiplayerGameSession.ts` 126행으로 돌아온다. [게임 페이지](../../src/client/pages/tetrisMulti.tsx#L746), [참가](../../src/server/sockets/multiplayerHandlers.ts#L481), [세션](../../src/client/game/entry/multiplayerGameSession.ts#L126) |
| 6 | `src/client/game/runtime/tetris.ts` 531행 · `drainInputQueue` → `src/client/game/entry/multiplayerGameSession.ts` 366행 · `handleLocalInputOutcome` | 브라우저 runtime에서 적용된 입력의 결과가 멀티 세션으로 들어간다. `roomClient.sendGameInput`을 통해 `game:input`을 보내는 위치와 `clientSequence` 생성 위치를 따라간다. [runtime](../../src/client/game/runtime/tetris.ts#L531), [세션](../../src/client/game/entry/multiplayerGameSession.ts#L366), [전송](../../src/client/net/roomClient.ts#L575) |
| 7 | `src/server/sockets/multiplayerHandlers.ts` 713·545행 · `game:input`, `processGameInput` → `matchService.ts` 583행 · `applyAuthoritativeInputToMatchPlayerState` | handler에서 검증과 두 종류의 queue 경계를 본다. 서버 게임 로직은 `playerGameplayStep.ts` 103·350행과 DOM 없는 game core를 호출한다. [입력](../../src/server/sockets/multiplayerHandlers.ts#L713), [경기](../../src/server/services/matchService.ts#L583), [판정](../../src/server/services/playerGameplayStep.ts#L103) |
| 8 | `src/server/services/authoritativeTickerService.ts` 239·345·475행 · `startRoomTicker`, `tickRoom`, `processDuePlayer` | 입력 없이 시작하는 다른 경로다. `startsAt`과 중복 실행 guard를 읽고 `applyGravityStepToMatchPlayerState` 호출을 찾는다. 입력과 timer가 만나는 queue를 7번과 대조한다. [ticker](../../src/server/services/authoritativeTickerService.ts#L345), [gravity](../../src/server/services/matchService.ts#L815) |
| 9 | `src/client/game/entry/multiplayerGameSession.ts` 604·672행 · `handleOwnAuthoritativeSnapshot`, `receiveAuthoritativeSnapshot` | 서버의 `getAuthoritativeSnapshotPayload`가 만든 room·game·player 기준 데이터를 받는다. 내 입력이 남아 있으면 보류하는 경로를 찾고 `evaluateOwnSnapshotCorrection`과 `applySnapshot`으로 이어 간다. [공개 payload](../../src/server/services/matchService.ts#L978), [수신](../../src/client/game/entry/multiplayerGameSession.ts#L672), [보정](../../src/client/game/runtime/snapshotCorrection.ts#L100) |
| 10 | `src/server/services/authoritativeMatchFinish.ts` 98행 · `finishAuthoritativeMatch` → `runtimeEventStorage.ts` 237행 · `save` | 승패가 확정되면 ticker를 멈추고 경기·이벤트를 정리한다. 로그의 수명은 저장 interface에서 이어지고 PostgreSQL 모드는 `projectGameEventLog`와 `repository.append`를 부른다. [종료](../../src/server/services/authoritativeMatchFinish.ts#L98), [저장](../../src/server/services/runtimeEventStorage.ts#L237), [projection](../../src/server/services/gameEventProjector.ts#L398) |

싱글의 짧은 경로는 `tetrisSingle.html` → `SingleGamePage`의 effect → `createTetrisRuntime` → `attachKeyboardInput`·`init` → `drainInputQueue`·`processTick`이다. `dispose`까지 읽으면 접속 상태를 전제로 하지 않고 실행되는 이유를 설명할 수 있다. 순서 4의 인증과 10의 DB는 각각 08과 07에서 깊게 다룬다. [싱글 HTML](../../src/client/pages/tetrisSingle.html#L41), [effect](../../src/client/pages/tetrisSingle.tsx#L96), [tick](../../src/client/game/runtime/tetris.ts#L708)

## E. 핵심 코드 독해

### 1. 조립 시간과 요청 시간

`startServer(): Promise<void>`는 프로세스 환경에서 저장 모드와 로컬 preview 옵션을 얻고 `await createRuntimeEventStorage()`로 준비를 확인한다. 준비가 끝나면 저장 함수 두 개를 handler에 주입하고 종료 함수와 `SIGTERM` 처리기를 등록한 뒤 listen한다. 이유가 있는 시작 실패는 마지막 `.catch`에서 처리한다. 반면 요청마다 실행되는 것은 Express route나 `clientSocket.on(...)`의 콜백이다. 실행 중 코드를 디버깅할 때 `await`에서 멈췄는지, listen은 성공했고 handler가 실패했는지 먼저 나눈다. [부팅과 실패 처리](../../src/server/init.ts#L70)

### 2. 방의 `playing`과 실제 경기 시작

`startGame(roomId, playerId): RoomResult`는 도메인 멤버십, 현재 `status`, 방장, 참가자 구성을 검사한다. 실패는 `reason`에 담고, 성공하면 같은 방의 `status`를 `playing`으로 바꾼다. 이 상태를 본 로비는 게임 페이지로 이동한다. `createMatch(room, { waitForPlayers })`는 `gameId`와 플레이어별 bag·초기 상태를 만들고 match `Map`을 갱신한다. `game:join` 이후 `markMatchPlayerReady`가 참가한 human을 세어 마지막 준비 시점에 `startsAt`을 채운다. 같은 흐름의 이벤트 emit은 응답 전송이며, 준비·카운트다운의 완료는 후속 브라우저 연결과 서버 시간에 달려 있다. [방 시작](../../src/server/services/roomService.ts#L398), [경기 준비](../../src/server/services/matchService.ts#L272), [로비 전환](../../src/client/pages/multiLobby.tsx#L217)

### 3. 입력 검증에서 한 조각의 고정까지

| 코드 단위 | 입력과 반환 | 분기·갱신·실패 |
| --- | --- | --- |
| `handleLocalInputOutcome` | 브라우저의 `InputOutcomeRecord`를 받고 `void`를 반환한다. | 로컬에 적용된 조각 입력만 보낸다. `nextClientSequence`가 요청 순서를 표현하고, 성공적으로 발행한 것만 `pendingServerInputs`에 넣는다. hold는 transform 없이, 그 외 허용 경로는 `expectedTransform`을 만들어 보낸다. `emit` 반환은 서버 처리 결과를 기다리지 않는다. [소스](../../src/client/game/entry/multiplayerGameSession.ts#L366) |
| `game:input` → `processGameInput` | 외부 값 `unknown`을 검증해 `GameInputPayload`로 좁힌다. 처리 콜백은 Promise, 브라우저 응답은 `game:input:result`다. | 활성 socket·입력 빈도·schema를 확인하고, socket당 backlog를 최대 120개로 제한한다. socket별 Promise chain은 그 socket의 입력 순서를, room/player queue는 해당 플레이어의 입력과 gravity 갱신 순서를 지킨다. queue를 기다리는 동안 세션이 바뀔 수 있어 쓰기 전에 다시 검사한다. 예외 시 `AUTHORITATIVE_INPUT_FAILED` 경로를 확인한다. [등록](../../src/server/sockets/multiplayerHandlers.ts#L713), [처리](../../src/server/sockets/multiplayerHandlers.ts#L545), [queue](../../src/server/services/authoritativePlayerMutationQueue.ts#L19) |
| `applyAuthoritativeInputToMatchPlayerState` → `applyAuthoritativeInput` | 방·플레이어·`AuthoritativeInput`·`GameCore`를 받아 `MatchResult`를 돌려준다. 하위 함수는 `GameplayResult`를 만든다. | `pieceIndex`는 어느 조각의 입력인지, `clientSequence`는 처리 순서를 나타낸다. `expectedTransform`의 `pieceType`·`rotation`·`col`이 맞는지 확인하며, 고정 가능 입력의 불일치는 고정 전에 차단한다. 이동·회전의 결과 불일치는 서버가 계산한 상태를 유지한 채 보정을 요청할 수 있다. 락 유예가 먼저 만료되는 경우도 처리한다. [경기 판정](../../src/server/services/matchService.ts#L583), [액션 분기](../../src/server/services/playerGameplayStep.ts#L103) |
| `lockPieceAndSpawnNext` → snapshot 및 게임 종료 | 서버 상태와 확정할 조각을 받아 배치 결과를 낸다. 보드·점수 등 갱신은 동기적이다. | 조각 고정, T-Spin 판정에 필요한 상태, 줄 삭제, 공격·상쇄, 남은 garbage, 새 조각 및 종료 조건을 따라간다. 공격이 있으면 상대 queue도 바뀌고 handler는 그 상대의 snapshot을 알린다. 끝난 판은 중복 종료를 막은 뒤 공개 결과를 emit하고 실행 중 match를 정리한다. [고정 로직](../../src/server/services/playerGameplayStep.ts#L350), [공격과 emit](../../src/server/sockets/multiplayerHandlers.ts#L654), [종료](../../src/server/services/authoritativeMatchFinish.ts#L118) |

공유 `core` 함수의 반환값과 메모리의 실제 변경은 호출별로 읽는다. 예를 들어 `resolveMoveAttempt`는 다음 상태를 반환하고 `lockPieceOnBoard`는 전달받은 보드에 조각을 쓴다. 두 모듈 모두 DOM·소켓 없이 호출할 수 있다. [이동 판정](../../src/client/game/core/step.ts#L111), [보드 변경](../../src/client/game/core/board.ts#L62)

### 4. 내 화면의 보정과 상대 화면

`handleOwnAuthoritativeSnapshot(snapshot: MatchSnapshot): void`는 먼저 서버 `gameOver`를 처리한다. 정상 진행 중에는 오래된 sequence와 tick을 걸러내고 acknowledgment까지의 pending 요청을 정리한다. 남은 입력이 있으면 snapshot을 보류하고 pending garbage 표시를 갱신한다. 큐가 비면 `evaluateOwnSnapshotCorrection`의 결과에 따라 전체 상태를 적용하거나, 같은 활성 조각에서 제한적으로 회전 이력과 lock delay를 동기화한다. 상대 runtime은 검증을 통과한 상대 snapshot을 곧바로 적용한다. 이 경로의 차이는 두 브라우저가 동시에 화면을 그려도 최종 승패와 공격의 판정 지점이 한 곳에 있게 한다. [수신과 보류](../../src/client/game/entry/multiplayerGameSession.ts#L604), [보정 판정](../../src/client/game/runtime/snapshotCorrection.ts#L100), [활성 조각 동기화](../../src/client/game/runtime/tetris.ts#L1674)

별도로 `onGameInputResult`에서 `PREDICTION_DIVERGED`를 받으면 `applyForcedOwnSnapshot`이 응답 snapshot과 sequence의 유효성을 검사한다. 최신 보정이라면 pending 입력과 보류 snapshot을 정리하고 로컬 입력 큐·연출을 취소하며 서버 상태를 적용한다. [실패 응답 처리](../../src/client/game/entry/multiplayerGameSession.ts#L747), [강제 보정](../../src/client/game/entry/multiplayerGameSession.ts#L566)

### 5. 세션·저장·운영 경계

- **연결과 요청.** `createSocketServerOptions`의 Origin 검사, `registerSocketHandlers`의 handshake schema와 세션 발급·회전, handler의 활성 generation과 방 멤버십 확인이 별도 단계다. 토큰이 있는 재개는 해시를 비교하고 새 소켓이 권한을 받으면 이전 소켓이 교체된다. 닉네임은 표시와 세션 시작에 쓰이고, 방 시작 권한은 서버의 플레이어 식별자와 방장 값으로 확인한다. HTTP 응답에는 CSP 등의 헤더를 적용한다. [전송 경계](../../src/server/socketSecurity.ts#L61), [세션](../../src/server/services/playerSessionService.ts#L198), [인가](../../src/server/sockets/multiplayerHandlers.ts#L252), [HTTP 보안](../../src/server/httpSecurity.ts#L57)
- **이벤트 저장.** `createRuntimeEventStorage`가 선택한 저장 함수는 `unknown` 로그를 받아 `Promise<LogSaveResult>`를 반환한다. PostgreSQL 경로는 canonical projection, 시작 시 migration version 확인, 제한된 in-flight와 일시 오류 재시도를 거친다. `ON CONFLICT DO NOTHING` 뒤 기존 식별자·해시와 비교해 동일 이벤트와 충돌을 판별한다. `game_start`/`game_over`의 DB 응답은 실시간 판정을 막지 않는다. 별도 placement 로그 handler는 검증·receipt 확인 뒤 저장을 기다려 `game:log:result`를 보낸다. receipt는 서버가 기록한 배치와 보고를 연결하고, `trust_level`은 payload의 출처를 남긴다. [저장 함수](../../src/server/services/runtimeEventStorage.ts#L192), [SQL과 repository](../../src/server/repositories/postgresEventRepository.ts#L11), [placement 로그](../../src/server/sockets/multiplayerHandlers.ts#L772)
- **프로세스 종료.** `SIGTERM`은 `createServerShutdown`으로 연결된다. 이벤트 생산·신규 쓰기를 차단하고 in-flight 저장을 제한 시간 동안 기다린 뒤 pool과 Socket.IO·HTTP를 닫는다. room·match·session은 프로세스의 메모리에 있으므로 재기동 뒤 이어 하려면 새로운 영속 상태 설계가 필요하다. [등록](../../src/server/init.ts#L83), [shutdown](../../src/server/serverShutdown.ts#L18)

## F. 능동적 코드 독해 과제

1. `npm start` 실행 직후 DB 준비가 실패하면 `server.listen`까지 갈 수 있는가? `createRuntimeEventStorage`와 `startServer`에서 호출 순서와 로그 코드 후보를 찾아라.
2. `room:start` 응답이 성공했는데 바로 보드가 움직이지 않는다. 방 `status`, `startsAt`, 게임 페이지의 `game:join`, ticker의 조건을 연결해 정상일 수 있는 이유를 찾아라.
3. A가 로컬에서 hard drop을 보았는데 서버에서 다른 열의 조각이 활성 상태였다. 어떤 `expectedTransform`을 보내며, 어느 분기가 보드를 바꾸기 전에 실행되는가? 서버 실패 응답과 양쪽 보드의 다음 동작을 설명하라.
4. “분석 이벤트 중복 저장을 방지해 달라”와 “경기 재시작 후 이어 하게 해 달라”를 받았다. 각각 수정 후보 파일 두 곳과, 검증에 필요한 관측값을 찾아라.

<details>
<summary>원본 코드에서 위치를 찾은 뒤 열어보는 해설</summary>

1. PostgreSQL 모드에서 readiness 실패 시 저장소 조립이 실패하고 startup의 `.catch`로 이어진다. `POSTGRES_EVENT_STARTUP_FAILED`와 listen 직전의 `await`를 찾는다. [조립](../../src/server/services/runtimeEventStorage.ts#L150), [호출](../../src/server/init.ts#L70)
2. 방은 이미 `playing`일 수 있다. 두 human이 게임 페이지에서 준비하기 전에는 `startsAt`이 `null`이며 공통 시작 시각이 미래인 동안에도 ticker가 진행하지 않는다. [참가](../../src/server/sockets/multiplayerHandlers.ts#L481), [준비](../../src/server/services/matchService.ts#L272), [ticker](../../src/server/services/authoritativeTickerService.ts#L345)
3. hard drop의 비교값은 입력 전 조각의 `pieceType`·`rotation`·`col`이다. 서버는 불일치를 `PREDICTION_DIVERGED`로 응답하고 snapshot을 곁들인다. 요청자에게 돌아온 최신 실패 응답은 `applyForcedOwnSnapshot`으로 적용된다. 상대는 서버 snapshot을 표시한다. [transform 생성](../../src/client/game/entry/multiplayerGameSession.ts#L343), [서버 판정](../../src/server/services/matchService.ts#L633), [분기와 응답](../../src/server/sockets/multiplayerHandlers.ts#L627), [강제 보정](../../src/client/game/entry/multiplayerGameSession.ts#L566)
4. 첫 요청은 canonical identity와 repository의 멱등 INSERT·충돌 처리부터 본다. 같은 이벤트의 반복 삽입과 같은 식별자에 다른 내용이 들어오는 경우를 검사한다. 두 번째는 방과 경기 상태의 메모리 저장부터 본다. 동일 `gameId`의 보드·bag·sequence가 프로세스 교체 뒤 복원되는지 확인하고, 세션과 ticker가 어느 시점에 다시 진행되어야 하는지 적는다. [canonical event](../../src/server/db/canonicalGameEvent.ts#L395), [repository](../../src/server/repositories/postgresEventRepository.ts#L137), [방 메모리](../../src/server/services/roomService.ts#L18), [경기 메모리](../../src/server/services/matchService.ts#L168)

</details>

## G. 설계와 트레이드오프

| 풀려는 문제 | 코드에서 확인한 선택과 효과 | 대안·한계·검증 방향 |
| --- | --- | --- |
| 입력 지연과 최종 상태 일치 | 클라이언트는 즉각 예측하고 서버는 같은 규칙으로 다시 판정한다. 입력 순서·조각 번호·snapshot을 사용한다. | 서버 응답 후에만 화면을 바꾸면 보정 구현은 줄지만 입력 왕복 지연이 보인다. 입력 replay나 delta snapshot을 도입하면 추가 이력과 수렴 테스트가 필요하다. 현재 full snapshot의 실제 대역폭은 플레이 패턴·지연별 계측이 필요하다. |
| timer와 입력의 순서 | room/player 단위 mutation queue와 ticker의 중복 실행 guard가 있다. 서버가 입력과 gravity를 함께 처리한다. | 단일 방 이벤트 루프는 처리 순서를 한곳에서 볼 수 있지만 방 안 모든 요청이 공통 병목을 나눈다. 현 queue의 키가 방 전체 lock을 뜻하는지 확인하려면 상대 garbage를 쓰는 지점과 동시 공격 테스트를 함께 본다. |
| 낮은 명령 처리 지연과 분석 데이터 보존 | 경기는 메모리에서 진행하고 로그 write는 single sink로 제한한다. 일시적 장애는 제한된 재시도 범위에서 처리된다. | DB를 경기 상태 원본으로 사용하면 재기동 때 복구할 기반이 생기지만 write 지연·동시성·복구 순서가 복잡해진다. durable outbox를 쓰면 로그 유실 가능성을 줄일 수 있고 추가 영속 자원과 소비 상태가 필요하다. 현재는 로그 저장이 실패하거나 프로세스가 중단되면 개별 이벤트가 빠질 수 있다. |
| 배포가 단순한 실시간 서비스 | 단일 앱 프로세스에 세션, 룸, ticker가 있고 Caddy·PostgreSQL을 Compose로 묶는다. | 여러 앱 인스턴스에서는 room broadcast, 세션·매치 상태 접근, ticker 소유권과 중복 실행 문제를 함께 설계해야 한다. Socket.IO adapter만 추가해서 해결되는 범위를 먼저 따져 본다. |

대안의 효과는 구조에 근거한 추론이다. 보드 상태의 DB 쓰기 지연이나 snapshot 비용, 운영 복구 시간에 대한 실제 수치는 해당 조건에서 측정하거나 기존 실행 근거를 읽어야 말할 수 있다.

### 코드와 기존 문서의 차이

| 기존 설명 | 코드에서 확인한 내용 |
| --- | --- |
| README의 기능·정책 설명은 휴리스틱 PVE와 V4 opt-in을 중심으로 한다. | 분석 작업 트리에서 `human_imitation`은 V4와 별도 정책이다. 개발 모드 모델 경로, JSONL 및 루프백 조건이 있고, 로비가 기능 상태 API를 조회한다. 서버는 PVE 보통 선택을 허용하며 ticker는 동시 preview를 한 경기로 제한한다. 기본값은 `heuristic`이다. 기능 상태가 `enabled`여도 실제 모델 로딩과 경기 정책 적용은 뒤에서 결정된다. [README](../../README.md#L162), [API와 부팅](../../src/server/init.ts#L29), [ticker](../../src/server/services/authoritativeTickerService.ts#L381) |
| README의 ‘production은 PostgreSQL’은 공개 운영 구성 설명이다. | `compose.production.yml`은 실제로 `postgres`를 지정한다. 기동 시 `NODE_ENV=production`의 코드 계약은 저장 모드를 명시하는 것이고, README의 로컬 production artifact와 `compose.jsonl.yml`처럼 JSONL 명시 실행도 있다. [README](../../README.md#L93), [모드 분기](../../src/server/services/runtimeEventStorage.ts#L105), [공개 Compose](../../compose.production.yml#L22), [JSONL Compose](../../compose.jsonl.yml#L10) |
| README의 CI 통과 수치와 PLAN의 운영 이미지 표기는 당시 기록이다. | 테스트와 workflow의 현재 소스에서 검증 절차를 확인했다. 이 단계에서 작업 트리의 새 실행 결과나 현재 공개 인스턴스의 배포 SHA를 확인한 작업은 없다. [README 기록](../../README.md#L145), [PLAN 기록](../../PLAN.md#L3), [CI 정의](../../.github/workflows/ci.yml#L17) |

## H. 테스트와 검증

| 실제 테스트와 입력 | 기대 결과와 증명 범위 | 후속 확인 |
| --- | --- | --- |
| `test-artifact/serverBuildArtifact.js` 48행 · clean build 산출물, `test/testHttpSecurityIntegration.js` 82행 · compiled 서버에 HTML·오류·polling 요청 | artifact 구성과 공유 core 로딩, 실제 HTTP 응답의 CSP 적용을 확인한다. | 프로덕션의 프록시 뒤 오류나 실제 인증서 갱신은 이 입력의 범위를 벗어난다. [artifact](../../test-artifact/serverBuildArtifact.js#L48), [HTTP](../../test/testHttpSecurityIntegration.js#L82) |
| `test/testPlayerSessionSocket.js` 174·291행 · 양쪽 준비 및 재접속, `e2e/multiplayerStart.spec.js` 84행 · 두 브라우저 역할 | 시작 전 input 차단, 준비 처리 및 token 회전, 실제 Chromium에서 카운트다운 뒤 함께 진행하는 계약을 확인한다. | 카운트다운 중 탭 종료면 `startsAt`과 grace timer를 관측한다. [handler](../../test/testPlayerSessionSocket.js#L174), [브라우저](../../e2e/multiplayerStart.spec.js#L84) |
| `test/testMultiplayerSocket.js` 674·882행 · transform 불일치 및 pending input과 gravity, `test/testSnapshotCorrection.js` 100행 · 1조각 불일치의 지속 시간 | stale 위치 고정 차단, 동일 플레이어에서의 FIFO, 지속 불일치에서 보정 결정을 각각 확인한다. | 화면이 흔들리면 `roomId`·`gameId`, `pieceIndex`, `clientSequence`, `lastProcessedClientSequence`, snapshot `tick` 순서와 `game:input:result.reason`을 기록한다. [서버](../../test/testMultiplayerSocket.js#L674), [queue](../../test/testMultiplayerSocket.js#L882), [보정](../../test/testSnapshotCorrection.js#L100) |
| `e2e/multiplayerRollback.spec.js` 139행 · Host/Guest 연속 배치, `e2e/multiplayerNetworkStall.spec.js` 4행 · 멈춘 응답과 재참가 | Chromium 시나리오에서 상대 화면이 수렴하고, 열린 소켓이 응답을 잃으면 예측을 멈춰 재참가 때 단절 중 입력이 폐기되는지 확인한다. | 높은 지연·다른 브라우저·여러 방 부하는 별도 관측이 필요하다. [수렴](../../e2e/multiplayerRollback.spec.js#L139), [응답 정지](../../e2e/multiplayerNetworkStall.spec.js#L4) |
| `test/testRuntimeEventStorage.js` 186·280행 · 일시 오류와 저장 포화, `test-integration/postgresSchemaRepository.js` 2149·2158행 · 실제 DB | 제한된 재시도와 16개 in-flight 상한 및 JSONL 미생성을 확인한다. 실제 DB에서는 duplicate·conflict, single sink와 DB 장애 중 동작을 검사한다. | 운영 DB 유실이나 재시작 시 경기 복원은 다른 검증 대상이다. `LOG_WRITE_FAILED`와 `IN_FLIGHT_LIMIT`를 gameplay 오류와 구별해 관측한다. [단위](../../test/testRuntimeEventStorage.js#L186), [통합](../../test-integration/postgresSchemaRepository.js#L2149) |

### 코드 변경 없는 실습

Node 버전과 의존성은 [`.nvmrc`](../../.nvmrc)와 [`package.json`](../../package.json#L27)을 기준으로 준비한다. 로컬 JSONL을 임시 경로에 두면 기존 로그 설정과 분리해서 볼 수 있다. 아래는 의존성이 설치된 저장소 루트에서 실행한다.

```bash
learning_dir="$(mktemp -d)"
npm run build && GAME_EVENT_STORAGE=jsonl GAME_EVENTS_LOG_PATH="$learning_dir/game-events.jsonl" PORT=5510 npm start
```

1. `http://127.0.0.1:5510/`에서 싱글 페이지를 열고 한 조각을 고정한다. Network에서 HTML·자산과 게임용 Socket.IO 요청의 유무를 본다.
2. 서로 다른 브라우저 프로필에서 로비에 들어가 PVP 방을 생성·참가한다. 시작 후 `room:start` → `room:updated` 또는 `room:result` → `game:join` → `game:countdown`을 찾아 적는다. 이후 hard drop 한 번을 눌러 `game:input`, `game:input:result`, `game:authoritative:snapshot`만 비교한다. 인증 토큰 값은 기록하지 않는다.
3. 실제 메시지를 보기 어렵다면 아래의 독립 Node 테스트로 대표 분기를 확인한다. 브라우저 환경이 준비돼 있으면 뒤의 Playwright 두 파일로 시작과 수렴을 재현할 수 있다. PostgreSQL 통합의 실행 조건은 DB 단원에서 읽는다.

```bash
npm run build:server && node --test test/testAuthoritativeGameplay.js test/testSnapshotCorrection.js test/testRuntimeEventStorage.js
npm run test:e2e -- e2e/multiplayerStart.spec.js e2e/multiplayerRollback.spec.js
```

## I. 면접 대비 질문

| 유형 | 질문과 답변 예시 | 꼬리 질문과 평가 기준 |
| --- | --- | --- |
| 기본 | “서버와 브라우저의 진입점은?” 서버는 `src/app.ts`를 컴파일한 `dist/server/app.js`에서 시작해 `init.ts`에서 HTTP와 Socket.IO를 조립한다. 브라우저는 네 HTML이 각각 TSX를 시작한다. | 개발 모드에서 어떤 요청이 Vite를 거쳐 Node에 도착하는가? 정적 페이지, polling·upgrade, 기능 상태 API를 실제 설정에서 찾는다. |
| 구현 | “한 번의 hard drop으로 상대 화면이 바뀌는 경로는?” 내 runtime이 예측하고 입력을 보낸다. 서버가 인증·순서·조각을 점검한 뒤 core로 고정과 후속 상태를 계산하고 방에 snapshot을 보낸다. 상대 runtime이 그 snapshot을 적용한다. | 왜 `pieceIndex`와 `clientSequence`가 둘 다 필요한가? 이전 조각과 이전 입력 순서라는 두 실패를 설명한다. |
| 설계 | “DB에 경기 상태까지 저장하지 않은 이유를 어떻게 설명하겠는가?” 코드에서 확인한 경계는 메모리의 실시간 진행과 별도의 이벤트 저장이다. 이 구조가 DB 응답을 기다리지 않고 진행할 수 있게 만드는 효과와 재시작 복구의 비용을 함께 말한다. | 인스턴스를 둘로 늘리면 무엇부터 합의해야 하는가? room broadcast, 세션·match 위치와 ticker 소유권을 이야기하고 검증 방법을 제안한다. |
| 장애 대응 | “카운트다운 뒤 멀티 화면과 서버가 어긋난다면?” 현재 경기·플레이어와 마지막 입력·ack·snapshot 순서를 대조하고, 그다음 로컬 큐 또는 서버 타이밍에서 처음 어긋난 곳을 찾는다. | DB 로그가 빠진 현상도 있다면? input result와 `game:log:result` 또는 저장 실패 코드를 각각 지목하고, 경기 상태와 수집 결과의 영향을 설명한다. |

## J. 학습 완료 기준

점수 척도는 [00. 학습 완료 기준](00-LEARNING-ROADMAP.md#j-학습-완료-기준)을 사용한다. 아래 세 가지를 자료를 닫고 설명하면 이 편의 **80점** 기준을 충족한다.

1. 5분 안에 저장소에서 Node와 로비 진입점을 다시 찾아 `npm run dev`와 빌드 뒤 `npm start`의 정적 파일·소켓 흐름을 그린다.
2. PVP 방 생성과 시작을 90초에 설명하고, 시작 전 입력 차단과 `PREDICTION_DIVERGED` 시 바뀌는 상태를 실제 함수 두 곳 이상으로 뒷받침한다.
3. 경기 중 저장 장애와 앱 재시작을 각각 설명한다. 보존되는 DB 기록, 메모리 상태, 화면·로그에서 확인할 값, 관련 테스트 하나를 제시한다.

90점 연습으로 snapshot 대역폭 또는 다중 인스턴스 문제 하나를 고르고 현재 코드의 제약, 대안의 비용, 대안을 검증할 재현 조건을 말한다. 다음 단원 목록과 선행 관계는 [로드맵](00-LEARNING-ROADMAP.md#c-전체-학습-흐름)을 따른다.
