#!/bin/bash
# Concatenates src/ into one self-contained index.html
set -e
cd "$(dirname "$0")"
{ echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  echo '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style></head><body>'
  cat src/00_head.html; echo '<script>'
  cat src/10_util.js src/20_data.js src/30_world.js src/40_player.js src/50_season.js src/60_audio.js src/70_highlight.js src/80_match.js src/90_ui.js src/99_main.js
  echo '</script></body></html>'; } > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
