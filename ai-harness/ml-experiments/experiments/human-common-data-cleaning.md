# Human 공통 데이터 정제 — 1110 원본

- 상태: `human_common_dataset_cleaned`. 승인된 Full 두 revision의 manifest/JSONL SHA가 일치했다. [정제 결과](../../runs/human-common-data-cleaning-run-full-2026-11-13.md)를 따른다.

## 질문과 승인 범위

- Experiment ID: `human-common-data-cleaning`.
- 사용자 요청(2026-11-13): 기존 로그를 Human-only로 정제하고 보고한다. Full dataset 생성까지 수행하되 학습·후보 생성·runtime·commit은 하지 않는다.
- [Notebook](../../../scripts/ml/notebooks/human_common_data_cleaning.ipynb), [선행 Full 감사](../../runs/human-1110-quality-audit-run-full-2026-11-12.md).
- 새 Python 구현·테스트 파일은 만들지 않는다. 기존 offline view의 parser·control view·legacy 검사·출력 보호를 재사용하고 작은 assert는 Notebook에 둔다.

## 입력과 고정 정책

- Source: `data/datasets/tetris-ml-snapshots-backup-1110/raw/production-20261110-game-events.jsonl`.
  SHA `322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab`, 902,700,413 bytes / 159,725 lines.
- 순서 보정 감사의 고정 cohort: 기존213+신규212 포함 후보,46게임 보류,24게임 Human 없음.
  source-line 순서의 raw 감사가 아니라 `1110-order-review-20261112.json`의 SHA와 목록을 사용한다.
- 기존 quality-policy-v1 경계·승패 무선별·PVE Human/PVP 양쪽 Human을 유지한다.
- 기존 Train149/Validation31/Test33 gameId는 보존한다. 예약 Test33의1,587 Human payload는 파싱하지 않는다.
  기존 Train/Validation과 신규212게임의 총23,811 Human 행만 선택하여 파싱한다. AI payload도 파싱하지 않는다.
- 신규212게임은 `new_unassigned`이며 자동 Train 편입·새 Test 배정은 하지 않는다.

## 공통 저장 계약 v1

- Native20은 보드와 target cells에 row+20, native40은 offset0을 적용해 공통40×10 occupancy로 표현한다.
- `bufferStatus`: confirmed legacy20=`not_applicable`, 버퍼40=`observed`, 규칙 미기록 native20=`unknown`.
  상단 placeholder0은 실제 빈 버퍼로 해석할 수 없다. 이 상태를 무시하는 encoder는 계약 위반이다.
- ruleset 미기록을 legacy20으로 조용히 확정하지 않는다. Native/schema/규칙·v3 geometry·좌표·관찰 단계의 모순은 거부한다.
- 저장 cell bounds/중복과 legacy snapshot 검사를 수행하며 block shape 재현·도달 가능성·candidate coverage는 수행하지 않는다.
- label은 `placement.target`에만 둔다. `inputSnapshot`에는 occupancy·pieceType·bufferStatus·ruleset만 둔다.
  후보 위치는 이후 encoder가 후보 생성 후 추가한다.407차원 모델에 바로 넣는 형식은 아니다.
- 조작은 과거 prefix→다음 입력 시도/기록 간격이다. 첫 interval=null,0ms 보존, sequence gap을 가로지르는 pair는 만들지 않는다.
- Hold는 `deferred-hold.jsonl`에 저장하며 배치/조작 학습 eligibility=false다. Terminal 배치는 배치 ranking label에서 제외하되 조작 기록은 보존한다.
- 원본 playerId·nickname·절대 입력 시각·원본 payload·미래 승패는 내보내지 않는다.

## 산출물과 실행

- Source Notebook은 output/count 없음·RUN_FULL=False 기본값, 합성 Smoke와 실제 Full 섹션을 분리한다.
- Full: Notebook5절에서 `RUN_FULL=True`, 존재하지 않는 `DATASET_REVISION`을 설정한다.
- 기본 출력: `data/datasets/human-common-placement-action-v1-1110-20261113-full/` (ignored).
- `train.jsonl`, `validation.jsonl`, `new_unassigned.jsonl`: no-Hold 구간, 과제별 eligibility 포함.
- `deferred-hold.jsonl`: 원래 group과 기록된 시도/간격을 보존한 Hold 구간.
- `game-index.jsonl`:495게임의 품질·용도·보류 사유; `quarantined-segments.jsonl`: 보류 Human 구간의 참조·사유만 저장.
- `manifest.json`: 마지막 독점 게시. 입력/출력 SHA·개수·gameId·정책/순서 근거·Test 보호·미검증을 기록한다.
  manifest 없는 실패 폴더는 dataset이 아니다. 기존 경로·symlink·hardlink를 덮어쓰지 않는다.

## 검증과 stop condition

- Human gate, 좌표/버퍼 상태, label 독립성,0ms/첫 interval/sequence gap,Hold·terminal·부분 부적격,비변경·결정성 내부 assert.
- Full source SHA/bytes/line 수·cohort/old split·모든 출력 checksum·Test payload0·AI 학습0·fit0·manifest 합계 검증.
- 기존 no-Hold Train6,440/Validation1,519행을 유지하고 기존 snapshot 구조 후보 수와 대조한다.
- 새 변환이므로 Full run1/run2 파일 bytes/SHA를 비교한다. source Notebook·기존 자료는 불변이어야 한다.
- `npm run verify:ml`, `bash scripts/verify.sh`, `git diff --check`를 실행하고 기존 사용자 변경에서 생긴 실패는 새 코드 실패와 구분한다.
- 다음 gate는 encoder/규칙별 후보/coverage/신규 split 용도 승인이다. 모델 fit·성능 비교·게임 연결을 자동 시작하지 않는다.
