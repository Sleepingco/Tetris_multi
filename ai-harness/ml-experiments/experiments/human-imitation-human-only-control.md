# 동결 A 추가 학습 — 사람 전용 대조

[직전 A1/A2 실험](../../../docs/ai-ml/experiments/human-imitation-supervised-action-2026-12-08.md)의 질문 하나만 분리한다. 동결 A0, 새 사람 전용 A-Human, 저장 A1을 비교한다. A1을 재학습하지 않으며 A2, 자세 확장, 강화학습은 범위 밖이다.

- A-Human: 같은 동결 A/스케일러, CPU float32 1 thread, Adam `1e-4`, 기본 betas/eps, weight decay 0, gradient clip 1, 500회. 매 업데이트의 첫 사람 64행은 A1과 동일(이전 혼합 배치 전체 지문을 재구성해 검증). 두 번째 64행은 기존 엔진 시범 대신 같은 사람 Train에서 seed 8128로 독립 턴→행 균등 추출한다. 그룹별 교차 엔트로피 75:25 유지. 사람 Train만 사용, 기존 개발 Validation 23+31경기, 예약 Test 미사용. A1은 원본 SHA를 고정해 재사용한다.
- 승인 범위는 저장 후보를 포함한 신규 Final 시드 `hi4-human-control-v1-final-01..48` 한 묶음, 외부 공격 없이 최대 90고정. 기존 실험·본 묶음 내 seed/gameId/조각열·14조각 접두부 충돌 검사. 첫 하드드롭 제외/연속 좌우 6회 뒤 첫 제외, 8·32번째 조각 첫 제안은 기존 선택 규칙 그대로. 같은 동결 상태의 짝비교와 빈 보드 전체 경기를 분리한다. P·T·G 및 코어 불변, 평가 중 교사·보조 없음.
- 주 비교는 A-Human−A0(사람 추가 학습)와 A1−A-Human(같은 업데이트에서 사람 일부를 엔진 시범으로 교체). 어려운 상태 구제·손상·미고정과 시드 짝부트스트랩 2,000회(seed 129), 전체 목표율, 정상 손상, 50고정 전 자체 종료, 조작 리듬, 사람 40/20행 Hold F1·macro F1·게임 NLL을 보고한다. 엔진 효과는 같은 어려운 상태에서 순증 양성 3경기 이상·정상 하락 ≤2%p·조기 종료 증가 없음·40행 macro F1 하락 ≤0.02·100ms 미만 입력 비율 변화 ±3%p와 함께 판단한다. 구간이 0을 포함하거나 지표 방향이 엇갈리면 일반화 판단은 유보한다.
- 새 코드: [Notebook](../../../scripts/ml/notebooks/human_imitation_human_only_control.ipynb) 한 개. 이미 검증한 Notebook의 전처리·배치 생성·요약과 오프라인 브리지의 재생·안전 검사를 고정 SHA로 재사용한다. Full 1회, fit 1회, 결과는 ignored `data/ml-experiments/human-imitation-human-only-control/run1`. 운영 서비스, 기존 데이터/가중치, 저장본 및 Git 상태는 변경하지 않는다.
