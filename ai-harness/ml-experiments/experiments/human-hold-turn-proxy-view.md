# H0c — 40행 Hold 턴 시작 proxy view 검증

## 상태·권한·질문

- Experiment ID / Lifecycle: `human-hold-turn-proxy-view` / closed (Full 진단·해석 완료, 학습 승격 아님).
- Plan stage: H0b 후속, 상황 조건부 학습을 위한 제한적 view 계약 검증.
- Task / MODE: provisional data view validation / `implement-smoke`.
- 사용자 요청: 다음 검증을 준비하고 **Full 기본 True**로 설정한다. 이 Notebook만 공통 Full=False 기본값의 예외다. 모두 실행하면 실제 Full 진단/report 저장이 시작된다는 경고를 첫 절/5절에 표시한다.
- 이번 에이전트 범위: Notebook·내부 검사·필수 회귀. 설정 True 자체는 에이전트 Full 승인이나 가정/학습 승인으로 해석하지 않는다. 검증 도구에서는 Full 실행 셀을 제외하며 source 값을 False로 바꾸지 않는다.
- [Notebook](../../../scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb), [AI 계획](../../../docs/ai-ml/strategy/ai-plan.md), [구조 계약](../../../docs/ai-ml/contracts/human-imitation-policy-architecture.md).
- 질문 하나: **기존40행의 endpoint 일관 후보를, 가정을 드러낸 턴 단위 Hold/배치 모방의 잠정 view로 일관되게 표현할 수 있는가?** 직접 Hold 순간 상태/성공/의도의 증명은 아니다.

## 선행 근거와 이번 변경

- [H0b](human-hold-context-linkage.md) report SHA `9114b3d8ac3045b2594abdcd80ccdeba14fa971785efad4e7a3015d5ae75fb4c`.
- H0b 전체 Hold2,922구간 중 endpoint_consistent1,983. 현재40행은1,025개(Train874/개발Validation151), no-Hold 일관 후보는6,896개(5,665/1,231)다. 이것은 새 strict view의 확정 표본 수가 아니다.
- 새 scope는 native40/schema3/buffer20-v1이며 반복 Hold 시도·현재 terminal·이전 post_line_clear 부재·배치 label/shape 부재를 추가 제외한다. No-Hold 대조군도 같은 조건을 적용한다.
- 조작 빈도 기반 의도 예측 모델은 만들지 않는다. Hold label은 턴 전체의 시도/endpoint에 관한 것이며 즉시 Hold action의 정답으로 복사하지 않는다.
- 이전 H0/H0b 실행본·report는 수정하지 않는다. 새 Python/테스트 파일·패키지·게임 엔진을 만들지 않는다.

## 입력·split·재사용

