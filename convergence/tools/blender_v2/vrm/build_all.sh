#!/bin/bash
# Rebuild models_v2/vrm/*.vrm from the downloaded VIPE Heroes VRMs (see credits/characters.md).
# usage: build_all.sh <dir with downloaded vNNNN.vrm> <dir with node_modules for @gltf-transform + meshoptimizer>
set -e
SRC=$1; NM=$2; HERE=$(cd "$(dirname "$0")" && pwd); OUT=$HERE/../../../models_v2/vrm
mkdir -p "$OUT"; cp "$HERE/prep_vrm.mjs" "$NM/../prep_vrm.mjs"
while read id name drop; do
  [ -z "$id" ] && continue
  (cd "$NM/.." && node prep_vrm.mjs "$SRC/v$id.vrm" "/tmp/_s1_$id.glb" $drop 2>&1 | grep tris)
  python3 -I "$HERE/prep_vrm2.py" "$SRC/v$id.vrm" "/tmp/_s1_$id.glb" "$OUT/$name.vrm"
  rm -f "/tmp/_s1_$id.glb"
done <<'LIST'
2046 m_short
2422 m_spiky 0,0.8,0.28,1
2952 m_wild
732 m_swept
2668 f_braid
382 f_twin
2146 f_curly
1595 f_bob
LIST
