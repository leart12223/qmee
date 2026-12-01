#!/bin/bash
set -e
cd "$(dirname "$0")"
JS="src/10_util.js src/20_data.js src/22_regions.js src/25_shop.js src/30_save.js src/40_draw.js src/45_scene.js src/46_themes.js src/47_creatures.js src/48_hubs.js src/50_audio.js src/52_music.js src/60_engine.js src/62_bosses.js src/70_run.js src/80_ui.js src/82_awaken.js src/84_content.js src/86_extras.js src/88_balance.js src/90_progress.js src/92_lore.js src/94_hybrid.js src/96_backup.js src/97_polish.js src/98_desktop.js src/A0_styles.js src/A1_combo.js src/A2_builds.js src/A3_story.js src/A4_world.js src/A5_title.js src/A6_art.js src/A7_dev.js src/B0_assets.js src/B1_inkart.js src/B2_menus.js src/B3_combat.js src/B4_release.js src/B5_onboard.js src/99_main.js"
{ cat src/00_head.html; echo '<script>'; cat $JS; echo '</script>'; } > souls-of-destiny.html
{ echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">';
  echo '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>';
  cat souls-of-destiny.html; echo '</body></html>'; } > standalone.html
wc -c souls-of-destiny.html
