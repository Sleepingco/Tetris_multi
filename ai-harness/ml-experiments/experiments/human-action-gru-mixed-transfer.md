# GRU-Full — 40행 전용과20+40행 혼합 학습 비교

## 상태·질문·권한

- ID `human-action-gru-mixed-transfer`, MODE `implement-smoke`, active. 사용자 요청은 직전 제안한 혼합 GRU 실험 Notebook 작성이다. 구현·작은 합성 fit/core 연결·필수 회귀까지만 수행하며 실제 Human2fit/60stream Full은 사용자 실행이다. 새 Notebook/명세와 현황 문서만 변경한다. 새 Python/Node 파일·의존성·수집·runtime·Git mutation은 없다.
- 질문: 같은 observation-aware GRU-Full과 optimizer update 예산에서, 기존20행 Human Train을 더하면 현재40행 Human 행동 예측과 자체 조작이 개선되는가? 이번에는 조작 A만 학습하고 P/T는 고정한다. 전체 P/A/T의 혼합 학습 완료라고 하지 않는다.
- 두 실제 학습 조건: `40-only`와 `mixed20-40`. 저장된 이전 GRU-Full은 참고 지표/개발 기준선이며 새40-only control과 동일 초기화/입력 비교라고 부르지 않는다. Attention/TCN/통합신경망 비교는 추가하지 않는다.

## 고정 데이터·재사용

