# Human 모방 정책 구조 — 계층형 학습 설계 v1

설계일: 2026-11-15. **설계 기준이며 아직 구현/실측된 전체 정책이 아니다.** 실행 순서·예산·완료 판단은 [AI 계획](../strategy/ai-plan.md), 근거는 [연구 재검토](../experiments/ai-research-review-2026-11-15.md)를 따른다. 이 문서는 구조의 원천이며 실험 결과를 누적하지 않는다.

## 1. 목표와 첫 제공 범위

수집된 여러 Human의 **배치 선택 + 조작 순서 + 조작 간격**을 학습한다. 휴리스틱이 목표 위치를 정하고 타이밍만 바꾸는 정책이 아니다.

첫 제공은 현재 40행 ruleset의 **no-Hold 실험적 PVE**다. Hold 전략·첫 생각 시간·공격 의도·개인 스타일 복제는 미완료로 표시한다. 지원하지 않는 과제를 무작위 행동이나 planner 경로로 채워 학습 성공이라고 부르지 않는다.

기존 규칙 검사·후보 탐색·서버 입력 경로를 재사용한다. 학습은 Python Notebook, 실제 제품 추론은 기존 TypeScript 서버 경계가 목표다. 새 Python 서버·DB 필드·프레임워크·LLM·강화학습을 추가하지 않는다.

## 2. 정보와 책임 흐름

```text
서버 authoritative current state
  ├─ current board/piece/ruleset → 후보 생성·도달 가능성(core)
  │                               ↓
  │                  P: 학습 배치 scorer → 목표 g
  │                               ↓
  └─ 안전 검사 전용 상태     A: 목표/조각/과거 이력 → 다음 행동 a
                                  ↓
                             T: 위 조건 + 선택 a → 시간 분포
                                  ↓
                 controller state에 하나의 실행 예약(dueAt)
                                  ↓
                     기존 authoritative input으로 실행
                                  ↓
                시도/실제 결과 구분 → prefix 갱신 또는 무효화
```

학습 정책이 보지 않는 current pose·garbage·lock 상태도 core 안전 검사에는 사용할 수 있다. 그러나 이 개입을 Human 상황 반응 학습의 증거로 보지 않는다. 모델의 역할은 선호/행동/간격 예측이고 최종 게임 판정은 core가 소유한다.

## 3. P — 배치 정책

### 학습 기준

- 기준 후보: `human_common_placement_transfer.ipynb`의 mixed20_40, Train 338게임/17,754 decision.
- 입력 813: board occupancy400 + piece7 + bufferStatus3 + ruleset3 + candidate occupancy400.
- 모델: 813 → ReLU64 → binary sigmoid1. 현재 4epoch·seed1729·scaler/loss 계약을 재사용해 먼저 개발 artifact를 만든다. 모델 튜닝을 export에 섞지 않는다.
- Scaler: Train-only, 후보1/K weight, `with_mean=False`. 추론은 **x/scale**이며 mean을 빼지 않는다.
- Loss: 선택 후보 weight1/2, 대안 총 weight1/2. 모델 출력은 독립 binary 점수이고 합1인 Human 선택 확률이 아니다.
- Physical class는 piece와 정렬된 occupied cells다. Alias 수로 표본/weight를 늘리지 않는다. T-Spin 판정 이력까지 동일하다는 뜻은 아니다.

### 추론 기준

- 실제 board/active pose에서 기존 `generateReachablePlacements`를 호출하고 physical class로 묶는다. Heuristic 점수로 후보를 선별하지 않는다.
- 학습의 static-supported class와 runtime reachable class가 다를 수 있다. 대표 fixture에서 차이를 기록하고, static 최고 후보가 reachable이 아니면 reachable 집합에서 **같은 학습 점수**로 다시 선택한다. 이런 제약 선택 횟수는 진단으로 남긴다.
- BFS reachable은 중력·지연·garbage까지 포함한 시간적 도달 보장이 아니다. 실제 실행 전에 상태를 재검사한다.
- Native20 학습자료의 상단 placeholder를 실제 빈 버퍼로 쓰지 않는다. 제품 초기 범위는 observed buffer40이며 model에 선언된 지원 규칙만 허용한다.
- 목표는 최대 score, 동점은 고정 physical-key 순서다. 확률 sampling/temperature는 현재 placement 기본에 넣지 않는다.
- 빈 후보·schema/finite 오류는 명시적 미지원/실패다. 정답 목표를 주입하거나 V4 호환 guard를 해제하지 않는다.

