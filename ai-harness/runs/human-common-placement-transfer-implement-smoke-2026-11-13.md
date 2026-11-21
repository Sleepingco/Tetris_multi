# Human 공통 좌표 배치 학습 — 코드 준비 결과

- 날짜: 2026-11-13 (Asia/Seoul), branch `main`, 기준 HEAD `fc9c199`.
- [명세](../ml-experiments/experiments/human-common-placement-transfer.md), [Notebook](../../scripts/ml/notebooks/human_common_placement_transfer.ipynb).
- 상태: `common_transfer_code_ready`. 실제 Human Full 학습·전체 후보 생성·Validation 예측은 하지 않았다.
- 기존 dirty 문서/사용자 실행 Notebook과 정제 dataset은 보존했다. stage/commit/push는 하지 않았다.

## 구현과 재사용

- 모델 비교 Notebook의 weighted `fit_shared_scorer`, binary rank/loss와 기존 game-macro/micro metric을 재사용했다.
- 기존 coverage의 JS core bridge와 dependency fingerprint를 재사용하고 native20/40 크기·공통 좌표·Lock Out 제외 경계만 확장했다.
  heuristic score/evaluator/학습을 JS에 추가하지 않았다. 후보 생성 입력에는 board/pieceType만 있다.
- 새 부분은 common dataset loader/고정 game split,813차원 CSR encoder,희소성 보존 scaler와 shape 기반 예측 adapter,두 조건 실행/report/표/그림이다.
- `.py`/테스트 파일/dependency/runtime/DB/새 수집 코드는 추가하지 않았다. 내부 assert는 Notebook에 있다.

## 고정 학습 실험

| cohort | 게임 | 배치 snapshot 구조 후보 |
| --- | ---: | ---: |
| 신규40행 학습 | 92 | 7,147 |
| 추가20행 학습: 기존149+신규97 | 246 | 10,608 |
| 신규40행 개발 Validation | 23 | 1,559 |
| 기존20행 개발 Validation | 31 | 1,516 |

- buffer40_only는 신규40행92게임, mixed20_40은 같은92게임+20행246게임을 학습한다.
- 둘 다813→64→이진 scorer·4epoch·seed1729·Adam·batch128·고정 L2다. sparse StandardScaler(with_mean=False)는 각 Train에만 fit한다.
- 혼합 데이터량이 달라 optimizer 업데이트/유효 정규화도 달라진다. 이전407차원 실험과의 재현 비교·순수 전이 효과·최적 hyperparameter 검증은 아니다.
- 후보 미지원/단일 후보는 Train fit에서 제외하고 count를 기록한다. Validation 순위는 eligible snapshot 전체, BCE는 지원되는 선택 필요 구간만 분모로 사용한다.
- Test33·raw/Hold/DB는 읽지 않는다. 정제 dataset의 new_unassigned는 수정하지 않고 이번 실험 view에서만 분할한다.

## 입력과 검증 근거

- 사용자가 정제 재실행한 현재 manifest SHA: `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- data signature: `434292ef297bbb6bdfd6e9820b57851339d52e6eb0bdabe811ede388465b2ce3`.
- 고정 split signature: `1732565fed84899770f067ccdd6f8ca477a0c6ee5a7c8d3ec181791d04d9c103`.
- 새 Notebook definitions SHA: `98d7098647e18c46ebdcf1ad35dfcc4a90a87e3077affa143b000aaf8ae29804`.
- 기존 model definitions SHA: `282c64c675e59bf533a4b4c3c7e9b80ce3c04312b3e1c37f42724118203a04a3`.
- 기존 coverage definitions SHA: `d3846c88f1f6656536e5f0247ac87e0ae61156145d1baf61aefa53e2786a1e18`.
- 내부 assert: 고정23/92 split/순서 독립성·정답 변경에도 입력/Node 요청 불변·버퍼 실제 점유 보존·CSR·후보 수별 weight·unsupported 분모·Train-only scaler·파일/alias 보호 통과.
- 실제 core 빈 native20/native40 보드는 각각9개 동일 physical class를 반환했다.
- 실제 Train에서 native20/native40 각1구간은 각각34후보/target 포함을 확인했다. 실제 Human fit/Validation 예측 없이 읽기 전용 검사만 수행했다.
- 합성2구간/1epoch의 실제 CSR MLP 연결 검사를 통과했다. 출력 loss/정확도는 합성 검사 값이지 Human 성능 결과가 아니다.
- 실제 load/core/fit 함수를 차단한 기본 전체 실행 통과. schema/구문·고유 cell ID·빈 output/count·Full/Smoke 기본False 확인.
- `npm run verify:ml`: Node35/35·Python220/220 통과.
- `bash scripts/verify.sh`: type/build/artifact·Node805 pass·기존1 skip·0 fail. localhost 테스트를 위해 허용된 로컬 환경에서 실행했다.
- 기본 Jupyter headless 실행 error0과 문서 링크/fence·최종 `git diff --check`를 확인했다. 기본 실행본은 `/private/tmp/human-common-transfer-default-check-20261113.ipynb`이며 실제 데이터/학습은 시작하지 않았다. UI/runtime 변경이 없어 E2E/DB는 별도 실행하지 않았다.

## 사용자가 다음에 실행할 것

1. `human_common_placement_transfer.ipynb`를 tetris-ml 커널로 연다.
2. 공통 정의/내부 검사를 실행한다. 4절 Smoke는 선택적 합성 연결 검사로 실제 성능 판단에 사용하지 않는다.
3. 5절에서 RUN_FULL=True와 존재하지 않는 FULL_REPORT_PATH를 정하고 설정→실행→결과 셀을 실행한다.
4. 진행 로그는 cohort별 후보 생성 수와 epoch별 Train/Validation BCE·Top-1을 표시한다.
5. 결과는 report JSON과 pandas4표/Matplotlib4패널이다. 이미 생성한 결과는6절 REPORT_TO_READ로 다시 읽는다.

Notebook Full은 `data/ml-experiments/human-common-placement-transfer/full-report-run1.json` 하나를 기본 생성한다.
verify dataset 폴더나 추가 데이터 revision을 자동 생성하지 않는다. Node24는 .nvmrc/nvm에서 찾고 필요한 경우 HUMAN_COMMON_NODE로 명시한다.

Full 학습·전체 target coverage/일반화·독립 Test·모델 동결/export·조작/타이밍/Hold 학습·gameplay/runtime·commit은 미실행이다.
복구 시 새 Notebook/명세/안내만 되돌리고 dataset·과거 결과·사용자 출력은 보존한다.
