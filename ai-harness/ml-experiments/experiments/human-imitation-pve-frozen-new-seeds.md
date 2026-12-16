# 동결 P/A/T의 새 시드 실행 기준선

## 개발 기준선 동결

- Experiment ID: `human-imitation-pve-frozen-new-seeds`. 2026-11-27 로컬 동결 감사 및 사용자 Full·저장 결과 분석 완료.
- [11월 20일 모델 동결](../../runs/human-imitation-freeze-audit-2026-11-20.md)의 P/T와 6,224-update A를 그대로 사용한다. 기존 목표 불일치 하드드롭 검사, 거부된 좌우 이동 반복 제외, 대체 하드드롭 재검사 및 T 대기를 유지한다. 015의 고정 경로, 개별 대기 조작, 추가 Hold 보정은 포함하지 않는다.
- Node `v24.18.0`. 지문은 러너·오프라인 추론·조각 순서 생성 코드와 관련 원본 하나, `.nvmrc`·lockfile·서버 빌드 출력 파일의 경로와 bytes를 결정적으로 해시한다. 러너는 스모크·Full 전후 지문과 모델 불변성을 검사한다. 기존 모델과 게임 구현을 수정하지 않았다.

| 항목 | SHA-256 |
| --- | --- |
| 실행 지문 | `4182cb90eb6a1a87b823d1c352709adf04eae909f6c759a12b439879f7c0e96d` |
| P/T 모델 (묶음의 A는 사용하지 않음) | `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f` |
| 조작 A 모델 | `3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60` |
| 독립 프로세스 스모크 출력 2회 | `15e052da03469b530ca8182128e6b262a3986016b878005ab9cade5981448412` |

스모크에서 별도 시드 3/3 고정이 정확했고 양쪽 실행의 출력이 같았다. 틀린 실행 지문은 거부했다. 이는 로컬 개발 기준선이고, 독립 Human Test·제품 승격·새 clone 복구 증거가 아니다. 원본 가중치 둘은 ignored 경로 그대로이며 Git commit·배포는 수행하지 않는다.

## 새 시드 실행 계약

- Full은 고정 `human-imitation-pve-frozen-v1-001`~`010`, 시드당 최대 30고정 또는 1,500 tick이다. 스모크는 별도 `human-imitation-pve-frozen-smoke-v1-001`에서 3고정까지만 실행한다. 기존 개발 30·이전 holdout 30·기존 확장 예약 10과 새 시드 이름 및 첫 14조각(두 bag)이 겹치지 않는지 확인한다. 결과를 보고 시드를 고르지 않는다.
- 비교 대상은 모델의 자체 목표를 실행하는 **동결 기준선 하나**다. 서버 Match·ticker·입력/중력 규칙을 재사용한 가상 100ms tick이며 능동적 상대 입력과 공격이 없다. 기존 `--paired`에서 `015_WRONG_LOCK_NOT_REDUCED`로 막힌 양쪽 비교는 그대로 두며 이번 실험은 그 gate를 통과시켰다는 증거가 아니다.
- Primary: **목표 도달 / 300개 계획 기회**. Secondary: 고정된 조각 중 목표 일치, 30고정 도달 시드 수, 시드별 목표 불일치·미고정 기회·종료 사유, 입력 차단/취소/전송 후 거부, 보정 횟수. 예: 20고정 중 19도달이면 primary는 19/30이다.
- 잘못된 고정, 게임오버, 입력 예산 종료와 시스템 오류를 분리한다. 전송 후 거부·시스템 오류가 있으면 개발 기준선으로 수용하기 전에 분석한다. 특정 성공률의 자동 pass 기준은 없고 사람 모방 정확도·승률과 비교하지 않는다.

## 재현

[Notebook](../../../scripts/ml/notebooks/human_imitation_pve_frozen_new_seeds.ipynb)의 기본은 별도 시드 스모크만 실행한다. 새 Full은 `RUN_SMOKE=False`, `RUN_FULL=True`로 모두 실행한다. 저장 경로는 ignored `data/ml-experiments/human-imitation-pve-frozen-new-seeds/<REVISION>.json`; 기존 결과를 덮어쓰지 않는다. 결과만 볼 때는 `RUN_SMOKE=False`, `RUN_FULL=False`, `READ_SAVED_FULL=True`와 저장한 revision을 고른다. 가중치 또는 실행 코드가 달라지면 옛 지문을 자동으로 갱신하지 않고 별도 기준선으로 구분한다.

## 사용자 Full 결과

목표 일치 268/300(89.3%), 완료 배치 중 목표 일치 268/271(98.9%), 상한 도달 8/10, 전송 후 거부 0. 004는 2고정, 010은 29고정 뒤 각각 벽 방향 반복으로 종료됐다. 007·008에서는 총 3개가 목표 밖으로 고정됐다.

저장 결과와 기존 실행 지문은 그대로 보존한다. [004·010 후속 실험](human-imitation-pve-retry-recheck.md) 때문에 현재 러너의 지문은 달라졌다. 기존 Notebook은 저장 결과 읽기로 사용하고 옛 Full을 재실행할 때는 격리된 작업 경로에 당시 러너 원본을 복원해야 한다. 원본은 기존 보고서와 같은 증거 디렉터리의 ignored `frozen-runner.cjs`에 있다.
