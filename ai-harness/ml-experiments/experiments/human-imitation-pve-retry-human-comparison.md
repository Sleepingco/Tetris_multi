# 벽 방향 재검사 전후의 사람 플레이 분포 비교

## 질문과 입력

- ID: `human-imitation-pve-retry-human-comparison`. 보정 전후, 기록된 사람의 조작·리듬·홀드·배치 경향과의 거리가 달라졌는지 본다. `implement-smoke`의 Full-only 읽기 전용 분석 코드 준비. 새 모델 fit·추론·코어 실행·제품 변경 없음.
- [기존 사람·AI 재생 비교](human-ai-playback-comparison.md)의 개발 Validation 입력과 관측 계약을 재사용한다. Human은 `human-mixed-training-ready-v1/run1/validation.jsonl`의 40행 Human 23게임·1,757구간; 시작 블록 proxy가 있는 1,378구간을 사용한다. Train·예약 Test는 열지 않는다. 원본 manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`; Validation SHA는 manifest로 검증한다.
- AI는 [재검사 100시드 Full](human-imitation-pve-retry-recheck-100.md)의 새 90개 짝만 사용한다. Report SHA `14cf44669c8e23a725934a407385d23fbd3013c04059115700a7df5494f8d98f`. 분포는 `common`(AI끼리 동일 시드·조각 번호·첫 검사 블록 종류), `all`(관측 가능한 전체 구간)을 분리한다. 직전 실패를 본 10개 시드는 제외한다.

## 지표와 해석 경계

- 시작 블록 종류별: 행동 종류 비중 및 같은 턴 내 인접 두 입력의 순서(TV), 연속 입력 간격(Wasserstein-1, ms), Hold 시도 턴 비율 차이(%p), 실제/기록 고정의 왼쪽 끝 열 분포(TV). 각 집단에서 지표의 증거가 최소 20개 있는 블록 종류만 비교하고 블록별 동일 평균을 보고한다. `delta = 후보 거리 − 대조 거리`; 음수는 해당 분포가 더 가까움을 의미한다.
- Human은 입력 시도·기록된 인접 간격과 배치 좌표, AI는 실제 코어로 보낸 입력(전송 전 차단/취소 제외)·전송 간격과 고정 좌표를 사용한다. 최초/미관측 간격을 0으로 채우지 않으며, 입력·간격·고정·미전송 턴의 분모를 분리한다. AI 시작 블록은 조각 번호별 최초 코어 검사에서 확인한다. 시작 정보를 모르는 구간은 수를 기록하고 비교에서 제외한다.
- Human은 입력 직전 자세/입력 성공/중력 시계/차단 여부를 갖지 않는다. 턴 시작 proxy를 직접 관측으로 해석하지 않는다. 두 AI의 상태도 분기 후 달라질 수 있고, 사람과 같은 보드에서의 다음 선택 정확도는 계산하지 않는다. AI의 공통 구간은 두 조건이 모두 관측된 자료에 한정되고 선택 편향이 있어, 전체 구간과 별도로 해석한다.
- 사람과 달라지는 방향이 항상 나쁜 것은 아니다(예: 벽 입력 제거). 결과를 단일 사람다움 점수·독립 Human Test·배치 선택 정확도·제품 채택 기준으로 만들지 않는다.

## 재현

[Notebook](../../../scripts/ml/notebooks/human_imitation_pve_retry_human_comparison.ipynb)의 `RUN_FULL=True`에서 모두 실행하면 저장된 기록을 집계한다. 별도 Smoke 없음. 작은 요약만 ignored `data/ml-experiments/human-imitation-pve-retry-human-comparison/<REVISION>.json`에 저장하며 덮어쓰지 않는다. 저장 결과만 볼 때는 `RUN_FULL=False`, `READ_SAVED_FULL=True`다.

## 사용자 결과

공통 2,601구간에서 사람과의 조작·리듬·배치 분포 거리는 소폭 변화에 그쳤다. 사람 간격 p50 166ms, AI는 보정 전후 400ms였다. [실행 리듬 비교](human-imitation-pve-timing-deadline.md)는 기존 타이밍 모델을 고정하고 예약 기준과 확인 주기를 분리한다.
