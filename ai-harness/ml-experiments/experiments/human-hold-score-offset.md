# 학습 게임만으로 Hold 점수 상수 보정

- ID `human-hold-score-offset` · MODE `analyze-result` · [Notebook](../../../scripts/ml/notebooks/human_hold_score_offset.ipynb). 사용자 Full 완료. 아래 준비 검증은 당시 기록이다.
- [원인 진단](human-hold-selection-diagnosis.md)에서 Human Hold 147턴의 정답이 도달 가능 후보에 모두 있었지만 132턴에서 비홀드 최고점이 더 높았다. 전역 보정 하나로 Hold 선택을 더 잘 맞힐 수 있는지, 비홀드와 정확한 배치에 어떤 대가가 있는지 비교한다.

## 사용자 Full 결과 (2026-11-20)

- [저장 결과](../../../data/ml-experiments/human-hold-score-offset/run1/full-report.json) SHA `a8bde270d8e9d3e016308709fc8d47b3be8f9d62d2bd398d2b7505546cc76608`. Train 선택값 `+1.2496303125841524`. Validation Hold F1 0.152→0.223, 참양성 15→48, 오탐 36→236, 정확한 배치 603→540. 게임별 정확 배치는 상승 2·동일 4·하락 17이다.
- 상수 미채택·무보정 P 유지. [다음 실험](human-hold-contextual-placement.md)은 같은 보드에서 두 분기가 만드는 배치 결과의 차이를 비교한다.

## 고정 조건·보정 규칙

- P 모델/scaler, 코어, 도달성 및 기존 tie-break를 재사용한다. A/T, 기능 통합, 새 데이터 수집, 게임 재생, 모델 재학습은 없다. `networkFitCount=0`, `calibrationFitCount=1`은 별개다.
- 같은 40행 추정 상태를 사용한다. `buffer_train` 92게임·6,510턴(Hold 851)에서만 보정값을 선택하고, 고정한 뒤 `primary40` 개발 Validation 23게임·1,378턴(Hold 147)을 각각 한 번 평가한다. 기존 L1/manifest와 gameId를 대조하며 예약 Test payload는 열지 않는다. Train 점수는 모델의 기존 학습 집합에서 계산된다.
- 기존 점수 차이 `margin = Hold 최고점 − no-Hold 최고점`을 사용한다. 도달 가능 두 분기가 다 있을 때만 `margin > -offset`으로 Hold를 고른다. 동점이면 no-Hold, 한 분기만 있으면 그대로 유지한다. 분기 내부 순위는 변경하지 않는다.
- 후보 보정값은 0과 Train의 비양수 margin 경계 바로 위의 최소 표현가능 값이다. Train 턴 micro Hold F1 최대, 동률이면 가장 작은 offset을 고른다. Validation 점수나 결과를 보정값 선택에 사용하거나 사후 기준을 바꾸지 않는다.

## 평가와 출력

- Validation offset 0 대 고정 offset: Hold 정밀도·재현율·F1, True/False Positive 및 미검출 수, 정확한 Hold+배치 위치 일치(전체·인간 Hold/no-Hold 구분)를 표시한다. 미지원 또는 선택 없음은 분모에 남긴다. 기존 report의 무보정 도달 가능 후보 수·점수 차이·결정을 턴별로 재현하지 않으면 저장하지 않는다.
- F1 상승만으로 보정 채택·승률·최적 Hold·개인 모방·제품 승격을 판단하지 않는다. Validation은 이미 개발에 사용됐으며 실제 홀드 순간의 상태나 성공은 미관측이다.
- `tetris-ml`과 `.nvmrc` Node에서 3절 합성 검사, 4절 `RUN_FULL=True`·첫 `REVISION="run1"`, 5절 표·그래프 순서다. `data/ml-experiments/human-hold-score-offset/<revision>/full-report.json`만 저장하며 기존 revision을 거부한다. 저장본만 읽으려면 `RUN_FULL=False`, `READ_SAVED=True`다.

## 준비 검증 (2026-11-20)

- Notebook 구조·빈 출력·Full 기본 차단, 합성 400세트에서 경계 전체 비교와 보정값 일치, 분기 동점·후보 없음·정확 배치 계산을 확인했다. Train 4턴/Validation 4턴만 추론했고 Validation 표본의 모든 기존 기준선 필드는 저장 결과와 일치했다. 합성 report 검증과 표·그래프 렌더링도 통과했다.
- `npm run verify:ml` Node 35/Python 220 및 `bash scripts/verify.sh` 805 통과·1 skip·실패 0. 입력/model/이전 report SHA 불변, 링크·공백 검사 통과. 사용자 Full과 실제 offset 산출은 미실행이다.
