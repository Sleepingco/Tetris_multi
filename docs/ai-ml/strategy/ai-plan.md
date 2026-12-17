# Human 행동 모방 AI — 실행 계획

현재 단계(2026-12-17) · [T2 첫 조작 대기](../../operations/deployment/cnn-pve.md)를 로컬 CNN PVE에 연결했다. 첫 입력 이후의 T는 유지하고 하드드롭 최소 간격을 제거했다. 운영 배포는 진행하지 않았다.


### 2026-12-17 — CNN 첫 입력 대기 비교

- [T0~T3 결과](../experiments/human-first-input-timing-2026-12-17.md)에서 사람 PVE 검증 11경기의 PPS와 배치 간격 분포에 T2가 가장 가까웠다. 24시드에서 목표 성공은 모두 959/960이다. T2도 빠른 연속 고정이 많아 서비스 변경은 보류했다.

현재 단계(2026-12-16) · [CNN P4 조작 진단](../experiments/human-placement-cnn-drop-pattern-2026-12-16.md)에서 짧은 하드드롭 패턴은 조건부 BFS를 꺼도 동일했다. A0가 소프트드롭을 새로 시작하는 시점은 연속 입력과 분리해 평가한다. 현재 정책을 유지한다.

- 2026-12-16 [CNN P4 로컬 미리보기](../contracts/human-imitation-serving-artifact.md#cnn-p4-미리보기)에 Node.js 직접 추론을 연결했다. 기존 하이브리드와 P4를 로비에서 각각 선택할 수 있다. 운영 배포와 OCI 부하 평가는 진행하지 않았다.

- 2026-12-16 [사람 배치 정확도 63% 정체 진단](../experiments/human-placement-cnn-plateau-2026-12-16.md)에서 다섯 CNN의 공통 오답 417턴을 확인했다. 현재 관측과 같은 검증에서의 반복 튜닝은 종료를 권고한다. 경기 안의 Hold 빈도 차이는 미검증 가설이다.

- 2026-12-16 [P7 이력 실험](../experiments/human-placement-cnn-history-2026-12-16.md)에서 과거 배치를 포함한 P7은 개발 검증 63.28%, 길이 대조군은 63.43%, P4는 63.13%였다. 이력이 연결된 턴에서는 P7의 추가 이득을 확인하지 못했다. Node.js 직접 추론은 향후 설계 기준이다.

- 2026-12-15 [P4·P5·P6 순위 학습 비교](../experiments/human-placement-cnn-hard-negative-2026-12-15.md)에서 점수가 높은 오답을 선택한 P6은 P4보다 6턴, 무작위 P5보다 1턴 더 맞혔다. 두 차이 모두 불확실하고 Hold F1이 하락해 P4 8 epoch를 오프라인 기준으로 유지했다.

- 2026-12-15 [P4 상위 후보 분석](../../../ai-harness/runs/human-placement-cnn-top3-analyze-result-2026-12-15.md)에서 사람이 고른 배치가 2·3위였던 350건 중 257건은 Hold가 같았다. 같은 Hold 분기의 점수가 높은 오답과 정답을 비교하는 학습을 제안했다.

- 2026-12-15 [P4 학습 곡선과 서버 자원](../experiments/human-placement-cnn-learning-curve-2026-12-15.md)에서 92경기 8 epoch를 오프라인 기준으로 유지했다. 16·32 epoch에서는 과적합 징후가 나타났다. 69→92경기의 추가 효과는 불확실하다. 경량 추론의 선택 일치·운영 자원 검증은 미실행이다.

- 2026-12-15 [배치 모델 CNN 실험](../experiments/human-placement-cnn-2026-12-15.md)에서 같은 입력 MLP 44.85%, CNN 62.84%, CNN과 다섯 변화량 63.13%였다. P4는 후속 검증 기준을 충족했다. 같은 조각열의 목표 실행·생존 비교는 미실행이며 로컬 하이브리드와 동결 P·A·T는 그대로다.

- 2026-12-14 [사람 배치 판단 실험](../experiments/human-placement-board-change-2026-12-14.md)에서 동결 P의 Hold 여부를 유지하고 같은 조각의 위치·방향만 보정했다. 개발 검증 1,378턴의 정확 배치가 603→794건으로 개선됐다. Hold 후 정확 배치가 12→11건으로 줄어 사전 기준에 따라 채택을 보류했다.

- 2026-12-14 사용자 요청에 따라 [로컬 하이브리드 PVE](../contracts/human-imitation-serving-artifact.md#로컬-하이브리드-pve)를 연결했다. 동결 A0와 G가 조작하다가 좌우 반복 조건을 만족한 조각에서만 BFS가 보조한다. 로컬 체험 단계이며 운영 적용과 배포는 진행하지 않았다.

- 2026-12-14 [상시 BFS와 하이브리드 비교](../experiments/human-imitation-bfs-vs-hybrid-2026-12-14.md)를 마쳤다. 최대 120고정으로 평가한 24쌍에서 상시 BFS의 경기당 고정 수는 97.71개, 하이브리드는 89.08개였다. 사람과 P가 같은 배치를 고른 603턴의 버튼 순서 유사도는 하이브리드가 4.84%p 높았다. 사람 모방에는 동결 A0를 유지하고 상시 BFS는 실행 성능 비교에 활용한다.

- 2026-12-14 [조작 개선 최종 조사](../experiments/human-imitation-loop-recovery-2026-12-14.md)를 마감했다. 동결 A0에서 좌우 반복 중 해당 조각을 탐색기로 마무리하면 첫 발동의 목표 일치가 2/13→13/13으로 올랐다. 입력 리듬과 버튼 분포 기준 미달로 동결 P·A0·T 및 로컬 G를 유지한다. 아래에는 당시의 결정과 순서를 보존한다.

- 2026-11-30 [Hold 확률합 진단 1A](../../../ai-harness/ml-experiments/experiments/human-hold-branch-mass.md) Full을 마감했다. 개발 검증 1,378턴에서 Hold 적중 15→8, 오탐 36→33, 분기와 칸 적중 603→590으로 후보를 기각했다. 동결 P의 기존 최고점 선택을 유지한다.

갱신: 2026-11-29. **현재 단계: [마지막 좌우 왕복 복구 보조](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-bounded-cycle-assist.md) Full 마감. 새 90개에서 목표 2,481→2,482/2,700, 조기 종료 4→6으로 H를 채택하지 않는다. 빠른 정상 입력은 모방 목표로 유지하며 동결 모델·A 기준선·제품은 그대로다. [조작 강화학습](../../../ai-harness/ml-experiments/experiments/human-imitation-recovery-rl-finetune.md)은 계획만 보존하고 별도 승인 전 시작하지 않는다.**

- 서비스 연결 현황(2026-12-02): [조기 종료 진단](../contracts/human-imitation-serving-artifact.md#조기-종료-진단--같은-배치-목표-다른-실행)에서 P 목표를 정확히 실행해도 10/10 자체 게임오버였다. I자 공격 우선이나 강제 경로는 사용하지 않는다. 동결 G는 [로컬 실험 미리보기](../contracts/human-imitation-serving-artifact.md#직접-체험되돌리기)에서만 명시적으로 선택하며, 기본 정책·V4·운영 서비스는 그대로다.

- 다음 게이트: [현재 조각 관측 비교](../../../ai-harness/ml-experiments/experiments/human-action-live-state-observation.md) `S0` [Notebook](../../../scripts/ml/notebooks/human_action_live_state_observation.ipynb)을 구현했다. 사용자 Full은 대기 중이다. 기존 로그의 활용 범위와 코어에서 확인 가능한 관측 차이를 학습 없이 진단하며, 적격 표본이 있을 때만 P/T를 고정한 다음 비교를 검토한다. 새 Human 수집·재학습·제품 변경은 없다.

- [동결 모델 PVE 서버 스모크](../contracts/human-imitation-pve-safety-preflight.md#동결-모델-pve-서버-스모크-2026-11-24): 기존 ticker와 core에서 입력 3개·목표 고정 1개를 검증했다. 예약 상한 3,437ms와 추론 응답 기한 2,000ms를 분리했으며, 대기 후 입력 한 번과 중간 고정 시 예약 폐기를 확인했다.
- [여러 턴 조작 추적](../contracts/human-imitation-pve-safety-preflight.md#여러-턴-조작-추적): 무보정 목표 고정 26/27, 벽 방향 반복 차단 8회와 이른 하드드롭 1회를 확인했다. [실행 보정 대조](../contracts/human-imitation-pve-safety-preflight.md#실행-보정-대조)에서 012 반복 종료는 해소됐으나 015에서 중력 고정 실패가 남아 10×30을 보류했다. [015 진단](../contracts/human-imitation-pve-safety-preflight.md#015-여섯째-턴-진단)에서 고정 전까지 기하학적 경로는 있었고 오른쪽 이동은 선택 때부터 불가했다.
- [015 단일 조작 교체](../contracts/human-imitation-pve-safety-preflight.md#015-단일-조작-교체): 같은 289ms의 반시계 회전 한 건으로 한 행 더 내려갔지만 이후 회전이 반복돼 여전히 목표를 놓쳤다. 한 건 개입은 정책 후보로 채택하지 않는다.
- [015 경로·대기 비교](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-path-timing-015.md): 사용자 Full에서 T 대기와 추가 대기 0ms 모두 같은 칸에 자동 고정됐다. 0ms도 마지막 회전 예약 전에 고정됐다.
- [015 소프트드롭 생략 결과](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-gravity-path-015.md): 추가 대기 0ms에서 소프트드롭 1회만 목표에 도달했다.
- [015 짧은 경로 T 대기 결과](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-short-path-timing-015.md): 0ms는 5입력으로 목표에 닿았지만 기존 T를 전부 적용하면 마지막 회전 전에 자동 고정됐다.
- [015 대기 단독 비교 결과](../../../ai-harness/ml-experiments/experiments/human-imitation-pve-isolated-wait-015.md): 289ms 또는 367ms를 한 건만 적용한 조건은 모두 목표에 닿았다. 두 대기의 결합은 미검증이며, 시드 확장·학습·제품 연결은 보류한다.

- [동결 감사 기록](../../../ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md): 무보정 P + 6,224 A 및 기존 세 실행 보정 + 기존 T. 30쌍 저장 집계 대조와 두 짧은 구간의 두 번 재로드 재현 완료. 로컬 개발 기준선이며 새 clone 복구나 제품 승격 증거가 아니다.
- [시간 효과 명세](../../../ai-harness/ml-experiments/experiments/hold-lock-timing-probe.md)·[Notebook](../../../scripts/ml/notebooks/hold_lock_timing_probe.ipynb): 사용자 Full 19쌍을 완료했다. 성공 Hold에서 모의 시간이 늘었으나 사람의 의도는 미관측이며 모델에 반영하지 않는다.
- [전체 후보 비교](../../../ai-harness/ml-experiments/experiments/human-hold-placement-envelope.md): AP 0.2048→0.2128, Hold 정답 12→11, 정확 배치 602→600. 미채택, 무보정 P와 기존 A/T를 유지한다.
- [1위 배치 결과 비교](../../../ai-harness/ml-experiments/experiments/human-hold-contextual-placement.md): 대조군 대비 개발 AP 0.1860→0.2048, 무보정 P 대비 Hold 정답 15→12, 정확 배치 603→602. 제품과 무보정 P 유지.
- [보정 명세](../../../ai-harness/ml-experiments/experiments/human-hold-score-offset.md): 상수 보정의 Hold 재현율은 올랐지만 오탐 36→236, 정확한 배치 603→540이므로 채택하지 않았다.
- [홀드 선택 진단](../../../ai-harness/ml-experiments/experiments/human-hold-selection-diagnosis.md): Human Hold 147턴에서 정답 후보 소실 0, 비홀드 점수 우세 132, Hold 선택 15(정확한 배치 12)로 종료했다.
- [비교 명세](../../../ai-harness/ml-experiments/experiments/human-ai-playback-comparison.md)·[Notebook](../../../scripts/ml/notebooks/human_ai_playback_comparison.ipynb): 40행 Human 개발 Validation과 저장된 AI 실행에서 입력 순서·간격·Hold 시도·고정 위치를 본다. 사용자 읽기 전용 비교 다음에는 어색한 차이 하나를 고른다. 새 학습·과거 게임 복원·제품 통합은 하지 않는다.
- [새 시드 평가](../../../ai-harness/ml-experiments/experiments/human-action-unseen-core-seeds.md)는 목표 도달률 89.11→90.83%, 개선/동일/악화 18/12/0으로 종료했다. 최종 후보를 개발 기준선으로 추천하며, 사람다운 플레이나 제품 승격의 증거가 아니다.
- 최종 검사 개발 Full `776cd6c5…137452`에서 목표 도달 93.77→93.81%, 잘못된 고정 24→20건, 입력 한도 2→5건이었다. 기존 개발 시드로 규칙을 더 조정하지 않는다. 아래 최종 검사 준비 안내는 이력이다.

- [명세](../../../ai-harness/ml-experiments/experiments/human-action-final-hard-drop-check.md)·[Notebook](../../../scripts/ml/notebooks/human_action_final_hard_drop_check.ipynb): 동일 30개 시드에서 보정 순서만 비교한다. 기존 혼합 GRU·제품 정책 유지, 학습·시간 정책 변경 없이 사용자 Full 대기다.
- 직전 진단 `ff3a8293…3f6d0236`은 재현 24/24이며, 착지 검사 누락 하드드롭 13건과 입력 전 고정 11건을 구분했다. 후자는 이번 수정 대상으로 보지 않는다. 아래 진단 준비 안내는 이력이다.

- [진단 명세](../../../ai-harness/ml-experiments/experiments/human-action-residual-wrong-lock-diagnosis.md)·[Notebook](../../../scripts/ml/notebooks/human_action_residual_wrong_lock_diagnosis.ipynb): 당초 저장 경로와 정확히 일치하도록 24개 실패 seed만 재생하고 제안/dispatch 착지, 실제 고정 및 입력 취소를 확인한다. 사용자 Full 대기이며 학습·제품·기준선 변경은 없다.
- 거부 이동 제외 Full `bd47bbf3…25ea3612`에서 목표 도달 91.89→93.77%, 반복 종료 21→0, 잘못된 고정 8→24건이다. 아래 반복 제외 준비 안내는 당시 기록이다.

- [명세](../../../ai-harness/ml-experiments/experiments/human-action-rejected-move-retry-guard.md)·[Notebook](../../../scripts/ml/notebooks/human_action_rejected_move_retry_guard.ipynb): 같은 상태에서 방금 거부된 좌·우가 다시 1순위일 때만 제외한다. 기존 하드드롭 보조만 적용한 30개 seed 결과를 대조로 재사용한다. 사용자 Full 전까지 효과는 미확인이다.
- 직전 하드드롭 보조 Full `9f2486a4…054114f`: stream-macro 83.55→91.89%, wrong lock 27→8건, 예산 종료 3→22건. 성공한 좌우 이동을 반복하는 유형은 이번 규칙의 대상이 아니다. 아래 하드드롭 보조 준비 안내는 이력이다.

- [실험 명세](../../../ai-harness/ml-experiments/experiments/human-action-off-goal-hard-drop-guard.md)·[Notebook](../../../scripts/ml/notebooks/human_action_off_goal_hard_drop_guard.ipynb): 같은 6,224 모델에서 규칙 ON만 30개 seed로 재생하고 OFF 저장본과 비교한다. 잘못된 고정·목표 도달·no-op/예산 종료·개입 빈도를 함께 본다. 재학습·제품 변경은 없으며 사용자 Full 대기다.
- 단일 개입 report `ce2da7e0…03fe87`에서 두 사례 모두 왼쪽 이동 한 번 후 모델 스스로 목표에 고정했다. 아래 단일 개입 실행 안내는 이력이며, 이번 규칙은 특정 seed·턴·대체 행동을 참조하지 않는다.

- [개입 명세](../../../ai-harness/ml-experiments/experiments/human-action-early-lock-single-intervention.md)·[Notebook](../../../scripts/ml/notebooks/human_action_early_lock_single_intervention.ipynb): 저장 6,224 모델의 두 번째 턴 네 번째 입력만 하드드롭에서 왼쪽 이동으로 바꾼다. 이후 입력은 모델이 선택하며, 대조와 함께 두 턴까지만 사용자 실행한다. 학습·수집·제품 정책은 변경하지 않는다.
- 직전 진단 `b8225ed4…3b1d5aa`에서 세 모델은 같은 입력으로 세 번 왼쪽으로 옮긴 뒤 갈라졌다. 6,224의 하드드롭 제안/실행 모두 목표보다 한 칸 오른쪽이며 도달 경로는 남았다. 다음은 한 번의 개입으로 구제되는지 해석하는 단계다.

- [진단 명세](../../../ai-harness/ml-experiments/experiments/human-action-early-lock-diagnosis.md)·[Notebook](../../../scripts/ml/notebooks/human_action_early_lock_diagnosis.ipynb): 저장 3모델의 둘째 턴 경로, 6,224 경로의 동일 입력 확률과 제안/dispatch 착지·도달성을 비교한다. 실제 2 seed 실행은 사용자 몫이며 학습·배치/시간 정책·제품은 그대로다.
- 고정 종료 Full `abf6986b…4740490`에서 6,224의 Val40 NLL 0.7327이 낮았지만, Hold F1 0.3861과 실행 stream-macro 83.55%는 기준선 0.4151, 92.31%보다 낮았다. 구조의 일반적 한계로 단정하거나 추가 학습을 자동 시작하지 않는다. 아래 고정 종료 실행 안내는 역사 기록이다.

- [고정 종료 명세](../../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-budget.md)·[Notebook](../../../scripts/ml/notebooks/human_action_goal_conditioned_budget.ipynb)은 부모 fitter/모델·338게임·scaler·P/T·core를 재사용한다. 앞 16개 NLL과 배치 순서를 확인한 뒤 새 후보만 30개 stream에서 평가한다. 저장된 혼합 9,336 및 목표 조건 9,336은 재실행하지 않는다.
- 목표 조건 9,336 Full `19e8c578…581dd8`은 Val40 NLL·Hold F1·실행에서 기준선보다 불리했다. 6,224에서 관측된 낮은 NLL이 Hold·실행 개선으로 이어지는지 확인하며, 개발 Val에서 고른 종료점이므로 독립 Test 결과가 아니다. 다음은 사용자 Full 결과 해석이다. 아래 과거 “현재/대기”는 당시 기록이다.

- 직전 [목표 조건 GRU 명세](../../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-gru.md)·[Notebook](../../../scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb)은 기존 목표16 `[422:438]`을 Linear16→32/tanh로 만들어 GRU h0에 전달한다. Sequence11/GRU32·context554/head64는 같고42,887parameters(+544)다. 추가층0 초기화로 공통 initial weights/첫forward가 기준선과 일치하며 row/게임 간 hidden을 공유하지 않는다. 학습 중 conditioning이 생겨 loss 곡선이 달라지는 것은 정상이다.
- Patch report SHA `bea3cb368ca47778e0569fe566c2c27d0c2ae19877bb91e5ef7656639c34f1db`에서40행 Val NLL0.7427·macroF1 0.6131·Hold F1 0.3032·core macro91.16%로 기준선보다 불리했다.8stream 개선/14동일/8악화, wrong_lock17/noop13이며 실패 유형 일부만 줄었다고 승격하지 않는다. 기존42,343parameter 모델은 그대로 보존한다.
- 같은338게임·9,336updates·기존554 encoder/scaler·P/T/core/도달성·원래 목표/행동/시간·split을 고정한다.4절 합성 / 5절 RUN_FULL=False·새 revision / 6절 저장 읽기다. 후보1fit/30stream만 사용자 실행이며 patch/새 feature·수집·실제pose/입력성공·runtime/commit은 없다. 다음은 해당 Full 해석 한 단계이고 아래 “현재/대기”는 각 당시 이력이다.

- 현재 [목표 중심 문맥 명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-goal-local-context.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_goal_local_context.ipynb)은 기존554문맥 뒤에 목표 중심8×8×4 binary patch를 붙인다. 점유·목표·관측·공통 좌표 범위를 구분하며 context810·GRU32·head64·58,727parameters다. 같은 혼합338게임/9,336updates·기존554 scaler/P/T/core를 고정한다. 입력 head 용량도 늘어나므로 feature 단독 인과 효과로 해석하지 않는다.
- 잔여 진단 SHA `b3bc4ff196132f72718c1c7da0b4a1b9172e6065794367ea9cdc796fc568eac1`에서23 wrong_lock(열9/높이만13/모양1) 모두 제안 당시 projection이 목표와 달랐고 경로는 마지막까지 남았다. 대기 중 소실0이며 반복7건 중2건은 projection과 목표가 같았다. 공간/고정 전환 표현을 다음 가설로 삼되 actual pose/성공/projection을 학습 입력으로 추가하지 않는다.
- 새4절 합성 / 5절 RUN_FULL=False·새 revision / 6절 저장 결과다. 후보 A1fit/30stream만 사용자 실행이고 기준선 재학습·원본 정제·추가 수집·새 구조 sweep·제품 승격/commit은 없다. 다음은 이 후보의 Full 해석 한 단계다. 아래 기존 “현재/Full 대기”는 각 당시 안내다.

- 현재 [잔여 진단 명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-residual.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_residual.ipynb)은23 wrong_lock/7 noop_budget를 한 번에 분류한다. 저장1,000선택/4,625입력·run/selection bytes를 재현하고 마지막 실패 턴의 제안/dispatch pose·착지·도달성·반복/거부와 고정 두 모델 확률을 포착한다. Probe는 비개입이며 실제 위치·성공을 Human 학습 feature로 만들지 않는다.
- 직전 Full SHA `4c23bb50317285edf577dc9573165ce7f772f6baec89711329e4c01fb165cc7c`, model SHA `47399b5ceeb968ca3db101fa4d19916d22cd98e90624bdb0fb855729f9bbbe4a`를 보존한다. Val NLL0.7423·정확도67.17%·macroF1 0.6350·core macro92.31%·970/1,000목표,16seed 개선/10동일/4악화다. 첫4,668history 오차0이며 확대 예산의 개발 효용은 확인했다. 잔여 실패·단일seed/반복Val 한계는 유지한다.
- 새4절 합성 / 5절 RUN_FULL=False·새 revision / 6절 저장 report·대표 보드다. Fit/raw/정제 payload 읽기0이며 실제30stream 진단·추가 학습·모델 구조 전환·제품 승격/commit은 미실행이다. 다음은 진단 결과로 개선 질문 하나를 선택하는 단계이며 아래 기존 Full 대기는 당시 안내다.

- 현재 [학습량 비교 명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-budget.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_budget.ipynb)은 혼합 Train338게임/110,653행동의 같은 GRU-Full을 비교한다. 저장 기준선은 재학습/재실행하지 않고 후보만 같은 초기화에서9,336updates 학습한다. 첫4,668회 history를 대조하며 저장 Train-only scaler를 재사용한다. 변경 변수는 학습 예산이며 데이터 확장 효과를 다시 검증하는 실험은 아니다.
- 직전 혼합 Full SHA `8bf3f97f5732241c555bd8abfe796208aeb042e3fb1c164a2fa98bd92053d13c`, 모델 SHA `74e8eca373478db0ec2be107aece4149077e237e29efdfbd1095cacb6882e3ce`를 보존한다.40행 Val NLL0.7630은 전용0.7825보다 낫지만 accuracy/F1은 거의 같고 core macro86.75%는 전용90.48%보다 낮다.002/007/011의 조기 wrong_lock은 게임오버와 구분한다. 혼합 데이터를 버리거나 모델을 자동 채택하지 않는다.
- 새5절 RUN_FULL=False·새 revision,6절 저장 읽기다. 같은40 Val이 primary,20 Val은 secondary이며 Val 최저 시점을 사후 선택하지 않는다. 새 후보 terminal 입력에 두 모델을 같은 조건으로 추론하는 진단은 행동을 바꾸지 않으며 실제 구제율이 아니다. 실제 Full·제품 승격은 미실행이고 아래 이전 “Full 대기”는 당시 이력이다.

- 최신 [혼합 GRU 명세](../../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-transfer.md)·[Notebook](../../../scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb)은 새저장본만 읽는다. Train40-only92게임49,779행 vs mixed338게임110,653행,primary40 Val23게임10,738행/secondary20 Val31게임8,727행이다. 둘 다554입력·GRU32·42,343parameters·같은초기state·4,668updates다. Scaler는 각Train만fit하며 같은epoch/동일compute는 아니다.
- Dataset Full은 manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`로 보존됐다. Human392게임/23,811턴·P/A적격16,471/T16,349턴,Train조작표본110,653개이며 기존40행7,888view값도 일치했다. Data support는 성능 증거가 아니다. 이번에 raw를 다시 순회하지 않았다.
- 새5절Full 기본False·새revision,6절은저장report읽기다. 기존545 GRU-Full은참고기준선이며 동일554의40-only도새학습한다. 아래 materialization의생성대기는당시안내다. 다음은사용자Full해석한단계이며 혼합P/T·구조sweep·추가수집·runtime/commit은자동시작하지않는다.

- [혼합 자료 명세](../../../ai-harness/ml-experiments/experiments/human-mixed-training-materialization.md)·[Notebook](../../../scripts/ml/notebooks/human_mixed_training_materialization.ipynb)은 고정1110의 품질 포함 Human392게임/23,811턴을 모두 보존한다. Train338/Validation54·예약Test33은 그대로 두며 AI/품질보류를 학습 자료로 바꾸지 않는다. 전체495와 현재 GRU Train92를 구분한다.
- 좌표 정제·split·endpoint 검증을 재사용해 turnStartProxy/저장snapshot/배치·Hold label/기록 행동열/과제별mask를 저장한다. 20행의 unknown stage·규칙/버퍼는 가정/결측으로 표시한다. 모든 과제 교집합만 남기지 않으며 context 없는 행동·시간 지원도 따로 보존한다. 이후 reader는 원본903MB를 다시 읽지 않는다.
- 사용자 GRU-Full은 Val NLL0.784037·accuracy65.61%·core macro90.96%, wrong_lock21/noop_budget9다. Report SHA `2e732479aae918dea1cddd379ea3aa0903286c34b6b7b112e92bdaf12a04d00a`, A SHA `0765957a488428756c3848a1f0a343d2e01cc07ffc4e30dbecd085e07ede17e4`. 단일seed/반복 개발Validation 결과이며 P/T·모방/승률 전체 개선·제품 승격은 아니다. 기존 모델/보고서/Notebook은 변경하지 않는다.
- 다음은 새 Notebook5절 RUN_FULL=True·새 revision으로 dataset 생성,6절 과제/geometry별 지원 수 확인이다. 기본Full=False·이번은 합성/회귀만 수행한다. 이후 같은 observation-aware 구조의40행 전용/혼합 학습 비교를 별도 명세하며 Attention/TCN을 자동 시작하지 않는다. Scaler/time support는 다음 실험의 Train에서만 fit한다. 아래 “다음/대기”는 당시 이력이다.

이 문서는 AI의 현재 상태·다음 작업·중단 기준의 원천이다. 구조/입출력은 [정책 구조 계약](../contracts/human-imitation-policy-architecture.md), 판단 근거는 [V4 이후 연구 재검토](../experiments/ai-research-review-2026-11-15.md), 진행 방식은 [ML 하네스](../../../ai-harness/ml-experiments/README.md)를 따른다. 과거 timing~공통 데이터 실험의 세부 계획은 [이전 계획 역사본](../../archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md)에 보존했다.

## 1. 무엇을 완성하는가

**Hold를 쓸지, 어디에 놓을지, 어떤 순서로 조작할지, 어느 간격으로 조작할지를 모두 Human 기록에서 배우는 AI**를 만든다. 휴리스틱 배치에 시간만 입히는 hybrid가 아니다.

현재 설계 기준은 **Hold 여부·배치 공동 선택 P → 목표/교체 단계 조건 행동 A → 행동 조건 시간 T → 기존 core 실행**이다. 세 부분을 각각 검사하고 한 정책으로 연결한다. Hold를 목표 범위에 넣는 문서 설계이며, 기존 자료로 학습할 수 있다는 판정이나 구현·Full 실행 승인은 아니다.

첫 연결 기준선은 **P/A/T의 파라미터·학습을 분리하고 실행을 통합**한다. 하나의 Notebook에서 P 학습 → A 학습 → T 학습 → 각 부분/연결 평가 → artifact 묶음 저장을 수행한다. 공유 encoder나 하나의 합산 loss로 동시 학습하는 모델은 지금 채택하지 않는다. 학습 결과가 연결 병목을 드러낸 뒤 비교한다.

현재 개발 범위는 H0c의 **가정을 표시한 40행 턴 시작 proxy 실험**이다. 실제 Hold 순간의 상태·성공을 입증했다는 요구를 충족한 것으로 바꾸지 않는다. 이 제한을 명시한 실험 명세/구현이 다음 대상이며, 이 계획 수정 자체로 Full fit·runtime·제품 승격을 승인하지 않는다.

| 범위 | 완료 시 말할 수 있는 것 | 포함하지 않는 주장 |
| --- | --- | --- |
| 목표 완성 M1 | 현재40행 규칙에서 확인 가능한 Hold 선택·배치·조작·리듬을 학습한 실험적 PVE 체험 | Human 완전 복제, 장기 최적 Hold 전략, 공격 의도, 특정 개인 복제, heuristic보다 강함 |
| 제한 checkpoint | Hold 근거가 부족하면 기존 no-Hold 배치·조작·리듬까지만 검증 | Hold 포함 목표를 완료했다는 주장 |
| 연구 후보 | 같은 정보로 계층형과 작은 통합 신경망의 비교 | 데이터가 늘었다는 이유만으로 자동 통합/승격 |

Hold 선택, Hold 실행 시점, 교체 후 배치 중 실제로 검증한 범위를 제품에 표시한다. 근거가 부족하면 해당 능력을 미지원으로 남기고 제한 checkpoint를 제공할지는 사용자에게 확인한다. 새로운 로그 수집을 선행 조건으로 추가하지 않는다.

## 2. 이미 확보한 것과 아직 없는 것

### 확인한 근거

- 최신 공통 dataset: `human-common-placement-action-v1-1110-20261113-full`. Human-only392게임/23,811구간이며 no-Hold20,889·Hold보류2,922구간이다. 포함 승인425게임 중 예약 Test33게임은 이번 payload 처리에서 제외했다.
- Placement 학습 view: Train338게임/17,754 decision, 새40행 개발 Validation23게임/1,559 decision, 기존20행 Validation31게임/1,516 decision. 조작 학습 row 수는 별도 eligibility 집계가 필요하며 이 placement 수를 그대로 쓰지 않는다.
- 813→64→이진 공유 후보 scorer를 실제 학습했다. 같은 새40행 Validation에서 mixed20_40의 game-macro Top-1은45.16%, MRR0.626782다. 40행 단독은43.40%, 0.608430이며 업데이트 수가 달라 순수 데이터 증가 효과로 분리하지 못했다.
- 공통 dataset manifest SHA: `0ea54fb5088e9ca8012b0163fdc7ed688a563a69afaff01460fed7d7f82d7445`.
- [Full report](../../../data/ml-experiments/human-common-placement-transfer/full-report-run1.json) SHA: `ffb3ce6ccec76e488238439a72740aaf45f84a5797b8912c0b8dbb8e3fa0e23e`. Local ignored evidence이며 Git clone만으로 존재하지 않을 수 있다.
- Latest source/scaler/split/core 근거는 [연구 보고서](../experiments/ai-research-review-2026-11-15.md)에 연결했다. 과거 V4의 다른 cohort/metric과 수치를 직접 비교하지 않는다.
- H0c 제한 view는40행 Train92게임6,510턴(Hold851/no-Hold5,659), 개발Validation23게임1,378턴(Hold147/no-Hold1,231)이다. 총7,888턴은 P/A/T 모두의 확정 학습 row 수가 아니라 공통 출발 집합이다. 후보 coverage·행동/시간별 mask 이후 실제 분모는 연결 Notebook이 보고한다.
- [H0c report](../../../data/ml-experiments/human-hold-turn-proxy-view/full-report-run1.json) SHA `921f3e384d88d8d8ace73c8886eec379c330b1c660b1d7f32f171406d53fa76a`, view signature `e2e4f596d6860ef40641262d3010129dfcc5ac960af840138a52a54d3c09e2d0`. Report의 trainingAuthorized=false/직접 관측 미입증은 그대로 보존한다.

### 아직 없는 근거

- 위 mixed 모델의 재사용 가능한 weight artifact. 현재 report는 metric이고 모델 자체가 아니다.
- 공통 좌표·같은 split에서 목표 P와 행동 A/시간 T를 연결한 학습 및 자체 rollout.
- 실제 중력·현재 pose·garbage·방 종료 중의 조작/예약 안정성.
- 새40행 독립 최종 Test. 기존 예약33게임은 이미 timing Test 집계를 본 cohort이고 최신 모델의 새 독립 Test라고 부르지 않는다.
- 첫 입력까지의 생각 시간, 실제 키를 누른 시간, 공격에 반응한 의도, Hold 선택의 충분한 전후 상태.

## 3. 계속 지킬 데이터와 평가 계약

1. 기존 로그만 사용한다. PVE의 Human·PVP의 정상 Human 양쪽을 승패로 선별하지 않는다. Heuristic/ML 행동은 label에 넣지 않는다.
2. 현재 dataset·품질 판정·게임 split을 보존한다. 원본 `new_unassigned` pool을 덮어쓰지 않고 실험 view의 고정 gameId 배정만 재사용한다.
3. P/A/T 모두 동일 게임 경계를 사용한다. Player별 식별 근거가 충분하지 않으면 game split을 새로운 사람 일반화로 설명하지 않는다.
4. Native20의 미기록 상단/규칙은 unknown이다. 40행과 같은 좌표 형식으로 저장한 것이 같은 관측 정보라는 뜻은 아니다.
5. Human 목표는 학습 label/명시적 oracle 조건이다. 배치 직전 board를 모든 과거 action의 직전 board로 붙이지 않는다. 미래 간격·미래 행동·결과는 prefix에 넣지 않는다.
6. 첫 interval=null과 관측0ms를 구분한다. 빠른 행동·Hard drop·짧은 구간을 임의 삭제하지 않는다. Hold/gap은 과제별 eligibility로 분리한다.
7. 기존 Validation은 개발 판단용이다. 새 구조 선택에 반복 사용했음을 밝히고 final unseen 성능이라고 쓰지 않는다.
8. Macro/game 분포를 primary로, micro/전체 row를 secondary로 보고 분모·제외·override·fallback을 함께 기록한다.
9. 전체 상태 감사·동일 업데이트 비교·추가 로그·통합 신경망을 다음 단계의 의무로 추가하지 않는다. 입력/계약이 바뀌거나 구체적 실패 근거가 있을 때만 관련 검사를 연다.
10. 첫 연결 실험은 직전 boardAfter/queue/hold를 턴 시작 proxy로 쓰는 가정을 별도 표시한다. 실제 action별 관측으로 복제하지 않는다. 가정은 관측 사실이 아니며, 표본 선별에 미래 endpoint를 사용한 편향을 모든 결과에 남긴다.

## 4. 완료 경로와 작업 단위

H0는 완료하고 같은 Hold 감사를 반복하지 않는다. P1/P2는 모델 책임 이름으로 유지하되 **하나의 연결 학습 작업 L1**으로 묶는다. L1은 하나의 Notebook/사용자 Full/report이며 P/A/T는 별도 fit이다. 각 모델의 독립적인 완성·동결을 기다렸다가 다음 모델 구현을 시작하는 방식으로 진행하지 않는다. 구현 요청은 Full·다음 단계·commit 권한을 포함하지 않는다.

| 단계 | 질문 | 산출물 | 종료 판정 |
| --- | --- | --- | --- |
| H0 완료 | 기존 기록의 한계와 제한 view를 확인했는가 | H0/H0b/H0c report | proxy·선택 편향을 명시, 추가 단독 감사 중단 |
| P1/P2를 묶은 L1 | 같은 게임 경계에서 Hold·배치·조작·시간을 각각 학습하고 연결했는가 | Notebook 하나, P/A/T artifact 묶음, 부분별/연결 report | 연결 개발 후보 또는 병목 후보, 공유 학습/제품 보증 아님 |
| P3 자체 코어 실행 | 선택한 Hold·배치를 자체 행동으로 끝까지 실행하는가 | controller·offline core runner·closed-loop report | 기술 안전 + 사전 개발 screening |
| P4 실험적 체험 | 서비스에서 검증된 범위를 알리고 안전하게 체험 가능한가 | opt-in UI/서버 정책·rollback·안내 | 지원 범위 명시된 실험 체험 준비 |

[L1 명세](../../../ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md)·[Notebook](../../../scripts/ml/notebooks/human_imitation_connected_learning.ipynb)의 사용자 Full을 해석했다. P4epoch·A12epoch·T10epoch, 총5fit·경고0이며 저장 모델 SHA는 `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`다. 개발Validation의 P game-macro Top-1은40.37%, A row accuracy59.55%/macroF1 0.540, T game-macro CRPS는 정답 action 조건61.23ms·예측 action 조건67.05ms다. P Hold recall10.2%와 action/time 연결 손실을 병목 후보로 보존하며 전체 Human 모방/제품 pass로 해석하지 않는다.

[P3 명세](../../../ai-harness/ml-experiments/experiments/human-imitation-core-rollout.md)·[Notebook](../../../scripts/ml/notebooks/human_imitation_core_rollout.ipynb)의 사용자 Full을 해석했다. Stream-macro 최초 목표 도달률은 planner97.07%/학습 A/T76.69%로20.38%p 차이이며 회귀 한계를 넘었다. 시스템 오류0이지만 학습30개 stream 모두 첫 wrong_lock에서 종료했다. 전체 Full을 자동 반복하지 않는다.

[실패 분해 명세](../../../ai-harness/ml-experiments/experiments/human-imitation-failure-decomposition.md)·[Notebook](../../../scripts/ml/notebooks/human_imitation_failure_decomposition.ipynb)에서 승인된30건 진단을 실행했다. 원래158턴/664조작·30 run을 그대로 재현했고,30건 모두 Hard drop 제안 때부터 목표 칸과 예상 고정 칸이 달랐다.26건은 형태/방향이 달랐으며 시간 무시 경로는 마지막 제안 시점29건에 남아 있었다. 고정 행동열의 간격만50ms로 바꿔도30건 모두 같은 잘못된 칸에 고정했다. 우선 개선 후보는 A의 목표 진행·종료 판단이며 T 전체의 무관함을 증명한 것은 아니다. Report SHA `0f9bd7734d6587dc16c524e851d39db09f1ea08975a9dcf303c8a2691f976bd1`이다.

H0 [명세](../../../ai-harness/ml-experiments/experiments/human-hold-data-readiness.md)·[Notebook](../../../scripts/ml/notebooks/human_hold_data_readiness.ipynb)의 사용자 Full 해석을 완료했다.392게임23,811구간에서 Hold2,922구간/2,995시도·Hold 전후 유효 간격5,909개를 확인했다. 선택 적격0은 미확인 상태를 제외하는 계약 결과이지 가능한 모든 구간 연결이 불가능하다는 증명이 아니다. Report SHA는 `fb197e76bdf02512fc04341bc6ce7f38e9384c8e467e2f98454e758cace71b0f`다.

H0b [명세](../../../ai-harness/ml-experiments/experiments/human-hold-context-linkage.md)·[Notebook](../../../scripts/ml/notebooks/human_hold_context_linkage.ipynb)의 사용자 Full은 Hold2,922구간 중 일관 후보1,983개를 확인했다. 현재40행 후보는1,025개(Train874/개발Validation151), no-Hold 일관 후보는6,896개(5,665/1,231)다. Report SHA `9114b3d8ac3045b2594abdcd80ccdeba14fa971785efad4e7a3015d5ae75fb4c`. Endpoint 일치는 Hold 순간 관측·성공·전략의 입증이 아니며 조작 빈도로 의도를 대신 설명하지 않는다.

[H0c 명세](../../../ai-harness/ml-experiments/experiments/human-hold-turn-proxy-view.md)·[Notebook](../../../scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb)의 사용자 Full 해석을 완료했다.40행10,055턴 중7,888턴(78.45%)이 남았고 Hold 비율은13.26%→12.65%다. 포함 Hold998턴 중968턴(96.99%)이 조작 이후 Hold였다. 이 결과를 즉시 Hold action label로 바꾸지 않는다. H0c의 RUN_FULL=True 예외·실행본·report는 유지하고 Full을 다시 요구하지 않는다.

### H0 — 기존 로그의 Hold 학습 가능 범위

아래 항목은 완료한 검사의 계약/한계다. 미관측 정보를 찾아내기 위한 다음 감사 목록이 아니며, 이제 제한 proxy 설계로 L1을 준비한다.

- 기존 공통 데이터의 `deferred-hold.jsonl` 2,922구간은 조사 대상이지 성공 Hold 학습 표본 수가 아니다. 승인된 Human cohort의 no-Hold 구간도 같은 판단 경계에서 음성 label이 가능한지 함께 확인한다.
- 현재 view에 필요한 필드가 없으면 기존 원본의 해당 Human 참조만 확인한다. 원본/정제본을 고치거나 신규 수집·DB 계측을 시작하지 않는다.
- 선택 시점의 board/current/held/공개 Next/availability, 입력 순서와 교체 결과를 각각 근거와 함께 표시한다. 최종 snapshot을 Hold 직전 관측으로 소급하거나 실패한 Hold 시도를 성공으로 바꾸지 않는다.
- `공동 선택 가능`, `행동 시도/간격만 가능`, `불명확`으로 분리한다. 미사용은 Hold가 가능했고 같은 판단 구간 전체가 관측된 경우에만 선택 음성 label이다. 불가능한 상태는 legality 사례이지 선호 음성이 아니다.
- 같은 gameId 배정과 예약 Test33 보호를 유지한다. 새 적격 view는 기존338/23/31 경계의 부분집합이며 그 수를 새 학습 표본 수로 확정하지 않는다. Source/ruleset·게임·양성/음성·제외 이유를 pandas/Matplotlib로 보고한다.
- H0는 fit0으로 종료했다. 직접 관측이 필요한 Hold 순간 정책의 증거는 미지원으로 남긴다. 후속은 확인한 proxy 가정을 전제로 한 턴 단위 제한 실험이며, 이 구분 없이 성공/전략 label을 확정하지 않는다. 새 수집으로 범위를 넓히지 않는다.

<a id="5-p1--현재-mixed-배치-모델의-개발-checkpoint"></a>

## 5. P1 — L1 안의 Hold·배치 학습

P1은 L1 안에서 독립적으로 학습하는 Hold·배치 모델이다. P/A/T 전체에 encoder/gradient를 공유하지 않는다. P 내부에서 후보마다 같은 scorer를 쓰는 것은 유지하며, 이것을 전체 모델의 공동 학습과 혼동하지 않는다.

### 구현 범위

- [공통 배치 Notebook](../../../scripts/ml/notebooks/human_common_placement_transfer.ipynb)의 loader·보드/candidate 표현·후보 생성·split·ranking metric을 재사용한다. Encoder/scaler/fitter는 Hold 문맥·새 loss와 호환되는 부분만 사용하며 기존 구조를 그대로 유지할 의무는 없다.
- 기존 실행본은 수정하지 않고 L1 Notebook 하나에서 P/A/T 학습·export·로드·평가를 설명한다. P export만을 위한 선행 Notebook/재fit이나 새 Python trainer/test 파일은 만들지 않는다.
- No-Hold 비교 기준은 mixed Train338게임·813→64→binary·4epoch·seed1729·기존 optimizer/weight다. H0 부분집합/정보/loss가 바뀐 결과를 기존45.16%와 동일 조건 비교라고 하지 않는다. Validation을 Train에 편입하지 않는다.
- 첫 L1은 H0c의40행 Train92/개발Validation23게임 경계를 사용한다. Train6,510/Validation1,378턴은 출발 분모이며 core 후보에 Human label이 없는 턴은 제외 이유/coverage를 남긴다. 정답 후보를 주입하거나 별도의 긴 coverage 실험을 선행하지 않는다.
- 공동 선택 후보는 `(useHold, placedPiece, occupiedCells)`다. Proxy의 정상 턴 전환 가정 아래 현재/합법적 Hold 후 배치를 같은 후보 집합에서 평가하고, 그 턴의 Human 시도·endpoint에 일관된 선택을 조건부 label로 쓴다. 동일 proxy에서 더 높은 **학습 선호 점수**를 선택하며 heuristic 점수·승패를 정답으로 쓰지 않는다.
- 시작 설계는 P 안의 공유 후보 scorer와 전체 지원 후보에 대한 softmax/NLL이다. 분기별 별도 binary 점수의 크기를 그대로 비교하지 않는다. Decision별 총 weight1, alias 중복 제거, Hold 분기별 후보 수 영향을 진단한다. 입력 차원/후보 계약·예산은 L1 명세에 고정하며 기존 binary fitter가 새 loss를 이미 지원한다고 가정하지 않는다.
- 현재 H0c report에는 weight나 학습 dataset 파일이 없다. L1에서 고정 view를 메모리로 재구성하고 승인된 Full에서 학습과 artifact 저장을 함께 한다. P/A/T 각각 재로드 추론을 검사한다. 추가 no-Hold 모델 재fit/구조 비교는 첫 연결 실행에 자동 추가하지 않는다.
- Feature 순서, weights/biases, shape, finite, 지원 ruleset/관측 시점과 provenance를 검사한다. 기존 sparse scaler를 유지하면 `with_mean=False`의 x/scale을 지키고 새 feature의 transform은 Train에서만 fit한다.
- 현재 core의 reachable 후보와 학습 static 후보 차이는 소수 대표 fixture에서 확인한다. 원본 전체 coverage를 무조건 다시 계산하지 않는다.

### 실행·결과

- 실제 Experiment ID·경로·차원·loss/fit 예산은 [L1 명세](../../../ai-harness/ml-experiments/experiments/human-imitation-connected-learning.md)에 고정했다. 구현과 Human Full 실행/결과 해석은 구분한다.
- 결과는 새 ignored revision에 P/A/T artifact 묶음·통합 report·실행 Notebook으로 보존한다. Full 설정은 해당 명세의 사용자 선택을 따른다. 기존 H0c의 True를 다른 Notebook에 소급하거나 실행 승인으로 해석하지 않는다.
- 단계 완료: schema/유한값/입력 불변/재로드 점수·rank/학습 설정 일치. Hold precision/recall·confusion, 공동 선택 Top-1/MRR, Hold/no-Hold별 배치 순위를 game-macro와 분모로 보고한다. 새 구조의 score를 기존 binary score와 수치 parity 비교하지 않는다.
- 개발 artifact는 final freeze가 아니다. 두 번째 동일 Full은 자동으로 요구하지 않고 동결 또는 비결정성 의심 시에만 승인받는다.
- Report는 P/A/T별 성공/미지원/실패·fit 수·손실·분모를 구분한다. P가 실패하면 연결을 성공으로 꾸미지 않고 가능한 진단과 보존한 artifact를 보고한다. 자동 재학습·데이터 추가·대형 모델로 뛰지 않는다.

## 6. P2 — 같은 split의 목표 조건 행동·시간

P2는 P1과 같은 L1 Notebook/Full/report에서 **A와 T를 각각 fit**하는 책임이다. P의 개발 동결이나 단독 Full 마감을 기다리는 별도 프로젝트가 아니다. Oracle 목표·입력 이력을 사용한 조건부 평가와 실제 모델 연결의 증거를 분리한다.

### 입력/학습 설계

[정책 구조 계약](../contracts/human-imitation-policy-architecture.md#4-at--목표-조건-조작시간)에 no-Hold 기준 차원과 Hold 확장의 정보 경계를 정의했다.

- 기존 goal-prefix 구현의 no-Hold 기준은 Action107→64→6, Timing113→64→K다. Hold 확장은 action7종, 턴 시작/목표 조각·attempt phase·useHold 조건을 포함하며 입력 차원/token version은 L1 명세에서 확정한다. Timing은 선택 action을 조건으로 하며 K≤16의 Train-only 시간 support를 재사용한다.
- 목표/턴 시작 조각·최근8행동/관측간격·누적 count·buffer/ruleset와 prefix 기반 시도 phase를 사용한다. 실제 current pose/board/공격량·교체 성공을 각 과거 행동에 관측한 것처럼 채우지 않는다.
- P와 같은40행92/23 게임 경계를 사용하며 H0c 출발 집합에서 control/timing 적격 턴·row를 따로 집계한다. 구간별 mask와 제외 사유를 남기고 P가 평가된 공통 교집합의 연결 지표도 별도로 보고한다. 과거338/23/31 설정은 이력이며 현재 A/T 학습 분모가 아니다.
- Action loss는 segment당 총1, Timing은 유효 timing row가 있는 segment당 총1. 기존 row-weight 실험과 다른 계약임을 기록한다.
- 첫 action은 BOS로 학습하지만 첫 시간은 학습하지 않는다. 전체 Hold2,922구간을 자동 편입하지 않는다. 제한 view에서 단일 Hold 시도 전후 token/순서를 쓰는 경우 phase는 입력 이력에서 얻은 **attempt phase**이며 성공 관측이 아님을 표시한다. 중간 board/pose·availability를 미래 snapshot으로 채우지 않고 끊긴 timing은 mask한다.

### 모델 선택과 예산

시작 예산은 P/A/T 작은 모델 하나씩이며 sweep·공유 encoder·합산 loss를 넣지 않는다. 하나의 Full은 하나의 fit이라는 뜻이 아니므로 모델별 fit 수를 report에 기록한다.

1. Train92게임 안에 고정 hash의 inner fit74 / monitor18을 둔다. 외부23게임 Validation을 epoch 선택에 사용하지 않는다. 과제별 적격 턴이 없는 게임은 분모에 표시하고 자동 재분할하지 않는다.
2. A와 T 각각 최대30epoch·patience3·min_delta1e-4로 inner 학습한다. A는 weighted NLL, T는 **Train support 간격으로 정규화한 CRPS**를 monitor로 사용해 min_delta 단위를 명확히 한다. 원래 ms CRPS도 함께 기록한다.
3. 고른 epoch 수만 전체92 Train의 적격 row에 새로 fit한다. Inner scaler/support는 inner fit만, refit scaler/support는 전체Train만 사용한다. External Validation으로 epoch를 다시 고르지 않는다.
4. L1 기본 예산 제안은 P 고정4epoch1fit + A/T 각각 inner/refit의 최대4fit, 합계최대5fit이다. P의4epoch는 시작 예산이지 수렴/최적 epoch의 증거가 아니다. Seed/optimizer/batch·정규화·정확한 budget은 구현 명세에 고정하고 숨은 baseline 재fit·대형 sweep을 넣지 않는다.

이 예산으로 L1 사용자 Full을 완료했다. A는12epoch, T는10epoch가 Train 내부 monitor에서 선택됐으며 외부Validation으로 사후 교체하지 않았다. 이후 재학습은 별도 가설/승인 사항이다.

이전 계획의338 Train→inner270/68·A/T최대4fit은 역사적 예산으로만 보존한다.107/113차원 no-Hold 입력과 함께 현재92게임·Hold7종 모델에 그대로 적용하지 않는다.

### 비교와 해석

- 간단한 Train-only 행동 빈도/직전행동 조건과 시간분포를 같은 적격 row에서 baseline으로 둔다. 과거 B3 수치와 다른 분모를 직접 비교하지 않는다.
- Action: NLL, macro-F1, action별 precision/recall, confusion. Hard drop의 비율·종료 전 전이·과소 예측과 Hold 시도·성공 확인·교체 후 행동을 별도 표로 본다. Hold 즉시 실행 prototype을 실행 시점 모방으로 보고하지 않는다.
- Time: CRPS(ms), calibration/0ms 확률, 구간별 분포. Median MAE는 보조로 둔다.
- Human goal+Human prefix의 oracle one-step과 P 예측 goal 조건의 민감도 분석을 구분한다. 목표가 다른데 기존 Human action을 새 목표의 정답으로 재라벨하지 않는다.
- T는 Human action 조건과 A 예측 action 조건을 각각 측정한다. 분리 예측의 좋은 점수가 연결 성공을 보장하지 않는다.
- 최소 종합표: P의 Train/Val NLL·Top-1/MRR·Hold PR, A의 Train/Val NLL·행동별 F1/혼동행렬, T의 Train/Val 목적값·CRPS(ms)/0ms 확률, 각 fit 수/분모/경고다. 총 loss 하나로 병목을 판단하지 않는다.
- 같은 실행에서 oracle 목표/이력의 one-step과 P 예측 목표의 연결 민감도를 비교한다. 목표 불일치 row의 Human action을 새로운 경로 정답으로 채점하지 않는다. 가능한 작은 합성 연결 검사는 포함하되 미구현 자체 실행을 완료로 표시하지 않는다.
- 어느 구성요소가 불리한지는 좁힐 수 있어도 그 원인까지 한 번에 확정하지 못한다. 다음 비교는 관측된 병목 하나만 바꾸며, 단순 지표 하락만으로 공유 신경망/큰 모델을 자동 도입하지 않는다.
- 목표 조건이 단순 baseline보다 유용하지 않으면 데이터 불충분/정보 부재/표현 문제를 구분한다. 같은 Validation 반복 튜닝 대신 실패 유형을 보고한다.
- P3로 갈 수 있는 것은 **실행 검사를 해볼 개발 후보**이지 Human 모방 성공 판정이 아니다. P2가 불리해도 작은 core fixture로 실패를 진단할 수 있지만 체험 승격은 보류한다.

## 7. P3 — 자기 목표·자기 행동으로 core 실행

### 먼저 연결해야 할 것

L1에서 학습 경계·재로드·oracle/연결 진단을 확인했고 P3 Notebook에 자기 목표/이력의 offline controller·core bridge를 구현했다. 부분 모델의 지표를 무한히 높인 뒤에만 연결하는 순서는 피한다. 구현·사용자 P3 Full·실시간 PVE 승인은 구분하며 L1 학습을 반복하지 않는다.

- 기존 TypeScript authoritative core·reachable planner를 사용한다. Python에서 중력/회전/garbage를 재구현하지 않는다.
- 현재 PVE는 완성된 `plannedActions`를 소비한다. 새 정책은 매번 다음 행동/시간을 예측하므로 별도 controller 상태와 dueAt 예약 경계가 필요하다. 기존 실행기를 그대로 연결했다고 보고하지 않는다.
- 첫 구현은 offline runner에서 검증하고 live PVE service 변경은 P4로 분리한다. 기존 V4 benchmark의 core 호출/집계 패턴을 재사용하되 V4 전용 schema·30×500 판정을 새 모델에 강제하지 않는다.
- 이번 P3는 Python 추론을 재사용하고 Node는 기존 core 실행만 맡는다. **TS 모델 추론 port는 아직 추가하지 않는다.** 실제 serving port를 추가할 때 P score/rank·A/T 확률·seeded 시간 선택 parity를 검사한다. 현재는 P encoder의 L1 수치 대조와 source/seed/clock 계약을 검사하며 JS에서 학습을 재연하지 않는다.
- Controller: Hold/goal 공동 선택 → 다음 행동/시간 → 하나의 예약 → 기존 core 입력 → 실제 prefix 갱신. 계획된 Hold 성공은 교체 결과 확인 후 post-Hold phase로 전환하고, 예상 밖 교체/board 변경·종료는 무효화한다. No-op/step/replan budget과 fallback을 검사한다.

### 평가 설계

1. 작은 합성 fixture는 성능 표본이 아니라 잘못된 상태 변경·무한 반복·낡은 입력 실행을 막는 테스트다. 첫 입력,0ms,blocked move,lock,새 piece,garbage,room 종료,artifact 오류와 빈/찬 Hold·연속 Hold 거부·교체 스폰 실패·교체 후 stale 예약을 포함한다.
2. Offline development Full 설계값: 고정30 streams×최대200 placements, 별도 seed prefix `human-imitation-dev-v1`. 두 정책에 같은 시작 상태·piece stream·simulation clock을 준다.
3. Baseline은 **같은 학습 P의 Hold/goal 선택 + core 실행 경로**다. 비교 후보는 같은 P + 학습 A/T다. 기준선의 즉시 Hold/경로 실행은 Human 동작 label이 아니라 목표 도달의 비교 기준이며, 기존 planner가 Hold까지 지원한다고 가정하지 않는다.
4. 첫 Full의 외생 공격은0으로 고정해 조작 연결을 분리한다. Garbage/동시 이벤트는 별도 core safety fixture이며 공격 대응 성능을 증명하지 않는다.
5. 목표 도달률, 잘못된 고정, lock 전 game-over/timeout, no-op·목표 재선택, step 수, sampled/applied 시간, 개입·fallback을 집계한다. Hold 실행 성공/실패·불법 제안·Hold 이후 목표 도달도 분리한다. Pure/assisted를 분리하고 시간·placement cap에 걸린 구간은 censored 수로 표시한다.
6. 목표를 고른 모든 episode를 분모에 남긴다. 재계획했다고 실패를 삭제하지 않는다. 최초 목표 도달과 최종 재계획 목표 도달을 별도로 기록한다.

### 사전 개발 gate

아래 수치는 **제안된 개발 screening 기준**이며 관측 결과가 아니다. 구현 명세에 고정한 뒤 Full 결과를 보고 완화하지 않는다.

- Hard safety: 원본/authoritative state 외부 mutation, stale dispatch, 무제한 loop, unhandled error는0.
- 순수 최초 목표 도달률: stream-macro를 primary로 하고 episode-micro도 같은 P+planner 대비 감소가10%p 이내여야 한다. 일부 긴 성공 stream으로 다수 조기 실패를 가리지 않는다. Planner도 충분히 도달하지 못하면 학습 A/T 판정보다 후보·시간적 도달 계약부터 점검한다.
- 보조 planner/heuristic 개입 또는 budget 실패 episode 비율은5% 이하. 개입 성공을 pure 성공으로 올리지 않는다.
- 30-stream 집계만이 아니라 game/stream 분포와 차이의 불확실성을 함께 보고한다. 통과해도 통계적 동등성·Human indistinguishability·gameplay 우월을 주장하지 않는다.
- 실패 시 대응: 잘못된 goal/후보 → P/도달성, 반복/잘못된 종료 → A, clamp/시점 이탈 → T/scheduler. 병목에 한해 다음 한 실험을 제안한다.

Action argmax가 반복/종료 편향을 보인다는 증거가 생겼을 때만 sampling 또는 짧은 sequence model을 별도 비교한다. 실패를 조용히 planner로 교정하여 시험을 통과시키지 않는다.

## 8. P4 — 사용자 opt-in 체험과 마감

P3를 통과하고 별도 제품 구현 요청을 받은 뒤 진행한다.

- 서버 policy 선택·room validation·UI·service/ticker caller를 함께 확인한다. 휴리스틱 기본값과 기존 V4 경로는 유지하고 신규 experimental 정책은 명시적 선택일 때만 lazy load한다.
- 현재40행 ruleset/학습 Human 집단/Hold 지원 범위/첫 시간 미학습을 안내한다. 이름·문구는 “사람 기록을 학습한 실험 AI”로 쓰고 특정 사용자 완전 복제나 더 강한 AI라고 홍보하지 않는다. No-Hold 제한판이나 즉시 Hold prototype이면 해당 한계를 표시한다.
- 새로운 policy/controller에는 match/player별 상태, match 종료/재시작 정리, 모델 실패·budget 초과의 명시적 fallback/중단 계약이 필요하다.
- AI 기록이 Human 학습 자료로 섞이지 않도록 현재 provenance 분기와 exporter를 확인한다. 새 DB/log 수집을 시작하지 않는다. 기존 계약으로 표현할 수 없다면 별도 schema 변경 필요성을 보고하고 그 경계에서 멈춘다.
- Test 범위: default unchanged, 두 room 독립성, model load/error cache, pending 취소, rejoin/finish, 안전 fallback, UI 선택/안내, 기존 PVE 회귀. 관련 Node/ML·전체 verify·브라우저 검증을 수행한다.
- 사용자의 화면 관찰로 과도한 반복·전혀 다른 리듬·종료 지연을 확인한다. 가능하면 같은 placement 목표/속도 조건의 planner와 비교한다. 이는 사용성 관찰이며 자동 Human 유사도 증명은 아니다.
- Artifact/config는 고정 버전으로 묶고 실제 서버 추론 비용을 측정한다. CPU wall time과 시뮬레이션 행동 시간은 별도로 기록한다. 매 tick마다 모델을 로드하거나 DB/evidence를 await하지 않는다.
- 개발모델 선택, 동결 재현 실행, 배포/기본값 변경, commit/merge/push는 각각 명시적 승인 사항이다. M1 제공에 canonical/production 품질 보증을 자동 부여하지 않는다.
- Rollback: experimental selector 비활성 → 기존 heuristic 유지 → 이전 호환 artifact 복원. 원본 데이터·사용자 로그·DB row를 삭제하지 않는다.

완료 보고는 Hold 선택·실행 시점·교체 후 배치의 지원 여부와 첫 시간/공격 반응의 한계를 각각 표시한다. `experimental_no_hold_imitation_ready`는 제한 checkpoint에만 쓸 수 있으며 Hold 포함 목표의 완료 상태로 쓰지 않는다. 지금은 어느 체험 gate도 통과한 것이 아니다.

## 9. 더 강한 모델·통합 신경망은 언제 하는가

[1A 이후 통합 설계 검토](../experiments/human-imitation-shared-encoder-review.md)는 같은 40행 자료에서 조작 학습 신호가 배치의 보드 표현에 미치는 효과를 분리하는 비교안이다. Hold 전용 출력과 시간 공동 학습은 별도 가설로 남긴다.

[공유 인코더 구현 설계](../../../ai-harness/ml-experiments/experiments/human-imitation-shared-encoder.md)와 [Full 결과](../../../ai-harness/runs/human-imitation-shared-encoder-run-full-2026-12-01.md): 별도 폴더의 Notebook에서 `detach`와 `joint`를 비교했다. 조작 macro F1은 소폭 상승했지만 Hold·정확 배치·조작 보존 기준 미달로 `keep_frozen_baseline`이다. 이 후보의 후속 코어 비교나 서비스 반영은 시작하지 않는다.

다음 우선순위는 [턴 시작 Hold 직접 예측](../../../ai-harness/ml-experiments/experiments/human-imitation-direct-hold-head.md)이다. `detach`의 공통 인코더와 분기별 1위는 고정하고 Hold 점수만 추가한다. 기존의 놓친 67턴과 전체 검증을 함께 보되 어느 쪽으로도 사후 임계값을 조정하지 않는다. Notebook 준비 완료·Full 미실행이다.

| 관측된 병목 | 다음 비교 후보 | 하지 않을 것 |
| --- | --- | --- |
| P의 반복적인 형태/새 보드 실패 | 작은 board CNN 또는 set/candidate encoder; 같은 정보·budget 비교 | 배치 ID2133 분류로 회귀, 정답 후보 주입 |
| A가 긴 prefix/현재 진행을 표현 못함 | 작은 GRU/shared prefix encoder, 같은 goal·자체 실행 비교 | “게임 수가 부족”만으로 대형 Transformer |
| Goal과 action 연결 불일치가 주요 원인 | 공유 표현+placement/action/time head의 통합 모델 | 미기록 행동 전 board를 미래 snapshot으로 대체 |
| T가 action별 분포/0ms를 못 맞춤 | 조건부 support/연속 혼합 분포, calibration 비교 | MAE만 줄이는 고정 지연을 Human 리듬이라고 설명 |
| Hold 전후 정보가 충분한 일부 구간 | Hold/no-Hold 의사결정과 교체 후 목표의 별도 view | Hold 가능 상태가 아닌 모든 행을 음성 label로 사용 |
| Gameplay 강도 자체를 높이고 싶음 | 별도 목표 승인 후 search/RL/전문가 정책 비교 | 입문자 모방과 승률 극대화를 같은 목표처럼 보고 |

기존 데이터로 결론이 안 나면 해당 능력을 미지원으로 남긴다. 새 수집이 가능한 시점이 오더라도 이 계획의 선행조건으로 소급하지 않는다. 데이터 추가 시에는 source별 정제→공통 view→새 lineage/split revision 순서이며 원본을 섞어 덮어쓰지 않는다.

<a id="hold-공동-선택-검토-제안-미채택"></a>

### Hold 공동 선택 계획과 지원 조건

2026-11-15의 미채택 제안을 2026-11-16 사용자 요청으로 **구조·계획에 포함**했다. 이전 anchor는 이력 링크 호환용이다. 현재는 H0c까지 완료하고 P1/P2를 묶은 L1 제한 proxy 실험 → P3 자체 실행 → P4 체험으로 진행한다. Hold 구현/학습/제품 지원 완료를 뜻하지 않는다.

- 후보 구조: Hold 안 함의 배치 집합과 Hold 후 배치 집합을 같은 선택 문제로 평가한다. 보관함이 있으면 보관 블록, 비어 있으면 Next 첫 블록이 들어오며 실제 Hold 사용 가능 여부를 core에서 지킨다.
- 모방 label은 확인된 Human의 Hold 여부와 배치다. 현재 scorer는 주어진 블록 안의 선택을 학습했으므로 서로 다른 블록의 최고 점수 차이를 검증된 Hold 가치/장기 전략으로 바로 해석하지 않는다.
- 보류2,922구간은 삭제하지 않는다. 기존 자료에서 Hold 직전 board/current/held/공개 Next/availability와 교체 결과를 확인할 수 있는 표본을 구분한다. 최종 snapshot으로 교체 전 상태를 조용히 역산하거나 미사용 전부를 음성 label로 만들지 않는다.
- 표본 수·source별 시점·고정 split은 H0c 결과를 사용한다. 다음은 L1 명세의 후보/label·행동/시간 mask와 예산을 정하는 것이며 같은 검사를 새 감사로 반복하지 않는다. 새로운 로그 수집을 전제로 하지 않는다.
- Hold 사용 여부·배치 선택의 모방과 조작 도중 Hold 실행 시점의 모방은 별도 평가한다. 현재 A/T6종 계약에 Hold를 몰래 추가하거나 기존 실험 지표를 Hold 성능으로 쓰지 않는다.

## 10. 하네스에 남기는 것과 줄이는 것

**유지/강화:** Human-only, provenance, immutable 입력, game split, Train-only transform, 정보 시점·oracle 표시, artifact 검증, 실행 안전, 사용자 Full 승인, pandas/Matplotlib와 학습용 설명.

**줄임/제거:** 루트 안내의 오래된 “다음 실험” 복제, 의무적인 Human tiny Smoke, 모든 Full의 자동2회 반복, 종료된0ms 조사/완료 데이터 감사의 근거 없는 재개, JS 학습 재현, 상시 heuristic 승률 gate, 미래 미구현 비교 셀, 새로운 Python helper/test 양산.

- 문서/표시만 바꾸면 관련 링크·경로·계약과 diff를 검사한다. 모델 계산/데이터가 그대로면 Full을 반복하지 않는다.
- 신규 Notebook은 설명→설정→내부 assert→Full→저장 report 판독으로 나눈다. Full-only 실험에도 실행 전 검사는 있다.
- 실행본·결과는 프로젝트 ignored 경로에 보존한다. 임시 경로를 최종 증거의 유일한 보관처로 쓰지 않고 이유 없는 verify 복제 폴더를 만들지 않는다.
- 과거 명세의 정확한 당시 명령/반복 횟수는 증거로 유지한다. 새 공통 규칙으로 과거 결과가 더 강하게 검증된 것처럼 바꾸지 않는다.

## 11. 다음 요청의 범위

L1/P3 Full과 실패30건 분해 뒤 [A 회전 표현 명세](../../../ai-harness/ml-experiments/experiments/human-action-rotation-awareness.md)·[Notebook](../../../scripts/ml/notebooks/human_action_rotation_awareness.ipynb)을 구현했다. 기존 A536에 목표 occupied-cell 회전 alias4·마지막 Hold 시도 이후 회전 시도 residue4·overlap1을 더한 A545만 비교한다. 이는 실제 current pose·입력 성공을 복원한 정보가 아니며 Hard drop을 금지/교정하지 않는다.

사용자 Full을 확인했다. 고정12epoch A1fit에서 Val NLL0.963375→0.837668·Hard drop F1 0.633574→0.754464, stream-macro 도달률76.69→88.42%로 개선했다.30 stream의24개가 개선·6개 동일이며 개발 screening은 통과했다. 그러나 새 경로도 wrong_lock26건/noop_budget4건으로 종료했다. 개발 후보의 개선 신호이지 완전한 조작·독립 Test·제품 승격은 아니다. Report SHA `356097d493d876ea6156e5a115cfbd27871f4bd1dab7ea3da542e3e12143c010`이다.

이후 [잔여 실패 진단](../../../ai-harness/ml-experiments/experiments/human-action-rotation-residual-diagnosis.md)의 사용자 Full은595턴·2,861조작/실패30턴·229조작을 동일 재현했다. 배타적 column13/row13/no_lock4, 잘못된 고정26건의 shape 차이0, Hard drop 때19건에 시간 무시 경로가 남았다. 반복4건은 같은 거부 행동8회다. 처음부터 불가능한7목표는 별도 P 후보 한계이고, 대기 중 경로 소실0이 T 전체의 무관함을 증명하지 않는다. Report SHA `b9a107fe75f6993edda5cb36b33b7844820d80c250b7b9d8cd75f5c94469c139`다.

후속 [좌우 표현 명세](../../../ai-harness/ml-experiments/experiments/human-action-horizontal-awareness.md)·[Notebook](../../../scripts/ml/notebooks/human_action_horizontal_awareness.ipynb)은 A545에 목표 column histogram10개와 Hold 시도 이후 `(right-left) 시도차/9`1개를 붙인 A556을 같은 표본/12epoch로 비교했다. 사용자 Full에서 Val accuracy63.50→64.97%·macroF1 0.6055→0.6163은 올랐지만 game-macro NLL0.8455→0.8495와 core stream-macro88.42→86.27%는 악화했다.4 seed 개선/17동일/9악화·wrong_lock28/noop_budget2로 기존 개발 screening을 통과하지 못했다. Report SHA `e42920bba8206d0dd8e4a96c9e0dcf2b77d13f6e1c303a376a9c76a1d7a8dbda`다.

권고는 A545 개발 기준선 유지·A556 승격 보류다.9epoch 이후 Val loss 반등은 징후로 남기고 사후9epoch 선택/자동 sweep을 하지 않는다. 시도차는 실제 위치가 아니며 단일 seed/초기화 차이·반복 개발Validation 한계가 있어 원인을 하나로 확정하지 않는다. 원본/기각 후보 산출물은 보존한다.

사용자가 다음1순위 후보 경계 비교를 승인했다. [명세](../../../ai-harness/ml-experiments/experiments/human-placement-reachable-candidate-filter.md)·[Notebook](../../../scripts/ml/notebooks/human_placement_reachable_candidate_filter.ipynb)은 P/A545/T를 고정한 채 core의 현재 시간 무시 도달성으로 후보를 제한한다. P score/tie를 유지하고 A/T 행동·시간은 교정하지 않는다. 빈 후보 중단도 선택 기회 실패로 포함하며 기존 raw 지표와 함께 보고한다. 이는 학습/모방 개선이 아닌 실행 정합성 비교이고 다른 목표 집합의 기존 planner gate를 그대로 적용하지 않는다. 에이전트는 구현·합성 검증만 수행하고5절 사용자30-stream Full은 실행하지 않는다. 새 GRU/데이터/제품 통합은 시작하지 않는다.

새 guard·추가 Human 수집·자동 sweep·runtime/제품 연결은 시작하지 않는다. Core 기반 종료 guard를 나중에 검토한다면 순수 모델 개선과 assisted 정책을 구분한다.

명세에는 proxy/attempt phase의 가정·과제별 mask/분모·기존 core 후보·최대fit 예산·artifact schema·oracle/연결 평가를 실행 전에 고정한다. 가정의 범위나 실제 실행 권한이 불명확하면 그 항목만 확인하고 이미 끝난 H0를 반복하지 않는다. Full·새 수집·runtime·commit을 자동 시작하지 않는다.
