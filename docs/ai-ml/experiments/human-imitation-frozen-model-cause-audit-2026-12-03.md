# 동결 P·A·T는 왜 좌우를 반복하고, 목표대로 놓아도 일찍 끝나는가

2026-12-03 · 로컬 G 원인 조사 · `main@78bddf6` 작업 트리 · Node 24.18.0

**좌우 반복의 직접 경로를 찾았다.** 기존 8경기에서 좌우 버튼만 20회 이상 연속 전송한 13턴을 전부 재생했다. 총 683번의 제안 중 431번은 조작 모델 A의 1위가 하드드롭이었고, 그 자리에서 떨어뜨리면 목표를 놓치므로 실행기 G가 좌우 버튼을 선택했다. 그 13턴 모두 목표를 놓쳤다. A는 사람의 다음 입력을 배웠지만, 자기 버튼이 만든 상태에서 목표에 복귀하는 방법에 대해서는 이와 같은 학습 예가 거의 없다. 이 메커니즘과 **배치 모델 P의 생존 한계**에는 각각 다른 해결책이 필요하다.

## 1. 실제로 실행된 모델과 학습 방법

로컬 서빙 파일과 원본 두 파일의 SHA-256을 대조했다. P와 타이밍 모델 T는 40행 연결 학습 run1에서, A는 이후의 혼합 데이터 목표 조건 GRU run1에서 가져온다. 연결 학습 당시의 초기 A, 공유 인코더 후보, 최근의 잔차층은 현재 G의 A와 구성이 다르다. [서빙 파일의 구성과 지문](../contracts/human-imitation-serving-artifact.md) · [실제 패키징·추론 코드](../../../src/server/services/humanImitationModel.ts)

| | 학습한 질문과 구조 | 학습 데이터·최적화 | 실행에서 요구하는 결정 |
| --- | --- | --- | --- |
| 배치 P | 턴 시작 추정 보드 400칸과 현재·Hold·Next 22개, 후보의 Hold 여부·종류·네 칸을 합친 830입력 → ReLU 64 → 점수 1개. 한 턴의 후보 전체에 softmax를 적용하고 사람이 택한 한 배치의 음의 로그확률(NLL)을 줄인다. | 40행 92경기·6,510턴·302,564후보. 턴당 비중 1, Adam, 32턴 배치, 4 epoch·816회 갱신. 후보 수는 같은 턴에서 비교하는 선택지 수다. | G는 현재 보드에서 탐색기가 찾은 후보 중 최고점을 목표로 정한다. P 학습의 정적 후보 집합과 다르다. 점수에 실제 버튼 경로·기한·이후 생존을 직접 가르치는 항이 없다. |
| 조작 A | 사람의 최종 목표와 그때까지의 시도열로 다음 버튼 7개 중 하나를 예측한다. 목표 16개 특징으로 GRU의 초기 은닉상태를 만들고, 버튼·간격·간격 관측 여부 11차원을 순서대로 읽는다. GRU 32출력과 시작 보드·목표·최근 시도·회전 추정·규칙 메타정보 등 554입력을 합쳐 ReLU 64 → 7점수를 낸다. | 20·40행 혼합 338경기·14,075턴·110,653시도. 턴별 총 가중치를 맞춘 다음 버튼 교차엔트로피. 42,887개 파라미터, Adam 0.001, 배치 128, L2 계수 0.0001, 기울기 제한 1.0, 시드 1730, 6,224회 갱신(약 7.20회분). | 학습에서는 사람 목표와 사람 이력을 매번 정답으로 공급했다. G에서는 P의 목표와 자기 전송 이력이 다음 입력이다. 현재 조각 행·열·실제 회전·차단 결과·고정까지 남은 시간은 A의 직접 입력에서 빠져 있다. |
| 타이밍 T | 시작 보드·목표·최근 이력 536개와 이번 버튼 7개를 합친 543입력 → ReLU 64 → 간격 16개 확률. 원래 학습의 A 특징을 쓰며 현재 GRU의 은닉상태를 받지 않는다. | 40행 Train에서 인접한 입력 시각 차이를 0ms 포함 16개 대표값으로 분류했다. 내부 74경기 학습·18경기 모니터에서 간격 분포 오차(CRPS)로 10 epoch를 선택하고 Train 92경기로 다시 학습했다. | G가 최종 선택한 버튼을 조건으로 분포에서 간격을 뽑는다. 첫 대기는 관측값이 없어 모델이 예측하지 않으며 로컬 어댑터는 0ms로 요청한다. 실제 적용 시각에는 서버의 중력·예약·고정 순서가 반영된다. |

