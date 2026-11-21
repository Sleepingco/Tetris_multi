# 같은 턴 시작 추정 상태에서 홀드 선택 원인 분해

- ID `human-hold-selection-diagnosis` · MODE `analyze-result` · [Notebook](../../../scripts/ml/notebooks/human_hold_selection_diagnosis.ipynb). 사용자 Full 완료. 아래 준비 검증은 당시 기록이다.
- [직전 기록 비교](human-ai-playback-comparison.md)에서 홀드 시도는 Human 196/1,757(11.16%), 최종 후보 23/1,610(1.43%)였다. 서로 다른 판이므로 원인 귀속은 불가하다. 기존 [L1](human-imitation-connected-learning.md)에서 같은 개발 Validation 추정 상태의 정적 홀드 판단은 15/147 재현율, 15/60 정밀도였다. **이번 질문은 기존 집계 반복이 아니라, 후보가 없어졌는지 점수 경쟁에서 졌는지 분리**하는 것이다.

## 사용자 Full 결과 (2026-11-20)

- [Full report](../../../data/ml-experiments/human-hold-selection-diagnosis/run1/full-report.json) SHA `2947549e86903b23997e90406f1efcc6a2c497e4f2500817553b97e16c826ed7`의 계산 정의·입력·게임별 집계를 대조했다.
- Hold 정답 후보 147/147 보존. 비홀드 점수 우세 132턴, 정확한 Hold 및 칸 12턴, 다른 칸의 Hold 3턴이었다. 필터는 오탐을 45→36으로 줄였고 Hold 재현율 15/147은 그대로다. 다음은 재학습 없는 [점수 상수 보정](human-hold-score-offset.md) 비교다.

## 고정 범위와 방법

- `human-mixed-training-ready-v1/run1`의 native40 개발 Validation `primary40` 중 P 적격 23게임·1,378턴(Hold 147, no-Hold 1,231). 1,757턴 전체와 혼용하지 않는다. Manifest·Validation SHA, 기존 H0c view lineage·L1 Validation gameId를 대조하며 Train·예약 Test payload는 읽지 않는다.
- 전임 placement 결과에 근거한 턴 시작 추정 상태의 보드·현재 조각·홀드 슬롯·첫 Next만 P 입력이다. Hold 사용 가능은 fresh-turn 가정이다. 기록된 턴 중 홀드 **시도**와 최종 배치는 사후 비교용이며 후보 주입·feature에 쓰지 않는다.
- 새 시드 실행 때와 같은 P830/scaler와 canonical tie-break. 기존 static 후보 생성 및 제자리에서 시작하는 시간 무시 도달성 코드를 재사용한다. 각 턴을 따로 초기화하고 후보 생성→점수 1회→도달 가능 키와 교집합을 사용한다. 중력·공격·입력 dispatch·A/T·closed-loop·학습·규칙 튜닝·제품/PVE 변경은 없다.
- 분해: `정적 Hold 후보 없음 / 도달성 제한 뒤 Hold 없음 / 둘 다 가능하지만 비홀드가 이김(동점 포함) / Hold 선택·다른 칸 / Hold와 칸 모두 일치`. 정확한 Human 배치 키가 빠졌는지는 별도 집계한다. 홀드/비홀드 최고점 차이는 둘 다 가능한 경우에만 표시한다. Stage별 recall/precision, confusion과 선택 없음·분모를 보여준다.
- 정적 후보에서 기존 Hold confusion과 목표 coverage를 재현해야 report가 저장된다. 고정 입력·코어·모델과 불일치 시 멈춘다. 실제 과거 시점의 관찰·홀드 가능/성공·장기 전략은 검증하지 못하며 자동 보정/승격은 없다.

## 실행과 확인

- `tetris-ml`, `.nvmrc`의 Node. 3절 합성 검사, 4절 `RUN_FULL=True`·처음 `REVISION="run1"`, 5절 결과. 사용자 Full은 학습 없는 1회 후보/점수 진단이다.
- 결과: ignored `data/ml-experiments/human-hold-selection-diagnosis/<revision>/full-report.json`. 기존 revision을 덮어쓰지 않는다. 읽기만 하려면 `RUN_FULL=False`, `READ_SAVED=True`. 새 학습 데이터·모델·스크립트 파일을 생성하지 않는다.

## 준비 검증 (2026-11-20)

- Notebook 구조·기본 Full 차단·합성 필터/동점/빈 후보·report 불일치 거부를 확인했다. 고정 입력 23게임·1,378턴의 분할·checksum을 검증했고 점수 계산은 슬롯 있음/없음과 Human Hold/no-Hold를 포함한 4턴에서만 반복했다. 정적 후보 수는 기존 L1 생성기와 일치했고 결과 그림을 렌더링했다.
- `npm run verify:ml` Node 35/Python 220, `bash scripts/verify.sh` 805 통과·기존 1 skip·실패 0. 링크/공백 및 입력 불변 검사 통과. 사용자 Full 미실행 및 결과 없음.
