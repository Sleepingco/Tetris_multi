# 혼합 GRU-Full — 학습 예산 4,668 / 9,336 비교

## 상태·질문·권한

- ID `human-action-gru-mixed-budget`, MODE `implement-smoke`, active. 사용자는 검증용 Notebook 작성을 요청했다. 에이전트는 구현·합성 검사·회귀만 수행하고 실제 Human Full은 사용자가 실행한다.
- 질문 하나: 혼합 Train338게임을 같은 GRU로 더 학습하면, Validation loss 개선이 실제 목표 조작 개선으로 이어지는가? 변경 변수는 optimizer update 수뿐이다.
- 저장 혼합4,668 기준선을 그대로 사용하고 새 후보만 같은 초기 weight에서9,336updates 학습한다. Optimizer state가 없으므로 저장 weight에서 이어 학습하지 않는다. 40-only 재학습·다른 구조·seed/LR sweep·추가 수집은 없다.

## 고정 입력과 재사용

- [부모 Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb)의 정의 SHA `67b9458dee72184666ff5c98780e2cca516b16074ae8aa21138d2e0e09372d61`를 고정한다. 그 reader/encoder/GRU/fixed-update fitter/metric/runtime/core를 재사용하며 부모 source는 수정하지 않는다.
- 저장 기준선 `data/ml-experiments/human-action-gru-mixed-transfer/run1/full-report.json`, SHA `8bf3f97f5732241c555bd8abfe796208aeb042e3fb1c164a2fa98bd92053d13c`. 혼합 model SHA `74e8eca373478db0ec2be107aece4149077e237e29efdfbd1095cacb6882e3ce`다.
- Dataset `data/datasets/human-mixed-training-ready-v1/run1`, manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`. Human 혼합 Train338게임/14,075턴/110,653행동, primary40 Val23게임/1,378턴/10,738행동, secondary20 Val31게임/1,018턴/8,727행동이다. 예약Test33·AI·보류 자료를 추가하지 않는다. Raw 재scan/턴 재복원/새 정제본 생성은 없다.
- 기존 혼합 Train-only scaler를 그대로 재사용하며 Full scaler fit0이다. 시작 전에 기준선 추론 지표를 같은 저장본에서 대조하고 Train/Val gameId·Scaler fit 집합·출력 SHA를 확인한다.
- Native20의 상단 padding과 buffer/ruleset/unknown-stage를 실제40 관측으로 바꾸지 않는다. Human 배치/Hold goal은 다음 행동 평가의 oracle 조건이고, runtime에서는 고정 P goal을 쓴다. 현재 pose/입력 성공·Hold 의도·미래 label을 만들지 않는다.

## 모델·학습 예산

- 부모와 같은 context554, 과거 sequence11 → GRU32 → concat586 → head64 →7 actions,42,343parameters. P/T·도달성 필터·controller·argmax·시간/budget은 고정한다. 조작 A만 학습한다.
- Seed1730, CPU1thread/float32, batch128, Adam lr0.001/betas0.9,0.999/eps1e-8, alpha0.0001, gradient clip1.0을 유지한다. 부모 fitter에 updates9,336/evaluate_every389만 전달한다. GPU/AMP·optimizer resume·LR 변경은 없다.
- 같은 초기화·순회 순서에서 새 학습의 첫4,668updates history가 저장 기준선과 tolerance1e-6으로 맞아야 한다. 마지막9,336weight만 평가하며 Val 최저 epoch 사후 선택/자동 early stopping은 없다. 약10.8회 순회이며12epoch라고 부르지 않는다. Sample/token/순회 노출을 기록한다.
- 실제 Full은 새 A1fit/9,336updates + 기존30seed×최대200placements다. 기준선 fit/core를 반복하지 않는다. 개별 seed state/목표/분모가 달라질 수 있으며 승률/생존 비교가 아니다.

## 평가·진단·결정

- 같은40 Val의 turn-balanced/game-macro NLL, row accuracy, macroF1, 행동별PRF·confusion·per-game을 primary Human으로 쓴다.20행 Val은 별도 secondary다. Train-own/Train40/Val40 NLL은 같은 update 축으로 표시한다.
- Core primary는 stream-macro selection-opportunity rate다. Micro/목표 수/빈 후보/paired seed·wrong_lock/noop/Hold·safety도 기록한다. 평균 향상이 일부 조기 실패를 숨기는지 확인한다.
- 새 후보 rollout의 마지막 제안 입력을 메모리에서 포착하고 같은 raw/view/goal/prefix에 저장 기준선과 후보를 각각 추론한다. 실제 마지막 dispatch와 정렬된 경우에만 행동/확률·Hard drop 차이를 저장한다. 새 분포의 terminal 상태 진단이며 원래 기준선 실패 전체나 대체 행동의 구제율을 뜻하지 않는다. Human 정답/실제 pose를 모델에 넣거나 행동을 보정하지 않는다.
- 사전 정량 adoption gate는 없다. Loss만 개선되고 실제 실행이 악화하면 실행 모델 교체를 권장하지 않는다. 양쪽 개선도 단일seed·반복 개발Val·개발core 근거이며 독립 Test/제품 승격이 아니다.
- Hard stop: source/data/환경/core/scaler 변경·game leakage·비유한/경고·예산/초기화/첫구간 재현 불일치·artifact 재로드 불일치·safety·원본 변경·무승인 Full.

## 산출물·허용 변경·실행

- 새 [Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_budget.ipynb) 하나와 이 명세, `PLAN.md`, `change-log.md`, AI계획 및 AI/ML README만 변경한다. 기존 Notebook/output/model/report·환경·runtime/PVE/DB·수집·Git stage/commit은 건드리지 않는다. 별도 Python/테스트 파일·dependency는 추가하지 않는다.
- Full 출력은 ignored `data/ml-experiments/human-action-gru-mixed-budget/<revision>/candidate-model.json`, `full-report.json` 두 파일이다. 기존 부모 숫자JSON 모델을 새 provenance wrapper 안에 저장하며 source/예산/기준선 lineage를 함께 검증한다. Canonical/production/heldOut는 false다.
- 기본 모두 실행은 작은 합성 검사만 한다.4절 내부 검사 / 5절 사용자 Full(`RUN_FULL=False`,새 revision) / 6절 저장 읽기를 분리한다. Report reader는 학습/core0이며 기존 출력·symlink·경로 alias는 거부한다. 실행 후 pandas 표·Matplotlib4개 그림으로 읽는다.
- 내부 검사는 같은 초기화/2→4updates prefix history·데이터/모델 불변·saved scaler·숫자JSON 재로드/오류·terminal 입력 비교의 정책 비개입·출력 보호를 확인한다. 실제 Human 학습은 하지 않는다. ML/제품 회귀·syntax/nbformat/ID/빈 source output/Full 차단·링크·공백·변경 scope를 확인한다.
- 다음은 사용자 Full 결과 해석 한 단계다. Rollback은 신규2파일과 이번 현황 문서 변경만 대상으로 하며 기존 자료를 삭제하지 않는다.

## 구현·검증 결과 (2026-11-18)

- 기본14cell을 순서대로 실행해 합성2/4updates 첫 구간 일치, JSON 재로드·잘못된 예산/scaler/state 거부, 기록기 비개입/예외 후 callback 복구, 출력 충돌/alias 보호를 확인했다. 실제 Human 저장본 로딩/학습·Full30stream은0이다. 저장 기준선의 report/model은 읽기 전용으로 검증했다.
- 별도 메모리 unit fixture에서 Full report 계약·집계/예산/metric 변조 거부와 pandas/Matplotlib4개 그림을 검사했다. 가상 Full report/model은 파일로 저장하지 않았다. Source output/count는 비어 있고 Full/READ_SAVED는 기본False다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`: 805 pass/기존1 skip/0 fail. 기존 Socket.IO classic script 안내와 sandbox의 Matplotlib 임시 cache 안내는 유지되며 테스트 실패가 아니다.
- Syntax/nbformat·고유ID·설치된 python3 kernelspec·관련 상대 링크509개·공백·고정 입력 SHA를 확인했다. 시작 시점 대비 신규2파일과 현황 문서5개만 변경됐으며 기존 사용자 파일은 보존됐다. Full 성능·다중seed 재학습·독립 Test·제품 승격은 미검증이다.

