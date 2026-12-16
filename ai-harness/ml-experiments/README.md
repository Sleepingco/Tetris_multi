# ML Experiment Harness

이 하네스는 에이전트가 **현재 질문 하나를 검증하고, 결과를 설명하고, 승인 경계에서 멈추게 하는** 작업 규칙이다. 실험 이력을 여기에 누적하지 않는다.

## 현재 작업의 원천

- 목표·진행 단계·다음 작업: [AI 계획](../../docs/ai-ml/strategy/ai-plan.md).
- 모델·입출력·실행 책임: [계층형 모방 구조](../../docs/ai-ml/contracts/human-imitation-policy-architecture.md).
- 판단 근거: [2026-11-15 연구 재검토](../../docs/ai-ml/experiments/ai-research-review-2026-11-15.md).
- 과거 실험: [역사 목차](../../docs/archive/ai-ml/README.md), 해당 실험 명세와 run record.

현재 설계는 학습 배치와 목표 조건 조작·시간을 연결한다. 설계 문서는 학습·runtime 실행 승인이 아니다. 단계 상태와 다음 작업은 AI 계획만 갱신하고 이 안내에 복제하지 않는다.

## 최소 읽기 경로

1. [AGENTS.md](../../AGENTS.md), 이 안내, AI 계획의 현재 단계.
2. [constraints](constraints.md), 현재 실험 명세 **하나**.
3. [workflow](workflow.md)와 [verification](verification.md)의 현재 MODE 절.
4. 설명이 필요하면 [teaching guide](../guides/teaching-style.md), 모델 판단이면 [AI 분석](../tasks/ai-analysis.md).
5. 정의를 실제 재사용하는 과거 Notebook/근거만 추가로 읽는다. 모든 과거 명세·migration 기록을 일괄 로딩하지 않는다.

문서 설계 요청은 documentation/AI 분석 모드다. 존재하지 않는 실험 명세를 지어내거나 MODE를 설정해 학습을 시작하지 않는다.

## MODE와 권한

| MODE | 허용 범위 | 중단 지점 |
| --- | --- | --- |
| `implement-smoke` | 실행 가능한 Notebook, 내부 assert, 필요한 작은 합성 연결 검사 | 사용자 Full 인계 |
| `run-full` | 승인된 cohort·예산·출력의 Full | 고정 report 보존 |
| `analyze-result` | 저장 report 검증·해석 | 다음 질문/결정 제안 |
| `freeze-audit` | 명시된 후보의 재현·추론 계약 감사 | 개발 동결 판단; 제품 승격은 별도 |

구현 기본 MODE 이름은 `implement-smoke`를 유지한다. **신규 ML 실험 Notebook은 Full-only이며 `RUN_FULL=True`를 기본으로 한다**(2026-11-27 사용자 결정). 별도 Smoke 셀·실행을 만들지 않되 내부 assert와 필수 회귀 검증은 유지한다. 기존 Notebook과 증거에는 소급하지 않는다. MODE·환경변수·`RUN_FULL=True` 자체는 에이전트의 Full 실행 권한이 아니다.

Offline core bridge/runner는 규칙 재사용이다. 실제 PVE service·ticker·UI 변경은 [implementation](../tasks/implementation.md)과 AI 분석의 별도 승인 범위이며 실험 MODE에 슬쩍 포함하지 않는다.

## 호출과 산출물

호출에는 현재의 실제 명세 경로와 MODE를 지정한다. 분석에는 report 경로도 전달한다. 긴 공통 규칙을 매번 프롬프트로 복사하지 않는다.

새 실험은 [template](experiments/_template.md)의 질문·재사용·예산·한계·판정/중단 조건을 채운다. 구현하지 않은 비교를 실행 셀로 제공하지 않는다. 다음 단계 파일을 미리 여러 개 만들지 않는다.

- 실험 구현·작은 검증: [scripts/ml/notebooks/](../../scripts/ml/notebooks).
- 기존 테스트·fixture: [scripts/ml 안내](../../scripts/ml/README.md). 제목/문자열 계약 검사도 보존한다.
- 장기 로컬 결과: ignored `data/ml-experiments/<experiment-id>/`; 데이터와 모델은 각각 `data/datasets/`, `data/models/`.
- 임시 검사만 /private/tmp 사용. 추가 verify 복사본을 만들 때 목적·경로·학습 미편입을 먼저 설명한다.
- 상태는 구현/사용자 Full/분석/개발 artifact/자체 실행/체험을 구분한다. 하나의 pass로 모두 완료 처리하지 않는다.

모델명과 추론 수준은 계약에 고정하지 않는다. 실행 환경과 사용자 선택을 따른다.
