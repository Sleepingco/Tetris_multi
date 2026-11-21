# 고정 직전 Hold의 시간 효과 — 합성 코어 비교

- ID `hold-lock-timing-probe` · MODE `analyze-result` · [Notebook](../../../scripts/ml/notebooks/hold_lock_timing_probe.ipynb). 사용자 Full 완료. 아래 준비 검증은 당시 기록이다.
- [이전 전체 후보 실험](human-hold-placement-envelope.md)은 AP가 올랐지만 고정 경계의 Hold/배치 정답은 개선되지 않았다. 무보정 P를 유지하고, 이번에는 학습과 달리 **현재 규칙에서 홀드가 첫 고정 시각을 늦출 수 있는가**만 확인한다.

## 사용자 Full 결과 (2026-11-20)

- [저장 결과](../../../data/ml-experiments/hold-lock-timing-probe/run1/full-report.json) SHA `c24d4659b63b0631caeb03fe7377be1c77087629f9783855326740e06be28b2f`. 19쌍·코어 지문 검증. 성공 Hold 12쌍: 바닥 9.7–9.9초, 선반 3.2–3.4초, 즉시 접지 0.2–0.4초 증가. 스폰 차단 3쌍은 고정 전 `block_out`, 이미 사용 3쌍·이미 만료 1쌍은 0ms 차이다.
- 규칙상의 시간 효과로 별도 보존하고, 사람 의도를 재현했다는 주장이나 정책 변경으로 연결하지 않는다. [개발 동결](../../runs/human-imitation-freeze-audit-2026-11-20.md)에 새 Hold 규칙은 포함하지 않았다.

## 비교 계약

- 같은 합성 board·현재 조각·대기열·Hold 상태·고정 예산을 두 번 복제한다. 첫 팔은 입력 없이 대기, 둘째는 t=0에서 `applyAuthoritativeInput('hold')` 1회 이후 대기. 이후 둘 다 `applyAuthoritativeGravityStep()`과 기존 고정 판정만 사용하고 추가 입력·상대·공격·네트워크·AI 정책은 없다.
- 현재 server 명목 tick 100ms, 중력 500ms. 양쪽 시작 위상을 고정해 첫 호출 +100ms, 첫 중력 이동 시도 +500ms다. 이탈 없이 첫 고정/고정 전 game over 또는 25초 모의 한도까지 진행한다. 실제 방의 accumulator 위상, socket/input queue 도착과 jitter를 재현했다고 주장하지 않는다.
- 보드/상태 6개(빈 슬롯·바닥 교체·선반에서 낙하 거리 감소·스폰 즉시 접지·스폰 차단·이미 Hold 사용) 각각 남은 고정 예산 25/100/250ms와 접지 상태에서 이미 만료된 0ms 1쌍으로 Full 19쌍이다. 정상 예산은 코어 시간으로 만들고, 0ms fixture는 `remainingMs=0` 경계 상태를 명시적으로 주입한다.
- 교체 직후 lock delay, 첫 접지/첫 고정 시각, 낙하 횟수, `applied / unavailable / spawn_blocked / expired_before_hold`를 기록한다. 두 팔에서 고정이 관측된 경우만 `Hold−wait` 시간차를 계산한다. 스폰 차단은 0ms 이득이 아니라 비교 불가/즉시 `block_out`이다.

## 사용자 실행과 해석

- `tetris-ml`과 `.nvmrc` Node로 연다. 3절 3쌍 Smoke가 기본이며 기존 서버 빌드는 ignored `dist/server`만 갱신한다. 4절 `RUN_FULL=True`, `REVISION="run1"`로 위에서 실행하고 5절 표·그래프를 확인한다.
- 커널 PATH의 Node가 `.nvmrc`와 다르면 `NVM_DIR` 또는 기본 `~/.nvm`에서 일치하는 버전을 찾는다. 다른 위치에 설치했다면 `HUMAN_CANDIDATE_NODE`로 실행 파일을 지정한다. 지정한 버전이 다르면 기본으로 우회하지 않고 오류로 표시한다.
- Full 출력은 `data/ml-experiments/hold-lock-timing-probe/<revision>/full-report.json` 하나다. 기존 revision 덮어쓰기 금지. 저장본만 읽으려면 `RUN_SMOKE=False`, `RUN_FULL=False`, `READ_SAVED=True`로 둔다.
- 양의 값은 **이 재현 조건에서 자동 고정까지 모의 시간이 늘어남**을 뜻한다. 사람의 의도·실제 반응에 주어진 시간·전략의 유불리 또는 강함을 입증하지 않는다. 로그/DB·학습·runtime/PVE·제품·Git을 바꾸지 않는다.

## 준비 검증 (2026-11-20)

- Notebook 구조·빈 출력·Full 기본 차단, 3쌍 Smoke 반복과 추가 경계 4쌍, 변조 리포트 거부, 임시 출력의 저장/읽기·덮어쓰기 거부, pandas/Matplotlib를 확인했다. 사용자 19쌍 Full은 실행하지 않았다.
- `npm run verify:ml` 통과, `bash scripts/verify.sh` 805 통과·1 skip·실패 0. 링크·공백과 이전 ML 리포트 checksum 불변, 새 Full 산출물 없음.

## Node 선택 오류 수정 (2026-11-20)

- Node 22.18.0을 우선 찾는 PATH에서 이전 오류를 재현했다. 수정 후 동일 PATH에서 Node 24.18.0을 자동 선택해 서버 빌드와 3쌍 Smoke를 통과했다. `NVM_DIR` 미설정 경로 및 명시적 버전 불일치 거부를 확인했고, 사용자 Full 설정을 보존했다.
