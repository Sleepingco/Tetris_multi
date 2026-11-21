# 최종 하드드롭 착지 검사 — 보정 순서 수정 검증

## 질문과 범위

- ID `human-action-final-hard-drop-check`, MODE `implement-smoke`. 에이전트는 구현·fixture·회귀만 수행하며 실제 30개 개발 시드는 사용자 Full로 남긴다.
- [남은 잘못된 고정 진단](human-action-residual-wrong-lock-diagnosis.md)에서 24건을 재현했다. 13건은 거부 이동 제외 후 하드드롭이 새 1순위가 되어 착지 검사 없이 실행됐고, 11건은 입력 실행 전에 고정됐다. 하드드롭 13건은 제안/실행 직전 착지가 같았다. 진단 report SHA `ff3a8293c4a990ffa98a1f2ddcbaab10d0cb44de28c00b77505393bf3f6d0236`.
- 질문: 기존 착지 검사를 새로 1순위가 된 하드드롭에도 적용하면, 잘못된 고정을 줄이면서 목표 도달률·반복 종료를 유지할 수 있는가?

## 고정 비교와 검증

- 수정 전은 두 보정이 모두 적용된 [거부 이동 반복 제외](human-action-rejected-move-retry-guard.md)의 30개 저장 시드다. 수정 후만 동일 30 seed × 최대 200 placements로 재생한다. 6,224 GRU·P/T·가중치·코어·초기 순위 검사·기존 예산은 유지한다.
- 기존 보정 흐름이 방금 거부된 이동을 제외해 하드드롭을 새 1순위로 올린 경우에만 기존 코어 probe와 하드드롭 착지 검사를 호출한다. 착지와 목표가 다르면 동일 점수 배열에서 하드드롭도 제외한다. 앞서 제외된 좌우 이동은 복구하지 않고, 남은 1순위 행동에 기존 T가 대기를 계산한다.
- 착지 일치 또는 투영 미제공은 종전 처리대로 통과시키고 별도 기록한다. 대기 전에 검사하며 실행 직전 재검사나 중력/시간 변경은 하지 않는다. 입력 실행 전에 고정된 11건을 구제하는 실험이 아니다.
- 추가 제외 없는 시드는 원래 entry와 정확히 일치해야 한다. 첫 추가 제외 전까지 목표·완료 턴·보정 기록과 해당 입력 점수를 대조한다. 브리지 세대는 해시 계산에만 기존 기준을 적용한다. 기존 safety 및 투영/보고서 검증을 유지한다.
- Primary: 목표 도달 stream-macro·paired 변화, 잘못된 고정 수 및 목표 기회 100회당 비율. 반복/예산 종료, 실제 시도·no-op 비율, 새 검사·제외 수를 함께 확인한다. 제외 후 경로와 보드가 달라지므로, 이전 13건 대비 자동 구제율이나 제품 승격으로 해석하지 않는다.

## 실행

- [Notebook](../../../scripts/ml/notebooks/human_action_final_hard_drop_check.ipynb) 4절은 fixture, 5절 사용자 Full(기본 False), 6절 pandas 표·Matplotlib 그래프다. `tetris-ml` 및 `.nvmrc` Node에서 `RUN_FULL=True`, 첫 `REVISION="run1"`로 실행한다. 저장 결과만 읽으려면 `RUN_FULL=False`, `READ_SAVED=True`다.
- ignored `data/ml-experiments/human-action-final-hard-drop-check/<revision>/full-report.json`만 새로 쓴다. 기존 결과·Notebook·가중치·제품·Git은 보존한다. 변경 범위는 이 명세·Notebook, PLAN·AI 계획·change-log·AI/ML 목차다.

## 준비 검증 (2026-11-20)

- 내부 fixture에서 추가 제외가 없는 실행이 기존 entry와 같고, 새 1순위 하드드롭 불일치 시 하드드롭과 앞서 거부된 이동이 모두 제외됨을 검증했다. 일치/투영 미제공의 통과, 경로 보호도 확인했다.
- 표시용 fixture에서 재검사 기록 누락을 거부했고, 저장·재로드와 pandas/Matplotlib이 동작했다. 실제 30개 시드 재생·학습·새 결과 생성은 0이다.
- ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0. Markdown 상대 링크 602개, `git diff --check`, 진단 report SHA 불변을 확인했다.
