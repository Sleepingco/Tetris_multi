# 인간 모방 P·A 공유 인코더 — Full 결과

- 2026-12-01 · `human-imitation-shared-encoder` / `run1` · `implement-smoke` 내부 검사 → 사용자 승인 `run-full` 1회 → `analyze-result`.
- 결론: **`keep_frozen_baseline`**. 조작 오차를 공유 인코더에 전달한 후보는 채택하지 않는다. 동결 P/A/T·제품·서버 실행 방식은 바꾸지 않았다.
- [실험 명세](../ml-experiments/experiments/human-imitation-shared-encoder.md) · [새 폴더의 source Notebook](../../scripts/ml/shared-encoder/notebooks/human_imitation_shared_encoder.ipynb).

## 비교와 검증 경계

`detach`와 `joint`는 같은 구조·가중치 초기값·턴 순서로 시작했다. 두 조건에서 P와 A는 모두 학습하고, `joint`에서만 A의 오차를 보드 인코더까지 전달했다. 1A의 동결 P 점수는 과거 기준선 재현에만 사용하고 학습 정답으로 쓰지 않았다. T는 학습하지 않았다.

- Train 40행 **92경기 · 6,510턴 · 49,779개 행동 · 301,644개 후보**. Validation 40행 **23경기 · 1,378턴 · 10,738개 행동 · 63,196개 후보**. 두 split 모두 빈 후보·singleton·정답 후보 누락 0. 예약 Test는 열지 않았다.
- CPU float32·단일 스레드·PyTorch 2.15.0·Node 24.18.0. 두 조건 각각 8 epoch·1,632 updates, fit 경고 0. 초기 상태 SHA `17b59a3da324c6da547e1807112ad33596ac0a0ef5d39666988e43450a09f93a`; 배치 순서 SHA `c92a811dde64daea905744db7996931438afcda30ed15b8ab8d7aa5f9612ade9`.
- 기존 P의 검증 Hold 적중·오탐·정확 배치 `15/36/603`을 동일한 도달 후보로 재현. 두 후보 임계값은 Train 오탐 예산 128건 안에서만 고정했다. Train 적중/오탐은 `detach 97/125`, `joint 89/127`이다. 개발 Validation에서 threshold나 epoch를 바꾸지 않았다.

## 결과

배치 지표는 Validation 1,378턴의 Train 임계값 적용 결과다. 조작 지표는 같은 10,738행에 사람의 목표와 과거 버튼이 주어진 오프라인 예측이다. `P의 Hold 적중`과 `A가 다음 버튼 Hold를 맞힌 비율`은 서로 다른 과제다.

| 지표 | 현행 동결 P | 대조군 detach | 후보 joint |
| --- | ---: | ---: | ---: |
| 사람 Hold 적중 / 147 | 15 | 17 | 15 |
| 비홀드에서 Hold 오탐 / 1,231 | 36 | 37 | 38 |
| Hold 분기와 네 칸 모두 일치 / 1,378 | 603 | 640 | 635 |
| 다음 버튼 7종 macro F1 | — | 61.73% | 62.21% |
| 다음 Hold 버튼 재현율 | — | 36.05% | 34.01% |
| 다음 하드드롭 버튼 재현율 | — | 87.88% | 88.10% |
| Validation P NLL (낮을수록 좋음) | — | 2.1965 | 2.2073 |
| Validation A NLL (낮을수록 좋음) | — | 0.7296 | 0.7236 |

공동 후보는 전체 조작 macro F1과 A의 확률 손실이 소폭 좋아졌지만, Hold 버튼 재현율은 **3/147 = 2.04%p 하락**해 2%p 허용폭을 넘었다. 이 항목이 경계에 가까워도 배치 판정은 따로 미달했다. 임계값을 적용하지 않은 경우에도 `detach → joint`의 Hold 적중은 19→20이지만 오탐 46→52, 정확 배치 640→633이었다. 임계값 하나만이 채택 실패의 이유는 아니다.

Hold 적중의 경기별 차이는 2경기 개선·20경기 동일·1경기 악화이며, 가장 큰 하락은 G15의 4건이다. 정확 배치는 8경기 개선·5경기 동일·10경기 악화였다. 결과는 단일 초기화·반복 사용한 개발 검증에 한정한다. 모든 공유 인코더를 기각하거나 실제 게임 강도를 평가한 것이 아니다. 두 새 조건의 동일 데이터 대조로 공유 학습의 효과를 읽고, 다른 데이터·구조의 동결 P는 실용 기준으로만 사용한다.

## 재현과 보존

- [Full report](../../data/ml-experiments/human-imitation-shared-encoder/run1/full-report.json): `558fd1c43963c43dc68bf3e4126aaa67df01eb4fd5ba51562b19a7c1043fefa1`
- [Executed Notebook](../../data/ml-experiments/human-imitation-shared-encoder/run1/executed-full.ipynb): `d59b0e70c221763235614ab8786b0c0b0663732f4f6e6126e5664cca88cedddc`
- `detach-weights.pt`: `3fc682ffd56f4bc0a46f2f5ab433bffecc4a2282c34aea43b57c5a427ff2fde4`; `joint-weights.pt`: `9a104a98642ebff91b6b2f769bec2d15456798a92b75f575a8d8f9ed56a9c19e`.
- source Notebook은 출력과 실행 번호가 없고, 결과 파일은 ignored 저장소에만 있다. 같은 revision을 덮지 않는다. 결과만 다시 열 때는 `RUN_FULL=False`, `READ_SAVED_FULL=True`, `REVISION="run1"`을 쓴다.
- Notebook 내부 검증, 저장 보고서 재집계, 가중치 checksum·독립 재로드, 실행본 그래프 2개·오류 0, 원본 SHA 불변 확인. `npm run verify:ml` Node 35·Python 220, `bash scripts/verify.sh` compiled 824 통과·2 skip·0 fail. Full 학습을 반복하지 않았다.

**중단 지점:** 같은 seed의 학습·해석을 마쳤다. 세 사전 판정 조건 모두 미달이므로 다른 초기값 학습, 새 시드 코어 rollout, 타이밍 공동 학습 또는 PVE 연결을 실행하지 않았다.
