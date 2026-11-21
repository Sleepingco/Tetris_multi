# 두 보정 이후 남은 잘못된 고정 24건 진단

## 질문과 범위

- ID `human-action-residual-wrong-lock-diagnosis`, MODE `implement-smoke`. 에이전트는 구현·fixture·회귀만 수행하며 저장 실패 경로 재생은 사용자가 실행한다. 모든 모드에서 학습·모델/보조 변경·원본 로그/DB 접근은 없다.
- [거부된 이동 반복 제외 Full](human-action-rejected-move-retry-guard.md)은 하드드롭 보조 대비 목표 도달 91.89→93.77%, 반복 종료 21→0건, wrong lock 8→24건이었다. 마지막 기록 입력은 하드드롭 13건, 그 외 11건으로, 그 입력이 실제 고정을 일으켰는지는 저장 요약만으로 모르므로 이 실험에서 구분한다.
- 진단 cohort: 위 Full의 마지막 episode가 `wrong_lock`인 24개 seed. `gameover_after_lock`에 포함된 wrong lock도 포함한다. 성공/다른 실패 seed와 새 seed는 재생하지 않는다.

## 고정 입력·계산

- 직전 Full SHA `bd47bbf3eb24ad7eb4d98760969f25a1925658ce170849a351cb9eba25ea3612` 및 Notebook 정의 SHA `85c9e10f102e288d0793a2eadc050c55051631e56f5aa2ea4dd3037739272e6e`를 고정한다. 동일 6,224 모델·P/T·두 보조·seed/bag·기존 최대 200 placements와 안전 계약을 유지한다.
- 기존 bridge의 읽기 전용 착지 probe를 사용한다. 마지막 실패 턴의 하드드롭에서 제안 시점과 실제 dispatch 직전의 예상 착지를 비교하고, 입력과 별개로 코어 응답의 실제 고정 위치·시각을 읽는다. `pending_cancelled`와 실제 고정이 함께 있으면 실행 전에 고정된 것으로 분류한다. 하드드롭이 아닌 입력의 실제 dispatch에서 고정되면 별도다.
- 하드드롭 dispatch는 목표 정렬을 대기 중 잃었는지, 제안부터 불일치했는지, 예측이 누락됐거나 실제 고정과 다른지를 나눈다. 특정 행동으로 대체하거나 위치/시간을 바꾸지 않으며 유일한 원인, 대체 행동의 구제율은 주장하지 않는다.
- 각 replay의 전체 저장 entry(episode·선택·보정 기록 포함)가 이전 Full과 일치해야 한다. 실제 고정 키와 종료 시각도 대조한다. 하나라도 다르면 결과를 게시하지 않는다.

## 실행·판독

- [Notebook](../../../scripts/ml/notebooks/human_action_residual_wrong_lock_diagnosis.ipynb) 4절은 별도 fixture, 5절은 사용자 Full(기본 False), 6절은 pandas 사례 표와 Matplotlib 분류 그래프다. `tetris-ml`, `.nvmrc` Node를 사용하며 `RUN_FULL=True`, 첫 `REVISION="run1"`로 실행한다. 결과만 볼 때는 `RUN_FULL=False`, `READ_SAVED=True`다.
- 새 결과는 ignored `data/ml-experiments/human-action-residual-wrong-lock-diagnosis/<revision>/full-report.json` 하나다. 경로 충돌과 심링크는 거부한다. 기존 Notebook·가중치·증거·Git은 수정하지 않는다.
- 24건 내 분류에는 성공 대조군이 없으므로 전체 정책 실패율이나 일반화 증거가 아니다. 다음은 사용자 결과 해석이며 기존 혼합 GRU와 제품 정책은 유지한다. 이번 변경은 Notebook·명세와 PLAN·AI 계획·change-log·AI/ML 목차로 제한한다.

## 준비 검증 (2026-11-20)

- Notebook 형식·기본 Full 차단, 분류/출력 보호, 하드드롭 dispatch 및 대기 중 중력 고정으로 인한 취소를 합성 시나리오에서 확인했다. 기록기 ON/OFF 경로는 일치했다. 실패 fixture의 저장·재로드와 표·그래프를 검증했다.
- ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0. 상대 링크 592개, `git diff --check`, 이전 report SHA 불변을 확인했다. 대상 24건 재생 및 해당 결과 생성은 사용자 실행 대기다.

## 부분 재생의 상태 해시 보정 (2026-11-20)

- 사용자 실행은 `REPLAY_CHANGED:human-imitation-dev-v1-008`에서 중단됐다. 기록기를 끄고 켜도 행동·목표·고정·종료는 같았고, 6개 보정 기록의 `stateSha256`만 달랐다. 같은 seed라도 원래 30개 cohort와 부분 재생에서 브리지의 누적 `generation` 시작값이 다르기 때문이다.
- 저장 실행 순서의 reset·고정·Hold 횟수에서 시작 세대를 재구성하고 상태 해시 계산에만 적용한다. 실제 코어 세대·행동·시간은 그대로 두며 모든 보정 기록을 포함한 완전 일치 검사는 유지한다. 세대가 다른 fixture와 실제 `006`·실패한 `008`·`029`에서 검증했다. 24건 전체는 재실행하지 않았다.
