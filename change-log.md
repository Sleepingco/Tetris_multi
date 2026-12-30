## 2026-12-30 — Vite 8.3.7 보안 패치

- 개발 서버를 외부에 열었을 때 원격 코드 실행이 가능한 취약점([GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7))을 고친 버전으로 올렸다. 이 프로젝트의 개발 서버는 `127.0.0.1`에만 열리고 운영에서는 Vite를 실행하지 않는다. 빌드에 쓰는 Rolldown은 1.2.16에서 1.2.19로 바뀌었고, 운영에 설치되는 패키지는 그대로다.
- Node 24.18.0에서 `bash scripts/verify.sh`(873개 통과, 기존 조건부 4개 건너뜀), Chromium 테스트 112개, CNN을 켠 테스트 3개, `test:release`, `test:db` 9개를 통과했다. 개발 서버에서 네 페이지가 열리는 것과 `npm audit` 0건을 확인했다. 되돌릴 때는 `package.json`과 `package-lock.json`을 함께 이전 버전으로 돌린다.

## 2026-12-30 — 대전 결과·재대결, 싱글 레벨·일시정지와 운영 응답 설정

- **대전 결과와 재대결**: 경기가 끝나면 시간, 점수, 줄, 보낸 공격, 초당 배치 수를 [서버 기록](src/server/services/matchService.ts)으로 보여 준다. 두 사람이 모두 재대결을 누르면 같은 방에서 새 경기를 시작하고, AI 대전은 한 번에 시작한다. 상대가 로비로 돌아갔으면 이유를 표시한다. `match:finish`에 필수 `summary`가 추가되어 화면과 서버를 함께 배포해야 한다.
- **싱글**: 10줄마다 [레벨](src/client/game/runtime/level.ts)이 오르고 하강 간격이 15%씩 줄어든다(500ms에서 시작, 최소 50ms). 점수 계산은 그대로다. 최고 점수는 브라우저에 저장한다. `P`·`Esc`·버튼으로 멈추고, 탭을 벗어나면 자동으로 멈춘다. 멈춘 동안 보드를 가린다. 대전의 중력은 서버의 500ms를 유지한다.
- **화면 마감**: 없는 주소에 [404 화면](src/client/pages/404.html)을 보여 준다. 이전 디자인의 남색 초기 배경을 현재 테마 색으로 바꾸면서 다섯 페이지의 인라인 스타일을 하나로 통일해 CSP 해시가 3개에서 1개로 줄었다. `My Profile`, `Score`, `Lines`, `Incoming`을 한국어로 바꿨다.
- **동작 줄이기**: 기기 설정을 켠 사용자에게는 [대전 효과](src/client/game/render/combatEffects.ts)의 투사체와 보드 반응을 생략하고 문구와 소리만 남긴다. 10월에 제거한 효과 축소 버튼과 저장 설정은 되살리지 않았고, 착지·줄 삭제 효과도 그대로다.
- **코드**: 대전 페이지의 556줄 `useEffect`에서 효과, 시작 카운트다운, AI 표시를 분리했다. 재대결 처리를 더하고도 364줄이다. 연결 상태를 함께 바꾸는 부분은 나누지 않았다.
- **린터**: [oxlint](.oxlintrc.json) 1.99.0을 추가하고 `scripts/verify.sh`에 넣어 CI에서도 실행한다. `typescript-eslint`가 TypeScript 7을 지원하지 않아 자체 해석기가 있는 도구를 골랐다. 사용하지 않는 import와 빠진 effect 의존성 등 지적 19건을 고치고, 의도한 1건은 이유를 적어 예외로 두었다. 동결한 ML 실험 스크립트는 검사하지 않는다.
- **운영 응답**: 이름에 hash가 붙은 파일은 1년간 캐시하고 HSTS를 보낸다. Caddy 압축은 [서버 파일에 한 줄을 직접 추가](docs/operations/deployment/postgres-production-runbook.md#http-응답-설정--압축캐시hsts)해야 한다. 로컬의 같은 Caddy 이미지에서 로비 초기 전송량이 511,352바이트에서 153,600바이트로 줄었고 PVE 대전이 정상 진행됐다.
- **문서**: 2,095줄이던 `PLAN.md`를 현재 상태와 다음 작업만 남겨 줄이고, 이전 내용은 [보관 문서](docs/archive/plan-history-2026-12-30.md)에 그대로 옮겼다. 배포가 끝난 모바일 개편의 ‘배포 전’ 표시를 바로잡았다.
- Node 24.18.0에서 린트를 포함한 `bash scripts/verify.sh`(873개 통과, 기존 조건부 4개 건너뜀), Chromium 테스트 112개, CNN을 켠 테스트 3개, `test:release`, `test:db` 9개를 통과했다. 싱글과 대전 결과 화면은 320×568부터 1280×900까지 겹침과 넘침을 확인했다. 실기기와 운영 서버는 미검증이다.
- 되돌릴 때는 이 변경의 커밋을 취소하고 화면과 서버를 함께 다시 빌드한다. DB 스키마는 바뀌지 않았다. 배포한 뒤에는 방문한 브라우저가 HSTS를 1년간 기억한다.

## 2026-12-30 — 배경음악 반복 구간 끊김 수정

- Chromium에서 로비곡의 반복 경계에 약 11ms의 무음을 재현했다. 두 곡 모두 Web Audio에서 AAC 패딩을 제외한 끝점으로 반복한다. 첫 조작 뒤 필요한 곡을 받아 디코딩하며, 무음 전환과 화면 정리에서 재생과 대기 중인 요청을 중단한다.
- 실제 두 곡의 반복 경계를 Chromium에서 렌더링해 추가 무음이 사라진 것을 확인했다. `bash scripts/verify.sh`는 862개 통과·기존 4개 건너뜀, 관련 Chromium 회귀 테스트는 35개 통과했다.

## 2026-12-30 — 홈·로비 BGM을 Paper Comet으로 교체

- WSOS Team의 145 BPM 퓨처 베이스 곡 `Paper Comet`을 홈·로비에 적용했다. 제작자가 지정한 반복 구간을 사용하고 [README](README.md#음원-출처와-라이선스)에 출처와 CC0 라이선스를 기록했다.
- `bash scripts/verify.sh`를 통과했다(862개 통과, 기존 4개 건너뜀). Chromium에서 홈·멀티 로비의 새 BGM 재생과 로비의 반복 전환을 확인했다.

## 2026-12-30 — 경기 BGM을 Liquid Atlas로 교체

- 싱글·대전의 공용 BGM을 WSOS Team의 172 BPM 드럼 앤 베이스 `Liquid Atlas`로 교체했다. 제작자가 지정한 반복 구간을 사용하고 [README](README.md#음원-출처와-라이선스)에 출처와 CC0 라이선스를 기록했다.
- `bash scripts/verify.sh`를 통과했다(862개 통과, 기존 4개 건너뜀). Chromium에서 싱글·PVE의 새 BGM 재생과 PVE의 반복 전환을 확인했다.

## 2026-12-29 — V3 Node.js CPU 병목 진단

- [보고서](docs/operations/deployment/postgres-v3-cpu.md)에 메인 스레드 구간별 CPU 시간, V8 표본과 동일 조작 대조 결과를 기록했다. 격리 앱에서 저장 준비 결과 재사용을 시험하고 PostgreSQL을 재조회했다. 운영 코드와 V4 스키마는 변경하지 않았다.

## 2026-12-29 — V3 PostgreSQL PVP 부하 측정

- [결과와 측정 방식](docs/operations/deployment/postgres-v3-pvp-load.md)에 10·30·50·100·200명 단계의 배치 전송과 DB 저장 차이, 경기 시작·종료 누락, 입력 지연과 컨테이너 자원을 기록했다. 운영 DB·서비스·모델은 변경하지 않았다.

## 2026-12-29 — 게임 로그 V4 설계 계획

- [V4 계획](docs/ai-ml/strategy/game-log-v4-design-plan.md)에 기존 모델 지문, V3 호환 기록 계약, 소형 VM의 수집 예산과 검증·복구 순서를 정리했다. 설계 문서만 추가했고 런타임·저장소 스키마·모델은 유지했다.

## 2026-12-29 — 홈 바로 대전, 음악 지연 로딩과 화면 마감

- 홈에 [사람 모방 AI와 바로 대전](src/client/pages/index.tsx) 버튼을 추가했다. [로비](src/client/pages/multiLobby.tsx)가 `?play=ai`를 한 번만 처리해 CNN P4 방 생성과 시작을 이어서 요청하고, 서버가 시작을 확정한다. 모델을 쓸 수 없으면 로비에서 안내하고 휴리스틱 대전을 고를 수 있게 둔다.
- 배경음악은 실제로 재생할 때만 내려받는다. 첫 조작 전에는 음원 요청이 없고, 이후에도 현재 페이지에 필요한 곡만 받는다.
- 다음 조각이 바뀔 때 NEXT·HOLD 칸에 두 색이 섞여 보이던 0.15초 전환을 제거했다. 방 상태와 입력 안내를 한국어로 바꾸고, 서버 오류 코드는 안내 문구로 표시한다. 등록하지 않은 코드는 브라우저 콘솔에 남긴다.
- 네 페이지에 설명과 링크 미리보기 태그를 넣고, [미리보기 이미지](src/client/assets/og-image.png)를 고정 주소 `/assets/og-image.png`로 제공한다. 실제 메신저에서의 표시는 배포 후 확인이 필요하다.
- [README](README.md)의 정지 화면을 로컬에서 녹화한 [30초 경기](docs/design/assets/pve-cnn-demo.gif)로 바꿨다. 왼쪽 보드는 촬영용 자동 입력이다.
- Node 24.18.0에서 `bash scripts/verify.sh`를 통과했다(862개 통과, 기존 4개 건너뜀). Chromium 테스트 104개와 CNN을 켠 테스트 3개가 통과했다. 네 묶음으로 나눠 동시에 실행했다. NEXT 색 검사는 이전 스타일을 되돌리면 실패한다. 실기기와 운영 서버는 미검증이다.

## 2026-12-29 — CC0 배경음악과 줄 삭제 합성음 적용

- 로비·경기 BGM을 dancramp의 `HOMESTEAD`와 `ENCOUNTER`로 바꾸고 [README](README.md#음원-출처와-라이선스)에 곡별 출처와 CC0 라이선스를 기록했다. 현재 소스의 기존 MP3 세 개를 제거했다.
- [줄 삭제음](src/client/game/runtime/sound.ts)은 기존 Web Audio 합성기를 사용한다. 삭제한 줄 수에 따라 음높이와 음량을 높이고, 착지음·전투음과 독립적으로 재생한다.
- Node 24.18.0에서 `bash scripts/verify.sh`를 통과했다(862개 통과, 기존 4개 건너뜀). 관련 Chromium 테스트 15개와 실제 홈·싱글·PVE BGM 재생, 싱글 줄 삭제음·무음 전환을 확인했다.

## 2026-12-29 — 포트폴리오 도입부에 플레이 평가 반영

- [포트폴리오](docs/portfolio/portfolio-project-document.md) 도입부에 사람을 잘 따라 한다는 전반적인 평과 일부 의견(일부러 쉼, 적은 실수, 빠른 판단)을 추가하고 [기존 입력 시간 비교](docs/ai-ml/experiments/human-imitation-feedback-audit-2026-12-17.md)와 연결했다. 평가는 친구 2명의 의견을 사용자가 전달한 내용이며, 플레이 조건은 기록되지 않았다. 새 측정이나 코드 변경은 없다.
- 문서 상단에 개인 프로젝트의 담당 범위와 AI 코딩 도구 사용을 밝히고, 배경음악은 CC0 음원으로 표기했다.

## 2026-12-18 — 가로 홈·로비의 터치 검증 범위 조정

- [가로 홈·로비 테스트](e2e/productTouchControls.spec.js)에서 문서 전체 크기와 스크롤 위치 검사를 제거했다. 주요 버튼과 입력창의 화면 내 위치, 활성 상태, 터치 지점 가림 여부를 검사한다.

## 2026-12-18 — 가로 홈·로비와 간단 조작 배치 보완

- 가로 대전의 상대 이름과 점수·줄 수를 위쪽에 모으고 미니 보드를 줄였다. 간단 모드는 버튼 높이를 52px에서 76~92px로 키웠다. 보드를 상단에 붙이고 스폰 영역에 격자를 표시했다. 40행 판정과 전체 모드 버튼은 유지했다.
- 가로 홈의 두 모드와 멀티 로비의 참가·방 생성, 난이도, 대기실, 채팅을 화면 높이에 맞춰 배치했다. 긴 닉네임과 사람 모방 AI 안내를 포함한 가로 화면 6종을 검사했다. CNN 선택 화면은 기능 응답을 모의해 확인했다.
- Node 24.18.0에서 `bash scripts/verify.sh` 통과(862개 통과, 기존 모델 관련 4개 건너뜀), 관련 Chromium 테스트 37개 통과. 실기기 키보드와 브라우저 UI는 미검증이다.

## 2026-12-18 — 모바일 화면과 간단·전체 조작

- 작은 화면에서 보드와 터치 버튼이 잘리던 문제를 수정했다. 홈 카드 여백을 줄이고, 경기에서는 내 보드와 가로형 대기 공격 게이지를 우선 배치했다.
- [터치 조작](src/client/game/ui/touchControls.tsx)에 모드 저장, 내 보드 좌우 탭 회전, 홀드 사용 표시를 추가했다. 조작 전환 시 눌린 입력을 해제한다. 서버 판정, 게임 규칙, AI와 로그 형식은 유지했다.
- 두 손가락을 사용하는 테스트에서 손을 뗀 포인터를 정확히 해제하도록 수정했다. Node 24.18.0에서 `bash scripts/verify.sh` 통과(862개 통과, 기존 모델 관련 4개 건너뜀), 관련 Chromium 테스트 46개 통과. 실기기 검증과 배포는 진행하지 않았다.

## 2026-12-18 — 프로젝트 소개와 포트폴리오 갱신

- [README](README.md)에 실제 대전 화면과 CNN 실행 방법을, [포트폴리오](docs/portfolio/portfolio-project-document.md)에 화면 설계, 동기화, 모방 AI 발전 과정과 서버 부하 측정 결과를 정리했다. [7월 문서 원본](docs/archive/portfolio-project-2026-07-24.md)은 별도로 보존했다.
- 배포 기준 빌드를 로컬에서 열어 Chromium으로 CNN 대전 진입과 동작 표시를 확인했다. 모바일 이미지는 390×844 화면 에뮬레이션이다.

## 2026-12-17 — 사람 모방 PVE 체감 속도와 목표 실패 감사

- 사람 115경기의 세션별 시간 분포를 재집계했다. 두 모드 공통 세션이 3개여서 모드가 속도 차이를 만든다는 해석을 보류했다.

- [분석 기록](docs/ai-ml/experiments/human-imitation-feedback-audit-2026-12-17.md)과 익명 집계에 24경기 시간 비교, 새 32경기 실행 실패 및 이전 24조각 대조를 남겼다. 서비스와 가중치는 변경하지 않았다.

## 2026-12-17 — CNN 첫 입력에 T2 적용

- 직전 고정 시각, 줄 삭제 연출과 첫 버튼을 기준으로 대기한다. 기존 550ms 하한을 제거했고 후속 T와 모델 가중치는 유지했다. [T2 배포 정보](docs/operations/deployment/cnn-pve.md)와 [부하 결과](docs/operations/deployment/cnn-worker-load.md)에 기록했다.
- 전체 회귀 864개 통과·기존 1개 건너뜀, 릴리스 및 Chromium CNN 대국 통과. 로컬 서버만 실행했다.

## 2026-12-17 — CNN 첫 입력 대기 비교

- [T0~T3 결과](docs/ai-ml/experiments/human-first-input-timing-2026-12-17.md)에서 사람 PVE 검증 11경기의 PPS와 배치 간격 분포에 T2가 가장 가까웠다. 24시드에서 목표 성공은 모두 959/960이다. T2도 빠른 연속 고정이 많아 서비스 변경은 보류했다.

## 2026-12-17 — 기존 사람 기록 첫 입력 및 PPS 분포 감사

- [조사 보고서](docs/ai-ml/experiments/human-first-input-pps-audit-2026-12-17.md)와 익명 집계에 운영 DB 백업 2개 중복 검산, 20행·40행 분리, 첫 입력 및 배치 속도 분포를 기록했다. 최신 백업 이후 운영 데이터는 접근하지 못했다.

## 2026-12-17 — 실시간 통신 의존성 보안 패치와 CNN 연속 하드드롭 보정

- [잠금 파일](package-lock.json)의 engine.io 6.6.11 → 6.6.13, socket.io-adapter 2.5.8 → 2.5.9, ws 8.21.1 → 8.23.3. npm ci 후 전체와 운영 감사에서 알려진 취약점 0건을 확인했다.
- T는 각 조각의 첫 버튼 대기를 예측하지 않는다. 직전 고정과 다음 CNN 하드드롭 사이에 550ms 하한을 적용했다. 1초 내 연속 3고정을 줄이기 위해 500ms에 여유 50ms를 둔 운영 설정이다. 첫 조각과 더 긴 모델 대기, 이동·회전, 중력 규칙은 유지했다.
- [기존 조작 진단](scripts/ml/notebooks/human_placement_cnn_drop_pattern.ipynb)의 8개 고정 시드와 가상 시계에서 보조를 켠 첫 40고정씩을 수정 전후 대조했다. 각 경기에서 연속 3고정의 첫째와 셋째가 1초 이내인 구간은 29/304 → 0/304, 최소 시간은 390 → 1,100ms였다. 연속 2고정 간격 중앙값은 양쪽 810.5ms였고 동일 목표 320개를 모두 달성했다.
- [Docker 부하 검사](docs/operations/deployment/cnn-worker-load.md)의 0.25 CPU, 320MiB, V8 192MiB 조건에서 임시로 클라이언트의 AI 조각 번호 증가 시각을 계측했다. 30초 3방 94고정 중 3고정 구간 88개에서 1초 이내 0건, 최소 1,104ms였다. CNN 전환 실패와 사용자 입력 거절이 없었다. 실제 OCI 측정은 수행하지 않았다.
- 전체 회귀 863개 통과·기존 1개 건너뜀, 릴리스와 Chromium CNN 대국 검증 통과. 속도 보정 롤백은 보안 패치를 유지하며 CNN 고정 간격만 해제한다.

## 2026-12-17 — CNN PVE 작업자 공유와 장애 복구

- 여러 방의 CNN 배치 요청을 순서대로 처리하고 경기 종료 시 취소한다. 추론 무응답·스레드 오류 이후 기존 작업자를 종료하고 자동 교체한다. 모델과 조작 규칙은 유지했다.
- 초기 추론 지연을 줄이기 위해 서버에서 요청을 받기 전에 모의 보드로 8번 예열한다. [Socket.IO 부하 검사 및 복구 기록](docs/operations/deployment/cnn-worker-load.md)에 실행 조건과 한계를 남겼다. 전체 회귀는 862개 통과, 기존 1개 건너뜀이다.

## 2026-12-17 — PostgreSQL 기동 검증 시간 연장

- 운영 Docker 검증은 일시 정지된 DB에서 첫 쓰기 시도 후 실패가 기록되고 PVE가 계속되는지 확인한다.

- 기동 시 연결과 스키마 조회에 각각 5초를 허용한다. 런타임 연결 제한을 1초로 올리고 재시도 전에 충돌 조회까지 포함한 비용을 확인한다. 기동 실패에는 민감정보 없이 원인 코드를 기록한다.

## 2026-12-16 — 사람 모방 AI 메뉴 통합

- 기존 실험 두 항목을 로비에서 숨겼다. CNN P4와 동결 조작·타이밍 모델을 서버에서 실행하며 운영 이미지에 [검증된 가중치 두 개](docs/operations/deployment/cnn-pve.md)를 포함해 자동 활성화한다. 모델이 준비되지 않으면 기본 휴리스틱을 유지한다.

## 2026-12-16 — OCI 게임 서버 부하 테스트 환경 계획

- [성능 계획](docs/archive/plan-history-2026-12-30.md#oci-부하-테스트-환경-구성-계획)에 게임 실험 VM과 도구 VM의 배치, Compose·Prometheus·Grafana 검증, Socket.IO PVP 1·10·50방 기준선의 실행 및 판정 조건을 추가했다. 현재 단계는 문서 설계다.

## 2026-12-16 — CNN P4 버튼 패턴 진단

- [재현 Notebook](scripts/ml/notebooks/human_placement_cnn_drop_pattern.ipynb)과 [분석 결과](docs/ai-ml/experiments/human-placement-cnn-drop-pattern-2026-12-16.md)에 조건부 보조의 영향과 A0의 원래 버튼 제안을 구분해 기록했다. 보조를 꺼도 2회 조작 후 하드드롭은 동일했다. 실행 중인 서버와 서비스 정책은 변경하지 않았다.

## 2026-12-16 — Node.js CNN P4 로컬 PVE

- [가중치 내보내기와 검증](scripts/ml/notebooks/human_placement_cnn_node_export.ipynb), [경량 점수 계산](src/server/services/humanPlacementCnn.ts), [전용 작업 스레드](src/server/services/humanPlacementWorker.ts)를 연결했다. 후보 63,196개를 대조했고 1,378턴 전부 같은 배치를 선택했다.
- [로컬 미리보기](docs/ai-ml/contracts/human-imitation-serving-artifact.md#cnn-p4-미리보기)에 P4 정책과 상태 표시를 추가했다. 두 모방 정책의 Chromium 경기·종료, 모바일 메뉴, 비활성 서버, 작업자 실패·종료 후 응답을 검사했다. 서비스용 Python 의존성, 새 패키지, DB 변경이나 운영 배포는 없다.

## 2026-12-16 — 사람 배치 정확도 정체 진단

- [분석 Notebook](scripts/ml/notebooks/human_placement_cnn_plateau.ipynb)과 [조사 보고서](docs/ai-ml/experiments/human-placement-cnn-plateau-2026-12-16.md)에 반복 상태의 사람 선택, P4 배치 직후 결과, 경기 안의 성향 차이, 공개 Next까지의 단기 유사성을 기록했다. 같은 조건의 반복 튜닝을 멈출 기준을 제안했다. 재학습·서비스 변경은 없다.

## 2026-12-16 — P7 과거 배치와 이력 길이 대조

- [실험 Notebook](scripts/ml/notebooks/human_placement_cnn_history.ipynb)에서 같은 플레이어의 연속된 배치 최대 8개를 CNN에 결합했다. [검증 결과](docs/ai-ml/experiments/human-placement-cnn-history-2026-12-16.md)에 이력 유무별 정답, Hold F1, 최근 4개만 주거나 순서를 뒤집은 경우의 변화와 한계를 기록했다. P4 대비 순증 2턴은 이력 없는 구간에서 얻은 4턴과 이력 있는 구간에서 잃은 2턴의 합이다. 기존 모델과 서비스를 유지한다.

## 2026-12-15 — CNN 순위 손실과 오답 선택 대조

- [학습 Notebook](scripts/ml/notebooks/human_placement_cnn_hard_negative.ipynb)에서 P4·P5·P6 세 조건을 같은 초기화와 순서로 학습하고 [결과](docs/ai-ml/experiments/human-placement-cnn-hard-negative-2026-12-15.md)를 기록했다. P6은 P4 대비 47건을 새로 맞히고 41건을 잃었다. 무작위 대조와의 차이는 1턴이었다. 기존 모델과 서비스는 그대로다.

## 2026-12-15 — P4 상위 후보의 오류 유형 재집계

- [저장된 검증 결과 분석](ai-harness/runs/human-placement-cnn-top3-analyze-result-2026-12-15.md)에서 사람 배치가 2·3위인 350턴을 위치 차이 129건, 방향 차이 128건, Hold 불일치 93건으로 분류했다. 다음 학습 대조만 제안했다.

## 2026-12-15 — P4 데이터 규모·학습 횟수와 추론 자원

- [학습 곡선 Notebook](scripts/ml/notebooks/human_placement_cnn_learning_curve.ipynb)에서 9개 조건의 점수와 가중치를 검증하고 [결과와 서버 자원 조사](docs/ai-ml/experiments/human-placement-cnn-learning-curve-2026-12-15.md)를 기록했다. 기존 P4 8 epoch를 정확히 재현했다. 32 epoch에서는 훈련 정확도가 올랐지만 개발 검증 정답이 30건 줄었다. 로컬 CPU에서 1,378턴의 선택을 재현하고 사용자가 제공한 OCI 자원 현황과 대조했다. 예약 Test와 서비스·배포 설정은 그대로다.

## 2026-12-15 — 배치 모델 CNN 구조 비교

- [실험 보고서](docs/ai-ml/experiments/human-placement-cnn-2026-12-15.md)와 [학습 Notebook](scripts/ml/notebooks/human_placement_cnn.ipynb)을 추가했다. 같은 3채널 입력에서 CNN이 MLP보다 23경기 모두 정확한 배치를 더 많이 골랐다. 보드 변화량을 더한 P4는 개발 검증에서 870/1,378턴을 맞혔다. 모델 3개와 예측 점수를 재로드해 집계하고 서비스·기존 가중치·예약 Test는 유지했다.

## 2026-12-14 — 사람 배치 판단의 보드 변화 대조

- [실험 결과](docs/ai-ml/experiments/human-placement-board-change-2026-12-14.md)와 [Notebook](scripts/ml/notebooks/human_placement_board_change.ipynb)을 추가했다. 동결 P가 선택한 조각으로 각 후보를 놓아 본 뒤 다섯 변화량으로 점수를 보정했다. 기존 정답 32건을 잃고 오답 223건을 새로 맞혀 43.76%→57.62%로 개선됐다. Hold 후 정확 배치 한 건 손실로 채택을 보류했다. 서비스·동결 모델·데이터 분할은 변경하지 않았다.

## 2026-12-14 — 기존 로그의 경기 단위 연결 복원 실험

- [복원 비교 명세](ai-harness/ml-experiments/experiments/human-input-state-linked-replay.md)와 [Notebook](scripts/ml/shared-encoder/notebooks/human_input_state_linked_replay.ipynb)을 작성하고 고정된 6경기를 한 번 재생했다. [결과 보고서](docs/ai-ml/experiments/human-input-state-linked-replay-2026-12-14.md): 645턴 중 630턴은 최종 배치와 보드에 맞는 경로가 있었으나, 턴 연결로 높이와 직전 거부를 추가로 확인한 입력은 없었다. 저장본 재집계·ML·저장소 검증 완료. 학습·제품 변경 없음.

## 2026-12-14 — 로컬 사람 모방 PVE에 조건부 BFS 연결

- [로컬 실행 방법과 보조 조건](docs/ai-ml/contracts/human-imitation-serving-artifact.md#로컬-하이브리드-pve)을 추가했다. 로비에서 직접 고른 보통 난이도 사람 모방 AI에만 적용한다. 기존 모델의 목표와 대기, 서버의 입력 예약과 중력 처리를 유지한다. 한 조각이 끝나면 A가 다시 조작한다.
- 동결 모델로 과거 실험 14번의 두 번째 조각을 재현했다. 조각당 24제안 상한·복귀 및 브라우저의 메뉴 표시·실제 경기 시작과 종료를 확인했다. 전체 851개 통과·기존 조건부 1개 생략, ML 255개 통과, Chromium PVE 6개 통과. 원본 가중치·운영 설정·배포 절차는 유지했다.

## 2026-12-14 — 상시 BFS와 조건부 BFS 보조의 경기·모방 비교

- [실험 결과](docs/ai-ml/experiments/human-imitation-bfs-vs-hybrid-2026-12-14.md)에 새 24쌍의 경기와 40행 사람 검증 1,378턴 대조를 기록했다. 동결 P·T에서 A를 뺀 상시 BFS의 목표 일치율은 99.79%, 하이브리드는 97.33%였다. 사람과 P가 같은 배치를 고른 603턴의 버튼 순서 유사도는 각각 57.34%, 62.17%였다. 두 원장 수집 후 pandas 집계 입력을 수정하고 저장본에서 재검증했다. 학습·서비스·DB 변경은 없다.

## 2026-12-14 — 좌우 반복 중 조각 마무리 대조

- [마지막 조작 개선 조사](docs/ai-ml/experiments/human-imitation-loop-recovery-2026-12-14.md)에 이전 96경기 원장 재집계와 새 24쌍의 오프라인 실험을 기록했다. 처음 조건이 맞은 13경기에서 11건을 구제하고 기존 성공 2건을 보존했다. 입력 분포 보존 기준에 미달해 기존 G를 유지한다.

## 2026-12-08 — 조작 A 사람 전용 500회 대조

- [비교 결과](docs/ai-ml/experiments/human-imitation-human-only-control-2026-12-08.md): A1의 사람 배치를 맞추고 나머지 엔진 시범을 사람 행으로 바꿔 후보 하나를 학습했다. 새 48경기의 어려운 같은 상태에서 사람 전용과 A1은 각각 27/73, 동결 A0는 31/73이었다. 전체 경기와 Hold의 차이를 분리해 기록했고 서비스 정책은 그대로다.

## 2026-12-08 — 사람·엔진 시범을 섞은 조작 A 지도학습

- [Final 및 사람 개발 Validation 결과](docs/ai-ml/experiments/human-imitation-supervised-action-2026-12-08.md): 동결 P/T/G에서 A1/A2를 각각 500회 지도학습했다. 같은 어려운 80상태에서 A0 대비 구제 3/4건·손상 각 1건. 자세 추가의 별도 근거는 부족했고 A1은 개발 후보로만 보존한다. 서비스 모델 교체 없음.

## 2026-12-07 — K3 반환 상태에서 실제 목표 도달 가능성 확인

- [오프라인 결과](docs/ai-ml/experiments/human-imitation-k3-return-reachability-2026-12-07.md): 기존 양쪽 실패 18상태·10조각에서 반환 상태를 재현하고, 기존 중력과 동결 T에서도 원래 목표에 닿는 대안 입력열을 18/18상태에서 확인했다. 학습·새 시드·서비스 변경 없이 저장본 재집계 완료.

## 2026-12-07 — 2·3버튼 보조 뒤 동결 G 제어 반환 비교

- [오프라인 결과](docs/ai-ml/experiments/human-imitation-bounded-handoff-2026-12-07.md): 단일 버튼으로 구제되지 않던 20상태·12조각을 재분기해 K2/K3가 반환 뒤 각각 1개/2개 조각을 구제했다. 원래 성공한 13상태에서 3개/4개를 잃었다. 원장 재집계 완료, 가중치·서비스 변경 없음.

## 2026-12-04 — 하드드롭 제외 직후 버튼·시간 분리 대조

- [오프라인 결과](docs/ai-ml/experiments/human-imitation-after-hard-drop-exclusion-2026-12-04.md): 새 24경기의 분기에서 버튼만 교체한 조건과 버튼마다 동결 대기를 복원한 조건을 비교했다. 4경기에서 5상태가 구제됐지만, 배치·조작 가중치나 서비스 정책은 변경하지 않았다.

## 2026-12-03 — 동결 모델 학습 원인 조사

- [원인 조사 보고서](docs/ai-ml/experiments/human-imitation-frozen-model-cause-audit-2026-12-03.md)에 P/A/T 원 학습과 서빙 구성을 대조하고 사람 Train·개발 검증과 기존 G 실행을 재집계했다. 과거 3개 시드의 연속 좌우 13턴을 재생해 하드드롭 제외 이후의 버튼 선택을 확인했다. 재생 명령과 원인별 대조 방법을 수록했다.

## 2026-12-03 — 로컬 G 보정 검토와 후속 학습안

- [첫 오배치 수정 리뷰](docs/ai-ml/experiments/human-imitation-first-miss-review-2026-12-03.md)에 저장된 경기별 재집계, 버튼 선택·만기와 스폰 진단의 반례, 조작·배치 학습 후보의 비교 기준을 기록했다.

## 2026-12-03 — 사람 모방 G·조작 A·배치 P의 세 단계 오프라인 비교

- [비교 기록](ai-harness/ml-experiments/experiments/human-imitation-sequential-improvements.md): 만기 기다리기, 학습 조작 잔차, 근접 배치 종료 위험을 서로 분리해 평가했다. 현재 G와 동결 P/A/T를 유지한다. 후보는 로컬 revision에만 보존하며, 새 데이터를 수집하거나 서비스에 연결하지 않았다.

## 2026-12-02 — 사람 모방 G의 차단 버튼 반복 수정

- [첫 오배치·생존 원인 분해](ai-harness/ml-experiments/experiments/human-imitation-local-first-miss-audit.md): 자세가 바뀐 뒤에도 막힌 직전 좌우 버튼만 재선택한다. 독립 12경기 목표 일치 834/901→1,003/1,038, 중위 간격 179ms 유지 및 실제 루프백에서 재선택 입력 적용·종료 정리 확인. 정확 실행에서도 남은 생존 문제는 배치를 강제하지 않고 별도로 기록했다.

## 2026-12-02 — 사람 모방 G를 선택형 로컬 미리보기로 연결

- [조기 종료 진단과 실행 방법](docs/ai-ml/contracts/human-imitation-serving-artifact.md#조기-종료-진단--같은-배치-목표-다른-실행): 같은 10개 조각열에서 배치 목표를 모두 맞춰도 자체 게임오버 10/10이라 동결 모델을 유지했다. 자동 휴리스틱 대체를 없애고 루프백 개발 서버에서 사용자가 보통 PVE의 미리보기를 직접 선택하도록 했다. 기본 정책·V4·운영 배포는 그대로다.

## 2026-12-01 — 사람 모방 PVE에서 I자 배치 우선 규칙 제거

- [결정 기록](docs/ai-ml/contracts/human-imitation-serving-artifact.md#g-개선-계획--조기-전환과-i자-공격-기회): 공격 점수로 학습된 목표를 덮어쓰지 않는다. 기존 G 만기·차단 안전·다음 조각 복구는 보존한다.

## 2026-12-01 — 로컬 G의 조기 전환과 I자 배치 대조

- [개선 계획과 대조 결과](docs/ai-ml/contracts/human-imitation-serving-artifact.md#g-개선-계획--조기-전환과-i자-공격-기회): 막힌 입력을 같은 자세에서 되풀이하지 않고, 한도에 걸린 조각 뒤에는 모방을 재개한다. 도달 가능한 즉시 I자 4줄에 한정한 전술 보조는 오른쪽 홈에서 0→4줄·공격 0→4로 확인했다. 동결 모델과 공개 정책은 유지한다.

## 2026-12-01 — 로컬 사람 모방 PVE의 입력 확인을 G로 변경

- [로컬 실행](docs/ai-ml/contracts/human-imitation-serving-artifact.md#현재-로컬-실행--g)에서 모든 버튼에 만기 이벤트를 적용했다. 막힌 좌우 이동은 문맥이 달라질 때까지 보류하고, 한 경기 범위·기존 중력·실패 전환·기본 휴리스틱을 유지한다. 동결 가중치와 공개 UI는 변경하지 않았다.

## 2026-12-01 — 동결 Human 모방 AI를 로컬 PVE에 연결

- [실행·롤백 절차](docs/ai-ml/contracts/human-imitation-serving-artifact.md#a-연결-2단계--로컬-pve-한-경기). 동결 P/A/T를 100ms 확인 방식으로 로컬 첫 PVE 보통 한 경기에 연결했다. 새로운 모델·UI·Socket 정책은 없으며 모방 AI 고정은 학습 로그에서 제외했다.

## 2026-12-01 — 기존 Human 입력 직전 상태 부분 재현

- [비학습 파일럿](ai-harness/ml-experiments/experiments/human-input-state-partial-replay.md)의 독립 Notebook을 구현하고 엔진 fixture·고정 24턴을 실행했다. 저장 209개 입력에서 행은 0건, 회전은 156건, 직전 차단 여부는 106건만 가정 내에서 일치했다. 최종 배치·보드와 양립한 20턴의 중간 행은 모두 모호했다. 원본·모델·서비스 변경 없음.

## 2026-12-01 — 턴 시작 Hold 직접 예측 비교 준비

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-direct-hold-head.md)와 [새 Notebook](scripts/ml/shared-encoder/notebooks/human_imitation_direct_hold_head.ipynb)에 동결 `detach`의 분기 순위를 그대로 둔 직접 Hold 비교와 67턴 회수 분석을 준비했다. 실제 학습·코어·서비스 변경은 없다.

## 2026-12-01 — 공유 인코더 run1 설계 리뷰

- [설계 리뷰](ai-harness/runs/human-imitation-shared-encoder-design-review-2026-12-01.md)에 Hold 분기별 배치 성적, 동결 A 기준선, 경기 재표집 결과와 저장 보고서 읽기 검사의 결함을 기록했다. 기존 run1을 읽어 분석했다.

## 2026-12-01 — P·A 공유 인코더 별도 Notebook과 Full

- [Full 실행 기록](ai-harness/runs/human-imitation-shared-encoder-run-full-2026-12-01.md): 별도 폴더의 Notebook에서 두 조건 각 8 epoch를 실행했다. 비교 결과 Hold 적중 `17→15`, 오탐 `37→38`, 정확 배치 `640→635`로 공동 학습을 미채택했다. 후속 코어·서비스·동결 모델 변경은 없다.

## 2026-12-01 — P·A 공유 인코더 Notebook 구현 설계

- [공유 인코더 명세](ai-harness/ml-experiments/experiments/human-imitation-shared-encoder.md)에 입력 텐서와 GRU prefix, 턴별 손실, `detach()` 차단 검증과 Train 전용 Hold 임계값을 구체화했다. 문서만 변경했으며 Notebook·학습·서버 동작은 변경하지 않았다.

## 2026-11-30 — P·A 공유 인코더 실험 설계 계획

- [설계 계획](ai-harness/ml-experiments/experiments/human-imitation-shared-encoder.md)에 조작 오차의 역전파 경로만 다른 두 조건과 40행 데이터, 첫 학습 예산, 개발 검증 판정 기준을 명시했다. 이번 변경은 문서 작성이다.

## 2026-11-30 — 인간 모방 통합 신경망 설계 조사

- [통합 신경망 설계 검토](docs/ai-ml/experiments/human-imitation-shared-encoder-review.md)에 1A와 구별되는 공동 학습 가설, 보드 표현의 공유 범위, 데이터·실행 비교 기준을 정리했다. 문서 조사로 마감했다.

## 2026-11-30 — 동결 P의 Hold 확률합 비교

- [1A 실험](ai-harness/ml-experiments/experiments/human-hold-branch-mass.md)에서 기존 도달 가능 배치의 최고점과 Hold 후보 확률합을 비교했다. 40행 Train·개발 검증 7,888턴을 한 번 점수화했다. 확률합은 검증에서 기존에 놓친 Hold를 추가로 맞히지 못했고 정확 배치가 13건 줄어 기각했다.

## 2026-11-30 — 인간 모방 AI 회고에 대한 연구 검토

- [연구 검토](docs/ai-ml/experiments/human-imitation-research-review-2026-11-30.md)에 저장된 실행 제안과 모델의 1순위가 달랐던 비율, Hold 선택과 목표 실행의 평가 분모, 로컬 서버 검증 및 사람 비교 연구안을 기록했다. 기존 보고서와 원 논문을 검토한 문서 변경이다.

## 2026-11-30 — 인간 모방 AI 개발 회고

- [개발 회고](docs/ai-ml/experiments/human-imitation-development-retrospective.md)에 개발 순서, 데이터·모델·서버 실행의 병목, 미채택 실험, 다음 개선 우선순위와 포트폴리오 설명을 정리했다. 제품·모델·데이터는 수정하지 않았다.

## 2026-11-30 — Human 모방 AI A 연결 1단계

- [서빙 모델 계약](docs/ai-ml/contracts/human-imitation-serving-artifact.md): 동결 P/A/T에서 사용 가중치만 하나의 로컬 JSON으로 포장했다. 분리한 서버 빌드의 배치·Hold·조작·시간 결과가 오프라인 참조와 일치했다. 기본 빌드에 가중치를 포함하지 않으며, PVE 정책·UI·ticker·휴리스틱·V4는 변경하지 않았다.

## 2026-11-29 — 현재 조각 관측 S0 진단 준비

- [Notebook](scripts/ml/notebooks/human_action_live_state_observation.ipynb)에서 사람 입력별 관측 근거와 코어의 차단 상태 5개를 따로 확인한다. 같은 모델 입력에 중력만 진행한 대조를 만들고 즉시 허용 조작과 제한된 기존 T 경로를 비교한다. 사용자 Full 대기; 구현 중 새 수집·fit·제품 변경 없음.

## 2026-11-29 — 현재 조각 상태를 보는 조작 모델 실험 계획

- [실험 명세](ai-harness/ml-experiments/experiments/human-action-live-state-observation.md): 기존 자료로 검증 가능한 관측 범위를 먼저 확인하고, 적격 표본이 있을 때만 동일한 P/T·실행 조건에서 조작 A의 상태 입력 유무를 비교하도록 설계했다. 계획만 작성했으며 신규 수집·구현·Full·재학습·제품 변경은 없다.

## 2026-11-29 — 마지막 좌우 왕복 복구 보조 비교

- [실험 결과](ai-harness/ml-experiments/experiments/human-imitation-pve-bounded-cycle-assist.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_bounded_cycle_assist.ipynb): 새 90개에서 실제로 왕복할 때만 시간 검증 후 첫 입력을 골랐다. 보조 35건(0.20%), 목표 2,481→2,482/2,700, 조기 종료 4→6으로 미채택했다. 기존 모델·제품을 유지하고 이 실험을 마감했다.

## 2026-11-29 — 사람 모방 모델에서 시작하는 조작 강화학습 계획

- [RL 실험 계획](ai-harness/ml-experiments/experiments/human-imitation-recovery-rl-finetune.md): 기존 모방 모델·P/T·G를 고정한 조작 A 단독 보정, 회복 보상, 새 시드 평가와 사람 조작 리듬 보호 기준을 정의했다. 계획만 작성했고 코드·학습·제품을 바꾸지 않았다.

## 2026-11-29 — 복구 경로에 기존 모델 대기를 적용한 진단

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-recovery-timed-path.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_recovery_timed_path.ipynb): 같은 차단 스냅샷 5개에서 고정 경로를 비교했다. 추가 대기 없음과 기존 T 대기 모두 5/5 목표 도달했다. 이전 네 실패는 실제 후속 조작이 좌우 이동에 머물렀다. 모델·제품은 바꾸지 않았다.

## 2026-11-27 — 같은 오배치 직후 한 번의 복구 선택

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-recovery-once.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_recovery_once.ipynb): 8개의 같은 상태에서 시작해, 막힌 이동 뒤 목표 경로를 줄이는 유효한 대안을 한 번만 허용했다. `035`만 회복해 목표 1→29가 됐고 타이밍 설정·모델·제품은 유지했다.

## 2026-11-27 — 새 게임오버 시드의 첫 오배치와 회복 진단

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-topout-recovery-audit.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_topout_recovery_audit.ipynb): G가 종료된 8개에서 A/G 16개 추적을 재현했다. 두 번째 조각에서 공통 오배치 후 종료 전 회복은 A 8/8·G 4/8. 실행 방식이나 모델·제품은 바꾸지 않았다.

## 2026-11-27 — 새 90개 시드의 A/G 비교 완료

- [Full 결과](ai-harness/ml-experiments/experiments/human-imitation-pve-fresh-ag-comparison.md): 동일 동결 모델로 새 조각 순서 90개를 재생했다. G는 100ms 미만 전송 21.50%, 안전 위반 0이었으나 목표 배치 2,614→2,437/2,700, 조기 종료 1→8로 사전 기준에 미달했다. 모델·제품은 그대로다.

## 2026-11-27 — 새 시드에서 A/G 비교 계획

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-fresh-ag-comparison.md): 미사용 90개 조각 순서 선정, 목표 배치·조기 종료·빠른 입력과 안전 기준을 사전 정의했다. 동결 모델은 공유하며 계획만 작성했다.

## 2026-11-27 — 가로 차단 뒤 유효 입력 한 번 재선택 비교

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-single-reselection.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_single_reselection.ipynb): 실제 코어가 허용한 대안 중 모델이 한 번 재선택했다. 빠른 입력은 보존했지만 목표 고정 G 2,623→R 2,602/2,700, 조기 종료 0→3. 일부 시드의 합법적인 좌우 왕복을 확인했고 기준선·모델·제품은 유지했다.

## 2026-11-27 — 067·073 중력 고정의 경로 진단

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-gravity-lock-audit.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_gravity_lock_audit.ipynb): A/G 추적 4건을 재현했다. G 오배치 28건 중 26건은 고정 직전까지 경로가 남았고, 21건은 막힌 이동 뒤 상태 변화 대기, 5건은 예약 만기 대기였다. 나머지 2건은 중력 이동으로 마지막 경로가 사라졌다. 모델·런타임·기준선은 바꾸지 않았다.

## 2026-11-27 — 막힌 입력의 재시도와 100ms 미만 입력 검증

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-event-retry-gate.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_event_retry_gate.ipynb): 상태가 변한 뒤에만 막힌 이동을 재시도해 E 대비 조기 종료 19→0, 목표 고정 2,263→2,623/2,700. 100ms 미만 실제 전송 17.58%를 보존했으나 A보다 오배치가 35건 늘어 기준선 교체·제품 반영은 보류했다.

## 2026-11-27 — 여러 턴의 100ms 확인과 만기 실행 비교

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-event-rollout.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_event_rollout.ipynb): 90개 시드에서 A 추적을 그대로 재현하고 E를 새로 실행했다. E의 입력 간격 중앙값은 200→179ms로 줄었지만 목표 고정은 2,645→2,263/2,700, 연속 차단 종료는 1→19였다. E 채택 보류, 동결 모델과 제품은 그대로 유지했다.

## 2026-11-27 — 단일 입력의 100ms 확인과 만기 실행 비교

- [실험 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-single-input-event.md)·[Notebook](scripts/ml/notebooks/human_imitation_pve_single_input_event.ipynb): 064의 차단 8건을 당시 상태에서 각각 비교했다. 확인 대기를 없애자 1건이 적용됐고 나머지 7건은 여전히 차단됐다. 합성 경계 4건에서 이미 굳은 조각의 예약 취소와 늦게 준비된 입력의 안전 경계를 확인했다. 가상 시각의 단일 입력 증거로, 여러 턴 성능·제품 반영·재학습은 범위 밖이다.

## 2026-11-27 — 타이밍 비교의 088번 가상시간 오차 수정

- [비교 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-timing-deadline.md): 가상 시계 소수점 잔여 때문에 미전송 취소 입력의 예약 표기가 달랐다. 정수 시계를 사용하며, 실제 전송·고정과 나머지 필드의 정확 대조는 유지한다. 기존 보고서와 제품은 변경하지 않았다.

## 2026-11-27 — AI 입력 예약 기준과 확인 주기 비교 준비

- [명세](ai-harness/ml-experiments/experiments/human-imitation-pve-timing-deadline.md)와 [Notebook](scripts/ml/notebooks/human_imitation_pve_timing_deadline.ipynb)은 예약 시점 대신 직전 전송부터 대기를 계산하는 A와, 같은 방식에서 확인을 50ms로 바꾼 B를 동일 90개에서 비교한다. Full 미실행, 새 스케줄은 오프라인에서만 사용한다.

## 2026-11-27 — 재검사 보정의 사람 기록 비교 준비

- [100시드 Full](ai-harness/ml-experiments/experiments/human-imitation-pve-retry-recheck-100.md)에서 새로운 90개 시드의 목표 도달은 2,520→2,577/2,700이었다. [비교 Notebook](scripts/ml/notebooks/human_imitation_pve_retry_human_comparison.ipynb)은 그 저장 기록을 실제 Human의 조작·리듬·Hold·배치 분포와 별도로 대조한다. 동일 보드에서의 모방 정확도는 미지원. 분석 Full 미실행, 모델·제품 변경 없음.

## 2026-11-27 — 사람 모방 AI 재검사 보정의 100시드 비교 준비

- 004·010은 둘 다 반복 종료를 회복했다(목표 도달 31/60→55/60). [100시드 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-retry-recheck-100.md)는 기존 10개와 새로운 90개에서 동일 조각 순서로 보정 전후를 비교한다. Full-only 준비, 미실행. 모델과 제품 정책은 변경하지 않았다.

## 2026-11-27 — 벽 반복 비교의 결과 검증 오탐 수정

- [004·010 Notebook](scripts/ml/notebooks/human_imitation_pve_retry_recheck.ipynb)에서 하드드롭 제외 뒤 좌우 재시도도 제외하는 정상 순서를 검사에 반영했다. 막힘 재확인과 대조군 재현 검사는 유지한다. 러너·모델 변경 없음, Full 재실행 대기.

## 2026-11-27 — 사람 모방 AI 벽 반복 비교와 Full-only 기본값

- 동결 평가에서 004·010이 벽 방향 반복으로 멈췄다. [비교 명세](ai-harness/ml-experiments/experiments/human-imitation-pve-retry-recheck.md)는 막힌 방향을 현재 자세에서 다시 검사한다. 새 Full은 미실행이다. 신규 ML Notebook은 Smoke 없이 `RUN_FULL=True`로 두고 기존 실행본은 보존한다.

## 2026-11-27 — 사람 모방 AI 로컬 실행 동결과 새 시드 평가 준비

- [명세·동결 지문](ai-harness/ml-experiments/experiments/human-imitation-pve-frozen-new-seeds.md)과 [Notebook](scripts/ml/notebooks/human_imitation_pve_frozen_new_seeds.ipynb): P/A/T와 기존 보정·코어의 현재 실행을 고정했다. 별도 시드의 스모크가 2회 일치했고 새 시드 10개 × 30개의 목표 도달·미고정을 볼 Full은 대기다. 재학습과 제품 변경은 없다.

## 2026-11-24 — 사람 모방 AI 015 대기 단독 효과 확인

- [명세·결과](ai-harness/ml-experiments/experiments/human-imitation-pve-isolated-wait-015.md)와 [Notebook](scripts/ml/notebooks/human_imitation_pve_isolated_wait_015.ipynb): 승인 Full에서 추가 대기 0ms, 첫 회전 289ms만, 소프트드롭 367ms만 모두 목표에 고정됐다. 단독으로는 기존 T 전체의 실패를 설명하지 못했고, 두 대기의 조합은 미검증이다. 모델과 제품 정책은 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 015 짧은 경로의 T 대기 복원 준비

- 직전 Full은 소프트드롭 1회 경로만 추가 대기 0ms에서 목표에 고정했다. [명세](ai-harness/ml-experiments/experiments/human-imitation-pve-short-path-timing-015.md)와 [Notebook](scripts/ml/notebooks/human_imitation_pve_short_path_timing_015.ipynb)은 같은 5개 입력에 기존 T 대기를 다시 적용한다. 새 Full은 사용자 대기다. 모델과 제품 정책은 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 015 소프트드롭 생략 비교 준비

- 직전 사용자 Full에서 추가 대기 0ms도 목표 밖 같은 칸에 자동 고정됐다. [명세](ai-harness/ml-experiments/experiments/human-imitation-pve-gravity-path-015.md)와 [Notebook](scripts/ml/notebooks/human_imitation_pve_gravity_path_015.ipynb)에 같은 서버 규칙으로 소프트드롭 2·1·0회 경로 비교를 추가했다. 새 Full은 사용자 실행 대기다. 모델과 제품 정책은 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 015 고정 경로·대기시간 비교 준비

- [명세](ai-harness/ml-experiments/experiments/human-imitation-pve-path-timing-015.md)와 [Notebook](scripts/ml/notebooks/human_imitation_pve_path_timing_015.ipynb)에 같은 경로의 T 대기와 추가 대기 0ms 비교를 추가했다. 기존 ticker에서 첫 회전만 적용하는 스모크가 통과했다. 여섯째 조각의 고정 결과는 사용자 Full 대기다. 모델·제품 정책은 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 015 단일 조작 교체 비교

- [단일 교체 대조](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#015-단일-조작-교체): 289ms를 그대로 두고 오른쪽 입력 한 건만 반시계 회전으로 바꿨다. 한 행 더 내려갔지만 목표는 회복하지 못했다. 모델·실행 보정·제품은 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 015 턴 고정 실패 추적

- [015 진단](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#015-여섯째-턴-진단): 고정 직전까지 경로는 남았고, 마지막 오른쪽 제안 두 번은 선택 때부터 막혀 있었다. 모델 대기와 서버 tick 지연을 분리했다. 가중치와 실행 정책은 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 실행 보정 짝 비교

- [실행 보정 대조](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#실행-보정-대조): 같은 가중치·조각 순서에서 세 보정을 비교했다. 반복 종료는 해소됐으나 잘못된 고정은 중력 고정으로 남아 10×30 확장을 실행하지 않았다. 보정 뒤 조작을 조건으로 T를 다시 계산했다.

## 2026-11-24 — 사람 모방 AI 여러 턴 조작 추적

- [로컬 서버 추적](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#여러-턴-조작-추적): 조작 제안·서버 적용·최종 고정을 나누고, 벽 방향 반복 차단과 목표보다 이른 하드드롭을 확인했다. 제품 정책이나 가중치는 변경하지 않았다.

## 2026-11-24 — 사람 모방 AI 긴 대기 예약 허용

- [스모크 결과](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#동결-모델-pve-서버-스모크-2026-11-24): 예약은 동결 모델의 최대 출력 3,437ms까지 허용하고 추론 응답 기한 2,000ms는 유지한다. 대기 후 입력 한 번과 대기 중 고정 시 취소를 확인했다. 실제 PVE 정책은 변경하지 않았다.

## 2026-11-24 — Human 모방 동결 모델 PVE 서버 스모크

- [스모크 결과](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#동결-모델-pve-서버-스모크-2026-11-24): 실제 모델을 테스트 ticker에 주입해 목표 고정과 3,437ms 대기 제안 차단을 확인했다. 학습·가중치·제품 정책은 변경하지 않았다.

## 2026-11-24 — Human 모방 모델 오프라인 추론 대조

- [검증 결과](ai-harness/ml-experiments/experiments/human-imitation-offline-inference-parity.md): 기존 가중치로 Python↔TypeScript의 배치·행동·타이밍 선택을 고정 소표본에서 대조했다. 0ms와 3,437ms 선택도 일치했다. 학습·가중치·PVE 제품 경로는 그대로다.

## 2026-11-24 — 사람 모방 AI 예약 검증 파일 이름 명확화

- 예약 검증 코드와 테스트 이름을 `HumanImitationPendingInputPreflight` 계열로 맞췄다. `PVE` 전체가 아니라 사람 모방 정책 전용 검증이며 기존 동작·서비스 연결은 그대로다.

## 2026-11-22 — Human 모방 AI PVE 예약 안전성 합성 검증

- [검증 결과](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#구현과-관찰): 실제 코어의 Hold·고정·공격 변화와 가짜 시계/모델로 오래된 입력 취소, 방 간 격리, 시간·입력 한도를 확인했다. 기존 PVE 정책·모델·학습 데이터는 변경하지 않았다.

## 2026-11-22 — Human 모방 AI PVE 체험 전 안전 검증 준비

- [안전 명세](docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md)에 같은 조각 번호에서의 Hold, 대기 공격, 경기 종료·재시작 등 예약 취소 조건과 합성 검증 기준을 정리했다. 모델·런타임 변경과 검증 실행은 아직 하지 않았다.

## 2026-11-22 — Human 모방 AI 실험 대화 Q&A 정리

- [Q&A](QnA.md#q-v4-이후에는-사람의-배치조작타이밍을-어떻게-학습했고-무엇을-확인했는가-2026-11-22-정리)에 데이터·지표·하드드롭·Hold·동결 관련 질문과 사용자 관찰/검증 결과의 경계를 기록했다. 다음 gate는 PVE 체험 전 안전 검증이며 모델·서비스 변경은 없다.

## 2026-11-20 — Human 모방 AI 개발 후보 로컬 동결

- [감사 기록](ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md)에 P/A/T 조합·기존 보정·재현 방법·ignored 입력 지문을 고정했다. 저장 30쌍의 집계와 별도 두 구간의 독립 재로드 재현을 확인했다. 새 가중치·제품 변경·commit 없음.
- 고정 직전 홀드 19쌍은 규칙 증거로만 보존했다. 시간 이득을 위한 새 Hold 정책은 포함하지 않는다. 다음은 사이트 연결 전에 안전 계약을 확인하는 단계다.

## 2026-11-20 — 홀드 시간 비교 Notebook의 Node 선택 수정

- GUI 커널 PATH가 Node 22여도 [고정 직전 Hold Notebook](scripts/ml/notebooks/hold_lock_timing_probe.ipynb)이 `.nvmrc`에 맞는 nvm 설치본을 선택한다. 버전 계약·게임 코드·사용자 Full 설정은 변경하지 않았다.

## 2026-11-20 — 홀드 후보 비교 마감·시간 효과 재현 준비

- 전체 후보는 AP가 소폭 개선됐으나 Hold 정답 12→11, 정확 배치 602→600으로 미채택. 기존 정책을 유지한다.
- [고정 직전 Hold Notebook](scripts/ml/notebooks/hold_lock_timing_probe.ipynb)·[명세](ai-harness/ml-experiments/experiments/hold-lock-timing-probe.md)를 추가했다. 코어 합성 상태에서 대기/홀드 첫 고정 시각을 비교하며 사람 로그·학습·제품 변경은 없다. 사용자 Full 대기다.

## 2026-11-20 — 홀드 1위 배치 결과 마감·전체 후보 비교 준비

- 직전 배치 차이는 개발 AP 0.1860→0.2048이었으나 고정 기준 Hold 정답은 무보정 P 15건 대비 12건이었다. P 유지. [전체 후보 비교 Notebook](scripts/ml/notebooks/human_hold_placement_envelope.ipynb)과 [명세](ai-harness/ml-experiments/experiments/human-hold-placement-envelope.md)에 도달 가능 전체 배치의 기회 비교를 준비했다. 실제 Full 미실행, 모델/제품 배포 변경 없음.

## 2026-11-20 — 홀드 전역 보정 종료·배치 결과 비교 준비

- 전역 상수는 Validation 정확 배치 603→540 및 오탐 36→236으로 미채택. [배치 결과 비교 Notebook](scripts/ml/notebooks/human_hold_contextual_placement.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-hold-contextual-placement.md)에서 기존 P와 코어를 재사용해 줄 삭제·높이·구멍 차이가 Hold 판단에 보탬이 되는지 비교한다. 제품 변경 없이 사용자 Full 대기다.

## 2026-11-20 — 홀드 선택 진단 종료·점수 상수 보정 준비

- 같은 40행 시작 추정 상태에서 Human Hold 147턴 모두 정답 후보 도달 가능, 132턴은 비홀드 점수 우세, 12턴은 Hold와 칸 모두 일치, 3턴은 Hold만 일치였다.
- [보정 Notebook](scripts/ml/notebooks/human_hold_score_offset.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-hold-score-offset.md)에서 Train 전용 상수 선택 및 기존 Validation 비교를 준비했다. P/A/T·제품 변경 및 실제 Full 실행은 하지 않았다.

## 2026-11-20 — 홀드 선택 원인 분해 준비

- 저장 기록에서 홀드 시도 사람 11.16%·최종 후보 1.43%. [진단 Notebook](scripts/ml/notebooks/human_hold_selection_diagnosis.ipynb)과 [명세](ai-harness/ml-experiments/experiments/human-hold-selection-diagnosis.md)를 추가해 같은 턴 시작 추정 상태의 정적/도달 가능 후보와 고정 P 점수를 비교한다. 재학습·제품 변경 없이 사용자 Full 대기다.

## 2026-11-20 — 목표 실행 실험 종료·사람/AI 조작 비교 준비

- 미사용 시드 30쌍에서 최종 후보 목표 도달률 89.11→90.83%(18 개선·12 동일·0 악화), 잘못된 고정 23→16건, 입력 한도 종료 7→13건이다. 최종 후보는 개발 기준선이며 제품 정책은 유지한다.
- [조작 비교 Notebook](scripts/ml/notebooks/human_ai_playback_comparison.ipynb)과 [명세](ai-harness/ml-experiments/experiments/human-ai-playback-comparison.md)를 추가했다. 기존 Human 시도·기록 배치와 AI 코어 실행의 입력·시간·Hold·배치 위치를 나란히 보는 읽기 전용 단계다.

## 2026-11-20 — 미사용 코어 시드 비교 준비

- 최종 검사 개발 결과 `776cd6c5…137452`: 목표 도달 93.77→93.81%, 잘못된 고정 24→20건, 입력 한도 2→5건. 새 규칙을 추가하지 않고 미사용 조각 순서에서 동결 비교한다.
- [Notebook](scripts/ml/notebooks/human_action_unseen_core_seeds.ipynb)과 [명세](ai-harness/ml-experiments/experiments/human-action-unseen-core-seeds.md)를 추가했다. 무보정 혼합 9,336과 최종 보정 6,224를 같은 30개 새 시드에서 비교하며 학습·원본·제품 변경은 없다.

## 2026-11-20 — 최종 하드드롭 검사 비교 준비

- 전체 진단 24/24 재현: 검사 누락 하드드롭 13건, 실행 전 고정 11건. 새 1순위 하드드롭의 착지 검사만 추가하면 앞서 제외한 조작을 되살리지 않고 두 규칙을 함께 적용할 수 있다.
- [Notebook](scripts/ml/notebooks/human_action_final_hard_drop_check.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-final-hard-drop-check.md)를 추가했다. 같은 30개 개발 시드에서 기존 결과와 비교하며 실제 Full은 사용자에게 남긴다.
- 코어 fixture에서 기존 경로 일치·새 하드드롭 검사·제외 누적을 확인했다. 저장 검증과 그래프 통과, ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0.

## 2026-11-20 — 잘못된 고정 진단의 부분 재생 오류 수정

- `008`의 재생 경로는 같았지만 원래 30개 실행과 다른 브리지 세대 번호가 보정 상태 해시를 바꿨다. 진단 Notebook에서 해시 계산에만 원본 시작 세대를 적용해 정확 일치 검사를 유지한다.
- fixture와 실제 `006`·`008`·`029`에서 전체 entry와 고정 기록을 검증했다. 부모 결과·기존 노트북 출력은 보존했고, 전체 진단은 재실행하지 않았다.

## 2026-11-20 — 남은 잘못된 고정 24건 진단 준비

- 반복 제외 Full `bd47bbf3…25ea3612`: 30 seed의 목표 도달 91.89→93.77%, 반복 종료 21→0건, 잘못된 고정 8→24건이었다.
- [Notebook](scripts/ml/notebooks/human_action_residual_wrong_lock_diagnosis.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-residual-wrong-lock-diagnosis.md)를 추가했다. 저장 실패 경로에서 하드드롭 제안/dispatch 직전 착지와 실제 고정·취소를 관찰한다. 24개 목표 seed 재생은 사용자에게 남겼으며 모델 및 실행 보조는 변경하지 않았다.
- 코어 fixture의 실행 전 고정·입력 실행에 의한 고정과 경로 불변, 저장·표시를 확인했다. ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0.

## 2026-11-20 — 거부된 좌우 이동 반복 제외 준비

- 하드드롭 보조 Full에서 평균 목표 도달 83.55→91.89%, wrong lock 27→8건, 예산 종료 3→22건을 확인했다. 기존 개발/제품 정책은 유지한다.
- [Notebook](scripts/ml/notebooks/human_action_rejected_move_retry_guard.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-rejected-move-retry-guard.md)를 추가했다. 같은 상태에서 방금 거부된 좌우 입력을 다음 선택에서 한 번 제외하며, 직전 30개 seed 결과를 대조로 사용한다. 학습·수집·제품은 변경하지 않았다.
- 별도 코어에서 기존 경로 일치·차순위 입력 적용, 임시 report 저장·읽기·그래프를 확인했다. ML Node 35/Python 220과 전체 805개를 통과했다(기존 1 skip). 실제 30-stream은 사용자 실행 대기다.

## 2026-11-18 — 목표 불일치 하드드롭 보조 준비

- 단일 개입 `ce2da7e0…03fe87`에서 002·007 모두 한 번 왼쪽으로 옮긴 뒤 6,224 모델 스스로 목표에 고정했다. 개발/제품 기본은 변경하지 않았다.
- [Notebook](scripts/ml/notebooks/human_action_off_goal_hard_drop_guard.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-off-goal-hard-drop-guard.md)로 착지 불일치 시 하드드롭만 제외한다. 새 실행은 ON 30 seed, OFF 저장 비교이며 학습·제품 변경은 없다.
- 착지 일치 시 경로 동일, 불일치 시 모델 차순위 dispatch, 저장 읽기/그래프를 fixture로 검증했다. ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0. 실제 30-stream은 사용자 실행 대기다.

## 2026-11-18 — 조작 조기 고정 한 번 개입 준비

- 002·007 진단에서 하드드롭과 왼쪽 이동의 선택은 네 번째 같은 입력에서 갈라졌고, 대기 중 예상 착지나 목표 도달성이 바뀌지 않았다.
- [Notebook](scripts/ml/notebooks/human_action_early_lock_single_intervention.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-early-lock-single-intervention.md)를 추가했다. 같은 6,224 모델을 대조하며 네 번째 입력만 바꾸고 이후는 모델에 맡긴다. 실제 002·007 실행은 사용자에게 남기며 커밋·가중치·제품 변경은 없다.
- 별도 fixture에서 개입 적용·모델 복귀·출력 보호·저장 읽기와 그래프를 검증했다. ML Node 35/Python 220 및 전체 805개 통과(기존 1 skip).

## 2026-11-18 — 6,224 결과 해석·조작 조기 고정 진단 준비

- 6,224 Full `abf6986b…4740490`의 학습 경로 재현 차이 0. Val40 NLL 0.7327은 개선됐지만 Hold F1 0.3861, 실행 stream-macro 83.55%로 기존 혼합 GRU를 유지한다.
- [진단 Notebook](scripts/ml/notebooks/human_action_early_lock_diagnosis.ipynb)과 [명세](ai-harness/ml-experiments/experiments/human-action-early-lock-diagnosis.md)를 추가했다. 기존 기록기로 002·007의 두 턴까지 재생하고 세 모델의 실제 경로와 동일 입력 조작 확률을 나눠 비교한다. 실제 대상 재생과 Git mutation은 하지 않았다.
- 진단 fixture의 경로 일치·확률 정합·저장 재로드·그림 검사를 통과했다. ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0이다.

## 2026-11-18 — 목표 조건 GRU 학습량 비교 준비

- 목표 조건 GRU 9,336 Full `19e8c578…581dd8`의 Hold F1은 0.3077, 실행 stream-macro는 90.16%로 기존 기준선 0.4151, 92.31%보다 낮았다. 6,224에서 관측된 NLL 0.7327이 실제 조작 개선으로 이어지는지는 미확인이다.
- [Notebook](scripts/ml/notebooks/human_action_goal_conditioned_budget.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-goal-conditioned-budget.md)에서 기존 fitter와 같은 배치 순서로 6,224 updates 후보만 준비했다. 저장된 두 9,336 결과와 비교하며 데이터·scaler·P/T·core는 고정한다. 실제 Full은 기본 비활성이고 기존 산출물이나 제품·Git은 변경하지 않는다.
- 합성 학습 경로 일치·재로드·출력 보호·읽기/그래프와 실제 저장 입력 대조에 통과했다. ML Node 35/Python 220, 전체 805 통과/기존 1 skip/실패 0이다. 기존 Notebook과 결과는 보존했다.

## 2026-11-18 — Patch 결과 해석·목표 조건 GRU 준비

- Patch Full report `bea3cb36…34f1db`의 reader/model/예산·집계를 검증했다. 같은40 Val NLL0.7423→0.7427·macroF1 0.6350→0.6131·Hold F1 0.4151→0.3032·core macro92.31→91.16%로 기준선 교체 근거가 부족했다. Wrong lock23→17/noop7→13·8seed 개선/14동일/8악화의 tradeoff를 기록하고 기존554/9,336 모델을 유지한다. 단일seed 결과로 patch 일반적 무효를 단정하지 않았다.
- [Notebook](scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-goal-conditioned-gru.md)를 추가했다. 기존 목표16 `[422:438]`→Linear32/tanh를 각 prefix의 GRU h0에 전달하며 기존 GRU/head/554입력과 데이터/예산은 유지한다. 추가544개를0 초기화해 공통 초기 weight/첫forward가 baseline과 일치한다. 기존 fitter/runtime adapter·metric/core를 재사용하고 새 feature/label/patch·actual pose/성공·별도 Python/의존성은 추가하지 않았다.
- 혼합338게임/9,336updates·원래 scaler·P/T/도달성/controller를 고정하고 후보1fit/30stream만 사용자 Full로 제공한다.4절 합성 / 5절 Full 기본False·새 revision / 6절 읽기를 분리했다. 실제 Human Full·runtime/수집·stage/commit은 하지 않으며 기존 사용자 source/settings/output/model/report를 보존한다. Rollback은 신규2파일과 이번 현황 문서만 대상으로 한다.
- 최종14cell·고유ID·빈 output/count·Full 차단, goal slice·공통 초기화/첫 예측·새 층 gradient·합성4updates·packing·재로드/오류·기존 adapter 추론·작은 core/P/T·출력 보호를 검증했다. 실제 저장본110,653/10,738/8,727행과 frozen baseline 추론 대조를 통과했으며 Human model fit은0이다. 메모리 fixture로 결과 guard와4개 그림만 검사했고 산출물로 게시하지 않았다. ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail·상대 링크560개·공백 검사를 통과했다. 신규2파일/현황 문서6개 외 기존 파일 내용은 그대로 보존했다.

## 2026-11-18 — 잔여 실패 해석·목표 중심 국소 문맥 실험 준비

- 잔여 진단 Full report `b3bc4ff1…68eac1`의 reader/원래 경로/집계를 확인했다.1,000목표/4,625입력이 동일 재현됐고 마지막30턴/220입력에서 열9·높이만13·모양1·반복종료7을 분류했다.23 wrong_lock 모두 projection 불일치, 마지막 경로는 전부 존재, 대기 중 소실0이며 반복7건 중2건은 projection과 목표가 같았다. 진단을 유일 원인이나 대체 행동 구제율로 부르지 않았다.
- [Notebook](scripts/ml/notebooks/human_action_gru_goal_local_context.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-gru-goal-local-context.md)를 추가했다. 같은 혼합 데이터/9,336updates의 저장 기준선과 goal 중심8×8×4 patch 후보를 비교한다. Occupied/goal/observed/in_canvas로20행 unknown/boundary를 구분하며 기존554/scaler 뒤에256 binary를 붙인다. GRU32/head64를 유지하되 parameter42,343→58,727의 capacity 차이는 한계로 기록한다.
- 부모의 reader·encoder·학습 함수를 격리 namespace에 재바인딩하고 metric/core를 재사용했다. 다음 행동·현재pose·조작성공·core projection을 추가 feature/label로 만들거나 행동을 보정하지 않았다. P/T·시간/필터·원본/모델/report·기존 사용자 변경을 보존한다. 새 Python/Node 실행 파일·의존성·raw 복원/정제·수집은 없다.
- 4절 합성 / 5절 사용자 Full(기본False·새 revision,새 A1fit/30stream) / 6절 저장 결과 표·그래프로 분리했다. 실제 Human 학습/Full30stream·제품 승격·stage/commit은 하지 않는다. Rollback은 신규2파일과 이번 현황 문서만 대상으로 한다.
- 최종14cell·고유ID·빈 output/count·Full 차단, 합성4updates·patch/mask/미래 label 독립·기존554/가중치·GRU 초기화·재로드/오류·offline/runtime·작은 core/P/T·출력 보호를 검증했다. 실제 저장본110,653/10,738/8,727행의810차원 변환과 기준선 추론 대조도 통과했으며 model fit은0이다. ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail·링크548개·공백 검사를 통과했다. 표시 전용 unit fixture는 메모리에서만 사용했고 새 Full 산출물은 만들지 않았다.

## 2026-11-18 — 혼합9,336 결과 해석·잔여 조작 실패 진단 준비

- 사용자9,336 Full report `4c23bb50…65cc7c`의 reader/model/집계를 검증했다. 같은 혼합 데이터의 예산 확대에서 Val NLL0.7630→0.7423·정확도65.47→67.17%·macroF1 0.6187→0.6350·core macro86.75→92.31%,16stream 개선/10동일/4악화다. 첫4,668history 오차0이며 사용자 결정대로9,336 모델을 개발 기준선으로 유지한다. 독립 일반화/제품 승격은 아니다.
- [Notebook](scripts/ml/notebooks/human_action_gru_mixed_residual.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-gru-mixed-residual.md)를 추가했다.23 wrong_lock/7 noop_budget의 제안/dispatch pose·Hard drop projection·도달성·거부/반복과 같은 입력의4,668/9,336 확률을 진단한다. 기존 probe/위치 차이/통계·모델/core를 재사용하며 새 학습·Python 파일·dependency는 없다.
- Full은 저장된1,000선택/4,625입력·모든 run/selection bytes의 동일 재현을 요구하고 실패 턴만 포착한다. 모델·행동·시간을 바꾸거나 BFS로 조작을 대신하지 않는다. 실제 pose는 진단 전용이며 Human feature로 추가하지 않는다. 원본/정제 payload·모델/report·기존 사용자 변경을 보존한다.
- 4절 합성 / 5절 사용자 Full(기본False·새 revision,학습0) / 6절 저장 읽기·pandas/Matplotlib·대표 보드로 구성했다. 실제30stream 진단·새 학습·runtime/수집·stage/commit은 미실행이다. Rollback은 신규2파일과 이번 현황 문서만 대상으로 한다.
- 최종14cell syntax/nbformat·고유ID·빈 output/count·Full 차단, 합성 기록기 off/on run/selection bytes·7종 probe 비변경·착지 key·모델/예외 복구·분류/오류/출력 보호·4개 요약 그림/대표 보드를 검증했다. ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail·상대 링크517개·고정 입력 SHA·공백 검사를 통과했다. 별도 표시 fixture는 메모리에서만 사용했고 Full report를 만들지 않았다.

## 2026-11-18 — 혼합 GRU 저장 기준선 비교의 NumPy 문자열 오탐 수정

- `SAVED_BASELINE_INFERENCE_CHANGED`를 실제 저장본의 학습 전 추론으로 재현했다. 전체 지표를 JSON으로 직렬화하면 기존 report와 byte-identical이지만,730개 per-game gameId가 메모리의 `np.str_`/저장본의 `str`로 달라 strict type 비교가 실패했다. 입력/scaler/model/예측 수치가 달라진 문제가 아니다.
- `human_action_gru_mixed_budget.ipynb`의 공통 `close_values()`에서 문자열은 문자열 여부와 값을 대조하도록 수정했다. 숫자 tolerance1e-6을 늘리거나 비교 gate를 제거하지 않았다. NumPy 문자열 동등/실제 ID 변경·문자/숫자·bool/int·실수 허용오차 밖 차이를 구분하는 내부 회귀 assert를 추가했다.
- 사용자 RUN_FULL=True와 기존 출력/설정·부모 Notebook/model/report·dataset을 보존했다. 검증은 실제90MB 저장본의 기준선 추론 preflight와 합성 검사뿐이며 Human 학습·Full30stream은 실행하지 않는다. 재실행은 저장소 파일을 다시 불러오고 커널을 재시작한 뒤 전체 셀 순서로 진행한다. 원본 재정제·새 학습 비교·Git stage/commit은 하지 않는다.
- 실제 저장본 preflight(110,653/10,738/8,727행동), 합성 내부 검사, ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail을 통과했다. run1 출력 디렉터리는 아직 없으며 원본 checksum은 불변이다.

## 2026-11-18 — 혼합 GRU-Full 결과 해석·학습 예산 비교 준비

- 사용자 Full report `8bf3f97f…53d13c`의 reader/모델 SHA·집계를 읽기 전용 검증했다.40행 Val NLL0.7825→0.7630,23게임 중18게임 NLL 개선이지만 정확도/F1은 거의 같고 core macro90.48→86.75%다.10stream 개선/10동일/10악화이며002/007/011의 이른 Hard drop wrong_lock을 확인했다. 게임오버/승률로 해석하지 않았다.
- [Notebook](scripts/ml/notebooks/human_action_gru_mixed_budget.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-gru-mixed-budget.md)를 추가했다. 혼합 데이터를 기본 연구 자료로 유지하며 같은338게임/110,653행동·554입력 GRU에서 학습 예산만4,668→9,336으로 바꾼다. 저장 기준선을 재학습하지 않고 후보1회만 같은 초기화에서 학습한다. 첫4,668history 재현을 검사하고 Train-only scaler·P/T·core/controller를 고정한다.
- 부모 reader/fitter/runtime/JSON/core를 재사용하고 새 Python 파일·dependency·raw scan/정제는 추가하지 않았다. 마지막 정책 입력을 포착해 두 모델의 제안을 비교하되 실제 선택을 변경하거나 대체 행동의 구제율로 부르지 않는다. 전체 실험은4절 합성 / 5절 사용자 Full1fit·30stream(기본False·새 revision) / 6절 저장 읽기로 나뉜다.
- 합성2/4updates 첫 구간 일치·artifact 재로드/오류 거부·기록기 비개입/예외 복구·출력 보호를 점검했다. 실제 Human 학습·Full30stream·기존 Notebook/output/model/report 변경·runtime/PVE/수집·stage/commit은 수행하지 않는다. 추가 학습의 성능 개선은 미검증이며 rollback은 이번 신규2파일과 현황 문서만 대상으로 한다.
- 최종14cell syntax/nbformat·고유ID·빈 output/count·Full 기본False, 메모리 unit fixture의 report guard/집계/예산 변조 거부·pandas/Matplotlib4개 그림을 확인했다. ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail·관련 상대 링크509개·공백·고정 입력 SHA 검사를 통과했다. 실제 Full 파일이나 가상 성능 산출물을 게시하지 않았다.

## 2026-11-18 — 같은 GRU-Full의 40행 전용 / 혼합 학습 비교 준비

- [Notebook](scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-gru-mixed-transfer.md)를 추가했다. 사용자 materialization Full의 저장본 검증을 완료했으며, 새 실험은 manifest/JSONL만 읽는다. 원본 약903MB scan·턴 연결·정제를 반복하거나 기존 dataset/model/report/Notebook을 변경하지 않는다.
- Human 조작 A만 비교한다. 40행 전용 Train92게임/49,779행과 혼합 Train338게임/110,653행을 같은 554차원 문맥·GRU32·42,343parameter·초기 weight·4,668updates로 각각 학습한다. 같은 40행 Validation23게임/10,738행이 primary이며, 20행 Validation31게임/8,727행은 별도 secondary다. Scaler는 각 조건의 Train만 사용한다.
- 기존545문맥 뒤에 출처 행수·buffer/ruleset·unknown-stage 상태9개를 추가해 padding을 실제40행 관측으로 오인하지 않게 한다. 기존545 GRU는 참고 기준선이며 새40-only도 같은554입력으로 학습한다. 같은 update 예산이지 같은 epoch/token/시간은 아니다. P/T·core/도달성/controller는 고정하며 조작 A의 결과를 전체 정책 개선으로 해석하지 않는다.
- 기존 encoder/packing·평가·core를 재사용하고 새 Python 실행 파일·dependency는 추가하지 않았다. 합성4updates 학습, 동일 초기화·Train-only scaler·미래 label 독립·padding/입력 순서·기존 metric 수치 parity·JSON 재로드/잘못된 artifact 거부·작은 core 연결·출력 보호를 검사했다. 별도 메모리 fixture로 pandas 표와 Matplotlib4개 그림을 확인했으며 가상 Full report는 저장하지 않았다.
- 신규15cell syntax/nbformat·고유ID·빈 source output/count·Full 기본False를 확인했다. `npm run verify:ml` Node35/Python220, `bash scripts/verify.sh` 805 pass/기존1 skip/0 fail을 통과했다. 관련 문서 상대 링크516개·공백·고정 입력 checksum을 확인했고, 시작 시점 대비 신규2파일과 현황 문서6개만 변경됐으며 기존 사용자 파일은 보존됐다.
- 실제 Human2fit/60stream Full은 사용자 실행이며 아직 미실행이다. 5절 RUN_FULL=True·새 revision으로 실행하고 6절에서 저장 결과를 읽는다. 새 수집·runtime/PVE/DB·Git stage/commit은 하지 않았다. 성능 개선·독립 Test·제품 승격은 미검증이며 rollback은 신규2파일과 이번 현황 문서 변경만 대상으로 한다.

## 2026-11-17 — Human 혼합 학습 데이터의 턴 단위 저장 준비

- [Notebook](scripts/ml/notebooks/human_mixed_training_materialization.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-mixed-training-materialization.md)를 추가했다. 기존20/40행 공통 정제본과 고정split·Human 참조 join·endpoint 판정을 재사용한다. Model 실험마다 원본 약903MB를 재순회하던 메모리 복원을 한 번 저장하고, 혼합 턴 view와 과제별mask를 정의한다. 기존 품질 포함/보류 정책은 유지하며 새 품질 threshold·수집·모델 학습은 추가하지 않는다.
- 고정1110의 품질 포함 Human392게임/23,811턴 전체를 보존하고 Train338/Validation54·예약Test33·보류46·Human없음24를 구분한다. P/A/T 적격과 sequence-only/기존snapshot 지원을 따로 저장하므로 문맥 부적격 턴의 유효 행동·시간을 버리지 않는다. 20행 padding은 이미 수행된 변환을 재사용하고 ruleset/bufferStatus·unknown-stage proxy 가정을 실제40행 관측으로 바꾸지 않는다.
- 기록 행동열은 턴당 한 번 보존하며 첫 간격null·실제0ms·gap을 구분한다. 입력은 전임자 boardAfter/queue/held의 제한 proxy, Human 배치/Hold는 label로 분리한다. 미래 endpoint 선별 편향·미관측 입력 성공/현재pose·Hold 성공/의도·candidate legality 미검증을 명시한다. Raw playerId/nickname/token/절대 timestamp/actor hash를 내보내지 않는다.
- Full은 지정Human 참조만 해석하는 raw scan과 기존40행7,888 view/hash·전체 연결 집계 대조 뒤 train/validation/games JSONL을 record별 streaming 독점 쓰기하고 manifest를 마지막에 게시한다. Reader는 새 저장본의 SHA/schema/split/집계만 검증하고 raw·기존 dataset·턴 연결을 재계산하지 않는다. Scaler/time support/model fit은0이며 모델별 Train-only fit은 다음 학습의 책임이다.
- 신규15cell syntax/nbformat·고유ID·빈 source output/count·Full 기본False,20/40/Hold/unknown·label 독립·0ms/gap·cross-player/결측·privacy·출력 충돌/symlink·손상/미완료·원본 삭제 후 roundtrip·pandas/4개 Matplotlib canvas의 합성 검사를 통과했다. 이전 H0b/H0c report·정의/SHA도 읽기 전용 확인했다. ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail, 관련 상대링크371개·공백/변경 scope 검사를 수행했다.
- 사용자 GRU-Full 결과를 개발 기준선으로 기록했다: Val NLL0.7840/accuracy65.61%·core macro90.96%, wrong_lock21/noop_budget9. 새 구조 비교보다 기존 혼합 자료 활용을 먼저 준비하며 실제 Human Full 생성·기존 GRU/loader 수정·runtime/PVE/DB·패키지·stage/commit은 수행하지 않았다. Source raw/dataset/model/report·기존 dirty 작업을 보존했다. 사용자5절 RUN_FULL=True·새 revision,6절 결과 읽기이며 rollback은 신규2파일과 이번 현황 문서만 대상으로 한다.

## 2026-11-17 — A545 / GRU-8 / GRU-Full 순서·이력 길이 비교 준비

- [새 Notebook](scripts/ml/notebooks/human_action_gru_window_comparison.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-gru-window-comparison.md)를 추가했다. 저장 A545+도달성 baseline, Human view/label·metric·턴 가중치, core/controller·필터·P/T를 재사용한다. 새 Python/Node 실행 파일·runtime·데이터 수집은 추가하지 않는다.
- 새 코드는 과거 행동 one-hot9+기록 간격/mask2→표준 GRU32, 기존 scaled context545와 결합→head64→7행동이다. 최근8개/현재 턴 전체 prefix를 같은41,767parameter·초기 weight/행순서·12epoch로 각각 학습한다. BOS/누락과 실제0ms를 구분하고 packing으로 padding을 무시한다. 정답 다음 행동/간격·현재 pose/입력 성공은 넣지 않는다. JSON state whitelist/shape·finite·source/scaler lineage와 재로드를 검증한다.
- tetris-ml에 PyTorch2.15.0과 필요한 신규 의존성을 설치하고 environment-ml.yml에 직접 의존성을 고정했다. NumPy2.5.1/pandas3.0.3/sklearn1.9.0/SciPy1.18.0은 유지했다. CPU1thread/float32/seed1730·deterministic algorithms·gradient clipping·train/eval을 사용했다. pytorch-patterns 지침은 이 경계에 적용하고 worker/GPU/별도 학습 서버/추상화는 도입하지 않았다. Full report에는 추가 패키지 버전도 기록한다.
- 내부 합성8턴·GRU별2epoch fit, 같은 초기화/행순서/턴 weight, future label 독립·BOS/0ms·8/full·padding/배치 순서 불변·JSON roundtrip/잘못된 state/scale/window 거부·A545 adapter 동일·작은 core/빈 후보 분모·P/T/고정 artifact 불변·출력 보호를 통과했다. 별도 메모리 fixture로 pandas 표/4개 Matplotlib canvas 경로도 확인했고 가상 Full report는 저장하지 않았다.
- 최종14cell syntax/nbformat·고유ID·빈 output/count·Full 기본False, ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail·366개 관련 문서 상대 링크·공백/scope를 확인했다. Socket.IO classic script Vite 안내와 기존1skip은 유지된다. 실제 Human2fit/60stream·Test·제품 승격·stage/commit은 수행하지 않았다.
- 앞선 필터 Full SHA `4d1fa22d…0e5dad0`의 macro89.75%·705/735 goal·미도달0·7 seed 개선/23동일을 저장 기준선으로 기록했다. MLP→GRU에는 용량/optimizer/framework 차이도 있고 GRU-Full은 token 비용이 더 크다. 개선 여부는 아직 알 수 없다. 사용자 Full은 새 Notebook5절 RUN_FULL=True·새 revision,6절에서 결과를 읽는다. Rollback은 이번 신규2파일·환경 명세/현황 문서 변경만 대상으로 하며 기존 data/artifact/dirty 작업과 Conda base는 보존한다.

## 2026-11-17 — 고정 P/A545/T의 도달 가능 후보 제한 비교 준비

- 사용자 승인한1순위 실험으로 [Notebook](scripts/ml/notebooks/human_placement_reachable_candidate_filter.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-placement-reachable-candidate-filter.md)를 추가했다. P/A545/T·scaler와 기존 core/controller·시간/동점/budget을 재사용하고 학습·새 모델·Human payload는0이다. 기존 Notebook/model/report·사용자 변경은 보존한다.
- 새 subprocess command는 현재 no-Hold/허용 Hold clone에서 기존 BFS로 도달 key만 구한다. 전체 static 후보 P score를 한 번 계산한 뒤 key 교집합/원래 순서/점수로 argmax한다. BFS 경로·heuristic으로 조작하거나 A/T의 행동을 보정하지 않는다. 빈 후보는 명시적 중단이고 실패 선택 기회로 분모에 남긴다.
- 사용자 Full은 후보 제한 조건만 같은30 seed×최대200 placements에서1회 실행하고 저장 A545 baseline과 비교한다. 모델 학습/기존 baseline·planner 재실행은 없다. 목표·보드·분모가 바뀌는 정합성 실험이므로 Human 모방·승률/가중치 개선이나 기존 planner screening 통과로 해석하지 않는다. 새 채택 경계를 사후 만들지 않는다.
- 신규14cell syntax/nbformat·빈 output/count·Full 기본False·고유ID, 최고점 미도달 제외/점수·동점 보존·빈0개 goal 분모·Hold empty/occupied/locked/spawn 실패·state/clock/모델 불변·기존 plan과 key 일치·filter-off 원래 bytes·filter-on 합성 결정성·출력 보호·pandas/Matplotlib를 검증했다. 마지막 cap 고정이 실패한 경우 실행은 바꾸지 않고 종료 집계만 실패 우선으로 보정하며 합성 경계를 검사했다. 기존 baseline은 cap 종료가 없어 과거 기록을 고치지 않았다.
- ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail·링크/공백/변경 scope·부모 model/report SHA를 확인했다. 실제30-stream Full·runtime/PVE·수집·stage/commit은 수행하지 않았다.5절 사용자 Full/6절 결과 읽기로 인계한다. Rollback은 신규2파일과 이번 현황/이력만 대상으로 하고 기존 data/artifact는 유지한다.

## 2026-11-17 — A 좌우 입력 결과 해석·코드 설명 지침 강화

- 좌우 사용자 Full report SHA `e42920bb…a8dbda`·A SHA `b67c945f…365d86`, source/부모·same-row baseline/분모·per-seed 집계와 artifact 계약을 읽기 전용 검증했다. 실제 사용자 실행은1fit12epoch4,668updates·warning0·P/T 변경false·Notebook 오류0이다. 에이전트 fit/core 재현은0이며 원본 산출물은 보존했다.
- Val 정확도63.50→64.97%·macroF1 0.6055→0.6163·턴균형 NLL0.837668→0.831096은 개선했지만 game-macro NLL0.845526→0.849469와 실제 stream-macro 목표 도달률88.42→86.27%는 악화했다. Seed4개 개선/17동일/9악화, wrong_lock26→28/noop_budget4→2로 실행 분모도 달라졌다. 기존 planner 대비 macro10.81%p 감소로 사전10%p 경계를 넘어 개발 screening은 미통과다. 권고는 A545 기준선 유지·A556 승격 보류이며 자동 정책 교체는 없다.
- 9epoch 뒤 Val loss 반등은 과적합 징후로 기록하되 단일 원인으로 확정하지 않고 사후epoch 선택/자동 sweep을 하지 않는다. 과거 실패 prefix8개의 다음 행동 변화도 실제 구제율로 부르지 않는다. 새 구조·P 후보 필터·guard·제품 변경은 시작하지 않았다.
- 사용자 요청대로 [teaching-style](ai-harness/guides/teaching-style.md)에 작성 파일/함수·새 코드/재사용, 선택 이유/대안·tradeoff, 입력→변환/분기→출력, 짧은 실제 코드/예제·실험 조건/지표·재현 방법을 함께 설명하도록 추가했다. 이번 코드의 핵심인 기존545입력+열 분포10/시도차1→A556과 실제 위치 미관측 한계도 결과와 연결해 설명한다.
- 문서만 수정했으므로 전체 ML/제품 테스트·Full 재실행은 생략했다. 변경 링크/코드블록·공백·기존 Notebook/model/report 불변을 확인했다. Stage/commit은 수행하지 않았다.

## 2026-11-17 — A 좌우 목표·이동 시도 표현 비교 준비

- 잔여 사용자 진단 report SHA `b9a107fe…69c139`를 확인했다.595턴·2,861조작을 동일 재현했고 실패는 column13/row13/no_lock4다. Wrong lock26건의 shape 차이0·제안 때 도달 가능19건, 시작부터 불가능7건·대기 손실0건이다. 반복4건은 같은 거부 행동8회이며004는 마지막 projection이 목표와 같았다. P 후보/행동 종료 병목을 구분하고 GRU·데이터 부족을 원인으로 확정하지 않았다.
- [좌우 비교 Notebook](scripts/ml/notebooks/human_action_horizontal_awareness.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-horizontal-awareness.md)를 추가했다. 기존 A545 뒤에 목표 열 분포10개·Hold 시도 뒤 `(right-left) 시도차/9`1개를 붙여 A556→64→7을 비교한다. 실제 좌표/이동 성공/남은 거리는 추정하지 않으며 goal 도달이나 Hard drop 허가 feature로 쓰지 않는다.
- 기존 고정 source의 fitter/scaler/metric·core/controller·Full 흐름을 격리 재사용했다. 같은 Human rows/labels/turn weight·12epoch1fit·P/T·P 후보/clock/budget을 고정하고 baseline A545는 저장 artifact와 run을 쓴다. 새 좌우 후보만30 seed에서 실행하며 잔여30 prefix 진단은 실제 구제율과 분리한다. 첫 그림의 baseline loss도 A536이 아니라 현재 A545다.
- 신규13cell syntax/nbformat·고유ID·빈 source output/count·Full 기본False, 열 분포/부호/Hold 시도 경계·미래정보 독립·기존545입력/label/weight 보존·합성2epoch fit/JSON forward·무조건 Hard drop 허용·A545 adapter core 동일 bytes·T536 입력/543모델·모델 불변·출력 보호·pandas/Matplotlib canvas를 통과했다. ML Node35/Python220, 필수verify805 pass/기존1 skip/0 fail을 통과했다.
- 실제 Human 학습·30-stream Full·runtime/PVE·새 로그 수집·P 후보 필터·guard·stage/commit은 수행하지 않았다.5절 Full은 사용자 실행,6절은 결과 판독이다. 기존 사용자 Notebook/output/model/report와 다른 dirty 변경은 보존했다. Rollback은 신규2파일과 이번 현황/이력만 되돌리고 기존 dataset/artifact는 유지한다. 새 후보의 개선은 아직 미확인이다.

## 2026-11-17 — 회전 개선 후보의 잔여 실패 진단 준비

- 사용자 회전 Full report SHA `356097d4…43c010`·A SHA `2dd98a05…fd548e`와 정의/분모/재집계를 확인했다. Val NLL0.963375→0.837668·Hard drop F1 0.633574→0.754464, core stream-macro76.69→88.42%·24 stream 개선/6동일이다. 개발 screening은 통과했지만26 wrong_lock/4 noop_budget가 남았고 독립 Test·제품 승격은 아니다. 과거 실패26 prefix의 확률 감소를 실제26건 구제라고 해석하지 않았다.
- [잔여 진단 Notebook](scripts/ml/notebooks/human_action_rotation_residual_diagnosis.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-rotation-residual-diagnosis.md)를 추가했다. 기존 회전 모델/추론/P3 core·실패분해의 read-only probe/checkpoint·physical-key 비교를 해시 고정 재사용한다. 새 Python/Node 파일·패키지·runtime·guard·학습은 추가하지 않았다.
- 사용자 Full은 저장 경로595턴·2,861조작을 같은 모델/seed로 재현해 실패 직전 상태를 복원하고 마지막30턴·229조작만 계측한다. 원래 run bytes/trace/시간을 대조하며 첫 실패 이후·새 seed·이전 정책/planner 비교는 실행하지 않는다. No-lock은 null로 보존하고 모양/열/행 차이·미도달·대기 전후 도달성·거부된 입력 반복을 분리한다. 실제 core pose는 진단에만 쓰며 Human 학습 feature로 추가하지 않는다.
- 신규14cell syntax/nbformat·고유ID·빈 source output/count·기본 Full 차단, 분류/null/반복·미도달/대기 손실 구분·출력 보호·probe 불변·소수 합성 core의 계측 전후 동일 bytes·모델 불변·pandas/Matplotlib canvas를 통과했다. `npm run verify:ml` Node35/Python220, 필수verify805 pass/기존1 skip/0 fail, 링크/공백 검사 통과다.
- 실제30건 재현·fit·Human payload·stage/commit은 수행하지 않았다. Notebook5절 Full 기본False·새 revision,6절 결과 읽기로 인계한다. 기존 사용자 Notebook/output/model/report·dirty 변경은 보존했다. Rollback은 신규2파일과 이번 현황/이력 보완만 대상으로 하며 기존 데이터/결과는 삭제하지 않는다.

## 2026-11-16 — A 회전 목표·시도 표현 개선 실험 준비

- [Notebook](scripts/ml/notebooks/human_action_rotation_awareness.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-action-rotation-awareness.md)에 기존 A536 + 회전 alias4/마지막 Hold 시도 뒤 회전 시도 residue4/overlap1의 A545→64→7 후보를 구현했다. 실제 pose/성공 추정·Hard drop guard·action mask 없이 학습 모델을 비교한다. 기존 fitter/scaler/행동 지표·P3 controller/core를 격리 재사용하고 새 Python/Node 파일·dependency를 추가하지 않았다.
- 같은 Human Train92/Validation23게임·49,779/10,738rows, 후보 A12epoch1fit·기존 P/T 고정이다. 사용자 Full 한 번에 same-row Human 지표·Train/Val loss·A-only 숫자 artifact 재로드·30 stream 실행·기존 실패 prefix의 off-policy 확률 진단을 남긴다. 기존 baseline 학습/전체 실행은 반복하지 않으며 실패 prefix의 변화는 실제 구제 성공으로 부르지 않는다.
- 사용자 선택은 **구현·검증만 — Full은 직접 실행**이다.6절 Full은 기본False·새 revision 전용이며7절은 결과 읽기다. 이번에는 합성2epoch fit/소수 core fixture만 실행했고 Human fit0·Full stream0이다. 성능 개선·채택·제품 승격 증거는 아직 없다.
- 검증: 신규14cell syntax/nbformat·고유ID·빈 output/count·기본 Full 차단·회전 alias/평행이동·CW/CCW/Hold 시도 경계·미래정보 독립·턴 가중치·Hard drop 비차단·숫자 재로드·기존 A controller 동일 결과·P/T 불변·경로 보호·pandas/Matplotlib canvas 통과. `verify:ml` Node35/Python220, 필수verify805 pass/기존1 skip/0 fail을 통과했다. 기존 source/model/report와 사용자 변경은 보존했다.
- Rollback은 이번 신규2파일과 현황/이력 보완만 되돌리는 범위다. Dataset·부모 모델·과거 결과는 유지한다. Stage/commit·runtime/PVE/DB 변경은 하지 않았다.

## 2026-11-16 — P3 실패30건 조작·시간 분해

- [진단 Notebook](scripts/ml/notebooks/human_imitation_failure_decomposition.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-imitation-failure-decomposition.md)를 추가하고 사용자 승인 범위의 진단을 실행했다. 기존 P3 정의/추론/core를 재사용하며 isolated bridge에 read-only probe/checkpoint만 계측했다. 기존 Notebook/runtime/모델을 수정하거나 새 Python/Node 파일·dependency를 만들지 않았다.
- 원래30 run/158 episodes/664조작 전체 bytes를 재현하고 실패30턴을 원래 간격/고정50ms의 동일 행동열로 비교했다.158턴 복원+60실패턴 replay이며 planner 전체/30×200 benchmark는 반복하지 않았다. Fit0·Human payload0이다.
- 결과: off-goal Hard drop 제안30/30, 형태 불일치26/30, 마지막 제안 때 시간 무시 도달 가능29/30.50ms 구제0/30·고정 칸 변화0/30이며 A의 종료 선택·진행 표현을 우선 검토한다. T 전체 무관함·데이터 부족·과적합의 단일 원인 증명은 아니다.
- Report SHA `0f9bd7734d6587dc16c524e851d39db09f1ea08975a9dcf303c8a2691f976bd1`를 ignored 실험 폴더에 보존했다. 기존 model/P3 report/source SHA는 그대로이며 새 guard·재학습·PVE·stage/commit은 하지 않았다. Rollback은 이번 신규2파일과 문서 기록만 대상으로 하고 기존 입력/결과는 유지한다.
- 검증: 신규13cell syntax/nbformat·고유ID·빈 source output/count·기본 진단 차단·저장 report 정의 일치, readonly probe/checkpoint·frozen replay·pandas/Matplotlib canvas와 원본 재현 불변식을 통과했다. ML Node35/Python220·필수verify805 pass/기존1 skip/0 fail·문서 링크/공백 검사도 통과했다. 원래/50ms 고정 replay는 각각176개 조작이며30×200 새 benchmark나 fit은 아니다.

## 2026-11-16 — P3 고정 P/A/T 자체 core 실행 실험 준비

- L1 Full report/model SHA·집계·provenance를 검증하고 개발 기준선으로 보존했다. P의 Hold 선택과 A→T 연결 손실을 실패 후보로 기록했으며 새 데이터 부족/설계 오류로 단정하지 않았다.
- [P3 명세](ai-harness/ml-experiments/experiments/human-imitation-core-rollout.md)·[Notebook](scripts/ml/notebooks/human_imitation_core_rollout.ipynb)을 추가했다. 기존 Python feature/추론·Node core/planner·seven-bag를 재사용하며 새 `.py`/Node 실행 파일·dependency·실시간 service는 만들지 않는다.
- 같은 P+planner/P+A/T, 논리 clock·첫 대기0·seeded T·single pending/generation 취소·턴 budget·미보정 실패 분모를 고정했다. TS 추론 port/parity는 실제 serving port 단계로 남기고 학습 재연을 하지 않는다.
- 기본 Full=False이며 이번에는 소수 synthetic core 검사만 수행한다. Full30×200·재학습·Human raw/dataset·DB·commit/stage는 실행하지 않는다. Rollback은 신규2파일과 이번 상태/이력 보완만 대상으로 하며 기존 작업·artifact를 보존한다.
- 검증: 신규20cell syntax/nbformat·빈 output/count·기본 Full 차단, Hold/반복/스폰 실패·gravity 예약 취소·garbage/종료 stale 거부·잘못된 고정·NoOp/0ms/step/time budget·P encoder1e-12 수치 대조·동일 synthetic 실행 bytes·정수 threshold 경계·출력 보호·pandas/Matplotlib canvas 통과. ML Node35/Python220·필수verify805 pass/기존1 skip/0 fail, 문서 링크/공백 통과다. 초기 fixture에서 core 빈 보드 생성 인수와 색상 board→occupancy 경계를 수정했고 Hold gravity reset은 기존 caller 계약에 맞췄다. 기존 Notebook과 model/report SHA는 작업 시작과 동일하다.
- Full 전 분모 검토에서 stream-macro를 primary로 하고 episode-micro도 함께 통과하도록 고정했다. 긴 성공2개가 조기 실패28개를 가리는 가상 사례와 정확한10%p/5% 경계를 유리수/count assert로 검증했다. Full 결과를 본 뒤 기준을 조정한 것이 아니다.

## 2026-11-16 — L1 Hold·배치·조작·시간 연결 학습 준비

- [L1 명세](ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md)·[Notebook](scripts/ml/notebooks/human_imitation_connected_learning.ipynb)을 추가했다. 기존 Human loader/고정40행92·23게임 split/proxy view, core 후보/스폰, 시간 support·CRPS를 재사용한다. 별도 Python/테스트 파일·패키지는 추가하지 않는다.
- P830→64→후보 listwise score, A536→64→7종 행동, T543→64→K 시간 support를 각각 학습한다. P4epoch1fit + A/T inner74/18게임 선택·전체Train refit 최대4fits로 고정했다. 외부Validation은 epoch 선택에 쓰지 않으며 부분별 Train/Val loss·oracle/예측목표 민감도·숫자 artifact/reload를 같은 실행에서 확인한다.
- 기본 Full=False·7절 사용자 Full/8절 fit없는 결과 읽기·exclusive 새 revision 출력 보호를 제공한다. 기존 Human 자료/사용자 실행본은 수정하지 않으며 실제 Full·모델 생성·P3 controller/runtime·stage/commit은 수행하지 않는다. 다음 gate는 사용자 Full 후 결과 해석이다.
- 검증: 신규20cell syntax/nbformat·고유ID·빈 output/count·Full 차단, 합성 P/A/T fit·숫자/disk 재로드·출력 링크 보호·정적/도달 후보 차이·pandas/Matplotlib canvas 검사 통과. 실제 Human2턴의 후보34/51개에서 정답 coverage와 조작15행을 읽기 전용 점검했다(Human fit0). ML Node35/Python220, 필수 verify805 pass·기존1 skip·0 fail, 링크/공백 검사 통과다. 합성 검사에서 발견한 empty 후보 pack과 가중 상수 feature scaler의 수치 경고는 수정했고 최종 신규 Notebook 검사는 경고 없이 통과했다. GUI 없는 검사에서 Agg show 경고는 canvas draw로 분리했다.
- Rollback은 이번 신규2파일과 현황 링크/이력만 대상으로 하며 기존 dirty 파일·dataset·보고서·실행본은 보존한다.

## 2026-11-16 — Human 모방 L1 계획·구조 정합화

- H0c 사용자 Full 해석을 [종료 명세](ai-harness/ml-experiments/experiments/human-hold-turn-proxy-view.md)에 남겼다. Report SHA `921f3e384d88d8d8ace73c8886eec379c330b1c660b1d7f32f171406d53fa76a`, view signature `e2e4f596d6860ef40641262d3010129dfcc5ac960af840138a52a54d3c09e2d0`이며 원본 report의 상태/숫자/미승인 표시는 바꾸지 않았다.
- [AI 계획](docs/ai-ml/strategy/ai-plan.md)과 [구조 계약](docs/ai-ml/contracts/human-imitation-policy-architecture.md)을 P/A/T 분리 fit·하나의 L1 실행/Notebook/report/artifact로 맞췄다. H0 단독 감사를 끝내고 P1/P2의 대기를 묶으며, 실제 controller·gameplay·제품은 P3/P4로 분리한다. 공유 encoder/합산 loss는 기준선 이후 비교 후보로 유지한다.
- 첫 개발 범위는40행92/23게임·6,510/1,378턴에서 과제별 eligibility를 적용하는 제한 proxy 실험이다. 과거338게임/107·113차원은 역사 기준으로 보존하고 현재 Hold 모델의 확정 분모/차원으로 쓰지 않는다. 입력 proxy·가정 availability·시도 phase와 실제 실행 성공 phase·선택 편향을 명시한다.
- 문서 진입점/PLAN 현황을 갱신하고 P1 옛 anchor를 보존했다. 기존 H0c 실행본의 Full=True·출력/report와 다른 사용자 미커밋 변경은 유지한다. 이번에는 새 실험 명세/Notebook·학습·runtime·stage/commit을 만들거나 실행하지 않았다.
- 검증: 변경 문서7개 로컬 링크437개·fragment45개·다른 문서의 유입 참조57개·fence·git diff --check 통과. H0c 저장 report의 SHA/집계를 대조했고 관련 문서를 직접 읽는 테스트 참조는 검색 범위에서 없었다. 문서 전용이므로 Full/전체 suite는 반복하지 않았다. Rollback은 이번7개 문서 보완만 역적용하고 기존 보고서·dataset·사용자 실행본은 유지한다.

## 2026-11-16 — H0c 40행 Hold 턴 시작 proxy view 검증

- H0b Full 해석을 반영해 [제한 view 명세](ai-harness/ml-experiments/experiments/human-hold-turn-proxy-view.md)와 [Notebook](scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb)을 작성했다. 기존 SHA 고정 함수·split·출력 보호를 재사용하며 현재40행의 추가 제외·입력/미래 label 분리·턴 단위 의미·표본 선택 편향을 검사한다.
- View는 메모리에서만 만들고 SHA/분모/제외/가정 report만 저장한다. Availability는 가정 메타데이터이며 직접 관측 또는 자동 학습 승인이 아니다. 새 Python/패키지·dataset·모델·runtime은 추가하지 않는다.
- 사용자 요청으로 **이번 Notebook만 RUN_FULL=True 기본**으로 작성했다. 모두 실행 시5절의 실제 Full 진단이 시작된다는 경고를 넣었고 에이전트 내부 검증에서는 Full 셀을 제외한다. 기존 사용자 Notebook의 설정/출력은 바꾸지 않았다.
- 검증: 신규16cell syntax/nbformat·고유ID·빈 output/count·Full=True 정적 확인과 Full 셀 제외 내부 실행 통과. 미래 label 독립성/복사 불변·추가 제외/출력 assert 및 실제40행의 인접 Human2행 view 연결을 점검했다. ML Node35/Python220·필수verify805 pass·기존1 skip·0 fail, 문서 링크419개/fragment43개·fence·git diff --check 통과다.
- 이번에 실제 Full·학습·stage/commit은 실행하지 않았다. Rollback은 신규2파일과 이번 현황 안내만 대상으로 하며 기존 H0/H0b 결과·문서 보완·미커밋 작업은 보존한다.

## 2026-11-16 — H0b Hold 상황 연결·반증 실험

- H0 사용자 Full report의 계약/정의/집계를 읽기 전용으로 확인했다. Hold2,922구간/2,995시도·전후 유효 간격5,909개이며 SHA `fb197e76bdf02512fc04341bc6ce7f38e9384c8e467e2f98454e758cace71b0f`다. 기존 적격0은 상태 미확인에 대한 보수적 계약으로, 구간 간 연결 불가능성을 입증한 결과가 아님을 명시했다.
- 사용자의 보드 기반 Hold 의도에 맞춰 [연결 실험 명세](ai-harness/ml-experiments/experiments/human-hold-context-linkage.md)와 [Notebook](scripts/ml/notebooks/human_hold_context_linkage.ipynb)을 작성했다. H0의 지정 함수/고정 split/독점 게시를 재사용하고 같은 사람의 연속 piece·보드/slot/queue·입력 연결을 실제 분류한다. 조작 빈도 모델이나 Python 게임 엔진은 만들지 않았다.
- 결과는 linkage_rejected/endpoint_conflict/endpoint_ambiguous/endpoint_consistent로 구분하며 단순 endpoint 일치를 관측·입력 성공·전략·학습 적격으로 승격하지 않는다. 기본 Full=False·빈 output/count·내부 assert·pandas/Matplotlib·5절 Full/6절 결과 읽기를 제공한다.
- 검증: syntax/nbformat·16개 고유ID·빈 output/count·기본 Full 차단·합성 연결/모순/모호함/출력 assert 통과. 실제23,811행 loader/고정 split과 한 인접 쌍의 Human 원본2행 join을 읽기 전용으로 점검했다. ML Node35/Python220·필수verify805 pass·기존1 skip·0 fail, Markdown 링크414개/fragment43개·fence·git diff --check 통과다.
- 기존 사용자 H0 출력/Full 설정·report/원본·다른 미커밋 파일은 보존했다. 이번에 Human Full·학습·후속 dataset·runtime·stage/commit은 하지 않는다. Rollback은 신규2파일과 이번 현황 안내만 대상으로 한다.

## 2026-11-16 — H0 Hold 자료 지원 진단 구현

- [명세](ai-harness/ml-experiments/experiments/human-hold-data-readiness.md)와 [Notebook](scripts/ml/notebooks/human_hold_data_readiness.ipynb)을 추가했다. 기존 Notebook에서 parser/JSON/hash/게시와 game split 함수만 SHA 고정 재사용하고 과거 설정/Full/학습은 실행하지 않는다. 새 Python 파일·dependency·runtime 변경은 없다.
- 기존 Human23,811구간/no-Hold20,889·Hold보류2,922와338/23/31 게임 경계를 보존한다. 원본은 byte로 검사하고 승인된 Human 참조만 JSON 분석한다. 입력 시도/간격·0ms·gap·필드 존재와 미검증 상태를 pandas 표/Matplotlib3패널로 보여주며 시도와 성공/전략·Hold 없음과 음성 label을 구분한다.
- 기본 Full=False·빈 output/count·고유 cell ID·합성 내부 assert·입력 비변경·출력 충돌 보호를 제공한다. 사용자 Full은5절, 저장 결과 재확인은6절이며 이번에 실제 Full/모델 fit/새 dataset·stage/commit은 수행하지 않았다. 현재 현황/진입점도 맞췄다.
- 검증: nbformat/syntax·17개 고유 cell ID·빈 output/count·기본 전체 실행 Full 차단·합성 assert 통과. 실제 정제본23,811행 loader와 고정246/92/23/31게임 경계·원본 Hold/미사용 각1행의 읽기 전용 join 점검도 통과했다. 실제 Full 집계/report는 생성하지 않았다. ML Node35/Python220, 필수 verify805 pass·기존1 skip·0 fail이며 최초 HTTP listen EPERM2건은 허용 환경 재실행으로 해소했다. Matplotlib의 cache 경로 경고는 쓰기 가능한 임시 경로로 분리한 Notebook 점검에서 해소했고 계산 오류는 없었다.
- Rollback은 신규 Notebook/명세와 이번 현황 안내만 대상으로 하고 이전 문서 보완·미커밋 실험·사용자 실행본·원본 dataset/report는 유지한다.

## 2026-11-16 — Hold 포함 Human 모방 구조·계획

- 사용자 요청으로 [AI 계획](docs/ai-ml/strategy/ai-plan.md)과 [구조 계약](docs/ai-ml/contracts/human-imitation-policy-architecture.md)에 Hold를 계획 범위로 포함했다. No-Hold 기준선은 보존하고 전체 목표와 제한 checkpoint를 구분했다. 기존 미채택 제안 anchor는 과거 링크 호환을 위해 유지한다.
- Hold 전 정보/label 적격성 H0를 P1~P4 앞에 두고, 공동 후보 `(useHold, piece, cells)`·공유 scorer·선택 NLL, Hold 포함7종 조작·교체 phase·간격 mask·runtime 교체/예약 안전·범위별 평가를 설계했다. 이 구조는 아직 구현하거나 학습한 모델이 아니다.
- 기존 자료2,922 Hold 구간의 전부 사용을 가정하지 않고 성공/시도/불명확과 사용 가능 no-Hold를 구분한다. 새 수집·DB 변경 없이 기존 자료와 game split을 보존한다. 기존 모델 export만을 위한 재fit은 필수 선행 단계에서 제외했다.
- 문서 진입점2개와 PLAN의 현재 상태를 맞췄다. 변경 문서6개의 로컬 링크402개·fragment44개·외부 문서에서 들어오는 참조54개·코드 블록·git diff --check를 통과했다. 관련 문서를 직접 읽는 테스트 참조는 검색 범위에서 없었다. 문서 전용이므로 학습/전체 suite·runtime 변경·stage/commit은 하지 않는다. Rollback은 이번6개 문서의 보완만 역적용하고 이전 미커밋 실험 기록과 실행본은 유지한다.

## 2026-11-15 — Human 모방 구조·하네스 변경 이력 보완

- [현재 AI 계획](docs/ai-ml/strategy/ai-plan.md)은 개발 배치 checkpoint → 조작/시간 학습 → 자체 core 실행 → opt-in 체험의4단계를 구분한다. [정책 구조 계약](docs/ai-ml/contracts/human-imitation-policy-architecture.md)에 P/A/T 입력·loss·artifact·예약/취소·실행 안전·평가 경계를 설계했다. 구현/Full/제품 승인을 뜻하지 않는다.
- 하네스의 Notebook-only·pandas/Matplotlib·사용자 Full 승인·Human-only/game split·출력 보호는 유지했다. 의무 tiny Human Smoke·모든 Full의 자동2회 반복·중복된 오래된 다음 작업 안내는 줄이고, 변경 범위 검증·정보 시점·oracle/자체 실행 구분·안전한 오류 복구를 명시했다.
- 이전 계획 전체는 [역사본](docs/archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md)에 보존했다. 일부 되돌림 뒤 빠진 이력/현재 안내/과거 anchor 참조를 보완하며, 기존 실험 기록을 삭제하거나 연구 결과를 재작성하지 않는다. 앱 Undo 실패 원인은 미확정이며 이 문서 보완으로 앱을 고쳤다고 주장하지 않는다.
- Hold 공동 선택은 [미채택 제안](docs/ai-ml/strategy/ai-plan.md#hold-공동-선택-검토-제안-미채택)으로 기록했다. 확인 가능한 Hold 직전 상태와 Human 선택으로 학습할 후보이며, 현재 배치 점수의 단순 블록 간 비교를 검증된 전략으로 취급하지 않는다.
- 검증: 문서10개 로컬 링크469개·fragment46개·fence와 git diff --check 통과, 관련 Notebook6개 작업 전후 SHA 동일. 독립 리뷰에서 발견한 Timing action 조건과 leakage 규칙 충돌,0ms 원인 확정 오해 문구2건을 수정하고 재검수에서 해소 확인을 받았다. 이번 문서를 직접 읽는 테스트 참조는 검색 범위에서 찾지 못했고 문서 전용이므로 전체 suite는 생략했다. 학습/제품 코드 변경·stage/commit은 하지 않았다. Rollback은 이번 문서 보완만 대상으로 하며 기존 사용자 변경·data·실행본은 보존한다.

## 2026-11-15 — V4 이후 Human 모방 연구 재검토

- [종합 보고서](docs/ai-ml/experiments/ai-research-review-2026-11-15.md)에 타이밍·조작·배치 실험 순서/결과, 필요했던 실험과 반복을 줄일 검증, 현재 데이터의 한계와 권장4단계를 정리했다. 이전 보고서는 이력으로 보존하고 최신 안내 링크만 갱신했다.
- 사용자 공통 좌표 Full의 새40행 개발Validation은40행 단독/혼합 game-macro Top-1 43.40%/45.16%·MRR0.608430/0.626782다. 동일4epoch지만 약2.48배 update 차이가 있어 순수 전이 효과/독립 최종 일반화 증거로 확대하지 않았다. 최신 dataset6개 JSONL checksum·행 수,source/core fingerprint,split,per-game 집계를 읽기 전용으로 확인했다.
- 권고는 최신 학습 배치 scorer와 목표 조건 조작·시간의 계층형 연결이며, 과거 V4 artifact나 heuristic 배치를 강제하지 않는다. 통합 신경망은 필요성이 확인될 때 비교한다. 구조 채택/후속 구현·Full 승인과는 구분하며 신규 수집을 선행 조건으로 추가하지 않았다.
- 문서 전용 변경으로 링크·fence·공백을 검증한다. 이번에 학습/통계 검정·원본/Notebook/runtime 변경·제품/ML 전체 suite·stage/commit은 하지 않는다. Rollback은 이번 문서/안내만 되돌리며 기존 dirty 파일과 dataset/report는 보존한다.

## 2026-11-13 — 공통 좌표 배치 학습 실험 구현

- [Notebook](scripts/ml/notebooks/human_common_placement_transfer.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-common-placement-transfer.md)·[검증 기록](ai-harness/runs/human-common-placement-transfer-implement-smoke-2026-11-13.md)을 추가했다. 기존 weighted fitter/ranking/loss/core bridge를 재사용하고 새 Python/테스트/dependency는 추가하지 않았다.
- 신규40행115게임을 hash로 Train92/개발Validation23에 고정했다. 같은92게임만 학습하는 조건과20행246게임을 더하는 조건을813차원CSR/4epoch 모델로 실제 구현했다. Test33·원본·Hold·runtime은 읽거나 변경하지 않는다.
- pandas4표/Matplotlib4패널에 Train/Val BCE·배치 순위·coverage·게임별 차이를 표시하고 분모/업데이트 차이·정적 후보/관측 한계를 명시했다. Full/Smoke 기본False·소스 빈 출력/count·결과 읽기 섹션·독점 report 게시를 제공한다.
- 내부 assert·실제 데이터 차단 기본 전체 실행·합성 sparse1epoch·core20/40·실제 Train2구간의 작은 읽기 전용 검사 통과. ML35/220·필수verify805 pass·기존1 skip·0 fail이다. Human Full 학습/새 검증 예측·전체후보 생성·commit은 하지 않았다. 기존 사용자 실행본/정제 dataset은 보존했다.

## 2026-11-13 — Human 공통 좌표 데이터 정제

- [Notebook](scripts/ml/notebooks/human_common_data_cleaning.ipynb)·[명세](ai-harness/ml-experiments/experiments/human-common-data-cleaning.md)·[결과](ai-harness/runs/human-common-data-cleaning-run-full-2026-11-13.md)를 추가했다. 기존 parser/control/legacy 검사·출력 보호를 재사용했고 새 Python 구현/테스트·패키지는 추가하지 않았다.
- Human23,811구간을 공통40행 occupancy/target 좌표로 변환하고 native geometry·bufferStatus·ruleset·관찰/조작 한계를 보존했다. no-Hold20,889/Hold보류2,922,품질 보류 참조797을 별도 기록했다. 기존Train/Validation7,959행은 이전 view와 전수 동등하며 배치 후보6,417/1,516을 유지한다.
- 신규212게임은 미배정pool이며 no-Hold12,930행 중 배치 구조 후보는20행4,191/40행8,706이다. 예약Test33과 AI payload는 파싱하지 않았다. 모델/후보 생성·새 split·runtime·원본/과거 dataset 변경은 없다.
- 두 Full의 manifest/각 JSONL SHA·bytes·개수와 원본 불변·Human-only/개인정보/Test 경계 검사를 통과했다. ML Node35/Python220,제품 verify805 pass·기존1 skip·0 fail이다. 최초 localhost EPERM은 허용 환경에서 재검증했다. Source는 빈 출력/count·Full=False로 유지하며 stage/commit하지 않았다.

## 2026-11-12 — 1110 Human-only 자료 Full 품질 검사

- [검사 기록](ai-harness/runs/human-1110-quality-audit-run-full-2026-11-12.md)에 원본 SHA·기존 정책·신구 cohort·과제별 사용 범위와 정제 순서를 기록했다. 기존 두 Notebook Full을 재사용하고 새 Python/Notebook/패키지는 추가하지 않았다.
- Human26,195/heuristic132,584 placement를 분리했다. event_id 순서의 export를 원본 행 기준 AI-tail 검사에 넣는 오분류를 확인하고 서버 ingestion 시각으로 별도 검토했다. 기존 승인 목록은 동일하며 신규249게임 중 포함 후보212/보류24/Human 없음13이다.
- 신규 legacy20행의 배치 snapshot 구조 후보4,191구간을 확인했다. buffer40행·Hold는 기존 모델 입력에 조용히 합치지 않고 별도 계약/보관 대상으로 명시했다. 순서/과제별 companion은 ignored audit 증거이며 일반 전처리 구현·실제 dataset 게시·split·학습은 아직 하지 않았다.
- 두 Full 실행 error0·원본 및 source Notebook4개 SHA 불변·상태/참조 수 재집계 확인. 실행 코드 변경이 없어 제품/ML 전체 회귀는 반복하지 않았다. 기존 dirty 파일/과거 결과를 보존하고 stage/commit/push는 하지 않았다.

## 2026-11-09 — 커밋용 소스 정리와 실행본 보존

- 사용자 commit/push 요청에 따라 ML 실험·배포 진단·모바일 제품 변경을 분리했다. Git에 넣는 후보 Notebook3개는 출력/count 없음·Full 기본 False·출력 경로 환경변수만 유지한다. 사용자 작업 Notebook은 변경하지 않고 Git index에만 소스 기본값을 적용했다.
- 원본3개를 ignored `data/ml-experiments/source-checkpoint-20261109-commit-4d_u_5pf/`에 바이트 그대로 복사하고 SHA manifest로 확인했다. 현재 실행 설정·결과의 워킹 트리 차이는 의도적으로 남기며 기존 dataset/evidence/report는 보존한다.
- `verify:ml` Node35/35·Python220/220 통과. 새 Full 학습/평가는 실행하지 않았다. 복구할 때 원본 실행본은 해당 로컬 백업과 현재 작업 파일에서 확인할 수 있다.
- 원격 main의 PR7/8을 이력 보존 방식으로 병합했다. 배포 코드/테스트/runbook은 이미 동일한 내용이며 PLAN/change-log의 충돌은 양쪽 기록을 보존해 해소했다. 강제 갱신이나 기존 커밋 재작성은 하지 않는다.
- 병합 후 최종 verify의 타입/빌드/artifact·Node805 pass·0 fail·기존1 skip을 확인했다. Notebook 계산 정의는 로컬 실행본과 Git 소스가 동일하며 기본 실행 설정과 출력/count만 다르다.

## 2026-11-09 — 모바일 로비 탭·홈 스크롤 배경 수정

- 사용자 요청으로768px 이하 로비를 대기실/채팅 탭으로 전환했다. 기존260px 제한으로67px만 남던 메시지 공간을 화면 높이에 따라 확장하고 최소 패널380px을 확보한다. PC는 기존 동시 표시이며 room/code/PVE/채팅 draft·history와 Socket 수명주기는 유지한다.
- 선택 탭의 ARIA/roving focus와 방향키/Home/End를 지원한다. 숨김 중 새 메시지는 탭을 열 때 최신 위치로 이동하고, 대기실에는 기존 messages에서 파생한 최근 system 안내를 보여 오류가 숨지 않게 한다.
- html/body height100%가 홈의 긴 콘텐츠를 body 배경 밖으로 넘기고 모바일 장식 bottom-60px이 추가overflow를 만들었다. body auto/min-height100dvh·장식bottom16px·장식 높이+여백의 padding·root 테마 배경으로 수정했다. 로컬 초기 측정은 body844px/콘텐츠끝1368px/scroll1428px이며 파란색 자체는 현재 코드에서 재현하지 못했다.
- 최종 필수 verify 타입/빌드/artifact·Node805 pass·0 fail·기존 ML artifact 조건부1 skip. 격리 소스 전체 Chromium96/96, 최종 장식 공간 보완 후 영향 화면11/11 통과다. 초기 집중15/15, 숨김 수신/스크롤·대기실 오류 안내·라이트/다크/가로/세로 배경과 장식-푸터 비중첩을 검증했다. 최종 소스/config/테스트135개 SHA 일치와 Reviewer 승인을 확인했다. 채팅 메시지 영역은390px에서67→351px다.
- 실제 모바일 기기·운영 배포·커밋은 하지 않았다. Rollback은 이번 탭/높이/장식 변경만 되돌리며 기존 제품·ML·배포 작업과 데이터는 보존한다.

## 2026-11-09 — 시스템 단축키·터치 캡처 실패 입력 보호

- 사용자 패치 피드백 중 재현 가능한 입력 고착 방어를 반영했다. Meta/Control/Alt를 누르거나 조합 입력이 들어오면 키보드 경계에서 반복 상태를 비우고 기본 단축키를 차단하지 않는다. 입력창 대상도 같은 초기화를 거치며 Shift 조합과 기존 반복 간격은 유지한다.
- setPointerCapture의 예상 DOMException은 해당 포인터만 정리하고 press 전에 중단한다. 캡처 실패를 무시한 채 반복을 시작하지 않으며 다른 손가락과 예상하지 못한 오류 처리를 보존한다.
- 단축키/keyup 누락 단위3종·native multitouch 캡처 예외 E2E2종을 추가했다. 필수 verify의 타입/빌드/artifact·Node805 pass·0 fail·기존 frozen ML artifact 조건부1 skip, 전체 Chromium88/88 pass와 Reviewer·QA 정적 검토 승인을 확인했다. 최초 localhost 수신 EPERM은 허용 환경 재실행으로 해소했다.
- 실제 OS·모바일 기기·배포·커밋은 수행하지 않았다. 복구는 이번 입력 guard/catch와 해당 회귀 검사만 되돌리며 기존 제품·ML·배포 작업과 데이터는 보존한다.

## 2026-11-09 — 공유 후보 scorer 학습 게임 수별 비교 구현

- 조기 종료 사용자 Full의 source/자료/종료 규칙/집계를 검토했다. Inner4epoch를 전체Train149게임에 재학습한 후보는 macro Top-1 45.43%·Val BCE0.445932였고 Top-3/일부 게임의 tradeoff와 개발 Validation 한계를 유지했다. 기존 실행본/결과는 보존했다.
- `human_placement_candidate_learning_curve.ipynb`와 명세를 추가했다. 같은 공유 scorer의 중첩38/75/112/149게임을 동일4608업데이트로 실제 학습하는 코드4개와149게임 재현 gate를 구현했다. 기존 loader/pack/scaler/fit/metric/출력 보호를 definitions SHA로 재사용했다. 미구현 비교·새 `.py`/test/dependency는 없다.
- 같은Validation1516개·고정 novel152개·Train/Validation BCE/순위·target coverage·부분 pass/weight·계산 예산을 pandas4표/Matplotlib4패널로 표시한다. 기본 Full=False·빈 output/count와 내부 가상 검사를 제공한다. 작은 조건은 성능 Smoke가 아니다.
- 실제 모델 fit 없이4subset/Train-only scaler/149게임 scaler 일치·기준선 drift/집계/변조/그림을 확인했다. ML Node35/35·Python220/220·기본 verify805 pass·기존1 skip 통과. 실제 신규 학습·weight 재현·반복 결정성·원본 행동 증강/신규 수집·Test/runtime·Git mutation은 하지 않았다.
- Rollback은 이번 새 Notebook/명세와 안내만 되돌리며 원본 dataset/evidence·기존 report·사용자 실행 출력은 삭제하지 않는다.

## 2026-11-09 — 공유 후보 scorer 조기 종료 실험 구현

- 사용자 모델 비교 Full의 실제 report를 검토했다. 공유 scorer는 같은31게임에서 후보 제한 ID보다 macro Top-1 +18.49%p였지만 Train/Validation gap과 후반 BCE 상승이 남았다. 기존 report/실행 Notebook은 보존했다.
- 새 `human_placement_candidate_early_stopping.ipynb`와 명세를 추가했다. Train 내부119/30게임으로 종료 epoch를 고르고 전체149게임을 그 epoch만 실제 재학습한다. 기존30epoch는 실제 고정 report를 재사용한다. 내장 random-row split·외부Validation 기반 epoch 선택·미구현 모델 비교·행동 증강·추가 수집을 넣지 않았다.
- 같은 parser/candidate/scaler/MLP/metric/출력 보호를 definitions SHA로 재사용했다. 실제 학습2개·prefix 재현 gate·report 검증·pandas4표/Matplotlib4패널·기본 Full=False와 내부 assert를 구현했고 별도 `.py`/test/dependency/runtime 변경은 없다.
- 실제 모델 fit 없이 기본 전체 실행·Train-only scaler/분할/stop/가중치/prefix/출력 경계·기존 자료 SHA를 검사했다. 실제 전처리는 fit119게임5035구간115808후보 / monitor30게임1382구간31642후보이며 외부31게임 중복0이다. ML Node35/35·Python220/220·기본 verify805 pass·기존1 skip 통과다.
- 새 Full 학습·신규 반복 결정성·게임 수별 후속 실험·Test·stage/commit은 하지 않았다. Rollback은 새 Notebook/명세와 이번 안내를 되돌리며 기존 원본·자료·결과와 사용자 제품 변경은 삭제하지 않는다.

## 2026-11-09 — 후보 scorer scaler 비교의 부동소수점 오판 수정

- 같은 Train 입력을 후보 수만큼 반복하고1/K weight로 집계할 때 scaler 평균에 최대1.34e-12의 누적 오차가 발생해 `BOARD_PIECE_SCALER_WEIGHTING_CHANGED`가 나던 문제를 재현했다. ID 기준선 재현은 통과했고 B 학습 전 검사만 실패했다.
- scaler mean/scale 비교만 atol1e-10·rtol0으로 분리하고 오류에 최대 차이를 표시한다. 모델 지표/기준선 허용오차1e-12·Train-only fit·가중치·학습 설정은 유지했다. 내부 회귀 검사는 관측 오차 허용과 실제 mean/scale 변경·NaN 거부를 확인한다.
- 사용자 Notebook의 기존 Full=True·실행 출력/count를 지우지 않았다. 새 Full 학습·commit은 하지 않으며 수정 전 오류 출력은 과거 실행 기록이다. Rollback은 비교 helper·회귀 검사와 이번 문서만 되돌리며 기존 dataset/evidence는 보존한다.
- 실제 전체 후보 행렬 scaler-only 검증·내부 회귀·schema/구문/고유 ID·자료 SHA/문서 링크 검사 통과. `verify:ml` Node35/35·Python220/220, 기본 verify802 pass·기존1 skip·0 fail. 최초 localhost EPERM은 권한 재실행으로 해소했다.

## 2026-11-09 — Human 공유 후보 scorer 실제 모델 비교 구현

- 사용자 Coverage Full의 Train6417/Validation1516구간 정답 포함100%·제외0을 확인하고 같은 split과 candidate evidence SHA를 고정했다. 기존 coverage 실행 Notebook·report/evidence는 보존했다.
- `human_placement_candidate_model_comparison.ipynb`에 실제207→64→2133 ID MLP와407→64→이진 공유 scorer의30epoch 학습을 구현했다. 후보 제한 ID는 같은 weight의 평가만 수행한다. ID 최종/epoch 지표의 기준선 재현 gate, Train-only weighted scaler·구간 총 weight1, OOV 포함 평가·독점 report 게시·읽기를 연결했다. 미구현 모델 비교/가상 성능 report는 제공하지 않는다.
- Full 기본 비활성·Notebook 내부 assert만 추가했다. pandas4표·Matplotlib3패널에 Train/Validation 손실·배치 지표를 표시하고 노출 행/업데이트/파라미터·서로 다른 목적함수/유효 L2를 기록한다. Node 재호출·새 `.py`/test/dependency·수집/runtime 변경은 없다.
- 기본 실행의 실제 data/fit 차단·7933개 evidence 연결 read-only 검사·가상 경계/표/그래프, `verify:ml` Node35/35·Python220/220·기본 verify802 pass·기존1 skip 통과다. 새 Full·신규 조건 반복 결정성·실제 일반화는 아직 미검증이며 commit하지 않았다. Rollback은 새 비교 Notebook과 이번 문서 안내만 되돌리며 기존 source/자료/결과는 삭제하지 않는다.

## 2026-11-09 — 롤백 전 배포 진단 보존

- 실패 앱의 상태·최근 로그를 서버의 배포별 `failure.log`에 남기고 원문은 Actions에 출력하지 않는다. 진단 저장 실패에도 복구를 계속한다.

## 2026-11-09 — 암호화된 배포 SSH 키 지원

- 배포 SSH 준비 단계에 passphrase Secret·ssh-agent 로드·15초 제한과 종료 정리를 추가했다. 키 CRLF를 정규화하며 합성 암호화/무암호/잘못된 키와 정리를 확인했다. 실제 Actions·운영 접속은 미확인이다.

## 2026-11-04 — 메인·로비·게임 로고와 모바일 헤더 통일

- 네 page의 서로 다른 L블록/MultiLobby/SinglePlayer/MultiMatch header를 공통 BrandLogo의 기존 골드T/favicon SVG와 Tetra Arena로 통일했다. 로비·게임 모드는 작은 보조 문구로 유지하고 로고에 새 navigation handler는 만들지 않았다. Vite native URL 변환으로 같은 asset을 개발/빌드 경계에서 재사용한다.
- 게임에만 있던 모바일 SVG 버튼 스타일을 page-header.css로 이동해 메인/로비에도 같은 사운드→테마→홈 순서·44px 영역·켜짐 상태를 적용했다. 기존 CSS 우선순위가 글자와 배치를 덮어쓰는 현상을 page-header 공통 범위로 해결하고 모바일 hover의 이동/그림자 차이를 없앴다. 기존 textContent/접근성 이름과 PC 텍스트는 보존한다.
- 필수 verify 타입/빌드/artifact·Node802 pass·기존1 skip·0 fail, 전체 Chromium86/86 pass 및 Reviewer 승인. 네 화면의 PC/모바일 로고 실제 로딩·동일 자산과 크기·버튼 순서/배치·상태 전환·CSP·기존 gameplay/lobby를 검증했다. 실제 기기·배포·push는 하지 않았다.
- 기존 조작감/터치/UI 피드백과 사용자 ML 변경은 보존했다. 새 패키지·상태 저장·게임 규칙 변경은 없다. 복구 시 네 page의 BrandLogo/공통 CSS 연결을 함께 되돌리고 기존 favicon·데이터는 삭제하지 않는다.

## 2026-11-04 — 모바일 엄지 배치·상대 요약·브라우저 대응

- 사용자 요청으로 검토한 모바일 UI 피드백을 반영했다. 버튼 순서는 `← ↓ → HOLD / DROP(2칸) ↺ ↻`, DROP 강조색·기호 확대·컨트롤만 선택/콜아웃 방지를 적용한다. 기존 입력 경계·반복 cadence·SVG 헤더는 유지한다.
- 멀티 세로 터치 화면에 닉네임·게임 상태·점수·줄·상대 대기 공격을 표시하는 요약을 추가했다. 기존 display handle의 useSyncExternalStore 구독만 사용하고 원본 DOM/ID나 게임 상태를 복제하지 않는다. 내 보드·컨트롤·상대 보드 순서와 상대 전체 보드는 유지한다.
- 터치 입력창 최소16px, 터치 싱글 키보드 안내 숨김, 로비 채팅 dvh/최대260px를 적용했다. 최초 집중 검증에서 content-box의 패딩/테두리 때문에302px이 되는 문제를 발견해 모바일 채팅에 border-box를 지정했다. 채팅 전송/스크롤과 사용자 확대 기능은 보존한다.
- 필수 verify: 타입/빌드/artifact·Node802 pass·0 fail·기존 외부 artifact 조건부1 skip. 최종 타입 검사와 전체 Chromium84/84 pass. 실제 native touch·양쪽 역할의 요약 값/실제 상대 점수 갱신·DROP2칸·인접 회전·최소16px/채팅 기능·기존 헤더 및 gameplay를 확인하고 Reviewer 승인을 받았다.
- 실제 Safari/Android 기기의 콜아웃·자동 줌·주소창/가상 키보드/파지감은 별도 검증이다. 미니 보드·새 상태/패키지·데이터 변경·운영 배포·추가 수집/학습은 추가하지 않았다. 복구는 이번 버튼 배열/스타일·상대 요약·입력창/채팅 CSS를 되돌리며 기존 데이터는 보존한다.

## 2026-11-04 — Human 정적 후보 지원도 Notebook 구현

- `human_placement_candidate_scoring.ipynb`18개 cell을 추가했다. Snapshot 정의·입력/정답·report 보호를 재사용하고 Node24가 기존 core geometry만 호출하도록 제한했다. Label·최종 pose·휴리스틱 선호는 후보 입력에 포함하지 않는다.
- Alias class·target coverage·선택 필요/미지원·game/piece/기존 OOV 진단과 evidence/report 독점 게시, 코드/자료 identity·evidence SHA 검증, pandas4표·Matplotlib2패널을 구현했다. 두 Full 스위치는 기본 비활성이고 모델 비교는 coverage 검토 전 미구현/차단한다.
- 가상 core 경계·정답 독립성·NaN/잘못된 입력·출력 보호와3구간 게시/결정성/변조를 검사했다. 기본 실행의 실제 data/scaler/MLP fit 차단·Notebook schema/구문·고유 ID·빈 출력, ML Node35/35·Python220/220·기본 verify802 pass·기존1 skip 통과다. Sandbox localhost EPERM은 허용 재실행으로 해소했다.
- 실제 dataset payload·Coverage Full·model fit·gameplay·새 수집·stage/commit은 수행하지 않았다. 다음은 사용자 Coverage Full 결과 해석이며, source의 실제 실행 스위치는 실행 후 다시 끄도록 안내했다. 기존 제품·문서·실행본 변경은 보존했다.

## 2026-11-04 — AI 실험 경과·한계 통합 보고서

- [보고서](docs/ai-ml/experiments/ai-experiment-report-2026-11-04.md)에 데이터 계보·모델 구조·정량 결과·기각 가설·평가 분모·미검증과 포트폴리오용 요약을 정리했다. 최근 report8개는 실제 파일 SHA·수치를 확인했고 과거 V4 기록 인용과 현재 원본 경로 미확인을 구분했다.
- V4의 screening 경계 통과를 우월성으로, oracle 조작 정확도를 전체 AI 성능으로, 경험적 Train 일치를 미래 상한으로 해석하지 않도록 명시했다. 데이터 추가의 이익과 필요 판수 미확정, Validation 반복 관측/이미 본 Test·runtime 입력기/규칙 차이도 기록했다.
- 문서 진입점·현재 상태만 연결했다. Raw/DB/Test payload·새 수집·후보 생성·학습·Full 재실행·코드 수정·stage/commit은 수행하지 않았다. 동시 제품/기존 AI 명세 변경은 보존했다.

## 2026-11-04 — Human 배치 ID·공유 후보 scorer 비교 명세

- [비교 명세](ai-harness/ml-experiments/experiments/human-placement-candidate-scoring.md)를 추가했다. 후보 제약의 이익과 공유 학습의 이익을 나누기 위해 ID 원래 출력·같은 weight의 candidate mask·공유 scorer를 정의했다. 기존 cohort·Human 정답·누수 경계와 전체/공통 평가 분모를 유지한다.
- 현재 planner가 출발 pose를 요구한다는 사실을 확인해 최종 activePiece를 출발점으로 쓰지 않기로 했다. 첫 범위는 core geometry로 확인하는 정적 snapshot 후보이며 실제 reachability·historical ruleset·gameplay 강도 주장은 제외한다. 지원도 report 검토 전 model fit을 차단한다.
- 연결 계약에 남아 있던 “A를 먼저 진행” 문장도 미채택 후보로 정정했다. Notebook-only/Full-only·pandas/Matplotlib·내부 assert와 기존 형식 테스트를 유지하며, 이번에는 문서만 작성했다. 새 데이터/코드/학습·runtime·stage/commit은 없고 제품 작업을 보존했다.

## 2026-11-04 — 모바일 게임 헤더 벡터 버튼

- 사용자 요청으로 터치 환경의 게임 헤더를 사운드·테마·홈 아이콘3개로 정리했다.44px 터치 영역·22px SVG 마스크와 키보드 focus 표시를 제공하며 상태별 speaker/moon/sun을 표시한다.
- 버튼 글자와 aria-pressed를 갱신하는 기존 theme/sound helper를 보존했다. 화면에서만 글자를 숨겨 접근성 이름을 유지하고, SVG는 CSS에 두어 textContent 갱신 때 지워지지 않게 했다. PC 버튼은 기존 텍스트를 사용한다.
- 필수 verify: 타입/빌드/artifact 통과·Node802 pass·기존1 skip·0 fail. Chromium 관련22/22 pass, 전환 완료 후 캡처를 포함한 헤더2/2 pass. 모바일 싱글/PVE의 배치·44px 영역·접근성 이름·실제 토글·CSP와 기존 lifecycle을 확인했다.
- 새 의존성·게임 규칙·입력 방식·저장 데이터 변경은 없다. CSS의 모바일 헤더 블록을 되돌리면 기존 배치/텍스트로 복구된다. 실제 iOS/Android 기기·배포는 수행하지 않았다.

## 2026-11-04 — 조작 반복 완화·PC 터치 UI 제거

- 사용자 키 해제 후 미끄러짐 피드백에 따라 좌우 DAS130/ARR30을180/60ms로 늦췄다. 키업 시 반복 생성은 멈추며 이미 enqueue된 입력은 다음16ms 단위 tick에서 처리한다. 지속 이동은 정상 브라우저 테스트에서 재현되지 않아 체감 원인 해결을 확정하지 않는다.
- 항상 보이던 PC 수동 터치 표시 버튼을 제거했다. primary coarse pointer에서만7개 컨트롤을 자동 표시하고 장치 조건 변화·cleanup에서 held 상태를 정리한다. 기존 수동 표시 fallback보다 이번 사용자 표시 정책을 우선한다.
- 가짜 clock의 짧은 누름·keyup 회귀와 PC1600/390px 미표시, 싱글·멀티 실제 keyup 후 입력/가로 위치 정지를 검증했다. 필수 verify는 Node802 pass·기존1 skip·0 fail(타입/빌드/artifact 통과), 전체 Chromium81/81 pass다.
- 실제 Android/iOS·사용자 OS/네트워크에서의 체감 확인·배포·추가 수집/학습은 수행하지 않았다. 이전130/30ms와 수동 표시 경로는 Git의 직전 구현으로 복구 가능하며 데이터를 삭제하지 않는다.



## 2026-11-04 — 제품 첫 묶음 최종 검증·재접속 E2E 안정화

- 최초 main 전체 검증에서 reconnect helper가 수렴 확인 후 다시 읽은 Canvas RGB를 기준값으로 저장하는 경쟁을 발견했다. Chromium의 반투명 잔상 합성에서 RGB1 차이를 재현하고, 실제 일치한 pair 값을 반환하도록 수정했다. 비교 강도·timeout을 유지하고 회귀unit1개·실제 reconnect3회 반복을 통과했다.
- 후속 main E2E의 로비/홈404는 정상 URL 요청 직후 같은 dist HTML이 다시 생성된 시각으로 동시 재빌드 영향을 확인했다. 제품 로직을 바꾸지 않고 main의 빌드/테스트 입력217개가 SHA256 일치하는 독립 사본에서 Todo 전체를 직렬 실행했다.
- `bash scripts/verify-product-first-batch.sh` Exit0: 타입/빌드/artifact1 pass, Node801 pass·0 fail·기존 외부 frozen artifact 조건부1 skip, Chromium78/78 pass. B01/B02/B03/B04 체크를 완료했다. 검증 완료 뒤 원본 main 소스217개도 같은 hash임을 재확인했다.
- 기존 사용자 ML 문서/Notebook 출력·raw/dataset은 보존하고 이번 변경만 로컬 main에 반영한다. 실기기 Android/iOS·OS별 조작·운영 배포·DB/ML 별도 전체 검증·push는 수행하지 않았다. 복구 시 이번 입력기·컨트롤·page/session·CSS 연결을 함께 되돌리고 데이터를 삭제하지 않는다.

## 2026-11-04 — AI 실험 커밋 전 실행본 보존·소스 안전성 정리

- Notebook16개의 원래 실행 설정·출력을 ignored `data/ml-experiments/source-checkpoint-20261104/`에 원본 바이트 그대로 보존했다. Source output/count는 비우고 Full/실제 표본 실행은 기본 비활성화, B2/B3 `FULL_REPORT` 초기값은 `None`으로 복구했다. 계산 정의·데이터·기존 결과·테스트는 유지했다.
- 질문을 채택 결정으로 잘못 기록한 모듈형 우선 계획을 미승인 비교 후보로 정정했다. A/B 진행 순서와 다음 실험은 미정이며 신규 수집·학습·runtime 변경을 시작하지 않았다.
- `verify:ml`: Node35/35·Python220/220. 기본 verify:801 pass·기존1 skip·0 fail. 최초 sandbox localhost EPERM은 권한 재실행 후 통과했다. Notebook16개 구문/ID·빈 출력·승인된 설정 외 source 불변을 확인했다. 아래 ML 실패7개 기록은 정리 전 이력이다.
- 사용자 요청에 따라 작업별 로컬 커밋으로 구분하며, 동시 제품 UI/입력 작업과 그 문서 항목·local dataset/model/report/실행본은 제외한다. Full 재실행·push·merge·rebase는 하지 않는다.

## 2026-11-03 — 제품 사용성 첫 묶음 B01~B04

- 모바일에서 실제 조작하고 초대 링크로 참가하도록 공통 입력기·7개 터치 컨트롤·친구 대전 문구·초대 링크를 구현했다. 기존 queue/server authoritative 경로와 Canvas 내부 해상도는 유지한다.
- Held 입력은 OS repeat와 분리하고 DAS130/ARR30·soft60ms·합산55회/초를 적용한다. focus/blur/hidden/경기 종료/cleanup에서 해제한다. 터치는 pointer별 capture와 동시 이동/회전을 지원한다.
- 초대는 roomId 검증→session 준비→기존 membership sync→join 순서다. 기존 다른 방을 자동 퇴장시키지 않고 선택하게 하며 URL에 credential을 넣지 않는다. 모바일 guest 반전 grid와 NEXT/HOLD 여백이 컨트롤을 밀어내던 배치도 컨트롤 표시 범위에서 수정했다.
- Reviewer 승인 후 Todo 스크립트 `bash scripts/verify-product-first-batch.sh`가 타입/빌드/artifact·Node800 pass(0 fail, 기존 외부 artifact 조건부1 skip)·전체 Chromium78/78 pass를 확인했다. 원본 main에 QA 파일13개를 SHA256 일치 확인 후 반영했다. 입력 계약·PLAN·제품 계획에 결과와 한계를 남긴다.
- Android/iOS 실기기·OS별 조작·운영 배포·별도 DB/ML 전체 검사는 실행하지 않았다. 기존 사용자 Notebook/문서·raw/dataset은 보존하며 B05/B06은 후속이다. 복구는 첫 묶음의 입력기·컨트롤·page/session·CSS와 초대 변경을 함께 되돌리며 사용자 데이터는 삭제하지 않는다.

## 2026-11-03 — Human 모방 AI 구조 제안 (2026-11-04 정정)

- 모듈형 V4 배치·조작·타이밍 결합과 향후 통합 신경망 비교를 제안했다. 사용자는 방향을 질문했을 뿐 채택하지 않았으므로, 이전의 “사용자 결정·A 선행” 기록을 미승인 검토 후보로 정정한다. 후속 구조·실행 순서는 아직 미정이다.
- V4는 physical-class/decision-balanced pairwise ranking·16-feature/trainer/reference/scorer의 재사용을 우선한다. 기존125게임 artifact의 현재 평가 gameId 중복·candidate/feature 출처·legacy20행/현재40행 지원을 확인하기 전 직접 이식하지 않는다. 운영 기본 정책과40행 미지원 fallback은 그대로다.
- 배치 목표→조작 분포→대기 분포→authoritative core 실행의 책임·취소 경계, Human 목표 학습/oracle 진단/예측 목표 결합 평가를 구분했다. 기존 `plannedActions`에 타이밍만 붙이는 것을 조작 습관 학습 완료로 부르지 않으며 경로 보조·안전 개입을 따로 집계한다.
- PLAN·연결 계약·이전 관측 감사의 후속 안내·AI/harness 진입점을 정합화했다. 이번에는 Markdown만 수정했으며 코드/Notebook·dataset/model·신규 수집·학습/Full·runtime·Git mutation은 없다. 기존 실험/사용자 변경은 보존하고 문서 링크·fence·diff/계약 참조를 확인한다.

## 2026-11-03 — Human 배치 입력·정답 진단

- 직전 학습곡선 사용자 Full의 기준선 재현·입력 checksum·부분집합/1530업데이트·게임별 재집계를 확인했다.38→149게임의 Validation game-macro Top-1 8.17%→13.42%, 공통 projection14.06%→21.27%로 개선됐으며 데이터량의 이익과 남은 일반화 격차를 구분했다.
- [명세](ai-harness/ml-experiments/experiments/human-placement-input-target-audit.md)와 [Notebook](scripts/ml/notebooks/human_placement_input_target_audit.ipynb)을 추가했다. 기존207차원 입력의 다중 Human 정답·class support·형식/조건부 점유 겹침을 Train-only로 세고 pandas/Matplotlib으로 보여준다. 기존 parser·physical key·출력 보호를 SHA 고정으로 재사용한다.
- 기본 Full은 비활성이며 내부 가상5구간의 손계산/순서/입력 비변경/색상 무시/오류/출력 보호를 검증한다. 새 Python/테스트/dependency·새 수집·정제/정답 변경·runtime·Git mutation은 없다. 사용자가 학습 없는 Full 진단 실행을 승인했으며 실제 결과/검증은 아래 실행 기록으로 구분한다.
- 승인 Full2회가 byte-identical(SHA `635045e9dde6d301e27463c06ac045545fb948068707e0c6981355d4eb1c0155`)이다.6417구간/149게임/2133종, 희소 class1241종(58.18%), 단일 입력6095구간(94.98%), 다중 정답36입력/246구간, 최소 관측 불일치76구간(1.18%), 점유 겹침0을 확인했다. 희소성 근거와 관측 다중 정답을 구분하며 원인을 단독 확정하지 않는다.
- 기존 Notebook·snapshot 네 파일·학습곡선 report 불변, fit0·Validation/Test payload/raw/DB0·제외0이다. Report 읽기 전용 실행본의 pandas 표/인라인 그림2개를 확인했다. Jupyter/Node localhost IPC 차단은 권한 재실행으로 해소했고 기본 verify793 pass·기존1 skip이다. ML은 Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 전체 gate를 보류하며 사용자 파일/테스트는 수정하지 않았다.

## 2026-11-03 — Human 배치 학습 게임 수별 학습곡선 준비

- [명세](ai-harness/ml-experiments/experiments/human-placement-game-count-learning-curve.md)·[Notebook](scripts/ml/notebooks/human_placement_game_count_learning_curve.ipynb)을 추가했다. 기존 Train의38/75/112/149게임을 label/Validation에 의존하지 않는 hash 순서로 중첩 선택하고 같은1530 optimizer 업데이트로 비교한다. 각 조건의 scaler/어휘는 선택 Train만 fit한다.
- 전체 Validation1516구간(OOV 실패)과 공통 정답878구간·공통 Train 어휘1104종 projection을 분리했다. 어휘 coverage와 공통 배치 예측력·출력 차원/학습 예산 차이를 pandas 표·학습 게임 수별 그래프로 확인하도록 했다.
- 기존 model/metric/출력 보호를 재사용하고 새 `.py`/테스트/dependency·새 로그/dataset·runtime은 추가하지 않았다. 작은 표본 조건도 정식 Full 비교군이며 실제 NN fit/Full report/가중치·Git mutation은 수행하지 않는다.
- 내부/default data/fit 차단·nested subsets·부분 pass/동일 업데이트·공통 projection/OOV·baseline drift·실제 전처리/point 조립과 가짜 표4개/4-panel figure를 검증했다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 전체 ML gate는 별도 보류다. 실제 baseline 재학습/새 조건 성능은 아직 검증하지 않았다.

## 2026-11-03 — Human 배치 보드 스케일링 비교 준비

- L2 Full은 NLL 개선과 Top-1/MRR 저하의 trade-off를 보였다. 다음은 [보드 스케일링 명세](ai-harness/ml-experiments/experiments/human-placement-board-scaling.md)와 [Notebook](scripts/ml/notebooks/human_placement_board_scaling.ipynb)에서 표준편차 나눗셈만 비교한다. 평균 중심화와 조각7차원, alpha0.0001·MLP·30epoch·split/label은 유지한다.
- 이전 Notebook의 parser·fit loop·metric·오류/출력 보호를 재사용했다. 기존 source/사용자 출력·보고서는 수정하지 않고 새 Notebook 내부 assert·기준선 재현 gate·입력 범위 진단·pandas/Matplotlib 비교를 추가했다.
- 내부/default data/fit 차단·실제 전처리·가짜 fit의 report 조립/기준선 drift 중단·표5개/figure2개를 검증했다. 실제 입력값 범위는 보드46.24→0.9995, 조각은동일했다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 새 코드 검사와 전체 ML gate 보류를 구분한다.
- 실제 Full/작은 신경망 학습·가중치/artifact·새 로그·runtime·Git mutation은 수행하지 않는다. 다음 gate는 사용자 Full 결과 해석이다.

## 2026-11-03 — Human 배치 L2 정규화 비교 준비

- 사용자 snapshot run2에서 최종 결과 재현과6epoch 이후 Validation NLL 악화/Train 정확도 상승을 확인했다. 이를 근거로 [L2 정규화 명세](ai-harness/ml-experiments/experiments/human-placement-l2-regularization.md)와 [Notebook](scripts/ml/notebooks/human_placement_l2_regularization.ipynb)을 추가했다.
- board_piece의 alpha0.0001/0.01/1.0만 고정 비교한다. 모델·Train-only 전처리/어휘·30epoch/seed·NLL/OOV 분모는 유지하고 조기 종료/새 feature/데이터 수집을 섞지 않는다. baseline 재현 실패 시 후보를 학습하지 않고, 모든 결과는 검토 대상으로 남긴다.
- 기존 parser/feature/ranking/metric/path 보호·내부 검사를 SHA 고정으로 재사용했다. 새 Python/테스트/dependency 없이 Notebook 내부 가짜 모델 검사와 pandas/Matplotlib 비교를 제공한다. 새 Full/가중치 저장·runtime·Git mutation은 하지 않았다. 기존 사용자 실행본/보고서를 보존한다.
- 기본 전체 셀의 data/fit 차단·alpha-only 설정·epoch/분모·오류·baseline drift 중단·실제 전처리/SHA 검증을 통과했다. 가짜 표4개/figure2개 렌더링을 확인했다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 전체 ML gate 보류를 유지한다.

## 2026-11-03 — Human 배치 snapshot NumPy loss 검사 오류 수정

- epoch 계측의2번째 업데이트가 정상 `numpy.float64` loss를 JSON용 `finite()`로 검사해 실패하는 문제를 가짜 모델로 재현했다. 내부 학습 수치는 `np.isfinite()`로 검사하고 NumPy scalar를 반환하는 회귀 fixture로 보완했다. JSON 입력 검증은 변경하지 않는다.
- 경고를 무시하지 않고 category/message를 표시하는 오류와 실제 비유한 loss 오류를 분리했다. 모델·30epoch·split·계측 기준은 유지하며 사용자 실패 출력/Full 설정·기존 run1 report를 보존한다. Full 재학습·runtime·commit은 수행하지 않는다.
- 정상 float64/float32·NaN/양음 Infinity·실제 경고6경우를 가짜 모델로 검사했다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)이다. 실패 run2 report는 미생성이고 사용자 실행 출력·설정은 그대로다. 실제 Full 재실행 성공은 아직 검증하지 않았다.
- 이후 디스크 source에 이전 검사가 다시 저장된 것을 확인해 수정/회귀 fixture를 재적용하고 실제 디스크에서 다시 읽어 확인했다. 최신 사용자 결과와 설정은 보존했으며, 열린 노트북의 디스크 내용 다시 불러오기→커널 재시작 안내를 추가했다. 편집기 덮어쓰기 가능성과 확인한 사실을 구분한다.
- 재적용 검증 도중 source가 다시 구버전으로 돌아와 현재 수정은 미완료로 남긴다. 새 회귀 검사는 source 확인에서 중단됐고 기본 suite793 pass·기존1 skip 및 기존 ML7개 실패와 구분한다. 덮어쓴 주체는 확인하지 못했으며 사용자의 열린 노트북을 닫은 뒤 재반영하기로 중단했다. 사용자 코드/출력을 강제로 덮어쓰거나 편집기를 종료하지 않는다.
- 사용자 파일 닫기 확인 후 재반영했고 회귀6경우·schema/구문·verify793 pass(기존1 skip)를 확인했다. 검증 후에도 디스크 source의 수정이 유지됐고 최신 사용자 출력/count/설정은 불변이다. ML 기존7개 문제와 실제 Full 재실행은 여전히 별도 보류다. 이번에는 수정 재적용을 완료했으며 실제 학습/commit은 하지 않았다.

## 2026-11-03 — Human 배치 snapshot Train/Validation 학습 곡선

- 사용자 기존 Full run1의 보드 신호와 과적합/과신 가능성을 해석한 뒤, 같은 [Notebook](scripts/ml/notebooks/human_placement_snapshot_baseline.ipynb)에 epoch별 Train/Validation NLL·Top-1·분모/OOV 계측을 추가했다. 두 split의 NLL은 같은 조각 내 재정규화·L2 제외 기준이며 Validation 미관측 정답152개는 전체 정확도에는 실패로, NLL에는 별도 OOV로 남긴다.
- 기존 fit 초기화와 Train-only 업데이트·30epoch·모델/seed를 유지하고 Validation을 관찰만 한다. 조기 종료/모델 선택은 추가하지 않았다. schema2 report·pandas epoch 표·NLL/정확도 비교 그래프를 추가하고 CE+L2 trainingLoss는 별도 진단으로 보존한다.
- 가짜 모델 내부 검사로 실제 신경망 fit 없이 계측을 확인한다. 사용자 output/count/Full 설정과 기존 run1 report는 보존하며 새 곡선은 새 경로로 사용자 재실행이 필요하다. 새 Python/테스트/dependency·Full 재학습·runtime·Git mutation은 수행하지 않는다.
- 내부 검사·data/fit 차단 전체 셀·가짜 epoch 표/그림3개 검증을 통과했다. 최종 verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)이다. 기존 TTL JSONL 테스트는 첫 suite에서1회 실패한 뒤 같은 코드의 단독/전체 재실행에서 통과했다. 전체 ML gate 보류와 새 계측 검증을 구분한다.

## 2026-11-03 — Human 배치 snapshot 기준선 Notebook

- [명세](ai-harness/ml-experiments/experiments/human-placement-snapshot-baseline.md)·[Notebook](scripts/ml/notebooks/human_placement_snapshot_baseline.ipynb)을 추가했다. boardBefore 점유와 pieceType만 입력으로 사용하고 최종 activePiece pose/cells·selectedPlacement·oracle·미래 행동/승패는 제외했다. 기존 JSON/physical key/MLP fit·경로 보호를 재사용하고 새 Python/테스트/dependency는 추가하지 않았다.
- 같은207→ReLU64→2133-class의 piece_only/board_piece 비교, Train-only scaler/label 어휘·30epoch·seed1729·고정 평가를 명세에 적었다. 별도 Smoke 학습은 없고 기본 Full은 비활성이다. 모델은 닫힌 Train class 분류기이며 합법/도달 가능 후보나 자율 배치 정책으로 부르지 않는다.
- 내부 검사는 MLP fit/data open을 차단해 실행했다. 누수·alias·어휘·OOV 전체 분모·동점·조각 mask·known-only NLL·비변경·출력 보호를 통과했다. 실제 데이터는 읽기 전용으로 Train6,417/Validation1,516×207, Train2133-class·Validation known1364/OOV152를 확인했다. 실제 Full 학습·성능 평가는 미실행이다.
- verify793 pass·기존1 skip, 현재 ML Node35 pass·Python213/220(기존 사용자 실행본5 fail·2 error), 격리 Git 원본 Python220/220이다. source output/count를 비우고 기존 사용자 결과·원본을 보존했다. Full 대규모 출력층/그림 실행·새 수집·runtime·commit/push/merge는 하지 않았다.

## 2026-11-03 — Human 정보 분리 Full-only 비교

- 사용자 승인에 따라 이번 실험의 별도 Smoke 학습/성능 report를 생략했다. 공통 하네스에 명시적 Full-only 예외를 기록하되 짧은 내부 검사·기본 비활성 Full·필수 회귀·기존 Smoke 이력은 보존했다.
- [명세](ai-harness/ml-experiments/experiments/human-goal-information-ablation.md)와 [Notebook](scripts/ml/notebooks/human_goal_information_ablation.ipynb)을 추가했다. 이전 Notebook의 SHA 고정 정의만 재사용해 같은101차원/30epoch/seed에서 prefix·pieceType·Human goal cells를 비교했다. 새 Python/테스트/dependency·게임 규칙은 없다.
- Full1회(모델6개), Smoke fit0. 목표 셀을 추가한 조건은 pieceType만 제공한 조건보다 NLL1.066450→0.796889, accuracy0.518772→0.667455, F1 0.356127→0.480830으로 개선했다. NLL/F1은31게임 모두 개선, 시간 CRPS는44.966001→44.571386ms다. 판정은 `goal_cells_additional_signal_observed`이며 인과/유의성/전체 AI 채택 증거는 아니다.
- 기존 두 조건은 이전 Full과 macro 지표 오차0으로 재현됐다. report SHA `fc5a17317d539de110755290a43160a8a51fdf1571a340b98b3609d01e790167`, executed SHA `c1d3ff8aefe4f507571deab28e77c96167890e7f1b350a7419a9fab41e50c663`, 오류0·그림1개다. ignored 실험 폴더에 보관했고 원본25개 Notebook/입력/보고서는 byte 불변이다.
- verify793 pass·기존1 skip, 현재 ML Node35 pass·Python213/220(사용자 실행본5 fail·2 error), 격리 Git 원본 Python220/220. 전체 ML gate는 별도 보류하며 기존 실행본을 수정하거나 검사를 약화하지 않았다. source output/count는 비웠다.
- 다음은 Human 배치 모델 명세이며 입력 누수·snapshot 시점 한계를 다룬다. 새 수집·배치 fit·Hold·runtime·추가 실험·stage/commit/push/merge는 수행하지 않았다.

## 2026-11-02 — Human 목표 조건 prefix 신경망 비교 준비

- 사용자 offline view Full의 180게임·7,959구간·970 Hold 보류를 해석하고 고정 dataset·공통 적격·split 경계를 확인했다. 원본·사용자 실행 Notebook은 변경하지 않았다.
- [명세](ai-harness/ml-experiments/experiments/human-goal-conditioned-prefix.md)와 [Notebook](scripts/ml/notebooks/human_goal_conditioned_prefix.ipynb)을 추가했다. 같은 관측 prefix에서 Human 목표15차원 mask 유무만 비교하며, 행동6-class와 Train-only 시간 support 확률을 독립 MLP(64 hidden) 두 개로 예측한다. 기존 scikit-learn을 사용하고 새 Python/테스트 파일·dependency는 추가하지 않았다.
- Full30epoch·seed·균등 표본 weight·CE+L2·Train-only scaler/support·행동 NLL/F1·시간 CRPS·사전 해석 규칙을 고정했다. 이는 oracle 목표/관측 prefix 진단이며 배치 모델·생성 rollout·전체 AI 채택이 아니다.
- 가상3epoch2회 byte일치 SHA `ef7c98e57130a6fb9b0313e25be49a164296fb8d54dbf175738cc3c54d4158a9`, error0·그림1개씩. 실제 Train/Validation 로딩과101-feature 변환만 fit 금지로 확인했다. 모델 학습은 가상 자료에만 수행했고 실제 Full은 사용자 실행 전이다.
- verify793 pass·기존1 skip. 현재 verify:ml은 Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 gate 보류다. 기존 사용자 결과·runtime·dataset·Git 상태를 보존했고 stage/commit·재수집·배치 fit·Hold·runtime 통합은 수행하지 않았다.

## 2026-11-02 — Human 오프라인 학습 view Notebook·가상 Smoke

- [Notebook](scripts/ml/notebooks/human_placement_action_offline_views.ipynb) 20개 cell에 배치 snapshot/정답·관측 prefix/다음 행동/간격·진단 전용 Human 목표·과제별 eligibility를 구성했다. 기존 정의를 SHA 고정으로 재사용하고 새 Python/테스트·패키지는 추가하지 않았다.
- 가상 Smoke와 실제 작은 Train, Full 설정/실행/결과를 분리했다. 기본 모두 실행은 실제 자료를 열지 않고 가상 1 segment/3 행동 정답/2 timing pair(null·0·150ms)를 pandas·Matplotlib으로 표시한다. 실제 Train/Full 생성·학습은 미실행이다.
- 부분 실패·Hold 격리·gap·alias/identity 충돌·순서 불변·Test 비파싱·독점 출력/경로 보호·I/O 실패 시 manifest 미게시를 내부 assert로 검사했다. Full은 JSONL 기록 뒤 manifest를 원자적으로 마지막 게시하며 기존 source/dataset을 덮어쓰지 않는다.
- 가상 headless 최종 2회 byte-identical SHA `89ed8d1bfdb19988c39a73412811a25d9d412fd0e7de4f3a06490d2b51009877`, error 0·그림 1개씩이다. 설치되지 않은 kernel 이름은 기존 python3 kernelspec 사용으로 수정했다. 환경·원본·사용자 Notebook은 변경하지 않았다.
- 필수 verify 793 pass·기존 1 skip. 현재 ML Node 35 pass·Python 213/220(기존 실행본 5 fail·2 error), 별도 cwd Git HEAD 원본 Python 220/220을 확인했다. 전체 ML gate 보류와 새 Notebook 내부 검증을 구분한다. 작은 Train/Full 실제 count·메모리·학습 준비는 미검증이며 다음 사용자 표본 실행에서 확인한다. stage/commit·replay·runtime 변경은 없다.

## 2026-11-02 — Human 기존 로그 사용 범위·오프라인 view 명세

- 사용자 상태/규칙 점검 Notebook의 실제 세 표본 출력을 해석한 결과를 명세/계획에 반영했다. Snapshot 경계 일치·기록 순서와 과거 build/입력별 상태 근거의 한계를 구분하며 같은 결측 감사를 반복하는 대신 데이터 구성으로 진행한다.
- [offline-use-v1](docs/ai-ml/contracts/human-placement-action-link.md#9-기존-로그의-학습-사용-범위--offline-use-v1)을 기존 연결 계약에 추가했다. 배치 snapshot 관계 탐색·조작 시도/간격·oracle 목표 조건을 구분하고, 첫 시간 미지원/BOS·Hold 별도 확장·과제별 부분 적격·추론/상태 미검증을 보존한다.
- [다음 명세](ai-harness/ml-experiments/experiments/human-placement-action-offline-views.md)는 기존 raw에서 segment 단위 placement/control/oracleCondition/eligibility를 구성하는 Notebook이다. Train/Validation 후보만 사용하고 Test payload·새 수집·휴리스틱 정답·기존 dataset 덮어쓰기를 금지한다. 적격 전체 수와 첫 학습 모델 구조/예산은 아직 확정하지 않았다.
- 첫 조작 학습 질문은 같은 공통 표본에서 목표 조건 유무의 비교이며 전체 배치/조작 AI 성능으로 확대하지 않는다. Human 배치 모델과 예측 목표 기반 rollout·A/B 구조 비교는 별도 필수 작업으로 남긴다.
- 이번에는 문서만 수정했다. 사용자 Notebook/원본/report·모델·runtime은 보존하며 코드/데이터 생성·학습·replay·Git mutation을 실행하지 않았다. 링크·앵커·fence·diff 검증을 적용하고 전체 테스트는 반복하지 않는다.

## 2026-11-02 — Human 상태·규칙 근거 점검 Notebook

- [Notebook](scripts/ml/notebooks/human_placement_context_evidence.ipynb) 19개 cell과 [명세](ai-harness/ml-experiments/experiments/human-placement-context-evidence.md)를 추가했다. 같은 세 Train 표본의 marker·기록 시각/순서·입력별 상태 필드·연속 snapshot 차이·저장 상대 셀 근거를 검사한다. 충돌·이동·회전·replay 규칙은 재구현하지 않았다.
- 이전 연결 정의만 SHA 고정으로 재사용하며 실제 실행 셀/사용자 출력은 실행하거나 수정하지 않는다. 가상 Smoke와 사용자 작은 표본 설정/실행/결과, Full 차단을 구분하고 pandas·Matplotlib을 제공한다. 실제 새 감사·학습·Full은 자동 실행하지 않았다.
- 기본 모두 실행의 실제 데이터 open 차단, 내부 검사 네 묶음과 headless 가상 2회 결정성(SHA `0e9f71b3fe0a4198bc04c505c34100e717c0bf3c7e63e30cd7a505adb0203a3f`), 오류 0·그래프 1개씩을 확인했다. snapshot/marker/offset의 일치가 실제 빌드/상태 복원 증명이 아님을 report에 명시했다.
- 필수 verify 793 pass·기존 1 skip. 현재 ML Node 35 pass·Python 213/220, 기존 실행본의 5 fail·2 error를 보존했다. 격리된 Git HEAD 원본 Python 회귀 220/220과 새 Notebook 자체 검증을 구분한다. 실제 새 결과·모델·dataset·runtime·stage/commit은 생성/변경하지 않았다.
- 다음은 사용자가 Notebook 4절에서 작은 표본을 실행한 뒤 근거와 미확인을 해석하는 단계다. 전체 replay·새 수집·모델 학습으로 자동 진행하지 않는다.

## 2026-10-29 — Human 배치/조작 연결 Notebook·Train 표본 점검

- [Notebook](scripts/ml/notebooks/human_placement_action_link_readiness.ipynb) 21개 cell과 [명세](ai-harness/ml-experiments/experiments/human-placement-action-link-readiness.md)를 추가했다. 기존 readiness/timing의 정의만 재사용하고 입력/label·물리 셀 class·원본/pair 연결을 검사한다. 새 Python/테스트·dependency·게임 규칙 구현은 없다.
- 가상 Smoke와 실제 표본을 별도 설정/실행/결과로 나눴고 pandas 표·Matplotlib 검사 축/보드 label 그림을 제공한다. 기본 모두 실행은 실제 입력 off, 전체 Full은 별도 명세/승인 전 차단이다.
- 승인된 Train 원본 118015/118021/118023만 파싱했다. 1게임·3 segment·28 pair·물리 class 3개 연결, 격리 0이다. Train timing lookup의 순회 41,151행과 실제 보존 28 pair를 구분한다. Frozen player binding을 재사용했으며 전체 player index·관측 시점·core geometry/reachability·입력 성공은 새로 검증하지 않았다.
- 가상 headless 2회 byte 결정성(SHA `5ed3bd95ff21415ee08d4f03c29a789d4c36acc0fbe355f5ca7e13cfea02ee59`), 실제 sample headless 오류 0·총 그래프 4개다. 최신 실제 run2 report SHA `14a8c4c61271ffaf580e3ff55d46ccb6afa3b028e973817b50af30214b342962`이며 ignored 경로에 보존했다.
- 필수 verify 793 pass·기존 1 skip. 작업 파일 ML Node 35 pass·Python 213/220, 기존 실행본의 5 fail·2 error는 보존했다. 올바른 격리 cwd의 Git HEAD 원본 Python 220/220과 새 Notebook 내부/표본 검증을 구분한다. 문서 링크·fence·diff와 기존 입력/사용자 파일 불변을 확인한다.
- 전체 cohort·Validation/Test 파일·모델 fit·replay·dataset 출판·runtime·stage/commit은 진행하지 않았다. 다음은 coverage 해석과 기존 관측/규칙 근거 확인 범위 선택이다.

## 2026-10-29 — Joint Full 해석·Human 배치/조작 연결 계약

- 사용자 joint Full report SHA `7e4ba515d74bf139167e8fd9d5754e6c2f5c8666276ed8b51b43d14a3575e5df`, 입력 checksum·bundle SHA·game별 재집계와 저장된 그래프를 확인했다. NLL/F1·CRPS가 개선돼 `conditional_signal_observed`지만 부분 기준선으로 보존하며 전체 controller는 채택하지 않았다. 재학습·Full 반복은 하지 않았다.
- 정제된 Validation 1,513구간 중 1,511구간에 마지막 보존 pair의 hard_drop 정답이 있다. Argmax hard_drop/rotate 예측 0은 직전 action만으로 조작 종료 시점을 구분하지 못하는 한계다. 전체 raw의 분모로 확대하거나 하드드롭 기록 부족으로 해석하지 않는다.
- [연결 계약](docs/ai-ml/contracts/human-placement-action-link.md)을 추가해 envelope 정규화·lineage, 물리 배치 class와 Human prefix/시간 label, 고정 직전 board·anchor의 시점 한계, oracle 목표/예측 목표 평가를 구분했다. 정상 pivot 음수 좌표를 일괄 제외하지 않고, 규칙 기반 배치·새 로그 수집으로 목표를 대체하지 않는다.
- Train 원본 sourceLine 118015/118021/118023 세 개만 파싱해 정규화 게임·조각과 action/time을 대조했다. Raw/manifest/Train/Validation SHA는 기존 값과 일치한다. 전체 event 파싱·replay·새 dataset·모델 fit·Test 평가·운영 DB 접근은 하지 않았다.
- 문서만 변경하며 원본·사용자 Notebook/report·runtime은 보존했다. 링크·fence·diff 검증을 적용하고 전체 suite·stage/commit은 수행하지 않는다. 다음은 계약에 따른 연결 점검 Notebook의 별도 구현 요청이다.

## 2026-10-29 — Human 행동·간격 공동 기준선 implement-smoke

- [Notebook](scripts/ml/notebooks/human_action_timing_joint_baseline.ipynb) 하나로 Global/previous-action joint를 구현했다. Count/Laplace 행동 확률·경험 시간 분포와 fallback, NLL/F1·marginal CRPS·oracle 진단·game별 집계를 분리했다. 기존 parser·출력 보호·분포 정의를 재사용하고 새 Python 파일/패키지·게임 규칙 재구현은 추가하지 않았다.
- 설명/손계산·내부 검사·Smoke 설정/실행/결과·Full 설정/실행/결과를 나눴고 pandas·Matplotlib을 제공한다. 기본 모두 실행은 가상 Smoke뿐이다. Source output/count는 비었고 23개 cell ID는 고유하다.
- 두 headless 가상 smoke report가 byte-identical(SHA `3096f8635362406805929ed5ae642bd969bfe5d20dcf1d993b8713778994a9fc`), 오류 0·그래프 2개다. 확률·수식·입력/경로 보호와 추가 가상 checksum mutation/game leakage 검사를 통과했다. 실제 dataset/Test·raw·DB는 열지 않았다.
- 필수 verify는 localhost 권한 재실행에서 793 pass·기존 1 skip·0 fail. 작업 파일 ML 검사는 Node 35 pass·Python 213/220(기존 실행 Notebook의 5 fail/2 error)이며 사용자 출력은 보존했다. 올바른 격리 cwd의 Git HEAD 원본 Notebook 회귀는 Python 220/220이다. 새 joint 검사와 기존 suite를 구분해 보고한다.
- 실제 Human Full·배치/Hold·신경망·runtime·stage/commit은 미실행이다. 다음은 사용자 Full 실행 뒤 해석이며 운영/전체 모방 성능의 근거는 아직 없다.

## 2026-10-29 — Human 모방 대상·공동 기준선 우선순위 확정

- 사용자 선택 A/B를 반영해 특정 개인이 아닌 수집된 여러 Human의 전반적인 플레이 성향을 목표로 하고, 배치 view 준비보다 행동·시간 공동 기준선을 먼저 진행하는 순서를 확정했다.
- joint 명세에 조작/시간 부분 기준선이라는 역할과 후속 배치 학습 연결을 보완했다. 기존 비교 계산·cohort·지표는 바꾸지 않았다. 전체 결합 평가에서는 학습한 배치 모델의 예측 목표를 사용하며 정답 목표를 제공한 oracle 진단과 분리한다.
- PLAN·AI 계획·활용 조사에서 작업 순서를 맞췄다. 문서만 변경했으며 Notebook/테스트·데이터·runtime·fit/Full·stage/commit은 수행하지 않았다. 문서 링크·fence·공백을 검증하며 실행 suite는 생략한다.

## 2026-10-28 — 다음 행동·간격 공동 기준선 명세

- [명세](ai-harness/ml-experiments/experiments/human-action-timing-joint-baseline.md)를 작성해 기존 pair의 x=직전 행동, y=다음 시도 action, t=기록 간격을 구분했다. Global joint와 previous-action joint의 차이를 x 조건 사용 여부 하나로 제한하고 vocabulary·Laplace alpha=1·경험 CDF/fallback·Train-only 처리를 고정했다.
- 행동 NLL primary와 F1, 미래 action을 모르는 marginal CRPS guardrail, 정답 action 조건 시간 진단을 분리했다. 기술 gate와 탐색 status는 모델/production 채택이 아니며 기존 Test를 열지 않는다. 현재 40행 실제 gameplay·Hold 전략의 증거로 확대하지 않는다.
- 다음 구현은 Notebook 하나의 설명/예제·Smoke·Full 분리와 내부 assert다. 기존 로딩/경로 보호/분포 코드를 재사용하고 새 Python/테스트/패키지·계측을 만들지 않는다. 이번에는 명세·안내만 변경했으며 학습·평가·Notebook·데이터·runtime·stage/commit은 수행하지 않았다. 문서/수식·입력 SHA를 검증하고 전체 suite는 반복하지 않는다.

## 2026-10-28 — 신규 수집 문서 삭제·기존 로그 활용 조사

- 사용자 요청으로 신규 수집 전용 계약·구현 실행 기록 두 파일을 삭제하고 AI 계획·PLAN·harness·dataset 안내에서 해당 링크/상세 제안을 제거했다. 완료된 데이터 감사·timing 실험과 Git 이력·기존 원본은 보존했다.
- [활용 조사 6절](docs/ai-ml/experiments/human-action-observation-link-audit.md#6-기존-로그만으로-완성할-경로-조사-2026-10-28)에 기존 dataset의 다음 행동 label 재사용, raw Hold 시도 확장, A 모듈형/B 작은 신경망, 합성 실행과 체험 마감 경로를 정리했다. 기존 Train/Validation 열·행 수·SHA와 세 manifest/report SHA를 읽기 전용으로 확인했다. Test JSONL·운영 DB·live log는 열지 않았다.
- 추가 수집을 전제하지 않으며 미기록 상태/첫 대기/공격 의도·성공은 추정하지 않는다. 기존 20행 스타일의 현재 40행 전이, 이미 관측한 Test, heuristic planner를 쓰는 hybrid의 한계를 명시했다. 권장 경로는 조사 제안이며 모델·제품 범위 채택은 아니다.
- Runtime·수집·Notebook·테스트·dataset/report는 변경하지 않았고 학습/성능 실험·stage/commit은 하지 않았다. 문서 전용으로 링크·fence·diff·삭제 경로 잔존을 확인하며 전체 Node/ML/DB/브라우저는 반복하지 않는다.

## 2026-10-28 — Timing 실험 checkpoint·신규 수집 취소

- 사용자 커밋 요청으로 B0~B2 baseline, 고정 B2 Test, B3 이력 조건, Notebook-first 공통 규칙, 관측 감사/신규 수집 취소/기존 로그 계획의 다섯 묶음으로 구분한다. Python 검사는 유지하고 별도 로비 E2E helper 두 변경은 제외한다.
- 신규 수집 구현·전용 검사·fixture·준비 Notebook은 제거했다. 후속 요청으로 해당 수집 문서·상세 제안도 삭제했다. 기존 로그·dataset·model·full report는 보존하고 신규 수집·전체 replay·학습은 하지 않았다.
- 사용자 실행 Notebook은 작업 폴더에 byte 그대로 둔다. Git 저장 source만 output/count와 B2/B3 Full 기본값을 정리했다. 기존 dataset/0ms Notebook은 코드 차이 없이 실행 출력만 달라 stage에서 제외했다.
- Git index source를 격리 복사본으로 내보내 ML Node 35/35·Python 220/220을 통과했다. 필수 verify도 793 pass·기존 1 skip·0 fail이다. 사용자 작업 파일에서 직접 ML 전체 검사가 통과했다는 주장은 하지 않는다. Full 실험·실제 DB/브라우저·push/merge/배포는 반복하지 않았다.

## 2026-10-28 — 모든 페이지 블록 장식 위치 통일

- 홈·싱글·로비·멀티의 장식이 콘텐츠를 기준으로 배치되고 함께 스크롤되도록 수정했다. 모바일에서는 콘텐츠 아래에 표시하고 멀티는 실제 보드 폭을 기준으로 장식을 배치한다.
- 필수 verify **793 pass·1 skip·0 fail**, 관련 Chromium **9/9**, CSP 개별 검사 **1/1** 통과. 이전 CSP 경고는 현재 작업 트리에서 재현되지 않았다. 전체 브라우저 검사와 실기기는 이번에 확인하지 않았다. 복구할 때는 공용 배경 CSS, 멀티 보드 폭 선언 및 관련 검사를 함께 되돌린다.

## 2026-10-28 — 홈 블록 장식 위치 복원

- 화면 하단 고정으로 내려간 홈 블록을 이전처럼 모드 선택 영역 아래 58px·좌우 -18px에 맞췄다. 기존 SVG를 재사용하며 데스크톱 너비별 크기를 복원했다. 모바일과 다른 페이지의 공용 배경은 유지한다.
- 필수 verify **793 pass·1 skip·0 fail**, 홈 위치·반응형·공용 배경·진입 Chromium **4/4**와 diff 검사가 통과했다. 이전 전체 브라우저 CSP 경고는 이번 범위 밖으로 남았다. 롤백은 홈 전용 CSS와 위치 검사만 함께 되돌리면 된다.

## 2026-10-28 — 게임·로비 사용자 후속 조정

- NEXT 개별 테두리를 제거하고 싱글 NEXT 왼쪽·HOLD 오른쪽, HOLD 아래 접이식 조작법, 헤더의 가로 메뉴로 수정했다. 모바일 조작법은 화면 안에서 읽을 수 있는 폭으로 펼친다.
- 홈의 격자·그라데이션과 기존 테트리미노 그림을 네 페이지가 쓰는 공용 CSS·SVG로 옮겼다. 로비는 대기실/방 참가 폭을 줄이고 Quick Match를 제거했다. PVP는 한 번에 방을 생성하며 AI PVE는 아래에서 옵션을 선택한 뒤 생성한다. 내 메시지는 오른쪽에 정렬한다.
- 필수 verify **813 pass·1 skip·0 fail**, 관련 Chromium 14/14. 전체 Chromium 최초 **61 pass·2 fail** 중 멀티 재연결 timeout은 모바일 조작법과 함께 격리 재실행 **2/2** 통과했다. 나머지 CSP 1건은 CSS를 제거해도 재현되는 Zod `Function` 탐지 경고로, 별도 Human Action Trace 작업과 CSP 정책은 수정하지 않았다. 라이트·다크 및 320/390px 화면을 확인했다.
- [후속 기록](docs/design/buffer-layout-plan.md#8-사용자-후속-수정-2026-10-28)에 범위·검증·복구를 남겼다. 기존 사용자 변경을 보존하며 DB/gameplay·운영 배포는 변경하지 않았다. 실기기는 미검증이다.

## 2026-10-28 — 예시 이미지에 맞춘 게임·로비 재수정

- 예시 이미지와 첫 구현을 비교해 싱글 상단 제목·점수, HOLD/NEXT 좌우, 하단 조작법의 차이를 보완했다. 모바일에서도 실제 보드 윗선에 패널을 맞추고 Space로 메뉴를 여는 동안 게임 입력이 발생하지 않게 유지했다.
- 멀티는 카드와 보드를 가깝게 모으고 대기 meter를 보드 안쪽으로 옮겼다. 성과 표시를 보드 위에 두어 meter와 겹치지 않게 했다. 로비는 실제 공개 room 플레이어와 방장·대기 상태, 채팅 범위 선택, 발신자별 말풍선과 상단 프로필을 표시한다.
- 기존 게임 규칙·NEXT 4개·테마 색상과 서버 계약은 유지했다. 사용자 지적으로 이전 계획에서 제외했던 참여자·채팅 표현을 범위에 포함했다. [비교·구현 기록](docs/design/buffer-layout-plan.md#7-시안과-비교한-재수정-2026-10-28)에 검증과 복구를 기록했다.
- 필수 verify Node 812 pass·1 skip·0 fail. 관련 Chromium 최초 31/32, 사운드 lifecycle과 로비 3/3, 모바일 정렬과 멀티 2/2 재검증이 통과했다. 라이트 스크린샷 비교·다크·390/1100px·CSS 200% 확대를 확인했으며 실기기·운영 배포는 하지 않았다. 기존 사용자 변경은 보존했다.

## 2026-10-28 — 게임·멀티 로비 배치 개선

- 화면 높이에 맞춰 보드 표시 크기를 조절하고 HOLD·NEXT와 공격 meter를 가시 보드에 정렬했다. 싱글 조작법을 접을 수 있게 하면서 Space 키가 하드 드롭을 실행하지 않도록 했다. 기존 40행·Canvas 내부 크기·NEXT 4개·테마 색상은 유지했다.
- 로비의 방 조작을 채팅보다 먼저 배치하고 모바일 읽기·탭 순서를 일치시켰다. 기존 방 생성·참가·시작·PVE·채팅과 성과 연출 로직을 재사용했다.
- 필수 verify Node **797 pass·1 skip·0 fail**. 관련 Chromium 최초 25 pass·1 fail에서 멀티 높이를 수정하고 해당 검사·1280×720 양쪽 성과 비겹침 2/2를 재검증했다. 최종 빌드의 다크 테마·데스크톱·1100/390px·CSS 200% 확대 조작법도 확인했다. 실기기·실제 브라우저 확대·운영 배포는 미실행이다.
- 상세·복구 범위는 [배치 계획](docs/design/buffer-layout-plan.md#6-구현-결과-2026-10-28)을 따른다. 기존 사용자 변경과 별도 Human Action Trace 작업은 보존했다. 변경을 되돌릴 때 이번 CSS·JSX·E2E를 함께 복구하며 DB 작업은 필요 없다.

## 2026-10-27 — Human 행동 직전 관측 연결 감사 마감

- [1단계 감사 문서](docs/ai-ml/experiments/human-action-observation-link-audit.md)에 필드 생성/보존/clock/사용 경계, 일반·Hold·공격/외부 변화·spawn 네 trace와 재현용 pandas/Matplotlib 읽기 전용 예제를 정리했다. 별도 실험 구현 Python 파일·Notebook은 만들지 않았다.
- 기존 Full readiness를 재사용하고 legacy Train source line 118012~118034 및 local v3 tail 600행만 대조했다. 기록된 시도/간격은 부분 재사용 가능하지만 action별 출발 상태·성공·첫 대기·공격 관측·Hold 전후의 증거는 불충분하다. 연속 보드 anchor 불일치(51 cell, garbage 9→36), Hold 안의 같은 pieceIndex, 현재 입력 outcome의 비보존을 확인했다. 표본을 전체 게임 판정으로 확대하지 않았다.
- 공개 next 4개와 내부 저장 queue, 표시 row 16~39와 내부 40행을 구분했다. Human incomingGarbageLines=0은 공격 부재 label이 아니다. 후속 신규 수집 제안은 철회·삭제됐으며 현재는 기존 자료 전용 계획을 따른다. 기존 자료를 버리거나 전체 replay를 시작하지 않았다.
- Raw·manifest·Train/Validation·기존 readiness report checksum을 대조했다. Test JSONL·운영 DB·모델은 열지 않았다. 읽기 전용 예제 15개 입력/상대 시각/Hold assert와 표/그래프 생성, 문서 9개 링크 293개·앵커 24개·fence/공백 검사를 통과했다. 문서 작업이므로 전체 테스트는 생략했다. 코드/runtime/Notebook/데이터·학습·stage/commit 변경/실행 없이 기존 dirty와 ML 전체 gate 보류를 보존했다.

## 2026-10-27 — 상황 조건부 Human AI 구조·로드맵 재정의

- 사용자 지적에 따라 간격 예측 개선을 최종 목적과 구분하고 [AI 계획](docs/ai-ml/strategy/ai-plan.md)을 다시 작성했다. 상황에 따른 배치·행동·Hold·대기를 목표로 하며 대기 중 외부 변화의 취소/재판단을 포함한다. A 모듈 조합형과 B 통합 신경망형 비교는 유지하고 아직 최종 구조는 채택하지 않았다.
- B3 Full Validation 결과를 [기존 명세](ai-harness/ml-experiments/experiments/human-timing-history-baseline.md#사용자-full-결과와-계획-판단--2026-10-27)에 기록했다. B2/B3 macro CRPS 53.028/49.743ms(약 6.20% 개선), 26게임 개선/5악화다. SHA `601a55ac229c70c2ddf5ba6cf2dcb2e024597c543d284cfce2f72a0d25d6fd12`를 확인했으며 기존 report를 수정하거나 계산을 재실행하지 않았다. 상태·자체 실행의 성능 증거는 아니다.
- 기존 timing 자료를 보존하고 행동 직전 관측 가능성부터 확인하도록 dataset 계약과 현재 안내/harness 경로를 맞췄다. 첫 행동 대기·중간 입력 간격·사건 이후 반응, clock/관찰 시점, 종료/누락, Human 관측과 서버 상태를 구분한다. 데이터가 부족하면 필요한 수집만 별도 승인하며 0ms 과거 원인 조사는 재개하지 않는다.
- ECC intent-driven-development/mle-workflow의 목표·관측 가능한 완료 조건·입력 시점·비교/승격 분리를 적용했다. 새 framework·dependency·실험 코드 없이 기존 문서를 사용했다. 문서 링크·fence·공백을 검사하며 전체 테스트·학습·runtime·stage/commit은 실행하지 않는다. 사용자 Notebook 출력과 기존 ML gate 보류는 보존한다.

## 2026-10-27 — B2 Test 검토 마감·과거 간격 조건 탐색 준비

- 사용자 B2 Test 전체 33게임/9,859 pair의 game-macro CRPS 51.87ms와 지정 게임 민감도를 검토했다. Report SHA `9962f54478a3d0d557756401e4683164b291ce0b752f33798157de19ce3f5833`, fit 0·입력 무결성/집계 정합을 확인했다. B2를 timing 비교 기준으로 유지하고 기존 Test 평가를 마감했다.
- [후속 명세](ai-harness/ml-experiments/experiments/human-timing-history-baseline.md)와 Notebook·테스트에 같은 구간의 이전 간격 하나를 연결하는 B3를 구현했다. 기존 로딩·CRPS·원자적 출력 보호를 재사용하며 schema/분할/원본·사용자 Notebook은 수정하지 않았다. 다음 행동·Hold·신경망·runtime 통합은 포함하지 않는다.
- 새 검사 16개 통과, 실제 작은 Train 5게임/Validation 3게임 smoke 두 번 byte-identical(SHA `b5176a80…d5fea4e`), Test/raw open 금지·가상 headless 오류 0·그래프/표·기본 full skipped를 확인했다. Kernel 이름 오류는 설치된 python3 metadata로 수정해 해소했다.
- 필수 verify 793 pass·기존 1 skip·0 fail. ML Node 35/35·Python 215/220로 전체 gate는 보류다. 기존 source 형식 실패 4개와 B2 사용자 full 설정의 기존 report 덮어쓰기 방지 오류 1개를 보존했다. 새 full·기존 Test 재평가·stage/commit은 하지 않았다.

## 2026-10-27 — B2 테스트 파일 직접 실행 경로 보완

- [테스트](scripts/ml/tests/test_human_timing_b2_test_evaluation_notebook.py)를 직접 실행할 때만 저장소 루트를 import 검색 경로에 추가했다. 기존 fixture를 계속 재사용하며 Notebook·실험 계산·dataset은 변경하지 않았다.
- 직접 실행과 모듈 실행 모두 import 오류가 해소됐고 16/17 통과했다. 남은 source execution count/output 형식 실패는 사용자 실행 결과를 보존한 상태로 남겼다. 실제 Test 평가·재학습·stage/commit은 하지 않았다.
- 필수 verify 793 pass·기존 1 skip·0 fail, `git diff --check` 통과. ML 전체 suite는 반복하지 않았다.

## 2026-10-26 — 고정 B2 Test Notebook·가상 smoke 구현

- [Notebook](scripts/ml/notebooks/human_timing_b2_test_evaluation.ipynb)과 [테스트](scripts/ml/tests/test_human_timing_b2_test_evaluation_notebook.py)를 작성했다. 기존 계산/검증 정의 셀을 hash로 고정해 재사용하고 B2만 평가한다. 기본 모두 실행은 가상 smoke만 실행하며 실제 full은 별도 설정/실행/결과 섹션에서 사용자가 선택한다.
- 새 테스트 17개 통과, 가상 report 두 개의 bytes/SHA `588c8449c70c35213f812d54c89fd1882d502269345254e6f500a69159ba3c6d` 일치, headless 오류 0·그래프 2개·full skipped를 확인했다. 실제 `.jsonl`/frozen report open 금지 guard도 통과했다. 세 scope fit 0·동일 bundle, 입력 변경 시 게시 금지와 JSON 재로딩 표시 순서를 검사했다.
- 필수 verify 793 pass·기존 1 skip·0 fail, ML Node 35/35·Python 201/204다. 실패 3개는 기존 baseline/dataset/0ms source Notebook의 사용자 execution count/output 형식 검사이며 전체 gate는 아직 미통과다. 기존 파일·사용자 출력은 변경하지 않았다.
- 실제 Test 파일 열기·점수화·재학습·두 전체 AI 구조 실험·runtime·dependency·stage/commit은 수행하지 않았다. 실행 방법과 보류 조건은 [명세](ai-harness/ml-experiments/experiments/human-timing-b2-test-evaluation.md)에 기록했다.

## 2026-10-26 — Full Validation 결과와 고정 B2 Test 명세 준비

- 사용자 full Train 149게임/Validation 31게임 결과를 검토했다. B0/B1/B2 game-macro CRPS 75.150/54.270/53.028ms, B2의 28게임 개선/3게임 악화와 두 report bytes/SHA 일치를 확인했다. 원본 report SHA `3c631c003ad1b80ae3cad653b552a3c69869dd2309ea0f27cb92968aa41ba902`다.
- 다음 준비 요청으로 [B2 Test 평가 명세](ai-harness/ml-experiments/experiments/human-timing-b2-test-evaluation.md)에 후보 ID·bundle SHA·Test 기대 cohort와 같은 모델 전체/제외/단독 평가를 고정했다. Smoke는 가상 데이터만, full은 기본 비활성화하고 사용자 선택으로 실행하도록 계획했다.
- 이번에는 명세·계획·안내만 변경했다. 실제 Test는 읽거나 점수화하지 않았고 새 Notebook·테스트도 아직 작성하지 않았다. 재학습·원본/기존 Notebook 변경·source 형식 문제 정리·stage/commit은 하지 않았다. 기존 전체 ML gate 보류와 결과 무결성 확인을 구분한다.

## 2026-10-26 — 향후 Notebook smoke/full 섹션 분리 규칙

- 사용자 요청으로 [ML 계약](ai-harness/ml-experiments/constraints.md)·workflow·검증·실험 template에 smoke/full 설정·실행·결과 섹션 분리를 추가했다. 공통 계산을 재사용하며 full은 명시적으로 선택하고, 모두 실행으로 자동 시작하지 않는다. 명령어는 보조 실행 방법이다.
- 현재 Notebook과 사용자 실행 결과는 변경하지 않았다. 문서 검사만 수행하며 실험·학습·전체 테스트·stage/commit은 실행하지 않았다.

## 2026-10-26 — Human timing baseline Notebook·테스트 구현

- [Notebook](scripts/ml/notebooks/human_timing_baseline.ipynb) 안에 입력 검증·Train-only B0/B1/B2·정렬/누적합 CRPS·game macro/micro·action/game 진단·candidate bundle 포함 report와 pandas/Matplotlib을 작성했다. 테스트는 정의 셀을 직접 실행하며 별도 Python 분석 구현을 만들지 않았다.
- Synthetic 18개와 실제 5게임/3게임 smoke를 검증했다. 최종 report 두 개의 SHA `ae0ba059…49d2513`과 bytes 일치, Test 파일 open 금지 guard·headless error 0·그래프 2개를 확인했다. Quantile의 누적 오차와 kernel cwd에 따른 상대 output 경로를 재현·보완했고 B0 점질량 CDF도 선으로 표시했다.
- `bash scripts/verify.sh`는 793 pass·기존 1 skip·0 fail. `verify:ml`은 Node 35/35·Python 185/187로 기존 두 Notebook의 사용자 execution count/output 형식 검사 2개 실패다. 사용자 실행 결과를 지우지 않았고 전체 gate를 완료로 보고하지 않는다. Source 정리 방침 결정 후 마감해야 한다.
- 새 source output/count·기존 사용자 Notebook·입력 checksum을 보존했다. 전체 Train fit·full Validation·Test·새 수집·두 전체 AI 구조·runtime 통합·stage/commit은 수행하지 않았다. 실제 사용자 full 명령과 보류 조건은 [명세](ai-harness/ml-experiments/experiments/human-timing-baseline.md)에 기록했다.

## 2026-10-26 — Human AI 전체 구조 두 버전 비교 예정

- [AI 계획](docs/archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md#전체-ai-구조-비교-두-후보-검토)에 모듈 조합형 A와 통합 신경망형 B를 모두 실험 후보로 추가했다. 현재 timing baseline과 전체 구조 비교를 구분하고 공통 데이터·관측·실행 조건, Validation 선택·독립 Test·모방/안전성/체감 평가 순서를 명시했다.
- 상태/action/hold가 미검증인 timing-only 자료만으로 두 전체 AI를 학습할 수 있다고 주장하지 않는다. 최종 구조는 미채택이며 이번에는 문서만 변경했다. 구현·fit·평가·추가 수집·runtime·stage/commit은 하지 않았다.

## 2026-10-26 — 다음 timing baseline 실행 계획

- [AI 계획](docs/archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md#다음-작업-실행-계획-timing-baseline)에 Notebook 읽기 순서·새 파일 두 개·기존 정제 JSONL/검사 방식 재사용·smoke와 검증·사용자 full 인계를 정리했다. 수치 계약은 기존 baseline 명세에 유지하고 새로운 계획 파일이나 중복 실험 구현은 만들지 않았다.
- 구현/smoke, 사용자 full Validation, 결과 해석/후보 고정, 별도 승인 Test 민감도 확인을 분리했다. 같은 모델의 포함/제외 비교이며 Test로 후보를 선택하지 않는다. 기존 사용자 output과 전체 ML source-format gate의 한계도 명시했다.
- 이번에는 문서만 변경했다. 링크·fence·공백을 확인하며 구현·fit·평가·추가 수집·runtime·stage/commit은 시작하지 않는다.

## 2026-10-26 — 날짜·항목별 로컬 checkpoint

사용자 요청으로 실제 작업일과 항목을 나눠 저장했다. Commit 시각은 현재이며 아래 날짜는 `Work-Date`다.

| 작업일 | Commit | 항목 |
| --- | --- | --- |
| 2026-10-24 | `c2ec2c0` | Human 게임 품질 감사와 pandas/Matplotlib 시각화 |
| 2026-10-24 | `a18ced7` | 품질 정책·game split timing dataset 생성기 |
| 2026-10-25 | `14346e8` | 신뢰 proxy 주소와 세션 제한·운영 적용 안내 |
| 2026-10-25 | `c0ab57b` | authoritative 고정 집계와 공격/snapshot 공통 경계 |
| 2026-10-25 | `edf9b35` | client 기록 상한·오류 표시·재시작 상태·React HUD 정리 |
| 2026-10-25 | `09a7efe` | bounded placement log burst 제한 |
| 2026-10-25 | `b0ed883` | 저장소 감사 결과·별도 사용성 계획·트러블슈팅 |
| 2026-10-26 | `e1d308e` | 0ms 진단과 마지막 runtime 묶음 소비 재현 |
| 2026-10-26 | `6f2b3ea` | train-only timing baseline 비교 명세 |

- 현재 상태·공통 안내·이력은 위 기능/실험과 분리한 docs checkpoint에 모은다. 새로운 구현·fit·Test 평가를 시작한 것이 아니다.
- 커밋 전 필수 verify **793 pass·기존 1 skip·0 fail**, Node ML **35/35**, output-free 임시 source snapshot의 Python 전체 **169/169**를 확인했다. 첫 sandbox의 localhost EPERM은 동일 verify의 권한 허용 재실행에서 통과했다. 브라우저/DB·운영 검증과 긴 full 실험은 반복하지 않았다.
- 실행 output/count만 제거한 source Notebook 두 개를 Git에 넣었고 사용자 작업 파일은 byte 그대로 보존했다. 작업 파일의 source-format 검사 실패가 해결됐다고 주장하지 않는다. 원본·dataset·model·ignored report는 제외했으며 push·merge·배포는 수행하지 않았다.

## 2026-10-26 — Human timing baseline 다음 단계 준비

- [실험 명세](ai-harness/ml-experiments/experiments/human-timing-baseline.md)에 고정 v1 입력·세 baseline·Train-only fit·Validation game-macro CRPS·pandas/Matplotlib 표시·synthetic/smoke 검증과 중단 기준을 정했다. Notebook과 중복 Python 구현은 작성하지 않았다.
- 0ms 집중 게임은 기존 Test에 유지하고, 후보 고정 후 같은 모델의 전체/제외/단독 평가로 영향을 비교한다. Test 결과로 후보를 선택하거나 좋은 subset만 대표 결과로 제시하지 않는다. 현재는 문서 준비이며 구현·fit·smoke/full·runtime 변경·stage/commit은 하지 않았다.
- 현재 AI 계획·ML 안내·코드 안내·PLAN에 다음 gate를 연결했다. 검증은 문서 링크·fence·공백에 한정하며 실행 코드가 바뀌지 않아 전체 suite는 반복하지 않는다.

## 2026-10-26 — 마지막 0ms 재현 종료와 AI dataset 준비 복귀

- 사용자 요청의 마지막 재현으로 실제 client runtime을 수동 clock에서 검사하는 Node test 4개를 추가했다. enqueue 시각과 소비 시각을 분리하고 같은 tick의 4개 입력→동일 ms/sequence 1~4, 분리 tick→80ms 간격, keydown 1회→입력 1개와 listener cleanup을 확인했다. 별도 runner·dependency·runtime 수정은 없다.
- 기록 메커니즘은 재현했지만 과거 4개 입력의 발생 원천은 확인하지 못했다. 사용자 지시에 따라 추가 원인 조사를 종료하고 고정된 timing-only v1 준비 마감으로 복귀했다. 기존 source·dataset 파일 SHA/bytes/count·표본/분할 무결성을 다시 확인했고 원본·test·0ms label을 삭제/재분할/보정하지 않았다.
- 213게임·9,283구간·61,190 pair와 manifest `c203a1db…712fc88`을 보존한다. 다음 gate는 train-only baseline 명세다. 모델 fit·재추출·추가 수집·운영/브라우저 재현·stage/commit은 하지 않았다. 상세는 [마감 기록](ai-harness/runs/human-timing-zero-ms-reproduction-2026-10-26.md)을 따른다.
- 검증: 재현 4/4, 필수 verify 793 pass·기존 1 skip·0 fail, 문서 상대 링크 129개·fence·diff 검사 통과. Python 코드/Notebook은 바꾸지 않아 verify:ml·ML full을 반복하지 않았다.

## 2026-10-26 — Human timing 0ms 진단 코드만 작성

- 사용자 요청에 따라 진단 Notebook과 synthetic 테스트를 작성하고 수동 실행 방법을 추가했다. 기존 parser·identity·구간 검사를 재사용하며 별도 분석 Python CLI는 만들지 않았다. 대상 게임의 전체 Human 입력·hold 구간과 채택 dataset pair를 구분해 pandas 표와 Matplotlib 그래프를 제공한다.
- Manifest·원본·dataset SHA 대조, 상대 시각·인접 delta·sequence/tick·연속 0ms·반복 필드 진단을 작성했다. 같은 mode/difficulty의 Train 최대 3게임을 gameId 순으로 선택하며 데이터·split·정제 정책·모델·runtime을 변경하지 않는다. 기록 패턴만으로 실제 키 입력·runtime batch 원인을 확정하지 않는다.
- **실행하지 말라는 사용자 지시를 우선**했다. 진단·예제·단위 테스트·smoke/full·verify를 실행하지 않았으며 코드 작성/정적 점검 상태일 뿐 실행 검증 완료가 아니다. 기존 사용자 output과 모든 dirty 변경을 보존했고 stage/commit도 하지 않았다.

## 2026-10-25 — 디자인·게임 타격감 트러블슈팅 정리

- [트러블슈팅 문서](docs/quality/troubleshooting.md)에 이 대화의 디자인·타격감 피드백과 조치, Chrome 프레임·입력 trace 및 싱글 반복 재시작 heap snapshot의 수치 결과와 해석 한계를 정리했다. 상세 분석은 [프레임 trace](docs/design/performance-trace-2026-10-13.md)와 [입력·메모리 측정](docs/design/input-memory-measurement-2026-10-14.md)을 참조한다.
- 문서만 변경했다. 링크와 문서 형식, `git diff --check`를 확인했으며 실행 코드나 테스트는 바꾸지 않았다.

## 2026-10-25 — 저장소 audit A01~A09 로컬 구현·검증

- 사용자 실행 요청에 따라 [감사 패치](docs/maintenance/repository-audit-patch-plan.md#6-로컬-실행-결과-2026-10-25)를 순서대로 적용했다. 명시한 proxy peer만 신뢰하고 Caddy가 X-Real-IP를 덮어쓰게 했다. Compose는 edge `172.30.0.0/29`·Caddy `.2`·app `.3`으로 고정하며 기존 CD의 단일 proxy 행 503 치환을 유지했다. 운영 설정은 적용하지 않았다.
- 같은 runtime init의 combo/B2B를 초기화하고 authoritative input·입력 직전 lock 만료·gravity 고정에서 expected count를 집계했다. receipt는 저장 인증만 맡고 AI target과 중복 집계하지 않는다. 기존 원본·DB event를 소급 수정하지 않는다.
- placement quota를 60건/10초로 늘리고 실제 전송 여부·저장 실패를 수집 오류 횟수와 진단 이유로 보고한다. 입력 기록은 piece 단위 1,024건/128 KiB, 미확정 placement 128개·settled key 256개로 제한했다. 초과한 전체 로그는 저장하지 않으며 게임은 계속한다. 자동 retry·dual write·schema 변경은 없다.
- 전체 placement history/getter·legacy DOM UI/preview와 관련 옵션을 삭제했다. 테스트는 recorder와 React display snapshot을 검사한다. 공격 반영·public snapshot 조립은 기존 matchService에서 공유하고, 수집 문맥 없는 비교 AI 분석을 생략하며 React PiecePreview를 공유했다. source는 +202/-561, 순감소 359줄이다. 패키지·lockfile은 변경하지 않았다.
- 필수 verify **789 pass·기존 조건부 1 skip·0 fail**, 관련 production Chromium **30/30**, 정식 `npm run test:db`의 임시 PostgreSQL **9/9**를 통과했다. 최초 직접 DB script 실행은 npm 실행 문맥 누락으로 실패했으며 정식 명령으로 해소했다. 실제 pinned Caddy의 위조 header 덮어쓰기·고정 peer·503 설정과 Compose config도 통과했다.
- HEAD source의 임시 추출본과 hold·실패 이동·보정·줄 삭제 v3 로그 3개 bytes가 동일하다(SHA `12e925d3…8c31b`). 별도 5,000 placement에서 완료 input 기록 0·sequence=5,000, GC 후 heap 약 11.40~11.42 MB를 확인했다. 운영 부하·수용량 시험은 아니다.
- 추가 ML 검증은 Node 35/35·Python 162/163이다. 기존 사용자 timing Notebook의 실행 count/output 때문에 source 형식 검사 1개가 실패했다. 해당 실행본·원본·report·다른 dirty 변경은 보존했으며 추가 ML 전체 통과로 보고하지 않는다. [runbook](docs/operations/deployment/postgres-production-runbook.md#audit-a01-proxy-접속-주소-적용과-복구-2026-10-25)에 maintenance 적용·복구 조건을 기록했다. 제품 계획·패키지 대체·새 수집/full 학습·stage/commit/push/배포는 실행하지 않았다.

## 2026-10-25 — 저장소 감사와 제품 사용성의 별도 패치 계획

- 사용자 요청으로 앞선 조사 두 건을 [저장소 감사 9개 패치](docs/maintenance/repository-audit-patch-plan.md)와 [제품 사용성 6개 패치](docs/design/product-usability-patch-plan.md)로 나누었다. 이후 패키지·표준 라이브러리 대체 조사와 과거 cleanup의 Optional CLI 교체는 범위에서 제외했다.
- 현재 `08e8c5a` 위 코드·caller·테스트·운영 설정을 다시 확인해 원 감사 번호와 패치 ID, 선행 조건, 완료 기준·회귀 검증·rollback을 연결했다. 제품 검토의 라벨 위치·재경기 가능 여부·버튼 7개·운영 도메인과 미검증 성능 표현을 보정했다.
- 기존 화면 배치 계획·Human 입력 시각/실패 시도/hold 계약과 원본·과거 report를 보존한다. PLAN에는 새 문서 링크와 계획 상태만 추가했다. 기존 사용자 dirty 파일은 보존했으며 runtime·테스트·빌드·패키지·운영 DB는 변경하지 않았다.
- 변경 문서의 상대 링크 74개·경로·code fence·공백과 `git diff --check`를 통과했다. 기능 구현·전체 suite·브라우저/실기기·운영 접속·full 생성/학습·stage/commit/push/배포는 수행하지 않았다.

## 2026-10-24 — 승인된 Human timing-only dataset 생성기

- 사용자 승인으로 213게임 사용·22게임 격리·11게임 Human 없음 제외를 `quality-policy-v1`에 기록했다. 품질 full 246게임의 집계·SHA·실행 증거와 당시 provisional report는 그대로 보존한다. 승자만 고르거나 조기 포기 의심을 사실로 확정하지 않는다.
- 별도 timing Notebook에 기존 parser 재사용, hold/시간/metadata 구간 gate, 인접 sequence·tick·piece pair 검사, game 단위 70/15/나머지 SHA-256 split, 한 행씩 JSONL 기록·파일별 SHA/manifest·기존 출력 보호와 pandas/Matplotlib 진단을 구현했다. feature는 이전 action, label은 기록된 처리 시도 간격이며 다음 action·lineage는 진단 전용이다.
- Synthetic 검사 13개와 실제 5게임 smoke를 수행했다. Human 210구간 중 hold 26/timing limited 3을 분리하고 181구간에서 1,223 pair를 만들었다. train/validation/test 847/138/238 pair, game 누수 0이다. 검증·결정성은 [실행 기록](ai-harness/runs/human-timing-dataset-implement-smoke-2026-10-24.md)을 따른다.
- 기존 dirty 파일은 보존했다. Full 생성·모델 fit·현재 v3/40행 전이·수집/runtime·운영 DB·stage/commit은 실행하지 않는다.

## 2026-10-24 — Human 감사 Notebook pandas·Matplotlib 시각화

- 현재 Human 적합성·게임 품질 감사의 JSON 중심 출력을 pandas 표·Matplotlib 그래프로 보완했다. 게임과 Human player의 분모, smoke/full, 누락된 duration과 중복 사유, 미검증 입력 성공·hold를 구분한다. 기존 full report만 불러 표시하는 방법을 안내해 원본 전체 재검사 없이 결과를 읽을 수 있게 했다.
- ML 환경에 `matplotlib-base=3.10.8`을 추가하고 Notebook의 실제 표시 셀을 기존 synthetic 입력으로 검사한다. 감사 함수·정제 정책·기존 full report/실행본·원본·과거 placement 실험은 변경하지 않는다. 학습·full 감사 재실행·stage/commit은 수행하지 않는다.
- 두 ignored 시각화 실행본·PNG를 기존 full report로 생성해 error 0·렌더링을 확인했다. 두 full report SHA와 readiness smoke SHA `257b4371…6ec26`은 불변이다. 관련 테스트 35개, verify:ml Node 35/Python 150, 필수 verify 781 pass·기존 1 skip이 통과했다. 최초 HTTP 테스트의 localhost sandbox 제한은 허용 환경 재실행으로 해소했다. 기존 Python·NumPy·pandas·SciPy·sklearn 버전은 유지했다.

## 2026-10-24 — 남은 배포·계획 변경 로컬 checkpoint

- 사용자 요청으로 기존 Actions CD 수정과 복구 테스트, 5단계 운영 배포 기록·집계 증거, UI 배치 개선 계획과 `data/*` 제외 규칙을 함께 커밋한다. 기존 데이터 감사 checkpoint와 사용자 변경은 보존한다.
- 현재 HEAD 기준 `bash scripts/verify.sh`는 **781 pass·기존 조건부 1 skip·0 fail**이다. workflow YAML/Bash 구문, 집계 JSON, 배치 계획 링크와 diff 검사가 통과했다. 원격 push·Actions 실행·운영 재배포·UI 구현은 수행하지 않는다.

## 2026-10-24 — Human 행동 데이터 질문·결정 기록

- `QnA.md`에 유효성 검사와 정제·학습의 구분, 기존 JSONL 재추출 필요 여부, 정상 참여 기준, runtime 입력 시각의 의미, Notebook·테스트·실행본 역할을 정리했다. 사용자 목적은 좋은 배치/승자 복제가 아니라 Human 조작 간격·리듬·행동·hold 모방이다.
- 이 문서 기록만 별도 checkpoint 대상으로 삼는다. 기존 미커밋 구현·ML 경로 이동·배포·UI 계획 변경은 포함하지 않으며 실제 정제·추출·학습·백업 삭제·runtime 변경도 수행하지 않는다. 문서 경로·fence·공백을 검증하고 전체 테스트는 반복하지 않는다.

## 2026-10-24 — 게임·멀티 로비 배치 개선 조사·계획

- 사용자 요청에 따라 Ponytail full을 적용한 [배치 개선 계획](docs/design/buffer-layout-plan.md)을 작성했다. 게임·로비 CSS/JSX와 runtime 표시 경계, 멀티 성과·공격 연출 caller, 기존 E2E·fixture·Vite/Playwright 설정을 조사했다.
- Node 24.18.0·로컬 Vite source·설치된 Chromium에서 싱글·로비·PVE 선택·멀티 화면을 1600×900·1280×720·1100×800·390×844로 측정했다. 임시 backend/JSONL만 사용했다. 낮은 화면의 보드 하단 넘침과 모바일 채팅 우선 배치를 확인하고 구현 후 수락 기준에 연결했다.
- 색상·NEXT 4개·기존 좌우 위치·40행 판정은 보존하고 CSS 중심 수정, 싱글 native 조작법 접기, 로비 두 영역의 DOM 순서 변경으로 범위를 좁혔다. 시안의 새 슬롯·채팅 탭·설정 메뉴는 제외한다. 기존 연출 안전 간격을 확보할 수 있을 때 멀티 JS는 수정하지 않는다.
- 이번 변경은 계획·현재 상태·이력 문서뿐이다. 공백·문서 경로·링크·code fence를 검사하며 runtime/전체 테스트는 반복하지 않는다. 다크 배치·실기기·확대·완주 회귀는 구현 검증에 남긴다. 기존 사용자 변경을 보존하고 구현·commit·push·배포는 수행하지 않는다.



## 2026-10-24 — AI 문서·실험 읽기 순서와 Human 조작 AI 설계 정리

### Human 게임 품질 감사 코드·smoke

- Notebook에 10단계 설명·worked example·게임별 분류/사유·분포 표를 구현하고 새 계약 테스트 17개를 추가했다. 기존 readiness parser/identity/경로 보호를 정의 셀에서 재사용하며 내부 metadata index 한 필드만 확장했다. 새 parser `.py`나 학습기를 중복 작성하지 않았다.
- source 전체 metadata 후 Human 첫 3게임+Human 없는 첫 게임의 4게임 smoke를 검사했다. Human 139구간, include_candidate 3 / exclude_candidate 1 / review 0이며 27.93초 정상 패배는 길이만으로 버리지 않았다. AI-only 미완결은 종료를 추정하지 않고 분리했다. 후보 30초/600초/5조각/60초는 provisional이며 학습 승인 flag는 false다.
- 최종 run1/run2 report SHA `60a4f494…882a5`·bytes 일치와 executed error 0, 기존 readiness smoke SHA `257b4371…6ec26` 유지·원본 불변을 확인했다. verify:ml Node 35/Python 148, 필수 verify Node 781 pass·기존 1 skip·0 fail이다. [명세](ai-harness/ml-experiments/experiments/human-game-quality-audit.md)에 full 명령, [run record](ai-harness/runs/human-game-quality-audit-implement-smoke-2026-10-24.md)에 환경·검증·한계를 기록했다.
- 새 full·정제 dataset 생성·모델 학습·runtime/수집·package 변경·stage/commit은 하지 않았다. 사용자 full과 후보 정책 검토에서 멈춘다.

### 데이터 감사·ML 경로 이동 로컬 checkpoint

- 사용자 승인으로 기존 테스트·fixture 이동과 참조 수정을 먼저, Human 데이터 감사 Notebook·테스트·계약·하네스·분석 기록을 다음 로컬 커밋으로 나눈다. AI 문서의 역사 목차와 이전 계획 보존도 포함한다. 배포 workflow·운영/UI 기록·사용자 ignore 변경은 제외한다.
- 최종 verify:ml Node 35/Python 131, 필수 verify Node 781 pass·기존 1 skip·0 fail, 문서/공백 검사를 확인했다. 원본·executed Notebook·full report·이전 bytecode cache는 ignored 로컬 보관을 유지한다. Full 감사와 모델 학습을 혼동하지 않으며 실제 학습 dataset 생성·품질 cutoff 확정·재학습·push/merge는 하지 않는다.

### 행동 모방 목적의 게임 품질 gate 명시

- 사용자 요구에 따라 승자/좋은 배치 선정과 행동 모방용 품질을 분리했다. PVE Human과 PVP 양쪽 Human의 정상 참여를 대상으로 하며 승패로 후보를 고르지 않는다. 조기 포기 의심 하드드롭 연속·확정 포기·최대 시간 초과·AI 단독 진행 의심·길이 판정 불가를 별도 사유로 둔다.
- 게임 품질 gate→과제별 구간 검사의 두 단계로 정리했다. 확정 이상 게임은 제외, 의심/미확정 게임은 첫 dataset에서 격리하되 원본은 보존한다. 빠른 Hard 패배나 높은 하드드롭 비율만으로 포기를 확정하지 않고 mode·난이도·승패별 제외 편향을 보고하도록 했다.
- 시간·연속 조각 수의 수치 경계는 원본 분포/사례로 학습 전에 고정하며 아직 채택하지 않았다. 과거 10분 검토선도 자동 적용하지 않는다. 기존 full 감사와 9,485 후보는 새 gate 적용 전 기록으로 유지하고 정제 후 수치로 표시하지 않는다.
- 계약·계획·명세의 후속 gate와 이력만 갱신했다. 실제 정제·full 재실행·dataset 생성·학습·runtime/수집 변경·원본 삭제·stage/commit은 수행하지 않았다. 문서 검증을 적용하며 전체 suite는 반복하지 않는다.

### InputSequence 시간 생성 경로·timing-only 범위

- keydown→queue→piece 검사→Date.now 기록→action 실행→성공 local action 전송→placement commit 확인→canonical 저장의 실제 흐름을 조사했다. 기록 시각은 브라우저 처리 시도 시각이며 서버 수신·입력 성공·반응시간과 구분한다. DB occurred_at/ingested_at으로 개별 입력 시각을 대체하지 않는다.
- tetris의 Git 이력 43개 중 기록 함수가 있는 38개 버전의 본문·실행 전 호출 순서를 확인했다. Node 24 synthetic clock 재현에서 enqueue/소비 시각 구분·실패 이동 기록·첫/둘째 hold 결과 true/false와 동일 시각 기록·stale piece 제외를 검증했다. 현재 코드 검증을 경기별 과거 build 증명으로 확대하지 않았다.
- [Human dataset 계약](docs/ai-ml/contracts/human-action-dataset.md)에 조사 근거·코드 읽기 명령·timing-only 후보 9,485구간과 label/feature/분할/제외 경계를 정리했다. 별도 dataset 명세를 다음 gate로 두며 상태 조건부 행동·hold는 보류한다. 기존 full report와 reason은 그대로 유지했다.
- 문서만 변경했다. full 재실행·학습·dataset 생성·runtime/수집 변경·원본/백업 삭제·stage/commit은 하지 않았다. 문서 링크·fence·공백과 원본/report 불변성을 확인하고 전체 suite는 반복하지 않는다.

### Human 조작 데이터 full 감사 analyze-result

- 사용자 실행 결과를 재실행하지 않고 검증했다. Report `27f2a5dc…41b4a`의 full/eligibility flags, 원본 SHA/bytes, 구간별 readiness·hold 재집계와 count 불변식, executed/source Notebook cell 내용 일치·error 0을 확인했다. Human 235게임·10,816구간·88,845입력이며 전체 원본의 heuristic placement 110,803건은 상세 행동 분석에서 제외했다.
- 기록 간격 usable 10,645 / limited 171과 상태 조건부 행동·hold의 전체 unverified를 구분했다. 입력 간격 median 158ms/p95 351ms는 기록 시각 차이일 뿐 반응시간·물리 입력 시간의 증거가 아니다. Hold 1,173시도 모두 성공 미확인, piece gap 109구간이며 원인·성공·상태를 보간하지 않았다.
- 명세·현재 계획·문서 진입점과 [분석 기록](ai-harness/runs/human-action-data-readiness-analyze-result-2026-10-24.md)을 갱신했다. 다음 질문은 기존 timestamp의 생성 의미다. legacy 20행 원본 결과를 v3/40행이나 학습 준비 완료로 승격하지 않았다.
- 문서 변경만 수행했다. 링크·code fence·공백과 `git diff --check`를 검사하며 runtime/ML 전체 suite는 반복하지 않는다. full 재실행·dataset 생성·모델 학습·수집 변경·원본/백업 삭제·stage/commit은 수행하지 않았다.

### ML Notebook·Python 테스트 경로 통합

- 루트 `python_tests/`의 14개 검사 파일과 공통 JSON fixture를 `scripts/ml/tests/`로 이동했다. Notebook은 `scripts/ml/notebooks/`, 최종 학습·추론·요약 CLI는 기존 `scripts/ml/*.py`에 유지하고 [역할별 안내](scripts/ml/README.md)를 추가했다. 제목·코드 문자열 검사도 삭제하지 않았다.
- `verify-ml.sh`의 unittest discovery, Node offline scorer의 공유 fixture, Python 테스트의 root/path, 요약기와 기존 Notebook 3개의 repository root 탐색을 갱신했다. 실행 문서의 명령은 새 경로로 연결하고 과거 run record의 실제 명령은 이전 경로라는 안내와 함께 보존했다. `.dockerignore`의 사라진 루트 항목은 제거했으며 기존 `scripts/*` 규칙으로 ML 코드의 build context 제외는 유지된다.
- 이동한 tracked 검사 13개는 root/fixture 경로 변경만, 공통 fixture는 byte-identical임을 확인했다. 기존 Notebook 3개는 root marker만 변경했다. root 탐색 8개 확인, verify:ml Node 35/Python 131, 필수 verify Node 781 pass·기존 조건부 1 skip·0 fail, `git diff --check`를 통과했다.
- 사용자가 저장한 Human Notebook 실행본은 `data/ml-experiments/human-action-data-readiness/executed-before-layout-20261024.ipynb`에 byte-identical하게 보존했다(SHA `937db4efa98f96246b80e9682ed1866d76506c517e5aadd2e58eb417d91aba37`). source는 코드·metadata를 유지하고 execution count/output만 비웠다. 이전 위치의 bytecode cache도 새 tests 경로의 ignored `__pycache__/previous-location/`에 보존했다.
- 데이터·모델·실험 계산·runtime 변경, full 감사·재학습·브라우저/DB 검증·stage/commit은 하지 않았다. 기존 사용자 변경은 보존했다. 과거 테스트 명령을 다시 실행할 때는 `python_tests.<module>` 대신 `scripts.ml.tests.<module>`을 사용한다.

### 1차 데이터 적합성 실험 implement-smoke

- `human_action_data_readiness.ipynb`에 단계별 설명·worked example·streaming DB/app 파서·identity 충돌 격리·시간/순번/hold 검사·과제별 readiness·결정적 report와 원본/출력 보호를 구현했다. 정의 셀을 직접 실행하는 synthetic/Notebook 회귀 16개를 추가했다.
- 원본 122,095행 전체 metadata와 선택한 4게임의 Human 184구간을 분리했다. 입력 1,514건·hold 시도 21건, 기록 간격 usable 182/limited 2이며 상태 조건부 next action과 hold는 각각 184구간 모두 unverified다. 원본 SHA `eb64f867…092344` 불변, 두 smoke report SHA `257b4371…6ec26`과 bytes 일치를 확인했다.
- 실제 DB identity-v1 형식·conda python3 kernel을 반영했다. Jupyter/HTTP의 sandbox localhost 제한은 허용된 실행에서 검증했다. verify:ml Node 35/Python 131, 필수 verify Node 781 pass·기존 1 skip·0 fail이다. 기록·full 명령은 [명세](ai-harness/ml-experiments/experiments/human-action-data-readiness.md)와 [run record](ai-harness/runs/human-action-data-readiness-implement-smoke-2026-10-24.md)를 따른다.
- 기존 사용자 변경을 보존했다. Full 실제 데이터 상세 감사·dataset 생성·학습·엔진 replay·운영 DB·runtime·수집 정책·stage/commit/push는 수행하지 않았다.

### 첫 실험 명세 실행 계약 구체화

- `human-action-data-readiness`를 다음 구현에 사용할 수 있도록 source 형식·환경변수·허용 변경·Notebook 순서·최대 4게임 smoke·full 범위·synthetic 사례·과제별 readiness와 집계 불변식을 정의했다. 원본 파일 간 병합·fit·engine replay는 수행 범위에 넣지 않았다.
- Hold 시도와 성공·직전 문맥을 구분하고, 최종 hold/queue에서 과거를 추정하지 않도록 했다. Full 데이터 감사의 `dataDecisionEligible`과 모델 채택용 `policyDecisionEligible`을 분리했다.
- 명세·현재 계획·이력만 변경했다. 세 문서의 상대 링크 45개·code fence·필수 절과 `git diff --check`를 확인했다. Notebook/코드 구현이나 full 실행은 수행하지 않았다. 새 명세를 직접 읽는 계약 테스트는 아직 없으므로 문서 변경에서 runtime/ML 전체 suite는 반복하지 않았다.

- `docs/archive/ai-ml/README.md`에 dataset→parity→LOGO→collision→cell equivalence→pair weight→temporal→75/125게임 fit→추론·PVE→gameplay 평가→규칙 전환의 읽기 순서를 정리했다. 각 실험의 질문·결론·후속 이유와 설명·Notebook·명세·실행 증거 링크를 연결했다.
- 이전 `ai-plan.md` 전체를 `docs/archive/ai-ml/plans/placement-v4-roadmap.md`에 역사본으로 보존했다. 이전 수치·명령·보류 제안을 유지하고 현재 계획은 조작 간격·순서·hold·독립 평가·사이트 opt-in 적용 순서로 다시 작성했다. 완료 실험과 아직 실행하지 않은 V4 재학습 제안·대화 배경을 구분했다.
- 공통 하네스에서 V4 전용 feature 금지·exporter 전제를 분리했다. 새 행동 dataset은 예측 시점까지의 이력을 사용할 수 있지만 미래 입력·최종 hold/queue·미확정 생존 결과를 입력으로 승격하지 않는다. hold 경계·수집 누락·시간 의미·ruleset 호환과 첫 적합성 조사 명세를 작성했다.
- 문서·하네스만 변경했다. 과거 Notebook·테스트·result JSON·모델·raw bytes·runtime은 이동하거나 수정하지 않았고 학습·운영 수집/배포·Git stage/commit은 수행하지 않았다. 문서를 직접 읽는 네 Python 모듈의 계약 테스트 **38/38**이 통과했다. 상대 링크·fence·공백과 역사본 본문 보존을 확인했고 전체 runtime suite는 문서 변경 범위여서 생략했다.

# 2025년 10월 20일

---

## 한눈에 비교

| 구분           | 이전(DOM 기반)                         | 지금(배열 기반)                          | 왜 좋은가                              |
| -------------- | ------------------------------------ | -------------------------------------- | ------------------------------------ |
| 데이터의 주인  | DOM 셀에 붙은 클래스( .moving, .seized )가 곧 데이터 | boardState[y][x] 2차원 배열이 데이터    | 빠르고 단순, 테스트/멀티/AI에 유리     |
| 충돌/배치 판정 | 셀 DOM을 찾아가 “비었는지” 확인        | checkEmpty()/canPlace()로 배열 값 확인   | 브라우저 의존 ↓, 성능 ↑                |
| 라인 클리어    | DOM 줄을 보고 꽉 찼는지 판단           | boardState[row].every(...)로 판단, splice/unshift | 로직이 명확하고 버그 적음              |
| 렌더링 역할    | 로직+화면이 섞여 있음                  | renderBoard()가 배열 → 화면만 반영       | 엔진/뷰 분리로 가독성 ↑                |
| 상태 저장 위치 | 화면(DOM)에 흩어져 있음                 | 하나의 소스(boardState)로 일원화          | 직렬화/네트워크/AI 처리 쉬움            |
| 확장성         | 멀티/AI/테스트가 어려움                 | 결정성(같은 입력=같은 결과) 확보 쉬움     | 리플레이/멀티/AI에 최적                 |

---

## 코드에서 달라진 핵심 포인트

### 1) “보드 = 배열” 도입

```js
let boardState // 2차원 배열
function createEmptyBoard(){
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null))
}
```

- 예전엔 “어떤 셀이 비었나?”를 DOM에서 찾았지만  
→ 지금은 boardState[y][x]가 진실이야.

### 2) 고정(착지) 로직이 배열을 채움

```js
function seizeBlock(){
  BLOCKS[pieceType][rotation].forEach(([dx, dy]) => {
    boardState[row + dy][col + dx] = pieceType
  })
  renderBoard()
  checkMatch()
}
```

- 예전: .moving → .seized 같은 클래스 토글이 곧 상태  
- 지금: 배열에 기입 → 그걸 화면에 그려줌(render)

### 3) 라인 클리어가 “배열 기준”

```js
function checkMatch(){
  for (let r = boardState.length - 1; r >= 0; r--) {
    const full = boardState[r].every(cell => cell !== null)
    if (full) {
      boardState.splice(r, 1)
      boardState.unshift(Array(COLS).fill(null))
      clearedLines++
    }
  }
}
```

- 예전: DOM 줄을 훑으며 꽉 찼나 확인  
- 지금: 배열 한 줄이 전부 null이 아닌지만 보면 끝 → 명확하고 빠름

### 4) 화면은 “결과만” 그린다

```js
function renderBoard(){
  // 1) boardState에 맞춰 .seized 칠하기
  // 2) activePiece 기준으로 .moving 칠하기
}
```

- 예전: 렌더링 중에 판정도 같이 하곤 함(섞임)  
- 지금: 판정(엔진) ↔ 렌더(뷰) 역할이 깔끔히 나뉨

### 5) 판정 함수가 배열만 본다

```js
function checkEmpty(row, col){
  if (col<0 || col>=COLS || row<0 || row>=ROWS) return false
  return boardState[row][col] === null
}

function canPlace({ pieceType, rotation, row, col }){
  return BLOCKS[pieceType][rotation].every(([dx, dy]) =>
    checkEmpty(row + dy, col + dx)
  )
}
```

- 예전: DOM 트리를 타고 셀을 찾아가 비었는지 체크  
- 지금: 배열 값만 검사 → 테스트/해석이 쉬움

---

## 왜 학습/확장에 유리한가 (체감 포인트)

- 테스트 쉬움: 브라우저 없이도 boardState만 주고 함수 테스트 가능  
- 성능/안정성: DOM 접근(느림) 대신 배열 접근(빠름) → 프레임 드랍 줄어듦  
- 결정성: 같은 입력이면 결과가 항상 같음 → 멀티/AI/리플레이 가능  
- 가독성: “데이터는 여기, 렌더는 저기”가 명확 → 디버깅 쉬움

---

## 스스로 점검해보는 체크리스트

- 콘솔에서 boardState 찍었을 때, 고정 블록이 제대로 기록되나?  
- 줄을 채우면 boardState가 splice/unshift로 정확히 변하나?  
- renderBoard()가 boardState만 보고 화면을 그리나? (DOM에서 상태를 읽지 않는가)  
- canPlace가 DOM 대신 boardState만 이용하나?

---

## 이전 DOM 직접 조작 버전과 지금 배열 기반 버전의 핵심 차이는 다음과 같아요.

- **보드 상태 저장 방식:**  
  과거에는 `.playground > ul`의 각 `<li>`에 클래스(`.moving`, `.seized`)를 붙여 놓고 DOM 자체가 곧 상태였어요. 지금은 `boardState[row][col]` 배열에 고정 블록 타입을 기록하고, 렌더링 시점에만 해당 값을 DOM 셀(`boardCells[row][col]`)에 반영합니다.

- **충돌/이동 판정:**  
  예전에는 원하는 좌표의 DOM 노드를 찾아 `classList.contains("seized")`로 막혀 있는지 확인했죠. 현재는 배열 값이 `null`인지로 바로 판단하고, `row < 0`도 허용해 스폰·회전 시 일부가 화면 밖에 걸쳐도 됩니다(`checkEmpty`).

- **라인 클리어 처리:**  
  기존에는 꽉 찬 `<li>`를 제거하고 맨 위에 새 `<li>`를 prepend하는 식이었는데, 지금은 배열에서 해당 행을 `splice`/`unshift`로 교체하고 한 번에 `renderBoard()`로 DOM을 갱신합니다.

- **렌더링 분리:**  
  이전 로직은 이동/회전 함수가 곧 DOM 조작이었고, 클래스 정리도 같은 곳에서 했습니다. 이제는 `renderBlocks`가 위치 검증만 하고, 확정된 상태는 `renderBoard`가 DOM과 싱크를 맞춰요. 이는 테스트나 추후 네트워크 전송 시 배열만 다루면 되도록 로직과 표현을 분리한 겁니다.

- **초기 스폰 위치:**  
  과거에는 `(row=0, col=3)`에서 시작해서 화면 밖을 허용하지 않았지만, 현재는 `SPAWN_ROW = -1`로 설정돼 있어 테트리스처럼 윗부분이 잠시 숨겨진 상태로 등장합니다.

요약하면, 이전 코드는 DOM을 상태 저장소로 삼고 즉시 조작하는 구조였고, 현재 코드는 배열이 게임 로직의 단일 진실 원천(Single Source of Truth)이 되며 DOM은 렌더링 용도로만 쓰입니다.

---

## State Initialization

- `createEmptyBoard()`는 20×10 배열을 `null`로 채워 반환하여 로직이 오직 JavaScript 데이터에서만 작동하도록 합니다 (`src/js/tetris.js` (lines 48-50)).  
  이전 버전은 `prependNewLine()`으로 `<li>`를 만들어 DOM 클래스 자체에 상태를 저장했습니다.

- `buildBoard()`는 한 번만 전체 DOM 셀을 만들어 `boardCells[row][col]`에 캐시합니다 (`src/js/tetris.js` (lines 55-74)).  
  과거에는 매 스폰/라인 클리어마다 DOM 노드를 추가·삭제했죠.

---

## Active Piece & Spawn

- `activePiece`와 `pendingPiece`는 배열 좌표를 기준으로 동작하며 스폰 시 `row = -1`을 활용해 화면 밖 일부를 허용합니다 (`src/js/tetris.js` (lines 35-47)).  
  DOM 버전은 `row = 0`에서 시작해서 위쪽 충돌이 즉시 발생했습니다.

---

## Collision & Movement

- `checkEmpty(row, col)`이 배열 경계를 검사하고 `row < 0`은 통과시켜 스폰 여유를 줍니다 (`src/js/tetris.js` (lines 240-243)).  
  이전에는 DOM 셀을 찾아 `classList.contains("seized")`로 판정했기 때문에 화면 밖 좌표를 다루기 힘들었습니다.

- `canPlace()`가 블록의 상대 좌표를 순회하면서 모두 배열상 비어 있는지를 계산합니다 (`src/js/tetris.js` (lines 249-254)).  
  DOM 시절에는 `boardEl.childNodes[row]`처럼 트리 탐색을 반복했어요.

---

## Locking & Line Clears

- `seizeBlock()`은 충돌이 확정된 블록 좌표를 돌면서 `boardState[row][col] = pieceType`으로 기록하고, 렌더링은 별도 단계로 넘깁니다 (`src/js/tetris.js` (lines 138-151)).

- `checkMatch()`는 배열 행을 뒤에서 앞으로 훑어 `splice`/`unshift`로 한 번에 밀어 올립니다 (`src/js/tetris.js` (lines 161-179)).  
  기존 구현은 DOM 행을 `remove()`하고 `prependNewLine()`을 호출했습니다.

---

## Rendering

- `renderBoard()`가 단일 진실 원천(`boardState`, `activePiece`)을 이용해 DOM 클래스를 재설정합니다 (`src/js/tetris.js` (lines 185-212)).  
  먼저 모든 셀에서 `.moving`, `.seized`, 타입 클래스를 제거한 뒤 고정 블록을 그리고, 마지막에 활성 조각을 덧입힙니다.  
  이전에는 이동 함수가 DOM 클래스를 직접 제거·추가했습니다.

---

## Game Loop

- `renderBlocks()`는 이동 시도 → 배열 충돌 검사 → 성공 시 `activePiece` 갱신 → `renderBoard()` 호출 순으로 명확히 분리되었습니다 (`src/js/tetris.js` (lines 101-132)).  
  DOM 버전은 이 함수 안에서 바로 DOM 조작과 클래스 롤백을 수행했습니다.

- 하강 타이머, 하드드롭, 이동, 회전 로직(`moveBlock`, `hardDrop`, `changeDirection`)은 같은 인터페이스를 유지하지만 내부적으로 `canPlace()`와 배열 좌표를 사용합니다 (`src/js/tetris.js` (lines 261-301)).

---

## 좋아! 지금 코드에서 바뀐 핵심을 아주 쉽게 풀어서 설명할게.

### 한 줄 요약: “블록이 윗쪽(화면 밖) 에 조금 걸쳐도 바로 게임오버가 안 나게 만들었어.”

---

### 1) 스폰 위치를 상수로 고정

```js
const SPAWN_ROW = -1  // 위로 한 칸 숨겨서 등장
const SPAWN_COL = 3   // 가운데쯤에서 등장
```

- 새 블록이 화면 위(-1행) 에서 살짝 숨겨진 채 시작해.  
- 그래서 위가 조금 막혀 있어도 즉사하지 않고 내려올 기회를 줘.

---

### 2) “윗공간은 빈칸 취급”

```js
function checkEmpty(row, col){
  if (col < 0 || col >= COLS || row >= ROWS) return false
  if (row < 0) return true   // 화면 위쪽은 비어있는 것으로 본다
  return boardState[row][col] === null
}
```

- `row < 0`(화면 위)는 충돌로 보지 않음 → 회전/이동도 가능해짐.  
- 결과: 스폰 직후 “머리 부분이 위에 걸쳐도” 충돌 판정이 안 나서 한두 수 더 플레이 가능.

---

### 3) 새 블록을 뽑는 방법 정리

```js
const PIECE_TYPES = Object.keys(BLOCKS)
const rand = Math.floor(Math.random() * PIECE_TYPES.length)
activePiece.pieceType = PIECE_TYPES[rand]
activePiece.row = SPAWN_ROW
activePiece.col = SPAWN_COL
activePiece.rotation = 0
```

- 블록 뽑기/배치 코드가 한 군데 상수(`SPAWN_ROW`/`COL`)로 통일되어 깔끔해졌어.  
- 동작은 같지만, 읽고 바꾸기 쉬워진 것이 포인트.

---

### 4) 게임오버는 언제?

- `renderBlocks("retry")` 단계(스폰 직후 재확인)에서 그 위치에 블록을 놓을 수 없으면 게임오버가 돼.  
- 이번 변경으로 `row<0`은 빈칸 취급이라 조금 막혀 있어도 바로 오버가 안 나고, 완전히 막혀 있으면 여전히 게임오버가 나.

더 관대하게 하려면?  
- 스폰이 막히면 스폰 킥(살짝 위/좌/우로 밀어보기) 시도  
- 락될 때(바닥에 고정될 때) 블록 일부가 화면 밖이면 그때 게임오버 처리  
→ 현대 테트리스의 “top-out” 규칙에 가까움

---

### 5) 화면 그리기(renderBoard)는 “결과만 반영”

- `boardState`(배열)에 적힌 걸 보고 고정 블록 칠함 → `.seized`  
- `activePiece`(현재 조각)는 움직이는 모양만 칠함 → `.moving`  
- 즉, 판정(배열)과 그리기(DOM) 를 분리해서 더 이해/수정이 쉬워졌어.

---

### 6) 이렇게 테스트 해보면 끝!

1. 최상단까지 쌓기 → 새 블록 소환  
   - 예전: 바로 게임오버  
   - 지금: 한두 수는 더 진행(윗공간 허용 덕분)  
2. 스폰 직후 회전/이동 시도  
   - 막히지 않고 동작해야 정상  
3. 완전 봉쇄(윗공간까지 다 막힘) 상황  
   - 여전히 게임오버가 나야 정상

---

## 머릿속 그림(아주 간단)

```
화면 위(보이지 않음)  ← row = -1  :  지금은 '빈칸'으로 본다 ✅
───────────────
보이는 보드 시작     ← row = 0
```

이 정도만 기억하면 돼:  
- `SPAWN_ROW = -1`: 위에서 살짝 시작  
- `row<0`는 빈칸: 스폰/회전이 부드러워짐  
- 완전 막히면 여전히 게임오버

---

## 엔진/렌더 분리 시작

- `boardState` 관련 순수 로직을 `src/js/engine/board.js`로 떼어내서 `tetris.js`는 DOM 렌더링에 집중할 수 있게 됐어요.

## 상태 관리 명확화

- `shiftActivePiece` 같은 이름으로 이동 로직을 정리하고, 다음 블록 미리보기 렌더를 별도 함수로 분리해 흐름을 따라가기 쉬워졌습니다.

## 설정 중앙화

- 보드 크기, 스폰 위치, 하강 주기 등 하드코딩된 상수를 `src/js/config.js`에서 통합 관리하도록 바꿔 모드 전환이나 난이도 조정이 간편해졌습니다.

## UI 진척

- 싱글 페이지 레이아웃과 Next 미리보기 패널을 추가해 이후 홀드/멀티플레이 확장에 필요한 UI 기반을 마련했습니다.

---

## 문제

- 동시에 두 줄 이상이 가득 찼을 때 한 줄만 비워지고 나머지는 남아 있었습니다.  
- 실제 동작에서는 한 줄을 `splice`로 제거한 뒤 `unshift`로 새 줄을 넣으면서 루프 인덱스가 계속 감소해, 바로 위 줄을 다시 검사하지 못한 것이 원인이었습니다.

## 수정

- `src/js/engine/board.js:27`에서 줄을 삭제했을 때 `row++`을 추가하여 같은 인덱스를 다시 검사하도록 했습니다.  
- 이제 두 줄 이상이 한 번에 채워지면 모두 제거되고 각 줄마다 점수가 정상적으로 반영됩니다.

---

## 중간 기록 게임 구조:

### 엔진 흐름

- `src/js/config.js:5`가 보드 크기, 스폰 위치, 중력 주기 같은 공통 설정을 제공하고, 모든 모드가 이 값을 공유합니다.  
- `src/js/engine/board.js:1`은 순수 로직만 담당합니다. 2D 배열 보드 생성, 충돌 판정(`canPlacePiece`), 착지 시 배열에 기록(`lockPieceOnBoard`), 꽉 찬 줄 삭제(`clearFilledLines`) 등을 DOM과 분리해두었습니다.  
- 이동 결과 판단은 `src/js/engine/step.js:1`에서 합니다. `resolveMoveAttempt`가 현재 보드와 임시 조각을 보고 `ok`/`lock`/`retry`/`gameOver` 중 하나를 반환해, 상위 레이어는 DOM 없이도 엔진 결과를 받아 처리할 수 있습니다.

### 게임 상태

- `src/js/tetris.js:34`에 DOM 참조(보드 `<ul>`, 점수, 재시작 버튼 등)와 엔진 상태(점수, 중력 타이머, `boardState`, `activePiece`, `pendingPiece`, 다음 조각)가 모여 있고, `init()`이 이 상태를 초기화합니다 (`src/js/tetris.js:109`).  
- `pendingPiece`는 이동/회전을 “시도”하는 값이고, 엔진 결과가 `ok`일 때만 `activePiece`에 확정됩니다. 이 분리 덕분에 충돌 시 롤백이 쉬워요.

### 게임 루프

- `generateNewBlock`(`src/js/tetris.js:237`)이 다음 조각을 활성화하고, 중력 인터벌이 `shiftActivePiece(1, 0, "top")`을 주기적으로 호출해 자동 하강합니다.  
- `resolveMoveAttempt`의 반환값에 따라 `seizeBlock`(착지 후 배열 기록), `renderBlocks("retry")`(스폰 충돌 재확인), `showGameOver`가 결정됩니다 (`src/js/tetris.js:210`).  
- 시각적인 렌더링은 `renderBoard`(`src/js/tetris.js:203`) 한 곳에서 처리합니다. 보드 배열을 읽어 `.seized`를 칠하고, 현재 조각(`activePiece`)은 `.moving`으로 덧칠하기 때문에 엔진과 뷰가 자연스럽게 분리됩니다.

### 입력 및 UI

- 키 입력은 `document.addEventListener("keydown")`(`src/js/tetris.js:350`)에서 받아 `shiftActivePiece` 또는 `changeDirection`, `hardDrop`을 호출합니다.  
- Next 미리보기는 `buildNextPreview`로 4×4 그리드를 만들고(`src/js/tetris.js:62`), `renderNextPiece`가 `BLOCKS` 데이터의 0번 회전을 사용해 박스를 채웁니다 (`src/js/tetris.js:268`).  
- 두 줄 이상 동시에 채워졌을 때 모두 제거되도록 `clearFilledLines`가 줄 삭제 후 인덱스를 한 번 되돌려(`src/js/engine/board.js:27`) 연속 줄 검사를 수행합니다.

이 구조 덕분에 보드 상태는 항상 배열 한 곳에 모이고, 렌더링/입력은 이 상태를 참조만 하므로 이후 step 기반 루프나 멀티플레이 동기화로 확장하기 용이합니다.

---

# 2025년 10월 24일

## 엔진 정리

- 런타임 데이터를 전역 변수 대신 `gameState` 객체 하나에 묶어 놨어요 (`src/js/tetris.js:42`).  
  점수·타이머·보드·조각 상태가 한 곳에 모여서 이후 멀티플레이나 AI 직렬화가 훨씬 간단해졌습니다.

- `setActivePiece`를 도입하고 `renderBlocks`가 `resolveMoveAttempt` 결과(`ok`/`lock`/`retry`/`gameOver`)를 해석하도록 재구성했습니다 (`src/js/tetris.js:132-185`).  
  중복되던 활성 조각 대입 코드가 사라지고, DOM 갱신 지점이 명확해졌어요.

- `shiftActivePiece`는 오직 임시 조각 좌표만 수정하고, 실제 렌더 호출은 호출자가 담당하도록 분리했습니다 (`src/js/tetris.js:354-401`).  
  덕분에 “입력 → 엔진 → 뷰” 흐름이 자연스럽게 읽힙니다.

- 이동 판정을 전담하는 엔진 모듈 `resolveMoveAttempt`를 추가해 (`src/js/engine/step.js:1`), DOM 없이도 이동 결과를 테스트하거나 재사용할 수 있게 했습니다.

---

## 다음으로 확인할 것

- 브라우저에서 `src/html/tetrisSingle.html`을 실행해 좌우 이동·소프트/하드 드롭·라인 클리어·게임 오버가 모두 정상 동작하는지 점검해 주세요.  
- 앞으로 홀드나 멀티플레이 동기화를 구현할 때는 이제 `gameState` 객체만 넘기면 되므로, 상태 관리와 직렬화가 한층 수월해질 것입니다.

# 2025년 12월 5일
오늘 작업 정리

src/js/sound.js 신규 모듈 도입: 로비/게임 BGM, 라인클리어 SFX, 사운드 토글 상태(localStorage) 관리. initLobbySound, initGameSound, tryPlayMusic, playLineClearSfx 제공.
사운드 통합:
src/html/index.html: 인라인 사운드 로직 제거, 모듈 import로 로비 BGM+토글 초기화.
src/js/tetris.js: 사운드 코드 제거 후 모듈 사용으로 교체, 키 입력 시 BGM 재생 시도.
src/html/tetrisSingle.html: 헤더에 사운드 토글 버튼(스타일 적용) 유지, 홈 이동 버튼 추가.
UI/스타일:
src/css/tetris.css: 사운드 토글/홈 버튼 스타일 추가, 보드 컨테이너 overflow: visible로 변경(이펙트 표시용).
라인 클리어 이펙트:
src/js/tetris.js: 가득 찬 줄 탐지 후 line-clear 클래스 부여 → 일정 시간 뒤 삭제/점수/새 블록 소환. findFullRows, addLineClearEffect 추가. seizeBlock에서 pendingPiece 초기화로 다음 블록 스폰 문제 해결.
src/css/tetris.css: lineClearFlash 애니메이션으로 흰색 플래시+스케일/블러 후 위로 사라지는 연출 추가.

---

# 2026년 2월 4일
최근 변경 사항 정리

## 기능 추가
- **다음 블록 2개 미리보기 + 큐 도입**  
  `pieceQueue`를 사용해 스폰 순서를 관리하고, 4x4 프리뷰 2개를 표시하도록 변경했습니다. (`src/game/tetris.js`)

- **홀드 기능 추가**  
  `C`(또는 Shift)로 현재 블록을 홀드하고, 턴당 1회 제한(`holdUsedThisDrop`)을 적용했습니다.  
  홀드/교환 시 스폰 위치로 리셋하고 미리보기 UI를 갱신합니다. (`src/game/tetris.js`, `src/pages/tetrisSingle.html`)

- **스폰 유예 로직 유지/정리**  
  스폰 즉시 충돌 시 `SPAWN_GRACE_MS` 동안 유예 후 게임오버 처리 흐름 유지. (`src/game/tetris.js`)

## 블록 정의 수정
- **L/J 회전 정의 보정**  
  4방향 회전이 중복되지 않도록 L/J 블록 좌표를 수정했습니다. (`src/game/blocks.js`)

- **S 블록 추가**  
  `ess` 조각을 추가하고 4회전 좌표를 정의했습니다. (`src/game/blocks.js`)

## UI/문서
- **홀드 UI 추가, 컨트롤 안내 갱신**  
  `Hold` 영역 추가 및 `C` 홀드 안내 문구 추가. (`src/pages/tetrisSingle.html`)

## 구조 변경(경로 정리)
- `src/js` → `src/game`, `src/js/engine` → `src/core`, `src/html` → `src/pages`, `src/css` → `src/styles`로 경로 구조가 바뀌었습니다.  
  이전 change-log의 경로 표기는 구버전 기준이니 참고 부탁해요.

---

# 2026년 2월 24일
최근 변경 사항 정리

## 구조/리팩토링
- **렌더러 분리(파라미터 주입 방식)**  
  DOM 렌더 관련 함수를 `src/render/tetrisRender.js`로 분리하고, `src/game/tetris.js`는 래퍼를 통해 필요한 상태만 전달하도록 정리했습니다.

- **결정 로직과 실행 로직 분리**  
  이동 시도 결과 해석은 `resolveMoveIntent`(`src/core/step.js`)에서 담당하고, 실제 DOM/타이머 반영은 `applyMoveIntent`(`src/game/tetris.js`)에서 처리하도록 분리했습니다.

## 입력 처리 개선
- **입력 큐 도입**  
  `INPUT_ACTION`, `enqueueInput`, `handleAction`, `drainInputQueue`를 추가해 입력 수집과 실행을 분리했습니다.  
  `keydown`에서는 액션을 큐에 넣고, 입력 루프에서 큐를 소비합니다.

- **입력 루프 추가**  
  `INPUT_TICK_MS`(현재 16ms)를 `src/game/config.js`에 추가하고, `startInputLoop`/`inputTimer`로 빠른 입력 처리 루프를 분리했습니다.

## 루프 수명/상태 관리
- **게임 상태(phase) 추가**  
  `PLAYING`, `SPAWN_GRACE`, `LINE_CLEARING`, `GAME_OVER` 상태를 도입해 입력 허용/차단, 루프 정지/재시작을 명확히 관리합니다.

- **루프 정리 함수 추가**  
  `stopGameLoops`로 `fallTimer`/`inputTimer`를 한 번에 정리하도록 통합했습니다.

## 스폰 유예(spawn grace) 로직 보정
- `spawnBlocked` 시 즉시 게임오버로 가지 않고 `SPAWN_GRACE` 상태로 전환되도록 수정했습니다.  
- 유예 시간 내 유효한 이동(`ok`)이 발생하면 `PLAYING`으로 복귀하고, 유예 시간 만료 시에만 `GAME_OVER`로 전환됩니다.

## 현재 상태 메모
- **캔버스 전환은 아직 미적용** 상태입니다. 현재 메인 보드는 기존 DOM(`<ul>/<li>`) 렌더링을 사용합니다.

---

# 2026년 2월 25일
최근 변경 사항 정리

## 렌더링/뷰
- **메인 보드 캔버스 렌더링 적용 유지**  
  싱글/멀티 페이지 보드 영역을 `<canvas>` 기준으로 사용하고, 메인 렌더는 `renderBoardCanvas` 중심으로 동작합니다. (`src/pages/tetrisSingle.html`, `src/pages/tetrisMulti.html`, `src/game/tetris.js`, `src/render/tetrisRender.js`)

- **겹침 렌더링 방지 보정**  
  고스트/활성 블록을 그릴 때 이미 고정 블록이 있는 칸은 스킵하도록 처리해, 스폰 충돌 상황에서 블록이 시각적으로 겹쳐 보이는 현상을 줄였습니다. (`src/render/tetrisRender.js`)

## 게임 상태/규칙
- **스폰 유예(Spawn Grace) 로직 제거**  
  `SPAWN_GRACE_MS`, `SPAWN_GRACE` phase, `spawnGraceTimer`, 관련 정리 함수를 제거했습니다. (`src/game/tetris.js`)

- **스폰 충돌 시 즉시 게임오버로 단순화**  
  `moveCause === "spawn"` 충돌 시 결과를 즉시 `gameOver`로 반환하도록 변경했습니다. (`src/core/step.js`)

- **입력 허용 조건 단순화**  
  플레이어 입력은 `PLAYING` 상태에서만 처리하도록 정리했습니다. (`src/game/tetris.js`)

## 검증
- 문법 확인: `node --check` 기준 `src/game/tetris.js`, `src/core/step.js`, `src/render/tetrisRender.js` 통과

---

# 2026년 3월 18일
최근 변경 사항 정리

## 구조/리팩토링
- **상태 팩토리 도입**
  `gameState` 초기값 생성을 `createGameState`(`src/game/stateFactory.js`)로 분리했습니다.
  직렬화 가능한 게임 데이터 스키마를 한 곳에서 관리할 수 있게 정리했습니다.

- **runtime 분리**
  `fallTimer`, `inputTimer`, `boardCtx`, `animationFrameId` 같은 실행 환경 전용 값은 `tetris.js` 내부 `runtime` 객체로 옮겼습니다.
  상태 데이터와 런타임 객체를 분리해 멀티플레이/리플레이용 상태 직렬화 준비를 진행했습니다.

- **입력 처리 모듈 분리**
  키보드 입력 매핑과 반복 입력 방지 로직을 `src/game/input.js`로 분리했습니다.
  `tetris.js`는 이제 입력 이벤트를 직접 해석하지 않고, 액션 큐에 들어온 값만 소비합니다.

## 실행 로직 분리
- **이동 결과 실행 분리**
  `applyMoveIntent`를 `src/game/moveExecution.js`로 이동했습니다.
  코어가 계산한 intent를 실제 게임 상태/루프/UI에 반영하는 책임을 별도 모듈로 분리했습니다.

- **스폰/큐/홀드 실행 분리**
  `ensureQueueFilled`, `generateNewBlock`, `holdPiece` 실행 흐름을 `src/game/pieceExecution.js`로 옮겼습니다.
  `tetris.js`에는 얇은 래퍼만 남기고, 큐 관리와 스폰 실행 책임을 분리했습니다.

- **라인 클리어/점수 반영 분리**
  줄 검사 후 점수 갱신과 다음 블록 소환 흐름을 `src/game/lineExecution.js`로 분리했습니다.
  점수 표시 및 게임오버 DOM 조작은 `src/game/ui.js`로 모아 UI 책임을 별도로 정리했습니다.

- **액션 실행 분리**
  `shiftActivePiece`, `changeDirection`, `hardDrop`, `handleAction` 성격의 실행 로직을 `src/game/actionExecution.js`로 이동했습니다.
  입력 액션 처리 책임을 묶어 `tetris.js`를 엔트리/조립 파일에 가깝게 정리했습니다.

## 규칙/상태 보정
- **하드 드롭 판정 일원화**
  `hardDrop` 고정 처리를 `tetris.js`의 직접 고정 호출 방식에서 제거하고, `resolveMoveAttempt`(`src/core/step.js`)가 `moveCause === "hardDrop"`일 때 `lock`을 반환하도록 변경했습니다.
  하드 드롭도 일반 이동과 같은 intent 실행 파이프라인을 타도록 정리했습니다.

- **렌더 파생값(state 오염) 제거**
  `ghostRow`를 `activePiece` 상태에 직접 기록하던 방식을 제거하고, `getRenderableActivePiece()`에서 렌더 직전 계산한 복사 객체로만 넘기도록 변경했습니다.
  authoritative state와 렌더 전용 파생값을 분리했습니다.

## 문서/검증
- `QnA.md`에 최근 질문/답변 주제를 정리해 추가했습니다.
- 문법 확인: `node --check` 기준
  `src/game/tetris.js`,
  `src/core/step.js`,
  `src/game/stateFactory.js`,
  `src/game/input.js`,
  `src/game/moveExecution.js`,
  `src/game/pieceExecution.js`,
  `src/game/lineExecution.js`,
  `src/game/ui.js`,
  `src/game/actionExecution.js`
  통과

---

# 2026년 3월 30일
최근 변경 사항 정리

## 오디오 무중단 재생을 위한 SPA(PJAX) 라우팅 도입
메인 페이지(`index.html`)와 멀티 로비(`multiLobby.html`) 간 이동 시 배경음악(BGM)이 끊기지 않고 자연스럽게 이어지도록 **바닐라 JS 기반의 AJAX 라우터(`src/net/router.js`)**를 도입했습니다.

### 🛠 기능적 변경 사항
- **`src/net/router.js` 신설:** HTML 내의 모든 `<a>` 태그 클릭 이벤트를 가로채고(`preventDefault`), 대상을 `fetch`로 불러와 `<div id="app-content">` 구역만 갈아끼웁니다.
- **히스토리(주소창) 관리:** `history.pushState`와 `popstate` 이벤트를 처리하여 뒤로 가기 및 앞으로 가기가 브라우저 순정 기능처럼 완벽히 동작합니다.
- **스크립트 생명주기 제어:** `innerHTML`로 교체된 DOM 안의 `<script>` 태그는 브라우저 정책상 자동으로 실행되지 않습니다. 이를 마운트하기 위해 라우터 모듈 내부에 `executeScripts()` 함수를 두어, 새로 삽입된 본문의 `<script>` 요소를 동적으로 복제 파싱하여 강제로 재실행되게 만들었습니다.
- **스타일 전역화:** 로비 페이지(`multiLobby.html`) 내부에 존재하던 전용 `<style>` 블록을 전역 체계인 `style.css` 최하단에 편입시켜, AJAX 렌더링 시 간헐적으로 발생할 수 있는 스타일 깜빡임이나 누락을 완벽히 방지했습니다.

### 🧠 왜 이렇게 짰고, 무엇을 배워야 할까? (이론과 아키텍처)
1. **페이지 이동과 자원 소멸의 원리**
   일반적인 MPA(Multi-Page Application) 상에서 다른 HTML로 화면을 넘기면, 브라우저는 이전 문서의 DOM 구조는 물론 힙 메모리에 상주하는 자바스크립트 인스턴스(`Audio`, `WebSocket` 등)를 전부 **가비지 컬렉팅(소멸)** 시킵니다. 따라서 음악이나 웹소켓 연결을 장시간 한 번에 묶어 유지하려면 "실제로 페이지를 엎지 않으면서 본문 데이터만 갈아치우는" **SPA(Single Page Application)** 기법이 필수적입니다.
2. **선택적 라우팅의 미학 (안정성과 생명주기 관리)**
   이 패치의 핵심 목적은 오디오 객체 유지 구역(로비 ↔ 메인)을 묶는 것이었습니다. 하지만 정반대로 `tetris.js`처럼 거대한 `setInterval` 루프와 전역 키보드 이벤트가 얽혀 있는 하드코어한 엔진 모듈을 SPA 내부에서 무작정 스와핑하면 지옥의 메모리 누수와 좀비 이벤트가 발생합니다.
   따라서 `router.js`에는 `href.includes("tetrisSingle.html")`인 경우 강제로 일반(Hard) 이동 동작을 허락해, **브라우저가 기존 메모리를 깔끔하게 전부 사멸시켜주는 기본 동작을 전략적으로 이용**했습니다. (직접 메모리를 닦는 것보다 브라우저에게 청소를 맡기는 것이 구조적으로 훨씬 안전할 때가 있습니다.)
3. **HTML 파싱과 DOM 스와핑의 정수**
   `new DOMParser().parseFromString(html, "text/html")`를 사용해 문자열 형태의 HTML 텍스트를 응답받아 메모리상에 독립된 문서를 구축하고, 필요한 부분(`.querySelector('#app-content')`)만 적출해내는 흐름은, 리액트나 Vue.js와 같은 최신 프론트엔드 프레임워크가 내부적으로 사용하는 스와핑 기법의 태동이 되는 기초 원리입니다. 프레임워크 없이 이를 바닐라 JS로 짜보면 DOM의 렌더링 과정을 온전히 통제하는 직관을 체득할 수 있습니다.

---

# 2026년 4월 3일
최근 변경 사항 정리

## 버그 픽스 (Wall Kick 및 블록 회전 버그 원천 해결)
- **블록 좌표 및 기준점 SRS(Super Rotation System) 표준 탑재**
  `src/game/blocks.js` 내부에 하드코딩 되어있던 J, L, S, T, Z 블록의 2차원 배열 데이터가 표준 SRS의 3x3 Bounding Box(격자) 규격과 정확히 일치하지 않고 각각 좌우로 어긋나 정렬되어 있던 문제를 발견하고 수정했습니다.
- **월킥(Wall Kick) 오작동 방지**
  블록의 회전 중심축이 어긋나면서 Z 블록 등의 넓은 면을 벽에 최대한 밀착시키고 회전시킬 경우, `step.js` 엔진의 시스템이 월킥 보정 좌표점(offset)을 제안했음에도 기준점이 달라 보정치 적용에 실패하는 현상을 완전히 해결했습니다. 이제 모든 블록이 표준 규격에 안착되어 있어 벽에 바짝 붙은 상태에서도 데이터를 정확히 물고 자연스럽게 밀착+회전(킥 동작)이 이루어집니다.

---

# 2026년 4월 3일 (추가)
최근 변경 사항 정리

## 멀티플레이 준비용 시간축 정리
- **입력/중력 이중 인터벌 구조를 단일 tick 흐름으로 정리**
  `src/game/tetris.js`에 `processTick(deltaMs)`를 추가하고, 입력 소비와 자동 하강이 같은 tick 안에서 순서대로 처리되도록 바꿨습니다. 이전처럼 입력 루프와 중력 루프가 각각 상태를 바꾸는 구조를 줄여, 멀티플레이에서 시간축을 맞추기 쉬운 형태로 정리했습니다.

- **입력 큐를 tick-aware 구조로 변경**
  `enqueueInput()`이 단순 문자열 대신 `{ tick, action }` 형태의 명령 객체를 큐에 넣도록 변경했습니다. `drainInputQueue(currentTick)`는 현재 tick 이하의 입력만 처리하고, 미래 tick 입력은 남겨두도록 바꿨습니다. (`src/game/tetris.js`)

## 조각 공급 구조 개선
- **RNG 주입 경로 확보**
  `src/game/pieceExecution.js`의 `pickRandomPiece`, `ensureQueueFilled`, `takeNextFromQueue`, `generateNewBlock`, `holdPiece`가 외부 RNG를 전달받을 수 있도록 수정했습니다. 현재는 임시로 `Math.random`을 주입하지만, 이후 server bag 또는 seed 기반 PRNG로 교체할 수 있는 구조를 열어두었습니다.

## 런타임 팩토리화 시작
- **`createTetrisRuntime(...)` 도입**
  `src/game/tetris.js`가 페이지 로드 시 전역으로 게임 1판을 바로 만드는 구조에서 벗어나, 게임 한 판을 생성하는 `createTetrisRuntime(...)` 팩토리를 export하도록 변경했습니다. `gameState`, `runtime`, `ui`가 이제 팩토리 내부에서 플레이어별로 생성될 수 있는 구조로 이동했습니다.

- **싱글 페이지 부트스트랩 분리**
  싱글 플레이 페이지 연결 책임을 `src/game/singleGamePage.js`로 분리했습니다. DOM query, 사운드 초기화, 키보드 연결, 재시작 버튼 연결은 이제 부트스트랩 파일이 담당하고, `src/game/tetris.js`는 런타임 생성기 역할에 집중합니다. `src/pages/tetrisSingle.html`도 새 부트스트랩 파일을 로드하도록 변경했습니다.

- **멀티 페이지용 런타임 자리 생성**
  `src/game/multiGamePage.js`를 추가해 `src/pages/tetrisMulti.html`에서 `localGame`과 `remoteGame` 두 개의 runtime을 만들 수 있는 최소 구조를 마련했습니다. 현재는 로컬 플레이어만 입력을 받고, 원격 플레이어는 `init({ autoStart: false })`로 빈 보드/UI만 준비하는 단계입니다.

## 현재 의미
- 이번 변경으로 구조가 `싱글 게임 1판 전역 실행`에서 `플레이어별 런타임 생성 가능 구조`로 넘어가기 시작했습니다.
- 아직 네트워크 동기화(`applyAction`, `applySnapshot`, server bag 공급`)는 붙지 않았지만, 멀티플레이 본격 구현을 위한 엔진/페이지 경계가 처음으로 분리되었습니다.

## 검증
- 문법 확인: `node --check` 기준
  `src/game/tetris.js`,
  `src/game/pieceExecution.js`,
  `src/game/singleGamePage.js`,
  `src/game/multiGamePage.js`
  통과

---

# 2026년 4월 6일
추상화 경계 재조정 및 런타임 응집도 강화 (리팩토링 완료)

## 과도한 추상화 및 Props Drilling 해결
- **실행 모듈(Execution) 런타임 본가(`tetris.js`)로 병합**
  파일 분리에 따른 "의존성 노출(Prop Drilling)" 및 콜백 지옥 문제를 해결하기 위해, 조율자(Orchestrator) 역할을 하던 외부 모듈들을 과감히 삭제하고 기능을 모두 `tetris.js`의 `createTetrisRuntime` 스코프 내부로 직관적으로 전면 재흡수했습니다.
  - 삭제된 파일: `src/game/execution/actionExecution.js`
  - 삭제된 파일: `src/game/execution/lineExecution.js`
  - 삭제된 파일: `src/game/execution/moveExecution.js`
  - `pieceExecution.js` 축소: `generateNewBlock`(-> `startNextTurn`으로 개편) 및 `holdPiece`를 `tetris.js` 내부 함수로 이관.

## 모듈 역할의 본질 회복
- **런타임 제어권 회수:** 화면 갱신, 점수 갱신(`checkMatch`), 의도 반영(`applyMoveIntent`), 이동 처리(`handleAction/hardDrop`) 등의 흐름 제어 로직을 런타임(`tetris.js`)으로 일원화했습니다.
- 10개가 넘는 파라미터를 넘기던 인라인 클로저들이 모두 사라졌으며, 코드가 위에서 아래로 물 흐르듯 읽히는 최상의 응집도를 확보했습니다.
- `pieceExecution.js`는 이제 외부 상태나 렌더러에 의존하지 않고 오직 배열의 순서(bag, queue)만 관리하는 독립적이고 안전한 도구 모음(Utility)으로 완전히 탈바꿈했습니다.

---

# 2026년 5월 4일
멀티플레이 구현 전 폴더 책임 경계 정리

## 서버 구조 분리
- **`src/app.js`를 얇은 서버 entry로 변경**
  기존에 Express, HTTP 서버, Socket.IO 이벤트가 한 파일에 섞여 있던 구조에서 벗어나, `src/app.js`는 `src/server/app.js`를 실행하는 진입점 역할만 담당하도록 정리했습니다.

- **`src/server` 폴더 추가**
  Node.js 서버 전용 책임을 `src/server` 아래로 분리했습니다.
  현재는 기존 채팅 서버 동작을 유지하는 범위에서만 분리했으며, 멀티플레이 room/snapshot/bag 구현은 추가하지 않았습니다.
  - `src/server/app.js`: Express/Socket.IO 서버 조립
  - `src/server/chatSocket.js`: 기존 `chatting` Socket.IO 이벤트 처리

## 게임 core 위치 정리
- **`src/core`를 `src/game/core`로 이동**
  보드 생성, 충돌 검사, 고정, 줄 삭제, 이동 판정은 테트리스 게임 내부 도메인에 속하므로 `src/game/core` 아래로 이동했습니다.
  - `src/core/board.js` -> `src/game/core/board.js`
  - `src/core/step.js` -> `src/game/core/step.js`

- **core import 경로 갱신**
  `src/game/runtime/tetris.js`에서 core 모듈을 새 위치 기준으로 import하도록 변경했습니다.
  - `../../core/board.js` -> `../core/board.js`
  - `../../core/step.js` -> `../core/step.js`

## 구조 문서 갱신
- **`AGENTS.md` 구조 설명 갱신**
  현재 실제 구조에 맞춰 `game/core`와 `server` 책임을 반영했습니다.
  현재 기준 구조는 `game(core/entry/runtime/execution/state/ui) / render / net / server / pages / styles`입니다.

## 검증
- 전체 `src/**/*.js`에 대해 `node --check` 통과
- 코드 기준으로 남은 `src/core` import 없음
- 멀티플레이 구현 로직은 추가하지 않고, 사용자가 직접 구현할 수 있도록 폴더 책임만 정리

---

# 2026년 5월 6일
RoomService 기반 멀티플레이 서버 상태 관리 시작

## 커밋 정보
- `2026-05-06 17:08:45 +0900`
- `4963602`
- `refactor: replace frontend routing and legacy game pages with server-side RoomService implementation`

## 변경 사항
- **서버 room 상태 관리 도입**
  `Map` 기반 `RoomService`를 추가해 서버 메모리에서 방 상태를 관리하기 시작했습니다.

- **roomService 기본 API 추가**
  `createRoom`, `joinRoom`, `removePlayer`, `getRoomState`를 만들고, 결과 반환 형태를 `{ ok, room, reason }`으로 통일했습니다.

- **Node 내장 테스트 기반 마련**
  `node --test` 기반 `testRoomService.js`를 추가해 방 생성, 입장, 퇴장, 실패 케이스를 검증할 수 있게 했습니다.

## 의미
- 멀티플레이 구현의 첫 기준점이 클라이언트 화면이 아니라 서버 room 상태로 이동했습니다.
- 이후 Socket.IO 이벤트는 이 roomService를 호출하는 얇은 입구가 될 수 있는 구조가 생겼습니다.

---

# 2026년 5월 13일
채팅 중심 소켓에서 room 이벤트 중심 구조로 전환

## 커밋 정보
- `2026-05-13 14:49:47 +0900`
- `40f54f0`
- `feat: implement multiplayer room and socket services to replace legacy chat handling`

## 변경 사항
- **roomClient 어댑터 추가**
  브라우저에서 `room:create` 요청을 보낼 수 있는 `roomClient` 흐름을 만들었습니다.

- **멀티플레이 Socket.IO 이벤트 입구 추가**
  서버에 `room:create`, `room:join`, `room:leave` 이벤트를 받을 수 있는 소켓 처리 흐름을 추가했습니다.

- **멀티 로비와 roomService 연결 시작**
  `multiLobby.html`에서 방 생성 요청을 서버로 보내고, 서버의 room 결과를 받을 수 있는 기반을 마련했습니다.

## 의미
- 기존 전역 채팅 소켓 중심 구조에서 실제 멀티플레이에 필요한 room 단위 이벤트 구조로 방향이 바뀌었습니다.

---

# 2026년 5월 20일
현재 `src/client` / `src/server` 구조로 재배치

## 커밋 정보
- `2026-05-20 19:28:11 +0900`
- `f0b198c`
- `feat: add multiplayer and single player Tetris pages with responsive design`

## 변경 사항
- **브라우저 정적 루트 정리**
  프론트엔드 파일을 `src/client` 아래로 이동해 서버 코드와 브라우저 코드를 더 명확히 분리했습니다.

- **서버 책임 분리**
  서버는 `src/server/services`와 `src/server/sockets` 기준으로 나뉘기 시작했습니다.

- **싱글/멀티 페이지 재배치**
  `tetrisSingle.html`, `tetrisMulti.html`, `multiLobby.html`을 현재 클라이언트 루트 기준으로 정리했습니다.

- **스타일 구조 정리**
  공통 스타일과 테트리스 게임 스타일을 `src/client/styles` 기준으로 관리하도록 재배치했습니다.

## 의미
- 현재 프로젝트 구조인 `src/client/...`와 `src/server/...` 경계가 이 시점부터 본격적으로 자리 잡았습니다.

---

# 2026년 5월 29일
Socket.IO room join/broadcast 흐름과 UI 스타일 정리

## 커밋 정보
- `2026-05-29 18:44:26 +0900`
- `33b2b23`
- `Refactor CSS for consistency and readability; update server socket handling for room creation and joining`

## 변경 사항
- **Socket.IO room 참가 도입**
  방 생성/입장 성공 시 `socket.join(roomId)`를 호출해 같은 방 참가자에게만 이벤트를 보낼 수 있게 했습니다.

- **room 상태 broadcast 추가**
  `room:updated`, `room:message` 이벤트를 통해 같은 room 참가자에게 상태 변경과 시스템 메시지를 전달하도록 했습니다.

- **client room adapter 확장**
  `roomClient`에서 room 결과뿐 아니라 room 업데이트와 메시지도 구독할 수 있게 했습니다.

- **CSS 정리**
  멀티 로비와 게임 화면 스타일을 정리해 UI 구조를 읽기 쉽게 만들었습니다.

## 의미
- 방 상태가 더 이상 요청자 한 명에게만 머무르지 않고, 같은 room 참가자에게 동기화되는 기반이 생겼습니다.

---

# 2026년 6월 9일
닉네임 입력, 플레이어 세션, 퇴장/disconnect 처리 추가

## 커밋 정보
- `2026-06-09 10:56:36 +0900`
- `3d1ead7`
- `feat: implement player nickname entry and add socket logic for leaving rooms and handling disconnections`

## 변경 사항
- **닉네임 입력 흐름 추가**
  메인 화면에서 닉네임을 입력하고, 로비에서 현재 플레이어 프로필로 표시할 수 있게 했습니다.

- **`sessionStorage` 기반 플레이어 정보 유지**
  닉네임과 player 정보를 브라우저 세션에 저장해 로비 이동 후에도 같은 사용자 맥락을 유지하도록 했습니다.

- **room 퇴장 흐름 추가**
  수동 `room:leave` 이벤트로 방에서 나가고, 남은 참가자에게 room 상태 변경을 알릴 수 있게 했습니다.

- **disconnect 정리**
  소켓 연결이 끊어졌을 때 `findRoomBySocketId`로 해당 player를 찾아 room에서 제거하는 흐름을 추가했습니다.

- **테스트 보강**
  `roomService`와 `multiplayerSocket` 테스트에 퇴장 및 disconnect 케이스를 추가했습니다.

## 의미
- 멀티플레이 room이 단순 생성/입장만 가능한 상태에서, 실제 사용자 세션과 이탈 상황을 다루는 구조로 발전했습니다.

---

# 2026년 6월 12일
방장 기준 게임 시작 흐름 추가

## 커밋 정보
- `2026-06-12 01:56:45 +0900`
- `7cecbb3`
- `feat: implement room host logic and game start functionality in room service and lobby UI`

## 변경 사항
- **host player 개념 추가**
  room에 `hostPlayerId`를 저장해 방장을 구분할 수 있게 했습니다.

- **방장만 게임 시작 가능**
  `room:start` 이벤트를 추가하고, 방장 socket/player만 게임 시작을 요청할 수 있게 검증했습니다.

- **게임 시작 조건 검증**
  2명이 입장하기 전에는 시작할 수 없고, 이미 시작된 room은 다시 시작하지 않도록 서버에서 막았습니다.

- **room 상태 전환**
  게임 시작 시 room 상태를 `waiting`에서 `playing`으로 전환했습니다.

- **로비 UI 연결**
  방장 배지와 게임 시작 버튼을 로비에 연결했습니다.

- **테스트 보강**
  host 권한, 인원 부족, 중복 시작 등 room start 관련 테스트를 추가했습니다.

## 의미
- 단순 room 입장 기능에서 실제 match 시작 직전 단계로 넘어갔습니다.
- 아직 authoritative match loop는 없지만, room이 게임 시작 상태를 가질 수 있게 되었습니다.

---

# 2026년 6월 22일
멀티 게임 화면 연결 및 snapshot 기반 초기 동기화 초안

> 이 항목은 현재 작업 트리의 미커밋 변경 기준입니다. 아직 최종 커밋 메시지는 없습니다.

## 변경 사항
- **로비 room 세션 복구**
  `multiLobby.html`에서 `sessionStorage`에 저장된 `roomId`와 player 정보를 기준으로 `room:sync`를 요청해, 새로고침이나 페이지 이동 후에도 방 상태를 복구할 수 있게 했습니다.

- **playing 상태 진입 시 게임 화면 이동**
  room 상태가 `playing`으로 바뀌면 로비에서 `tetrisMulti.html`로 이동하도록 연결했습니다.

- **멀티 게임 화면에 room/player 표시 추가**
  `tetrisMulti.html`에서 방 코드, host/guest 이름, 내 보드/상대 보드 배지를 표시하도록 했습니다.

- **local/opponent runtime 연결**
  멀티 게임 화면에서 내 보드용 `createTetrisRuntime(...)`과 상대 보드용 runtime을 각각 생성하는 초안을 추가했습니다.

- **snapshot 송수신 초안**
  `game:snapshot` 이벤트로 내 게임 상태를 주기적으로 전송하고, 상대 runtime에는 받은 snapshot을 `applySnapshot`으로 반영하는 초기 동기화 흐름을 추가했습니다.

- **게임 화면 입장/이탈 이벤트 추가**
  `game:join`, `game:leave`, `game:opponent-left`, `game:join:result` 흐름을 추가했습니다.

- **roomService 책임 확장**
  `leaveRoom`, `leaveGame`, `syncRoom`, `removePlayerBySocketId`, `getRoomPlayerContext`를 추가해 room/player 검증과 이탈 흐름을 더 명확히 분리했습니다.

- **Socket.IO 이벤트 확장**
  `room:sync`, `game:join`, `game:snapshot`, `game:leave`를 서버 소켓에 추가했습니다.

- **테스트 확장**
  `testRoomService.js`와 `testMultiplayerSocket.js`에 room sync, game join, snapshot 전달, playing room disconnect, game leave 관련 케이스를 추가했습니다.

## 의미
- 이제 로비에서 게임 화면으로 넘어가고, 양쪽 보드가 snapshot으로 연결되는 첫 단계까지 왔습니다.
- 다만 현재 구조는 아직 초안입니다. 100ms snapshot 전송은 구현은 쉽지만 장기적으로는 `game:input`, server bag, authoritative tick 구조로 정리해야 합니다.

## 남은 것
- `console.log` 디버깅 출력 정리
- `game:snapshot` payload 검증 추가
- snapshot 주기와 데이터 크기 조정
- `game:input` 기반 authoritative 흐름 설계
- server bag 또는 seed 기반 조각 공급 정책 확정
- 브라우저 2탭 수동 검증

---

# 2026년 6월 23일
멀티 로비 재입장 socket 동기화와 snapshot 서버 검증 추가

> 이 항목은 현재 작업 트리의 미커밋 변경 기준입니다. 아직 최종 커밋 메시지는 없습니다.

## 변경 사항
- **로비 복귀 시 socketId 갱신**
  `room:sync`에서 현재 로비 socket id를 `syncRoom(roomId, playerId, socketId)`로 전달해, 페이지 이동 후 새로 생성된 Socket.IO 연결을 room player 상태에 반영하도록 했습니다.

- **게임 페이지 socket과 로비 권한 socket 분리**
  `game:join`에서는 room 권한 기준 socket id를 갱신하지 않고, 게임 room 참가만 처리하도록 유지했습니다.

- **재시작 `NOT_AUTHORIZED` 문제 수정**
  게임 중 한 명이 홈으로 이동하고 남은 플레이어가 로비로 돌아온 뒤, 같은 방에서 다시 게임을 시작할 때 오래된 socket id 때문에 `NOT_AUTHORIZED`가 발생하던 흐름을 해결했습니다.

- **snapshot 전송 권한 검증**
  `game:snapshot` 수신 시 `syncRoom(roomId, playerId)`로 room 참가자인지 확인하고, room에 속하지 않은 player의 snapshot은 상대에게 broadcast하지 않도록 했습니다.

- **snapshot payload 최소 검증**
  `snapshot.board`가 배열이 아닌 경우 `INVALID_SNAPSHOT` 결과를 요청자에게 반환하고, 상대에게 잘못된 snapshot이 전달되지 않도록 했습니다.

- **테스트 보강**
  `testRoomService.js`와 `testMultiplayerSocket.js`에 다음 케이스를 추가했습니다.
  - `room:sync`가 새 lobby socket id를 room player 상태에 반영하는지
  - 새 socket id로 다시 `room:start`를 실행할 수 있는지
  - room 참가자가 아닌 player의 `game:snapshot`이 차단되는지
  - 잘못된 snapshot payload가 상대에게 전달되지 않는지

## 의미
- 로비와 게임 페이지를 오가며 Socket.IO 연결이 새로 생기는 실제 브라우저 흐름을 서버 상태가 따라갈 수 있게 되었습니다.
- `game:snapshot`은 이제 단순 중계가 아니라 최소한의 room/player 검증과 payload 검증을 거친 뒤 상대에게 전달됩니다.
- 이후 `game:input`, `match:finish`, server bag 같은 이벤트에도 같은 검증 패턴을 적용할 수 있는 기준이 생겼습니다.

## 검증
- `node --test test/testMultiplayerSocket.js`
- `npm test`
- 총 `58`개 테스트 통과

## 다음 후보
- `game:snapshot:result` 클라이언트 수신 처리
- snapshot 전송 주기와 중복 listener 정리
- `match:finish` / 승패 처리 설계
- server bag 또는 next queue 동기화 설계

---

# 2026년 6월 24일
멀티 로비 global/room 채팅 분리와 XSS 방어 기준 추가

> 이 항목은 현재 작업 트리의 미커밋 변경 기준입니다. 아직 최종 커밋 메시지는 없습니다.

## 변경 사항
- **채팅 이벤트 분리**
  `global:chat` / `global:message`와 `room:chat` / `room:message`를 분리해 전체 채팅과 방 채팅의 범위를 명확히 나눴습니다.

- **채팅 범위 선택 UI 추가**
  멀티 로비 메시지 입력창 앞에 `전체` / `방` 선택 UI를 추가했습니다.

- **서버 검증 추가**
  빈 메시지, 200자 초과 메시지, room 권한 없는 채팅을 차단하고, 같은 socket의 1초 내 연속 채팅을 `CHAT_RATE_LIMITED`로 막도록 했습니다.

- **스크립트 인젝션 방어**
  로비 채팅 렌더링에서 `innerHTML` 조립을 제거하고 `textContent` / text node 기반으로 메시지를 출력하도록 변경했습니다. 기존 실험용 `chat.js`도 사용자 문자열을 HTML로 조립하지 않도록 정리했습니다.

- **테스트 보강**
  `testMultiplayerSocket.js`에 global 채팅 broadcast, room 채팅 broadcast, 권한 없는 room 채팅 차단, 빈 메시지/길이 제한, rate limit 검증 케이스를 추가했습니다.

- **채팅 소켓 파일 분리**
  서버 채팅 이벤트와 검증 로직을 `src/server/sockets/chatHandlers.js`로 분리하고, `multiplayerHandlers.js`는 room/game 이벤트 중심으로 유지했습니다.
  `sockets/index.js`는 연결 시 `registerChatHandlers(socketServer, clientSocket)`와 `registerMultiplayerHandlers(socketServer, clientSocket)`를 함께 등록합니다.

## 의미
- 채팅이 더 이상 단순 로컬 출력이 아니라 서버 검증과 broadcast를 거치는 실제 멀티 기능이 됐습니다.
- 사용자 입력은 서버와 클라이언트 양쪽에서 plain text로 다루는 기준이 생겼습니다.
- 서버 소켓 계층에서 chat과 multiplayer room/game 책임이 분리되어 다음 match/game 이벤트를 추가하기 쉬워졌습니다.

## 검증
- `node --test test/testMultiplayerSocket.js`
- `npm test`
- 총 `59`개 테스트 통과

---

# 2026년 6월 25일
`game:input` 1차 배관 추가

> 이 항목은 현재 작업 트리의 미커밋 변경 기준입니다. 아직 최종 커밋 메시지는 없습니다.

## 변경 사항
- **서버 `game:input` 이벤트 추가**
  `multiplayerHandlers.js`에서 `game:input`을 받아 `syncRoom(roomId, playerId)`로 room 참가자인지 확인한 뒤, 같은 room의 상대 socket에게 전달하도록 했습니다.

- **input action 검증 추가**
  서버에서 `move_left`, `move_right`, `soft_drop`, `rotate`, `hard_drop`, `hold`만 허용하고, 그 외 action은 `INVALID_ACTION`으로 차단합니다.

- **클라이언트 input 송신 추가**
  `roomClient.js`에 `sendGameInput`, `receiveGameInput`, `onGameInputResult`를 추가했습니다.
  `tetrisMulti.html`에서는 기존 로컬 입력 처리(`myGame.enqueueInput`)를 유지하면서 같은 action을 서버에도 전송합니다.

- **테스트 보강**
  `testMultiplayerSocket.js`에 `game:input` 정상 전달, room 참가자가 아닌 player 차단, 잘못된 action 차단 케이스를 추가했습니다.

## 의미
- 현재 단계는 서버 authoritative 게임 루프가 아니라 input 기반 구조로 가기 위한 첫 배관입니다.
- snapshot은 아직 상대 보드 표시용으로 유지합니다.
- 다음 단계에서는 서버 match state에 input log를 저장하고, 그 다음 서버가 input으로 상태를 계산해 authoritative snapshot을 내려주는 방향으로 확장합니다.

## 검증
- `node --test test/testMultiplayerSocket.js`
- `npm test`
- 총 `62`개 테스트 통과

---

# 2026년 6월 28일
멀티 게임 동기화 안정화: server bag, pieceIndex, snapshot correction, input 제한

> 이 항목은 현재 작업 트리의 미커밋 변경 기준입니다. 아직 최종 커밋 메시지는 없습니다.

## 변경 사항
- **server bag 기반 조각 공급**
  match 생성 시 player별 server bag chunks를 만들고, 멀티 게임 진입 시 각 runtime에 전달하도록 연결했습니다.
  클라이언트는 남은 server bag 수가 낮아지면 `game:bag:request`로 추가 chunk를 요청하고, 서버는 `game:bag:append`를 room에 broadcast합니다.

- **`pieceIndex` 기반 입력 동기화**
  조각이 새로 스폰될 때 runtime의 `pieceIndex`를 증가시키고, snapshot과 `game:input` payload에 포함했습니다.
  상대 runtime은 현재 조각의 `pieceIndex`와 맞지 않는 입력을 적용하지 않도록 제한했습니다.

- **snapshot correction 분리**
  `shouldCorrectSnapshot`과 `isSamePiece`를 `src/client/game/runtime/snapshotCorrection.js`로 분리했습니다.
  snapshot 보정 규칙은 다음 기준을 따릅니다.
  - 과거 `pieceIndex` snapshot은 무시
  - 미래 `pieceIndex` snapshot은 뒤처진 상대 보드를 따라잡기 위해 적용
  - 같은 `pieceIndex`에서는 `phase` 또는 `activePiece` 차이가 있을 때만 적용
  - `gameOver` snapshot은 예외적으로 적용

- **snapshot 전송 주기 조정**
  멀티 게임 snapshot 전송 주기를 100ms에서 500ms로 줄였습니다.
  현재 snapshot은 상대 보드의 주 표시 수단이 아니라 input 예측 실행이 어긋났을 때의 보정 수단으로 사용합니다.

- **상대 보드 예측 실행 정책 명시**
  `opponentGame`은 `autoStart: true`를 유지합니다.
  `autoStart: false` 실험에서는 상대 보드가 snapshot 도착 시점에만 움직여 크게 끊겨 보였으므로, 서버 authoritative runtime으로 전환하기 전까지는 input relay + snapshot correction 기반 예측 실행을 유지합니다.

- **과도 입력 제한**
  `enqueueInput()`이 같은 `tick + pieceIndex`에 입력을 최대 4개까지만 큐에 넣도록 제한했습니다.
  멀티 화면에서는 실제로 큐에 들어간 입력만 `sendGameInput()`으로 서버에 전송해, 내 보드와 상대 보드 입력 흐름이 달라지지 않게 했습니다.

- **테스트 보강**
  `testTetrisRuntime.js`에 `pieceIndex` 입력 필터링, snapshot의 `pieceIndex` 복원, 같은 tick 과도 입력 제한 테스트를 추가했습니다.
  `testSnapshotCorrection.js`를 추가해 snapshot 보정 규칙을 순수 함수 테스트로 고정했습니다.

## 의미
- 현재 멀티 게임은 `input relay + server bag + snapshot correction` 구조로 동작합니다.
- 상대 보드는 로컬에서 예측 실행하고, 어긋난 상태는 500ms snapshot으로 보정합니다.
- 아직 서버 authoritative 게임 루프는 아닙니다. 서버는 input을 검증/전달/inputLog 저장까지 수행하지만, input으로 직접 게임 상태를 계산하지는 않습니다.

## 검증
- `node --test test/testTetrisRuntime.js`
- `node --test test/testSnapshotCorrection.js`
- `npm test`
- 총 `82`개 테스트 통과

## 다음 후보
- 브라우저 2탭 기준 빠른 입력/안착/다음 블록 조작 회귀 검증 계속
- 서버가 input으로 game state를 계산할 수 있게 `step(state, input)` 경계 정리
- 서버 authoritative snapshot 전환 설계

# 2026-06-30

---

## placement_decision 로그 생성

### 목적

- 향후 PVE AI 선택 비교, 플레이 분석, 리플레이, 학습 데이터 생성을 위해 "플레이어가 한 조각을 어디에 두기로 결정했는지"를 이벤트 단위로 남길 수 있게 했다.
- 매 프레임 전체 상태를 저장하면 데이터가 너무 커지고 의미 있는 의사결정 단위를 찾기 어렵기 때문에, 우선 piece lock 시점만 기록 대상으로 삼았다.
- 이번 단계에서는 AI 판단, board metrics, ML 학습, DB 저장까지 확장하지 않고, `placement_decision` 로그 객체를 안정적으로 만드는 것에 집중했다.

### 변경 사항

- `createTetrisRuntime()`에 `placementDecisionRecorder` 옵션을 추가했다.
  - 런타임은 로그 객체를 만들기만 하고, 저장 방식은 외부 recorder가 결정한다.
  - 이 덕분에 싱글/멀티/테스트/서버 전송을 같은 런타임 구조에서 다룰 수 있다.
- piece lock 시점에 `placement_decision` 로그를 생성한다.
  - 실제 lock 흐름은 `seizeBlock()`에서 시작되고, 보드 병합은 `commitLockedPiece()`의 `lockPieceOnBoard()`에서 일어난다.
  - 로그 문맥은 보드 병합 전에 만들고, 최종 로그는 line clear와 score 갱신 이후 확정한다.
- `boardBefore`는 activePiece가 board에 merge되기 전 상태로 저장한다.
  - 즉, 현재 조각은 아직 board에 들어가지 않은 상태다.
  - 이후 AI가 "이 배치 전 보드가 어땠는지"를 평가할 수 있다.
- `boardAfter`는 piece merge와 line clear가 반영된 뒤 상태로 저장한다.
  - line clear가 발생하면 줄 삭제 이후의 최종 board가 들어간다.
  - 단순히 조각이 붙은 직후가 아니라, 실제 게임 규칙 처리가 끝난 결과를 남긴다.
- `selectedPlacement`는 board diff로 역산하지 않고, lock 직전 activePiece 기준으로 기록한다.
  - board diff로 계산하면 line clear, T-spin, top-out 같은 후처리 때문에 원래 위치를 잃을 수 있다.
  - 그래서 `pieceType`, `rotation`, `row`, `col`, `cells`를 lock 직전 조각 상태에서 직접 만든다.
- `inputSequence`는 현재 `playerId`와 `pieceIndex` 기준으로 실제 적용된 입력만 묶는다.
  - 입력 큐에 들어왔지만 현재 조각에 적용되지 않은 입력은 제외한다.
  - 이전 조각 입력이나 상대 player 입력이 섞이지 않도록 `pieceIndex`를 기준으로 분리한다.
- `placementResult`에 `linesCleared`, `scoreBefore`, `scoreAfter`, `scoreDelta`, `gameOver`를 기록한다.
  - 이후 AI 평가에서 "이 배치가 어떤 결과를 만들었는지"를 바로 비교할 수 있다.

### 의미

- 이제 한 조각의 결정 단위를 다음처럼 설명할 수 있다.
  1. 배치 전 보드 상태
  2. 어떤 조각을 어떤 입력 순서로 조작했는지
  3. 최종적으로 어디에 놓았는지
  4. 놓은 뒤 보드와 점수가 어떻게 바뀌었는지
- 이 구조는 나중에 heuristic AI, 리플레이, ML 데이터셋, LLM 코칭 리포트로 확장하기 위한 가장 작은 기반이다.
- 아직 서버 authoritative game state는 아니며, 현재는 클라이언트 런타임이 만든 의사결정 로그를 기록하는 단계다.

### 이번에 하지 않은 것

- PVE AI 선택 결과 저장
- board metrics 계산
- DB 저장
- 서버에서 game state 직접 계산
- JSONL 외 분석 파이프라인

검증:
- `npm test` 통과
- `git diff --check` 통과

## placement_decision JSONL 저장

### 목적

- 클라이언트에서 만든 `placement_decision` 로그를 서버 파일로 누적 저장할 수 있게 했다.
- 아직 DB나 분석 서버를 붙이기 전 단계이므로, 가장 단순하고 확인하기 쉬운 JSON Lines 파일을 사용했다.
- JSONL은 한 줄에 하나의 JSON object를 저장하므로, 나중에 로그를 줄 단위로 읽어 분석하거나 학습 데이터로 변환하기 쉽다.

### 변경 사항

- 클라이언트에 `src/client/net/logClient.js`를 추가했다.
  - `sendPlacementDecisionLog(roomId, playerId, log)`가 Socket.IO 이벤트 `game:log:placement_decision`으로 로그를 전송한다.
  - emit 중 예외가 나도 게임이 멈추지 않도록 `console.warn`만 남긴다.
- `tetrisMulti.html`에서 `placementDecisionRecorder`를 `sendPlacementDecisionLog()`에 연결했다.
  - 조각이 lock될 때마다 생성된 로그가 서버로 전송된다.
  - 서버 저장 결과는 `game:log:result`로 받을 수 있고, 실패해도 경고만 출력한다.
- 서버 소켓 핸들러에 `game:log:placement_decision` 이벤트를 추가했다.
  - 먼저 `syncRoom(roomId, playerId)`로 해당 player가 room에 속해 있는지 확인한다.
  - payload의 `playerId`와 log 내부 `playerId`가 다르면 저장하지 않는다.
  - 인증이 통과한 로그만 `logService`로 넘긴다.
- `src/server/services/logService.js`를 추가했다.
  - 로그 저장 흐름의 중심 계층이다.
  - validator를 먼저 호출하고, 통과한 로그만 repository에 넘긴다.
  - repository 저장 실패가 발생해도 예외를 밖으로 던지지 않고 warning과 실패 결과만 반환한다.
- `src/server/validators/gameLogValidator.js`를 추가했다.
  - `schemaVersion`, `eventType`, `playerId`, `gameId`, `pieceIndex`, `boardBefore`, `boardAfter`, `selectedPlacement`를 검증한다.
  - payload 크기가 제한을 넘으면 `LOG_PAYLOAD_TOO_LARGE`로 저장을 거부한다.
- `src/server/repositories/jsonlLogRepository.js`를 추가했다.
  - 기본 저장 경로는 `data/logs/game-events.jsonl`이다.
  - 저장 전 `data/logs` 디렉터리를 `recursive: true`로 생성한다.
  - `JSON.stringify(log) + "\n"` 형태로 append해서 한 줄에 하나의 JSON object만 저장한다.
- 런타임 로그 파일은 저장소 변경 목록에 계속 잡히지 않도록 `.gitignore`에 `data/logs/*.jsonl`을 추가했다.

### 저장 흐름

```text
tetris runtime
  -> placementDecisionRecorder(log)
  -> client/net/logClient.js
  -> Socket.IO game:log:placement_decision
  -> server/sockets/multiplayerHandlers.js
  -> server/services/logService.js
  -> server/validators/gameLogValidator.js
  -> server/repositories/jsonlLogRepository.js
  -> data/logs/game-events.jsonl
```

### 실패 처리

- 클라이언트 전송 실패:
  - `console.warn`만 남기고 게임 루프는 계속 진행한다.
- 서버 검증 실패:
  - 저장하지 않고 `game:log:result`로 실패 이유를 반환한다.
- 서버 파일 저장 실패:
  - 서버 프로세스를 죽이지 않고 warning만 남긴다.
  - 게임 진행과 Socket.IO room 흐름은 계속 유지된다.

### JSONL 예시

```json
{"eventType":"placement_decision","schemaVersion":1,"playerId":"sample-player","gameId":"sample-game","pieceIndex":1,"boardBefore":[[null]],"boardAfter":[["square"]],"selectedPlacement":{"pieceType":"square","rotation":0,"row":18,"col":4}}
```

### 의미

- 이제 멀티 게임 플레이 중 조각 배치 단위의 분석 로그를 서버에 남길 수 있다.
- 기존 `matchService`의 inputLog는 멀티 동기화/replay 준비용으로 유지하고, JSONL 로그는 AI/분석 데이터 수집용으로 분리했다.
- 두 로그의 목적이 다르기 때문에 하나로 합치지 않았다.
  - `matchService.inputLog`: 현재 match 내부에서 입력 순서를 추적
  - `game-events.jsonl`: 장기적으로 저장할 분석 이벤트

검증:
- `npm test` 통과
- `git diff --check` 통과
- 기본 경로 `data/logs/game-events.jsonl` append 확인

# 2026-07-01

---

## 멀티플레이 garbage cancel / combo / back-to-back / T-Spin 공격 규칙 추가

### 목적

- 멀티플레이에서 줄 삭제가 단순 점수 변화로 끝나지 않고 상대에게 공격으로 이어지게 했다.
- 상대에게서 받은 garbage가 즉시 올라오는 방식은 방어 타이밍을 만들 수 없어서, 다음 조각 lock 시점에 먼저 상쇄하고 남은 garbage만 적용하는 구조로 바꿨다.
- 향후 AI 학습/분석에서 "어떤 배치가 공격, 방어, 상쇄를 만들었는지"를 판단할 수 있도록 placement 결과에 공격 관련 값을 함께 기록했다.

### 변경 사항

- `src/client/game/core/garbage.js`에 공격량 계산 규칙을 확장했다.
  - Double: 1줄
  - Triple: 2줄
  - Tetris: 4줄
  - T-Spin Single: 2줄
  - T-Spin Double: 4줄
  - T-Spin Triple: 6줄
  - combo는 연속 line clear 단계에 따라 추가 garbage를 더한다.
  - back-to-back은 Tetris 또는 T-Spin clear가 연속될 때 1줄 보너스를 더한다.
- `createGameState()`에 `combo`, `backToBack` 상태를 추가했다.
  - `combo`는 첫 line clear를 0으로 기록하기 위해 초기값을 `-1`로 둔다.
  - line clear가 끊기면 combo는 다시 `-1`로 돌아간다.
  - back-to-back은 Tetris 또는 T-Spin clear가 이어질 때만 유지된다.
- snapshot 직렬화/복원에 `combo`, `backToBack`을 포함했다.
  - 멀티플레이 보정 시 공격 상태도 같이 맞출 수 있게 했다.
- runtime에 pending garbage queue를 추가했다.
  - `queueGarbageLines()`로 받은 garbage를 즉시 board에 올리지 않고 대기시킨다.
  - 조각이 lock될 때 내 공격량이 먼저 pending garbage를 상쇄한다.
  - 공격량이 더 크면 남은 공격만 상대에게 보낸다.
  - pending garbage가 더 크면 남은 garbage만 내 board 아래에서 올라온다.
- placement 결과에 공격/방어 값을 추가했다.
  - `rawAttackLines`: combo/back-to-back/T-Spin까지 계산한 원래 공격량
  - `attackLines`: pending garbage를 상쇄한 뒤 실제 상대에게 보낼 공격량
  - `incomingGarbageLines`: lock 시점에 대기 중이던 garbage 수
  - `canceledGarbageLines`: 내 공격으로 상쇄한 garbage 수
  - `appliedGarbageLines`: 상쇄 후 실제 내 board에 올라온 garbage 수
  - `combo`, `backToBack`, `isTSpin`
- `tetrisMulti.html`의 garbage 수신 흐름을 즉시 적용에서 queue 방식으로 바꿨다.
  - `game:garbage:append`를 받으면 local/opponent runtime 모두에 pending garbage로 넣는다.
  - 실제 적용은 해당 player의 다음 lock 시점에 일어난다.
- 서버의 `game:garbage:attack` 검증 최대값을 8줄에서 12줄로 늘렸다.
  - T-Spin Triple + combo + back-to-back 조합처럼 8줄을 넘을 수 있는 합법 공격을 막지 않기 위해서다.

### 의미

- 이제 멀티플레이 공격 흐름은 다음 순서로 읽을 수 있다.

```text
line clear / T-Spin
  -> rawAttackLines 계산
  -> pending garbage 먼저 상쇄
  -> 남은 attackLines만 상대에게 전송
  -> 남은 pending garbage만 내 board에 적용
```

- 이 구조는 "공격을 보냈다"와 "상대 공격을 방어했다"를 분리해서 기록한다.
- 즉, AI 분석에서는 단순히 줄을 많이 지운 배치뿐 아니라, 위험한 incoming garbage를 얼마나 상쇄했는지도 평가할 수 있다.

### 검증

- `node --test test/testGarbageRules.js test/testTetrisRuntime.js test/testMultiplayerSocket.js` 통과
  - 58개 테스트 통과
- `npm test` 통과
  - 124개 테스트 통과
- `git diff --check` 통과

---

# 2026년 7월 6일
최근 변경 사항 정리

## 멀티 MVP 안정화
- **input relay + server bag + snapshot correction 흐름 정착**
  멀티 게임은 Socket.IO 기반 2인 플레이, 입력 중계, 서버 bag 공급, snapshot correction을 조합해 MVP 시연 가능한 흐름으로 정리되었습니다.

- **snapshot timer 책임 분리**
  snapshot 전송, bag request, game over report를 helper로 나눠 `tetrisMulti.html`의 주기 처리 책임을 줄였습니다.

- **score/lines drift 보정 추가**
  hard drop 예측 차이로 생기던 score/lines 불일치를 snapshot correction에서 보정하도록 개선했습니다.

- **garbage attack/cancel/apply 흐름 정리**
  공격량 계산, garbage cancel, garbage 적용 계산을 core pure function으로 정리해 멀티 공격 흐름의 기준을 명확히 했습니다.

## 공격 판정과 placementResult 정리
- **T-Spin 판정 pure function 분리**
  `isTSpinLock()`을 `src/client/game/core/tSpin.js`로 분리해 lock 결과 분석과 공격 계산에서 재사용 가능한 형태로 만들었습니다.

- **combo/back-to-back 상태 전이 분리**
  `resolveAttackState()`를 `src/client/game/core/attackState.js`로 분리해 combo와 back-to-back 갱신 규칙을 core logic으로 고정했습니다.

- **placementResult 의미 문서화**
  `placementResult.backToBack`은 “이번 lock 이후 상태”가 아니라 “이번 공격 계산에 사용된 이전 B2B 상태”에 가깝다는 의미를 `PLAN.md`에 정리했습니다.

- **runtime 통합 테스트 보강**
  T-Spin Single, back-to-back Tetris bonus, combo bonus, 일반 line clear 후 B2B reset 등 공격 계산 결과를 runtime 테스트로 검증했습니다.

## 서버 payload 검증 강화
- **`game:garbage:attack` 상태 검증 추가**
  room이 `playing` 상태가 아닐 때 garbage attack을 broadcast하지 않도록 막았습니다.

- **`game:over` reason enum 제한**
  client가 임의 문자열 reason으로 match finish를 처리하지 못하도록 `top_out`, `garbage_overflow`, `leave`만 허용했습니다.

- **`game:snapshot` 최소 scalar schema 검증**
  `phase`, `pieceIndex`, `tick`, `score`, `lines`를 최소 검증해 snapshot correction에 쓰이는 핵심 값의 오염 가능성을 줄였습니다.

- **`game:input` 최소 검증 강화**
  action enum 외에 `tick`, `pieceIndex`가 0 이상 정수인지 확인하도록 했습니다.

- **playing 상태 제한 추가**
  `game:input`, `game:snapshot`, `game:bag:request`가 `playing` 상태에서만 처리되도록 정리했습니다.

- **placement decision log 검증 추가**
  `game:log:placement_decision`은 `waiting` 상태에서 저장하지 않고, 마지막 lock 로그 누락을 피하기 위해 `playing`/`finished`에서는 허용하도록 정리했습니다. `placementResult` scalar field도 얕게 검증합니다.

## core pure logic 추가 분리
- **top-out 판정 분리**
  `isPieceAboveTop(piece, blocks)`를 core로 분리해 lock 후 game over 판정의 서버 재사용 가능성을 높였습니다.

- **spawn piece 생성 분리**
  `createSpawnedPiece(pieceType, spawnRow, spawnCol)`를 `src/client/game/core/piece.js`로 분리했습니다.

- **hard drop row 계산 분리**
  `getHardDropRow(piece, canPlaceAt)`를 pure function으로 분리해 hard drop의 “도달 가능한 최하단 row 계산”만 독립적으로 테스트할 수 있게 했습니다.

- **input action intent 매핑 분리**
  `resolveInputMoveIntent(action)`을 `src/client/game/core/step.js`로 분리해 `move_left`, `move_right`, `soft_drop`, `rotate`를 runtime move intent로 바꾸는 규칙을 core에 고정했습니다.

- **board metrics helper 추가**
  AI 분석 준비용으로 board 상태를 수치화하는 helper 기반을 추가했습니다.

## server authoritative 준비
- **player별 authoritative state 초안 추가**
  `matchService.createMatch()`에서 player별 `state`를 생성하도록 추가했습니다. 아직 input 적용, snapshot broadcast, server tick loop는 붙이지 않았습니다.

- **client ESM core를 server CommonJS에서 로딩하는 bridge 추가**
  `gameCoreLoader.js`를 추가해 `resolveInputMoveIntent`, `resolveMoveAttempt`, `resolveMoveIntent`, `canPlacePiece`, `createEmptyBoard`, `BLOCKS`, `WALL_KICKS`를 cached dynamic import로 로딩할 수 있게 했습니다.

- **server player state input 적용 함수 추가**
  `applyServerInputToPlayerState(playerState, input, gameCore)`를 추가해 `move_left`, `move_right`, `soft_drop`, `rotate`를 서버 state에 적용할 수 있게 했습니다. `hard_drop`, `hold`, lock, spawn, score, garbage는 아직 보류 상태입니다.

- **match player state wrapper 추가**
  `applyInputToMatchPlayerState(roomId, playerId, input, gameCore)`를 추가해 match/player를 찾아 해당 player의 server state에 input 1개를 적용할 수 있게 했습니다. 아직 `game:input` socket handler에는 연결하지 않았습니다.

## 현재 의미
- 멀티 MVP는 client prediction + input relay + server bag + snapshot correction 구조로 안정화되었습니다.
- 서버는 아직 완전 authoritative는 아니지만, player별 state를 들고 client core 판정을 재사용해 input을 적용하기 시작할 수 있는 기반이 생겼습니다.
- AI 기능으로 넘어가기 위해 필요한 “서버 기준 placement/result log”의 전 단계가 준비되었습니다.

## 다음 우선순위
- 서버에서 한 player의 조각 lifecycle을 test-only로 먼저 완성합니다.
  - spawn
  - hard drop
  - lock
  - line clear
  - score
  - next spawn
- 이후 hold, garbage, game over, socket 연결, authoritative snapshot 순서로 확장합니다.

## 검증
- 각 단계별 단위 테스트와 runtime/socket 통합 테스트를 보강했습니다.
- 최근 기준 `npm test`와 `git diff --check` 통과 상태로 정리되었습니다.

---

# 2026년 7월 9일
server authoritative 전환 작업 정리

## 큰 방향 전환

- 멀티플레이 구조를 기존 `client prediction + input relay + client snapshot relay` 중심에서 `server authoritative state + server snapshot` 중심으로 옮기기 시작했습니다.
- 기존 목표였던 "클라이언트가 서로 snapshot을 주고받고 서버가 중계하는 구조"를 줄이고, 서버가 계산한 `game:authoritative:snapshot`을 내려주는 방향으로 정리했습니다.
- 단, 내 보드는 여전히 즉각적인 조작감을 위해 client prediction을 유지하고, 서버 snapshot은 보수적인 correction 후보로만 적용합니다.

```text
이전 흐름:
client input
  -> local runtime prediction
  -> game:input relay
  -> 상대 client prediction
  -> client game:snapshot relay/correction

현재 전환 흐름:
client input
  -> local runtime prediction
  -> game:input
  -> server authoritativeState 적용
  -> game:authoritative:snapshot emit
  -> 상대 board는 server snapshot 적용
  -> 내 board는 필요한 경우에만 보수적 correction
```

## server authoritative state와 input 처리

- `matchService`의 player별 게임 상태 이름을 `authoritativeState`로 정리했습니다.
  - client runtime의 `gameState`와 서버 기준 상태를 구분하기 위한 이름입니다.
  - snapshot payload나 client 상태 이름은 바꾸지 않았습니다.
- `createMatch()`에서 각 player의 `bagChunks`를 기준으로 `authoritativeState.pieceQueue`를 초기화합니다.
  - 첫 조각은 즉시 `activePiece` / `pendingPiece`로 올립니다.
  - `pieceIndex`는 첫 조각을 이미 소비한 상태라 `1`부터 시작합니다.
  - hard drop 시점의 lazy spawn은 제거했습니다.
- `applyAuthoritativeInput(authoritativeState, input, gameCore)`를 server gameplay의 public entry로 정리했습니다.
  - 처리 action:
    - `move_left`
    - `move_right`
    - `soft_drop`
    - `rotate`
    - `hard_drop`
    - `hold`
  - 기존 `applyHardDropInput()`은 외부 entry가 아니라 내부 helper가 되었습니다.
- `applyAuthoritativeInputToMatchPlayerState(roomId, playerId, input, gameCore)`를 match 단위 진입점으로 정리했습니다.
  - `pieceIndex` mismatch면 state를 변경하지 않고 실패 반환합니다.
  - socket relay와 input log는 MVP 호환을 위해 유지하되, stale input은 authoritative state에는 반영하지 않습니다.

## 서버 lock / 공격 / garbage 계산

- server authoritative lock 경로에서 다음 계산을 처리합니다.
  - hard drop score
  - line clear score
  - `lines`
  - `combo`
  - `backToBack`
  - T-Spin
  - `rawAttackLines`
  - `attackLines`
  - incoming garbage cancel
  - 남은 pending garbage apply
  - next spawn
- `placementResult.backToBack`은 기존 문서화한 의미를 유지합니다.
  - "이번 lock 이후 상태"가 아니라 "이번 공격 계산에 사용된 이전 B2B 상태"입니다.
  - 저장 상태는 `authoritativeState.backToBack = nextBackToBack`으로 갱신합니다.
- top-out lock에서는 line clear, attack, T-Spin no-line score를 만들지 않도록 정리했습니다.
  - `placementResult.gameOver: true`
  - `linesCleared: 0`
  - `rawAttackLines: 0`
  - `attackLines: 0`
  - `nextPiece: null`
- 조각 spawn / hold swap 후에는 `lastActionWasRotation`을 `false`로 reset합니다.
  - 이전 조각의 rotate 상태가 다음 T 조각의 T-Spin 판정으로 새는 문제를 막기 위함입니다.

## server authoritative snapshot

- `getAuthoritativePlayerSnapshot(roomId, playerId)`를 추가해 서버 내부 state 복사본을 조회할 수 있게 했습니다.
  - `board`, `activePiece`, `pendingPiece`, `pieceQueue`, `pendingGarbageQueue` 등 내부 확인에 필요한 값을 포함합니다.
  - 원본 `authoritativeState`를 직접 반환하지 않고 복사본을 반환합니다.
- `getAuthoritativePlayerSnapshotDto(roomId, playerId)`를 추가했습니다.
  - client `applySnapshot()` 후보 형태에 맞춰 `currentTick` 대신 `tick`을 노출합니다.
  - DTO에서는 `pendingPiece`, `pendingGarbageQueue`, `lastActionWasRotation` 같은 서버 내부 필드는 제외했습니다.
- 서버 `game:input` 처리 후 authoritative apply가 성공하면 `game:authoritative:snapshot`을 room 전체에 emit합니다.
  - payload 형태:

```js
{
    roomId,
    playerId,
    snapshot,
}
```

- `roomClient.js`에 `receiveAuthoritativeSnapshot(handler)`를 추가해 client가 새 snapshot channel을 받을 수 있게 했습니다.

## 멀티 페이지 책임 분리

- `tetrisMulti.html`에서 게임 세션 구성 책임을 분리했습니다.
  - 새 모듈: `src/client/game/entry/multiplayerGameSession.js`
- `tetrisMulti.html`에 남긴 책임:
  - sessionStorage에서 room/player 정보 복원
  - host/guest role 계산
  - DOM element 조회
  - player label 설정
  - `startMultiplayerGame()` 호출
  - match finish UI
  - lobby/home 이동
  - pagehide cleanup
- `multiplayerGameSession.js`로 옮긴 책임:
  - local/opponent `createTetrisRuntime()` 생성
  - keyboard input relay
  - server bag request / append
  - authoritative snapshot 수신
  - runtime cleanup handle 반환

## client snapshot relay 제거와 authoritative 적용

- 기존 client-driven `game:snapshot` 송신/수신 경로를 제거했습니다.
  - client가 만든 snapshot을 서버가 상대에게 중계하는 구조를 더 이상 사용하지 않습니다.
  - legacy `game:snapshot`은 테스트에서 더 이상 상대에게 전달되지 않는 것으로 고정했습니다.
- 상대 보드는 `game:authoritative:snapshot`만 적용하도록 변경했습니다.
  - `opponentGame.init({ autoStart: false, ... })`
  - 상대 `game:input` relay를 받아 `opponentGame.enqueueInput()`으로 예측 실행하던 경로를 제거했습니다.
- 내 보드는 server snapshot으로 무조건 덮지 않습니다.
  - own snapshot은 기본적으로 `pendingGarbageLines` 표시만 갱신합니다.
  - `phase: "gameOver"` snapshot은 full apply합니다.
  - `pendingGarbageLines`가 감소했고 board가 달라진 snapshot은 server garbage가 실제 board에 적용된 결과로 보고 full apply합니다.
  - local phase가 `lineClearing`이면 gameOver가 아닌 full apply는 막습니다.
  - 단순 `pieceIndex` ahead만으로는 내 보드를 즉시 보정하지 않습니다.

## legacy client-driven event 정리

- client 송신 API에서 다음 경로를 제거했습니다.
  - `sendGameSnapshot()`
  - `receiveSnapshot()`
  - `onGameSnapshotResult()`
  - `sendGarbageAttack()`
  - `onGarbageResult()`
  - `sendGameOver()`
  - `onGameOverResult()`
- `placementDecisionRecorder()`는 분석용 placement log만 보냅니다.
  - garbage attack은 client가 선언하지 않고 server lock 결과를 따릅니다.
- `heartbeatTimer`는 이제 server bag request만 유지합니다.
  - client가 `phase: "gameOver"`를 감지해도 `game:over`를 emit하지 않습니다.
- server의 legacy event는 match 결과를 바꾸지 않는 방향으로 테스트가 유지됩니다.
  - legacy `game:snapshot`
  - legacy `game:garbage:attack`
  - legacy `game:over`

## server authoritative ticker

- `applyAuthoritativeGravityStep(authoritativeState, gameCore)`를 추가했습니다.
  - 서버가 player state에 gravity 1회를 적용합니다.
  - 이동 성공 시 `currentTick`을 증가시킵니다.
  - 아래가 막히면 기존 lock/spawn helper를 재사용합니다.
  - `phase !== "playing"`이면 state를 변경하지 않습니다.
- `applyGravityStepToMatchPlayerState(roomId, playerId, gameCore)` wrapper를 추가했습니다.
  - match/player lookup만 담당하고 실제 gravity 처리는 `applyAuthoritativeGravityStep()`에 위임합니다.
- `authoritativeTickerService`를 추가했습니다.
  - room별 ticker lifecycle을 관리합니다.
  - timer는 100ms마다 돌지만, gravity/snapshot은 500ms 누적 기준으로 실행합니다.
  - `room:start` 성공 후 ticker를 시작합니다.
  - `game:leave`와 authoritative match finish 시 ticker를 정리합니다.
  - playing 중 disconnect는 재입장 여지를 위해 ticker를 멈추지 않습니다.
- ticker 경로에서도 lock 결과의 `attackLines`를 상대 `pendingGarbageQueue`에 추가하고 target player의 authoritative snapshot을 즉시 emit합니다.
- `game:garbage:append`는 gameplay state 변경 경로로 사용하지 않습니다.

## authoritative match finish 정리

- client `game:over` report를 제거하고, match finish 소유권을 server authoritative 결과로 옮겼습니다.
- input 경로와 ticker 경로에서 gameOver가 발생할 수 있어, 공통 helper를 추가했습니다.
  - 새 파일: `src/server/services/authoritativeMatchFinish.js`
  - 함수: `finishAuthoritativeMatch(...)`
- `finishAuthoritativeMatch()`가 담당하는 side effect:
  - `finishGame(roomId, loserPlayerId, "top_out")`
  - room ticker stop
  - `match:finish` emit
  - `deleteMatch(roomId)`
  - `game_over` log 저장
- `finishGame()`이 `GAME_NOT_PLAYING`을 반환하면 이미 처리된 finish로 보고 중복 emit/log를 만들지 않습니다.
- `game_over` log는 match 삭제 전에 생성해 `roomId-createdAt` 형태의 gameId를 보존합니다.

## 테스트 보강

- server gameplay 단위 테스트를 보강했습니다.
  - `applyAuthoritativeInput()` action 전체
  - hard drop lock/score/line clear
  - hold / hold swap / same drop hold 실패
  - combo / back-to-back / T-Spin attack scalar
  - garbage cancel / garbage apply
  - top-out lock
  - gravity step
- match service 테스트를 보강했습니다.
  - authoritative state 초기화
  - pieceQueue와 bagChunks 동기화
  - `pieceIndex` mismatch 차단
  - authoritative snapshot DTO
  - gravity wrapper
  - pending garbage append
- socket 테스트를 보강했습니다.
  - input relay 유지 + authoritative state apply
  - stale input은 relay/inputLog는 유지하되 authoritative state는 변경하지 않음
  - authoritative snapshot emit
  - legacy snapshot/garbage/gameOver 차단
  - authoritative gameOver finish/log/ticker stop
- client session 테스트를 보강했습니다.
  - heartbeat가 `game:snapshot` / `game:over`를 보내지 않음
  - 내 keyboard input은 `game:input`으로 전송됨
  - legacy snapshot은 상대 보드를 덮지 않음
  - 상대 `game:input` relay는 opponent runtime을 움직이지 않음
  - 내 authoritative snapshot은 보수적 조건을 통과한 경우에만 적용됨
- ticker service 테스트를 추가했습니다.
  - room ticker start/stop
  - 500ms 누적 후 gravity/snapshot 실행
  - target authoritative snapshot emit
  - gameOver finish/log
  - stop 후 restart 시 accumulator 초기화
  - finish 중복 방지

## 현재 의미

- 멀티플레이는 더 이상 client snapshot relay를 중심으로 동작하지 않습니다.
- 상대 보드는 server authoritative snapshot을 단일 기준으로 삼습니다.
- 내 보드는 조작감을 위해 client prediction을 유지하되, gameOver와 server garbage apply correction만 제한적으로 받아들입니다.
- game over / match finish는 client report가 아니라 server authoritative lock/tick 결과가 결정합니다.
- garbage 원천은 server `authoritativeState.pendingGarbageQueue`이며, client는 `pendingGarbageLines`를 표시용으로 받습니다.

## 아직 남은 확인

- **2탭 수동 회귀**
  - `start -> input -> attack -> garbage -> top-out -> match finish -> lobby/rejoin` 흐름은 실제 브라우저 2탭에서 확인해야 합니다.
- **상대 보드 line clear 표시용 effect**
  - 정확한 gameplay 로직이 아니라 presentation effect로 별도 검토합니다.
  - 소리는 제외합니다.
- **휴리스틱 PVE AI 준비**
  - placement decision log와 board metric을 기준으로 PVE AI 선택 후보를 정리합니다.

## 검증

- 최근 작업 단위에서 다음 검증을 반복했습니다.
  - `node --test test/testPlayerGameplayStep.js`
  - `node --test test/testMatchService.js`
  - `node --test test/testMultiplayerSocket.js`
  - `node --test test/testMultiplayerGameSession.js`
  - `node --test test/testAuthoritativeTickerService.js`
  - `npm test -- --test-reporter=dot`
  - `git diff --check`

## 다음 우선순위

1. 2탭 수동 회귀
2. 상대 보드 line clear 표시용 effect 여부 결정
3. `placementGenerator` / `simulatePlacement` / `heuristicEvaluator` 설계
4. 커밋/문서 최종 정리

---
# 2026년 7월 10일

---

## AI 문서와 boardMetrics 상태 동기화

- `src/client/game/core/boardMetrics.js`가 이미 구현된 순수 board metric 기반임을 문서에 반영했다.
- `test/testBoardMetrics.js`가 empty board, complete line, hole, bumpiness, height, mutation 방지를 검증한다는 점을 기록했다.
- 다음 AI 구현 순서를 `placementGenerator` -> `simulatePlacement` -> `heuristicEvaluator` -> PVE AI Player로 정리했다.
- PVE AI는 추천 코치가 아니라 실제 AI 상대이며, 현재 우선순위는 ML 학습이 아니라 휴리스틱 PVE AI와 로그 축적이라고 명시했다.
- Python AI 서버, 강화학습, LLM 코칭 리포트는 후순위로 유지했다.
- `boardMetrics`가 현재 `src/client/game/core`에 있는 이유와, 필요해지면 나중에 `shared` 계층으로 옮길 수 있다는 기준을 적었다.
- 현재 `npm test` 기준 전체 275개 테스트 통과 상태를 확인했다.

---

## Server Authoritative 멀티 MVP 전환 정리

### 핵심 변화

- 멀티플레이 동기화 기준을 기존 client-driven snapshot relay에서 server authoritative snapshot 중심으로 전환했다.
- 서버가 player별 `authoritativeState`를 들고, `game:input`과 server gravity ticker를 통해 상태를 갱신한다.
- 상대 보드는 더 이상 상대 input relay나 client snapshot을 예측 실행하지 않고, `game:authoritative:snapshot`만 적용한다.
- 내 보드는 조작감을 위해 client prediction을 유지하되, server snapshot은 제한적으로만 적용한다.

### 제거/축소된 legacy client-driven 경로

- client가 보내던 `game:snapshot` 송신/수신 흐름을 제거했다.
- client가 공격량을 직접 선언하던 `game:garbage:attack` 흐름을 제거했다.
- client가 패배를 직접 보고하던 `game:over` 흐름을 제거했다.
- `game:garbage:append`는 더 이상 client runtime queue를 변경하지 않는다.
- garbage, game over, match finish는 server authoritative lock/tick 결과를 따른다.

### Server authoritative state

- `matchService`가 player별 `authoritativeState`를 보관한다.
- 초기 match 생성 시 server bag chunk에서 첫 조각을 즉시 spawn한다.
- server state는 다음을 포함한다.
  - `board`
  - `activePiece`
  - `pendingPiece`
  - `pieceQueue`
  - `holdPieceType`
  - `score`
  - `lines`
  - `phase`
  - `combo`
  - `backToBack`
  - `pieceIndex`
  - `pendingGarbageQueue`
- `applyAuthoritativeInput()`는 `move_left`, `move_right`, `soft_drop`, `rotate`, `hard_drop`, `hold`를 단일 public entry로 처리한다.
- lock 경로에서 line clear, score, combo, B2B, T-Spin, garbage cancel/apply, top-out을 server state에 반영한다.

### Authoritative ticker

- `authoritativeTickerService`를 추가했다.
- room별 ticker는 100ms마다 깨어나지만, gravity step은 500ms 누적 기준으로 처리한다.
- event loop가 밀려도 callback당 gravity step은 최대 1회로 제한한다.
- ticker 경로에서도 lock 결과의 attack/cancel/garbage/gameOver를 처리한다.
- room이 더 이상 playing이 아니거나 match가 사라지면 ticker를 정리한다.

### Authoritative snapshot

- 서버는 `game:authoritative:snapshot`을 room에 emit한다.
- snapshot DTO는 client 적용 후보로 다음을 포함한다.
  - `board`
  - `activePiece`
  - `pieceQueue`
  - `holdPieceType`
  - `holdUsedThisDrop`
  - `score`
  - `lines`
  - `phase`
  - `combo`
  - `backToBack`
  - `tick`
  - `pieceIndex`
  - `pendingGarbageLines`
- `pendingGarbageQueue` 자체는 DTO에 노출하지 않고, 표시용 scalar인 `pendingGarbageLines`만 내려준다.
- 공격자가 lock으로 garbage를 만들면 target player의 snapshot도 즉시 emit한다.

### Client 적용 정책

- 상대 보드는 `opponentGame.applySnapshot(snapshot)`으로 server snapshot을 full apply한다.
- 내 보드는 기본적으로 local prediction을 우선한다.
- `game:join:result`에 player별 client snapshot DTO를 포함해, game page 진입 시 server가 먼저 진행한 state와 양쪽 runtime을 초기 정렬한다.
- 내 초기 snapshot은 gravity를 재개하고, 상대 초기 snapshot은 snapshot-only 상태를 유지한다.
- 내 playerId의 snapshot은 `pendingGarbageLines` 표시를 갱신하면서 다음 조건에서만 full apply한다.
  - `snapshot.phase === "gameOver"`
  - garbage 적용으로 `pendingGarbageLines`가 감소하고 server board가 local board와 다른 경우
  - 같은 `pieceIndex`인데 settled board가 다른 경우
  - server/local `pieceIndex` 차이가 2 이상인 경우
  - 같은 방향의 `pieceIndex` 차이 1이 750ms 이상 유지되는 경우
- local phase가 `lineClearing`이면 non-gameOver full apply를 보류해 line clear effect를 보호한다.
- active piece의 `pieceType`, `row`, `col`, `rotation` 차이와 snapshot `tick` 차이는 움직이는 조각의 일시적인 prediction 차이로 보고 own correction 판단에서 제외한다.
- own full apply 후 phase가 `playing`이면 gravity를 재개한다. 상대 보드는 계속 독립 gravity를 실행하지 않는다.
- authoritative `pieceQueue`를 적용할 때 client runtime의 숨은 server bag queue를 비워 같은 조각이 중복 공급되지 않게 한다.

### Prediction drift와 입력 반응 안정화

- A가 보는 A의 local board와 B가 보는 A의 authoritative board가 장시간 달라지는 문제를 보완했다.
- server input 적용이 `PIECE_INDEX_MISMATCH`로 실패하면 authoritative state는 변경하지 않고 현재 player snapshot을 즉시 room에 emit한다.
- sender에도 `game:input:result`로 mismatch reason을 반환해 실패를 조용히 삼키지 않는다.
- 초기 correction은 snapshot 2회 연속 차이를 persistent drift로 판단했지만, server가 모든 성공한 input 뒤에도 snapshot을 보내므로 빠른 키 입력에서 과도한 full apply가 발생할 수 있었다.
- 이를 `{ key, startedAtMs }` 기반 시간 정책으로 변경했다.
  - 750ms 미만의 한 조각 차이는 local prediction을 유지한다.
  - gap 방향이 바뀌거나 snapshot이 다시 일치하면 drift timer를 초기화한다.
  - 빠른 좌우 이동, soft drop, 회전 중 active piece 차이는 own board를 덮어쓰지 않는다.
- 이 정책으로 local 입력 반응을 유지하면서, lock 이후 settled board와 piece 순번은 server state로 다시 수렴하도록 했다.

### Match finish와 cleanup

- `finishAuthoritativeMatch()`를 추가해 input 경로와 ticker 경로의 gameOver side effect를 한 곳으로 모았다.
- 공통 처리 순서:
  1. `finishGame()`
  2. `game_over` log 생성용 match 정보 확보
  3. ticker stop
  4. `match:finish` emit
  5. `deleteMatch(roomId)`
  6. `game_over` log 저장
- 중복 finish는 `ALREADY_FINISHED`로 처리하고 emit/log/delete를 반복하지 않는다.

### Server 안정화

- `roomId` 생성 시 충돌을 감지하고 최대 5회 재시도한다.
- 재시도 실패 시 `ROOM_ID_GENERATION_FAILED`를 반환한다.
- `matchService.deleteMatch(roomId)`를 추가했다.
- `game:leave` 성공 시 match를 정리한다.
- 정상 authoritative gameOver finish에서도 match를 정리한다.
- player별 `inputLog`는 최대 1000개로 제한한다.
- `nextInputSequence`로 오래된 로그가 잘려도 sequence 중복을 막는다.

### 테스트/검증

- 주요 검증 명령:
  - `node --test test/testMultiplayerGameSession.js`
  - `node --test test/testTetrisRuntime.js`
  - `node --test test/testMultiplayerSocket.js`
  - `node --test test/testAuthoritativeTickerService.js`
  - `node --test test/testMatchService.js`
  - `node --test test/testRoomService.js`
  - `npm test -- --test-reporter=dot`
  - `git diff --check`
- 자동 테스트 기준으로 server authoritative 멀티 MVP 핵심 흐름은 닫힌 상태다.
- `scripts/verify.sh` 기준 전체 275개 테스트가 통과했다.
- 초기 join snapshot 정렬, `PIECE_INDEX_MISMATCH` 복구, settled board 수렴, 750ms piece gap 경계, rapid input over-correction 방지를 자동 테스트로 고정했다.
- 포트폴리오 시연 완료 판정은 2탭 수동 회귀 통과 후로 둔다.

### 남은 확인

- 2탭에서 다음 흐름을 최종 확인해야 한다.
  - room create/join/start
  - 양쪽 입력 반응
  - 좌우 이동/soft drop/회전 연속 입력 중 own board가 되돌아가거나 끊기지 않는지
  - 상대 보드 authoritative snapshot 표시
  - hard drop과 lock 이후 A가 보는 A board와 B가 보는 A board가 다시 수렴하는지
  - 내 line clear effect
  - incoming garbage 표시와 실제 board 적용
  - top-out/gameOver/match finish
  - lobby 복귀/restart/rejoin
- AI 기능은 이 수동 회귀가 통과된 뒤 시작한다.

---

# 2026년 7월 14일

---

## 상대 보드 line clear presentation 동기화

- server authoritative lock 결과에 gameplay state와 분리된 `presentationEffect`를 추가했다.
- line clear 직전 board와 삭제 대상 row를 기존 `game:authoritative:snapshot` payload에 선택적으로 포함한다.
- 상대 runtime은 authoritative snapshot을 먼저 적용한 뒤 line clear presentation만 재생한다.
- presentation은 전달받은 board 복사본만 렌더링하고 authoritative board, active piece, phase, score, input queue를 변경하지 않는다.
- 상대 화면에서는 line clear 효과음을 재생하지 않는다.
- effect의 `playerId`, `pieceIndex`, `id`를 기준으로 own-player effect, 중복 effect, 오래된 effect를 차단한다.
- input lock과 ticker gravity lock 모두 같은 presentation 경로를 사용한다.

## Local prediction correction 안정화

- own authoritative snapshot이 대기 중인 local input을 덮지 않도록 correction 적용을 다음 snapshot까지 보류한다.
- snapshot의 `tick`이 local tick보다 과거여도 runtime tick을 되감지 않도록 단조 증가 규칙을 적용했다.
- playing snapshot을 full apply한 뒤 중단된 input loop와 gravity를 다시 시작할 수 있게 보완했다.
- snapshot correction 직후 이전 lock score 문맥이 다음 조각으로 누수되지 않도록 `pendingLockScoreBefore`를 초기화한다.
- 빠른 좌우 이동, 회전, soft drop 중 local prediction이 반복적으로 되돌아가는 현상을 줄이면서 settled board correction은 유지한다.

## 휴리스틱 PVE 기본 흐름

- PVE room mode와 `heuristic_ai` player type을 추가했다.
- 로비에서 PVP 방 생성과 AI 대전을 구분해 시작할 수 있다.
- PVE room은 human host와 heuristic AI player를 함께 생성하며 외부 guest 참가를 허용하지 않는다.
- human socket이 AI playerId로 input을 보내는 경로를 차단했다.
- server authoritative ticker가 human player에는 gravity step을, heuristic AI에는 AI turn을 실행한다.
- AI 판단 실패나 legal placement 부재도 server authoritative game over와 match finish 흐름으로 연결한다.

## 휴리스틱 AI 순수 모듈

- `src/client/game/ai/heuristic`에 다음 순수 모듈을 추가했다.
  - `placementGenerator.js`
  - `simulatePlacement.js`
  - `heuristicEvaluator.js`
  - `placementLogAnalysis.js`
- placement 후보 생성, 가상 board 적용, line clear 반영, board metric 평가를 DOM/Canvas/Socket.IO 없이 실행한다.
- 휴리스틱 평가는 다음 metric을 사용한다.
  - lines cleared
  - holes
  - aggregate height
  - bumpiness
  - max height
- 동일한 입력에서 후보 순서와 최종 선택이 같도록 score 이후 동점 처리 기준을 고정했다.
- AI 판단 결과는 `selectedPlacement`, score, candidate count, 평가 근거를 함께 반환한다.

## Reachability planner

- 기존 회전/열별 직선 hard drop 후보를 실제 입력으로 도달 가능한 후보 탐색으로 확장했다.
- 새 모듈: `src/client/game/ai/heuristic/reachablePlacementPlanner.js`
- BFS 상태 key는 `pieceType:rotation:row:col`을 사용한다.
- 고정 action 탐색 순서:
  1. `move_left`
  2. `move_right`
  3. `rotate`
  4. `soft_drop`
- 각 도달 상태에서 마지막 `hard_drop`을 붙여 `{ placement, plannedActions }` 후보를 만든다.
- 이동 intent는 `resolveInputMoveIntent()`, 충돌과 SRS wall kick은 `resolveMoveAttempt()`를 재사용한다.
- 동일 final placement는 BFS에서 처음 발견한 최단 경로 하나만 유지한다.
- 같은 길이의 경로는 고정 action 순서로 결정해 결과를 재현할 수 있게 했다.
- 장애물 아래 tuck, wall kick, 좌우 이동, 회전이 필요한 placement도 실제 authoritative input replay로 검증했다.
- `heuristicEvaluator`는 reachable 후보만 평가하고 decision에 `plannedActions`를 포함한다.

## Human placement log 의미 보정

- reachability planner는 BFS 시작 위치가 필요하므로 human placement log의 `activePiece` 의미를 바로잡았다.
- `runtime.decisionStartPiece`에 gameplay state와 분리된 분석용 조각 시작 상태를 보관한다.
- 판단 시작 상태는 다음 경계에서 갱신한다.
  - 일반 spawn
  - hold 후 incoming piece spawn
  - own authoritative snapshot full correction
- placement log 필드 의미:
  - `activePiece`: spawn 또는 correction 직후 판단 시작 상태
  - `selectedPlacement`: 실제 최종 locked 위치
- 새 조각 spawn, init/reset, game over, destroy에서 이전 판단 시작 상태가 누수되지 않게 정리했다.
- 판단 시작 상태가 없으면 locked piece를 BFS 시작점으로 대신 사용하지 않는다.
- 이 경우 부정확한 `aiComparison`을 생성하지 않고 `schemaVersion: 1` legacy log로 fallback한다.

## Placement log schema와 분석 데이터

- feature-ready human/heuristic AI placement log는 `schemaVersion: 2`를 사용한다.
- 공통 분석 필드:
  - `source`
  - `modelType`
  - `metricsBefore`
  - `metricsAfter`
  - `evaluation`
- human 로그는 같은 board와 판단 시작 조각을 기준으로 heuristic 선택과 실제 선택을 비교한 `aiComparison`을 기록한다.
- heuristic AI 로그는 `source: "heuristic_ai"`, `modelType: "heuristic"`을 기록한다.
- validator는 schema version, board shape, placement, metric, evaluation, source/model 조합과 human `aiComparison`을 검증한다.
- schema v1은 legacy 호환을 위해 유지하지만 feature-ready 데이터셋에서는 제외 또는 migration 대상으로 둔다.

## 현재 AI 실행 경계

- reachability planner가 만든 `plannedActions`는 현재 decision 결과에만 포함된다.
- PVE AI는 아직 `selectedPlacement`를 server authoritative placement 경로로 직접 적용한다.
- AI placement log의 `inputSequence`는 아직 빈 배열이다.
- 다음 단계는 `plannedActions`를 server authoritative input 경로로 하나씩 실행하는 AI action executor다.
- executor에서 실제 성공한 action만 `inputSequence`에 기록해야 하며, 계획했지만 실패하거나 폐기된 action은 학습 데이터에 넣지 않는다.
- 아직 구현하지 않은 항목:
  - AI action queue
  - action별 authoritative snapshot
  - AI action cadence
  - `pieceIndex` mismatch 시 plan 폐기와 재계획
  - direct placement 경로 제거

## 문서 정리

- 프로젝트 진입용 `README.md`를 추가했다.
- `docs/architecture/current-project-architecture-report.md`에 현재 client/server authoritative/PVE/로그 구조를 정리했다.
- `PLAN.md`, `QnA.md`, `docs/ai-ml/strategy/heuristic-ai-design.md`, `docs/ai-ml/strategy/game-log-dataset-policy.md`, `docs/archive/ai-ml/plans/ml-dataset-plan.md`를 당시 구현 상태에 맞춰 갱신했다.
- LLM은 게임 판단 원천이 아니라 분석 결과를 설명하는 후순위 코칭 계층으로 유지한다.

## 테스트와 검증

- line clear presentation의 gameplay state 비변경과 무음 재생을 검증했다.
- local prediction correction에서 pending input 보호, tick 단조 증가, input loop 복구를 검증했다.
- PVE room lifecycle, AI player input 차단, ticker integration, AI game over를 검증했다.
- placement generation, simulation, heuristic evaluation, placement log analysis를 순수 테스트로 고정했다.
- reachability planner의 wall kick, tuck, 최단 경로, 결정론, mutation 방지, authoritative action replay를 검증했다.
- human 로그의 일반 spawn, hold, correction, 연속 piece, fallback 의미를 검증했다.
- `bash scripts/verify.sh` 기준 전체 348개 테스트가 통과했다.
- 기존 `MODULE_TYPELESS_PACKAGE_JSON` 경고는 남아 있지만 테스트 실패는 아니다.

---

# 2026년 7월 15일

---

## Authoritative input sequence와 rollback 방지

- 빠른 이동이나 회전 후 lock 직전에 own authoritative snapshot이 local prediction을 이전 위치로 되돌리는 문제를 수정했다.
- client input마다 1부터 증가하는 `clientSequence`를 부여하고, server player metadata에 `lastProcessedClientSequence`를 저장한다.
- `lastProcessedClientSequence`는 gameplay state가 아니라 input 처리 완료 acknowledgment이므로 `authoritativeState`와 분리했다.
- reconnect 시 initial authoritative snapshot의 마지막 처리 sequence 다음 값부터 input sequence를 재개한다.
- client는 server acknowledgment 전 입력을 `pendingServerInputs`로 관리하고, 미처리 입력이 있으면 own snapshot full correction을 보류한다.
- pending input이 모두 처리된 뒤에만 기존 own snapshot correction 정책으로 deferred snapshot을 다시 평가한다.
- 최신 acknowledged sequence보다 오래된 deferred snapshot은 폐기하고 다음 authoritative snapshot을 기다린다.
- `gameOver` snapshot은 pending input 여부와 관계없이 즉시 적용한다.

## Server input 처리 경계 강화

- 같은 socket의 `game:input`을 직렬 처리해 input 순서가 authoritative apply 순서와 일치하도록 했다.
- 중복되거나 역순인 `clientSequence`는 `recordInput()`과 상대 relay 전에 `CLIENT_SEQUENCE_OUT_OF_ORDER`로 거부한다.
- `PIECE_INDEX_MISMATCH`는 gameplay state를 변경하지 않지만 해당 sequence를 처리 완료로 acknowledgment한다.
- authoritative core 로딩 또는 input 적용 중 내부 예외가 발생하면 현재 snapshot과 `AUTHORITATIVE_INPUT_FAILED` result를 반환한다.
- 내부 예외도 terminal failure로 acknowledgment해 client pending input이 영구적으로 남지 않게 했다.
- `game:input:result`와 authoritative snapshot에 `clientSequence` 또는 `lastProcessedClientSequence`를 포함해 client가 처리 완료 경계를 확인할 수 있게 했다.

## 테스트와 검증

- local input queue가 비어도 server acknowledgment 전 stale own snapshot이 prediction을 되감지 않는지 검증했다.
- 최신 acknowledgment snapshot 적용, 오래된 deferred snapshot 폐기, reconnect sequence 재개를 검증했다.
- 중복·역순 input이 input log와 상대 relay, authoritative state를 변경하지 않는지 검증했다.
- authoritative 내부 예외가 sequence를 acknowledgment하고 현재 snapshot과 실패 result를 반환하는지 검증했다.
- `bash scripts/verify.sh` 기준 전체 397개 테스트가 통과했다.
- 수정 JavaScript 파일의 `node --check`와 `git diff --check`가 통과했다.
- production game event log의 line count와 SHA-256이 테스트 전후 동일함을 확인했다.
- 실제 브라우저에서는 빠른 좌우 이동, 회전, soft drop, hard drop과 lock 직전 rollback이 사라졌는지 2탭 수동 회귀 확인이 남아 있다.

---

# 2026년 7월 16일

---

## Authoritative rollback과 lock timing 안정화

- local에서 성공한 입력만 server에 전송하도록 runtime input outcome 계약을 추가했다.
- browser input에 `expectedTransform`을 포함해 이동·회전 후 `soft_drop` 또는 `hard_drop`이 server의 이전 위치에서 실행되는 prediction divergence를 lock 전에 감지한다.
- divergence는 `PREDICTION_DIVERGED`와 최신 authoritative snapshot으로 응답하고, client는 일반 750ms correction을 기다리지 않고 즉시 재동기화한다.
- room 전체가 공유하던 gravity 누적 시간을 player별 timing으로 분리했다.
- spawn, hold, hard drop, soft-drop lock, line clear 이후 해당 player의 gravity timing만 초기화한다.
- server와 client 모두 첫 blocked automatic gravity에서는 grounded 상태만 기록하고, 같은 조각의 다음 blocked gravity에서 lock하도록 맞췄다.
- socket input과 ticker gravity는 player별 authoritative mutation queue를 공유해 먼저 등록된 mutation 순서를 보존한다.
- 한 player의 queue 대기나 gravity 예외가 다른 player의 ticker 진행을 막지 않도록 room ticker를 player별 작업과 `Promise.allSettled()` 경계로 정리했다.
- 빠른 이동·회전 직후 hard drop, 높은 board, jagged surface, gravity-first 경합을 server/service/socket/runtime 테스트로 고정했다.

## Authoritative placement log 신뢰성

- local lock 직후 로그를 바로 저장하지 않고 server terminal input이 실제 placement를 commit했는지 확인한 뒤 저장한다.
- runtime과 `game:input:result`에 `placementCommitted` 계약을 추가했다.
- placement log에 `authoritativeClientSequence`, `authoritativePieceIndex`를 기록해 local 판단과 server commit lineage를 연결한다.
- terminal input 실패, forced resync, game over, session cleanup에서는 저장 대기 중인 phantom placement log를 폐기한다.
- server validator가 lineage 필드 쌍과 piece index 일치를 검증한다.
- test Socket.IO logger는 no-op 또는 spy를 주입해 `npm test`가 production JSONL을 오염시키지 않게 했다.

## PVE AI action executor와 난이도

- reachability planner의 `plannedActions`를 AI plan에 저장하고 ticker cadence마다 authoritative input을 최대 하나씩 실행한다.
- AI도 human과 같은 `applyAuthoritativeInputToMatchPlayerState()` 경로로 이동, 회전, soft drop, hard drop, lock을 처리한다.
- 성공한 실제 action만 AI placement log의 `inputSequence`에 기록한다.
- terminal placement를 즉시 적용하던 direct placement production API와 전용 테스트를 제거했다.
- Normal AI는 terminal hard drop 전에 최대 5회의 soft drop을 실행해 이동 과정을 화면에 노출한다.
- Hard AI는 planner의 terminal hard drop을 빠르게 실행한다.
- hard-drop 점수, line clear, garbage, combo/B2B/T-Spin, game over는 기존 authoritative gameplay side effect를 그대로 사용한다.
- AI plan 생성, 폐기, stale piece index 재계획, action cadence, snapshot 순서와 최종 placement 일치를 테스트로 고정했다.

## Playwright PVP/PVE 회귀 게이트

- 독립 browser context 2개를 사용하는 Playwright 멀티플레이 E2E를 추가했다.
- room 생성·참가·host 권한·채팅·게임 session·game over·로비 복귀를 실제 Socket.IO와 canvas 기준으로 검증한다.
- PVP rollback spec은 양쪽 player의 빠른 이동·회전·soft drop·hard drop 이후 source와 observer board fingerprint가 계속 일치하는지 확인한다.
- 한 번 rollback된 뒤 다시 수렴하는 경우도 실패하도록 committed board fingerprint를 연속 authoritative snapshot 동안 추적한다.
- PVE E2E는 Normal/Hard AI action 진행, human 입력, 양쪽 gravity, garbage, top-out, 로비 복귀와 재시작을 검증한다.
- line clear, garbage, game over와 AI의 T-Spin/B2B 준비 경로를 authoritative snapshot과 canvas 상태로 확인한다.
- E2E 로그는 `GAME_EVENTS_LOG_PATH`로 `test-results/e2e-game-events.jsonl`에 격리하고 production log를 변경하지 않는다.

## Placement dataset builder와 exporter

- schema v2 placement log에서 모든 reachable candidate를 다시 생성하는 결정론적 dataset builder를 추가했다.
- candidate마다 board metric 전후 값, delta, 실제 선택 label, planned actions와 heuristic baseline을 기록한다.
- dataset split은 candidate row가 아니라 `gameId` 단위로 수행해 train/validation leakage를 막는다.
- Node 전용 exporter가 production JSONL을 읽어 train, validation, rejected JSONL과 manifest를 생성한다.
- export policy에 `winner-only`, `all-completed`, source filter, minimum piece index, finish type, player prefix 제외를 추가했다.
- Human 난이도는 같은 game의 AI metadata에서 보강하며, 명시값과 추론값이 충돌하면 `AMBIGUOUS_AI_DIFFICULTY`로 거부한다.
- test와 E2E 로그를 production 학습 로그에서 분리하고, 실제 export 전후 원본 SHA-256이 동일한지 검증한다.

## Placement ML dataset schema v2와 평가 계약

- dataset schema v2에 candidate simulation 결과인 `candidateResult.linesCleared`, `candidateResult.gameOver`를 추가했다.
- feature schema v1은 다음 16개 값을 고정 순서로 추출한다.
  - lines cleared
  - game over flag
  - aggregate height, max height, holes, bumpiness delta
  - column height delta 10개
- heuristic score, winner 정보, finish type, AI difficulty는 feature에서 제외하고 평가 segmentation metadata로만 유지한다.
- `(gameId, playerId, pieceIndex)`를 decision group으로 묶고 최소 2개 후보, 정확히 하나의 선택 label, 고유 placement와 동일 context를 검증한다.
- scorer의 모든 candidate score 존재 여부와 finite 값을 검증해 잘못된 모델 출력을 canonical tie-break로 숨기지 않게 했다.
- seeded random은 `seed + decisionKey + placementKey`로 전체 후보 순위를 결정적으로 만든다.
- Leave-One-Game-Out aggregate는 각 held-out fold prediction만 합산해 학습 데이터 재평가 leakage를 제거했다.

### Human dataset v2 결과

- 완료 game: 13개
- accepted human decision: 554개
- candidate row: 18,950개
- decision당 평균 후보: 34.21개
- decision group rejection: 0개
- JSON parse failure: 0개
- train/validation gameId leakage: 0개
- Human 승리 game은 1개이므로 winner segment는 참고 수치로만 사용한다.

| 모델 | Top-1 | Top-3 | MRR |
| --- | ---: | ---: | ---: |
| Heuristic | 0.5000 | 0.8087 | 0.6694 |
| Seeded random | 0.0379 | 0.0993 | 0.1327 |

## JavaScript Pairwise Linear Ranker 실험

- 외부 ML dependency 없이 16개 feature를 사용하는 결정론적 Pairwise Linear Ranker baseline을 구현했다.
- 각 decision에서 선택 후보와 모든 미선택 후보의 표준화 feature 차이를 만들고 pairwise logistic loss를 최소화한다.
- 후보가 많은 decision이 학습을 지배하지 않도록 decision별 pair weight 합을 1로 맞춘다.
- fold마다 train candidate로만 scaler를 fit하고 validation candidate는 변환과 score 계산에만 사용한다.
- fixed full-batch gradient descent, L2 regularization, canonical ordering으로 같은 입력과 설정에서 같은 artifact를 생성한다.
- 전체 데이터 final model은 artifact 생성용으로만 사용하고, 성능은 13-fold held-out LOGO prediction으로만 보고한다.
- `model.json`과 `evaluation.json`은 source dataset, feature schema, training pipeline hash와 재현 config를 포함한다.
- 모델은 Human placement 선택 모방 실험이며, 더 강한 gameplay AI임을 의미하지 않는다.

### Pairwise Ranker 결과

| 모델 | Top-1 | Top-3 | MRR | 평균 선택 순위 |
| --- | ---: | ---: | ---: | ---: |
| Heuristic | 0.5000 | 0.8087 | 0.6694 | 2.7256 |
| Pairwise LOGO | 0.4585 | 0.7744 | 0.6330 | 3.0126 |
| Seeded random | 0.0379 | 0.0993 | 0.1327 | 17.8051 |

- Pairwise model은 random보다 충분히 학습됐지만 heuristic baseline에는 미달했다.
- 가장 큰 음수 weight는 holes였으며, correlated feature의 선형 계수이므로 개별 weight를 게임 규칙으로 해석하지 않는다.
- 현재 데이터는 13게임, winner 1게임으로 작고 fold별 편차도 커서 PVE runtime 연결은 보류한다.
- JavaScript trainer는 이후 Python 구현의 reference baseline과 Node inference 계약으로 유지할 수 있다.

## Python 학습 스택 결정 전 상태

- 초기 장기 방향은 Python에서 오프라인 학습하고 Node.js가 `model.json`을 읽어 추론하는 구조다.
- 현재 JavaScript ranker는 평가 계약을 빠르게 검증하기 위한 dependency-free baseline이며 Python 학습을 대체하는 최종 선택은 아니다.
- 현재 로컬 환경은 Apple Silicon macOS와 Miniconda Python 3.13.2다.
- 공통 라이브러리 호환성을 고려한 다음 검증 후보는 별도 Python 3.12 환경이다.
- 첫 Python 학습 후보는 작은 tabular dataset과 sample weighting에 적합한 scikit-learn이다.
- PyTorch는 board tensor나 비선형 ranking model이 필요할 때 후속 후보로 두고, TensorFlow는 현재 범위에서 제외한다.
- 다음 작업은 Python 3.12 + scikit-learn 격리 환경에서 동일 feature, pair weighting, scaler와 13-fold LOGO를 재현하고 JavaScript baseline과 parity를 비교하는 것이다.

## 검증과 현재 판단

- dataset schema, feature extraction, decision grouping, evaluator와 Pairwise Ranker 테스트가 추가됐다.
- JavaScript Pairwise Ranker 구현 시 `bash scripts/verify.sh` 기준 전체 507개 테스트가 통과했다.
- model 및 evaluation artifact를 같은 명령으로 두 번 생성했을 때 각각 동일한 SHA-256을 확인했다.
- production game event log와 source dataset의 checksum과 line count는 학습 전후 동일했다.
- 현재 Pairwise model은 PVE에 연결하지 않으며 `runtimeIntegration: false`를 유지한다.
- 다음 단계는 Python 학습 스택 기술 검증이며, Python AI server나 실시간 serving은 아직 도입하지 않는다.

---

# 2026년 7월 17일

## Migration Goal 0 기준선 안정화

- 최신 main `3b1329e84c8269c984e23e10eaf7f11c8b170690`에서 `codex/stabilize-migration-baseline-v2`를 만들었다.
- 기존 `fe8dabf`의 고유 baseline 테스트 변경만 재적용했다.
- main에 이미 동등 패치 `bf04a4e`로 반영된 `cbfc882` Python parity는 재적용하지 않았다.
- Vite, React, TypeScript, Zod, PostgreSQL과 새 package는 추가하지 않았다.

## 싱글과 rollback 관찰력

- `e2e/singlePlayer.spec.js`가 테스트 전용 고정 RNG로 비정사각형 T 조각을 준비하고 Playwright clock으로 자동 중력을 분리한다.
- 이동은 동일 Canvas cell 집합의 열 이동, 회전은 T 조각의 cell 배치 변화, soft drop은 행 이동, hard drop은 하단 고정 cell과 화면 score 증가로 각각 독립 검증한다.
- 키 입력 호출 자체, production debug global과 gameplay API 노출은 assertion 근거로 사용하지 않는다.
- multiplayer WebSocket monitor가 outgoing `game:input`의 `clientSequence`를 기록한다.
- rollback test는 첫 4개 입력과 전체 6개 입력이 실제 전송된 뒤 board 수렴과 두 authoritative snapshot tick 동안의 안정성을 판정한다.
- production gameplay 코드, correction 조건, snapshot 주기와 Socket.IO protocol은 변경하지 않았다.

## 승인된 worktree 경로 호환성 예외

- Codex-managed worktree의 절대 경로에 포함된 `.codex`를 Express `send@1.2.1`이 dotfile 경로로 판단해 root `sendFile()`이 404를 반환했다.
- 사용자 승인에 따라 `src/server/init.js`의 root `sendFile()` 한 줄만 상대 경로와 기존 `STATIC_ROOT`를 사용하도록 변경했다.
- `dotfiles: "allow"`, redirect, Playwright readiness 우회와 서버 구조 리팩토링은 하지 않았다.
- 호환성 수정은 baseline E2E 변경과 별도 커밋으로 분리했다.

## 검증 결과

- `.codex` worktree HTTP smoke: `/`, `/pages/index.html`, `/styles/style.css` 모두 200
- 호환성 수정만 적용한 기존 Playwright: 14/14 통과
- 싱글과 rollback 5회 반복: 10/10 통과
- 전체 Playwright: 15/15 통과
- `bash scripts/verify.sh`: Git diff check와 Node test 519/519 통과
- Node `v22.18.0`, npm `10.9.3`을 Goal 0 기준선 환경으로 기록했다.
- single E2E 리뷰 정정 후 반복 검증은 10/10, 전체 Playwright는 15/15, Node test는 519/519가 다시 통과했다.

## 남은 위험

- rollback 검증은 local Chromium과 고정 입력 시나리오 기준이다.
- packet loss, 높은 외부 latency, 장시간 soak와 다른 browser engine은 미검증이다.
- Goal 0이 main에 반영되고 같은 gate가 재검증되기 전에는 Goal 1을 시작하지 않는다.

---

# 2026년 7월 18일

---

## Python-native placement ML 실험 경로 확정

- 기존 JavaScript 학습 실험을 계속 복제하지 않고 Python Notebook을 새 실험의 단일 경로로 정했다.
- JavaScript는 authoritative 게임 규칙, candidate 생성과 최종 Node inference 경계만 담당한다.
- Python은 dataset JSONL을 직접 읽어 feature, V4 pair, scaler, 학습과 평가를 수행한다.
- 단일 fold parity에서 feature, scaler, pair, weight, rank와 metric이 허용오차 `1e-12` 이내로 일치했다.
- sklearn과 기존 JavaScript 결과 차이는 데이터 계약이 아니라 optimizer 종료점 차이임을 확인했다.

## 13게임과 26게임 LOGO 평가

| Dataset | Decision | Candidate | Top-1 | MRR |
| --- | ---: | ---: | ---: | ---: |
| 13게임 | 554 | 18,950 | 0.463899 | 0.636154 |
| 26게임 | 1,158 | 39,375 | 0.484456 | 0.645290 |

- 모든 fold에서 validation game을 train과 scaler fit에서 제외했다.
- 13게임은 `13 / 13`, 26게임은 `26 / 26` fold가 수렴했다.
- 데이터 확대 후에도 selected-feature 중복과 fold 편차가 커서 이 결과만으로 모델을 동결하지 않았다.
- 이 metric은 Human placement 선택 모방 성능이며 생존, 공격과 승률을 의미하지 않는다.

## Occupied-cell alias 원인 분석

- 26게임 dataset의 zero-difference pair `1,010`개와 영향 decision `670`개를 조사했다.
- `1,010`개 모두 occupied-cell 집합이 같았고, rotation과 pivot 표현만 다른 동일 물리 placement였다.
- geometry feature를 더 넣어 해결할 문제가 아니므로 새 feature 추가를 중단했다.
- 같은 occupied-cell candidate를 하나의 physical class로 묶는 representation을 정의했다.

## V0~V4 pair-weight 분해

- V0 raw candidate부터 V4 physical-class 대표 row까지 한 변수씩 분리해 비교했다.
- zero-difference pair 제거 자체는 metric을 바꾸지 않았다.
- physical-class Micro MRR 하락 약 `0.001153`은 row compression이 아니라 pair-weight 재분배로 설명됐다.
- V3와 V4의 rank와 metric은 같았고 V4가 더 적은 row와 pair로 같은 의미를 표현했다.
- 이 결과로 V4를 다음 확장 평가의 representation 후보로 선택했다.

## 26게임 학습과 신규 49게임 temporal holdout

- 기존 26게임만 학습에 사용하고 이후 수집된 신규 49게임은 평가에만 사용했다.
- choice-required physical-class decision `2,320`개에서 V4는 V0보다 Top-1이 `1`개 많았다.
- MRR은 `0.7263681329`에서 `0.7265167713`으로 `0.0001486385` 증가했다.
- 49게임 중 V4 개선 3게임, 동일 43게임, 악화 3게임으로 metric 차이는 사실상 매우 작았다.
- 성능 우월성이 아니라 generator alias 수와 무관한 physical-class 의미를 근거로 `adopt_v4`를 결정했다.

## 반복 실험 하네스

- Notebook 구현·smoke, 사용자 full 실행, 결과 분석과 동결 감사를 서로 다른 MODE로 분리했다.
- 긴 실험 프롬프트 대신 `ai-harness/ml-experiments/`의 공통 계약과 실험 명세 하나를 사용한다.
- source checksum, gameId leakage, train-only scaler, 결정성, ignored evidence 보존을 공통 gate로 고정했다.
- 상세 실험 과정과 재현 명령은 [AI 실험 로그](docs/ai-ml/experiments/ai-experiments-log.md)에 정리했다.

## 현재 의미

- Python 실험 파이프라인과 V4 representation의 기술 계약은 검증됐다.
- 아직 강한 gameplay AI나 production 모델을 만든 단계는 아니었다.
- 다음 검증은 과거 dataset을 반복 평가하는 대신 이후 수집된 시간 순서 cohort에서 진행하기로 했다.

---

# 2026년 7월 20일

---

## 대용량 dataset streaming export

- 누적 125게임 export에서 JSONL 전체를 한 문자열로 합쳐 Node 최대 문자열 길이를 넘는 문제를 확인했다.
- dataset 형식은 JSONL로 유지하고 exporter만 row 단위 streaming write로 변경했다.
- CSV 전환이나 날짜별 logger 분할 없이 기존 schema와 downstream 코드를 보존했다.
- live log와 기존 immutable dataset checksum은 실행 전후 동일했다.

## 고정 75게임 모델의 신규 50게임 평가

- 75게임으로 학습한 scaler와 coefficient를 고정하고 이후 신규 50게임을 재학습 없이 평가했다.
- 신규 cohort는 `2,202` decision과 `74,324` candidate이며 base/new gameId leakage는 0이었다.

| Metric | 결과 |
| --- | ---: |
| Top-1 | 60.31% |
| Top-3 | 89.65% |
| MRR | 0.756290 |
| 평균 선택 순위 | 1.9387 |

- Normal과 Hard의 Top-1과 MRR이 비슷해 난이도별 temporal 안정성을 확인했다.
- Line-clear 선택지가 있던 decision의 Top-1은 `66.36%`, MRR은 `0.788960`이었다.
- accepted candidate에 `gameOver=true` 사례가 없어 game-over 회피는 별도 안전성 계약으로 검증하기로 했다.
- 결과를 `temporal_holdout_passed`, `keep_v4`, `ready_to_freeze`로 마감했다.

## 125게임 V4 candidate trainer

- 동결된 16-feature, V4 weighting, StandardScaler와 Logistic Regression 계약을 Python CLI trainer로 추출했다.
- 누적 125게임에서 `5,682` decision, `192,129` candidate, `123,130` V4 pair를 사용했다.
- physical alternative가 없는 pairless decision은 4개였고 `5,678`개 decision이 학습에 기여했다.
- 두 번 학습한 model과 training report가 각각 byte-identical했다.
- model SHA-256은 `ff64b0d3e4cd9eb6c6d7920f2cbe961f1d70e4c90ccc69a5d9ab8bcd410cb33d`다.
- 이 artifact는 `canonicalArtifact=false`, `productionIntegration=false`이며 training loss는 held-out 성능 증거로 사용하지 않았다.

## Reference inference와 game-over safety

- Python reference scorer가 artifact schema, 16-feature 순서, scaler와 coefficient를 검증하도록 했다.
- 동일 occupied-cell alias를 하나의 physical class로 묶고 Unicode code-point 순으로 대표와 tie-break를 결정했다.
- 안전한 class가 있으면 score와 관계없이 `gameOver=true` class를 ranking에서 제외한다.
- 모든 class가 game-over이면 결정적 fallback과 `unavoidableGameOver=true`를 반환한다.
- JavaScript offline scorer가 Python과 최대 절대오차 `8.88e-16`으로 일치했다.

## Dev-only PVE 연결과 사용자 체험 기능

- 기존 heuristic candidate generator, planner와 authoritative action executor를 그대로 재사용했다.
- 사용자가 `내 선택 모방 AI (실험)`을 명시적으로 고른 경우에만 V4를 요청한다.
- 모델 누락, JSON 오류, SHA·schema 불일치와 scorer 실패는 기존 heuristic으로 fallback한다.
- 화면에 `실험 AI · 동작 중` 또는 fallback 상태를 표시하고 game lifecycle log에 실제 policy와 model SHA를 남긴다.
- V4가 선택한 placement는 Human 또는 heuristic training log로 저장하지 않아 provenance를 보호한다.
- 기본 PVE 정책은 계속 heuristic이며 별도 AI server, DB와 model manager는 추가하지 않았다.

## 30×500 gameplay screening

- heuristic과 V4를 같은 30개 seed stream, 최대 500 placement로 비교했다.
- safety event, invalid decision과 model fallback은 모두 0이었다.
- heuristic은 `30 / 30`, V4는 `27 / 30` stream에서 500 placement horizon에 도달했다.
- 사전 기준이 horizon 차이 3개까지 pass였으므로 `gameplay_screening_passed`였지만 정확히 경계값이었다.
- V4는 stream `004`, `009`, `025`에서만 game-over됐고 holes와 max height가 더 높았으며 attack/100도 낮았다.
- 상세 수치와 종료 판단은 [gameplay benchmark 결과](ai-harness/runs/placement-v4-pve-gameplay-benchmark-analyze-result-2026-07-20.md)에 보존했다.

## 최종 판단과 main 통합

- 프로그램 상태는 `imitation_only_not_gameplay_ready`로 종료했다.
- production 결정은 `keep_heuristic_default`다.
- V4는 Human placement imitation, offline ranking과 opt-in Experimental PVE 체험 기능으로만 유지한다.
- “나를 완전히 모방한다” 또는 “heuristic보다 강하다”는 표현은 사용하지 않는다.
- 추가 100-stream, hybrid, 재학습과 production 기본값 변경은 새 질문과 성공 기준 없이 진행하지 않는다.
- Experimental PVE 기능 commit `231d217`과 AI 작업 이력을 merge commit `76ade21`을 통해 main에 통합했다.
- 향후 개선 방향은 [AI 전체 계획](docs/ai-ml/strategy/ai-plan.md)의 Human imitation Track과 Gameplay policy Track으로 분리했다.

## 검증

- main 병합 상태에서 `npm run verify:ml`: Node 34개, Python 115개 통과
- `bash scripts/verify.sh`: 537개 중 536개 통과, skip 1, 실패 0
- 실제 브라우저에서 `My Imitation AI (Experimental)`과 `실험 AI · 동작 중` 표시 확인
- 브라우저 console error 0
- bundled experimental model SHA-256 일치

## Migration Goal 1 후보 완료

- local `main@2d4d66e`에서 Node `24.18.0`, Vite `8.1.5`, TypeScript `7.0.2` 기반을 추가했다.
- `src/client`의 index, lobby, single, multiplayer 네 HTML을 Vite multi-page build로 구성하고 production output을 `dist/client`로 분리했다.
- client/server/test `tsconfig` 경계와 `allowJs` 공존을 추가하고 client theme leaf 하나를 TypeScript로 전환했다.
- 개발 Vite proxy와 production Express static 경계를 분리했으며 production start는 build나 devDependency 설치를 수행하지 않는다.
- root에서 single/lobby로 실제 click 이동하는 Playwright 회귀를 추가했다.
- Node 24에서 typecheck, build, Node test 542개와 Playwright 16개를 검증했다. 기존 조건부 Node test 1개는 skip이며 첫 Playwright 실행의 기존 PVE timing 실패는 단독, 전체와 3회 반복 재실행에서 통과했다.
- production dependency만 설치한 HTTP smoke에서 네 page, build asset과 Socket.IO client를 확인했고 source map은 노출되지 않았다.
- gameplay 규칙, Socket.IO event 의미, session 보안과 dataset schema는 변경하지 않았다.

---

# 2026년 7월 21일

---

## Migration Goal 1 main 반영

- Vite + TypeScript 기반과 리뷰 보완을 main에 반영했다.
- Node `24.18.0`, Vite `8.1.5`, TypeScript `7.0.2`와 `dist/client` production build 경계를 유지한다.
- 기존 JavaScript는 `allowJs`로 공존하고 client theme leaf 하나만 TypeScript로 전환했다.
- React, root ESM 전환과 server 전체 TypeScript 변환은 다음 Goal로 넘겼다.
- Goal 2는 Goal 1 최종 commit `21d191f`을 포함한 clean main에서 시작했다.

## Migration Goal 2 player session 보안

- client payload의 `playerId`를 신원 증명으로 사용하던 경계를 제거했다.
- 서버가 256-bit CSPRNG token과 UUID playerId를 발급하고 token은 SHA-256 digest만 memory에 저장한다.
- browser는 versioned credential을 `sessionStorage` 하나에 저장하고 reconnect마다 token과 generation을 회전한다.
- newest socket wins 정책으로 이전 socket 권한을 즉시 폐기하고, active socket이 없을 때만 직전 token을 60초 안에 한 번 복구할 수 있다.
- partial, malformed, invalid, expired와 replayed credential은 조용히 새 identity로 바꾸지 않고 terminal auth 경계로 처리한다.

## Reconnect와 room lifecycle

- 일시적인 transport disconnect에는 30초 grace를 적용한다.
- lobby reconnect는 `room:sync`, game reconnect는 `game:join`으로 최신 authoritative 상태를 다시 받는다.
- playing player가 grace 안에 돌아오지 않으면 `disconnect_timeout`으로 match를 종료한 뒤 loser를 제거한다.
- `io server disconnect`는 자동 재연결되지 않는 terminal 상태로 구분하고 사용자에게 새로고침을 안내한다.
- stale socket의 queued input과 placement log는 side effect 직전에 active socket과 generation을 다시 확인한다.
- disconnect 시 Socket.IO reconnect send buffer를 비워 이전 generation mutation이 새 연결에서 실행되지 않게 했다.

## Socket ownership과 공개 보안 경계

- room, game, bag, placement log와 chat mutation의 identity를 모두 active socket session에서 파생한다.
- client가 보낸 playerId와 nickname은 인증 근거로 사용하지 않는다.
- 한 player는 하나의 room에만 속하며 playing 중 `room:leave`는 거부하고 명시적 `game:leave`만 허용한다.
- public room DTO는 whitelist 필드만 반환하고 token, digest, generation, socketId와 expiry를 노출하지 않는다.
- production은 exact `SOCKET_ALLOWED_ORIGINS` 없이는 시작하지 않으며 CORS와 Engine.IO가 같은 allowlist를 사용한다.
- payload 상한은 512KiB, socket별 outstanding game input 상한은 120개로 고정했다.
- session, lifecycle, input, bag, chat과 placement log에 서로 독립된 in-memory rate bucket을 적용했다.

## Goal 2 검증과 남은 위험

- Node `24.18.0`에서 typecheck와 44-module production build가 통과했다.
- Node test는 556개 중 555개 통과, 기존 조건부 1개 skip, 실패 0이었다.
- Chromium Playwright는 session 발급·rotation·replay, duplicate tab, reload, reconnect, Origin, DTO, disconnect grace와 기존 PVP/PVE/single을 포함해 24/24 통과했다.
- production HTTP smoke에서 주요 page, Socket.IO client와 built asset이 모두 HTTP 200을 반환했다.
- session, rate limiter, room과 match는 단일 Node process memory에 있으므로 server restart와 multi-instance 공유는 아직 지원하지 않는다.
- TLS termination, Redis, WebKit/Firefox, 장시간 abuse·network soak와 CSP는 후속 Goal 범위로 남겼다.

## 배포 전 게임 로그 용량 감사

- 현재 `data/logs/game-events.jsonl`은 130게임, 17,636줄, 약 82.7MiB다.
- placement decision이 17,378줄로 전체의 약 98.5%이며 게임당 원본 로그는 평균 약 0.67MiB다.
- 현재 repository는 하나의 JSONL 파일에 계속 append하고 총 용량, rotation과 retention 상한이 없다.
- 현재 exporter도 단일 파일 하나를 `readFile()`로 메모리에 올리며 rotated shard와 gzip 입력은 지원하지 않는다.
- 실제 로그를 gzip으로 측정했을 때 약 4.1MiB로 줄어 약 95% 압축 효과를 확인했다.

## 로그 운영 결정

- 단일 instance 배포에서는 `GAME_EVENTS_LOG_PATH`를 영속 volume으로 지정한다.
- 운영 도구에서 일 단위와 50~100MiB 크기 상한을 함께 적용해 rename 기반으로 rotation한다.
- 닫힌 shard는 gzip으로 압축하고 서버에는 최근 30~90일만 보관한다.
- 장기 학습 원본은 object storage에 checksum과 함께 보관하고 삭제 전에 immutable dataset snapshot을 생성한다.
- 다음 학습 시점에만 exporter를 여러 `.jsonl`과 `.jsonl.gz` shard의 순차 streaming 입력으로 확장한다.
- 현재 압축 효과가 충분하므로 CSV 전환, payload schema 축소, DB와 별도 logging framework는 추가하지 않았다.
- ephemeral filesystem 또는 multi-instance 배포가 확정되면 로컬 JSONL 대신 공용 object storage나 Goal 9~10의 PostgreSQL 경계를 검토한다.

## Migration Goal 3 Socket 계약과 Zod 검증

- `zod@4.4.3`을 exact production dependency로 추가하고 handshake, client→server 12개, server→client 16개 event 계약을 `src/shared/socketContracts.mjs`에 통합했다.
- wire payload와 parse 이후 payload 타입은 `z.input`과 `z.output`에서 파생해 runtime schema와 타입 선언이 서로 다른 계약으로 어긋나지 않게 했다.
- 서버는 active session과 rate limit 확인 뒤 service 호출 전에 C2S payload를 검증하고, browser는 모든 application S2C event를 `roomClient`의 공통 검증 경계에서 처리한다.
- invalid payload는 기존 result channel의 `INVALID_PAYLOAD`로만 응답하며 raw payload, token, Zod issue와 stack을 외부 응답이나 production log에 남기지 않는다.
- placement log의 기존 256KiB 상한, private-field 차단과 domain validator를 유지하고, 충분한 bag queue에는 추가 mutation 없이 `BAG_QUEUE_SUFFICIENT`를 반환하도록 보완했다.
- Goal 3 최종 commit `79042e8`까지 main에 반영했으며 session, reconnect, room ownership과 gameplay protocol 의미는 유지했다.

## Goal 3 검증과 남은 위험

- Node `24.18.0`에서 typecheck, 124-module build와 Node test 571개 중 570개 통과, 기존 조건부 1개 skip을 확인했다.
- Chromium Playwright는 PVP/PVE/session/reconnect/rollback/single을 포함해 24/24 통과했다.
- production dependency-only 환경에서 Express, Socket.IO와 Zod만으로 server를 기동하고 주요 page, built JS/CSS와 Socket.IO client의 HTTP 200을 확인했다.
- browser inbound 검증으로 `roomClient` chunk는 기준 대비 gzip 약 19.60kB 증가했다.
- strict schema가 아직 관찰되지 않은 정상 variant를 차단할 가능성과 WebKit/Firefox, 외부 TLS·reverse proxy, 장시간 malformed traffic 미검증 위험은 남아 있다.

## Migration Goal 4 server TypeScript build main 반영

- `NodeNext + allowJs`로 `dist/server` mirror를 생성하고 production에서 TypeScript runtime loader 없이 `dist/server/app.js`를 실행하도록 구성했다.
- `src/app.ts`와 `src/server/socketSecurity.ts`만 대표 TypeScript entry/leaf로 전환하고 나머지 기존 server JavaScript는 Goal 8까지 `allowJs`로 유지한다.
- `src/client/package.json`의 ESM 경계를 output에도 복사해 server가 사용하는 core/state/AI module의 export 의미를 보존했다.
- Vite hashed browser bundle은 `dist/client`, server shared core와 PVE dependency는 `dist/server/client/game`, Socket 계약은 `dist/server/shared`로 분리했다.
- build helper는 stale output을 제거한 뒤 TypeScript emit, client ESM manifest와 bundled V4 model asset 복사를 수행하며 새 dependency나 framework를 추가하지 않았다.
- production source map과 source `.ts`, test fixture, `.env`는 server artifact에 포함하지 않는다.
- `dev:server`는 server artifact를 먼저 build한 뒤 production과 같은 compiled entry를 실행한다.
- Goal 4 branch `codex/add-server-typescript-build`의 리뷰 수정 commit `7533095`까지 merge commit `128ac39`로 main에 반영하고 origin/main과 동기화했다.

## Goal 4 검증과 남은 위험

- artifact test는 output whitelist, 금지 파일, client ESM manifest, compiled game core와 bundled `placement_v4` decision을 검증해 1/1 통과했다.
- Node `24.18.0`에서 `bash scripts/verify.sh`가 통과했고 Node test는 571개 중 570개 통과, 기존 조건부 1개 skip이었다.
- compiled server 기준 Chromium Playwright는 24/24 통과했다.
- `npm run dev:server`에서 `/`와 `/socket.io/socket.io.js`가 HTTP 200을 반환했다.
- production dependency-only 환경은 Express, Socket.IO와 Zod만으로 기동했고 주요 page/asset은 200, server artifact와 source map 요청은 404였다.
- 기존 server JavaScript의 strict TypeScript 전환, WebKit/Firefox, 외부 TLS·reverse proxy, container와 장시간 soak는 후속 Goal로 남겼다.

## Migration Goal 5 React shell main 반영

- Vite multi-page와 기존 URL을 유지하면서 index와 multiplayer lobby body만 독립 `React.StrictMode` TSX entry로 전환했다.
- single/multiplayer Canvas runtime, Socket.IO protocol, server service와 gameplay rule은 변경하지 않았다.
- `react@19.2.7`, `react-dom@19.2.7`, `@types/react@19.2.17`, `@types/react-dom@19.2.3`만 exact version으로 추가했다.
- roomClient singleton의 session/handshake 소유권을 유지하고 lobby의 8개 구독을 React effect cleanup에서 정확히 해제한다.
- index와 lobby는 BFCache `pagehide`에서 sound/구독 side effect를 정리하고 `pageshow.persisted`에서 reload해 listener를 복원한다.
- review fix `87a679d`에서 disconnect-before-microtask, 실제 `pagehide → pageshow → reload`, index sound 복원과 host/guest token 비노출 회귀를 보강했다.
- local main은 Goal 5 구현과 review fix까지 fast-forward로 반영했다. Goal 5 branch는 보존하고 Goal 6은 시작하지 않았다.

## Goal 5 main 재검증

- Node `24.18.0`에서 `bash scripts/verify.sh`가 typecheck, 134-module build, artifact 1/1과 Node test 571개 중 570 pass, 기존 조건부 1 skip으로 통과했다.
- Vite-dev Playwright는 StrictMode lifecycle과 index BFCache 2 pass, production-only artifact 1 skip으로 통과했다.
- compiled production Chromium Playwright는 gameplay/session과 React lifecycle 회귀를 포함해 27/27 통과했다.
- WebKit/Firefox, 외부 TLS/reverse proxy, 실제 browser history 기반 BFCache eligibility와 장시간 soak는 계속 미검증 범위다.

## Migration Goal 6 main 통합 (2026-07-21)

- clean한 local `main`/`origin/main`이 `cc62f3e`와 일치하고 Goal branch HEAD가 `0cdc3cee`인 상태에서 `codex/migrate-react-single`을 `--ff-only`로 main에 병합했다.
- Node `24.18.0`/npm `11.16.0`에서 `bash scripts/verify.sh`를 재실행했다. typecheck와 clean build, artifact 1/1, Node test 576개 중 575 pass와 기존 조건부 1 skip, 실패 0이었다.
- main에서 `git diff --check`와 clean worktree를 확인했고 `0cdc3cee`가 main에 포함됐다.
- 동일 HEAD에서 이미 전체 production Playwright 31/31과 Vite-dev 5 pass가 통과했으며 코드 변경이 없으므로 두 E2E 명령은 재실행하지 않았다.
- 실제 browser history 기반 BFCache eligibility, WebKit/Firefox, 외부 TLS/reverse proxy와 장시간 timer/animation soak는 남은 위험이다. Goal 6 branch는 보존하고 push와 Goal 7은 수행하지 않았다.

## Migration Goal 7 multiplayer React main 통합 (2026-07-21)

- Goal 7의 display snapshot, session cleanup, multiplayer React shell과 접근성 review fix를 `c673856`까지 `--ff-only`로 local main에 반영했다. Goal branch는 보존한다.
- main Node `24.18.0`에서 `bash scripts/verify.sh`를 재실행해 artifact 1/1, Node test 579개 중 578 pass와 기존 조건부 1 skip, `git diff --check`와 clean worktree를 확인했다.
- 전체 branch gate는 Vite-dev 8 pass/2 skip, production Playwright 34/34였고, local main은 origin/main보다 6커밋 ahead다. push와 Goal 8은 수행하지 않았다.

## Migration Goal 7A SPA 실험 보류 (2026-07-21)

- 자동 gate를 통과했지만 review blocker가 남은 SPA 실험 구현은 `codex/migrate-react-spa@5b0f848`에 보존하고 main에는 병합하지 않는다.
- leave result 상관관계, membership 보존, hash navigation과 server cleanup 검증 문제가 남아 Goal 7A를 선택 실험으로 보류했다.
- 현재 four-entry MPA를 유지하며 Goal 8의 선행조건을 Goal 7로 복구했다. 상세 문제와 재개 조건은 `PLAN.md`와 `migration-harness/goals/07a-react-spa.md`를 따른다.

## Migration Goal 8B client runtime TypeScript main 통합 (2026-07-22)

- `codex/migrate-typescript-client-runtime@bead1b7`를 local main에 `--ff-only`로 병합했다. production client runtime/render/net/AI의 23개 JavaScript 경계를 TypeScript로 전환하고 consumer specifier, Socket/session 타입 경계와 PVE AI parity를 유지한 결과다.
- main Node `24.18.0`에서 `bash scripts/verify.sh`가 typecheck, clean build, artifact 1/1과 Node 586 pass·기존 조건부 1 skip으로 통과했다. 동일 Goal HEAD의 Vite-dev 8 pass·2 production-only skip과 production Playwright 34/34 결과를 통합 근거로 사용했으며 main E2E는 중복 실행하지 않았다.
- Goal branch는 보존하고 package/lockfile, gameplay·protocol·security와 보류 SPA는 변경하지 않았다. WebKit/Firefox, 장시간 soak와 외부 네트워크 조건은 남은 위험이며 Goal 8C/8D와 Goal 9는 시작하지 않았다.

---

# 이전 기록 누락 보완

## 비교 기준

- `change-log.md`의 마지막 변경 commit은 `b4960ad`였고 본문은 Goal 8B 통합에서 끝나 있었다.
- 아래에는 그 이후 current main `a1cf812`까지의 변경을 추가하고, 기존 본문에서 빠졌던 migration harness와 Goal 8A만 별도 누락 보완으로 구분했다.

## Migration harness 운영 기반 (2026-07-17)

- `AGENTS.md`와 `migration-harness/`에 공통 제약, workflow, verification, roadmap, Goal 범위와 merge gate 운영 절차를 추가했다.
- 각 Goal은 최신 main 기반의 별도 `codex/` branch/worktree에서 실행하고, 검증·로컬 커밋 뒤 사용자 승인 전에는 push, main 병합과 다음 Goal을 수행하지 않는 방식으로 고정했다.
- 이 harness는 runtime 기능을 변경하지 않는 문서 governance이며 `35093cc`, `ad85ee4`, `3b1329e`를 통해 main에 반영했다.

## Migration Goal 8A core/state TypeScript main 통합 (2026-07-22)

- Goal 8을 8A~8D로 분할하고 gameplay core 7개와 state 5개를 strict TypeScript로 전환했다.
- `blocks.ts`가 `PieceType`을 단독 소유하고 serialization의 기존 fallback과 복제 범위를 보존했다. JavaScript consumer의 import 경로도 같은 rename 경계에서 갱신했다.
- targeted core/state 49/49, Node 584 pass·기존 조건부 1 skip, artifact 1/1과 production Playwright 34/34를 통과했다.
- 최종 `7286ab6`까지 main에 반영했으며 package/lockfile, gameplay와 Socket 계약은 변경하지 않았다. 선택 Goal 8D는 계속 보류했다.

---

# 2026년 7월 22일

## Migration Goal 8C server TypeScript main 통합

- `src/server` production JavaScript를 strict TypeScript로 전환해 server source `.js`를 0개로 만들었다. shared `socketContracts.mjs`만 Zod runtime의 명시적인 예외로 유지했다.
- production은 TypeScript source를 직접 실행하지 않고 compiled `dist/server/app.js`에서 시작한다. Socket.IO raw payload는 계속 `unknown`에서 Zod 검증 후 typed service로 전달된다.
- compiled server test, artifact test와 source-less release gate를 추가해 source, devDependency, source map과 model override가 production runtime에 유입되지 않게 했다.
- Node 587 pass·기존 조건부 1 skip, artifact/release 각각 1/1, production Playwright 34/34와 ML Node 35/35·Python 115/115를 통과했다.
- 최종 `4d5bcd5`까지 main에 반영했고 dependency, lockfile, client behavior와 protocol 의미는 유지했다.

## PostgreSQL shadow 실험 보류

- 초기 PostgreSQL shadow 구현은 `codex/add-postgres-event-shadow@2245fef`에 보존하고 main에는 병합하지 않았다.
- 당시 단일 server와 ML 분석에는 JSONL로 충분하다고 판단해 Goal 9와 DB/JSONL cutover Goal 10을 보류하고, main에는 보류 결정 `1ab2237`만 반영했다.
- 과거 구현은 이후 CSP, Docker, 8초 shutdown과 CI 이전 기준이므로 현재 코드에 그대로 합치지 않는다.

## Migration Goal 11A CSP와 HTTP security headers

- `default-src 'none'` 기반 CSP, 고정 inline hash, exact `CSP_CONNECT_ORIGINS`, `nosniff`, frame deny와 no-referrer를 적용했다.
- report-only 관찰에서 확인한 Zod eval probe는 공식 `jitless` 설정으로 제거했다. 404/416과 Express 오류에서도 선택한 CSP mode 하나만 유지하고 raw 오류는 노출하지 않는다.
- 기존 same-origin Socket.IO와 built-in client serving은 유지하고 first-party TS/TSX와 source map은 계속 404로 차단했다.
- targeted 5/5, artifact/release 각각 1/1, Node 592 pass·기존 조건부 1 skip과 production Playwright 35/35를 통과했다.
- 최종 `5a2bb22`까지 main에 반영했다. 외부 TLS/reverse proxy와 WebKit/Firefox는 미검증 범위다.

## Migration Goal 11B dependency hardening

- npm audit의 low advisory를 제거하기 위해 lockfile의 `body-parser 2.2.2 → 2.3.0`, `type-is 2.0.1 → 2.1.0`과 필요한 nested `content-type 2.0.0`만 갱신했다.
- production source, `package.json`, `environment-ml.yml`, script와 engine 설정은 변경하지 않았다.
- production/full npm audit 0건, Node 592 pass·기존 조건부 1 skip, release 1/1, production Playwright 35/35와 ML Node 35/35·Python 115/115를 통과했다.
- 최종 `a18801c`까지 main에 반영했다. Conda 환경은 exact top-level pin이지만 전체 transitive build lockfile은 아니라는 한계가 남아 있다.

## 브라우저 BGM 자동재생 복구와 버튼 상태 동기화

- 1차 수정에서는 browser autoplay 정책으로 차단된 BGM을 닉네임 입력창 클릭이나 게임 키 입력 같은 trusted user interaction 뒤 다시 시도하도록 보강했다.
- 당시 테스트는 일반 click과 keyboard 경로만 확인해, 첫 상호작용이 사운드 버튼인 경우는 포함하지 못했다.
- 초기 설정이 `true`이면 실제 재생이 차단돼도 버튼이 `사운드 끄기`로 표시됐고, 첫 버튼 클릭이 설정을 먼저 `false`로 바꿔 두 번째 클릭에서야 재생되는 문제가 남아 있었다.
- 후속 수정에서는 저장 설정 `soundEnabled`와 실제 BGM 재생 상태 `musicPlaying`을 분리했다. 자동재생이 차단되면 버튼은 `사운드 켜기`로 표시되고 첫 클릭 한 번으로 재생한 뒤 `사운드 끄기`로 바뀐다.
- 늦게 끝난 이전 `play()` Promise가 최신 성공 상태를 덮거나 꺼진 음악을 다시 재생하지 않도록 stale async 결과도 방어했다.
- 사운드 회귀 2/2, Vite-dev 11 pass·2 production-only skip, production 관련 10/10, 전체 production Playwright 37/37, Node 643 pass·기존 조건부 1 skip을 통과했다.

## Migration Goal 11C production Docker

- official Node `24.18.0-bookworm-slim` digest를 고정한 multi-stage Docker image를 추가하고 build dependency, production dependency와 runtime을 분리했다.
- runtime은 non-root `node`, read-only root, JSONL named volume, bounded health check와 exec-form command를 사용한다. source, test, devDependency, secret과 first-party source map은 포함하지 않는다.
- SIGTERM에서 Socket.IO, HTTP server, session/disconnect timer와 room ticker를 idempotent하게 정리한다. 최종 container는 약 0.16초, exit code 0으로 종료됐다.
- same-origin no-Origin Socket.IO polling은 `Sec-Fetch-Site`와 allowlisted Host가 모두 맞을 때만 허용하고 cross-origin과 forged Host는 계속 거부한다.
- container PVP/PVE 6/6, Node 594 pass·기존 조건부 1 skip, Vite-dev 10 pass·2 skip과 production Playwright 37/37을 통과했다.
- 최종 `84f8659`까지 main에 반영했다. registry publish/deploy, amd64, 외부 TLS/reverse proxy와 장시간 soak는 수행하지 않았다.

---

# 2026년 7월 23일

## Migration Goal 11D GitHub Actions CI

- token 원문이 assertion failure에 노출되지 않도록 boolean 비교로 바꾸고 `Fast gate`, `Chromium PVP and PVE`, `Production container smoke` 세 job workflow를 추가했다.
- 모든 job은 `ubuntu-24.04`, `.nvmrc`, clean install을 사용한다. workflow 권한은 `contents: read`뿐이며 공식 action은 full commit SHA로 고정했다.
- 실패 artifact는 redaction 정책 전까지 업로드하지 않고 Docker job은 image를 registry에 push하지 않는다.
- Draft PR [#1](https://github.com/Sleepingco/Tetris_multi/pull/1)의 hosted clean run에서 세 job이 모두 통과했고 PR merge commit `d6112e1`로 main에 반영했다.
- 이후 main push에서는 Fast/Docker가 통과했지만 Browser가 T-Spin과 pending garbage timing 경계에서 각각 36/37로 실패했다. main CI 전체가 green이라고 기록하지 않고 Goal 11E에서 별도로 안정화한다.

## 포트폴리오와 학습 문서 정비

- `README.md`를 현재 Vite/React/TypeScript, server-authoritative multiplayer, AI/ML, 보안, Docker와 CI 결과 중심의 포트폴리오 문서로 갱신했다.
- architecture report, gameplay flow와 heuristic AI 문서를 실제 TypeScript 경로와 현재 책임 경계에 맞췄다.
- `docs/operations/history/goal-11-security-docker-ci-history.md`에 CSP, dependency, Docker와 GitHub Actions 변경 이유·검증·남은 위험을 학습용으로 정리했다.
- 이 구간은 documentation-only 변경이며 production behavior는 바꾸지 않았다.

## Goal 11E와 PostgreSQL roadmap 재개

- 실제 사용자 gameplay event를 container 수명과 분리해 보존한다는 요구에 따라 실행 순서를 `11E → 9A → 9B → 9C → 9D`로 문서화했다.
- Goal 11E는 최종 `8cc16d9`까지 main과 origin/main에 반영됐다. 자연 중력과 GitHub-hosted runner scheduling에 의존하던 PVE T-Spin E2E와 전용 helper를 제거하고 pending-garbage authoritative/UI 일관성 검증은 유지했다. T-Spin 보장은 `test/testTSpin.js`, `test/testPlayerGameplayStep.js`, `test/testTetrisRuntime.js`의 결정론적 core·authoritative·runtime 테스트가 담당한다.
- 최종 production Playwright는 36/36이며, 동일 SHA의 hosted Fast gate와 Production container smoke, Chromium PVP and PVE 연속 2회가 모두 성공했다. production code, workflow와 dependency는 변경하지 않았다.
- Goal 9A는 raw SQL migration과 `pg` repository, 9B는 canonical runtime storage, 9C는 기존 JSONL의 streaming·멱등 import, 9D는 실제 PostgreSQL CI/release와 운영 gate를 담당한다.
- event identity, immutable `event_sha256`, server-owned `gameId`, privacy allowlist, bounded retry, pool/in-flight 상한, 8초 shutdown과 retention 경계를 공통 계약으로 고정했다.
- 과거 `codex/add-postgres-event-shadow`는 merge/rebase나 commit 전체 cherry-pick 없이 identity·parameterized SQL·TLS·integration test 아이디어만 참고한다.
- Goal 9D와 별도 production 활성화 승인 후에는 `GAME_EVENT_STORAGE=postgres`만 사용하고 JSONL writer와 writable volume을 끈다. 기존 JSONL file과 repository code는 local/test 및 명시적 rollback용으로 보존한다.
- 문서 commit `c7614e4`, `a1cf812`의 PostgreSQL 계약은 유지한다. 이 시점의 Goal 9A~9D 미구현 상태는 아래 Goal 9A main 통합 기록으로 갱신한다.

## Migration Goal 9A PostgreSQL schema/repository main 통합

- Goal 9A `1fb2633`은 main과 origin/main에 fast-forward로 반영됐고 hosted [Migration CI #29994429680](https://github.com/Sleepingco/Tetris_multi/actions/runs/29994429680)의 Fast gate, Chromium PVP and PVE, Production container smoke가 모두 green이다.
- raw PostgreSQL migration은 checksum history와 bounded advisory lock runner를 사용하며, canonical event identity/hash와 idempotent inserted/duplicate/conflict repository를 제공한다. strict TLS, ambient `PG*` 차단과 migration bootstrap owner 검증도 포함한다.
- PostgreSQL 17.10 실제 integration test는 6/6, Node는 616 pass·기존 조건부 1 skip, artifact/release는 각각 1/1이며 production E2E는 같은 gameplay/client 코드에서 선행 36/36을 통과했다.
- 64-byte identity, whitespace-only identity와 infinite timestamp는 거부한다. JSONL은 계속 기본 runtime sink이고 PostgreSQL runtime 저장은 아직 구현하지 않았으며 Goal 9B 설계 gate의 범위다. production storage mode, gameplay와 Socket protocol은 변경하지 않았다.

## Migration Goal 9B PostgreSQL runtime event storage main 통합

- Goal 9B를 fast-forward로 main에 통합했다. JSONL/PostgreSQL은 strict single-sink이며 JSONL은 계속 기본 sink다. PostgreSQL runtime mode는 구현됐지만 production에서 활성화하지 않았다.
- server-owned `gameId`, authoritative receipt와 receipt replay 차단, lifecycle v1/v2 migration 호환, privacy allowlist, 3회·총 2.7초 retry, pool 4/in-flight 16과 안전한 shutdown 순서를 반영했다.
- Draft PR #3과 main push의 Fast gate, Chromium PVP and PVE, Production container smoke가 모두 green이었다. main에서는 Node 24.18.0 `npm ci`, `bash scripts/verify.sh`, `git diff --check`를 통과했고, 같은 Goal HEAD의 hosted Browser/Docker green 결과가 있어 전체 E2E와 Docker는 반복하지 않았다.
- managed provider, production TLS/credential, retention·deletion ownership과 용량 threshold는 남은 운영 위험이다. 다음 단계는 Goal 9C 설계 gate이며 Goal 9C/9D와 production PostgreSQL 활성화는 아직 미수행이다.

## Migration Goal 9C JSONL backfill main 통합

- Node stream/readline 기반 importer가 기존 JSONL을 전체 메모리에 올리지 않고 canonical projection과 privacy allowlist를 거쳐 PostgreSQL로 import한다.
- dry-run, 멱등 재실행, duplicate/conflict, partial failure 복구, lifecycle/placement completeness와 원본 checksum 불변을 실제 PostgreSQL 17.10에서 검증했다.
- Goal 9C는 main/origin에 반영했지만 production database와 실제 운영 JSONL은 변경하지 않았다.

## Migration Goal 9D PostgreSQL CI/release main 통합

- 기존 Fast/Browser/Docker job을 유지하고 실제 PostgreSQL 17.10의 migration/repository/runtime/import와 production-like Docker boundary를 검증하는 hosted job을 추가했다.
- private-CA TLS hostname 검증, migration/runtime/maintenance role 분리, JSONL 없는 PostgreSQL single-sink, PVP/PVE, backup/restore, restart, DB-down과 shutdown을 검증했다.
- PR #4와 최종 main `6775bfb`의 [Migration CI #30042098224](https://github.com/Sleepingco/Tetris_multi/actions/runs/30042098224)에서 네 job이 모두 green이다.
- production PostgreSQL, 실제 JSONL import와 OCI 배포는 활성화하지 않았다. 다음 단계는 OCI read-only preflight와 JSONL 기반 app + HTTPS 기준선 배포다.

---

# 2026년 7월 24일

## OCI 단일 VM 배포 및 공개 운영 성공

- 기존 OCI `VM.Standard.E2.1.Micro`에 Docker Compose 기반 운영 구성을 배포하고 [Tetra Arena](https://tetra-arena.duckdns.org)를 공개 운영 상태로 전환했다.
- 실제 공개 주소는 유효한 TLS를 통해 HTTP/2 `200`을 반환하며, Caddy reverse proxy와 CSP·frame deny·no-referrer·nosniff 보안 헤더가 함께 적용됐다.
- 브라우저와 같은 same-origin 조건의 Socket.IO polling handshake는 `200`으로 성공하고, 필요한 출처 정보가 없는 직접 요청은 `403`으로 거부돼 기존 Socket 보안 경계도 유지됐다.
- 실제 배포에서 발견한 PostgreSQL container 시작 command의 Compose 해석 문제를 수정하고, command가 하나의 shell script 인자로 유지되는지 자동 검증을 추가했다.
- 이로써 로컬·CI 검증을 넘어 실제 OCI 공개 배포와 기본 운영 확인까지 성공했다. JSONL과 PostgreSQL은 계속 단일 sink 원칙을 따르며 실제 저장 방식은 배포 환경의 `GAME_EVENT_STORAGE` 설정으로 선택한다.

---

# 2026년 9월 7일

## PostgreSQL production smoke test 기동 대기 보강

- Docker 초기화 과정의 임시 PostgreSQL에 연결한 직후 서버가 종료되는 문제에 대응했다. `pg_isready` 성공뿐 아니라 PID 1이 최종 `postgres` process인지 함께 확인하도록 수정했다.
- commit `4bf8dda`에 반영했다. 이 변경은 테스트 준비 조건을 보강하며 운영 DB schema나 gameplay를 변경하지 않는다.

---

# 2026년 9월 14일

## production SSH 연결과 release artifact 전송

- GitHub production environment의 SSH private key, host/user/port와 known hosts를 사용해 OCI 연결을 검사하는 workflow를 추가했다(`08c67af`).
- 지정한 release commit을 `git archive`로 tar.gz로 만들고 SHA-256 checksum과 함께 OCI 서버로 전송·검증하도록 보강했다(`314a09b`). 서버에서 Git 저장소를 직접 `pull`하지 않고 검증된 artifact를 사용한다.
- 배포는 `workflow_dispatch`로 시작하며, `release_ref`를 지정하거나 선택한 workflow ref의 commit을 사용한다.

---

# 2026년 9월 15일

## Umami 직접 전송과 PostgreSQL artifact 경로 수정

- Umami tracker를 `cloud.umami.is/script.js`에서 직접 불러오도록 바꾸고 Caddy의 Umami proxy 설정을 제거했다. CSP와 관련 테스트 기대값도 조정했다(`b515669`). 당시 `connect-src`에는 Cloud 주소만 허용해 별도 collector 주소가 빠져 있었으며, 아래 10월 6일 기록에서 보완했다.
- PostgreSQL production smoke test가 Vite로 빌드된 client module 파일을 선택하도록 경로 추출을 수정했다(`7abd9b9`).

---

# 2026년 9월 25일

## 후보 이미지 준비부터 앱 교체까지 CD 확장

- 전송한 artifact를 release별 build directory에 풀고 후보 Docker 이미지를 준비하는 단계를 추가했다(`a71ac05`).
- 앱 교체 전 PostgreSQL 백업과 archive 검증을 추가했다(`5ac3d9d`).
- migration을 적용한 뒤 한 번 더 실행해 재실행 시 안전하게 생략되는지 확인하도록 했다(`a5a04b3`).
- 앱 이미지를 새 release tag로 전환한 뒤 Compose healthcheck와 공개 HTTPS 응답 `200`을 확인하도록 했다. 검증 실패 시 직전 이미지 tag를 복원하고 복구 상태를 확인한다(`abb9ebc`).
- 기존 Caddy와 PostgreSQL container는 앱 교체 대상에 포함하지 않으며, DB schema 변경의 자동 역변환은 앱 rollback 범위에 포함하지 않는다.

---

# 2026년 10월 4일

## release 검증, 후보 재사용과 실패 진단 보강

- release commit 전체 SHA와 artifact checksum을 이미지 label에 기록했다. 기존 후보 이미지가 두 label과 일치할 때만 재사용하도록 보강했다(`db83eef`).
- 배포 대상 commit에 `main` push 이벤트의 성공한 Migration CI 기록이 있는지 사전 확인한다. 실행 중인 CI, PR CI와 수동 CI 성공만으로는 이 조건을 통과하지 않는다.
- 사용자 제공 배포 로그에서 migration이 두 번 모두 `applied=0 skipped=2`로 검증됐으나 후보 앱이 unhealthy가 된 것을 확인했다. 이전 `abb9ebc`로 rollback 후 healthy 상태가 확인됐다. 후보 앱 실패 원인은 이 로그만으로 확정하지 않았다.
- rollback 전에 후보 container image/state/exit code/OOM 상태, healthcheck 기록과 최근 80줄의 앱 로그를 남기도록 했다. diagnostic 수집 실패가 rollback을 막지 않도록 했다(`a68b9ba`).
- `db83eef`의 main CI 검사 통과 로그와 이후 `a68b9ba`의 CI 통과 보고를 확인했다. 이 시점의 새 release production 활성화 성공은 별도로 확인되지 않았다.

## Umami 운영 도메인 제한

- tracker에 `data-domains="tetra-arena.duckdns.org"`를 추가해 운영 도메인에서만 수집하도록 했다(`491b216`). 개발·CI hostname의 방문이 운영 통계에 섞이는 것을 줄이기 위한 설정이다.
- 배포된 홈페이지 HTML에서 Umami Cloud script를 직접 로드하는 설정을 확인했다. domain 변경의 `git diff --check`는 통과했다.

---

# 2026년 10월 6일

## Umami Cloud collector endpoint CSP 허용

- 브라우저 오류에서 tracker는 `cloud.umami.is`에서 로드되지만 통계 전송은 `gateway.umami.is/api/send`로 이루어지는 것을 확인했다.
- Umami Cloud가 2026년 6월 collector endpoint를 `gateway.umami.is`로 변경한 공식 변경 기록을 확인했다. 기존 `connect-src`에는 `cloud.umami.is`만 있어 브라우저 CSP가 전송 요청을 차단했다.
- `gateway.umami.is`를 `connect-src`에만 정확한 origin으로 추가하고, CSP 단위 테스트의 기대 정책도 갱신했다. 전체 테스트는 실행하지 않았다.
- commit `ec91377`에 반영했다. 공식 기본 설치, domain 제한과 collector 허용은 정상적인 직접 연결 설정이며 광고 차단기 대응 proxy는 선택 사항임을 조사했다.
- 사용자 관찰에서 Chrome 방문은 한국으로 기록됐고 Brave 방문은 수집되지 않았다. Brave Shields 차단 가능성을 안내했으며, 차단 해제 비교 결과는 받지 않았다. 현재 직접 연결을 유지하고 proxy 도입은 보류하기로 했다.

---

# 2026년 10월 9일

## 네 페이지 Umami 추적 적용

- 기존 index tracker와 같은 website ID와 운영 domain 제한을 `multiLobby.html`, `tetrisSingle.html`, `tetrisMulti.html`의 head에도 추가했다(`9751795`). 독립 HTML 페이지 각각에서 방문을 수집하도록 했다.
- `bash scripts/verify.sh`의 typecheck, build와 artifact 검사를 통과했다. 최초 Node test 실행의 2개 실패는 샌드박스의 localhost listen 제한(`EPERM`)이었고, 제한 없는 환경의 재실행에서 649 pass·기존 조건부 1 skip·실패 0으로 통과했다.
- 빌드된 네 HTML에도 website ID와 `data-domains`가 포함되는 것을 확인했다. 이 변경 이후 운영 서버에서 네 페이지의 통계를 직접 대조하는 검증은 수행하지 않았다.

---

# 2026년 10월 12일

## 현재 디자인·데이터 정제 진행상태 기록

- 현재 `PLAN.md`와 [디자인 계획](docs/design/charcoal-gold-design-plan.md)에 기록된 홈 1단계 구현을 확인했다. 현재 코드에서는 싱글이 닉네임 없이 진입하고, 멀티만 선택 nickname 입력 또는 Guest 이름을 전달한다. 이 구현 변경은 기록 시점에 미커밋 상태다.
- NEXT 4개 확대, 나머지 화면 시각 통일과 공격 연출은 계획된 후속 단계이며 완료로 기록하지 않는다. 이번 문서 정리에서는 기존 UI 작업의 테스트·화면 검증을 재실행하지 않았다.
- [데이터 정제 대화 요약](docs/ai-ml/strategy/data-cleaning-training-conversation-summary.md)을 기준으로 읽기 전용 분석과 정제·학습 계획 작성 상태를 기록했다. 요약에는 고유 246게임 중 시작·종료가 모두 있는 230게임과 lifecycle 불완전 16게임이 보고돼 있다. 이 수치는 최종 학습 대상 수가 아니다.
- streaming 정제 구현, 결과 dataset 생성, 모델 재학습과 운영 AI 교체는 아직 수행하지 않은 상태다. 기존 학습 snapshot과의 gameId 비교 및 장시간 제외 기준 확정이 남아 있다.
- 배포·Umami 진행 기록을 commit 날짜별로 나누고 주요 질문과 답변을 `QnA.md`에 추가했다. 기존 gameplay·UI·ML 파일은 이 문서 작업에서 수정하지 않았다.

## 홈 디자인과 NEXT 4개 구현

- 위 문서 정리 이후 홈을 Tetra Arena로 변경하고 싱글 즉시 진입·멀티 닉네임 선택 입력을 분리했다. 폰트·맞물린 테트로미노 장식·라이트/다크 표현과 버튼 반응을 보완했다(`e039796`). 홈의 인라인 style CSP hash도 실제 출력에 맞췄다(`708ef31`).
- NEXT를 네 조각으로 확대했다(`d4daf13`). 격자·빈 칸을 숨겨 기존 조각 모양을 재사용하고, 싱글은 보드 왼편에 세로로 표시한다. 멀티는 HOLD가 위, NEXT가 아래에 오도록 배치했다. 이후 양쪽 보드의 바깥편 배치와 공격 공간 조정은 후속 누적 작업으로 진행했다.
- 작업별 구현 기록과 commit 시점을 구분한다. 앞의 ‘계획된 후속 단계’ 표기는 당일 문서 정리 시점의 상태이며, 위 세 commit은 그 이후 같은 날 반영한 결과다.

---

# 2026년 10월 13일

## 게임 테마·로컬 피드백과 사운드

- 10월 12일 홈·NEXT 개선 이후 누적한 작업을 이어서 네 페이지의 차콜·골드 팔레트를 통일하고, 멀티의 HOLD/NEXT를 각 보드 바깥편으로 배치했다. 1600/1280/390px에서 배치·가로 넘침을 확인했으며 기존 React·CSS·Canvas와 조각 식별 색상을 유지했다.
- 하드 드롭에 120ms 잔상·착지선·2px 보드 반응을 추가했다. 줄 삭제의 350ms 완료 시점과 입력·중력·판정 순서는 보존했다. 효과 축소 옵션은 저장 설정과 OS 모션 축소 설정을 따르며 재시작·종료·snapshot 정리 경로를 검증했다.
- 착지·전투 합성음 채널을 분리하고 AudioContext 재개를 보완했다. 전송·수신·피격음은 사용자 요청에 따라 직전 gain보다 30% 낮췄고, 라인 클리어 MP3 음량은 이후 10% 낮췄다. 외부 음원·UI 라이브러리를 추가하지 않았다.

## 서버 확정 전투 효과와 대기 바

- 사람 입력·자연 중력·PVE AI의 확정 결과를 `combatEffect`로 전달한다. 실제 전송·상쇄·적용량과 match UUID·사건 ID·pieceIndex를 사용해 중복 및 재접속 이전 효과를 걸렀다. 공격량·승패·AI 정책과 placement 로그 의미는 바꾸지 않았다.
- 공격은 크기가 다른 골드 조각 10~14개가 시간차를 두고 이동하고, 도착 시 파편 6개가 흩어진다. 이동 시간은 보드 거리별 440~620ms, 도착 효과는 220ms이며 전체 파편은 최대 40개로 제한했다.
- 각 보드 옆에 20칸 세로 대기 바를 배치하고 한 줄당 한 칸씩 아래부터 채운다. 20줄 초과는 실제 숫자와 초과량을 함께 표시한다. 가시성 보완 후 폭은 데스크톱 48px·모바일 34px이며 보드 높이에 맞춰 늘어난다. 카드 간격과 wrapper 폭을 늘려 공격 공간을 확보했다.
- TETRIS·T-SPIN·COMBO 문구를 보드 옆에 표시한다. 동시 콤보·콤보 단독·줄 삭제 없는 T-SPIN을 포함하고 첫 clear의 combo 0은 표시하지 않는다. 보드당 한 문구로 제한하고 1.2초 후 정리한다. 모바일·효과 축소·resize·pagehide 경로를 검증했다.
- 사용자가 효과 시간·강도와 연속·동시 상쇄의 실제 플레이에 문제가 없음을 확인했다. FIFO·연속 4+6줄·부분 상쇄·네 동시 공격 조건의 socket 통합 검증을 추가했다. 해당 단계 verify는 668 pass·1 skip, 성과 표시 완료 시 전체 E2E는 41 pass였다.

## Chrome 프레임 분석

- [사용자 녹화 분석](docs/design/performance-trace-2026-10-13.md): 약 88초에서 브라우저 그리기 빈도 약 59.97회/초, BeginFrame 5,261회 중 누락·부분 갱신 표시 8회, 50ms 초과 메인 스레드 작업 0회였다.
- 가장 긴 30ms 작업은 Chrome 녹화 시작 비용이었다. 효과가 반복되는 기록에서 심한 JS 정지의 근거는 없었으며, 한 기기의 한 녹화 결과를 모든 기기의 성능 보장으로 확대하지 않았다.
- [실기기 측정 가이드](docs/design/real-device-performance-guide.md)에 입력·메모리·효과 비교·재접속 확인 절차를 작성했다.

## 빠른 재시작 요청 제한과 방 상태 복구

- 빠른 게임 종료·재시작에서 유효한 session도 `NOT_AUTHORIZED`로 거부되고, 게임 페이지 이탈 뒤 방 생성은 `PLAYER_ALREADY_IN_ROOM`으로 실패하는 경로를 재현했다. 원인은 lifecycle 한도 초과를 권한 실패로 반환하고, client가 일시적 sync/join 실패에 저장된 room 정보를 삭제하던 조합이었다.
- `room:create/join/leave/start/sync`와 `game:join/leave`의 lifecycle 한도 초과 응답을 `RATE_LIMITED`로 구분했다. 인증·권한 실패는 `NOT_AUTHORIZED`를 유지한다. lifecycle의 player별 60초·10회 한도와 공유 bucket은 변경하지 않았으며 동기화 제한 분리는 보류했다.
- 로비는 시작 요청을 보낸 즉시 ref로 중복 클릭을 차단하고 React state로 버튼을 비활성화한다. 실패 응답이나 disconnect 뒤 대기 상태를 정리하며, 성공한 start는 게임 페이지 이동까지 차단을 유지한다.
- `roomClient`도 방 요청을 한 번에 하나만 전송하고 실제 emit 여부를 boolean으로 반환한다. 처리 중 다른 방 요청이 `lastRoomRequestType`을 덮어 sync/start 응답을 잘못 해석하는 것을 방지한다. 서버의 기존 waiting 상태 검사와 중복 match 생성 방지도 유지한다.
- sync 제한 실패에서는 room 캐시를 보존하고 동기화 완료 전 시작을 차단하며 `방 상태 다시 확인` 버튼을 제공한다. game join 제한 실패에서는 runtime을 시작하지 않고 `참가 다시 시도`를 제공해 이미 준비된 match로 복구한다.
- 게임 페이지의 Home 퇴장은 서버의 성공 응답을 확인한 뒤 room 캐시를 삭제하고 이동한다. PVE human 퇴장으로 room이 null이 되는 경우에도 ticker와 match를 정리한다.

## 서버 기준 3초 시작 카운트다운

- `room:start`는 match를 준비하고 게임 페이지 이동을 유도한다. PVP의 human 2명 또는 PVE의 human 1명이 `game:join`을 완료한 뒤 서버가 `startsAt = now + 3000`을 한 번 예약한다.
- match metadata의 `readyPlayerIds`와 nullable `startsAt`으로 참가 대기·예약 상태를 관리한다. room status나 gameplay phase에 새 값을 추가하지 않고, 기존 authoritative board와 prediction 경계를 유지했다.
- `game:join:result`에 match `startsAt`과 `serverNow`를 전달하고, `game:countdown` 이벤트로 roomId·gameId·시작 시각을 공유한다. 페이지는 상대 참가 대기 또는 `3 → 2 → 1`을 표시하고 중복·다른 match의 countdown을 재실행하지 않는다.
- client session은 초기 board/NEXT만 표시하고 입력·중력을 보류한다. countdown 종료 시 멱등적인 `session.start()`가 local 실행을 시작하며 상대 runtime은 계속 snapshot-only다.
- 서버도 시작 전 human input을 `GAME_NOT_STARTED`로 거부하고 gravity·AI accumulator를 진행하지 않는다. 시작 시 누적 시간을 새로 세어 countdown 시간이 첫 gravity나 AI action으로 몰리지 않게 했다.
- 시작 전 disconnect/socket 교체는 해당 player의 readiness를 회수하고 참가 대기로 돌아간다. 명시적 퇴장은 기존 room lifecycle을 따르며, 취소된 ticker의 늦은 callback이 재시작 match를 진행시키지 않도록 ticker instance를 확인한다.

## 회귀 검증과 착지 색상 오탐 정리

- 기본 production lifecycle 한도로 start 성공 직후 join 제한, membership 보존, 제한 시간 경과 후 재참가를 검증했다. 별도 socket/runtime/ticker 테스트로 조기 입력 차단, PVP/PVE readiness, socket 교체, stale disconnect, countdown 취소와 이전 callback 정리를 확인했다.
- [시작 E2E](e2e/multiplayerStart.spec.js)에 중복 클릭, start/sync/join 제한 실패 복구, 양쪽 countdown과 시작 전 퇴장 시나리오 5개를 추가했다. 첫 세 시나리오는 제한 응답만 모의로 발생시키고 room/match는 실제 서버가 관리한다. 한도 자체의 검증은 기본 설정을 쓰는 socket 테스트가 담당한다.
- 기존 PVP/PVE E2E helper는 NEXT 준비뿐 아니라 countdown overlay 종료까지 기다린 뒤 gameplay 입력을 보낸다.
- 전체 Playwright 실행은 최초 45/46 통과했다. 실패한 rollback 검사의 trace에서는 authoritative board와 고정 좌표가 유지됐지만 local 착지 연출이 RGB를 일시적으로 바꿨다. 픽셀 색상 비교가 이를 rollback으로 오인했다.
- rollback spec에서 공개 `효과 축소` 설정을 켰다. 좌표·수렴·되감김 검사는 유지하고, 연출은 별도 E2E에서 계속 검증한다. 수정 뒤 시작 spec 5개와 rollback spec 1개를 각각 3회 반복해 18/18 통과했다. 수정 후 전체 46개를 다시 실행한 결과로 기록하지 않는다.
- 구현 최종 `bash scripts/verify.sh`는 typecheck/build/artifact와 Node 674 pass·기존 조건부 1 skip·실패 0으로 통과했다. 이 기록 추가는 documentation-only이며 테스트를 재실행하지 않았다. 구현 변경은 이 기록 시점에 미커밋이며 production 배포는 수행하지 않았다.

---

# 2026년 10월 14일

## 입력·싱글 재시작 메모리와 멀티 효과 확인

- [입력·싱글 A/B/C 분석](docs/design/input-memory-measurement-2026-10-14.md): 같은 페이지에서 재시작만 반복한 자료의 객체 크기는 23.347→23.302→23.409 MiB였다. A→C 증가는 약 63KiB이며, detached DOM 209개는 동일한 ID 집합이고 이벤트 리스너 수는 유지됐다. 이번 반복 범위에서 누적 누수 징후는 없었다.
- 별도 멀티 입력 기록의 keydown 175건은 Event Timing 중앙값 약 74ms, 이벤트 핸들러 처리 95백분위 0.08ms였다. 브라우저 지표를 실제 블록 지연으로 확정하지 않았다. 사용자가 체감상 문제 없다고 확인해 추가 입력 계측은 수행하지 않는다.
- [멀티 A/B 분석](docs/design/multiplayer-memory-offline-2026-10-14.md): 16.431→16.920 MiB, detached DOM은 동일한 13개, 이벤트 리스너는 증가하지 않았고 파편·성과 문구 DOM은 둘 다 0개였다. A/B의 상세 전후 조건과 장시간 증가 추세는 확인되지 않아 전체 누수 판정과 구분했다.

## 서버 응답만 멈춘 연결의 복구

- 사용자 Chrome에서 Offline을 10초 유지했을 때 상대 PVE는 멈추지만 내 조각은 계속 진행하고 재접속·종료 안내가 없었다. 일반 자동화 Offline은 기존 disconnect를 발생시켰으나, 열린 WebSocket의 메시지만 차단하면 같은 증상이 재현됐다.
- 기존 500ms heartbeat에서 마지막 유효 authoritative snapshot을 확인한다. 경기 시작 후 5초 동안 내/상대 snapshot이 없으면 로컬 예측·입력·중력·효과·미확정 전송을 기존 destroy 경로로 정리하고 저장 credential로 재인증·재join한다. countdown 전에는 적용하지 않으며 다른 room/actor는 제한 시간을 연장하지 못한다.
- 서버가 정하는 승패·공격·AI·bag과 16ms 입력 tick은 유지했다. 단절 중 눌린 키는 복구 후 몰아서 재생하지 않고 최신 서버 상태로 복구한다.
- typecheck와 필수 verify 675 pass·1 skip, 관련 Chromium E2E 10 pass를 확인했다. 정상 스트림 유지, 열린 소켓의 메시지 단절, 입력·이펙트 정리, 재join·단일 입력 반영을 회귀 테스트로 고정했다.
- 사용자가 수정 후 오프라인·복구 정상 작동을 확인했다. 장시간 재접속 메모리·페이지 이동·저사양 기기 확인은 아직 별도 검증 대상이다.

## 일별 기록과 항목별 커밋 정리

- 10월 12·13·14일의 구현·측정·사용자 확인을 날짜별로 보완하고 기존 요청 제한·카운트다운 기록을 보존했다. 과거 단계별 테스트 결과와 이번 최종 검증을 구분한다.
- 누적 변경은 로컬 효과·테마, 멀티 전투·시작 흐름, 서버 응답 단절 복구, 기록·측정 문서, 기존 데이터 정제 대화 요약으로 나눠 로컬 커밋한다. 공유 파일의 응답 단절 수정은 index patch로 분리하며 작업 파일 내용은 보존한다. 커밋을 작업일로 소급하지 않고 push·merge·배포는 수행하지 않는다.
- 커밋 전 현재 전체 변경 상태로 Chromium E2E를 다시 실행해 47/47 통과했다. 이전 10월 13일의 ‘수정 후 전체 재실행 없음’은 당시의 기록으로 보존하며 이번 전체 실행 결과와 구분한다. 항목별 중간 커밋도 임시 checkout에서 typecheck로 확인한다.

---

# 2026년 10월 16일

## 모바일 성과 알림의 보드 겹침 방어

- CI의 `combatAchievements` 모바일 배치 실패를 조사했다. 같은 코드의 기존 테스트는 macOS에서 3/3 통과했으나, 알림 높이를 고려하지 않고 40px feedback 영역 상단에 놓아 큰 글줄이 보드를 덮는 조건을 별도 재현했다. Linux 실패 trace가 artifact로 업로드되지 않아 CI의 정확한 글꼴·좌표 원인은 확정하지 않았다.
- 세로 배치에서는 DOM에 추가한 알림의 실제 높이와 효과 축소 여부에 따른 진입 여유를 반영한다. 데스크톱 옆 배치, 게임 판정, socket과 authoritative 상태는 변경하지 않았다.
- E2E에 기본·확대 글줄의 양쪽 보드 위 배치와 화면 경계 검사를 추가했다. boolean 하나 대신 실제 알림·보드 좌표를 실패 메시지에 포함하며 기존 축소 효과·중복 방지·cleanup 검사를 유지했다.
- 확대 글줄의 보드 겹침은 수정 전 RED, 수정 후 5회 반복 GREEN을 확인했다. 최종 테스트는 기본·확대 글줄과 양쪽 보드 검사로 보강했고 필수 `scripts/verify.sh`는 typecheck·build·artifact와 Node 675 pass·기존 조건부 1 skip으로 통과했다. 최종 로컬 전체 Chromium E2E도 47/47 통과했으며 Linux CI 재실행은 남아 있다.
- 작업은 `codex/next-preview-four` 기준 별도 worktree에만 남겼다. 원래 main은 변경하지 않았으며 커밋·push·배포는 수행하지 않았다.

## CI 재실패 후 모바일 알림의 좌표 기준 수정

- 위 높이 보완을 반영한 CI에서도 두 번째 보드의 기본 글줄 검사에 실패했다. 알림 bottom 936.40625px, board top 898.90625px로 약 37.5px 겹쳤고 가로 범위는 정상이었다. 따라서 이전 macOS 통과를 CI 문제 해결로 확정하지 않는다.
- 표시 전후 앞쪽 HUD 높이를 48px 줄이면 공용 레이어의 일회성 좌표가 갱신되지 않아 두 번째 보드를 덮는 조건을 RED로 재현했다. CI에서 어떤 UI 변화가 해당 이동을 유발했는지는 이 기록만으로 확정하지 않는다.
- 세로 배치의 성과 문구는 공용 레이어 대신 대상 `.playfield`에 붙이고 CSS `bottom: 100%`로 고정한다. 문구 높이·보드 위치 변화는 브라우저 레이아웃으로 따라가며 이전 `offsetHeight`·픽셀 top 보정을 제거했다. 데스크톱 좌표 배치는 유지하고 이동한 문구에도 `aria-hidden`, 클릭 비간섭과 기존 cleanup을 유지한다.
- 기본·확대 글줄의 양쪽 보드 검사에 표시 도중 앞쪽 HUD 높이 변경을 추가했다. 수정 후 전용 E2E 5/5, 필수 verify 675 pass·기존 조건부 1 skip, 최종 로컬 전체 Chromium E2E 47/47을 확인했다. 이번 변경은 기존 next-preview worktree에 미커밋 상태로 보존하며 Linux CI 재실행은 남아 있다.

---

# 2026년 10월 19일

## 고정 유예·무한 버티기 조사와 수정안

- 싱글과 멀티 예측은 같은 클라이언트 런타임을 사용하며 서버도 충돌·회전 core를 공유하지만, 중력과 고정 유예는 두 실행 경로에 나뉘어 있음을 확인했다. 일반 이동·회전은 기존 유예를 초기화하지 않고 실제 자동 하강은 초기화한다.
- 빈 보드의 I 조각을 벽차기로 올린 뒤 같은 깊이로 다시 내리는 순환을 재현했다. 서버 ticker·싱글·멀티 예측에서 각각 가상 시간 60.5초·회전 80회 동안 같은 조각이 유지되고 고정 cell은 0개였다. 바닥 O 조각의 일반 회전은 1초 내 고정됐다. 관련 기존 테스트 212개가 통과했으며 실제 브라우저 간 대전은 확인하지 않았다.
- [고정 유예 수정안](docs/gameplay/lock-delay-anti-stall-plan.md)에 현행 방어, 500ms·15회 갱신 제안, 같은 깊이 예산 복구 차단, 공용 규칙·서버 권위·snapshot 복원과 PVE 연결, 단계별 영향 파일·회귀 기준·조작감 위험·rollback을 기록했다. 시각 디자인 계획과 혼동하지 않도록 `docs/gameplay/`에 별도 보관한다.
- 이번 변경은 문서만 수정한다. 조사 결과를 새 구현 검증으로 표시하지 않으며 구현·커밋·push·배포는 수행하지 않았다. 문서 변경 후 전체 실행 테스트는 재실행하지 않는다.

## 모바일 성과 알림과 Git 작업 복구 과정 기록

- [트러블슈팅](docs/quality/troubleshooting.md)에 10월 16일의 모바일 알림 CI 실패를 정리했다. 1차 글줄 높이 보완의 로컬 통과 뒤 두 번째 보드에서 약 37.5px 겹친 재실패, 앞쪽 HUD 48px 변화의 RED 재현, 공용 좌표 대신 `.playfield`에 CSS로 고정한 최종 수정과 유지한 cleanup·접근성·게임 상태 경계를 구분했다.
- 당시 전용 E2E 5/5·전체 로컬 Chromium 47/47·필수 verify 675 pass 및 기존 조건부 1 skip을 과거 실행 결과로 기록했다. 이번 문서 작업의 새 테스트 결과나 최종 Linux CI 통과로 표시하지 않는다.
- detached HEAD의 `d8092c4`가 브랜치 로그에 보이지 않은 이유, 변경을 next-preview에 다시 적용한 과정, 로컬·원격 분기와 main에서 잘못 실행한 pull, main 복구와 올바른 worktree에서의 rebase를 정리했다. `main → next-preview`의 `c896e0f`와 이후 `next-preview → main`의 PR #6 병합을 구분한다.
- 최종 수정은 `8bc3199`이며 현재 main에는 `b0f6f0a`로 병합돼 있다. 고정된 채팅 보호를 해제·복원하며 추가 worktree를 archive했고 브랜치·커밋은 보존했다. 10월 19일 `git worktree list`에서 기본 폴더만 남은 것을 확인했다.
- 기존 고정 유예 계획 관련 dirty 변경은 보존하고 이번에는 트러블슈팅과 이력 문서만 추가했다. 런타임·테스트·Git 이력은 변경하지 않으며 전체 실행 검증·커밋·push·배포는 수행하지 않는다.

## 공용 고정 유예·버티기 방지 구현

- [게임 규칙 계획](docs/gameplay/lock-delay-anti-stall-plan.md)을 구현했다. 최초 착지부터 중력과 독립적인 500ms 예산을 진행하고 성공한 이동·회전은 최대 15회 갱신한다. 위로 벽차기·같은 깊이 재낙하는 사용 횟수를 복구하지 않고 새 최저 기준 row에서만 시간·횟수를 복구한다. 공중에서 만료되면 착지 시 고정한다.
- 싱글·멀티 예측·서버의 고정 계산을 공용 core에 연결하고 기존 조각 번호 기반 유예 기록을 제거했다. 서버 시간과 입력 전후 검사로 만료된 조각에 새 입력을 적용하는 우회를 막는다. 막힌 소프트드롭은 유예를 따르고 하드드롭은 즉시 고정한다. spawn·허용된 hold 교체는 새 예산을 받고 줄 삭제 표시 동안 다음 조각의 예산은 소모하지 않는다.
- snapshot·DTO·schema·보정·재join에 유예 상태를 연결했다. 중복 상태와 오래된 snapshot으로 예산을 늘리지 않으며 클라이언트는 서버 예산을 변경하는 payload를 보낼 수 없다. PVE는 기존 AI 입력 경로에 동일 정책을 적용하고 중도 고정 시 기존 계획 폐기·학습 로그 제외 규칙을 유지한다.
- 새 core·통합 검사는 499/500ms, 15/16번째 갱신, 새 깊이, 실패 입력, 공중 만료, snapshot 복사·복원과 드롭 동작을 검증한다. 기존 60.5초 버티기 재현은 서버 ticker·싱글·멀티 예측에서 4초 이내 고정되는 회귀 검사로 추가했다. 필수 verify는 typecheck·build·artifact와 Node 682 pass·기존 조건부 1 skip·실패 0으로 통과했다. 새 Chromium E2E 3/3은 싱글 벽차기, 실제 2탭 PVP 수렴, PVE 접속 복구 뒤 예산 보존을 확인했다. 최종 전체 Chromium E2E도 기존 공격·상쇄·종료·재시작·네트워크 복구 검사를 포함해 50/50 통과했다.
- 직접 플레이한 조작감·실기기 프레임·Linux CI·운영 배포는 미검증이다. snapshot 계약 변경으로 배포 시 기존 열린 탭은 새로고침이 필요하며 서버·클라이언트를 함께 배포·rollback한다. T스핀 분류·점수·공격표·디자인·사운드·모델·데이터셋·운영 DB는 변경하지 않았다. 다른 작업의 dirty 파일을 보존했고 커밋·push·배포는 수행하지 않았다.

## 게임 효과 축소 버튼·설정·분기 제거

- 사용자 요청에 따라 싱글·멀티의 효과 축소 버튼과 preference 모듈을 삭제했다. 저장값·게임의 OS 모션 연동·runtime 옵션/전환 API·Canvas 축소 분기·멀티 축소 속성/CSS를 제거해 기존 일반 효과를 사용한다. 이전 `tetrisReducedEffects` 저장값은 읽지 않으며 홈 화면의 독립적인 OS 모션 접근성 CSS는 유지한다.
- 착지 잔상·줄 삭제 파편·공격 궤적·피격 반응·성과 문구와 기존 수명 종료/보정/페이지 종료 cleanup을 유지한다. 모바일 성과 문구는 진입 중에도 보드를 덮지 않도록 위쪽 12px 여유를 뒀다. [실제 기기 측정 가이드](docs/design/real-device-performance-guide.md)는 일반 효과 기준의 반복·버전 비교로 수정했다.
- 삭제한 preference 단위 검사는 제거하고 렌더·runtime·브라우저 검사는 일반 효과 경로로 갱신했다. 이전 저장값과 OS 모션 설정에도 버튼이 없고 착지 효과가 재생되는지, 모바일 기본/확대 글줄의 애니메이션 여러 시점이 경계 안인지 검사한다. rollback 픽셀 비교는 120ms 착지 연출 종료 후 시작하며 좌표·수렴·후속 snapshot 불변 검사는 유지한다. 고정 유예 테스트 하나는 가상 시각을 정수로 지정해 정확한 500ms 검사의 소수점 오차를 제거했다.
- 최종 필수 `bash scripts/verify.sh`는 typecheck·build·artifact와 Node 681 pass·기존 조건부 1 skip·실패 0으로 통과했다. 효과 설정 단위 검사 1개를 삭제해 앞선 682 pass보다 1개 줄었다. 새 싱글 검사는 공통 가상 시계를 16ms 진행하도록 기존 입력 helper를 사용한 뒤 3회 연속 통과했고, 최종 전체 Chromium E2E도 50/50 통과했다. 모바일 성과 문구·공격 파편·페이지 종료 cleanup·양방향 rollback·기존 고정 유예 검사를 포함한다.
- 게임 규칙·음량·서버 계약·모델·데이터셋·운영 DB는 이번 제거에서 변경하지 않았다. 실기기 성능·Linux CI·운영 배포는 미검증이며 커밋·push·배포는 수행하지 않았다. rollback 시 제거한 설정 모듈과 page/runtime/render 호출부를 함께 복구한다.

## DB 연결·이벤트 저장 전체 흐름 문서화

- [DB 전체 흐름 안내](docs/operations/database/database-flow-guide.md)에 DB의 분석 로그 역할, 환경별 단일 sink, Compose·pg·TLS 연결, startup·권한·migration, 로그 생성·검증·projection·테이블, 여러 룸의 공용 pool과 event identity, 멱등성·원자성·실패·종료, 기존 로그 import와 분석 export를 연결해 설명했다. 기존 Blueprint에는 안내 링크를 추가하고 PLAN에는 문서 위치와 검증 범위를 기록했다.
- DB 조사에서 Node 24.18.0 server build와 관련 단위 테스트 38개 통과를 확인했다. 실제 PostgreSQL 동시 저장 통합 테스트는 로컬 Docker daemon 미실행으로 재실행하지 못했고 운영 DB에는 접속하지 않았다. 테스트 정의와 실제 실행 결과를 구분했다.
- 이번 변경은 문서만 추가·보완하며 기존 gameplay 작업의 dirty 변경을 보존했다. 문서 링크·코드 블록·공백을 검사하고 전체 실행 검증은 반복하지 않는다. 저장 정책·schema·runtime·데이터·운영 환경은 변경하지 않았으며 문서 rollback은 이번 안내와 추가 링크·기록만 제거하면 된다.

---

# 2026년 10월 20일

## 누적 변경의 항목별 로컬 커밋

- 기존 고정 유예 구현 커밋 `9a0e529`는 유지한다. 남은 모바일/Git 문제 해결 기록, DB 연결·이벤트 저장 설명, 게임 효과 축소 제거, Tetra Arena favicon 에셋을 각각 별도 로컬 커밋으로 정리한다. favicon은 기존 파일을 보관하는 범위이며 페이지 참조는 추가하지 않는다.
- 현재 상태로 필수 verify를 다시 실행해 typecheck·build·artifact와 Node 681 pass·기존 조건부 1 skip·실패 0을 확인했다. 문서 로컬 링크·코드 블록·diff 공백과 SVG XML 구문도 확인했다. Chromium E2E 50/50은 앞선 구현 완료 때의 결과이며 이번에는 다시 실행하지 않았다.
- 원본 작업 파일을 보존한 채 공유 문서의 index만 항목별로 나눈다. 새 기능·데이터 변경은 추가하지 않으며 push·원격 병합·배포·DB 접속·실기기 성능 검사는 수행하지 않는다. 되돌릴 때도 관련 문서·설정 호출부·렌더 변경을 각 항목 단위로 함께 복구한다.

---

# 2026년 10월 21일

## 하드드롭 회전 기록·T-Spin Mini 계획

- [게임 규칙 계획](docs/gameplay/tspin-classification-plan.md)에 1단계 하드드롭 낙하 시 회전 기록 해제와 0칸 확정 유지, 2단계 none/mini/full 분류·전면 코너·킥 index·5번째 후보 이후 연속 회전의 승격 유지·이력 초기화를 정리했다. 게임 오버·버퍼 존과 기존 고정 유예 정책은 변경 범위에서 제외했다.
- 현재 source·caller를 확인해 serializer뿐 아니라 runtime 공개 snapshot·서버 공개 DTO·보정/재join·strict schema·성과 문구·로그 projector·PVE 경계까지 계획에 포함했다. Mini 보상은 일반 줄 삭제 점수와 기본 공격 0/1/2줄의 권장 초안으로 명시하고 기존 일반 T-Spin·콤보·B2B를 유지하도록 범위를 정했다.
- 과거 로그의 분류 누락은 미분류로 보존하며 boolean true를 full로 일괄 변환하지 않는다. 원본 로그·DB row·dataset·모델을 재작성하거나 자동 학습을 시작하지 않는다. 단계별 회귀 기준과 서버/클라이언트 동시 갱신·rollback 범위도 기록했다.
- 10월 20일 관련 테스트 109개 통과와 서버·싱글·멀티 예측의 13칸 드롭 재현은 앞선 조사 결과다. 이번에는 문서·PLAN·변경 이력만 작성하고 경로·링크·코드 블록·공백을 확인했다. 전체 실행 검증은 문서 전용 변경이므로 생략했으며 구현·테스트 추가·커밋·push·배포는 수행하지 않았다.


## 하드드롭 회전 기록·T-Spin Mini 1·2단계 구현

- 사용자 승인으로 게임 규칙 계획의 1·2단계를 구현했다. 1칸·13칸 하드드롭의 잘못된 회전 자격을 실제 입력 테스트로 먼저 재현하고 수정했다. 0칸 확정과 거리 점수는 보존한다. 독립 checkpoint에서 필수 verify 697 pass·1 skip, 싱글·PVP·PVE 관련 Chromium 4/4를 통과했다.
- boolean 판정을 none/mini/full로 바꾸고 전면 2코너와 실제 SRS 5번째 후보 승격·후속 회전 이력을 공용 core에 연결했다. 이동·낙하·새 조각·hold·재시작은 이력을 해제한다. Mini 점수 0/10/20·기본 공격 0/1/2를 적용하고 Full·일반 줄 삭제·기존 combo/B2B와 고정 유예를 유지한다.
- 공개 snapshot과 보정·재join에 회전 이력을 복사·복원한다. 같은 좌표라도 서버 이력을 갱신하고 미확정 입력·늦은 ack는 덮어쓰지 않는다. Mini 성과/안내는 `T-SPIN MINI`로 표시하며 기존 효과 수명·모바일 배치·cleanup을 유지한다.
- 새 human/PVE placement는 분류를 기록하고 로그 validator·projector에서 보존한다. enum/boolean/줄 수 불일치는 거부하며 누락된 과거 v1/v2에는 분류를 추정하지 않는다. 운영 DB·canonical hash·원본 로그·dataset·모델은 재작성하지 않았다.
- 최종 필수 verify는 공백·typecheck·build·artifact와 Node 709 pass·기존 조건부 1 skip·실패 0으로 통과했다. 전체 Chromium E2E는 53/53 통과했고, 이후 모바일 TETRIS/Mini/Full·양쪽 보드·기본/확대 글줄 조합을 확대한 성과 E2E도 1/1 통과했다. PVE executor의 Mini Single 보상·분류 로그·canonical payload 보존을 회귀 검사로 확인했다. Linux CI·실기기·실제 PostgreSQL 통합·Python 조건부 reference 검사는 이번에 확인하지 않았다. 자동 학습·커밋·push·배포는 수행하지 않았다.
- 3단계 게임 오버·버퍼 존은 후속으로 보류한다. 적용·rollback은 서버와 클라이언트를 함께 맞추고 열린 탭을 새로고침하며, 새 분류 로그를 읽는 호환성은 보존한다.

- 사용자 요청에 따라 이번 1·2단계 구현·회귀 테스트·계획 및 검증 문서를 현재 `main`에서 하나의 로컬 커밋으로 정리한다. 마지막 검증 이후 실행 코드 변경은 없으므로 테스트는 반복하지 않고 Git diff 공백과 문서 링크를 확인한다. 원격 push·병합·배포는 수행하지 않는다.

---

# 2026년 10월 22일

## 게임 오버·버퍼 존 차이와 변경 위험 조사

- [조사 및 수정 계획](docs/gameplay/top-out-buffer-zone-plan.md)에 사용자 지정 2009 설계 문서와 TetrisWiki의 게임 오버 분류, 현재 partial lock-out·garbage overflow·spawn 차이를 정리했다. 40행 단일 보드와 20행 표시 영역, 초기/next/hold 생성, 서버 판정·클라이언트 보정·PVE 후보·통신·로그의 변경 범위를 연결했다. 모든 상용 게임의 공통 규칙이나 최신 공식 규정으로 단정하지 않는다.
- 상단 일부 고정+줄 완성에서도 즉시 종료하고 숨은 cell이 사라지는 입력, visible 천장의 garbage overflow, 40행 socket 거부, AI 부분 배치 제외를 assert로 재현했다. 새 `lock_out` 사유의 canonical projector 거부와 같은 board/index의 local gameOver만으로 보정되지 않는 경계도 확인했다.
- 사람 로그의 `client_reported` 성격과 서버/PVE 관찰 시점 차이, v3 validator·canonical·SQL 계약, event identity/hash 보존, 과거 dataset·Python parity·기존 모델 호환성 위험을 기록했다. 현재 DB readiness가 migration 버전 2와 정확한 일치를 요구하므로 확장 migration 후 사용할 호환 rollback 빌드를 먼저 준비하도록 계획했다. 운영 DB row·volume·원본 로그·모델·canonical 산출물은 변경하지 않는다.
- Node 24.18.0 server build와 관련 기존 테스트 260개 통과·실패/skip 0을 확인했다. 이번 변경은 계획·PLAN·변경 이력뿐이며 공백·문서 링크 49개·계획의 코드 경로 64개·코드 fence 검사도 통과했다. 전체 verify·브라우저·실제 PostgreSQL·성능·ML full 평가는 미실행이다. 구현·커밋·push·배포·자동 학습은 수행하지 않았으며 문서 rollback은 이번 계획과 연결된 상태/이력 항목만 되돌리면 된다.

## 게임 오버 계획의 피드백·열린 천장 반영

- 계획 §5·§7·§9·§11에 전체 상단 고정 시 줄 삭제/상쇄/garbage 없는 Lock Out, 버퍼 천장 밖 코너 막힘, 열린 천장과 위로 확장된 Canvas, V4의 추론 전 RULESET_INCOMPATIBLE fallback과 배지 사유 표시를 반영했다. 가시 게임판은 20행을 유지하고 전체 렌더/효과 좌표를 통일하며 상단 표시 범위를 넘는 조각의 위치도 보완한다.
- AI의 다음 spawn 검사는 실제 조각과 서버 후처리 문맥을 사용하고 생존 후보 우선 정책까지 연결하도록 보강했다. 중앙 사각 영역 점유만으로 종료시키거나 문맥이 부족한 예측을 확정 label로 저장하지 않는다. BFS는 활성 조각에서 출발하는 현재 구조를 유지하고 측정·후보 동등성 근거 없이 행을 제한하지 않는다.
- 이전 작은 fixture 검사에서 I/J별 spawn 차이·빈 20/40행 T 후보 각각 34개·고스트가 버퍼에 숨는 사례를 확인했다. 이번에는 문서만 수정하고 공백·링크·경로·코드 fence 검사를 통과했다. 앞선 260개 테스트 결과는 초기 조사 기록이며 이번에 재실행한 결과가 아니다. 코드·DB·모델 변경이나 배포는 수행하지 않았고 브라우저·성능은 구현 후 검증한다.

## 게임 오버 계획 1단계: 규칙·fixture 고정 완료

- [공용 JSON fixture](test/fixtures/top-out-buffer-zone.json)와 [계약·재현 테스트](test/testTopOutBufferContract.js)를 추가했다. 전체 상단 고정의 후처리 중단, 부분 고정+줄 삭제, 7종 초기 생성, 하강 실패와 block-out 구분, 천장 코너, 실제 다음 조각·생존 후보 우선, garbage의 Skyline/천장 경계, BFS 후보 동등성, 열린 천장 좌표·숨은 ghost, V4 fallback 및 v3 관찰 단계를 고정했다.
- 테스트는 현재 서버/코어의 차이를 명시적으로 관찰하며 새 40행 gameplay가 구현됐다고 주장하지 않는다. `src`·실제 wire·DB·모델은 변경하지 않았다. 3단계에서 같은 fixture를 목표 결과 assertion에 연결하고 현재 차이를 확인하는 assertion을 교체하도록 기록했다. 상단 2행/60px은 좌표 검증 fixture이며 최종 디자인 높이로 확정하지 않았다.
- 새 검사 23개 통과. Node 24.18.0 최종 필수 verify는 공백·typecheck·build·artifact와 **732 pass·기존 조건부 1 skip·실패/todo 0**으로 통과했다. 첫 sandbox 실행의 기존 HTTP 통합 2개는 로컬 포트 EPERM 실패였으며, 로컬 포트 허용 후 전체 verify를 재실행해 통과했다. JSON·새 파일 공백·문서 링크·fence도 확인했다.
- 브라우저·실제 PostgreSQL·BFS 성능·ML 평가는 미실행이다. 다음 2단계 저장 호환 기반은 시작하지 않았으며 커밋·push·배포·학습은 수행하지 않았다. 되돌릴 때는 새 fixture/계약 테스트와 1단계 문서 항목만 복구하고 앞선 계획·데이터·사용자 변경은 보존한다.

## 게임 오버 계획 2단계: v3 저장 호환 기반 완료

- `gameplayLogContext`와 v3 전용 검증을 추가해 buffer20-v1·40×10·좌표계·조각 cell·관찰 단계·terminal 사유를 raw/canonical 경계에서 검증한다. v3 projector만 새 metadata와 lock_out 사유를 보존하며 legacy 투영·identity/hash는 유지한다. human/heuristic의 trust level과 현재 20행 gameplay·v1/v2 로그 생성은 유지한다.
- 기존 001/002를 수정하지 않고 003 SQL migration에 v3 shape/context CHECK를 추가했다. runtime readiness는 정확히 migration 3을 요구하며 기존 bounded write·timeout·retry·single-sink는 유지한다. match/receipt에 서버 규칙 식별자를 보존하고 종료 뒤 late log에도 적용한다. v3 규칙 불일치는 receipt 소비 없이 거부하며 client identity/geometry를 서버 문맥으로 설정한다.
- JSONL importer는 v3 저장·완결성 판별과 혼합 규칙 검출을 지원한다. 현재 ML exporter는 v3가 섞인 경기를 UNSUPPORTED_GAMEPLAY_RULESET으로 제외해 20행 후보 재생성·과거 데이터 혼합을 막는다. 새 모델 학습·dataset·canonical 원본 재작성은 하지 않았다.
- 최종 필수 verify는 Node 24.18.0의 typecheck·build·artifact와 **741 pass·기존 조건부 1 skip·실패/todo 0**. 격리 PostgreSQL 17.10은 **9/9**, migration 2→3/재실행/row·hash 보존/v3 insert·duplicate·conflict/rollback runtime을 확인했다. migration 개수의 기존 concurrency 기대값 2가 한 번 실패해 3으로 갱신한 뒤 통과했다.
- Docker production boundary에서 read-only/non-root·TLS 앱의 PVP/PVE 종료·재시작 **2/2**, DB 중단 중 PVE **1/1**, v3 저장 후 재기동·backup/restore snapshot 일치·privacy 0·duplicate 0·exit 0·pool 연결 0을 확인했다. 테스트 전 로컬 Docker Desktop을 기동했고 테스트용 자원은 스크립트가 정리했다. 운영 DB·배포·실기기·BFS 성능·ML full 평가는 수행하지 않았다.
- 검증한 dist·package/lockfile·Node 버전·manifest를 로컬 `release-artifacts/top-out-stage2-rollback-2026-10-22.tar.gz`로 보존했다(SHA-256 `6be7d05a859f2e8c49602e4111c19ec1fc488601780463836fe3c129e82fac8d`). 생성물은 Git/Docker context에서 제외하며 [계획 §13](docs/gameplay/top-out-buffer-zone-plan.md#13-2단계-저장-호환-기반-완료-2026-10-22)·운영 runbook에 복구 기준을 기록했다. DB를 축소하지 않고 migration 3 호환 reader/기존 gameplay 빌드를 사용한다. 3단계·커밋·push는 시작하지 않았다.


# 2026년 10월 23일

## 버퍼 존 3단계: 40행 gameplay 통합

- 보이는 20행 위에 숨은 20행을 같은 board에 저장하도록 싱글·멀티 예측·서버를 연결했다. 공용 spawn의 최초 충돌/한 행 하강과 O 중심 위치를 통일하고, 전체 상단 고정의 즉시 Lock Out·부분 고정 생존·실제 버퍼 천장 overflow·T-Spin 천장 경계를 적용했다.
- 20행 필드 위에 2행 Canvas 표시 영역과 열린 윗테두리를 추가했다. 셀·고스트·착지·줄 효과를 같은 내부 좌표로 표시하고 더 높은 조각의 열 위치를 보인다. 40행 wire/protocol 2·경기 UUID·잘못된 local gameOver 복구를 연결했다.
- heuristic은 다음 조각·회전 이력·공격/상쇄·garbage 문맥으로 생존을 평가한다. 40행의 V4는 추론 전 명시적으로 heuristic으로 전환하며 사유를 본문에 표시한다. 새 v3 생성과 receipt 버전 낮추기 차단을 연결하고 기존 ML builder/exporter에서 새 규칙을 분리했다. frozen model·dataset은 보존했다.
- Lock Out의 게임 combo/B2B 상태를 바꾸지 않으면서 공격 결과 combo를 0으로 기록해 첫 종료 로그의 투영 실패와 성과 연출을 막았다. 실제 core·runtime·서버·로그 fixture, hidden 보정·늦은 다른 경기 응답·V4 미호출·렌더 좌표 회귀를 추가했다.
- 최종 필수 verify는 Node 764 pass·기존 조건부 1 skip·0 fail, 전체 Chromium 55/55·최종 빌드 2/2, 격리 PostgreSQL 9/9 통과했다. 브라우저 v3 590건의 검증/투영과 기존 ML exporter의 540개 배치 제외·원본 불변을 확인했다. 상세는 [계획 §14](docs/gameplay/top-out-buffer-zone-plan.md#14-3단계-40행-gameplay-통합-2026-10-23)를 따른다. 기존 Python 문서 계약 테스트 두 곳의 옛 경로를 바로잡은 뒤 ML Node 35/35·Python 115/115 통과했다. 운영 DB·배포·실기기·ML full 실행은 하지 않았으며 4/5단계는 자동 시작하지 않는다. 커밋·push하지 않았다.

## 싱글 상단 자동 고정의 게임 오버 표시 복구

- 가시 보드 맨 위의 블록에 막혀 새 조각이 한 행도 내려가지 못하면, 500ms 유예 뒤 내부 상태와 로그는 `lock_out`으로 종료됐지만 React HUD는 `playing`으로 남았다. 입력 timer가 중단되고 재시작 UI도 보이지 않아 멈춘 것처럼 보였다.
- 공용 runtime의 `refreshLockDelay`에서 자동 고정 직후 표시 상태를 발행하도록 한 줄을 추가했다. 기존 스폰·고정 유예·종료 규칙, 서버 계약·DB·ML 데이터 형식은 변경하지 않았다.
- next/hold로 생성된 하강 불가 조각의 자동 종료·HUD 통지·입력 정리·재시작과 유예 중 좌우 탈출을 검사했다. 수정 전 HUD assertion 2개가 실패하는 것을 확인했고 수정 후 새 회귀 3개가 통과했다. 실제 Chromium에서도 고정된 bag의 중앙 stack을 쌓아 자동 종료 화면과 재시작 후 입력을 확인했다.
- 필수 `bash scripts/verify.sh`는 typecheck·build·artifact와 Node **767 pass·기존 조건부 1 skip·0 fail**, 관련 Chromium **14/14** 통과했다. 실제 DB·ML 검증은 표시 통지 변경 범위가 아니므로 반복하지 않았으며 운영 배포·실기기 검증은 하지 않았다. 이 버그 수정만 되돌릴 경우 runtime의 표시 발행과 대응 회귀 검사·기록을 함께 복구하면 되고 DB rollback은 필요 없다. 커밋·push·다음 단계는 시작하지 않았다.

## 가이드라인 스폰 확인과 상단 표시 여백 확대

- 2009 Guideline §3.4·Appendix A1.2.1과 현재 공용 spawn을 대조했다. 바닥 기준 21·22행(I는 21행)에서 생성 충돌을 먼저 검사하고 가능할 때 즉시 한 행 내리는 기존 구현이 일치해 규칙 좌표는 유지했다. 7종 실제 반환 cell과 바닥 기준 행 번호를 fixture에서 검증하고 좌표 설명을 코드에 추가했다.
- 상단 여백을 2행/60px에서 4행/120px로 늘려 Canvas·반응형 비율을 300×720으로 맞췄다. 가시 필드는 20행/300×600이다. 여백을 감싼 외곽 frame을 제거하고 가시 필드의 옆면·바닥에만 CSS frame을 배치했다. 내부 board·예측·socket·DB/v3·ML 형식은 변경하지 않았다.
- 표시 여백을 넘어간 cell도 실제 40행 board에 보존한다. 가비지로 row 16→15가 돼 표시 범위를 벗어나도 다음 spawn이 비어 있으면 생존하는 경계를 서버/AI와 검증했다. renderer는 표시 밖 고정 cell을 그리지 않으면서 원본을 보존하고 더 높은 활성 조각에는 기존 열 위치 표시를 유지한다. fixtureVersion 2는 표시 계약 변경이며 gameplay/log 버전과 별개다.
- 관련 Node 47/47, 최종 필수 verify는 **769 pass·기존 조건부 1 skip·0 fail**이다. 전체 Chromium 55/56 후 새 frame 검사의 CSS content/border 높이 해석을 정정했고 최종 빌드 관련 3/3 재실행으로 56개 항목의 통과를 확인했다. 1600px·390px 실제 화면도 확인했다. [계획 §14](docs/gameplay/top-out-buffer-zone-plan.md#14-3단계-40행-gameplay-통합-2026-10-23)에 좌표 표·여백 초과와 종료 조건·검증을 기록했다.
- 운영 배포·실기기·DB/ML 검증은 수행하지 않았다. rollback은 표시 행 수·Canvas/CSS·대응 fixture/회귀 검사를 함께 되돌리며 DB 변경이 필요 없다. 커밋·push·다음 단계는 시작하지 않았다.

## 버퍼 존 4단계: 경계·운영 검증 완료

- 구버전 protocol 누락/1/3 탭의 실제 session 거부, 현재 탭 연결 유지, 최신 ack의 hidden cell 보정·오래된 ack 폐기를 검사했다. 사람 hard drop의 server commit·전송·저장 응답을 세는 브라우저 관찰기를 추가하고 기존 PVP/PVE 종료·재시작 검사에 연결했다. 관찰 산출물에는 board·credential을 남기지 않는다.
- 격리 Docker DB의 완료 cohort와 브라우저 수락/명시적 거부를 모드·human/AI별로 대조했다. 최종 2경기·4명의 예상 25건/저장 21건 차이는 사람 로그의 RATE_LIMITED 4건과 일치했고 설명되지 않는 누락·예상 밖 저장은 0이다. 기존 10초당 사람 로그 10건 제한을 유지한다. 빠른 정상 플레이의 기록도 거부될 수 있어 완전한 행동 모방 데이터로 사용할 수 없음을 명시했다.
- 실제 PostgreSQL 검사에 lock_commit/lock_out 배치와 여섯 종료 사유 v3 저장을 추가했다. migration·legacy row/hash 보존·duplicate/conflict·현재 gameplay 재기동을 확인했다. Docker의 DB 중단·bounded 실패·gameplay 진행·단일 sink·정상 종료·재시작·backup/restore·privacy/중복 검사를 통과했고 테스트 자원을 정리했다.
- 실제 20행 rollback 빌드와 현재 40행 빌드의 유한 로컬 측정 스크립트와 [원시 결과](docs/gameplay/verification/top-out-buffer-zone-stage4-measurement-2026-10-23.json)를 추가했다. 방문 수는 별도 V8 coverage로 계수하고 시간 측정에서는 중지한다. 40행 후보 150개를 서버 입력으로 재생했다. 후보 평가 p95 최대 약 1.395ms, 8 PVP room/16명 ticker batch p95 0.172ms, snapshot 평균 약 1.65배다. 구조상 두 board를 채운 canonical 10,106 bytes·wire 8,970 bytes는 기존 상한 안이며 임의 BFS pruning·production instrumentation은 추가하지 않았다.
- 전체 브라우저 raw v3 601건(start 29/placement 549/over 23)의 검증·투영, identity 중복/conflict 0과 원본 불변을 확인했다. import는 19경기 완결/10경기 불완전으로 분리하고 기존 ML exporter는 배치 549건을 UNSUPPORTED_GAMEPLAY_RULESET으로 제외했다. [로그 감사 산출물](docs/gameplay/verification/top-out-buffer-zone-stage4-log-audit-2026-10-23.json)에 checksum·단계·제외 결과를 남겼다.
- 최종 필수 verify는 **769 pass·기존 조건부 1 skip·0 fail**, 전체 Chromium **58/58**, 실제 PostgreSQL **9/9**, Docker 정상 **2/2**·DB 중단 **1/1**, ML parity Node **35/35**·Python **115/115** 통과했다. 검증 중 fixture helper 인자 오류와 공유 dist 동시 재빌드 실패를 보완하고 DB 검사는 최종 빌드 뒤 단독으로 통과시켰다. 상세 조건·재현·한계는 [계획 §15](docs/gameplay/top-out-buffer-zone-plan.md)에 기록했다.
- 이번 단계는 검사·측정·기록 변경이며 게임 규칙·socket/DB/log 형식·기존 빈도 제한·모델은 그대로다. V4/rollback 산출물 checksum을 보존했다. 운영 접속·배포·실기기·장시간 운영 부하·ML full 실행·새 학습 파이프라인은 수행하지 않았다. 5단계·커밋·push는 시작하지 않았다. 검증 추가분의 rollback에는 runtime/DB 변경이 필요 없다.


## 버퍼 존 5단계: 운영 배포 준비 (2026-10-23)

- 사용자 요청으로 실제 OCI 운영 배포를 시작했다. 현재 842b744/migration 2와 app/PostgreSQL healthy·HTTPS 200을 확인했다.
- 배포 전용 source-less 검사의 과거 V4 기대값을 수정했다. 실제 40행 PVP/PVE·명시적 heuristic fallback과 패키지에 보존된 V4 artifact checksum을 함께 검사한다.
- 배포 workflow는 실행 중 app과 후보의 DB 기대 버전이 다르면 migration 전에 중단한다. 2→3 전환은 검증한 stage2 rollback 이미지·접속 종료·유입 차단·backup을 갖춘 수동 절차를 사용한다. 실제 전환 결과는 후속 실행 기록에 남긴다.

## 버퍼 존 5단계: 운영 배포 완료 (2026-10-23)

- 배포 commit `bbf26b72554907017765338c331416f32debc80a`를 main에 반영하고 [CI #39930149609](https://github.com/Sleepingco/Tetris_multi/actions/runs/39930149609)의 Fast/Browser/Docker/PostgreSQL 네 job success를 확인했다. 로컬 verify 769 pass·기존 1 skip, source-less release 1/1과 실제 workflow의 버전 전환 중단 경로를 검증했다.
- 운영 custom-format backup 42,327,177 bytes를 임시 DB에 restore해 기존 143,404건의 event_id/event_sha256/ingested_at 해시 일치를 확인했다. 접속 0건을 세 번 확인하고 약 83초간 app 신규 유입을 막은 뒤 migration 2→3·재실행과 app만 교체했다. 현재 image는 bbf26b7이며 기존 Caddy 통계 경로·PostgreSQL container/volume·row를 보존했다.
- 실제 공개 HTTPS에서 싱글 종료/재시작·1600/390px·PVP/PVE 완료·40행 snapshot·명시적 V4→heuristic 전환을 확인했다. 네 HTML/진입 JS가 local dist와 checksum이 같았다. 운영 DB에 새 v3 start 2/placement 33/over 2를 저장했고 예상 33/실제 33·누락/중복/문맥 오류 0, 사람 commit/전송/성공 22/22/22·RATE_LIMITED 0, write_failed 로그 0이다. 최종 event 143,441건이며 기존 best-effort/10초 10건 한도는 유지한다.
- migration 3 호환 20행 rollback image 6be7d05를 별도 보관하고 실제 운영 DB 기동·healthy·HTTP 200·exit 0/OOM false를 확인했다. migration 2 전용 842b744로 직접 복구하지 않는다. 보호된 backup과 image checksum·운영 값·복구 절차는 [실행 기록](docs/operations/history/oci/oci-buffer-zone-deployment-2026-10-23.md), 집계 증거는 [산출물](docs/gameplay/verification/top-out-buffer-zone-stage5-production-smoke-2026-10-23.json)에 남겼다.
- 실기기·장시간 부하·off-VM 재해 복구·기존 의존성 audit 영향 분석·ML 재학습/행동 모방 수집 개편은 수행하지 않았다. 구버전 탭은 새로고침해야 한다.


## 2026-10-23 — 기존 GitHub Actions 배포 단계의 schema 전환 대응

- `.github/workflows/deploy-production.yml` 자체의 배포 단계를 수정했다. 별도 배포 SH/JS 없이 기존 CI 성공 확인·소스 전송·이미지 빌드를 유지하고, 같은 workflow의 SSH `run` 안에서 backup 실제 restore·기존 event 해시, 접속 0건/503 차단, migration 재실행, 호환 rollback boot·app만 교체를 수행한다.
- schema 변경 시 새 DB version을 지원하는 rollback image tag와 archive checksum을 요구한다. 실패 복구는 실제 DB version에 맞는 image를 선택하며 운영 row/volume·Compose/Caddy 원본을 덮어쓰거나 삭제하지 않는다.
- Single/PVP/PVE·40행·V4 fallback·v3 로그 계약은 기존 main CI 검사를 사용한다. CD는 정확한 commit의 CI 성공과 운영 DB version·event 보존·healthy/HTTPS 200·기동 write_failed 로그를 검사한다. 별도의 브라우저 smoke/cohort 실행기나 런타임 권한 변경은 추가하지 않는다.
- workflow에 실제 적힌 원격 명령을 추출해 격리 대역에서 성공·실패·rollback을 검사한다. 이번 수정은 Actions dispatch·운영 재배포를 수행하지 않는다.
- Node 24.18.0 `bash scripts/verify.sh`: **781 pass·기존 1 skip·0 fail**. YAML 내부 명령을 직접 검사하는 성공/실패/복구 **12/12**, workflow YAML·Bash 구문과 문서 경로·diff 검사가 통과했다. 실제 GitHub Actions/OCI 실행은 미검증이다.


# 2026년 10월 25일

## 최근 배포·통계·게임오버 표시 문제의 트러블슈팅 기록

- [트러블슈팅 문서](docs/quality/troubleshooting.md)에 PostgreSQL 임시 초기화 서버의 조기 readiness, Caddy 개별 파일 bind mount와 Compose 환경변수, 정확한 main CI provenance 검사, candidate unhealthy rollback, Umami CSP collector 및 Brave 차단 한계, 싱글 lock_out HUD 표시 누락을 증상·확인된 원인·조치 순서로 정리했다.
- 후보 앱 unhealthy의 근본 원인과 Brave 차단 해제 비교는 당시 확인되지 않았다고 명시했다. 10월 23일 실제 버퍼 존 배포의 검증 결과는 별도 OCI 실행 기록과 연결했다.
- 문서만 변경했다. 전체 테스트는 실행하지 않았으며, `git diff --check`와 새로 추가한 링크 경로를 확인했다.
## 2026-10-28 — 블록 장식은 메인 화면에만 표시

- 메인 화면의 테트리스 블록 장식은 남기고 싱글·로비·멀티에서는 제거했다. 공용 격자와 그라데이션은 유지한다. 실행 검증은 수행하지 않았다.
