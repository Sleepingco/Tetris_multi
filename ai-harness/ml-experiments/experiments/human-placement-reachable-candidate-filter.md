# 고정 P/A545/T의 도달 가능 후보 제한 비교

## 사용자 Full 결과 확인 — 2026-11-17

- 저장 report SHA `4d1fa22d2dac424791f63773efe7aa0fc302338127332144616cff07b0e5dad0`의 source/모델/분모·집계 계약을 확인했다. Stream-macro89.7515%·705/735 goal, empty0·처음 미도달0·wrong_lock26/noop_budget4다. Seed7개 개선/23동일이며 후보36/35,415개 제외·선택7개 변경이었다.
- 학습/동작 보정 없이 목표 적격성을 바꾼 결과이며 Human 모방이나 승률 향상·제품 승격으로 해석하지 않는다. 다음 GRU 비교는 이 저장 A545+필터 baseline을 사용한다. 아래 implement-smoke/Full 대기는 당시 구현 기록이며 에이전트가 Full을 다시 실행한 것이 아니다.

## 상태·질문·권한

- ID `human-placement-reachable-candidate-filter`, MODE `implement-smoke`, active. 사용자 승인 범위는1순위 작업 구현이다. 기존 Full 직접 실행 계약에 따라 구현·합성 검증/회귀만 수행하고 실제30 stream은 사용자 Full로 남긴다.
- 질문: 같은 학습 P 점수를 쓰되 현재 core에서 시간 무시 도달 가능한 static 후보만 선택하면, 고정 A545/T의 자체 목표 도달과 실패 양상이 어떻게 달라지는가?
- 이번은 **학습 개선이 아닌 목표 적격성 계약 비교**다. 목표/보드/노출 분모가 달라지므로 성능 상승을 Human 모방·승률·가중치 개선이라고 해석하지 않는다. A556은 사용하지 않는다.

## 고정 입력·재사용·범위

- [회전 A545](human-action-rotation-awareness.md)의 정의 SHA `575969ec19c3af6d1d4bc16ba3298409683062c53a9ff4185fd5c3708b910eca`, report SHA `356097d493d876ea6156e5a115cfbd27871f4bd1dab7ea3da542e3e12143c010`, A artifact SHA `2dd98a0583d91b1f4a82db218db964786f9a6dc0ce931655a87e16cd6afd548e`를 고정한다. 기존 P/T model bundle SHA `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`다.
- P830/A545/T543·scaler·score/tie-break·A argmax·T sampling·logical clock/첫 대기0·실행 budget은 동일하다. Fit0·Human payload0·새 모델/dataset0이다.
- 기존 P3 core bridge/`generateReachablePlacements`/authoritative Hold를 그대로 재사용한다. 새 command는 subprocess의 clone에서 Hold 전/후 후보 key를 구하고 상태/clock 불변을 검사한다. 2개 분기의 key 집합과 기존 static 후보의 교집합만 허용한다.
- Filter 뒤에도 같은 P가 점수를 정하고 A/T가 조작한다. BFS plannedActions를 사용하거나 heuristic score/선택·Hard drop override·action mask를 추가하지 않는다. 실제 runtime/PVE·DB·추가 로그·dependency·Python/Node 실행 파일·Git mutation은 없다.

## 후보 선택 계약

1. 기존 canonical static 후보와 그 전체 P score를 한 번 계산한다.
2. 현 core pose에서 no-Hold, 허용된 Hold 적용 clone의 도달 가능 key를 구한다. 잠긴 Hold·spawn 실패 분기는 제외한다. 시간/미래 중력은 반영하지 않는다.
3. 원래 후보 순서/score를 보존한 채 eligible index만 남기고 argmax한다. 동점은 기존 canonical 순서를 유지한다. static에 없는 BFS 후보를 새로 넣지 않는다.
4. P의 원래 최고점과 제한 후 최고점/key·score·원래 순위·raw/eligible 수를 기록한다. 이는 후보 경로의 동일 현재 상태 안에서의 shadow 비교이지 과거 baseline과 같은 상태 비교가 아니다.
5. 후보가 비면 `no_reachable_candidates` 또는 기존 `no_candidates`로 그 stream을 종료한다. 강제 배치/다른 정책 fallback은 없다. 빈 선택 기회도 실패 분모에 포함한다.

도달성만 확인하는 기존 plan 호출은 유지하되, 경로를 A/T 실행에 넘기지 않는다. 새 BFS key 계산은 선택 시 최대2분기이며 선택된 goal의 plan 검사가 추가로 수행된다. Offline 계산 비용 증가가 실제 서비스 성능 검증을 뜻하지 않는다.

