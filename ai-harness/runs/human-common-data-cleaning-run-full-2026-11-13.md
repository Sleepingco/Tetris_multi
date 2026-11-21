# Human 공통 데이터 정제 — Full 결과

- 날짜: 2026-11-13 (Asia/Seoul). Branch `main`, 시작 HEAD `fc9c199`.
- 사용자 요청에 따른 Full 정제다. [명세](../ml-experiments/experiments/human-common-data-cleaning.md), [Notebook](../../scripts/ml/notebooks/human_common_data_cleaning.ipynb), [선행 감사](human-1110-quality-audit-run-full-2026-11-12.md).
- 상태: `human_common_dataset_cleaned`, `datasetPublished=true`, `modelFitCount=0`, `candidateGenerationCount=0`, `newTrainingPoolAdmitted=false`, `inferenceEligible=false`.
- 기존 dirty 문서·사용자 실행 Notebook·과거 dataset은 보존했다. 새 Python 구현/테스트·dependency·runtime은 추가하지 않았다.

## 1. 입력과 cohort 보호

1110 원본 902,700,413 bytes / 159,725 events의 SHA:

```text
322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab
```

- 전체495게임 중 기존213+신규212가 품질 포함 후보,46게임은 보류,24게임은 Human 없음이다.
- 선행 순서 검토 companion의 SHA/cohort를 재사용했다. event_id 파일 순서로 AI tail을 다시 판정하지 않는다.
- Human26,195구간 = 이번 정제23,811 + 예약 Test1,587 + 품질 보류797이다. 사람 기록을 조용히 잃지 않았다.
- 기존 Train149/Validation31과 신규212게임, 총392게임의 Human payload만 파싱했다.
- 기존 Test33은 원래 split/외부 dataset 그대로 유지했다. 이번 Test payload 파싱0,AI payload 파싱0이다.
  모든 원본 byte는 checksum으로 통과시키되 참조 없는 행은 JSON으로 파싱하지 않았다.
- 신규212게임은 `new_unassigned`이며 학습/평가 용도를 임의로 배정하지 않았다.

## 2. 저장 결과

Dataset: `data/datasets/human-common-placement-action-v1-1110-20261113-full/` (ignored).

| 범위 | 게임 | 전체 Human 구간 | no-Hold 저장 행 | 배치 snapshot 구조 후보 | timing pair가 있는 구간 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 기존 Train,20행 | 149 | 7,188 | 6,440 | 6,417 | 6,373 |
| 기존 Validation,20행 | 31 | 1,741 | 1,519 | 1,516 | 1,513 |
| 신규 미배정,20행 | 97 | 4,827 | 4,208 | 4,191 | 4,175 |
| 신규 미배정,40행 | 115 | 10,055 | 8,722 | 8,706 | 8,605 |
| 합계 | 392 | 23,811 | 20,889 | 20,830 | 20,666 |

- Hold2,922구간(기존970+신규1,952)은 별도 보관한다. 원래 group·입력 시도·검증된 인접 기록 간격을 유지하고 no-Hold 배치/조작 학습 eligibility는 false다.
- Native40 terminal16배치는 배치 ranking label에서 제외하되 조작 기록은 남겼다. Native20의 보드 밖 selected cell 등 부분 부적격도 유효한 조작까지 버리지 않는다.
  사유는 중복될 수 있어 사유별 count를 더해 제외 행 수로 해석하지 않는다.
- no-Hold timing pair129,373개 중0ms922개를 보존했다. 삭제/jitter/보간하지 않는다. 첫 interval=null이며 sequence gap을 가로지르는 pair는 만들지 않는다.

## 3. 공통 좌표와 정보 의미

- 모든 `inputSnapshot.boardOccupancy40`은40×10이다. Native20 보드/target은 row+20, native40은 offset0이다. nativeRows/offset을 남겨 원래 저장 좌표로 되돌릴 수 있다.
- Native20의13,756구간은 ruleset 미기록으로 `ruleset=unknown`, `bufferStatus=unknown`이다. schema1/2만으로 legacy20을 확정하지 않았다. 상단0은 placeholder이지 실제 빈 버퍼 증거가 아니다.
- Native40의10,055구간은 `buffer20-v1`, `bufferStatus=observed`이며 실제 버퍼 점유를 보존한다.
- 입력에는 occupancy·pieceType·bufferStatus·ruleset만 둔다. Human 선택 cells는 `placement.target`에 분리한다.
  원본 playerId/nickname/절대 시각/원본 payload/winner/token은 내보내지 않는다.
- 기존407차원 모델에 바로 넣는 candidate pack이 아니다. block shape/core replay·규칙 동등성·도달 가능성·candidate coverage는 미검증이다.

## 4. 파일과 SHA-256