- Dataset: `data/datasets/human-common-placement-action-v1-1110-20261113-full`, manifest SHA `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- Source SHA `322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab` / 902,700,413 bytes / 159,725행.
- Split signature `1732565fed84899770f067ccdd6f8ca477a0c6ee5a7c8d3ec181791d04d9c103`를 유지한다. Source의 Human23,811행을 연결 재현에만 사용하고 학습 view는40행10,055구간/115게임(Train92/개발Validation23)의 부분집합이다. 예약Test33·AI payload JSON 분석0, 승패 선별 없음.
- H0b의 SHA 고정된 import/검증/연결/요약 정의만 별도 namespace에서 실행한다. 기존 Full 설정·검사 출력·Full 실행은 호출하지 않는다. H0의 출력 보호 함수를 새 experiment 설정에서 재사용한다.
- H0b report가 per-segment 전체 정보를 보존하지 않으므로 proxy feature를 만들려면 기존 Human 참조를 다시 읽어야 한다. 이 scan에서 H0b 집계와 일치하는지도 검사한다. 모델 학습이나 반복 연구를 위한 재실행이 아니다.

## 입력과 label 계약

| 구분 | 값 | 시간·사용 경계 |
| --- | --- | --- |
| boardOccupancy40 | 직전 row의 boardAfter | 턴 시작 proxy, Hold 시점 직접 관측 아님 |
| currentPiece | 직전 queue[0] | 정상적인 next-turn 공급 가정 |
| heldPiece | 직전 holdPiece | 빈 slot과 미기록 구분 |
| nextPiece | 직전 queue[1] | 현재 턴의 첫 Next 후보만; 전체 내부 queue를 feature로 쓰지 않음 |
| holdDuringTurn label | 현재 구간의 Hold 시도 여부, 일관된 endpoint | 미래 정답; 즉시 행동/최적 선택 정답 아님 |
| selectedPlacement label | 현재 Human 최종 배치 | label 전용; 입력에 사용 금지 |
| eligibility | 현재 board/queue/최종 결과와 endpoint 일치 | 표본 선별에 미래 값 사용. 선택 편향을 명시 |

- Availability는 실제 관측 feature로 만들지 않고 `assumed_fresh_turn` 메타데이터로 남긴다.
- 주요 가정: 직전 결과가 다음 턴 시작 보드를 대표함, 보관함/queue가 정상 spawn 경로대로 이어짐, 미기록 correction·중간 변화가 없었다고 입증하지 못함, 같은 endpoint가 과정 동일성을 뜻하지 않음.
- 이 가정은 dataset 사실로 승격하지 않으며 **사용자 가정 승인 전 trainingAuthorized=false**다. 직접 관측을 요구하는 기존 계약을 조용히 완화하지 않는다.
- 미래 label/선택 위치가 바뀌어도 proxy 입력은 바뀌지 않는 내부 검사를 둔다. 다만 feature 분리 검사를 통과해도 미래 endpoint 기반 선택 편향은 남는다.
- Scalar/어휘/시간 support/weight fit 없음. 실제 시점별 조작·timing 연결이나 core 후보 legality는 후속 승인 범위다.

## 산출물·실행

- Source Notebook 하나와 이 명세. 현황 allowlist: `docs/ai-ml/strategy/ai-plan.md`, `docs/ai-ml/README.md`, `scripts/ml/README.md`, `PLAN.md`, `change-log.md`.
- User Full1회, 원본 streaming scan1회+끝 checksum, fit0·후보 생성0·dataset 게시0. H0b 고정 집계를 재현하지 못하면 중단한다.
- Full 기본 True: 사용자가 모두 실행하면 실제 진단을 수행한다. 내부 검사만은1~4절 또는 사용자가 False로 변경. 기존 다른 Notebook의 Full 설정은 건드리지 않는다.
- 기본 report: ignored `data/ml-experiments/human-hold-turn-proxy-view/full-report-run1.json`. 메모리 view의 SHA·전체/split/game별 분모·label/제외/가정만 보존한다. 원본 feature/label 행·원본 ID·절대 시각은 내보내지 않는다. 별도 dataset/verify 복사본/모델은 만들지 않는다.
- 재확인은6절 REPORT_TO_READ. 출력 충돌은 기존 결과 읽기 또는 새 이름으로 해결하며 자동 삭제/덮어쓰기는 없다.

## 검증·판정

- 내부 assert: 입력/label allowlist·미래 label 독립성·copy 비변경·20행/terminal/반복시도/shape/전임자 부재 제외·정렬 결정성·분모 집계·출력 보호.
- Source syntax/nbformat·16개 고유ID·빈 output/count·**Full=True 정적 확인**. 에이전트 내부 실행은 full-run 셀을 제외한다.
- 필수 `npm run verify:ml`, `bash scripts/verify.sh`, 링크/fragment·fence·`git diff --check`.
- Primary: strict view의 Train/Validation 양성/음성 분모·포함/제외·가정. Secondary: 선별 전후 Hold 비율, 첫 입력/중간 Hold 분포, 게임별 support/제외 사유.
- 양쪽 split에 양성/음성이 모두 있으면 `proxy_view_support_available_requires_assumption_approval`, 아니면 `proxy_view_support_insufficient`. 분모 존재는 통계적 충분성·일반화·모델 성능·학습 승인이 아니다. Threshold를 결과를 본 뒤 정해 pass로 만들지 않는다.
- 모두 policyDecisionEligible=false, trainingAuthorized=false, directDecisionStateProved=false다. 다음은 이 가정 아래 제한 실험을 할지 결정하는 한 단계이며 새로운 수집/DB·다음 감사·학습을 자동 시작하지 않는다.
- Hard stop: checksum/split/reference 변경·Test/AI 혼입·H0b 재현 불일치·기존 출력 충돌. 원본/사용자 실행본을 고치지 않는다.
- Rollback은 신규2파일과 이번 현황 안내만 대상으로 한다. 기존 dirty 파일·report·dataset·runtime·Git 상태를 보존한다. Stage/commit/push/merge는 범위 밖이다.

## 사용자 Full 마감 — 2026-11-16

- 상태: `proxy_view_support_available_requires_assumption_approval`. [Full report](../../../data/ml-experiments/human-hold-turn-proxy-view/full-report-run1.json) SHA `921f3e384d88d8d8ace73c8886eec379c330b1c660b1d7f32f171406d53fa76a`.
- View signature `e2e4f596d6860ef40641262d3010129dfcc5ac960af840138a52a54d3c09e2d0`.40행10,055턴 중 포함7,888/제외2,167, Train92게임6,510턴(Hold851/no-Hold5,659), 개발Validation23게임1,378턴(Hold147/no-Hold1,231)이다.
- 포함 Hold998턴 중 첫 입력30/조작 이후968이다. 선별 전후 Hold 비율은13.26%/12.65%이며 비율 변화가 작아도 보드/외부 변화에 대한 선택 편향이 없다는 증거는 아니다.
- Report 정의·split·집계를 저장 결과로 검증했다. Model fit0, 후보 생성0, 새 dataset 게시0, sourceUnchanged=true, Test/AI payload 파싱0이다. 실행본/report의 미승인/직접 관측 미입증 상태는 수정하지 않는다.
- 사용자 후속 요청에 따라 [현재 계획](../../../docs/ai-ml/strategy/ai-plan.md)은 이 가정을 표시한 L1 분리 학습·통합 실행을 다음 **설계/구현 범위**로 정리한다. 보고서를 trainingAuthorized=true로 고치거나 이 종료를 Full 학습·제품 승인으로 소급하지 않는다. 실제 fit은 새 명세/권한 아래 진행한다.
- 이 감사는 종료한다. 동일 view/같은 결측을 다시 검사하는 단계나 조작 빈도 기반 Hold 의도 실험을 선행 조건으로 추가하지 않는다.
