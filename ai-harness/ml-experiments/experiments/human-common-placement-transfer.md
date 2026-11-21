# Human 공통 좌표 배치 학습 — 20행 자료의 전이 효용

## 1. 질문과 범위

- Experiment ID: `human-common-placement-transfer`, MODE: `implement-smoke`. Full 학습은 사용자 실행이다.
- 질문: 같은 신형40행 개발 검증군에서,40행만 학습한 모델보다20행 자료를 추가한 공통 모델의 배치 모방이 나은가?
- [Notebook](../../../scripts/ml/notebooks/human_common_placement_transfer.ipynb) 하나에 두 실제 학습 조건·내부 assert·표/그래프를 구현한다. 새 `.py`/테스트/dependency는 추가하지 않는다.
- 이번 단계는 배치 선택만 학습한다. 조작·타이밍·Hold·신규 로그 수집·DB/runtime/production·artifact export는 포함하지 않는다.
- [정제 결과](../../runs/human-common-data-cleaning-run-full-2026-11-13.md)의 데이터만 읽는다. 원본/기존 split/사용자 Notebook 결과는 수정하지 않는다.

## 2. 입력과 고정 split

- 기본 dataset: `data/datasets/human-common-placement-action-v1-1110-20261113-full`.
- 의미 기반 data signature: `434292ef297bbb6bdfd6e9820b57851339d52e6eb0bdabe811ede388465b2ce3`.
  source/files SHA·group gameId·예약 Test·과제별 count·버퍼 상태를 고정한다. 정제 재실행의 Notebook provenance만 달라져도 같은 JSONL을 재사용할 수 있으며 실제 manifest SHA는 report에 따로 남긴다.
- Train/Validation/new_unassigned JSONL 세 파일만 읽는다. source/DB/Test/Hold/quarantine payload는 읽지 않는다.
- 신규40행115게임의 gameId를 `SHA256("human-common-buffer40-v1|" + gameId)`와 gameId로 정렬한다.
  앞23게임을 새 개발 Validation,나머지92게임을 Train으로 정한다. 승패/정답/성능으로 선택하지 않는다.
- 고정 gameId 집합 SHA: `1732565fed84899770f067ccdd6f8ca477a0c6ee5a7c8d3ec181791d04d9c103`.
- 기존 Train149/Validation31/Test33은 유지한다. 신규20행97게임은 혼합 학습군에만 추가한다.
  이 분할은 이번 학습 실험의 view이며 immutable 정제 manifest의 new_unassigned를 수정하지 않는다.

| cohort | 게임 | snapshot 구조 후보 |
| --- | ---: | ---: |
| buffer_train | 92 | 7,147 |
| legacy_train: 기존149+신규97 | 246 | 10,608 |
| primary40: 신규 개발 Validation | 23 | 1,559 |
| legacy_validation: 기존 개발 Validation | 31 | 1,516 |

Hold/terminal/부분 부적격 mask 적용 후 수다. 모델 학습에는 추가로 target 포함·후보2개 이상인 구간만 사용하며 그 제외 수를 보고한다.

## 3. 후보와 입력

- 기존 coverage Notebook의 JS `CORE_BRIDGE`와 core dependency fingerprint를 재사용한다.
  bridge의20행 상수만20/40행으로 확장하고 native20 후보를 row+20으로 변환하며 common physical key를 사용한다.
- 기존 `placementGenerator.ts`의 `canPlacePlacement/normalizePlacement`와 `blocks.ts`를 사용한다.
  Python에서 충돌/회전/게임 규칙을 재구현하지 않고 heuristic score/evaluator는 호출하지 않는다.
- 입력은 native occupancy board와 pieceType만 전달한다. target/최종 pose/ID/승패는 Node 요청에 없다.
- alias는 occupied-cell class로 묶는다. Native20은 실제20행에서만 후보를 만들며 미기록 버퍼를 빈 공간으로 취급하지 않는다.
- Native40에서는 네 cell이 모두 hidden20행 안에 있는 Lock Out class를 제외한다.
  정적 지지 배치이지 spawn 도달 가능성/garbage/다음 spawn/game-over 전체 안전성 검사가 아니다.
- 입력813개: common board400 + piece7 + bufferStatus3 + ruleset3 + candidate400.
  버퍼/규칙 미기록 상태를 별도 one-hot으로 전달하고 target key는 label 생성에만 사용한다.
- scipy CSR과 Train-only 후보1/K weight의 `StandardScaler(with_mean=False)`를 사용한다.
  입력을 평균 중심화하지 않고 분산 scaling만 수행한다. 이전407입력/중심화 실험과 수치를 직접 비교하지 않는다.

## 4. 실제 모델과 재사용