| 파일 | 행 수 | SHA-256 |
| --- | ---: | --- |
| train.jsonl | 6,440 | `d8492f6697bf3e59344b874b2df4a41f45e2b6e0fcbe4b5467920a7066a2ee4a` |
| validation.jsonl | 1,519 | `a6629d33b1456c8c83810f9935f0ea355063cc1496a34519eb0481b32fa4bbcd` |
| new_unassigned.jsonl | 12,930 | `7cf089d64ca082778ef0282eed8281a3c040896859c3d4991092d8d72ab6895e` |
| deferred-hold.jsonl | 2,922 | `c57bc18444e037748e2fd502d3d032b52db01119ed3fbe5e87c671c48735e11a` |
| game-index.jsonl | 495 | `6fc6041d5dce605928aca21db11c78317847c9b01e7ccf8cd858bb9c4a6af463` |
| quarantined-segments.jsonl | 797 | `3e388106e12db273dbaf9d6f73ae9b9eceeea185381c7ada6f61e60b67f6afb5` |

Manifest SHA:

```text
27ec945db9f0f6474ca605b5f03f30ac6865e696d74de517e11daabf1ec486c0
```

두 번째 생성본은 별도 ignored revision `data/datasets/human-common-placement-action-v1-1110-20261113-full-verify/`에 저장했다.
두 manifest의 실제 bytes와 각 JSONL의 SHA/bytes/행 수가 일치했다. 실행 시각·출력 폴더명은 manifest에 넣지 않는다.

Executed Notebook은 `data/ml-experiments/human-common-data-cleaning/` 아래에 보관했다.

- `full-executed-run1.ipynb`: `ec0ac836bbbfec86cf3774ca615ed49516a8b7ac82cb344bed9d15d1a76473f8`
- `full-executed-run2.ipynb`: `e76e69869c58c74ee3b4348f037d5b47fe842504dff99bf9231c9b8acfe1b9fc`

실행본5절에 Full 설정/실행·pandas 표/Matplotlib2패널이 있다. kernel metadata/출력 경로가 달라 실행본 자체의 byte 동등성은 요구하지 않는다.
Source의 Full=False는 유지하고 실행본 설정 cell만 메모리에서 True와 새 revision으로 바꿔 실행했다.

최종 문서 검사에서 worked example 설명3줄의 비한국어 문구를 한글로 교정했다. 계산 code cell은 바뀌지 않았다.
Full 당시 source는 같은 폴더의 `source-full-run.ipynb`에 byte 그대로 보존했다.
Manifest의 `sourceNotebookSha256`은 이 보존본과 일치한다. 현재 source와 보존본의 모든 code cell이 동일함을 검사했으며,
설명 문구만 바뀌어 Full을 다시 실행하거나 immutable manifest를 수정하지 않았다.

## 5. 검증

- 내부 assert: Human source·참조 binding·좌표/버퍼·정답 변경 시 입력 불변·0ms/첫 interval/gap·Hold·terminal·부분 적격·입력 비변경·출력 경로 보호 통과.
- Notebook schema/구문/고유 cell ID·source output/count 없음·Full 기본False 확인.
- 두 Full error/traceback0, source SHA/bytes/line 수·입력 manifest/기존 view 불변.
- 출력 전수 재읽기로 Human-only·금지 개인정보 key 부재·group/Test 분리·40×10·버퍼 상태·Hold/terminal mask·SHA/bytes/행 수 검증.
- 기존 offline Train6,440/Validation1,519행 전부를 gameId/playerNumber/pieceIndex로 연결해 보드 점유·pieceType·변환된 target·control examples·배치 eligibility 동일성 확인.
- `npm run verify:ml`: Node35/35,Python220/220 통과.
- 최초 제품 verify의 `listen EPERM`은 sandbox localhost 제한이다. 허용 환경에서 동일한 `bash scripts/verify.sh`를 재실행해 type/build/artifact·Node805 pass·기존1 skip·0 fail 확인.
- 최종 문서 링크/fence·`git diff --check` 검사. UI/runtime 변경이 없어 E2E/DB는 별도 실행하지 않았다.

## 6. 사용 방법과 다음 gate

1. 실행본5절 또는 manifest의 `byGroupGeometry`를 본다. 그래프는 모델 정확도가 아니라 정제 개수다.
2. 재현은 source Notebook5절에서 RUN_FULL=True와 존재하지 않는 DATASET_REVISION으로 실행한다. 새 Python 파일을 먼저 실행하지 않아도 된다.
3. 이후 encoder/규칙별 후보/coverage와 신규pool의 학습·평가 용도를 먼저 정한다. 신규 자료를 즉시 Train에 합치거나 Test33을 재분할하지 않는다.

모델/scaler fit·후보 생성·Hold 전략/첫 고민/공격 대기 의도 검증·runtime/production·commit/push는 하지 않았다.
복구 시 신규 Notebook/명세/문서 포인터와 새 ignored revision만 구분하고 원본·과거 dataset·사용자 dirty 파일은 보존한다.
