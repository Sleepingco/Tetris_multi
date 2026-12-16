# P·A 공유 인코더 run1 설계 리뷰

2026-12-01 · **동결 P/A/T 유지에 동의한다.** 두 조건을 같은 가중치와 턴 순서에서 출발시켰고, 조작 손실이 인코더에 전달되는지를 바꾼 대조는 의도대로 작동했다. 사전 기준으로 후보의 Hold 적중은 2건 줄고 오탐은 1건 늘었다. 다만 어느 단계에서 차이가 났는지와 결과 파일을 어디까지 검증했는지는 보완할 부분이 있다. [사전 명세](../ml-experiments/experiments/human-imitation-shared-encoder.md) · [원 실행 기록](human-imitation-shared-encoder-run-full-2026-12-01.md) · [검토한 노트북](../../scripts/ml/shared-encoder/notebooks/human_imitation_shared_encoder.ipynb)

## 1. 가장 큰 한계는 조작 모델에 이미 Hold 계획이 주어진다는 점이다

P는 턴 시작 보드·조각과 후보를 보고 Hold를 고른다. 반면 학습과 개발 평가에서 A는 사람이 최종적으로 고른 네 칸과 `useHold`를 받고, 입력 이력으로 계산한 Hold 전·후 구분도 받는다. 예를 들어 사람이 왼쪽으로 두 번 이동한 뒤 Hold를 누른 턴에서는 첫 버튼을 예측할 때부터 A가 Hold 예정임을 안다. 목표를 실행하는 A에는 타당한 조건이다. P에 같은 턴의 사람 정답이 들어가는 경로는 확인되지 않았다. [목표·단계·버튼 이력 생성](../../scripts/ml/notebooks/human_imitation_connected_learning.ipynb) · [공유 모델의 입력 조립](../../scripts/ml/shared-encoder/notebooks/human_imitation_shared_encoder.ipynb)

검증의 실제 Hold 버튼 147건 중 첫 버튼이 Hold인 경우는 **2건**이다. 사람 목표가 Hold이고 이전 이력에 Hold가 아직 없는 시점은 **820/10,738개**다. A의 Hold 성적은 이미 정해진 계획을 언제 실행할지에 민감하다. 전체 버튼 Macro F1이 올라도 보드에서 Hold 필요성을 구별하는 표현이 좋아졌다고 추론하기 어렵다. 보조 손실이 보드 표현을 얼마나 바꾸는지, 두 손실의 기울기가 서로 충돌했는지는 이번 기록에서 측정하지 않았다. [검증 데이터](../../data/datasets/human-mixed-training-ready-v1/run1/validation.jsonl)

## 2. 전체 정확 배치의 이득은 대부분 비홀드 턴에서 나왔다

| 개발 검증에서 맞힌 건수 | 동결 P | 대조군 detach | 공동 학습 joint |
| --- | ---: | ---: | ---: |
| Hold를 고르고 사람의 네 칸까지 일치 / 147 | 12 | 15 | 13 |
| 비홀드를 고르고 사람의 네 칸까지 일치 / 1,231 | 591 | 625 | 622 |
| 사람의 Hold 턴에서 Hold 후보 안의 1위가 정답 / 147 | 77 | 81 | 80 |

후보가 동결 P보다 더 맞힌 32건 중 **31건이 비홀드 배치**, 1건이 Hold 배치다. 후보는 사람의 Hold 턴 80건에서 Hold 분기 안에 정답을 1위로 두었지만, 실제로 그 분기를 골라 네 칸까지 맞힌 것은 13건이다. 67건은 분기를 선택하는 단계에서 놓쳤다. 이 수치는 어느 턴을 골라야 할지 미리 알려준 진단값이어서 임계값을 낮추면 67건을 회수할 수 있다는 추정에는 쓸 수 없다. [run1의 턴별 점수·분기별 정답](../../data/ml-experiments/human-imitation-shared-encoder/run1/full-report.json) · [동결 P의 동일 턴 기록](../../data/ml-experiments/human-hold-branch-mass/run1/full-report.json)

