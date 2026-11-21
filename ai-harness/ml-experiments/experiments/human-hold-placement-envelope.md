# 홀드·비홀드 전체 배치에서 얻는 기회 비교

- ID `human-hold-placement-envelope` · MODE `analyze-result` · [Notebook](../../../scripts/ml/notebooks/human_hold_placement_envelope.ipynb). 사용자 Full 완료. 아래 준비 검증은 당시 기록이다.
- [이전 실험](human-hold-contextual-placement.md)의 1위 배치 차이는 개발 AP 0.1860→0.2048로 개선했지만 무보정 P 대비 Hold 정답 15→12였고 정확 배치 603→602였다. 다음 질문은 **1위 배치 아래에 있는 후보까지 보면 사람의 홀드 선택을 더 잘 구분하는가**다.

## 사용자 Full 결과 (2026-11-20)

- [저장 결과](../../../data/ml-experiments/human-hold-placement-envelope/run1/full-report.json) SHA `a5aa64d83ba8055e0af0fdb4288ef8472cdff9a3d24a41dad62595dddbcec8fc`. 1위 비교 대비 AP 0.2048→0.2128, Hold 정답 12→11, 오탐 33 동일, 정확 배치 602→600. Hold 분기에서 1위보다 줄을 더 지울 수 있는 턴은 Human Hold `18/147`, no-Hold `149/1231`이었다.
- 후보 미채택. [후속 코어 실험](hold-lock-timing-probe.md)은 학습 범위 밖에서 고정 직전의 시간 효과만 확인한다.

## 무엇을 고정하고 바꾸는가

- 기존 `buffer_train` 92게임·6,510턴과 `primary40` 개발 Validation 23게임·1,378턴. 기존 P·scaler·도달성·분기 안 P 1위와 동점 규칙을 보존한다. 이전 `placement_delta` 분류기 가중치와 Train 경계를 저장본에서 재사용하며 새 분류기는 1개만 학습한다.
- 각 분기의 기존 도달 가능한 모든 물리 배치 후보를 같은 시작 추정 보드 복제본에 `simulatePlacement()`로 한 수씩 적용한다. `getBoardMetrics()`에서 높이·구멍을 읽고 최대 줄 삭제·최소 높이·최소 구멍을 각각 요약한다. 서로 다른 배치에서 나온 최선값을 동시에 달성한다고 가정하지 않는다.
- 새 `placement_envelope`는 이전 모델의 입력에 **전체 후보 최선값의 Hold−no-Hold 차이 3개**만 추가한다. 이전과 같은 Train-only scaler·LogisticRegression·Train 오탐 한도 및 동점 처리 사용. 한 분기만 가능하면 기존 P 결정을 유지하고 AP/학습에서는 제외한다.
- 기회 표는 Human Hold/no-Hold별로 `각 분기에서 1위보다 줄을 더 지울 수 있는 턴`과 `Hold 쪽 상대 줄 삭제 차이가 커지는 턴`을 집계한다. 이것은 실제 행동을 바꾸거나 미사용 배치를 정답으로 넣는 것이 아니다.

## 평가 및 사용

- 주 비교: 두 분기가 있는 기존 개발 Validation의 Hold AP(전체 점수 순위의 정밀도·재현율 요약). 이전과 같은 기준으로 참/거짓 양성, F1, 정확한 Hold+배치 및 높은 보드(`Train` 높이 75% 분위수 이상) 보조 통계를 확인한다. 무보정 P도 참고로 표시한다. 기준선의 입력·행별 결과·지표가 다르면 저장하지 않는다. 자동 채택 또는 사후 threshold 설정 없음.
- `tetris-ml`, `.nvmrc` Node. 3절 합성 검사, 4절 `RUN_FULL=True`와 첫 `REVISION="run1"`, 5절 결과. 후보 수에 비례해 기존보다 더 오래 걸릴 수 있다. 256턴마다 진행률을 표시한다. `data/ml-experiments/human-hold-placement-envelope/<revision>/full-report.json`만 저장하고 기존 경로는 덮어쓰지 않는다. 저장본만 볼 때는 `RUN_FULL=False`, `READ_SAVED=True`다.
- 실제 사람의 턴 시작은 추정했으며, 시간·고정 임박·공격·장기 전략은 실험하지 않는다. 새 데이터·예약 Test payload·P/A/T 재학습·런타임/PVE·제품 통합·Git 반영은 없다.

## 준비 검증 (2026-11-20)

- 합성 core에서 분기 1위 0줄/다른 후보 1줄을 확인했다. 실제 학습·검증 표본 10턴의 1위 feature와 전체 후보 수가 이전 결과와 일치했다. 분류기 학습·Train cutoff·기준선 보존·report 변조 거부와 그래프/높은 보드 표는 합성 자료로 검증했다.
- `npm run verify:ml` 통과, `bash scripts/verify.sh` 805 통과·1 skip·실패 0. Notebook 빈 출력·기본 Full 차단, 원본/이전 모델·report checksum, 링크·공백을 검증했다. 실제 Full과 새 결과는 아직 없다.
