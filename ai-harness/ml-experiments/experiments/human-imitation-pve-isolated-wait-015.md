# 015 여섯째 조각: 첫 회전·소프트드롭 대기 분리

## 질문과 방법

- Experiment ID: `human-imitation-pve-isolated-wait-015`. 구현·스모크·승인 Full 1회·결과 해석 완료.
- [직전 비교](human-imitation-pve-short-path-timing-015.md)에서 5입력 경로는 0ms에서 성공했고 기존 T 전체 대기에서 실패했다. **첫 회전의 289ms 또는 소프트드롭의 367ms 하나만으로도 결과가 바뀌는가?**
- 시드 `human-imitation-holdout-v1-015`의 여섯째 조각, 세 조건. 동일한 14,000ms 자세·목표·P/A/T·입력 순서(`rotate_ccw → move_right → soft_drop → rotate → hard_drop`), 100ms 서버 tick·중력·자동 고정·입력 검사를 사용한다. 학습 0회.
- 조건: 전부 추가 대기 0ms / 첫 반시계 회전의 T 대기만 적용 / 소프트드롭의 T 대기만 적용. 나머지 조작은 모두 0ms로 예약한다. 조작 모델이 선택한 경로가 아니라 진단용 고정 경로다.

## 실행·판정

- [Notebook](../../../scripts/ml/notebooks/human_imitation_pve_isolated_wait_015.ipynb)이 [기존 러너](../../../scripts/ml/run-human-imitation-pve-smoke.cjs)를 재사용한다. 기본 실행은 앞 두 입력의 스모크만 한다. `RUN_SMOKE=False`, `RUN_FULL=True`로 세 조건을 한 번 비교한다.
- 직전 Full report SHA `a4062d40ed40c50232f65e11c85dd5b0d9cbff29194395ac13d110cd0ba2c304` 및 0ms 성공의 전체 입력·중력·고정 일치를 확인한다. 선택된 대기만 예약됐는지 확인하고, ignored `data/ml-experiments/human-imitation-pve-isolated-wait-015/<REVISION>.json`에 저장한다. 기존 결과를 덮어쓰지 않는다.
- Primary: 실제 고정 셀과 목표 셀의 정확 일치. Secondary: 적용된 입력, 신규 차단·취소, 실제 전송·고정 시각과 검사 당시 위치.
- 한 조건만 실패하면 나머지 대기가 0ms일 때 해당 대기 한 건으로 결과를 바꿀 수 있다는 뜻이다. 두 조건 모두 성공하면 단독 효과로는 설명하지 못했다. 두 대기의 조합이나 이후 입력의 대기는 이번에 검증하지 않는다.
- 다른 시드·대기 설정·사람다운 리듬·제품 승격에는 일반화하지 않는다. 결과만 읽을 때는 `RUN_SMOKE=False`, `RUN_FULL=False`, `READ_SAVED_FULL=True`다.

## Full 결과

| 적용한 추가 대기 | 마지막 회전 적용 | 하드드롭 고정 | 목표 도달 |
| --- | ---: | ---: | --- |
| 없음 | 15,100ms | 15,400ms | 성공 |
| 첫 반시계 회전만 289ms | 15,300ms | 15,600ms | 성공 |
| 소프트드롭만 367ms | 15,400ms | 15,700ms | 성공 |

세 조건 모두 5개 입력이 적용됐고 마지막 회전의 검사 자세는 행 37·열 8·회전 3으로 같았다. 이전 0ms 성공 조건의 조작·중력·고정이 정확히 일치했고, P/T·A 모델 checksum도 일치했다. 저장 `run1.json` SHA-256은 `42aace2a24355ee66845745cfe82e9c3704e3be007442cde03af68065ddcf0a9`다.

**각 대기 단독으로는 직전 기존 T 전체의 실패를 재현하지 못했다.** 두 대기의 조합만으로 실패할 수 있는지는 아직 확인하지 않았다. 이를 확인하려면 기존 경로에서 첫 회전과 소프트드롭 두 건에만 대기를 적용하고 이후는 0ms로 둔 조건을 별도로 승인받아 비교한다. 그 비교는 이번에 실행하지 않았다.
