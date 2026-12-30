> **보관 문서**: 2026-12-30까지 `PLAN.md`에 쌓인 기록을 그대로 옮겼다. 아래의 ‘현재’, ‘다음’, ‘미실행’, ‘배포 전’은 각 항목을 쓴 날의 상태다. 지금의 상태와 다음 작업은 [PLAN.md](../../PLAN.md)를 따른다.

# PLAN 이력 (2026-12-30까지)

- Role: 이 문서는 현재 저장소의 단일 기준 문서다.
- Use: 현재 사실, 구조, 멀티 방향, 다음 액션을 한 곳에서 본다.
- 2026-12-18 기준 마지막으로 확인한 [운영 배포](https://github.com/Sleepingco/Tetris_multi/actions/runs/50007500229)는 `0640409`이며 DB 스키마는 3이다. 10월 버퍼 존 전환은 [당시 CI 기록](https://github.com/Sleepingco/Tetris_multi/actions/runs/39930149609)을 따른다. 7월 OCI/PostgreSQL 전환에서 기존 JSONL 131건을 멱등 import하고 실제 게임 뒤 195행을 보존했다. JSONL은 로컬·테스트 기본값과 명시적 롤백 원본으로 유지한다.

## Current Project Status

### V3 Node.js CPU 병목 진단 (2026-12-29)

- [30명 반복 및 100명 과부하 진단](../../docs/operations/deployment/postgres-v3-cpu.md)에서 30명 기준 메인 스레드 CPU 시간 중 로그 처리 66.05%, 상태 동기화 10.30%, 판정 1.82%를 관측했다. 저장 준비 결과를 재사용하는 안을 우선 검증한다. 격리 진단에서 30명은 810/810건, 100명은 108/600건이 저장됐다. 서비스 코드는 유지했다.

### V3 PostgreSQL PVP 부하 측정 (2026-12-29)

- [격리 부하 측정](../../docs/operations/deployment/postgres-v3-pvp-load.md)에서 앱과 DB를 각각 0.25 CPU로 제한했다. 30명부터 앱 CPU가 한도에 근접했고, 200명 30초 실험에서는 종료 구간을 포함해 전송한 배치의 97.32%가 DB에 없었다. V4 수집 전 V3의 동시 저장 거절과 종료 로그 누락을 우선 검토한다. 운영 동시 접속 한도는 미확정이다.

### 게임 로그 V4 설계 (2026-12-29)

- [설계 계획](../../docs/ai-ml/strategy/game-log-v4-design-plan.md)은 현재 P4·A0·T2/T와 조작 보조 정책을 동결하고 V3와 별도로 조각별 입력 시도·서버 판정·AI 결정을 기록하는 안이다. DB 004 적용, V4 수집·부하 시험과 배포는 미실행이다.

### 홈 바로 대전과 화면 마감 (2026-12-29)

- 홈의 버튼 한 번으로 CNN P4 경기를 시작한다. 로비 주소의 `?play=ai`로도 같은 흐름을 연다. 모델을 쓸 수 없으면 로비에서 휴리스틱 대전을 안내한다. 링크 미리보기 태그와 이미지를 추가했으며 운영 배포 전이다.

### 배경음악과 줄 삭제음 (2026-12-30)

- 홈·로비에는 `Paper Comet`, 싱글·대전에는 `Liquid Atlas`를 사용한다. 두 곡의 출처와 CC0 라이선스는 [README](../../README.md#음원-출처와-라이선스)에 기록했다. 줄 삭제음은 줄 수에 따라 높이와 음량이 커지는 Web Audio 합성음이다.
- BGM은 첫 사용자 조작 후 현재 화면에 필요한 곡만 디코딩한다. [재생 코드](../../src/client/game/runtime/sound.ts)는 Web Audio에서 유효 샘플에 맞춰 끝점을 지정해 AAC 인코딩 여분을 건너뛴다.

### 모바일 대전 화면과 터치 조작 (2026-12-18)

- 홈과 경기 상단에서 자동·간단·전체를 고른다. 자동은 세로 5버튼과 내 보드 좌우 탭 회전, 가로 7버튼을 사용한다. 직접 선택한 모드는 기기에 저장한다.
- 싱글·PVP·PVE에서 이동 버튼을 양 끝에 배치했다. 대전 중 상대의 고정 블록이 상단 8행에 닿으면 주의, 4행에 닿으면 위험을 표시한다. 상대 미니 보드는 폭 740px 이상, 높이 350px 이상인 가로 화면에만 보인다.
- 간단 조작은 높이 76~92px의 버튼을 사용하며, 스폰 영역 4행을 포함한 보드 전체를 위쪽에 배치한다. 가로 대전은 상대 이름과 점수·줄 수를 작은 미니 보드 옆 상단에 모은다.
- 높이 700px 이하의 가로 터치 로비는 대기실과 채팅을 탭으로 나눈다. [터치 회귀 검사](../../e2e/productTouchControls.spec.js)는 경기 화면 12종과 가로 홈·로비 6종을 다룬다. 홈·로비에서는 주요 버튼과 입력창이 화면에 온전히 들어오며 터치 가능한지 검사한다. 실기기 조작감은 미검증이며 운영 배포 전이다.

### 프로젝트 소개와 포트폴리오 (2026-12-18)

- [실행 안내](../../README.md)와 [포트폴리오](../../docs/portfolio/portfolio-project-document.md)는 배포 버전의 대전 화면, 디자인 변화, AI 모델 선택과 운영 한계를 다룬다. 실험별 근거는 [AI 문서 색인](../../docs/ai-ml/README.md)에 정리했다.

### 사람 모방 PVE 체감 속도와 목표 실행 감사 (2026-12-17)

- [조사 결과](../../docs/ai-ml/experiments/human-imitation-feedback-audit-2026-12-17.md)에서 첫 좌우 입력과 하드드롭 직전 대기 분포 차이를 확인했다. 새 32경기에서 목표 실패는 6/2,852턴이었다. BFS 보조를 유지한다. PVP와 PVE 공통 세션이 3개뿐이므로 모드별 시간 보정 전에 세션 편중을 검토한다.

### CNN PVE 첫 조작 T2 적용 (2026-12-17)

- [첫 조작 대기](../../docs/operations/deployment/cnn-pve.md)에 버튼과 줄 삭제 여부에 따른 T2 분포를 적용했다. 550ms 제한을 제거했다. 로컬에서 `npm run start:cnn` 실행 후 AI PVE → 사람 모방 AI를 선택한다. [배포 #25](https://github.com/Sleepingco/Tetris_multi/actions/runs/50007500229)에서 `0640409` 반영을 확인했다.

### 2026-12-17 — CNN 첫 입력 대기 비교

- [T0~T3 결과](../../docs/ai-ml/experiments/human-first-input-timing-2026-12-17.md)에서 사람 PVE 검증 11경기의 PPS와 배치 간격 분포에 T2가 가장 가까웠다. 24시드에서 목표 성공은 모두 959/960이다. T2도 빠른 연속 고정이 많아 서비스 변경은 보류했다.

### 사람 배치 시간 조사 (2026-12-17)

- [운영 DB 백업 분석](../../docs/ai-ml/experiments/human-first-input-pps-audit-2026-12-17.md)에서 40행 9,917쌍의 직전 고정부터 다음 입력 시도까지 측정했다. 조작 가능 시각은 미관측이다. PVE의 배치 간격 중앙값은 1,121ms, 경기별 PPS 중앙값은 0.807이다. 모델과 서비스 설정은 유지했다.

### Socket.IO 보안 패치와 CNN 하드드롭 간격 (2026-12-17)

- Socket.IO 4.8.3을 유지하고 배포 잠금 파일의 engine.io 6.6.13, socket.io-adapter 2.5.9, ws 8.23.3을 검증했다. 변경된 이미지 배포 전에는 운영 반영 여부를 확인할 수 없다.
- [CNN 실행 정책](../../src/server/services/authoritativeTickerService.ts)의 초기 550ms 하한은 T2 도입 시 제거했다.

### CNN PVE 공유 Worker (2026-12-17)

- CNN 경기의 단일 슬롯을 없애고 작업자 한 개에 실행 포함 32개까지 순차 처리한다. 종료된 경기 취소, 응답 시한과 재시작 대기를 적용했다. [로컬 부하 검사](../../docs/operations/deployment/cnn-worker-load.md)에서 앱 320MiB와 CPU 0.25개 조건을 사용했다. 초기 운영은 소수 경기에서 지연을 관측하고 OCI에서 다시 검증한다. 이전 로컬 미리보기의 한 경기 제한은 구형 P에만 남는다.

### PostgreSQL 기동 검증 (2026-12-17)

- 운영 Docker 검증은 DB를 일시 정지한 상태에서 PVE 진행과 첫 시도 이후의 저장 실패 로그를 확인한다. 쓰기 시간 예산에 따라 종료되는 동작을 검사한다.

- 새 연결의 TLS·인증 지연을 수용하도록 스키마 확인은 전용 연결에서 연결·쿼리에 각각 5초를 허용한다. 런타임 연결 제한은 1초이며 기동 실패 로그에서 원인을 고정 코드로 확인할 수 있다. [저장소 제한](../../docs/operations/database/database-flow-guide.md)을 따른다.

### 사람 모방 AI 운영 선택 옵션 (2026-12-16)

- AI PVE 메뉴는 휴리스틱과 CNN P4 기반 사람 모방 AI만 표시한다. 운영 이미지에 가중치 두 개를 포함하고 CNN을 기본 활성화한다. [활성화 및 복구 절차](../../docs/operations/deployment/cnn-pve.md)를 따른다. 실제 운영 VM 부하와 PostgreSQL 연동은 미검증이다.

### Human 모방 AI — 로컬 실험 미리보기 (2026-12-02)

- [P4 하드드롭 패턴 진단(12-16)](../../docs/ai-ml/experiments/human-placement-cnn-drop-pattern-2026-12-16.md)에서 같은 목표 870턴 중 두 번 조작 후 하드드롭은 사람 79턴, 보조를 켜거나 끈 P4 모두 131턴이었다. A0의 첫 소프트드롭 선택은 별도 진단에서 0/15턴이었다. 현재 보조를 유지했다.
- [CNN P4 로컬 연결(12-16)](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md#cnn-p4-미리보기) 완료. `npm run start:cnn`에서 **AI PVE → 사람 모방 AI · CNN P4**를 고른다. Node.js 작업 스레드가 목표를 정하고 기존 A0·T 및 조건부 BFS가 조작한다. 검증 1,378턴에서 PyTorch 선택과 일치했다. 기존 로컬 정책도 선택할 수 있고 운영은 비활성이다.
- [63% 정체 원인과 중단 기준(12-16)](../../docs/ai-ml/experiments/human-placement-cnn-plateau-2026-12-16.md)에서 P4 오답 508턴 중 417턴은 다섯 CNN이 모두 놓쳤다. 같은 입력의 반복 튜닝은 종료를 권고하며 P4 8 epoch를 오프라인 기준으로 유지한다. 63%가 예측 상한이라는 근거는 없다.
- [P7 과거 배치 GRU 대조(12-16)](../../docs/ai-ml/experiments/human-placement-cnn-history-2026-12-16.md)에서 1,378턴 중 P4는 870턴, 길이 대조는 874턴, P7은 872턴을 맞혔다. 이력이 있는 1,088턴에서는 P7이 두 대조보다 2턴 적게 맞혔다. 오프라인 P4 8 epoch와 기존 로컬 하이브리드를 유지한다.
- [P4·P5·P6 순위 학습 결과(12-15)](../../docs/ai-ml/experiments/human-placement-cnn-hard-negative-2026-12-15.md)에서 1,378턴 중 기존 P4는 870턴, 무작위 P5는 875턴, 상위 오답 P6은 876턴을 맞혔다. P6의 두 정확도 차이 구간이 0을 포함하고 Hold F1도 하락했다. 오프라인 기준 P4와 기존 로컬 하이브리드를 유지한다.
- [P4 상위 후보 오류 분석(12-15)](../../ai-harness/runs/human-placement-cnn-top3-analyze-result-2026-12-15.md)에서 2·3위 오답 350건 중 257건은 Hold가 같았다. 다음 실험으로 같은 Hold 분기 안의 후보 순위 학습을 제안했다. 새 학습과 Node.js 이식은 미실행이다.
- [P4 학습 곡선과 서버 자원(12-15)](../../docs/ai-ml/experiments/human-placement-cnn-learning-curve-2026-12-15.md)에서 92경기 8·16·32 epoch의 검증 Acc는 63.13%·62.26%·60.96%였다. 1,632회 갱신에서 69→92경기는 +0.29%p로 불확실했다. 오프라인 기준 P4 8 epoch와 기존 로컬 하이브리드를 유지한다. 운영 앱에 PyTorch를 상주시키는 방식은 메모리 여유가 작아 보류한다.
- [CNN 배치 판단 비교(12-15)](../../docs/ai-ml/experiments/human-placement-cnn-2026-12-15.md)에서 같은 입력 MLP 618건, CNN 866건, CNN과 보드 변화량 870건을 맞혔다. 개발 검증 1,378턴에서 P4 Acc 63.13%, 셀 F1 0.6711, Hold F1 0.4000, CE 1.2110이다. P4는 후속 검증 기준을 충족했다. 두 CNN 간 우열은 불확실하며 현재 로컬 하이브리드는 그대로다.
- [배치 전후 보드 변화로 위치·방향 재평가(12-14)](../../docs/ai-ml/experiments/human-placement-board-change-2026-12-14.md)에서 P의 Hold 결정을 고정하고 5개 계수만 추정했다. 40행 개발 검증 1,378턴의 정확 배치는 603→794건, 23경기 중 21경기 개선·2경기 동률이었다. Hold 후 정확 배치 12→11건으로 사전 보존 기준을 충족하지 못해 채택을 보류했다. 로컬 하이브리드는 그대로다.
- [하이브리드 로컬 PVE 연결(12-14)](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md#로컬-하이브리드-pve) 완료. `npm run start:hybrid`로 시작해 보통 난이도 사람 모방 AI를 선택한다. 좌우 반복과 목표 밖 하드드롭 제외가 겹치고 Hold 분기가 맞을 때만 해당 조각에 최대 24제안 동안 BFS를 사용한다. 다음 조각은 A로 시작한다. 라이브 서버와 GitHub Actions는 변경하지 않았다.
- [상시 BFS와 하이브리드 대조(12-14)](../../docs/ai-ml/experiments/human-imitation-bfs-vs-hybrid-2026-12-14.md)에서 새 24경기·최대 120고정 기준으로 상시 BFS가 경기당 8.63개 더 놓았다. 사람과 P가 같은 배치를 고른 603턴의 버튼 순서 유사도는 하이브리드가 4.84%p 높았다. 두 후보 모두 오프라인에 두고 로컬 G와 동결 P·A0·T를 유지한다.
- [좌우 반복 시 조각 마무리 실험(12-14)](../../docs/ai-ml/experiments/human-imitation-loop-recovery-2026-12-14.md)으로 조작 개선 조사를 마감했다. 새 24경기 중 첫 발동 13쌍에서 11건 구제·손상 0건, 전체 목표율 96.66%→99.92%였다. 빠른 입력과 버튼 분포 기준을 넘겨 동결 P·A0·T 및 기존 G를 유지한다.
- [조작 A 사람 전용 500회 대조(12-08)](../../docs/ai-ml/experiments/human-imitation-human-only-control-2026-12-08.md): 새 48경기의 같은 어려운 상태는 동결 A0/사람 전용/A1이 31/27/27회 성공(73상태). A1은 전체 경기 실행에서 앞섰으나 같은 상태 순구제는 0, 40행 Hold 손실은 사람 전용에서도 일부 나타났고 A1에서 더 컸다. 동결 A0와 서비스 정책을 유지한다.
- [동결 P·T 아래 조작 A 지도학습(12-08)](../../docs/ai-ml/experiments/human-imitation-supervised-action-2026-12-08.md): 독립 48경기의 같은 어려운 80상태에서 A1 구제 3·손상 1, A2 구제 4·손상 1. A2의 추가 구제는 한 경기뿐이고, 두 후보 모두 Monitor에서 개선하지 못했다. A1은 오프라인 개발 후보로 보존하고 동결 A0/P/T/G와 서비스 정책을 유지한다.
- [K3 반환 상태의 목표 도달성(12-07)](../../docs/ai-ml/experiments/human-imitation-k3-return-reachability-2026-12-07.md): K2/K3가 모두 실패한 18상태·10조각 모두에서 같은 반환 상태·동결 T·기존 중력으로 목표 고정 경로를 재현했다. 원래 G는 18/18 목표 밖 고정. 조작 순서에 개선 여지는 있으나 A 단독 결함이나 학습 효과로 판정하지 않는다.
- [2·3버튼 제어 반환 실험(12-07)](../../docs/ai-ml/experiments/human-imitation-bounded-handoff-2026-12-07.md): 단일 버튼으로 구제되지 않았던 12개 조각에서 K2/K3가 반환 뒤 각각 1개/2개를 구제했다. 기존 성공 13상태에서는 각각 3개/4개를 잃었고, 이른·늦은 8쌍은 양쪽 모두 실패했다. 일괄 보조는 적용하지 않고 동결 G와 서비스 정책을 유지한다.
- [하드드롭 제외 직후 대조(12-04)](../../docs/ai-ml/experiments/human-imitation-after-hard-drop-exclusion-2026-12-04.md): 새 24경기의 기준 실패 25상태 중 4경기·5상태에서 버튼 하나로 구제했고, 5상태 모두 해당 버튼의 T로도 구제할 수 있었다. 20상태는 한 번의 개입으로 구제되지 않아 동결 G와 서비스 정책을 유지한다.
- [동결 P·A·T 학습 원인 조사(12-03)](../../docs/ai-ml/experiments/human-imitation-frozen-model-cause-audit-2026-12-03.md): 사람 Train 14,075턴의 연속 좌우 최장은 26회였다. 기존 독립 8경기의 동결 G에서 연속 좌우 20회 이상인 13턴을 추적하니 683개 제안 중 431개에서 목표 밖 하드드롭 대신 좌우가 선택됐다. 배치 생존 한계와 조작의 관측·학습 한계를 각각 기록했다.
- [세 단계 제한 비교(12-03)](../../ai-harness/ml-experiments/experiments/human-imitation-sequential-improvements.md): 만기까지 기다리기는 공통 목표 501→481/536이라 현재 G 유지. A 잔차는 효과가 한 시드에 집중되고 빠른 입력 및 버튼 분포 기준을 넘겨 미채택. P 위험 모델은 Monitor의 비교 가능 상태가 2개이고 단순 기준을 이기지 못해 생존 정책 적용 미실행. 동결 가중치·서비스 기본 정책은 유지한다.
- [로컬 G](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md#현재-로컬-실행--g): 개발 서버 플래그를 켠 뒤 로비에서 명시적으로 고른 보통 PVE 한 경기만 동결 모델로 실행한다. 다음 입력은 모델 만기에 보내며 기본 휴리스틱·V4·운영 서비스는 그대로다.
- [조기 종료 진단](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md#조기-종료-진단--같은-배치-목표-다른-실행): 상대 공격 없는 10개 고정 시드에서 P 목표를 정확히 실행해도 양쪽 모두 10/10 자체 게임오버. 생존 턴 중앙값은 83.5→86이었다. 실행 경로를 강제하거나 배치를 보조하지 않는다.
- [첫 오배치 수정 리뷰와 학습안](../../docs/ai-ml/experiments/human-imitation-first-miss-review-2026-12-03.md): 각 경기 첫 50고정에서도 목표 일치 572→596/600. 로컬 보정을 유지하되 원래 버튼의 만기에 길이 열리는 사례를 먼저 검증하고, 생존용 배치 위험 학습은 별도 후보로 제안했다.
- [첫 오배치 원인 분해](../../ai-harness/ml-experiments/experiments/human-imitation-local-first-miss-audit.md): 계속 막힌 좌우 버튼만 재선택하게 수정했다. 독립 12경기 공통 턴 목표 일치 812→863/873, 조각 내 간격 중앙값 179ms 유지. 정확 실행에서 보드 악화를 줄이는 한 번의 대체는 7경기를 연장하고 3경기를 단축했다. 배치 규칙과 동결 모델은 그대로다.
- [조기 전환 개선](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md#g-개선-계획--조기-전환과-i자-공격-기회): 8회 한도는 해당 조각에만 적용하고 다음 조각에서 모방을 재개한다. I자 4줄 우선 규칙은 제거했으며, 도달 가능한 후보 중 배치 목표는 동결 P가 선택한다.

### Human 모방 AI — A 연결 2단계 (2026-12-01)

- [로컬 PVE 연결](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md#a-연결-2단계--로컬-pve-한-경기): 동결 `human-imitation-frozen-v1`을 실행 방식 A(100ms 확인)로 루프백의 첫 PVE 보통 한 경기에 연결했다. 예약 취소·휴리스틱 복귀와 학습 로그 제외를 검증했다. 기본 휴리스틱·V4·공개 UI·배포는 변경하지 않았다.

### Human 입력 직전 상태 부분 재현 (2026-12-01)

- [경기 단위 연결 복원 결과(12-14)](../../docs/ai-ml/experiments/human-input-state-linked-replay-2026-12-14.md): 6경기 645턴 중 610턴을 2턴 이상 구간으로 연결했지만 입력 전 높이(47/4,995)·직전 거부(3,699/4,350) 신규 합의는 모두 0건이다. 추정 리플레이만 보존하고 학습용 확대는 보류한다.
- [비학습 파일럿](../../ai-harness/ml-experiments/experiments/human-input-state-partial-replay.md) 완료: 엔진 fixture 오확정 0, 고정 6경기·24턴·209입력에서 열 103·회전 156·직전 차단 106건만 조건부 복원, 행 0건. 끝점이 일치 가능한 20턴 모두 중간 행이 모호했다. 결과는 `specific_fields_only`이며 동결 모델·서비스·학습은 변경하지 않았다.

### Human 턴 시작 Hold 직접 예측 (2026-12-01)

- [직접 Hold 실험](../../ai-harness/ml-experiments/experiments/human-imitation-direct-hold-head.md): 공유 인코더 run1의 `detach`를 그대로 두고 턴 시작 정보에서 `holdDuringTurn`을 예측하는 출력 하나만 준비했다. 같은 Train 오탐 상한과 전체 Validation을 쓰며, 앞서 놓친 67턴 중 고정 분기 순위에서 추가 정확 배치가 가능한 56턴의 회수도 따로 본다. Full 학습은 미실행이다.

### Human Hold 분기 확률합 비교 (2026-11-30)

- [공유 인코더 설계 리뷰](../../ai-harness/runs/human-imitation-shared-encoder-design-review-2026-12-01.md)에서 후보의 정확 배치 증가 32건 중 비홀드가 31건임을 확인했다. 동결 A까지 포함한 비교와 경기별 변동을 검토한 뒤 동결 P/A/T 유지 판정을 지지한다.
- [P·A 공유 인코더 Full 결과](../../ai-harness/runs/human-imitation-shared-encoder-run-full-2026-12-01.md): 새 폴더의 Notebook에서 두 조건 각 1,632회 업데이트를 완료했다. `detach → joint`의 Hold 적중 `17→15`, 오탐 `37→38`, 정확 배치 `640→635`로 `keep_frozen_baseline`. 후속 코어·서비스 작업은 시작하지 않았다.
- [1A 실행 결과](../../ai-harness/ml-experiments/experiments/human-hold-branch-mass.md)와 [노트북](../../scripts/ml/notebooks/human_hold_branch_mass.ipynb). 동결 P와 도달성 필터를 고정하고 40행 Train 92경기에서 임계값을 정했다. 검증 23경기에서 최고점→확률합의 Hold 적중 15→8, 오탐 36→33, 정확 배치 603→590으로 후보를 기각했다. 기존 P를 유지하며 새 시드 실행으로 넘어가지 않는다.

### Human 모방 AI — A 연결 1단계 (2026-11-30)

- [서버용 모델 계약](../../docs/ai-ml/contracts/human-imitation-serving-artifact.md): 동결 P/A/T를 단일 ignored JSON으로 포장하고 분리한 서버 빌드에서 기존 오프라인 참조와 보드 3개·후보 120개·조작/시간 21건을 일치시켰다. `serving_artifact_verified_local`이며 PVE와 실행 방식 A는 아직 연결하지 않았다. 다음은 별도 요청 후 기능 플래그 뒤의 로컬 PVE 한 방이다.
- [인간 모방 AI 개발 회고](../../docs/ai-ml/experiments/human-imitation-development-retrospective.md): 배치 V4부터 P/A/T 학습, 코어·실행 방식 평가, 서버 독립 로드까지의 근거와 한계·개선 우선순위를 정리했다. 새 실험이나 수집을 시작하지 않는다.
- [후속 연구 검토](../../docs/ai-ml/experiments/human-imitation-research-review-2026-11-30.md)에서 사람 배치 일치와 자체 목표 실행을 구분하고, 저장된 실행 보정 개입률을 확인했다. Hold 분기 확률 진단, 로컬 PVE 시간 순서 대조, 동일 상태의 사람 평가는 후속 제안이다.

### Human 모방 AI 개발 후보 로컬 동결 (2026-11-20)

- [동결 감사 기록](../../ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md): 무보정 P·최종 A(6,224 updates)와 기존 세 실행 보정·기존 T를 개발 기준선으로 고정했다. 30쌍 저장 결과를 확인하고 홀드/보정이 있는 두 짧은 구간을 두 번 독립 로드해 정확히 재현했다.
- `development_checkpoint_frozen_local`. [PVE 체험 전 합성 검증](../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md)에서 예약 취소·격리·시간/입력 한도를 확인했다. [Python↔TypeScript 오프라인 비교](../../ai-harness/ml-experiments/experiments/human-imitation-offline-inference-parity.md)에서 고정 소표본의 배치·조작·대기 선택이 일치했다. 새 clone 복구·실시간 PVE는 미검증이고 휴리스틱 기본값과 V4는 유지한다.
- [동결 모델 PVE 서버 스모크](../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#동결-모델-pve-서버-스모크-2026-11-24): 빈 보드 목표 고정, 3,437ms 대기 실행과 중간 고정 시 취소를 확인했다. 추론 제한 2,000ms는 유지했다. 다음은 별도 요청 후 실행 보정과 실패 후 경기 진행 검증이다.
- [여러 턴 조작 추적](../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#여러-턴-조작-추적)과 [실행 보정 대조](../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#실행-보정-대조): 012 반복 종료는 해소됐으나 015에서는 잘못된 고정이 중력 고정으로 남았다. [015 진단](../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#015-여섯째-턴-진단)에서 고정 전까지 기하학적 경로는 있었으나 선택한 오른쪽 입력은 불가했다.
- [015 단일 조작 교체](../../docs/ai-ml/contracts/human-imitation-pve-safety-preflight.md#015-단일-조작-교체): 첫 차단 입력 한 건을 바꾸더라도 후속 회전 때문에 목표를 회복하지 못했다. 10×30과 제품 연결은 보류한다.
- [015 경로·대기 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-path-timing-015.md): 사용자 Full에서 추가 대기 0ms로 입력이 3→4개 적용됐지만 두 조건이 같은 칸에 자동 고정돼 목표를 놓쳤다.
- [015 소프트드롭 생략 결과](../../ai-harness/ml-experiments/experiments/human-imitation-pve-gravity-path-015.md): 추가 대기 0ms에서 소프트드롭 1회만 정확한 목표 고정에 성공했다.
- [015 짧은 경로 T 대기 결과](../../ai-harness/ml-experiments/experiments/human-imitation-pve-short-path-timing-015.md): 동일 5입력은 0ms에서 목표에 닿았지만 기존 T 대기 전체에서는 마지막 회전 전에 자동 고정됐다.
- [015 대기 단독 비교 결과](../../ai-harness/ml-experiments/experiments/human-imitation-pve-isolated-wait-015.md): 첫 회전 289ms 또는 소프트드롭 367ms만 적용한 두 조건과 0ms 대조 모두 목표에 도달했다. 조합 효과 미검증, 학습·제품 통합·시드 확장 없음.
- [동결 기준선의 새 시드 평가](../../ai-harness/ml-experiments/experiments/human-imitation-pve-frozen-new-seeds.md) (2026-11-27): 사용자 Full 목표 일치 268/300, 완료 배치 중 268/271. 004·010에서 벽 방향 반복 종료.
- [004·010 재검사 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-retry-recheck.md): 사용자 Full 목표 일치 31/60→55/60. [100시드 평가](../../ai-harness/ml-experiments/experiments/human-imitation-pve-retry-recheck-100.md) 신규 90개는 2,520/2,700→2,577/2,700.
- [사람 플레이 분포 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-retry-human-comparison.md): 보정 전후 실제 입력 간격 p50은 400ms, 사람은 166ms. [실행 리듬 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-timing-deadline.md) 90개 시드에서 목표 도달은 기존 2,577/2,700, 만기 기준 변경 A(100ms) 2,645/2,700, 같은 기준의 B(50ms) 2,570/2,700이었다.
- [단일 입력 A/E 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-single-input-event.md): 064 차단 8건 중 만기 이벤트에서 1건이 살아났고 7건은 계속 차단됐다. 만기 전에 굳었거나 같은 시각에 굳은 사례는 양쪽 모두 안전하게 취소됐다.
- [여러 턴 A/E 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-event-rollout.md): E는 조각 내 입력 간격 p50을 200→179ms로 줄였지만 목표 고정은 2,645→2,263/2,700, 연속 차단 종료는 1→19였다.
- [차단 재시도·빠른 입력 검증](../../ai-harness/ml-experiments/experiments/human-imitation-pve-event-retry-gate.md): 상태 변경까지 기다리는 G는 연속 차단 종료 0/90, 목표 고정 2,623/2,700, 100ms 미만 실제 전송 17.58%였다. E보다 잘 마쳤으나 A보다 오배치가 많아 기준선을 교체하지 않으며 모델·제품은 그대로다.
- [067·073 중력 고정 진단](../../ai-harness/ml-experiments/experiments/human-imitation-pve-gravity-lock-audit.md): 오배치 28건 중 26건은 마지막 기록에도 경로가 있었고, 그중 21건은 막힌 이동 후 상태 변경 대기 중이었다. 다음 후보는 같은 막힌 이동만 제외하고 다른 유효 입력 재선택을 허용하는 대조다. 기준선·제품은 유지한다.
- [유효 입력 한 번 재선택](../../ai-harness/ml-experiments/experiments/human-imitation-pve-single-reselection.md): R 목표 2,602/2,700으로 G 2,623과 A 2,645보다 낮았다. `073` 개선에도 `048`·`067`은 조기 게임오버였고 같은 두 열을 왕복하는 추적이 있었다. R을 채택하지 않으며 정상적인 반복을 보존한 채 같은 자세 왕복만 제한하는 대조는 별도 실행이다.
- [새 시드 A/G 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-fresh-ag-comparison.md): A 목표 2,614, G 2,437/2,700으로 차이 `−6.56%p`(단측 95% 하한 `−10.48%p`), 조기 종료 1→8. G는 실제 100ms 미만 21.50%·안전 0을 충족했으나 배치·종료 기준에 미달해 실서버 검증을 보류한다. 모델·제품은 그대로다.
- [게임오버 전 회복 진단](../../ai-harness/ml-experiments/experiments/human-imitation-pve-topout-recovery-audit.md): G가 종료된 8개 시드에서 A/G 모두 2번째 조각의 같은 목표를 놓쳤으나, 이후 종료 전 회복은 A 8/8·G 4/8. 100ms 미만 조작은 보존할 목표로 두고 첫 오배치 직후 회복을 다음 진단으로 분리한다.
- [같은 오배치 직후 한 번의 복구 선택](../../ai-harness/ml-experiments/experiments/human-imitation-pve-recovery-once.md): 8개 중 대안이 적용된 5개에서 `035`만 개선(목표 1→29, 완료 15→30). 기존 타이밍을 유지한 채 회복이 가능함을 한 사례에서 확인했으나 일반화나 제품 승격은 보류한다.
- [복구 경로와 남은 시간 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-recovery-timed-path.md): 기존 T 대기에서도 고정 경로 5/5가 목표 도달했다(추가 대기 없음도 5/5). 실패한 기존 S의 네 건은 실제 적용 입력이 좌우 이동뿐이어서, 다음 진단은 일괄 타이밍 단축이 아닌 복구 이후 후속 조작 판단에 둔다.
- [조작 강화학습 계획](../../ai-harness/ml-experiments/experiments/human-imitation-recovery-rl-finetune.md): 기존 시드의 반복 보정은 마감하고, 새 사람 로그 없이 동결 P/T를 유지한 채 조작 A만 강화학습으로 보정하는 별도 후보를 계획했다. 첫 게이트는 학습 없는 재현성 확인이고, 실행·제품 변경은 시작하지 않았다.
- [마지막 좌우 왕복 복구 보조 비교](../../ai-harness/ml-experiments/experiments/human-imitation-pve-bounded-cycle-assist.md): 새 90개에서 G→H 목표 2,481→2,482/2,700, 조기 종료 4→6. 100ms 미만 입력과 낮은 개입률은 유지했으나 H는 미채택이다. 실행 보조 실험을 마감하고 동결 기준선·제품을 유지한다. RL은 별도 승인 전 실행하지 않는다.
- [현재 조각 관측 비교](../../ai-harness/ml-experiments/experiments/human-action-live-state-observation.md)·[S0 Notebook](../../scripts/ml/notebooks/human_action_live_state_observation.ipynb): 사람 자료의 관측 범위와 기존 코어 사례 5개의 상태 차이를 분리하는 비학습 진단을 구현했다. 사용자 Full 대기이며 새 수집·학습·제품 변경은 없다. 적격 사람 표본이 확인되기 전 조작 A 비교를 시작하지 않는다.

### 고정 직전 홀드의 시간 효과 비교 준비 (2026-11-20)

- [Notebook](../../scripts/ml/notebooks/hold_lock_timing_probe.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/hold-lock-timing-probe.md): 사용자 Full 19쌍 완료. 시간 증가 12·스폰 차단 3·이미 사용 3·만료 1. 게임 규칙상의 효과로 보존하고 모델에는 반영하지 않는다.

### 홀드 분기 전체 후보의 배치 기회 비교 준비 (2026-11-20)

- [Notebook](../../scripts/ml/notebooks/human_hold_placement_envelope.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-hold-placement-envelope.md): 사용자 Full에서 1위 비교 대비 AP 0.2048→0.2128, Hold 정답 12→11, 오탐 33 동일, 정확 배치 602→600이었다. 전체 후보 분류기는 채택하지 않는다.

### 홀드와 비홀드가 만드는 배치 결과 비교 준비 (2026-11-20)

- [Notebook](../../scripts/ml/notebooks/human_hold_contextual_placement.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-hold-contextual-placement.md): 사용자 Full에서 배치 차이 추가로 대조군 대비 AP 0.1860→0.2048. 무보정 P 대비 Hold 정답 15→12, 오탐 36→33, 정확 배치 603→602여서 P는 유지한다.

### 홀드 점수 상수 보정 비교 준비 (2026-11-20)

- [Notebook](../../scripts/ml/notebooks/human_hold_score_offset.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-hold-score-offset.md): 사용자 Full에서 Hold 정답 15→48, 오탐 36→236, 정확한 Hold+배치 603→540이었다. 전역 상수는 채택하지 않고 무보정 P를 유지한다.

### 같은 턴 시작 상태에서 홀드 선택 진단 준비 (2026-11-20)

- 기록 비교에서 사람 11.16%, 최종 후보 1.43%가 홀드를 시도했다. 판이 달라 원인을 확정하지 않고 같은 Human 턴 시작 추정 상태의 P 선택을 확인한다.
- [Notebook](../../scripts/ml/notebooks/human_hold_selection_diagnosis.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-hold-selection-diagnosis.md): Full에서 Human Hold 147턴 모두 정답 후보가 남았다. 132턴은 비홀드 점수 우세, 12턴은 정확한 Hold+배치, 3턴은 다른 칸의 Hold였다.

### 사람과 최종 후보의 조작·배치 비교 준비 (2026-11-20)

- 미사용 코어 시드 30개에서 최종 후보가 18개 개선/12개 동일/0개 악화, 목표 도달률 평균 89.11→90.83%였다. 목표 실행 실험은 여기서 닫고 최종 후보를 다음 개발 기준선으로 삼는다. 동결 감사·제품 정책 전환은 아니다.
- [Notebook](../../scripts/ml/notebooks/human_ai_playback_comparison.ipynb)과 [명세](../../ai-harness/ml-experiments/experiments/human-ai-playback-comparison.md)는 기존 40행 Human 개발 검증 기록과 AI의 코어 실행 기록을 나란히 보여준다. 같은 판의 프레임 리플레이가 아니며 재학습·제품 변경 없이 사용자 비교를 준비했다.

### 미사용 코어 시드에서 동결 정책 비교 (2026-11-20)

- 개발 시드의 최종 검사에서는 누락 하드드롭 13건을 막았지만 목표 도달 93.77→93.81%로 거의 같았다. 기존 기준선과 보정 후보를 고정한다.
- [Notebook](../../scripts/ml/notebooks/human_action_unseen_core_seeds.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-unseen-core-seeds.md)에서 동일 시작 조각 순서로 사용자 Full을 완료했다. 개발 bag 중복 0, 잘못된 고정 23→16건, 입력 한도 종료 7→13건이다. 모델·제품 변경은 없다.

### 최종 하드드롭 착지 검사 비교 (2026-11-20)

- 잘못된 고정 24건 재현 결과, 거부 이동을 제외한 뒤 착지 검사 없이 실행된 하드드롭은 13건, 입력 실행 전 고정은 11건이었다.
- [Notebook](../../scripts/ml/notebooks/human_action_final_hard_drop_check.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-final-hard-drop-check.md)에서 기존 착지 검사를 새 1순위 하드드롭에도 적용한다. 같은 30개 시드의 수정 전 저장 결과와 비교하며 모델·코어·제품은 고정한다. 사용자 Full 대기다.

### 두 보정 이후 남은 잘못된 고정 진단 (2026-11-20)

- 거부 입력 반복 제외 Full은 하드드롭 보조 대비 목표 도달 91.89→93.77%, 반복 종료 21→0건이었으나 잘못된 고정은 8→24건으로 늘었다. 기존 혼합 GRU·제품 정책은 유지한다.
- [Notebook](../../scripts/ml/notebooks/human_action_residual_wrong_lock_diagnosis.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-residual-wrong-lock-diagnosis.md)로 24개 저장 실패 경로를 그대로 재생해 제안/dispatch 착지와 실제 고정 시점을 나눈다. 사용자 Full 전까지 분류 미확인, 모델과 보정은 그대로다.

### 거부된 좌우 이동의 즉시 반복 제외 (2026-11-20)

- 하드드롭 보조는 30개 seed의 평균 목표 도달을 83.55%에서 91.89%로 높였지만 반복·입력 예산 종료가 3→22건으로 늘었다. 기존 혼합 9,336과 제품 정책은 유지한다.
- [Notebook](../../scripts/ml/notebooks/human_action_rejected_move_retry_guard.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-rejected-move-retry-guard.md): 같은 위치·목표에서 방금 거부된 좌우 이동을 다시 고를 때만 다음 선택에서 제외한다. 이전 하드드롭 보조를 대조군으로 삼아 사용자 30개 seed Full을 기다린다.

### 목표 불일치 하드드롭 보조 실험 (2026-11-18)

- 002·007의 단일 개입에서 두 사례 모두 네 번째 왼쪽 이동 후 모델이 스스로 하드드롭해 목표에 고정했다. 같은 배치 패턴이므로 범용 개선으로 해석하지 않는다.
- [Notebook](../../scripts/ml/notebooks/human_action_off_goal_hard_drop_guard.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-off-goal-hard-drop-guard.md): 같은 6,224 모델이 1순위로 고른 하드드롭이 목표와 다를 때만 제외한다. 원래 30개 seed의 무보정 저장본과 비교한다. 사용자 실행 대기, 기존 기준선·제품은 유지한다.

### 조작 조기 고정 한 번 개입 (2026-11-18)

- 002·007 저장 진단에서 모델들은 첫 세 번의 왼쪽 이동까지 같았고, 네 번째 같은 입력에서 6,224만 하드드롭했다. 대기 중 예상 착지나 도달성이 바뀌지 않았다.
- [Notebook](../../scripts/ml/notebooks/human_action_early_lock_single_intervention.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-early-lock-single-intervention.md)는 같은 6,224 모델로 대조하고, 네 번째 입력만 왼쪽으로 바꾼 뒤 모델이 스스로 이어 가는지 확인한다. 사용자 실행 대기, 기존 기준선·제품·가중치는 유지한다.

### 조작 조기 고정 진단 준비 (2026-11-18)

- 목표 조건 GRU 6,224는 같은 구조의 9,336 첫 16개 loss 기록을 정확히 재현했다. Val40 NLL 0.7327로 기존 혼합 GRU의 0.7423보다 낮지만 Hold F1 0.3861 대 0.4151, 실행 stream-macro 83.55% 대 92.31%로 기준선 교체 근거가 없다.
- [진단 Notebook](../../scripts/ml/notebooks/human_action_early_lock_diagnosis.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-early-lock-diagnosis.md)에서 002·007의 둘째 목표를 저장 3모델로 재생하고, 같은 입력의 조작 제안과 실제 실행을 구분한다. 실제 진단은 사용자 실행 대기, 학습·원본 재정제·제품 변경은 없다.

### 목표 조건 GRU 고정 종료 비교 (2026-11-18)

- 목표 조건 GRU 9,336 Full은 기존 기준선 대비 Val40 NLL 0.7423→0.7477, Hold F1 0.4151→0.3077, 실행 stream-macro 92.31→90.16%여서 기준선을 유지한다. 6,224의 중간 NLL 0.7327만으로 실행 개선을 단정하지 않는다.
- [Notebook](../../scripts/ml/notebooks/human_action_goal_conditioned_budget.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-budget.md)는 같은 모델과 데이터의 앞 6,224 updates를 재현해 저장된 두 9,336 결과와 비교한다. 사용자 Full 1fit·30stream이며 그 전까지 개발 기준선·제품 정책은 그대로다.

### 목표 조건 GRU 초기 상태 실험 준비 (2026-11-18)

- Patch Full SHA `bea3cb36…34f1db`를 해석했다.40행 Val NLL0.7423→0.7427·macroF1 0.6350→0.6131·Hold F1 0.4151→0.3032·core macro92.31→91.16%다. Wrong lock23→17이지만 noop 종료7→13의 tradeoff가 있어 patch를 기준선으로 권장하지 않고 기존554/9,336 모델을 유지한다. 단일seed 결과를 patch의 일반적 무효로 해석하지 않는다.
- [새 Notebook](../../scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-gru.md)는 기존 scaled554의 목표16개 `[422:438]`를 Linear16→32/tanh로 바꿔 각 prefix의 GRU h0로 전달한다. 기존GRU32/head64·554입력은 유지하며42,887parameters(+544)다. 추가층을0으로 초기화해 공통 초기weight/첫forward가 baseline과 일치한다. 학습 뒤 중간 loss parity는 요구하지 않는다.
- 혼합338게임/9,336updates·원래 scaler/feature/label·P/T/core/도달성·행순서/예산을 고정한다. 기존 fitter/runtime adapter를 재사용하며 patch·현재pose/입력성공·새 데이터/학습 파일/의존성은 추가하지 않는다. 새 모듈/용량 효과를 완전히 분리했다고 주장하지 않는다.
- 4절 합성 / 5절 사용자 Full(기본False·새 revision,후보1fit/30stream) / 6절 저장 결과를 구분했다. 실제 Human Full·제품 승격·stage/commit은 미실행이며 기존 사용자 source/settings/output/model/report를 보존한다. 아래 이전 Full 대기는 당시 이력이다.

### 목표 중심 국소 보드 문맥 실험 준비 (2026-11-18)

- 잔여 진단 Full SHA `b3bc4ff1…68eac1`를 해석했다. 원래1,000목표/4,625입력 경로를 재현했고 마지막30턴/220입력을 포착했다.23 wrong_lock은 열9·높이만13·모양1이며 모두 Hard drop 제안/dispatch projection이 목표와 달랐다. 마지막에도 전부 BFS 경로가 남았고 대기 중 소실0, 반복 종료7건은 같은 거부 행동8회 연속이며2건은 projection과 목표가 같았다. 유일 원인/모델 의도로 단정하지 않는다.
- [새 Notebook](../../scripts/ml/notebooks/human_action_gru_goal_local_context.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-gru-goal-local-context.md)는 고정9,336 혼합 기준선과 목표 중심8×8×4 patch 후보를 비교한다. 점유/목표/관측/in_canvas를 기존554 뒤에 붙여810입력·GRU32·head64·58,727parameters다. 새 학습은 A1fit/9,336updates이고 P/T/scaler·데이터/행순서·core/도달성은 고정한다.
- 실제pose/입력성공/projection을 feature로 쓰거나 core로 조작을 보정하지 않는다.20행의 미관측 버퍼와 경계를 mask로 구분하며 proxy 보드/주어진 목표만 사용한다. Head 용량이 늘어 순수 feature 인과 효과로 주장하지 않는다. 기존 fitter를 AST로 재사용하고 새 Python/의존성·원본 정제는 없다.
- 4절 합성 검사 / 5절 사용자 Full(기본False·새 revision,1fit/30stream) / 6절 저장 읽기를 분리했다. 실제 Full/제품 승격·stage/commit은 미실행이며 기존 source/settings/output/model/report를 보존한다. 아래 이전 Full 대기는 당시 이력이다.

### 혼합 GRU 9,336 잔여 실패 진단 준비 (2026-11-18)

- 사용자 Full SHA `4c23bb50…65cc7c`를 해석했다. 같은 혼합 데이터에서4,668→9,336updates로 Val NLL0.7630→0.7423·정확도65.47→67.17%·macroF1 0.6187→0.6350·core macro86.75→92.31%가 개선됐고, 첫4,668history 오차0이다. 사용자 결정으로9,336 혼합 모델을 다음 개발 기준선으로 유지한다. 독립 Test/제품 승격은 아니다.
- [새 Notebook](../../scripts/ml/notebooks/human_action_gru_mixed_residual.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-residual.md)는 모델/P/T/scaler를 고정해23 wrong_lock·7 noop_budget를 진단한다. 기존 probe·위치 차이·반복 통계·core/도달성을 재사용하며 원래1,000목표/4,625입력·run/selection bytes 재현을 요구한다.
- 실제 pose/착지·BFS는 진단 전용이고 모델 입력/행동을 보정하지 않는다. 제안과 실제 dispatch 직전의 경로 소실·열/높이/모양 오차·반복 입력과 같은 상태의4,668/9,336 확률을 함께 본다. 과거 prototype에 대한 동일 감사 반복이 아니라 새 고정 모델의 잔여 실패 범위다.
- 4절 합성 검사 / 5절 사용자 Full(기본False·새 revision,학습0) / 6절 report 읽기·보드 그림을 분리했다. 실제30stream 진단은 미실행이며 raw/정제 payload·새 학습·runtime/수집·stage/commit은 없다. 아래 이전 Full 대기는 당시 기록이다.

### 혼합 GRU-Full 학습량 비교 준비 (2026-11-18)

- 사용자 실행의 `SAVED_BASELINE_INFERENCE_CHANGED`는 지표 차이가 아니라 NumPy gameId 문자열(`np.str_`)과 JSON 문자열(`str`)의 타입을 동일해야 한다고 요구한 비교 함수의 오탐이었다. 실제 저장본 재추론 결과의 JSON bytes는 기준선과 동일했고730개 차이는 모두 gameId 타입이었다. 문자열은 값을 비교하도록 수정하고 정수/bool 구분·숫자 허용오차/내용 변경 검사는 유지한다. Full 학습은 시작하지 않았으며 사용자 RUN_FULL=True 설정을 보존한다.
- 사용자 혼합 Full report SHA `8bf3f97f…53d13c`를 검토했다. 같은40행 Val NLL은 전용0.7825→혼합0.7630으로 개선됐지만 정확도/F1은 거의 같고 core stream-macro는90.48→86.75%로 악화했다. 혼합 데이터를 기본 연구 자료로 유지하되 기존 모델을 자동 교체하지 않는다.
- [새 Notebook](../../scripts/ml/notebooks/human_action_gru_mixed_budget.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-budget.md)는 같은 혼합 Train338게임/110,653행동과554입력 GRU를 고정한다. 저장4,668updates 기준선은 재사용하고 새 후보만 같은 초기화에서9,336updates 학습한다. 첫4,668history를 대조하며 optimizer resume는 아니다. 저장 Train-only scaler/P/T/core/필터도 고정한다.
- 기존 저장본 reader·학습 함수·숫자JSON·core 평가를 재사용하며 원본 재scan/정제·새 Python/의존성·runtime/수집 변경은 없다. 후보의 마지막 dispatch 직전 같은 입력에서 두 모델의 행동 확률을 비교하지만 조작을 보정하거나 구제율을 주장하지 않는다.
- 4절 합성 검사 / 5절 사용자 Full(새 A1fit/30stream, 기본False·새 revision) / 6절 저장 결과 읽기를 분리했다. 실제 Human Full은 아직 실행하지 않았고 stage/commit도 하지 않는다. 추가 학습의 개선·독립 일반화·제품 승격은 미검증이다. 아래 이전 Full 대기는 당시 기록이다.

### 혼합 데이터 GRU-Full 전이 비교 구현 (2026-11-18)

- 사용자 materialization Full 저장본 검증을 마쳤다. Human392게임/23,811턴·Train338/Validation54를 보존했고 P/A 적격16,471턴, T16,349턴이다. Manifest SHA `8f37dd46…4e162b`, 기존40행7,888 view hash도 저장본 재구성으로 일치했다. Raw 재scan/정제/학습은 반복하지 않았다.
- [새 Notebook](../../scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-transfer.md)에40-only49,779행과mixed110,653행의 조작A 비교를 구현했다. 같은554문맥(기존545+출처/관측상태9)·GRU32·42,343parameters·초기weight·4,668updates이며,같은40행Val10,738행이primary/20행Val8,727행은secondary다. Mixed를12epoch라고 부르지 않는다.
- 저장본 reader·prefix/packing·기존core/도달성·P/T를 재사용한다. 새40-only도 같은554입력으로 학습하고 이전545 GRU-Full은 참고 기준선으로 보존한다. A만 학습하며 P/T의 혼합학습·성능개선/제품 승격으로 해석하지 않는다.
- 기본은 합성4updates 검사,5절 사용자Full(2fit/60stream)·새revision,6절 결과 읽기다. 실제Human Full·새dataset/원본scan·기존Notebook/model/report·환경/runtime·stage/commit은 수행하지 않는다. 아래Full 대기는 당시 기록이다.

### Human 20/40행 혼합 학습 자료의 턴 단위 저장 준비 (2026-11-17)

- [새 Notebook](../../scripts/ml/notebooks/human_mixed_training_materialization.ipynb)·[명세](../../ai-harness/ml-experiments/experiments/human-mixed-training-materialization.md)에 기존 정제본과 endpoint 연결을 재사용해 Human392게임/23,811턴을 한 번 저장하는 경로를 구현했다. 기존 Train338/Validation54와 예약Test33·보류46·Human없음24의 경계를 유지한다. 20행도 포함하며 상단 padding·규칙/버퍼/관찰 stage unknown을 실제40행 관측으로 바꾸지 않는다.
- 전체 턴을 보존하고 P/A/T·sequence-only·기존 snapshot별 적격성을 따로 남긴다. 저장본 reader는 새 manifest/JSONL만 읽으며 원본 약903MB scan/턴 복원을 반복하지 않는다. 원본 재생·성공/의도 label·scaler·시간 support·모델 학습은 없다. 기존40행7,888 view의 signature도 대조한다.
- 직전 사용자 GRU-Full 결과는 Val NLL0.7840·accuracy65.61%·core macro90.96%로 다음 개발 기준선이다. Report SHA `2e732479…04d00a`, Full A SHA `0765957a…de17e4`를 보존한다. 제품 승격은 아니며 구조 비교보다 혼합 데이터 활용 경로를 먼저 확장한다.
- 기본은 합성 검사만,5절 RUN_FULL=True·새 revision에서 실제 dataset을 생성하고6절에서 저장본을 읽는다. 실제 Human Full·기존 GRU/loader 수정·runtime·수집·stage/commit은 수행하지 않는다. 아래 “Full 대기”는 당시 구현 이력이다.

### A545 / GRU-8 / GRU-Full 비교 구현 (2026-11-17)

- [명세](../../ai-harness/ml-experiments/experiments/human-action-gru-window-comparison.md)·[Notebook](../../scripts/ml/notebooks/human_action_gru_window_comparison.ipynb)에 같은 context545와 순서 입력11→GRU32→head64→7을 구현했다. 두 GRU는 같은 초기 weight/행순서/scaler·12epoch이며 최근8개/현재 턴 전체 prefix만 다르다. MLP 대비 용량·optimizer도 바뀌므로 GRU의 단독 효과라고 해석하지 않는다.
- 도달 후보 제한의 사용자 Full은 stream-macro89.75%·705/735 goal·7 seed 개선/23동일·미도달 목표 선택0이었다. 이를 저장 A545 기준선으로 재사용하고 P/T·도달성·core/controller는 고정한다. A556은 승격하지 않는다. 아래 “Full 대기”는 당시 구현 이력이다.
- 새 의존성은 tetris-ml의 PyTorch2.15.0이며 기존 NumPy/pandas/sklearn/SciPy는 유지했다. 이번은 합성2epoch 학습·연결/회귀 검사만 한다. 실제 Human2fit/60stream은 사용자 실행이며 Notebook5절 RUN_FULL=True·새 revision,6절은 읽기다. 기존 데이터/artifact/Notebook 설정·출력과 사용자 변경을 보존하며 stage/commit하지 않는다.

### 고정 P/A545/T 도달 가능 후보 제한 비교 준비 (2026-11-17)

- 사용자 승인한1순위 작업으로 [명세](../../ai-harness/ml-experiments/experiments/human-placement-reachable-candidate-filter.md)·[Notebook](../../scripts/ml/notebooks/human_placement_reachable_candidate_filter.ipynb)을 추가했다. core가 현재 no-Hold/허용 Hold pose에서 도달 가능한 key를 구해 기존 static 후보를 제한한 뒤, 같은 P score로 선택하고 기존 A545/T로 실행한다. BFS 경로·heuristic으로 조작을 대신하지 않는다.
- P/A545/T 학습값·scaler·clock/budget은 고정이며 학습/새 데이터/모델 생성0이다. 빈 후보 중단도 실패 선택 기회로 집계하고 raw goal rate와 분리한다. 목표·보드·분모가 달라지므로 Human 모방 향상이나 기존 planner screening 통과로 해석하지 않는다.
- 신규 합성 검사에서 filter-off 원래 결과 동일·core plan과 적격성 일치·Hold 분기/잠김/스폰 실패·state/clock/모델 불변·빈 선택0% 집계를 확인했다. 실제30-stream Full은 실행하지 않았다.5절 Full 기본False·새 revision,6절 결과 읽기로 사용자에게 인계한다. 기존 source/output/model/report·dirty 파일과 제품 runtime는 보존하며 commit하지 않는다.

### A 좌우 입력 Full 검토·코드 설명 지침 보완 (2026-11-17)

- [좌우 실험](../../ai-harness/ml-experiments/experiments/human-action-horizontal-awareness.md)의 사용자 Full은 유효하다. Val accuracy63.50→64.97%·macroF1 0.6055→0.6163은 개선했으나 game-macro NLL0.8455→0.8495, core stream-macro88.42→86.27%는 악화했다. Seed4개 개선/17동일/9악화이며 기존 개발 screening도 미통과다. 권고는 A545 기준선 유지·A556 승격 보류이며 새 학습/제품 변경은 하지 않는다.
- Report SHA `e42920bb…a8dbda`, 모델 SHA `b67c945f…365d86`·source/부모·same-row/집계 계약을 확인했다. 원본 Notebook/model/report는 보존했고 에이전트 fit/재현0이다. 사전12epoch 결과를 본 뒤 epoch를 사후 선택하지 않는다.
- 사용자 요청을 [teaching-style](../../ai-harness/guides/teaching-style.md)에 반영했다. 이후 구현·실험은 작성한 파일/함수·새 코드/재사용 구분, 선택 이유/대안·tradeoff, 입력→주요 변환/분기→출력, 짧은 실제 코드/예제와 검증·실행 방법을 함께 설명한다. 단순 완료/지표 나열로 끝내지 않는다.

### A 좌우 목표·이동 시도 입력 개선 준비 (2026-11-17)

- 잔여 진단 사용자 Full을 확인했다. 원래595턴·2,861조작을 동일 재현했고, 실패는 column13/row13/no_lock4였다. Wrong lock의 모양 차이0·Hard drop 직전 도달 가능19건, 처음부터 불가능7건·대기 중 경로 소실0건이다. 반복4건은 모두 같은 거부 행동8회이며004는 마지막 projection이 목표와 같았다. Report SHA `b9a107fe…69c139`다.
- [좌우 개선 명세](../../ai-harness/ml-experiments/experiments/human-action-horizontal-awareness.md)·[Notebook](../../scripts/ml/notebooks/human_action_horizontal_awareness.ipynb)에 목표 열 분포10개+마지막 Hold 시도 이후 좌우 시도차1개를 추가한 A556→64→7을 구현했다. 실제 열/입력 성공/남은 거리는 추정하지 않으며 P 후보·T·guard는 변경하지 않는다.
- 저장 A545와 같은 Human 표본/label/가중치·고정12epoch 후보1fit/30 seed를 비교한다. 에이전트는 합성 검사만 수행하고 실제 Human 학습·30-stream Full은 사용자 실행으로 남긴다.5절 Full 기본False·새 revision,6절 결과 읽기다. 이전 source/output/model/report·기존 변경은 보존하며 stage/commit하지 않는다.

### 회전 개선 후보의 잔여 실패 진단 준비 (2026-11-17)

- 사용자 회전 Full에서 A Val NLL0.963375→0.837668, Hard drop F1 0.633574→0.754464, stream-macro 목표 도달률76.69→88.42%를 확인했다. 개발 screening은 통과했지만30개 stream은 wrong_lock26/noop_budget4로 종료했다. 독립 Test/제품 승격은 아니다. Report SHA `356097d4…43c010`이다.
- [새 진단 명세](../../ai-harness/ml-experiments/experiments/human-action-rotation-residual-diagnosis.md)·[Notebook](../../scripts/ml/notebooks/human_action_rotation_residual_diagnosis.ipynb)에 고정 후보의 남은 실패30건 분류를 구현했다. 체크포인트 복원을 위해 저장된595턴·2,861조작을 동일 재생하고 마지막30턴·229조작만 상세 계측한다. 새 seed/이전 모델 비교/학습/guard/수집은 없다.
- 이번에는 코드·합성 검사만 수행한다. 실제30건 재현은 기본False인 Notebook5절의 사용자 Full이며6절은 저장 결과 판독이다. 기존 사용자 Notebook/output/model/report와 dirty 파일은 보존하고 stage/commit하지 않는다.

### A 회전 표현 개선 실험 구현 — 사용자 Full 대기 (2026-11-16)

- [명세](../../ai-harness/ml-experiments/experiments/human-action-rotation-awareness.md)·[Notebook](../../scripts/ml/notebooks/human_action_rotation_awareness.ipynb)에 A536의 목표 회전 alias·Hold 시도 이후 회전 시도 residue·두 값의 overlap9개를 추가한 A545→64→7 비교를 구현했다. 실제 pose/회전 성공을 추정하지 않고 Hard drop guard·mask를 추가하지 않는다.
- 같은 Human Train92/Validation23게임·49,779/10,738 action rows, 후보 A12epoch1fit과 저장된 P/T를 고정한다. 사용자 Full은 같은30 stream×최대200 placements의 후보 평가와 저장된 baseline 비교까지 한 번에 수행한다. 개선 결과는 아직 없다.
- 사용자는 구현·검증만 승인했으며 Full은 직접 실행한다. Notebook6절 RUN_FULL=True·새 revision, 결과만 볼 때7절이다. 새 Python/Node 파일·수집·runtime·stage/commit은 추가하지 않는다.

### P3 실패30건 분해 완료 — 종료 선택 우선 검토 (2026-11-16)

- [진단 명세](../../ai-harness/ml-experiments/experiments/human-imitation-failure-decomposition.md)·[Notebook](../../scripts/ml/notebooks/human_imitation_failure_decomposition.ipynb)으로 승인된 실패 진단을 실행했다. 원래 학습정책30 run/158턴/664조작을 재현하고 실패30턴에서 원래/고정50ms의 동일 행동열을 비교했다. Report SHA `0f9bd773…976bd1`이다.
- 30건 모두 Hard drop을 고를 때 이미 예상 고정 칸이 목표와 달랐으며 형태/방향 차이26건이었다. 마지막 제안 시29건에 시간 무시 경로가 남아 있었다.50ms 구제0건·실제 고정 칸 변화0건으로 A의 목표 진행/종료 판단을 우선 검토한다. T 전체 무관함이나 구조/데이터 부족 확정은 아니다.
- P3 Full은 planner/학습 stream-macro97.07%/76.69%로 회귀 미통과다. 기존 모델/source/report·Human 데이터는 보존했으며 재학습·전체 benchmark 반복·새 guard·실시간 PVE·stage/commit은 하지 않는다.

### P3 고정 Human 모방 모델의 core 자체 실행 준비 (2026-11-16)

- L1 사용자 Full을 해석했다. 모델 SHA `d1bd00f9…014f`, P Val macroTop1 40.37%·Hold recall10.2%, A accuracy59.55%, T CRPS teacher61.23/예측 action67.05ms이며 제품 승격 근거는 아니다.
- [명세](../../ai-harness/ml-experiments/experiments/human-imitation-core-rollout.md)·[Notebook](../../scripts/ml/notebooks/human_imitation_core_rollout.ipynb)에 Python 고정 추론/controller와 기존 authoritative core bridge를 구현했다. 같은 P+planner와 P+A/T를30 streams×최대200 placements로 비교하고 실패 목표를 분모에 남긴다.
- 기본은 server build/작은 합성 검사만, Full=False다. 실제 Full·Human payload·재학습·TS 모델 port·live runtime/DB·commit은 이번에 수행하지 않는다. 기존 Notebook/모델/report·사용자 변경은 보존한다.
- 검증: 신규20cell 내부/syntax/nbformat·합성 core와 수치/결정성·출력 보호·표/그래프 canvas, ML Node35/Python220, 필수verify805 pass·기존1 skip·0 fail을 통과했다. 상세는 change-log 최신 항목을 따른다.

### L1 Hold·배치·조작·시간 연결 학습 준비 (2026-11-16)

- [명세](../../ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md)·[Notebook](../../scripts/ml/notebooks/human_imitation_connected_learning.ipynb)에 P/A/T 독립 학습·같은92/23게임 경계·최대5fit·통합 report/숫자 artifact를 구현했다. 기존 H0c/공통 loader·시간 support/CRPS·core 후보 생성을 재사용한다.
- 기본 모두 실행은 합성 내부 검사만,7절 Full=True는 사용자 선택이다. 실제 Human Full·모델 artifact·자체 gameplay·runtime·DB·신규 수집·Git mutation은 수행하지 않는다. 다음은 사용자 Full 후 결과 해석이다.
- 기존 Notebook 실행본/Full 설정과 미커밋 변경·고정 dataset/report는 보존한다. Proxy/미래 endpoint 선별·정적 후보/실제 도달 차이·Human goal/prefix 진단 한계는 명세를 따른다.
- 검증: 신규 Notebook 내부/합성 학습·재로드·표/그래프 canvas·실제 Human2턴 연결 점검, ML Node35/Python220, 필수verify805 pass·기존1 skip·0 fail을 통과했다. 상세는 change-log 최신 항목을 따른다.

### Human 모방 L1 분리 학습·통합 실행 계획 정합화 (2026-11-16)

- H0c Full 해석을 마감했다.40행 proxy view는 Train92게임6,510턴(Hold851/no-Hold5,659), 개발Validation23게임1,378턴(Hold147/no-Hold1,231)이다. Report SHA `921f3e384d88d8d8ace73c8886eec379c330b1c660b1d7f32f171406d53fa76a`. 아래 H0/H0b/H0c의 준비/미실행 안내는 당시 이력이며 재실행 지시가 아니다.
- [AI 계획](../../docs/ai-ml/strategy/ai-plan.md)·[구조 계약](../../docs/ai-ml/contracts/human-imitation-policy-architecture.md)을 **P/A/T 각각 학습, 하나의 L1 Notebook/Full/report/artifact 묶음**으로 맞췄다. 첫 기준선은 공유 encoder/합산 loss가 아니며 P 내부 후보 scorer 공유와 구분한다. 과거338게임 설정은 첫40행92/23게임 학습의 설정으로 재사용하지 않는다.
- 직접 관측이 아닌 턴 시작 proxy·가정 availability·attempt phase·미래 endpoint 기반 선별 편향을 명시했다. 턴 Hold label을 즉시 Hold 명령으로 바꾸지 않으며 실제 core 성공 phase와 구분한다. 기존 report의 trainingAuthorized=false와 원본/Notebook은 보존한다.
- 다음은 L1 명세·Notebook 하나의 구현/내부 검사다. 후보 coverage·과제별 mask/분모·oracle/연결 진단은 그 안에서 확인하고 추가 단독 Hold 감사는 중단한다. 자기 목표/이력 gameplay는 별도 P3, UI/제품은 P4다.
- 이번에는 문서만 보완했고 학습 코드·Full·새 dataset/runtime·stage/commit은 시작하지 않았다. 검증/한계는 change-log의 최신 항목을 따른다.

### H0c 40행 Hold 턴 시작 proxy view 검증 준비 (2026-11-16)

- H0b 사용자 Full은40행 일관 후보 Hold1,025개(874/151), no-Hold6,896개(5,665/1,231)를 확인했다. [새 명세](../../ai-harness/ml-experiments/experiments/human-hold-turn-proxy-view.md)·[Notebook](../../scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb)은 여기서 반복 Hold·terminal·label 부재 등을 추가 제외하고 입력/label·가정·선택 편향·분모를 검사한다.
- 직전 boardAfter/current 후보/held/첫 Next는 턴 시작 proxy이며 실제 Hold 순간 관측/availability를 인증하지 않는다. Label은 그 턴의 Hold/최종 배치이고 즉시 Hold action으로 복사하지 않는다. 가정 승인 전 trainingAuthorized=false, fit0·후보 생성0·dataset 게시0이다.
- 사용자 요청으로 신규 Notebook만 RUN_FULL=True 기본이다. 모두 실행 시 실제 Full 진단/report 저장이 시작되며 에이전트가 실행했다는 뜻은 아니다. 현재 내부 검사까지만 진행하고 사용자 Full/학습·runtime·commit은 수행하지 않는다. 기존 실행본·report·미커밋 파일은 보존한다.
- 검증: 신규16cell syntax/nbformat·빈 output/count·Full=True 정적 검사·합성 label 분리·실제40행 인접2행 view 연결 통과. ML Node35/Python220·필수verify805 pass·기존1 skip·0 fail, 문서 링크/fragment·공백 통과다. Full 실행 셀은 제외했고 실제 report는 미생성이다.

### H0b Hold 상황 구간 연결 실험 준비 (2026-11-16)

- H0 사용자 Full은392게임23,811구간·Hold2,922구간/2,995시도·전후 간격5,909개를 확인했다. Report SHA `fb197e76bdf02512fc04341bc6ce7f38e9384c8e467e2f98454e758cace71b0f`. 선택 적격0은 현재 계약의 미확인 판정이며 구간 간 복원 가능성 전체의 반증이 아니다.
- [H0b 명세](../../ai-harness/ml-experiments/experiments/human-hold-context-linkage.md)·[Notebook](../../scripts/ml/notebooks/human_hold_context_linkage.ipynb)은 같은 게임·사람의 연속 pieceIndex와 boardAfter→boardBefore·slot/queue/조각·입력 sequence의 일치/모순/모호함을 검사한다. 조작 빈도로 전략적 의도를 설명하는 방향은 채택하지 않는다.
- 기본 합성 검사·사용자 Full 분리, fit0·후보 생성0·새 dataset0이다. Endpoint가 일관돼도 중간 garbage/correction 부재·Hold 순간 관측·성공이나 학습 적격을 자동 입증하지 않는다. 현재 Full은 미실행이며 기존 H0 실행본·dataset/report·미커밋 작업을 보존했다.
- 검증: 신규16cell Notebook 기본 실행/내부 assert·고정23,811행 loader·원본 인접2행 join 점검 통과. ML Node35/Python220·필수verify805 pass·기존1 skip·0 fail, 변경 문서 링크/fragment·공백 검사 통과다.

### H0 Hold 자료 지원 진단 구현 (2026-11-16)

- [명세](../../ai-harness/ml-experiments/experiments/human-hold-data-readiness.md)·[Notebook](../../scripts/ml/notebooks/human_hold_data_readiness.ipynb)에 기존 Human23,811구간의 Hold/미사용 선택 근거와 시도·간격 분류를 구현했다. 기존 parser/JSON/hash·독점 게시와 game split 함수를 지정 재사용하며 Python 구현/테스트 파일을 늘리지 않는다.
- 기본 실행은 합성 내부 검사이며 실제 Full·모델 fit·후보 생성·새 dataset 게시를 하지 않는다. 사용자 Full에서는 정제본 sourceLine에 해당하는 Human만 원본 JSON 분석하고 Test33·AI payload는 건드리지 않는다. 현재 schema는 Hold 직전 상태/availability/성공을 입증하지 못하므로 공동 선택 적격을 만들지 않고 시도/간격의 사용 범위만 보고한다.
- 다음은 사용자의 Notebook5절 Full 진단과6절 저장 report 해석이다. 이 결과 전 P1 학습이나 새 수집/runtime/commit을 시작하지 않는다. 기존 dirty 파일·실행본·데이터를 보존한다.
- 검증: 신규 Notebook 내부/기본 실행·정제본 loader/고정 split·원본2행 join 통과. ML35/220·필수verify805 pass·기존1 skip·0 fail이다. 초기 로컬 listen EPERM은 허용 환경에서 해소했고 실제 Human Full 진단은 미실행이다.

### Hold 포함 Human 모방 구조·계획 보완 (2026-11-16)

- [AI 계획](../../docs/ai-ml/strategy/ai-plan.md)과 [구조 계약](../../docs/ai-ml/contracts/human-imitation-policy-architecture.md)에 Hold 여부·배치 공동 선택 P → 교체 단계 조건 조작 A → 행동 조건 시간 T → core 실행을 반영했다. 기존 no-Hold 수치/구조는 비교 기준으로 보존하며 Hold 구현·학습·지원 완료를 뜻하지 않는다.
- 다음 순서는 H0 기존 로그의 선택 전 상태/성공·시도/음성 label 확인 → P1 공동 후보 학습·artifact → P2 Hold 포함 조작/시간 → P3 core 실행 → P4 opt-in이다. 보류2,922구간을 적격 표본으로 간주하지 않고 같은 게임 split·Test 보호·원본 불변을 유지한다.
- Hold 선택과 실제 누르는 시점을 구분하고 빈 보관함의 Next 소비·한 턴 재사용 금지·교체 후 예약 무효화를 설계했다. 기존 scorer 점수의 단순 블록 간 비교를 최적 전략으로 쓰거나 새 로그/계측을 요구하지 않는다.
- 이번 범위는 문서6개다. 과거 이력·Notebook·dataset/report·runtime은 보존하고 구현/Full·stage/commit은 진행하지 않는다. 아래 날짜의 다음 작업은 당시 이력이며 현재 순서는 위 AI 계획을 따른다.

### Human 모방 설계·하네스 정합성 보완 (2026-11-15)

- [현재 AI 계획](../../docs/ai-ml/strategy/ai-plan.md)과 [정책 구조 계약](../../docs/ai-ml/contracts/human-imitation-policy-architecture.md)에 학습 배치 P → 목표 조건 행동 A → 행동 조건 시간 T → 기존 core 실행을 설계 기준으로 정리했다. 전체 정책의 학습·자체 실행·제품 제공은 아직 미검증이며 다음 구현 범위는 P1 개발 배치 artifact다.
- [ML 하네스](../../ai-harness/ml-experiments/README.md)는 Notebook 중심·사용자 Full 승인·입력 불변·game split을 유지하고 의무 tiny Human Smoke·자동 Full2회·중복 현황 안내를 줄인다. Oracle 조건 평가와 자체 실행, 개발 동결과 제품 승격을 구분한다.
- [이전 계획 역사본](../../docs/archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md)을 보존하고 과거 제목 참조를 역사본으로 연결한다. 아래 날짜의 준비/다음 실행은 당시 이력이며 현재 작업 지시가 아니다.
- Hold와 배치를 함께 선택하는 방식은 [검토 제안](../../docs/ai-ml/strategy/ai-plan.md#hold-공동-선택-검토-제안-미채택)이다. 현재 no-Hold 기준선을 최종 요구로 고정하지 않되, 사용 가능한 Hold 전후 표본 수·계약·범위 변경을 확인하기 전 학습/제품 지원을 선언하지 않는다.
- 이번 보완은 문서/하네스와 참조만 대상으로 한다. 기존 Notebook·dataset/report·runtime을 변경하거나 stage/commit하지 않는다.

### V4 이후 연구 재검토·권장 로드맵 (2026-11-15)

- [연구 재검토 보고서](../../docs/ai-ml/experiments/ai-research-review-2026-11-15.md)에 실험 과정·필요/과잉 검증·데이터 한계·전체 구조 비교와 다음 4단계를 정리했다. 아래 날짜의 준비/다음 Full은 당시 이력이며 최신 판단은 이 항목을 우선한다.
- 공통 좌표 사용자 Full을 확인했다. 같은 새40행 Validation23게임에서 혼합 모델의 game-macro Top-1 45.16%·MRR0.626782로40행 단독43.40%·0.608430보다 높았다. 업데이트 수가 약2.48배여서 순수 데이터 효과의 증명은 아니다. 현재는 개발 배치 후보이며 weight artifact·자율 실행 증거는 없다.
- 권고는 **학습 배치 scorer → 목표 조건 조작·시간 → core 실행**의 계층형 연결이다. 기존 V4 artifact/휴리스틱 배치를 강제하지 않으며 통합 신경망은 이후 비교 후보로 둔다. 구조 채택이나 구현 승인은 아니고, 신규 수집·반복 데이터 감사·동일 업데이트 비교를 다음 연결의 필수 gate로 삼지 않는다.
- 최신 dataset6파일 checksum/행 수·source/core fingerprint·game split·report 집계를 읽기 전용으로 확인했다. 이번에는 문서만 변경하며 학습·원본/Notebook/runtime 변경·stage/commit은 하지 않는다.

### 공통 좌표 배치 학습 실험 코드 준비 (2026-11-13)

- [명세](../../ai-harness/ml-experiments/experiments/human-common-placement-transfer.md)·[Notebook](../../scripts/ml/notebooks/human_common_placement_transfer.ipynb)·[검증 기록](../../ai-harness/runs/human-common-placement-transfer-implement-smoke-2026-11-13.md):40행 학습92게임만 사용한 모델과 같은92+20행246게임의 혼합 모델을 비교하는 실제 두 학습 경로를 구현했다. 새40행 개발 Validation23게임1,559구간·기존31게임1,516구간을 고정하고 Test33은 사용하지 않는다.
- 기존 weighted fitter·ranking/BCE·core candidate bridge를 재사용했다. 입력813→64→이진·4epoch,CSR·Train-only 분산 scaling으로 처리한다. 조건 간 데이터량/업데이트 차이를 기록하며 과거407차원 결과의 직접 재현을 주장하지 않는다.
- 내부/기본 실행 차단·합성1epoch sparse 연결·core20/40·실제Train 각1구간/target·cohort/SHA 검사를 통과했다. ML35/220·필수verify805 pass·기존1 skip·0 fail이다. 실제 Human Full 학습/전체coverage/Validation 예측·runtime·commit은 하지 않았다.
- 다음은 사용자의 Notebook5절 Full 실행이다. 조작/타이밍/Hold·전체 AI 구조 채택은 이번 실험과 별개이며 자동 시작하지 않는다.

### Human 공통 데이터 정제 완료 (2026-11-13)

- [정제 결과](../../ai-harness/runs/human-common-data-cleaning-run-full-2026-11-13.md)·[Notebook](../../scripts/ml/notebooks/human_common_data_cleaning.ipynb): Human23,811구간을 공통40행 저장 좌표로 변환했다. 기존 Train149/Validation31을 유지하고 신규212게임은 new_unassigned로 보관한다. 예약 Test33의1,587 payload와 AI payload는 이번에 파싱하지 않았다.
- no-Hold20,889행과 Hold보류2,922행을 분리했다. 배치 snapshot 구조 후보는 기존Train6,417/Val1,516·신규20행4,191/40행8,706이다. Native20의 미기록 규칙/버퍼는 unknown으로 남기고 native40 버퍼 정보는 보존했다. Terminal16개의40행 배치는 ranking label에서 제외하고 조작을 보존했다.
- Full 두 revision의 manifest/JSONL SHA·bytes·행 수 일치, 기존 old view7,959행의 보드/target/control/eligibility 동일성·source 불변·Human-only/Test/개인정보 경계 검사 통과다. ML35/220·필수 verify805 pass·기존1 skip·0 fail이며 최초 localhost EPERM은 허용 환경 재실행으로 해소했다.
- 이는 기존407차원 모델용 candidate pack이 아니다. 다음은 encoder·규칙별 후보/coverage·신규pool 용도 승인이다. 모델 fit·새 split·runtime 변경·commit은 하지 않았다.

### 1110 Human-only 자료 Full 품질 검사 (2026-11-12)

- [실행 기록과 정제 계획](../../ai-harness/runs/human-1110-quality-audit-run-full-2026-11-12.md): 원본 495게임/159,725events 중 Human placement 26,195건만 학습 후보로 검사했다. heuristic 132,584건은 품질 진단 metadata 외 학습에 사용하지 않는다. PVE Human/PVP 양쪽을 승패로 선별하지 않는다.
- 원본이 event_id 순서여서 기존 source-line AI-tail 진단이 오분류하는 문제를 확인했다. 서버 ingestion 시각 기반 별도 메모리 검토 후 기존 213/22/11 상태는 그대로이고, 신규249게임은 포함 후보212/보류24/Human 없음13이다. 기존 source Notebook/report/split은 변경하지 않았다.
- 신규 후보는 legacy20행97게임4,827구간과 buffer40행115게임10,055구간으로 분리한다. 현재 legacy 배치 snapshot 구조 후보는4,191구간이다. 40행은20행으로 잘라 넣지 않고 별도 view 계약이 필요하며 Hold1,952구간은 별도 보관한다. 이는 candidate coverage/replay·학습/승격 증거가 아니다.
- 두 기존 Notebook Full error0·source SHA 불변·과제별 참조/합계 검사를 통과했다. 순서/과제별 companion은 audit 증거이며 아직 일반 전처리에 반영하지 않았다. 다음은 정제 순서·신규 split 용도 확정 후 dataset 게시다. 신규 학습·실제 split 배정·운영 변경은 하지 않았다.

### 커밋용 소스·로컬 실행본 분리 (2026-11-09)

- 사용자 요청으로 지금까지의 ML·배포·제품 변경을 나누어 커밋한다. 후보 Notebook3개의 Git 소스는 출력/count를 비우고 Full 기본 비활성·출력 경로 환경변수 기본값으로 정리했다. 작업 중인 원본 Notebook은 수정하지 않았으며 실행 설정·결과의 로컬 차이는 유지한다.
- 원본3개와 SHA manifest는 ignored `data/ml-experiments/source-checkpoint-20261109-commit-4d_u_5pf/`에 보존했다. 기존 dataset/report와 실행을 다시 시작하거나 덮어쓰지 않았다. ML 검증 Node35/35·Python220/220 통과이며 제품 검증은 아래 각 실행 기록을 따른다.
- 원격 main의 배포 PR7/8 이력을 보존해 병합했다. workflow·배포 테스트·runbook은 양쪽 내용이 동일했고, 공유 문서는 중복 배포 기록과 로컬 제품/ML 기록을 함께 보존했다. Notebook3개의 실행 설정·출력 차이는 로컬에 유지한다.
- 병합 후 최종 `bash scripts/verify.sh` 타입/빌드/artifact·Node805 pass·0 fail·기존1 skip. Git 소스와 로컬 Notebook의 계산 정의가 동일하고 Git의 Full 기본값/출력/count만 분리됐음을 확인했다.

### 모바일 로비 탭·홈 배경 높이 수정 (2026-11-09)

- 390x844에서 기존 채팅 패널260px 중 메시지 영역이67px만 남는 것을 재현했다. 모바일768px 이하에서는 대기실/채팅 탭으로 한 패널씩 표시하고 채팅은 화면 높이에 맞춰 확장한다. PC는 양쪽 패널을 표시하며 입력·방 상태·채팅 기록은 같은 mounted DOM/state로 보존한다.
- 탭 키보드 탐색·선택/연결 ARIA, 탭 재개 시 최신 메시지 스크롤, 대기실에서 서버/입력 오류를 볼 수 있는 파생 system 안내를 연결했다. Socket listener나 방/게임 판정은 변경하지 않는다.
- 홈 가이드를 열면 콘텐츠는 약1368px인데 body 높이는844px에 고정되고 장식이 추가60px 넘치는 원인을 재현했다. body는 콘텐츠만큼 늘리고 min-height100dvh를 유지하며 모바일 장식은 영역 안으로 옮겼다. 장식 높이와 여백을 문서에 예약해 푸터와 겹치지 않게 하고 root fallback 색도 현재 테마와 일치시킨다. 로컬에서 경계 노출은 확인했지만 사용자 환경의 파란색 자체는 미재현이다.
- 최종 필수 verify: 타입/빌드/artifact·Node805 pass·0 fail·기존 ML artifact 조건부1 skip. 격리 빌드 전체 Chromium96/96, 마지막 장식 여백 보완 후 영향 화면11/11 통과. 최종 소스/config/테스트135개 SHA가 검증 복사본과 일치하며 Reviewer 승인이다. 390px 채팅 메시지 영역은67→351px로 늘었다. 실제 iOS/Android 주소창·키보드 및 운영 적용은 별도다.

### 시스템 단축키·터치 캡처 실패 입력 보호 (2026-11-09)

- 방향키를 누른 뒤 Meta를 누르고 방향키 keyup이 누락되면 300ms 동안 이동 입력4개가 발생하는 조건을 재현했다. 공유 키보드 경계에서 Meta/Control/Alt와 해당 조합 입력은 held 상태를 초기화하고 브라우저 단축키를 보존한다. Shift·DAS180ms/ARR60ms는 유지한다.
- 예상 포인터 캡처 오류(NotFoundError/InvalidStateError)는 해당 터치만 해제한 뒤 입력을 시작하지 않는다. 다른 손가락은 유지하고 예상하지 못한 오류는 숨기지 않는다. 단축키3종 단위 회귀와 native touch 캡처 오류2종 E2E를 추가했다.
- 필수 verify 통과: 타입/빌드/artifact·Node805 pass·0 fail·기존 frozen ML artifact 조건부1 skip. 전체 Chromium88/88 pass, Reviewer·QA 정적 검토 승인. 최초 HTTP 수신 EPERM은 허용 환경 재실행으로 해소했다. 제품/ML/배포 변경이 섞인 기존 작업 트리를 보존하며 일괄 커밋하지 않는다. 실제 macOS keyup 누락·iOS/Android 기기·운영 적용은 별도 검증이다.

### 공유 후보 scorer 학습 게임 수별 실험 준비 (2026-11-09)

- 사용자 조기 종료 Full은 `early_stopping_signal_observed`다. Inner best4epoch를 전체149게임에 재학습해 Validation macro Top-1 45.43%·BCE0.445932, micro Train/Val gap3.33%p였다. Top-3/일부 게임은 악화했고 독립 Test·최종 동결 증거는 아니다.
- [새 명세](../../ai-harness/ml-experiments/experiments/human-placement-candidate-learning-curve.md)·[Notebook](../../scripts/ml/notebooks/human_placement_candidate_learning_curve.ipynb)은 같은 후보/407→64→이진 scorer에서 중첩38/75/112/149게임을 각각4608업데이트로 실제 학습한다.149게임4pass reference를 먼저 재현하고 작은3조건으로 진행한다. 같은1516개 Validation과 고정 novel152개를 평가한다.
- 각 subset Train-only scaler·구간 weight1을 유지하며 작은 집합은 더 반복한다. 마지막 부분 pass의 행·weight/decision 절단 여부·실제 노출량을 기록한다. 동일 epoch/각 크기별 최적 hyperparameter·순수 데이터량 단독 인과 실험은 아니다.
- 기본 Full=False·pandas4표/Matplotlib4패널, 실제 data/fit 차단 내부 검사·실제4subset scaler-only preflight·report/그림 검사, ML Node35/35·Python220/220·기본 verify805 pass·기존1 skip 통과다. 기존 사용자 Notebook3개·자료/결과는 보존했다. 다음은 사용자4절 Full이며 새 학습·증강/수집·Test/runtime·stage/commit은 하지 않았다.

### 공유 후보 scorer 조기 종료 실험 준비 (2026-11-09)

- 사용자 모델 비교 Full은 `candidate_scoring_signal_observed`다. 같은31게임 macro Top-1은 ID13.42%→후보 제한25.08%→공유 scorer43.56%이며 공유 모델의 과적합은 남았다. 원본을 바꾸는 증강/추가 수집 대신 **①과적합 제어 → ②공유 scorer 학습 게임 수별 곡선** 순서로 진행한다.
- [새 명세](../../ai-harness/ml-experiments/experiments/human-placement-candidate-early-stopping.md)·[Notebook](../../scripts/ml/notebooks/human_placement_candidate_early_stopping.ipynb)은 Train149게임을 inner fit119게임5035구간 / monitor30게임1382구간으로 고정한다. monitor BCE의 min_delta1e-4·patience3·최대30epoch로 예산을 정하고 전체Train149게임에서 새로 그 epoch만 학습한다. 외부Validation31게임으로 epoch를 고르지 않는다.
- 실제 inner/refit 코드2개를 구현했고 기존 실제30epoch report는 고정 참조한다. 데이터·candidate·407→64→이진 MLP·weight·alpha는 유지하며 모델 축소/L2/게임 수 실험을 섞지 않는다. 기본 Full=False·pandas4표/Matplotlib4패널이다.
- 내부 경계/기본 fit 차단·실제 read-only split/scaler-only 검사·report/그래프 검사, ML Node35/35·Python220/220·기본 verify805 pass·기존1 skip 통과다. 사용자 실행 Notebook·자료/기존 결과·동시 제품 변경은 보존했다. 다음은 사용자4절 Full이며 새 학습·학습곡선·runtime·stage/commit은 실행하지 않았다.

### 공유 후보 모델 scaler 비교 오판 수정 (2026-11-09)

- 사용자 Full은 ID30epoch·기준선 재현을 통과했지만 후보 scaler 평균의 누적 오차가 기존1e-12 검사를 초과해 B 학습 전에 중단됐다. 실제 Train6417→후보147450행의1/K 가중 집계에서 mean 최대1.34e-12를 재현했다. 데이터/weight 계약 변경이 아니다.
- [모델 비교 Notebook](../../scripts/ml/notebooks/human_placement_candidate_model_comparison.ipynb)의 scaler 통계 비교에만 절대오차1e-10을 적용했다. 실제 통계 변경·NaN 거부 검사를 추가했으며 모델 metric/기준선 재현의1e-12는 유지한다. 기존 사용자 Full=True·실행 출력/count는 보존했다. Full 학습은 재실행하지 않는다.
- 실제 Train147450/Validation34552 후보 행렬의 scaler-only 재현과 내부 회귀 검사 통과. ML Node35/35·Python220/220, 기본 verify802 pass·기존1 skip·0 fail이다. 최초 localhost EPERM은 권한 재실행으로 해소했다.

### Human 공유 후보 scorer 실제 학습·비교 구현 (2026-11-09)

- 사용자 Coverage Full을 검토했다. Train6417/Validation1516구간의 정답 후보 포함률100%, 제외0이며 기존 ID OOV152개도 모두 포함됐다. 후보 evidence와 dataset SHA를 고정하고 같은149/31게임을 유지한다.
- [새 Notebook](../../scripts/ml/notebooks/human_placement_candidate_model_comparison.ipynb)에 실제 ID MLP30epoch·같은 모델의 후보 제한 평가·실제 공유 후보 MLP30epoch를 구현했다. 출력3종이지만 fit은2개다. ID 기준선 재현 실패 시 B 학습 전 중단하며 비교 미구현 placeholder는 없다. 기존 coverage Notebook 실행본은 수정하지 않았다.
- 기본 `RUN_FULL=False`; 다음은 사용자4절 Full이다. 저장 evidence를 재사용해 Node 설정·후보 재생성이 필요 없다. pandas4표/Matplotlib3패널에 Train/Validation NLL·BCE·Top-1, OOV와 게임별 차이를 표시한다. 서로 다른 loss/계산량/유효 L2의 한계를 유지한다.
- 기본 실행 fit 차단·내부 경계 검사·실제7933구간 read-only join 검증, ML Node35/35·Python220/220·기본 verify802 pass·기존1 skip 통과다. 새 Full·Test payload·runtime·stage/commit은 수행하지 않았다. [현재 명세](../../ai-harness/ml-experiments/experiments/human-placement-candidate-scoring.md)를 따른다.

### 배포 실패 진단 보존 (2026-11-09)

- 앱 교체·롤백 전에 상태와 healthcheck·최근 로그를 서버 전용 `failure.log`로 보존한다. Actions는 파일 경로만 출력하며 기존 복구 흐름을 유지한다.

### 암호화된 배포 SSH 키 지원 (2026-11-09)

- `OCI_SSH_PASSPHRASE`로 키 암호를 전달하고 ssh-agent에 로드하도록 배포 workflow를 수정했다. 합성 키 3종과 임시 자격증명 정리를 확인했다. 실제 Secret 등록과 Actions 접속은 미확인이다.

### Human 정적 후보 지원도 Notebook 준비 (2026-11-04)

- [Notebook](../../scripts/ml/notebooks/human_placement_candidate_scoring.ipynb) 하나에 기존 core 호출·physical class alias·후보 coverage/사유·game/piece/OOV 집계·streaming evidence/독점 report 게시·재로딩·pandas/Matplotlib을 구현했다. Python 규칙·새 `.py`/test/dependency는 추가하지 않았고 기존 형식 테스트를 유지했다.
- 기본 전체 실행은 가상 검사뿐이며 실제 dataset/model/scaler를 차단해 검증했다. 가상3구간 게시/결정성/변조 거부·표4개/그림2패널, ML Node35/35·Python220/220, 기본 verify802 pass·기존1 skip이다. localhost EPERM은 권한 재실행으로 해소했다.
- 다음은 사용자4절 Coverage Full과 결과 해석이다. 실제 dataset 후보 처리·모델 학습·40행/gameplay·stage/commit은 하지 않았다. 모델 비교 Full은 coverage 검토 전 미구현 오류로 차단한다. 후보 지원도는 정확도/도달 가능성이 아니다.

### 네 화면 브랜드·모바일 헤더 통일 (2026-11-04)

- 메인·로비·싱글·멀티의 header는 공통 BrandLogo를 사용한다. 기존 favicon.svg의 골드T를 재사용하고 Tetra Arena 표기/크기를 통일하며 모드만 작은 보조 문구로 구분한다. 로고 클릭 이동은 추가하지 않아 기존 room 퇴장 절차를 우회하지 않는다.
- 모바일 사운드→테마→홈 순서와44px 아이콘을 공통 page-header.css로 옮겼다. 네 HTML이 같은 스타일을 연결하며 page-header 범위로 기존 page별 CSS 덮어쓰기를 방지한다. 기존 DOM label·aria-pressed와 PC 텍스트 버튼은 유지한다.
- 필수 verify: 타입/빌드/artifact·Node802 pass·0 fail·기존1 skip. 전체 Chromium86/86 pass, Reviewer 승인. PC/모바일 네 화면의 실제 로고 로딩·동일 자산/크기·44px/행 정렬·문구 숨김·실제 토글·CSP·기존 게임/로비 회귀를 확인했다. 실제 모바일 기기·배포는 미검증이다.

### AI 실험 경과·한계 보고서 (2026-11-04)

- [통합 보고서](../../docs/ai-ml/experiments/ai-experiment-report-2026-11-04.md)에 V4 배치/weighting/temporal/gameplay와 Human timing/action/goal/snapshot/학습곡선/희소성 실험을 정리했다. 최근 Full report8개를 읽고 SHA·수치를 대조했으며, 과거 V4는 tracked 기록 인용과 이번 원본 재검증 여부를 구분했다.
- 부분 예측 신호와 전체 자율 모방·gameplay 강도를 구분하고 독립 Test·관측 시점·Hold·40행·보관 경로의 한계를 명시했다. 명세만 있는 후보 scorer를 완료 결과로 넣지 않았다. 문서 작성 외 데이터/코드/모델·Full·stage/commit은 변경하지 않았다.

### 모바일 UI 피드백 5종 반영 (2026-11-04)

- 터치 버튼을 `← ↓ → HOLD / DROP(2칸) ↺ ↻`로 재배치하고 DROP을 강조했다. 버튼 기호를 키우고 컨트롤에만 WebKit 선택/콜아웃 방지를 적용했다. 입력 action·pointer capture·반복 cadence는 유지한다.
- 멀티 세로 터치 화면의 상대 요약 바는 기존 상대 display handle을 구독해 닉네임·점수·줄·상대 대기 공격·상태를 표시한다. DOM 복제나 별도 gameplay 상태를 만들지 않는다. 상대 보드는 유지하며 가로/PC에서는 요약을 숨긴다.
- 터치 환경의 홈/로비 입력창을 `max(16px, 1rem)`으로 맞추고 싱글 키보드 안내를 숨겼다.768px 이하 로비 채팅은 border-box와 dvh를 사용해 바깥 높이를 최대260px로 제한한다. 사용자 확대 기능은 유지한다.
- 필수 verify: 타입/빌드/artifact 통과·Node802 pass·기존1 skip·0 fail. 최종 타입 검사 통과·전체 Chromium84/84 pass. 엄지 배치·회전 인접·DROP폭·양쪽 역할의 상대 요약/실제 점수 갱신·세로/가로 화면 내 배치·입력 폰트·채팅 전송·기존 헤더와 gameplay를 확인했다. Reviewer도 승인했다.
- [제품 계획](../../docs/design/product-usability-patch-plan.md#9-모바일-ui-피드백-5종-실행-2026-11-04)에 결과를 남겼다. 실제 iOS Safari/Android Chrome의 자동 줌·길게 누르기·주소창/가상 키보드 변화와 파지감은 미검증이다. 운영 배포·새 수집/학습은 하지 않았다.

### Human 배치 ID 분류·공유 후보 점수화 비교 명세 (2026-11-04)

- 사용자 요청으로 [실험 명세](../../ai-harness/ml-experiments/experiments/human-placement-candidate-scoring.md)를 작성했다. 기존 snapshot의 비충돌·하방 이동 불가 후보를 core로 구성하는 지원도 점검 후, ID 분류·같은 ID 모델의 candidate mask·공유 candidate scorer를 구분한다. 정답은 Human 선택이며 최종 pose·heuristic 선호를 후보 생성/입력에 넣지 않는다.
- 출발 상태를 추정하지 않으므로 실제 reachability·과거 ruleset·40행 정책 검증은 아니다. 현재는 문서만 작성했으며 Notebook·실제 데이터 처리·후보 생성·학습/Full·runtime·stage/commit은 수행하지 않았다. 기존 제품 작업은 보존하고 전체 모듈형/통합 구조는 채택하지 않는다.

### 모바일 게임 헤더 SVG 아이콘 (2026-11-04)

- 싱글·멀티의 터치 환경에서 사운드·테마·홈 버튼을 오른쪽 한 줄의44×44px 버튼으로 묶었다. 기존 버튼 textContent 갱신과 접근성 이름·aria-pressed를 유지하고 CSS SVG mask로만 아이콘을 표시한다. 사운드/테마 상태에 따라 아이콘도 바뀐다. PC 텍스트 버튼은 유지한다.
- 새 패키지·React 상태·동기화 helper를 추가하지 않았다. CSS와 브라우저 회귀만 수정했고 기존 입력 조정·PC 터치 UI 미표시 변경은 보존했다.
- 기본 verify는 타입/빌드/artifact 통과·Node802 pass·기존1 skip·0 fail이다. 관련 Chromium22/22 pass 및 최종 헤더 캡처2/2 pass로 모바일 좌표·44px 크기·접근성 이름·실제 토글·CSP·기존 싱글/멀티 lifecycle을 확인했다. 실제 Safari/Android 기기와 배포는 미검증이다.

### 조작감·PC 터치 UI 피드백 반영 (2026-11-04)

- 키 해제 뒤 미끄러지는 체감에 대해 기존 DAS130/ARR30의 빠른 반복과 queue 소비 경계를 점검했다. 기본 좌우 반복을 DAS180ms·ARR60ms로 늦췄으며 soft drop60ms·55회/초 제한은 유지한다. Input queue와 authoritative 판정은 바꾸지 않았다.
- PC의 수동 터치 표시 버튼을 제거하고 `(pointer: coarse)`일 때만 컨트롤을 렌더링한다. 창 폭만으로 PC를 모바일로 판단하지 않으며 입력 장치 조건 변화 시 held 상태도 정리한다.
- 필수 verify: 타입/빌드/artifact 통과·Node802 pass·기존1 skip·0 fail. 전체 Chromium81/81 pass로 PC 일반/좁은 창 미표시와 싱글/멀티 keyup 후 새 입력·가로 이동 정지를 확인했다. 키업 전 큐에 들어간 입력은 다음 runtime tick에서 처리하며 지속 이동 자체는 정상 테스트에서 미재현이다. 실제 사용자 환경의 원인과 체감 개선은 별도 확인이 필요하다.
- [제품 계획](../../docs/design/product-usability-patch-plan.md#7-조작감pc-터치-ui-피드백-2026-11-04)·[Human 입력 계약](../../docs/ai-ml/contracts/human-action-dataset.md#제품-입력기-변경-경계--2026-11-03)에 조건 변경을 기록했다. 운영 배포·ML 수집/학습은 실행하지 않았다.

### AI 실험 커밋 전 정리 (2026-11-04)

- 사용자 승인으로 실행 상태의 Notebook16개를 ignored `data/ml-experiments/source-checkpoint-20261104/`에 byte-identical하게 보존했다. Git용 source의 output/count를 비우고 Full/실제 표본 스위치를 비활성화했으며 B2/B3의 보고서 초기값을 `None`으로 복구했다. 계산 정의·dataset·기존 report·테스트는 바꾸지 않았다.
- 모듈형 우선은 채택 결정이 아닌 검토 후보로 정정했다. 다음 구조·실험은 사용자 선택 대기다. 아래 기존 ML7개 실패 기록은 정리 전 이력이며 현재 `verify:ml`은 Node35/35·Python220/220, 기본 verify는801 pass·기존1 skip이다. localhost EPERM은 권한 재실행으로 해소했다. Full 재학습·평가는 반복하지 않았다.
- 커밋 범위는 기존 AI 실험·명세·관련 문서다. 동시 제품 입력/터치/UI 변경과 그 문서 항목은 제외한다. 로컬 보관 실행본·dataset·model은 Git에 넣지 않는다.

### 제품 사용성 첫 묶음 B01~B04 로컬 적용 (2026-11-03)

- [제품 계획](../../docs/design/product-usability-patch-plan.md#6-첫-묶음-실행-결과-2026-11-03)의 첫 묶음을 구현했다. 키보드/터치 공통 DAS 130ms·ARR 30ms·soft drop 60ms·합산 55회/초 제한, 7개 터치 버튼, 모바일 세로/가로 배치, 친구 대전 안내와 초대 링크를 적용했다.
- 초대는 session 준비·기존 membership 확인 뒤 기존 join 경로를 사용한다. 다른 방은 명시적 유지/퇴장 선택을 제공하고 자동 시작하지 않는다. Canvas 내부 해상도·서버 판정·기존 수동 참가를 유지한다.
- Coder·QA·Reviewer의 별도 사본에서 구현·리뷰·수정 후 `bash scripts/verify-product-first-batch.sh`를 실행했다. 타입/빌드/artifact 통과, Node 801 pass·0 fail·기존 조건부 1 skip, 전체 Chromium E2E 78/78 pass다. 2026-11-04 main과 빌드/테스트 입력217개가 SHA256 일치하는 독립 사본에서 같은 Todo 스크립트가 Exit0으로 완료됐다. 원본 dist 동시 재빌드의 404 영향을 분리했다. 재접속 helper의 검증 후 재조회 경쟁을 고치고 회귀unit1개·reconnect3회 반복도 통과했다.
- 입력 분포 변경 경계를 [Human 계약](../../docs/ai-ml/contracts/human-action-dataset.md#제품-입력기-변경-경계--2026-11-03)에 기록했다. 기존 사용자 문서·Notebook 출력·raw/dataset은 보존했다. B05/B06·실기기 Android/iOS·Windows/macOS 조작·운영 배포·새 수집·ML 학습은 실행하지 않았다.

### Human 모방 AI: 후속 구조 검토 — 미채택 (2026-11-04)

- [현재 AI 계획](../../docs/ai-ml/strategy/ai-plan.md)의 모듈형 V4 배치·조작·타이밍 결합은 사용자가 문의한 검토 후보이지 채택 결정이 아니다. 통합 신경망과의 진행 순서는 미정이며 다음 실험은 별도 선택 후 명세한다.
- V4는 휴리스틱 teacher가 아니라 Human 선택을 학습한 배치 정책 계열이다. 기존125게임 artifact와 현재 평가 gameId의 중복·16-feature/candidate 출처·legacy20행/현재40행 지원을 먼저 확인한다. 기존40행 `RULESET_INCOMPATIBLE` fallback과 운영 기본 정책은 바꾸지 않았다.
- 다음 단계는 기존 실험·희소성 진단을 바탕으로 후속 구조와 한 실험을 선택하는 논의다. V4 재사용 경계·모듈 인터페이스 명세는 A 채택 시의 제안이며 자동 실행하지 않는다. 기존 모델·보고서는 보존한다.
- 이번 변경은 문서만이다. 신규 수집·데이터 변경·학습·runtime·배포·Git mutation은 시작하지 않았다. 향후 자료 추가도 별도 승인과 split/lineage 검증을 거치며 현재 수집 취소 결정을 뒤집지 않는다. 기존 ML 형식 gate 보류와 실제 상태/규칙 미검증은 유지한다.

### Human 배치 입력·정답 진단 (2026-11-03)

- 사용자 학습곡선 Full은 기준선을 재현했고38→149게임의 game-macro Validation Top-1이8.17%→13.42%로 개선됐다. 공통878구간/1104-class projection Top-1도14.06%→21.27%로 개선됐지만 전체 성능으로 대체하지 않는다. 데이터량의 이익은 관측됐고 원인의 단독 귀속은 아직 불가하다.
- 다음 [진단 명세](../../ai-harness/ml-experiments/experiments/human-placement-input-target-audit.md)와 [Notebook](../../scripts/ml/notebooks/human_placement_input_target_audit.ipynb)은 기존 Train149게임/6417구간의 동일 입력·다중 정답, class support, 형식/조건부 겹침을 학습 없이 센다. 사용자가 Full 진단 실행을 승인했다. 기존 Human 선정·정답·split·23개 부적격 정책은 바꾸지 않는다.
- 승인된 Full2회 report는 byte-identical(SHA `635045e9…1c0155`)이며149게임/6417구간을 확인했다.2133종 중1241종(58.18%)은 사례1~2개,6095구간(94.98%)은 입력이 한 번뿐이다. 다중 정답36입력/246구간, 최소 관측 불일치76구간(1.18%), 저장 셀 겹침0이다. 동일 입력 다중 정답만으로 낮은 Validation을 설명할 근거는 부족하고 희소성이 뚜렷하다. 데이터량/구조 중 단독 원인은 확정하지 않는다.
- model/scaler fit0·Validation/Test payload/raw/DB 읽기0·새 수집/제외/학습/runtime/Git mutation0이다. 기존 source Notebook·dataset·학습곡선 report는 불변이다. 결과 읽기 실행본의 표/그림2개와 오류0을 확인했다. 기본 verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 전체 ML gate는 별도 보류다.
- 기본 Full 비활성/빈 source 출력을 유지한다. 경험적 Train 일치 한계98.82%는 미래 정확도 상한이 아니며 관측 시점·합법성/도달 가능성은 여전히 미검증이다. 현재 gate는 결과 해석 뒤 다음 통제실험 선택이며 반복 학습/구조 변경을 자동 시작하지 않는다.

### Human 배치 학습 게임 수별 학습곡선 준비 (2026-11-03)

- 보드 스케일링 사용자 Full에서도 known NLL은5.803→4.838로 개선됐지만 game-macro Top-1은13.42%→11.84%로 낮아졌고 과적합은 남았다. 이를 데이터 부족의 단독 원인 증거로 해석하지 않고, 기존 Train 게임 수를 바꾸는 [학습곡선 명세](../../ai-harness/ml-experiments/experiments/human-placement-game-count-learning-curve.md)와 [Notebook](../../scripts/ml/notebooks/human_placement_game_count_learning_curve.ipynb)을 준비했다.
- 고정 hash 순서의38/75/112/149게임을 중첩 사용하고, 각 조건은 같은1530 optimizer 업데이트를 사용한다. 각 scaler/어휘는 해당 Train subset만 사용하며 출력 class 수·행 노출량 차이도 보고한다. 공통 Train 어휘1104종/같은 Validation878구간의 projection 진단과 전체1516구간 평가를 분리한다.
- 기존 parser/model/metric/path 보호를 재사용한다. 새 Python/테스트/dependency·dataset은 추가하지 않는다. 작은 조건은 Smoke가 아닌 정식 데이터량 비교군이며 기본 모두 실행은 실제 fit/data open 없는 내부 assert뿐이다.
- 내부/default guard·실제 subset/coverage·가짜 fit 예산/public t_·공통 projection/point 조립·baseline drift·표/그림을 검증했다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)이다. 실제100% 재학습 재현/새 성능은 사용자 Full 전까지 미검증이다.
- 새 Full은 실행하지 않는다. 먼저100%의 기존30pass 결과 재현에 성공해야 작은 조건으로 진행한다. 다음은 사용자의3절 RUN_FULL=True와 새 report 경로 실행/해석이다. 새 수집·추가 모델 선택·runtime·artifact·commit은 범위에 없다.

### Human 배치 보드 스케일링 비교 준비 (2026-11-03)

- L2 사용자 Full은 기준선을 재현했지만 alpha0.01/1.0의 Top-1이13.42%→12.54%/7.68%로 낮아졌다. NLL 개선과 배치 선택 성능을 구분하고 alpha0.0001을 비교 기준으로 유지한다.
- [새 명세](../../ai-harness/ml-experiments/experiments/human-placement-board-scaling.md)와 [Notebook](../../scripts/ml/notebooks/human_placement_board_scaling.ipynb)은 보드200차원의 표준편차 나눗셈만 제거한다. 평균 중심화·조각7차원·모델·L2·30epoch·데이터는 유지한다. 기존 학습/평가/경로 보호를 SHA 고정으로 재사용하며 기존 Notebook은 수정하지 않는다.
- 두 조건의 Train/Validation NLL·정확도·게임 delta와 입력값 범위를 pandas/Matplotlib으로 보여준다. 먼저 기존 standardized 결과를1e-12 이내 재현해야 candidate로 진행한다. 입력/L2 상호작용을 포함한 전처리 효용 실험이지 희소 픽셀의 단독 인과 검증은 아니다.
- 내부/default guard·실제 입력/전처리·가짜 fit report 조립/기준선 drift 중단·표/그림을 검증했다. 보드 최대 절댓값46.24→0.9995와 조각 feature 동일성을 확인했으며 성능은 아직 측정하지 않았다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)로 전체 ML gate는 보류다.
- 새 Full은 실행하지 않는다. 기본 모두 실행은 내부 assert뿐이며 사용자가3절 RUN_FULL=True와 새 report 경로로 실행한다. 새 Python/테스트/dependency·새 수집·runtime·artifact·commit은 추가하지 않는다. 전체 ML gate의 기존 실행본 형식 문제는 별도 보류다.

### Human 배치 L2 정규화 비교 준비 (2026-11-03)

- 사용자 snapshot run2는30epoch 전체를 완료했고 이전 최종 지표/최적화 loss trace가 그대로 재현됐다. board_piece의 Train/Validation 구간 Top-1은96.34%/13.46%이며 Validation known NLL은6epoch4.110142에서30epoch5.803012로 상승했다. 확률 손실 기준 과적합과 후반 Top-1 개선을 구분하며6epoch를 자동 채택하지 않는다.
- [새 명세](../../ai-harness/ml-experiments/experiments/human-placement-l2-regularization.md)와 [Notebook](../../scripts/ml/notebooks/human_placement_l2_regularization.ipynb)은 board_piece의 L2 alpha0.0001/0.01/1.0만 비교한다. 같은 입력/어휘/scaler/MLP/seed/30epoch를 유지하고 early stopping/구조/표현은 바꾸지 않는다. 기준선이 reference run2를1e-12 이내 재현하지 못하면 후보 fit을 중단한다.
- 기본 모두 실행은 실제 fit/data open 없는 내부 검사다. 기존 파서/평가/출력 보호를 재사용하며 새 Python/테스트/dependency는 없다. 실제 파일의 SHA·count·split·Train-only scaler/어휘는 fit 금지로 확인했다. pandas 비교표와 epoch/게임 delta 그래프를 제공한다.
- 내부/default guard·기준선 drift 차단·가짜 표/그림·실제 전처리 검증을 통과했다. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)이며 전체 ML gate는 별도 보류다. 새 Notebook의 output/count는 비어 있고14개 ID는 고유하다.
- 새 Full은 실행하지 않았다. 다음은 새 Notebook3절의 RUN_FULL=True와 새 report 경로로 사용자 실행/해석이다. 기존 사용자 Notebook·report를 수정하지 않으며 새 수집·runtime·artifact·commit은 범위 밖이다. 전체 ML gate는 기존 실행본 형식 문제로 계속 보류다.

### Human 배치 snapshot epoch별 Validation 계측 보완 (2026-11-03)

- 사용자가 노트북을 닫은 뒤 **NumPy loss 검사 재적용과 회귀 검증을 완료**했다. 정상 float64/float32·NaN/양음 Infinity·경고6경우를 확인했고 verify793 pass·기존1 skip 뒤에도 디스크 source가 수정 상태를 유지함을 확인했다. 사용자 최신 출력/count/설정은 보존했다. 전체 ML은 기존 실행본7개 문제로 별도 보류이며 실제 Full은 재실행하지 않았다.
- 사용자 실행 중2번째 epoch의 검사 오류를 재현했다. JSON용 `finite()`가 정상 `numpy.float64` loss도 거부하던 문제를 `np.isfinite()`로 수정하고 NumPy scalar 회귀 검사를 추가했다. 경고는 상세 내용과 함께 별도로 거부하며 실제 NaN/Infinity 검사도 유지한다. 모델/학습 예산은 그대로이고 Full 재학습은 수행하지 않는다.
- 수정 후 가짜 모델6경우와 verify793 pass·기존1 skip을 확인했다. 전체 ML은 기존 실행본7개 문제로 계속 보류다. 실패 run2 report는 생성되지 않았으므로 커널 재시작 후 현재 run2 경로로 사용자 재실행한다.
- 사용자 재실행 뒤 디스크 source가 이전 검사로 돌아온 것을 확인해 재적용했다. 외부 변경 후 열린 노트북을 디스크에서 다시 불러오고 커널을 재시작하도록 안내하며, 최신 사용자 출력/설정과 과거 traceback은 보존한다. source가 덮어써진 원인은 미확인이다.
- 사용자 기존 Full은 보드 정보의 예측 신호를 보였지만(game-macro Top-1 약1.68%→13.42%), 학습 중 Validation 곡선이 없어 과적합 시점을 확인할 수 없었다. [Notebook](../../scripts/ml/notebooks/human_placement_snapshot_baseline.ipynb)에 매 epoch 종료 후 같은 정의의 Train/Validation known-target NLL과 전체 Top-1·분모/OOV를 기록하고 pandas·Matplotlib으로 비교하도록 보완했다.
- 모델/Train-only scaler·어휘/30epoch/seed/원래 최종 판단은 유지한다. Validation은 관찰 전용이며 fit·조기 종료·모델 선택에 쓰지 않는다. L2 포함 trainingLoss와 비교용 NLL을 분리한다. 기존 run1 report·사용자 출력/설정을 보존하고 새 계측은 schema2/새 report 경로를 요구한다.
- 내부 계측/가짜 모델·표/그림 검증과 최종 verify793 pass·기존1 skip을 확인했다. ML Node35 pass·Python213/220(기존 사용자 실행본5 fail·2 error)로 전체 ML gate는 보류다. 기본 suite의 기존 JSONL 읽기1회 실패는 단독/전체 재실행 통과로 구분하며 실행 코드는 변경하지 않았다.
- 새 계측 Full은 실행하지 않는다. 다음은 커널 재시작 후3절 FULL_REPORT를 새 run2 경로로 바꿔 사용자가 실행/해석하는 단계다. 새 수집·구조 변경·runtime·commit은 범위에 없다. 아래 코드 준비 기록은 최초 구현 당시 이력이다.

### Human 배치 snapshot 기준선 코드 준비 (2026-11-03)

- [명세](../../ai-harness/ml-experiments/experiments/human-placement-snapshot-baseline.md)와 [Notebook](../../scripts/ml/notebooks/human_placement_snapshot_baseline.ipynb)을 작성했다. 입력은 boardBefore 점유200+pieceType7뿐이며 최종 activePiece 좌표/회전/셀·정답·oracle·행동열·승패는 입력에서 제외했다. piece_only/board_piece는 같은207→ReLU64→Train class2133 구조에서 보드 mask만 바꾼다.
- Full-only 코드이며 이번 요청은 코드 작성이므로 실제 Full fit은 미실행이다. 기본 모두 실행은 짧은 내부 검사뿐이다. 실제 snapshot 로딩/feature 변환·Train-only 어휘는 신경망 fit 금지 상태로 확인했다. Train6,417/Validation1,516구간, Validation known1364/OOV152를 확인했고 OOV는 전체 지표에서 실패로 남긴다.
- 내부 누수/alias/OOV분모/동점/어휘·출력 보호 검사 통과. verify793 pass·기존1 skip, ML Node35 pass·Python213/220(기존 실행본5 fail·2 error), 격리 Git 원본 Python220/220이다. 기존 입력/결과를 보존하고 전체 ML gate 보류를 유지한다.
- 다음은 사용자의3절 Full 실행/coverage·배치 예측 해석이다. 이 출력은 Train에서 관측한 class 목록이지 합법/도달 가능한 후보가 아니다. snapshot 관측 시점·실제40행 정책/조작 연결은 미검증이며 새 수집·replay·runtime·commit은 하지 않았다.

### Human 정보 분리 Full-only 결과 (2026-11-03)

- 사용자 요청으로 별도 Smoke 학습을 생략하고 [Notebook](../../scripts/ml/notebooks/human_goal_information_ablation.ipynb)에서 전체 Train149/Validation31게임의3조건을1회 비교했다. 기존 parser/feature/학습/평가를 재사용하고 새 Python·테스트·dependency는 추가하지 않았다. 짧은 correctness 검사와 필수 회귀는 유지했다.
- `prefix_only`→`piece_type_prefix`→`oracle_goal_prefix`의 accuracy는0.505657→0.518772→0.667455, NLL은1.105671→1.066450→0.796889다. 조각 종류를 아는 조건에서도 목표 셀의 추가 정보가 관측됐으며 NLL/F1은31게임 모두 개선했다. 상태는 `goal_cells_additional_signal_observed`다.
- Full 모델6개×30epoch, Smoke fit0. 기존 두 조건은 이전 Full과 지표 오차0으로 재현됐다. report SHA `fc5a1731…e790167`, executed SHA `c1d3ff8a…e50c663`, 실행 오류0·그림1개다. 기존25개 Notebook/입력/보고서는 byte 불변이다.
- verify793 pass·기존1 skip. 현재 ML Node35 pass·Python213/220(기존 실행본5 fail·2 error), 격리 Git 원본 Python220/220이며 전체 ML gate는 보류다. source Notebook은 출력 비움·기본 Full 비활성이다.
- 다음은 Human 배치 모델의 입력/정답 명세다. 최종 activePiece 좌표/회전/셀로 정답이 노출되는 것을 막고 기존 snapshot 시점 한계를 명시한다. oracle 제어 신호를 실제 배치 판단/자체 rollout 성공으로 승격하지 않는다. runtime·새 수집·추가 학습·commit은 하지 않았다.

### Human 목표 조건 prefix 신경망 implement-smoke (2026-11-02)

- 사용자 offline view Full은 180게임·7,959구간 구성으로 마감했다. 원본8,929 중970은 Hold 보류이고, first hard_drop만 있는73구간도 행동 label로 남겼다. 공통 목표 label Train6,417/Validation1,516구간과 파일 SHA·누수0을 확인했다.
- [명세](../../ai-harness/ml-experiments/experiments/human-goal-conditioned-prefix.md)와 [Notebook](../../scripts/ml/notebooks/human_goal_conditioned_prefix.ipynb)에 `prefix_only`/`oracle_goal_prefix`를 구현했다. 행동/시간 각각 101→ReLU64→softmax의 독립 MLP를 쓰고 목표15차원 mask만 바꾼다. 모델·30epoch·seed·시간 support·평가 규칙을 실제 fit 전 고정했다.
- 가상3epoch headless2회 byte일치(SHA `ef7c98e5…d4158a9`)·오류0·그림1개씩. 실제 데이터 로딩/101-feature 변환은 fit 금지로 검사했으며 Full 신경망 fit은 아직 하지 않았다. 기본 모두 실행은 가상 Smoke뿐이고4절 Full은 새 report 경로와 명시적 실행이 필요하다.
- verify793 pass·기존1 skip, 현재 ML Node35 pass·Python213/220(기존 실행본5 fail·2 error)이다. 기존 출력·데이터·runtime은 보존하고 전체 ML gate 보류를 숨기지 않는다. 다음은 사용자 Full 결과 해석이며 배치 fit·Hold·새 수집·runtime·commit은 자동 시작하지 않는다.

### Human 오프라인 view Notebook·가상 Smoke (2026-11-02)

- [Notebook](../../scripts/ml/notebooks/human_placement_action_offline_views.ipynb) 하나에 placement/control/oracleCondition/eligibility를 분리했다. 기존 parser·품질·물리 class·pair 정의를 재사용하며 새 Python/테스트 파일·의존성·게임 규칙은 추가하지 않았다.
- 기본 모두 실행은 가상 자료만 처리한다. 4절은 사용자 작은 Train 세 줄의 메모리 구성, 5절은 별도 승인된 Full용 새 immutable Train/Validation/rejected/manifest 출력이다. 둘 다 기본 비활성이고 실제 생성·fit·Test 파싱·runtime 변경은 실행하지 않았다.
- 가상 headless 2회 bytes 일치(SHA `89ed8d1b…1009877`), 오류 0·그림 1개씩이다. BOS 첫 시간 null·실제 0ms·gap reset·부분 적격·Hold 보류·중복/충돌·Test 파싱 방지·manifest 마지막 독점 게시를 내부 검사했다.
- 필수 verify 793 pass·기존 1 skip. 현재 ML Node 35 pass·Python 213/220(사용자 실행본의 기존 5 fail·2 error)이며 보존한 Git HEAD 원본 Python 220/220과 구분한다. 따라서 전체 ML gate는 보류다. 다음은 작은 Train 실행/해석이며 Full 실제 규모·모델 학습 준비를 아직 검증하지 않았다.

### Human 기존 로그 사용 범위·오프라인 view 구성 명세 (2026-11-02)

- 사용자 상태/규칙 표본 실행을 해석했다. 구조·두 snapshot 경계·입력 순서의 내부 일관성과 action별 상태/과거 build 근거의 한계를 구분했다. 새 실험을 재실행하거나 이를 전량 학습/실제 replay 근거로 승격하지 않았다.
- [offline-use-v1](../../docs/ai-ml/contracts/human-placement-action-link.md#9-기존-로그의-학습-사용-범위--offline-use-v1)에 배치 snapshot 탐색·prefix 기반 행동 시도/간격·oracle 목표 조건·BOS 첫 행동·Hold 보류 기준을 확정했다. 배치와 조작 모두 Human 정답으로 학습한다는 목표를 유지한다.
- 다음은 [view 구성 명세](../../ai-harness/ml-experiments/experiments/human-placement-action-offline-views.md)의 Notebook·가상 Smoke·작은 Train view다. Train/Validation만 구성 후보이며 기존 Test·원본·timing dataset·품질/split은 보존한다. 과제별 eligibility와 추론/상태 미검증을 함께 기록한다.
- 첫 조작 학습 비교는 동일 모델/표본에서 목표 조건 유무를 비교하는 질문으로 한정하고 구체 모델/예산은 fit 전 별도 명세로 고정한다. 별도 Human 배치 학습·예측 목표 실행과 A/B 전체 구조 목표는 남는다.
- 문서만 변경했으며 새 코드·데이터 생성·fit·replay·runtime·stage/commit은 하지 않았다. 문서 링크/공백을 검증하고 전체 실행 suite는 반복하지 않는다.

### Human 상태·규칙 근거 점검 코드·가상 Smoke (2026-11-02)

- [Notebook](../../scripts/ml/notebooks/human_placement_context_evidence.ipynb) 하나에 marker·입력 시간/상태 필드·같은 actor의 연속 배치 보드 차이·저장 상대 셀 비교를 구현했다. 이전 정의를 재사용하고 새 Python/게임 규칙·replay·패키지는 추가하지 않았다.
- 기본 모두 실행은 가상 예제만 처리한다. 실제 새 표본 감사는 4절의 `RUN_CONTEXT_SAMPLE=True`로 별도 실행하며 Full·실제 replay는 차단한다. 사후 보드/배치는 진단 전용이며 예측 feature로 사용하지 않는다.
- 가상 headless 2회 report bytes 일치(SHA `0e9f71b3…0203a3f`), 오류 0·그래프 1개씩이다. 필수 verify 793 pass·기존 1 skip, 현재 ML은 기존 실행본 때문에 Node 35 pass·Python 213/220이다. 격리된 기존 원본 Python 220/220과 구분한다.
- 실제 새 감사·전체 cohort·학습·dataset·runtime·commit은 하지 않았다. 다음은 [명세](../../ai-harness/ml-experiments/experiments/human-placement-context-evidence.md)의 사용자 작은 표본 실행과 결과 해석이다.

### Human 배치·조작 연결 Notebook·작은 Train 점검 (2026-10-29)

- [Notebook](../../scripts/ml/notebooks/human_placement_action_link_readiness.ipynb) 하나에 기존 parser/정규화·품질·pair 검증을 재사용하고 가상 Smoke·명시적 작은 Train 표본·Full 차단을 분리했다. 별도 Python/테스트·패키지를 추가하지 않았다.
- Train 원본 3개/1게임·조작 pair 28개가 연결됐고 격리 0이다. 구조 연결 외에는 observation unverified·reachability not_checked·geometry stored_cells_shape_only·actionState sequence_only로 남긴다. 학습 준비 완료나 자체 실행 성공으로 해석하지 않는다.
- 가상 headless 2회 bytes 일치·오류 0·그래프 2개씩, 실제 sample headless 오류 0·총 그래프 4개다. 최신 실제 report SHA는 `14a8c4c6…b342962`이며 [명세](../../ai-harness/ml-experiments/experiments/human-placement-action-link-readiness.md)에 범위/보관 경로를 기록했다.
- 필수 verify 793 pass·기존 1 skip. 현재 ML은 Node 35 pass·Python 213/220(기존 사용자 실행 Notebook 형식/Full 설정의 5 fail·2 error)이며 격리된 Git HEAD 원본 Python은 220/220이다. 사용자 파일은 보존하고 새 Notebook은 별도 내부/가상/실제 표본으로 검사했다.
- 모델 fit·전체 cohort/replay·dataset 출판·Validation/Test 파일 open·runtime·commit은 수행하지 않았다. 다음은 작은 표본 coverage 해석과 과거 관측 시점/규칙 근거 확인 범위 선택이다.

### Human joint Full 해석·배치/조작 연결 계약 (2026-10-29)

- 사용자 joint Full의 입력 SHA·game별 재집계를 확인했다. Global→previous action의 game-macro NLL 1.418558→1.232912, F1 0.081364→0.237967, 시간 CRPS 54.269946→53.028209ms이며 `conditional_signal_observed`다. 전체 controller로 채택하지 않았다.
- 정제된 Validation 1,513구간 중 1,511구간에 마지막 hard_drop 정답이 있지만 argmax 예측은 0이다. 데이터 부족보다 중간/최종 이동을 구분할 상태·목표 입력이 없는 부분 기준선의 한계다. Full report/사용자 실행 Notebook은 보존했다.
- [연결 계약](../../docs/ai-ml/contracts/human-placement-action-link.md)에 기존 raw의 보드·selectedPlacement·입력 prefix 연결과 누수/시점·ruleset·Hold 경계를 정했다. Train sourceLine 3개의 정규화 identity·행동/시간만 대조했으며 전체 정합/도달 가능성은 미검증이다.
- 다음은 연결 확인 Notebook의 가상 smoke·작은 Train 점검 준비다. 새 로그 수집·dataset 생성·학습·runtime 변경·stage/commit은 하지 않았다. 이번 변경은 문서만이며 링크·fence·diff를 검사하고 전체 실행 suite는 반복하지 않는다.

### Human 행동·간격 공동 기준선 implement-smoke (2026-10-29)

- [Notebook](../../scripts/ml/notebooks/human_action_timing_joint_baseline.ipynb) 하나에 설명·작은 예제·내부 assert·가상 Smoke·기본 비활성 Full·pandas/Matplotlib 결과를 구현했다. 기존 정의만 재사용하며 별도 Python 구현/테스트·패키지는 추가하지 않았다.
- 가상 Train 3게임/9 pair·Validation 2게임/6 pair의 headless 두 report가 byte-identical(SHA `3096f863…994a9fc`)이고 오류 0·그래프 2개다. 실제 Human Train/Validation·Test·raw는 읽거나 fit하지 않았다.
- 필수 verify 793 pass·기존 1 skip·0 fail. 현재 `verify:ml`은 기존 실행 Notebook의 output/Full 설정으로 Node 35 pass·Python 213/220, 5 fail/2 error다. 사용자 실행본은 보존하고 Git HEAD 원본 Notebook의 격리 cwd에서 Python 220/220을 확인했다. 새 joint 검사는 내부/가상/headless 경로로 별도 통과했다.
- 다음은 [명세](../../ai-harness/ml-experiments/experiments/human-action-timing-joint-baseline.md)의 사용자 Full 실행·결과 해석이다. 현재 전체 ML gate 미통과와 구분하며 배치 학습·Hold·runtime·stage/commit은 시작하지 않았다.

### Human 모방 대상·공동 기준선 우선순위 확정 (2026-10-29)

- 사용자 선택은 **여러 Human의 전반적인 플레이 성향 모방 + Human joint 기준선부터 진행**이다. 특정 개인 복제는 이번 목표가 아니다. 기존 품질 정책·승패 무관 Human 선정·split은 유지한다.
- [AI 계획](../../docs/ai-ml/strategy/ai-plan.md)의 순서를 공동 행동/시간 기준선 구현·결과 검토 → 기존 raw 배치/조작 view 정합 → Human 배치 학습과 전체 A/B 비교 → 자체 실행·opt-in 검증으로 정리했다. joint를 먼저 하되 배치 선택까지 학습하는 전체 목표는 축소하지 않는다.
- [joint 명세](../../ai-harness/ml-experiments/experiments/human-action-timing-joint-baseline.md)의 계산·입력·지표는 유지하고 부분 기준선 역할을 명시했다. 다음 별도 요청은 Notebook 하나·내부 assert·가상 smoke이며 이번에는 문서만 반영했다. Full·새 데이터·runtime·stage/commit은 수행하지 않았다.

### Human AI 목표: 배치 선택부터 조작·리듬까지 모방 (2026-10-28)

- 새 Human AI는 기존 로그의 **보드·조각 상태 → selectedPlacement**로 사람의 배치 선택을 학습하고, inputSequence·간격으로 조작 순서와 리듬도 학습한다. 배치 목표를 휴리스틱 점수로 대신 정하거나 리듬 변경만으로 완료 처리하지 않는다.
- 모듈형은 학습한 배치 정책 → 예측 목표 조건부 조작/리듬 모델, 통합형은 정합한 보드/이력에서 배치·행동·시간을 출력하는 후보로 비교한다. 기존 core는 합법성·도달 가능성·실행 제약을 담당하며 Human 선호 배치의 정답을 만들지 않는다.
- selectedPlacement는 배치 정답 전용이고 미래 boardAfter/실제 공격 결과·승패는 입력에 넣지 않는다. 기존 보드의 기록 시점과 Hold 경계는 검증하되 신규 수집 없이 기존 자료로 진행한다. 현재 행동·간격 공동 기준선은 부분 과제이며 배치 모방을 대체하지 않는다. 운영 기본 AI의 현황/과거 기록과 새 학습 목표는 구분한다.

### 기존 pair의 다음 행동·간격 공동 기준선 명세 (2026-10-28)

- [첫 명세](../../ai-harness/ml-experiments/experiments/human-action-timing-joint-baseline.md)를 작성했다. 기존 Train/Validation만으로 Global joint와 previous-action joint를 비교하며 바뀌는 조건 변수는 직전 action 하나다. 새 수집·dataset 재생성 없이 기존 진단 action 열을 label로만 사용한다. 이는 조작/시간 부분의 기준선으로 전체 목표에는 별도의 Human 배치 선택 학습·평가도 필요하다.
- Primary는 game-macro next-action NLL, 시간 guardrail은 미래 action을 알려주지 않은 marginal CRPS다. F1·cell/fallback·희소 행동·oracle 조건 시간 점수를 분리한다. Count/Laplace alpha=1·경험 CDF·기술 gate/탐색 판정과 Notebook Smoke/Full을 고정했다.
- 현재 문서만 준비했다. 다음 별도 요청은 Notebook 하나·내부 assert·가상 smoke의 implement-smoke이며 실제 Full·Hold raw 확장·신경망·runtime·commit은 자동 시작하지 않는다. 사용자 실행본과 기존 데이터는 보존한다.

### 신규 수집 문서 삭제·기존 로그 활용 조사 (2026-10-28)

- 신규 수집 전용 계약·구현 실행 기록 두 문서와 PLAN/AI 계획/change-log의 상세 수집 제안을 삭제했다. 기존 로그 감사·품질 정책·실험 결과는 유지하고 [조사 보고 6절](../../docs/ai-ml/experiments/human-action-observation-link-audit.md#6-기존-로그만으로-완성할-경로-조사-2026-10-28)에 기존 자료만으로 가능한 경로를 정리했다.
- 고정 timing v1의 Train 41,151/Validation 10,180 pair에 다음 행동 label도 있음을 열·개수·manifest SHA로 재확인했다. 재수집 없이 행동+간격 공동 예측을 설계할 수 있다. Hold 1,138구간은 이 dataset에서 빠져 있으므로 기존 raw의 승인 게임만 대상으로 별도 view가 필요하다. 새 정제/학습을 실행한 것은 아니다.
- 전체 계획은 기존 raw의 보드·selectedPlacement 기반 배치 모방과 입력열/간격 기반 조작 모방 → 예측한 배치 목표로 A/B 결합 비교 → 기존 core 합성 실행 → opt-in 체험이다. 현재 공동 기준선은 조작/시간의 부분 과제다. 관측하지 못한 action별 상태/공격/첫 대기·성공 label과 새 독립 일반화는 주장하지 않으며, 배치 선택까지 학습한다는 목표는 유지한다.
- 이번은 문서·읽기 전용 조사다. Runtime/수집/DB·Notebook·테스트·데이터 변경, 모델 fit/평가·stage/commit은 수행하지 않았다. 문서 링크·fence·diff를 검사하며 전체 ML/Node 검증은 반복하지 않는다.

### 블록 장식은 메인 화면에만 표시 (2026-10-28)

- 사용자의 요청에 따라 테트리스 블록 장식을 메인 화면에서만 표시한다. 싱글·로비·멀티 페이지는 격자와 그라데이션 배경만 유지한다. 상세는 [디자인 기록](../../docs/design/buffer-layout-plan.md#11-블록-장식-메인-화면-전용-2026-10-28)을 따른다.
- 이번 변경은 CSS와 문서 수정이다. 실행 검증은 수행하지 않았다.

### 모든 페이지 블록 장식 위치 통일 (2026-10-28)

- 홈·싱글·로비·멀티의 블록 장식을 각 콘텐츠 영역에 연결해 함께 스크롤하도록 수정했다. 모바일에서는 콘텐츠 아래에 표시한다. 상세는 [디자인 기록](../../docs/design/buffer-layout-plan.md#10-모든-페이지-장식-위치-통일-2026-10-28)을 따른다.
- 필수 verify **793 pass·1 skip·0 fail**, 관련 Chromium **9/9**와 CSP 개별 검사 **1/1** 통과. 이전 CSP 경고는 현재 작업 트리의 개별 검사에서 재현되지 않았다. 전체 브라우저 검사와 실기기는 이번에 확인하지 않았다.

### 홈 테트리미노 장식 위치 복원 (2026-10-28)

- 공용 배경으로 옮기면서 화면 하단에 고정된 홈 장식을 기존처럼 모드 선택 영역 기준 위치로 복원했다. 모바일의 공용 장식과 게임·로비 배경은 유지한다. 상세는 [디자인 기록](../../docs/design/buffer-layout-plan.md#9-홈-장식-위치-복원-2026-10-28)을 따른다.
- 필수 verify **793 pass·1 skip·0 fail**, 홈 위치·반응형·페이지 진입 Chromium **4/4** 통과. 이전 전체 브라우저 CSP 경고는 별도로 남아 있다.

### 게임·로비 사용자 후속 조정 (2026-10-28)

- [후속 수정 기록](../../docs/design/buffer-layout-plan.md#8-사용자-후속-수정-2026-10-28)에 따라 싱글 NEXT/HOLD 배치·HOLD 아래 조작법·가로 메뉴를 조정했다. 홈 격자·그라데이션·기존 테트리미노 SVG는 네 페이지 공통 배경으로 옮겼다.
- 로비 폭을 줄이고 PVP 직접 생성·AI 옵션 펼침, 내 채팅 오른쪽 정렬을 적용했다. Quick Match 표기는 제거했다. 기존 room/chat 권한·게임 규칙과 색상은 보존한다.
- Node 필수 verify **813 pass·1 skip·0 fail**. 전체 Chromium 최초 61 pass·2 fail 중 재연결은 단독 재실행에 통과했고, 다른 작업의 Zod 동적 코드 탐지에 따른 싱글 CSP 경고 1건은 남았다. CSS를 모두 비워도 재현해 공통 배경과 분리했다. 실기기·운영 배포는 미실행이다.

### 신규 Human trace 수집 취소·기존 로그 활용으로 복귀 (2026-10-28)

- 사용자 계획과 다른 신규 수집을 취소하고 관련 runtime/schema·session·Vite/page·서버 extension·전용 검사/fixture·준비 Notebook을 제거했다. 기존 로그·dataset·실험 결과와 동시 UI 작업은 보존했다. 후속 사용자 요청으로 신규 수집 문서와 상세 계획도 삭제했다.
- 모든 로그를 새로 모으지 않는다. [AI 계획](../../docs/ai-ml/strategy/ai-plan.md)은 기존 보드·사람 selectedPlacement와 행동열·리듬·Hold 시도를 사용한다. 미기록 action별 상태·첫 대기·공격 의도를 추정해 정답으로 만들지 않으며, 데이터 제한을 이유로 배치 모방을 규칙 기반 배치로 대체하지 않는다.
- 커밋 준비에서 Git 저장 source만 output/count를 비우고 B2/B3 Full 기본값을 복원한 격리 복사본의 ML Node 35/35·Python 220/220을 통과했다. 작업 폴더의 사용자 실행 Notebook은 byte 그대로라 출력/Full 설정 차이가 미커밋으로 남는다. 필수 verify는 793 pass·기존 1 skip·0 fail이다.
- 실제 Human 신규 수집·운영 DB 변경·dataset 생성·학습·배포는 실행하지 않았다. 취소된 설계는 현재 실행 지시가 아니며 다음 실험을 자동 시작하지 않는다.

### 시안 기준 게임·로비 배치 재수정 (2026-10-28)

- 사용자가 최초 결과와 예시 이미지의 차이를 지적해 [시안 비교·재수정 기록](../../docs/design/buffer-layout-plan.md#7-시안과-비교한-재수정-2026-10-28)을 추가했다. 싱글의 제목·점수·HOLD/NEXT·하단 조작법, 멀티의 두 보드·안쪽 대기 meter, 로비의 상단 프로필·실제 참여자·말풍선 채팅을 시안에 맞췄다.
- 기존 40행·NEXT 4개·색상·room/chat 계약을 유지하고 성과 표시를 보드 위로 옮겨 meter 겹침을 피했다. 필수 verify 812 pass·1 skip, Chromium 최초 31 pass·1 fail 후 사운드 lifecycle·로비 3/3 및 모바일 정렬·멀티 2/2를 재검증했다. 다크·모바일·CSS 확대는 로컬 확인했고 실기기·운영 배포는 미실행이다.

### 게임·멀티 로비 배치 개선 구현 (2026-10-28)

- [배치 계획](../../docs/design/buffer-layout-plan.md#6-구현-결과-2026-10-28)에 따라 보드의 높이 제한·가시 영역 정렬과 로비의 방 조작 우선 순서를 적용했다. 기존 색상·40행 규칙·NEXT 4개·방 상태/채팅을 유지하고 싱글 조작법을 키보드로 접고 펼칠 수 있게 했다.
- 필수 verify는 Node 797 pass·1 skip·0 fail이다. 관련 Chromium 최초 25 pass·높이 1 fail을 수정했고 실패 항목과 낮은 화면의 성과 비겹침 검사 2/2가 재통과했다. 다크 테마·1100px 전환·390px·CSS 확대를 로컬 확인했다. 기존 사용자 변경은 보존했으며 실기기와 운영 배포는 미실행이다.

### Human 관측 연결 1단계 감사 완료 (2026-10-27)

- [감사 결과](../../docs/ai-ml/experiments/human-action-observation-link-audit.md)는 기존 자료의 부분 재사용과 상태 미확인을 구분했다. 후속 6절에서 기존 로그 전용 경로를 조사했다. 기존 readiness 결과·runtime/session/projector·legacy 일반/Hold 표본·local v3 tail만 대조했으며 전체 replay·Test 평가·운영 DB 접근은 하지 않았다.
- 기록된 시도 순서/간격은 재사용 가능하다. 그러나 입력 전후 조각·성공 callback은 저장되지 않고, lock 직전 board/queue/Hold와 갱신 가능한 activePiece anchor로 모든 입력 직전 상황을 대체할 수 없다. Spawn/ready 시각·공격 관측 시각·Hold availability/outcome은 보완이 필요하다.
- 연속 legacy placement의 이전 boardAfter와 다음 boardBefore가 51 cell 다르고 garbage가 9→36개인 사례를 확인했다. 원인/도착 시각은 확정하지 않았다. Human incomingGarbageLines=0은 현재 코드의 결과 placeholder여서 공격 없음 label로 쓰지 않는다.
- 당시 제안한 신규 수집은 후속 사용자 요청으로 철회하고 상세 문서를 삭제했다. 현재는 위 기존 로그 활용 계획을 따른다. 기존 raw/timing 자료·정책·사용자 출력은 유지한다.
- 읽기 전용 pandas/Matplotlib 예제의 15개 입력/시각 원점/Hold assert와 표·그래프 생성을 통과했다. 변경 문서 9개 링크 293개·앵커 24개·fence/공백을 검사했다. 문서 작업이므로 전체 테스트는 반복하지 않았고 기존 ML gate 보류는 유지한다.

### 상황 조건부 Human AI 구조·로드맵 개정 (2026-10-27)

- 사용자 요청으로 [AI 계획](../../docs/ai-ml/strategy/ai-plan.md)을 **상황 관측 → 행동과 대기 예측 → 중단 가능한 실행 → 재관측** 구조로 개정했다. 목적은 Human 배치·조작·리듬·Hold 모방이며 강한 AI/개인 복제를 보장하지 않는다.
- [B3 사용자 Full 결과](../../ai-harness/ml-experiments/experiments/human-timing-history-baseline.md#사용자-full-결과와-계획-판단--2026-10-27)를 기록했다. Validation 31게임/10,180 pair에서 B2/B3 game-macro CRPS 53.028/49.743ms, 26게임 개선/5악화다. Report SHA `601a55ac…5d6fd12`를 확인했다. B0~B3는 상태를 보지 않는 timing 기준선으로 보존하며 production/최종 구조로 채택하지 않는다.
- 다음은 기존 로그의 행동 직전 상태·첫 행동 대기·공격·Hold 연결 가능성을 확인하는 한 작업이다. 이후 새 dataset → 상황 정보 ablation → A 모듈형/B 통합 신경망형 → 자체 실행·체감·독립 평가 → 실험적 사이트 적용 순서다. 현재 timing dataset·기존 Test·품질 정책은 바꾸지 않는다.
- 개정은 문서만이다. Notebook/테스트/데이터/runtime·수집·학습·full·stage/commit을 변경하거나 실행하지 않았다. 기존 사용자 실행 output/full 설정 및 ML 전체 gate 보류는 보존한다. 문서 링크·fence·diff 검사를 적용하고 전체 실행 검증은 반복하지 않는다.

### B2 Test 마감·과거 간격 조건 실험 준비 (2026-10-27)

- 고정 B2의 사용자 full Test를 검토했다. 33게임/9,859 pair·fit 0·입력 checksum/집계 정합, game-macro CRPS 51.87ms(지정 게임 제외 50.58/단독 93.22)를 확인했다. B2를 비교 기준으로 유지하며 production 승격은 없다.
- [새 명세](../../ai-harness/ml-experiments/experiments/human-timing-history-baseline.md)·[Notebook](../../scripts/ml/notebooks/human_timing_history_baseline.ipynb)·[테스트](../../scripts/ml/tests/test_human_timing_history_baseline_notebook.py)는 B2(action)와 B3(action+이미 관측한 직전 간격 구간)를 비교한다. 같은 원본 구간·인접 index만 연결하고 이력 없음/미학습 cell은 B2 fallback한다. 기존 Test는 새 후보의 평가에 사용하지 않는다.
- 새 검사 16개 통과, 실제 작은 Train 5게임/Validation 3게임 smoke 두 report byte-identical(SHA `b5176a80…d5fea4e`), Test/raw open guard와 가상 headless 오류 0·표/그래프·full skipped를 확인했다. 기존 source 출력은 보존했다.
- 필수 verify 793 pass·기존 1 skip·0 fail. ML Node 35/35·Python 215/220로 전체 미통과다. 기존 source 형식 실패 4개·사용자 B2 full 설정의 기존 report 보호 오류 1개를 구분한다. 새 full·Test 재평가·runtime·stage/commit은 하지 않았다.

### B2 테스트 직접 실행 import 보완 (2026-10-27)

- 테스트 파일 직접 실행 시 저장소 루트가 import 검색 경로에 없어 발생한 `ModuleNotFoundError: No module named 'scripts'`를 보완했다. 직접 실행일 때만 파일 위치 기준 루트를 추가하며 Notebook·실험 계산은 바꾸지 않았다.
- 직접 실행과 `python -m unittest` 모두 import를 통과하고 16/17 검사에 성공했다. 남은 1개는 사용자가 실행한 B2 source Notebook의 execution count/output 형식 검사이며 출력은 보존했다. 실제 Test 평가·재학습·stage/commit은 실행하지 않았다.
- 필수 `bash scripts/verify.sh`는 793 pass·기존 1 skip·0 fail, `git diff --check`도 통과했다. ML 전체 suite는 반복하지 않았다.

### 고정 B2 Test 코드·가상 smoke 확인 (2026-10-26)

- [Notebook](../../scripts/ml/notebooks/human_timing_b2_test_evaluation.ipynb)·[테스트](../../scripts/ml/tests/test_human_timing_b2_test_evaluation_notebook.py)를 작성했다. 기존 정의 셀의 CRPS·분포·검증·게시를 재사용하고 B2만 score하며, 가상 smoke와 실제 full 섹션을 분리했다. 기본 모두 실행은 실제 Test를 열지 않는다.
- 새 테스트 17개, 가상 3게임/6 pair의 세 scope·fit 0·동일 bundle·실제 데이터 open 금지 guard·headless error 0·그래프 2개와 반복 report bytes 일치를 확인했다. SHA `588c8449…ba3c6d`다. 실제 Test는 읽거나 평가하지 않았다.
- 필수 verify 793 pass·기존 1 skip·0 fail. ML은 Node 35/35·Python 201/204로 기존 사용자 실행 Notebook 세 개의 output/count 검사 실패가 남아 **전체 미통과**다. 실행 결과를 보존했고 새 source는 비어 있다. 다음은 해당 형식 gate 처리와 별도 사용자 full 실행이며, 재학습·runtime·stage/commit은 하지 않았다.

### Full Validation 검토·고정 B2 Test 평가 준비 (2026-10-26)

- 사용자 full baseline 두 report는 byte-identical(SHA `3c631c00…41ba902`)이며 Train 149/Validation 31게임의 입력 checksum·bundle hash·cohort·집계와 실행 오류 0을 확인했다. B2의 game-macro CRPS 53.028ms는 B1 54.270ms보다 약 2.29% 낮고 28게임 개선/3게임 악화다.
- [후속 명세](../../ai-harness/ml-experiments/experiments/human-timing-b2-test-evaluation.md)에 B2 후보와 원본 bundle SHA `4bda9fb6…197eddf`를 고정했다. 다음은 새 Notebook·테스트와 가상 smoke 준비이며 실제 Test 전체 33게임/지정 게임 제외/단독은 별도 사용자 full에서만 평가한다. Fit은 0, 신경망·runtime·production 채택은 없다.
- 이번에는 문서만 변경했다. Test 파일 열기·Notebook 구현·추가 평가·source 출력 정리·stage/commit은 하지 않았다. 기존 ML source 형식 검사 보류는 별도로 남는다.

### 향후 Notebook smoke/full 섹션 분리 (2026-10-26)

- 사용자 요청으로 공통 ML 계약·workflow·검증·명세 template에 smoke/full 설정·실행·결과 섹션 분리를 기록했다. 계산 함수는 공유하고 full은 기본 비활성화하며 Notebook 내 실행 안내를 기본으로 한다. 현재 Notebook에는 소급 적용하지 않았고 실험·학습·commit은 실행하지 않았다.

### Human timing baseline 구현·smoke, ML 전체 gate 보류 (2026-10-26)

- [Notebook](../../scripts/ml/notebooks/human_timing_baseline.ipynb)·[테스트](../../scripts/ml/tests/test_human_timing_baseline_notebook.py)를 추가했다. 기존 readiness 정의 셀에서 경로/JSON/SHA/게시 함수를 재사용하고 raw 재추출이나 Python 실험 구현 복제 없이 세 분포 baseline·CRPS·pandas/Matplotlib을 구현했다.
- 새 테스트 18개 통과, 실제 Train 5게임/1,223 pair·Validation 3게임/1,167 pair smoke 두 결과 bytes/SHA 일치. Headless error 0·그래프 2개, Test open guard 통과다. 전체 Train fit·full Validation·Test는 실행하지 않았다.
- 필수 verify는 793 pass·기존 1 skip·0 fail이다. `verify:ml`은 Node 35/35, Python 185/187로 **전체 미통과**다. 기존 dataset/0ms 진단 Notebook의 사용자 output/count 형식 실패 2개를 보존했다. [명세의 마감·실행 방법](../../ai-harness/ml-experiments/experiments/human-timing-baseline.md)을 따르며 source 정리 승인과 gate 해결 전 full 인계 완료로 선언하지 않는다. Stage/commit·runtime 변경은 없다.

### Human AI 전체 구조 두 버전 비교 계획 (2026-10-26)

- [AI 구조 비교 계획](../../docs/archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md#전체-ai-구조-비교-두-후보-검토)에 모듈 조합형 A와 다음 행동·대기시간 공동 예측 신경망형 B를 모두 실험할 후보로 명시했다. 공통 데이터/관측/실행 조건과 offline·자체 실행·체감 평가를 정하고 최종 구조는 미채택으로 유지한다.
- 현재 timing-only 자료로 전체 구조를 학습할 수 있다고 가정하지 않는다. 상태/action/hold 연결 검증과 별도 비교 명세가 선행돼야 한다. 다음 timing baseline 범위는 유지하며 이번에는 문서만 변경했다. 구현·학습·수집·runtime 통합·stage/commit은 하지 않았다.

### 다음 timing baseline 실행 계획 (2026-10-26)

- [AI 계획의 실행 순서](../../docs/archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md#다음-작업-실행-계획-timing-baseline)를 구체화했다. 다음 한 작업은 기존 고정 dataset을 읽는 Notebook·테스트 두 파일 구현과 작은 smoke다. 이후 사용자 full Validation → 결과 해석·후보 SHA 고정 → 별도 승인 후 같은 모델의 Test 전체/제외/단독 평가로 나눈다.
- 구현 성공과 B2 성능 개선을 구분한다. 성능 차이가 없다는 결과도 정상 마감하며 Test 선택·재학습·dataset 재생성·조작/hold/runtime 통합은 섞지 않는다. 기존 두 Notebook의 사용자 output을 보존하고 ML 전체 gate 문제를 새 구현 결과와 구분한다.
- 이번에는 계획·현재 상태·이력 문서만 변경했다. 구현·학습·smoke/full·stage/commit은 수행하지 않았다.

### 날짜·항목별 로컬 Git checkpoint (2026-10-26)

- 사용자 요청으로 10/24 게임 품질 감사·시각화와 timing dataset, 10/25 proxy·서버 집계·client 기록/HUD·로그 burst·문서, 10/26 0ms 진단/재현·baseline 명세를 분리 커밋했다. 실제 작업일은 commit body의 `Work-Date`에 남기고 commit 시각은 소급하지 않았다. [커밋 목차](../../change-log.md#2026-10-26--날짜항목별-로컬-checkpoint)를 따른다.
- 필수 verify는 **793 pass·기존 1 skip·0 fail**, Node ML은 **35/35**, 사용자 출력만 비운 임시 source snapshot의 Python 전체 검사는 **169/169**다. 첫 sandbox 실행의 localhost EPERM은 같은 명령의 권한 허용 재실행으로 해소했다. 학습/full 실험·브라우저/DB·운영 검증은 반복하지 않았다.
- Git에는 output-free source Notebook을 저장하고 실행된 두 작업 파일은 byte 그대로 남겼다. 따라서 해당 두 파일의 output/count 차이는 미커밋으로 남는다. 원본·dataset·model·report는 포함하지 않았으며 push·merge·배포는 하지 않았다.

### Human timing baseline 비교 명세 준비 (2026-10-26)

- [다음 실험 명세](../../ai-harness/ml-experiments/experiments/human-timing-baseline.md)를 작성했다. 기존 v1 213게임·61,190 pair·split을 유지하고 고정 평균/전체 경험 분포/이전 action별 경험 분포를 Train-only로 비교하도록 정했다. Primary는 Validation game-macro CRPS다.
- 0ms 집중 게임은 유지한다. Validation으로 후보를 고정한 뒤 같은 모델을 Test 전체/해당 게임 제외/단독 범위에서 평가한다. 제외 결과는 민감도 분석이며 Test 기반 모델 선택·재학습·dataset 재생성이 아니다.
- 이번에는 문서만 준비했다. 다음 gate는 Notebook implement-smoke이며 fit·평가·runtime 통합·stage/commit은 수행하지 않았다.

### 0ms 마지막 재현 종료·AI dataset 준비 복귀 (2026-10-26)

- 사용자 승인으로 [runtime 재현 test 4개](../../test/testInputTimingBatching.js)를 실행했다. 입력은 enqueue가 아닌 소비 시각에 기록되며 같은 tick의 4개는 0ms pair 3개, 분리 tick은 80ms 간격을 만들었다. 정상 listener의 keydown 한 번은 입력 한 개만 등록했다. Runtime 수정·브라우저·운영 로그 재현은 하지 않았다.
- 과거 게임의 입력 발생 원천은 미확인이다. 사용자 stop condition에 따라 원인 조사를 종료하고 dataset 준비로 복귀한다. [마감 기록](../../ai-harness/runs/human-timing-zero-ms-reproduction-2026-10-26.md)을 따른다.
- 기존 full v1 213게임·9,283구간·61,190 pair의 SHA/bytes/count·unique sampleId·인접 pair·유한 비음수 label·game 누수 0과 raw 불변을 확인했다. Manifest SHA `c203a1db…712fc88`을 유지하고 0ms·의심 game·split을 자동 수정하지 않는다.
- 다음은 고정 snapshot에서 train-only timing baseline 명세 준비다. 새 학습·dataset 재생성·runtime 통합·추가 수집은 시작하지 않았다. 사용자 Notebook output·기타 dirty 변경도 보존했다.
- 재현 4/4, 필수 verify 793 pass·기존 1 skip·0 fail, 변경 문서 상대 링크 129개·fence·diff 검사가 통과했다. Python 코드/Notebook 변경이 없어 verify:ml·감사/학습은 반복하지 않았다.

### Human timing 0ms 진단 코드 작성·미실행 (2026-10-26)

- 사용자 full 생성 결과는 213게임·9,283구간·61,190 pair이며, test의 0ms가 특정 게임에 집중된 점을 확인했다. 모델 학습은 아직 하지 않았다.
- 사용자가 진단 코드만 작성하고 실행하지 말라고 요청했다. [Notebook](../../scripts/ml/notebooks/human_timing_zero_ms_diagnostic.ipynb)·[synthetic 테스트](../../scripts/ml/tests/test_human_timing_zero_ms_diagnostic_notebook.py)·[명세/수동 실행법](../../ai-harness/ml-experiments/experiments/human-timing-zero-ms-diagnostic.md)을 작성했다. 상태는 `prepared_unexecuted`다.
- 원본의 전체 Human 입력과 이미 채택한 dataset pair를 구분하고 순서·tick·상대 시각·0ms 연속·Train 비교군을 pandas/Matplotlib으로 표시하도록 했다. 원인 확정·정책 변경·test 삭제/재분할·재추출은 하지 않는다.
- 진단·예제·단위 테스트·smoke/full·verify suite는 사용자 지시에 따라 실행하지 않았다. 실행 검증 통과나 원인 확인 완료로 보고하지 않는다. 다음 gate는 사용자의 실행 결과 검토다.

### 저장소 audit A01~A09 로컬 적용 (2026-10-25)

- [감사 계획의 실행 결과](../../docs/maintenance/repository-audit-patch-plan.md#6-로컬-실행-결과-2026-10-25)에 따라 proxy별 세션 제한·새 경기 combo/B2B·자연 고정 count를 수정했다. placement 한도는 60건/10초이며 전송·저장·기록 상한 오류를 표시한다. receipt 1회 사용과 single sink를 유지하고 자동 재전송은 추가하지 않았다.
- 입력은 piece 단위 1,024건/128 KiB, 미확정 placement 128개·최근 settled key 256개로 제한했다. 완료 history/getter와 legacy DOM HUD를 제거하고, 공격/snapshot 조립과 React preview를 공유했다. 문맥 없는 싱글의 heuristic 비교를 생략했다. source는 신규 preview를 포함해 순감소 359줄, package·lockfile·DB schema 변경은 없다.
- 필수 verify **789 pass·기존 조건부 1 skip·0 fail**, production Chromium 관련 **30/30**, 임시 PostgreSQL **9/9**를 통과했다. Caddy 실제 header/고정 peer/503 설정과 Compose를 확인했다. HEAD 대비 v3 로그 3개 bytes 일치, 5,000 placement에서 GC 후 heap 약 11.40~11.42 MB·완료 input 기록 0을 확인했다. 이 synthetic 수치를 운영 동접 수용량으로 해석하지 않는다.
- 추가 ML 검증은 Node 35/35, Python 162/163이다. 사용자 timing Notebook의 실행 count/output이 남은 source 형식 검사 1개가 실패했다. 실행본·기존 dirty·원본·report를 수정하지 않았고 ML 전체 통과로 보고하지 않는다.
- 운영 미반영·미커밋 상태다. [proxy 적용·복구](../../docs/operations/deployment/postgres-production-runbook.md#audit-a01-proxy-접속-주소-적용과-복구-2026-10-25)에서 subnet 충돌·maintenance·app/Caddy의 주소와 신뢰 설정을 함께 확인해야 한다. 서로 다른 운영 접속망과 운영 장기 부하는 미검증이며 제품 B01~B06·패키지 대체·수집/full 학습은 실행하지 않았다.

### 저장소 감사·제품 사용성 패치 계획 분리 (2026-10-25)

- 앞선 Ponytail audit 9개 항목을 [저장소 감사 패치 계획](../../docs/maintenance/repository-audit-patch-plan.md)에, 사용자가 오전 5:47 수정사항으로 지칭한 제품 검토 6개 항목을 [제품 사용성 패치 계획](../../docs/design/product-usability-patch-plan.md)에 각각 정리했다. 이후 패키지·표준 라이브러리 대체 조사는 두 계획에서 제외했다.
- `08e8c5a` 위 현재 코드·caller·운영 설정을 재확인하고 패치별 영향 파일·최소 변경·검증·완료 기준·복구 단위를 연결했다. 실제 proxy 경계·새 경기 초기화·고정 횟수와 로그 누락을 먼저 다루고, 공통 반복 입력→모바일 조작, 초대→재경기→결과 요약 순서를 제안한다.
- 기존 배치 계획과 Human 처리 시도 데이터 계약을 유지한다. 문서 작성이며 기능 구현·패키지 교체·전체 테스트·실기기/운영 검증·수집·ML full 실행·배포는 시작하지 않았다. 변경 문서의 상대 링크 74개·code fence·공백과 `git diff --check`를 통과했다.

### Human timing-only dataset implement-smoke (2026-10-24)

- 사용자가 품질 full 결과의 213게임 사용·22게임 격리·11게임 Human 없음 제외를 승인했다. 30초/600초/5조각/AI tail 60초를 첫 `quality-policy-v1`로 고정하고 원본·기존 provisional report는 보존한다.
- [timing 명세](../../ai-harness/ml-experiments/experiments/human-timing-dataset.md)와 [Notebook](../../scripts/ml/notebooks/human_timing_dataset.ipynb), 정의 셀을 직접 검사하는 테스트 13개를 추가했다. 별도 parser·dataset 생성 Python CLI는 만들지 않았다. Human·timing usable·hold 없는 segment의 인접 pair만 추출하고 이전 action을 feature, 기록된 간격을 label로 분리한다.
- SHA-256 seed 정렬로 game을 70%/15%/나머지로 나누며 full 213게임이면 149/31/33게임이다. PVP 양쪽은 같은 split에 둔다. 0ms·긴 간격은 보존하고 gap을 잇거나 raw 시간을 반응시간으로 바꾸지 않는다.
- 실제 5게임 smoke: Human 210구간 → 181구간/1,223 pair, hold 26·timing limited 3구간 분리, train/validation/test 847/138/238 pair·game 누수 0이다. [실행 기록](../../ai-harness/runs/human-timing-dataset-implement-smoke-2026-10-24.md)을 따른다.
- 두 실행의 6개 파일 bytes/manifest SHA `998d4cbe…d6477a` 일치, targeted 13개·verify:ml Node 35/Python 163·필수 verify 781 pass/기존 1 skip 통과, 원본·기존 full report 불변을 확인했다.
- 다음 gate는 명세의 사용자 full 생성과 manifest count·분포·제외 편향 검토다. Full dataset·baseline 학습·runtime·수집 변경·stage/commit은 하지 않는다.

### Human 감사 결과 시각화 보완 (2026-10-24)

- 현재 Human 적합성·게임 품질 Notebook에 pandas 요약·비교표와 Matplotlib 그래프를 추가했다. 과제별 상태·입력 시도·게임 분류·난이도·확인된 duration·사유와 검토 목록을 구분한다. 과거 종료된 placement Notebook은 변경하지 않는다.
- 기존 full report를 로드해 표시 셀만 실행할 수 있다. 계산·후보 정책·원본과 기존 full report/실행본은 유지하며 dataset 생성·학습·runtime 변경은 하지 않는다. Matplotlib 3.10.8을 ML 환경에 추가한다.
- 두 감사의 ignored `visualized-full.ipynb`·`overview.png`를 기존 report로 생성하고 error 0·그래프 가독성·report SHA 불변을 확인했다. 관련 테스트 35개, verify:ml Node 35/Python 150, 필수 verify 781 pass·기존 1 skip을 통과했다. 최초 sandbox HTTP listen 제한 2건은 권한 허용 재실행에서 통과했다.

### Human 게임 품질 감사 implement-smoke (2026-10-24)

- [게임 품질 명세](../../ai-harness/ml-experiments/experiments/human-game-quality-audit.md)와 [Notebook](../../scripts/ml/notebooks/human_game_quality_audit.ipynb), 정의 셀을 검사하는 테스트 17개를 구현했다. 기존 parser·identity·경로 보호를 재사용하고 내부 allValidByLine metadata만 노출했다. 별도 parser/trainer Python 파일은 만들지 않았다.
- 실제 smoke 4게임·Human 139구간에서 포함 후보 3 / 제외 후보 1 / 검토 0이다. 27.93초 정상 Hard 경기는 포함 후보로 남고 Human 없는 미완결 AI 게임은 제외 후보로 분리했다. 30초/600초/5조각/AI tail 60초는 검토 후보이며 최종 학습 포함 기준이 아니다.
- 두 최종 report SHA `60a4f494…882a5`와 bytes 일치, 기존 readiness smoke SHA `257b4371…6ec26` 유지, 원본 불변이다. verify:ml Node 35/Python 148, 필수 verify Node 781 pass·기존 1 skip 통과. [실행 기록](../../ai-harness/runs/human-game-quality-audit-implement-smoke-2026-10-24.md)을 따른다.
- 다음은 명세의 사용자 full 실행과 후보 정책 검토다. Full·정책 채택·dataset 생성·학습·runtime·수집 변경·stage/commit은 하지 않았다.

- 2026-10-24 사용자 요청으로 남은 CD 수정·배포 검증 기록·UI 배치 계획·데이터 제외 규칙을 로컬 checkpoint로 커밋한다. 최신 필수 verify는 781 pass·기존 1 skip·0 fail이며 push·Actions 실행·운영 재배포는 포함하지 않는다.

### Human 행동 데이터 질문 기록 (2026-10-24)

- [QnA](../../QnA.md)에 유효성 감사와 정제의 차이, 원본 재추출 여부, 승패 대신 정상 참여 품질을 보는 기준, 입력 시각과 Notebook/테스트 역할에 대한 사용자 질문·결정을 기록했다. 질문 기록 자체는 정제·학습·수집 변경의 구현이나 승인이 아니다.

### 게임·멀티 로비 배치 개선 조사·계획 (2026-10-24)

- [최소 변경 계획](../../docs/design/buffer-layout-plan.md)을 작성했다. 내부 40행·표시 24행·NEXT 4개·기존 색상을 유지하고 게임 CSS의 높이·기준선·간격과 로비의 방 조작 우선 DOM 순서를 조정하는 범위다.
- 현재 source를 로컬 Chromium에서 측정했다. 1280×720의 싱글 보드 하단 y=856·멀티 약 y=980, 390×844 로비의 방 조작 시작 y=811을 확인했다. 멀티 성과 연출과 기존 gap assertion을 연결해 영향 파일·완료 조건·회귀 검증·복구 방법을 정했다.
- 이번에는 문서만 변경했다. 게임 구현·색상 변경·새 UI 기능·DB/ML 평가·운영 배포는 시작하지 않았다.

### 행동 모방용 게임 품질 기준 (2026-10-24)

- 사용자 승인으로 기존 ML 테스트 경로 정리와 Human 데이터 감사 구현·계약·분석 기록을 로컬 checkpoint로 커밋한다. 최종 verify:ml Node 35/Python 131, 필수 verify Node 781 pass·기존 1 skip·0 fail이다. 원본·실행본·report는 ignored 보관을 유지하며 배포·UI 등 다른 작업은 포함하지 않는다. 실제 학습 dataset 생성·정제 수치 경계 확정은 아직 미실행이다.
- [Human dataset 계약](../../docs/ai-ml/contracts/human-action-dataset.md#1단계-게임-품질-gate)에 사용자의 목적을 반영했다. PVE는 Human만, PVP는 양쪽 Human을 승패와 무관하게 후보로 삼는다. 좋은 배치/승자 선정이 아니라 정상 참여 기록의 간격·리듬·행동·hold 모방이 목표다.
- 조기 포기 의심 하드드롭 연속·비정상 장시간·AI 단독 진행 의심과 빠른 정상 패배를 구분한다. 확정 이상 게임은 제외하고 의심/길이 판정 불가 게임은 첫 dataset에 넣지 않는다. 원본·이전 감사 결과는 보존한다. 초·연속 조각 수의 경계는 아직 미확정이며 다음 품질 감사 명세에서 학습 전에 고정한다.
- 9,485구간은 새 게임 품질 gate 적용 전 후보 수다. 품질 gate 후 학습 대상·pair 수는 미산출이다. 이번 변경은 계약·계획·이력뿐이며 실제 정제·학습·수집·runtime은 바꾸지 않았다.

### Human 입력 시각 생성 경로 조사 (2026-10-24)

- [dataset 계약](../../docs/ai-ml/contracts/human-action-dataset.md#입력-시간-생성-경로-조사-2026-10-24)에 현재 caller·Git 이력·저장 경계를 확인했다. 입력 createdAt은 키 누름/서버 수신 시각이 아니라 runtime 처리 시도 직전의 Date.now다. 실패 시도와 자동 반복 입력이 포함될 수 있으며 성공 여부는 저장된 입력에서 알 수 없다.
- 기록 함수가 있는 역사 버전 38개의 동일 본문·실행 전 기록 순서와 현재 runtime의 synthetic clock/실패 이동/hold/stale piece 재현을 확인했다. 각 경기의 실행 build와 연결된 증거는 없으므로 full report의 미검증 상태를 덮어쓰지 않는다.
- 다음은 hold 없는 Human 9,485구간을 후보로 한 timing-only dataset 명세다. 조건은 인접 처리 시도 간격, 이전 action만 사용하는 첫 분포 baseline, game split이며 상태/hold 정책은 보류한다. 새 코드·dataset·학습·runtime·수집 변경은 하지 않았다.

### Human 조작 데이터 full 감사 결과 해석 (2026-10-24)

- 사용자 full 실행의 [분석 기록](../../ai-harness/runs/human-action-data-readiness-analyze-result-2026-10-24.md)을 남겼다. 235개 Human 게임·10,816구간·입력 88,845건이며 기록 간격은 usable 10,645 / limited 171이다. 상태 조건부 행동·hold는 각 10,816구간 unverified, hold 시도 1,173건은 성공 미확인이다.
- Report SHA `27f2a5dc…41b4a`, `fullCohortCovered=true`, `dataDecisionEligible=true`, fit 0이다. 구간 재집계·flags·실행본/source 코드 일치·원본 SHA/bytes를 검증했다. 데이터는 legacy 20행이며 v3/40행 적합성이나 모델 성능 근거가 아니다.
- 당시 후속 과제였던 timestamp 생성 의미 조사는 위 항목에서 완료했다. 새 데이터 수집·dataset 생성·재학습·replay·runtime 변경은 시작하지 않았다. 문서만 갱신했고 기존 사용자 변경과 full 증거를 보존했다.

### ML 파일을 역할별 공통 경로로 통합 (2026-10-24)

- [ML 코드 안내](../../scripts/ml/README.md)를 진입점으로 `scripts/ml/notebooks/`(단계별 실험), `scripts/ml/tests/`(검사), `scripts/ml/tests/fixtures/`(공통 입력·기대값), 기존 `scripts/ml/*.py`(학습·추론·요약 CLI)를 함께 둔다. 루트 `python_tests/`의 14개 테스트와 fixture를 이동했고 제목·필수 코드 문자열 검사를 포함한 기존 검사를 유지했다.
- 검증 script·Node fixture 참조·문서 명령과 repository root 탐색을 새 경로로 연결했다. ML 검증 Node 35/Python 131, 필수 verify Node 781 pass·기존 1 skip·0 fail이다. 실험 계산·모델·데이터·runtime은 바꾸지 않았다. 저장돼 있던 Human Notebook 실행본은 ignored 실험 경로에 보존하고 source output만 비웠다. 커밋하지 않았다.

### AI 문서와 다음 연구 정리 (2026-10-24)

- [현재 AI 계획](../../docs/ai-ml/strategy/ai-plan.md)을 Human 조작 간격·행동 순서·hold의 설계 단계로 갱신했다. 이전 1,669행 roadmap은 역사본으로 보존하고 [13단계 읽기 목차](../../docs/archive/ai-ml/README.md)와 실험별 이전/다음 링크를 연결했다.
- 공통 ML 하네스에서 legacy placement 전용 입력 금지·exporter 전제를 분리하고 [행동 dataset 설계](../../docs/ai-ml/contracts/human-action-dataset.md), [첫 데이터 적합성 명세](../../ai-harness/ml-experiments/experiments/human-action-data-readiness.md)를 작성했다. 기존 20행 V4와 현재 40행 fallback, v3 관찰 단계·누락·hold 문맥을 구분한다.
- 첫 명세에 따른 Notebook·계약 테스트와 실제 smoke 구현을 완료했다. Source 전체 metadata scan과 4게임 상세 감사를 구분했으며 Human 184구간·입력 1,514건 중 기록 간격 usable 182/limited 2, hold 시도 21건은 성공 미확인이다. 상태 조건부 행동·hold는 각 184구간 unverified다. 두 report SHA `257b4371…6ec26`이 같고 source는 불변이다.
- 검증은 새 테스트 16/16, verify:ml Node 35/Python 131, 필수 verify Node 781 pass·기존 1 skip이다. [실행 기록](../../ai-harness/runs/human-action-data-readiness-implement-smoke-2026-10-24.md)에 환경 보완·checksum·한계를 남겼다. 당시 다음 gate였던 사용자 full 감사는 이후 완료했으며 위 full 분석 상태를 따른다. 엔진 replay·dataset 생성·학습·runtime 변경은 하지 않았다.
- 문서 정리이며 Notebook·생성기·모델 학습·runtime·수집 한도·운영 배포는 변경하지 않았다. 상세 검증과 이력은 `change-log.md`를 따른다.

### CD의 버퍼 존·schema 전환 대응 (2026-10-23)

- [기존 Production deployment workflow](../../.github/workflows/deploy-production.yml)의 `run` 단계에 DB 기대 version·40×10 geometry 확인, backup 실제 restore·기존 event 해시 비교, 접속 0건/503 차단, migration 두 번, 호환 rollback boot와 app 교체·복구를 직접 반영했다. 별도 배포 SH/JS는 추가하지 않는다.
- 같은 DB version은 현재 image로, version 변경은 새 DB 호환 image의 tag+archive checksum을 입력받아 복구한다. DB downgrade·운영 row/volume 삭제·Compose/Caddy 원본 덮어쓰기는 하지 않는다.
- 게임 기능과 v3 로그 계약 검사는 기존 main CI가 담당한다. CD는 그 commit의 CI 성공을 요구하고 운영 DB version·기존 row 보존·app healthy/HTTPS 200·기동 중 write_failed 로그를 검사한다. CD 안에서 새 브라우저 경기를 만들거나 별도 cohort JS를 실행하지 않는다.
- Node 24.18.0 필수 verify **781 pass·기존 조건부 1 skip·0 fail**, YAML에 직접 정의한 성공·실패·복구 경로 검사 **12/12**, workflow YAML/Bash 구문 검사가 통과했다. 운영은 여전히 `bbf26b7`/migration 3이며 commit/push/Actions dispatch/재배포는 수행하지 않았다. 실행 입력·실패 복구와 제한은 [runbook](../../docs/operations/deployment/postgres-production-runbook.md#github-actions-cd-실행과-복구)을 따른다.

### 게임 오버·버퍼 존 1~5단계 완료 (2026-10-23)

- [조사·계획과 구현 기록](../../docs/gameplay/top-out-buffer-zone-plan.md)의 규칙·fixture, v3 저장/migration 3/rollback 기반, 40행 gameplay 통합·경계 검증과 실제 운영 배포까지 완료했다. 로컬 검증·수집 리스크는 §15, 최신 운영 상태는 §16을 따른다. §12~14는 앞선 checkpoint와 표시 보완 기록이다.
- 싱글·멀티 예측·서버의 보드는 숨은 20행을 포함한 40×10이다. 최초/next/hold는 공용 생성 함수로 초기 충돌과 한 행 하강을 처리한다. 전체 상단 고정은 줄 삭제·공격·garbage·next 없이 `lock_out`, 그 밖에는 줄 삭제→상쇄→garbage `top_out`→spawn `block_out` 순서다. 천장 밖 T-Spin 코너는 충돌 경계와 일치한다.
- 열린 천장은 후속 사용자 요청으로 상단 표시 여백을 4행으로 늘린 300×720 Canvas를 쓰며 가시 20행/300×600 크기를 유지한다. 여백을 감싸던 외곽 frame을 제거하고 가시 20행의 측면·바닥만 남겼다. 고정·활성·고스트·착지/줄 효과는 같은 좌표 변환을 쓰고, 더 높은 활성 조각에는 열 위치를 표시한다. 새 handshake protocol 2·40행 snapshot/effect/유예, match UUID와 잘못된 local gameOver 복구를 연결했다.
- 스폰은 2009 Guideline §3.4와 대조해 기존 좌표가 일치함을 확인했다. 바닥 기준 21·22행(I는 21행)에서 최초 충돌을 검사하고 가능하면 즉시 한 행 내린다. 표시 여백은 바닥 기준 21~24행이고 25~40행의 cell도 board·충돌·줄 삭제·로그에 남는다. 여백 끝을 게임 오버 경계로 사용하지 않으며 gameplay/log/protocol 버전은 그대로다. 상세와 검증은 계획 §14의 후속 기록을 따른다.
- heuristic은 완전한 문맥에서 실제 다음 조각과 공격 상쇄/garbage 뒤 결과를 평가하고 생존 후보를 우선한다. 미확정 next는 별도로 구분한다. 40행 V4는 모델 로드/추론 전 명시적 heuristic fallback과 본문 사유 표시를 사용한다. 기존 frozen model·20행 분석·dataset은 보존하며 재학습하지 않았다.
- 새 경기 start/placement/over는 v3로 생성한다. 서버 receipt는 규칙 불일치와 로그 버전 낮추기를 소비 전에 차단한다. 기존 builder/exporter는 v3/40행 규칙을 거부해 기존 ML 입력과 섞지 않는다. 사람 로그의 줄 삭제 직후 관찰을 서버의 최종 승패로 승격하지 않는다.
- 싱글 후속 버그를 수정했다. 한 행도 내리지 못한 상단 조각의 자동 고정에서 내부 `gameOver`만 바뀌고 React HUD 알림이 빠지던 경로에 표시 발행을 추가했다. next/hold의 500ms 유예 후 종료·유예 중 탈출과 브라우저 종료 표시/재시작을 회귀 검사했다.
- 4단계 최종 검증: 필수 verify Node **769 pass·기존 조건부 1 skip·0 fail**, 전체 Chromium **58/58**, 격리 PostgreSQL **9/9**, Docker PVP/PVE 정상 2/2·DB 중단 1/1, ML parity Node **35/35**·Python **115/115** 통과. 실제 DB에 terminal lock_out과 여섯 종료 사유를 저장했고 backup/restore·재기동·shutdown·privacy/중복을 확인했다.
- 격리 완료 2경기·4명의 예상 배치 **25건/저장 21건** 차이는 사람 로그의 `RATE_LIMITED` **4건**과 일치했다. 기존 사람 로그 한도 **10초에 10건**을 유지하므로 빠른 정상 플레이에서도 누락될 수 있고 완전한 행동 모방 dataset은 아니다. 새 규칙의 브라우저 raw 601건을 검증했고 배치 549건은 기존 ML export에서 모두 제외됐다. 19경기 완결/10경기 불완전과 원본 불변을 기록했다.
- 실제 20행 rollback 빌드와 비교한 40행 후보 평가 p95는 로컬 fixture에서 최대 약 **1.395ms**다. empty/low/high의 BFS 방문 수·후보 수가 같고 임의 탐색 제한을 추가하지 않았다. 8 PVP room/16명의 in-process ticker batch p95는 **0.172ms**, snapshot 평균은 약 **1.65배**다. 전송망·DB·AI가 포함된 운영 처리량 보장은 아니며 [측정 산출물](../../docs/gameplay/verification/top-out-buffer-zone-stage4-measurement-2026-10-23.json)에 조건·checksum을 남겼다.
- 5단계 운영 배포 완료: main CI 네 job이 green인 `bbf26b7`로 server/client를 함께 교체했다. 무접속 확인 뒤 약 83초 유입 차단·운영 backup/임시 restore·migration 2→3/재실행을 통과했다. 기존 **143,404건**의 row/hash/시각을 보존하고, 공개 싱글/PVP/PVE와 네 HTML/JS checksum을 확인했다. 합성 두 경기 v3 start 2/placement **33/33**/over 2, RATE_LIMITED·누락·중복·저장 실패 로그 0건이다. 배포 검증 시 총 143,441건이며 이번 cohort의 성공을 일반적인 무손실 수집 보장으로 해석하지 않는다. 기존 Caddy 통계 경로·PostgreSQL container/volume을 보존했다.
- migration 3 호환 20행 rollback image **`6be7d05`**를 보관하고 실제 운영 DB에서 healthy·HTTP 200·정상 종료를 확인했다. migration 2를 요구하는 이전 `842b744`로 직접 복구하지 않는다. source commit·image/backup checksum과 절차는 [실행 기록](../../docs/operations/history/oci/oci-buffer-zone-deployment-2026-10-23.md)을 따른다. 실기기·장시간 운영 부하·off-VM 재해 복구·ML 재학습·행동 모방 데이터 파이프라인은 별도이며 구버전 탭은 새로고침한다.

### T-Spin 기록·Mini 분류 구현 (2026-10-21)

- [게임 규칙 계획과 구현 기록](../../docs/gameplay/tspin-classification-plan.md)에 따라 1·2단계를 구현했다. 낙하한 하드드롭은 회전 자격을 해제하고 제자리 확정은 보존한다. 공용 core가 none/mini/full·전면 코너·5번째 킥과 연속 회전 이력을 판정하며 싱글·멀티 예측·서버가 같은 점수·공격표를 사용한다. Mini는 0/10/20점·기본 공격 0/1/2줄이고 기존 Full 보상을 유지한다.
- snapshot·ack/보정·재join에 회전 이력을 복원하고 성과는 `T-SPIN MINI`로 구분한다. 새 human/PVE 로그는 분류를 검증·저장하며 과거 v1/v2 누락은 미분류로 보존한다. 모델·feature·원본 로그·DB 행을 재작성하지 않았다. 게임 오버·버퍼 존 변경은 사용자 요청대로 보류한다.
- 1단계 checkpoint는 필수 verify 697 pass·1 skip과 Chromium 4/4를 통과했다. 2단계 최종 필수 verify는 Node 709 pass·기존 조건부 1 skip·실패 0, 전체 Chromium E2E는 53/53 통과했다. TETRIS/Mini/Full의 양쪽 보드·기본/확대 글줄 조합을 확대한 성과 E2E도 이후 1/1 통과했다. Linux CI·실기기 성능·실제 PostgreSQL 통합은 미검증이다. 서버와 클라이언트를 함께 갱신하고 열린 탭을 새로고침해야 하며, rollback 시 새 로그 reader 호환성을 보존한다. 사용자 요청에 따라 구현·테스트·문서를 현재 `main`에서 로컬 커밋으로 정리한다. 원격 push·배포는 수행하지 않는다.

### 로컬 커밋 정리 (2026-10-20)

- 고정 유예 구현은 기존 `9a0e529`에 보존하고, 누적 변경을 모바일/Git 트러블슈팅 문서·DB 흐름 문서·효과 축소 제거·favicon 에셋으로 나눠 현재 `main`에 로컬 커밋한다. favicon은 에셋만 보관하며 페이지 연결은 추가하지 않는다. 원격 push·병합·배포는 수행하지 않는다.
- 현재 상태로 필수 verify를 다시 실행해 typecheck·build·artifact와 Node 681 pass·기존 조건부 1 skip을 확인했다. Chromium E2E 50/50은 앞선 효과 축소 제거 완료 때의 결과이며 이번 커밋 정리에서 반복하지 않았다. 실제 PostgreSQL·Linux CI·실기기 성능은 이번에 확인하지 않았다.

- DB 설명 문서: [연결과 전체 처리 흐름](../../docs/operations/database/database-flow-guide.md)에 local/production sink, 연결·권한·startup, 이벤트 검증·저장, 여러 룸의 공용 pool, 멱등성·원자성, 실패·종료와 import/export를 정리했다(2026-10-19). DB 조사에서 server build와 관련 단위 테스트 38개 통과를 확인했으며, Docker daemon 미실행으로 실제 DB 통합 검증·운영 상태 조회는 수행하지 못했다. 문서 추가이며 저장 정책·runtime은 변경하지 않았다.

### 효과 축소 기능 제거 (2026-10-19)

- 사용자 요청에 따라 싱글·멀티의 효과 축소 버튼과 저장 설정·OS 모션 설정 연동·runtime API·축소 렌더 분기를 제거했다. 착지 잔상·줄 삭제 파편·공격 궤적·성과 문구는 기존 일반 효과를 사용한다. 이전 `tetrisReducedEffects` 저장값은 더 이상 읽지 않는다. 홈 화면의 독립적인 OS 모션 접근성 CSS는 유지한다.
- 모바일 성과 문구는 진입 애니메이션 중에도 보드를 덮지 않도록 보드 위 12px 여유를 둔다. 제거된 설정 검사는 버튼 부재·기존 저장값 무시·일반 효과 재생 검사로 교체하고, 모바일 기본·확대 글줄을 애니메이션 여러 시점에서 확인한다. 배치 후 상태 비교는 기존 120ms 착지 효과가 끝난 뒤 수행한다.
- 아래 디자인 단계의 효과 축소 설명은 당시 구현 기록이며 현재 기능은 이 절을 따른다. 최종 필수 verify는 typecheck·build·artifact와 Node 681 pass·기존 조건부 1 skip으로 통과했다. 삭제한 preference 검사 1개만큼 앞선 검증보다 줄었다. 이전 저장값 무시·착지 효과 검사는 3회 반복 통과했고 최종 전체 Chromium E2E는 50/50 통과했다. 실기기 성능·Linux CI·운영 배포는 미검증이며 커밋·push·배포는 수행하지 않았다.

### 게임 규칙: 고정 유예·무한 버티기 방지 구현 (2026-10-19)

- [게임 규칙 계획과 검증 기록](../../docs/gameplay/lock-delay-anti-stall-plan.md)에 따라 착지 후 500ms·성공한 이동/회전 최대 15회 갱신을 구현했다. 상승·같은 깊이 재낙하로 사용 횟수를 복구하지 않고 새 최저 기준 row에서만 시간·횟수를 복구한다. 공중 만료는 착지 시 고정하며, 막힌 소프트드롭도 같은 유예를 적용하고 하드드롭은 즉시 고정한다.
- 싱글·멀티 예측·서버가 공용 core를 사용한다. 입력 전후와 중력 사이에도 실제 경과 시간으로 만료를 검사하며 최종 판정은 서버가 소유한다. snapshot·보정·재접속은 예산을 복원하고 PVE도 기존 입력 경로에서 같은 정책을 사용한다. 줄 삭제 연출 중 다음 조각의 예산은 소모하지 않는다.
- 필수 verify는 typecheck·build·artifact와 Node 682 pass·기존 조건부 1 skip으로 통과했다. 전체 Chromium E2E 50/50에서 새 싱글 벽차기·2탭 PVP 수렴·PVE 접속 복구와 기존 회귀 검사를 확인했다. 직접 플레이한 조작감·Linux CI·운영 배포는 미검증이다. snapshot 계약 변경 시 기존 열린 탭의 새로고침이 필요하며 rollback은 서버·클라이언트를 함께 복구한다. T스핀 분류·점수·디자인·학습 데이터는 변경하지 않았고 커밋·push·배포는 수행하지 않았다.

### 모바일 성과 알림 배치 보완 (2026-10-16)

- 높이 보정 후 로컬 E2E 47/47을 통과했으나 CI에서 두 번째 보드의 기본 글줄도 약 37.5px 겹쳤다. 최초의 글줄 높이 보완만으로 해결됐다고 보지 않는다.
- 공용 오버레이에서 한 번 계산한 좌표는 앞쪽 HUD 높이가 바뀌면 대상 보드를 따라가지 못했다. 앞쪽 HUD를 48px 줄이는 조건을 RED로 재현했다. 현재 세로 배치 문구는 대상 `.playfield`의 자식으로 두고 CSS `bottom: 100%`로 고정하며 데스크톱 옆 배치·게임 규칙·상태는 유지한다.
- E2E는 기본·확대 글줄, 양쪽 보드, 표시 도중 앞쪽 HUD 크기 변화, 화면 경계와 cleanup을 검사한다. 전용 E2E 5/5, 필수 verify 675 pass·기존 조건부 1 skip, 최종 로컬 전체 Chromium E2E 47/47을 확인했다. `codex/next-preview-four`의 기존 worktree에서 작업했으며 이번 변경은 커밋·push하지 않았다. Linux CI 자체의 정확한 레이아웃 변화 계기와 최종 통과는 아직 확인하지 않았다.

### 디자인 개선 기획 (2026-10-12)

- 사용자 승인 차콜·골드 시안의 [디자인 기획 및 구현 계획](../../docs/design/charcoal-gold-design-plan.md)에 따라 홈 1단계, NEXT 4개 확대(2A), 네 화면 테마 통일(2B), 로컬 피드백(3), 서버 확정 전투 효과(4)의 구현을 마쳤다. 서비스명은 Tetra Arena이며 싱글은 닉네임 없이 즉시 진입하고, 멀티는 홈에서 선택 입력한 닉네임을 전달한다.
- 홈 시각 보완: 큰 디스플레이 타이포, 양쪽 모드 제목·설명, 빈틈 없이 맞물린 장식 블록, 진입·착지·버튼 반응을 적용했다. 싱글 카드의 닉네임 안내와 키 힌트는 제거했다. 라이트는 윤곽 제목, 다크는 골드 제목을 사용하며 움직임 줄이기 설정에서는 애니메이션을 끈다.
- 2B 시각 통일: 네 페이지의 라이트·다크 팔레트를 차콜·골드 계열로 맞췄다. 로비의 홈 카드 호버 효과와 블러를 걷고, 게임판의 10×20 격자와 조각별 식별 색상은 유지했다. 390px에서 싱글 NEXT와 보드를 함께 배치하고 멀티 보드는 세로로 쌓아 가로 넘침을 없앴다. 1600/1280/390px 가로 넘침 검사와 싱글·로비·멀티 lifecycle E2E 13개 통과.
- 3단계 로컬 피드백: 하드 드롭에 120ms 착지 잔상·착지선·2px 보드 반응을 추가했다. 기존 줄 삭제 파편은 줄 수별 강도를 구분하며 350ms 완료 시점을 유지한다. 싱글·멀티의 `효과 축소` 버튼은 저장 설정과 OS 모션 축소 기본값을 따르고, 축소 시 이동·파편 대신 약한 줄 강조만 표시한다. 새 음원 파일이 없어 착지음은 Web Audio 합성음, 줄 삭제음은 기존 MP3의 볼륨·속도 차등을 사용한다. 무음·중첩 제한·cleanup과 상태 불변 검증을 포함해 `scripts/verify.sh` 655개 통과·1개 skip, 전체 E2E 39개 통과. 1280px 착지 전후와 390px 축소 화면을 확인했고 사용자가 정상 동작을 확인했다. 세부 청취·체감 튜닝과 성능 측정은 아직 완료하지 않았다.
- 4단계 서버 확정 전투 효과: PVP 입력·자연 중력·PVE AI의 확정 placement와 상대 queue 추가 성공 결과를 독립 `combatEffect` 계약으로 전달한다. match UUID·사건 ID·조각 순서로 중복·재접속 이전·다른 match의 효과를 거른다. 실제 전송·대기·상쇄·적용량, T-SPIN·COMBO·B2B를 표시하고, Incoming 게이지는 최대 20줄 표시와 실제 숫자를 분리한다. 데스크톱 보드 사이 골드 궤적과 적용 시 120ms 보드 반응, Web Audio 전송·수신·피격 합성음을 추가했다. 효과 축소·무음·cleanup을 유지한다. 기존 게임 규칙·AI·placement 로그 ID는 변경하지 않았다. `scripts/verify.sh` 661개 통과·1개 skip, 최종 전체 E2E 39개 통과. 라이트 1600px·다크 1280px·축소 모바일 390px의 실제 PVE 공격 표시와 가로 넘침 없음·브라우저 오류 없음을 확인했다.
- 사용자 피드백 보완은 분야별로 진행한다. (1) 사운드 수정 완료: 착지·전투 voice를 분리해 서로 끊기지 않게 하고 전송·수신·피격음의 gain·음역·감쇠를 조정했다. 신뢰된 click의 AudioContext 재개를 보완했다. 필수 verify 661개 통과·1개 skip, 관련 E2E 2개 통과, Chromium offline 렌더링에서 출력·클리핑 검증. 실제 스피커/BGM 청취는 사용자 확인 대상이다. 전송·수신·피격 gain은 사용자 요청으로 직전 버전보다 30% 낮췄다. (2) 공격 궤적 구현·검증 완료: 크기가 다른 골드 조각 10~14개가 시간차를 두고 440ms 이동하며 도착 시 6개 파편이 220ms 동안 흩어진다. 보드 사이 공간·전체 최대 40개·효과 축소 및 cleanup을 유지한다. 필수 verify 661개 통과·1개 skip, PVE/멀티 lifecycle E2E 8개 통과. 라이트 1600px·다크 1280px·모바일 390px 화면과 가로 넘침 없음·브라우저 오류 없음을 확인했다. (3) 세로 대기 바 구현·검증 완료: 각 보드 바깥편의 HOLD/NEXT와 보드 사이에 20칸 바를 배치하고 아래부터 한 줄당 한 칸씩 채운다. 20줄 초과 시 실제 숫자와 초과량을 유지한다. 가시성 보완으로 바 폭은 데스크톱 48px·모바일 34px이며 보드 높이에 맞춰 늘린다(1600/1280/390px 확인 높이 578/538/331px). 숫자와 칸 대비를 높였고 필수 verify 661개 통과·1개 skip, 관련 E2E 2개 통과·세 화면 넘침 없음과 0/4/25/0줄 표시를 재확인했다. wrapper 최대 폭 1440px·데스크톱 카드 사이 간격 80~96px로 공격 공간을 넓혔고, 1100px 이하에서는 보드를 세로로 쌓는다. Canvas 원본 300×600은 유지한다. 공격 이동 시간은 현재 거리별 440~620ms로 조정했다. 필수 verify 661개 통과·1개 skip, 관련 E2E 8개 통과, 라이트 1600px·다크 1280px·모바일 390px와 0/4/25/0줄 fixture 확인. (4) TETRIS·T-SPIN·COMBO 이벤트 표시 구현 완료(2026-10-13): PVP/PVE의 확정 성과를 보드 옆에 최대 1.2초 표시하고 동시 콤보를 함께 붙인다. 콤보 단독·줄 삭제 없는 T-SPIN도 표시한다. 첫 clear combo 0은 기존 규칙대로 생략한다. 효과 축소는 정지 문구만 유지하며 보드당 한 문구와 작은 파편 4개로 제한한다. 모바일은 보드 위 피드백 영역을 사용한다. 기존 중복 방지·cleanup을 유지하고 resize 경합을 보완했다. 게임 판정·점수·공격량·AI/로그 계약을 유지한 채 전송량 0인 TETRIS 및 T-SPIN 표시 DTO 생략 조건만 수정했다. 필수 verify 662개 통과·1개 skip, 최종 전체 E2E 41개 통과, 전용 브라우저 fixture 검증과 1600/1280/390px 화면 확인 완료. 구버전 backend 프로세스에는 재시작 후 표시 조건 변경이 반영된다.
- 5단계 진행(2026-10-13): 사용자가 효과 시간·강도를 확인했고 연속·동시 공격 및 상쇄의 실제 플레이에서 지금까지 문제 없음을 보고했다. 라인 클리어 볼륨을 현재보다 10% 낮췄다. 기존 상쇄/FIFO/연속 입력 테스트에 socket handler 통합 검증을 추가했다: 연속 4+6줄 누적 후 4줄 상쇄·잔여 6줄 FIFO 적용, Host/Guest 우선 및 초기 대기 0/2줄을 조합한 네 동시 공격 조건, 중복 전송·사건 및 snapshot 대기량 일관성. 게임 규칙 변경 없이 필수 verify 668개 통과·1개 skip.
- 2026-10-14 성능 확인: 사용자 Chrome 프레임 기록과 싱글 재시작 A/B/C를 분석했고 반복 누수 징후는 없었다. 멀티 A/B의 파편·성과 문구 DOM은 0개이며 리스너·detached DOM은 누적되지 않았다. 입력은 사용자 체감상 문제 없음으로 확인하고 추가 계측은 보류한다. 열린 transport에서 서버 응답만 멈출 때 local prediction이 계속되는 경로를 재현해, 경기 시작 후 유효 snapshot이 5초 없으면 기존 세션을 정리하고 재인증·재join하도록 보완했다. 입력 tick·서버 규칙은 유지하며 typecheck, verify 675개 통과·1개 skip, 관련 E2E 10개 통과. [분석과 재확인 절차](../../docs/design/multiplayer-memory-offline-2026-10-14.md).
- 사용자 확인(2026-10-14): 서버 응답 단절 보완 뒤 오프라인·복구가 정상 작동함을 확인했다. 입력은 체감상 문제 없고 추가 계측을 하지 않는다.
- 커밋 정리 검증(2026-10-14): 현재 전체 변경 상태의 Chromium E2E 47/47 통과. 일별 기록과 측정 문서를 보완하고 로컬 효과·테마, 멀티 전투·시작 흐름, 서버 응답 단절 복구, 문서 항목으로 커밋을 나눈다.
- 남은 작업: 조정된 라인 클리어 음량 청취, 200% 확대·키보드 포커스 점검, 장시간 재접속 메모리·페이지 이동·저사양 기기 확인과 최종 정리. [실제 기기 성능 측정 가이드](../../docs/design/real-device-performance-guide.md)에 실행·비교 조건·Chrome 도구·기록 양식을 작성했다. NEXT 4개는 싱글·PVP·PVE에 적용했고 서버 bag 규칙과 등장 순서는 유지한다. 기존 React·CSS·Canvas로 구현하며 UI·애니메이션 라이브러리 도입은 이번 계획에서 제외한다.
- NEXT 시각 수정: 싱글과 왼쪽 멀티 보드의 왼편, 오른쪽 멀티 보드의 오른편에 세로 한 줄로 네 조각을 배치한다. NEXT 제목은 위에 한 번만 표시하고, 격자와 빈 칸을 숨겨 기존 조각 데이터와 블록 색상으로 모양만 표시한다. 12px 격자에 20px 블록이 겹치던 문제도 수정했다.
- 이 작업은 UI·연출 개선이며 새로운 migration Goal, 배포 또는 merge를 시작하지 않는다.

- 이 문서는 `ROADMAP.md`, `PROTOCOL.md`, `PHASE1_PLAN.md`의 핵심 내용을 현재 코드 기준으로 통합한 문서다.
- 이상적인 장기 계획보다 현재 구현 상태와 바로 다음 작업을 우선한다.
- 사람과 Codex/AI가 같이 참고하는 기준 문서로 사용한다.
- 용어는 아래 기준으로 고정한다.
  - `action`: 플레이어 입력 의미. 예: `move_left`, `rotate`
  - `moveCause`: 엔진 판정 문맥. 예: `fall`, `spawn`, `hardDrop`
  - `tick`: 입력과 진행 순서를 맞추기 위한 시간 단위
  - `snapshot`: 직렬화 가능한 게임 상태 복사본
  - `authoritative`: 최종 진실의 원천. 멀티에서는 서버 기준

### Project Direction

- 핵심 목표는 멀티플레이 가능한 테트리스 구조를 만드는 것이다.
- 현재 우선순위는 새 프레임워크 확장이 아니라 이미 도입한 Vite/React/TypeScript, server authoritative gameplay, 보안·운영 gate를 안정화하는 것이다.
- 방향은 유지한다.
  - 엔진은 최대한 순수하게 유지
  - 런타임은 orchestration 중심
  - 렌더러는 상태 소비자
  - 멀티는 서버 authoritative
- 장기적으로는 deterministic loop를 지향한다.
- 하지만 현재 MVP 멀티는 `seed` 기반 완전 결정론보다 `server bag` 정책이 더 현실적이다.
- LLM 기능은 현재 MVP 범위가 아니다.
- 추후 LLM은 게임 판단이나 AI 의사결정의 원천이 아니라, 플레이 로그와 AI 분석 결과를 사용자에게 설명하는 코칭 리포트 계층으로 둔다.
- 기본 AI 축은 휴리스틱 PVE AI 상대와 placement 로그·평가다.
- PVE AI는 추천 코치가 아니라 실제 게임에 참여하는 AI 상대이며, 사람과 같은 authoritative input 경로를 사용한다.
- V4 placement model은 사용자 선택형 Experimental PVE와 offline imitation 분석에만 사용한다. 기본 production PVE 정책은 heuristic이다.
- Python AI 서버, 강화학습, LLM 코칭은 현재 범위가 아니며, LLM은 분석 결과 설명 계층으로만 검토한다.

### Current Implementation

### 2026-07-23 요약

- 멀티 MVP는 기존 `client snapshot relay` 중심 구조에서 `server authoritative snapshot` 중심 구조로 전환됐다.
- 서버는 player별 `authoritativeState`를 들고 `game:input`과 room ticker gravity step으로 상태를 갱신한다.
- 상대 보드는 `game:authoritative:snapshot`만 full apply한다.
- 내 보드는 client prediction을 우선하고, server snapshot은 제한적으로 적용한다.
- client-driven `game:snapshot`, `game:garbage:attack`, `game:over` gameplay 경로는 제거됐다.
- garbage 원천은 server `authoritativeState.pendingGarbageQueue`다.
- client DTO에는 표시용 `pendingGarbageLines` scalar를 내려준다.
- server gameOver가 match finish의 원천이다.
- match cleanup, client sequence acknowledgment, roomId collision retry가 보강됐다.
- `src/client/game/core/boardMetrics.ts`에 휴리스틱 AI와 향후 ML feature 재사용을 위한 순수 board metric 함수가 구현됐다.
- `test/testBoardMetrics.js`가 board metric 계산과 원본 board mutation 방지를 검증한다.
- PVE room, heuristic AI player, reachable placement planner, placement decision log, dataset/export/evaluation, V4 parity와 Experimental PVE 경로가 구현됐다.
- Vite multi-page, page-local React shell, client/runtime/server TypeScript migration과 production Docker image가 main에 반영됐다.
- 자동 테스트 기준으로 PVP/PVE 핵심 gameplay와 production artifact는 고정돼 있다.
- 포트폴리오 시연 완료 판정은 현재 README와 Goal run 기록의 production/browser gate를 기준으로 본다. 추가 수동 2탭 검증은 release 전 보조 확인이다.

### 구현된 것

- [x] `createTetrisRuntime(...)` 도입
- [x] 기존 Canvas runtime bootstrap은 유지되며 `tetrisSingle.tsx`가 React HUD와 lifecycle을 조율
- [x] 기존 local/remote runtime 연결은 유지되며 `tetrisMulti.tsx`가 React HUD/overlay와 session lifecycle을 조율

### Legacy JavaScript implementation record

- [x] `[Legacy]` `src/client/pages/tetrisSingle.html`의 module script가 싱글 runtime bootstrap, DOM 조회와 keyboard input 연결을 구현했다.
- [x] `[Legacy]` `src/client/pages/tetrisMulti.html`이 local/remote runtime, authoritative snapshot, server bag과 match finish 화면 연결을 구현했다.
- [x] `[Legacy]` `src/client/pages/multiLobby.html`이 방 코드·상태·인원 표시와 create/join/leave UI 연결을 구현했다.
- [x] `[Legacy]` client core는 board 생성·충돌·고정·줄 삭제, move/rotation, T-Spin, combo/back-to-back, garbage 판정을 JavaScript 순수 함수로 구현했다.
- [x] `[Legacy]` client state/runtime은 piece queue·snapshot 직렬화·input queue·gravity·hold·line clear·Canvas render·sound·snapshot correction을 JavaScript 모듈로 구현했다.
- [x] `[Legacy]` browser network와 lobby는 `roomClient`, room/chat UI, `game:input`/bag/snapshot/match finish 흐름을 JavaScript로 구현했다.
- [x] `[Legacy]` server는 room/match/player state, authoritative input·ticker·game-over, session·rate limit, Socket/chat handler와 JSONL repository를 JavaScript로 구현했다.
- [x] `[Legacy]` PVE AI와 분석은 board metrics, placement generation/reachability/simulation/heuristic, placement JSONL·dataset/export/evaluation·JS/Python parity를 JavaScript 경로로 구현했다.
- [x] `[Legacy]` unit/integration/browser 회귀와 production artifact 검증을 구축해 위 gameplay·network·AI 구현을 고정했다.
- 위 작업은 완료된 구현 이력이다. 이후 migration은 동일 책임의 source를 `.ts`/`.tsx`로 옮긴 것이며, HTML은 mount/head 경계로 남기고 화면 lifecycle과 HUD 소유권만 TSX shell로 옮긴 것이다.
- [x] tick-tagged input queue 도입
- [x] `src/client/game/core/board.ts`에 보드 생성, 충돌, 고정, 줄 삭제 순수 함수 존재
- [x] `src/client/game/core/step.ts`에 `resolveMoveAttempt`, `resolveMoveIntent` 존재
- [x] `src/client/game/state/stateSerialization.ts`에 snapshot serialize/deserialize 보조 함수 존재
- [x] `src/client/game/state/pieceQueue.ts`에 7-bag/next queue 유틸리티 존재
- [x] `src/client/game/runtime/snapshotCorrection.ts`에 원격 snapshot 보정 판단 유틸리티 존재
- [x] `src/server/services/roomService.ts`에 room 생성/참가/퇴장/시작/종료/동기화 로직 존재
- [x] `src/server/services/matchService.ts`에 match 생성, player별 server bag chunk와 authoritative state 로직 존재
- [x] `src/server/sockets/multiplayerHandlers.ts`에 `room:create`, `room:join`, `room:leave`, `room:start`, `game:join`, `game:input`, `game:bag:request`, `disconnect` 흐름 존재
- [x] `src/server/sockets/chatHandlers.ts`에 `global:chat`, `room:chat` 흐름 분리
- [x] `src/client/net/roomClient.ts`에 room/chat/game 이벤트 adapter 함수 존재
- [x] 기존 방 UI 연결은 유지되며 `multiLobby.tsx`가 React 화면에 방 코드, 상태, player 수를 반영
- [x] 로비 채팅을 `global:chat` / `room:chat`으로 분리
- [x] 채팅 입력은 1초 1회 서버 rate limit과 plain text 렌더링 기준 적용
- [x] `game:input` 배관: 클라이언트 입력을 서버 검증 후 authoritative state에 적용하고 ack/snapshot 전송
- [x] `game:snapshot` 1차 배관 추가: 클라이언트 snapshot을 서버 검증 후 상대에게 전달했던 초기 단계 완료. 현재 gameplay 경로에서는 제거된 legacy 흐름이다.
- [x] `game:bag:request` / `game:bag:append` 1차 배관 추가: 서버가 player별 bag chunk를 생성해 room에 전달
- [x] `match:finish` 배관: server authoritative top-out 기준 승패 결과 broadcast. client `game:over` handler는 제거됐다.
- [x] 멀티플레이 garbage cancel / combo / back-to-back / T-Spin attack 규칙 1차 추가
- [x] `src/client/game/core/tSpin.ts`에 T-Spin lock 판정 pure function 추가
- [x] `src/client/game/core/attackState.ts`에 combo/back-to-back 상태 전이 pure function 추가
- [x] `src/client/game/core/garbage.ts`에 garbage cancel/apply/attack 계산 pure function 정리
- [x] 상대 보드 score/lines drift를 snapshot correction에서 보정하도록 수정
- [x] runtime 통합 테스트로 T-Spin, back-to-back, combo, 일반 line clear의 B2B reset이 `placementResult`에 반영되는지 검증
- [x] `npm test`로 roomService, matchService, multiplayerSocket, runtime, move step, snapshot correction 주요 흐름 검증 가능
- [x] `.gitignore`에 `node_modules/`, `.DS_Store`, `coverage/`, `dist/` 제외
- [x] server authoritative player state 초기화
- [x] `applyAuthoritativeInput()` 단일 public entry로 `move_left`, `move_right`, `soft_drop`, `rotate`, `hard_drop`, `hold` 처리
- [x] server lock 경로에서 line clear, score, combo, B2B, T-Spin, garbage cancel/apply, top-out 처리
- [x] `authoritativeTickerService`로 room별 gravity tick과 authoritative snapshot emit 처리
- [x] `game:authoritative:snapshot` 추가
- [x] 상대 보드는 authoritative snapshot만 적용하도록 변경
- [x] 내 보드는 prediction 우선, `gameOver` 또는 garbage 적용 snapshot만 제한적으로 full apply
- [x] client-driven `game:snapshot`, `game:garbage:attack`, `game:over` gameplay 경로 제거
- [x] `pendingGarbageLines` DTO로 incoming garbage 표시와 적용 correction 분리
- [x] server authoritative match finish 공통 helper 추가
- [x] 정상 gameOver와 `game:leave`에서 match cleanup 수행
- [x] roomId 충돌 재시도와 client sequence acknowledgment 추가
- [x] `src/client/game/core/boardMetrics.ts`에 `columnHeights`, `aggregateHeight`, `maxHeight`, `holes`, `bumpiness`, `completeLines` 계산 순수 함수 추가
- [x] `test/testBoardMetrics.js`로 board metric과 mutation 방지 검증
- [x] `placementGenerator`, `reachablePlacementPlanner`, `simulatePlacement`, `heuristicEvaluator` 기반 휴리스틱 PVE decision path 구현
- [x] `pveAiPlayerService`가 AI plan을 사람과 같은 authoritative input으로 실행
- [x] placement decision JSONL log, dataset exporter/evaluator, JS/Python parity 검증 경로 구현
- [x] 사용자 선택형 Experimental PVE V4 model 경로와 heuristic fallback 구현
- [x] Vite multi-page + page-local React shell + TypeScript client/runtime/server migration 반영
- [x] CSP/security headers, dependency hardening, production Docker image 반영

### 부분 완료

- [~] `src/client/game/runtime/tetris.ts`는 예전의 전역 싱글 파일 단계에서는 벗어남
- [~] `src/client/game/runtime/tetris.ts`는 여전히 크고 orchestration 외 책임이 남아 있음
- [~] RNG 주입 구조는 있음
- [~] 기본 RNG는 아직 `Math.random`
- [~] 로비와 멀티 게임 흐름은 자동 브라우저 회귀로 고정돼 있다. 공개 OCI 환경의 HTTPS와 same-origin Socket.IO smoke는 통과했으며 실제 두 브라우저 gameplay와 장시간 운영 smoke는 별도 확인 대상이다.
- [x] 내 보드 prediction/correction 정책은 sequence/ack·gravity timing 보강 후 rollback 전용 2탭 E2E 반복 검증을 통과함
- [x] `startMultiplayerGame()`이 bag request, authoritative snapshot과 match finish를 session 경계에서 처리한다.
- [x] `src/client/game/runtime/tetris.ts`에서 T-Spin 판정과 공격 상태 전이 일부를 core pure function 호출로 분리했다.
- [~] `placementResult.backToBack`은 현재 “이번 lock 이후 상태”가 아니라 “이번 공격 계산에 사용된 이전 B2B 상태”에 가깝다. 추후 필요하면 `backToBackBefore` / `backToBackAfter`처럼 의미를 명확히 나누는 정리를 검토한다.

### 아직 미구현

- [ ] 완전한 deterministic multiplayer
- [ ] 서버/클라이언트 완전 동일 deterministic replay
- [x] 상대 보드 line clear `presentationEffect` 처리
- [ ] `match:ready` 같은 명시적 준비 상태
- [ ] 방 목록, quick match, match 결과 화면

### 현재 판단

- 현재 구조는 "싱글 런타임 정리 + 멀티 로비 + server authoritative 멀티 MVP" 단계다.
- 실제 멀티 게임의 최종 진실 원천은 server authoritative state로 이동했다.
- 내 보드는 조작감을 위해 client prediction을 유지하고, 서버 snapshot은 gameOver/garbage 적용 등 제한된 상황에서만 full apply한다.
- shadow/debug 방향은 현재 main 우선순위가 아니다. 해결된 rollback 경로는 기존 회귀 테스트로 감시하고, 재현 증거 없이 debug 시스템이나 correction 방어를 추가하지 않는다.
- AI 쪽은 휴리스틱 PVE와 Experimental V4 체험까지 구현됐다. 새 AI 작업은 기본 PVE 정책 변경이 아니라 별도 승인된 실험·평가 질문에서 시작한다.
- 현재 `boardMetrics`는 core board 표현을 그대로 읽는 DOM-free 순수 함수라서 `src/client/game/core`에 둔다. 서버/클라이언트/AI가 더 넓게 공유하는 시점이 오면 `shared` 계층으로 이동할 수 있다.

### 2026-07-19 멀티 안정화 상태

#### P0: 간헐적 own board rollback — 해결, 회귀 감시

- 기존 증상:
  - 사용자가 조각을 lock 직전 위치까지 이동하거나 회전했을 때 own authoritative correction이 적용되며 직전 위치로 되돌아가는 현상이 간헐적으로 관찰됐다.
- 해결 판정:
  - 2026-07-16 gravity lock timing 정렬과 rollback E2E 강화 이후 알려진 재현 경로에서 rollback이 다시 관찰되지 않았다.
  - 현재 관찰·자동 회귀 기준으로 P0는 해결된 것으로 본다.
- 적용된 방어:
  - client input마다 단조 증가하는 `clientSequence`를 전송한다.
  - server player metadata의 `lastProcessedClientSequence`로 처리 완료 경계를 관리한다.
  - server acknowledgment 전 input이 있으면 own snapshot full correction을 보류한다.
  - 최신 acknowledgment보다 오래된 deferred snapshot은 폐기한다.
  - 같은 player의 input과 gravity mutation을 FIFO로 직렬 처리한다.
  - 중복·역순 sequence는 authoritative state 적용 전에 거부한다.
  - `PIECE_INDEX_MISMATCH`와 authoritative 내부 예외도 terminal result로 acknowledgment한다.
- 검증 근거:
  - 2026-07-19 관련 unit/integration 테스트 172개가 통과했다.
  - `e2e/multiplayerRollback.spec.js`를 5회 반복해 5/5 통과했다.
  - E2E는 Host/Guest 양방향 빠른 좌우 이동·회전·soft drop 1회·hard drop과 lock 이후 양쪽 board 수렴을 확인한다.
- 남은 회귀 위험:
  - key repeat 기반 soft drop 유지와 자연 lock 경계
  - 인위적인 latency/jitter와 pending input 중 reconnect
  - garbage·line clear·gameOver와 lock timing이 겹치는 조합
  - 위 항목은 현재 재현된 버그가 아니라 rollback E2E에서 직접 다루지 않은 조합이다. 재현 전에는 correction 조건이나 lock delay를 추가로 변경하지 않는다.
- 이 문제는 전체 rollback netcode 구현과 다르다. 현재 해결 범위는 stale authoritative snapshot이 정상적인 local prediction을 되감던 알려진 경로다.

#### P2: 입력별 full snapshot 전송 최적화

- 현재 구조는 authoritative input이 성공할 때마다 room에 full snapshot을 보내므로 소수 사용자 MVP에는 충분하지만 동시 room이 많아지면 board 복사, JSON 직렬화, 네트워크 전송 비용이 커질 수 있다.
- rollback 안정화 gate는 통과했다. 이 최적화는 동시 room 부하가 실제 병목으로 확인되거나 명시적으로 우선순위가 정해질 때 별도 작업으로 진행한다.
- 목표 전송 정책:
  - 매 input: sender에게 작은 `game:input:result` acknowledgment만 전송한다.
  - 일반 이동 상태: player별 최신 snapshot을 모아 약 100ms 주기로 trailing coalescing한다.
  - lock, line clear presentation, garbage 적용, gameOver: 즉시 full snapshot을 전송한다.
  - `PIECE_INDEX_MISMATCH`, `AUTHORITATIVE_INPUT_FAILED`, game join/reconnect: 즉시 correction snapshot을 전송한다.
  - 상대 client가 소비하지 않던 `game:input` relay는 제거됐다.
- 구현 시 지켜야 할 조건:
  - coalescing 구간의 마지막 authoritative state를 반드시 전송한다.
  - `presentationEffect` 같은 일회성 결과를 일반 snapshot 병합 과정에서 잃지 않는다.
  - own board는 local prediction으로 즉시 반응하고, 상대 보드는 주기적 authoritative snapshot으로 갱신한다.
  - rapid input 5개가 100ms 안에 들어오면 acknowledgment는 5개, 일반 movement snapshot은 최대 1개가 되는지 테스트한다.
  - lock/garbage/gameOver snapshot은 주기적 flush를 기다리지 않는지 테스트한다.

### 코드베이스 정리 실행 계획

- 상세 계획: `docs/maintenance/codebase-cleanup-plan.md`
- Goal 실행 프롬프트: `docs/maintenance/codebase-cleanup-goal-prompt.md`
- 상태: Phase 0~5 완료, 최종 검증 통과
- 순서: 확정된 dead leaf 삭제 → client local garbage 제거 → 미사용 input relay 제거 → 조건부 server inputLog 제거 → 남은 test setup 축소
- cleanup은 migration이나 새 기능과 섞지 않고, 각 단계를 독립 검증·커밋한다.

## Current Architecture and Responsibility Boundaries

### Page bootstrap

- HTML은 head, theme pre-paint, stylesheet와 React mount point만 유지한다.
- `src/client/pages/tetrisSingle.tsx`는 React HUD와 Canvas runtime mount, input lifecycle을 조율한다.
- `src/client/pages/tetrisMulti.tsx`는 공개 room/session 정보와 React HUD/overlay를 소유하고 `startMultiplayerGame(...)`을 연결한다.
- `src/client/game/entry/multiplayerGameSession.ts`는 local/opponent runtime, authoritative snapshot, server bag, placement log와 cleanup을 조율한다.
- `src/client/pages/multiLobby.tsx`는 room create/join/leave UI와 Socket.IO room 상태를 React 화면에 반영한다.

### Runtime layer

- `src/client/game/runtime/tetris.ts`
  - 현재 런타임 진입점은 `createTetrisRuntime(...)`
  - 내부에서 다음을 조율한다.
    - game state 초기화
    - input queue 소비
    - gravity 진행
    - engine 판정 호출
    - piece spawn/hold/seize
    - line clear sequencing
    - canvas/UI 반영
  - 반환값은 현재 runtime 제어 API 역할을 한다.
    - `init`
    - `enqueueInput`
    - `render`
    - `stop`
    - `destroy`
    - `getSnapshot`
    - `applySnapshot`
    - `appendServerBag`
    - `getServerBagRemainingCount`
    - `hideGameOver`
    - `showGameOver`
    - `runtime`

### Core engine layer

- `src/client/game/core/board.ts`
  - `createEmptyBoard`
  - `canPlacePiece`
  - `lockPieceOnBoard`
  - `clearFilledLines`
- `src/client/game/core/step.ts`
  - `resolveMoveAttempt`
  - `resolveMoveIntent`
- `src/client/game/core/tSpin.ts`
  - `isTSpinLock`
- `src/client/game/core/attackState.ts`
  - `resolveAttackState`
- `src/client/game/core/garbage.ts`
  - `calculateGarbageAttack`
  - `resolveGarbageCancel`
  - `applyGarbageLines`
- 현재 core는 순수 함수 중심으로 유지되고 있다.
- 이 방향은 맞다.

### State and snapshot layer

- `src/client/game/state/stateSerialization.ts`
  - `serializeGameState`
  - `deserializeGameState`
- `src/client/game/state/pieceQueue.ts`
  - `pickRandomPiece`
  - `ensureQueueFilled`
  - `takeNextFromQueue`
- `src/client/game/runtime/snapshotCorrection.ts`
  - `isSamePiece`
  - `shouldCorrectSnapshot`
- `shouldCorrectSnapshot`은 own authoritative snapshot correction 기준을 판정한다.
- 현재 멀티 gameplay의 주 snapshot은 서버가 만든 `game:authoritative:snapshot`이다.
- 상대 보드는 authoritative snapshot을 full apply한다.
- 내 보드는 prediction 우선 정책을 유지하며, 다음 경우에만 full apply한다.
  - `snapshot.phase === "gameOver"`
  - local phase가 `lineClearing`이 아니고, `pendingGarbageLines`가 감소했으며, server board가 local board와 다른 경우

### Server and room layer

- `src/app.ts`
  - TypeScript source 진입점이며 production은 compiled `dist/server/app.js`를 실행한다.
  - `src/server/init.ts`를 source `.js` specifier로 로드하며 NodeNext build가 compiled `init.js`를 만든다.
- `src/server/init.ts`
  - Express static server, HTTP server, Socket.IO server를 조립한다.
  - production static root는 `dist/client`다.
- `src/server/services/roomService.ts`
  - `Map` 기반 메모리 room 상태를 관리한다.
  - `createRoom`, `joinRoom`, `removePlayer`, `leaveRoom`, `startGame`, `leaveGame`, `syncRoom`, `finishGame`, `getRoomState`를 제공한다.
- `src/server/services/matchService.ts`
  - `Map` 기반 메모리 match 상태를 관리한다.
  - `createMatch`, `getMatchState`, `deleteMatch`, `appendPlayerBagChunk`, `getAuthoritativePlayerSnapshotDto`, `resetMatches`를 제공한다.
  - player별 `lastProcessedClientSequence`, `bagChunks`, `authoritativeState`를 갖는다.
- `src/server/services/authoritativeTickerService.ts`
  - room별 authoritative gravity ticker lifecycle을 관리한다.
  - 100ms interval에서 500ms 누적 기준으로 gravity step과 snapshot emit을 처리한다.
- `src/server/services/authoritativeMatchFinish.ts`
  - input 경로와 ticker 경로의 authoritative gameOver side effect를 공통 처리한다.
  - ticker stop, `match:finish`, `deleteMatch`, `game_over` log 저장을 한 곳에서 관리한다.
- `src/server/sockets/multiplayerHandlers.ts`
  - room/game Socket.IO 이벤트 입구다.
  - `room:create`, `room:join`, `room:leave`, `room:sync`, `room:start`, `game:*`, `disconnect`를 등록한다.
  - room 단위 join/broadcast를 수행한다.
- `src/server/sockets/chatHandlers.ts`
  - chat Socket.IO 이벤트 입구다.
  - `global:chat`, `room:chat`, `chat:result` 흐름을 담당한다.
  - 채팅 입력 검증, 1초 rate limit, room 채팅 권한 확인을 담당한다.

### Client network layer

- `src/client/net/roomClient.ts`
  - 브라우저 Socket.IO room adapter다.
  - create/join/leave/start 요청, room result/update/message 구독, global/room chat 송수신, game join/input/bag/authoritative snapshot/finish 함수를 제공한다.
  - 제거된 legacy gameplay source `game:snapshot`, `game:garbage:attack`, `game:over` 경로는 제공하지 않는다.

### 현재 구조에 대한 짧은 평가

- 구조는 이전보다 훨씬 좋아졌다.
- 특히 page bootstrap 분리와 runtime factory 도입은 큰 진전이다.
- 다만 `src/client/game/runtime/tetris.ts`는 아직 다음 책임이 남아 있다.
  - line clear sequencing
  - piece lifecycle 세부 흐름
  - 일부 state helper
  - runtime loop 세부 구현

## Gameplay, PVP, PVE, AI, and Logs

### 기본 원칙

- 서버 authoritative 방향을 유지한다.
- 클라이언트는 `action`을 보낸다.
- 서버는 room 상태와 match 상태를 관리한다.
- remote 화면은 결국 authoritative snapshot 또는 그에 준하는 state apply 결과를 보여준다.

### 현재 기준 MVP 정책

- MVP에서는 `seed`보다 `server bag`이 더 현실적이다.
- 의미:
  - 서버가 각 플레이어의 조각 순서를 소유한다.
  - 클라이언트의 RNG는 authoritative source가 아니다.
  - 클라이언트는 서버가 정한 bag/queue 또는 spawn 결과를 따른다.
- 이유:
  - 지금은 완전 deterministic loop가 아직 아니다.
  - 기본 RNG가 여전히 `Math.random`이다.
  - runtime 구조는 정리 중이고, 먼저 작동하는 멀티 MVP가 필요하다.

### 채팅 이벤트와 XSS 방어 정책

- 채팅 범위는 이벤트 이름으로 분리한다.
  - `global:chat`: 로비 전체 채팅 요청
  - `global:message`: 서버가 전체 socket에 broadcast하는 전체 채팅 메시지
  - `room:chat`: 현재 room 참가자에게만 보내는 채팅 요청
  - `room:message`: room 단위 시스템 메시지와 room 채팅 메시지
  - `chat:result`: 채팅 검증 실패 결과
- 채팅 도배 방지는 서버 socket 기준으로 먼저 적용한다.
  - 현재 MVP 규칙: 같은 socket은 1초에 1회만 채팅을 보낼 수 있다.
  - 이 제한은 global/room 채팅에 공통 적용한다.
- 사용자 입력 문자열은 HTML이 아니라 plain text로 취급한다.
  - 서버는 빈 메시지, 최대 길이, 권한, rate limit만 검증한다.
  - 서버는 사용자 메시지를 HTML로 만들지 않는다.
  - 클라이언트는 사용자 문자열을 `innerHTML`에 넣지 않고 `textContent` 또는 text node로 렌더링한다.
  - `<script>alert(1)</script>` 같은 입력은 실행 대상이 아니라 그대로 보이는 텍스트여야 한다.
- 추후 DB 저장이 생기면 저장 전/후에도 같은 원칙을 유지한다.
  - 저장 데이터는 plain text다.
  - 화면 출력 시점에는 반드시 DOM text API로 렌더링한다.

### action과 moveCause 규약

- 네트워크로 보내는 값은 `action`이다.
- 예:
  - `move_left`
  - `move_right`
  - `soft_drop`
  - `rotate`
  - `hard_drop`
  - `hold`
- `moveCause`는 엔진 내부 판정 문맥으로 유지한다.
- 예:
  - `horizontal`
  - `fall`
  - `rotate`
  - `hardDrop`
  - `spawn`

### snapshot 방향

- `snapshot`은 멀티 sync와 remote render를 위한 상태 복사본이다.
- 현재 멀티 gameplay의 기준 snapshot은 서버가 만든 `game:authoritative:snapshot`이다.
- 클라이언트가 만든 `game:snapshot` relay는 gameplay 경로에서 제거됐다.
- 상대 보드는 authoritative snapshot을 full apply한다.
- 내 보드는 client prediction을 우선한다.
- 내 playerId snapshot 처리 정책:
  - `pendingGarbageLines`는 표시용으로 갱신한다.
  - `phase: "gameOver"` snapshot은 full apply한다.
  - `pendingGarbageLines`가 감소했고 board가 달라진 snapshot은 server garbage가 실제 board에 적용된 결과로 보고 full apply한다.
  - local phase가 `lineClearing`이면 gameOver가 아닌 full apply는 막는다.
  - 단순 `pieceIndex` ahead만으로는 full apply하지 않는다.
- snapshot DTO에는 `pendingGarbageQueue`를 직접 노출하지 않는다.
- 표시용 scalar인 `pendingGarbageLines`만 포함한다.

### placementResult 의미

- `placementResult`는 조각 lock 1회에 대한 결과 기록이다.
- 현재는 runtime의 placement decision log 안에 포함되며, 다음 정보를 함께 담는다.
  - score 변화
  - line clear 결과
  - T-Spin, combo, back-to-back 기반 attack 계산 결과
  - pending garbage cancel/apply 결과
  - game over 여부
- 이 값은 AI 분석, replay 검증, 서버 authoritative 전환 시 client/server 결과 비교 후보 데이터다.

#### 주요 필드

- `linesCleared`
  - 이번 lock 이후 실제로 삭제된 줄 수.
- `scoreBefore`
  - 이번 lock 결과를 반영하기 전 점수.
- `scoreAfter`
  - 이번 lock 결과를 반영한 뒤 점수.
- `scoreDelta`
  - `scoreAfter - scoreBefore`.
  - 점수 drift 확인과 서버 검증에 사용하기 좋다.
- `isTSpin`
  - 이번 lock이 T-Spin으로 판정됐는지 여부.
- `combo`
  - 이번 attack 계산에 사용된 combo 값.
  - 저장될 다음 combo 상태와 같은 의미로 단정하지 않는다.
- `backToBack`
  - 현재 의미는 "이번 lock 이후의 B2B 상태"가 아니다.
  - 현재 의미는 "이번 공격 계산에 사용된 이전 B2B 상태"에 가깝다.
  - 예를 들어 Tetris 다음 일반 Double clear가 발생하면, 그 Double clear는 B2B를 끊는 역할을 하지만 해당 clear의 `placementResult.backToBack`만 보면 true일 수 있다.
  - 현재 테스트에서는 B2B reset을 "일반 line clear 직후 값"만으로 판단하지 않고, 다음 eligible clear에 B2B bonus가 붙지 않는지로 검증한다.
- `rawAttackLines`
  - combo/back-to-back/T-Spin 규칙을 반영한 원 공격량.
  - pending garbage cancel을 적용하기 전 값이다.
- `attackLines`
  - pending garbage cancel 후 실제 상대에게 보낼 공격량.
- `incomingGarbageLines`
  - 이번 lock 시점에 대기 중이던 incoming garbage 총량.
- `canceledGarbageLines`
  - 이번 공격으로 상쇄한 incoming garbage 줄 수.
- `appliedGarbageLines`
  - cancel 후 남아서 실제 보드에 적용된 pending garbage 줄 수.
- `gameOver`
  - 이번 lock 처리 결과로 game over가 발생했는지 여부.
  - top out뿐 아니라 garbage apply overflow도 포함될 수 있다.

#### 추후 정리 후보

- 서버 authoritative 전환 전에 필요하면 `backToBack` 의미를 더 명확한 필드로 나눌 수 있다.
  - `backToBackBefore`
  - `backToBackAfter`
  - `usedBackToBack`
- 이번 단계에서는 새 필드를 추가하지 않는다.
- 지금은 기존 runtime/log 의미를 문서화하고, 테스트 작성 시 혼동을 줄이는 것을 우선한다.

#### server authoritative 연결

- 서버가 나중에 placement 결과를 직접 계산하려면 `placementResult` 필드 의미가 client와 server에서 같아야 한다.
- 특히 다음 필드는 서버 garbage 판정 후보가 된다.
  - `rawAttackLines`
  - `attackLines`
  - `canceledGarbageLines`
  - `appliedGarbageLines`
- `scoreBefore`, `scoreAfter`, `scoreDelta`는 client 예측 점수와 서버 계산 점수의 drift를 확인하는 데 필요하다.
- `linesCleared`, `isTSpin`, `combo`, `backToBack`은 attack 계산의 입력/중간 상태 검증에 필요하다.

### 현재 멀티 진행 상태

- [x] 로비에서 `room:create` 요청 가능
- [x] 로비에서 생성된 roomId, 상태, player 수 표시 가능
- [x] 로비에서 `room:join` 요청 가능
- [x] 로비에서 `room:leave` 요청 가능
- [x] 서버에서 `disconnect` 발생 시 room player 제거 가능
- [x] Socket.IO room 단위 `room:updated`, `room:message` broadcast 가능
- [x] 멀티 게임 페이지에서 local/remote runtime 연결
- [x] local 입력을 `game:input`으로 서버에 전송하고, 서버가 room/player/action 검증 후 authoritative state에 적용
- [x] server authoritative snapshot 수신 후 상대 runtime full apply
- [x] `server bag`을 match/player별로 생성하고 클라이언트 runtime에 공급
- [x] `pieceIndex`를 snapshot/input에 포함하고, 오래된 입력이 현재 조각에 적용되지 않도록 제한
- [x] 같은 tick/pieceIndex에 과도한 입력이 쌓이지 않도록 runtime input queue에서 제한
- [x] 상대 보드는 `autoStart: false`로 두고 server authoritative snapshot으로만 갱신
- [x] 내 보드는 prediction 우선, pending garbage/gameOver/garbage apply snapshot만 제한적으로 correction
- [ ] 두 브라우저 탭 기준 create/join/start/play/finish/lobby 복귀 수동 회귀 검증
- [ ] 명시적 ready 흐름 도입 여부 결정
- [x] 서버 match 상태 초안
- [x] server bag 전달
- [x] 승패 판정과 match finish broadcast

## Authentication, Socket, and Security

- 인증은 client `playerId`나 `socketId`가 아니라 opaque session token과 서버가 보관한 session identity로 처리한다. token은 SHA-256 digest만 server memory에 남기며, active socket과 generation이 현재 session과 일치할 때만 mutation을 허용한다.
- `playerId`는 서버가 session에서 파생하는 공개 식별자이고, client payload의 `playerId`와 nickname은 권한 근거가 아니다. `socketId`는 연결 주소일 뿐 신원이나 room 권한의 원천이 아니다.
- 최신 Socket payload와 타입 계약은 `src/shared/socketContracts.mjs`, `src/shared/socketContractTypes.d.ts`를 단일 기준으로 둔다. 이 문서는 이벤트 이름과 소유권만 요약하며 payload 예시는 중복 유지하지 않는다.
- 핵심 흐름은 `room:create`/`join`/`leave`/`sync`/`start`, `game:join`/`input`/`bag:request`/`leave`, 그리고 server-to-client 결과·snapshot·finish다. legacy client-driven `game:snapshot`과 `game:over` handler는 없다.
- `game:authoritative:snapshot`의 optional `presentationEffect`는 구현 완료 상태다. line clear 효과는 runtime에서 중복 없이 소비하며 gameplay state의 원천은 계속 server authoritative snapshot이다.
- Zod schema, active-session 확인, rate limit, origin allowlist와 CSP를 server 경계에 적용한다. 채팅은 plain text/JSX text로 렌더링한다.

## Docker, CI, and Verification

### 현재 상태

- 이름: Goal 9D main 통합, OCI 단일 VM 공개 배포와 PostgreSQL single-sink 운영 완료. 안전 배포 자동화와 무중단 배포는 후속 계획

### 진행 현황

- [x] server authoritative PVP/PVE gameplay MVP 구현
- [x] own-board rollback 주요 재현 경로 E2E 회귀 고정
- [x] 휴리스틱 PVE AI와 authoritative input executor 구현
- [x] placement decision log, dataset/export/evaluation, JS/Python parity 경로 구현
- [x] 사용자 선택형 Experimental PVE V4 경로와 fallback 구현
- [x] Vite multi-page, React page shell, TypeScript client/runtime/server 전환
- [x] CSP/security headers와 dependency hardening 반영
- [x] production Docker image와 graceful shutdown 반영
- [x] Goal 11D workflow는 PR #1과 PR clean run을 거쳐 `main`에 반영됐으며, 이후 발견된 PVE timing 경계는 Goal 11E에서 별도로 안정화했다.
- [x] Goal 11E는 main과 origin/main에 반영됐다. timing-dependent PVE T-Spin E2E를 제거하고 pending-garbage authoritative/UI 일관성 검증을 유지했으며 hosted Fast/Docker와 동일 코드 Browser 연속 2회가 통과했다.
- [x] Goal 9A는 raw SQL migration, canonical identity와 parameterized PostgreSQL repository를 실제 PostgreSQL 17.10으로 검증한 뒤 main과 origin/main에 반영됐다. hosted [Migration CI #29994429680](https://github.com/Sleepingco/Tetris_multi/actions/runs/29994429680)의 Fast/Docker/Browser도 모두 green이다.
- [x] Goal 9A review에서 injective canonical serialization, PostgreSQL-safe text·64-byte identity와 whitespace-only SQL 거부, finite timestamp, strict loopback·ambient `PG*` 차단, explicit URL password와 migration bootstrap owner 검증을 고정했다. 최종 gate는 실제 PostgreSQL 6/6, Node 616 pass·기존 1 skip, artifact/release 각 1/1이며 production E2E는 같은 gameplay/client의 선행 36/36을 유지한다.
- [x] Goal 9B는 `GAME_EVENT_STORAGE=jsonl|postgres` single-sink, lifecycle schema v2, server UUID game identity와 1회용 authoritative human receipt, privacy allowlist projector, pool 4/in-flight 16, 3회·2.7초 retry와 3초 drain/8초 shutdown을 main에 통합했다. receipt replay와 retry 최악 경로 budget review 수정도 반영했으며, PR와 main의 Fast gate, Chromium PVP and PVE, Production container smoke가 모두 green이었다. 통합 시점에는 JSONL이 기본 sink였고 이후 OCI 운영 전환에서 PostgreSQL mode를 활성화했다.
- [x] Goal 9C는 Node stream/readline importer, dry-run, canonical projection·privacy·identity 재사용, 멱등 재실행, partial failure 복구와 completeness reason report를 구현해 main/origin에 반영했다. 통합 시점에는 synthetic fixture와 승인된 local JSONL copy만 PostgreSQL 17.10 test DB에서 검증했고, 이후 OCI 운영 전환에서 실제 JSONL import와 재실행 멱등성을 확인했다.
- [x] Goal 9D는 기존 세 hosted job을 보존한 채 실제 PostgreSQL 17.10 storage job, 외부 PostgreSQL과 source-less image의 production-like gate, synthetic backup/restore·retention rehearsal과 provider-neutral 운영 runbook을 구현했다. shutdown 결과를 안전 코드로 구분한 최종 `6775bfb`가 main/origin에 반영됐고 hosted 네 job이 모두 green이다.
- [x] OCI `VM.Standard.E2.1.Micro`에 Docker Compose와 Caddy 기반 구성을 배포했다. 공개 주소의 HTTP/2 `200`, 유효한 TLS, CSP/security headers와 same-origin Socket.IO handshake를 확인했다.
- [x] PostgreSQL 17.10을 internal Docker network와 TLS `verify-full`로 운영하고 JSONL 131건을 최초 inserted·재실행 duplicate로 검증했다. 실제 gameplay로 195행까지 증가했고 app 재시작 후에도 행 수가 보존됐으며 storage error는 없었다.
- [~] 현재 배포는 단일 VM·단일 app instance의 수동 운영이다. immutable image 배포 자동화, readiness 기반 traffic 전환, active room drain과 host 장애 대응은 아직 구현하지 않았다.

### 알려진 위험과 보류 범위

- `src/client/game/runtime/tetris.ts`는 여전히 크다. 다만 현재 병목은 기능 부재가 아니라 장기 유지보수 비용이다.
- room, match, session, limiter는 단일 Node process memory에 있다. 다중 instance나 restart persistence는 아직 목표가 아니다.
- JSONL은 local 분석과 rollback 원본으로 보존한다. production은 PostgreSQL 단일 sink로 전환했고 기존 JSONL import, 실제 gameplay write와 app restart 보존까지 확인했다. 자동 backup, 90일 retention과 용량 경고는 아직 운영 자동화하지 않았다.
- Experimental V4는 Human placement imitation 관찰용이다. 기본 PVE를 대체하거나 더 강한 gameplay AI라고 주장하지 않는다.
- pending garbage E2E는 적용 전후 authoritative sequence·piece index·board 변화와 같은 snapshot 경계의 UI 숫자·danger class 일치를 검증한다. lock 뒤 새 AI attack으로 pending이 다시 증가하는 정상 동작은 허용한다.
- T-Spin 판정은 `test/testTSpin.js`, authoritative placement scalar는 `test/testPlayerGameplayStep.js`, runtime placement log/attack 결과는 `test/testTetrisRuntime.js`의 결정론적 테스트가 담당한다. 자연 중력과 browser scheduling에 의존하는 PVE 7-bag T-Spin E2E는 gate에서 제거했다.
- Goal 11E의 hosted Fast/Docker와 Browser 연속 2회가 성공했다. 자연 중력과 browser scheduling에 의존하던 PVE 7-bag T-Spin E2E는 제거했고, T-Spin은 core·authoritative·runtime 결정론적 테스트로 보장한다. 후속 main에서도 hosted Fast/Docker/Browser가 모두 성공했다.
- WebKit/Firefox, TLS 인증서 자동 갱신·VM reboot 복구, 장시간 soak와 amd64 Docker run은 아직 별도 검증 대상이다. 외부 HTTPS/Caddy reverse proxy와 same-origin Socket.IO 기본 경로는 실제 공개 주소에서 확인했다.

### 현재 단계에서 하지 않을 것

- SPA 전환
- 문서 branch에서 PostgreSQL code/dependency/CI를 선행 구현
- PostgreSQL과 JSONL dual-write 또는 silent fallback
- Redis/Socket.IO adapter와 multi-instance 운영
- rollback netcode
- V4를 기본 PVE 또는 production gameplay AI로 승격
- 충분한 메모리·공유 상태·drain 계약 없이 blue-green/rolling 배포를 무중단이라고 주장하는 것

## Performance, Reliability, and Deployment Improvement Plan

### 조사 결론

현재 소수 room 환경에서 병목으로 입증된 항목은 없다. 성능 코드를 먼저
변경하지 않고 계측과 재현 가능한 부하 결과를 우선한다.

| 항목 | 현재 판정 | 다음 결정 |
| --- | --- | --- |
| 입력별 full snapshot | 실재하는 전송 증폭이며 첫 성능 최적화 후보 | 동시 room 부하에서 bytes·ack 지연이 증가할 때 coalescing |
| authoritative ticker | 실제 경과 시간 유실 가능성이 있는 정확성 문제 | 성능 최적화와 분리해 우선 수정 후보 |
| runtime placement 로그 | 2026-10-25 감사 A04에서 piece 단위 상한·완료 history 제거 로컬 적용 | 정상 로그 parity·synthetic soak 통과, 운영 장기 관찰은 남음 |
| PVE AI | 단일 decision은 현재 충분히 빠름 | 많은 PVE room에서 event-loop 지연이 확인될 때만 재검토 |
| PostgreSQL·React | 현재 병목 근거 없음 | 운영 측정 전 최적화하지 않음 |
| Canvas·로비 메시지 | 잠재 비용 | 실제 frame·메모리 문제를 재현한 경우에만 변경 |

현재 측정에서 일반 snapshot은 약 `1,533~1,992B`, line-clear effect 포함
snapshot은 약 `2,726~3,644B`다. PVP 지속 입력 가정의 전송량은 방당 약
`0.37~0.48MB/s`이며 Zod snapshot 검증 p50은 약 `10µs`다. 전송량 증폭은
사실이지만 board 복사와 Zod 자체는 아직 병목으로 측정되지 않았다.

PVE heuristic decision은 후보 `34~38개`에서 p50 `0.67~0.79ms`,
p95 `0.90~1.32ms`, p99 `1.37~1.97ms`였다. 동일한 `metricsBefore` 계산을
후보 밖으로 옮겨 얻을 예상 절감은 decision당 약 `0.03ms`이므로 현재는
worker pool이나 추가 abstraction을 만들지 않는다.

### 1. 부하 측정 gate

1. production 사용자 traffic이 아닌 격리 환경에서 동일한 fixture·시간·입력률로
   `1`, `10`, `50`개 room을 각각 3회 이상 실행한다. `50` room은 수용량
   약속이 아니라 stress 관찰값이다.
2. room별 `snapshot count/bytes`, input acknowledgment p50/p95/p99,
   event-loop delay, wall-clock 대비 tick drift, CPU, RSS, network와
   runtime log 길이를 함께 기록한다.
3. 먼저 1-room 기준선과 증가 기울기를 문서화하고 목표치를 정한다. 목표치를
   넘는 항목만 별도 branch에서 수정하며 최적화 전후 같은 fixture를 비교한다.

#### OCI 부하 테스트 환경 구성 계획

첫 목표는 OCI의 단일 인스턴스에서 실제 PVP 입력을 처리하고, 부하 단계별 입력
응답 시간과 서버 자원 사용량을 같은 시간축에서 확인하는 것이다.

| 위치 | 구성과 역할 |
| --- | --- |
| OCI 게임 실험 VM | 별도 Compose 프로젝트에서 Caddy·게임 서버·테스트 PostgreSQL을 실행한다. 첫 기준선은 [운영 Compose](../../compose.production.yml)의 앱 `320m`, DB `256m`, Caddy `96m` 제한을 사용한다. VM shape과 실제 CPU·RAM은 실행 기록에 남긴다. |
| OCI 도구 VM | `socket.io-client` 러너는 터미널에서 필요할 때 실행한다. Prometheus와 Grafana는 Compose로 실행한다. Prometheus는 게임 서버의 지표를 수집하고, Grafana는 Prometheus에서 읽는다. |
| Mac | SSH로 러너를 시작하고 SSH 터널을 통해 브라우저에서 Grafana를 본다. 같은 리전의 OCI 러너가 측정한 왕복 시간은 해당 네트워크 경로의 결과로 기록한다. |

게임 트래픽은 실험 도메인의 Caddy HTTPS를 거친다. 게임 실험 VM의 OCI 네트워크
보안 그룹에서 부하 발생기와 필요한 관리 접속만 허용한다. Prometheus scrape는
별도 비공개 포트를 통해 도구 VM에서만 접근하게 하고, Grafana 포트는 도구 VM의
loopback에 게시한다. PostgreSQL은 Compose 내부 네트워크에 두고, 테스트 DB·볼륨·
인증 정보와 가상 플레이어 이벤트는 운영 및 사람 학습 데이터와 분리한다.
[OCI 네트워크 보안 그룹](https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/networksecuritygroups.htm) ·
[Docker 포트 게시](https://docs.docker.com/engine/network/port-publishing/).

| 단계 | 작업 | 완료 기준 |
| --- | --- | --- |
| 1. 실험 환경 | 별도 Compose 설정과 환경변수 예제를 준비한다. 앱 이미지 digest를 고정하고 테스트 DB에 기존 migration을 적용한다. Prometheus 설정과 Grafana 데이터 소스·대시보드를 파일로 관리한다. | Compose 설정 검증, DB readiness, 실험 URL의 HTTPS·Socket.IO 연결, Prometheus target `UP`, Grafana의 시계열 표시와 접근 경계를 확인한다. |
| 2. 서버 계측 | Node `perf_hooks`와 Prometheus 계측으로 입력 결과, 큐 대기, tick 간격·건너뜀·실제 경과 시간 대비 오차, 이벤트 루프 지연, 활성 경기, snapshot 수와 payload bytes를 기록한다. 앱과 도구 VM의 CPU·RSS, 컨테이너 재시작 및 실제 네트워크 송수신량도 수집한다. | 입력과 경기 수를 바꾸면 지표가 따라 변한다. snapshot payload bytes와 실제 네트워크 bytes를 구분하고, 지표 라벨은 mode·결과처럼 값의 종류가 제한된 필드로 둔다. |
| 3. PVP 러너 | 실제 세션·방 생성·참가·시작 흐름을 사용한다. 현재 snapshot과 공용 게임 규칙에 맞춰 `pieceIndex`, `clientSequence`, `expectedTransform`을 채우고, 경기 종료 후 재시작한다. | 한 방에서 시작부터 종료·정리까지 확인한다. 보낸 입력과 응답을 연결하고, timeout·규칙 거부·rate limit·실제 조작 적용·입력 직전 자동 고정을 구분한다. 입력 처리 후 선택한 상태 체크포인트에서 서버와 가상 클라이언트가 수렴하는지 확인한다. |
| 4. OCI 기준선 | 아래 부하표대로 각 단계 3회 이상 실행한다. 예열 2분, 집계 5분, 종료 후 정리 확인을 초기 조건으로 사용한다. | 실행별 JSON과 시간축이 맞는 Grafana 그래프를 남긴다. 목표 부하와 실제 발생 부하를 대조하고, 미달 원인을 분류한다. |

| 동시 PVP 방 | 가상 플레이어 | 목표 입력 시도/s |
| ---: | ---: | ---: |
| 1 | 2 | 10 |
| 10 | 20 | 100 |
| 50 | 100 | 500 |

플레이어당 초당 5회는 첫 실험의 가정이다. 응답 속도 때문에 목표 송신률이
가려지지 않도록 예약 시도·실제 송신·응답 완료·조작 적용을 따로 집계한다.
[세션 제한](../../src/server/services/socketRateLimitService.ts)의 신규 세션은 IP당
분당 20회다. 측정 전에 정상 제한 안에서 세션을 나눠 준비하고, 이후 반복에서는
허용되는 기존 자격 증명으로 세션을 재개한다. 경기 교체 시간과 실제 활성 경기 수도
함께 기록한다. 애플리케이션 왕복 지연은 러너에서 `game:input` 송신부터 대응하는
`game:input:result` 수신까지, 큐 대기와 게임 처리 시간은 서버 내부에서 잰다.
[Socket.IO 부하 테스트](https://socket.io/docs/v4/load-testing/) ·
[Prometheus 계측 가이드](https://prometheus.io/docs/practices/instrumentation/) ·
[Grafana 프로비저닝](https://grafana.com/docs/grafana/latest/administration/provisioning/).

- **실행 기록**은 Git SHA·이미지 digest·VM shape·리전·입력 시드·전송 방식·
  측정 구간, 입력 p50/p95/p99, 응답 누락·거부 사유, 실제 적용률, 자원 추이를 포함한다.
- **판정**은 먼저 1방 기준선으로 초기 목표를 정하고, 10·50방 측정 전에 고정한다.
  러너의 CPU나 송신 지연으로 목표 부하가 미달된 실행은 서버 수용량 산정에서 제외한다.
  결과는 측정한 조건에서 기준을 만족한 최대 관측 방 수로 보고한다.
- **중단과 정리**는 앱 재시작·OOM·DB readiness 실패가 발생하면 러너를 먼저 멈추고
  마지막 지표와 로그를 보존하는 순서로 한다. 실험 Compose만 정지한다. 별도 VM의
  OCI shape 가용성과 요금은 리소스를 만들기 전에 확인한다.

### 2. Ticker 시간 정확성

- production ticker는 고정 `tickMs`가 아니라 monotonic clock의 실제 경과
  시간을 누적해야 한다.
- async callback이 겹친 동안의 시간도 버리지 않고 다음 처리에 넘긴다.
- 이미 구현된 accumulator 잔여 시간 보존은 유지하고, 한 callback의 catch-up
  step 수에는 상한을 둬 event loop 독점을 막는다.
- injected clock으로 지연, overlap, 잔여 delta, catch-up 상한과 mutation
  중복 없음을 결정론적으로 검증한다.

이 항목은 현재 사용자 장애로 확인된 것은 아니지만 부하 시 gameplay 시간이
느려질 수 있는 정확성 문제이므로 snapshot 최적화보다 먼저 별도 버그 수정
후보로 다룬다.

### 3. Runtime placement 로그 상한

- 기존 누적 `inputLog` 전체 재필터링은 [감사 A04](../../docs/maintenance/repository-audit-patch-plan.md#6-로컬-실행-결과-2026-10-25)에서 piece buffer와 독립 sequence로 바꿨다. 완료 placement history는 runtime에 보관하지 않는다.
- 정상 처리 시도·hold·보정·줄 삭제의 v3 로그 3개가 HEAD와 bytes 동일하다. 5,000 placement의 synthetic 실행에서 완료 input 기록 0과 GC 후 heap 약 11.40~11.42 MB를 확인했다.
- 한 조각 1,024건/128 KiB와 미확정 전송 버퍼의 상한 초과는 잘린 정상 로그로 저장하지 않고 수집 오류로 알린다. schema·timestamp 의미·원본 데이터는 유지한다.
- 운영 적용은 아직 하지 않았다. 실제 장시간 사용자 경기와 정상 플레이의 상한 도달 빈도는 배포 후 별도로 관찰한다.

### 4. Snapshot coalescing 조건

- 기존 `P2: 입력별 full snapshot 전송 최적화`의 계약을 재사용한다.
- 매 input acknowledgment는 유지하고 일반 movement snapshot만 약 `100ms`
  trailing coalescing한다.
- lock, line clear presentation, garbage 적용, gameOver, reconnect와 correction
  snapshot은 즉시 전송한다.
- 마지막 authoritative state와 일회성 `presentationEffect`가 유실되지 않는
  회귀 테스트가 선행돼야 한다.
- 구현 gate는 부하 측정에서 snapshot bytes, acknowledgment latency 또는
  event-loop delay가 실제 목표치를 넘은 경우로 제한한다.

### 5. 현재 하지 않을 최적화

- AI worker pool 또는 AI service 분리
- React memoization 확대와 Context/state manager 추가
- Canvas 부분 redraw
- PostgreSQL canonical hash·retention query micro-optimization
- 로비 메시지 pagination/상한

위 항목은 profiler나 재현 가능한 장애가 생길 때 다시 판단한다.

### 6. 배포 안정화와 무중단 배포 경계

현재 OCI VM은 RAM 약 `954MiB`이고 app `320MiB`, PostgreSQL `256MiB`,
Caddy `96MiB` 제한을 사용한다. app 두 개를 동시에 두면 limit 합계만
`992MiB`가 되어 OS 메모리도 남지 않는다. room, match와 session도 단일
Node process memory에 있으므로 현재 구조의 container 교체는 진행 중인
Socket.IO 경기를 보존하지 못한다. 따라서 지금 상태를 진정한 무중단 배포라고
부르지 않는다.

첫 운영 관찰값은 app 약 `30.94MiB`, PostgreSQL 약 `55.64MiB`, Caddy 약
`15.77MiB`, VM available memory 약 `434MiB`, swap 사용 약 `83MiB`였다.
이는 한 시점의 값일 뿐 peak headroom이나 두 app 동시 실행 안전성을 증명하지
않으므로 blue-green 승인 전 별도 부하 측정이 필요하다.

#### 단계 A — planned drain + 안전한 짧은 중단 배포

1. hosted CI가 green인 immutable image digest와 이전 rollback digest를 고정한다.
2. DB migration은 기존 app과 호환되는 forward/expand 변경만 먼저 적용하고,
   DB와 현재 event sink를 backup한다.
3. 최소 maintenance/readiness 경계를 추가해 신규 room create/join/start를
   차단하고, active room/match가 `0`이 될 때까지 bounded drain한다.
4. event producer를 정지하고 기존 PostgreSQL in-flight write를 drain한 뒤
   app을 정상 종료한다.
5. app만 새 digest로 교체하고 liveness와 storage readiness를 모두 확인한다.
   PostgreSQL과 Caddy는 불필요하게 재시작하지 않는다.
6. HTTPS, same-origin Socket.IO, Single/PVP/PVE와 event 저장을 smoke한 뒤
   실패하면 이전 digest로 즉시 복귀한다.

이 단계의 목표는 장애 시간을 예측·제한하고 rollback을 확실히 하는 것이며
무중단을 주장하지 않는다.

#### 단계 B — 조건부 near-zero HTTP 전환

- image는 VM 밖의 CI에서 build하고 immutable digest로 pull해 VM build 부하를
  없앤다.
- 메모리 실측에서 OS·PostgreSQL·Caddy·blue·green을 동시에 실행할 안전한
  headroom이 확인되거나 VM 용량을 늘린 경우에만 두 app을 띄운다.
- green readiness 성공 뒤 Caddy가 신규 연결만 green으로 보내고, blue의 기존
  HTTP/WebSocket 연결은 room 종료 또는 명시적 drain timeout까지 유지한다.
- Caddy config reload는 기본적으로 기존 WebSocket을 닫을 수 있으므로
  `stream_close_delay`, release-aware affinity와 reconnect가 원래 instance로
  돌아가는지까지 검증한다.
- 이 단계는 새 HTTP 요청의 중단을 줄일 뿐, process memory에 있는 active match
  보존까지 검증하기 전에는 전체 서비스 무중단이라고 부르지 않는다.

현재 `VM.Standard.E2.1.Micro` 자원에서는 단계 B를 기본안으로 사용하지 않는다.

#### 단계 C — 실제 무중단 배포

- 최소 두 app instance와 이를 감당할 별도 VM 또는 충분한 메모리를 준비한다.
- 신규 연결의 green 전환과 blue의 active room drain을 지원한다.
- 배포 중 reconnect와 active match까지 보존하려면 shared session/room/match
  state, sticky routing 또는 Socket.IO adapter와 version-compatible protocol이
  선행돼야 한다.
- DB migration은 `expand → 양 버전 호환 → traffic cutover → contract` 순서로
  수행한다.
- 단일 OCI VM 장애까지 견디려면 app과 DB의 장애 영역·backup/restore도 분리해야
  한다.

#### 배포 완료 기준

- 단계 A는 외부 probe로 실제 중단 시간을 기록하고 새 app readiness 이후
  network error와 `5xx`가 없는지 확인한다. 측정 전에는 중단 시간을 보장하지 않는다.
- 단계 B의 endpoint near-zero를 주장하려면 전환 중 연속 HTTPS probe에
  network error와 `5xx`가 없어야 한다.
- 단계 C의 gameplay 무중단을 주장하려면 기존 Socket.IO 연결과 진행 중
  PVP/PVE의 board·sequence가 끝까지 유지돼야 한다.
- event 누락·중복·idempotency conflict가 없고 shutdown 뒤 DB pool connection이
  `0`이다.
- old/new image digest, Caddy 전환 시점, health/readiness, exit code와
  `OOMKilled=false`를 기록한다.
- 새 version smoke 실패 시 DB row를 삭제하지 않고 이전 image와 호환 설정으로
  rollback할 수 있다.

## Data Storage Plan and Next Work

### 바로 해야 할 일

1. 운영 backup과 retention 자동화
   - 보존한 import 전 backup과 restore rehearsal을 기준으로 정기 `pg_dump`, backup checksum·복구 점검, 90일 retention dry-run과 disk 70%/85% 경고를 설계한다.
2. 운영 recovery 기준선 확장
   - 현재 image와 JSONL rollback 원본을 보존하고 Caddy/TLS 자동 갱신, VM reboot 후 app/PostgreSQL 자동 복구와 backup restore를 다시 확인한다.
3. 성능·배포 후속 gate
   - 위 부하 측정과 ticker 정확성 수정부터 진행하고, 무중단 배포는 단계 B/C 선행조건이 충족된 경우에만 별도 Goal로 연다.
4. `PLAN.md` 단일 기준성 유지
   - 실행 결과는 각 `runs/goal-*`에 남기고 현재 우선순위만 이 섹션에서 갱신한다.

### 이후 단계

- [x] Goal 11E는 main/origin/main에 반영됐고 hosted Fast/Docker 및 Browser 연속 2회가 통과함
- [x] portfolio trailing whitespace와 PLAN 상태 정정 뒤 후속 main의 Fast/Docker/Browser green을 확인함
- [x] Goal 9A 설계와 local schema/migration/repository 구현·검증, main/origin/main 통합과 hosted Fast/Docker/Browser green
- [x] Goal 9B 설계·구현·검증과 main/origin 통합
- [x] Goal 9C JSONL backfill 구현·검증과 main/origin 통합
- [x] Goal 9D local PostgreSQL CI/release/Docker gate 구현·검증
- [x] Goal 9D main/origin 통합과 hosted 네 job의 cache-independent clean run 검증
- [x] OCI 단일 VM Docker Compose/Caddy 구성과 공개 app + HTTPS 기준선 배포
- [x] PostgreSQL provisioning, JSONL 멱등 import, single-sink cutover와 실제 gameplay/restart row 보존
- [~] maintenance window 기반 app 교체와 rollback 근거 보존. 이전 image로 실제 rollback하는 rehearsal은 미실행
- [ ] 정기 PostgreSQL backup/restore, 90일 retention과 용량 경고 자동화
- [ ] 자원·상태 공유 선행조건이 충족될 때만 near-zero/무중단 배포 Goal 승인
- [ ] Goal 9D 이후 DB dataset read-source가 필요할 때만 Goal 10 재개
- [ ] 유지보수 이득이 분명해지면 Goal 8D test/e2e/scripts TypeScript 정리 재검토
- [ ] Human 배치 선택·조작/리듬 학습 후보의 결합 실행과 gameplay 성능을 별도 실험·benchmark로 검증. 현재 정책과의 비교는 가능하나 배치 선택 목표를 대신하지 않음
- [ ] LLM 코칭 리포트는 분석 지표와 사용자-vs-AI 비교 결과가 준비된 뒤 별도 승인으로 검토

## Known Risks and Deferred Work

### production hardening 이후

- [x] Goal 11D PR 원격 실행 증거와 main 반영
- [x] main push에서 확인된 PVE timing failure는 Goal 11E에서 deterministic coverage로 재배치하고 hosted CI green을 확인함
- [x] portfolio trailing whitespace와 PLAN 상태 정정 뒤 hosted Fast/Docker/Browser green을 확인함
- [x] Goal 9A main 통합과 hosted Fast/Docker/Browser green
- [x] Goal 9B runtime PostgreSQL 검증과 main 통합
- [x] Goal 9C JSONL import/completeness 검증과 main 통합
- [x] Goal 9D local PostgreSQL CI/release/Docker 검증
- [x] Goal 9D hosted PostgreSQL 포함 네 job과 cache-independent clean run 검증 및 main 통합
- [x] OCI 단일 VM의 공개 HTTPS/Caddy와 same-origin Socket.IO 기준선 운영 확인
- [x] production PostgreSQL single-sink, JSONL import·실제 write·app restart 보존과 최초 backup/restore rehearsal
- [ ] 정기 backup/retention·disk alert와 VM reboot recovery 검증
- [ ] ticker wall-clock 정확성 수정과 1·10·50 room 부하 계측
- [ ] 현재 VM에서는 안전한 짧은 중단 배포를 우선하고, true zero-downtime은 다중 instance·상태 공유 뒤 재검토
- [ ] WebKit/Firefox와 장시간 soak가 필요해지는 시점에 별도 browser matrix 추가
- [ ] Goal 9D 이후 DB export/read-source 전환이 필요하면 Goal 10 재검토
- [ ] deterministic seed/replay 고도화
- [ ] 사용자 행동과 PVE AI 선택 비교 리포트 고도화
- [ ] LLM 기반 코칭 리포트 추가 검토

### 운영과 검증

- [x] `start` script
- [x] `test` script
- [x] `dev` / `dev:server` script
- [x] `build` script
- [x] `env` / `port` 기본 경계 정리
- [x] disconnect 기반 room cleanup
- [x] production Docker health check
- [ ] TTL 또는 오래된 room cleanup
- [x] 공개 OCI 주소의 external TLS/Caddy reverse proxy와 same-origin Socket.IO smoke
- [ ] TLS 자동 갱신·VM reboot·장시간 운영 recovery 검증
- [x] PostgreSQL production event sink, JSONL import와 최초 backup/restore 증거
- [ ] 정기 PostgreSQL backup/retention과 용량 경고 자동화
- [x] GitHub-hosted CI에서 Fast, Docker, Browser가 모두 성공

### AI 원칙

- AI는 DOM이 아니라 game state를 읽는다.
- AI 출력은 사람과 같은 `action` 형식을 사용한다.
- 현재 구현된 AI 기반은 `boardMetrics`, reachable placement planning, simulation, heuristic evaluation, PVE AI Player다.
- PVE AI는 추천 코치가 아니라 실제 AI 상대다.
- production 기본 PVE는 heuristic이다.
- V4는 사용자 선택형 Experimental PVE와 offline Human imitation 분석용이다.
- Python AI 서버와 강화학습은 현재 범위가 아니며, 별도 gameplay 목표와 benchmark가 생긴 뒤 검토한다.
- LLM은 보조 설명 계층이다.
- LLM 입력은 원본 게임 로그 전체가 아니라 요약 통계, 주요 실수 장면, PVE AI 선택 행동, 사용자 행동 차이를 중심으로 구성한다.
- LLM이 판단을 대신하지 않는다. 판단은 휴리스틱/ML 분석 계층에서 만들고, LLM은 그 결과를 자연어로 설명한다.

### Existing Docs Note

- `ROADMAP.md`: 상위 방향 문서였음. 핵심 방향은 이 문서에 흡수했다.
- `PROTOCOL.md`: 멀티 철학은 유지하되, MVP 기준은 `seed`보다 `server bag`으로 수정 반영했다.
- `PHASE1_PLAN.md`: 오래된 계획서 성격이 강해서 "진행 현황"과 "다음 액션"으로 흡수했다.
- 가능하면 이후에는 이 `PLAN`을 기준으로 유지하고, 나머지 문서는 보조 기록 또는 아카이브로 두는 편이 좋다.

## Migration Baseline Gate (2026-07-17)

### 범위와 현재 구조

- 현재 기준 기술은 Vanilla JS + Express + Socket.IO + Node 내장 테스트 + Playwright다.
- 싱글은 local runtime이 입력, 중력, hold, next queue, score, line clear와 game over를 소유한다.
- PVP/PVE의 최종 gameplay state는 서버 `authoritativeState`이며, input, ticker, snapshot, garbage와 game over 경로를 공유한다.
- Python placement parity와 JSONL 분석 경로는 main의 기존 결과를 그대로 보존한다.
- Goal 0은 게임 규칙, Socket.IO protocol, 로그 schema와 migration dependency를 변경하지 않는다.

### 기준선 관찰력

- 싱글 Playwright characterization은 테스트 전용 고정 RNG로 비정사각형 T 조각을 준비하고 Playwright clock으로 자동 중력을 분리한다.
- 이동, 회전과 soft drop은 각각 불투명 T 조각의 Canvas cell 좌표 변화로 검증하며, hard drop은 하단 고정 cell과 화면 score 증가로 검증한다. 키 입력 호출 자체는 성공 증거로 사용하지 않는다.
- PVP rollback gate는 첫 burst 4개와 전체 6개 입력이 실제 outgoing `game:input` frame으로 송신된 뒤 board 수렴과 안정성을 판정한다.
- 수렴한 PVP board는 서로 다른 authoritative snapshot tick 2회 동안 이전 fingerprint로 돌아가지 않아야 한다.
- rollback과 싱글 test를 각각 5회 반복했으며 10/10이 통과했다.
- 전체 Playwright 15/15와 `bash scripts/verify.sh`의 Node test 542개 중 541개 통과, 1개 skip이 확인됐다.

### Codex-managed worktree 호환성 예외

- `.codex`가 포함된 절대 경로를 Express `send`가 dotfile 경로로 판단해 `/`가 404가 되는 preflight 실패를 확인했다.
- 사용자 승인에 따라 root `sendFile()`만 상대 경로와 기존 `STATIC_ROOT` 옵션을 사용하도록 변경했다.
- `dotfiles: "allow"`, redirect, Playwright readiness 우회와 서버 구조 변경은 적용하지 않았다.
- 동일 `.codex` worktree에서 `/`, `/pages/index.html`, `/styles/style.css`가 모두 HTTP 200을 반환했다.

### 완료 판단과 남은 위험

- Chromium local 고정 시나리오에서는 known own board rollback이 재현되지 않았다.
- packet loss, 높은 외부 latency, 장시간 soak와 다른 browser engine은 아직 검증하지 않았다.
- Goal 0 merge 후 main에서 같은 gate를 재검증하기 전에는 Goal 1을 시작하지 않는다.

## Migration Goal 1 Gate (2026-07-20)

### 실행·빌드 경계

- 기준은 Goal 0가 반영된 clean local main이다.
- Node는 `.nvmrc`와 `engines`에서 `24.18.0` 계열로 고정했다.
- 개발은 `npm run dev:server`와 `npm run dev`를 분리하고, Vite가 `/socket.io`를 Express/Socket.IO로 proxy한다.
- production은 `npm run build`가 `dist/client`를 만들고 기존 `npm start`가 그 결과만 제공한다. start가 build나 Vite 설치를 암묵적으로 수행하지 않는다.
- Vite input은 index, lobby, single, multiplayer 네 HTML이며 root click navigation을 유지한다.

### TypeScript 공존 경계

- client, server와 test는 별도 `tsconfig`에서 검사하고 기존 JavaScript는 `allowJs: true`, `checkJs: false`로 유지한다.
- 새 TypeScript에는 strict 검사를 적용했으며 기존 server/test JavaScript 전체가 strict 전환됐다고 간주하지 않는다.
- client leaf인 theme module 하나만 `.ts`로 옮겼다. React, root `type: module`, typed Socket contract와 server 전체 변환은 포함하지 않았다.

### 검증과 남은 위험

- Node 24 clean install, typecheck, build와 Node test를 포함한 `bash scripts/verify.sh`가 통과했다. Node test는 542개 중 541개 통과, 기존 조건부 1개 skip이다.
- 전체 Playwright 최종 재실행은 16/16 통과했다. 첫 전체 실행에서 기존 PVE timing assertion 1건이 실패했으나 단독 재실행, 전체 재실행과 3회 반복이 모두 통과해 코드 변경 없이 timing 변동 위험으로 기록했다.
- production dependency만 설치한 runtime에서 `/`, 네 page, CSS/JS/MP3와 Socket.IO client를 HTTP 200으로 확인했고 source map 요청은 404였다.
- production build를 실제 브라우저 세 탭에서 수동 검증했다. root→single과 root→lobby, 두 탭 PVP 생성·참가·시작·입력, heuristic PVE 시작·종료·로비 복귀가 통과했다.
- theme/sound 토글, Canvas 렌더, hashed CSS와 세 MP3 resource를 확인했고 세 탭의 browser console error는 0개였다.
- Goal 1은 merge gate에서 멈추며 push, main merge와 Goal 2는 별도 승인 전 수행하지 않는다.

## Migration Goal 2 Gate (2026-07-20)

### Player session과 reconnect 계약

- 기준은 Goal 1이 반영된 main이다.
- 서버는 256-bit CSPRNG opaque token과 UUID playerId를 발급하고 token은 SHA-256 digest만 memory session에 저장한다.
- session record는 token digest, generation, active socket, canonical nickname과 최초 발급 기준 8시간 절대 만료만 소유한다. room membership은 계속 `roomService`가 단일 진실 원천이다.
- client는 versioned JSON credential 하나를 sessionStorage에 원자 저장한다. Socket.IO auth callback은 연결할 때마다 최신 값을 읽고 `session:ready`가 된 active socket만 회전 credential을 기록한다.
- reconnect는 token과 generation을 동기적으로 회전하고 newest socket wins로 이전 socket 권한을 즉시 폐기한다. active socket이 없을 때만 직전 token을 60초 안에 한 번 recovery할 수 있다.
- client는 Socket.IO disconnect reason을 구독자에게 전달한다. `io server disconnect`는 자동 재연결되지 않는 terminal 상태로 안내하고 stale page의 credential은 삭제하지 않으며, transport 단절만 기존 재연결 UI를 사용한다.
- disconnect는 30초 grace를 적용한다. lobby는 reconnect마다 `room:sync`, game은 `game:join`을 다시 실행하며 최신 authoritative match로 runtime을 재생성한다. grace가 끝나면 waiting membership을 제거하고, playing match는 `disconnect_timeout` 결과를 먼저 전송한 뒤 loser를 제거해 승자가 waiting room을 재사용할 수 있게 한다.
- partial, malformed, invalid, expired와 replayed credential은 신규 identity로 조용히 대체하지 않는다. client는 terminal credential 오류에서 identity와 저장 room을 지우고 무자격 신규 연결을 최대 한 번만 시도한다.

### Socket mutation과 공개 경계

- create/join/sync/start/leave, game join/input/bag/placement log/leave와 global/room chat의 identity는 모두 active socket session에서 파생한다. client payload의 playerId와 nickname은 인증 근거로 사용하지 않는다.
- 모든 mutation은 active 연결에서만 전송하고 disconnect 때 Socket.IO reconnect send buffer를 비운다. queued game input과 async placement log는 실제 state/log side effect 직전에 active socket과 generation을 다시 확인하며, 이전 generation 요청은 resume 뒤 적용하지 않는다.
- socket별 `game:input` outstanding 상한은 120개다. 121번째 요청은 side effect 없이 거부하고 완료·실패·disconnect에서 counter를 정리한다.
- create/join은 기존 membership을 먼저 검사해 player 하나가 room 하나에만 속하게 한다. playing 상태의 `room:leave`는 거부하고 명시적 `game:leave`만 즉시 퇴장시킨다.
- public room mapper는 room/player 허용 필드만 내보내며 room result, updated, game join/leave, opponent-left와 match-finish 중첩 room에 공통 적용한다.
- token 원문/digest, generation, socketId와 expiry 내부 정보는 public DTO, log, error와 console에 남기지 않는다. public playerId와 roomId는 표시·분석 식별자로 유지한다.
- production은 exact `SOCKET_ALLOWED_ORIGINS`가 없으면 시작하지 않으며 CORS와 Engine.IO `allowRequest`가 같은 allowlist를 사용한다. local Vite/Playwright origin만 development allowlist에 명시했고 `maxHttpBufferSize`는 512 KiB다.
- 신규 session, invalid resume, lifecycle, input, bag, chat과 placement log는 서로 독립된 in-memory bucket을 사용하며 만료 bucket과 session을 주기적으로 정리한다. production 기본값은 신규 session 20/분/IP, lifecycle 10/분/player, bag 2/초/player이고 전체 E2E만 명시적 test profile 120/100/20을 사용한다. trusted proxy 설정 없이 `X-Forwarded-For`는 rate key로 사용하지 않는다.
- 최초 `session:ready` 전과 disconnect 중 mutation UI를 비활성화한다. pagehide 자동 `game:leave`는 제거했고, BFCache 복원은 reload하며 명시적 Leave/Home만 즉시 membership을 변경한다.

### 검증과 남은 위험

- Node 24.18.0에서 `bash scripts/verify.sh`가 typecheck, 44-module build와 Node test 556개 중 555개 통과, 기존 조건부 1개 skip으로 통과했다.
- 전체 Chromium Playwright는 current-token 중복 연결의 이전 탭 terminal 전환, session 발급·rotation·replay·reload, game transport reconnect의 board/sequence/bag 복구, 30초 grace 뒤 loser 정리·room 재사용, Origin·DTO와 기존 PVP/PVE/single을 포함해 24/24 통과했다.
- production HTTP smoke에서 `/`, index/lobby/game pages, Socket.IO client와 대표 built JS가 모두 200을 반환했다.
- session과 limiter는 단일 Node process memory에 있으므로 process restart 후 기존 credential은 terminal invalid 처리되고 room/match 상태도 함께 사라진다. 다중 instance/Redis 공유는 이번 Goal 범위가 아니다.
- sessionStorage token은 XSS에 노출될 수 있으므로 CSP와 broader input validation은 별도 hardening 대상이다. 외부 TLS termination, multi-browser engine, 장시간 abuse/soak는 이번 local gate에서 검증하지 않았다.
- Goal 2는 merge gate에서 멈추며 push, main merge, branch 삭제와 Goal 3은 별도 승인 전 수행하지 않는다.

## Migration Goal 3 Gate (2026-07-21)

### Socket 계약과 검증 경계

- 기준은 Goal 2의 최종 terminal disconnect 수정까지 반영된 main이다.
- production dependency `zod@4.4.3`을 exact version으로 추가하고, server CommonJS와 Vite browser가 함께 import하는 `src/shared/socketContracts.mjs`에 handshake, 12개 C2S와 16개 S2C schema를 둔다.
- `src/shared/socketContractTypes.d.ts`는 wire payload를 `z.input`, parse 이후 payload를 `z.output`으로 파생한다. 현재 JavaScript handler는 `checkJs:false`이므로 compile-time Socket.IO generic 강제를 주장하지 않으며 그 적용은 Goal 4 범위다.
- production runtime parse는 server의 handshake/C2S 수신과 browser의 S2C 수신에서 한 번만 수행한다. client outbound와 server outbound에는 parse wrapper를 추가하지 않고 실제 fake socket/server emission을 계약 테스트로 검증한다.
- server app event 순서는 active session 확인, server-derived rate key, Zod parse, room/host/status authorization, input queue, service/domain 호출로 고정했다. stale socket은 정상 player rate bucket을 소모하지 않는다.
- strict control envelope, UUID/room/token 형식, nickname/chat 길이, transform/board/DTO 중첩 구조와 숫자·enum 범위를 검증한다. authoritative board의 기존 `garbage` cell은 허용하되 active piece와 piece queue는 7개 tetromino enum을 유지한다.
- `game:input`은 hold/non-hold discriminated union으로 정의해 non-hold의 `expectedTransform` 필수 조건이 runtime뿐 아니라 `z.input`/`z.output` 타입에도 반영된다.
- invalid payload는 기존 event별 result channel에서 `INVALID_PAYLOAD`만 반환한다. raw payload, unknown key, Zod issue와 stack은 응답·로그에 포함하지 않으며 game input의 안전한 정수 sequence/piece metadata만 보존한다.

### 기존 domain과 browser 호환성

- placement log 외부 `{roomId, log}`만 strict 처리하고 256 KiB 제한, 순환 안전한 iterative private-field scan과 기존 `validatePlacementDecisionLog`를 유지한다. human v1/v2의 placementResult 전체 scalar를 socket 경계에서 검사하고 server가 roomId/playerId를 인증된 값으로 덮어쓴 뒤 domain validation과 저장을 수행한다.
- `game:bag:request`는 기존 `ensurePlayerBagQueue` low-water 경계를 사용한다. queue가 충분하면 mutation 없이 `BAG_QUEUE_SUFFICIENT`를 반환하고 client pending을 해제하며, 부족할 때만 정확히 7개 chunk를 broadcast한다. 장시간 queue/bagChunks에 schema-only hard cap은 추가하지 않았다.
- `roomClient`의 모든 S2C application listener가 shared schema를 통과한다. `logClient`의 raw socket 우회를 제거했고 invalid S2C는 handler를 호출하지 않는다. invalid `session:ready`와 malformed `connect_error.data`는 credential을 지우지 않는 terminal protocol 오류다. 연결 중인 invalid `session:ready`는 실제 disconnect event로 한 번만 알리고, 이미 연결이 끊긴 malformed `connect_error`도 구독자에게 `terminal:true`를 정확히 한 번 전달한다. data 없는 transport 오류는 nonterminal이다.
- 정상 PVP/PVE payload 의미와 Goal 2의 session/token, reconnect, origin/rate 정책은 유지했다. 존재하지 않는 방 E2E는 실제 8자리 방 코드 형식의 미존재 값으로 fixture를 바로잡았다.

### 검증, bundle과 남은 위험

- Node 24.18.0/npm 11.16.0에서 `bash scripts/verify.sh`가 diff check, typecheck, 124-module build와 Node test 571개 중 570개 통과, 기존 조건부 1개 skip으로 통과했다.
- 전체 Chromium Playwright는 PVP/PVE/session/reconnect/rollback/single을 포함해 24/24 통과했다. 첫 실행의 2건 실패는 invalid 7자리 room fixture와 정상 garbage snapshot schema 누락을 드러냈고, 계약/fixture 수정 후 전체를 다시 통과했다.
- production dependency-only 임시 설치에서 Express, Socket.IO와 Zod만으로 server를 기동했다. `/`, 네 page, Socket.IO client와 대표 built JS/CSS가 모두 HTTP 200을 반환했다.
- 기준 build의 `roomClient` chunk는 4.10 kB(gzip 1.59 kB)였고 최종 리뷰 수정 후 76.86 kB(gzip 21.19 kB)다. 증가는 raw 72.76 kB, gzip 19.60 kB이며 향후 bundle 최적화는 정상 계약을 바꾸지 않는 별도 판단 대상이다.
- strict schema에 정상 protocol variant가 새로 발견되면 해당 event group의 schema와 parity fixture를 함께 보완해야 한다. 외부 TLS/reverse proxy, WebKit/Firefox, 장시간 malformed traffic/soak와 실제 TypeScript Socket.IO generic은 이번 Goal에서 검증하지 않았다.
- Goal 3는 merge gate에서 멈추며 push, PR, main merge, branch 삭제와 Goal 4는 별도 승인 전 수행하지 않는다.

## Migration Goal 4 Gate (2026-07-21)

### Build와 module 경계

- 기준은 Goal 3 최종 수정까지 반영된 main이다.
- root CommonJS와 `socketContracts.mjs` 경계를 유지하고 `NodeNext + allowJs`로 `dist/server`를 emit한다. root `type: module`, server bundler와 runtime TypeScript loader는 추가하지 않았다.
- `src/client/package.json`의 `type: module`을 NodeNext 입력과 output에 동일하게 적용해 stable client core를 ESM으로 emit한다. compiled `gameCoreLoader`에서 `BLOCKS.tree` 네 rotation을 직접 확인한다.
- Vite hashed browser bundle은 `dist/client`, server가 dynamic import하는 core/state/AI는 `dist/server/client/game`에 분리한다. Zod 계약은 `dist/server/shared/socketContracts.mjs`, PVE model은 server asset 경로에 둔다.
- Node 표준 라이브러리 build helper 하나가 clean build, Vite, TypeScript emit과 manifest/model 복사를 처리한다. dependency와 lockfile은 변경하지 않았다.

### Runtime과 검증 경계

- package entry와 production start는 `dist/server/app.js`다. `dev:server`는 server artifact를 먼저 build하고 같은 compiled entry를 실행한다.
- 대표 TypeScript 전환은 실제 entry `src/app.ts`와 gameplay 밖의 leaf `socketSecurity.ts`만 포함한다. 기존 source security unit test는 Node 24 source `.ts`를 직접 검증한다.
- compiled `init.js`는 자신의 `__dirname`에서 `dist/client`를 계산한다. production source map은 생성하지 않으며 stack trace는 compiled JavaScript 위치를 기록한다.
- clean build 직후 단일 artifact test가 output whitelist, `.ts`/`.map`/`.env`와 test fixture 부재, source/output manifest 일치와 compiled loader fixture를 함께 확인한다.
- Node 24.18.0에서 fast gate는 artifact test 1개와 Node test 571개 중 570개 통과, 기존 조건부 1개 skip으로 통과했다. compiled `npm start` 기준 전체 Playwright는 24/24 통과했다.
- production dependency-only release는 Express, Socket.IO와 Zod만으로 기동했다. 주요 HTML, hashed asset과 Socket.IO client는 HTTP 200, server artifact와 source map은 404였고 실제 bundled V4 decision은 `placement_v4`, fallback 0이었다.
- Goal 4는 main에 반영했으며, Goal 5는 해당 main의 clean 상태와 선행 gate를 확인한 뒤 별도 branch에서 시작한다.

## Migration Goal 5 React shell main 반영 (2026-07-21)

### React shell과 DOM 경계

- 기준은 Goal 4가 반영된 main이다.
- Vite multi-page와 기존 URL을 유지하고 index와 multiplayer lobby만 독립 `React.StrictMode` TSX entry로 옮겼다. single/multiplayer Canvas page, game runtime, protocol과 server service는 변경하지 않았다.
- HTML은 head, theme pre-paint, CSS link와 mount point만 소유한다. lobby는 classic `/socket.io/socket.io.js`를 React module보다 먼저 로드한다.
- 기존 ID, class, href, form semantics와 `theme`, `tetrisSoundEnabled`, `tetris:nickname`, `tetris:roomId`, `room`, `tetris:playerSession` storage key를 보존한다.
- `react@19.2.7`, `react-dom@19.2.7`, `@types/react@19.2.17`, `@types/react-dom@19.2.3`만 exact version으로 추가했다. Vite 기본 TSX 변환을 사용하며 React plugin, Router, 상태관리와 DOM test framework는 추가하지 않았다.

### Socket lifecycle과 보안

- `roomClient` singleton이 Socket.IO 연결, handshake와 credential을 계속 소유한다. React mount/cleanup은 socket을 생성·연결·해제하지 않는다.
- session subscriber는 등록마다 고유 wrapper와 idempotent disposer를 사용한다. `onSessionReady` replay는 예약 당시 `activeSession` 객체와 현재 Set membership이 모두 유지될 때만 실행돼 unsubscribe, rotation과 disconnect 뒤 stale replay를 전달하지 않는다.
- lobby effect는 room updated/message/result, global message, chat result와 session ready/error/disconnected의 8개 disposer를 모두 보관한다. StrictMode setup-cleanup-setup 뒤 listener와 초기 `room:sync`는 한 세트만 남는다.
- lobby pagehide는 구독과 sound side effect만 idempotent하게 정리하고 root를 unmount하지 않는다. index와 lobby의 `pageshow.persisted` listener는 남아 복귀 즉시 reload하고 sound listener와 socket 구독을 복원한다.
- React state에는 공개 playerId, nickname, public room DTO와 UI 상태만 저장한다. token은 React state/props, DOM, URL과 console에 남기지 않고 사용자 문자열은 JSX text로 렌더링한다.

### 검증과 남은 위험

- Node 24.18.0/npm 11.16.0에서 `bash scripts/verify.sh`가 typecheck, 134-module clean build, artifact 1/1과 Node test 571개 중 570 pass, 기존 조건부 1 skip으로 통과했다.
- Vite development StrictMode gate는 listener 한 세트, 초기 `room:sync` 1회, server result/message DOM 1회, index BFCache sound 복원과 console error/pageerror 0을 확인해 2 pass, production-only artifact test 1 skip으로 통과했다.
- compiled production 전체 Chromium Playwright는 실제 `pagehide → pageshow → reload`, index BFCache sound 복원, host/guest token 비노출과 기존 gameplay/session 회귀를 포함해 27/27 통과했다. 별도 UI 체크리스트 2/2에서 theme, sound, footer year, nickname/Guest, clipboard와 placement_v4 hard PVE 선택을 확인했다.
- production dependency-only 임시 설치는 Express, Socket.IO, Zod와 React/ReactDOM만으로 compiled server를 기동했다. root/index/lobby, Socket.IO client와 React/index/lobby bundle은 HTTP 200, `.tsx`와 source map은 404였다.
- 공용 React runtime은 189.60 kB(gzip 59.63 kB) shared chunk 하나다. index entry는 4.68 kB(gzip 1.93 kB), lobby entry는 11.61 kB(gzip 3.98 kB)다.
- WebKit/Firefox, 외부 TLS/reverse proxy, 실제 browser history 기반 BFCache eligibility와 장시간 soak는 이번 local Chromium gate에서 검증하지 않았다.
- Goal 5 구현과 review fix는 main에 반영됐고 Goal 5 branch는 보존한다. Goal 6은 별도 승인 후 독립 branch에서 진행했다.

## Migration Goal 6 Single React main integration (2026-07-21)

### Runtime display bridge와 React 소유권

- 기준은 Goal 5가 반영된 main이다.
- `gameState`와 runtime은 gameplay 상태의 단일 진실 원천으로 유지한다. React는 `useSyncExternalStore`로 score, lines, hold, next 2개와 phase만 포함한 cached display snapshot을 읽는다.
- snapshot 값이 같으면 같은 객체를 반환하고 HUD 값이 실제로 바뀔 때만 새 객체와 알림을 만든다. 일반 이동·회전·gravity는 알리지 않으며 hold/lock, line clear, snapshot 적용과 init의 최종 표시 경계만 알린다.
- `lines`는 display 계약과 unit/integration test에 포함하지만 기존 single 화면에 visible Lines HUD를 추가하지 않는다. 점수·line 계산과 gameplay/protocol 의미도 변경하지 않는다.
- single runtime에는 Canvas만 전달한다. score, hold, next와 game-over DOM은 page-local `SingleHud`/`PiecePreview`가 소유하며 multiplayer의 기존 DOM UI adapter는 유지한다.
- StrictMode cleanup은 자신이 만든 runtime만 idempotent하게 destroy한다. restart는 같은 runtime의 `init()`을 재사용하고 pagehide는 runtime·sound를 정리하며 `pageshow.persisted`는 reload한다.

### 검증과 남은 위험

- Node 24.18.0/npm 11.16.0에서 `bash scripts/verify.sh`가 typecheck, 135-module clean build, artifact 1/1과 Node test 576개 중 575 pass, 기존 조건부 1 skip으로 통과했다.
- 관련 display/runtime Node test 43개가 snapshot reference, 독립 unsubscribe, HUD 불변 이동 0회, hold/hard drop 1회, line clear 2단계, server bag 고갈, applySnapshot/init과 destroy idempotency를 검증했다.
- Vite development StrictMode gate는 기존 lobby/index와 single lifecycle을 함께 실행해 5 pass, production-only 2 skip으로 통과했다. single input/sound listener 단일성, preview DOM, 반복 restart, BFCache와 console error/pageerror 0을 확인했다.
- compiled production 전체 Chromium Playwright는 기존 Canvas 입력, PVP/PVE/session/rollback과 single lifecycle/artifact를 포함해 31/31 통과했다. `/pages/tetrisSingle.tsx`와 built single module source map은 HTTP 404였다.
- current production bundle은 single entry 4.75 kB(gzip 1.76 kB), gameplay runtime chunk 34.58 kB(gzip 10.84 kB), shared React runtime 189.66 kB(gzip 59.65 kB)다. Goal 5 shared React 기준 증가는 0.06 kB(gzip 0.02 kB)이며 dependency와 lockfile 변화는 없다.
- 실제 browser history 기반 BFCache eligibility, WebKit/Firefox, 장시간 timer/animation soak는 이번 local Chromium gate에서 검증하지 않았다.
- `main`은 Goal 6 최종 변경까지 fast-forward 되었고, Node 24.18.0 기준 `bash scripts/verify.sh`를 다시 통과했다. Goal 6 branch는 보존하며 Goal 7은 시작하지 않았다.

## Migration Goal 7 Multiplayer React merge gate (2026-07-21)

### Runtime display와 React 소유권

- 기준은 Goal 6 main 통합 기록까지 반영된 main이다.
- cached display snapshot에 표시 전용 `pendingGarbageLines`만 추가했다. 같은 값은 기존 snapshot reference와 알림 0회를 유지하고 pending-only 변경은 1회만 알린다. `applySnapshot`은 pending 갱신과 최종 publish를 한 번으로 합친다.
- `startMultiplayerGame()`의 idempotent `destroy()`가 heartbeat, Socket disposer 5개, pending/deferred input, placement log, bag request와 두 runtime을 한 경계에서 정리한다. 기존 반환 필드는 rollback과 test 호환을 위해 유지한다.
- `tetrisMulti.html`은 기존 head, theme pre-paint, CSS와 Socket.IO classic script 순서를 유지하고 `tetrisMulti.tsx`의 단일 `React.StrictMode` root를 mount한다. Host/Guest·AI의 두 Canvas만 runtime에 전달하며 score, lines, pending garbage, hold/next preview, badge와 overlay는 React가 소유한다.
- gameplay state와 authoritative match는 기존 runtime/server가 단일 진실 원천이다. React state에는 좁은 공개 page 정보, display handle과 overlay만 두며 token, socketId, raw match/snapshot, board와 bag은 저장하거나 렌더링하지 않는다.

### Reconnect, cleanup과 검증

- page effect는 placement result, game join, PVE policy, match finish, opponent left와 session ready/error/disconnected의 8개 disposer를 보관한다. disconnect와 match finish에서 현재 session은 즉시 destroy하되 마지막 display handle을 유지하고, reconnect join 성공 시 새 handle로 교체한다.
- `session:ready`의 disposed/terminal/match-finished/join-pending/active-session gate로 최초 `game:join` 1회와 transport reconnect 뒤 정확히 1회 추가만 허용한다. current-token 중복 연결은 마지막 HUD 위에 terminal 안내를 표시하고 입력을 차단하며 stale credential을 지우지 않는다.
- Node 24.18.0/npm 11.16.0에서 관련 display/runtime/session test 85/85가 통과했다. `bash scripts/verify.sh`는 typecheck, 134-module clean build, artifact 1/1과 Node test 579개 중 578 pass, 기존 조건부 1 skip으로 통과했다.
- Vite development StrictMode gate는 기존 shell/single과 multiplayer lifecycle을 함께 실행해 8 pass, production-only 2 skip이었다. compiled production 전체 Chromium Playwright는 기존 PVP/PVE/session/rollback/single과 신규 multiplayer lifecycle을 포함해 34/34 통과했다.
- production에서 `/pages/tetrisMulti.tsx`와 built multiplayer module source map은 HTTP 404였다. Host/Guest token은 URL, HTML과 수집한 console message에 없었고 browser console error와 pageerror는 0개였다.
- review fix는 React state가 runtime 전체 객체 대신 `getDisplaySnapshot`/`subscribeDisplay`만 가진 page-local handle을 보관하게 했다. session destroy test는 네 game Socket handler가 1개에서 0개가 되는지 확인하고, reconnect는 상대 hold HUD 유지와 양쪽 overlay 해제를 확인한다. 기존 incoming/PVE badge 알림을 보존하며 reconnect/terminal/result overlay만 사용자 소유 column에서 알린다.
- 기준 multiplayer entry는 12,963 bytes(gzip 4,839), 최종은 17,297 bytes(gzip 6,181)로 4,334 bytes(gzip 1,342) 증가했다. shared React chunk는 189,660 bytes(gzip 58,971)에서 192,260 bytes(gzip 60,025)로 2,600 bytes(gzip 1,054) 증가해 합계 증가는 6,934 bytes(gzip 2,396)다.
- dependency, lockfile, server runtime/Socket contract, roomClient session 정책, core/renderer/AI 규칙과 single page는 변경하지 않았다. 실제 browser history 기반 BFCache eligibility, WebKit/Firefox와 장시간 reconnect/gameplay soak는 미검증 범위다.
- Goal 7 branch는 보존하며 push, PR, branch 삭제와 Goal 8은 별도 승인 전 수행하지 않는다.

### Main integration (2026-07-21)

- clean한 `main`/`origin/main`과 Goal branch를 확인한 뒤 `codex/migrate-react-multiplayer`의 최종 변경을 `--ff-only`로 local main에 반영했다. merge commit은 만들지 않았고 Goal branch는 보존한다.
- main의 Node `24.18.0`/npm `11.16.0`에서 `bash scripts/verify.sh`를 재실행해 artifact 1/1, Node test 579개 중 578 pass와 기존 조건부 1 skip을 확인했다. main `git diff --check`와 clean worktree도 통과했다.
- Goal branch 최종 HEAD는 main의 조상이며 당시 local main은 `origin/main`보다 6커밋 ahead였다. push와 Goal 8은 수행하지 않았다.

## Migration Goal 7A SPA 보류 결정 (2026-07-21)

- 보류 결정 당시 main과 origin/main에는 Goal 7A 명세만 추가돼 있었다. SPA 구현은 `codex/migrate-react-spa`의 clean worktree에만 존재하며 main에는 SPA runtime code가 없어 code revert는 필요하지 않다.
- 구현 브랜치는 단일 shell, exact legacy URL allowlist, lazy multiplayer import와 route cleanup을 만들고 fast gate, Vite-dev 15 pass/2 skip, production Playwright 41/41을 통과했다. dependency와 lockfile은 변경하지 않았다.
- review에서 start/leave 경합 시 pending intent가 다른 `room:result`로 제거되어 ghost match가 남을 수 있는 P1을 확인했다. stale Forward의 membership 보존과 hash-only history의 route exit 오판은 P2, modifier 새 탭 의미 훼손은 P3이다.
- 현재 E2E는 leave 송신 1회는 확인하지만 ack와 최종 server room/match 제거 상태, multiplayer 구간의 same-document/Socket 유지, 반복 route 진입 뒤 runtime·subscription 단일성을 직접 증명하지 않는다. 필수 수동 PVP/PVE도 완료되지 않았다.
- 브랜치 전체 변화는 net 644줄이며 production 183줄, test 353줄, docs 108줄이다. index Vite bundle은 gzip 13.45 kB 증가하고 모든 route가 classic Socket.IO script와 두 stylesheet를 연결해 현재 네 개의 큰 page에 비해 초기 전송과 lifecycle 비용이 크다.
- 따라서 SPA 구현은 실험 브랜치에 보존하되 main에 병합하지 않는다. Goal 7A는 Goal 8 선행조건에서 제외하고, Goal 8은 Goal 7이 반영된 현재 four-entry MPA 기준에서 시작한다.
- 다음 단계는 Goal 8 분할 문서를 main에 반영·검증한 뒤 8A를 최신 main의 별도 branch에서 시작하는 것이다. SPA를 재개할 때는 Goal 7A 문서의 문제와 재개 조건을 먼저 해결한다.

## Migration Goal 8 TypeScript 분할 설계 (2026-07-21)

- 기존 단일 Goal 8은 production과 test/tooling을 한 diff에 묶지 않는다. 8A는 `core/state`, 8B는 client runtime/render/net/AI, 8C는 server와 compiled artifact 경계를 각각 독립 branch와 merge gate에서 전환한다.
- 8D는 test/e2e/scripts 중 유지보수 이득이 분명한 파일만 정리하는 선택 Goal이며 production hardening을 막지 않는다.
- 각 rename Goal은 아직 JavaScript인 consumer를 포함해 해당 모듈을 참조하는 source import/require 경로를 함께 갱신한다. client ESM은 `.ts`/`.tsx` source specifier와 `rewriteRelativeImportExtensions`를 사용해 output의 `.js` 경로를 보존한다.
- server CommonJS TypeScript source는 직접 실행하지 않는다. build 뒤 `dist/server` JavaScript만 test, artifact, development와 production 검증에 사용한다. 8C 시작 전 compiled `app → init → sockets → services`, game core loader와 V4 model chain을 작은 interop gate로 고정한다.
- root `type: module`, 새 loader와 runtime dependency는 추가하지 않는다. `socketContracts.mjs`는 shared Zod runtime의 명시적인 `allowJs` 예외이며 `allowJs: false`는 Goal 8 완료 조건이 아니다.
- 모든 하위 Goal은 검증 전에 `.nvmrc`와 일치하는 Node `24.18.0`을 명시적으로 확인한다. dependency, lockfile, protocol/schema, gameplay, JSONL/Python parity와 보류된 SPA branch는 변경하지 않는다.
- `codex/complete-typescript-migration`은 이 분할 문서만 소유한다. 문서가 main에 반영되기 전에는 8A 구현을 시작하지 않는다.

## Migration Goal 8A Core/State TypeScript merge gate (2026-07-21)

- Goal 8 분할 문서가 반영된 main을 기준으로 `codex/migrate-typescript-core-state`에서 production `core` 7개와 `state` 5개를 strict TypeScript로 전환했다. 아직 JavaScript인 내부 3개와 외부 19개 consumer의 source specifier도 같은 rename 경계에서 `.ts`로 갱신했다.
- `blocks.ts`가 `PieceType = keyof typeof BLOCKS`를 유일하게 소유하고 `piece.ts`는 이를 `import type`으로 가져와 `PieceState`만 소유한다. 빈 조각 sentinel은 `PieceType | ""`로 표현하며 별도 type registry나 중복 literal 목록은 만들지 않았다.
- state deserialize는 기존 fallback을 유지하는 `Partial<SerializedGameState>` 입력을 허용한다. board와 row, active/pending piece 및 queue/bag/inputQueue 배열 컨테이너의 기존 복제 범위만 고정했고 inputQueue 원소의 deep clone이나 serialization schema 변경은 추가하지 않았다.
- `rewriteRelativeImportExtensions`를 기존 shared tsconfig 경계에 적용해 source의 `.ts` specifier를 browser/server artifact의 `.js`로 emit한다. client/test의 Node source 경계는 `erasableSyntaxOnly`, `verbatimModuleSyntax`와 `import type`을 검사하며 root CommonJS, client ESM marker, `allowJs`와 compiled-only server 실행 계약은 유지한다.
- clean artifact test는 compiled `loadGameCore()`의 `BLOCKS`, 빈 board와 대표 move/step fixture를 실제 실행한다. 별도 parity framework, dependency, lockfile, loader, gameplay/Socket/SPA 변경은 없다.
- Node `24.18.0`/npm `11.16.0`에서 typecheck, build, artifact 1/1, targeted core/state 49/49, fast gate의 Node tests 584 pass·기존 조건부 1 skip과 production Playwright 34/34가 통과했다. Single/PVP/PVE 수동 검증에서도 Canvas 입력, hold/restart, authoritative 양방향 보드와 PVE AI line/garbage를 확인했고 네 page의 console error는 0개였다.
- shared tetris bundle은 기준 34.82 kB(gzip 10.90 kB)에서 34.93 kB(gzip 10.93 kB)로 소폭 증가했다. package manifest와 lockfile checksum은 기준과 동일하다.
- Goal 8A는 main과 origin/main에 반영됐다. Goal 8B는 이 기준에서 별도 branch로 시작했으며 Goal 8A branch와 보류된 SPA branch는 보존한다.

## Migration Goal 8B Client Runtime TypeScript main integration (2026-07-22)

- Goal 8A가 반영된 main을 기준으로 `codex/migrate-typescript-client-runtime`에서 production client AI 12개, Canvas entry/render/runtime/UI 8개, network/session 3개 등 기존 JavaScript 23개(전환 전 5,566 LOC)를 strict TypeScript로 전환했다. 리뷰 수정 후 최종 전환 source는 타입 선언을 포함해 6,865 LOC이며 기존 `entry/theme.ts`는 rename 수치에서 제외했다.
- 각 값 모듈이 runtime handle/display snapshot, DOM/Canvas adapter, placement dataset·heuristic·V4 result와 multiplayer lifecycle 타입을 직접 소유한다. Goal 8A의 `PieceType`, `Board`, `PieceState`, `GameState`, `BoardMetrics`를 재사용하고 별도 type registry, manager, framework와 dependency는 추가하지 않았다.
- `roomClient.ts` 내부에 browser Socket.IO global의 private structural type을 두고 기존 `socketContractTypes.d.ts`와 Zod parsed output을 재사용한다. page-facing session 타입은 공개 `playerId`와 `nickname`만 제공하며 token, socketId와 server-private session 필드는 React state, DOM, URL, console 또는 공개 타입에 포함하지 않는다.
- 리뷰 수정에서 malformed ranker 입력의 BASE 실패 이유를 복구하고 `INPUT_ACTION`의 닫힌 literal union을 state 소유 경계로 내렸다. `runtime/input.ts`는 그 타입을 import/re-export해 기존 public import를 보존하고 state/core의 runtime 역방향 의존을 제거했다. C2S emit은 event별 wire payload generic으로 연결했고 persisted credential은 `resumed`를 요구하지 않으며 각 session-ready subscriber는 독립 public projection을 받는다. multiplayer page는 display/session/Piece 타입을 소유 모듈에서 직접 import한다.
- rename commit에서 page TSX, server dynamic import, test와 script consumer를 실제 `.ts` source specifier로 함께 갱신했다. `rewriteRelativeImportExtensions`를 통해 Vite와 compiled server artifact는 `.js` import를 사용하며, build artifact에는 `.ts`, `.tsx`, declaration과 source map이 남지 않는다.
- Node `24.18.0`/npm `11.16.0`에서 typecheck, build 134 modules, artifact 1/1, ranker 14/14와 room/session/runtime targeted 84/84, ML Node 35/35·Python 115/115, fast gate의 Node tests 586 pass·기존 조건부 1 skip, Vite-dev 8 pass·production-only 2 skip과 production Playwright 34/34가 통과했다. 첫 기준선 PVE hold 시나리오는 한 번 timeout됐지만 격리 재실행과 전체 재실행에서 통과했으며 최종 production gate도 34/34다.
- 수동 Single에서 이동·회전·soft/hard drop·hold·restart·sound/BFCache 경계를, PVP에서 양쪽 HUD·overlay·입력·reload reconnect를 확인했다. 최종 수동 production browser gate는 기본 heuristic과 명시적 `placement_v4` UI 선택, 양쪽 AI Canvas의 visible descent, heuristic 경기의 실제 승패 결과와 로비 복귀 후 같은 방 재시작을 확인했으며 console error는 0건이었다.
- 자동 production Playwright 34/34는 normal/hard heuristic, V4 runtime badge, server `match:finish` 결과·같은 방 재시작과 Host/Guest token의 URL·HTML·console 비노출을 별도로 검증했다.
- production HTTP에서 대표 runtime/net `.ts` source와 bundle source map은 404, root와 Socket.IO client는 200이었다. package manifest와 lockfile checksum은 기준과 동일하다.
- shared tetris bundle은 직전 문서 기준 34.93 kB(gzip 10.93 kB)에서 36.31 kB(gzip 11.29 kB), roomClient chunk는 76.86 kB(gzip 21.19 kB)에서 77.39 kB(gzip 21.31 kB)로 증가했다. 새 dependency나 runtime chunk는 없다.
- Chromium local dev/production과 수동 시나리오는 검증했지만 WebKit/Firefox, 장시간 soak와 외부 network 조건은 실행하지 않았다. server TypeScript는 Goal 8C에서 완료했으며 test/e2e/script 자체의 선택 전환은 Goal 8D 범위로 남는다.
- 정확한 rollback 순서는 Goal 8B 실행 기록을 따르며 목적별 커밋을 역순으로 revert한다. rename과 consumer specifier를 같은 경계에서 되돌리고 일부 output만 복구하지 않는다.
- Goal branch를 clean한 local main에 `--ff-only`로 병합했다. Goal branch와 worktree는 보존한다.
- 병합 후 Node `24.18.0`에서 `bash scripts/verify.sh`를 재실행해 typecheck, clean build, artifact 1/1과 Node 586 pass·기존 조건부 1 skip을 확인했고 `git diff --check`도 통과했다.
- 동일한 Goal HEAD에서 이미 production Playwright 34/34와 Vite-dev 8 pass·2 production-only skip이 통과했으므로 main에서 전체 E2E는 코드 변경이 없어 반복하지 않았다. push 후 Goal 8C/8D, Goal 9와 SPA 작업은 별도 승인으로 남긴다.

## Migration Goal 8C Server TypeScript main integration (2026-07-22)

- Goal 8B가 반영된 main을 기준으로 `codex/migrate-typescript-server`에서 `src/server`의 production JavaScript를 strict TypeScript로 전환했다. source server `.js`는 0개이며 `socketContracts.mjs`만 shared production `allowJs` runtime 예외로 유지한다.
- root CommonJS와 `module: NodeNext`를 유지한다. server의 정적 source import는 `.js`, client ESM dynamic import는 `.ts`를 사용하고 build output에서 `.js`로 rewrite한다. root `type: module`, TypeScript runtime loader와 새 dependency는 추가하지 않았다.
- Room, Match, authoritative player state, session, limiter, DTO, repository와 Socket handler가 값을 소유하는 모듈에서 type-aware export를 제공한다. production Socket.IO `Server`/`Socket` 타입을 유지하고 raw C2S payload는 `unknown`에서 기존 event별 Zod schema로 parse한 `validation.data`만 service에 전달한다.
- handshake는 raw auth·remote address·credential 유무 판별 → credential 없는 신규 session rate-limit → handshake Zod parse → malformed resume rate-limit → authenticate → 인증 실패 resume rate-limit → 성공한 SocketData 설정 순서를 유지한다. mutation은 active-session/rate-limit → event별 Zod parse → ownership → service 순서를 보존했다. SocketData에는 token, digest나 internal session을 추가하지 않았고 protocol, gameplay, session/reconnect, JSONL/Python 의미를 변경하지 않았다.
- `npm test`는 clean `build:server` 뒤 compiled suite를 실행하고 `test:compiled`는 기존 artifact를 재사용한다. `scripts/verify.sh`는 typecheck → full build → artifact → build-free compiled test 순서여서 full client/server artifact 사이에 server-only rebuild를 끼우지 않는다. production `npm start`는 prebuilt `dist/server/app.js`만 실행한다.
- artifact gate는 source/dist V4 model byte equality와 SHA-256 `ff64b0d3e4cd9eb6c6d7920f2cbe961f1d70e4c90ccc69a5d9ab8bcd410cb33d`, default copied model의 실제 `placement_v4` decision, compiled client loader와 source-map 없는 expected stack trace를 검증한다.
- hermetic release test는 별도 임시 디렉터리의 `dist`, package manifests와 `npm ci --omit=dev --ignore-scripts` production dependencies만으로 HTTP와 Socket.IO client asset, authoritative PVP와 PVE V4 decision을 실행한다. 실제 auth/handshake는 compiled security tests와 Playwright에서 검증한다. child cwd와 환경 allowlist를 고정하고 workspace dependency, source, test, script, devDependency, source map과 model override 유입을 금지한다.
- 리뷰 수정에서 TTL cleanup의 기본 game-over logger fallback을 복구하고 임시 `GAME_EVENTS_LOG_PATH`에 정확히 한 줄이 저장되는 integration test를 추가했다. stack-trace child는 token/session sentinel을 실제 room/player 인자로 사용하고 별도 고정 non-function mutation으로 실패한다.
- Node `24.18.0`/npm `11.16.0`에서 targeted authoritative gameplay 129/129, 기존 Socket/security 105/105와 TTL log 1/1, artifact 1/1과 hermetic release 1/1이 통과했다. `bash scripts/verify.sh`는 Node tests 587 pass·기존 조건부 1 skip, ML은 Node 35/35·Python 115/115, Vite-dev는 8 pass·production-only 2 skip, production Playwright는 34/34다.
- package dependency와 lockfile은 기준과 동일하다. client source와 dependency를 변경하지 않았으며 final build의 기존 client bundle 구성을 유지했다.
- Chromium local과 hermetic release를 검증했지만 WebKit/Firefox, 외부 TLS/reverse proxy와 장시간 soak는 실행하지 않았다. Express vendor surface는 현재 사용 API만 local declaration으로 좁혔으므로 사용 범위가 커지면 별도 type dependency 판단이 필요하다. test/e2e/script 자체의 선택적 TypeScript 전환은 Goal 8D, storage는 Goal 9 범위다.
- 정확한 rollback 순서는 Goal 8C 실행 기록을 따르며 목적별 커밋을 역순으로 revert한다. pre-interop 문서 커밋은 구현 rollback 대상이 아니다.
- Goal 8C는 local main에 반영됐다. 당시 `origin/main` push, branch 삭제, Goal 8D와 SPA 작업은 수행하지 않았다.

## Storage roadmap decision (2026-07-22, historical)

- 현재 단일 서버와 ML 분석에는 JSONL 경로로 충분하므로 Goal 9 PostgreSQL shadow storage를 main에 병합하지 않는다. 검증된 실험 구현은 `codex/add-postgres-event-shadow`에 보존한다.
- Goal 10 DB/JSONL cutover도 함께 보류한다. 중앙 SQL 조회, 사용자 기록·대시보드 또는 다중 서버 event 수집 요구가 생기면 JSONL batch import부터 다시 판단한다.
- Goal 8D와 SPA는 계속 선택·보류 상태다. 다음 migration 작업은 DB와 무관한 Goal 11A CSP/security headers이며 Goal 8C main 반영만 선행조건으로 사용한다.

## CI and PostgreSQL roadmap reactivation (2026-07-23)

- 실제 사용자 gameplay event를 container 수명과 분리해 장기 보존하고 SQL로 중복·완전성·용량을 점검한다는 요구가 생겼다. 위 2026-07-22 보류 판단은 당시 사실로 남기되 향후 실행 순서는 `11E → 9A → 9B → 9C → 9D`로 갱신한다.
- Goal 11E는 timing-dependent PVE T-Spin E2E를 제거하고 pending garbage의 authoritative/UI 일관성 검증을 유지하는 방식으로 완료됐다. 결과는 main과 origin/main에 반영됐고 hosted Fast/Docker 및 동일 revision의 Browser 연속 2회가 통과했다. T-Spin 보장은 `test/testTSpin.js`, `test/testPlayerGameplayStep.js`, `test/testTetrisRuntime.js`의 결정론적 테스트가 담당한다. 이제 다음 단계는 Goal 9A 설계 준비다.
- Goal 9는 구현 index이며 9A schema/repository, 9B runtime canonical storage, 9C JSONL import/completeness, 9D PostgreSQL CI/release로 나눈다. 각 단계는 별도 branch/worktree와 main merge gate를 사용한다.
- local/development는 JSONL, 배포 환경은 명시적 PostgreSQL 단일 sink를 사용한다. dual-write, silent fallback, Drizzle, Redis, Kafka와 custom in-memory queue는 현재 범위가 아니다.
- Goal 9D와 production 활성화 승인이 끝나면 배포는 `GAME_EVENT_STORAGE=postgres`만 사용하고 JSONL writer와 writable volume을 끈다. 기존 JSONL 파일과 repository code는 삭제하지 않고 local/test 및 명시적 rollback 경로로 보존한다.
- read-only 감사 기준 현재 JSONL은 약 82.7 MiB/17,636 event이며 lifecycle 불완전 경기와 placement 내부 gap이 존재한다. 모든 `game_start`에 포함된 nickname은 DB projection에서 제거하고 human payload는 `client_reported`로 유지한다. 실제 구현 preflight에서 수치를 다시 측정한다.
- 문서 설계 시점의 `codex/add-postgres-event-shadow`는 Goal 8C 시점에서 갈라진 오래된 branch다. current main 쪽 24 commit, old branch 쪽 6 commit으로 나뉘어 있으며 branch 고유 Drizzle/queue 구현은 payload conflict를 숨기고 queue drop, silent JSONL success와 65초 shutdown을 사용한다. CSP, Docker, 현재 8초 shutdown과 CI가 없으므로 전체 merge/rebase와 commit 전체 cherry-pick은 금지한다.
- 과거 branch에서 참고 가능한 것은 semantic identity, parameterized query, TLS/least-privilege 검토와 실제 DB integration test 아이디어뿐이다. 새 구현은 최신 main에서 `pg`와 검토된 SQL로 다시 작성한다.
- 이 문서 branch는 Goal 명세만 변경한다. SQL, dependency, CI workflow, production env, managed DB와 기존 JSONL data를 변경하지 않는다.

## Migration Goal 11A CSP/security headers merge gate (2026-07-22)

- Goal 8C가 반영된 main을 기준으로 `codex/harden-csp-headers`에서 compiled production HTTP 응답에 CSP, `nosniff`, `X-Frame-Options: DENY`와 `Referrer-Policy: no-referrer`를 적용한다. Express `x-powered-by`는 비활성화했고 새 dependency는 추가하지 않았다.
- CSP는 `default-src 'none'`에서 시작한다. 네 page의 동일한 theme pre-paint script hash 하나와 세 종류의 inline theme style hash만 허용하고, script/style attribute, eval과 wildcard origin은 허용하지 않는다. HTML의 유일한 정적 style attribute는 기존 CSS로 이동했다.
- `CSP_MODE=report-only`는 `Content-Security-Policy-Report-Only`, 기본 enforce mode는 `Content-Security-Policy`만 보낸다. 최초 report-only 관찰에서 Zod runtime의 eval probe를 확인해 shared Socket contract에 공식 `jitless` 설정을 적용했고 이후 네 page의 `securitypolicyviolation`, console error와 pageerror는 0건이다. React style prop과 개별 `element.style` property는 위반이 없어 변경하지 않았다.
- 불필요한 static directory redirect는 비활성화했다. Express static 오류는 4-인자 error middleware가 유효한 4xx/5xx status를 보존하면서 두 CSP header를 제거하고 선택된 mode의 header 하나만 다시 적용하며 raw error 내용은 노출하지 않는다.
- `roomClient`의 same-origin `io()`와 `/socket.io/socket.io.js`, Vite proxy와 Socket.IO built-in client serving은 유지한다. CSP의 추가 connect destination은 `SOCKET_ALLOWED_ORIGINS`와 분리된 `CSP_CONNECT_ORIGINS`만 사용하며 WHATWG URL로 protocol, credentials, path, query, fragment와 wildcard를 검사한다.
- first-party TS/TSX와 bundle source map은 HTTP 404를 유지한다. Socket.IO가 공개하는 third-party client map은 기존 built-in serving을 보존하기 위한 승인된 200 예외이며 first-party source를 포함하지 않는다.
- Node `24.18.0`/npm `11.16.0`에서 header/hash와 HTTP mode targeted 5/5, artifact 1/1, source-less release 1/1과 report-only/enforce CSP browser gate 각각 1/1이 통과했다. `/pages` 404와 hashed asset Range 416에서도 선택된 CSP mode 하나만 존재한다. `bash scripts/verify.sh`는 Node tests 592 pass·기존 조건부 1 skip, Vite-dev는 기존 8 pass·production-only 2 skip, enforce production Playwright는 Single/PVP/PVE를 포함해 35/35다.
- HSTS, COOP/COEP/CORP, report collector, dependency hardening과 외부 TLS/reverse proxy는 이번 Goal 범위가 아니다. WebKit/Firefox와 실제 배포 origin은 미검증이며 production에서 외부 connect destination이 필요하면 exact `CSP_CONNECT_ORIGINS`를 별도로 설정해야 한다.
- Goal 11A는 local merge gate에서 멈춘다. push, main merge, branch 삭제, Goal 11B와 보류된 Goal 8D/9/10/SPA는 수행하지 않는다.

## Migration Goal 11B Dependency hardening merge gate (2026-07-22)

- Goal 11A가 반영된 main을 기준으로 `codex/harden-dependencies`에서 fresh npm audit의 유일한 low advisory인 `body-parser@2.2.2`의 invalid-limit DoS 경계를 검토하고 patched `2.3.0`으로 갱신했다. `package.json`, production source, script와 engine 설정은 변경하지 않았다.
- Express는 `body-parser` 모듈을 로드한다. 현재 애플리케이션은 `express.json()`, `express.urlencoded()`, `express.raw()`, `express.text()` 또는 `body-parser` middleware를 생성하지 않으므로 취약점의 invalid-limit 처리 경로는 현재 코드에서 도달하지 않는다. 그래도 알려진 취약점을 제거하기 위해 Express의 기존 `^2.2.1` 범위와 Node 24에 호환되는 patched version을 적용했다.
- lockfile 변경은 `body-parser@2.3.0`, 그 dependency인 `type-is@2.1.0`과 각 모듈 아래 `content-type@2.0.0` 네 entry뿐이다. 모든 변경 package는 npm registry URL과 integrity를 가지며 install-script allowlist는 optional `fsevents@2.3.2`, Vite 내부 optional `fsevents@2.3.3` 두 개로 유지된다.
- Node `24.18.0`/npm `11.16.0`에서 `npm ci --ignore-scripts`, production/full npm audit 0건, artifact 1/1, source-less release 1/1이 통과했다. `bash scripts/verify.sh`는 Node tests 592 pass·기존 조건부 1 skip, Vite-dev는 8 pass·production-only 2 skip, production Playwright는 CSP·Socket.IO·Single/PVP/PVE를 포함해 35/35다.
- 기존 `tetris-ml` 환경은 수정하지 않았다. `/private/tmp`의 별도 prefix에서 `environment-ml.yml` exact pin을 clean resolve해 Python 115/115를 통과한 뒤 prefix를 제거했다. 기존 `npm run verify:ml`도 Node 35/35·Python 115/115를 통과했고 source/dist V4 model SHA-256은 모두 `ff64b0d3e4cd9eb6c6d7920f2cbe961f1d70e4c90ccc69a5d9ab8bcd410cb33d`다.
- `package.json`과 `environment-ml.yml` checksum은 기준과 동일하다. `environment-ml.yml`은 exact top-level pin을 제공하지만 전체 transitive package/build lockfile은 아니며, Conda solver와 defaults channel의 미래 metadata 변화는 남은 재현성 한계다.
- rollback은 현재 Goal 11B 문서 커밋을 먼저 revert한 뒤 dependency 커밋을 revert하고 `npm ci --ignore-scripts`로 기준 lock resolve를 복구한다. Python/Conda 파일은 변경하지 않아 별도 rollback이 없다.
- Goal 11B는 clean local merge gate에서 멈춘다. push, main merge, branch 삭제, Goal 11C와 보류된 Goal 8D/9/10/SPA는 수행하지 않는다.

## Migration Goal 11C Production Docker main integration (2026-07-22)

- Goal 11B가 반영된 main을 기준으로 `codex/add-production-docker`에서 official Node `24.18.0-bookworm-slim` digest를 고정한 multi-stage image를 추가했다. 이후 사운드 재시도 수정이 포함된 최신 main을 merge commit으로 동기화했으며 기존 Goal 11C 커밋과 Docker 계약을 보존했다. build dependency와 production dependency 설치를 분리하고 runtime에는 `dist`, production `node_modules`와 명시적인 `/app/data/logs` 경계만 둔다. package/lockfile과 dependency는 변경하지 않았다.
- runtime은 built-in `node` user로 실행하며 exec-form `CMD`, read-only root filesystem과 named JSONL volume을 사용한다. health check는 내부 상태를 노출하지 않고 `/`의 성공 여부만 확인한다. `.env`, credential, source, test, devDependency, first-party TypeScript와 source map은 image에 포함하지 않는다.
- SIGTERM은 Socket.IO session cleanup interval, disconnect grace timer와 authoritative room ticker를 idempotent하게 정리하고 Socket.IO가 연결된 HTTP server를 닫는다. 8초 상한을 두었고 실제 container는 0.16초, exit code 0으로 종료됐다. restart 뒤 named volume의 기존 JSONL이 유지됐다.
- production browser의 same-origin Socket.IO polling은 `Origin` header를 보내지 않는 실제 동작을 확인했다. exact origin allowlist 필수 정책과 cross-origin 거부를 유지하면서 `Sec-Fetch-Site: same-origin`과 allowlisted `Host`가 함께 맞는 경우만 no-Origin polling을 허용한다. 일반 no-Origin 요청과 forged/unlisted host·origin은 계속 거부한다.
- 동기화 코드로 새로 build한 local image는 `tetris-multi:goal11c-6d09a28`, image ID `sha256:6c5a00b67f4013d901f6913da89f5328299b5c5ccf3cd47e9d054e77886118db`, linux/arm64 88,083,089 bytes다. health `starting → healthy`, non-root/read-only, writable JSONL volume, 네 page·asset·Socket.IO client HTTP 200, CSP/security header, first-party TS/TSX/map 404와 public Socket.IO map 200 예외를 확인했다.
- container PVP/PVE Playwright는 6/6, `bash scripts/verify.sh`는 Node tests 594 pass·기존 조건부 1 skip, Vite-dev는 10 pass·production-only 2 skip, production Playwright는 37/37 통과했다. named volume은 재시작 전 484줄의 hash를 재시작 후 prefix에서 그대로 유지했고 lifecycle 로그 1줄을 append했으며, 최종 SIGTERM은 0.16초·exit code 0으로 종료됐다. production/full npm audit은 기존 Goal 11C 검증에서 모두 0건이다.
- 첫 production image라 실제 이전 image로의 downgrade는 검증할 대상이 없다. 현재는 commit tag와 image ID 재실행만 확인했으며, 다음 배포부터는 배포 전 현재 registry digest를 보존하고 실패 시 해당 digest로 동일 runtime 환경을 재기동한다. registry publish/deploy, amd64 build, 외부 TLS/reverse proxy와 장시간 soak는 미검증이다.
- Goal 11C는 main과 origin/main에 반영됐다. image publish/deploy, branch 삭제, Goal 11D와 보류된 Goal 8D/9/10/SPA는 수행하지 않았다.

## Migration Goal 11D CI execution gate (2026-07-23)

- Goal 11C가 반영된 main을 기준으로 `codex/add-migration-ci`에 GitHub Actions workflow 하나를 추가했다. `fast`, `browser`, `docker` 세 job은 `ubuntu-24.04`에서 실행하고 `.nvmrc`를 Node 단일 기준으로 사용한다. 실제 npm 버전은 출력만 하며 `11.16.0`으로 고정됐다고 주장하지 않는다.
- `fast`는 pull request에서 base/head merge-base부터 head까지, main push에서 `github.event.before`부터 `github.sha`까지 committed diff를 검사하고 수동 dispatch에서는 현재 HEAD commit을 검사한다. 이어 `npm ci --ignore-scripts`, `bash scripts/verify.sh`와 `npm run test:release`를 실행한다. `browser`는 독립 checkout·Node setup·clean install 뒤 기존 Playwright webServer lifecycle로 Chromium Vite-dev와 production PVP/PVE를 실행한다. `docker`는 registry push 없이 local image를 만들고 고유 container/volume, read-only root, JSONL writable volume, bounded health, HTTP/CSP/source-map 404와 SIGTERM exit 0을 확인한다.
- workflow 권한은 `contents: read`뿐이며 공식 `actions/checkout`과 `actions/setup-node`를 검증된 full commit SHA로 고정했다. npm cache는 `package-lock.json`에 연결하되 모든 job이 clean install을 수행해 cache miss에도 동작한다. trace, HTML report, JSONL을 포함한 실패 artifact는 redaction 정책 전까지 업로드하지 않는다.
- token rotation, stale credential 보존과 URL/DOM/console 비노출 E2E는 token 원문을 matcher에 넘기지 않는 boolean 비교로 바꿨다. 관련 production Playwright 19/19, canonical Node 594 pass·기존 조건부 1 skip, source-less release 1/1, Vite-dev 10 pass·2 skip, production Playwright 37/37과 Docker smoke가 통과했다. Docker smoke는 root HTML에서 동적으로 찾은 hashed module을 실제 HTTP 200으로 확인한 뒤 같은 module의 map 404를 확인한다.
- Draft PR [#1](https://github.com/Sleepingco/Tetris_multi/pull/1)의 GitHub-hosted `ubuntu-24.04` clean run [#1](https://github.com/Sleepingco/Tetris_multi/actions/runs/29960528790)에서 `Fast gate`, `Chromium PVP and PVE`, `Production container smoke`가 모두 통과했다. fast는 cache miss 후 저장, browser는 cache hit였고 Node 594 pass·기존 조건부 1 skip, release 1/1, Vite-dev 10 pass·2 skip, production 37/37과 Docker health/HTTP/CSP/artifact/shutdown이 통과했다. 의도적인 type/build/unit/E2E 실패 routing, main push·수동 dispatch event와 branch protection 연결은 실행하지 않았으며 사용자가 포트폴리오 범위의 수용된 미검증 위험으로 보류했다. 이를 검증했다고 주장하지 않고 workflow/branch-protection 변경 시 재검토한다. registry/deployment와 optional ML workflow는 수행하지 않았으며 Goal 11D는 PR merge gate다.
