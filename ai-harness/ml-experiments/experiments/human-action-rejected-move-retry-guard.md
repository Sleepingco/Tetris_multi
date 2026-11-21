# 거부된 좌우 이동의 즉시 반복 제외

## 질문과 범위

- ID `human-action-rejected-move-retry-guard`, MODE `implement-smoke`. 에이전트는 구현·fixture·회귀만 수행한다. 실제 개발 30-stream은 사용자 실행이다. 신규 학습·데이터 수집·사이트/제품 변경은 없다.
- [하드드롭 보조 Full](human-action-off-goal-hard-drop-guard.md)은 stream-macro 83.55→91.89%, wrong lock 27→8건이지만 전체 예산 종료 3→22건(`noop_budget` 21, `step_budget` 1)이었다. `006`은 거부된 오른쪽 입력을 반복했고, `013`은 주로 성공한 좌우 이동을 반복했다. 이번에는 전자만 검사한다.
- 질문: 거부된 좌우 이동을 같은 상태에서 곧바로 고를 때 한 번 제외하면, 목표 도달을 유지하면서 반복 종료가 줄어드는가?

## 정책·비교 계약

- OFF는 하드드롭 보조만 적용한 기존 6,224 모델의 30개 seed 저장본이다. Report SHA `9f2486a447eb3a734e0f89b17bbb2af4889a72a1b257fc76232534267054114f`, 정의 SHA `b7dd2080a97f84c9cd5b3046542da78fbf28e6fb4c24a4ae785b14db4da46a69`. ON만 같은 seed × 최대 200 placements를 실행한다. P/A/T·가중치·코어·보조 규칙·예산은 고정한다.
- 방금 실제 좌/우 이동이 코어에서 `MOVE_RETRY`로 거부됐으면 그 응답의 상태를 기억한다. 턴/목표와 보드·조각 자세·Hold·다음 조각·generation/pieceIndex가 다음 제안과 같고 기존 하드드롭 보조를 적용한 뒤에도 같은 좌/우가 1순위일 때만 한 번 제외한다. 타이밍의 시계 값 자체는 상태 비교에 쓰지 않는다.
- 거부 메모는 다음 선택에서 한 번 소비하며 새 거부 후 갱신한다. 모델의 차순위를 사용하고 방향을 강제하지 않는다. 성공 입력·회전·Hold에는 개입하지 않으며, 앞서 제외된 하드드롭은 되살리지 않는다. 기존 T가 선택 행동의 대기시간을 계산하며, 실제 dispatch 시점에 상태를 다시 검사하는 규칙은 아니다.
- 추가 보정이 한 번도 없으면 저장 대조 경로·선택·하드드롭 보정 수가 모두 같아야 한다. 첫 추가 보정 전까지 완료 턴과 대상 목표가 원본과 일치해야 한다. 도달성 필터, 시스템/안전 검사, immutable 입력 및 출력 보호는 유지한다.
- Primary는 stream-macro 목표 도달과 paired 변화, `noop_budget` 수다. Wrong lock·다른 예산/종료, micro 분모, no-op/시도, 실제 거부/취소를 함께 본다. 반복 종료 감소가 다른 실패로 옮겨가면 효과가 제한적이다. 성능·사람 모방·배포를 자동 승격하지 않는다.

## 실행·결과

- [Notebook](../../../scripts/ml/notebooks/human_action_rejected_move_retry_guard.ipynb) 4절은 fixture, 5절은 사용자 Full(기본 False), 6절은 pandas 비교표·Matplotlib 그래프다. `tetris-ml`에서 `RUN_FULL=True`, `REVISION="run1"`로 실행한다. 저장본만 볼 때는 `RUN_FULL=False`, `READ_SAVED=True`다.
- `data/ml-experiments/human-action-rejected-move-retry-guard/<revision>/full-report.json`만 새로 기록한다. 기존 출력과 심링크는 거부한다.
- 변경 범위는 Notebook/명세와 PLAN·AI 계획·change-log·AI/ML README다. 종전 코드·실행본·가중치와 Git을 보존한다. 다음 작업은 사용자 실험 결과 해석이다.

## 준비 검증 (2026-11-20)

- 가상 점수로 같은 상태·다른 상태·거부 없음·두 제약의 결합을 확인했다. 별도 코어 fixture에서 기존 하드드롭 보조 경로 일치와 실제 이동 거부 후 차순위 입력 적용을 검증했다.
- 표시 전용 임시 report로 저장/읽기·표·그래프와 추가 보정 없는 경로의 변경 거부를 확인했다. 실제 30-stream 및 새 report 생성은 미실행이다.
- `npm run verify:ml`: Node 35/Python 220 통과. `bash scripts/verify.sh`: 805 통과, 기존 1 skip, 실패 0. Markdown 상대 링크 583개, `git diff --check`, 이전 report SHA 불변을 확인했다.
