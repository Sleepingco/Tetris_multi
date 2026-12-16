# Human 모방 정책 구조 — 분리 학습·통합 실행 설계 v3

설계일: 2026-11-15, Hold/proxy·실행 단위 보완: 2026-11-16. **설계 기준이며 아직 구현/실측된 전체 정책이 아니다.** 실행 순서·예산·완료 판단은 [AI 계획](../strategy/ai-plan.md), 근거는 [연구 재검토](../experiments/ai-research-review-2026-11-15.md)를 따른다. v3는 문서 설계 버전이며 기존 dataset/model schema를 변경하지 않는다.

## 1. 목표와 첫 제공 범위

2026-11-18 목표 조건 h0 후보: [명세](../../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-gru.md)·[Notebook](../../../scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb)은 같은 scaled554 안의 목표16 `[422:438]`을 Linear16→32/tanh로 변환해 각 prefix의 GRU 초기 hidden에 넣는다. 기존 sequence11→GRU32·concat586/head64→7은 유지한다. 추가층은0 초기화하며 parameter42,887(+544)다. Row/게임 hidden을 이어받지 않고 새 pose/성공·feature/label을 넣지 않는다. 기존554 numeric runtime adapter/P/T/scaler를 그대로 재사용하며 별도 artifact에서 goal_init shape·conditioning 계약을 검증한다. Patch는 기준선 교체 근거가 부족해 기존9,336 모델을 유지하고 실제 후보 Full은 사용자 실행 대기다.

2026-11-18 목표 중심 국소 문맥 후보: [명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-goal-local-context.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_goal_local_context.ipynb)은 기존 scaled554에 goal bbox 기준8×8×4(occupied/goal/observed/in_canvas)256개를 붙인810입력이다. Sequence11→GRU32와 concat842→head64→7,58,727parameters다. 기존9,336 혼합 모델을 기준선으로 보존하고 새 A만 같은 예산으로 학습하는 실험이며 제품 구조 채택은 아니다. Native20 미관측 상단·좌표 밖·관측 빈칸을 구분하고 actual pose/입력성공/core projection은 넣지 않는다. 기존554 scaler·P/T·core는 고정하며 head capacity 차이를 명시한다. 실제 Full은 사용자 실행 대기다.

2026-11-18 혼합A 비교: [명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-transfer.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb)은 기존A545 문맥 뒤에 nativeRows2/bufferStatus3/ruleset3/legacy_stage_unknown1을 붙인554입력과11→GRU32→concat586→64→7을 두조건에 공통 사용한다. 현재40행만학습/mixed20+40행학습의4,668updates를 비교하며 Scaler는 각Train으로fit한다. P/T·core/도달성은 고정한다. 이전545모델은참고기준선이고 source/차원이 달라 새control과 수치parity를 주장하지 않는다. 자료는저장본만읽고 새raw복원/학습자료합성을하지않는다. 실제Full/제품승격은미실행이다.

2026-11-17 혼합 자료 준비: [명세](../../../ai-harness/ml-experiments/experiments/human-mixed-training-materialization.md)·[Notebook](../../../scripts/ml/notebooks/human_mixed_training_materialization.ipynb)은 기존20/40행 Human392게임을 공통 턴 단위로 저장한다. 입력/label/행동열·P/A/T/sequence-only mask를 분리하고 Train338/Validation54·예약Test33 경계를 유지한다. 20행 padding은 이미 정제돼 있으며 nativeRows/bufferStatus/ruleset와 unknown-stage proxy 가정을 함께 전달한다. 이후 학습은 새 JSONL/manifest만 읽고 모델별 입력/scaler를 만들며 원본 복원을 반복하지 않는다. 이는 현재545입력 모델의 weight/규칙 지원을 확장한 것이 아니다. GRU-Full은 개발 기준선으로 보존하고 observation-aware 혼합 학습은 별도 작업이다.

2026-11-17 개발 비교: [GRU window 명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-window-comparison.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_window_comparison.ipynb)은 A만 바꾼다. 기존545 context/Train scaler와11차원 과거 행동·기록 간격/mask → 표준 GRU32 → context와 concat577 →64→7이다. GRU-8/Full의 구조·초기화·행순서·12epoch는 같고 window만 다르며 다른 row/턴/게임 hidden을 이어받지 않는다. P/T·도달성 필터·controller를 고정하고 미래 정답/현재 pose·성공을 추가하지 않는다. Full은 아직 미실행이고 제품 구조로 채택한 것이 아니다. MLP 대비 용량/optimizer 차이와 Full의 token 비용 증가를 함께 해석한다.

