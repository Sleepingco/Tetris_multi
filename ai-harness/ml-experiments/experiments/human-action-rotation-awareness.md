# A 회전 목표·시도 표현 개선 — guard 없는 학습 비교

## 상태·권한·질문

- ID `human-action-rotation-awareness`, MODE `analyze-result`, 사용자 Full 검토 완료·개발 후보. 최초 구현은 사용자 선택에 따라 에이전트 구현·검증만 수행했으며, 이후 사용자가 Full을 실행했다. 에이전트가 학습/30-stream 평가를 다시 실행하지 않는다.
- [Notebook](../../../scripts/ml/notebooks/human_action_rotation_awareness.ipynb) 하나에 구현·합성 검사·사용자 Full·결과 읽기를 둔다. 새 `.py`/Node 파일·dependency·runtime 서비스·guard는 추가하지 않는다.
- 질문: 같은 Human label에서 A에 목표 회전 형태와 회전 **시도**를 명시하면, Hard drop 종료 선택과 실제 목표 도달이 개선되는가?
- [실패30건 분해](human-imitation-failure-decomposition.md)에서 형태 불일치26건, off-goal Hard drop30건, 고정 행동열50ms 구제0건을 관측했다. 이 결과는 가설 근거이지 모델 구조/데이터 부족의 단일 원인 증명이 아니다.

## 변경 변수와 feature 의미

- 기존 A536 →ReLU64→7에9개를 추가해 A545로 새로 학습한다. P830과 T543의 파라미터/전처리·실행 정책은 고정한다.
- 추가 순서: `goalRotationAliasMask[0..3]`, `postHoldAttemptRotationResidueOneHot[0..3]`, `aliasResidueOverlap`.
- 목표의 occupied-cell 모양을 현재 core `BLOCKS`의4회전과 대조해 alias mask를 만든다. 평행이동을 제거한 모양 비교이며 raw rotation ID를 정답으로 쓰지 않는다. Square·I·S/Z의 복수 alias를 유지한다. 블록 정의는 pinned Node에서 기존 core 파일을 읽는다.
- Residue는 마지막 Hold **시도** 뒤의 `(rotate 시도 수 - rotate_ccw 시도 수) mod4`다. 성공 여부·SRS kick·실제 현재 rotation을 복원한 값이 아니다. Hold 성공을 가정하지 않고 토큰 이력의 분할 규칙으로만 정의한다.
- Overlap은 goal alias mask의 해당 residue 값이다. **실제 방향 일치/목표 도달/Hard drop 허가**가 아니다. 겹침0인 Human Hard drop label도 삭제/교체하지 않고 모델이 학습한다.
- 미래 action·interval·winner·실제 core pose·입력 성공·Human에 미관측인 결과를 feature로 넣지 않는다. AI 실패 trace는 진단 전용이며 학습 label로 쓰지 않는다.
- 추론 때도 같은 순수 feature 함수를 사용하며 action mask·Hard drop override·planner 보조를 넣지 않는다. 학습 모델의 선택을 그대로 측정한다.

## 고정 데이터·예산

- 기존 L1/H0c view:40행 Train92게임6,510턴49,779 action rows / 개발Validation23게임1,378턴10,738rows. Manifest SHA `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`, view signature `e2e4f596d6860ef40641262d3010129dfcc5ac960af840138a52a54d3c09e2d0`.
- 같은 loader·mask·label·game split·턴별 loss weight합1을 재사용한다. Human 원본은 고정 view 복원에만 streaming하며 새 dataset/export/수집은 없다. 예약 Test33·AI label은 미사용이다.
- Baseline은 기존 저장 A536이다. Parent P/A/T model SHA `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`, L1 report SHA `42318cd2f9da51e5dc0fca74da8e3a3f1bc6ff2f58766d0aec2d912e9e262efb`.
- 후보 A만 **1fit·고정12epoch**, ReLU64/Adam/lr0.001/alpha0.0001/batch128/seed1730/BLAS1thread. 기존 A refit과 데이터/epoch/batch/optimizer/weight가 같다. Baseline 재fit·inner selection·sweep·T/P 재학습 없음.
- Scaler는 후보 Train만, 기존 weighted centered second moment를 재사용한다. 외부Validation으로 epoch/threshold를 사후 선택하지 않는다. 입력 차원 변화에 따라 초기 weight/fan-in은 달라지므로 동일 초기 weight 실험이라고 하지 않는다.
- 모든 기존 proxy·선별 편향·미관측 Hold 성공/첫 대기·action-time state 한계를 유지한다. 추가9개가 실제 pose 부재를 해결했다고 주장하지 않는다.

