# ML Experiment: <name>

## 상태와 실행 범위

- Experiment ID / Lifecycle: <id> / <proposed, active, closed, deferred>
- Plan stage: <현재 AI 계획의 단계>
- Task / MODE: <audit, training, artifact, inference, coupling, rollout> / <mode>
- 이번 사용자 권한: <구현 / Full 횟수·cohort / 결과 해석만>
- Evidence level: <snapshot / oracle one-step / predicted-goal diagnostic / closed-loop / product>
- Program decision: <개발 후보 / 추가 진단 / 보류; 제품 승인과 구분>

## 질문과 최소 변경

- 이번 결과로 결정할 질문 하나:
- Baseline / candidate:
- 변경 변수 또는 필요한 연결 변경 묶음:
- 재사용할 실제 Notebook 정의·core·report:
- 이번에 하지 않을 일:
- 계산 예산: epoch / update / sample exposure / seed / 반복 횟수와 이유:

## 데이터·관측 계약

- Dataset revision / signature / 현재 checksum:
- Train / 내부 monitor / 개발 Validation / 예약 Test gameId 경계:
- 학습 단위 / 예측 시점 / 입력 / label / oracle 조건:
- Ruleset / native geometry / bufferStatus / snapshot 시점 한계:
- Eligibility / unsupported·singleton·Hold / 첫 interval·0ms 처리:
- Scaler / vocabulary / time support / loss weight의 Train-only fit:
- 이전 Human prefix인가 자체 생성 prefix인가:
- 미지원 정보를 추정하지 않고 남길 한계:

## 모델·추론 계약

- Architecture / loss / epoch 선택 / convergence 또는 budget 의미:
- Feature 순서 / scaler / tie-break / sampling·seed:
- 저장 artifact 여부 / schema·입력·weights·support / 재로드 검사:
- Runtime/core의 책임과 안전 개입·fallback 집계:
- 개발 비교와 독립 일반화/production 주장의 경계:

## 산출물과 허용 변경

- Source Notebook 하나 / 내부 assert:
- 필요한 기존 회귀 테스트(새 Python 테스트를 기본 추가하지 않음):
- Source/doc allowlist:
- Full report / executed Notebook / model 경로(실제로 만들 것만):
- 입력·기존 결과 덮어쓰기 없음. 새 verify 복사본은 필요성과 경로 명시.
- Runtime/PVE/DB·수집·의존성·Git mutation은 별도 요청 없으면 금지.

## 실행·결과 읽기

- 기본 모두 실행: Full 비활성, 내부 검사만.
- Smoke: <합성 연결 검사 또는 Full-only로 별도 fit 생략>.
- Full: 설정 셀·예산·실행 셀·예상 출력 목록. 사용자 실행 또는 별도 승인.
- 결과 읽기: 저장 report를 로드하며 fit 0.
- 출력 충돌/환경 불일치/fingerprint 실패의 안전한 복구:
- 사용자 설명: 왜 → 작은 예제 → 설정/실행 → pandas/Matplotlib → 해석/한계.

## 평가와 결정

- Primary / 분모 / 방향:
- Secondary / game-macro·micro / worst slice:
- Train/Validation loss와 budget:
- Oracle/predicted goal, 지원/미지원, 순수 정책/안전 개입의 분리:
- 진행 조건(결과 전에 고정):
- 기각/보류 조건:
- Hard stop: leakage, source mutation, non-finite, unsupported schema, 무승인 범위 확대.
- 정량 기준이 미정이면 자동 pass하지 않는다. 개발 정책 선택은 이유를 명시하며 새 수집을 기본 답으로 삼지 않는다.

## 검증과 인계

현재 MODE의 [검증](../verification.md)을 따른다. 기존 spec의 완료 당시 계약은 소급 변경하지 않는다.

1. 결과 상태와 실제 실행/미실행.
2. 변경 파일·재사용 코드·입력/산출물 SHA.
3. 표/그래프의 의미·최악 사례·해석 한계.
4. 통과/실패/미검증과 원인·안전한 재시도.
5. 다음 한 작업 또는 필요한 결정. 자동 실행·자동 승격 없음.
