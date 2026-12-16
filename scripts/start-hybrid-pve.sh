#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
model="$PWD/data/models/human-imitation-frozen-v1/model.json"
cnn="$PWD/data/models/human-placement-cnn-p4-v1/weights.f32"
if [[ "${NODE_ENV:-}" == production || "${GAME_EVENT_STORAGE:-jsonl}" != jsonl ]]; then
    echo "하이브리드 미리보기는 개발 서버의 JSONL 저장 모드에서만 실행할 수 있습니다." >&2
    exit 1
fi
if [[ ! -r "$model" ]]; then
    echo "동결 모델이 없습니다. docs/ai-ml/contracts/human-imitation-serving-artifact.md의 생성 절차를 확인하세요." >&2
    exit 1
fi

if [[ "${1:-}" == --cnn && ! -r "$cnn" ]]; then
    echo "P4 가중치가 없습니다. scripts/ml/notebooks/human_placement_cnn_node_export.ipynb의 설정과 내보내기 셀을 실행하세요." >&2
    exit 1
fi
if [[ -r "$cnn" ]]; then
    export PVE_HUMAN_IMITATION_CNN_PATH="$cnn"
fi
npm run build
scratch="$(mktemp -d)"
export PVE_HUMAN_IMITATION_LOCAL_MODEL_PATH="$model"
export GAME_EVENTS_LOG_PATH="$scratch/game-events.jsonl"
echo "실험용 경기 기록 $GAME_EVENTS_LOG_PATH"
exec node --max-old-space-size=192 dist/server/app.js
