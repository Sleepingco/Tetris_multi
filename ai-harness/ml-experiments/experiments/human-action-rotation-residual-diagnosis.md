# 회전 개선 A의 남은 실패30건 진단

## 상태·질문·권한

- ID `human-action-rotation-residual-diagnosis`, MODE `analyze-result`, 사용자 Full 검토 완료. 아래 구현 당시 권한/미실행 기록은 이력이며 실제 사용자 Full과 구분한다. 에이전트가 진단 전체를 다시 실행하지 않는다.
- 질문: A 회전 표현 개선 뒤 남은 wrong_lock26건·noop_budget4건에서 회전/좌우/행 차이, 도달성 상실, 거부된 입력 반복 중 어떤 현상이 관측되는가? 원인 하나를 자동 확정하거나 다음 모델을 미리 선택하지 않는다.
- [Notebook](../../../scripts/ml/notebooks/human_action_rotation_residual_diagnosis.ipynb) 하나에 재사용 정의·합성 검사·사용자 Full·pandas/Matplotlib 판독을 둔다. 새 Python/Node 파일·dependency·학습·guard·runtime/PVE·수집·Git mutation은 없다.

## 고정 입력과 재사용

- [회전 실험](human-action-rotation-awareness.md)의 사용자 Full report: `data/ml-experiments/human-action-rotation-awareness/run1/full-report.json`, SHA `356097d493d876ea6156e5a115cfbd27871f4bd1dab7ea3da542e3e12143c010`.
- A-only artifact SHA `2dd98a0583d91b1f4a82db218db964786f9a6dc0ce931655a87e16cd6afd548e`. Parent P/T와 A545는 모두 고정한다. Fit0·Human payload0·dataset 재생성0이다.
- 회전 Notebook 정의 SHA `575969ec19c3af6d1d4bc16ba3298409683062c53a9ff4185fd5c3708b910eca`, 기존 P3 정의/실행기·core를 사용한다. 기존 실패 분해의 read-only probe/checkpoint bridge와 physical-key 비교만 해시 고정 재사용한다. 원본 Notebook을 수정하지 않는다.
- 회전 Full에서 stream-macro 목표 도달률76.69→88.42%, Human Val NLL0.963375→0.837668을 관측했다. 기존 screening은 pass이나30개 stream 모두 결국 실패했다. 기존30개 실패 prefix의 확률 변화는 새30개 실패의 실제 구제율이 아니다.

## 실제 재현 범위

- 저장 report에는 각 턴의 마지막8개 입력만 있고 시작 checkpoint가 없다. 따라서 실패 직전 상태를 얻으려면 저장된30개 경로의595턴·2,861조작을 같은 모델/seed/clock으로 재현해야 한다. 새30×200 성능 비교나 이전 모델/planner 반복은 하지 않는다.
- 각 run을 저장 bytes와 비교하고 원래 첫 실패를 넘지 않는다. 새로 자세히 계측하는 것은 마지막30턴·229조작뿐이다. 전 성공 턴에서 probe를 호출하거나 새로운 counterfactual/50ms 비교를 추가하지 않는다.
- 계측은 proposal/실행 직전의 실제 core pose·즉시 Hard drop 예상 칸·시간 무시 도달성이다. 진단 전용이며 모델 입력·라벨로 쓰지 않는다. 모델 확률·T 간격·기존 episode 결과가 같은지 확인한다.
- Reachable은 미래 중력/대기를 무시한 경로다. True는 실제 성공 보장이 아니다. proposal→dispatch 손실과 dispatch→다음 proposal 손실을 구분하고 후자를 A 단일 원인으로 단정하지 않는다.

## 분류·지표

- Wrong lock의 배타적 분류: hold branch → piece → shape+column → shape → column → row → identical. 행/열/모양 차이는 겹칠 수 있으므로 별도 overlap 통계와 분모도 표시한다. Noop4건은 lock 차이를0으로 채우지 않고 null/no_lock로 둔다.
- Hard drop을 제안/실행할 때 목표와 예상 칸이 달랐는지, 실제 physical shape와 회전 시도 overlap이 모순되는지 본다. 전부 Hard drop 종료라고 가정하지 않는다.
- 모든 실패턴에서 거부된 입력 수·같은 거부 행동의 최장 연속·반대 방향 인접쌍·중복 dispatch pose를 집계한다. 이것은 관측된 패턴이지 GRU 필요성이나 사람 의도의 증명이 아니다.
- 처음부터 도달 불가능한 목표/도달성 손실/방향·위치 차이를 구분해 다음 가설 하나를 정할 근거로 사용한다. 자동 pass/adopt/새 학습은 없다. 예약 Human Test·일반화·제품 승격 증거가 아니다.