## 4. A/T — 목표 조건 조작·시간

### 첫 학습 입력 설계

기존 goal-conditioned prefix의 계산을 재사용하되 공통 좌표·context 계약에 맞춰 새 모델을 학습한다. 기존 weight를 그대로 이식하지 않는다.

| 입력 | 설계 |
| --- | --- |
| Prefix86 | 최근8 action token/PAD/BOS, 누적 action count6, 이미 관측된 최근8 log interval과 mask. 기존 transform 재사용 |
| Goal15 | piece one-hot7 + 수치 row/col 순서의 목표4cell 좌표8. 공통40행 row/39·col/9; Human target은 학습 조건, 추론은 P가 고른 goal |
| Context6 | placement와 같은 bufferStatus3·ruleset3 순서 |
| Action 입력107 | Prefix86 + Goal15 + Context6 |
| Timing 입력113 | 위107 + 다음에 **실행하기로 선택한** action one-hot6 |

Action은 `move_left`, `move_right`, `rotate`, `rotate_ccw`, `soft_drop`, `hard_drop` 6종이다. 구체 순서는 artifact에 고정하고 기존 parser의 의미를 유지한다. BOS/PAD는 입력 기호이지 실행 action이 아니다. Goal 좌표 순서와 piece token 순서가 바뀌면 encoder version을 올린다.

- A 시작 구조: 107 → ReLU64 → softmax6, Human 시도를 label로 하는 cross entropy.
- T 시작 구조: 113 → ReLU64 → softmaxK. K는 Train에서 정한 0ms atom + 최대15개 양의 시간 support다. 기존 nearest-support label/원래 ms에 대한 CRPS 계산을 재사용한다.
- 이는 설계된 시작 구조이며 아직 fit된 모델이 아니다. 추가 정보는 현재 저장된 목표·prefix/context로 제한하고, 미확인 snapshot board·nextQueue·garbage를 각 과거 action에 붙이지 않는다.
- T 학습에는 Human 다음 action을 조건으로 사용하고 추론에는 A가 선택한 action을 넣는다. 정답 action 조건 CRPS와 예측 action 조건 CRPS를 각각 표시한다. 전자를 전체 정책 성능으로 보고하지 않는다.
- Scaler와 time support는 각 학습 split에서만 fit한다. P와 A/T의 입력/scale이 다르므로 P의 scaler를 공유하지 않는다.
- 모든 정상 control row를 유지하되 각 segment의 action loss 총합1, 유효 timing row의 loss 총합1을 시작 계약으로 한다. 기존 row-balanced 실험과 weight가 다름을 기록하고 성능을 직접 비교하지 않는다. 긴 조작열의 지배를 제한하되 희소 행동을 제거하지 않는다.
- 첫 action 종류는 BOS에서 학습한다. 첫 interval은 null이라 timing loss에서 제외한다. 초기 버전은 첫 행동을 다음 가능한 AI tick에 실행하며 **학습한 첫 반응시간이 아님**을 표시한다.
- Hold·sequence gap·미확인 입력은 기존 eligibility를 따른다. Gap을 이어붙이거나 가짜 긴 WAIT/하드드롭 label을 만들지 않는다.

### 행동과 시간 선택

첫 정책은 A의 argmax + T의 support 분포 seeded sampling이다. Action sampling은 별도 후보로 남긴다. Seed·PRNG·누적확률 경계·동점 순서는 serving 전 고정하고 Python/TS에서 검사한다. 모델 확률과 실제 선택 행동, sampled delay와 scheduler 적용 delay를 따로 집계한다.

자체 이력에는 **실제로 dispatch한 시도**와 실제 dispatch 간격을 추가한다. Core가 이동을 거부해도 dispatch한 시도는 남긴다. Dispatch 전 schema/safety가 차단한 제안은 prefix에 넣지 않고 개입으로 기록한다. Runtime의 기록 의미가 학습 label 의미와 다를 수 있다는 한계는 유지한다.

## 5. 최소 논리 인터페이스

아래는 새 service/API 구현이 아닌 데이터 경계 설계다. 기존 타입·caller를 실제 통합 시 확인해 최소 확장한다.

