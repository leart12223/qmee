// ================= MENUS v2: bold, clean "cult storybook" UI =================
// Flat solid shapes, thick smooth cream outlines, hard drop shadows, chunky rounded lettering (Lilita One + Nunito,
// SIL OFL), crimson/ink/bone/gold palette and a faint rune circle behind overlays (CC0, assets_v2/CREDITS.md).
// Inspired by the mood of cozy-dark cult games; all shapes are this game's own. Presentation only.
(function () {
  const root = document.documentElement; root.classList.add('cult');
  root.style.setProperty('--ui-rune', `url(${ART2_SRC.ui_rune_circle})`);
  const css = `
.cult { --bg: #150b0e; --panel: #2b1218; --panel2: #3a1820; --line: #f1e3c4; --text: #f6ead0; --mute: #c8ad94; --pri: #d8343f; --pri2: #ff7b6b; --gold: #f2c14e;
  --bone: #f6ead0; --ink: #0b0507; --wine: #4a1620; --wine2: #5e1d29; --red: #d8343f; --red2: #a3202c; --teal: #7fd6c2; }
.cult body { background-color: var(--bg); background-image: radial-gradient(800px 420px at 50% -6%, rgba(216,52,63,.22), transparent 65%), radial-gradient(circle at 1px 1px, rgba(246,234,208,.05) 1px, transparent 0); background-size: auto, 22px 22px; font-size: 16px; }
/* ---------- type ---------- */
.cult .h1 { font-family: var(--fg); font-weight: 400; font-size: 34px; line-height: 1.05; color: var(--bone); letter-spacing: .01em; text-shadow: 0 3px 0 var(--ink); }
.cult .h1.big { font-size: 44px; }
.cult .eyebrow { display: inline-flex; align-items: center; gap: 8px; font-family: var(--fd); font-weight: 400; font-size: 14px; letter-spacing: .14em; color: var(--gold); text-transform: uppercase; }
.cult .eyebrow::before { content: ""; width: 9px; height: 9px; background: var(--red); transform: rotate(45deg); box-shadow: 0 0 0 2px var(--ink); }
.cult .h3 { font-family: var(--fd); font-weight: 400; color: var(--gold); letter-spacing: .14em; font-size: 15px; }
.cult .h3::after { height: 3px; border-radius: 2px; background: linear-gradient(90deg, rgba(242,193,78,.6), transparent); }
.cult .quote { font-style: italic; font-weight: 600; font-size: 16.5px; color: var(--bone); border-left: 4px solid var(--red); border-radius: 2px; padding: 2px 0 2px 12px; }
.cult .muted { color: var(--mute); }
/* ---------- buttons: solid shapes, cream outline, hard shadow ---------- */
.cult .btn { font-family: var(--fd); font-weight: 400; font-size: 20px; letter-spacing: .06em; color: var(--bone); text-shadow: 0 2px 0 rgba(0,0,0,.45); min-height: 54px; border-radius: 16px; border: 3px solid var(--bone); background: var(--wine); box-shadow: 0 5px 0 var(--ink); }
.cult .btn-pri { background: var(--red); background-image: linear-gradient(180deg, rgba(255,255,255,.14), transparent 55%); }
.cult .btn-hot { background: #e2652f; background-image: linear-gradient(180deg, rgba(255,255,255,.14), transparent 55%); }
.cult .btn-ghost { background: rgba(11,5,7,.5); border-color: rgba(246,234,208,.55); box-shadow: 0 4px 0 rgba(0,0,0,.6); }
.cult .btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 7px 0 var(--ink); }
.cult .btn:active:not(:disabled) { transform: translateY(4px); box-shadow: 0 1px 0 var(--ink); }
.cult .btn-pri:hover:not(:disabled) { background-color: #e5444d; }
.cult .btn-sm { font-size: 15px; min-height: 40px; border-width: 2px; border-radius: 12px; box-shadow: 0 3px 0 var(--ink); }
/* ---------- panels ---------- */
.cult .card, .cult .act, .cult .region, .cult .statgrid > div, .cult .lvbox, .cult .track, .cult .gitem, .cult .trial, .cult .ware, .cult .charc, .cult .lorecard, .cult .branch, .cult .chestc, .cult .attr, .cult .pstep {
  background: var(--panel); border: 3px solid rgba(246,234,208,.85); border-radius: 18px; box-shadow: 0 5px 0 var(--ink); }
.cult .act { padding: 14px 44px 14px 18px; position: relative; }
.cult .act b { font-family: var(--fd); font-weight: 400; font-size: 22px; letter-spacing: .04em; color: var(--bone); text-shadow: 0 2px 0 var(--ink); }
.cult .act span { color: var(--mute); font-weight: 600; }
.cult .act::after { content: "›"; position: absolute; right: 16px; top: 50%; transform: translateY(-52%); font-family: var(--fd); font-size: 30px; color: var(--gold); }
.cult .act:disabled { opacity: .55; }
.cult .act:hover:not(:disabled), .cult .region:hover:not(:disabled) { border-color: var(--gold); transform: translateY(-2px); }
.cult .region { background: linear-gradient(120deg, var(--panel), color-mix(in srgb, var(--ac, #d8343f) 35%, var(--panel))); }
.cult .card h3 { font-family: var(--fd); font-weight: 400; font-size: 20px; color: var(--bone); }
.cult .statgrid div { padding: 10px 12px; } .cult .statgrid span { font-weight: 800; letter-spacing: .1em; text-transform: uppercase; font-size: 11.5px; color: var(--mute); }
.cult .statgrid b { font-family: var(--fd); font-weight: 400; font-size: 32px; color: var(--gold); text-shadow: 0 3px 0 var(--ink); }
.cult .list { gap: 6px; } .cult .list > div { background: var(--panel); border: 2px solid rgba(246,234,208,.35); border-radius: 12px; padding: 10px 14px; }
.cult .list > div span { font-weight: 800; } .cult .list > div b { font-family: var(--fd); font-weight: 400; letter-spacing: .05em; color: var(--mute); }
.cult .tag { font-weight: 800; background: var(--panel); border: 2px solid; border-radius: 10px; color: var(--bone); padding: 4px 10px; box-shadow: 0 3px 0 var(--ink); }
.cult .chip, .cult .tab { font-family: var(--fb); font-weight: 800; background: var(--panel); border: 2px solid rgba(246,234,208,.4); border-radius: 12px; color: var(--bone); box-shadow: 0 3px 0 var(--ink); }
.cult .chip.on, .cult .tab.on { background: var(--red); border-color: var(--bone); color: #fff; }
.cult .opt > label { font-family: var(--fd); font-weight: 400; color: var(--gold); letter-spacing: .12em; font-size: 14px; }
.cult .opt input { background: var(--ink); border: 3px solid rgba(246,234,208,.6); border-radius: 14px; font-weight: 700; }
.cult .toast { background: var(--bone); color: var(--ink); font-family: var(--fd); font-weight: 400; font-size: 15px; letter-spacing: .03em; border-radius: 14px; border: 3px solid var(--ink); box-shadow: 0 4px 0 var(--ink); }
.cult .lvbox { border-color: var(--gold); } .cult .lvh { font-family: var(--fd) !important; font-weight: 400 !important; } .cult .lvbar { background: var(--ink); border-radius: 6px; height: 10px; }
/* ---------- reward cards: bold framed cards with a rarity medallion ---------- */
.cult .cards { gap: 14px; margin: 14px 0; }
.cult .ucard { position: relative; padding: 16px 16px 16px 78px; min-height: 96px; justify-content: center; border-radius: 20px; border: 3px solid var(--bone); background: var(--panel); background-image: linear-gradient(100deg, color-mix(in srgb, var(--rr, #d8343f) 26%, transparent), transparent 55%); box-shadow: 0 6px 0 var(--ink); }
.cult .ucard::before { content: "✦"; position: absolute; left: 14px; top: 50%; width: 48px; height: 48px; margin-top: -24px; display: grid; place-items: center; border-radius: 50%; font-size: 22px; color: var(--ink);
  background: var(--rr, var(--red)); background-image: linear-gradient(180deg, rgba(255,255,255,.35), transparent 60%); border: 3px solid var(--bone); box-shadow: 0 3px 0 var(--ink); }
.cult .ucard small { color: var(--rr, var(--mute)); font-weight: 900; letter-spacing: .12em; font-size: 11.5px; }
.cult .ucard b { font-family: var(--fd); font-weight: 400; font-size: 23px; color: var(--bone); letter-spacing: .02em; text-shadow: 0 2px 0 var(--ink); line-height: 1.1; }
.cult .ucard span { color: #e7d6b8; font-size: 15px; font-weight: 600; }
.cult .ucard em { font-family: var(--fd); font-style: normal; color: var(--gold); }
.cult .ucard:hover:not(:disabled) { transform: translateY(-3px); box-shadow: 0 9px 0 var(--ink); border-color: var(--gold); }
.cult .ucard:active:not(:disabled) { transform: translateY(4px); box-shadow: 0 2px 0 var(--ink); }
.cult .ucard.r-u::before { content: "◆"; } .cult .ucard.r-r::before { content: "❖"; } .cult .ucard.r-e::before { content: "✸"; } .cult .ucard.r-l::before { content: "♛"; }
.cult .ucard.r-l { border-color: var(--gold); box-shadow: 0 6px 0 var(--ink), 0 0 22px rgba(242,193,78,.45); }
@keyframes cardDeal { from { opacity: 0; transform: translateY(26px) scale(.96); } to { opacity: 1; transform: none; } }
.cult .cards .ucard { animation: cardDeal .42s var(--ease) backwards; } .cult .cards .ucard:nth-child(2) { animation-delay: .07s; } .cult .cards .ucard:nth-child(3) { animation-delay: .14s; } .cult .cards .ucard:nth-child(4) { animation-delay: .21s; }
/* ---------- overlays (pause etc.): dark wine with a faint turning rune circle ---------- */
.cult #scr { background: rgba(14,6,9,.9); }
.cult #scr::before { content: ""; position: fixed; left: 50%; top: 34%; width: min(110vw, 600px); aspect-ratio: 1; transform: translate(-50%, -50%); pointer-events: none; z-index: 0; background: var(--red); -webkit-mask: var(--ui-rune) center / contain no-repeat; mask: var(--ui-rune) center / contain no-repeat; opacity: .55; animation: runeSpin 80s linear infinite; }
.cult #scr .scr-in { position: relative; z-index: 1; }
@keyframes runeSpin { to { transform: translate(-50%, -50%) rotate(360deg); } }
/* ---------- run end ---------- */
.cult .end { text-align: center; } .cult .end .statgrid { text-align: left; } .cult .end .h3 { justify-content: center; } .cult .end .h3::after { display: none; }
.cult .end .h1.big { font-size: 50px; } .cult .end-win .h1 { color: var(--gold); } .cult .end-lose .h1 { color: #ff8e86; }
/* ---------- hub, map, title ---------- */
.cult .hub-name { font-family: var(--fd); font-weight: 400; font-size: 26px; color: var(--bone); text-shadow: 0 2px 0 var(--ink); } .cult .hub-sub { font-weight: 800; }
.cult .hub-h { border-bottom: 3px solid var(--rc, var(--red)); }
.cult .mnode { font-weight: 800; border: 3px solid rgba(246,234,208,.35); border-radius: 50%; background: var(--panel); box-shadow: 0 3px 0 var(--ink); }
.cult .logo { font-family: var(--fd); font-weight: 400; text-transform: uppercase; letter-spacing: .02em; line-height: .88; background: none; color: var(--bone); -webkit-text-fill-color: var(--bone); animation: none; filter: drop-shadow(0 5px 0 var(--ink)) drop-shadow(0 0 24px rgba(216,52,63,.4)); }
.cult .logo span { font-family: var(--fd); -webkit-text-fill-color: var(--red); font-size: .42em; letter-spacing: .3em; }
@media (prefers-reduced-motion: reduce) { .cult #scr::before, .cult .cards .ucard { animation: none; } }
`;
  const st = document.createElement('style'); st.id = 'cultUi'; st.textContent = css; document.head.appendChild(st);
})();
