# 1110 자료 — Human-only 품질 검사와 정제 계획

- 날짜: 2026-11-12 (Asia/Seoul). 사용자 요청에 따른 Full **자료 검사**다.
- 시작 branch/HEAD: `main` / `fc9c199`. 기존 제품·ML 문서와 사용자 실행 Notebook 변경은 보존했다.
- 기존 [게임 품질 검사](../../scripts/ml/notebooks/human_game_quality_audit.ipynb)와
  [행동 자료 검사](../../scripts/ml/notebooks/human_action_data_readiness.ipynb)를 재사용했다.
- `modelFitCount=0`, `datasetPublished=false`, `trainingPoolAdmitted=false`.
  이번 결과는 포함 **후보** 목록과 과제별 사용 가능 범위이며, 학습 dataset 게시·split 확정·학습 승인이 아니다.

## 1. 원본과 Human-only 경계

원본은 `data/datasets/tetris-ml-snapshots-backup-1110/raw/production-20261110-game-events.jsonl`이다.
902,700,413 bytes / 159,725 events이며 SHA-256은 아래와 같다.

```text
322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab
```

- JSON 파싱 실패·정규화 실패·동일 identity 중복·identity 충돌: 모두 0.
- Placement 158,779건 중 Human 26,195건, heuristic 132,584건이다.
- 학습 입력·정답 후보는 `placement_decision`의 `payload.source == "human"`만 추출한다.
  heuristic 기록은 게임 품질의 AI 단독 진행 의심 진단에만 사용하고 학습 행에는 넣지 않는다.
- PVE는 Human만, PVP는 양쪽 Human을 승패와 관계없이 사용한다. 승자만 고르지 않는다.
  Player ID를 새 데이터의 feature로 사용하지 않으며 게임 내 익명 번호로 결합한다.
- 원본은 보존하고 필터링·보류는 새 산출물의 목록과 사유로 표현한다.

## 2. 기존 정책 재사용과 파일 순서 문제

사용자가 승인한 `quality-policy-v1`의 경계를 유지했다.

| 검사 | 처리 |
| --- | --- |
| 30초 미만 **이면서** 마지막 연속 hard-drop-only 조각이 5개 이상 | 포기 의심으로 보류; 짧다는 이유만으로 제외하지 않음 |
| 검증된 게임 길이가 600초 초과 | 제외 후보 |
| Human 기록 없음 | 제외 후보 |
| 시작/종료·정상 종료·게임 길이 확인 불가 | 보류 |
| 마지막 Human 뒤 AI 기록의 관측 span이 60초 초과 | AI 단독 진행 의심으로 보류; 실제 버그 확정 아님 |

이번 파일은 `event_id` 오름차순이며 시간순이 아니다. 원본 행 번호로 “마지막 Human 이후”를
판정하는 기존 Notebook을 그대로 적용하면 전체 포함 후보가 407게임으로 줄고, 기존 승인 9게임도
AI tail 때문에 보류로 바뀐다. 파일 저장 순서의 영향이므로 해당 결과를 최종 정제 목록으로 사용하지 않는다.

원본을 고치지 않고, 별도 메모리 진단에서 서버 `ingested_at`을 UTC로 파싱하고 `event_id`를
보조 key로 사용했다. 마지막 Human의 ingestion 시각보다 **엄격히 뒤인** AI만 tail 후보로 삼았다.
동일 ingestion 시각 경계의 AI 포함 여부가 60초 판정을 바꾸면 별도 보류하도록 검사했으며 실제 해당 게임은 0이다.
AI span은 AI `occurred_at`끼리만 계산했다. 클라이언트와 서버 시각을 빼서 경과 시간을 만들지 않았다.

이 보정으로 전체 18게임의 분류가 달라졌고 기존 246게임의 분류는 과거 승인 결과와 전부 일치했다.
**Ingestion 순서는 실제 실행 순서의 증명은 아니다.** 다음 실제 전처리에 순서 계약을 반영해야 하며,
이번 보정은 audit companion report다. 기존 Notebook·과거 report·고정 dataset/split은 수정하지 않았다.
운영 export의 `ORDER BY ingested_at, event_id` 권장은
[운영 runbook](../../docs/operations/deployment/postgres-production-runbook.md)과도 일치한다.

## 3. 순서 검토 후 게임 품질 결과

신규 여부는 과거 원본 **246게임 전체**와 비교했다. 승인 213게임만 기준으로 삼아 과거 보류 게임을 신규로 재포함하지 않았다.

| 범위 | 전체 게임 | 포함 후보 | 보류 | Human 없음·제외 후보 |
| --- | ---: | ---: | ---: | ---: |
| 기존 0908 자료 | 246 | 213 | 22 | 11 |
| 신규 자료 | 249 | 212 | 24 | 13 |
| 합계 | 495 | 425 | 46 | 24 |

신규 보류 24게임의 사유는 lifecycle/길이 확인 불가 17, 포기 의심 6, AI tail 의심 2다.
사유가 겹치므로 합계를 게임 수로 해석하지 않는다. 신규 포함 후보는 PVE hard 115,
PVE normal 32, PVP 65게임이다. Hard가 짧다는 이유만으로 제외하지 않았다.

