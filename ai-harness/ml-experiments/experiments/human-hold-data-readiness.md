# H0 — 기존 Human 로그의 Hold 학습 지원 범위

## 상태와 실행 범위

- Experiment ID / Lifecycle: `human-hold-data-readiness` / active.
- Plan stage: [AI 계획 H0](../../../docs/ai-ml/strategy/ai-plan.md#h0--기존-로그의-hold-학습-가능-범위).
- Task / MODE: data-evidence audit / `implement-smoke`.
- 이번 권한: 명세·Notebook 구현·합성 내부 검사·필수 회귀. Human Full은 사용자 실행으로 인계한다.
- Evidence level: 원본/정제본의 기록 시점·필드 지원 진단. 모델 성능·core replay·제품 증거가 아니다.
- Program decision: Full 전 미결정. 공동 선택 label이 없으면 학습 보류이며 새 수집을 요구하지 않는다.

## 질문과 최소 변경

**기존 기록으로 Hold/미사용과 배치를 함께 학습할 선택 전 근거가 있는가, 아니면 입력 시도·간격만 가능한가?**

- [Notebook](../../../scripts/ml/notebooks/human_hold_data_readiness.ipynb) 하나에 설정·정의·내부 assert·사용자 Full·결과 읽기를 둔다. 별도 Python 구현/테스트·신규 패키지는 없다.
- 재사용: `human_action_data_readiness.ipynb`의 require/finite/JSON/hash/normalize_event/독점 report 게시, `human_common_placement_transfer.ipynb`의 dataset signature/game split/fixed_buffer_split. AST로 지정 함수만 추출하고 함수 정의 SHA를 검사한다. 과거 설정·Full·학습 함수는 실행하지 않는다.
- 현 로그의 lock 직전 board와 Hold 시 갱신되는 activePiece anchor, lock 시점 hold/queue는 선택 전 상태가 아니다. 정제본도 inputSuccessVerified=false와 snapshotObservation=unverified다. 이번 버전은 이 source 계약에서 공동 선택 적격을 만들지 않으며, 원본의 필드명·입력 시도/간격을 대조해 한계를 수치화한다.
- 예산: Full 1회, 정제본23,811 Human 행과 원본 streaming scan 1회·종료 checksum 재검사. fit0, 후보 생성0, dataset 게시0. 작은 Human 학습 Smoke나 자동 반복 Full은 없다.
- 하지 않을 것: Hold 상태 역산, 성공 추정, 원본 수정, 새로운 game 배정, P1/P2 모델, TS 학습 재현, DB/수집/runtime 변경.

## 데이터·관측 계약

- Dataset: `data/datasets/human-common-placement-action-v1-1110-20261113-full`.
- Manifest SHA: `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- Semantic signature: `434292ef297bbb6bdfd6e9820b57851339d52e6eb0bdabe811ede388465b2ce3`.
- Split signature: `1732565fed84899770f067ccdd6f8ca477a0c6ee5a7c8d3ec181791d04d9c103`.
- Source: `data/datasets/tetris-ml-snapshots-backup-1110/raw/production-20261110-game-events.jsonl`, SHA `322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab`, 902,700,413 bytes / 159,725행.
- 정제본의 train/validation/new_unassigned/deferred-hold를 읽는다. no-Hold20,889·Hold보류2,922·392게임이며 PVE Human/PVP Human 양쪽을 승패로 선별하지 않는다. 소스의 AI 비율은 모델 label 비율이 아니다.
- 기존149 Train/31 Validation, 신규20행97 Train·40행92 Train/23 Validation 배정을 그대로 재사용한다. 결과 cohort는 legacy_train246 / buffer_train92 / primary40 23 / legacy_validation31게임이다. 예약 Test33게임은 payload 파싱0이고 같은 game의 양쪽 Human은 같은 cohort다.
- Raw는 정제본 sourceLine/identity/source SHA와 일치하는 Human 행만 JSON 분석한다. 그 외 AI/Test 행은 checksum의 byte 처리만 한다. SourceLine은 시간 순서가 아니므로 다른 로그 행끼리 이어 붙이지 않는다.
- 보존하는 시간은 같은 구간의 확인된 인접 sequence 간 createdAt 차이다. 0ms는 보존, 첫 interval/null·gap을 구분한다. 절대 시각·playerId·nickname·원본 payload는 report에 내보내지 않는다.
- Native20/40·ruleset·schema·trust와 게임별 분포를 분리한다. 좌표 변환이나 현재 core 규칙으로 과거 관측/입력 성공을 증명하지 않는다. 알려지지 않은 당시 빌드는 미확인이다.

## 분류와 해석

| 분류 | 이번 계약 | 제외하는 주장 |
| --- | --- | --- |
| joint_choice_eligible | 현재 schema에는 Hold 선택 전 상태/availability/성공 근거가 없어0 | 성공 Hold 전략·공동 배치 학습 가능성 |
| attempts_only | 원본과 일치하는 Human semantic action 시도가 있음 | 적용 성공·goal-conditioned eligibility 자동 부여 |
| unverified | 입력 시도도 없어 해당 시도 과제로 사용 불가 | 가짜 Hold/no-Hold label |

- Hold 없음은 관측되지 않은 availability를 대신하지 않으므로 negativeChoiceLabelEligible=false다. Hold 시도는 holdSuccessVerified=true가 아니다.
- Field presence는 시점 검증이 아니다. Raw action/payload의 필드명 목록과 snapshot 필드 존재 수를 표시하되, 이름만 보고 미래 schema를 적격으로 승격하지 않는다.
- Primary: 분류별 segment/game 분포·선택 학습 미지원 사유. Secondary: Hold 시도 수, 유효 인접 간격/0ms, Hold 직전·직후 간격, gap, source/ruleset/cohort와 게임 집중도.
- 사유는 중복이어서 reason 합계가 전체 구간 수와 다를 수 있다. 간격 수는 성공 조작 수가 아니고 학습 loss나 accuracy도 아니다.
- 미실행 모델 비교·성능 threshold·자동 adopt는 없다. report는 policyDecisionEligible=false, canonicalResultEligible=false다.

## 산출물과 허용 변경

- Source: `scripts/ml/notebooks/human_hold_data_readiness.ipynb`.
- 명세: 이 문서. 현황 링크: `docs/ai-ml/strategy/ai-plan.md`, `docs/ai-ml/README.md`, `scripts/ml/README.md`, `PLAN.md`, `change-log.md`.
- 사용자 Full report: ignored `data/ml-experiments/human-hold-data-readiness/full-report-run1.json`. 게임별/코호트별 집계만 저장하고 학습용 새 dataset/모델/verify 복사본은 만들지 않는다.
- 사용자 실행 Notebook은 같은 ignored 폴더에 사용자가 저장할 수 있으나 필수 선행 단계가 아니다. 이번 구현에서는 생성하지 않는다.
- 기존 dirty/untracked 파일·Notebook 출력/Full=True·정제본/보고서/모델은 보존한다. Stage/commit/push/merge는 범위 밖이다.

## 실행과 결과 읽기

1. `tetris-ml` 커널에서 Notebook1~4절을 실행한다. 합성 assert와 표만 실행하며 Node가 필요 없다.
2. 사용자 Full: 5절 `RUN_FULL=True`, 새 `FULL_REPORT_PATH`를 지정하고 Full 실행/결과 셀을 실행한다. 모든 셀 실행도 가능하지만 기존 결과가 있으면 새 경로를 선택한다.
3. 결과 재확인은6절 `REPORT_TO_READ`에 저장 report 경로를 넣는다. 원본 재스캔·fit 없이 표/그래프를 읽는다.
4. 출력이 있으면 자동 삭제/덮어쓰기하지 않고 기존 결과 읽기 또는 새 이름을 사용한다. 출력은 전용 ignored 실험 경로 안의 새 JSON만 허용한다.

## 검증·중단·다음 판단

- 내부 assert: Human gate·identity·raw/정제 시도 일치·첫 null·0ms·gap·시간 역전·non-finite 거부·입력 불변·개인ID 미출력·선택된 행만 파싱·요약 결정성·출력 중복/symlink/hardlink 보호.
- 새 source nbformat/고유 cell ID/syntax·빈 output/count·Full=False·기본 전체 실행에서 실제 데이터 차단을 검사한다.
- `npm run verify:ml`, `bash scripts/verify.sh`, Markdown 링크/fragment·fence·`git diff --check`. 사용자 기존 실행본으로 생긴 실패는 신규 실패와 구분한다.
- Hard stop: checksum/cohort/split 변경, Test/AI label 혼입, sourceLine 불일치, 입력 변화, 기존 출력 충돌. 기준 상수만 바꿔 우회하지 않는다.
- Full 완료 상태는 `hold_joint_choice_unsupported_attempts_available` 또는 시도도 없는 `hold_joint_choice_unsupported`다. 이는 기각/지원 범위 진단이지 구현 실패나 모델 성능 결과가 아니다.
- 다음 결정은 결과 해석 후 하나만: 확인 가능한 Hold 시도/간격 연구 또는 no-Hold 제한 checkpoint. 공동 선택 정보가 없는데 학습을 강행하지 않으며, 신규 수집이나 다른 단계로 자동 확장하지 않는다.
