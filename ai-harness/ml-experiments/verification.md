# ML Experiment Verification

## 공통 preflight

- 현재 worktree·branch·HEAD·dirty 파일, 변경 allowlist, 승인된 MODE/실행 범위.
- 해당 입력·schema·source/data/계산 fingerprint와 game split. 모든 과거 raw를 다시 파싱하지 않는다.
- 현재 환경은 .nvmrc와 environment-ml.yml을 확인한다. 경로 문제와 코드 실패를 구분한다.
- 기존 canonical 결과와 사용자 실행본을 보존한다. 과거 테스트 통과를 이번 검증 결과로 재사용하지 않는다.

## 변경 범위별 검사

| 변경 | 필요한 검사 | 불필요한 반복 |
| --- | --- | --- |
| 문서·하네스만 | 변경 링크/fragment·fence·공백·git diff --check, 문서를 직접 읽는 기존 테스트가 있으면 해당 검사 | 전체 학습·제품 suite |
| 새/수정 Notebook | 내부 assert·Full 설정과 결과 읽기 분리·syntax/nbformat·새 source output/count·해당 회귀 | 같은 최종 상태의 개별 테스트와 suite 중복 |
| ML 계산/테스트 | 위 검사 + npm run verify:ml + bash scripts/verify.sh | 관계없는 과거 Full 재실행 |
| Runtime/빌드/제품 실행 | bash scripts/verify.sh + 관련 core/service/browser 검사 | ML 계산이 안 바뀌었는데 모든 모델 재학습 |
| 저장 report 해석 | schema·입력 fingerprint·분할·집계·경고/예산·한계 | 모델 fit·raw 재정제 |

Notebook 변경도 최종적으로 ML/제품 검증을 수행한다. 정확한 명령은 [ML 검증](../../scripts/verify-ml.sh), [기본 검증](../../scripts/verify.sh)을 따른다. Source 사용자 출력 때문에 실패하면 보존하고 환경/기존 파일/신규 실패를 구분한다. 격리된 검사 통과와 현재 tree 전체 통과를 혼동하지 않는다.

## `implement-smoke` gate

- 실제 구현된 경로만 실행 가능. 미래 비교 placeholder 없음.
- 내부 assert가 입력 경계·label 누수·shape/weight·출력 보호·모델 로드를 과제에 맞게 검사.
- 신규 Full-only는 `RUN_FULL=True`, 별도 Smoke 없음. 준비 단계에서 Full 미실행, 결과 읽기에서 fit 없음. 새 Notebook의 output/count는 비어 있음.
- 기존 가상/합성 Smoke는 성능 주장의 근거가 아니다.
- 필요한 회귀 통과. 미실행 필수 검증을 완료로 표시하지 않음.

## `run-full` gate

- 명세의 cohort/seed/예산과 source·dataset 불변, Train/Validation/Test gameId 교집합 0.
- Scaler·어휘·time support·학습 weight·epoch 선택에 외부 Validation/Test를 사용하지 않음. Train 내부 game-grouped monitor는 별도 허용.
- Finite model/score/loss, 명세에 따른 count invariant와 경고 검토.
- 수렴 최적화: 실제 solver convergence 확인. 고정 epoch/조기 종료 신경망: budget·선택 epoch·Train/Val loss·경고를 확인하고 수렴했다고 부르지 않음. 비학습 감사: fit 0, 수렴 해당 없음.
- `runMode/fullCohortCovered` 등 상태는 현재 schema/명세와 일치해야 함. Full이라는 이유만으로 policyDecisionEligible을 true로 바꾸지 않음.
- Primary와 conditional loss의 분모, OOV/unsupported/singleton·Hold 제외 수 표시.
- 저장 report/artifact SHA와 생성 파일 목록, 반복/동결 미검증 여부 기록.

### 반복 실행의 단일 기준

- 일반 개발 Full은 승인된 **1회**부터 시작한다.
- 계산 변경에는 해당 회귀와 변경된 경로의 Full을 요구하되, 전체 학습 2회를 자동 요구하지 않는다. 작은 fixture/기존 reference로 증명할 수 있는 부분은 그것으로 검사한다.
- 학습 artifact 동결 또는 비결정성 의심을 해결하려면 동일 조건 반복을 명세하고 승인받는다. bytes 동일 또는 사전 정의한 허용 오차를 검증한다.
- 설명·표시만 바뀌고 계산/입력이 같으면 기존 결과를 읽어 확인한다.
- 과거 명세의 완료 당시 run1/run2 계약·증거는 수정하지 않는다. 이미 승인된 현재 명세의 횟수를 조용히 줄이지도 않는다.

## `analyze-result` gate

- 입력 checksum·정의·cohort 일치, per-game에서 primary aggregate 재집계.
- Micro/game-macro/class-macro 구분, 반복 개발 Validation·단일 seed·예산/도메인 차이 명시.
- Audit/coverage, snapshot 순위, oracle one-step, 예측 goal one-step, 자체 rollout, 실제 제품 증거를 별도 표시.
- Oracle goal/정답 action 조건 metric을 실제 추론 metric에 섞지 않음. 같은 Human 행동열이 다른 예측 goal의 정답이 되는 것은 아님.
- 개선이 미세하고 선택에 영향을 주면 game 단위 paired 변동/반복 필요성을 제안하되 자동 학습하지 않음.
- 상태가 `needs_policy_decision`이면 어떤 결정이 필요한지 설명. 기본값은 새 데이터 요청이 아님.

## 자체 실행·체험 gate

구체 cohort·budget·허용치는 [현재 계획](../../docs/ai-ml/strategy/ai-plan.md)과 단계별 명세에서 **결과 전에** 고정한다.

- Human 정답 목표/prefix 없이 현재 core의 실제 입력으로 실행.
- 정적 지지, 현재 pose에서의 도달 가능, 지연/중력 아래 실제 도달을 각각 구분.
- 모델 선택·core 거부·강제 마무리/경로 보조·heuristic fallback을 별도 집계.
- No-op/목표 이탈/game-over와 시스템 오류를 구분. 무한 반복/대기·stale 실행·queue budget 위반은 hard safety 실패.
- Model/feature/ruleset mismatch fail-closed, immutable artifact, 중단·취소·rollback과 실제 policy 표시.
- 승률은 모방 지표가 아님. 강함·개인 복제·Hold 전략·첫 생각 시간의 증거를 과장하지 않음.

## 문서만 변경한 경우

변경 범위의 링크/fragment·코드 fence·trailing whitespace와 `git diff --check`를 확인한다. 과거 파일의 범위 밖 문제는 별도 보고하고 무관한 정리를 섞지 않는다. 전체 테스트 생략 이유를 보고한다.
