# Tetra Arena · Tetris Multi

**사람의 플레이 기록으로 학습한 AI와 실시간으로 대전하는 웹 게임입니다.** AI는 블록을 놓을 곳을 고른 뒤, 플레이어와 같은 이동·회전·드롭 입력으로 그 자리까지 갑니다. 중력과 고정 시점은 양쪽 모두 서버가 판정합니다.

[바로 플레이](https://tetra-arena.duckdns.org) · [AI와 바로 대전](https://tetra-arena.duckdns.org/pages/multiLobby.html?play=ai) · [설계와 개발 과정](docs/portfolio/portfolio-project-document.md) · [AI 실험 기록](docs/ai-ml/README.md)

![홈에서 바로 대전을 눌러 시작한 30초 경기. 왼쪽은 플레이어, 오른쪽은 CNN P4가 조작하는 상대 보드이며 상대가 여러 줄을 지우고 공격을 보낸다](docs/design/assets/pve-cnn-demo.gif)

**AI와 대전하기**　홈에서 **사람 모방 AI와 바로 대전**을 누르면 바로 시작합니다.

상대 보드의 `CNN P4 · 동작 중` 표시로 모델 실행을 확인할 수 있습니다. 휴리스틱 AI와 겨루려면 로비에서 **AI PVE**를 고르세요. 친구와 플레이할 때는 **PVP 방 생성**을 누르고 초대 링크를 공유하세요. 혼자 연습하려면 홈에서 싱글 플레이를 선택하세요.

| 이동 | 회전 | 소프트 드롭 | 하드 드롭 | 홀드 |
|:---:|:---:|:---:|:---:|:---:|
| ← → | ↑ 또는 X / 반대 방향 Z | ↓ | Space | C |

> 플레이 기록은 AI 학습에 사용될 수 있습니다. 위 영상은 2026-12-29 개발 버전을 로컬 Chromium에서 실제 속도로 녹화했습니다. 왼쪽 보드는 촬영을 위해 휴리스틱으로 자동 입력했습니다.

## 세 가지 질문으로 본 프로젝트

| 질문 | 설계와 검증 |
|---|---|
| 서버가 판정하는 동안 내 블록은 어떻게 바로 움직이나요? | 내 입력은 브라우저가 먼저 반영합니다. 서버가 아직 처리하지 않은 입력이 있으면 보정을 보류하고, 상대 보드는 서버가 전송한 상태로 그립니다. [동기화 코드](src/client/game/entry/multiplayerGameSession.ts) · [보정 테스트](test/testSnapshotCorrection.js) |
| AI가 사람과 같은 곳에 놓을까요? | 사람 23경기 1,378턴에서 홀드 여부·조각 종류·네 칸이 모두 일치한 비율이 기존 모델 **43.76%**에서 CNN P4 **63.13%**로 올랐습니다. [개발 검증 결과](docs/ai-ml/experiments/human-placement-cnn-2026-12-15.md) |
| 여러 경기가 한꺼번에 추론을 요청하면 어떻게 되나요? | Node.js Worker 하나가 대기열을 처리합니다. 로컬 컨테이너에서 동시 5경기는 모두 CNN을 유지했고 20경기에서는 15경기가 휴리스틱으로 전환됐습니다. [부하 조건과 장애 복구](docs/operations/deployment/cnn-worker-load.md) |

## 한 번의 입력이 처리되는 경로

```mermaid
flowchart LR
    UI["React · Canvas"] -->|사용자 입력| Socket["Socket.IO · Zod"]
    Socket --> Server["Node.js 경기 서버"]
    Worker["CNN 배치 추론 Worker"] -->|목표| AI["버튼 선택 · 대기시간"]
    AI -->|AI 입력| Server
    Server --> Core["공유 게임 규칙"]
    Core -->|판정 결과| Server
    Server -->|확정 상태| UI
    Server -->|분석 이벤트| DB[(PostgreSQL)]
```

- **화면** — React와 TypeScript로 메뉴와 점수판을 관리합니다. 게임 루프는 Canvas에 보드와 조각을 그립니다.
- **서버** — Express와 Socket.IO가 방·세션을 관리하고, 경기 서버가 입력과 중력의 처리 순서를 정합니다. 운영 DB에는 분석 이벤트를 기록합니다.
- **AI** — PyTorch로 학습한 모델을 Node.js에서 실행합니다. CNN이 배치를 고르고 GRU가 다음 버튼을 제안합니다. 좌우 이동이 반복되는 특정 조건에서만 경로 탐색이 해당 조각의 조작을 돕습니다. [현재 정책과 배포 방식](docs/operations/deployment/cnn-pve.md)

## 로컬에서 바로 실행하기

[Node.js 24.18.0](.nvmrc)과 npm을 사용합니다. 저장소에 [서빙 가중치](serving-models/)가 포함돼 있어 AI와 대전하는 데 Python이나 원본 게임 로그가 필요하지 않습니다.

```bash
nvm use
npm ci
npm run start:cnn
```

빌드가 끝나면 [로컬 로비](http://127.0.0.1:5500/pages/multiLobby.html)를 엽니다. 이 명령은 개발 환경에서 루프백 주소에만 서버를 열고 임시 디렉터리에 경기 기록을 저장합니다. 모델 로드에 실패하면 사람 모방 AI 메뉴가 숨겨집니다.

<details>
<summary>Vite 개발 서버와 운영 빌드 실행 방법</summary>

### 개발 환경

두 터미널에서 각각 `npm run dev:server`와 `npm run dev`를 실행합니다. [Vite](http://127.0.0.1:5173)는 `/socket.io`를 기본 서버인 `http://127.0.0.1:5500`으로 전달합니다. 기본 개발 서버는 CNN을 활성화하지 않습니다.

### 로컬 운영 빌드

```bash
npm run build
NODE_ENV=production \
GAME_EVENT_STORAGE=jsonl \
SOCKET_ALLOWED_ORIGINS=http://127.0.0.1:5500 \
npm start
```

로컬 운영 빌드는 JSONL에 이벤트를 저장합니다. `npm start`는 이미 빌드된 `dist/server/app.js`를 실행합니다.

### Docker

```bash
docker build -t tetris-multi:local .

docker run --rm --read-only \
  -p 5500:5500 \
  -e SOCKET_ALLOWED_ORIGINS=http://127.0.0.1:5500 \
  -e GAME_EVENT_STORAGE=jsonl \
  -e GAME_EVENTS_LOG_PATH=/app/data/logs/game-events.jsonl \
  -v tetris-multi-logs:/app/data/logs \
  tetris-multi:local
```

이 컨테이너는 `node` 사용자로 실행합니다. 로그 볼륨 외의 루트 파일시스템은 읽기 전용입니다.

</details>

## 음원 출처와 라이선스

두 배경음악은 WSOS Team이 [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)로 공개한 곡으로, 재배포와 상업적 이용이 가능합니다. 제작자가 지정한 반복 구간을 M4A로 편집했습니다. [제작자 라이선스 목록](https://wsos.app/media/music/LICENSES.json)

| 사용 위치 | 곡과 출처 | 배포 파일 |
|---|---|---|
| 홈·로비 | [Paper Comet](https://wsos.app/music/paper-comet) | [`tetris_lobby_music.m4a`](src/client/assets/sound/tetris_lobby_music.m4a) |
| 싱글·대전 | [Liquid Atlas](https://wsos.app/music/liquid-atlas) | [`tetris_game_music.m4a`](src/client/assets/sound/tetris_game_music.m4a) |

줄 삭제음은 브라우저에서 Web Audio API로 합성합니다. [사운드 코드](src/client/game/runtime/sound.ts)

## 검증과 배포

[CI](.github/workflows/ci.yml)에서 코드와 빌드 산출물, Chromium 대전, 운영 컨테이너, PostgreSQL 저장 경로를 검사합니다. [운영 배포](.github/workflows/deploy-production.yml)는 GitHub Actions에서 수동으로 시작하며 OCI 단일 VM에서 Docker Compose와 Caddy HTTPS를 사용합니다.

| 명령 | 확인 범위 |
|---|---|
| `bash scripts/verify.sh` | 공백, 린트, 타입, 빌드, 산출물, Node 회귀 테스트 |
| `npm run test:e2e` | Playwright Chromium으로 싱글·PVP·PVE 검증 |
| `npm run test:release` | 빌드 후 소스와 개발 의존성이 없는 환경에서 실행 확인 |
| `npm run verify:ml` | [Conda 환경](environment-ml.yml)에서 Node와 Python의 판정·모델 검증 |

**운영 범위**　방·경기·세션은 단일 프로세스 메모리에 있습니다. 연결이 잠시 끊기면 진행 중인 서버에 재접속할 수 있지만 서버 재시작 뒤에는 경기가 이어지지 않습니다. 로컬 부하 실험으로 실제 OCI 동시 접속 한도를 확정하지 않았습니다.

[OCI 배포](docs/operations/deployment/oci-single-vm-deployment.md) · [PostgreSQL 운영](docs/operations/deployment/postgres-production-runbook.md) · [로그와 데이터 정책](docs/ai-ml/strategy/game-log-dataset-policy.md) · [마이그레이션 기록](docs/archive/migration/README.md) · [현재 상태](PLAN.md) · [변경 기록](change-log.md)