수집된 여러 Human의 **Hold 여부 + 배치 선택 + 조작 순서 + 조작 간격**을 학습한다. 휴리스틱이 목표 위치를 정하고 타이밍만 바꾸는 정책이 아니다.

목표 제공 범위는 현재 40행 ruleset의 **Hold 포함 실험적 PVE**다. 실제 지원은 기존 로그의 선택 시점/교체 근거와 학습·실행 검증을 통과한 범위로 제한한다. No-Hold는 비교/제한 checkpoint이며 목표 전체를 대신하지 않는다. 첫 생각 시간·공격 의도·개인 스타일 복제·장기 최적 Hold 전략은 증명하지 않는다.

기존 규칙 검사·후보 탐색·서버 입력 경로를 재사용한다. 학습은 Python Notebook, 실제 제품 추론은 기존 TypeScript 서버 경계가 목표다. 새 Python 서버·DB 필드·프레임워크·LLM·강화학습을 추가하지 않는다.

### 첫 연결 실험 L1의 제한 계약

- P(턴 단위 Hold·배치), A(다음 입력 시도), T(선택 입력까지의 기록 간격)는 **별도 파라미터/최적화**를 갖는다. 하나의 Notebook/Full에서 순서대로 fit·재로드·평가하고 하나의 artifact 묶음으로 저장한다. 전체 공유 encoder·합산 loss·공동 gradient는 첫 기준선에 넣지 않는다.
- 현재 출발 집합은 H0c의40행 Train92게임6,510턴/개발Validation23게임1,378턴이다. 각 과제의 실제 유효 턴/행과 공통 연결 평가 교집합을 분리한다. 옛 mixed20_40의338게임·813차원·지표는 이력/재사용 근거이지 현재 학습 계약이 아니다.
- 입력은 **직전 boardAfter/queue/hold에 근거한 턴 시작 proxy**다. 직접 관측이나 실제 Hold 순간의 상태가 아니며 availability는 assumed_fresh_turn 가정이다. 선택한 endpoint 일관 구간만 사용하므로 미래 기반 선별 편향을 남긴다.
- 이 가정을 표시한 개발 실험 설계를 준비한다. 기존 report의 trainingAuthorized=false를 수정하거나 학습/제품 승격이 완료됐다고 선언하지 않는다. 실제 구현·fit budget·Full 권한은 L1 명세에서 구분한다.
- 후보 membership/변환/행동 mask 검사는 같은 구현·실행 흐름에 넣는다. 이미 끝난 H0 감사를 다시 열지 않고 실패한 구체 경계만 보고한다. 자기 이력 gameplay는 별도 P3 증거다.

## 2. 정보와 책임 흐름

아래는 추후 자체 실행의 책임 흐름이다. 학습 로그가 이 authoritative state를 과거 모든 시점에 보존한다는 뜻은 아니다. L1 학습은 위 proxy/attempt 계약을 적용한다.