| 경계 | 입력 | 출력·검사 |
| --- | --- | --- |
| Placement scorer | 지원 board/context + core 후보 | score 목록, selected physical key; finite/후보 membership |
| Action predictor | 목표 + 현재 piece + prefix/context | 6종 probability; finite/nonnegative/합1 |
| Timing predictor | 같은 조건 + 선택 action | support/probability + sampled delay; finite/음수 거부 |
| Scheduler | action, delay, 현재 piece/목표 token | dueAt 예약 하나 또는 취소 사유 |
| Executor | 만기·유효한 semantic action | 기존 core 결과: applied/no-op/lock/game-over/실패 |
| Evidence | 예측·선택·개입·실제 결과 | 로컬 평가 집계; 게임 진행을 기다리게 하지 않음 |

같은 tensor나 게임 상태의 수정 가능한 복사본을 여러 service가 소유하지 않는다. 모델은 읽기 전용이고 match/player별 controller state만 상태를 갖는다.

## 6. Controller 상태 전이와 안전

최소 state: piece index/type, goal/key, goal 선택 당시 board fingerprint, action/interval prefix, pending action/dueAt, step/no-op/replan count, artifact identity. 이력은 고정 창과 누적 count만 유지한다.

```text
NEED_GOAL → READY → WAIT_UNTIL_DUE → APPLY → READY
    ↑                     │            │
    └── 외부 board 변경 ───┘            ├─ lock/new piece → NEED_GOAL
                                      └─ 종료/room 제거 → STOP
예산·모델 실패 → POLICY_FAILED → 명시적 fallback 또는 중단
```

- 매 gravity tick의 pose 변화만으로 예약을 계속 취소하지 않는다. 만기 시 현재 pose/core legality를 확인한다.
- Piece 교체·Hold·board occupancy 변화/authoritative correction·match 종료는 낡은 goal/pending action을 무효화한다. 같은 piece의 재계획은 prefix를 보존하고 새 piece/Hold는 초기화한다.
- 모델이 잘못된 위치에 hard drop해도 Human 목표를 아는 것처럼 정답 위치로 고치지 않는다. 실제 고정 결과를 측정한다.
- 직접 board 수정 금지. 긴 sleep·event loop를 막는 추론·DB/evidence await 금지. dueAt 이전 호출은 skip하고 재추론하지 않는다.
- 초기 개발 budget 제안: piece당 dispatch128, 연속 no-op8, 같은 piece의 재계획3, 단일 예약 최대2,000ms, tick당 dispatch 최대1. 상한 적용·clamp·자동 취소를 모두 개입으로 기록한다. 이 값은 생물학적 Human 범위가 아니라 시스템 경계이며 단계 명세에서 결과 전에 확정한다.
- 0ms도 다음 가능한 scheduler 기회에 실행한다. 현재 처리 call에서 무제한 burst를 허용하지 않는다. 예측0ms와 실제 간격은 다를 수 있다.
- Budget 초과는 강제 hard drop으로 순수 성공 처리하지 않고 정책 실패로 남긴다. 비상 heuristic fallback은 제품 안정화용이며 모방 성공에서 제외한다.
- 일반 game-over/다른 목표 도달/no-op는 모델 성능 결과이고, stale dispatch·원본 state mutation·무한 loop·처리되지 않은 오류는 hard safety 실패다.

## 7. Artifact와 serving

### Bundle 내용

- Schema/model/encoder version, task와 지원 ruleset/native geometry·관측 한계.
- 각 모델의 feature/token 순서·차원·activation·weights/biases·scaler 옵션/scale/mean, T의 time support와 action 순서.
- Data/code/split signature, 고정 training config, artifact SHA, 정책 선택·scheduler config version.
- 개발/일반화/제품 증거 상태를 별도 표시한다. 개발 Validation 결과를 held-out 최종 보증으로 저장하지 않는다.

숫자 JSON과 명시적 schema를 우선하며 pickle처럼 코드 실행을 수반하는 형식을 제품에서 로드하지 않는다. Dimension/finite/scale>0/support 정렬/출력 합/지원 버전을 검증한다. 파일 경로는 서버 소유 allowlist이며 클라이언트 입력으로 바꾸지 않는다. 로드 실패를 캐시하더라도 복구/재시작 경계를 명시한다.

