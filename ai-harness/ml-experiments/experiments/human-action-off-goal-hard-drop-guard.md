# 목표 불일치 하드드롭 — 오프라인 실행 보조 비교

## 질문과 범위

- ID `human-action-off-goal-hard-drop-guard`, MODE `implement-smoke`. 사용자 요청은 실험 준비다. 에이전트는 구현·작은 fixture·회귀만 수행하며 사용자가 실제 30-stream Full을 실행한다. 학습·데이터 재수집·제품 변경은 없다.
- [한 번 개입](human-action-early-lock-single-intervention.md)에서 002·007의 네 번째 입력만 왼쪽으로 바꿔 두 턴을 모두 구제했다. Report SHA `ce2da7e0ecac7a702bfacd694a3781da656ccd9da9dd0f8122ea6175cc03fe87`. 이번에는 seed·턴·대체 행동을 규칙에 넣지 않는다.
- 질문: 목표와 다른 하드드롭만 제외하면 잘못된 고정과 목표 미도달이 줄어드는가? 다른 행동을 선택한 결과 입력 반복이나 예산 종료로 실패가 이동하는가?

## 고정 비교

- 같은 목표 조건 6,224 GRU, P/T, core·도달성·sampled timing·기존 argmax tie-break·입력/턴 예산을 유지한다. 규칙 OFF는 [고정 종료 평가](human-action-goal-conditioned-budget.md) 저장본이며, ON만 원래 30 development seed × 최대 200 placements로 실행한다. OFF report SHA `abf6986b18ea005fecc407f5364794440d6030cadb2f038be2c70aedf4740490`, 모델 SHA `3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60`. 기존 혼합 9,336은 참고선이며 재실행하지 않는다.
- 하드드롭이 1순위일 때 기존 코어에서 제안 시점의 실제 자세로 예상 착지 physical key(hold branch 포함)를 조회한다. 값이 목표와 다를 때 그 행동만 제외하고 남은 최고 점수의 행동을 사용한다. 예상 착지 없음·목표 일치는 개입하지 않고 집계한다. 코어가 제공한 미래 시간 무시 도달성은 진단에만 저장한다.
- 왼쪽 이동 강제·다른 동작의 legality mask·경로 탐색 대체·새 timing 수정·dispatch 직전 재검사는 없다. 선택된 행동을 기존 T가 처리하며, 거부·취소·입력 반복/정지 예산도 그대로다. 이 규칙은 현재 자세를 **오프라인 실행**에서만 읽으며 Human 로그나 학습 입력에 추가하지 않는다.

## 판독과 실행

- Primary: stream-macro 목표 도달률 및 paired seed 개선/동일/악화. Micro의 분자·분모, wrong lock·모든 예산/조기 종료, no-op/시도, 하드드롭 검사·제외·실제 dispatch/거부를 함께 본다. 개입 후 보드와 목표가 달라져 개별 이벤트를 구제율로 계산하지 않는다.
- Safety·lineage 불일치나 첫 개입 전 차이는 중단한다. No-mask run은 저장본과 완전히 일치해야 한다. 목표 도달이 좋아지더라도 실패 유형 이동·개입 빈도를 검토하며 자동 채택하지 않는다. 반복 사용한 개발 cohort이며 독립 Test·Human 모방·제품 증거는 아니다.
- [Notebook](../../../scripts/ml/notebooks/human_action_off_goal_hard_drop_guard.ipynb) 4절은 작은 내부 검사, 5절 사용자 Full(기본 False), 6절 표와 그래프다. `tetris-ml`과 `.nvmrc` Node로 `RUN_FULL=True`, `REVISION="run1"` 실행. 결과만 읽을 때는 `RUN_FULL=False`, `READ_SAVED=True`다. 새 report는 `data/ml-experiments/human-action-off-goal-hard-drop-guard/<revision>/full-report.json` 하나이며 기존 revision·심링크는 거부한다.
- 변경 범위: Notebook/명세와 PLAN·AI 계획·change-log·AI/ML README. 기존 Notebook·산출물·모델·runtime·Git은 보존한다. 다음 작업은 사용자 Full 해석뿐이다.

## 준비 검증 (2026-11-18)

- Notebook 형식·기본 Full 차단과 작은 fixture를 확인했다. 일치하는 착지는 ON/OFF 경로가 완전히 같았고, 별도 불일치 fixture에서는 모델의 차순위 회전이 코어에 전달됐다. 경로 충돌·출력 심링크를 거부한다.
- 표시 전용 임시 report로 저장/재로드·그래프와 no-mask 경로 변경 거부를 확인했다. 이 임시 데이터를 실제 결과로 기록하지 않았다. 실제 30-stream·학습·새 결과 생성은 0이다.
- `npm run verify:ml`: Node 35/Python 220 통과. `bash scripts/verify.sh`: 805 통과/기존 1 skip/실패 0. Markdown 상대 링크 575개와 `git diff --check`도 통과했다.
