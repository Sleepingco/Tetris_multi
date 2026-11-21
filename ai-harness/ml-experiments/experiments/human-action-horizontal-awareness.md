# A 좌우 목표·이동 시도 표현 비교

## 상태·질문·권한

- ID `human-action-horizontal-awareness`, MODE `analyze-result`, 사용자 Full 검토 완료. 아래 구현 당시 미실행 기록은 이력이다. A556의 실행 회귀가 관측돼 A545 개발 기준선 유지·A556 승격 보류를 권고한다. 원본 report나 모델을 바꾸거나 자동 재학습하지 않는다.
- 질문: 회전 개선 A545에 좌우 목표/이동 시도를 명시하면 Human 행동 지표와 자체 목표 도달이 더 개선되는가? [잔여 진단](human-action-rotation-residual-diagnosis.md)의 위치 차이와 종료 판단을 겨냥한다. GRU·데이터 부족을 원인으로 확정하지 않는다.
- [Notebook](../../../scripts/ml/notebooks/human_action_horizontal_awareness.ipynb) 하나에 정의 재사용·합성 검사·사용자 Full·결과 읽기를 둔다. 새 Python/Node 파일·dependency·runtime·수집·guard·P 후보 필터·Git mutation은 없다.

## 고정 근거와 변경 변수

- Baseline은 회전 사용자 Full: report SHA `356097d493d876ea6156e5a115cfbd27871f4bd1dab7ea3da542e3e12143c010`, A SHA `2dd98a0583d91b1f4a82db218db964786f9a6dc0ce931655a87e16cd6afd548e`, 정의 SHA `575969ec19c3af6d1d4bc16ba3298409683062c53a9ff4185fd5c3708b910eca`다. baseline A545·P/T는 재fit하지 않는다.
- 잔여 진단 report SHA `b9a107fe75f6993edda5cb36b33b7844820d80c250b7b9d8cd75f5c94469c139`: 실제595턴/2,861조작을 재현했고 새 실패30건은 column13/row13/no_lock4였다. Wrong lock26건의 shape 차이0, Hard drop 직전19건에 시간 무시 경로가 남아 있었다. Noop4건은 같은 거부 행동8회 연속이며,004는 마지막 projection이 이미 목표와 같았다. 처음부터 불가능한7목표는 이번에도 고정한 별도 P 후보 한계다.
- 변경은 A 입력만: 기존536 + 회전9 + **좌우11 =556→ReLU64→7**. 같은 seed라도 fan-in/초기 weight가 바뀌므로 의미 feature만의 순수 인과 실험이라고 부르지 않는다.
- 추가 순서: 목표 occupied cells의 column histogram10개(각 cell weight1/4), 마지막 Hold **시도** 이후 `(move_right 시도 수 - move_left 시도 수)/9` 1개. 시도차는 ±9로 자르지 않는다. 성공/벽 충돌을 모르므로 실제 이동량·현재 열·남은 거리·Hard drop 허가로 해석하지 않는다. 스폰 좌표나 실제 pose를 역산하지 않는다.
- 미래 action/label·core pose·입력 성공·실패 trace를 학습 feature/label로 추가하지 않는다. Overlap/시도차에 따른 action masking·강제 회전/이동/Hard drop은 없다. 추론도 같은 순수 feature 함수를 쓴다.

## 데이터·학습·실행 고정

