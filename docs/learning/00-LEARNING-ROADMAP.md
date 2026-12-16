# 00. 코드 독해와 기술 면접 학습 로드맵

## A. 학습 목표

실시간 PVP에서 게임이 시작되고 입력 한 건이 양쪽 화면에 반영되는 경로를 설명하는 것이 첫 목표다. 이 경로를 따라가면 HTTP와 Socket.IO, 브라우저와 서버, 게임 상태와 DB의 경계를 한 번씩 만나게 된다. 이후에는 요구 사항을 받았을 때 변경 책임을 가진 모듈을 찾고, 테스트로 검증할 가설을 세운다.

이 문서는 **35분, 목표 70점**이다. 학습을 마치면 이름이 낯선 기능도 화면·이벤트·테스트 중 하나를 출발점으로 삼아 세 군데 이상의 실제 코드 위치를 찾을 수 있어야 한다. 이어서 [01. 시스템 아키텍처](01-SYSTEM-ARCHITECTURE.md)에서 방 생성부터 게임 입력까지 첫 완주를 한다.

## B. 사전 지식

| 개념 | 정의와 이 프로젝트에서 읽는 이유 | 개념을 놓치면 생기는 문제 |
| --- | --- | --- |
| 호출자와 콜백 | 호출자는 함수를 실행하는 쪽이다. 콜백은 다른 코드에 넘겨 두었다가 그 코드가 특정 시점에 호출하는 함수다. 로비 버튼과 `clientSocket.on`에서 이름이 없는 함수도 읽어야 한다. | 함수 이름 검색으로는 이벤트의 수신 지점을 지나치고, 리스너가 호출되는 순서를 거꾸로 설명하게 된다. |
| 상태의 원천과 표현 | 상태의 원천은 값을 결정하고 갱신할 책임이 있는 곳이다. DTO는 경계를 넘길 필드만 담아 만든 표현이다. 서버 방 객체와 브라우저로 보내는 공개 방 객체의 필드를 함께 읽는다. | 화면에서 본 수치나 `sessionStorage`의 방 정보만으로 서버 참가가 확정됐다고 판단하게 된다. |
| 테스트의 입력·행동·검사 | 입력과 초기 상태를 준비하고 행동 하나를 실행한 뒤 관측값을 검사한다. 기존 테스트를 이런 세 부분으로 나누면 어떤 경계까지 증거가 있는지 판단할 수 있다. | `assert`의 대상이 반환값인데 DB 저장이나 실제 브라우저 동작까지 검증했다고 설명하게 된다. |

다음 세 예제는 각각 Node에서 실행할 수 있다. 콜백은 등록 시점과 호출 시점을 나누어 실행한다.

```javascript
let listener;
function register(handler) {
    listener = handler;
}
register(() => console.log("callback"));
console.log("registered");
listener();
```

DTO를 만들 때 원천의 공개 가능한 필드를 골라 사본을 만든다.

```javascript
const room = { count: 0, internalNote: "server only" };
function publish() {
    return { count: room.count };
}
const before = publish();
room.count += 1;
console.log(before.count, publish().count); // 0 1
```

테스트는 초기값, 행동, 기대값을 각각 눈에 보이게 둔다.

```javascript
const assert = require("node:assert/strict");
const members = ["host"];
members.push("guest");
assert.deepEqual(members, ["host", "guest"]);
```

## C. 전체 학습 흐름

```mermaid
flowchart TD
    R[00 코드 찾는 법] --> A[01 시스템 아키텍처]
    A --> S[02 Socket.IO 계약]
    A --> G[04 게임 엔진]
    S --> L[03 방과 경기 시작]
    S --> U[08 세션과 보안]
    L --> V[05 서버 권위]
    G --> V
    V --> P[06 예측과 보정]
    V --> D[07 분석 이벤트와 PostgreSQL]
    P --> T[09 테스트와 디버깅]
    D --> T
    U --> T
    T --> O[10 Docker와 배포]
    P --> F[11 React와 Canvas 경계]
    V --> B[12 PVE와 AI 데이터]
    D --> B
```

화살표는 선행 학습이다. 아래 표를 기본 순서로 사용한다. 각 단원의 권장 시간에는 코드 탐색, 테스트 또는 실습, 90초 설명 연습이 포함된다. 번호 00과 01이 이번 단계의 문서다. 02부터는 1단계 검토 후 아래 파일명으로 한 편씩 작성할 예정이다.

