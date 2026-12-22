#!/usr/bin/env bash
# From the samples to docs/audio. About ten minutes on two cores the first time;
# afterwards only what changed is rendered again.
#
#   SCORE_WORK=/some/scratch/dir PY=/path/to/venv/bin/python ./build.sh [--out DIR]
set -euo pipefail
cd "$(dirname "$0")"
export SCORE_WORK=${SCORE_WORK:-/tmp/score-work} PYTHONDONTWRITEBYTECODE=1
export NUMBA_CACHE_DIR=$SCORE_WORK/cache/numba NUMBA_NUM_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
PY=${PY:-python3}
mkdir -p "$SCORE_WORK/cache" "$SCORE_WORK/out"

both() { "$PY" "$@" 0/2 & local a=$!; "$PY" "$@" 1/2; wait $a; }   # two processes side by side

both render.py                 # every player call          -> $SCORE_WORK/calls
both mix.py stems              # stems, stage, fader rides  -> $SCORE_WORK/mix
"$PY" mix.py                   # hall, balance, master      -> $SCORE_WORK/out/score.wav
"$PY" ambience.py              # beds and one-shots         -> $SCORE_WORK/out/*.wav
"$PY" encode.py "$@"           # .m4a + .webm, verified     -> docs/audio (or --out DIR)