P/A/T 사이로 경기 종료나 목표 도달의 오차를 역전파하지 않는다. 예컨대 G가 하드드롭을 제외하고 왼쪽을 택하면 T는 **왼쪽의 대기시간**을 낸다. 그 왼쪽이 목표에서 멀어져도 원래 A의 학습 손실에는 그 결과가 없다. [P·T 원 학습](../../../ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md) · [A 예산과 목표 조건](../../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-budget.md) · [실제 GRU 학습 함수](../../../scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb) · [G의 버튼 재선택과 전송](../../../src/server/services/humanImitationLocalPve.ts)

서빙 변환 오류도 점검 대상에 넣었다. 기존 검증에서 분리한 서버 빌드와 오프라인 TypeScript 참조가 보드 3개·배치 후보 120개·조작/시간 21건에서 같은 선택을 냈다. 이번 제한 재생도 저장된 경기의 입력·시각을 재현했다. 이 범위에는 다른 가중치가 실수로 연결됐다는 징후가 없다. 기존 소표본 일치는 모든 자세·시간의 구현 동등성을 보증하지 않는다. [서빙 대조 범위](../contracts/human-imitation-serving-artifact.md)

## 2. 사람에게서 학습한 상황과 스스로 만든 상황

보존된 Train·개발 Validation을 다시 읽어 A 적격 턴 전체를 집계했다. 아래에서 ‘연속 좌우’는 같은 조각에서 왼쪽 또는 오른쪽만 연이어 나온 최대 길이다. 같은 방향의 반복도 포함한다. 사람은 **입력 시도**, G는 **만료되지 않은 전송·적용 기록**을 센다. 차단된 사람 시도도 들어갈 수 있어 두 빈도를 같은 확률로 해석할 수 없다.

| 자료 | 턴 / 버튼 | 마지막이 하드드롭인 턴 | 소프트드롭 수 | 최장 연속 좌우 | 연속 좌우 ≥20인 턴 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 사람 Train 40행 | 6,510 / 49,779 | 6,510 | 395 | 22 | 4 |
| 사람 Train 20행 | 7,565 / 60,874 | 7,544 | 1,100 | 26 | 6 |
| 사람 개발 Validation 40행 | 1,378 / 10,738 | 1,378 | 199 | 18 | 0 |
| 기존 독립 8경기의 동결 G | 578 / 3,345 | 542 | 0 | 74 | 13 |

G의 8경기는 총 580번 고정했다. 이 표의 578은 버튼 전송 기록이 있는 턴이다. 사람 Train에는 좌우 27회 연속 뒤에 **다음 버튼을 가르칠 예가 0개**였다. 10회 이상 좌우 직후에는 다음 버튼 예가 1,281건 있었지만 그중 소프트드롭은 0건이었다. 반면 사람 40행 검증에서 실제 소프트드롭 199개에 대한 동결 A의 재현율은 80.90%였다. 즉, 사람의 이력을 주면 이 버튼을 알아보는 능력은 있다. 자기 목표와 자기 이력을 주는 8경기에서 관찰한 결과는 달랐다. [혼합 데이터 구성](../../../ai-harness/ml-experiments/experiments/human-mixed-training-materialization.md) · [A의 버튼별 검증 성적](../../../data/ml-experiments/human-action-goal-conditioned-budget/run1/full-report.json) · [8경기 입력 원장](../../../data/ml-experiments/human-imitation-sequential/run2/actionFinal.json)

사람 Train의 14,054/14,075턴이 하드드롭 시도로 끝났고, 이 적격 자료의 하드드롭은 모두 마지막에 있었다. 긴 턴의 앞부분을 매 버튼에서 정답으로 다시 주는 학습에서는 하드드롭을 선택했다가 실행기가 거부한 후의 뒷부분을 배울 기회가 없다. 또 직전 턴과 현재 턴의 기록이 맞는 구간을 선별했으며, 20행 기록의 위쪽은 패딩과 출처 표시로 처리했다. 이 분포를 실제 이용자 전체의 하드드롭 성향이나 패딩의 유해성으로 확대할 근거는 없다. 과거 부분 재현 209시도에서도 행을 확정한 건 0개였고 직전 차단 여부는 가정 내에서 106개만 일치했다. 사람의 미관측 자세를 임의로 채우면 같은 최종 배치에 도달하는 서로 다른 경로에 같은 정답을 부여할 수 있다. [자료 선별 계약](../../../ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md) · [부분 재현의 반례와 분모](../../../ai-harness/ml-experiments/experiments/human-input-state-partial-replay.md)

