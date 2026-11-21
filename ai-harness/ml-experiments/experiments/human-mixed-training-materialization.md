# Human 혼합 학습 데이터 — 턴 단위 영구 저장

## 상태와 권한

- ID `human-mixed-training-materialization`, MODE `implement-smoke`, active. 사용자는 전체 로그를 반복 복원하지 않도록 정제 Notebook 작성을 요청했다. 이번은 구현·합성 검사·회귀만 수행한다. 실제 원본 scan/전체 dataset 생성은 사용자의 Full 실행이다. Model fit·scaler/time-support fit·candidate/core 생성·runtime·수집·Git mutation은 없다.
- 대상 “전체”는 고정1110 snapshot의 품질 포함 Human392게임/23,811턴이다. 원본495게임 중 예약Test33·보류46·Human없음24는 기존 경계 그대로 보존하며 payload를 읽지 않는다. AI와 승패 필터를 새로 넣지 않는다.
- 질문: 기존 좌표 정제·split·endpoint 연결을 한 번 재사용해, 이후 모델 실험에서 원본 약903MB 재순회 없이 쓸 수 있는 공통 턴 자료를 게시할 수 있는가?

## 입력과 재사용

- `data/datasets/human-common-placement-action-v1-1110-20261113-full`, manifest SHA `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`. 기존 no-Hold3파일+deferred-hold를 읽는다. 상단20행 padding·target row+20·nativeRows/bufferStatus/ruleset·기록된 입력을 그대로 재사용한다.
- 고정 raw `data/datasets/tetris-ml-snapshots-backup-1110/raw/production-20261110-game-events.jsonl`, SHA `322a411d2acb2010b599b43c23dddb16896ff8a12ce3787967f4baed64f56bab`,902,700,413bytes/159,725lines. 필요한23,811 Human 참조만 JSON 해석하고 나머지는 checksum byte 처리한다.
- H0c Notebook의 dependencies/view/report 정의3개 SHA `85b409ff480c15f88576d54f52e17ce8c5ecf996c920c58eae94ee8904b09cd4`를 재사용한다. 연결·원본 join·행동 검사·고정 game split은 H0b/H0의 SHA 고정 정의를 그대로 사용한다. 과거 Full/설정/output은 실행하거나 수정하지 않는다.
- H0b report SHA `9114b3d8ac3045b2594abdcd80ccdeba14fa971785efad4e7a3015d5ae75fb4c`의 전체 연결 집계를 재현한다. H0c report SHA `921f3e384d88d8d8ace73c8886eec379c330b1c660b1d7f32f171406d53fa76a`의 기존40행 view signature `e2e4f596d6860ef40641262d3010129dfcc5ac960af840138a52a54d3c09e2d0`도 대조한다.

## 데이터·적격성 계약

- 기존 게임 배정을 유지한다. Train338=legacy246+buffer92, Validation54=legacy31+primary40 23. 같은 게임의 양쪽 Human은 같은 split이다. 예약Test33은 payload0이며 새로 Train에 넣지 않는다.
- 모든23,811턴을 split별 JSONL에 한 번씩 저장한다. 목표/context 부적격 때문에 턴 전체를 버리지 않는다. 턴별 행동열을 한 번 저장하고 prefix별 board 복제·표준화 tensor는 만들지 않는다.
- `storedSnapshot`은 기존 정제 snapshot이며 실제 조작 순간 관측이라는 주장을 하지 않는다. 기본 목표 조건 모델은 별도 `turnStartProxy`를 사용한다. Proxy는 유일한 전임자·같은 actor/게임/규칙·sequence/clock·board/piece/queue/hold endpoint 일관성에 근거한다. 현재 label/이후 상태는 입력에 넣지 않는다. Future endpoint 기반 선별 편향은 유지·명시한다.
- 40행 proxy는 H0c `make_view`를 그대로 사용한다. 20행은 같은 endpoint 제약 뒤 이전 native boardAfter를 공통40행으로 변환하고 이전 queue/held를 사용한다. native20의 stage unknown은 `legacy_stage_unknown` 가정으로 명시하며 실제 post-line-clear를 관측했다고 바꾸지 않는다. 알려진 다른 stage는 거부한다. 버퍼 미관측/해당없음과 실제 observed는 구분한다.
- P 적격은 이 제한 proxy+유효 Human label+nonterminal+반복Hold 없음이다. Candidate coverage/도달성은 이번에 검사하지 않으며 모델 학습 때의 별도 계약이다. A는 P 문맥 조건+전체 verified 입력열, T는 A 조건+기록 간격이 있는 경우다. 이와 별도로 context 없는 actionSequence/timingPairs와 기존 placementSnapshot 적격성을 보존한다. 이들 단독 적격을 P/A/T 적격으로 부풀리지 않는다.
- Hold는 턴의 시도 label이며 성공/의도·즉시 실행 정답이 아니다. 첫 간격null·실제0ms 보존, gap은null+adjacent false로 남기고 가로지르지 않는다. 입력 성공·현재 pose·공격 의도는 만들지 않는다.
- Player raw ID/nickname/token/절대 timestamp·actor hash·raw payload는 저장하지 않는다. 출처 gameId/local playerNumber/segmentId/sourceLine은 split·추적용으로 보존한다. Scaler/어휘/시간 구간/모델별 feature는 이 dataset에 fit/고정하지 않는다.

