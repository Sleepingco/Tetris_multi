# 015 여섯째 조각: 성공한 짧은 경로에 T 대기 복원

## 범위와 질문

- Experiment ID: `human-imitation-pve-short-path-timing-015`. 사용자 Full 및 분석 완료.
- [직전 비교](human-imitation-pve-gravity-path-015.md)에서 소프트드롭 1회가 포함된 5입력 경로가 추가 대기 0ms에서 목표에 닿았다. **그 경로를 기존 T의 대기로 실행해도 목표에 닿는가?**
- 시드 `human-imitation-holdout-v1-015`의 여섯째 조각 1개, 2조건. 14,000ms의 자세·목표, 그 전의 35개 제안과 5개 고정, 동결 P/A/T, 서버 100ms tick·중력·자동 고정·입력 검사를 유지한다. 학습 0회.

## 실행 계약

- 고정 경로는 `rotate_ccw → move_right → soft_drop → rotate → hard_drop`. 진단에만 지정하며 실제 조작 모델 A의 선택을 개선했다는 증거가 아니다.
- T는 두 조건 모두 지정된 조작에 대해 계산한다. `model`만 그 대기를 예약에 적용하고 `zero`는 추가 0ms를 사용한다. 같은 난수 순서를 사용하되 실제 실행 시각·자세·취소가 달라질 수 있다.
- [Notebook](../../../scripts/ml/notebooks/human_imitation_pve_short_path_timing_015.ipynb)은 [기존 오프라인 러너](../../../scripts/ml/run-human-imitation-pve-smoke.cjs)를 그대로 사용한다. Smoke는 두 조건의 첫 두 입력까지만 확인하고 저장하지 않는다.
- Full: `RUN_SMOKE=False`, `RUN_FULL=True`. 직전 0ms 성공의 저장 report SHA `47fded37bae2c85740c491606a50acf375c359551db286164fec4cb74909fca8`를 확인한다. 0ms 조건의 조작·중력·고정이 저장된 1회 조건과 정확히 일치할 때만 ignored `data/ml-experiments/human-imitation-pve-short-path-timing-015/<REVISION>.json`에 쓴다. 원본·이전 결과는 덮어쓰지 않는다.
- 결과만 볼 때는 `RUN_SMOKE=False`, `RUN_FULL=False`, `READ_SAVED_FULL=True`와 저장 시의 `REVISION`으로 읽는다.

## 해석

- Primary는 목표 셀과 실제 고정 셀의 일치다. 고정 시각·방식, 최초 차단·취소된 조작, 예측·예약 대기, 실제 전송 시각과 검사 당시 자세를 함께 본다.
- 둘 다 성공하면 이 경로는 T를 유지해서도 도달 가능하다. 0ms만 성공하면 **이 경로에서** T 대기와 게임 물리의 상호작용이 목표 도달 여부를 바꾼다. 0ms가 기존 결과를 재현하지 못하면 비교를 저장·해석하지 않는다.
- 일반화·제품 승격·학습·실행 보정·다른 시드는 이번 범위 밖이다.

## 사용자 Full 결과

0ms 조건은 기존의 5입력과 15,400ms 목표 고정을 그대로 재현했다. 기존 T는 첫 회전 289ms와 소프트드롭 367ms를 예약했고, 소프트드롭이 15,300ms에 적용된 뒤 시계 회전 예약 전에 15,500ms에 목표 밖으로 자동 고정됐다. 시계 회전의 128ms는 제안됐으나 예약하지 못했다. 저장 SHA-256 `a4062d40ed40c50232f65e11c85dd5b0d9cbff29194395ac13d110cd0ba2c304`. [후속 실험](human-imitation-pve-isolated-wait-015.md)은 첫 회전과 소프트드롭의 대기를 한 건씩 적용한다.
