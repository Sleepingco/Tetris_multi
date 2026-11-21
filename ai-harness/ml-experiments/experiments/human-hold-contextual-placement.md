# 홀드 분기의 배치 결과 차이 실험

- ID `human-hold-contextual-placement` · MODE `analyze-result` · [Notebook](../../../scripts/ml/notebooks/human_hold_contextual_placement.ipynb). 사용자 Full 완료. 아래 준비 검증은 당시 기록이다.
- [상수 보정](human-hold-score-offset.md)은 개발 Validation에서 Hold 정답 15→48, 오탐 36→236, 정확한 Hold+배치 603→540이었다. 전역 상수는 채택하지 않는다. 이번 질문은 **같은 추정 상태에서 교체가 만드는 배치 결과 차이가 홀드 판단에 추가 정보인지**다.

## 사용자 Full 결과 (2026-11-20)

- [저장 결과](../../../data/ml-experiments/human-hold-contextual-placement/run1/full-report.json) SHA `5f4f45c0b7f6b52e9d2b9992df16ce63ca9f0d6d05e12d44e74456e0c19dee56`. AP는 대조군 0.1860→배치 차이 0.2048. 무보정 P 대비 Hold 정답 15→12, 오탐 36→33, 정확 배치 603→602였다. 높은 보드 335턴도 대조군 대비 AP가 올랐으나 Hold 정답 6→5, 정확 배치 157 동일이었다.
- 후보를 채택하지 않는다. [후속 비교](human-hold-placement-envelope.md)는 저장된 1위 모델과, 1위 밖의 배치 기회까지 넣은 모델을 비교한다.

## 고정 조건과 두 모델

- 기존 `buffer_train` 92게임·6,510턴에서 학습, `primary40` 개발 Validation 23게임·1,378턴에서 그대로 평가한다. 동일 P/scaler, 후보·도달성, 분기 내 P 순위와 동점 규칙. `pFitCount=0`, `headFitCount=2`. 새 로그, 예약 Test payload, 경기 재생, 제품/PVE, A/T 변경은 없다.
- 기존 도달 가능 후보의 각 분기에서 P 최고점 배치를 하나씩 고른다. 같은 턴 시작 추정 보드의 복사본에 기존 `simulatePlacement()`로 두 배치를 적용하고 `getBoardMetrics()`로 줄 삭제와 배치 후 최대 높이·구멍 수를 읽는다. Python에서 게임 규칙을 재구현하지 않는다. 같은 분기의 최고점 순위는 보존한다. 후보가 한 분기에만 있거나 없으면 기존 P 결과를 유지하고 로지스틱 학습·AP에서는 제외한다.
- 대조군 `context_base`: P 분기 최고점 차이, 시작 보드 최대 높이. 후보 `placement_delta`: 대조군 입력에 Hold−no-Hold **줄 삭제·최대 높이·구멍** 차이만 추가한다. 두 모델 모두 Train-only StandardScaler와 동일 LogisticRegression(`C=1`, `lbfgs`, `max_iter=1000`). 결과를 보고 feature·epoch·경계를 바꾸지 않는다.
- 두 모델의 경계는 각각 Train에서만 정한다. 양쪽 후보가 있는 턴에서 **무보정 P보다 오탐이 늘지 않는 경계 중 참양성 최대**, 동률이면 가장 높은 경계를 사용한다. 가능한 참양성 증가가 없으면 홀드를 새로 예측하지 않는 경계(`null`)도 허용한다. Validation에서 동일 오탐이 보장되는 것은 아니다.

## 평가와 실행

- 주 비교는 Validation의 양쪽 후보 집합이 있는 턴에서 `placement_delta`와 `context_base`의 Hold AP다. AP는 전체 점수 순위의 정밀도·재현율을 요약한다. 전체 턴에서는 고정 경계의 참양성/오탐·F1·정확한 Hold+배치(원래 Human Hold/no-Hold 구분)를 보며 무보정 P/이전 상수를 참고로 함께 출력한다. 실패하거나 차이가 없으면 채택을 미룬다. 자동 승격·사후 pass threshold는 없다.
- 보드가 높은 상황은 Train의 시작 높이 75% 분위수(`higher`) 이상으로 고정하고, Validation에서 해당 턴 수·Hold 수·보조 지표를 표시한다. Hold/no-Hold 중 한 종류가 없으면 보조 AP는 미지원으로 남긴다. 이 구간은 실제 공격/고정 위험의 정답이 아니다.
- 동일 Train/Validation의 기존 점수 차이·후보 수·정답 등 기준선 필드가 [상수 보정 Full](../../../data/ml-experiments/human-hold-score-offset/run1/full-report.json)과 전부 일치하는지 검증한다. 입력/계산 SHA와 회귀 검증을 보존한다.
- `tetris-ml`, `.nvmrc` Node, 3절 합성 검사 → 4절 `RUN_FULL=True`, 첫 `REVISION="run1"` → 5절 결과. `data/ml-experiments/human-hold-contextual-placement/<revision>/full-report.json`만 저장한다. 기존 revision 덮어쓰기 없이 `RUN_FULL=False`, `READ_SAVED=True`로 읽을 수 있다.
- 추정된 시작 상태의 한 수 비교다. 공격, 남은 고정 시간, Hold 직전 상태와 실제 Hold 성공은 미관측이다. 장기 전략·시간 벌기·실제 강함에 대한 증거는 아니다.

## 준비 검증 (2026-11-20)

- Notebook 구조·빈 출력·Full 기본 차단, 합성 core에서 유지 0줄/교체 1줄, 학습/검증 실제 9턴에서 기존 P 기준선 필드·후보 정합을 확인했다. 로지스틱 학습·오탐 경계·높은 보드 보조 통계·report 변조 차단·그래프는 합성 자료로만 검증했다.
- `npm run verify:ml` 및 `bash scripts/verify.sh` 통과(프로젝트 805 pass, 1 skip, 0 fail). 입력/기존 결과 SHA와 링크·공백 확인. 사용자 Full·새 report 생성 미실행.
