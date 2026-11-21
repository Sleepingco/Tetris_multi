# H0b — 기존 기록의 Hold 상황 연결·반증 실험

## 상태와 권한

- Experiment ID / Lifecycle: `human-hold-context-linkage` / active.
- Plan stage: H0 후속, 상황 조건 Hold 선택을 위한 관측 근거 확인.
- Task / MODE: endpoint linkage audit / `implement-smoke`.
- 사용자 요청: 보드로 인한 Hold 판단의 근거를 검증할 다음 실험 작성. Notebook·내부 assert·필수 회귀까지만 수행하며 Human Full·학습·새 dataset은 실행하지 않는다.
- [Notebook](../../../scripts/ml/notebooks/human_hold_context_linkage.ipynb), [현재 계획](../../../docs/ai-ml/strategy/ai-plan.md), [구조](../../../docs/ai-ml/contracts/human-imitation-policy-architecture.md).

## 질문과 이전 H0의 한계

**같은 게임·플레이어의 연속 배치 기록을 연결하면 Hold 선택 전 상황의 근거를 얼마나 확보하거나 반증할 수 있는가?**

- 이전 [H0](human-hold-data-readiness.md)는 입력/필드 감사이며 구간 연결·복원을 하지 않았다. 사용자 Full report SHA는 `fb197e76bdf02512fc04341bc6ce7f38e9384c8e467e2f98454e758cace71b0f`이고 Hold2,922구간/2,995시도를 확인했다.
- H0의 선택 적격0은 보수적 계약에 따른 것이며 가능한 모든 복원이 불가능하다는 실증 결과가 아니다. 과거 report/Notebook을 수정하지 않는다.
- 조작 빈도/반복 패턴으로 전략적 Hold 의도를 대신 설명하는 모델은 채택하지 않는다. 이번에는 학습 없이 기록 간 동일성·모순·모호함을 검사한다.
- 양 끝 상태가 맞는 후보 수를 계산하되, 이를 Human이 Hold 순간 본 상태나 성공 Hold의 증명으로 승격하지 않는다. 결과를 미리0으로 고정하지 않고 실제 연결 조건으로 분류한다.

## 입력과 재사용

