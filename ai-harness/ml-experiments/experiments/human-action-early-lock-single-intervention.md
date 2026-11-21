# 조작 조기 고정 — 네 번째 입력 한 번 개입

## 질문

- ID `human-action-early-lock-single-intervention`, MODE `implement-smoke`. 실제 002·007 실행은 사용자 몫이다. 새로운 학습·수집·제품 변경은 없다.
- [직전 진단](human-action-early-lock-diagnosis.md)에서 6,224 모델은 두 번째 O 블록을 왼쪽으로 세 번 옮긴 뒤, 목표보다 한 칸 오른쪽에서 하드드롭했다. 네 번째 입력에서 하드드롭 확률은 57.3–57.6%였고, 두 9,336 참조는 같은 입력에서 왼쪽을 선택했다. 제안부터 실행 직전까지 예상 착지가 그대로이고 도달 가능한 경로도 남아 있었다.
- 질문: 그 네 번째 입력만 왼쪽 이동으로 바꾸면 나머지를 6,224 모델 스스로 해결할 수 있는가? 두 seed는 같은 배치 패턴을 공유하며 일반화 평가가 아니다. 개발 기준선은 기존 혼합 GRU 9,336으로 유지한다.

## 비교 방법

- 기존 진단 정의 SHA `42f13c1322a17439830b87abd8d229042cf917e5f8dc53b928c73b49123b0847`, report SHA `b8225ed462d1d299700a3fb03e9592e65a6d3a6942b359c668215ed85bc1d5aa`를 고정한다. 저장 6,224 모델, P/T, core·도달성 필터·seed·bag을 재사용한다.
- 같은 모델을 두 조건에서 두 턴까지만 실행한다. 대조가 저장 진단과 정확히 일치한 뒤, 개입 조건에서만 둘째 턴 네 번째 입력의 해시·원래 확률·하드드롭 선택을 확인해 왼쪽 이동으로 딱 한 번 바꾼다. 다섯 번째부터 원래 모델 출력을 사용한다. 다른 기준선은 다시 실행하지 않는다.
- 시간 모델 T 자체는 고정하지만, 네 번째에 이동을 실행하므로 그 행동에 맞는 대기시간이 계산된다. 따라서 기존 시간 정책 아래의 단일 행동 개입이며, 대기시간을 강제로 맞춘 별도 비교가 아니다.
- 실제 이동 처리 여부, 이후 모델이 선택한 조작열, 목표 도달과 실제 고정 위치를 비교한다. 경로·모델/코어 SHA·해시·개입 횟수 불일치는 중단한다. 고정 없이 종료되거나 이후 또 실패하면 구제에 실패한 것으로 기록한다. 구제돼도 새 규칙 적용이나 모델 교체를 자동 결정하지 않는다.

## 실행과 산출물

- [Notebook](../../../scripts/ml/notebooks/human_action_early_lock_single_intervention.ipynb)의 3절은 독립 fixture 검사, 4절은 사용자 Full(기본 False), 5절은 pandas 결과 표와 Matplotlib 조작 순서다. `tetris-ml` 커널과 `.nvmrc` Node를 사용한다. 첫 실행은 `RUN_FULL=True`, `REVISION="run1"`이다. 결과만 다시 읽을 때는 `RUN_FULL=False`, `READ_SAVED=True`다.
- ignored `data/ml-experiments/human-action-early-lock-single-intervention/<revision>/full-report.json`만 저장한다. 같은 경로와 심링크는 거부한다.
- 변경 범위는 새 Notebook/명세와 PLAN·AI 계획·탐색 README·change-log다. 기존 실행본·결과·Git은 보존한다. 다음은 사용자 Full 결과 해석이며, 제품/runtime이나 새 학습을 시작하지 않는다.

## 준비 검증 (2026-11-18)

- 별도 seed에서 왼쪽 이동이 적용되고 다음 입력을 원래 모델이 선택하는 것을 확인했다. 해시 불일치·기존 출력 거부, callback 복귀, 임시 report 저장·읽기와 그래프 표시를 검증했다. 002·007은 실행하지 않았고 실제 report는 생성하지 않았다.
- `npm run verify:ml`: Node 35, Python 220 통과. `bash scripts/verify.sh`: 805 통과, 기존 1 skip, 실패 0. Markdown 상대 링크 565개와 `git diff --check` 통과.
