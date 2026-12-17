#!/bin/bash
# Remakes the PrompterDeck promo video from the app in this folder.
# Needs macOS (say, afconvert), ffmpeg, Python 3 with Pillow, and `npm install`.
# Takes about 5 minutes; work files go to marketing/video/build (not in git).
# Steps: voices, record, compose, finish. Give some to run only those:
#   scripts/promo-video/make.sh compose finish
set -euo pipefail
cd "$(dirname "$0")"
steps=("$@")
[ ${#steps[@]} -eq 0 ] && steps=(voices record compose finish)
for step in "${steps[@]}"; do
  echo "== $step"
  case "$step" in
    voices) python3 voices.py ;;
    record) node record.cjs ;;
    compose) node compose.cjs ;;
    finish) python3 finish.py ;;
    *) echo "Unknown step: $step"; exit 1 ;;
  esac
done
echo "PROMO_OK"
