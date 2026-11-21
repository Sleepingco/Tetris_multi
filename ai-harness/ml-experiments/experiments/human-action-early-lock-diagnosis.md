# 조작 진단 — 002·007의 두 번째 배치

## 질문과 실행 범위

- ID `human-action-early-lock-diagnosis`, MODE `implement-smoke`. 사용자 요청은 진단 준비다. 에이전트는 구현·내부 검사·회귀만 수행하고 실제 002·007 재생은 사용자가 시작한다. 모든 모드에서 학습·정제 payload/원본 게임 로그 읽기는 0이다. 기존 데이터 manifest는 SHA만 대조한다.
- 목표 조건 6,224 후보의 Val40 NLL은 0.7327로 기준선의 0.7423보다 낮지만, Hold F1 0.3861 vs 0.4151, 실행 stream-macro 83.55% vs 92.31%였다. 기준선을 유지한다.
- 질문: 002·007의 두 번째 목표에서 세 모델은 **같은 입력을 비교했을 때, 언제 무엇을 다르게 선택하는가?** 두 사례 모두 저장된 보드 배치 경로의 앞부분이 유사하므로 독립된 두 실패 원인이라고 가정하지 않는다.
- 입력 참조: 기존 혼합 GRU 9,336, 목표 조건 GRU 9,336, 목표 조건 GRU 6,224의 저장 후보. 마지막 Full report SHA `abf6986b18ea005fecc407f5364794440d6030cadb2f038be2c70aedf4740490`, model SHA `3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60`.

## 방법과 계약

- [고정 종료 Notebook](../../../scripts/ml/notebooks/human_action_goal_conditioned_budget.ipynb)과 [잔여 실패 진단 Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_residual.ipynb)의 고정 정의만 재사용한다. 기존 core·도달성·P/T·scaler·seed/bag·시간·정책을 바꾸지 않는다. Python 게임 규칙을 새로 작성하지 않는다.
- 2 seed × 3 모델의 각 재생은 최대 2턴이다. 첫 턴으로 상태를 복원하고 둘째 턴만 기록한다. 첫 두 episode와 선택 기록·bag이 저장본과 일치하지 않으면 중단한다. 이전 full run의 종료 이유와 이번 2턴 cap 종료를 구분한다.
- 각 실행의 입력 순서, 실제 고정 위치와 목표, 첫 행동 차이, 같은 시작 보드/목표 여부를 저장한다. 다른 실행의 같은 step 번호라도 입력 해시가 다르면 같은 상태의 판단으로 해석하지 않는다.
- 6,224 경로에서 세 모델에 동일한 view·goal·prefix를 받아 다음 행동 확률만 대조한다. 제안 및 실제 dispatch 직전의 하드드롭 예상 착지·지연·도달성을 구분한다. Probe는 state/clock을 복제해 조회하고 원래 행동만 실행한다. 모델·계산 정의·파일 SHA를 고정한다.
- 별도 행동을 실행하는 반사실 실험이 아니다. 다른 행동이 정답이거나 실행을 구제할 것이라고 단정하지 않는다. 새 수집·모델 변경·feature 추가·다른 seed 확대·제품 승격은 없다.

## 산출물과 인계

- [Notebook](../../../scripts/ml/notebooks/human_action_early_lock_diagnosis.ipynb) 4절은 별도 fixture의 1턴을 사용해 기록기 on/off 일치를 검증한다. 5절은 기본 `RUN_FULL=False`; 사용자 실행 시 `RUN_FULL=True`, `REVISION="run1"`이다. 6절은 pandas 표·Matplotlib 확률 곡선·배치 그림이다. 저장본만 볼 때는 `RUN_FULL=False`, `READ_SAVED=True`다.
- ignored `data/ml-experiments/human-action-early-lock-diagnosis/<revision>/full-report.json`만 기록한다. source/기존 증거·model/입력 불변, 동일 revision·심링크 거부. 재시도는 새 revision을 사용한다.
- 허용 변경은 새 Notebook/명세와 PLAN·AI 계획·change-log·AI/ML README다. Git mutation/제품/runtime은 없다. 되돌릴 때는 이번 파일과 현황 문서만 범위에 둔다.

## 준비 검증 (2026-11-18)

- Notebook 형식·고유 cell ID·빈 실행 출력·Full 기본 차단을 확인했다. 별도 fixture에서 기록기 on/off, 확률과 입력 해시 정합, 경로 불일치 시 거부·callback 복구, 기존 출력 보호, 표·보드·그래프를 검증했다.
- 별도 2턴 fixture로 세 경로의 cap 종료 정합과 임시 report 저장/재로드를 검증했다. 002·007 실제 재생과 해당 report 생성은 하지 않았다. 고정 입력 SHA는 일치한다.
- `npm run verify:ml`: Node 35, Python 220 통과. `bash scripts/verify.sh`: 805 통과, 기존 1 skip, 실패 0. Markdown 링크 558개와 `git diff --check` 통과.
