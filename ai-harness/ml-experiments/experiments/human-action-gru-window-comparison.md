# 고정 P/T·도달성 조건의 A545 / GRU-8 / GRU-Full 비교

## 상태·질문·권한

- ID `human-action-gru-window-comparison`, MODE `implement-smoke`, active. 사용자 요청은 다음 실험 작성이다. 구현·합성 학습/연결 검사·회귀만 수행하고 실제 Human 학습2fit/60 stream은 사용자 Full로 남긴다. 새 Notebook 하나와 명세/환경·현황 문서만 변경하며 새 Python/Node 실행 파일·runtime/PVE·DB·수집·Git mutation은 없다.
- 질문: 같은 목표/context/누적 요약에서 순서 모델이 자체 조작에 유용한가, 그리고 최근8개 밖의 과거 행동/기록 간격이 추가로 유용한가? 두 비교를 한 실험에 묶되 MLP→GRU는 구조·용량/프레임워크·최적화 구현 묶음 비교이고, GRU-8→Full만 window 차이 비교임을 명시한다.
- 기존 A545+도달성 기준선은 model fit0으로 재사용한다. 사용자 [후보 제한 Full](human-placement-reachable-candidate-filter.md)은 stream-macro89.75%·705/735 goal·7 seed 개선/23동일이었다. 모방/승률 증명이 아닌 개발 실행 기준선이다.

## 고정 lineage·관측·데이터

- 후보 제한 source 정의 SHA `34527ecb9aa8823fa28a3180664567fa2ebe16cacf7e06beb1ec46a2ecaeb58b`, report SHA `4d1fa22d2dac424791f63773efe7aa0fc302338127332144616cff07b0e5dad0`를 검증한다. 고정 A545 SHA `2dd98a0583d91b1f4a82db218db964786f9a6dc0ce931655a87e16cd6afd548e`, P/T bundle `d1bd00f93ff1116225ef1246c35fb3cf1890fc47448406926b8c9c3fd646014f`는 바꾸지 않는다.
- 기존 L1/H0c loader의 동일40행 Train92게임6,510턴49,779action rows / Validation23게임1,378턴10,738rows·Human label·game split·eligibility를 유지한다. 예약 Test/AI label·새 raw 수집/정제는 미사용이다.
- 현재 판단에는 `attempts[:index]`만 제공한다. 정답 action/그 다음 interval·이후 endpoint/state·성공 여부는 sequence에 넣지 않는다. 학습 목표는 Human selectedPlacement인 oracle 조건이며 runtime 목표는 고정 P 선택이다. 원래 Human 행동열을 다른 P 목표의 정답으로 바꾸지 않는다.
- Context branch는 기존 A545 전체 입력/Train-only scaler를 재사용한다. 따라서 GRU-8도 누적 count·회전 시도 요약을 유지하며 순서를 전혀 모르는 baseline과의 비교가 아니다.
- Sequence 입력은9 token one-hot(PAD/BOS/7 actions)+`log1p(recordedIntervalMs)/log(1001)`+known mask의11차원이다. 빈 prefix만 BOS1개, 첫 interval 누락은0값+mask0이고 실제0ms는mask1이다. Padding은 packing으로 무시한다. Hold는 token으로 유지하고 성공/phase를 추정하거나 GRU 기억을 임의 초기화하지 않는다.
- GRU-8은 prefix 최근8개, Full은 현재 턴 전체 prefix다. Full은 과거 행동 순서와 과거 기록 간격 둘 다 더 본다. 두 조건 모두 다른 턴/게임/row의 hidden을 이어받지 않고0에서 해당 prefix를 읽는다. 오래된 context나 실제 current pose를 복원했다는 주장은 하지 않는다.

## 모델·학습 예산

