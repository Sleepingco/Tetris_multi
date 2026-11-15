# Human 행동 모방 AI — 실행 계획

갱신: 2026-11-15. **현재 단계: 계층형 설계 반영 완료, 다음 구현은 미시작.**

이 문서는 AI의 현재 상태·다음 작업·중단 기준의 원천이다. 구조/입출력은 [정책 구조 계약](../contracts/human-imitation-policy-architecture.md), 판단 근거는 [V4 이후 연구 재검토](../experiments/ai-research-review-2026-11-15.md), 진행 방식은 [ML 하네스](../../../ai-harness/ml-experiments/README.md)를 따른다. 과거 timing~공통 데이터 실험의 세부 계획은 [이전 계획 역사본](../../archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md)에 보존했다.

## 1. 무엇을 완성하는가

**어디에 놓을지, 어떤 순서로 조작할지, 어느 간격으로 조작할지를 모두 Human 기록에서 배우는 AI**를 만든다. 휴리스틱 배치에 시간만 입히는 hybrid가 아니다.

현재 설계 기준은 **학습 배치 P → 목표 조건 행동 A → 행동 조건 시간 T → 기존 core 실행**이다. 세 부분을 각각 검사하고 한 정책으로 연결한다. 구조를 설계 기준으로 정한 것이며 전체 정책이 이미 학습·검증되었다는 뜻은 아니다.

| 범위 | 완료 시 말할 수 있는 것 | 포함하지 않는 주장 |
| --- | --- | --- |
| 1차 완성 M1 | 현재40행 규칙에서 no-Hold 배치·조작·리듬을 학습한 실험적 PVE 체험 | Human 완전 복제, 공격 의도, Hold 전략, 특정 개인 복제, heuristic보다 강함 |
| 후속 M2 | 기존 로그에서 확인 가능한 Hold/관측을 추가한 모방 범위 확장 | 없는 행동 전 상태를 복원했다는 주장 |
| 연구 후보 | 같은 정보로 계층형과 작은 통합 신경망의 비교 | 데이터가 늘었다는 이유만으로 자동 통합/승격 |

M1에는 **Hold를 사용하지 않는다**는 제품 표시가 필요하다. 이것이 전체 Human 행동 모방 목표의 전부라고 바꾸지 않는다. 새로운 로그 수집 없이 M1을 진행하고 M2의 지원 한계를 결정한다.

## 2. 이미 확보한 것과 아직 없는 것

### 확인한 근거

