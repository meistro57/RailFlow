#!/usr/bin/env bash
# RailFlow quick start — serve the app locally. No build needed; this is a
# static web app. Serves the repo ROOT (index.html + js/ + vendor/), picks a
# free port if 8090 is taken, and prints the URL.
cd "$(dirname "$0")"
python3 serve.py "$@"
