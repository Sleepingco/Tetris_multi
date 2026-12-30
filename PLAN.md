# PLAN

이 문서에는 **현재 상태와 다음 작업**만 둔다. 끝난 작업은 한두 줄과 상세 문서 링크로 줄이고, 변경 이력은 [change-log.md](change-log.md)에 적는다. 2026-12-30까지의 날짜별 기록은 [보관 문서](docs/archive/plan-history-2026-12-30.md)로 옮겼다.

## 운영 상태

- 마지막 배포는 2026-12-18의 [`560eadc`](https://github.com/Sleepingco/Tetris_multi/actions/runs/50155077485)이며 DB 스키마는 3이다. CNN P4 사람 모방 AI와 모바일 대전 화면이 포함됐다.
- OCI VM 한 대에서 앱 하나, PostgreSQL, Caddy를 Docker Compose로 실행한다. 방과 경기는 앱 메모리에만 있어 배포할 때 진행 중인 경기가 끊긴다.
- 운영 이벤트는 PostgreSQL 한 곳에만 저장한다. 로컬과 테스트의 기본값은 JSONL이다.

## 배포 전 변경

`main`에는 있지만 운영에는 아직 배포하지 않았다.

| 변경 | 내용 |
| --- | --- |
| 홈 바로 대전 | 버튼 한 번 또는 로비 주소의 `?play=ai`로 CNN P4 경기를 시작한다. 모델을 쓸 수 없으면 로비에서 휴리스틱 대전을 안내한다. 링크 미리보기 태그와 이미지를 추가했다. |
| 소리 | 홈·로비 `Paper Comet`, 싱글·대전 `Liquid Atlas`. [출처와 라이선스](README.md#음원-출처와-라이선스). 줄 삭제음은 줄 수에 따라 높이와 음량이 커지는 합성음이다. |
| 대전 결과와 재대결 | 경기 시간, 점수, 줄, 보낸 공격, 초당 배치 수를 서버 기록으로 보여 준다. 두 사람이 모두 누르면 같은 방에서 바로 다시 시작한다. |
| 싱글 | 10줄마다 레벨이 오르고 하강이 15% 빨라진다. 최고 점수는 브라우저에 저장한다. `P`·`Esc`·버튼으로 일시정지하며 탭을 벗어나면 자동으로 멈춘다. |
| 화면 마감 | 404 화면, 네 페이지 공통 초기 배경, 한국어 HUD 문구. 기기의 ‘동작 줄이기’를 켜면 대전 투사체와 보드 반응을 생략한다. |
| 응답 헤더 | hash가 붙은 파일의 1년 캐시와 HSTS는 앱에 넣었다. 압축은 [서버 Caddyfile에 한 줄을 직접 추가](docs/operations/deployment/postgres-production-runbook.md#http-응답-설정--압축캐시hsts)해야 적용된다. |

`match:finish`에 필수 값이 추가되어 이전 버전 화면과 새 서버를 섞어 쓸 수 없다. 앱 이미지 하나에 함께 들어 있으므로 평소처럼 배포하면 된다.

## 다음 작업

1. **V3 로그 누락**: 격리 부하 시험에서 현재 V3는 30명일 때 810건 중 756건, 100명일 때 600건 중 43건만 저장했다. 저장 준비 결과를 재사용하면 각각 810건과 108건이었다. 이 안부터 검증한다. [CPU 진단](docs/operations/deployment/postgres-v3-cpu.md) · [PVP 부하](docs/operations/deployment/postgres-v3-pvp-load.md)
2. **게임 로그 V4**: 조각별 입력 시도와 AI 결정을 V3와 따로 기록하는 [설계](docs/ai-ml/strategy/game-log-v4-design-plan.md)만 있다. DB 변경, 수집, 배포는 하지 않았다.
3. **사람 모방 AI의 시간 보정**: PVP와 PVE를 모두 한 세션이 3개뿐이라 [세션 편중](docs/ai-ml/experiments/human-imitation-feedback-audit-2026-12-17.md)을 먼저 확인한다. 연구 순서는 [AI 계획](docs/ai-ml/strategy/ai-plan.md)을 따른다.
4. **운영 자동화**: 정기 백업·90일 보존·디스크 경고와 VM 재부팅 복구 확인이 남았다. 절차는 [운영 runbook](docs/operations/deployment/postgres-production-runbook.md)에 있다.

## 알려진 한계

- 운영 동시 접속 한도는 정하지 못했다. [OCI 부하 시험 계획](docs/archive/plan-history-2026-12-30.md#oci-부하-테스트-환경-구성-계획)은 실행 전이다.
- 터치 조작은 자동 검사만 통과했다. 실제 기기의 조작감은 확인하지 않았다.
- 자동 브라우저 검사는 Chromium만 다룬다. WebKit·Firefox와 장시간 실행은 확인하지 않았다.
- 재대결은 서버가 켜져 있는 동안만 유효하다. 서버가 재시작되면 방과 함께 사라진다.
- `placementResult.backToBack`은 고정 이후가 아니라 [공격 계산에 쓴 이전 상태](docs/archive/plan-history-2026-12-30.md#주요-필드)에 가깝다. 로그를 분석할 때 주의한다.

## 유지하는 결정

- 대전의 최종 판정은 서버가 한다. 상대 보드는 서버 snapshot만 적용하고, 내 보드는 예측을 우선하되 게임 종료와 공격 적용에서만 전체를 맞춘다.
- 사람 모방 AI는 동결한 P4·A0·T2/T와 조작 보조를 사용한다. 새 모델은 별도 실험과 승인을 거쳐 교체한다.
- PostgreSQL과 JSONL에 동시에 쓰거나 실패를 숨기고 다른 저장소로 넘기지 않는다.
- SPA 전환, 여러 앱 인스턴스, 무중단 배포는 하지 않는다. 필요한 조건은 [배포 단계 기록](docs/archive/plan-history-2026-12-30.md#6-배포-안정화와-무중단-배포-경계)에 있다.
- LLM은 분석 결과를 설명하는 용도로만 검토하며 게임 판단에 쓰지 않는다.

## 구조와 계약

| 알고 싶은 것 | 문서 |
| --- | --- |
| 폴더별 책임과 작업 규칙 | [AGENTS.md](AGENTS.md) |
| 엔진·멀티플레이·AI의 구조와 이유 | [구조 보고서](docs/architecture/current-project-architecture-report.md) · [시스템 구조 학습 자료](docs/learning/01-SYSTEM-ARCHITECTURE.md) |
| Socket 메시지 형식 | [socketContracts.mjs](src/shared/socketContracts.mjs) |
| 로그와 데이터 기준 | [로그 정책](docs/ai-ml/strategy/game-log-dataset-policy.md) · [이벤트 저장 설계](docs/operations/database/database-event-storage-blueprint.md) |
| AI 모델과 실험 | [AI 문서 색인](docs/ai-ml/README.md) |
| 배포·백업·복구 | [운영 runbook](docs/operations/deployment/postgres-production-runbook.md) · [사람 모방 AI 배포](docs/operations/deployment/cnn-pve.md) |
| 문제 해결 사례 | [troubleshooting](docs/quality/troubleshooting.md) |
