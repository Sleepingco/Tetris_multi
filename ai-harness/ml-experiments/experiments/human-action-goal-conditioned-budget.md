# 목표 조건 GRU — 6,224 updates 고정 종료

## 질문과 실행 범위

- ID `human-action-goal-conditioned-budget`, active, MODE `implement-smoke`. 에이전트는 Notebook과 합성·회귀 검증만 준비한다. 실제 후보 학습 1회와 30-stream 평가는 사용자가 실행한다.
- 같은 목표 조건 GRU를 9,336 대신 6,224 updates에서 종료하면, 중간 NLL 개선이 Hold 모방과 목표 배치 실행에도 이어지는가? 6,224 시점의 가중치는 보존되지 않았으므로 같은 시작점에서 재학습한다.
- 참조는 기존 혼합 GRU 9,336(개발 기준선) 및 목표 조건 GRU 9,336(학습량 직접 비교)이다. 둘 다 저장 결과만 읽고 다시 학습·실행하지 않는다. 같은 구조의 비교만 학습량 차이로 해석한다.
- 목표 조건 9,336 report SHA `19e8c578b63af98b53a6634ae83c6efab238208ace44ed01b94e571d3d581dd8`, model SHA `68b19ac87601ab104f4881f8afe59bde15f319b5a099162275c597022210e49a`. 6,224에서 Val40 NLL 0.7327을 관측했지만 최종 9,336에서 0.7477, Hold F1 0.3077, core stream-macro 90.16%였다. 기존 기준선은 각각 0.7423, 0.4151, 92.31%다.

## 입력·모델·학습

- 기존 혼합 데이터 `human-mixed-training-ready-v1/run1`, manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`. Train 338게임/110,653행동, primary Val40 23게임/10,738행동, secondary Val20 31게임/8,727행동; 예약 Test는 읽거나 사용하지 않는다. gameId split, target·관측 시점과 Train-only scaler는 [부모 실험 계약](human-action-goal-conditioned-gru.md) 그대로다.
- 입력 554·GRU32·goal 초기화 층을 포함한 42,887 parameters, seed 1730, CPU/float32, Adam, batch 128과 389 updates 평가 간격을 고정한다. 원본과 같은 초기 상태부터 6,224 updates(약 7.2 데이터 순회분)만 실행한다. 기존 warm-start/optimizer resume, scheduler 변경, 자동 early stopping·sweep은 없다.
- [부모 Notebook](../../../scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb)의 고정 SHA 정의만 로드해 reader·scaler·모델·fitter·추론·core를 재사용한다. 순서 해시와 9,336 참조의 첫 16개 Train/Val NLL 기록을 기존 허용오차 `1e-6`로 대조한다. 불일치는 실행 평가 전에 중단한다. 이는 학습 재현 대조이지 새로운 일반화 증거가 아니다.
- 저장 가중치는 부모의 JSON 모델 검증을 그대로 적용하고, 새 체크포인트 바깥에 종료 update·실험 및 source/report SHA를 명시한다. 재로드 확률을 대조한다. 제품 artifact가 아니다.

## 평가·판단

- Primary: 같은 Val40의 turn-balanced·game-macro NLL, 정확도, Macro F1, Hold precision/recall/F1 및 행동별 F1. Val20은 별도 참고다. 정답 목표가 주어진 다음 조작 예측을 배치 정책이나 승률 성능으로 해석하지 않는다.
- Offline core: P/T·도달성 필터·시간·행동 결정은 고정하고 새 A만 바꿔 동일 30 seed × 최대 200 placements로 평가한다. Stream-macro/micro, 도달/시도 분모, paired delta, wrong lock·반복 예산 종료와 safety를 확인한다. 정책별 보드와 후속 목표가 달라질 수 있다.
- Loss만 개선되고 Hold와 실행 개선이 뒷받침되지 않으면 기존 혼합 GRU를 유지한다. 개선돼도 6,224는 이미 관찰한 개발 Val에서 선택한 시점이므로 독립 증거·자동 채택·제품 승격이 아니다. 단일 seed, 20행 관측 한계와 실제 pose 미관측 조건도 유지한다.

## 실행·산출물

- [Notebook](../../../scripts/ml/notebooks/human_action_goal_conditioned_budget.ipynb) 4절은 작은 합성 검사, 5절은 기본 비활성인 사용자 Full, 6절은 pandas 표와 Matplotlib 그래프다. `tetris-ml` 커널에서 5절 `RUN_FULL=True`, 첫 `REVISION="run1"`로 실행한다. 이후 `RUN_FULL=False`, `READ_SAVED=True`와 해당 revision으로 결과만 읽는다.
- 새 결과는 ignored `data/ml-experiments/human-action-goal-conditioned-budget/<revision>/`의 `candidate-model.json`, `full-report.json`이다. 같은 revision·심링크는 거부한다. 재시도할 때 새 revision을 사용하고 원본 결과는 덮어쓰지 않는다.
- 변경 범위는 Notebook, 이 명세, PLAN·AI 계획·두 탐색 README·change-log만이다. 이전 Notebook·모델·데이터, runtime/PVE/DB, dependency나 Git 상태를 바꾸지 않는다. 다음은 사용자 Full 결과 해석이며 되돌릴 때 이번 파일·문서 변경만 대상으로 한다.

## 준비 검증 (2026-11-18)

- Notebook 기본 실행에서 합성 2/4 updates의 첫 기록이 정확히 일치했다. 배치 해시·불일치 거부, artifact 재로드, 기존 출력 보호를 확인했다. 임시 fixture로 저장 report 읽기·표·그래프를 검사했으며 실제 후보 결과로 남기지 않았다.
- 실제 저장 입력의 checksum·기준선 추론·core 소스 fingerprint를 읽기 전용으로 대조했다. 6,224 updates 피처 행 노출은 796,203회(약 7.195 순회분)다. Human fit·30-stream Full·새 실험 결과는 0이다.
- `npm run verify:ml`: Node 35, Python 220 통과. `bash scripts/verify.sh`: 805 통과, 기존 1 skip, 실패 0. Markdown 상대 링크 549개와 `git diff --check`도 통과했다.
