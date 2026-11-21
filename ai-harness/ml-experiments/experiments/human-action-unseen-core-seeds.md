# 처음 보는 조각 순서 — 동결한 두 실행 정책 비교

## 사용자 Full 결과 (2026-11-20)

- [저장 리포트](../../../data/ml-experiments/human-action-unseen-core-seeds/run1/full-report.json) SHA `49dfef6ec4d34416cf19c02b47e92c073d10cc6ecc272e7f1c5dbf563b8fa1ca`. 같은 새 시드 30쌍의 집계를 검증했다. 목표 도달률 평균 89.11→90.83%, 개선/동일/악화 18/12/0, 성공 885/915→1,581/1,610, 잘못된 고정 23→16건, 입력 한도 종료 7→13건이다.
- 목표 실행 비교는 종료하고 최종 후보를 다음 개발 기준선으로 둔다. [다음은 사람 기록과 AI 실행 보기](human-ai-playback-comparison.md)이며 개별 보정의 효과·인간 모방·제품 승격으로 해석하지 않는다. 아래는 준비 당시의 실행 방법과 검사 기록이다.

## 질문과 동결 범위

- ID `human-action-unseen-core-seeds`, MODE `implement-smoke`. 에이전트는 Notebook·fixture·회귀 검증만 수행한다. 실제 두 정책 × 30개 seed Full은 사용자가 실행한다. 학습·신규 사람 로그·DB/제품 변경은 없다.
- 개발 30개 seed에서 최종 착지 검사 후 목표 도달 stream-macro 93.77→93.81%, 잘못된 고정 24→20, 입력 한도 종료 2→5였다. 다시 개발 seed에 맞춰 규칙을 붙이는 대신 새 조각 순서에서 기준선과 비교한다.
- 기준선: 기존 무보정 혼합 GRU 9,336. 후보: 목표 조건 GRU 6,224 + 지금까지 고정한 세 보조(목표 불일치 하드드롭 제외·거부+동일 상태 이동 반복 제외·승격된 하드드롭 재검사). 양쪽 P/T·도달성 필터·코어·한도는 같다. 가중치와 보조가 모두 다르므로 개별 규칙의 인과효과는 이 실험의 질문이 아니다.
- [개발 Full report](human-action-final-hard-drop-check.md) SHA `776cd6c5fcc058d65fdb9cbfc0e1b7e3ba2ad13c456e091116c8ad5b47137452`, 부모 계산 정의 SHA `1c58397bbd0d1a718209a56a0e439d5db86566e87c81c838d16a6d664e4128f0`를 고정한다. 저장 source의 계산 정의만 열며 이전 Full 셀은 실행하지 않는다.

## 평가 계약

- 실행 전 목록 고정: `human-imitation-holdout-v1-001`~`030`. 저장 개발 30개의 seed와 bag SHA가 겹치면 중단한다. 새 30개 bag은 서로 달라야 하고, 같은 seed의 두 정책은 bag SHA가 일치해야 한다.
- 최대 200 placements, 기존 종료 조건을 유지한다. 코어와 타이밍 난수 방식은 같지만, 각 정책의 행동과 보드가 달라지면 실제 시간/목표도 달라질 수 있다. 다른 궤적의 목표를 동일한 시도라고 가정하지 않는다.
- 주 비교: seed별 목표 도달률 평균과 같은 seed의 개선·동일·악화. 전체 목표 달성/기회 분모, 잘못된 고정/100기회, no-op·예산/기타 종료, 보정 횟수를 함께 보고한다. 도달률은 승률이 아니다.
- 코어·환경·모델 또는 배치 한도가 고정 계약과 어긋나거나, 새 bag 겹침·목표와 기록 불일치·시스템 오류·stale 실행·heuristic fallback이 있으면 중단한다. 결과를 본 뒤 후보 규칙이나 시드를 바꾸지 않는다. 변경 후 새로 검증한다면 이번 시드는 개발에 사용한 것으로 간주한다.
- 자동 승격 조건은 없다. 새 코어 시드에 대한 실행 비교이지 인간 holdout 데이터·개인 모방·실제 멀티플레이나 제품 성능 검증은 아니다. 좋은 결과가 나와도 기존 혼합 GRU/제품 기본값 변경은 별도 결정이다.

## 실행·보관

- [Notebook](../../../scripts/ml/notebooks/human_action_unseen_core_seeds.ipynb) 4절은 별도 일회 fixture, 5절은 사용자 Full(기본 False), 6절은 pandas 비교표·Matplotlib 그래프다. `tetris-ml` 커널과 `.nvmrc` Node에서 `RUN_FULL=True`, 첫 `REVISION="run1"`로 실행한다.
- `data/ml-experiments/human-action-unseen-core-seeds/<revision>/full-report.json`만 새로 쓴다. 기존 출력·심링크는 거부하며, 읽기만 할 때는 `RUN_FULL=False`, `READ_SAVED=True`다.
- 변경 범위는 이 명세·Notebook, PLAN·AI 계획·change-log·AI/ML 목차다. 이전 결과·Notebook·모델·runtime·Git은 보존한다.

## 준비 검증 (2026-11-20)

- 별도 한 턴 fixture에서 두 정책 실행, 출력 재검증·저장/읽기, pandas 표·Matplotlib 그래프를 확인했다.
- 새 시드 30개는 코어 초기화만 검증했다. 서로 다른 bag 해시 30개, 개발 bag과 중복 0개였으며 이 시드에서 입력 실행·모델 평가·학습은 하지 않았다.
- `npm run verify:ml` 통과(Python 220개 포함), `bash scripts/verify.sh` 805 통과·1 skip·실패 0, `git diff --check` 통과. 개발 Full report SHA 불변. 사용자가 실행할 Full report는 아직 없다.
