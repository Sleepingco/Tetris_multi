# P3 — 고정 P/A/T의 자체 목표·조작·시간 core 실행

## 상태·질문·권한

- ID: `human-imitation-core-rollout`; closed / `analyze-result` 완료. 사용자 Full은 계약대로 유효하지만 회귀 미통과이며 재학습0이다. 아래 구현/실행 안내는 당시 고정 계약으로 보존한다.
- 질문: 같은 고정 P를 사용하는 core planner 실행과 학습 A/T 실행에서 최초 목표 도달·Hold·조기 고정·시간/반복 budget 실패가 어떻게 다른가?
- [Notebook](../../../scripts/ml/notebooks/human_imitation_core_rollout.ipynb) 하나에 설명·Python 추론/controller·JSONL core bridge·assert·Full·결과 판독을 둔다. 새 `.py`/test/Node 실행 파일·dependency·runtime 변경은 없다.
- Python에서 학습을 재연하지 않으며 기존 [L1](human-imitation-connected-learning.md)의 feature/숫자 forward를 재사용한다. Node는 게임 core/authoritative gameplay/planner만 실행한다. TS model scorer는 추가하지 않으므로 추론 TS port/parity는 이번 증거가 아니다.

## 고정 입력·비교·예산

- L1 model: `data/ml-experiments/human-imitation-connected-learning/run1/models.json`, SHA `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`.
- L1 report SHA `42318cd2f9da51e5dc0fca74da8e3a3f1bc6ff2f58766d0aec2d912e9e262efb`. P4epoch/A12/T10epoch의 저장 파라미터만 사용한다. Source definitions·schema·shape·finite·artifact lineage를 검증한다.
- Human dataset/raw/Test는 읽지 않는다. 새 seed의 synthetic seven-bag는 게임 평가 환경이며 Human 학습 자료/독립 Human Test가 아니다. 증강·새 로그 수집·fit 없음.
- Full: 고정30 streams × 정책별 최대200 placements, seed prefix `human-imitation-dev-v1`. 기존 V4 runner의 SHA 고정 seven-bag/xorshift 함수를 재사용한다.
- 기준선 `p_planner`: 학습 P의 목표 + 합법 Hold 후 reachable planner 경로, 첫 입력0ms/이후50ms. 후보 `p_at`: 같은 P + A argmax + T support seeded sampling. Planner 경로는 후보에서 실행하지 않는다.
- 두 정책은 동일 시작 상태/stream/clock 규칙을 사용한다. 보드가 달라지면 P 목표도 달라진다. 따라서 같은 snapshot/goal의 paired 인과 실험이라고 부르지 않는다. 각 목표의 시간 무시 reachable 여부를 별도 진단한다.
- Policy별 stream은 game-over/후보 없음/도달불가/turn budget 실패/예상 밖 Hold로 중단한다. 고정되지 않은 실패 episode도 분모에서 제거하지 않는다. 재계획0·강제 hard drop0·heuristic fallback0이며 assisted 성공은 없다.

## core·clock·controller 계약

- 기존 `playerGameplayStep`의 input/gravity/lock-delay·spawn·line-clear·attack/garbage 판정을 호출한다. 실제 room/service/ticker/socket/DB에는 접근하지 않는다.
- Notebook 설정의 server build 셀에서 pinned Node로 `scripts/build.js --server`를 실행해 ignored `dist/server`만 갱신한다. build 전후 source/빌드 config hash와 실행 모듈 closure hash를 보존한다. 다른 터미널에서 동시 build하지 않는다.
- 논리 시간: gravity500ms, physics pulse100ms, 입력 dueAt에서도 경과 lock-delay를 진행한다. 같은 시각이면 core 시간 전이 후 입력이다. 새로운 placement 뒤 gravity/pulse를 리셋한다. UI line-clear animation·네트워크 latency·wall-clock inference 지연은 모델링하지 않는다.
- 턴 시작의 실제 보드/current/held/첫 Next를 L1 입력 형식으로 만든다. 학습 proxy 가정과 actual core 관측의 차이를 한계로 남긴다. 조작 중 바뀐 board를 과거 관측처럼 소급하지 않는다.
- P는 원래 static 후보를 점수화한다. Planner reachable 후보만 남겨 P를 유리하게 바꾸지 않는다. `useHold` 분기와 실제 Hold 수행 여부를 함께 비교해 최초 목표 도달을 판정한다.
- A 입력은 자기 prefix이며 Human 정답 action/goal 없음. 시도 실패도 prefix에 남긴다. L1 attempt phase를 보존하고 실제 Hold 성공은 별도 상태다. 계획과 다른 Hold·성공한 두 번째 Hold·spawn 실패를 분리한다.
- 첫 대기는 미학습이므로0ms 고정이며 `firstWaitSupported=false`. 그 뒤 T의 행동 조건 분포에서 SHA-256 counter 기반53bit uniform으로 inverse-CDF sampling한다. action tie는 고정 행동 순서, P tie는 Unicode key다. 재학습·확률 온도 조정·argmax/sampling sweep은 없다.
- 턴 최대64시도/15,000ms, 연속 no-op8/0ms16. 초과 시 실패·중단하며 시간 clamp나 planner 보정으로 숨기지 않는다. 최초 목표/최종 목표는 재계획0이므로 동일하다.
- 예약은 하나다. 새 placement/Hold·외부 board 변경/종료에서 generation을 갱신해 낡은 예약을 거부한다. 기다리는 중 core가 lock하면 예약 입력을 취소하고 그 고정을 평가한다. 실제 stale dispatch는 hard safety 실패다.
- Bridge는 요청/응답 크기·action/time/token을 검증하고 요청 timeout30초·process 종료 예산을 둔다. Python 예외/취소에도 subprocess를 정리한다. 진단 fixture의 garbage/close는 Full에 섞지 않는다.