- PyTorch2.15.0 표준 `nn.GRU(11,32, num_layers=1, batch_first=True, dropout=0)`의 마지막 hidden32와 scaled context545를 concat → Linear577→64 →ReLU→Linear64→7 logits. 두 GRU는41,767parameters로 동일하다. MLP A545는35,399parameters이며 같은 용량이 아니다.
- 두 GRU는 별도2fit, 각각 같은 seed1730·같은 초기 state SHA·같은 epoch별 row permutation·같은 frozen A545 scaler를 사용한다. `gru-8`은8, `gru-full`은full window다. 동일12epoch·batch128·각4,668updates/전체9,336updates, shuffle 행순서 seed를 고정한다. Full의 sequence token 수/길이·계산량은 더 클 수 있어 별도 기록한다.
- Adam lr0.001/betas0.9,0.999/eps1e-8·gradient norm clip1.0, batch weighted CE + `alpha/(2×batch weight합)×matrix weight 제곱합`(alpha0.0001)을 사용한다. 각 Human turn의 action weight 총합1을 유지하고 bias에는 L2를 넣지 않는다. sklearn과 torch optimizer/초기화·dtype가 다르므로 MLP 대비 수치 parity나 GRU 단독 원인 효과를 주장하지 않는다.
- PyTorch float32·CPU1-thread·deterministic algorithms, 새 GRU는12epoch 마지막 weight를 저장한다. Val은 loss/행동 지표만 계산하며 epoch/threshold 선택·early stopping·sweep은 없다. Train/Val 매epoch NLL을 표시하고 발산/비유한/예상 밖 warning은 중단한다. Full 모델 결정성2회 재학습은 하지 않는다.
- PyTorch만 새 직접 의존성으로 `environment-ml.yml`에 고정한다. 기존 NumPy/pandas/sklearn/SciPy 버전은 유지했다. DataLoader worker·GPU/AMP/compile·dropout·optimizer 재개 checkpoint는 추가하지 않는다. CPU는 이번 비교 조건이며 GPU 성능 검증이 아니다.

## 추론·실행·산출물

- 기존 core/controller·도달 후보 제한·P/T·A argmax·T의 원래536+action7 입력·clock/첫 대기0·step/noop/time budget은 동일하다. GRU도 실제 dispatch 이력만 받아 매 제안마다 해당 prefix를0-hidden에서 재평가한다. action mask/Hard drop/planner/heuristic 보정은 없다.
- 사용자 Full은 Human view를1회 복원 → baseline same-row 지표 확인 → GRU-8/Full 각각12epoch 학습·숫자 JSON 재로드 → 각30 seed×최대200 placements를 실행한다. 저장된 A545+filter baseline/planner를 다시 실행하지 않는다. 모델 변경 뒤 보드/목표·간격 조건은 달라지므로 동일 goal의 인과 비교가 아니다.
- ignored `data/ml-experiments/human-action-gru-window-comparison/<revision>/gru-8-model.json`, `gru-full-model.json`, `full-report.json`. PyTorch object/pickle 대신 whitelist state_dict key/shape·finite 숫자를 JSON으로 저장한다. 재로드 forward tolerance1e-6을 검사한다. 같은 model parameter/state contract와 P/T lineage·source SHA를 기록한다.
- 기본 Full=False. Notebook5절 사용자 Full·새 revision /6절 fit없는 읽기다. 기존 출력/symlink/alias를 거부하고 실패 폴더도 자동 삭제하지 않는다. Source output/count는 비우고 기존 사용자 Notebook·모델·리포트·데이터는 보존한다.

## 평가·해석·중단

