#!/usr/bin/env bash
# filename: run.sh — RailFlow quick start.
# With Go installed: builds and runs the shop server (shared bids + library, embedded app).
# Without Go: serves the static app from the repo root with serve.py (bids save in the browser).
# Both pick the next free port if 8090 is taken and print the URL.
set -e
cd "$(dirname "$0")"
if command -v go >/dev/null 2>&1 && [ "${RAILFLOW_STATIC:-0}" != "1" ]; then
  go build -o railflow . && exec ./railflow "$@"
else
  exec python3 serve.py "$@"
fi