- 최신 공통 dataset: `human-common-placement-action-v1-1110-20261113-full`. Human-only392게임/23,811구간이며 no-Hold20,889·Hold보류2,922구간이다. 포함 승인425게임 중 예약 Test33게임은 이번 payload 처리에서 제외했다.
- Placement 학습 view: Train338게임/17,754 decision, 새40행 개발 Validation23게임/1,559 decision, 기존20행 Validation31게임/1,516 decision. 조작 학습 row 수는 별도 eligibility 집계가 필요하며 이 placement 수를 그대로 쓰지 않는다.
- 813→64→이진 공유 후보 scorer를 실제 학습했다. 같은 새40행 Validation에서 mixed20_40의 game-macro Top-1은45.16%, MRR0.626782다. 40행 단독은43.40%, 0.608430이며 업데이트 수가 달라 순수 데이터 증가 효과로 분리하지 못했다.
- 공통 dataset manifest SHA: `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- [Full report](../../../data/ml-experiments/human-common-placement-transfer/full-report-run1.json) SHA: `ffb3ce6ccec76e488238439a72740aaf45f84a5797b8912c0b8dbb8e3fa0e23e`. Local ignored evidence이며 Git clone만으로 존재하지 않을 수 있다.
- Latest source/scaler/split/core 근거는 [연구 보고서](../experiments/ai-research-review-2026-11-15.md)에 연결했다. 과거 V4의 다른 cohort/metric과 수치를 직접 비교하지 않는다.

### 아직 없는 근거

- 위 mixed 모델의 재사용 가능한 weight artifact. 현재 report는 metric이고 모델 자체가 아니다.
- 공통 좌표·같은 split에서 목표 P와 행동 A/시간 T를 연결한 학습 및 자체 rollout.
- 실제 중력·현재 pose·garbage·방 종료 중의 조작/예약 안정성.
- 새40행 독립 최종 Test. 기존 예약33게임은 이미 timing Test 집계를 본 cohort이고 최신 모델의 새 독립 Test라고 부르지 않는다.
- 첫 입력까지의 생각 시간, 실제 키를 누른 시간, 공격에 반응한 의도, Hold 선택의 충분한 전후 상태.

## 3. 계속 지킬 데이터와 평가 계약

1. 기존 로그만 사용한다. PVE의 Human·PVP의 정상 Human 양쪽을 승패로 선별하지 않는다. Heuristic/ML 행동은 label에 넣지 않는다.
2. 현재 dataset·품질 판정·게임 split을 보존한다. 원본 `new_unassigned` pool을 덮어쓰지 않고 실험 view의 고정 gameId 배정만 재사용한다.
3. P/A/T 모두 동일 게임 경계를 사용한다. Player별 식별 근거가 충분하지 않으면 game split을 새로운 사람 일반화로 설명하지 않는다.
4. Native20의 미기록 상단/규칙은 unknown이다. 40행과 같은 좌표 형식으로 저장한 것이 같은 관측 정보라는 뜻은 아니다.
5. Human 목표는 학습 label/명시적 oracle 조건이다. 배치 직전 board를 모든 과거 action의 직전 board로 붙이지 않는다. 미래 간격·미래 행동·결과는 prefix에 넣지 않는다.
6. 첫 interval=null과 관측0ms를 구분한다. 빠른 행동·Hard drop·짧은 구간을 임의 삭제하지 않는다. Hold/gap은 과제별 eligibility로 분리한다.
7. 기존 Validation은 개발 판단용이다. 새 구조 선택에 반복 사용했음을 밝히고 final unseen 성능이라고 쓰지 않는다.
8. Macro/game 분포를 primary로, micro/전체 row를 secondary로 보고 분모·제외·override·fallback을 함께 기록한다.
9. 전체 상태 감사·동일 업데이트 비교·추가 로그·통합 신경망을 다음 단계의 의무로 추가하지 않는다. 입력/계약이 바뀌거나 구체적 실패 근거가 있을 때만 관련 검사를 연다.

## 4. 완료 경로와 작업 단위

구현 요청 한 번은 아래 한 단계 또는 그 안의 명확한 구현 단위까지만 진행한다. 각 단계는 Notebook/코드 준비 → 사용자 Full 실행 → 결과 판정 순서다. **4단계 계획이지 정확히4번의 프롬프트/실행으로 끝난다는 약속은 아니다.** 구현 요청에 Full·다음 단계·commit 권한을 묶지 않는다.

| 단계 | 질문 | 산출물 | 종료 판정 |
| --- | --- | --- | --- |
| P1 개발 배치 모델 | 현재 학습 점수를 보존해 다시 읽을 수 있는가 | 숫자 artifact·로드 추론·학습 provenance | 개발 checkpoint 유효, 일반화/제품 승격 아님 |
| P2 목표 조건 조작·시간 | 같은 데이터 경계에서 목표를 조건으로 조작/간격을 설명하는가 | A/T artifact·oracle/오차 전파 분석 | 연결 실험 후보 또는 명확한 실패 이유 |
| P3 자체 코어 실행 | 자기가 고른 목표와 행동을 끝까지 실행하는가 | controller·offline core runner·closed-loop report | 기술 안전 + 사전 개발 screening |
| P4 실험적 체험 | 서비스에서 범위를 알리고 안전하게 체험 가능한가 | opt-in UI/서버 정책·rollback·안내 | M1 실험적 no-Hold 체험 준비 |

현재 다음 작업은 **P1 하나**다. 이 문서는 아직 없는 Notebook/모델을 실행 가능한 산출물처럼 링크하지 않는다.

## 5. P1 — 현재 mixed 배치 모델의 개발 checkpoint

### 구현 범위

- [공통 배치 Notebook](../../../scripts/ml/notebooks/human_common_placement_transfer.ipynb)의 loader, 813 encoder, 후보, weighted scaler/fitter, ranking metric을 재사용한다.
- 기존 사용자 실행본은 수정하지 않고 다음 전용 Notebook에서 학습·export·로드·결과 판독을 한 흐름으로 설명한다. 별도 Python trainer/test 파일은 만들지 않는다.
- 고정 mixed Train338게임, 4epoch, seed1729와 현재 optimizer/weight 설정을 그대로 사용한다. Validation을 Train에 편입하거나 export와 함께 튜닝하지 않는다.
- 현재 report에 weight가 없으므로 **사용자 승인 Full에서 한 번 다시 fit**하여 숫자 JSON으로 보존한다. Report만으로 weights를 복구했다고 하지 않는다.
- 원래 모델과 로드 모델을 같은 candidate row에 적용해 score/rank를 비교한다. Scaler `with_mean=False`의 x/scale, feature 순서, weights/biases, shape, finite와 provenance를 검사한다.
- 현재 core의 reachable 후보와 학습 static 후보 차이는 소수 대표 fixture에서 확인한다. 원본 전체 coverage를 무조건 다시 계산하지 않는다.

### 실행·결과

- 논리 Experiment ID 제안: `human-placement-development-checkpoint`. 실제 경로/파일 생성은 다음 구현 요청에서 명세한다.
- 결과는 새로운 ignored revision에 artifact·training report·실행 Notebook으로 보존한다. Source Notebook은 설정/실행/판독 셀을 분리하고 `RUN_FULL=False`로 신규 작성한다.
- 단계 완료: schema/유한값/입력 불변/재로드 점수·rank/학습 설정 일치. 이전 score 차이는 원인을 조사하고 허용오차를 결과에 맞춰 올리지 않는다.
- 개발 artifact는 final freeze가 아니다. 두 번째 동일 Full은 자동으로 요구하지 않고 동결 또는 비결정성 의심 시에만 승인받는다.
- 실패하면 export/encoder 문제를 고친다. 데이터를 더 모으거나 모델을 크게 하는 단계로 뛰지 않는다.

## 6. P2 — 같은 split의 목표 조건 행동·시간

### 입력/학습 설계

[정책 구조 계약](../contracts/human-imitation-policy-architecture.md#4-at--목표-조건-조작시간)에 차원과 정보 경계를 정의했다.

- 기존 goal-prefix 구현을 재사용해 Action107→64→6, Timing113→64→K를 시작 후보로 만든다. Timing은 다음 action을 조건으로 하며 K≤16의 Train-only 시간 support를 사용한다.
- 목표/조각·최근8행동/관측간격·누적 count·buffer/ruleset만 사용한다. 현재 pose/공격량을 각 과거 행동에 알고 있었다고 가정하지 않는다.
- Placement와 같은338/23/31 게임 경계를 쓰고 no-Hold control/timing 적격 구간·row 수를 새로 집계한다. P2의 필수 입력 부재는 구간별 제외 사유로 보고한다.
- Action loss는 segment당 총1, Timing은 유효 timing row가 있는 segment당 총1. 기존 row-weight 실험과 다른 계약임을 기록한다.
- 첫 action은 BOS로 학습하지만 첫 시간은 학습하지 않는다. Hold2,922구간을 no-Hold 음성 label로 재활용하지 않는다.

### 모델 선택과 예산

시작 예산은 작은 모델 하나씩이며 sweep은 하지 않는다.

1. Train338게임 안에서 고정 game hash로 inner fit270 / monitor68을 나눈다. 실제 적격 게임이 줄면 빈 게임/규칙 분포를 먼저 보고하고 명세의 분모를 확정한다.
2. A와 T 각각 최대30epoch·patience3·min_delta1e-4로 inner 학습한다. A는 weighted NLL, T는 **Train support 간격으로 정규화한 CRPS**를 monitor로 사용해 min_delta 단위를 명확히 한다. 원래 ms CRPS도 함께 기록한다.
3. 고른 epoch 수만 전체338 Train에 새로 fit한다. Inner scaler/support는 inner fit만, refit scaler/support는 전체Train만 사용한다. External Validation으로 epoch를 다시 고르지 않는다.
4. Full 한 회의 예산은 최대4개 fit(A inner/refit, T inner/refit)이다. Seed/optimizer/batch·support normalization은 구현 명세에서 결과 전에 고정한다. 여기서 신경망 크기·loss weight 탐색을 자동 추가하지 않는다.

이 예산은 계획값이고 아직 실행하지 않았다. Support가 퇴화하거나 eligible 게임 부족으로 위 설계가 성립하지 않으면 작은 재설계안을 보고하고 Full 전에 정한다.

### 비교와 해석

- 간단한 Train-only 행동 빈도/직전행동 조건과 시간분포를 같은 적격 row에서 baseline으로 둔다. 과거 B3 수치와 다른 분모를 직접 비교하지 않는다.
- Action: NLL, macro-F1, action별 precision/recall, confusion. Hard drop의 비율·종료 전 전이·과소 예측을 별도 표로 본다.
- Time: CRPS(ms), calibration/0ms 확률, 구간별 분포. Median MAE는 보조로 둔다.
- Human goal+Human prefix의 oracle one-step과 P 예측 goal 조건의 민감도 분석을 구분한다. 목표가 다른데 기존 Human action을 새 목표의 정답으로 재라벨하지 않는다.
- T는 Human action 조건과 A 예측 action 조건을 각각 측정한다. 분리 예측의 좋은 점수가 연결 성공을 보장하지 않는다.
- 목표 조건이 단순 baseline보다 유용하지 않으면 데이터 불충분/정보 부재/표현 문제를 구분한다. 같은 Validation 반복 튜닝 대신 실패 유형을 보고한다.
- P3로 갈 수 있는 것은 **실행 검사를 해볼 개발 후보**이지 Human 모방 성공 판정이 아니다. P2가 불리해도 작은 core fixture로 실패를 진단할 수 있지만 체험 승격은 보류한다.

## 7. P3 — 자기 목표·자기 행동으로 core 실행

### 먼저 연결해야 할 것

- 기존 TypeScript authoritative core·reachable planner를 사용한다. Python에서 중력/회전/garbage를 재구현하지 않는다.
- 현재 PVE는 완성된 `plannedActions`를 소비한다. 새 정책은 매번 다음 행동/시간을 예측하므로 별도 controller 상태와 dueAt 예약 경계가 필요하다. 기존 실행기를 그대로 연결했다고 보고하지 않는다.
- 첫 구현은 offline runner에서 검증하고 live PVE service 변경은 P4로 분리한다. 기존 V4 benchmark의 core 호출/집계 패턴을 재사용하되 V4 전용 schema·30×500 판정을 새 모델에 강제하지 않는다.
- Python→TS는 학습 parity가 아니라 **고정 artifact 추론 parity**다. P score/rank, A/T 확률, seeded 시간 선택을 검사한다. Near-tie·tolerance·PRNG 계약을 결과 전에 고정한다.
- Controller: goal 선택 → 다음 행동/시간 → 하나의 예약 → 기존 core 입력 → 실제 prefix 갱신. Piece/board 변경·종료의 무효화, no-op/step/replan budget과 fallback을 검사한다.

### 평가 설계

1. 작은 합성 fixture는 성능 표본이 아니라 잘못된 상태 변경·무한 반복·낡은 입력 실행을 막는 테스트다. 첫 입력,0ms,blocked move,lock,새 piece,garbage,room 종료,artifact 오류를 포함한다.
2. Offline development Full 설계값: 고정30 streams×최대200 placements, 별도 seed prefix `human-imitation-dev-v1`. 두 정책에 같은 시작 상태·piece stream·simulation clock을 준다.
3. Baseline은 **같은 학습 P + core planner 경로**다. 비교 후보는 같은 P + 학습 A/T다. Planner 경로는 Human 동작 label이 아니라 목표 도달의 비교 기준이다.
4. 첫 Full의 외생 공격은0으로 고정해 조작 연결을 분리한다. Garbage/동시 이벤트는 별도 core safety fixture이며 공격 대응 성능을 증명하지 않는다.
5. 목표 도달률, 잘못된 고정, lock 전 game-over/timeout, no-op·목표 재선택, step 수, sampled/applied 시간, 개입·fallback을 집계한다. Pure/assisted를 분리하고 시간·placement cap에 걸린 구간은 censored 수로 표시한다.
6. 목표를 고른 모든 episode를 분모에 남긴다. 재계획했다고 실패를 삭제하지 않는다. 최초 목표 도달과 최종 재계획 목표 도달을 별도로 기록한다.

### 사전 개발 gate

아래 수치는 **제안된 개발 screening 기준**이며 관측 결과가 아니다. 구현 명세에 고정한 뒤 Full 결과를 보고 완화하지 않는다.

- Hard safety: 원본/authoritative state 외부 mutation, stale dispatch, 무제한 loop, unhandled error는0.
- 순수 최초 목표 도달률: 같은 P+planner 대비 감소가10%p 이내. Planner도 충분히 도달하지 못하면 학습 A/T 판정보다 후보·시간적 도달 계약부터 점검한다.
- 보조 planner/heuristic 개입 또는 budget 실패 episode 비율은5% 이하. 개입 성공을 pure 성공으로 올리지 않는다.
- 30-stream 집계만이 아니라 game/stream 분포와 차이의 불확실성을 함께 보고한다. 통과해도 통계적 동등성·Human indistinguishability·gameplay 우월을 주장하지 않는다.
- 실패 시 대응: 잘못된 goal/후보 → P/도달성, 반복/잘못된 종료 → A, clamp/시점 이탈 → T/scheduler. 병목에 한해 다음 한 실험을 제안한다.

Action argmax가 반복/종료 편향을 보인다는 증거가 생겼을 때만 sampling 또는 짧은 sequence model을 별도 비교한다. 실패를 조용히 planner로 교정하여 시험을 통과시키지 않는다.

## 8. P4 — 사용자 opt-in 체험과 마감

P3를 통과하고 별도 제품 구현 요청을 받은 뒤 진행한다.

- 서버 policy 선택·room validation·UI·service/ticker caller를 함께 확인한다. 휴리스틱 기본값과 기존 V4 경로는 유지하고 신규 experimental 정책은 명시적 선택일 때만 lazy load한다.
- 현재40행 ruleset/학습 Human 집단/no-Hold/첫 시간 미학습을 안내한다. 이름·문구는 “사람 기록을 학습한 실험 AI”로 쓰고 특정 사용자 완전 복제나 더 강한 AI라고 홍보하지 않는다.
- 새로운 policy/controller에는 match/player별 상태, match 종료/재시작 정리, 모델 실패·budget 초과의 명시적 fallback/중단 계약이 필요하다.
- AI 기록이 Human 학습 자료로 섞이지 않도록 현재 provenance 분기와 exporter를 확인한다. 새 DB/log 수집을 시작하지 않는다. 기존 계약으로 표현할 수 없다면 별도 schema 변경 필요성을 보고하고 그 경계에서 멈춘다.
- Test 범위: default unchanged, 두 room 독립성, model load/error cache, pending 취소, rejoin/finish, 안전 fallback, UI 선택/안내, 기존 PVE 회귀. 관련 Node/ML·전체 verify·브라우저 검증을 수행한다.
- 사용자의 화면 관찰로 과도한 반복·전혀 다른 리듬·종료 지연을 확인한다. 가능하면 같은 placement 목표/속도 조건의 planner와 비교한다. 이는 사용성 관찰이며 자동 Human 유사도 증명은 아니다.
- Artifact/config는 고정 버전으로 묶고 실제 서버 추론 비용을 측정한다. CPU wall time과 시뮬레이션 행동 시간은 별도로 기록한다. 매 tick마다 모델을 로드하거나 DB/evidence를 await하지 않는다.
- 개발모델 선택, 동결 재현 실행, 배포/기본값 변경, commit/merge/push는 각각 명시적 승인 사항이다. M1 제공에 canonical/production 품질 보증을 자동 부여하지 않는다.
- Rollback: experimental selector 비활성 → 기존 heuristic 유지 → 이전 호환 artifact 복원. 원본 데이터·사용자 로그·DB row를 삭제하지 않는다.

완료 보고는 `experimental_no_hold_imitation_ready`에 해당하는 범위와 미완료 Hold/첫 시간/공격 반응을 함께 표시한다. 이 상태 이름은 계획된 보고 계약이며 지금의 실행 결과가 아니다.

## 9. 더 강한 모델·통합 신경망은 언제 하는가

| 관측된 병목 | 다음 비교 후보 | 하지 않을 것 |
| --- | --- | --- |
| P의 반복적인 형태/새 보드 실패 | 작은 board CNN 또는 set/candidate encoder; 같은 정보·budget 비교 | 배치 ID2133 분류로 회귀, 정답 후보 주입 |
| A가 긴 prefix/현재 진행을 표현 못함 | 작은 GRU/shared prefix encoder, 같은 goal·자체 실행 비교 | “게임 수가 부족”만으로 대형 Transformer |
| Goal과 action 연결 불일치가 주요 원인 | 공유 표현+placement/action/time head의 통합 모델 | 미기록 행동 전 board를 미래 snapshot으로 대체 |
| T가 action별 분포/0ms를 못 맞춤 | 조건부 support/연속 혼합 분포, calibration 비교 | MAE만 줄이는 고정 지연을 Human 리듬이라고 설명 |
| Hold 전후 정보가 충분한 일부 구간 | Hold/no-Hold 의사결정과 교체 후 목표의 별도 view | Hold 가능 상태가 아닌 모든 행을 음성 label로 사용 |
| Gameplay 강도 자체를 높이고 싶음 | 별도 목표 승인 후 search/RL/전문가 정책 비교 | 입문자 모방과 승률 극대화를 같은 목표처럼 보고 |

기존 데이터로 결론이 안 나면 해당 능력을 미지원으로 남긴다. 새 수집이 가능한 시점이 오더라도 이 계획의 선행조건으로 소급하지 않는다. 데이터 추가 시에는 source별 정제→공통 view→새 lineage/split revision 순서이며 원본을 섞어 덮어쓰지 않는다.

### Hold 공동 선택 검토 제안 (미채택)

2026-11-15 사용자는 현재 블록·보관 블록·공개 Next를 보고 Hold 후 배치가 더 유리하면 Hold를 선택하는 방향을 제안했다. **검토 대안이며 아직 학습/채택/범위 변경 승인이 아니다.** 위 no-Hold M1은 현재 기준선이지 Hold를 영구 제외한다는 목표가 아니다.

- 후보 구조: Hold 안 함의 배치 집합과 Hold 후 배치 집합을 같은 선택 문제로 평가한다. 보관함이 있으면 보관 블록, 비어 있으면 Next 첫 블록이 들어오며 실제 Hold 사용 가능 여부를 core에서 지킨다.
- 모방 label은 확인된 Human의 Hold 여부와 배치다. 현재 scorer는 주어진 블록 안의 선택을 학습했으므로 서로 다른 블록의 최고 점수 차이를 검증된 Hold 가치/장기 전략으로 바로 해석하지 않는다.
- 보류2,922구간은 삭제하지 않는다. 기존 자료에서 Hold 직전 board/current/held/공개 Next/availability와 교체 결과를 확인할 수 있는 표본을 구분한다. 최종 snapshot으로 교체 전 상태를 조용히 역산하거나 미사용 전부를 음성 label로 만들지 않는다.
- 다음 판단에 필요한 것은 사용 가능한 표본 수·source별 시점 근거·기존 split 유지 여부다. 충분하면 공동 선택 실험 명세와 P1/P2 변경안을 제안하고, 부족하면 확인 가능한 시도 연구와 no-Hold 기준선을 구분한다. 새로운 로그 수집을 전제로 하지 않는다.
- Hold 사용 여부·배치 선택의 모방과 조작 도중 Hold 실행 시점의 모방은 별도 평가한다. 현재 A/T6종 계약에 Hold를 몰래 추가하거나 기존 실험 지표를 Hold 성능으로 쓰지 않는다.

## 10. 하네스에 남기는 것과 줄이는 것

**유지/강화:** Human-only, provenance, immutable 입력, game split, Train-only transform, 정보 시점·oracle 표시, artifact 검증, 실행 안전, 사용자 Full 승인, pandas/Matplotlib와 학습용 설명.

**줄임/제거:** 루트 안내의 오래된 “다음 실험” 복제, 의무적인 Human tiny Smoke, 모든 Full의 자동2회 반복, 종료된0ms 조사/완료 데이터 감사의 근거 없는 재개, JS 학습 재현, 상시 heuristic 승률 gate, 미래 미구현 비교 셀, 새로운 Python helper/test 양산.

- 문서/표시만 바꾸면 관련 링크·경로·계약과 diff를 검사한다. 모델 계산/데이터가 그대로면 Full을 반복하지 않는다.
- 신규 Notebook은 설명→설정→내부 assert→Full→저장 report 판독으로 나눈다. Full-only 실험에도 실행 전 검사는 있다.
- 실행본·결과는 프로젝트 ignored 경로에 보존한다. 임시 경로를 최종 증거의 유일한 보관처로 쓰지 않고 이유 없는 verify 복제 폴더를 만들지 않는다.
- 과거 명세의 정확한 당시 명령/반복 횟수는 증거로 유지한다. 새 공통 규칙으로 과거 결과가 더 강하게 검증된 것처럼 바꾸지 않는다.

## 11. 다음 요청의 범위

“P1 개발 배치 checkpoint Notebook을 구현하고 내부 검사까지만 진행”이 다음 작업이다.

먼저 해당 단계 명세에 실제 파일·reuse 경로·고정 설정·1회 Full 예산·출력 경로·검증을 적고 구현한다. 사용자가 Notebook Full을 실행한 뒤 report를 해석한다. 지금 단계에서는 P2 학습, 새 로그, runtime 연결, commit을 자동 시작하지 않는다.
