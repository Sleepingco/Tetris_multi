# ML Experiment: 공유 후보 scorer의 학습 게임 수별 비교

## 1. 질문과 범위

- Family ID: `human-placement-candidate-scoring`; report stage: `candidate_learning_curve`; MODE: `implement-smoke`, 실행 방식은 Full-only다.
- 질문: 같은 공유 후보 모델과 같은 optimizer 업데이트 예산에서 Train 게임 수38/75/112/149를 늘리면 고정 Validation31게임의 배치 예측/BCE가 개선되는가?
- [조기 종료](human-placement-candidate-early-stopping.md)의 실제 사용자 Full에서 선택한4epoch·전체149게임의4608업데이트를 개발 예산으로 고정한다. 모델 폭64·alpha0.0001·Adam lr0.001·batch128·seed1729·BLAS1·407입력/이진 출력·candidate/label/weight는 유지한다.
- 원본 행동 증강·신규 수집·희귀 행동 생성·새 feature/신경망·V4/ID 재실험·runtime·Test 평가는 하지 않는다. 작은 게임 수는 성능 Smoke가 아니라 정식 비교 조건이다.
- Source는 [human_placement_candidate_learning_curve.ipynb](../../../scripts/ml/notebooks/human_placement_candidate_learning_curve.ipynb) 하나와 내부 assert다. 새 `.py`/test/dependency를 만들지 않는다.

## 2. 실제 기준선·재사용

- 고정 reference: `data/ml-experiments/human-placement-candidate-scoring/early-stopping-run1.json`.
- SHA: `6bbbb14108b3bde4356775b6db9b17fc7cafb63310e9fb9d9ce2f3e0d0ad6de8`.
- 선택4epoch·실제149게임 재학습의 Validation game-macro Top-1/Top-3/MRR `0.45433037694075723 / 0.7347594059265663 / 0.620893716830504`, BCE `0.44593198562367914`를 재현 대상으로 사용한다.
- 조기 종료 Notebook의 definitions SHA `0e8c44fdc6a0c4e9a7d5618ee2c9b52664a7315631f60fa621a7701a26822398`를 고정해 기존 loader·pack·scaler·fit·ranking·metric·output 보호를 재사용한다. 기존 실행 출력/설정은 변경하지 않는다.
- 이전 ID 분류 게임 수별 실험은 다른 모델이므로 이번 공유 scorer의 데이터 충분성 증거로 대신하지 않는다.

## 3. 데이터·중첩 집합

- 같은 immutable dataset과 candidate evidence를 사용한다. 전체 Train149게임6417구간147450후보, Validation31게임1516구간34552후보, 기존 OOV152개·후보 지원도100%·제외0을 유지한다. Source/dataset SHA·game split은 기존 loader와 report로 검증한다.
- Train gameId를 `SHA256("human-placement-games-v1|" + gameId)`와 gameId로 정렬해 앞38/75/112/149게임을 고른다. 실제 row/candidate 순서는 원본 순서를 유지한다. PVP 양쪽 Human은 같은 game 단위이며 승패/정답/Validation 결과로 게임을 고르지 않는다.
- Scaler는 각 subset의 Train 후보에만 fit한다. 후보별1/K scaler weight와 positive1/2·negative합1/2의 구간 loss weight1을 유지한다. 조작·간격·최종 pose·Human 정답 표시·미래 결과는 입력이 아니다.
- 공유 scorer는 모든 조건에서 같은407→64→이진 모델이며 파라미터26177개다. 작은 subset에 없던 정답 key도 후보에 있으면 평가한다. Target-key coverage는 진단이지 출력/평가 제한이 아니다.
- Primary 평가 분모는 항상 동일한 Validation1516개다. 추가로 전체Train149에도 없던 고정152개 정답 subset의 성능을 모든 조건에서 비교한다. Subset별 미학습 target의 분모가 달라지는 현상과 구분한다.
- Test/raw/rejected/DB payload·Node 후보 재생성을 하지 않는다. Test33은 기존 manifest 경계만 확인한다.

## 4. 동일4608업데이트의 실제 학습

1. 조건별 후보 행 수N에서 한 전체 pass의 업데이트 수는 `ceil(N/128)`이다. `full_passes, remainder = divmod(4608, updates_per_pass)`로 계산한다.
2. 기존 실제 weighted fitter로 full_passes를 학습한다. remainder가 있으면 원본 순서의 첫 `remainder×128` 후보 행으로 partial_fit을 한 번 더 호출한다. 내부 shuffle/seed·원래 sample weight는 유지한다. Validation은 업데이트/중단 선택에 쓰지 않는다.
3. 총 업데이트 수4608과 public `model.t_`의 실제 행 노출 수를 검사한다. 마지막 부분 pass는 한 decision을 절단할 수 있다. 구간 weight1은 완전 pass의 계약이며 부분 pass의 weight 합/절단 여부·실제 노출 행 수를 report에 남긴다.
4. 작은 집합은 더 많은 pass를 반복한다. 이는 원본 행동 증강이 아니라 같은 표본을 재학습하는 optimizer 예산 제어다. 동일 epoch/동일 노출 횟수/동일 wall time 실험은 아니다. 후보 마지막 batch 크기와 minibatch weight 정규화도 완전히 같지는 않다.
5. 149게임을 먼저 실제4epoch 학습해 고정 reference의 scaler·4epoch 손실/지표·최종 Validation rank를 재현한다. 실패하면 작은3조건의 학습 전에 중단한다. 이후38/75/112게임을 실제 학습하므로 신규 model fit은 총4개다. 실제 없는 모델 비교/placeholder를 넣지 않는다.