## 3. 좌우 반복이 발생한 버튼까지 추적

이미 평가한 `hi3-action-final-01..08`의 **동결 G 쪽**을 대상으로 삼았다. 반복이 두드러진 턴을 찾기 위해 사후 진단 기준을 연속 좌우 20회로 정하고, 해당하는 모든 턴에서 원래 선택을 그대로 실행했다. 매 제안마다 A의 원래 1위, G의 선택, 복사한 상태에서 즉시 하드드롭한 칸을 기록했다. 해당 시드의 시작부터 마지막 조사 턴까지 조각열 지문, 모든 전송 버튼·시각·턴, 턴별 목표 일치 여부가 저장 기록과 일치했다. 20회 기준은 모집단 발생률 추정이나 후보 채택 기준으로 쓰지 않는다.

| 기존 시드 | 해당 턴 | 제안 | 원래 하드드롭 1위 → 목표 밖 투영 → G가 좌우 선택 | 제안 시 즉시 하드드롭이 목표에 맞음 | 최종 목표 일치 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 03 | 11 | 560 | 331 | 0 | 0 |
| 04 | 1 | 76 | 59 | 0 | 0 |
| 05 | 1 | 47 | 41 | 0 | 0 |
| 합계 | 13 | 683 | 431 | 0 | 0 |

**03번 두 번째 조각.** 75개 제안 중 A의 원래 1위는 하드드롭 55, 오른쪽 11, 왼쪽 9였다. 하드드롭 55번을 제외한 뒤 G는 왼쪽 30번, 오른쪽 25번을 선택했다. 그 55번에서 원래 하드드롭에 준 확률의 중앙값은 80.35%, 실제 선택된 좌우 버튼에 준 확률의 중앙값은 12.28%였다. 74회가 적용됐고(왼쪽 38·오른쪽 36), 마지막 제안은 적용되기 전 중력 고정으로 끝났다. 처음 두 조각의 차단 이벤트는 0건이었다. 벽에서 막힌 버튼을 다시 검사하는 기존 수정은 이 사례에 발동할 조건이 없었다.

| 두 번째 조각의 제안 | 당시 행·열 | A 1위 | G 선택 | 즉시 하드드롭 |
| --- | --- | --- | --- | --- |
| 첫 번째 | 19·3 | 왼쪽 | 왼쪽 | 목표 밖 |
| 두 번째 | 19·2 | 하드드롭 | 왼쪽 | 목표 밖 |
| 세 번째 | 19·1 | 오른쪽 | 오른쪽 | 목표 밖 |
| 네 번째 | 20·2 | 하드드롭 | 오른쪽 | 목표 밖 |
| 마지막(75번째) | 36·1 | 하드드롭 | 왼쪽 제안 | 목표 밖 |

이 조각은 75개 시점 모두 정적 탐색기가 목표로 가는 경로 하나를 찾았다. 반환한 경로의 첫 버튼은 소프트드롭 11번, 오른쪽 64번이었다. 탐색 순서가 고른 한 경로이며, 실제 대기·중력까지 넣어 성공하는지 또는 사람이 그 버튼을 택할지는 별도 질문이다. 전체 13턴 중 즉시 하드드롭이 맞은 제안은 0/683, 같은 Hold 상태로 정적 경로를 찾은 제안은 668/683이었다. 복사한 상태에 즉시 하드드롭을 적용하면 해당 시점에 오배치된다. 원래 하드드롭의 T만큼 기다린 뒤 착지가 어떻게 변하는지는 이 투영에서 측정하지 않았다. 반대로 현재 가드가 택한 낮은 순위의 합법 버튼에도 목표로 진행한다는 보장은 없다. [정적 경로 탐색](../../../src/client/game/ai/heuristic/reachablePlacementPlanner.ts) · [버튼 제외와 재선택](../../../src/server/services/humanImitationLocalPve.ts)