| 문서 | 중요도 · 목표 | 시간 | 학습자가 남길 증거 |
| --- | --- | ---: | --- |
| `00-LEARNING-ROADMAP.md` 코드 독해 습관과 면접 준비 | 일반 · 70점 | 35분 | 출발점·호출자·검증 위치를 적은 추적 노트 1장 |
| `01-SYSTEM-ARCHITECTURE.md` 전체 구조와 실행 진입점 | 핵심 · 80점 | 55분 | 개발·빌드 실행 지도와 PVP 입력 흐름 설명 |
| `02-SOCKET-IO-CONTRACTS.md` 이벤트·payload·응답 대상 | 핵심 · 85점 | 45분 | C2S와 S2C 이벤트를 양쪽 코드에서 연결한 표 |
| `03-ROOM-AND-MATCH-LIFECYCLE.md` 방 생성·참가·초대·시작 | 핵심 · 85점 | 50분 | 생성→참가→준비→시작의 상태 전이와 실패 분기 |
| `04-GAME-CORE-AND-STATE.md` 보드·조각·이동·고정 | 핵심 · 80점 | 55분 | 같은 입력에 대해 공유 판정 함수와 상태를 바꾸는 호출자 추적 |
| `05-SERVER-AUTHORITY.md` 입력 순서·gravity·승패 | 핵심 · 90점 | 60분 | 입력과 timer가 만나는 지점, stale 조건, snapshot 발행 위치 |
| `06-CLIENT-PREDICTION.md` 예측·acknowledgment·보정 | 핵심 · 85점 | 55분 | 오래된 snapshot과 의미 있는 불일치에 대한 예상 상태 |
| `07-EVENT-STORAGE-AND-POSTGRESQL.md` 로그·트랜잭션·멱등성 | 핵심 · 85점 | 55분 | DB 실패 시 남는 상태와 사라질 수 있는 데이터 설명 |
| `08-SESSION-AND-SECURITY.md` 재접속·인가·입력 경계 | 핵심 · 90점 | 55분 | 전송 허용, 인증, 역할·소유권, payload 검사를 각각 추적 |
| `09-TESTING-AND-DEBUGGING.md` 회귀·통합·브라우저 검증 | 핵심 · 80점 | 45분 | 증상 하나에 대한 최소 관측값과 테스트 선택 근거 |
| `10-DOCKER-CI-CD-AND-OPERATIONS.md` 빌드·게이트·배포·복구 | 일반 · 70점 | 50분 | CI부터 이미지, healthcheck, rollback까지 경로 재현 |
| `11-REACT-AND-CANVAS.md` 페이지·HUD·cleanup | 일반 · 60점 | 35분 | React와 runtime이 각각 소유하는 데이터 설명 |
| `12-PVE-AND-AI-TELEMETRY.md` AI 입력·fallback·분석 데이터 | 보충 · 60점 | 40분 | AI 판단부터 authoritative 동작까지와 학습 데이터 경계 |

**총 10시간 35분**이다. 00–01은 1시간 30분, 이후 단원은 9시간 5분이다. 표의 85점은 80점 기준을 충족하고 대안 또는 검증 방법 중 하나를 코드 근거와 함께 설명하는 중간 목표다. 시간이 부족하면 01→02→03→04→05→06을 먼저 진행하고, 서버 면접 범위를 넓힐 때 07→08→09를 이어 간다. 렌더링 도형·테마·애니메이션 세부는 11의 참고 범위다.

## D. 실제 코드 탐색 경로

실습 주제는 **방 참가 요청과 응답**이다. 메뉴를 눌러 코드가 어디로 가는지 막막할 때는 화면의 호출에서 이벤트 문자열을 얻은 뒤, 그 문자열로 네트워크 경계를 건넌다. 줄 번호는 2026-12-03 작업 트리 기준이다. 기준 커밋과 로컬 차이는 01에 기록했다.

