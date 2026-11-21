# 사람 기록과 AI 실행 나란히 보기

- Experiment ID: `human-ai-playback-comparison`. MODE: `implement-smoke`. 질문: 새 시드에서 목표에 더 안정적으로 도달한 후보가 실제로 어떤 입력 순서·리듬·Hold·배치 위치를 보이는가?
- [Notebook](../../../scripts/ml/notebooks/human_ai_playback_comparison.ipynb) 하나로 이미 저장된 두 입력을 읽는다. 새 학습·추론·코어 실행, 원본 재정제·DB·제품/PVE 변경, 결과 파일 생성은 하지 않는다.

## 고정 입력과 비교

- Human: `data/datasets/human-mixed-training-ready-v1/run1`의 `validation.jsonl`. manifest SHA `8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b`, `validation.jsonl` SHA는 manifest와 대조한다. 40행 `primary40` Human 23게임·1,757구간만 사용하고, 예약 Test와 Train의 payload는 열지 않는다. Human 결과는 기록된 배치와 입력 시도이며 성공 또는 시작 보드를 복원하지 않는다.
- AI: [새 시드 Full](../../../data/ml-experiments/human-action-unseen-core-seeds/run1/full-report.json) SHA `49dfef6ec4d34416cf19c02b47e92c073d10cc6ecc272e7f1c5dbf563b8fa1ca`, 30개 시드 혼합 GRU 915구간·최종 후보 1,610구간. 실행 기록의 `trace.atMs`, `trace.ok`, `goalKey`, `lockedKey`를 그대로 해석한다. `sampledIntervalsMs`나 제안 횟수를 실제 전달 입력에 합치지 않는다.
- 표/그래프: 입력 종류 비율(기록 입력 수), 간격 분포·0ms(관측된 연속 입력 쌍), Hold 시도 구간 비율(전체 구간 수), 좌측 첫 점유 열 분포(고정 좌표가 있는 구간). 첫 입력은 상대시간 0으로만 표시하고 첫 대기 표본에는 넣지 않는다. 누락 간격을 0으로 대체하거나 시도를 가로질러 연결하지 않는다.
- 사례: Hold 시도 있음/없음에서 공통인 고정 조각의 첫 구간을 각각 나란히 보며 16입력 이내로 제한한다. 선택된 사례는 전체를 대표하지 않는다. 같은 보드·시드·상황의 비교가 아니고, 배치 위치는 게임 상태의 차이에도 영향을 받는다. 모방 점수·개인 식별·원인 귀속·실제 승률로 해석하지 않는다.

## 실행과 다음 결정

- 3절 합성 검사는 기본 실행된다. `tetris-ml` 커널에서 4절 `RUN_FULL=True`를 선택하면 저장 자료를 읽고 5절에서 표·그래프·타임라인을 볼 수 있다. 저장 복사본은 필요하지 않다. 동결한 입력이 없거나 checksum/구조가 다르면 중단한다.
- 읽고 나서 사용자가 가장 어색한 차이 하나를 고른다. 별다른 차이가 보이지 않으면 새 모델을 자동 학습하지 않는다. 과거 Human 게임의 프레임 복원이나 제품 체험은 별도 범위다.

## 준비 검증 (2026-11-20)

- Notebook 구조·고유 셀 ID·빈 출력·Full 기본 비활성·합성 0ms/누락 간격을 확인했다. 두 입력의 SHA·분할·대상 구간 수를 확인하고 제한 표본으로 그림 3개를 메모리에서 렌더링했다. 사용자 전체 비교 결론은 아직 내리지 않았다.
- `npm run verify:ml` Node 35/Python 220 통과, `bash scripts/verify.sh` 805 통과·1 skip·실패 0. 입력 불변 및 문서 링크·공백 검사 통과.