- 같은 L1/H0c40행 Human Train92게임6,510턴49,779action rows / Validation23게임1,378턴10,738rows, 동일 game split·label·turn-balanced weight를 사용한다. Dataset manifest `0ea54fb5…d7445`·view `e2e4f596…e2d0`를 기존 loader가 검증한다. 예약 Test33·AI label은 쓰지 않는다.
- 후보 A만 고정12epoch1fit,64 hidden/Adam/lr0.001/alpha0.0001/batch128/seed1730/BLAS1,4,668updates. Scaler는 Train만, 외부Validation은 epoch/threshold 선택에 쓰지 않는다. 초기부터 새 입력으로 fit하며 weight warm-start/fine-tuning은 아니다.
- P830·T543와 기존 core/controller·시간 sampling·첫 대기0·실행 budget은 고정한다. T에는 원래536+action7만 전달한다. A가 달라지면 이후 보드/목표·T 조건과 출력은 달라질 수 있다.
- P 후보 규칙은 그대로지만 새 경로에서 처음부터 미도달인 목표의 수는 달라질 수 있다. 기존7건을 제거하거나 같은7개 목표를 강제로 재사용하지 않는다.
- Full 한 번: 같은 Human view 복원 → 후보 A1fit/Train·Val loss/저장 A545 same-row 대조 → A-only 숫자 artifact 저장/재로드 → 기존30 seed×최대200 placements 후보만 실행 → 현재 회전 baseline의 저장 run 비교. baseline/planner 전체 재실행·sweep·재학습2회는 없다.
- 잔여30 실패 prefix에서 baseline/후보의 다음 행동 확률도 진단한다. 처음26건은 wrong_lock,4건은 noop_budget이며 이를 섞어 구제율로 부르지 않는다. 실제 실패 해결은 새 closed-loop 결과로만 본다.

## 지표·판정·중단

- Primary: stream-macro 최초 목표 도달률과 baseline 대비 seed별 변화. Micro·선택목표/실패 분모·wrong_lock/noop budget·Hold·safety도 표시한다. 기존 P3 개발 screening도 그대로 유지하나 pass가 우월/제품 승격은 아니다.
- Human Val game-macro/턴균형 NLL, row accuracy·macroF1·행동별PRF/confusion, Train/Val12epoch를 표시한다. 목표 열이동 시도차/회전 mask는 실제 상태가 아니라는 한계를 유지한다.
- Report에서 baseline same-row 지표가 기존 기록과1e-12 이내인지, model/artifact·P/T 불변·source/dataset SHA·finite·경고0·예산·분모를 검사한다. 입력·feature·환경/분모 mismatch는 중단하며 상수만 바꾸지 않는다.
- 개선은 개발 후보의 방향 신호다. 반복 개발Validation·단일 training seed·초기화 차이·관측되지 않은 실제 pose/실패 입력·선별 편향이 남는다. 자동 adopt·GRU·P 필터 변경·제품 연결은 없다.

## 산출물·검증·인계

- Full 기본False.5절 `RUN_FULL=True`, 새 revision을 사용한다.6절은 저장 결과만 읽는다. ignored `data/ml-experiments/human-action-horizontal-awareness/<revision>/action-model.json`, `full-report.json`만 생성하며 기존 경로/symlink/alias는 거부한다.
- 기존 회전 Notebook의 함수/학습기·검증·실행을 해시 고정 격리 재사용하고 새 feature·baseline 연결·표시만 추가한다. Source allowlist는 신규 Notebook/명세, 잔여 진단 결과 해석, `PLAN.md`·`change-log.md`·AI 계획/구조와 AI/ML 진입점이다. 이전 Notebook/output/model/report/dataset/runtime는 수정하지 않는다.
- 내부 assert: 열 histogram·이동 시도 부호/Hold 경계·미래정보 독립·기존545prefix 보존·Human label/weight 비변경·합성 fit/JSON forward·무조건 Hard drop 허용·baseline A545 runtime 동일·T536입력/P/T weight 불변·출력 보호·pandas/Matplotlib canvas. 실제 Human fit/30stream은 실행하지 않는다.
- 필수 `npm run verify:ml`, `bash scripts/verify.sh`, syntax/nbformat·빈 source output/count·링크/공백·변경 scope/입력 checksum. Rollback은 신규2파일과 이번 현황/이력만 대상으로 하고 기존 artifact/data를 삭제하지 않는다.

### 구현 검증 — 2026-11-17