### 저장 기준선 비교 오탐 보완 (2026-11-18)

- 실제 학습 전 기준선 추론을 재현했으며 지표 JSON bytes는 저장 report와 완전히 동일했다.730개 per-game gameId의 NumPy 문자열/일반 문자열 타입 차이만 기존 `close_values()`의 strict type 검사에 걸렸다.
- 문자열은 문자열 여부와 실제 값을 비교하도록 수정했다. 정수/bool 경계와 숫자 tolerance1e-6은 유지하며 ID 내용 변경·문자/숫자 혼동·허용오차 밖 수치는 계속 거부한다. 내부 회귀 assert와 실제 저장본 preflight(Train110,653/Val40 10,738/Val20 8,727행동)가 통과했다. 원본/model/report SHA는 동일하며 Human fit/Full30stream은0이다.
- 사용자의 RUN_FULL=True와 기존 출력은 보존한다. 커널에 남은 옛 함수가 실행되지 않도록 수정된 파일을 다시 불러오고 커널 재시작 후 셀을 순서대로 실행한다. 이번 오류는 output 생성 이전이므로 실제 출력 경로 존재 여부를 확인한 뒤 같은 revision을 재사용할 수 있다. 기존 파일이 있으면 삭제하지 말고 새 revision을 쓴다.
- 수정 후 ML Node35/Python220 및 필수verify805 pass/기존1 skip/0 fail을 통과했다. 실제 run1 출력 디렉터리는 생성되지 않았음을 확인했다. 재학습·파일 삭제·commit은 하지 않았다.