**직접 확인한 범위**는 이 상태들에서 어느 규칙이 어떤 점수를 뒤집었는지까지다. 제안 683개는 683개 독립 표본이 아니며, 13턴 중 11턴이 같은 경기에서 연달아 나왔다. 다른 버튼이나 대기 하나가 실제로 구제하는 비율은 이 재생으로 추정할 수 없다. 잔차 후보도 03번 두 번째 조각에서 좌우 75회를 보내고 동일하게 실패했다. 그 경기의 전체 생존이 24→90턴이 된 결과를 이 조각을 고친 효과로 해석하면 안 된다. [기존 후보와 동결 G의 같은 시드 결과](../../../ai-harness/ml-experiments/experiments/human-imitation-sequential-improvements.md)

## 4. 원인별 판단과 기존 실험의 반증

| 원인 후보 | 현재 증거와 판정 |
| --- | --- |
| **현재 자세가 빠진 행동 복제와 실행 중 분포 변화** | A가 보는 회전값은 Hold 이후 회전 **시도**의 누적값이다. 이동 성공·벽 차단·중력 하강·고정 임박을 직접 읽을 수 없다. 서버는 일부를 알고 있지만 A가 추론한 뒤 가드에서 쓴다. 사람 이력 → 자기 이력의 입력 차이, 긴 좌우 구간의 미학습, 가드의 차순위 선택은 확인됐다. 이 중 하나만 제거했을 때의 효과 크기는 아직 분리하지 못했다. |
| **GRU의 크기, 과적합, 학습 횟수** | 혼합 일반 GRU 9,336회와 목표 조건 GRU 6,224회를 비교하면 사람 40행 검증 NLL은 0.7423→0.7327로 좋아졌지만 보정 전 코어의 시드 평균 목표 도달은 92.31%→83.55%였다. 구조와 예산이 함께 달라 두 결과만으로 원인을 하나로 정할 수 없다. 이후 실행 보정을 포함한 별도 30개 시드에서는 비교 정책 대비 89.11%→90.83%여서 현재 조합을 동결했다. 6,224 시점은 이미 본 개발 검증에 근거하며, 여러 초기화에서 폭·예산만 독립 비교한 결과가 없다. [A 예산 비교](../../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-budget.md) · [동결 결정](../../../ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md) |
| **상태 특징 추가 또는 통합 신경망이면 해결되는가** | 과거 좌우 시도 특징 추가는 사람 버튼 macro F1을 0.6055→0.6163으로 올렸지만 코어 시드 평균은 88.42%→86.27%였다. 목표 주변 보드 특징을 256개 더 준 GRU도 92.31%→91.16%였다. 공유 인코더의 같은 조건 대조에서는 버튼 오차를 인코더에 전달하자 버튼 macro F1 61.73%→62.21%, 정확 배치 640→635/1,378, Hold 적중 17→15/147이었다. 어떤 실험도 실측한 현재 자세를 추가하는 단일 변수 대조는 아니다. [좌우 특징](../../../ai-harness/ml-experiments/experiments/human-action-horizontal-awareness.md) · [주변 보드 결과](../../../data/ml-experiments/human-action-gru-goal-local-context/run1/full-report.json) · [공유 학습 대조](../../../ai-harness/runs/human-imitation-shared-encoder-run-full-2026-12-01.md) |
| **시간 T 또는 서버 속도** | 사람의 다음 버튼을 주고 측정한 T의 검증 분포 오차는 경기 평균 CRPS 61.23ms(관측 간격 9,360개)였다. 기한 내 목표 도달을 최적화한 지표가 아니다. 015에서는 같은 5버튼 경로가 추가 대기 0ms로 성공하고 원래 T의 전체 대기로 실패했다. 첫 회전 289ms 또는 소프트드롭 367ms를 각각 단독 복원하면 모두 성공했다. 기존 첫 이탈 10건에선 시각 하나만 바꿔 구제한 사례가 0건이었다. 누적 시간과 버튼 순서가 상호작용할 수 있고 모든 실패에 같은 속도 조정을 적용할 근거가 없다. [경로 고정·시간 대조](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-short-path-timing-015.md) · [개별 대기 대조](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-isolated-wait-015.md) |
| **P가 생존을 학습했는가** | 상대 공격 없이 P의 942개 목표를 모두 정확히 실행해도 10/10경기 자체 종료, 생존 중앙값 86턴이었다. 첫 보드 악화 시점에서 배치 하나만 바꾸자 같은 미래에서 7경기는 연장되고 3경기는 단축됐다. 일부 선택의 장기 효과는 확인됐지만 구멍 한 개당 고정 벌점으로 일반화할 수 없다. P의 4 epoch 동안 Train NLL 2.453→1.938, 개발 검증 2.554→2.233으로 둘 다 하락했다. 학습 연장으로 모방 손실이 더 내려갈 여지는 있으나 여기서 생존 개선은 추론할 수 없다. 같은 보드·조각열에서 사람도 언제 끝나는지 비교하지 않아 사람 대비 생존 격차 역시 미측정이다. [정확 실행 대조](../contracts/human-imitation-serving-artifact.md) · [동일 보드 배치 개입](../../../ai-harness/ml-experiments/experiments/human-imitation-local-first-miss-audit.md) |
| **P의 Hold 저재현율** | 학습은 Hold와 네 칸을 합친 공동 선택 한 개를 맞히며 Hold는 Train 851/6,510턴이다. 도달 후보 최고점 기준 개발 검증에서 Hold 적중 15/147, 오탐 36/1,231, 전체 정확 배치 603/1,378. 같은 P에서 Hold 후보 확률을 합쳐도 적중 8·오탐 33·정확 590이었다. 별도 동결 인코더의 직접 Hold 출력도 그 대조군보다 적중 17→5, 오탐 37→24, 정확 640→621이었다. 분기 불균형은 사실이고 단순 임계값 또는 독립 출력 추가만으로 복원된다는 가설은 지지되지 않았다. [분기 확률합](../../../ai-harness/ml-experiments/experiments/human-hold-branch-mass.md) · [직접 Hold 출력 결과](../../../data/ml-experiments/human-imitation-direct-hold-head/run1/full-report.json) |
| **최근 A·P 후보를 기각한 이유** | A 잔차에 준 버튼들 간 성공 여부가 갈린 상태는 Train 1/18, Monitor 0/9였다. 독립 동일 상태에서 단독 구제 0/21, 100ms 미만 입력 비율 22.01%→17.96%. P의 16턴 위험 후보는 Monitor에서 2경기·2상태·4쌍만 구분 가능했고 구멍·높이 기준과 0.750 동률이었다. 이 표본은 각각 버튼의 우열과 배치의 장기 가치를 학습·검증하기에 판별력이 낮다. 위험 재정렬의 장기 경기 효과는 미측정이다. [사전 기준·분모·후보 판정](../../../ai-harness/ml-experiments/experiments/human-imitation-sequential-improvements.md) |