- 신규13cell syntax/nbformat·고유ID·빈 output/count·Full 기본False 확인. Histogram/이동 시도 부호/Hold 경계·범위 밖 시도차 보존·미래정보 독립·기존545입력/label/weight 보존·작은 합성2epoch fit/JSON forward·Hard drop 비차단·baseline A545 adapter 동일 core bytes·T536 입력/543모델과 고정 모델 불변·출력 보호를 통과했다.
- pandas/Matplotlib 표·4개 그래프를 메모리 합성 fixture로 canvas까지 확인했다. 네 번째 그림은 기존 wrong_lock26/noop_budget4를 구분하며 실제 구제율로 부르지 않는다. Full용 artifact/report는 생성하지 않았다.
- `npm run verify:ml` Node35/Python220 pass, `bash scripts/verify.sh`805 pass/기존1 skip/0 fail. 기존 Notebook/모델/리포트는 보존했다. Human fit0·Full stream0이며 다음은5절 사용자 Full/결과 해석이다.

### 사용자 Full 해석 — 2026-11-17

- Report SHA `e42920bba8206d0dd8e4a96c9e0dcf2b77d13f6e1c303a376a9c76a1d7a8dbda`, A artifact SHA `b67c945f46f88caaf391a1c19cafa8094b77f06d9b4df4c3b3e5fefa3f365d86`. 정의/부모·artifact·same-row baseline·30 seed·집계/분모 검증 통과, warning0·1fit12epoch4,668updates·P/T 변경false·Notebook 오류0이다. 에이전트는 저장 결과만 읽고 재학습/재현하지 않았다.
- Human Val 턴균형 NLL0.837668→0.831096, accuracy63.50→64.97%, macroF1 0.605496→0.616345, Hard drop F1 0.754464→0.761936이다. 반면 game-macro NLL0.845526→0.849469로 악화했고 Hold F1 0.407216→0.405479도 낮아졌다. 게임별 NLL12개 개선/11개 악화로 전면 개선은 아니다.
- Core stream-macro88.42→86.27%, micro94.96→92.89%로 낮아졌다. Seed별4개 개선/17동일/9악화, 선택 목표595→422, wrong_lock26→28/noop_budget4→2이며 모두 최종 실패다. 보드/목표·노출 분모는 달라지므로 특정 실패2건 구제라고 하지 않는다. Safety/system error/fallback0이다.
- 기존 P3 screening은 `core_rollout_regression_observed`다. 이 gate는 A545와의2.16%p 차이 자체가 아니라 저장 planner macro97.07% 대비10.81%p 감소가 사전10%p 경계를 넘어서 실패한다. 기존 A545와 비교해도 주요 자체 실행 지표가 불리하다.
- 새 Val loss는9epoch0.821032 뒤12epoch0.831096으로 반등하며 Train loss는 계속 감소했다. 과적합 징후지만 전체 실행 회귀의 단일 원인 증명은 아니다. 사전 고정12epoch 결과를 본 뒤9epoch로 바꿔 성공이라고 보고하지 않는다. 입력 차원/초기화 차이·단일 seed·반복 개발Validation·시도와 실제 상태의 차이를 한계로 남긴다.
- 과거 실패 prefix30개에서 다음 행동이8개 바뀌고 이전 Hard drop26개 중7개가 다른 행동으로 바뀌었다. 이 off-policy 변화는 구제율이 아니며 실제 새 실행은 더 불리했다.
- 권고는 A545 개발 기준선 유지·이번 A556 승격 보류다. 일부 오프라인 개선이 순차 실행 개선을 보장하지 않았고, 좌우 시도차가 실제 현재 위치/목표 도달 판단을 해결했다고 볼 수 없다. 사용자 승인 없이 새 구조/epoch sweep/P 필터/guard/제품 변경은 시작하지 않는다. 기존 산출물은 기각 근거로 보존한다.