## 비교·평가·중단

- 사용자 Full은 같은30 seed×최대200 placements에서 filter 후보만1회 실행한다. baseline/planner 전체 재실행·학습은 없다. 원래 A54530 run을 저장 report에서 읽는다. 작은 합성 core에서 filter-off 경로가 원래 A545와 동일 bytes임을 확인한다.
- Primary는 stream별 `성공한 목표 / (선택 목표 + 빈 선택 중단)`의 평균이다. 빈 후보로0개 goal만 선택한 seed도0으로 포함한다. 기존 raw goal rate와 macro/micro·실제 분모를 함께 표시한다. 빈 선택이 없으면 기존 목표 도달률과 같다.
- Secondary: 처음 미도달 goal 수(새 선택은0이어야 함), wrong_lock/noop/timeout·선택 목표/placements·Hold·선택 변경/제거 수·safety/fallback, seed별 변화와 raw P 선택 대비 score/rank 변화를 본다. placement cap은 검열로 표시한다.
- 적격성 기술 조건은 모든 선택 goal의 plan 존재·score/key 보존·state/weight 불변·system/stale/fallback/assisted0이다. 실제 향상의 새 정량 gate를 결과 뒤 만들지 않으며 자동 pass/adopt/제품 승격은 없다. 기존 planner screening을 다른 목표 계약의 통과 기준으로 그대로 옮기지 않는다.
- Hard stop: source/model/core/hash 변경·unreachable 선택·유한성/순서/분모 불일치·원래 경로가 달라지는 filter-off 연결. 처음부터 미도달7건이 사라질지, 새 경로의 실패 수가 얼마인지는 사전에 확정하지 않는다.

## 산출물·설명·검증

- [Notebook](../../../scripts/ml/notebooks/human_placement_reachable_candidate_filter.ipynb) 하나에 왜/작은 예제/주요 로직/합성 검사/5절 사용자 Full/6절 읽기를 둔다. Full 기본False·새 revision 전용이다. ignored `data/ml-experiments/human-placement-reachable-candidate-filter/<revision>/full-report.json`만 생성한다. 모델 파일을 새로 만들지 않는다.
- Source allowlist: 신규 Notebook/명세, `PLAN.md`·`change-log.md`·AI 계획/구조·AI/ML 진입점. 기존 Notebook 설정/출력·모델/리포트·데이터/runtime는 보존한다. Rollback은 신규2파일과 이번 현황/이력만 대상으로 한다.
- 내부 assert: 높은 점수의 미도달 후보 제외·순서/tie/score 보존·빈 집합/0개 goal 분모, Hold empty/occupied/locked/spawn 실패, probe/state/clock 불변·선택 goal의 plan 일치·core key 집합과 독립 plan 대조·filter-off parity·P/A/T 불변·출력 보호·pandas/Matplotlib.
- 필수 syntax/nbformat·고유ID·빈 source output/count·기본 Full 차단, `npm run verify:ml`, `bash scripts/verify.sh`, 링크/공백·입력 SHA·변경 scope 검사. 합성 통과를 실제30 stream 결과나 학습 성공으로 부르지 않는다.

### 구현 검증 — 2026-11-17

- 신규14cell syntax/nbformat·고유ID·빈 output/count·Full 기본False 확인. 고득점 미도달 제외·score/tie 보존·빈 집합/첫 선택0개 goal의 실패 분모, core Hold empty/occupied/locked/spawn 실패·도달 key와 모든 static 후보의 독립 plan 일치·state/clock 불변·모델 불변·filter-off 원래 run bytes·소수 filter-on 반복 결정성·출력 보호를 통과했다. 비어 있는 결과도 pandas/Matplotlib canvas를 확인했다.
- 기존 run의 cap 마지막 고정이 실패한 경우 새 report의 종료 집계는 실제 실패를 우선하고 검열 표시를 끈다. 행동/상태 전이를 바꾸지 않는 metadata 보정이며 cap 성공/실패·원본 객체 비변경을 합성 검사했다. 과거 A545 baseline에는 cap 종료가 없고 원본 report는 수정하지 않았다.
- `npm run verify:ml`: Node35/Python220 pass. `bash scripts/verify.sh`:805 pass/기존1 skip/0 fail. 문서 링크/공백·변경 scope 확인, 부모 report/A/P/T bundle SHA 불변이다. 실제30 stream·학습·Human payload0이며 Full report는 생성하지 않았다. 다음은5절 사용자 Full과 결과 해석이다.