- 기존 dataset `data/datasets/human-common-placement-action-v1-1110-20261113-full`, manifest SHA `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- 원본 SHA `322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab`, 902,700,413 bytes / 159,725행.
- Human23,811구간: Hold2,922/no-Hold20,889. PVE Human/PVP 양쪽 Human을 승패로 선별하지 않는다. 예약 Test33게임/AI payload JSON 분석0.
- 기존 game split 서명 `1732565fed84899770f067ccdd6f8ca477a0c6ee5a7c8d3ec181791d04d9c103`, Train338/개발Validation23+31을 보존한다. 새 split·품질 gate·원본 정제 변경은 없다.
- H0의 import/고정 dataset/signature·명시적 parser/검증/출력 함수만 SHA 고정 재사용한다. 기존 Full 설정·report 계산·사용자 출력은 실행하거나 변경하지 않는다. 새 Python 파일/패키지를 만들지 않는다.
- 같은 `gameId/playerNumber/pieceIndex-1`의 유일한 전임자를 찾고, 원본 playerId에서 만든 메모리용 actor hash로 같은 사람인지 재확인한다. 저장 순서나 sourceLine 이웃은 사용하지 않는다. 중복 index는 임의로 골라 합치지 않는다.
- Raw는 정제본에 있는 Human sourceLine만 JSON 분석하며 다른 행은 checksum byte 처리만 한다. 원본 ID/시각/전체 payload/actor hash는 report에 저장하지 않는다.

## 검사 순서와 증거 수준

1. 전임자 존재/유일성, 같은 사람·게임·cohort, 연속 pieceIndex, 같은 native geometry/schema/ruleset/trust.
2. 전임자가 terminal로 기록되지 않음, 입력 sequence 구간 내/구간 간 연속, 같은 clock의 기록 시각 순서. 이것이 네트워크 보정/누락이 전혀 없었다는 보증은 아니다.
3. 이전 boardAfter와 현재 boardBefore를 cell 종류·garbage까지 정확히 비교한다. 불일치는 관측 사이 변화의 증거이며 원인을 garbage 한 가지로 확정하지 않는다.
4. 기록된 queue 앞부분·Hold 슬롯·활성/선택 조각이 다음 두 endpoint 가설 중 어느 것과 맞는지 비교한다.
   - 미사용 endpoint: 이전 queue의 첫 조각이 배치되고 slot은 같으며 queue는 한 칸 소비된 모양.
   - Hold endpoint: slot이 있으면 그 조각, 비어 있으면 다음 queue 조각이 배치되고 slot은 원래 현재 조각이며 queue는 각각 한 칸/두 칸 소비된 모양.
5. 기존 runtime의 turn/hold/queue 계약에 근거한 **기록 동등성 제약**이다. Python으로 충돌·Hold/줄 삭제/garbage 엔진을 구현하지 않는다. 모르는 queue tail은 만들지 않고 기록된 prefix의 최소2개만 비교하며 당시 빌드·합법성·도달성을 인증하지 않는다.
6. 두 가설 모두 맞으면 동일 조각 등으로 결과를 구별할 수 없는 모호함이다. 유일한 가설이 실제 Hold 시도 존재와 반대면 모순이다. 반복 Hold 시도도 반복 성공으로 바꾸지 않는다.
7. 첫 입력 Hold/다른 조작 뒤 Hold를 분리한다. 첫 입력 Hold도 spawn→입력 사이 외부 사건/직접 관측의 증거는 아니다.

| 분류 | 의미 |
| --- | --- |
| linkage_rejected | 유일한 전임자/같은 사람/연속성 등의 조건 실패 |
| endpoint_conflict | 연결 후 board 또는 piece/slot/queue·시도와 모순 |
| endpoint_ambiguous | Hold/미사용 가설을 결과에서 구별할 수 없음 |
| endpoint_consistent | 양 끝 기록이 하나의 가설과 일관됨. 학습 적격·실행 성공·의도의 증명은 아님 |

## 평가·판단

- Primary: 전체와 Hold 구간의 위4분류 수·사유, 최초/중간 Hold별 분포.
- Secondary: 게임/cohort/native/schema/ruleset/trust 분포, no-Hold 대조군, 같은 slot/조각의 모호함, 반복 Hold, 결정적 소수 예제 참조.
- 보드 불일치나 prefix/인물 연결 실패는 반증이다. 일치만으로 중간 사건 부재를 증명할 수 없으며 전체 행동 replay가 아니다.
- 새 성능 모델/accuracy/F1/학습 loss·후보 coverage는 없다. 관측된 조건부 모방 label도 이 실험에서 게시하지 않는다.
- Full 상태는 실제 Hold endpoint_consistent 수에 따라 `hold_linkage_consistency_candidates_found` 또는 `hold_linkage_no_consistent_candidates`다. 두 경우 모두 policyDecisionEligible/canonicalResultEligible/productionIntegration=false다.
- 후속 판단: 후보에 남은 미확인 가정을 명시한 제한 실험이 가능한지 검토하거나, 근거 부족이면 상황 조건 Hold를 보류한다. 조작 빈도 실험으로 되돌아가거나 신규 수집/DB를 자동 제안하지 않는다. 사람의 심리적 의도·장기 가치 최적화를 입증했다고 하지 않는다.

## 산출물·예산·실행

- Source Notebook 하나 + 이 명세. 현황 변경: `docs/ai-ml/strategy/ai-plan.md`, `docs/ai-ml/README.md`, `scripts/ml/README.md`, `PLAN.md`, `change-log.md`.
- 기본 모두 실행: 합성 검사/표만, `RUN_FULL=False`. 별도 Human Smoke fit 없음.
- Full 1회: 원본 streaming scan1회와 끝 checksum 재검사, 학습0·후보 생성0·새 dataset0. 사용자5절에서 `RUN_FULL=True`와 새 `FULL_REPORT_PATH`를 지정한다.
- Report 기본 경로: ignored `data/ml-experiments/human-hold-context-linkage/full-report-run1.json`. 새 파일만 독점 게시하고 기존 출력·symlink/hardlink를 덮어쓰지 않는다. 별도 verify 복사본·모델은 생성하지 않는다.
- Report에는 집계와 상태별 최대3개의 익명화된 segment/game 참조만 보존한다. Full 원문/board/queue를 학습 입력처럼 내보내지 않는다.
- 결과만 읽기:6절 `REPORT_TO_READ` 경로 지정. pandas 표·Matplotlib3패널, 재스캔/fit0.

## 내부 검사·중단·검증

- 합성 assert: 찬/빈 slot, 미사용, 동일 조각 양가설 모호함, 보드 불일치, 시도/endpoint 충돌, 다른 사람·게임/cohort·schema·시각 역전·sequence gap·중복 index·terminal, 입력 불변·정렬 결정성·집계·출력 보호.
- 새 source Notebook의 syntax/nbformat·고유ID·빈 output/count·기본 Full 차단을 검사한다. 내부 검사와 실제 Human Full은 분리한다.
- 필수 `npm run verify:ml`, `bash scripts/verify.sh`, 변경 문서 링크/fragment·fence와 `git diff --check`.
- 체크섬/게임 경계/정체성 불일치·비정상 입력은 중단한다. 기존 사용자 실행 Notebook이나 report를 수정해 검사를 통과시키지 않는다.
- 런타임·새 수집/DB·학습·stage/commit/push/merge는 범위 밖이다. Rollback은 이 신규 Notebook/명세와 이번 현황만 대상으로 한다.
