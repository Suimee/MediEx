#!/usr/bin/env bash
# macOS / Linux: run with   bash START.sh
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
source .venv/bin/activate
python -m pip install -q -r requirements.txt
python run.py
