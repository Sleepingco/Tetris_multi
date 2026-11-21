# 혼합 GRU 9,336 — 잔여 조작 실패 진단

## 상태와 질문

- ID `human-action-gru-mixed-residual`, MODE `implement-smoke`, active. 사용자 요청은 다음 실험 진행이다. 구현·합성 연결·회귀만 에이전트가 수행하고 실제30stream 진단 Full은 사용자 실행으로 남긴다. 모델 학습은 모든 모드에서0이다.
- 질문: 고정된9,336 모델의 마지막 실패는 목표와 착지 위치 불일치, 입력 반복, 시간 경과 중 경로 소실 중 어떤 관측 패턴에 해당하는가? 진단이지 개입/구제 실험이 아니다.
- 저장 run1의23 wrong_lock/7 noop_budget를 모두 포함한다. 마지막 고정1건의 gameover_after_lock 종료는 underlying wrong_lock과 구분한다. 새로운 실패 cohort나 평가 seed를 추가하지 않는다.

## 입력과 재사용

- 저장 `data/ml-experiments/human-action-gru-mixed-budget/run1/full-report.json` SHA `4c23bb50317285edf577dc9573165ce7f772f6baec89711329e4c01fb165cc7c`, 후보 model SHA `47399b5ceeb968ca3db101fa4d19916d22cd98e90624bdb0fb855729f9bbbe4a`를 고정한다.4,668 모델도 저장본만 읽는다.
- 부모 Notebook 정의 SHA `200e91e2d89a09ba13ebf27292ad4cdb3d849618228688418cb45784ffad85dd`의 reader/숫자JSON 검증·추론·P/T·core/도달성/controller를 재사용한다. 부모 Full/내부 학습 셀을 실행하지 않는다. Raw/정제 dataset/DB/Human payload는 읽지 않는다.
- 과거 failure-decomposition의 읽기 전용 core probe·occupied-cell 차이 함수와 rotation-residual의 sequence 통계를 AST로 필요한 정의만 추출한다. 선택 bundle SHA `bca883c26842d690c311e04e3c4b09bdc329d821b335c2b4912a401680423ae8`를 검증한다. 과거 report/model/학습 정의를 추가 실행하지 않는다.
- 모델 P/A/T/scaler·seed/bag·시간/중력/budget·목표 선택/도달성 필터는 그대로다. 실제 현재pose/보드·입력 성공·Hard drop projection은 분석용으로만 사용한다. Human feature/정답으로 역주입하거나 Python에서 게임 규칙을 재구현하지 않는다.

## 진단 계약

- 저장된 후보30seed를 기존 정책으로 재실행하되 각 stream 마지막 실패 턴에서만 probe를 포착한다. 전체1,000선택/4,625시도·970도달과 각 run/selection bytes가 저장본과 일치해야 한다. 기록기 개입으로 경로가 바뀌면 중단한다.
- Probe는 state와 clock을 clone으로 조회한다. 제안 시점과 중력/지연 처리 후 실제 dispatch 직전의 projected physical key·active cells·board·도달 가능성을 구분한다. 도달 가능성은 미래 시간을 무시한 BFS 존재 여부이며 이후 실행 성공 보장이 아니다.
- 마지막 턴의 모든 실제 model 호출에서 전달된 raw/view/goal/prefix를 직접 포착한다. 같은 입력으로4,668/9,336 확률을 비교하되 실제 action/interval을 변경하지 않는다. Baseline이 다른 행동을 제안했다는 사실은 그 행동이 정답/구제한다는 증거가 아니다.
- Wrong lock은 goal/실제 고정 occupied-cell의 Hold/piece/shape/column/row 차이를 기존 함수로 분류한다. Hard drop 직전 목표 불일치·제안 시점 목표 도달 가능·대기 중 경로 소실·입력 후 다음 제안까지 소실은 겹칠 수 있는 flag로 따로 집계한다.
- Noop는 실제 core 거부·같은 거부 행동 연속 길이·dispatch pose 반복·입력 직후 pose 불변을 기록한다. 관측된 패턴만 분류하며 모델의 생각/의도·원인의 유일성을 주장하지 않는다. Timing 경계가 관측돼도 별도 개입 없이 T의 인과 책임을 확정하지 않는다.

