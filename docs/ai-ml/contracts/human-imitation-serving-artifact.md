# Human 모방 AI — A 연결 1단계: 서버용 모델 파일

2026-11-30 · 상태 `serving_artifact_verified_local`. 동결 P/A/T의 **포장과 독립 로드**만 검증한다. 실행 방식 A(100ms 확인)를 실제 PVE에 연결하거나 기본 정책을 바꾸지 않는다. G·H, 재학습, 데이터 수집, 공개 배포도 이 단계에 포함하지 않는다.

## 무엇을 고정했나

| 항목 | 고정 값 |
| --- | --- |
| 모델 ID / artifact schema | `human-imitation-frozen-v1` / `1` |
| 대상 규칙 / 입력 계약 | `buffer20-v1` 40×10 / `turn-proxy-pat-gru6224-v1` |
| 모델 | 동결 P(후보 배치·Hold), A(6,224-update 목표 조건 GRU), T(선택 행동 조건 대기) |
| 로컬 서빙 파일 | `data/models/human-imitation-frozen-v1/model.json`, 2,858,623 bytes |
| 서빙 파일 SHA-256 | `b5b896242d7ea34b9956013880450e9732115fcc8c556e21312783bda09e5a56` |

[동결 감사](../../../ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md)의 원본 두 파일을 SHA로 검증한 뒤, 실제 사용하는 P/A/T 가중치와 스케일·시간 값만 새 파일에 담는다. 기존 P/T 묶음의 미사용 A, 상세 학습 보고서·게임 ID·데이터 경로·로그는 담지 않는다. 새 모델을 학습하거나 가중치를 반올림하는 작업이 아니다. 원본과 기존 오프라인 추론은 이전 실험이 지문을 참조하므로 그대로 둔다.

[서버 로더](../../../src/server/services/humanImitationModel.ts)는 절대 경로로 지정된 일반 파일 하나를 받아 크기·SHA·스키마·입력 형식·유한 수치·양수 scale을 확인한 뒤 모델을 돌려준다. `rank()`는 이미 생성된 배치 후보와 도달 가능 key를 받고, `predict()`는 관측·목표·이력으로 행동 분포와 대기시간을 반환한다. 첫 대기 `null`과 모델이 선택한 `0ms`는 다르다. T가 `0ms`를 반환한다고 해서 이후 A 스케줄러가 100ms 미만 입력을 재현한다는 뜻은 아니다. 이 모듈은 코어 판정, 예약 실행이나 fallback을 하지 않는다.

## 로컬 파일 생성과 검증

저장소 루트에서 [Node 버전](../../../.nvmrc)을 사용한다. 기존 원본이 있고 새 출력 경로가 비어 있을 때만 다음 명령을 실행한다. 이미 파일이 있으면 SHA를 확인해 재사용한다. 자동 덮어쓰기는 없다.

```bash
npm run build:server
node scripts/ml/package-human-imitation-model.cjs \
  data/ml-experiments/human-imitation-connected-learning/run1/models.json \
  data/ml-experiments/human-action-goal-conditioned-budget/run1/candidate-model.json \
  data/models/human-imitation-frozen-v1/model.json
shasum -a 256 data/models/human-imitation-frozen-v1/model.json
```

패키징 도구는 [스크립트](../../../scripts/ml/package-human-imitation-model.cjs)를, 로컬 원본을 사용한 정밀 대조는 [서빙 검증 테스트](../../../test/testHumanImitationServingModel.js)를 참고한다.

```bash
HUMAN_IMITATION_VERIFY_FROZEN=1 node --test test/testHumanImitationServingModel.js
```

대조는 코어가 만든 보드 3개·후보 120개와 조작/시간 21건에서 수행했다. 저장소 밖 임시 디렉터리에서 서버 빌드와 서빙 JSON만으로 로드하고, 배치 및 Hold key·점수, 조작 및 시간 확률, 선택 조작·시간과 특징 배열이 기존 오프라인 TypeScript 참조와 일치함을 확인했다. 시작 대기 `null`, `0ms`, `3,437ms`도 대조했다. 이 검사는 Python 추론 감사를 다시 실행하거나 새로운 gameplay 성능을 검증한 것이 아니다.

검증: 서빙 테스트 3/3, `bash scripts/verify.sh` 825 통과·기존 1 skip, `npm run verify:ml` Node 35·Python 220 통과. 원본 두 JSON 및 오프라인 추론 코드의 SHA는 불변이다.

서버 코드만 기존 빌드에 컴파일된다. **가중치는 ignored 로컬 파일로 기본 빌드·Docker·Git에 포함되지 않으며**, 일반 서버 시작은 이 파일을 읽지 않는다. 다른 환경에서는 서빙 JSON 한 개를 별도 전달하고 SHA를 확인해야 한다. 외부 보관·배포 복구는 하지 않았다. 이 단계의 롤백은 아직 모델을 호출하는 서비스가 없으므로 새 로더를 사용하지 않는 것으로 충분하다.

## 1단계 당시 다음 게이트

