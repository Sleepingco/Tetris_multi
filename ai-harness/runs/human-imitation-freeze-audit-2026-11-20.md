# Human 모방 AI 개발 후보 동결 감사 — 2026-11-20

## 결론

- MODE `freeze-audit` · 상태 `development_checkpoint_frozen_local` · branch `main`, base HEAD `7f19de0`. **이 worktree에서 기존 가중치와 실행 정의를 고정해 재현할 수 있는 개발 checkpoint**다. 새 모델·데이터 복사본, 외부 백업/복구 증명, commit은 없다. `canonicalArtifact=false`, `humanHeldOutEvidence=false`, `productionIntegration=false`.
- 실행 조합: **무보정 P → 목표 조건 A(6,224 updates) + 기존 실행 보정 → 행동 조건 T → 기존 authoritative core**. 새로운 홀드 점수 상수, 1위/전체 후보 홀드 분류기, 고정 직전 시간을 벌기 위한 규칙은 모두 제외한다.
- P는 현재 40행 코드의 기존 도달 후보에서 Hold/no-Hold와 배치를 함께 선택한다. A 보정은 `off_goal_hard_drop → rejected_move_retry → final_hard_drop_check`다. T의 기존 시간 선택은 바꾸지 않았다. 첫 입력 전 생각 시간은 학습되지 않았다.

## 동결 지문과 재현 확인

| 대상 | 보존 지문 |
| --- | --- |
| P/T 원본 JSON(묶음의 A는 미사용) | `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f` |
| 실제 사용하는 A JSON | `3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60` |
| 로드된 P/A/T의 기존 `model_digest()` | `94bf9b368ae81da4eb8a2448893e4b0e2270658142a792dfa78b7b92d6fadb1b` |
| 새 시드 Full report | `49dfef6ec4d34416cf19c02b47e92c073d10cc6ecc272e7f1c5dbf563b8fa1ca` |
| 새 시드 Notebook `definitions` SHA | `a6790a9cb06b4f25181876de97e07e838dcd9a8c8486d3ed72c9e2bba718b158` |
| 보정 조합 Notebook `definitions` SHA | `1c58397bbd0d1a718209a56a0e439d5db86566e87c81c838d16a6d664e4128f0` |
| 코어 소스 27개 / 컴파일 38개 비교 SHA | `6c7d3ababea23ec33ea05d6bfe863b0576892ab6b3ab2d0618f66cca5f32b75f` / `49c87ecd292199fc007cbd575fecc0bfbc954bdec40de607ef1b715877b0f0c2` |

- 기존 [새 시드 Notebook](../../scripts/ml/notebooks/human_action_unseen_core_seeds.ipynb)의 `read_result()`로 30쌍·집계·세 가지 보정과 모델/리포트/환경 계보를 검증했다. 기존 환경과 일치: arm64 CPU, Node 24.18.0, Python 3.12.13, NumPy 2.5.1, pandas 3.0.3, SciPy 1.18.0, scikit-learn 1.9.0, Matplotlib 3.10.8, PyTorch 2.15.0 float32, BLAS/Torch 1 thread.
- 실제 가중치를 두 번 따로 로드하고, 각 로드에서 코어 subprocess를 구간마다 새로 열었다. 기존 P/T가 두 정책에서 동일하며 추론 전후 가중치 지문이 불변이다. 두 짧은 구간(각 6 episode)의 조각 순서·목표/점수·조작/간격·재시도/하드드롭 기록은 저장본 prefix 및 두 로드 사이에서 정확히 일치했다.
- `012`: 6/6 도달, Hold 1회 성공, 감사 상한인 6 placement에서 중단. `015`: 5/6 도달, 재시도 6건·최종 하드드롭 검사 1건/차단 1건, 기존 `step_budget` 종료 재현. 두 구간의 JSON bytes SHA `08da4e2f7532de88b7c5eda94123bf61b06b7b5cc4e6f19d400aec453cf1ae5a`.
- 새 시드 30쌍은 재실행하지 않았다. 저장 결과에서 목표 도달 시드 평균 89.11→90.83%(18 개선·12 동일·0 악화), 후보 1,581/1,610 목표 도달, 잘못된 고정 16회, 예산 실패 13회였다. 후보의 `systemError`·`staleExecuted`·heuristic fallback은 모두 0이다. 해당 수치는 외생 공격 없이 구성한 offline 코어 실행에서만 유효하다.
- 주의: 시드 `013`은 후보도 1/2 목표만 도달했다. Hold 목표는 27회, 해당 목표 도달 25회지만 이것은 사람의 Hold 판단 정확도가 아니다. 비교된 사람 기록과 코어 에피소드는 같은 판이 아니다. 개발 Validation 반복 사용·단일 학습 checkpoint·20행 보드의 미관측 영역 및 실제 Hold 순간 관측 부재를 유지한다.
- [고정 직전 홀드 비교](../ml-experiments/experiments/hold-lock-timing-probe.md)는 19 합성 쌍에서 규칙을 확인한 별도 증거다. 사용 가능 여부·스폰·낙하 거리에 따라 첫 고정까지 시간이 달랐으며, 사람의 의도 증거나 모델 가중치 변경은 아니다.

