# ML Experiment Workflow

[공통 계약](constraints.md)을 따르고 [현재 계획](../../docs/ai-ml/strategy/ai-plan.md)의 해당 단계만 수행한다. 이 흐름은 에이전트에게 새 실행 권한을 부여하지 않는다.

## 공통 시작·종료

1. 질문, 기대 결과, 실행 가능한 범위, 변경 allowlist와 사용자 실행 권한을 확인한다.
2. 기존 함수·dataset·report를 먼저 재사용한다. 같은 결측을 반복 감사하거나 새 수집을 기본 해결책으로 삼지 않는다.
3. 상태·source/data/split·검증 결과를 기록한다. 진행 현황은 AI 계획, 개별 증거는 명세/run record, 공통 규칙은 하네스가 소유한다.
4. 완료 또는 기각 후 멈춘다. 다음 학습·구조 전환·runtime·Git 변경은 자동 시작하지 않는다.

## 1. `implement-smoke`

- 실제 존재하는 비교/저장/추론 경로만 Notebook에 구현한다. 실험은 Notebook 하나와 내부 assert를 우선하며 새 Python 실행/테스트 파일을 만들지 않는다.
- 신규 Notebook은 Full-only이고 `RUN_FULL=True`로 둔다. 기본 모두 실행의 동작을 표시하며, 읽기만 할 때의 설정을 안내한다. 사용자의 기존 실행 설정·출력은 임의로 지우지 않는다.
- 작은 합성 단위 검사와 필수 회귀는 수행하되, 신규 실험의 별도 Smoke 셀·학습·성능 report는 생략한다. 준비 요청만으로 Full 셀은 실행하지 않는다.
- [검증](verification.md)의 변경 범위별 검사를 한 번 수행한다.
- Full 섹션에서 바꿀 값, 커널, 실행 순서, 생성되는 파일, 결과만 읽는 방법을 인계한다. Python 테스트 선실행을 사용자 절차에 넣지 않는다.

## 2. `run-full`

- 사용자 승인 cohort·예산·seed·출력 경로와 내부 검사 통과를 확인한다.
- 학습 입력과 계산 정의의 fingerprint를 기록한다. 설정/출력 저장에 의한 Notebook 전체 파일 변경과 계산 변경을 구분한다.
- 승인된 Full만 실행한다. 결과 경로는 기본적으로 ignored 실험 폴더이며 기존 파일을 덮어쓰지 않는다.
- 누수·개수·finite·경고·고정 예산·원본 불변을 확인한다. 반복 횟수는 verification의 규칙에 따른다.
- Full report, 필요한 실행 Notebook/모델과 SHA를 알려준다. 결과를 보고 epoch/metric/split을 바꿔 재실행하지 않는다.

## 3. `analyze-result`

- report schema·입력·계산 정의·cohort·실제 fit 여부를 확인한다. 명세상 정책 판단 불가인 coverage/audit report도 분석할 수 있다.
- 저장된 per-game 집계와 primary/secondary, 분모·미지원·최악 사례를 대조한다. raw/전체 학습을 자동 반복하지 않는다.
- 관측 개선, 원인 가설, 아직 증명하지 못한 것을 분리한다. 같은 epoch와 같은 update는 다르다.
- 개발 후보 선택, 전체 구조 채택, 모델 동결, 사이트 승격을 별개의 결정으로 보고한다.
- 원래 report를 수정하지 않고 해석을 명세/run record에 기록한다. 정량 gate가 없으면 pass threshold를 사후 생성하지 않는다.
- 다음 질문 하나만 제안한다. artifact가 없으면 있다고 가정하지 않으며, 재학습이 필요한지도 명시한다.

## 4. `freeze-audit`

사용자가 동결을 요청하고 관측/encoder·모델·weight·선택 방식·실행 지원 범위가 고정됐을 때만 수행한다.

- 재현성은 학습 artifact의 bytes 또는 사전 허용 수치 차이와 로드 후 추론으로 검증한다.
- `development` 동결과 `production` 승격을 분리한다. 독립 Test가 없는 개발 checkpoint를 보존할 수는 있지만 held-out/게임 안전성 증거로 표시하지 않는다.
- 알려진 실패·데이터 편향·최악 사례·지원하지 않는 Hold/시간/규칙과 rollback 경로를 보존한다.
- Python↔TS 추론 경계를 실제 추가할 때만 serving parity를 한다. JS에서 학습 실험을 재연하지 않는다.
- 반복 학습이 필요하면 횟수까지 별도 승인받는다. 동결 검토 요청이 임의 Full 실행 권한은 아니다.

## 오류·복구 계약

| 관측 | 안전한 다음 행동 | 하지 않을 일 |
| --- | --- | --- |
| 출력 이미 존재 | 기존 report 읽기 또는 사용자가 새 revision/path 선택 | 자동 삭제·덮어쓰기 |
| 계산/source/data SHA 불일치 | 변경 내용과 현재 정의 비교, 새 명세/출력 필요 여부 판단 | 검사 상수만 새 SHA로 교체 |
| Node/커널 불일치 | .nvmrc·환경 경로 확인, 올바른 커널/실행 경로 안내 | 기준 버전 임의 하향 |
| 고정 예산 학습 경고 | 명세의 예상 경고와 수치 상태 확인, 원인 보고 | 모든 warning 무시·자동 epoch 증가 |
| 정답 후보 없음 | 미지원 분모·사유 보존 | Human target 주입·heuristic label 대체 |
| 실행 목표와 Human 목표 다름 | goal 일치/불일치 진단과 도달 평가 분리 | 원래 행동열을 새 목표 정답으로 재라벨링 |
| 외부 파일/권한 필요 | 가능한 read-only 확인 후 범위·필요 권한 보고 | DB/수집/runtime으로 범위 확대 |

현재 반복은 **기존 데이터 → 실패 유형 → 가설 하나 → 실험 → 연결/실행 근거**다. 사용자가 향후 새 자료를 제공한 경우에만 별도 immutable revision/temporal 계획을 세운다.
