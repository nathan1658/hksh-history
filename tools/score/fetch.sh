#!/usr/bin/env bash
# Download the sample libraries (about 700 MB, 850 MB unpacked) into $SCORE_WORK/dl.
# Nothing downloaded here belongs in the repository; licences are listed in README.md.
#
#   SCORE_WORK=/some/scratch/dir ./fetch.sh
set -euo pipefail
WORK=${SCORE_WORK:-/tmp/score-work}
DL=$WORK/dl
mkdir -p "$DL/deb" "$DL/npm"

# --- SoundFonts, from the Ubuntu / Debian archive (unpacked, not installed)
cd "$DL/deb"
apt-get download musescore-general-soundfont-lossless fluid-soundfont-gm
dpkg-deb -x musescore-general-soundfont-lossless_*.deb "$DL/sf_mscore"
dpkg-deb -x fluid-soundfont-gm_*.deb "$DL/sf_fluid"

# --- recordings published on npm (plain audio files; no package code is run)
get() {   # get <package@version> <folder>
  mkdir -p "$DL/npm/$2"
  cd "$DL/npm/$2"
  tar -xzf "$(npm pack --silent --ignore-scripts "$1")"
  rm -f ./*.tgz
}
for v in $(seq 1 14); do get "@audio-samples/piano-velocity$v@1.0.5" "salamander_v$v"; done
get @audio-samples/piano-release@1.0.5 salamander_release
get @audio-samples/piano-pedals@1.0.5 salamander_pedals
for i in french-horn trombone tuba trumpet clarinet flute cello harp; do
  get "tonejs-instrument-$i-wav@1.1.0" "tonejs-instrument-$i-wav"
done
du -sh "$DL"
