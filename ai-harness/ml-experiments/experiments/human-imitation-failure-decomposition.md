# P3 실패30건 — 조작 선택과 시간 영향 분해

## 범위·승인

- ID `human-imitation-failure-decomposition`, MODE `run-full`(이번 사용자 요청은 직전 제안의 실행 승인). 모델 fit0이며 전체30×200 benchmark 반복은 금지한다.
- [Notebook](../../../scripts/ml/notebooks/human_imitation_failure_decomposition.ipynb) 하나에 구현/내부 assert/승인된 진단/결과 표·그래프를 둔다. 기본 실행은 진단 False이며 사용자가 재현할 때 새 revision을 선택한다.
- 고정 [P3 결과](human-imitation-core-rollout.md) report SHA `98fc81ffe258b54d3c8561529dbf04c036548cbae5c1ea46c3e56a97a7a756a5`, P3 definition SHA `6980ea54e06dce39fd490add497c55a2111838f8caac56a7ed3d4cf8bc4c8845`.
- 고정 모델 SHA `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`. Human raw/dataset/Test·DB·runtime·재학습·새 dependency·TS 모델 port는 없다.

## 질문과 비교

1. 저장된 goalKey/lockedKey에서 Hold·조각·형태·가로/세로 위치 차이를 기술적으로 분류한다. 형태/위치 차이는 원인 확정이 아니다.
2. 학습 A/T의30 seed만 원래 첫 실패까지 재현한다. 예상 범위는158 episodes/664실행 조작이며 원래 report와 episode/전체 run bytes가 같아야 한다. Planner의1,971 placements나 새 benchmark는 재실행하지 않는다.
3. 실패30턴의 checkpoint를 복원해 **고정된 행동열**에 원래 간격과50ms 간격을 적용한다. 첫 간격은0으로 유지한다. 목표·시작 state·queue·clock·core·행동열은 고정하며 A를 다시 예측하지 않는다. 최대60개 실패턴 비교다.
4. 원래 간격의 frozen replay도 원래 실패/고정칸/종료 시간을 재현해야 한다. 재현 불일치·예상 예산 초과 시 분석을 중단하며 SHA 상수만 바꿔 통과시키지 않는다.

## 계측·해석 계약

- P3 정의를 SHA 고정 isolated namespace로 재사용하고 임시 bridge에 read-only probe와 checkpoint/restore만 추가한다. 원본 source·core 함수·model feature·실행 schedule을 바꾸지 않는다. Restore는 동기 요청이 끝난 전용 진단 process에서만 쓰며 live state 복구 API가 아니다.
- 조작 제안 시점과 대기 후 실행 직전에 active pose·현재 즉시 hard-drop 예상 고정칸·목표의 시간 무시 도달 가능성을 기록한다. Probe는 clone에서 기존 core/planner를 호출하고 원래 state/clock 불변을 검사한다.
- 기록된 자기 prefix로 A 확률·Hard drop 확률/top3를 다시 계산하고 원래 선택 action 및 seeded T 간격과 같음을 검사한다. 관측만 추가했다는 증거는 원래 run 전체 재현이다.
- 모델이 Hard drop을 고른 시점에 이미 예상 고정칸이 목표와 다르면 `hard_drop_proposed_off_goal` 관측이다. 이 사실만으로 과적합/정보 부족/구조 실패를 확정하지 않는다.
- 원래 간격은 실패하고50ms가 성공하면 해당 **행동열의 시간 민감성** 증거다.50ms가 실패해도 T 전체가 무관하다는 증명은 아니다. 대기 변화가 A의 다음 행동 선택을 바꾸는 경로는 이 고정 행동열 비교에서 제외된다.
- 최초 도달 불가1건은 별도 분모로 표시한다. 실패30건만을 대상으로 한 선택 편향이 있으므로 전체 실패율/새 정책 성능·50ms 채택을 주장하지 않는다. 강제 Hard drop·행동 교체·heuristic 보정 없음.

## 산출물·검증

- 새 Notebook/이 명세, P3 명세의 완료 기록, `PLAN.md`, `change-log.md`, AI 계획/AI·ML 진입점만 수정한다. 기존 실행 Notebook·입력 report/model/dataset은 보존한다. Stage/commit은 하지 않는다.
- ignored `data/ml-experiments/human-imitation-failure-decomposition/<revision>/full-report.json`. 기존 폴더·symlink·alias·기존 파일을 거부하고 exclusive publish한다.
- 내부 assert: joint key/모양/평행이동, readonly probe, checkpoint 재현, 고정 행동열의 목표 도달 판정, 출력 보호. 새 Notebook syntax/nbformat·Full 기본 False·빈 source output/count, ML/필수 verify와 문서 링크 검사를 한다.
- Canonical/production/held-out evidence=false. 이번 진단 뒤 관측된 병목 하나를 위한 다음 변경만 제안하고 자동 재학습/새 실행 정책을 시작하지 않는다.

## 승인된 진단 결과 (2026-11-16)

- 완료: 원래30 run/158 episodes/664조작 재현. 원래 간격의 실패30턴 재현과 고정50ms30턴 비교까지 실행했으며 planner 전체 benchmark는 반복하지 않았다.
- [Report](../../../data/ml-experiments/human-imitation-failure-decomposition/run1/full-report.json) SHA `0f9bd7734d6587dc16c524e851d39db09f1ea08975a9dcf303c8a2691f976bd1`. 원본 immutable report의 `requires_review`는 기록 시 상태로 유지하며 현재 해석은 이 절이다.
- 30/30건이 Hard drop 제안/실행 직전부터 목표와 다른 예상 고정 칸이었다. 마지막 제안 때29건은 시간 무시 경로가 남아 있었다. 대기 중 경로 상실 관측0, 조작 후 경로 상실 관측0이다. 이는 시간 제약을 포함한 도달 보장이 아니다.
- 형태/방향 차이26건·열 차이13건(중복), exclusive 분류는 shape14/shape+column12/column1/row3이다. Hold branch/조각 종류 불일치0이다. Row 차이는 형태·지형 차이의 결과일 수도 있어 독립 원인으로 해석하지 않는다.
- 같은 행동열50ms는 구제0/30이며 실제 고정 칸도 원래와30/30 동일했다. 마지막 Hard drop 대기 중 예상 고정 칸 변화도0이다. 실패 중7턴에 거부된 이동13회가 있었다. 평균 Hard drop 선택 확률은0.5993이다.
- 우선순위는 A의 목표 진행·종료 선택이다. 고정 행동열 한 가지 시간 대비만으로 T 전체의 무관함/특정 원인·과적합·데이터 부족을 확정하지 않는다. 새 guard/모델/학습은 구현하지 않았다.
- 검증:13cell syntax/nbformat·빈 source output/count·기본False·저장 report fingerprint, readonly probe/checkpoint/replay·실제30 run 재현·표/그래프 canvas 통과. `npm run verify:ml` Node35/Python220, `bash scripts/verify.sh`805 pass·기존1 skip·0 fail, 링크/공백 검사 통과다.
