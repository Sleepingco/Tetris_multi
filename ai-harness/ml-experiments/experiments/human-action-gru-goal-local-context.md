# 혼합 GRU — 목표 중심 보드 문맥 비교

## 상태·질문·권한

- ID `human-action-gru-goal-local-context`, MODE `implement-smoke`, active. 사용자 요청은 다음 실험 준비다. 에이전트는 Notebook 구현·합성 검사·회귀까지만 수행하고 실제 Human Full은 사용자 실행으로 남긴다.
- 질문: 같은 혼합 데이터·9,336updates에서 목표 주변 점유/관측 관계를 명시하면 다음 행동 예측과 자체 조작이 개선되는가? 공간 feature와 이에 필요한 입력 head 용량 증가를 묶은 개발 비교이며 순수 feature 효과의 인과 실험이라고 하지 않는다.
- 저장9,336 GRU를 baseline으로 재사용한다. 새 후보 A만 같은 seed에서 처음부터1회 학습한다. P/T·시간·도달성 필터/controller·argmax는 고정하며 actual pose·입력 성공·Hard drop core projection·미래 결과를 학습 입력으로 추가하지 않는다.

## 근거와 고정 입력

- 기준선 report `data/ml-experiments/human-action-gru-mixed-budget/run1/full-report.json` SHA `4c23bb50317285edf577dc9573165ce7f772f6baec89711329e4c01fb165cc7c`, model SHA `47399b5ceeb968ca3db101fa4d19916d22cd98e90624bdb0fb855729f9bbbe4a`. Val NLL0.7423·accuracy67.17%·macroF1 0.6350·core macro92.31%·970/1,000목표다.
- 잔여 진단 report SHA `b3bc4ff196132f72718c1c7da0b4a1b9172e6065794367ea9cdc796fc568eac1`.23 wrong_lock 중 열9·높이만13·모양1이며 모두 고정 제안 당시 projection이 목표와 달랐다.30사례 모두 마지막 시점에도 BFS 경로가 있고 대기 중 경로 소실0이다. 반복 종료7건 중2건은 projection과 목표가 같았다. 이를 공간/고정 전환 병목의 가설로 쓰되 인지/유일 원인을 확정하지 않는다.
- 부모 `human_action_gru_mixed_budget.ipynb` 정의 SHA `200e91e2d89a09ba13ebf27292ad4cdb3d849618228688418cb45784ffad85dd`의 reader·encoder·metric·packing·학습 함수·core를 재사용한다. 부모를 수정하거나 Full 셀을 실행하지 않는다.
- Dataset `data/datasets/human-mixed-training-ready-v1/run1`, manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`. Train338게임/14,075턴/110,653행동, primary40 Val23게임/1,378턴/10,738행동, secondary20 Val31게임/1,018턴/8,727행동. 예약Test33·AI·보류 표본은 추가하지 않는다. 저장본만 읽고 raw scan/턴 복원/새 정제는 없다.

## feature·모델 계약

- 목표 occupied cells의 minRow/minCol에서 각각2를 뺀 좌표를 원점으로8×8 window를 만든다. Tetromino bbox≤4×4와 주변2칸을 포함하는 국소 문맥이며 먼 경로 전체를 표현하지 않는다.
- 채널 순서: `occupied`, `goal`, `observed`, `in_canvas`. Board는 기존 turnStartProxy의40×10 점유다. Native20의 위20행은 unobserved로 남기고 occupancy를0으로 mask한다. 바깥 좌표는 in_canvas0, 안쪽 미관측 버퍼는 in_canvas1/observed0, 관측된 빈칸은 in_canvas1/observed1/occupied0으로 구분한다. in_canvas는 공통40행 좌표 범위이지 legacy20에서의 물리적 legality가 아니다.
- goal은 Human 학습의 조건/label에서 주어진 목표이며 core에서는 예측 P 목표다. 다음 행동·시각·입력 성공·실제 현재 위치·진단 projection은 patch 생성에 쓰지 않는다. Hold/조작 prefix에 따라 board를 임의 시뮬레이션하지 않는다.
- 기존 scaled context554 뒤에 binary patch256을 붙인810입력이다. 기존 Train-only mean/scale554를 그대로 재사용하고 patch는0/1 그대로 넣는다. 신규 scaler fit0이며 Validation 통계를 쓰지 않는다.
- sequence11→기존 GRU32→context810과 concat842→head64→7. 파라미터58,727로 baseline42,343보다16,384개 많다. 기존 GRU 초기화/폭은 같지만 입력 head의 전체 초기 weight는 같지 않으며 capacity 차이를 결과 한계로 남긴다. CNN/새 dependency·head sweep은 없다.
- Seed1730·CPU1thread/float32·batch128·Adam lr0.001/betas0.9,0.999/eps1e-8·alpha0.0001·clip1.0·9,336updates/eval389를 유지한다. 기존 fitter 함수를 AST로 재바인딩해 재사용하며 optimizer/loss loop를 복제하지 않는다. 같은 sample/token/행순서 노출을 기준선과 대조한다. Val 최저 시점을 사후 선택하지 않고 최종 weight만 비교한다.

## 평가·산출물·판정

- Primary Human: 같은40 Val NLL/game-macro NLL·accuracy·macroF1·Hard drop precision/recall/F1·다른 행동·per-game/confusion.20 Val은 별도 secondary다. Oracle 목표 조건 평가를 자체 실행과 구분한다.
- 새 후보만 기존30seed×최대200placements에서 실행한다. Core macro/micro·분모·paired seed·wrong_lock/noop/Hold/safety를 함께 기록한다. 목표/state/노출이 달라지므로 단순 실패 건수 감소를 같은 실패 구제율로 부르지 않는다.
- 자동 adoption gate는 없다. Loss만 개선되고 실행이 악화하면 실행 기준선을 교체하지 않는다. 여러 지표가 개선돼도 단일seed/반복 개발Val·capacity 차이·관찰 proxy 제한을 유지하고 독립 Test/제품 승격으로 해석하지 않는다.
- 출력 ignored `data/ml-experiments/human-action-gru-goal-local-context/<revision>/candidate-model.json`, `full-report.json`. 숫자JSON whitelist/shape·810계약·기존554 scaler·source/model/data lineage와 재로드를 검증한다. Canonical/production/heldOut는 false다.
- 새 Notebook 하나/이 명세·PLAN/change-log·AI계획/구조/AI/ML README만 허용한다. 기존 source/settings/output·dataset/model/report·환경·runtime/PVE/DB·수집·stage/commit은 보존한다. 별도 Python/테스트/Node 파일은 만들지 않는다.
- 4절 합성 검사 / 5절 사용자 Full(기본False·새 revision,후보1fit/30stream) / 6절 저장 읽기를 분리한다. pandas 표·Matplotlib patch 채널/학습곡선·행동별F1·core/paired 그래프를 제공한다. Hard stop은 source/data/split/model/scaler/core 변경·미래정보·비유한/경고·예산/행순서/재로드 불일치·safety·무승인 Full이다.
- 다음은 사용자 Full 해석 한 단계다. Rollback은 신규2파일과 이번 문서 변경만 대상으로 하고 원본/증거를 삭제하지 않는다.

## 구현·검증 결과 (2026-11-18)

- 기본14cell을 순차 실행해 합성4updates 학습·58,727parameters·기존 GRU 초기화 일치·patch 경계/미관측20행/평행이동·미래 행동/시간 label 독립·기존554/행순서/가중치 보존·JSON 재로드/잘못된 state/scaler/channel 거부·offline/runtime 추론 일치·작은 core/P/T 불변·출력 보호를 확인했다. 실제 Human fit/30stream은0이다.
- 실제 약90MB 저장본을 읽기 전용으로 한 번 변환했다. Train110,653/Val40 10,738/Val20 8,727행동이 모두810차원으로 생성됐고 저장 기준선 추론 지표·입력 checksum이 일치했다. Raw 재복원/정제·새 dataset/model/report 저장은 하지 않았다.
- 메모리 표시/검증 unit fixture로 report 예산/행순서/지표/계약 변조 거부와 pandas/Matplotlib4개 요약 그림을 검사했다. 가상 Full report를 저장하지 않았다. Agg 검사의 비대화형 canvas 안내는 학습 실패가 아니며 Notebook에서는 inline으로 표시한다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`: 805 pass/기존1 skip/0 fail. Syntax/nbformat·고유ID·빈 source output/count·Full 기본False·관련 상대 링크548개·공백을 확인했다. 실제 Full 성능·다중seed/독립 Test·제품 승격은 미검증이다.