**T에는 별도의 표현 한계도 있다.** 저장된 간격 대표값에서 367ms 바로 다음 값은 3,437ms다. 원 자료의 40행 유효 간격 중 이 두 값 *사이*에 Train 2,948/43,269개, 개발 검증 622/9,360개가 있었다. T는 예를 들어 600ms를 원래 값대로 제안할 수 없다. 서버가 최종 적용하는 실제 간격은 달라질 수 있다. 이 간격대의 재현이 목적이라면 동일 버튼·동일 난수에서 연속 시간 예측 또는 더 촘촘한 구간과 비교할 수 있다. 이 수치만으로 좌우 13턴의 고정을 시간 양자화 탓으로 돌릴 수는 없다. [원 학습의 간격 구간 정의](../../../ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md) · [실제 T 가중치와 16개 대표값](../../../data/ml-experiments/human-imitation-connected-learning/run1/models.json)

사람의 모방 손실과 자기 플레이가 어긋나는 일반적 이유는, 앞에서 택한 행동이 뒤에서 보게 될 상태를 바꾸기 때문이다. 이력이 실제 상태에 상관된 지름길이 될 수 있다는 연구도 있다. 이 프로젝트에서 GRU가 특정 이력에 인과적으로 의존하는지까지는 개입 대조가 필요하다. 테트리스의 이후 가치를 이용한 정책 학습은 별도 생존 목적의 비교 근거이며 사람 모방 성적을 보장하지 않는다. [Ross 등, 순차 모방학습의 상태분포](https://proceedings.mlr.press/v15/ross11a.html) · [de Haan 등, 모방학습의 인과적 혼동](https://proceedings.neurips.cc/paper/2019/hash/947018640bf36a2bb609d3557a285329-Abstract.html) · [Gabillon 등, 테트리스 정책 학습](https://papers.neurips.cc/paper_files/paper/2013/hash/7504adad8bb96320eb3afdd4df6e1f60-Abstract.html)

## 5. 개선 여부를 결정할 수 있는 최소 대조

1. **A를 다시 학습하기 전에 차순위 버튼의 품질을 검증한다.** 서로 다른 경기에서 ‘하드드롭 1위·목표 밖’이 처음 발생한 상태를 고정한다. 같은 보드·자세·조각열·시계·이력에서 원래 G와, 버튼 하나만 달리한 모든 합법 대안을 비교한다. 먼저 적용 시각을 맞춰 버튼 효과를 재고, 그다음 각 버튼 고유의 T를 복원해 실제 정책 효과를 잰다. 가드 없이 즉시 오배치하는 경우, 모두 성공·모두 실패·단독 구제·미고정을 각각 센다. 경로를 한 번에 강제한 진단은 별도로 표시한다. 대부분의 버튼이 동률이면 그 상태를 잔차 학습 예제로 늘려도 유효한 우열 신호가 생기지 않는다.
2. **상태 관측과 모델 용량을 따로 시험한다.** 앞 대조에서 구분되는 엔진 상태가 여러 경기에서 확보되면, 먼저 동결 A의 차순위와 현재 자세·목표 상대좌표·즉시 투영·남은 고정시간을 읽는 작은 실행 보조를 같은 상태에서 비교한다. 엔진의 성공 라벨은 목표 실행에만 쓴다. 사람 버튼 일치도를 개선하려면 별도로 같은 시각의 입력 직전 자세와 시도 결과가 직접 관측된 사람 기록이 필요하다. 그때 같은 데이터·손실·시드·예산에서 입력만 추가하고, 이후에만 은닉 폭이나 GRU 교체 효과를 비교할 수 있다. 현재의 벽 차단 보정과 합법 좌우 왕복을 서로 다른 유형으로 집계한다.
3. **P에는 사람 선택과 장기 생존을 서로 다른 점수로 둔다.** 사람의 선택을 얼마나 보존해야 하는지 먼저 정한다. 같은 Hold 분기·비슷한 P 점수 후보를 같은 미래 조각열에서 짝지어 정확 배치로 실행하고, 종료와 생존이 실제 갈리는 **보드·경기 수**를 먼저 확보한다. 대안으로 배치 후 보드의 위험 예측을 검토하되 동일 예산의 구멍·높이 기준을 앞서고, 독립 시드에서 정확 실행과 실제 G 양쪽의 생존이 좋아지는지 본다. 사람 검증의 정확 배치·Hold 오탐/적중도 함께 비교한다. 희소한 종료 몇 건에 맞춰 P 점수나 임계값을 고치면 앞선 소표본 문제가 반복된다.

이 세 가지의 판정 단위는 경기다. 개발 시드 재생은 메커니즘 재현용으로 두고, 새 비교의 판단에는 보지 않은 시드를 사용한다. 같은 번호 턴의 일치도와 **같은 시작 상태에서의 개입**을 구분하고, 시드별 차이·조기 종료·경기 상한 도달을 함께 낸다. 사람 모방에 대한 결론에는 동일 관측을 가진 사람 정답이 필요하다. 이번 결과는 동결 모델을 유지하면서 **먼저 검사할 지점을 하드드롭 제외 직후의 버튼 선택으로 좁힌다.**

## 6. 근거와 재현

- 서빙 JSON SHA-256 `b5b896242d7ea34b9956013880450e9732115fcc8c556e21312783bda09e5a56`. P/T 원본 `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`, A 원본 `3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60`. Train과 Validation 본문 해시도 매니페스트와 대조했다. [데이터 매니페스트](../../../data/datasets/human-mixed-training-ready-v1/run1/manifest.json)
- 8경기 저장본 `actionFinal.json` SHA-256 `a4967454768586bdd67d457fd74facbc97232d27750276ab7cb162f16b5ca186`. 저장본에 지정된 코드·컴파일 결과·모델·자료 지문 13개를 대조했다. 실제 가중치와 경기 로그는 로컬 산출물이다. 아래 명령은 해당 파일과 같은 버전의 서버 빌드가 있는 저장소 루트에서 실행한다. 출력은 시드 번호, 턴, 제안 수, 하드드롭 1위가 목표 밖이라 좌우로 바뀐 수, 즉시 목표 투영 수, 정적 경로가 있는 제안 수, 최종 목표 일치 순이다. [기존 시드 생성과 기록](../../../scripts/ml/run-human-imitation-sequential.cjs) · [코어 재생기](../../../scripts/ml/audit-local-human-imitation-pve.cjs)
- 조사 범위는 동결 서빙 경로, 해당 원 학습, 두 데이터 분할, 위 표의 대조 실험과 기존 8경기다. 이번 작업은 저장 결과 재집계와 3개 시드의 제한 재생이며 신규 Full·사람 수집·예약 Test 열람·운영 변경은 없었다.

<details>
<summary>기존 시드의 반복 구간을 재생하는 읽기 전용 명령</summary>

```sh
node --input-type=commonjs <<'NODE'
const fs = require('node:fs');
const assert = require('node:assert/strict');
const fromRepo = path => require(process.cwd() + '/' + path);
const {run, key, sha, modelPath, loadGameCore, loadHumanImitationModel} =
    fromRepo('scripts/ml/audit-local-human-imitation-pve.cjs');
const {HUMAN_IMITATION_ACTIONS: names} = fromRepo('dist/server/server/services/humanImitationModel.js');
const {applyAuthoritativeInput} = fromRepo('dist/server/server/services/playerGameplayStep.js');
const {generateReachablePlacements} = fromRepo('dist/server/client/game/ai/heuristic/reachablePlacementPlanner.js');
const read = path => JSON.parse(fs.readFileSync(path));
const saved = read('data/ml-experiments/human-imitation-sequential/run2/actionFinal.json');
const horizontal = a => a === 'move_left' || a === 'move_right';
(async () => {
    for (const [path, digest] of Object.entries(saved.fingerprints)) assert.equal(sha(fs.readFileSync(path)), digest);
    const [core, model] = await Promise.all([loadGameCore(), loadHumanImitationModel(modelPath, 'buffer20-v1')]);
    for (const [index, {base}] of saved.rows.entries()) {
        let streak = 0, prev = 0;
        const targets = new Set();
        for (const {action, turn} of base.inputs) {
            if (turn !== prev) streak = 0;
            streak = horizontal(action) ? streak + 1 : 0;
            if (streak >= 20) targets.add(turn);
            prev = turn;
        }
        if (!targets.size) continue;
        const limit = Math.max(...targets), rows = new Map();
        const pin = {seed:base.seed, id:'ae000000-0000-4000-8000-' + sha('action-final|' + index).slice(0, 12)};
        const replay = await run(core, model, pin, 'G', null, limit, {retry:() => false, predict(e, call) {
            const p = call(e.select), s = e.state, turn = s.pieceIndex;
            if (targets.has(turn)) {
                const top = names[p.actionProbabilities.indexOf(Math.max(...p.actionProbabilities))];
                const copy = structuredClone(s);
                const hit = applyAuthoritativeInput(copy, {action:'hard_drop',pieceIndex:turn,tick:s.currentTick}, core);
                const onGoal = !!hit.placementResult && key(hit.placementResult.lockedPiece, s.holdUsedThisDrop) === e.goal.key;
                const route = generateReachablePlacements(s.board, s.activePiece)
                    .find(v => key(v.placement, s.holdUsedThisDrop) === e.goal.key);
                const obs = {top, selected:p.action, onGoal, route:route?.plannedActions[0] ?? null};
                if (!rows.has(turn)) rows.set(turn, []);
                rows.get(turn).push(obs);
            }
            return p;
        }});
        assert.equal(replay.bagSha, base.bagSha);
        assert.deepEqual(replay.headings, base.inputs.filter(h => h.turn <= limit));
        assert.deepEqual(replay.lockRows.map(v => v.goal === v.actual), base.exact.slice(0, limit));
        for (const [turn, obs] of rows) console.log(index+1, turn, obs.length,
            obs.filter(v=>v.top==='hard_drop' && !v.onGoal && horizontal(v.selected)).length,
            obs.filter(v=>v.onGoal).length, obs.filter(v=>v.route).length, base.exact[turn-1]);
    }
})().catch(e=>{console.error(e);process.exitCode=1;});
NODE
```

</details>
