# AI/ML 문서와 파일 안내

## 서비스에 연결한 사람 모방 AI

[AI 대전 로비](https://tetra-arena.duckdns.org/pages/multiLobby.html) · [전체 프로젝트](../../README.md) · [설계 결정과 결과 요약](../portfolio/portfolio-project-document.md)

2026-12-17 배포 기준으로 CNN P4가 홀드와 배치 위치를 고릅니다. GRU가 다음 버튼을 제안하고, 실행기가 목표 밖 하드드롭을 막습니다. 첫 입력 대기는 T2, 후속 간격은 T가 결정합니다. 반복 동작에서만 해당 조각의 버튼 선택을 탐색기가 돕습니다.

| 궁금한 점 | 먼저 읽을 기록 |
|---|---|
| 어디에 놓을지 어떻게 학습했나? | [초기 배치 모델과 행동 모방](experiments/human-imitation-development-retrospective.md) → [CNN 입력과 모델 비교](experiments/human-placement-cnn-2026-12-15.md) → [정확도 정체 분석](experiments/human-placement-cnn-plateau-2026-12-16.md) |
| 어떤 경우에 경로 탐색이 필요한가? | [하드드롭 제외 뒤의 실패](experiments/human-imitation-after-hard-drop-exclusion-2026-12-04.md) → [상시 탐색과 조건부 보조](experiments/human-imitation-bfs-vs-hybrid-2026-12-14.md) |
| 실제 사람이 느끼는 속도와 왜 다를까? | [사람 로그의 시간 복원](experiments/human-first-input-pps-audit-2026-12-17.md) → [첫 입력 T0~T3](experiments/human-first-input-timing-2026-12-17.md) → [체감 속도와 목표 실행 실패](experiments/human-imitation-feedback-audit-2026-12-17.md) |
| 서버에서 어떻게 실행하나? | [모델 배포와 복구](../operations/deployment/cnn-pve.md) · [공유 Worker 부하 검사](../operations/deployment/cnn-worker-load.md) |

실험 보고서의 `data/` 링크 중 원본 로그와 실행 원장은 로컬 자료입니다. 저장소에서 실행하려면 [로컬 실행 안내](../../README.md#로컬에서-바로-실행하기)를 따르세요.

## 이전 실험의 진행 기록

아래의 ‘현재’, ‘최신’, ‘미실행’은 각 기록을 작성한 시점의 상태입니다.

현재 [개발 후보 동결 감사](../../ai-harness/runs/human-imitation-freeze-audit-2026-11-20.md)에서 재현 방법·모델 지문·미검증 범위를 확인할 수 있다. [사람/AI 조작 비교](../../ai-harness/ml-experiments/experiments/human-ai-playback-comparison.md)와 [미사용 코어 시드 비교](../../ai-harness/ml-experiments/experiments/human-action-unseen-core-seeds.md)는 완료한 개발 근거이며, 아래 “현재/최신” 안내는 당시 이력이다.

현재 비교는 [최종 하드드롭 검사](../../ai-harness/ml-experiments/experiments/human-action-final-hard-drop-check.md)다. 두 보정 사이 누락만 수정해 30개 개발 시드를 비교한다. 아래 진단은 완료한 이력이다.

최신 단계는 [두 보정 이후 잘못된 고정 진단](../../ai-harness/ml-experiments/experiments/human-action-residual-wrong-lock-diagnosis.md)이다. 24개 실패 경로를 재생해 고정 시점을 관찰한다. 아래 반복 제외 실행은 완료한 이력이다.

현재 [거부 이동 반복 제외 실험](../../ai-harness/ml-experiments/experiments/human-action-rejected-move-retry-guard.md)은 하드드롭 보조 Full을 대조군으로 사용한다. 학습 없이 동일 30개 seed에서 새로운 규칙을 검증하며, 아래 하드드롭 보조는 완료한 이력이다.

최신 단계는 [목표 불일치 하드드롭 보조](../../ai-harness/ml-experiments/experiments/human-action-off-goal-hard-drop-guard.md)다. 같은 모델의 규칙 ON과 무보정 저장 결과를 비교하며, 아래 단일 개입은 완료된 이력이다.

현재 단계는 [조작 조기 고정 한 번 개입](../../ai-harness/ml-experiments/experiments/human-action-early-lock-single-intervention.md)이다. 기존 혼합 GRU를 유지한다. 두 seed의 대상 입력만 왼쪽 이동으로 바꾸며, [직전 진단](../../ai-harness/ml-experiments/experiments/human-action-early-lock-diagnosis.md)은 관찰 결과로 남긴다.

현재는 [목표 조건 GRU 고정 종료 명세](../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-budget.md)·[Notebook](../../scripts/ml/notebooks/human_action_goal_conditioned_budget.ipynb)이다. 기존 목표 조건 모델을 6,224 updates에서 종료해 저장된 두 9,336 결과와 비교한다. 4절 합성 / 5절 사용자 Full(기본 False) / 6절 결과 표·그래프이며, 아래 실험은 과거 기록이다.

[목표 조건 GRU 9,336 명세](../../ai-harness/ml-experiments/experiments/human-action-goal-conditioned-gru.md)·[Notebook](../../scripts/ml/notebooks/human_action_goal_conditioned_gru.ipynb)은 목표16→h0 32의 0 초기화 층을 추가한 구조 비교다. 최종 Hold와 실행이 악화돼 기존 혼합 GRU를 유지했다.

현재는 [목표 중심 국소 문맥 명세](../../ai-harness/ml-experiments/experiments/human-action-gru-goal-local-context.md)·[Notebook](../../scripts/ml/notebooks/human_action_gru_goal_local_context.ipynb)다. 기존9,336 혼합 GRU를 보존하고8×8×4 점유/목표/관측/좌표 mask를 추가한 후보 A를 비교한다.4절 합성 / 5절 사용자 Full1fit·30stream(기본False) / 6절 표·그래프다. 실제 pose/성공/projection·새 정제/수집은 없으며 head 용량 증가를 결과 한계로 둔다. 아래 잔여 진단은 Full 해석을 마친 이력이다.

현재는 [혼합9,336 잔여 실패 명세](../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-residual.md)·[Notebook](../../scripts/ml/notebooks/human_action_gru_mixed_residual.ipynb)다. 사용자가 기준선으로 선택한 고정 혼합 모델의23 wrong_lock/7 noop_budget를 core probe로 분류한다.4절 합성 / 5절 사용자30stream 진단 Full(기본False·학습0) / 6절 표·그래프·대표 보드다. 실제 위치/도달성은 진단만 하며 행동을 바꾸지 않는다. 아래 학습량 비교는 사용자 Full 해석까지 완료한 이력이다.

현재는 [혼합 GRU 학습량 비교 명세](../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-budget.md)·[Notebook](../../scripts/ml/notebooks/human_action_gru_mixed_budget.ipynb)다. 같은 혼합338게임/554입력 구조에서 저장4,668updates 기준선과 새9,336updates 후보를 비교한다. P/T·scaler·평가를 고정하고 첫 구간 재현과 terminal 동일 입력 확률을 확인한다.4절 합성 / 5절 사용자 Full1fit·30stream(기본False) / 6절 읽기이며 실제 Full은 미실행이다. 직전 혼합 Full은 loss 개선·실행 악화로 해석했고 아래 준비/대기는 당시 안내다.

현재 실행 준비는 [혼합 GRU 비교 명세](../../ai-harness/ml-experiments/experiments/human-action-gru-mixed-transfer.md)·[Notebook](../../scripts/ml/notebooks/human_action_gru_mixed_transfer.ipynb)다. 저장된20/40행 자료만 읽어 같은554문맥/GRU-Full의40-only·mixed 조건을 각각4,668updates 학습한다. 같은40행Validation이primary이며20행Validation은secondary다. P/T는고정하고 raw재scan/정제/Attention·TCN을추가하지않는다. 기본Full=False·5절사용자2fit/60stream·6절읽기다. 아래materialization 생성대기는당시기록이며저장본검증은완료했다.

최신 단계는 [Human 혼합 자료 저장 명세](../../ai-harness/ml-experiments/experiments/human-mixed-training-materialization.md)·[Notebook](../../scripts/ml/notebooks/human_mixed_training_materialization.ipynb)이다. 이미 정제된20/40행 Human392게임을 모두 보존하고 턴 문맥·행동열·P/A/T별mask를 한 번 저장한다. 이후 reader는 원본903MB를 재복원하지 않는다.5절 Full 기본False·새 revision,6절 읽기다. 실제 전체 생성·혼합 학습은 아직 미실행이다. GRU-Full은 사용자 Full 해석을 마친 개발 기준선이며, 아래 과거 “Full 대기”는 당시 재현 안내다.

현재 목표·다음 작업은 [AI 계획](strategy/ai-plan.md), Hold·배치 공동 선택 P와 조작 A/시간 T·controller 설계는 [정책 구조 계약](contracts/human-imitation-policy-architecture.md)을 따른다. Hold를 구조·계획에 포함했으며, 기존 로그의 선택 시점/label 지원 확인이 선행한다. 전체 정책 구현/Full/제품 지원은 아직 미검증이다.

현재 [GRU window 비교 명세](../../ai-harness/ml-experiments/experiments/human-action-gru-window-comparison.md)·[Notebook](../../scripts/ml/notebooks/human_action_gru_window_comparison.ipynb)을 구현했다. 저장 A545+도달성 기준선과 같은 구조 GRU-8/Full을 비교하며 P/T·필터는 고정한다. 두 GRU만 각각12epoch, 같은 초기화/행순서/context scaler로 학습한다. PyTorch2.15.0 표준 GRU를 사용하며 기존 ML 패키지는 유지했다.5절 사용자 Full(False 기본값)·새 revision,6절 결과 읽기다. 실제 Human2fit/60stream은 아직 실행하지 않았고 자동 채택/제품 변경은 없다.

앞선 [도달 후보 제한](../../ai-harness/ml-experiments/experiments/human-placement-reachable-candidate-filter.md)의 사용자 Full은 macro89.75%·705/735 goal·7 seed 개선/23동일이었다. 새 비교는 이 저장 기준선을 재사용한다. BFS 경로로 조작하지 않으며 모방/승률 증명은 아니다. A556은 승격 보류다. 아래 과거의 “다음/Full 대기”는 당시 기록이다.

기존 [H0c Notebook](../../scripts/ml/notebooks/human_hold_turn_proxy_view.ipynb)은 사용자 실행본과 RUN_FULL=True를 보존했다. 지금 모두 실행하면 기존 감사가 다시 시작되므로 이미 있는 결과는6절에서 읽는다. 새로운 Hold 감사나 Full을 다음 작업으로 요구하지 않는다.

## 날짜별 안내 이력

아래 “현재/다음/미실행”은 각 날짜의 기록이다. 지금의 실행 지시나 최신 완료 상태로 읽지 않는다.

2026-11-15 연구 진입점은 [V4 이후 연구 재검토·권장 로드맵](experiments/ai-research-review-2026-11-15.md)이다. 공통 좌표 사용자 Full의 혼합 모델은 새40행 개발Validation Top-1 45.16%·MRR0.626782를 보였다. 이 보고서 당시에는 계층형 연결 권고였으며, 후속 문서 설계 요청으로 현재 계획의 설계 기준을 구체화했다. 새 학습/제품 실행 승인은 아니다. [Notebook](../../scripts/ml/notebooks/human_common_placement_transfer.ipynb)6절에서 저장 report만 다시 읽을 수 있다. 아래 날짜의 준비/다음 작업은 과거 이력이다.

2026-11-09 현재: [조기 종료 Full](../../ai-harness/ml-experiments/experiments/human-placement-candidate-early-stopping.md)을 검토했다. Train 내부에서 선택한4epoch 후보는 macro Top-1 45.43%·Val BCE0.445932로 개선됐지만 모든 게임/지표가 개선된 것은 아니다. 다음은 [공유 scorer 학습 게임 수별 명세](../../ai-harness/ml-experiments/experiments/human-placement-candidate-learning-curve.md)와 [새 Notebook](../../scripts/ml/notebooks/human_placement_candidate_learning_curve.ipynb)4절의 사용자 Full이다. 중첩38/75/112/149게임을 같은4608업데이트로 실제 학습하는 코드4개와 내부 검증을 완료했다. 기본 비활성·새 Full 미실행이며 원본 행동 증강·신규 수집·독립 Test/runtime·전체 구조 채택은 하지 않았다. 아래 과거 준비/다음 기록보다 이 안내와 현재 명세를 우선한다.

[2026-11-04 실험 경과·결과·한계 보고서](experiments/ai-experiment-report-2026-11-04.md)는 당시까지의 V4·Human 행동 실험 수치와 평가 분모를 보존한 역사적 보고서다. 이후 후보 점수화·조기 종료·학습곡선·공통 데이터 결과와 최신 권고는 위2026-11-15 보고서와 AI 계획을 우선한다.

이 문서는 placement AI와 Human 조작 AI 관련 파일을 찾는 단일 진입점이다. 실행 코드와 Notebook
경로는 유지하면서 현재 재사용할 경로와 과거 실험 근거를 구분한다. 종료되거나
대체되어 이동한 문서는 [AI/ML archive와 시간순 목차](../archive/ai-ml/README.md)에서 찾는다.

실험·Python 검사는 [scripts/ml 안내](../../scripts/ml/README.md) 아래의 `notebooks/`,
`tests/`, `tests/fixtures/`로 묶었다. CLI는 같은 부모의 `.py` 파일이다.

기존 V4 연구의 결론은 `imitation_only_not_gameplay_ready`다. 현재 40행
`buffer20-v1`에서 V4 선택은 호환 불가 사유를 표시하고 heuristic으로 fallback한다.
당시 Human 조작 AI는 데이터 적합성과 timing baseline까지 진행했다. 이후 목표 조건 조작·배치 부분 모델 Full도 진행했으며, Hold 전략과 전체 자율 정책은 미검증이다.
후속 [게임 품질 감사 Notebook](../../scripts/ml/notebooks/human_game_quality_audit.ipynb)은
사용자 full 246게임과 첫 정책 승인을 완료했다.
[timing dataset Notebook](../../scripts/ml/notebooks/human_timing_dataset.ipynb)과
[명세](../../ai-harness/ml-experiments/experiments/human-timing-dataset.md)의 full 생성·무결성 검토도 완료했다.
이후 [timing baseline](../../ai-harness/ml-experiments/experiments/human-timing-baseline.md)의 사용자 full Validation을 검토하고 B2를 Test 후보로 고정했다.
이후 [B2 Test 평가 명세](../../ai-harness/ml-experiments/experiments/human-timing-b2-test-evaluation.md)의 사용자 full을 검토했다. 전체 33게임/9,859 pair의 game-macro CRPS는 51.87ms이며 B2를 비교 기준으로 유지했다.
[과거 간격 조건 탐색](../../ai-harness/ml-experiments/experiments/human-timing-history-baseline.md)의 Full Validation에서 B2/B3 game-macro CRPS 53.028/49.743ms를 확인했다. B0~B3는 상태를 보지 않는 timing 기준선으로 보존한다.
현재 목표는 Human 배치 선택·행동·리듬·Hold 모방을 유지하되 **기존 로그만 활용**하는 것이다. 신규 수집 계획·문서는 삭제했다. [기존 로그 활용 조사](experiments/human-action-observation-link-audit.md#6-기존-로그만으로-완성할-경로-조사-2026-10-28)에 기존 pair의 다음 행동·간격 공동 예측, raw Hold 시도 확장, A 모듈형/B 통합 신경망 비교와 체험 완료 경로를 정리했다. 미기록 상태·성공·의도는 정답처럼 추정하지 않는다. 배치 선택도 Human selectedPlacement로 학습하며 휴리스틱 배치로 대신하지 않는다. Joint 부분 기준선 외 새 배치/controller 학습이나 runtime 변경은 없다.
기록 간격 분석과 상태 조건부 행동·hold 학습의 미검증 범위를 구분하며,
[full 결과 기록](../../ai-harness/runs/human-action-data-readiness-analyze-result-2026-10-24.md)을 따른다.
자세한 현재 계획은 [ai-plan.md](strategy/ai-plan.md), 과거 수치와 명령은
[실험 로그](experiments/ai-experiments-log.md), 프로젝트 구현·운영은 [PLAN.md](../../PLAN.md)를 본다.

현재 [Human 행동·간격 공동 기준선 명세](../../ai-harness/ml-experiments/experiments/human-action-timing-joint-baseline.md)의 사용자 Full 해석을 완료했다. 직전 행동 조건의 신호를 확인했지만 전체 controller는 채택하지 않았다. 후속 [배치·조작 연결 Notebook](../../scripts/ml/notebooks/human_placement_action_link_readiness.ipynb)의 가상 smoke와 Train 원본 3개/28 pair 점검도 마쳤다. [연결 계약](contracts/human-placement-action-link.md)의 구조 연결은 확인했지만 관측 시점·과거 geometry/도달 가능성은 미검증이며 전체 검사·새 학습은 하지 않았다.

상태·규칙 근거 표본 해석 뒤 [offline-use-v1](contracts/human-placement-action-link.md#9-기존-로그의-학습-사용-범위--offline-use-v1)에 따른 [오프라인 view Notebook](../../scripts/ml/notebooks/human_placement_action_offline_views.ipynb)의 사용자 Full 생성/해석을 마쳤다. [명세](../../ai-harness/ml-experiments/experiments/human-placement-action-offline-views.md)의 placement/control/oracleCondition/eligibility를 분리했고 모델 fit은 하지 않았다. 기존 실행본 때문에 전체 ML 형식 gate는 보류다.

이후 offline view Full은180게임·7,959구간 구성으로 마감했고 [목표 조건 prefix 명세](../../ai-harness/ml-experiments/experiments/human-goal-conditioned-prefix.md)와 [Notebook](../../scripts/ml/notebooks/human_goal_conditioned_prefix.ipynb)의 사용자 Full도 해석했다. 같은 prefix에 목표 묶음을 추가한 조건의 신호를 확인한 뒤 아래 정보 분리 Full-only 실험을 진행했다. Human 배치 모델의 실제 학습·전체 자율 AI는 아직 미완료이며 기존 실행본의 ML 형식 gate 보류는 별개다.

## 권장 읽기 순서

현재 읽기 순서는 [AI 계획](strategy/ai-plan.md) → [정책 구조 계약](contracts/human-imitation-policy-architecture.md) → 해당 실험 명세 하나다. A/B 미채택 비교와 당시 정정 이력은 [이전 계획](../archive/ai-ml/plans/human-ai-plan-before-hierarchical-20261115.md)에 보존한다. 아래 실험 소개는 과거 재현 경로다.

현재 [입력·정답 진단 명세](../../ai-harness/ml-experiments/experiments/human-placement-input-target-audit.md)와 [Notebook](../../scripts/ml/notebooks/human_placement_input_target_audit.ipynb)은 사용자 승인 Train149게임 Full2회/해석을 완료했다. 희소성은 뚜렷하고 다중 정답의 최소 관측 불일치는1.18%지만 데이터량/구조의 단독 원인은 미확정이다. 경험적 일치 한계·조건부 겹침의 한계를 명시하고 새 수집·Validation/Test payload·재학습·제외·runtime을 시작하지 않는다. 아래 코드 준비 상태는 이전 구현 이력이다.

[배치 snapshot 기준선](../../ai-harness/ml-experiments/experiments/human-placement-snapshot-baseline.md)·[L2](../../ai-harness/ml-experiments/experiments/human-placement-l2-regularization.md)·[보드 스케일링](../../ai-harness/ml-experiments/experiments/human-placement-board-scaling.md)의 사용자 Full을 해석했다. 현재는 [학습 게임 수별 명세](../../ai-harness/ml-experiments/experiments/human-placement-game-count-learning-curve.md)의 [새 Notebook](../../scripts/ml/notebooks/human_placement_game_count_learning_curve.ipynb)으로 기존 Train 게임 수를 늘리며 coverage와 공통 배치 예측력을 구분하도록 준비했다. 새 Full은 미실행이고 기존 Notebook/보고서는 보존한다. snapshot 분류를 합법/도달 가능한 게임 정책으로 승격하지 않는다.

최근 [정보 분리 Full-only 결과](../../ai-harness/ml-experiments/experiments/human-goal-information-ablation.md)는 `goal_cells_additional_signal_observed`다. 조각 종류만 제공한 조건보다 목표 셀까지 제공한 조건의 행동 예측이31게임 모두 NLL/F1에서 개선됐다. [Notebook](../../scripts/ml/notebooks/human_goal_information_ablation.ipynb)은 별도 Smoke 학습 없이 내부 검사·Full 실행·결과 읽기로 구성된다. 후속 배치 snapshot 코드 준비는 위 현재 안내를 따르며, 아직 실제 배치 선택·자체 실행 AI는 아니다.

1. [ai-plan.md](strategy/ai-plan.md)에서 현재 정책과 금지된 승격 범위를 확인한다.
2. 로그와 dataset 경계: [logService.ts](../../src/server/services/logService.ts),
   [gameLogValidator.ts](../../src/server/validators/gameLogValidator.ts),
   [export-placement-dataset.js](../../scripts/export-placement-dataset.js).
3. candidate/feature/metric 계약: [placementDatasetBuilder.ts](../../src/client/game/ai/dataset/placementDatasetBuilder.ts),
   [placementFeatureSchema.ts](../../src/client/game/ai/dataset/placementFeatureSchema.ts),
   [placement-ml-evaluation-contract.md](contracts/placement-ml-evaluation-contract.md).
4. 기본 gameplay 정책: [heuristicEvaluator.ts](../../src/client/game/ai/heuristic/heuristicEvaluator.ts),
   [reachablePlacementPlanner.ts](../../src/client/game/ai/heuristic/reachablePlacementPlanner.ts).
5. V4 artifact와 reference: [train_placement_v4.py](../../scripts/ml/train_placement_v4.py),
   [placement_v4_reference_inference.py](../../scripts/ml/placement_v4_reference_inference.py).
6. 기존 V4 runtime 경계와 ruleset guard: [placementV4OfflineScorer.ts](../../src/client/game/ai/ml/placementV4OfflineScorer.ts),
   [placementV4PveDecisionAdapter.ts](../../src/client/game/ai/ml/placementV4PveDecisionAdapter.ts),
   [pveAiPlayerService.ts](../../src/server/services/pveAiPlayerService.ts).
7. 마지막으로 historical evidence와 run record를 읽어 현재 정책의 근거를 확인한다.

과거를 공부하려면 [처음부터 읽는 실험 순서](../archive/ai-ml/README.md#처음부터-읽는-순서)를
먼저 연다. Dataset 근거가 필요할 때 [Human 조작 dataset 설계](contracts/human-action-dataset.md)와
[첫 데이터 적합성 명세](../../ai-harness/ml-experiments/experiments/human-action-data-readiness.md)를 추가로 읽는다. 이미 끝난 감사를 새 작업의 필수 재실행으로 해석하지 않는다.
아래 reusable은 구성 요소의 참고 가치이며 새 ruleset·학습 과제에 무조건 호환된다는 뜻이 아니다.

## Current / reusable

| 역할 | 입력 | 출력 | 재사용 | 실제 경로 |
|---|---|---|---|---|
| 로그 수집·검증 | server placement event | append-only placement log, schema rejection | 예 | [logService.ts](../../src/server/services/logService.ts), [gameLogValidator.ts](../../src/server/validators/gameLogValidator.ts), [placementLogAnalysis.ts](../../src/client/game/ai/heuristic/placementLogAnalysis.ts) |
| Dataset exporter와 builder | JSONL game events | train/validation/rejected JSONL와 manifest, in-memory dataset | 예 | [export-placement-dataset.js](../../scripts/export-placement-dataset.js), [placementDatasetBuilder.ts](../../src/client/game/ai/dataset/placementDatasetBuilder.ts), [game-log-dataset-policy.md](strategy/game-log-dataset-policy.md) |
| Feature·decision·metric 계약 | dataset candidate/decision | 16-feature vector, selected contract, ranking metric | 예 | [placementFeatureSchema.ts](../../src/client/game/ai/dataset/placementFeatureSchema.ts), [placementDecisionGroups.ts](../../src/client/game/ai/dataset/placementDecisionGroups.ts), [placementRankingEvaluator.ts](../../src/client/game/ai/dataset/placementRankingEvaluator.ts), [placement-ml-evaluation-contract.md](contracts/placement-ml-evaluation-contract.md) |
| Heuristic 기본 정책 | board와 active piece | reachable placement ranking과 plan | 예, production 기본 | [heuristicEvaluator.ts](../../src/client/game/ai/heuristic/heuristicEvaluator.ts), [reachablePlacementPlanner.ts](../../src/client/game/ai/heuristic/reachablePlacementPlanner.ts), [simulatePlacement.ts](../../src/client/game/ai/heuristic/simulatePlacement.ts) |
| V4 trainer | immutable 125-game dataset | non-canonical candidate model과 training report | 예, 재학습은 새 승인 필요 | [train_placement_v4.py](../../scripts/ml/train_placement_v4.py), [placement-v4-125g-final-trainer.md](../../ai-harness/ml-experiments/experiments/placement-v4-125g-final-trainer.md) |
| V4 reference inference·safety | frozen model과 candidate fixture | deterministic physical-class ranking, game-over safety diagnostic | 예, Python reference | [placement_v4_reference_inference.py](../../scripts/ml/placement_v4_reference_inference.py), [placement-v4-reference-inference-safety.md](../../ai-harness/ml-experiments/experiments/placement-v4-reference-inference-safety.md) |
| Experimental PVE runtime | existing heuristic evaluations와 server-owned V4 model | 사용자 opt-in V4 decision 또는 explicit heuristic fallback | 예, 실험 기능 | [placementV4OfflineScorer.ts](../../src/client/game/ai/ml/placementV4OfflineScorer.ts), [placementV4PveDecisionAdapter.ts](../../src/client/game/ai/ml/placementV4PveDecisionAdapter.ts), [pveAiPlayerService.ts](../../src/server/services/pveAiPlayerService.ts), [experimental model](../../src/server/assets/placement-v4-125g-experimental-model.json) |
| Gameplay benchmark runner | frozen model, deterministic 7-bag stream | canonical gameplay report와 non-canonical timing report | 예, evaluation only | [run-placement-v4-pve-gameplay-benchmark.js](../../scripts/run-placement-v4-pve-gameplay-benchmark.js) |
| 공통 experiment harness | experiment spec과 MODE | smoke/full/analyze-result workflow와 run record | 예 | [ml-experiments README](../../ai-harness/ml-experiments/README.md), [constraints](../../ai-harness/ml-experiments/constraints.md), [workflow](../../ai-harness/ml-experiments/workflow.md), [verification](../../ai-harness/ml-experiments/verification.md) |

사용자가 로비에서 Experimental PVE를 명시적으로 선택했을 때만
[pveAiPlayerService.ts](../../src/server/services/pveAiPlayerService.ts)가 V4 경로를
load한다. 모델 경로는 검토된 server-owned asset을 기본으로 사용하며,
`PVE_PLACEMENT_V4_MODEL_PATH`는 같은 SHA의 검증 artifact 위치만 바꾸는 override다.
Heuristic을 선택하거나 PVP를 실행하면 V4 module과 model을 load하지 않는다. 실제
사용 policy는 match에 보존해 게임 페이지 진입 시 다시 전달하며, game-over log에는
마지막 사용 policy, fallback 횟수·사유와 model SHA를 남긴다.

위 흐름은 지원되는 기존 규칙의 V4 경로다. 현재 buffer20-v1은 모델 로드 전에
ruleset guard가 fallback을 선택한다. UI의 Experimental 선택과 실제 V4 추론을 구분한다.
기존 placement exporter/builder도 v3/40행을 거부한다. 과거 timing-only 생성기는 legacy20행 범위다. 최신 [공통 데이터 정제](../../scripts/ml/notebooks/human_common_data_cleaning.ipynb)는 별도 경로로 native20/40과 unknown 관측을 보존한다.

## Historical evidence

아래 파일은 현재 runtime의 의존성이 아니라, 현재 V4 representation·weighting과
production 보류 결론을 설명하는 근거다. 새 실험은 같은 질문을 다시 시작하지
않고 current/reusable 계약을 사용한다.

| 근거 | 입력 | 출력 | 현재 재사용 | 실제 경로 |
|---|---|---|---|---|
| 초기 Python LOGO | 13/26-game Human snapshot | baseline LOGO metric과 Python-native notebook 계약 | 역사적 baseline | [placement_pairwise_logo_experiment.ipynb](../../scripts/ml/notebooks/placement_pairwise_logo_experiment.ipynb), [archived Notebook 안내](../archive/ai-ml/experiments/placement-python-experiment-notebook.md) |
| Feature collision | 26-game snapshot | zero-difference/feature collision 원인 | 진단 근거 | [placement_feature_collision_analysis.ipynb](../../scripts/ml/notebooks/placement_feature_collision_analysis.ipynb), [archived 분석 문서](../archive/ai-ml/experiments/placement-feature-collision-analysis.md) |
| Cell equivalence | 26-game snapshot | occupied-cell physical class 계약과 canonical result | representation 근거 | [placement_cell_equivalence_logo_experiment.ipynb](../../scripts/ml/notebooks/placement_cell_equivalence_logo_experiment.ipynb), [placement-cell-equivalence-logo.md](experiments/placement-cell-equivalence-logo.md), [result JSON](experiments/results/placement-cell-equivalence-logo-result.json) |
| Pair-weight decomposition | 26-game snapshot | V0–V4 controlled decomposition과 V4 선택 근거 | weighting 근거 | [placement_pair_weight_decomposition_experiment.ipynb](../../scripts/ml/notebooks/placement_pair_weight_decomposition_experiment.ipynb), [placement-pair-weight-decomposition.md](experiments/placement-pair-weight-decomposition.md), [result JSON](experiments/results/placement-pair-weight-decomposition-result.json) |
| V0/V4 temporal holdout | time-ordered 75-game cohort | V4 adoption evidence for imitation | historical evaluation | [temporal notebook](../../scripts/ml/notebooks/placement_temporal_holdout_v0_v4_experiment.ipynb), [spec](../../ai-harness/ml-experiments/experiments/placement-temporal-holdout-v0-v4.md), [run record](../../ai-harness/runs/placement-temporal-holdout-v0-v4-analyze-result-2026-07-18.md) |
| 75-game development fit | cumulative 75-game dataset | development-only scaler/coefficient checkpoint | historical fit checkpoint | [development notebook](../../scripts/ml/notebooks/placement_v4_cumulative_75g_development_fit.ipynb), [spec](../../ai-harness/ml-experiments/experiments/placement-v4-cumulative-75g-development-fit.md), [run record](../../ai-harness/runs/placement-v4-cumulative-75g-development-fit-analyze-result-2026-07-18.md) |
| 75→50 frozen holdout | frozen 75-game checkpoint와 50-game later cohort | held-out imitation evidence | historical evaluation | [frozen notebook](../../scripts/ml/notebooks/placement_v4_frozen_75g_temporal_holdout_50g.ipynb), [spec](../../ai-harness/ml-experiments/experiments/placement-v4-frozen-75g-temporal-holdout-50g.md) |
| V4 gameplay evaluation | 30 deterministic 7-bag streams와 frozen 125-game artifact | survival screening, board diagnostics, keep-heuristic decision | closed evidence | [gameplay benchmark notebook](../../scripts/ml/notebooks/placement_v4_pve_gameplay_benchmark.ipynb), [benchmark spec](../../ai-harness/ml-experiments/experiments/placement-v4-pve-gameplay-benchmark.md), [run record](../../ai-harness/runs/placement-v4-pve-gameplay-benchmark-analyze-result-2026-07-20.md) |
| JS↔Python parity | dataset/parity bundle | feature, scaler, pair, weight, ranking equivalence | 역사적 hardening 경로이며 현재 `verify:ml` 회귀 검증에도 사용 | [export-placement-parity-bundle.js](../../scripts/export-placement-parity-bundle.js), [placement_pairwise_parity.py](../../scripts/ml/placement_pairwise_parity.py), [placement-pairwise-ranker.md](experiments/placement-pairwise-ranker.md), [verify-ml.sh](../../scripts/verify-ml.sh) |

## Local ignored evidence

이 경로들은 Git source가 아니라 실행 증거 또는 원본 데이터다. 링크가 가리키는
파일은 환경마다 없을 수 있으므로, 없으면 재생성·복구 권한을 먼저 확인한다.

| 역할 | 입력 | 출력 또는 보관물 | 재사용 | 실제 상대 경로 |
|---|---|---|---|---|
| Local game logs / production export | local gameplay 또는 DB export | JSONL source | 원본 읽기 전용, 실제 경로는 실행 때 확인 | `data/logs/`, `data/datasets/`의 raw export. 운영은 PostgreSQL single-sink |
| Immutable datasets | exporter input log | versioned train/validation/rejected/manifest snapshot | 승인된 snapshot만 읽기 | `data/datasets/` |
| Full experiment evidence | user-run report/notebook | ignored copied full reports와 timing evidence | analysis only | `data/ml-experiments/` |
| Candidate artifacts | frozen trainer output | model.json과 training report | reference/dev-only only | `data/models/` |
| Temporary execution output | notebook/runner commands | smoke/full report, executed notebook, comparison scratch files | durable source 아님 | `/private/tmp` |

`/private/tmp`는 repository-relative Markdown link가 될 수 없으므로 절대 경로를
텍스트로만 기록한다. 장기 분석에 필요한 full report는 `data/ml-experiments/`의
ignored copy와 SHA-256로 추적한다.

## 기존 V4 결정과 새 작업

- V4 125-game candidate artifact, reference inference safety, dev-only PVE integration은 완료됐다.
- 사용자 선택형 Experimental PVE demo는 완료됐으며 현재 40행 규칙에서는 명시적 heuristic fallback을 표시한다.
- V4 gameplay evaluation은 종료됐고, `imitation_only_not_gameplay_ready`다.
- Production 기본 정책은 `keep_heuristic_default`다.
- `canonicalArtifact=false`, `productionIntegration=false`를 유지한다.
- 새 Human 모방의 데이터/부분 모델 Full은 진행했고, 전체 계층형 정책의 연결·자체 실행·서비스 제공은 미검증이다. 최신 단계는 현재 AI 계획만 따른다.

다음 작업이 필요해지면 먼저 [ai-plan.md](strategy/ai-plan.md)의 현재 상태와 해당
experiment spec 또는 새 승인 문서를 갱신한다.