| 조건 | 학습 자료 | 모델/예산 |
| --- | --- | --- |
| buffer40_only | buffer_train92게임 | 813→64→이진,4epoch |
| mixed20_40 | 같은92게임+legacy_train246게임 | 동일 모델,4epoch |

- 모델 비교 Notebook definitions SHA `282c64c675e59bf533a4b4c3c7e9b80ce3c04312b3e1c37f42724118203a04a3`를 고정한다.
- 기존 `fit_shared_scorer`, `binary_rankings`, `binary_nll`, `topk_result`를 재사용한다.
  CSR은 len 대신 shape를 사용하도록 예측 batch 경계만 새 adapter 함수로 연결한다.
- 기존 hidden64·ReLU·Adam lr0.001·alpha0.0001·batch128·shuffle·seed1729·BLAS1을 유지한다.
- decision loss weight는 positive1/2, negative 합1/2이며 scaler weight는 후보1/K다.
- 4epoch는 고정 개발 예산이다. 새 검증군으로 epoch/모델 폭/L2/split을 고르지 않는다.
  같은4pass이므로 데이터량에 따른 업데이트 수·유효 정규화는 다르며 순수 전이 효과 단독 증명은 아니다.

## 5. 평가와 한계

- Primary: 동일한 primary40의1,559 snapshot 전체에 대한 game-macro Top-1/Top-3/MRR.
  target 미지원은 실패로 포함한다. coverage 표의 `segments-targetIncluded`가 미지원 수,
  `targetIncluded-choiceSupported`가 정답 포함 singleton 수이며 후보0은 별도 count로 보고한다.
- BCE는 target 포함·후보2개 이상인 decision에만 계산한다. 그 분모를 기록하고 전체 순위 metric의 분모와 혼동하지 않는다.
- 매 epoch Train/새 Validation BCE·micro Top-1을 표시한다. 기존31게임은 최종 secondary 진단이다.
- pandas4표·Matplotlib4패널: 학습량/업데이트/메모리,최종 지표,BCE/Top-1 곡선,coverage,게임별 MRR 차이.
- 개발 Validation 반복 관측이며 독립 최종 Test/성능 개선/전체 Human AI 완성/production 승격 증거가 아니다.
  실패하면 원인별 검토만 하고 새 데이터 수집/추가 학습을 자동 시작하지 않는다.

## 6. 실행과 출력

1. 기존과 같은 `tetris-ml` 커널에서 Notebook을 연다. 기본 전체 실행은 실제 데이터/후보/학습을 시작하지 않는다.
2. 4절의 RUN_SMOKE는 기본False다. True일 때 합성2구간/1epoch의 sparse 학습 연결만 검사하며 Human 성능 report를 만들지 않는다.
3. 실제 Full은5절에서 RUN_FULL=True와 **아직 존재하지 않는** FULL_REPORT_PATH를 정하고 설정→실행→결과 셀 순으로 실행한다.
4. Node는 .nvmrc의24.18.0을 사용한다. PATH가22면 설치된 nvm의 고정24를 탐색하며 없을 때 HUMAN_COMMON_NODE로 명시한다. source에 사용자 절대 경로를 저장하지 않는다.
5. 기본 report는 `data/ml-experiments/human-common-placement-transfer/full-report-run1.json`이다. Full은 report 하나만 만들며 verify dataset 폴더를 만들지 않는다.
6. 결과만 다시 보려면6절 REPORT_TO_READ에 JSON 경로를 넣는다. 계산 source/core·data signature·고정 split이 다른 report는 거부한다.

## 7. 검증과 허용 변경

- 내부 assert: hash split/게임 분리,정답 독립 요청·입력,buffer 보존,CSR/weight,unsupported 분모,Train-only scaler,출력 충돌·alias 보호.
- 실제 core20/40 합성 빈 보드,실제 Train에서 native20/native40 각1구간의 후보/target 포함 확인은 작은 읽기 전용 검사다.
- 합성2구간1epoch로 기존 sparse fitter 연결만 확인한다. 실제 Human fit/Full coverage는 실행하지 않는다.
- source syntax/nbformat/고유ID/빈 output/count·Full/Smoke 기본False·실제 data/core/fit 차단 기본 전체 실행을 검사한다.
- `npm run verify:ml`, `bash scripts/verify.sh`, `git diff --check`,문서 링크/코드 fence를 확인한다.
- 허용 파일: 새 Notebook/이 명세/해당 run record, ML 안내·PLAN/change-log·현재 AI 계획의 최소 포인터.
  기존 사용자 출력/정제 dataset/기존 scorer·runtime·테스트·환경 파일은 수정하지 않는다. stage/commit/push/merge는 하지 않는다.
- Rollback은 새 실험 source/안내만 되돌린다. 기존/신규 데이터와 사용자 실행 결과는 삭제하지 않는다.