## 산출물·실행·검증

- 기본 Full=False.5절 사용자 Full `RUN_FULL=True`, 새 `REVISION`으로 ignored `data/ml-experiments/human-action-rotation-residual-diagnosis/<revision>/full-report.json`을 exclusive 저장한다.6절은 결과만 읽고 fit0이다. 기존 출력/symlink/alias를 거부하고 자동 삭제하지 않는다.
- Source allowlist: 신규 Notebook/이 명세, 회전 실험 명세의 완료 해석, `PLAN.md`, `change-log.md`, AI 계획과 AI/ML 진입점. 기존 source Notebook/model/report/dataset/runtime는 보존한다.
- 내부 assert: physical 차이의 분류·null 처리·반복 통계·처음부터 미도달/대기 손실 구분, probe가 core 상태를 바꾸지 않음, 작은 합성 실행의 계측 전후 bytes 동일·예산 경계·모델 입력 불변·출력 보호. 실제30건 재현은 구현 검증에 포함하지 않는다.
- 필수: syntax/nbformat·고유ID·빈 source output/count·Full 차단, `npm run verify:ml`, `bash scripts/verify.sh`, 문서 링크/공백·입력 SHA.
- Hard stop: 원래 run/분모/229 capture 불일치, source/model/core mutation, 비유한 확률, 새로운 seed/실패 이후 실행. 원본 산출물은 수정하지 않는다. Rollback은 신규2파일과 이번 현황/이력만 대상으로 한다.

### 구현 검증 — 2026-11-17

- 신규14cell syntax/nbformat·고유ID·빈 source output/count·기본 Full 차단 확인. Physical 분류/null·거부 반복·대기 손실/처음부터 미도달 구분·출력 alias/symlink 거부·probe가 checkpoint를 바꾸지 않음·소수 합성 core에서 계측 전후 run bytes 동일·고정 모델 불변을 통과했다. 표/전체 그래프/단일 사례 canvas도 메모리 합성 fixture로 검사했다.
- `npm run verify:ml`: Node35/Python220 pass. `bash scripts/verify.sh`:805 pass/기존1 skip/0 fail. 문서 링크/공백 검사 통과이며 실제30건 재현·학습·Human payload0이다. Full report는 아직 생성하지 않았다.
- 이전 사용자 Notebook은 설정/출력까지 보존했고 부모 report/A SHA는 기록값과 같다. 다음 gate는5절 사용자 Full 후 진단 해석이다. 이번 합성 통과를 실제30건 재현 성공이나 모델 개선 근거로 부르지 않는다.

### 사용자 Full 해석 — 2026-11-17

- Report SHA `b9a107fe75f6993edda5cb36b33b7844820d80c250b7b9d8cd75f5c94469c139`. Source/부모·모델/30 run digest·trace·시간·595턴/2,861조작·실패30턴/229조작·집계 계약을 확인했고 오류0·fit0·Human payload0이다. 원본 report를 수정하거나 재현을 반복하지 않았다.
- 배타적 실패는 column13/row13/no_lock4다. 잘못된 고정26건에서 shape 불일치0, 열 차이13/행 차이22는 중복 통계다.26건 모두 off-goal Hard drop이며19건은 제안 시 시간 무시 경로가 남아 있었다.
- 처음부터 불가능한7목표가 있었고 proposal→dispatch/dispatch→다음 proposal 도달성 손실은 각각0건이다. 이는 해당 실패에서 관측된 결과이며 T 전체의 무관함을 뜻하지 않는다.
- Noop4건은 같은 거부 행동8회 연속/반대 방향 인접쌍0이다.004는 마지막 projection이 목표와 같았지만 왼쪽 시도를 반복했다. 즉 너무 이른 Hard drop과 늦은 종료가 모두 관측됐다. 긴 기억 부족·GRU 필요성·데이터 부족의 단일 원인 증명은 아니다.
- 다음은 [좌우 입력 개선](human-action-horizontal-awareness.md) 한 변수 비교다. 실제 pose/입력 성공을 Human 학습 입력으로 추가하지 않고 P 후보/guard 변경을 함께 넣지 않는다.
