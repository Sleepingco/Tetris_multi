# 사람 모방 AI 운영 준비

기본 정책은 휴리스틱이다. 로컬에서는 두 가중치를 준비하고 Node 24.18.0으로 `npm run start:cnn`을 실행한다. 로비의 AI PVE에서 사람 모방 AI를 선택한다. 기존 V4와 이전 모방 미리보기는 메뉴에서 제거했다.

1. GitHub Actions는 배포 전에 저장소와 호스트의 Compose 파일을 `cmp`로 대조한다. 기존 설정을 백업하고 이번 [Compose 변경](../../../compose.production.yml)을 검토한 뒤 호스트의 `/srv/tetris/repository/compose.production.yml`과 일치시킨다. 비활성 배포도 이 검사를 거친다.
2. 가중치는 Git과 이미지에서 제외한다. 아래 두 파일을 VM의 `/srv/tetris/models/`에 파일명 그대로 보관하고 SHA-256을 대조한다. 컨테이너 node 사용자가 디렉터리 탐색과 파일 읽기를 할 수 있어야 한다. 마운트 대상은 `/run/tetris-models`이며 읽기 전용이다.
3. 활성화하려면 호스트 `/srv/tetris/secrets/production.env`에 `PVE_CNN_ENABLED=1`을 설정하고 기존 배포 절차로 app을 재생성한다. PostgreSQL 단일 저장 설정과 메모리 한도는 그대로 둔다.
4. `/_features/human-imitation`에서 enabled와 cnn이 모두 true인지 확인한다. 로비에서 보통 난이도로 대국을 시작하고 CNN P4 동작 표시와 종료를 확인한다. 초기 로드 실패 시 서버는 `PVE_CNN_UNAVAILABLE`을 출력하고 메뉴를 숨긴다. OCI 동시 경기 부하와 PostgreSQL 실측은 별도 확인이 필요하다.
5. 해제하려면 값을 0으로 되돌리고 app을 재생성한다. 이전 릴리스로 복구할 때는 호스트 Compose도 해당 버전과 일치시킨다. 데이터와 볼륨은 유지한다.

| 로컬 파일 | SHA-256 |
| --- | --- |
| `data/models/human-imitation-frozen-v1/model.json` | `b5b896242d7ea34b9956013880450e9732115fcc8c556e21312783bda09e5a56` |
| `data/models/human-placement-cnn-p4-v1/weights.f32` | `41c285b9bd1b224034e614e020e786f8d54730a02da44748e7e9b3b0dec94254` |
