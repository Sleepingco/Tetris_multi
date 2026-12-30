#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[1/6] Checking Git diff..."
git diff --check

echo "[2/6] Linting..."
npm run lint

echo "[3/6] Type checking..."
npm run typecheck

echo "[4/6] Building application artifacts..."
npm run build

echo "[5/6] Verifying production artifacts..."
npm run test:artifact

echo "[6/6] Running tests..."
npm run test:compiled

echo "Verification passed."