## 5. 지표·판단 한계

- Train/Validation game-macro Top-1/Top-3/MRR, segment-micro 지표, 같은 decision-balanced BCE, 게임별 차이, 고정 novel152개·subset target-key coverage를 pandas/Matplotlib으로 표시한다.
- Report는 `learning_curve_requires_review`, 다음 판단은 `needs_policy_decision`이다. 결과에 맞춰 threshold·게임 순서·학습 예산을 바꾸거나 더 많은 게임 수를 자동 요구하지 않는다.
- 게임 수 증가에 따라 성능이 계속 오르면 추가 데이터의 효용 가설을 지지한다. 평탄/하락하면 이 예산·표본 순서에서 개선이 없다는 뜻이며 데이터가 충분하거나 더 많은 실제 데이터가 무용하다는 증명은 아니다.
- 단일 중첩 순서/seed·사람/상황 구성 변화·반복 사용한 개발 Validation·작은 집합의 반복 노출·149게임에서 고른 예산의 공통 사용이라는 한계를 남긴다. 각 데이터 크기의 최적 hyperparameter 비교나 순수 독립 표본 복잡도 증명은 아니다.
- 모델 동결/아티팩트/독립 Test/전체 Human 조작·리듬·Hold/40행/도달 가능성·game-over/gameplay/production 승격을 하지 않는다.

## 6. 구현·검증·실행

- Notebook은 왜→손계산 budget 예제→재사용·subset/budget·실제 fit·report/표/그림→짧은 내부 assert→4절 Full 설정/실행/결과→5절 report 읽기→한계 순서다. 기본 `RUN_FULL=False`, report 초기값 None, source output/count는 빈 상태다.
- 내부 검사는 중첩/순서/게임 경계·예산 정수/부분 pass·weight 전달/public t_·NaN/경고 거부·재현 gate·report 집계/출력 보호를 다룬다. 가상 optimizer 결과를 성능 report로 저장하지 않는다.
- 실제 모델 fit 없는 read-only subset/후보 count/scaler 진단, schema/ID/문서 링크/원본 SHA, `npm run verify:ml`, `bash scripts/verify.sh`를 수행한다. Full은 사용자 실행이며 별도 Smoke 성능 fit은 없다.
- 사용자 실행: `tetris-ml` 커널에서4절 `RUN_FULL=True`와 새 `FULL_REPORT_PATH`를 설정한다. 기본 출력은 `data/ml-experiments/human-placement-candidate-scoring/learning-curve-run1.json`이다. 기존 파일/alias/symlink/hardlink는 덮어쓰지 않는다. Node 설정·별도 Python 실행은 필요 없다.
- 코드/자료 SHA와 label/split/weight/기준선 drift·누수·non-finite가 있으면 중단한다. Timing은 non-canonical 출력뿐이다. 원본/기존 Notebook/report를 변경하거나 Git stage/commit/push/merge를 하지 않는다.
- 허용 변경은 새 명세/Notebook과 현재 ML 안내·AI 계획·PLAN/change-log다. Rollback은 이번 코드/안내만 되돌리며 기존 데이터·사용자 출력은 삭제하지 않는다.

## 7. 구현·검증 마감 (2026-11-09)

- Notebook15개 cell에4개 모델의 실제 학습·149게임 재현 gate·report 검증/읽기·pandas4표/Matplotlib4패널을 구현했다. 기본 Full=False·빈 output/count이며 미구현 모델 비교는 없다.
- 실제 fit/data load를 차단한 기본 전체 실행·내부 subset/budget/partial-fit weight/public t_/NaN·경고/출력 보호 검사를 통과했다. 실제 source/reference 재현 검사와 in-memory report 검증/변조 거부·그림 검사를 수행했고 가상 성능 report를 저장하지 않았다.
- 실제 자료의 read-only subset·각 subset Train-only scaler 진단 결과는 아래와 같다. 모든 조건의 Validation은 같은1516개, 고정 novel 정답은152개다. 아래는 입력/예산이지 학습 성능이 아니다.

| 게임 | 구간 | 후보 행 | 전체 pass | 마지막 부분 pass 행 |
| ---: | ---: | ---: | ---: | ---: |
| 38 | 1804 | 41215 | 14 | 12800 |
| 75 | 3396 | 77737 | 7 | 45056 |
| 112 | 4840 | 110967 | 5 | 34944 |
| 149 | 6417 | 147450 | 4 | 0 |

- 모든 조건4608업데이트이며 실제 노출 행 예산은589810/589215/589779/589800이다. Scaler는 각 subset Train에만 fit했고149게임 scaler는 기존4epoch report와 일치했다. 실제 model fit0이다.
- `npm run verify:ml`: Node35/35·Python220/220; `bash scripts/verify.sh`: Node805 pass·기존1 skip·0 fail. Source schema/구문·고유 ID·빈 출력·문서 링크/원본 SHA를 검사한다. 기존 사용자 Notebook·dataset/evidence/report를 수정하지 않는다.
- 다음은 사용자4절 Full과 결과 해석이다. 실제 신규 학습·149게임 weight 재현·신규 조건 반복 결정성·독립 Test·runtime·stage/commit은 실행하지 않았다.