- 입력은 `data/datasets/human-mixed-training-ready-v1/run1`, manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`. 새 materialization Notebook의 정의 SHA `f45da2f4db0e240e0f7613c769fee69ec939ac8a00a69312dc35849989ebda0a`와 reader를 재사용한다. Raw903MB scan·과거 정제/턴 연결·dataset 생성은 호출하지 않는다.
- A 적격 Train:40행92게임6,510턴49,779rows,20행246게임7,565턴60,874rows. 혼합338게임14,075턴110,653rows. Primary40 Validation23게임1,378턴10,738rows, secondary20 Validation31게임1,018턴8,727rows. 같은 게임은 모든 조건/과제에서 같은 split이다. 예약Test33·AI payload는0이다.
- 기존 GRU Notebook 정의 SHA `a8611727c297a93f1617d630278f855a8c64c31f9ac4afb8655b7d6da7d434c8`의 encoder/packing·수치 추론·core/도달성·P/T·집계 함수를 재사용한다. 기존 Full report SHA `2e732479aae918dea1cddd379ea3aa0903286c34b6b7b112e92bdaf12a04d00a`, A SHA `0765957a488428756c3848a1f0a343d2e01cc07ffc4e30dbecd085e07ede17e4`는 보존한다. P/T bundle SHA `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`다.
- Human goal은 원래 selectedPlacement/Hold label이며 oracle 조건 다음행동 평가다. Prefix는 해당 index 이전 입력/간격만 제공한다. 실제 pose/입력성공·Hold 성공·공격 의도는 만들지 않는다.20행의 상단0은 placeholder이며 buffer/rules/stage unknown을 입력에서 구분한다.

## 입력·모델·전처리

- Sequence는 기존11차원(PAD/BOS/7actions+log interval+known mask),현재 턴 전체 prefix다. 빈 prefix=BOS,첫 간격null·실제0ms 구분,packing으로 padding 무시, row/게임 간 hidden 공유 없음.
- Context는 기존A545 뒤에 nativeRows20/40 one-hot2,bufferStatus unknown/not_applicable/observed3,ruleset unknown/legacy20-v1/buffer20-v1 3,legacy_stage_unknown1을 붙인554차원이다. 예측 결과/성공·winner·미래 행동을 metadata로 넣지 않는다. 두 조건 모두 이 같은 입력을 사용한다.
- GRU(11→32,1layer,unidirectional,dropout0)의 마지막hidden32+context554 → Linear586→64 ReLU→64→7. 두 조건42,343parameters,같은 초기 state SHA/seed1730다. 기존545 모델은41,767parameters라 참고 baseline과 새 control은 수치 parity를 요구하지 않는다.
- 각 조건의 Train으로만 턴균형 sample-weight StandardScaler를 fit한다. Validation은 fit하지 않는다. 전처리도 학습 cohort 확장의 일부이므로 scaler가 두 조건에서 달라지는 것은 정상이다. 각 턴의 전체 action weight합1, bias 제외 L2/Adam/gradient clip은 기존 설정을 유지한다.
- 입력 feature는 모델 독립 저장본에서 한 번 변환한다. 턴별 기존 encoder를 재사용하고 metric은 feature 대형 stack 없이 같은 가중 집계/기존 sklearn PRF를 사용한다. 수치 배열은 float32이며 source/label metadata를 dense feature와 분리한다.

## 예산·추론·평가

- 각 조건 **4,668 optimizer updates**,batch128,Adam lr0.001/betas0.9,0.999/eps1e-8,alpha0.0001,gradient norm clip1.0. Loss는 기존 batch weighted CE + alpha×matrix L2/(2×batch weight합)다. 각 dataset을 seed1730+pass로 섞어 순회하며 budget에 도달하면 종료한다. 같은 seed가 서로 다른 데이터의 같은 행순서를 뜻하지는 않는다.
- 389updates마다12번 Train-own/공통Train40/Val40 NLL을 기록한다. 40-only는12epoch 상당이고 혼합은 약5.4순회다. 같은 epoch·같은 walltime/sequence token 노출이라고 주장하지 않는다. 실제 sample/token/pass 수를 기록한다. Val/secondary/core 결과로 epoch·threshold를 선택하지 않고 마지막 budget weight만 저장한다.
- CPU1thread/float32/PyTorch2.15.0/deterministic algorithms를 기존과 동일하게 유지한다. GPU/AMP/worker/compile·추가 seed sweep·자동조기종료는 없다. 새로운 seed 결정성/독립 Test/freeze는 이번 증거가 아니다.
- Primary Human은 동일40행Validation의 turn-balanced/game-macro NLL·accuracy/macroF1/행동별PRF다.20행Validation은 별도 secondary로 보고 섞어 평균만 제시하지 않는다. Train/Val 분리·Scaler fit game 집합과 source SHA를 기록한다.
- Core는 기존 P/T·도달성필터/controller·clock/budget/argmax를 고정한 현재40행30seed×최대200 placements를 각 모델에서 실행한다. Runtime metadata는 현재core40/observed/buffer20-v1이며 legacy unknown-stage를 주입하지 않는다. T는 기존raw536+action7입력을 유지한다. mask/Hard drop override/BFS 조작/heuristic fallback은 없다.
- Core primary는 stream-macro selection-opportunity rate, micro·선택/빈 중단 분모·paired seed·wrong_lock/noop/Hold·safety를 함께 보고한다. 모델별 state/목표/노출 분모가 달라질 수 있다. 저장 이전 GRU는 재학습/재실행하지 않는다.
- 자동 adopt/pass threshold를 사후 만들지 않는다. 같은40 검증에서 데이터 확장 효용을 판단하며,실행 악화/희소행동 tradeoff·legacy stage/규칙 불확실성·반복 개발Validation/단일seed를 함께 해석한다.

## 산출물·실행·허용 변경

- 새 `scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb`와 이 명세, PLAN/change-log·AI 계획/구조·AI/ML README만 허용한다. 기존 materializer/학습Notebook·dataset·model·report·환경은 보존한다.
- Full 출력 ignored `data/ml-experiments/human-action-gru-mixed-transfer/<revision>/40-only-model.json`, `mixed20-40-model.json`, `full-report.json`. 숫자JSON state key/shape·finite·554 scaler·feature contract/source lineage를 검증하고 재로드forward tolerance1e-6을 확인한다. Pickle/optimizer 재개 checkpoint는 없다.
- 기본Full=False,4절합성검사/5절사용자Full/6절읽기 분리,새revision·기존출력/symlink거부. Source output/count는 비워둔다. Reader는 저장report/artifact만 검증하고 fit/core를 실행하지 않는다.
- 합성:20/40metadata·미래label독립·기존545/turnweight/행동 순서·Train-only scaler·고정update/초기화·padding/배치순서·metric parity·JSONroundtrip/오류·T/P불변·작은core·출력보호·그래프. 실제Human fit/60stream은 수행하지 않는다.
- 필수 syntax/nbformat·고유ID·Full차단·source깨끗함·내부assert·`npm run verify:ml`·`bash scripts/verify.sh`·링크/공백·scope/기존checksum. Hard stop은source/dataset/split변경·future정보·비유한/경고·잘못된budget/shape/scaler·재로드불일치·safety/입력변형·미승인Full이다.
- 다음은 사용자Full 결과 해석 한 단계이며 추가fit/통합/PVE/수집/Git변경은 자동 시작하지 않는다. Rollback은 신규2파일과이번현황문서만 대상으로 하고 기존data/artifact는 삭제하지 않는다.

## 구현·내부 검사 결과 (2026-11-18)

- 기본 설정의 15cell을 순서대로 실행했다. 합성 표본에서 두 조건을 각각4updates 학습하고, 작은 core 연결·기존 metric parity·artifact 재로드/오류 거부·출력 보호를 통과했다. 실제 Human 데이터 학습과 Full core60stream은 실행하지 않았다.
- 메모리 fixture로 pandas 표와 Matplotlib4개 그림을 별도 확인했다. 가상 Full report를 파일로 게시하지 않았다. Source Notebook의 output/count는 비워 두었다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`: 805 pass/기존1 skip/0 fail. Syntax/nbformat·고유ID·기본 Full 차단·관련 상대 링크516개·공백·고정 입력 checksum을 확인했다. 시작 시점 대비 신규2파일과 현황 문서6개만 변경됐고 기존 사용자 파일은 보존됐다.
- 다음은 사용자 Full 실행이다. 결과를 보기 전에는 혼합 데이터가 성능을 개선했다고 결론 내리지 않는다.
