# 사람 모방 AI 배포와 복구

GitHub Actions의 기존 운영 배포를 실행하면 Git 아카이브에 포함된 두 파일을 Docker가 읽기 전용으로 복사한다. [Dockerfile](../../../Dockerfile)은 SHA-256이 다르면 빌드를 중단하고, 정상 이미지에서는 PVE_CNN_ENABLED=1을 기본으로 설정한다. 두 모델은 정적 웹 경로 밖의 `/run/tetris-models/`에 있다. 저장소에 접근할 수 있는 사람은 가중치를 내려받을 수 있다.

- `serving-models/model.json`은 동결 P/A/T 모델이다.
- `serving-models/weights.f32`는 CNN P4 배치 모델이다.

호스트 Compose 파일은 78bddf6 기준과 같아야 한다. 111f042의 수동 마운트를 이미 반영한 서버는 배포 전에 현재 [Compose 파일](../../../compose.production.yml)과 일치시킨다. 별도 모델 업로드나 production.env 수정은 필요 없다.

로컬에서는 Node 24.18.0으로 `npm run start:cnn`을 실행한다. 배포 후 `/_features/human-imitation`에서 enabled와 cnn이 모두 true인지 확인하고 AI PVE에서 사람 모방 AI를 선택해 보통 난이도로 시작한다. 초기 로드 실패 시 서버는 `PVE_CNN_UNAVAILABLE`을 출력하고 메뉴를 숨긴다.

2026-12-17부터 여러 방이 한 작업자를 공유한다. [동시 경기 측정과 장애 복구 절차](cnn-worker-load.md)를 참고한다. 반복되는 P4_RESTART, 휴리스틱 전환, 입력 지연을 함께 확인한다.

복구 시 기존 운영 절차로 직전 정상 이미지로 롤백한다. CNN만 끄려면 Dockerfile의 PVE_CNN_ENABLED 값을 0으로 바꿔 다시 배포한다. 모델 교체 시 서버 로더와 Dockerfile의 지문도 함께 검증한다.