## 산출물·판정

- Source allowlist: 새 Notebook/이 명세, L1 명세의 완료 기록, `PLAN.md`, `change-log.md`, `docs/ai-ml/strategy/ai-plan.md`, AI/ML 진입점2개. 기존 Notebook·artifact·dataset은 수정하지 않는다.
- 기본 Full=False. 내부 검사는 작은 handcrafted core/추론/scheduler fixture이며30-stream 성능 평가가 아니다. Notebook의 Full 설정에서 새 revision을 골라 사용자1회 실행한다.
- ignored `data/ml-experiments/human-imitation-core-rollout/<revision>/full-report.json`. 실행 Notebook은 사용자가 같은 폴더에 다른 이름 저장한다. 기존 폴더·symlink/별칭·기존 파일을 거부하고 exclusive publish한다.
- Report는 모든 선택 episode의 최초 목표 도달/잘못된 고정/lock 전 종료/미고정 budget 실패·static/reachable·Hold·no-op·sampled/applied 시간·예약 취소·policy 개입을 보존한다. stream별·micro·macro 분모와 cap censoring을 구분한다. 선택 goal 없는 종료도 별도 기록한다.
- Primary는 stream당 동일 weight의 macro 최초 목표 도달률이며 episode-weighted micro도 함께 통과해야 한다. 일부 긴 성공 stream이 다수의 조기 실패를 가리지 않게 한다. 기준: hard safety0, macro/micro 모두 학습 후보가 planner보다10%p 초과 낮지 않고 budget/보조 개입 비율≤5%. Planner의 macro 또는 micro 도달률<90%이면 후보/시간적 도달 계약을 먼저 검토하고 자동 pass하지 않는다. 정수 count/유리수로 경계를 비교한다. 이는 development screening이지 통계적 동등성/Human 유사도/승률 보증이 아니다.
- Model miss/no-op/정상 game-over와 시스템 오류를 분리한다. Safety 오류·무제한 loop·non-finite·입력/code mutation은 fail-closed다. 임계치를 결과 후 완화하지 않는다.
- `canonicalArtifact=false`, `productionIntegration=false`, `heldOutEvidence=false`. Full 통과해도 사이트 연결·모델 동결은 별도 승인이다.

## 검증·다음 gate

- 합성: 빈/찬 Hold·반복 Hold 거부·Hold spawn 실패, blocked move, first/null·0ms·seed, gravity/lock 전 예약 취소·stale 거부·garbage/종료 invalidation, 목표와 다른 hard drop, no-op/step/time budget, model SHA/shape·출력 충돌.
- syntax/nbformat·고유 cell ID·빈 output/count·기본 Full 차단·pandas/Matplotlib, `npm run verify:ml`, `bash scripts/verify.sh`, 문서 링크·diff 검사를 한다.
- 다음은 사용자 Full 후 결과 해석 하나다. 결과를 보고 Hold 감사/새 모델/재학습/실시간 PVE로 자동 확장하지 않는다.

### 구현 검증 결과 (2026-11-16)

- 신규20cell syntax/nbformat·고유ID·빈 output/count·Full 기본False, 합성 core/hold/스폰·generation 취소·잘못된 고정·모든 budget·P encoder 수치1e-12·seeded 반복 bytes·출력 경계·pandas/Matplotlib canvas 검사를 통과했다.30-stream Full·모델 fit·Human payload 처리는0이다.
- `npm run verify:ml`: Node35/Python220 통과. `bash scripts/verify.sh`:805 pass·기존1 skip·0 fail. 변경 Markdown 로컬 링크446개·공백 검사를 통과했다.
- 변경은 신규 Notebook/명세2개와 상태/이력6문서뿐이다. 기존 Notebook·dataset·model/report는 보존했고 stage/commit은 수행하지 않았다.

### 사용자 Full 및 실패 분해 결과 (2026-11-16)

- Full report SHA `98fc81ffe258b54d3c8561529dbf04c036548cbae5c1ea46c3e56a97a7a756a5`. `core_rollout_regression_observed`이며 model fit0·system error0·stale execution0이다.
- Planner는1,971/1,990 goals 성공(micro99.05%,stream-macro97.07%), 학습 A/T는128/158 성공(micro81.01%,macro76.69%)이다. Macro 차이20.38%p로10%p 기준을 넘었다.30개 학습 stream 모두 wrong_lock 종료이며 절대 성공 개수 차이는 노출 수 차이와 함께 읽는다.
- [실패 분해](human-imitation-failure-decomposition.md)는 이 결과의 실패30건만 재현/비교했다. 원래158턴과664조작 전체 재현, fixed-sequence 원래 간격30/30 재현,50ms 간격 구제0/30이다. 기존 source/result는 바꾸지 않았다.
- 다음은 A의 종료 선택·목표 진행 표현 개선 검토다. P3 pass나 Human 모방/사이트 승격으로 처리하지 않는다.
