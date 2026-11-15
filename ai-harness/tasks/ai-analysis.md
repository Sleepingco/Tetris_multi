# AI Analysis Mode

이 모드는 규칙 기반 AI, feature 추출, 데이터셋 준비, ML 평가처럼 결과를 비교하고 검증해야 하는 AI 작업에 사용한다.
LLM 코칭 문구 작성이나 게임 규칙 구현을 대신하는 모드는 아니다.

## 목표

- AI가 해결할 문제와 성공 기준을 먼저 정의한다.
- 게임 상태, AI 판단, 게임 규칙의 책임을 분리한다.
- 같은 입력으로 같은 결과를 재현할 수 있게 만든다.
- 복잡한 모델보다 설명 가능한 baseline을 먼저 둔다.

## 입력

- 현재 AI 단계와 작업 목표
- AI가 읽는 state 또는 dataset schema
- AI가 반환하는 결과 계약
- 비교할 baseline과 평가 지표
- 현재 변경에서 허용된 통합 범위

## 출력 형식

1. 목표 또는 가설
2. 입력과 출력 계약
3. 비교 baseline
4. 최소 구현 또는 실험
5. 평가 지표와 결과
6. 위험 요소와 fallback
7. 재현 및 검증 방법

## 공통 설계 원칙

- AI는 직렬화 가능한 데이터만 읽고 DOM, Canvas, Socket.IO, 브라우저 타이머에 의존하지 않는다.
- 게임 규칙은 기존 `core`가 결정하고 AI는 후보 생성, 평가, 선택만 담당한다.
- 입력 board와 game state를 직접 변경하지 않는다.
- 점수 weight와 model parameter를 영구적인 게임 규칙처럼 취급하지 않는다.
- 후보 정렬과 동점 처리 규칙을 명시해 결과를 결정론적으로 만든다.
- 추론 실패 시 heuristic 또는 안전한 기본 정책으로 이어지는 fallback을 둔다.

## 규칙 기반 AI 확인 항목

- 모든 후보가 실제 게임 규칙상 유효한가
- 같은 입력에서 후보 목록과 선택 결과가 같은가
- simulation이 원본 state를 mutate하지 않는가
- evaluator가 score와 score 근거를 함께 제공하는가
- 빈 후보, game over 인접 상태, hold 사용 같은 경계 조건이 정의되어 있는가

## 데이터와 ML 작업 확인 항목

- feature 이름과 의미, `schemaVersion`, 데이터 `source`가 기록되는가
- 학습/검증 데이터가 같은 `gameId`에서 섞이지 않는가
- 미래 결과나 label 정보가 feature에 섞이는 leakage가 없는가
- 조작 과제의 예측 시점, 관측 이력과 다음 행동·대기시간 label이 구분되는가
- hold 직전/직후 상태와 사용 제한, 교체 후 재계획을 검증하는가
- ruleset·좌표·관찰 단계·시간 출처·입력 누락·성공 여부가 설명되는가
- `NaN`, `Infinity`, 누락값과 잘못된 board를 처리하는가
- 모방 목표에 맞는 baseline과 지표가 있는가. Heuristic은 별도 gameplay/실행 비교 기준이며 모방 성공의 필수 승률 기준이나 Human 정답이 아니다.
- model version, feature version, 실행 조건으로 결과를 다시 만들 수 있는가

## 현재 프로젝트 단계

- 현재 범위와 선행 조건은 `PLAN.md`와 `docs/ai-ml/strategy/ai-plan.md`를 먼저 확인한다.
- 초기 PVE 단계 계획의 역사적 근거가 필요할 때만
  `docs/archive/ai-ml/plans/ai-pve-plan.md`를 확인한다.
- `boardMetrics -> placementGenerator -> simulatePlacement -> heuristicEvaluator`의
  순수 모듈 흐름은 현재도 재사용하는 분석 기준이다.
- PVE 기본 정책은 heuristic이다. 현재 사용자 선택형 Experimental V4와
  fallback은 실제 지원 ruleset을 확인한다. buffer20-v1의 기존 V4는 호환되지 않아
  명시적 heuristic fallback을 사용한다. 실험 결과만으로 기본 정책을 바꾸지 않는다.
- Python AI 서버, 강화학습, LLM 코칭은 별도 승인이 없는 한 현재 작업에 섞지 않는다.
- Human 모방의 현재 구조는 [설계 계약](../../docs/ai-ml/contracts/human-imitation-policy-architecture.md)을 따른다. 학습 배치와 목표 조건 조작·시간을 분리해 검증하되, 연결 평가에는 예측 목표·자체 이력을 사용한다. 과거 V4 artifact를 필수로 쓰지 않는다.

## 반복 ML 실험 라우팅

Placement dataset, Notebook, feature, pair weighting 또는 sklearn 평가를 반복 실행하는 작업은 이 파일에 세부 계약을 복제하지 않는다.

[ML 안내](../ml-experiments/README.md)의 MODE별 읽기 경로를 따른다. 이번 작업에서 확인했고 변경되지 않은 공통 지침은 반복해서 읽지 않는다.
기본 MODE는 `implement-smoke`다. Full 실행과 결과 분석은 각각 별도 gate로 분리하며 현재 실험만 수행한다.

## 검증 예시

- 고정 board fixture에서 예상한 후보 수와 최종 placement가 나오는가
- 같은 fixture를 여러 번 평가해도 같은 placement가 선택되는가
- 여러 후보를 평가한 뒤에도 원본 board가 바뀌지 않는가
- 명시한 hard safety 제약이 지켜지는가. Human 모방 scorer에 heuristic의 안전 선호 순위를 정답처럼 강제하지 않는다.
- AI 관련 변경 후에도 `bash scripts/verify.sh`가 통과하는가
- ML Notebook·테스트 변경이면 targeted test와 `npm run verify:ml`도 통과하는가