## 4. 신규 포함 후보의 과제별 사용 범위

아래는 게임 품질을 통과한 신규 Human 구간만 기존 offline view 함수로 메모리 검사한 결과다.
Legacy helper의 필수 `split` 인자에는 `validation`을 preview token으로 전달했지만 **실제 split을 배정하거나 게시하지 않았다.**

| 범위 | 게임 | Human 구간 | Hold 포함·별도 보관 | 배치 snapshot 후보 | 조작 sequence 후보 | 유효 인접 timing pair가 있는 구간 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 기존 좌표 20×10, schema 1/2 | 97 | 4,827 | 619 | 4,191 | 4,208 | 4,175 |
| buffer20-v1 40×10, schema 3 | 115 | 10,055 | 1,333 | 아직 계약 없음 | 8,722 | 8,605 |

- 20행: Hold 없는 4,208구간 중 selected cell이 보드 밖인 17구간은 **배치 과제만** 부적격이다.
  조작 기록까지 무조건 버리지 않는다. 나머지 4,191도 저장 snapshot/label의 구조 적격이지
  현재 candidate generator의 target coverage·도달 가능성·runtime 호환성을 보장하지 않는다.
- 20행 timing pair 26,115개 중 0ms 181개, 40행 51,927개 중 0ms 394개다.
  0ms를 임의로 삭제·양수 보정하거나 인공 지연으로 바꾸지 않는다. 기존 포함/제외 민감도 비교 원칙을 유지한다.
- 40행은 legacy 20행 `make_segment()`에 넣지 않았다. geometry와 무관한 기존 `control_view()`만 재사용했다.
  로컬 compiled v3 validator에서도 Human 10,205건의 shape/context 검사가 모두 통과했다.
  이는 source 재빌드 동등성·core replay·조작 성공 검증이 아니다.
- Hold 포함 1,952구간은 삭제하지 않고 별도 보관한다. 현재 로그의 Hold 시도와 Hold 성공·사용 가능성·직전 의사결정 상태를
  동일시할 수 없으므로 현행 no-Hold placement/control 학습에 조용히 섞지 않는다.
- 조작은 **기록된 입력 시도 sequence**, timing은 **기록된 인접 입력 간격**이다.
  매 입력 직전 실제 보드·입력 성공·첫 고민 시간·공격을 기다리는 의도까지 검증된 정답은 아니다.

## 5. 모델 학습용 정제 순서

1. 원본 SHA·schema·event identity·envelope/payload 결합을 고정한다. 중복/충돌을 숨기지 않는다.
   JSONL을 streaming 처리하고 원본은 덮어쓰지 않는다.
2. lifecycle은 품질 확인용 metadata로 유지하고, 학습 행은 Human placement만 선택한다.
   Human과 heuristic을 합쳐서 배치·조작 정답을 만들지 않는다.
3. 위 품질 정책과 서버 시각 기반 순서 계약으로 포함/보류/제외 목록을 생성한다.
   짧지만 정상적인 Hard 경기와 정상적으로 진 PVP 경기 역시 포함할 수 있다.
4. **20행 legacy와 40행 buffer 규칙을 분리한다.** 40행을 잘라내거나 schema 번호만 바꿔 기존 20행 모델에 넣지 않는다.
   20행은 기존 offline view를 재사용하고, 40행은 좌표·관측 단계·terminal·label 계약을 먼저 정의한다.
5. 과제별 mask를 만든다. 배치 입력은 허용된 snapshot, 정답은 Human `selectedPlacement`의 physical class다.
   조작 입력은 관측 가능한 prefix, 정답은 다음 행동/기록 간격이다. 목표 배치를 입력으로 넣는 oracle 진단은 별도 표시한다.
   결과 보드·미래 결과·승패·heuristic score를 예측 시점 입력에 섞지 않는다.
6. Hold 구간과 부적격 구간은 사유와 lineage를 남긴다. 0ms·piece gap·좌표 오류를 임의 보정하지 않는다.
   부분 sequence는 검증된 인접 pair만 연결하고 gap을 가로질러 timing label을 만들지 않는다.
7. 기존 Train149/Validation31/Test33의 gameId를 보존한다. 신규 249게임은 기존 246게임과 겹치지 않는다.
   신규 자료의 temporal 평가/개발/학습 용도는 먼저 정하고 같은 게임을 여러 split에 넣지 않는다.
   수집 기간 중 키보드/터치 반복 간격 변경도 timing의 분포 변화 요인으로 기록한다.
8. 새 revision에 JSONL·manifest를 독점 게시한다. source SHA, 품질 정책·순서 방식, ruleset/geometry/stage,
   과제별 수·보류 이유·split gameId/seed·전처리 정의 SHA·각 파일 SHA를 기록하고 원본 불변을 재검사한다.
   scaler/vocabulary fit은 Train에만 수행하며 고정 평가 자료로 조정하지 않는다.