## 사용자 Full 한 번의 흐름

1. 고정 입력/정의/core catalog 검증 → 같은 Human view/row 복원.
2. 후보 A545의12epoch1fit → Train/Val loss·same-row frozen A536 비교.
3. 숫자 A-only artifact 저장/재로드. Parent P/T를 복제해 새 모델인 것처럼 저장하지 않는다.
4. 기존 P3 실행기에서 **A 추론 feature만 확장**하고 T에는 원래536+action7을 유지한다. 같은 seed30개×최대200 placements에서 후보만 실행한다. Baseline/참조 planner는 저장된 P3 report SHA `98fc81ffe258b54d3c8561529dbf04c036548cbae5c1ea46c3e56a97a7a756a5`를 사용하고 재실행하지 않는다.
5. 실패분해 report SHA `0f9bd7734d6587dc16c524e851d39db09f1ea08975a9dcf303c8a2691f976bd1`의30 prefix에서 Hard drop 확률/argmax 변화를 진단한다. **이것은 off-policy 진단이며 실패가 실제로 해결된 건수가 아니다.**
6. 원본 checksum·분모·경고·P/T 파라미터/시간 입력 불변을 확인하고 report를 exclusive publish한다.

두 core 정책은 같은 시작 bag이지만 보드/이력은 달라질 수 있다. T 파라미터가 고정이어도 A가 바뀌면 T 조건·간격 출력은 달라진다. 같은 goal의 인과 비교나 독립 Human Test가 아니다.

## 지표·결정

- Primary:30 stream별 평균 최초 목표 도달률·기존 A 대비 paired seed delta/분포. Episode-micro·wrong_lock/선택 목표·budget/도달불가·Hold·no-op·safety도 함께 본다. 일부 긴 생존이 다수 실패를 숨기지 않게 macro/micro를 분리한다.
- 기존 P3 screening(참조 planner 대비 macro/micro10%p·budget5%·safety0)은 그대로 보고한다. 새 후보의 자동 adopt/production 승격은 없다.
- Human Validation: game-macro/턴균형 NLL, row accuracy·class macroF1·행동별PRF·confusion, Hard drop precision/recall/F1. Proxy overlap0/1의 실제 Human Hard drop 비율·예측 비율도 표시한다.
- Train/Val loss12epoch, 실제fit/update/표본 수·경고0·finite, 새 artifact 재로드 forward1e-12를 검사한다.
- 개선 방향 신호는 macro goal reach 증가와 Human NLL/Hard drop 지표·반복/종료 tradeoff를 종합해 해석한다. 작은 차이를 통계적 우월로 부르지 않는다. 조건별 gate를 결과 후 완화하지 않는다.
- Hard stop: 입력/code mutation·누수·예상 row/game 변경·feature shape/유한값·class/weight 오류·unexpected fit warning·artifact mismatch. 학습/실행 budget 증가·새 data·guard 자동 추가 금지.

## 산출물·검증·인계