## 이 worktree에서 확인하는 법

1. `tetris-ml`에서 [새 시드 Notebook](../../scripts/ml/notebooks/human_action_unseen_core_seeds.ipynb)을 연다. **5절 `RUN_FULL=False`**, **6절 `READ_SAVED=True`, `READ_REVISION="run1"`**로 저장 결과를 읽는다. 이미 있는 `run1`은 덮어쓰지 않는다.
2. 짧은 구간만 다시 확인하려면, 그 Notebook에서 정의와 기본 fixture를 실행해 `build`가 준비된 뒤 아래를 별도 셀에서 실행한다. `run_full()`은 호출하지 않는다.

```python
saved = read_result("run1")
by_seed = {row["seed"][-3:]: row for row in saved["pairs"]}
_, frozen_model = fixed_arms()
for suffix in ("012", "015"):
    row = by_seed[suffix]
    with l1["threadpool_limits"](limits=1), diag["LockTraceBridge"](build, restrict=True) as world:
        replay = parent["run_composed"](world, frozen_model, row["seed"], 6, 1)
    original = row["candidate"]
    assert replay["run"]["episodes"] == original["run"]["episodes"][:6]
    assert replay["selections"] == original["selections"][:6]
    for field in ("retryEvents", "dropRechecks"):
        assert replay[field] == [event for event in original[field] if event["turn"] <= 6]
```

3. 보존 단위는 가중치 두 개만이 아니다. 현 오프라인 로더가 여는 **ignored 입력**의 SHA-256 목록은 아래와 같다. Notebook 소스는 위 진입점이 불러오는 정의를 포함해 현재 worktree에 남아 있다. 새 clone/다른 머신에서 이 경로를 복구하고 재현하는 검사는 미실행이다. 외부 전달 또는 서빙 자체 패키지는 별도 작업으로 다룬다.