- Primary는 기존 필터 실험과 같은 stream-macro selection-opportunity 성공률, micro와 선택/빈 중단 분모·paired seed 변화다. Wrong lock/noop/timeout·Hold·처음 미도달0·fallback/assisted/system/stale0도 확인한다. 30 seed와 cap200을 고정한다. 빈 후보 첫 중단도0%로 남긴다.
- Human Train/Val 턴균형/game-macro NLL·accuracy/macroF1·행동별PRF/confusion을 계산한다. 추가 정보/구조 개선이 실제 실행과 tradeoff인지 본다. 오프라인 지표만 좋아지면 채택하지 않는다. 단일 seed/반복 개발Validation이며 독립 Test/제품/완전 모방 증거가 아니다.
- 자동 pass/adopt·사후경계/epoch 변경은 없다. 정보가 같더라도 MLP/GRU 용량·optimizer 차이가 있고, GRU8/Full도 실제 token exposure/계산량은 다르다. GRU 실패를 데이터 부족/기억 불필요의 단일 원인으로 확정하지 않는다.
- Hard stop: lineage/분모/초기화/행순서 불일치·future action/time·game leakage·mask/packing 오류·비유한 loss/gradient/model·재로드 mismatch·입력 변형·미도달 목표 선택·무승인 Full/수집/runtime 범위 확대.

## 검증·허용 변경·공식 근거

- 신규 Notebook/이 명세, `environment-ml.yml`, PLAN/change-log·AI 계획/구조·AI/ML 진입점만 수정한다. `pytorch-patterns`의 shape/seed/eval/padding/forward 검증을 적용하되 별도 `.py`/추상화/서비스는 만들지 않는다.
- 내부 합성: future label/time 독립·BOS/0ms/missing·8/full 경계·padding/배치 순서 불변·동일 초기 weight/parameter count·같은 turn weight·2epoch fit/gradient finite·JSON roundtrip/잘못된 shape 거부·수치 확률·A545 adapter parity·T/P 불변·필터/빈 후보·출력 보호·pandas/Matplotlib. 실제 Human fit/60 stream은 미실행한다.
- 필수 `npm run verify:ml`, `bash scripts/verify.sh`, syntax/nbformat·고유ID·source output/count/Full 차단·링크/공백·scope/SHA. Rollback은 신규2파일과 이번 환경 명세/문서 변경만 되돌리며 기존 artifact/data는 지우지 않는다. 설치한 torch/신규 transitive package는 tetris-ml에만 추가됐으며 base는 건드리지 않는다.
- 공식 참고: [GRU](https://docs.pytorch.org/docs/2.15/generated/torch.nn.GRU.html), [가변 길이 packing](https://docs.pytorch.org/docs/2.15/generated/torch.nn.utils.rnn.pack_padded_sequence.html), [재현성의 조건과 한계](https://docs.pytorch.org/docs/2.15/notes/randomness.html), [PyTorch2.15.0 배포](https://pypi.org/project/torch/2.15.0/).

## Implement-smoke 확인 — 2026-11-17

- 신규14cell syntax/nbformat·고유ID·source output/count 비움·Full=False를 확인했다. 모든 기본 code cell과 합성8턴(GRU별2epoch)·core 작은 연결/빈 후보·고정 입력 및 artifact 불변 검사가 통과했다. Future label/time 독립·BOS/0ms·8/full·packing/배치 순서·JSON 재로드/오류 거부·A545 adapter·저장30run 집계/assisted 거부·출력 보호를 포함한다.
- pandas 표/4개 그래프는 별도 메모리 fixture로 rendering 경로만 검사했다. 합성 수치/복사된 run으로 실제 Full report를 만들거나 저장하지 않았고 Human 성능 증거로 쓰지 않는다. Agg backend의 비대화형 show 안내는 이 외부 canvas 점검에서만 발생했으며 fit warning은0이다.
- 최종 `npm run verify:ml`: Node35/Python220, `bash scripts/verify.sh`:805pass/기존1skip/0fail. 관련 문서 상대 링크366개·공백·source/checksum 확인. Socket.IO classic script 안내는 기존 build 안내다.
- 실제 Human loader/fit2회·60stream Full은 **미실행**이고 실험 output 디렉터리도 생성하지 않았다. 기존 모델/리포트·Notebook 설정/출력·dirty 파일은 보존했다. 다음은 사용자 Notebook5절 실행 후6절 결과 해석이며 자동 채택/다음 실험/commit은 없다. CPU 소요시간과 실제 성능은 미측정이다.