## 출력과 판정

- 출력은 ignored `data/ml-experiments/human-action-gru-mixed-residual/<revision>/full-report.json` 하나다. 후보별 board/probe와 seed별 원래 run/replay SHA·사례·집계·source/model/core lineage를 기록한다. 새 model/dataset/verify 복사본은 만들지 않는다.
- pandas 사례/행동/분류 표, Matplotlib 분류·중첩 flag·반복 길이·마지막 Hard drop 확률 차이를 보여준다. 대표사례는 실제 저장 board 위에 현재 piece/목표/예상 착지를 그린다. 기본 대표는 category별 첫 seed이고 사용자가 seed/step을 선택해 볼 수 있다. 그림은 진단이며 Human 원본 재생이 아니다.
- 정량 adoption gate는 없다. 다음 개선 질문 하나를 고를 근거이며 가중치·구조·제품 기본값을 바꾸지 않는다. canonical/production/heldOut는 false다. 실패만 관측한 선택 편향과 단일학습seed·반복 개발core를 명시한다.
- Hard stop: source/model/core/환경 불일치·기존 run/selection 재현 실패·probe 상태 변경·누락/잘못된 key·모델/clock/policy 변경·비유한값·미승인 Full/학습이다.

## 구현·실행 범위

- 허용 변경은 새 Notebook `scripts/ml/notebooks/human_action_gru_mixed_residual.ipynb`, 이 명세, `PLAN.md`, `change-log.md`, AI계획/AI README/ML README다. 기존 사용자 dirty 파일·Notebook 설정/출력·model/report는 보존한다. 새 Python/테스트/Node 실행 파일·dependency·수집·runtime/PVE/DB·stage/commit은 없다.
- 4절 합성 검사 / 5절 사용자 Full(기본 RUN_FULL=False·새 revision) / 6절 저장 읽기를 분리한다. 기본은 작은 core1턴 비교·probe/read-only·함수 분류/오류·그림 검사뿐이다. 실제30seed 재현은 자동 실행하지 않는다. Full reader는 fit/core0이다.
- Syntax/nbformat·고유ID·빈 source output/count·Full 차단·probe 상태/시계 불변·기록기 off/on 결과 동일·분류/중첩·출력 충돌·report 집계/원래 SHA 대조·pandas/Matplotlib·ML/제품 회귀·링크/공백/scope를 확인한다.
- 다음 gate는 사용자 Full 해석 한 단계다. Rollback은 신규2파일과 이번 현황 문서만 대상으로 하고 기존 데이터/모델/증거는 삭제하지 않는다.

## 구현·검증 결과 (2026-11-18)

- 기본14cell을 순차 실행했다. 합성 core 최대2목표의 기록기 off/on run/selection bytes 일치,7종 조각 probe 상태/clock 비변경, Hard drop projection과 실제 고정 key 일치, 모델 불변·callback 예외 복구·분류/반복/시간 flag·출력 보호를 통과했다. 실제30seed 진단·Human payload/학습은0이다.
- 메모리의 작은 표시 전용 fixture에서 pandas/Matplotlib4개 요약 그림·대표 보드2시점을 렌더하고 이미지를 확인했다. 가상 Full report나 model은 저장하지 않았다. Source output/count는 비었고 Full/READ_SAVED는 기본False다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`: 805 pass/기존1 skip/0 fail. Syntax/nbformat·고유ID·관련 상대 링크517개·공백·고정 report/model SHA를 확인했다. 실제 Full 재현 성공·실패 분포·원인 해석은 사용자 실행 전 미검증이다.