P는 현재 score/rank를 그대로 보존하고 A/T는 각 softmax 순서·시간 단위·선택 결과까지 serving parity를 확인한다. 수치 tolerance와 ranking near-tie 처리는 결과 전에 명세한다. TS에서 학습을 재현하는 작업은 아니다.

### 실제 재사용 지점과 필요한 변경

| 기존 파일 | 재사용 | 아직 필요한 작업 |
| --- | --- | --- |
| [공통 배치 Notebook](../../../scripts/ml/notebooks/human_common_placement_transfer.ipynb) | 데이터/813 encoder/scaler/fitter/metric | 개발 weight export·로드 검증 |
| [목표 prefix Notebook](../../../scripts/ml/notebooks/human_goal_conditioned_prefix.ipynb) | prefix·분류·time support·CRPS | 공통 좌표/context·action 조건 시간·현재 split/weight |
| [reachable planner](../../../src/client/game/ai/heuristic/reachablePlacementPlanner.ts) | 현재 pose의 후보/경로 근거 | 정적 후보와 차이·시간 지연 하 실제 도달 검증 |
| [PVE service](../../../src/server/services/pveAiPlayerService.ts) | policy 경계·authoritative apply·fallback | 기존 plannedActions 소비와 새 next-action/dueAt controller를 구분 |
| [ticker](../../../src/server/services/authoritativeTickerService.ts) | room lifecycle·현재 tick 실행 | 대기 skip·중단·동시 room의 budget 검증 |
| [기존 benchmark](../../../scripts/run-placement-v4-pve-gameplay-benchmark.js) | core 실행·고정 seed·safety 집계 패턴 | V4 가정·고정30×500 판정은 그대로 새 모델에 적용하지 않음 |

제품의 기존 policy enum/room validation/UI까지 caller 영향 범위를 확인한 후 별도 구현한다. V4용 타입·40행 미지원 guard에 새 MLP를 억지로 끼워 넣지 않는다. 새로운 selector 이름은 그 단계에서 정한다.

## 8. 평가 경계

| 평가 | Goal / prefix | 해석 |
| --- | --- | --- |
| Oracle one-step | Human / Human | 조건이 주어진 행동·시간 설명력 |
| Predicted-goal diagnostic | P 예측 / Human | goal 분포 변화 민감도; goal 불일치의 원래 행동은 새 경로 정답이 아님 |
| Core closed-loop | P 예측 / 자체 | 목표 도달·다른 고정·반복·개입·실행 시간 |
| Product demo | P 예측 / 자체 + 실제 서비스 | lifecycle·fallback·체감·rollback |

학습 배치+core planner 경로는 goal 달성의 보조 baseline이다. Human 조작 정답/완성된 정책으로 부르지 않는다. 정책 실패를 planner가 교정한 경우 intervention으로 남기고 pure/assisted metric을 분리한다.

## 9. Hold·통합 신경망의 조건부 확장

현재 블록/Hold 후 블록의 배치 집합을 함께 평가하는 [공동 선택 제안](../strategy/ai-plan.md#hold-공동-선택-검토-제안-미채택)은 미채택 대안이다. no-Hold는 현재 기준선이며 영구 제외 요구가 아니다. 사용 가능한 표본과 학습 계약을 확인한 뒤 범위를 결정한다. 현재 블록 내 scorer 점수의 단순 교차 비교는 검증된 Hold 가치가 아니다.

- 기존 deferred Hold만으로 사용 가능 여부·전후 piece·시점을 확인할 수 있는 범위를 별도 검토한다. 불가능하면 시도 연구까지로 종료하고 no-Hold 체험을 최종 Hold 완성으로 부르지 않는다.
- 별도 모델 없이 완성된 Human target을 Hold 이전 선택의 원인처럼 사용하지 않는다. 미사용=Hold 가능 상태의 음성 label이라는 가정도 금지한다.
- 계층형 baseline에서 prefix 기억/공유 표현 부재가 실패 원인이면 작은 recurrent/shared encoder와 task head를 비교한다. 같은 정보·split·실행기·loss mask·budget으로 비교하며 데이터 수만으로 자동 전환하지 않는다.
- 통합 학습에서도 미기록 action 상태는 생기지 않는다. Placement label을 모든 action에 반복해 긴 sequence의 weight를 부풀리지 않는다.
