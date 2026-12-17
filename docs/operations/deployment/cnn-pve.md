# 사람 모방 AI 배포와 복구

GitHub Actions의 기존 운영 배포를 실행하면 Git 아카이브에 포함된 두 파일을 Docker가 읽기 전용으로 복사한다. [Dockerfile](../../../Dockerfile)은 SHA-256이 다르면 빌드를 중단하고, 정상 이미지에서는 PVE_CNN_ENABLED=1을 기본으로 설정한다. 두 모델은 정적 웹 경로 밖의 `/run/tetris-models/`에 있다. 저장소에 접근할 수 있는 사람은 가중치를 내려받을 수 있다.

- `serving-models/model.json`은 동결 P/A/T 모델이다.
- `serving-models/weights.f32`는 CNN P4 배치 모델이다.

### 첫 조작 대기 (T2)

[첫 입력 분포](../../../src/server/assets/first-input-t2.json)는 서버 빌드에 포함된다. [타이밍 실험](../../ai-ml/experiments/human-first-input-timing-2026-12-17.md)의 start-model.json 중 T2 표 56개를 모두 비교해 같은 첫 버튼과 줄 삭제 여부에서 직전 속도 구간별 값이 동일한 것을 확인했다. 14가지 조합은 중복 제거 후 9개 분포를 참조한다. 각 분포는 밀리초 단위의 분위수 1,024개다. 실험 산출물이나 Python이 없어도 서버에서 사용할 수 있다.

- [조작기](../../../src/server/services/humanImitationLocalPve.ts)는 첫 조각을 즉시 시작하고 이후 조각의 첫 버튼이 정해지면 게임 ID와 조각 순번으로 분포에서 시간을 뽑는다. 후속 입력은 동결 T가 담당한다.
- [서버 타이머](../../../src/server/services/authoritativeTickerService.ts)는 중력과 입력으로 고정된 경우 모두 고정 시각을 기준으로 삼는다. 직전 줄 삭제 연출이 있으면 350ms를 한 번만 반영한다. 추론 중 만기가 지나면 바로 실행할 수 있다. 이전의 하드드롭 550ms 하한은 제거했다.
- 같은 24시드로 서비스 조작기를 가상 시계에서 확인했다. 목표는 실험과 960개 모두 일치했다. 첫 대기는 실험용 시드 문자열 대신 실제 경기 ID로 추출하므로 개별 시간이 달라진다. 목표 일치 960/960, 배치 간격 중앙값 888.5ms, 첫 입력 중앙값 114ms, 경기별 PPS 중앙값 0.992, 1초 내 연속 3고정 37/912였다. 동일 조각열의 회귀 확인이며 실제 대국 성공률로 해석할 수 없다.
- 기존 T0~T3 비교 노트북은 당시 T1 하한이 있던 빌드를 전제로 한다. 기존 집계는 RUN_FULL=False로 확인한다.

### 운영 확인

호스트 Compose 파일은 78bddf6 기준과 같아야 한다. 111f042의 수동 마운트를 이미 반영한 서버는 배포 전에 현재 [Compose 파일](../../../compose.production.yml)과 일치시킨다. 별도 모델 업로드나 production.env 수정은 필요 없다.

로컬에서는 Node 24.18.0으로 `npm run start:cnn`을 실행한다. 배포 후 `/_features/human-imitation`에서 enabled와 cnn이 모두 true인지 확인하고 AI PVE에서 사람 모방 AI를 선택해 보통 난이도로 시작한다. 초기 로드 실패 시 서버는 `PVE_CNN_UNAVAILABLE`을 출력하고 메뉴를 숨긴다.

2026-12-17부터 여러 방이 한 작업자를 공유한다. [동시 경기 측정과 장애 복구 절차](cnn-worker-load.md)를 참고한다. 반복되는 P4_RESTART, 휴리스틱 전환, 입력 지연을 함께 확인한다.

복구 시 기존 운영 절차로 직전 정상 이미지로 롤백한다. CNN만 끄려면 Dockerfile의 PVE_CNN_ENABLED 값을 0으로 바꿔 다시 배포한다. 모델 교체 시 서버 로더와 Dockerfile의 지문도 함께 검증한다.
