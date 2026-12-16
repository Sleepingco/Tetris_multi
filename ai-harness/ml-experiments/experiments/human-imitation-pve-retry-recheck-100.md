# 벽 방향 재검사: 100시드 짝 비교

## 질문과 고정 범위

- Experiment ID: `human-imitation-pve-retry-recheck-100`. 사용자 Full 및 판독 완료.
- [004·010 재검사 비교](human-imitation-pve-retry-recheck.md)에서 두 반복 종료를 해결했다. 이 효과가 **실패를 골라서 본 경우를 넘어 재현되는지** 별도로 확인한다.
- 총 100개: 기존 `human-imitation-pve-frozen-v1-001`~`010`은 회귀 확인, 새 `human-imitation-pve-retry-holdout-v1-001`~`090`은 신규 평가다. 결과를 보기 전 고정하며, 새 시드 이름과 첫 14조각은 기존 개발 30개·이전 holdout 30개·확장 예약 10개·기존 평가 10개·별도 스모크 및 다른 새 시드와 겹치면 중단한다.
- 시드별 동일 조각 순서로 기존 보정과 재검사 보정을 각각 최대 30고정 또는 1,500 tick 실행한다(최대 6,000개 배치 기회). P/A/T·시간 샘플링·100ms tick·중력·나머지 보정·반복 한도를 유지한다. 학습·수동 경로·실제 PVE 변경 없음.

## 평가 기준

- Primary: **새 90개에서 목표 도달 수 / 2,700**을 조건별로 비교한다. 기존 10개는 별도 /300이다. 이미 고른 실패 케이스를 새 시드 성능으로 합산하지 않는다. 완료 고정 중 목표 일치만 보면 중단이 가려지므로 사용하지 않는다.
- 부지표: 시드별 두 조건의 목표 수 차이(개선/동일/악화), 잘못 고정과 미고정, 반복 종료와 30개 완료, 전송 후 거부와 시스템 종료. 새 묶음에 순개선이 없거나 거부·시스템 오류가 있으면 개선으로 채택하지 않는다. 순개선만으로도 자동 채택하지 않고 최악의 악화 사례 및 실패 유형을 함께 판단한다.
- 기존 10개 대조의 전체 trace를 [10시드 저장본](human-imitation-pve-frozen-new-seeds.md)과, 004·010은 양쪽 trace를 [2시드 저장본](human-imitation-pve-retry-recheck.md)과 정확히 대조한다. 어느 하나라도 다르면 저장하지 않는다.
- 가상 서버 clock의 상대 없는 단독 실행이다. 실제 상대 공격·사람 모방 정확도·승률·제품 승격은 판단하지 않는다.

## 실행과 재현

[Notebook](../../../scripts/ml/notebooks/human_imitation_pve_retry_recheck_100.ipynb)과 [기존 러너](../../../scripts/ml/run-human-imitation-pve-smoke.cjs)를 재사용한다. `RUN_FULL=True` 기본에서 **모두 실행**하면 Full을 실행한다. 별도 Smoke 없음. 신규 보고서는 ignored `data/ml-experiments/human-imitation-pve-retry-recheck-100/<REVISION>.json`에 저장한다. 결과만 볼 때는 `RUN_FULL=False`, `READ_SAVED_FULL=True`; 기존 결과를 덮어쓰지 않는다. 실행 지문·모델 지문과 참조 두 보고서의 SHA를 저장한다.

## 사용자 Full 결과

기존 10개는 268/300→292/300. 새 90개는 2,520/2,700→2,577/2,700(7개 개선·83개 동일·0개 악화), 반복 종료 3→0, 미고정 76→18. 전송 후 거부와 시스템 종료는 양쪽 0. 저장 SHA-256 `14cf44669c8e23a725934a407385d23fbd3013c04059115700a7df5494f8d98f`. [사람 기록 비교](human-imitation-pve-retry-human-comparison.md)는 이 결과를 입력으로 재사용하되 모방 개선은 별도 질문으로 남긴다.
