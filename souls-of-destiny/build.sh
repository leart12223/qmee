#!/bin/bash
# Concatenates src/ into one self-contained index.html
set -e
cd "$(dirname "$0")"
JS="src/10_util.js src/20_data.js src/25_shop.js src/30_save.js src/40_draw.js src/45_scene.js src/50_audio.js src/60_engine.js src/70_run.js src/80_ui.js src/99_main.js"
{ echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  echo '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>'
  cat src/00_head.html; echo '<script>'; cat $JS; echo '</script></body></html>'; } > index.html
echo "built index.html"