```text
서버 authoritative current state
  ├─ board/current/held/공개 Next/availability/ruleset
  │                 → 현재·합법적 Hold 후 후보 생성(core)
  │                               ↓
  │                  P: 공동 scorer → (useHold, piece, cells) g
  │                               ↓
  └─ 안전 검사 전용 상태     A: 목표/교체 phase/과거 이력 → 다음 행동 a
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

### 기존 no-Hold 재사용 기준

- 기준 후보: `human_common_placement_transfer.ipynb`의 mixed20_40, Train 338게임/17,754 decision.
- 입력 813: board occupancy400 + piece7 + bufferStatus3 + ruleset3 + candidate occupancy400.
- 모델: 813 → ReLU64 → binary sigmoid1, 4epoch·seed1729다. 비교 기준으로 보존하되 Hold 확장 전에 이 모델을 export만을 위해 다시 학습하는 것을 의무화하지 않는다.
- Scaler: Train-only, 후보1/K weight, `with_mean=False`. 추론은 **x/scale**이며 mean을 빼지 않는다.
- Loss: 선택 후보 weight1/2, 대안 총 weight1/2. 모델 출력은 독립 binary 점수이고 합1인 Human 선택 확률이 아니다.
- Physical class는 piece와 정렬된 occupied cells다. Alias 수로 표본/weight를 늘리지 않는다. T-Spin 판정 이력까지 동일하다는 뜻은 아니다.

### Hold·배치 공동 선택 설계

- 직접 관측 정책의 기준은 선택 시점이 입증된 board/current/held/공개 Next/availability다. **L1은 별도의 제한 proxy 모드**로서 직전 결과 보드·queue[0]의 현재 조각·직전 held·queue[1]의 첫 Next만 사용한다. 가정 availability를 관측 feature처럼 넣지 않고 missing/빈 slot을 구분한다. 현재 lock 직전 board/queue나 미래 결과를 입력으로 복사하지 않는다.
- 선택지 `g = (useHold, placedPiece, occupiedCells)`를 하나의 후보 집합으로 만든다. Hold 미사용은 현재 조각, 사용은 보관함이 차 있으면 보관 조각, 비어 있으면 공개 Next 첫 조각을 배치한다. 임의의 Next를 골라 오는 구조가 아니다.
- 후보 생성은 실제 core의 Hold·spawn·도달성 규칙을 따른다. Hold가 불가능하거나 교체 스폰에 실패하는 분기를 정상 배치 선택지로 넣지 않는다. Core transition은 격리된 상태에서 검사하며 실제 상태를 후보 탐색 중 변경하지 않는다.
- P의 시작 설계는 `[proxy 상태, useHold, placedPiece, candidate cells] → ReLU64 → scalar logit`이다. P 내부에서는 후보 scorer를 공유하고 후보 집합 softmax/NLL을 학습하지만 A/T와는 파라미터를 공유하지 않는다. 차원·순서·최적화 예산은 L1 명세에서 고정한다. 기존 binary loss/weight와 같다고 부르지 않는다.
- `Pr(g | s) = exp(score(s,g)) / Σ exp(score(s,g'))`는 해당 후보 집합 안의 학습 선택 확률이다. Hold 확률은 useHold 후보 확률의 합으로 진단하며, 실행은 전체 후보 중 최대 점수 선택을 시작 계약으로 한다. Long-term return이나 승률 점수가 아니다.
- Decision별 총 loss weight1을 시작 계약으로 하고 Train-only transform을 사용한다. Alias는 같은 분기·조각·occupied cells 안에서만 묶는다. 같은 cells라도 Hold 분기가 다르면 held/queue 미래 상태가 달라 별도 선택지다. 분기별 후보 수·확률 질량·게임별 Hold 비율을 함께 진단한다.
- L1 정답은 제한 view의 **그 턴에 Hold한 여부와 최종 selectedPlacement**다. 관측된 시도와 endpoint의 일관성에 근거한 조건부 label이며 실제 Hold 순간의 최적 판단·성공 인증은 아니다. 휴리스틱 점수/line clear로 정답을 만들거나 기존 binary 점수의 블록 간 비교를 Hold 가치로 쓰지 않는다.
- 관측 불명확·정답 후보 미포함·다중 label은 제외 사유와 coverage로 보고한다. 미래 결과로 후보를 추가하거나 정답을 주입하지 않는다. Snapshot 정적 후보 coverage와 실제 Hold 전 상태에서의 도달 가능성은 별도 검증이다.

예를 들어 현재 T·보관 I이면 T의 합법 배치와 **Hold 후 I의 합법 배치**를 함께 비교한다. 사람이 Hold 후 I를 오른쪽에 놓았다는 것이 확인되면 그 공동 선택이 정답이다. 이는 I의 공격 점수가 높아서 붙인 정답이 아니라 사람의 관측된 선택이다.

### 추론 기준

- 실제 board/active pose와 합법적 Hold 후 spawn pose에서 기존 `generateReachablePlacements`를 호출하고 분기별 physical class로 묶는다. 기존 planner 자체가 Hold를 수행하는 것은 아니므로 core 교체와 후보 생성을 잇는 경계가 필요하다. Heuristic 점수로 후보를 선별하지 않는다.
- 학습의 static-supported class와 runtime reachable class가 다를 수 있다. 대표 fixture에서 차이를 기록하고, static 최고 후보가 reachable이 아니면 reachable 집합에서 **같은 학습 점수**로 다시 선택한다. 이런 제약 선택 횟수는 진단으로 남긴다.
- BFS reachable은 중력·지연·garbage까지 포함한 시간적 도달 보장이 아니다. 실제 실행 전에 상태를 재검사한다.
- Native20 학습자료의 상단 placeholder를 실제 빈 버퍼로 쓰지 않는다. 제품 초기 범위는 observed buffer40이며 model에 선언된 지원 규칙만 허용한다.
- 목표는 최대 score, 동점은 고정 `(useHold, piece, physical-key)` 순서다. 확률 sampling/temperature는 현재 placement 기본에 넣지 않는다. 실제 직렬화/정렬 규칙은 구현 명세에서 고정한다.
- P의 useHold는 턴 전체 목표의 선택이며 즉시 Hold 명령이 아니다. 조작 이후 Hold가 대부분인 자료에서 A/T가 실제 시도를 제안하도록 구분하고, 중간 board/goal 변경에 대한 일반화는 자체 실행에서 별도 확인한다.
- 빈 후보·schema/finite 오류는 명시적 미지원/실패다. 정답 목표를 주입하거나 V4 호환 guard를 해제하지 않는다.

## 4. A/T — 목표 조건 조작·시간

### no-Hold 기준 입력과 Hold 확장

기존 goal-conditioned prefix의 계산을 재사용하되 공통 좌표·context 계약에 맞춰 새 모델을 학습한다. 기존 weight를 그대로 이식하지 않는다. 아래 수치는 **no-Hold 기준안**이며 7종 Hold 모델의 확정 차원이 아니다.

| 입력 | 설계 |
| --- | --- |
| Prefix86 | 최근8 action token/PAD/BOS, 누적 action count6, 이미 관측된 최근8 log interval과 mask. 기존 transform 재사용 |
| Goal15 | piece one-hot7 + 수치 row/col 순서의 목표4cell 좌표8. 공통40행 row/39·col/9; Human target은 학습 조건, 추론은 P가 고른 goal |
| Context6 | placement와 같은 bufferStatus3·ruleset3 순서 |
| Action 입력107 | Prefix86 + Goal15 + Context6 |
| Timing 입력113 | 위107 + 다음에 **실행하기로 선택한** action one-hot6 |

기준 Action은 `move_left`, `move_right`, `rotate`, `rotate_ccw`, `soft_drop`, `hard_drop` 6종이다. Hold 확장은 `hold`를 더한7종이며 입력 prefix/count와 timing의 action one-hot도 함께 바뀐다. 구체 순서는 artifact에 고정하고 기존 parser의 의미를 유지한다. BOS/PAD는 입력 기호이지 실행 action이 아니다. 확장 encoder는 기존107/113입력과 호환되지 않는 별도 version이다.

- No-Hold A 기준 구조: 107 → ReLU64 → softmax6, Human 시도를 label로 하는 cross entropy. Hold 설계는 새 입력 차원 → ReLU64 → softmax7로 확장한다.
- No-Hold T 기준 구조: 113 → ReLU64 → softmaxK. Hold 설계는 확장 A 입력 + action one-hot7 → ReLU64 → softmaxK다. K는 Train에서 정한 0ms atom + 최대15개 양의 시간 support이며 기존 nearest-support label/원래 ms에 대한 CRPS 계산을 재사용한다.
- 이는 설계된 시작 구조이며 아직 fit된 모델이 아니다. 추가 정보는 저장 근거가 있는 목표·prefix/context·교체 phase로 제한하고, 미확인 snapshot board·nextQueue·garbage를 각 과거 action에 붙이지 않는다.
- T 학습에는 Human 다음 action을 조건으로 사용하고 추론에는 A가 선택한 action을 넣는다. 정답 action 조건 CRPS와 예측 action 조건 CRPS를 각각 표시한다. 전자를 전체 정책 성능으로 보고하지 않는다.
- Scaler와 time support는 각 학습 split에서만 fit한다. P와 A/T의 입력/scale이 다르므로 P의 scaler를 공유하지 않는다.
- A와 T도 별도 fit/목적값을 갖는다. 공통 변환 코드를 재사용해도 학습된 상태·epoch·artifact·분모는 구분한다. 긴 행동열이 P를 압도하는 하나의 합산 loss를 만들지 않는다.
- 모든 정상 control row를 유지하되 각 segment의 action loss 총합1, 유효 timing row의 loss 총합1을 시작 계약으로 한다. 기존 row-balanced 실험과 weight가 다름을 기록하고 성능을 직접 비교하지 않는다. 긴 조작열의 지배를 제한하되 희소 행동을 제거하지 않는다.
- 첫 action 종류는 BOS에서 학습한다. 첫 interval은 null이라 timing loss에서 제외한다. 초기 버전은 첫 행동을 다음 가능한 AI tick에 실행하며 **학습한 첫 반응시간이 아님**을 표시한다.
- Hold·sequence gap·미확인 입력은 새 view의 과제별 eligibility를 따른다. 기존 dataset의 Hold eligibility=false를 직접 수정하지 않는다. Gap을 이어붙이거나 가짜 긴 WAIT/하드드롭 label을 만들지 않는다.

### Hold 실행 시점과 교체 후 행동

- P는 **Hold할 것인지와 최종 배치 목표**, A/T는 **어떤 행동을 언제 실행할지**를 담당한다. P의 useHold=true만으로 즉시 Hold를 강제한 prototype은 선택 기능 확인이지 Human Hold 시점 모방이 아니다.
- L1 A의 조건에는 턴 시작 조각/목표·useHold와 prefix에서 알 수 있는 `pre_attempt/post_attempt/no_hold`를 구분한다. 이는 성공 교체가 확인된 `pre_hold/post_hold`와 다르다. 실제 current piece/pose/board를 매 행동에 관측한 것처럼 채우지 않는다. 목표를 Human label로 주는 학습/평가는 oracle 조건으로 표시한다.
- 제한 view의 단일 Hold 시도 순서와 연결을 가정한 조건부 조작 학습을 설계한다. 시도 뒤 실제 성공은 미확인이므로 success label을 만들지 않는다. Sequence gap/목표 불명확/phase 근거 부재는 과제별 mask하고 포함·제외 분모를 보고한다. Runtime은 실제 core 결과로 phase를 갱신하므로 두 phase 의미의 불일치를 연결 위험으로 남긴다.
- 연속 행동의 순서·같은 clock 간격이 확인되면 Hold 전후 interval과 prefix를 보존한다. Hold 자체는 무조건 BOS/0ms로 초기화할 이유가 아니다. 교체 결과/연결이 불명확하거나 gap이면 경계를 나누고 누락 timing을 mask한다.
- Runtime은 useHold=false 또는 post-Hold에서 추가 Hold, pre-Hold에서 목표 교체를 하지 않은 hard drop 등 계획과 모순된 제안을 안전 계약으로 차단하고 **개입으로 집계**한다. Raw7종 분류 지표와 mask 이후 실행 지표를 분리한다. 유효 행동이 없으면 조용한 강제 행동 대신 정책 실패다.

### 행동과 시간 선택

현재 비교 후보는 [A 회전 표현 실험](../../../ai-harness/ml-experiments/experiments/human-action-rotation-awareness.md)의 A545→64→7이다. 기본 A536에 goal 회전 alias mask4·Hold 시도 뒤 회전 **시도** residue one-hot4·overlap1만 추가한다. 실제 pose/입력 성공은 미관측이며 overlap은 도달/Hard drop 허가가 아니다. P830·T543의 파라미터/전처리는 고정하고 T에는 기존 A536+선택 action7만 전달한다. 같은 Human label·가중치로 후보 A만 고정12epoch 학습하며 guard/mask 없이 실제 실행을 비교한다. 구현·합성 검증과 사용자 Full/개선 판정은 구분한다. 기존 A536 artifact 계약을 새 차원으로 덮어쓰지 않는다.

첫 정책은 A의 argmax + T의 support 분포 seeded sampling이다. Action sampling은 별도 후보로 남긴다. Seed·PRNG·누적확률 경계·동점 순서는 serving 전 고정하고 Python/TS에서 검사한다. 모델 확률과 실제 선택 행동, sampled delay와 scheduler 적용 delay를 따로 집계한다.

후속 [좌우 표현 비교](../../../ai-harness/ml-experiments/experiments/human-action-horizontal-awareness.md)는 A545 뒤에 목표 열 분포10개·마지막 Hold 시도 이후 signed 좌우 시도차/9를 추가한 A556→64→7이다. 성공 여부를 모르는 시도차를 실제 위치·도달·종료 허가로 해석하지 않는다. 후보는 같은 label/weight로 새로 fit하며 기존 A545 weight를 fine-tuning하지 않는다. P/T·T의 원래536+action7 입력·P 후보·실행기는 고정하고 새로운 action mask는 없다. 기존 artifact 계약을 덮어쓰지 않으며 사용자 Full 전에는 개선을 주장하지 않는다.

좌우 실험의 실행 회귀 뒤 사용자 승인한 [도달 가능 후보 제한 비교](../../../ai-harness/ml-experiments/experiments/human-placement-reachable-candidate-filter.md)는 고정 P/A545/T를 사용한다. 현재 core의 no-Hold/허용된 Hold clone에서 구한 도달 key와 기존 static 후보의 교집합만 허용하고, 원래 전체 후보 P score와 canonical tie 순서를 그대로 사용한다. BFS 경로/heuristic으로 배치를 고르거나 A/T 조작을 대체하지 않는다. 빈 후보는 명시적 중단이며 실패 선택 기회에 포함한다. 시간 무시 도달성은 미래 중력/대기 아래 성공 보장이 아니며, 후보 집합 제한의 효과를 학습·모방 향상으로 해석하지 않는다. 실제 runtime/PVE에는 아직 적용하지 않는다.

자체 이력에는 **실제로 dispatch한 시도**와 실제 dispatch 간격을 추가한다. Core가 이동을 거부해도 dispatch한 시도는 남긴다. Dispatch 전 schema/safety가 차단한 제안은 prefix에 넣지 않고 개입으로 기록한다. Runtime의 기록 의미가 학습 label 의미와 다를 수 있다는 한계는 유지한다.

## 5. 최소 논리 인터페이스

아래는 새 service/API 구현이 아닌 데이터 경계 설계다. 기존 타입·caller를 실제 통합 시 확인해 최소 확장한다.

| 경계 | 입력 | 출력·검사 |
| --- | --- | --- |
| Placement scorer | 지원된 Hold 전 상태/context + 두 분기 core 후보 | score 목록, selected useHold/piece/physical key; finite/membership |
| Action predictor | 목표 + 현재 piece/교체 phase + prefix/context | Hold 포함7종 probability; finite/nonnegative/합1, 실행 mask 별도 |
| Timing predictor | 같은 조건 + 선택 action | support/probability + sampled delay; finite/음수 거부 |
| Scheduler | action, delay, 현재 piece/목표 token | dueAt 예약 하나 또는 취소 사유 |
| Executor | 만기·유효한 semantic action | 기존 core 결과: applied/no-op/lock/game-over/실패 |
| Evidence | 예측·선택·개입·실제 결과 | 로컬 평가 집계; 게임 진행을 기다리게 하지 않음 |

같은 tensor나 게임 상태의 수정 가능한 복사본을 여러 service가 소유하지 않는다. 모델은 읽기 전용이고 match/player별 controller state만 상태를 갖는다.

학습용 `proxy_context/attempt_phase`와 실제 실행용 `authoritative_state/core_outcome_phase`는 artifact에 따로 선언한다. 이름이나 차원이 같다는 이유만으로 같은 관측 분포로 간주하지 않는다.

## 6. Controller 상태 전이와 안전

최소 state: piece index/type와 교체 generation, goal/useHold/phase, goal 선택 당시 board fingerprint, action/interval prefix, pending action/dueAt, step/no-op/replan count, artifact identity. Hold가 pieceIndex를 바꾸지 않을 수 있으므로 pieceIndex만으로 예약을 검증하지 않는다. 이력은 고정 창과 누적 count만 유지한다.

```text
NEED_GOAL → READY → WAIT_UNTIL_DUE → APPLY → READY
    ↑                     │            │
    └── 외부 board 변경 ───┘            ├─ lock/new piece → NEED_GOAL
                                      └─ 종료/room 제거 → STOP
예산·모델 실패 → POLICY_FAILED → 명시적 fallback 또는 중단
```

- 매 gravity tick의 pose 변화만으로 예약을 계속 취소하지 않는다. 만기 시 현재 pose/core legality를 확인한다.
- 계획된 Hold 성공은 기존 예약을 비우고 core의 교체 조각/held/queue/availability를 확인한 뒤 post-Hold로 전환한다. 선택한 배치가 계속 도달 가능할 때만 유지하고 연결된 실제 prefix는 보존한다. 이미 사용한 Hold를 다시 선택하지 않는다.
- 예상 밖 piece 교체·board occupancy 변화/authoritative correction·종료는 낡은 goal/pending action을 무효화한다. 새 턴과 불명확한 연결은 prefix를 초기화한다. 실패한 Hold는 성공 phase로 바꾸지 않고 no-op/budget으로 기록한다. 재계획으로 같은 턴의 실패 budget을 초기화하지 않는다.
- 모델이 잘못된 위치에 hard drop해도 Human 목표를 아는 것처럼 정답 위치로 고치지 않는다. 실제 고정 결과를 측정한다.
- 직접 board 수정 금지. 긴 sleep·event loop를 막는 추론·DB/evidence await 금지. dueAt 이전 호출은 skip하고 재추론하지 않는다.
- 초기 개발 budget 제안: piece당 dispatch128, 연속 no-op8, 같은 piece의 재계획3, tick당 dispatch 최대1. [예약 검증](human-imitation-pve-safety-preflight.md#예약취소-계약)은 추론 응답 2,000ms와 단일 예약 3,437ms를 분리한다. 상한 적용·clamp·자동 취소를 모두 개입으로 기록한다. 이 값은 사람의 행동 범위가 아니라 검증 코드의 시스템 경계다.
- 0ms도 다음 가능한 scheduler 기회에 실행한다. 현재 처리 call에서 무제한 burst를 허용하지 않는다. 예측0ms와 실제 간격은 다를 수 있다.
- Budget 초과는 강제 hard drop으로 순수 성공 처리하지 않고 정책 실패로 남긴다. 비상 heuristic fallback은 제품 안정화용이며 모방 성공에서 제외한다.
- 일반 game-over/다른 목표 도달/no-op는 모델 성능 결과이고, stale dispatch·원본 state mutation·무한 loop·처리되지 않은 오류는 hard safety 실패다.

## 7. Artifact와 serving

### Bundle 내용

- Schema/model/encoder version, task와 지원 ruleset/native geometry·관측 한계.
- 하나의 bundle manifest 안에 P/A/T별 가중치·transform·fit 설정·손실·유효 분모를 구분한다. 한 번의 Full/하나의 묶음은 하나의 공유 신경망을 뜻하지 않는다.
- Proxy 가정·attempt phase·미래 endpoint 기반 선별·개발Validation 재사용을 명시한다. 과거 report의 미승인 상태를 소급 수정하지 않는다.
- Hold 지원 범위, pre/post phase·빈/unknown slot·공개 Next 범위·availability·공동 candidate key·실행 mask 계약. 과거 no-Hold weight를 Hold 지원으로 표시하지 않는다.
- 각 모델의 feature/token 순서·차원·activation·weights/biases·scaler 옵션/scale/mean, T의 time support와 action 순서.
- Data/code/split signature, 고정 training config, artifact SHA, 정책 선택·scheduler config version.
- 개발/일반화/제품 증거 상태를 별도 표시한다. 개발 Validation 결과를 held-out 최종 보증으로 저장하지 않는다.

숫자 JSON과 명시적 schema를 우선하며 pickle처럼 코드 실행을 수반하는 형식을 제품에서 로드하지 않는다. Dimension/finite/scale>0/support 정렬/출력 합/지원 버전을 검증한다. 파일 경로는 서버 소유 allowlist이며 클라이언트 입력으로 바꾸지 않는다. 로드 실패를 캐시하더라도 복구/재시작 경계를 명시한다.

P는 새 artifact의 공동 score/rank/분기 선택을 보존하고 A/T는 각 softmax 순서·시간 단위·선택 결과까지 serving parity를 확인한다. 수치 tolerance와 ranking near-tie 처리는 결과 전에 명세한다. 기존 no-Hold score와 새 점수의 일치를 요구하거나 TS에서 학습을 재현하는 작업은 아니다.

### 실제 재사용 지점과 필요한 변경

| 기존 파일 | 재사용 | 아직 필요한 작업 |
| --- | --- | --- |
| [공통 배치 Notebook](../../../scripts/ml/notebooks/human_common_placement_transfer.ipynb) | 데이터/보드·후보 표현/scaler·metric의 호환 부분 | Hold 입력·공동 loss/fitter·artifact/로드 검증 |
| [H0c proxy Notebook](../../../scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb) | 고정40행 view·lineage·입력/label 분리 | 행동/시간별 row mask·메모리 재구성·새 학습 provenance |
| [목표 prefix Notebook](../../../scripts/ml/notebooks/human_goal_conditioned_prefix.ipynb) | prefix·분류·time support·CRPS | Hold7종·교체 phase·공통 좌표/context·현재 split/weight |
| [reachable planner](../../../src/client/game/ai/heuristic/reachablePlacementPlanner.ts) | 현재 pose의 후보/경로 근거 | Hold 후 spawn 후보 연결·정적 후보 차이·시간 지연 하 도달 검증 |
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

L1은 같은 실행에서 P/A/T별 Train/Val 목적값·P 순위/Hold PR·A 행동별 F1·T CRPS/0ms와 oracle/예측 목표 민감도를 저장한다. 자기 이력에 대한 Human 정답은 새로 생기지 않으므로 목표가 다른 경로를 원래 Human 입력으로 채점하지 않는다. 별도 P3에서 도달·반복·개입을 본다. 부분별 지표는 병목 후보를 좁힐 뿐 공유 학습 간섭/데이터 부족 등의 원인을 자동 확정하지 않는다.

학습 배치+core planner 경로는 goal 달성의 보조 baseline이다. Human 조작 정답/완성된 정책으로 부르지 않는다. 정책 실패를 planner가 교정한 경우 intervention으로 남기고 pure/assisted metric을 분리한다.

## 9. Hold 데이터 지원 조건과 통합 신경망

현재 블록/Hold 후 블록의 배치 집합을 함께 평가하는 [공동 선택 계획](../strategy/ai-plan.md#hold-공동-선택-계획과-지원-조건)을 구조에 포함한다. H0c 완료 뒤에는 위 제한 proxy 모드를 다음 개발 설계로 사용한다. 직접 관측 정책의 엄격한 요구와 구분하며 아래는 남는 한계/후속 비교 기준이지 추가 단독 감사 목록이 아니다.

- 기존 raw/정제 view에서 성공·availability가 직접 입증됐다고 주장하지 않는다. L1은 확인한 proxy·endpoint·단일 시도 가정의 범위에서만 턴 단위 목표와 조건부 행동을 학습할 개발 후보이며, 이를 실제 Hold 순간 전략의 완성으로 부르지 않는다.
- 별도 모델 없이 완성된 Human target을 Hold 이전 선택의 원인처럼 사용하지 않는다. 미사용=Hold 가능 상태의 음성 label이라는 가정도 금지한다.
- 선택지 비교는 Hold/미사용 양쪽에 같은 **예측 시점**을 적용한다. Hold 시도 순간에만 표본을 뽑아 모든 label이 양성이 되는 설계, 실제 Hold 이후 held/queue로 과거 상태를 채우는 설계는 거부한다.
- 관측 시점과 source trust는 데이터 view에 남긴다. Core 검사는 규칙 합법성 근거이지 과거 Human 관측/입력 성공의 증거가 아니다. 데이터 부족은 scope 한계로 남기고 새 로그 수집을 요구하지 않는다.
- 계층형 baseline에서 prefix 기억/공유 표현 부재가 실패 원인이면 작은 recurrent/shared encoder와 task head를 비교한다. 같은 정보·split·실행기·loss mask·budget으로 비교하며 데이터 수만으로 자동 전환하지 않는다.
- 통합 학습에서도 미기록 action 상태는 생기지 않는다. Placement label을 모든 action에 반복해 긴 sequence의 weight를 부풀리지 않는다.