## 산출물과 게시

- 새 `scripts/ml/notebooks/human_mixed_training_materialization.ipynb` 하나와 이 명세. 허용 문서: PLAN/change-log·AI 계획/구조·AI/ML README. 기존 Notebook·dataset·model·report·환경·테스트 파일은 수정하지 않는다. 새 Python/Node 파일·패키지는 없다.
- 사용자 Full 출력: ignored `data/datasets/human-mixed-training-ready-v1/<revision>/train.jsonl`, `validation.jsonl`, `games.jsonl`, `manifest.json`. games에는392게임 모두와 과제별 support를 기록한다. Manifest는 입력/정의/SHA·파일별 rows/bytes/SHA·split/game·과제별/geometry별 분모/이유·원본495게임 accounting·가정을 기록한다.
- JSONL은 record 단위 streaming 독점 쓰기다. 마지막 manifest만 완료 표식이며 실패 폴더는 자동 삭제/재사용하지 않는다. 기존 경로·부모 symlink·dangling symlink는 거부한다. 새 고정 출력 root 밖의 임의 경로는 받지 않는다.
- 새 reader는 manifest와 저장 JSONL만 검증한다. Raw scan·연결 재계산·기존 입력 dataset 재해석을 하지 않는다. 파일 checksum·split·schema·count·privacy/feature-label 경계를 검증한다. 이 reader 함수가 이후 실험의 재사용 경계이며 이번에 기존 학습 Notebook을 바꾸지는 않는다.

## 실행·평가

- 기본 모두 실행은 합성 검사뿐이며 `RUN_FULL=False`다. Full은5절 RUN_FULL=True·새 REVISION, 결과/다시 읽기는6절이다. 커널은 tetris-ml, pandas 표/Matplotlib4패널을 제공한다.
- 합성은20/40·Hold/no-Hold·unknown buffer/stage·source/label 독립·gap/0ms·terminal/중복/잘못된 label·게임경계·stream write/read roundtrip·손상/미완료/출력 충돌·raw 없는 reader를 검사한다. 합성 산출물은 임시 디렉터리에서만 만들고 끝에 제거한다.
- Full은 raw scan1회+끝 checksum 확인, 학습0이다. 기존 H0b 전체 집계·H0c40행 hash를 대조하고 입력 불변·Train/Val/Test 교집합0·23,811턴/392게임 전체 보존을 확인한 뒤 게시한다. 데이터 반복 생성2회는 요구하지 않는다.
- 상태는 `mixed_training_dataset_materialized`이며 자료 준비 완료이지 모델 성능/모방·제품 승인/모든 턴 적격은 아니다. Legacy unknown-stage proxy는 가정·미검증으로 계속 표시한다. 모델별 최대 활용은 해당 적격 mask와 observation-aware encoder로 결정한다.
- Hard stop: 입력/참조/checksum·split·과거40행 재현 불일치·AI/Test 혼입·중복/누락·비유한 값·privacy 위반·원본 변경·기존 출력 충돌. 기존 결과를 고치거나 eligibility를 줄여 통과시키지 않는다.

## 검증과 다음 gate

- 내부 assert·syntax/nbformat·고유ID·빈 source output/count·Full 차단·reader/표·그래프, `npm run verify:ml`, `bash scripts/verify.sh`, 링크/공백·변경 scope를 확인한다.
- 다음은 사용자 Full 결과에서 geometry/split별 P/A/T 적격 수를 확인하는 한 작업이다. 혼합 GRU 학습·구조 비교·새 데이터 수집을 자동 시작하지 않는다. Rollback은 신규2파일과 이번 현황 문서만 대상으로 하며 기존 data/artifact·사용자 변경을 보존한다.

## Implement-smoke 확인 — 2026-11-17

- 신규15cell syntax/nbformat·고유ID·source output/count 비움·Full=False를 확인했다. 기본 code cell 전체를 실행했으며 실제 Human payload/Full 생성·fit은0이다. 합성3게임6턴으로20/40·Hold/no-Hold·unknown stage/버퍼·label 독립·gap/0ms·cross-player·미기록 held·잘못된 label/PII/비유한 값·출력 충돌/symlink·손상/미완료·raw 파일 삭제 후 저장본만으로 재로드를 검사했다.
- 같은 streaming writer/manifest/reader를 임시 디렉터리에서 roundtrip 검증한 뒤 제거했다. pandas 표/Matplotlib4개 canvas를 렌더링했다. 가상 결과를 실제 Full dataset이나 성능 report로 게시하지 않았다. 기존 H0b/H0c 저장 report와 재사용 정의/SHA도 검증했다.
- `npm run verify:ml`: Node35/Python220, `bash scripts/verify.sh`:805pass/기존1skip/0fail. 기존 Socket.IO classic script Vite 안내는 유지된다. 관련 상대링크371개·공백·source scope 확인. 새 실제 dataset 출력 root는 존재하지 않는다.
- Human Full의 P/A/T 적격 수·기존40행 전체 view byte 재현·원본 전체 checksum 재확인·실제 생성 시간/파일 크기는 사용자 실행 전이라 미검증이다. 기존 정제본·GRU-Full·사용자 Notebook/dirty 파일은 변경하지 않았다. Stage/commit/push/merge는 없다.
