# Human 모방 AI — PVE 체험 전 안전 검증

상태: `preflight_fixture_valid` · 모의 입력·실제 코어 검증 완료. 실제 PVE 연결 전.

## 목적과 범위

[로컬 동결 후보](../../../ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md)는 외부 공격 없는 오프라인 코어에서 검증됐다. 브라우저 PVE에서는 AI가 다음 입력을 예약한 사이에 상대가 공격하거나 게임이 종료될 수 있다. 먼저 **예약한 입력을 여전히 실행해도 되는지**를 검사한다. 모방 점수나 승률을 다시 재는 작업이 아니다.

첫 구현은 **가짜 모델 출력·가짜 단조 시계·기존 authoritative core**를 사용한 로컬 검증이다. 현재 40행 `buffer20-v1`을 대상으로 하며 새 모델 학습, 가중치 변경, 실제 서비스 정책 등록, Socket/UI 추가, 운영 DB·로그 수집은 범위 밖이다. 기본 휴리스틱 및 기존 Experimental V4 경로는 유지한다. 이후 제품 연결은 [P4 계획](../strategy/ai-plan.md#8-p4--사용자-opt-in-체험과-마감)에서 별도로 승인한다.

## 현재 코드에서 확인한 삽입 경계

| 현재 경로 | 확인한 동작과 검증에 주는 의미 |
| --- | --- |
| [authoritativeTickerService](../../../src/server/services/authoritativeTickerService.ts) | 방마다 tick 중복을 막고 AI 차례에 `processAiStep()`을 부른다. AI 분기는 Human input/gravity용 mutation queue를 거치지 않으며 AI와 Human 처리가 동시에 진행될 수 있다. 기존 AI cadence를 바꾸지 않는다. |
| [pveAiPlayerService](../../../src/server/services/pveAiPlayerService.ts) | `aiPlan`의 첫 동작을 실행하며 snapshot의 `pieceIndex`가 다르면 버린다. 이 검사는 기존 placement 계획용이다. 새 모델의 시간 예약에 같은 검사만 적용하면 Hold·공격을 놓칠 수 있다. |
| [playerGameplayStep](../../../src/server/services/playerGameplayStep.ts) · [matchService](../../../src/server/services/matchService.ts) | Hold는 현재 조각을 교체해도 `pieceIndex`를 올리지 않는다. 상대 공격은 고정 전이라도 `pendingGarbageQueue`에 들어간다. `applyInput` 호출 중에도 lock delay가 먼저 만료될 수 있으므로 반환된 실제 고정 여부가 진실이다. |
| [authoritativeMatchFinish](../../../src/server/services/authoritativeMatchFinish.ts) | 종료는 room ticker 정지와 match의 수명에 연결된다. 늦게 완료된 모델 결과가 이전 match의 예약을 되살리지 못해야 한다. |

## 예약·취소 계약

1. AI 플레이어마다 실행 대기 중인 입력은 하나만 둔다. 예약은 `gameId`·`playerId`와 현재 턴/조각 교체 상태, 목표, 보드·대기 공격 문맥에 묶는다. 시간은 서버의 단조 시계를 사용한다. 기존 구조를 활용할 수 있는지 먼저 보고 별도 타이머나 범용 scheduler를 도입하지 않는다.
2. 만기 전에는 재추론·dispatch하지 않는다. 만기에 실제 match/player와 snapshot을 다시 본다. 일반 중력으로 위치만 바뀌었다고 예약을 매번 지우지 않되, 현재 위치에서 허용되지 않는 액션은 보내지 않는다. 타당성 확인과 core 호출 사이에는 `await`하지 않는다. 완료된 추론의 결과를 예약에 넣기 직전에도 같은 match와 문맥을 다시 확인한다.
3. Hold 성공, lock/spawn, 보드 변경, 대기 공격 변경, 경기 종료·퇴장·재시작이 감지되면 기존 예약을 먼저 지운다. 계획에 있던 Hold가 성공한 경우, 새 조각에서 원래 목표가 여전히 도달 가능할 때만 그 목표를 유지한다. core가 요청 입력보다 먼저 고정했다면 그 입력을 적용 성공으로 기록하지 않는다. 실패한 Hold는 교체 성공으로 취급하지 않는다.
4. 0ms는 다음 scheduler 기회에 최대 한 번만 실행한다. 시간·시도 상한은 기존 [controller 계약](human-imitation-policy-architecture.md#6-controller-상태-전이와-안전)의 개발 제안값을 기준으로 구현 전에 대조한다. 상한을 넘기면 예약 폐기 및 명시적 실패이며, 강제 하드드롭으로 정상 모방 성공을 만들지 않는다.
5. 모델 실패·시간 초과로 전환할 때는 기존 예약과 이력을 폐기한 뒤 실제 사용 정책과 이유를 남긴다. 휴리스틱 fallback을 쓰는 경계에서는 새 snapshot에서 시작하고 실험 성공으로 집계하지 않는다. 무한 대기하는 로더나 evidence가 tick을 붙잡으면 실패다. 명세 단계에서는 새 fallback을 실서비스에 연결하지 않는다.

## 첫 검증: 합성 fixture와 판정

[PVE 서비스 테스트](../../../test/testPveAiPlayerService.js)의 의존성 주입과 [ticker 통합 테스트](../../../test/testPveTickerIntegration.js)의 가짜 interval·socket을 재사용한다. 테스트 도구나 실제 플레이 로그는 추가하지 않는다. 처음에는 고정된 조작·delay를 주입해서 모델 성능과 scheduler 실패를 구분한다.

| 상황 | 기대 결과 |
| --- | --- |
| 예약 직전/만기/이후 연속 호출, 0ms, 입력 예산 초과 | 조기 dispatch 0, 정상 입력은 만기에 정확히 1회, 중복/몰아서 실행 0, 예산 초과는 명시적 종료 |
| 같은 `pieceIndex`에서 Hold 성공 및 실패 | 성공 시 이전 조각 입력 0, 이후 교체 상태에서만 판단. 실패 시 교체 phase 진입 0 |
| lock/spawn, 입력 시점에 lock delay 만료 | 새 조각에 이전 입력 0, 실제 고정만 기록. 적용되지 않은 입력을 성공 이력에 추가하지 않음 |
| 상대 공격이 예약 중 들어오거나 보드가 변함 | `pieceIndex`가 같아도 기존 예약 폐기, 최신 상태로 재판단 |
| 종료/퇴장/같은 방 재시작 직전에 예약·추론 시작 | 늦은 결과가 새 경기에 예약/dispatch 0. 끝난 경기에 snapshot이나 추가 `match:finish`를 내보내지 않음 |
| 두 방 동시 실행, 한 방 로더/보조 evidence가 pending·reject | 다른 방에는 동일 player ID여도 상태 공유 0. 해당 방의 취소·실패가 통제되고 기존 tick이 멎지 않음 |
| AI 성공·취소·실패·fallback의 기록 | Human source로 저장 0. 기존 heuristic/V4의 정책 표시·로그 경로는 기존 회귀 테스트 유지 |

**통과:** 위 fixture 전체 통과, 오래된 입력·중복 dispatch·경기 간 상태 유출·Human 로그 혼입 각각 0. 구현 후 `npm run build:server`와 `node --test test/testPveAiPlayerService.js test/testPveTickerIntegration.js`로 경계를 확인하고 `bash scripts/verify.sh`를 통과한다. 테스트 파일을 별도 추가했다면 targeted 명령에 포함한다. 하나라도 실패하면 실제 모델 연결로 넘어가지 않는다.

## 구현과 관찰

- [검증용 예약 코드](../../../src/server/services/humanImitationPendingInputPreflight.ts): 관측한 턴/조각·Hold·보드·대기 공격으로 예약의 유효성을 판단한다. tick은 모델 Promise를 기다리지 않는다. 결과는 다음 tick에서 받아 예약하고, 만기 tick에서 같은 경기·문맥을 확인한 뒤 코어 호출을 최대 한 번 허용한다. 따라서 이번 결과가 실제 AI 조작 간격의 정밀도를 보증하지 않는다.
- [합성 회귀 테스트](../../../test/testHumanImitationPendingInputPreflight.js): 실제 core의 Hold·고정·공격 상태와 가짜 시계/모델을 연결했다. 일반 중력은 예약을 유지했다. 같은 조각 종류의 Hold, 공격, 새 조각, 종료/재시작 때 오래된 입력은 실행되지 않았다. 0ms, 입력128회·연속 차단8회·재계획3회·추론/예약2초 경계를 사용한다. 추론 실패와 timeout은 명시적 중단이며 실제 서비스 fallback을 새로 연결하지 않았다.
- 테스트에서만 ticker 의존성을 주입한다. evidence에 `trainingEligible: false`를 넣고 저장소는 호출하지 않는다. 실제 신규 정책의 exporter 연동·Human source 필터·fallback provenance는 다음 통합에서 별도로 확인한다.
- Node 24.18.0으로 신규 합성 11개 포함 PVE 관련 테스트 50개를 통과했다. `bash scripts/verify.sh`는 로컬 loopback 사용 가능 환경에서 816개 통과·1개 skip·실패 0으로 완료했다.

**그다음 별도 범위:** 동결 P/A/T의 Python↔TypeScript 선택·타이밍·실행 보정 parity, artifact 복구/검증, 실제 CPU/ticker 시간 예산, 로컬 브라우저 opt-in·rollback이다. 합성 fixture 통과만으로 실제 모델의 속도·안정성이나 사람과의 유사도를 보증하지 않는다.