두 새 조건 모두 모든 검증 턴에서 두 분기가 가능했다. Hold와 비홀드 최고점의 차이로 1,378턴을 정렬하면 Hold 평균 정밀도(AP)는 **0.21755 → 0.21773**이다. 임계값 적용 전에는 Hold 적중이 19→20, 오탐이 46→52였고, Train에서 정한 임계값 적용 후에는 17→15, 37→38이었다. 따라서 이 판정은 정해 둔 오탐 비용에서 정당하며, 전 점수 구간에서 후보의 순위 성능이 악화됐다는 해석은 근거가 약하다. 같은 Train 92경기로 가중치와 임계값을 모두 정했으므로, 후속 비교에서는 임계값 보정용 경기를 Train 안에서 미리 떼고 양쪽에 같은 오탐률 예산을 적용하는 방법이 있다. 개발 검증을 기준으로 run1의 임계값을 다시 정하면 안 된다. [임계값 선택 구현](../../scripts/ml/notebooks/human_hold_branch_mass.ipynb) · [불균형 이진 분류의 정밀도·재현율 평가](https://doi.org/10.1371/journal.pone.0118432)

## 3. 조작 모델의 실용 기준선도 같은 검증에서 비교할 수 있다

동결 A의 6,224-update 보고서에는 같은 데이터셋의 40행 검증 23경기·1,378턴·10,738개 버튼에 대한 혼동행렬이 있다. 현재 동결 A의 모델 SHA, 데이터셋 manifest SHA, 7종 버튼별 정답 건수가 일치함을 확인하고 세 행렬에 같은 산식을 적용했다. [동결 A 평가](../../data/ml-experiments/human-action-goal-conditioned-budget/run1/full-report.json) · [동결 모델 계약](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md)

| 사람 목표와 이전 입력이 주어진 다음 버튼 예측 | 동결 A | detach | joint |
| --- | ---: | ---: | ---: |
| 7종 Macro F1 | 62.56% | 61.73% | 62.21% |
| Hold 재현율 | 41.50% (61/147) | 36.05% (53/147) | 34.01% (50/147) |
| Hold 버튼 오탐 | 108 | 105 | 82 |
| 하드드롭 재현율 | 89.55% | 87.88% | 88.10% |

후보는 대조군보다 Hold 버튼을 3건 덜 맞혔고, 잘못 예측한 Hold 버튼도 23건 줄었다. P에서는 반대로 Hold 오탐이 1건 늘었다. 두 종류의 오탐은 분모와 의미가 다르다. 또한 원 실행 기록의 ‘다른 데이터’는 모델별로 구체화해야 한다. 동결 **A**는 20·40행 혼합 338경기를 학습했다. 동결 **P**의 원천 40행 코호트는 같은 92경기·6,510턴이며, 주요 차이는 정적 후보 학습, 입력 스케일링, 구조, 4 epoch 예산이다. 공유 학습의 효과를 추정하는 직접 대조는 detach와 joint다. [동결 P 학습 명세](../ml-experiments/experiments/human-imitation-connected-learning.md) · [동결 A 학습 명세](../ml-experiments/experiments/human-action-goal-conditioned-budget.md)

## 4. 2건의 Hold 차이는 경기 구성에 민감하다

같은 턴에서 대조군만 Hold를 맞힌 경우는 5건, 후보만 맞힌 경우는 3건이었다. G15에서는 사람의 Hold 22건 중 대조군 4건, 후보 0건이었다. 이 경기 하나를 빼 보는 민감도 분석에서 나머지 22경기의 후보는 적중 **+2건**, 오탐 **+2건**이다. G15를 포함한 23경기가 사전 판정의 분모다.

두 모델의 예측과 Train 임계값을 고정하고, 동일한 경기 23개를 양쪽에 짝지어 복원추출했다. 경기 ID를 정렬한 후 NumPy `default_rng(1730)`으로 20,000회 추출하고 매번 건수를 합쳐 비율 차이(joint−detach)를 계산했다. 다음은 그 분포의 2.5·97.5 백분위다.

| 지표 | 관측 차이 | 경기 재표집 95% 구간 |
| --- | ---: | ---: |
| Hold 재현율 | −1.36%p | −6.56 ~ +3.64%p |
| 비홀드 턴의 Hold 오탐률 | +0.08%p | −0.68 ~ +0.90%p |
| 전체 정확 배치율 | −0.36%p | −1.85 ~ +1.35%p |

세 구간 모두 개선과 악화를 포함한다. 이 계산은 경기 구성의 변화만 반영하며, 단일 학습 초기값이나 반복 사용한 개발 검증의 선택 효과까지 추정하지 않는다. 또 40행 개발 검증에 속한 1,757턴 중 적격 1,378턴을 사용했다. 제외된 379턴 중 232턴은 턴 끝 기록이 맞지 않았다. 적격 턴 전체의 후보에 정답이 있어도 전체 플레이에서의 도달성이나 Hold 성공률까지 보장하지 않는다. [턴 시작 관측과 적격성 계약](../../docs/ai-ml/contracts/human-imitation-policy-architecture.md) · [학습 비교에서 표본·초기화 변동을 구분한 연구](https://proceedings.mlsys.org/paper/2021/hash/0184b0cd3cfb185989f858a1d9f5c1eb-Abstract.html)

## 5. 결과 읽기와 미래 입력 검사에서 보완할 곳

- **저장 결과 읽기에서 실제로 재현한 결함.** 메모리의 보고서 복사본에서 ① 가중치 지문 목록을 비우기, ② scaler 평균 하나를 바꾸기, ③ seed를 바꾸기를 각각 시도했다. `read_result()`는 세 복사본을 모두 통과시켰다. 가중치 검사가 보고서에 나열된 파일만 순회하고, 성적 재집계는 저장된 예측만 사용하며, 정의 지문은 설정 셀 전체를 제외한다. 읽기 진입점에서 해당 revision의 외부에 기록된 보고서 SHA를 먼저 대조하고 두 가중치 파일명을 정확히 요구하면 이 세 사례를 학습 없이 거부할 수 있다. 이번 감사에서는 원 실행 기록의 보고서·실행본·두 가중치 SHA와 실제 파일이 모두 일치했고, 두 가중치를 독립 로드한 파라미터 지문도 일치했다. [저장과 읽기를 담당하는 노트북](../../scripts/ml/shared-encoder/notebooks/human_imitation_shared_encoder.ipynb) · [발행 시 기록한 SHA](human-imitation-shared-encoder-run-full-2026-12-01.md)
- **미래 입력 회귀 검사의 사각지대.** `internal_checks()`는 만들어진 배치의 정답 인덱스, 버튼 정답, 패딩을 바꾼다. 원본 턴에서 미래 버튼이나 간격이 특징 벡터에 섞이는 오류가 생겨도 이 검사는 통과할 수 있다. 현재 특징 생성 코드는 `attempts[:index]`를 사용한다. 검사를 보강하려면 같은 목표와 같은 과거를 가진 두 원본 턴에서 현재·이후의 이동 버튼과 간격만 바꾼 뒤, 입력 조립부터 다시 거쳐 해당 시점의 A 입력과 logits가 같은지 확인한다. P는 시작 보드와 후보를 고정하고 별도의 정답 분기·셀을 바꿔 같은 후보별 점수를 요구한다. [내부 검사](../../scripts/ml/shared-encoder/notebooks/human_imitation_shared_encoder.ipynb) · [실제 버튼 행 생성](../../scripts/ml/notebooks/human_imitation_connected_learning.ipynb)

## 다음 실험으로 남길 질문

**같은 턴 시작 정보에서 사람의 Hold 시도를 직접 학습하면, 허용한 오탐 비용 안에서 놓친 Hold 턴을 더 찾는가?** 한 가지 비교만 한다면 detach를 대조군으로 두고, 같은 보드 표현에서 턴당 한 번 `holdDuringTurn`을 예측하는 출력을 추가한다. 그 점수로 분기를 선택하고 분기 안에서는 기존 P 방식으로 네 칸을 고른다. 두 조건의 후보·버튼 학습 경로·초기 공통 가중치·턴 순서·예산을 맞추고, 보조 손실 가중치와 임계값 보정용 경기 및 통과 기준을 검증 전에 정한다. 과거에도 배치 점수 기반 Hold 분류기가 AP를 높이고 실제 적중을 줄인 사례가 있어, Hold 적중·오탐·정확 배치를 함께 판정해야 한다. 이 비교는 분기 예측 방법 전체의 실익을 평가하며, run1의 기각 판정은 그대로 유효하다. [기존 Hold 분류기 결과](../ml-experiments/experiments/human-hold-placement-envelope.md) · [직접 분기 학습 제안](../../docs/ai-ml/experiments/human-imitation-shared-encoder-review.md)