```text
8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b  data/datasets/human-mixed-training-ready-v1/run1/manifest.json
ce2da7e0ecac7a702bfacd694a3781da656ccd9da9dd0f8122ea6175cc03fe87  data/ml-experiments/human-action-early-lock-single-intervention/run1/full-report.json
776cd6c5fcc058d65fdb9cbfc0e1b7e3ba2ad13c456e091116c8ad5b47137452  data/ml-experiments/human-action-final-hard-drop-check/run1/full-report.json
3deee7a2d1c571f84bff90917664c57ee9b32c9be5f90122c76b52bc24856b60  data/ml-experiments/human-action-goal-conditioned-budget/run1/candidate-model.json
abf6986b18ea005fecc407f5364794440d6030cadb2f038be2c70aedf4740490  data/ml-experiments/human-action-goal-conditioned-budget/run1/full-report.json
68b19ac87601ab104f4881f8afe59bde15f319b5a099162275c597022210e49a  data/ml-experiments/human-action-goal-conditioned-gru/run1/candidate-model.json
19e8c578b63af98b53a6634ae83c6efab238208ace44ed01b94e571d3d581dd8  data/ml-experiments/human-action-goal-conditioned-gru/run1/full-report.json
bea3cb368ca47778e0569fe566c2c27d0c2ae19877bb91e5ef7656639c34f1db  data/ml-experiments/human-action-gru-goal-local-context/run1/full-report.json
47399b5ceeb968ca3db101fa4d19916d22cd98e90624bdb0fb855729f9bbbe4a  data/ml-experiments/human-action-gru-mixed-budget/run1/candidate-model.json
4c23bb50317285edf577dc9573165ce7f772f6baec89711329e4c01fb165cc7c  data/ml-experiments/human-action-gru-mixed-budget/run1/full-report.json
75c48a56af00332a8e0acf18db1a4ff9b1404420fd33ee72a6abedfdf866708c  data/ml-experiments/human-action-gru-mixed-transfer/run1/40-only-model.json
8bf3f97f5732241c555bd8abfe796208aeb042e3fb1c164a2fa98bd92053d13c  data/ml-experiments/human-action-gru-mixed-transfer/run1/full-report.json
74e8eca373478db0ec2be107aece4149077e237e29efdfbd1095cacb6882e3ce  data/ml-experiments/human-action-gru-mixed-transfer/run1/mixed20-40-model.json
2e732479aae918dea1cddd379ea3aa0903286c34b6b7b112e92bdaf12a04d00a  data/ml-experiments/human-action-gru-window-comparison/run1/full-report.json
7afa33674c76d1090a3b16eaccab91672db604a801ae31897892319ecb0a1eac  data/ml-experiments/human-action-gru-window-comparison/run1/gru-8-model.json
0765957a488428756c3848a1f0a343d2e01cc07ffc4e30dbecd085e07ede17e4  data/ml-experiments/human-action-gru-window-comparison/run1/gru-full-model.json
9f2486a447eb3a734e0f89b17bbb2af4889a72a1b257fc76232534267054114f  data/ml-experiments/human-action-off-goal-hard-drop-guard/run1/full-report.json
bd47bbf3eb24ad7eb4d98760969f25a1925658ce170849a351cb9eba25ea3612  data/ml-experiments/human-action-rejected-move-retry-guard/run1/full-report.json
ff3a8293c4a990ffa98a1f2ddcbaab10d0cb44de28c00b77505393bf3f6d0236  data/ml-experiments/human-action-residual-wrong-lock-diagnosis/run1/full-report.json
2dd98a0583d91b1f4a82db218db964786f9a6dc0ce931655a87e16cd6afd548e  data/ml-experiments/human-action-rotation-awareness/run1/action-model.json
356097d493d876ea6156e5a115cfbd27871f4bd1dab7ea3da542e3e12143c010  data/ml-experiments/human-action-rotation-awareness/run1/full-report.json
49dfef6ec4d34416cf19c02b47e92c073d10cc6ecc272e7f1c5dbf563b8fa1ca  data/ml-experiments/human-action-unseen-core-seeds/run1/full-report.json
42318cd2f9da51e5dc0fca74da8e3a3f1bc6ff2f58766d0aec2d912e9e262efb  data/ml-experiments/human-imitation-connected-learning/run1/full-report.json
d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f  data/ml-experiments/human-imitation-connected-learning/run1/models.json
98fc81ffe258b54d3c8561529dbf04c036548cbae5c1ea46c3e56a97a7a756a5  data/ml-experiments/human-imitation-core-rollout/run1/full-report.json
0f9bd7734d6587dc16c524e851d39db09f1ea08975a9dcf303c8a2691f976bd1  data/ml-experiments/human-imitation-failure-decomposition/run1/full-report.json
4d1fa22d2dac424791f63773efe7aa0fc302338127332144616cff07b0e5dad0  data/ml-experiments/human-placement-reachable-candidate-filter/run1/full-report.json
```

## 다음 gate와 되돌리기

- 다음은 별도 승인 아래 [PVE 체험 전 안전 검증](../../docs/ai-ml/strategy/ai-plan.md#8-p4--사용자-opt-in-체험과-마감)을 명세하는 것이다. Python→TS scorer/scheduler parity, 홀드·고정·공격·종료 뒤 stale 예약 취소, 오류 시 명시적 중단/fallback, CPU·ticker 예산, room 간 상태 격리가 미검증이다. 기존 heuristic/V4 제품 동작을 유지한다.
- 코드·모델·기존 산출물을 수정하지 않았다. 문서만 바꿨으므로 전체 suite는 반복하지 않고, 원본 report와 지문·재생·문서 링크/공백을 검증했다. 결정 철회 시 이 checkpoint 표기만 보류 처리하며 기존 모델·로그·데이터는 삭제하지 않는다.
