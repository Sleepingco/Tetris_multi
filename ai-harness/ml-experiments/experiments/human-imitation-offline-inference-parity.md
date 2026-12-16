# Human 모방 AI — Python↔TypeScript 오프라인 추론 일치 검증

- `human-imitation-offline-inference-parity` · `implement-smoke` · 추론 호환성만 검증. 실제 Full rollout·학습·제품 통합은 범위 밖이다.
- 기준: [동결 감사](../../runs/human-imitation-freeze-audit-2026-11-20.md)의 기존 P/T와 A 6,224 updates. Python은 기존 Notebook 정의, TypeScript는 읽기 전용 JSON 추론과 동일 관측의 feature 변환만 사용한다.
- 입력: 기존 `buffer20-v1` 코어가 만든 40×10 보드와 같은 배치 후보·도달 가능 key. 짧은 synthetic prefix와 seed/counter를 건넨다. 기존 사람 표본·예약 Test split·live log는 열거나 변경하지 않는다. 모델 SHA를 양쪽에서 확인하며 전후 파일이 불변이어야 한다.

## 결과 확인 전 고정한 기준

| 경계 | 비교와 통과 조건 |
| --- | --- |
| P: 위치와 Hold | 같은 후보의 모든 logit 절대 오차 `≤1e-10`, 최고 도달 후보 key 및 Hold 여부 일치. exact tie는 Python처럼 원래 ASCII key 순서의 첫 항목. 허용 오차는 순위를 바꾸는 규칙이 아니며 실제 선택 불일치는 실패다. |
| A: 다음 조작 | 목표·이력 인코더를 따로 대조하고, float32 PyTorch와 7개 확률 절대 오차 `≤2e-5`, action index·이름 정확히 일치. 시작·0ms·회전·Hold 시도 뒤와 8개를 넘는 이력을 검사한다. |
| T: 대기 | 같은 선택 action에서 16개 확률 절대 오차 `≤1e-10`, SHA-256 기반 seeded draw 및 선택 ms 정확히 일치. CDF 경계는 오른쪽 구간, 첫 타이밍은 미학습으로 `null`, 실제 0ms는 `0`과 구분한다. |

작은 고정 seed/fixture 비교다. 저장된 전체 30 stream은 재실행하지 않는다. 가중치·기존 Notebook·런타임/PVE·DB·데이터·의존성·Git은 변경하지 않는다. [예약 사전 검증](../../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md)과 별개이며, 세 실행 보정의 순서·실제 dispatch trace·artifact 복구·CPU 예산은 이 테스트에서 보증하지 않는다.

## 실행

[검증 Notebook](../../../scripts/ml/notebooks/human_imitation_offline_inference_parity.ipynb)을 `tetris-ml` 커널에서 모두 실행한다. 저장된 두 가중치와 기존 기준 Notebook·ignored 참조 산출물이 필요하다. `.nvmrc`의 Node로 server build를 한 뒤 작은 코어 표본을 비교한다. 결과는 Notebook의 pandas 표와 Matplotlib에 표시하며 새 report나 모델을 저장하지 않는다. 가중치나 비교가 불일치하면 중단한다.

## 결과 (2026-11-24)

- `offline_inference_smoke_passed`: [TypeScript 추론](../../../scripts/ml/humanImitationOfflineInference.mts)은 Python과 동일한 배치와 Hold 후보 key를 반환했다. 보드 3개·배치 후보 총 104개·조작 15건·타이밍 표본 12건. 최대 절대 오차는 P `1.33e-15`, A `1.59e-7`, T `3.33e-16`이다. 추론 파일은 Node로 직접 불러오며 배포 산출물에 넣지 않는다.
- 실제 T 가중치에서 0ms와 3,437ms를 선택하는 결정적 시험 난수를 추가로 찾아 두 엔진을 대조했다. 이 값은 빈도를 측정한 것이 아니다. 첫 행동의 `null`은 0ms와 다르다. 손상 SHA·후보 순서 오류·잘못된 이력/확률은 거부했다. 두 모델 파일 SHA는 전후 동일했다.
- Notebook 전체 코드 셀·nbformat 검증 통과. `bash scripts/verify.sh`는 816 pass·1 skip·0 fail, 실행 출력 없는 소스 복사본의 `npm run verify:ml`은 Node 35개·Python 220개 통과. 배포 빌드에 오프라인 추론 파일이 없음을 확인했다.
- `modelFitCount=0`, `productionIntegration=false`. 이번 비교에서는 대기값이나 예약 상한을 바꾸지 않았다. 이후 [PVE 서버 스모크](../../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#동결-모델-pve-서버-스모크-2026-11-24)에서 3,437ms의 예약·취소를 검증했다. 실행 보정 뒤 선택된 조작과 타이밍 연결은 별도 범위다.