- 기본 Full=False. 합성 tiny fit/feature/adapter/core 검사는 성능 증거가 아니며 Human fit0이다. Full은6절 RUN_FULL=True와 새 revision으로 **사용자만 실행**한다.7절 결과 읽기는fit0이다.
- ignored `data/ml-experiments/human-action-rotation-awareness/<revision>/action-model.json`, `full-report.json`. 기존 출력/경로 alias/symlink를 거부한다. Source Notebook output/count는 비운다.
- Source allowlist: 새 Notebook/이 명세, `PLAN.md`, `change-log.md`, AI 계획/구조 계약·AI/ML 진입점. 기존 Notebook/model/report/dataset/runtime/하네스 공통 규칙은 수정하지 않는다. Stage/commit 없음.
- 내부 assert: 회전 alias·평행이동·CW/CCW residue·Hold 시도 경계·미래 정보 독립·오류 shape 거부·overlap0 Hard drop 허용·same-row/weight·작은 fit/재로드·old A controller parity·T base536 불변·출력 보호. `npm run verify:ml`, `bash scripts/verify.sh`, 링크/공백 검사.
- `productionIntegration=false`, `canonicalArtifact=false`, `heldOutEvidence=false`. 다음은 사용자 Full 해석이며, 좋지 않으면 같은 Validation에서 자동 sweep하지 않는다.

### 구현 검증 기록 — 2026-11-16

- 신규14cell syntax/nbformat·고유ID·빈 output/count·Full 기본False를 확인했다. 회전 alias/평행이동·CW/CCW·Hold 시도 분할·미래정보 독립·잘못된 goal 거부, 동일 label/턴 weight, 합성2epoch fit/숫자 재로드, overlap0에서도 Hard drop 선택 허용, 기존 A controller 결과 동일·P/T 불변·출력 symlink/기존 경로 거부를 통과했다.
- pandas/Matplotlib 표시 경로는 메모리 합성 표시 fixture로 canvas까지 검사했다. 성능 report를 생성하지 않았고 Human fit0·Full stream0이다. `.nvmrc`의 Node24.18.0을 core에 사용했다.
- `npm run verify:ml`: Node35/Python220 pass. `bash scripts/verify.sh`:805 pass/기존1 skip/0 fail. 원본 Notebook/model/report는 변경하지 않았다. Full용 `action-model.json`/`full-report.json`은 아직 없으며 사용자 실행 후 해석한다.

### 사용자 Full 결과 검토 — 2026-11-17 기록

- 위 “Full 산출물 없음”은 구현 당시 기록이다. 사용자 생성 report SHA `356097d493d876ea6156e5a115cfbd27871f4bd1dab7ea3da542e3e12143c010`, A artifact SHA `2dd98a0583d91b1f4a82db218db964786f9a6dc0ce931655a87e16cd6afd548e`를 검증했다. 원본/정의·분모·artifact/집계 계약이 일치한다. 실제 학습1fit·12epoch다.
- Val 턴균형 NLL0.963375→0.837668, row accuracy59.55→63.50%, macroF1 0.540182→0.605496, Hard drop precision54.11→67.29%·recall76.42→85.85%·F1 0.633574→0.754464다.
- Core stream-macro 목표 도달률76.69→88.42%, micro81.01→94.96%이며24 stream 개선/6동일/0악화다. 기존 개발 screening은 pass이나26 wrong_lock·4 noop_budget로30개 모두 최종 실패했다. 새 후보의595턴·2,861조작과 이전158턴의 경로/분모는 다르다. 독립 Human Test/완전 모방/제품 승격 근거는 아니다.
- 과거 실패30 prefix에서 overlap0인26건은 새 Hard drop 확률 평균0.26%이고 모두 다른 행동을 선택했다. Overlap1인4건은 여전히 Hard drop을 선택했다. 이 off-policy 그래프를 실제26건 구제라고 부르지 않는다.
- 다음은 [새 잔여 실패 진단](human-action-rotation-residual-diagnosis.md)이다. 새 경로의 실패30건에 한정해 위치/방향·도달성·반복을 분류하며 guard·재학습을 자동 시작하지 않는다. 사용자 실행 Notebook과 원본 report는 수정하지 않았다.