**다음 gate:** 위 사용 범위와 신규 split 용도를 확정한 뒤 실제 Human-only dataset을 생성한다.
현재 모델에 바로 쓸 수 있는 증분은 우선 신규 legacy20의 4,191개 배치 snapshot 후보이며,
새 후보 생성 시 target coverage 검사가 추가로 필요하다. 40행·Hold는 버릴 데이터가 아니라 별도 계약이 필요한 자료다.
추가 플레이·새 수집·증강·새 모델 학습은 이번 검사에 포함하지 않았다.

## 6. 로컬 증거와 재현

아래는 ignored 로컬 파일이다. Git에 포함하지 않았으며 파일이 없으면 복원 후 SHA를 확인해야 한다.

| 산출물 | 경로 (`data/ml-experiments/` 아래) | SHA-256 |
| --- | --- | --- |
| 기존 품질 Notebook Full 원시 결과 — 순서 한계 있음 | `human-game-quality-audit/1110-full-report-20261112.json` | `8944c9d87b5567557ccb437e93b398f41c882b1f83fd687e143dc7cff35f728f` |
| Human 행동 Full 결과 | `human-action-data-readiness/1110-full-report-20261112.json` | `e59be2607c8232c0260e61fde7e7626d2979f962547dafb2ac100678a3407a3c` |
| 순서 검토 companion — 위 최종 표의 근거 | `human-game-quality-audit/1110-order-review-20261112.json` | `de14f0999ff7ee81e7f621a439237c485fce831678bf8f5e7f7534b33a8e64e2` |
| 과제별 dry-run companion | `human-game-quality-audit/1110-task-preview-20261112.json` | `f1efbdab7625d3e257b7ceb0793e660ce1a0670680e551ae8b3791b4e586110c` |

Executed Notebook은 각 폴더의 `1110-executed-full-20261112.ipynb`다.
품질 실행본 SHA는 `de12c49b41a1500f03fc95872b237c5dcce0ed0162e6557c06cfcbafc3d4d3e9`,
행동 실행본 SHA는 `b68dce37fa47a9ebeec9b1ae97e7b9d150308995d823ecca0f51b2981d6d9fed`다.
원시 품질 실행본의 pandas/Matplotlib 분포는 source-line 기준이다. **최종 표는 순서 검토 companion을 사용한다.**

기존 두 Notebook Full은 아래와 같이 실행했다. 재실행 시 이미 있는 report를 덮어쓰지 않도록
`AUDIT_REV`에 새 이름을 사용한다. 이 두 명령만으로 순서/과제별 companion이 만들어지지는 않는다.
Companion은 위 2·4절의 메모리 진단으로 생성했으며 아직 일반 전처리 Notebook에 반영하지 않았다.

```bash
AUDIT_REV=1110-recheck-새이름
RAW=data/datasets/tetris-ml-snapshots-backup-1110/raw/production-20261110-game-events.jsonl

HUMAN_GAME_QUALITY_SOURCE="$RAW" \
HUMAN_GAME_QUALITY_RUN_MODE=full \
HUMAN_GAME_QUALITY_POLICY='{"shortGameReviewSeconds":30,"maxGameDurationSeconds":600,"abandonmentTailMinPieces":5,"aiOnlyTailReviewSeconds":60}' \
HUMAN_GAME_QUALITY_REPORT="$(pwd)/data/ml-experiments/human-game-quality-audit/$AUDIT_REV.json" \
conda run -n tetris-ml jupyter nbconvert --to notebook --execute \
  scripts/ml/notebooks/human_game_quality_audit.ipynb \
  --ExecutePreprocessor.timeout=600 \
  --output-dir data/ml-experiments/human-game-quality-audit --output "$AUDIT_REV.ipynb"

HUMAN_ACTION_SOURCE="$RAW" HUMAN_ACTION_RUN_MODE=full \
HUMAN_ACTION_REPORT="$(pwd)/data/ml-experiments/human-action-data-readiness/$AUDIT_REV.json" \
conda run -n tetris-ml jupyter nbconvert --to notebook --execute \
  scripts/ml/notebooks/human_action_data_readiness.ipynb \
  --ExecutePreprocessor.timeout=600 \
  --output-dir data/ml-experiments/human-action-data-readiness --output "$AUDIT_REV.ipynb"
```

## 7. 검증과 미실행 범위

- 두 Full Notebook 정상 종료, error output 0. 원본 SHA/bytes 실행 전후 일치.
- 게임 수/상태 합계·신구 집합·기존 승인 목록 동일성·과제별 참조 수 재집계 assert 통과.
- readiness·quality·timing dataset·offline view의 source Notebook 4개 SHA 불변 확인.
- 실행 코드·테스트·패키지 변경이 없어 제품 전체 테스트/ML 회귀는 재실행하지 않았다.
  문서 링크·코드 fence와 `git diff --check`를 검사한다.
- 새 dataset 게시·split 확정·학습·모델/운영 변경·stage/commit/push 없음.
  복구가 필요하면 이번 문서 기록과 새 ignored 검사 산출물만 구분한다. 원본/과거 dataset은 삭제하지 않는다.
