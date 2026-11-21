# L1 — Hold·배치·조작·시간 연결 학습

## 상태와 실행 범위

- Experiment ID: `human-imitation-connected-learning`; Lifecycle: closed; Plan stage: L1(P1/P2).
- 최신 MODE: `analyze-result` 완료. 아래 구현 검증/Full 안내는 당시 계약이며 사용자 Full 결과를 위 현재 결정과 아래 결과 절에 보존한다. 추가 재학습 승인은 아니다.
- Evidence: proxy snapshot ranking / oracle one-step / predicted-goal sensitivity. Closed-loop·제품 증거 아님.
- Source: [Notebook](../../../scripts/ml/notebooks/human_imitation_connected_learning.ipynb). 별도 Python 구현/테스트 파일·새 dependency 없음.
- Program decision: 사용자 Full 해석 완료. 부분 모델을 개발 기준선으로 보존하며 자동 제품 승격 없음. 다음은 [P3 core 실행](human-imitation-core-rollout.md)이다.

## 사용자 Full 결과 해석 (2026-11-16)

- Report SHA `42318cd2f9da51e5dc0fca74da8e3a3f1bc6ff2f58766d0aec2d912e9e262efb`, model SHA `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`. Schema·model lineage·입력/정의/core checksum과 per-game 집계를 읽기 전용 검증했다.
- 5fits·경고0·누수0, Train6,510/Val1,378턴의 P 정답 coverage100%, A/T turn 제외0이다. A12/T10epoch는 Train 내부 monitor 선택이다.
- P Val game-macro Top1 0.403701/MRR0.561091, Hold precision0.25/recall0.102041. Hold147턴 중 공동 정답12턴이다.
- A Val row accuracy0.595455/macroF1 0.540182, 직전행동 기준선0.461352/0.279920보다 높고23게임 모두 NLL 개선이다. Hard drop precision0.5411·회전 F1 약0.31로 실행 위험 후보가 있다.
- T Val game-macro CRPS는 teacher action61.231ms(빈도기준67.517ms), A 예측 action67.051ms다. Oracle 개선이 연결 후 대부분 줄며 실제 조작을 적용한 결과는 아직 아니다.
- 개발 기준선으로 보존하고 다음은 고정 모델 자체 core 실행이다. 데이터 부족/과적합/설계 오류 한 가지로 원인을 확정하거나 추가 Hold-only 감사를 자동 시작하지 않는다. `wholePolicyEvidence=false`, `productionIntegration=false`를 유지한다.

## 질문과 필요한 연결 변경

H0c의 제한 proxy에서 Hold·배치 P와 목표 조건 행동 A·행동 조건 시간 T를 각각 학습하고, 동일 split·artifact 묶음으로 연결했을 때 어느 부분이 병목인지 확인할 수 있는가?

- P/A/T 파라미터·optimizer는 독립이다. 공유 encoder·합산 loss·multitask gradient는 없다.
- P 내부 후보 scorer만 공유한다. 기존 이진 scorer를 listwise라고 이름만 바꾸지 않고 후보 집합 softmax/NLL을 구현한다.
- A 비교: 같은 Train-only 행동 빈도, 직전 행동 조건 빈도. T 비교: 같은 Train-only 시간 support 빈도. 이 기준선은 집계이며 추가 신경망 fit은 없다.
- 과거 mixed 모델45.16%와 cohort/입력/loss가 달라 동일 조건 비교라고 하지 않는다.
- Hold-only 감사·대형 sweep·재수집·증강·DB·새 dataset·runtime/controller·사이트 연결은 하지 않는다.

## 재사용과 데이터 경계