| 순서 | 위치와 검색 키워드 | 역할과 이어 읽을 위치 |
| --- | --- | --- |
| 1 | `src/client/pages/multiLobby.tsx` 522행 · `requestJoinRoom` | 버튼이 `sendRoomRequest`를 통해 어댑터를 부른다. 초대 링크에서도 같은 함수를 부르는 지점을 찾아 본다. [소스](../../src/client/pages/multiLobby.tsx#L522) |
| 2 | `src/client/net/roomClient.ts` 468행 · `requestJoinRoom`, `room:join` | 이벤트 이름과 전송 필드를 찾고, `room:join`을 서버에서 역검색한다. [소스](../../src/client/net/roomClient.ts#L468) |
| 3 | `src/server/sockets/multiplayerHandlers.ts` 338행 · `clientSocket.on("room:join"` | schema를 통과한 요청에서 서버 세션의 참가자 정보를 구성한다. 다음은 `joinRoom`이다. [소스](../../src/server/sockets/multiplayerHandlers.ts#L338) |
| 4 | `src/server/services/roomService.ts` 265행 · `joinRoom` | 참가 가능 여부를 판단하고, 성공하면 방의 `players`를 바꾼다. handler의 `handlePlayerJoinedRoom`에서 응답과 구독 연결을 확인한다. [서비스](../../src/server/services/roomService.ts#L265), [응답](../../src/server/sockets/multiplayerHandlers.ts#L153) |
| 5 | `test/testRoomService.js` 113행 · `두 번째 player를 추가` | 참가 전후의 `players`와 `status`를 확인한다. 마지막으로 로비의 `onRoomResult`와 `onRoomUpdated`를 찾아 UI가 받는 값을 비교한다. [테스트](../../test/testRoomService.js#L113), [로비](../../src/client/pages/multiLobby.tsx#L213) |

## E. 핵심 코드 독해 방법

| 읽을 단위 | 손으로 기록할 내용 |
| --- | --- |
| `requestJoinRoom` → `emitRoomRequest` | 호출자에 `PlayerIdentity` 인수가 보여도 실제 전송 객체를 열어서 필드를 확인한다. 전송 여부를 반환하는 `boolean`과 서버 응답으로 나중에 오는 참가 결과를 따로 적는다. |
| `room:join` 콜백 → `joinRoom` | 외부 입력의 타입은 `unknown`이다. 세션 활성, rate limit, schema, 방 상태 검사가 각각 어디에 있는지 표시한다. `joinRoom`은 동기 호출이며 정원 초과 등은 `RoomResult`의 `ok`와 `reason`으로 표현한다. `guestPlayer`의 두 값이 어디에서 왔는지 적는다. |
| `handlePlayerJoinedRoom` → 응답 수신 | `RoomResult`를 입력으로 받아 반환값 없이 emit한다. 성공 시 Socket.IO room 구독과 도메인 방의 `players`가 언제 바뀌는지 비교한다. 실패 분기에서 요청자와 방 전체가 각각 무엇을 받는지 확인한다. |

AI가 작성한 변경을 검토할 때에도 같은 노트를 쓴다. 예를 들어 방 정원 변경안이 왔다면 기존 정원 분기, 참가자 배열을 소비하는 `startGame`과 `createMatch`, 상대 snapshot과 승패를 처리하는 호출부까지 찾는다. `ROOM_FULL`만 바꾸는 diff가 제안됐다면 두 명을 전제로 하는 코드를 보여 주고, 실제 확인한 범위에 맞춰 검증 계획을 세운다.

## F. 능동적 코드 독해 과제

1. `rg -n 'requestJoinRoom|"room:join"' src test` 결과에서 등록, 전송, 수신, 테스트를 찾는다. 로비에서 보낸 객체에 담기는 필드와 서버 `guestPlayer`의 생성 근거는 무엇인가?
2. `joinRoom`의 정원 검사 조건을 머릿속에서 지운다. 방 참가 다음 흐름 중 두 사람을 가정하는 함수는 어디인가? `RoomState`의 참가자 배열과 Socket.IO 방 구독은 어느 파일에서 갱신되는가?
3. `requestJoinRoom()`이 `true`를 돌려주는 순간과 화면에 방이 표시되는 순간을 나누어 적는다. 중간에 서버가 `ROOM_NOT_FOUND`를 반환하면 관측할 이벤트는 무엇인가?

<details>
<summary>직접 추적한 뒤 열어보는 해설</summary>

1. 전송 객체에는 `roomId`가 들어간다. handler는 연결 인증에서 받은 `playerId`와 `nickname`으로 `guestPlayer`를 만든다. [클라이언트](../../src/client/net/roomClient.ts#L468), [서버](../../src/server/sockets/multiplayerHandlers.ts#L338)
2. `joinRoom`이 도메인 참가자를 추가한다. `handlePlayerJoinedRoom`이 통신 구독을 연결한다. `startGame`의 두 명 검사와 `finishGame`의 참가자 수 및 승자 계산을 이어 읽는다. [방 참가](../../src/server/services/roomService.ts#L265), [통신 구독](../../src/server/sockets/multiplayerHandlers.ts#L153), [시작](../../src/server/services/roomService.ts#L398), [종료](../../src/server/services/roomService.ts#L492)
3. `true`는 어댑터가 이벤트를 발행했다는 뜻이다. 없는 방에 대한 서버 응답은 `ok: false`인 `room:result`이며, 성공 시의 `room:updated` broadcast를 타지 않는다. [송신](../../src/client/net/roomClient.ts#L348), [응답](../../src/server/sockets/multiplayerHandlers.ts#L153)

</details>

## G. 설계와 트레이드오프

처음부터 파일 트리 전체를 읽으면 이름에는 익숙해지지만, 이벤트 하나가 경계를 넘을 때의 입력·출력·호출 순서를 잃기 쉽다. 이 과정은 사용자 행동에서 출발하는 **실행 경로 추적**을 기본으로 삼는다. 한 경로를 읽은 뒤 도메인 코드와 테스트를 나란히 읽으면 같은 상태를 바꾸는 다른 진입점도 찾을 수 있다. 반대로 장애 메시지나 실패 테스트에서 시작하는 **역추적**은 재현에 강하고, 정상 흐름의 초기 조건을 놓치기 쉽다. 두 경로를 모두 그릴 수 있을 때 수정 영향 범위를 말하기 좋다.

예를 들어 `room:join`의 핸들러와 `joinRoom`을 한 덩어리로 넣는 대안은 파일 이동이 줄어든다. 현재처럼 경계를 두면 Socket.IO 없이 정원을 테스트할 수 있고, 통신 구독이나 오류 응답은 별도로 확인해야 한다. 이것이 분리의 효과이며, 이 선택의 역사적 동기까지 말하려면 관련 커밋과 기록을 확인한다.

## H. 테스트와 검증

| 실제 코드 | 입력과 기대값 | 보장 범위와 다음 확인 |
| --- | --- | --- |
| `test/testRoomService.js` 113·136·150행 | 정상 방, 없는 방, 꽉 찬 방에 참가. 정상 방은 두 참가자와 `waiting`을 유지하며 나머지는 각 실패 이유를 반환한다. | 도메인 결과를 확인한다. 화면 이동, 네트워크, 방 구독은 브라우저 또는 handler 테스트에서 확인한다. [테스트](../../test/testRoomService.js#L113) |
| `e2e/productInvites.spec.js` 19·53행 | 첫 방문자가 초대 링크로 참가 후 새로고침하거나 잘못된 초대로 접근한다. 중복 참가 없이 돌아오거나 수동 참가 UI가 유지된다. | Chromium에서 지정한 시나리오를 확인한다. 두 유효한 참가 요청이 거의 동시에 오는 경우나 다른 브라우저는 별도 사례다. [테스트](../../e2e/productInvites.spec.js#L19) |

소스 변경 없이 로컬 서버에서 별도 브라우저 프로필로 로비를 두 개 열고, 한쪽에서 PVP 방을 생성한 뒤 다른 쪽에서 코드를 입력한다. DevTools의 Network에서 transport가 WebSocket이면 Messages, polling이면 해당 GET·POST 요청을 본다. `roomId`, `room:result.ok`, 방 참가자 수를 순서대로 기록한다. 연결된 뒤 UI가 갱신되지 않으면 `room:updated` 수신 지점과 로비의 subscription cleanup을 확인한다. 추적표에는 상태와 오류 코드만 기록한다.

## I. 면접 대비 질문

| 유형 | 질문과 답변의 핵심 | 꼬리 질문과 평가 기준 |
| --- | --- | --- |
| 기본 | 로비에서 방에 들어가는 흐름을 설명하라. 버튼 → 이벤트 → 검증 → 방 서비스 → 응답을 말한다. | 페이지가 바뀌어도 상태가 유지되는 곳은? 서버 `Map`과 브라우저 표시 상태를 지목한다. |
| 구현 | `requestJoinRoom()`의 반환값은 무엇을 뜻하는가? socket 발행 여부이며 참가 결과는 별도 이벤트로 오므로 `ok` 확인이 필요하다. | `false`면 어디에서 멈추는가? `emitAuthenticated`까지 코드로 찾는다. |
| 설계 | 방 정원 변경 요청이 오면 무엇을 먼저 읽겠는가? `joinRoom`의 검사, 경기 생성·종료·상대 표시의 참가자 가정을 확인한다. | 어느 테스트로 영향 범위를 좁힐 것인가? 서비스 테스트와 브라우저 시나리오의 관측 차이를 말한다. |
| 장애 대응 | 방에 들어갔다는 화면이 안 나온다면? handshake, `room:result`, `room:updated`, 화면 구독 순서에서 첫 실패 지점을 찾는다. | 서버가 `ROOM_FULL`을 보냈다면? 성공 방송을 기다리지 않고 `room:result.reason` 처리부터 본다. |

## J. 학습 완료 기준

| 점수 | 직접 보여 줄 수 있는 행동 |
| ---: | --- |
| 20 | 기능의 목적을 한 문장으로 설명한다. |
| 40 | 실행 흐름을 시작부터 결과까지 말한다. |
| 60 | 핵심 함수의 입력·출력·분기·상태 변경을 설명한다. |
| 70 | 요구 변경 하나에 대한 수정 책임과 연결 테스트를 찾는다. |
| 80 | 설계 이유와 실패 상황을 코드 근거로 설명한다. |
| 90 | 대안의 장단점과 검증 방법을 설명한다. |
| 100 | 독립적으로 재구현하고 검증으로 개선 효과를 입증한다. |

이 단원은 표를 덮은 뒤 10분 안에 방 입장의 전송·수신·도메인·테스트 위치를 다시 찾고, 90초 동안 정원 변경의 첫 확인 지점과 이유를 설명하면 70점이다.

### 저장소 분석 중 남은 질문

| 주제 | 현재 확인한 범위 | 이후 문서에서 판별할 내용 |
| --- | --- | --- |
| 방 시작과 재접속 | `waiting`/`playing`/`finished`, `startsAt`, 세션 generation, disconnect grace가 실제로 있다. | 03·08에서 방장 이탈, 카운트다운 중 재접속, 종료 뒤 로비 복귀의 상태표와 동일 세션이 유효한 조건을 작성한다. |
| 예측과 타이밍 | 로컬 입력 큐, 서버 acknowledgment, ticker, lock delay를 각각 찾았다. | 04–06에서 같은 조각의 시간축을 그린다. 입력 또는 gravity가 먼저 실행될 때의 결과는 관련 테스트별로 확인한다. |
| 분석 데이터의 신뢰 수준 | 서버 lifecycle 이벤트, 클라이언트 placement 보고, PostgreSQL canonical 이벤트가 존재한다. | 07·12에서 receipt 인증과 payload 전체의 출처 차이, v1–v3 및 보드 규칙 버전, 저장 실패가 이후 데이터셋에 미치는 영향을 확인한다. |
| 로컬 모방 AI | README는 휴리스틱과 V4를 주로 설명한다. 작업 트리에는 별도의 로컬 preview 분기와 기능 상태 API가 있다. | 12에서 플래그·난이도·저장 모드와 적용 정책을 다시 확인한다. 모델 실제 경로·실행 성능·실험 결과는 이 단계의 소스 분석으로 확정할 수 없다. |
| 현재 운영과 확장 | Compose의 서비스 구성, CI 정의와 수동 dispatch 배포 workflow를 읽었다. | 10에서 배포 증거에 쓰이는 SHA, artifact, 이벤트 보존과 경기 유실을 확인한다. 운영 중인 이미지, 이번 커밋의 CI 결과와 실제 장애 복구 시간은 확인이 필요하다. |

### 1단계 검토 후 순서

로드맵의 시간과 중요도를 학습자가 검토한 뒤 02와 03에서 같은 `room:join` 경로를 계약과 도메인 관점으로 읽는다. 이어 04–06은 `hard_drop` 한 건을 기준으로 서버와 브라우저 상태를 연결한다. 07–10에서는 저장 실패·재접속·배포 실패의 증거를 어떤 테스트에서 볼지 정리한다. 11–12는 UI 실행 경계와 PVE 정책의 보충 읽기로 진행한다. 각 편을 쓰기 전에 커밋과 작업 트리, 실제 호출자와 테스트의 줄 번호를 다시 확인한다.
