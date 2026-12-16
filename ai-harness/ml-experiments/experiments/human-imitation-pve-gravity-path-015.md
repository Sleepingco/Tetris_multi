# 015 여섯째 조각: 소프트드롭을 줄여 자동 낙하 활용

## 질문과 범위

- Experiment ID: `human-imitation-pve-gravity-path-015`. 사용자 Full 및 분석 완료.
- [직전 경로·대기 비교](human-imitation-pve-path-timing-015.md)에서 같은 6입력 경로에 추가 대기를 0ms로 해도 마지막 회전 전에 같은 칸에 자동 고정됐다. **같은 시작 자세에서 아래로 내리기 버튼을 덜 누르면 목표에 닿는가?**
- 시드 `human-imitation-holdout-v1-015` 한 개의 여섯째 조각. 제안 35건·고정 5회·14,000ms 자세·P 목표·동결 P/A/T와 서버 100ms tick/중력/고정은 동일하다. 세 조건 모두 경로 지정 이후 모델 추가 대기 0ms다. 학습·데이터 수집·실제 PVE 변경 없음.

## 비교와 판정

- 대조: `rotate_ccw → move_right → soft_drop → soft_drop → rotate → hard_drop`. 후보는 소프트드롭 한 건 또는 두 건만 뺀 5입력·4입력 경로다. 자동 낙하는 모든 조건에서 원래대로 실행되며, 목표 높이를 기다리는 새 동작은 없다.
- Primary는 고정된 셀과 목표 셀의 정확 일치다. 계획/실제 입력 수, 자동 낙하 시점과 행, 마지막 회전의 적용·차단·취소, 실제 고정 위치 및 방식을 별도로 본다.
- 한 경로라도 성공하면 이 시작점에서 기존 서버 규칙으로 더 적은 입력이 가능한 사례다. 두 후보가 실패해도 시도한 조작 순서에만 해당한다. 전체 시간·경로 탐색이 아니므로 그 시점에서 모든 경로가 불가능하다고 판정하지 않는다. 보정 채택·정책 승격·확장 근거가 아니다.

## 실행

- [Notebook](../../../scripts/ml/notebooks/human_imitation_pve_gravity_path_015.ipynb)과 [기존 Node 러너](../../../scripts/ml/run-human-imitation-pve-smoke.cjs)를 사용한다. 스모크는 세 조건의 공통 입력 두 건(반시계 회전·오른쪽 이동)과 경로 정의를 확인하고 저장하지 않는다.
- Full은 `RUN_SMOKE=False`, `RUN_FULL=True`에서 한 번만 실행한다. 새 대조의 조작·고정이 기존 0ms 저장 결과와 일치해야 저장한다. 원본은 `data/ml-experiments/human-imitation-pve-path-timing-015/run1.json`, SHA-256 `abd244e497dc19aa8ec25b46ae4c567221e127d9e205084b7287a104ac7e2c69`.
- 산출물은 ignored `data/ml-experiments/human-imitation-pve-gravity-path-015/<REVISION>.json`이다. 원본·기존 결과를 덮어쓰지 않는다. 저장 결과만 볼 때는 `RUN_SMOKE=False`, `RUN_FULL=False`, `READ_SAVED_FULL=True`를 사용한다.

## 사용자 Full 결과

- 2회: 이전 대조와 동일. 마지막 회전 전에 15,300ms 자동 고정.
- 1회: 15,100ms에 시계 회전 적용, 15,400ms에 하드드롭으로 목표 일치.
- 0회: 시계 회전은 적용됐지만 15,100ms에 목표보다 두 행 위에 하드드롭 고정.

세 조건 모두 경로 개입 뒤 자동 낙하 한 번을 기록했다. 소프트드롭 1회 경로의 성공은 고정 경로 및 추가 대기 0ms에서만 확인했다. 저장 report SHA-256 `47fded37bae2c85740c491606a50acf375c359551db286164fec4cb74909fca8`. [다음 실험](human-imitation-pve-short-path-timing-015.md)은 같은 짧은 경로에 기존 T 대기를 복원한다.