- [H0c Notebook](../../../scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb)의 고정 loader·Human 참조 연결·view·report 검증을 source SHA로 재사용한다. 과거 Full/설정 셀은 실행하지 않는다.
- [공통 transfer](../../../scripts/ml/notebooks/human_common_placement_transfer.ipynb)의 Node 선택·core bridge 호출/응답 검증·cell key, [goal prefix](../../../scripts/ml/notebooks/human_goal_conditioned_prefix.ipynb)의 시간 support·CRPS를 지정 함수 fingerprint로 재사용한다.
- 실제 후보는 기존 placement core, Hold 교체 조각 스폰은 기존 `getSpawnedPiece()`가 결정한다. Python에서 충돌/스폰 규칙을 구현하지 않는다. 출력은 정적 지지 후보이며 BFS/중력 아래 도달 보장은 아니다.
- Dataset: `human-common-placement-action-v1-1110-20261113-full`; manifest SHA `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- H0c report SHA `921f3e384d88d8d8ace73c8886eec379c330b1c660b1d7f32f171406d53fa76a`; view signature `e2e4f596d6860ef40641262d3010129dfcc5ac960af840138a52a54d3c09e2d0`.
- Train92게임6,510턴 / 개발Validation23게임1,378턴. Train 고정 hash seed `human-connected-inner-v1`로 monitor18/fit74를 정한다. 적격 row 부재 시 재분할하지 않고 중단/분모를 보고한다.
- 예약 Test33 payload는 읽지 않는다. Raw 전체는 streaming bytes/checksum으로 통과시키고 이미 승인된 Human 참조만 JSON 분석한다. PVE Human/PVP 양쪽 Human이며 승패·AI label은 사용하지 않는다.
- 현재40행 `buffer20-v1`, 관찰은 직전 post-line-clear board·queue·held로 만든 **턴 시작 proxy**다. 실제 action-time board/pose·공격·Hold availability/성공은 미관측이다. H0c의 `trainingAuthorized=false` 역사적 report는 변경하지 않는다. L1은 그 한계를 표시한 별도 제한 학습 구현이다.
- 미래 endpoint 일치로 표본을 선별한 편향이 있다. 이 미래 값을 feature로 쓰지는 않는다. Label은 턴 중 Hold 시도 여부와 최종 Human placement이며 즉시 Hold/최적 전략/성공 label이 아니다.

## 모델·feature·fit 예산

| 구성 | 입력 → hidden → 출력 | loss / 선택 | 예산 |
| --- | --- | --- | --- |
| P | 830 →64→1 후보 점수 | 지원 후보 집합 softmax/NLL, 턴 weight1 | Adam, 고정4epoch,1fit |
| A | 536 →64→7 | next-action weighted NLL, inner NLL 선택 | inner+refit 2fit |
| T | 543 →64→K(K≤16) | support class weighted NLL, inner CRPS/Train support range 선택 | inner+refit 2fit |

- P 후보 `(useHold, placedPiece, occupiedCells)`. Hold 분기 안의 alias만 제거하며 다른 분기는 합치지 않는다. Human 정답이 없는 후보 집합은 정답 주입 없이 미지원으로 남긴다. P 학습은 정답 존재·후보2개 이상만, 평가는 정답 존재 singleton도 별도 집계한다.
- P feature: board400/current7/held8(빈 슬롯 포함)/Next7/useHold1/placed7/candidate400. Sparse scaler `with_mean=False`, 학습 적격 턴마다 candidate scaler weight합1, x/scale이다.
- A: 같은 proxy422 + 목표piece7/정렬cell(row÷39,col÷9)8/useHold1 + attempt phase3 + 최근8token72/count7/관측간격log8/mask8 =536. Token은 PAD/BOS/행동7종이다.
- Phase: no_hold/pre_attempt/post_attempt. 이미 관측한 prefix의 Hold **시도**로 계산하며 성공 상태라고 부르지 않는다. 최종 목표는 명시적 oracle 조건이지 현재 action-time 보드가 아니다.
- T는 A536에 지금 제안하는 action one-hot7을 붙인다. 첫 대기는 null로 제외하고0ms는 보존한다. 전체 시도열 중 sequence gap이 있는 턴은 A/T에서 제외하고 이유를 집계한다.
- A는 턴별 전체 row weight합1, T는 해당 턴 유효 interval row weight합1이다. Scaler도 같은 Train-only weight를 사용한다. Inner 전처리/support는 fit74만, refit은 Train92만 사용한다.
- T support는0ms atom + 양수 Train 시간 최대15개 nearest quantile, nearest-support class NLL을 학습한다. CRPS는 반올림 전 원래 ms 정답으로 계산한다. Support가 퇴화하면 중단한다.
- P batch32턴, A/T batch128row, learning rate0.001, alpha0.0001, hidden64, seeds P1729/A1730/T1731, BLAS1thread.
- A/T 최대30epoch·patience3·min_delta0.0001. T monitor는 normalized CRPS이므로 단위는 무차원이다. 고른 epoch만 전체 Train에서 새 refit한다. 외부Validation으로 epoch를 고르지 않는다.
- Full1회 최대5fits, 추가 baseline 신경망·동일 Full2회 자동 실행 없음. Inner history와 refit Train/Val history를 보존한다. 고정 예산은 수렴 판정이 아니다.

## 평가·해석·중단

- P: 지원/미지원/empty/singleton 분모, game-macro와 micro NLL·Top1/3/MRR, Hold confusion·precision/recall, Hold/no-Hold별 순위.
- A: oracle Human 목표+Human prefix의 턴 균형 NLL·row accuracy·macroF1·행동별PRF·혼동행렬·game별NLL. Hard drop/Hold support를 함께 표시한다.
- T: Human action teacher forcing과 A 예측 action 조건 진단을 분리해 턴 균형/game-macro CRPS(ms), median MAE,0ms Brier/확률, support 질량을 보인다. 후자는 다른 조작을 실제 실행한 결과가 아니다.
- 연결: P 예측 목표가 있는 row의 목표 일치/불일치·A 분포 TV·argmax 변화. **목표 불일치 row의 Human action을 새 목표의 정답으로 채점하지 않는다.** 목표 일치 부분집합에만 점수를 보이며 선택 편향을 명시한다. Human prefix는 여전히 주어진다.
- 총 loss 하나로 병목을 확정하지 않는다. 판단은 결과 해석 후이며 사후 pass threshold를 만들지 않는다. 좋은 oracle 점수도 Human다운 자율 플레이/강함의 증거가 아니다.
- Hard stop: 누수·source/code mutation·non-finite·schema/shape/weight 위반·예상하지 않은 fit warning·지원 데이터 없음·예산 위반. 자동 예산 증가·데이터 추가·목표 주입·fallback label 없음.

## 출력 보호·artifact·사용자 실행

- 기본 모두 실행: Full=False, 합성 내부 검사만. 합성 fit은 파이프라인 점검이며 Human 자료에 편입하지 않는다. 별도 Human smoke 성능 report는 없다.
- Notebook7절 `RUN_FULL=True`, `REVISION="run1"`로 사용자 Full1회 실행. 같은 revision 폴더가 있으면 학습 전에 거부한다. 결과 읽기는8절 `READ_SAVED=True`이며 fit0이다.
- 저장: ignored `data/ml-experiments/human-imitation-connected-learning/<revision>/models.json`, `full-report.json`. 실행본은 사용자가 같은 폴더 `executed-full.ipynb`에 다른 이름으로 저장한다.
- Revision은 문자·숫자·대시·밑줄만 허용. 경로/부모 symlink·기존 폴더를 거부하고 파일은 기존 exclusive publish로 보호한다. 실패 폴더도 자동 삭제하지 않는다.
- 숫자 JSON bundle은 feature/token/class 순서·P/A/T weight/bias/mean/scale·시간 support·ruleset/proxy·입력/core/source provenance를 담는다. pickle/joblib를 쓰지 않는다.
- fit 직후 sklearn↔숫자 forward, JSON 왕복·disk 재로드를 검사한다. 개발 artifact이며 `canonicalArtifact=false`, `productionIntegration=false`, `heldOutEvidence=false`다.
- Report에는 source/data/core checksum·분모·제외·fit 수·epoch·경고·Train/Val metric과 내부 선택 history를 기록한다. 사용자 절대 경로·raw ID·timestamp·실행시간은 canonical JSON에 넣지 않는다.

## 허용 변경·검증

- 새 Notebook/이 명세, `PLAN.md`, `change-log.md`, AI 계획/AI 진입점/ML 진입점의 상태 링크만 수정한다. 기존 Notebook·dataset·실행 결과·runtime·dependency·Git mutation은 제외한다.
- 내부 assert: core 스폰/분기/alias, 미래 action 누수 방지, 첫 null/0ms, sequence gap, 턴 weight, 작은 P/A/T fit, artifact finite/shape/재로드, 기존파일/symlink/hardlink 보호.
- syntax/nbformat·빈 source output/count·Full 기본차단, 문서 링크·`git diff --check`, `npm run verify:ml`, `bash scripts/verify.sh`로 검증한다.
- 이번 구현 완료는 Full 완료가 아니다. Full 결과 후 다음 한 작업을 정한다. P3 controller/runtime은 별도 승인이다.

### 구현 검증 결과 (2026-11-16)

- 20개 cell syntax/nbformat·고유ID·빈 output/count·기본 Full=False, 합성 fit/weight/누수/숫자·disk 재로드/출력 보호 assert와 pandas/Matplotlib canvas 검사를 통과했다.
- 같은 core의 empty board static/BFS 일치와 덮개 fixture의 static-only 후보 차이를 확인했다. 이 fixture는 Human dataset에 편입하지 않았다.
- 승인된 Human 원본 참조23행만 JSON 분석해 인접2턴을 점검했다. 후보34/51개 모두 정답 존재, 조작15행 인코딩, Human fit0·입력 불변이다. 이는 전체 coverage/Full 성능 증거가 아니다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`:805 pass/기존1 skip/0 fail. 링크·공백 검사 통과다.
- 기존 Notebook·데이터·사용자 결과는 작업 시작 SHA와 동일하다. 이번 범위는 신규2파일과 상태 안내5문서이며 commit/stage는 수행하지 않았다.
