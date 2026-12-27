#!/usr/bin/env bash
# art/bake.sh : downloads -> art/baked. Needs blender 4.2 and python3 with numpy, scipy, opencv and pillow on the path.
#   WORK=dir      where downloads and renders go (default: ~/artwork/bake), never in git
#   ONLY=hut|mountain   bake one picture     QUICK=1   small and grainy, a few minutes, to see that it works
set -euo pipefail
cd "$(dirname "$0")"; W=${WORK:-$HOME/artwork/bake}; T=${THREADS:-3}; mkdir -p "$W/hut" "$W/mtn" baked
OUT=baked; HW=2000; HS=110; MW=1000; MS=48; export STEPS=650
if [ -n "${QUICK:-}" ]; then OUT=$W/quick; mkdir -p "$OUT"; HW=800; HS=8; MW=300; MS=6; STEPS=200; fi
./get.sh "$W/dl"
export MH_DATA="$W/dl/mh/makehuman/data/"
B() { blender -b --factory-startup -t "$T" -P "$1" -- "${@:2}" > "$W/$(basename "$1").log" 2>&1 && grep -q '^rendered' "$W/$(basename "$1").log" || { echo "render failed, see $W/$(basename "$1").log"; exit 1; }; }
if [ "${ONLY:-hut}" = hut ]; then
  python3 hut_bodies.py "$W/hut"; B hut_render.py "$W/hut" "$W/hut/hut.png" $HW $HS; python3 hut_pack.py "$W/hut" "$W/hut/hut.png" "$OUT" 1800
fi
if [ "${ONLY:-mountain}" = mountain ]; then
  python3 mountain_prep.py "$W/dl/alti" "$W/mtn"; B mountain_render.py "$W/mtn" "$W/mtn/mountain.png" $MW $MS; python3 mountain_pack.py "$W/mtn" "$W/mtn/mountain.png" "$OUT"
fi
ls -l "$OUT"