별도 요청 후 기존 PVE 서비스의 **로컬 한 방**에서 이 artifact를 실행 방식 A로 호출한다. 그 단계에서 보정 순서, 실제 예약/취소, 모델 실패 시 명시적 fallback을 검증한다. 현재는 PVE 로비·ticker·기본 휴리스틱·V4·DB 변경이 없으며, 멀티룸·브라우저·서버 부하 검증과 공개 여부 판단은 뒤로 남긴다.

## A 연결 2단계 — 로컬 PVE 한 경기

2026-12-01 · `local_pve_a_connected`. 데이터와 가중치는 바꾸지 않았다. [로컬 드라이버](../../../src/server/services/humanImitationLocalPve.ts)를 기존 [방 ticker](../../../src/server/services/authoritativeTickerService.ts)에 연결했다. 플래그가 없거나 production이면 동결 모델 파일을 열지 않는다. 플래그가 켜진 개발 서버는 `127.0.0.1`에만 바인딩하며 PostgreSQL 저장 모드를 거부한다. 한 서버 프로세스에서 처음 시작된 **40행·보통·휴리스틱 요청 PVE 한 경기**만 대상이다. 어려움·V4·다른 방·재시작한 경기는 원래 정책을 따른다. 공개 selector와 Socket 계약은 그대로다.

1. **P**가 현재 보드에서 도달 가능한 물리 배치와 Hold 분기를 고른다. Core가 Hold·이동·회전·고정을 판정한다.
2. **A**가 목표와 이력으로 버튼을 고른다. 동결 기준의 목표 밖 하드드롭 제외, 같은 상태에서 차단된 좌우 입력의 반복 제외, 대체 하드드롭 재검사를 유지한다. **T**는 최종 선택한 버튼의 대기시간을 고른다.
3. 예약은 직전 실제 전송 시각을 기준으로 시간을 잡고, 기존 **100ms** ticker가 만기를 확인한다. 첫 대기 `null`에는 추가 시간을 붙이지 않지만, 같은 tick에 몰아 실행하지 않는다. 100ms 미만 리듬을 그대로 재현하는 구성은 아니다.
4. 문맥이 바뀌면 예약을 폐기한다. 모델 로드·예측 오류나 예산 초과는 해당 경기에서 모방만 종료하고 다음 tick부터 기존 휴리스틱으로 복귀한다. 진단은 서버 콘솔이며, 모방 AI가 고정한 조각은 배치 학습 로그와 예상 저장 개수에서 모두 제외한다.

### 직접 체험·되돌리기

아래처럼 저장소 루트에서 빌드하되 서버는 **빈 로컬 디렉터리**에서 실행한다. 테스트 중 생기는 기존 형식의 JSONL은 그 디렉터리에만 쌓이고 프로젝트 원본과 운영 DB에는 기록하지 않는다.

```bash
nvm use
npm run build
repo="$PWD"
scratch="$(mktemp -d)"
(
  cd "$scratch" &&
  NODE_ENV=development GAME_EVENT_STORAGE=jsonl PORT=5500 \
  PVE_HUMAN_IMITATION_LOCAL_MODEL_PATH="$repo/data/models/human-imitation-frozen-v1/model.json" \
  node "$repo/dist/server/app.js"
)
```

`http://127.0.0.1:5500`에서 PVE 보통 기본 정책으로 시작한다. 화면 메뉴는 그대로이며, 서버 콘솔의 `[human-imitation-local] selected`와 `ready`로 실제 활성화를 확인한다. `fallback reason=…`가 나오면 그 뒤부터 휴리스틱이다. 끄려면 서버를 종료하고 플래그 없이 재시작한다. 로컬 접속 한 경기의 성공은 P3 성능 게이트나 P4 공개 체험 승인과 다르다.

### 검증 결과

- [ticker 통합](../../../test/testPveTickerIntegration.js): 같은 종류 Hold, 직전 전송 기준 예약, 공격으로 인한 취소, 중력 고정 뒤 이전 예약 미적용, 로더 실패 fallback, 재시작 뒤 늦은 결과 폐기, 다른 방·어려움·V4 격리를 확인했다. 모방 고정은 저장 호출과 예상 개수 모두 0이다.
- 최종 빌드의 격리 루프백 서버에서 HTTP 200 → Socket.IO 접속 → PVE 보통 시작 → 동결 파일 load → AI 3고정 → 상대의 같은 열 연속 입력으로 `block_out` 종료까지 확인했다. AI snapshot 17개(고정·gravity·조작 포함), match finish 1개, 종료 이후 AI snapshot 0, fallback 0, 학습 placement 저장 0, AI 예상 저장 건수 0이다. 실제 접속 중 Hold 교체는 관찰되지 않았고 강제 Hold는 위 회귀 테스트에만 해당한다. 첫 접속 probe에서 오래된 handshake 필드로 timeout이 났으며, probe를 현재 protocolVersion 2로 맞춘 후 확인했다. 앱 인증 계약은 변경하지 않았다.
- `HUMAN_IMITATION_VERIFY_FROZEN=1 bash scripts/verify.sh`: Node 829 pass·기존 조건부 1 skip. `npm run verify:ml`: Node 35·Python 220 통과. 로컬 모델 SHA 불변. 브라우저 체감, 장시간 부하, 승률·모방 성능, 공개 배포는 미검증이다.
