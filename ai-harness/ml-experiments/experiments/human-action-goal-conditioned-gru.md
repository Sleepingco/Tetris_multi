# 혼합 GRU — 목표 조건 초기 상태 비교

## 상태·질문·권한

- ID `human-action-goal-conditioned-gru`, MODE `implement-smoke`, active. 사용자 요청은 다음 실험 준비다. 에이전트는 구현·합성 검사·읽기 전용 사전검사·회귀까지 수행하고 실제 Human Full은 사용자 실행으로 남긴다.
- 질문: 목표를 마지막 head에서만 결합하는 대신 GRU 초기 hidden에도 전달하면, 같은 데이터/예산에서 조작 예측과 자체 실행이 개선되는가? 후보1개만 비교하며 새 feature/label·patch·CNN·추가 수집은 없다.
- 저장9,336 baseline을 재사용하고 후보만 같은 초기 seed에서 처음부터9,336updates 학습한다. 추가 goal 초기화 층은544parameters이므로 구조/용량 차이를 완전히 분리한 인과 비교는 아니다. 제품/기준선은 자동 교체하지 않는다.

## 근거·입력·재사용

- 기준선 `data/ml-experiments/human-action-gru-mixed-budget/run1/full-report.json` SHA `4c23bb50317285edf577dc9573165ce7f772f6baec89711329e4c01fb165cc7c`, model SHA `47399b5ceeb968ca3db101fa4d19916d22cd98e90624bdb0fb855729f9bbbe4a`. 기존554 GRU가 개발 기준선이다.
- Patch Full SHA `bea3cb368ca47778e0569fe566c2c27d0c2ae19877bb91e5ef7656639c34f1db`는 Val NLL0.7423→0.7427·macroF1 0.6350→0.6131·Hold F1 0.4151→0.3032·core macro92.31→91.16%다. Patch는 실행 후보로 권장하지 않고 기존554를 유지한다. Wrong lock23→17이지만 noop 종료7→13의 tradeoff를 기록한다. 단일seed 결과로 patch 일반적 무효를 주장하지 않는다.
- 부모 `human_action_gru_mixed_budget.ipynb` 정의 SHA `200e91e2d89a09ba13ebf27292ad4cdb3d849618228688418cb45784ffad85dd`의 reader·원래 encoder·scaler·packing·metric·fitter·runtime adapter·core를 재사용한다. 부모/patch Notebook의 Full/내부 학습 셀은 실행하지 않는다.
- Dataset `data/datasets/human-mixed-training-ready-v1/run1`, manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`. Train338게임/14,075턴/110,653행동, primary40 Val23게임/1,378턴/10,738행동, secondary20 Val31게임/1,018턴/8,727행동이다. 원래 split·Test33/보류/AI 제외 경계를 유지한다. 저장본만 읽고 raw scan/재정제/새 dataset은 없다.
- 같은 scaled554 입력·과거sequence11·turn weight와 Train-only mean/scale을 재사용한다. Scaler fit0이다. Human goal은 조작 평가의 oracle 조건이며 runtime에서는 고정 P가 선택한 goal이다. 실제 pose/입력 성공·Hard drop projection·미래 행동/시간·winner는 추가하지 않는다. Legacy20 buffer/ruleset/unknown-stage 제한은 그대로다.

## 구조·학습·추론 계약

- 입력554의 `[422:438]`은 기존 action encoder의 goal16: piece one-hot7, 정렬된4cell의 row/39·col/9 8개, useHold1이다. 이 slice는 새로운 정답이 아니라 이미 사용 중인 조건 정보다. 원래 scaler가 적용된 값을 그대로 쓴다.
- `h0 = tanh(Linear16→32(scaledGoal)).unsqueeze(0)`로 각 prefix의 GRU 초기 hidden을 만든다. Sequence11→GRU32·마지막 hidden과context554 concat586→head64→7은 유지한다. Row/턴/게임 간 hidden을 이어받지 않는다. 전체 prefix마다 해당 goal로 새 h0를 만든다.
- 기존 GRU/head를 먼저 초기화한 뒤 goal_init 층을 추가하고 weight/bias를0으로 만든다. 공통 초기 weight와 첫 forward는 baseline과 일치하지만 학습 뒤 h0가 달라지므로 중간 loss parity는 요구하지 않는다. Parameter42,343→42,887(+544)다. Warm-start/optimizer resume는 아니다.
- 기존 fitter를 별도 namespace에 재바인딩하며 loop를 복제하지 않는다. Seed1730·CPU1thread/float32·batch128·Adam lr0.001/betas0.9,0.999/eps1e-8·alpha0.0001·clip1.0·9,336updates/eval389·마지막 weight 평가를 고정한다. 기존 baseline과 sample/token/행순서 노출을 정확히 대조한다. Val 최저 epoch 사후 선택·자동 early stopping/sweep은 없다.
- 같은554 numerical runtime adapter를 재사용한다. 저장 artifact는 별도 experiment/modelType·conditioning 계약·goal_init weight/bias shape를 검증한다. 숫자JSON·유한/양수 scaler·state whitelist·source/data/model lineage·재로드 forward를 검증하고 canonical/production은 false다.

## 평가·출력·결정

- 같은40 Val의 turn-balanced/game-macro NLL·accuracy/macroF1·Hard drop/Hold 및 전체 행동별PRF·confusion/per-game이 Human 평가다.20 Val은 별도 secondary로 보고 oracle 지표와 자체 실행을 섞지 않는다.
- 후보만 기존30seed×최대200placements에서 실행한다. P/T·도달성 필터/controller·시간·argmax는 고정한다. Core stream-macro/micro·실제 분모·paired seed·wrong_lock/noop/Hold/safety를 함께 보고, 평균이나 고정 실패 건수만으로 선택하지 않는다. State/goal/노출이 바뀌므로 같은 실패의 구제율이 아니다.
- 자동 adoption gate는 없다. Hold 등 행동이 악화하거나 실행이 악화하면 loss만으로 승격하지 않는다. 개선돼도 단일seed·반복 개발Val·모듈/용량 차이·실제pose 미관측 한계와 독립Test/제품 미검증을 유지한다.
- Full 출력은 ignored `data/ml-experiments/human-action-goal-conditioned-gru/<revision>/candidate-model.json`, `full-report.json`이다. 기존 baseline/model/report·dataset/settings/output은 덮어쓰지 않는다. 가상/추가 verify 결과는 게시하지 않는다.
- Source allowlist는 새 Notebook `scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb`, 이 명세, PLAN/change-log·AI 계획/구조/AI/ML README다. 별도 Python/테스트/Node 실행 파일·dependency·runtime/PVE/DB·수집·stage/commit은 없다.
- 4절 합성 검사 / 5절 사용자 Full(기본False·새 revision,후보1fit/30stream) / 6절 저장 읽기를 분리한다. Pandas 표·Matplotlib loss/행동/core/paired 그래프를 제공한다. Hard stop은 source/data/split/scaler/core 변경·비유한/경고·slice/예산/행순서/재로드 불일치·safety·무승인 Full이다.
- 다음은 사용자 Full 해석 한 단계다. Rollback은 신규2파일과 이번 현황 문서만 대상으로 하고 원본/증거는 삭제하지 않는다.

## 구현 검증 기록 (2026-11-18)

- 14개 cell의 nbformat/구문·고유 ID·빈 output/count·Full/저장 읽기 기본False를 확인했다. 기존 encoder의 goal slice, 공통 초기 weight/첫 예측 일치, 새 층 gradient·합성4updates, packing/배치 순서, 미래 label 독립, artifact shape/재로드/오류, 기존 runtime adapter와 추론 일치, 작은 합성 core/P/T 및 출력 보호를 검사했다.
- 실제 저장본 Train110,653/Val40 10,738/Val20 8,727행의554차원 입력과 frozen baseline 추론 대조가 통과했다. 원본 raw scan·scaler fit·실제 Human model fit·Full30stream은0이다. 표시/오류 검사에는 저장 기준선을 복사한 메모리 fixture만 사용했으며 후보 성능으로 해석하거나 가짜 report/model로 게시하지 않았다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`:805 pass/기존1 skip/0 fail. 변경 Markdown 상대 링크560개·fence·`git diff --check` 통과.
- 이번 변경은 신규 Notebook/명세2개와 현황 문서6개뿐이며, 기존 dirty/untracked 파일의 내용과 Notebook 실행 설정/output을 보존했다. Dataset/model/report checksum 불변, 신규 Full 산출물 없음, stage/commit 없음이다.
