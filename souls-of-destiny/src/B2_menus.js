// ================= MENUS v3: elegant gothic storybook UI =================
// Glowing engraved serif type (Cinzel + Spectral, SIL OFL) on misty dark backdrops, original filigree ornaments drawn
// here as SVG, gold hairline frames, ornamental arrows on primary choices, and a faint rune circle behind overlays
// (CC0, assets_v2/CREDITS.md). Mood inspired by moody 2D action and HD-2D RPGs; every shape is this game's own.
(function () {
  const root = document.documentElement; root.classList.add('cult');
  root.style.setProperty('--ui-rune', `url(${ART2_SRC.ui_rune_circle})`);
  const svgUrl = s => `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}")`;
  // a symmetrical scroll-and-diamond divider (drawn here, original)
  const half = `<path d="M150 20 C 138 20 132 12 122 12 C 112 12 108 20 100 20 C 92 20 90 13 84 13 C 78 13 77 20 70 20 L 20 20" fill="none" stroke="#f4ead6" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M122 12 C 120 5 128 2 131 7 C 133 11 128 13 126 10" fill="none" stroke="#f4ead6" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M100 20 C 98 27 106 31 109 26 C 111 22 106 20 104 23" fill="none" stroke="#f4ead6" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M84 13 C 82 7 76 7 76 11" fill="none" stroke="#f4ead6" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="20" cy="20" r="2" fill="#f4ead6"/><circle cx="46" cy="20" r="1.3" fill="#f4ead6"/>`;
  const divider = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 40" width="320" height="40">${half}<g transform="translate(320 0) scale(-1 1)">${half}</g>
    <path d="M160 9 L 169 20 L 160 31 L 151 20 Z" fill="none" stroke="#f4ead6" stroke-width="1.6"/><path d="M160 15 L 164 20 L 160 25 L 156 20 Z" fill="#f4ead6"/></svg>`);
  // ornamental arrow used either side of a highlighted choice
  const arrow = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 24" width="40" height="24"><path d="M2 12 L 16 12 M 10 5 C 16 7 20 10 24 12 C 20 14 16 17 10 19 M 24 12 L 30 6 L 38 12 L 30 18 Z M 16 12 C 14 6 8 5 6 8" fill="none" stroke="#f4ead6" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
  // little corner flourish for framed panels
  const corner = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="M2 22 L 2 8 C 2 4 4 2 8 2 L 22 2 M 6 22 L 6 10 C 6 7 7 6 10 6 L 22 6" fill="none" stroke="#d9b46a" stroke-width="1.3"/><circle cx="10" cy="10" r="1.6" fill="#d9b46a"/></svg>`);
  root.style.setProperty('--orn-div', divider); root.style.setProperty('--orn-arrow', arrow); root.style.setProperty('--orn-corner', corner);
  const css = `
.cult { --bg: #07080c; --panel: rgba(16,18,26,.82); --panel2: rgba(24,26,36,.9); --line: rgba(217,180,106,.45); --text: #ece6da; --mute: #9d9a9f; --pri: #c9374a; --pri2: #ff8a8a; --gold: #d9b46a;
  --bone: #f4ead6; --ink: #030305; --teal: #5ec8c0; --glow: 0 0 18px rgba(244,234,214,.35); }
.cult body { background-color: var(--bg); background-image: radial-gradient(900px 520px at 50% 0%, rgba(150,170,200,.13), transparent 65%), radial-gradient(700px 420px at 50% 110%, rgba(40,90,100,.18), transparent 70%); font-size: 16.5px; }
/* ---------- type ---------- */
.cult .h1 { font-family: var(--fd); font-weight: 700; font-size: 30px; line-height: 1.12; color: var(--bone); letter-spacing: .04em; text-shadow: var(--glow), 0 2px 0 rgba(0,0,0,.6); }
.cult .h1::after { content: ""; display: block; width: 220px; max-width: 70%; height: 28px; margin: 6px 0 2px; background: var(--orn-div) left center / contain no-repeat; opacity: .8; }
.cult .h1.big { font-size: 40px; }
.cult .eyebrow { font-family: var(--fd); font-weight: 700; font-size: 12.5px; letter-spacing: .26em; color: var(--gold); text-transform: uppercase; }
.cult .h3 { font-family: var(--fd); font-weight: 700; color: var(--bone); letter-spacing: .2em; font-size: 13.5px; }
.cult .h3::after { height: 1px; background: linear-gradient(90deg, var(--gold), transparent); opacity: .7; }
.cult .quote { font-style: italic; font-size: 17px; color: #e4dccb; border-left: 0; padding: 2px 0; text-align: center; }
.cult .quote::before, .cult .quote::after { content: "—"; color: var(--gold); margin: 0 6px; font-style: normal; }
.cult .muted { color: var(--mute); }
/* ---------- buttons: engraved text, gold hairlines; primary gets ornamental arrows ---------- */
.cult .btn { position: relative; font-family: var(--fd); font-weight: 700; font-size: 18px; letter-spacing: .14em; color: var(--bone); min-height: 52px; border-radius: 2px; border: 1px solid var(--line); background: linear-gradient(180deg, rgba(30,32,44,.85), rgba(12,13,19,.9)); box-shadow: inset 0 0 0 3px rgba(0,0,0,.5), inset 0 0 0 4px rgba(217,180,106,.18); text-shadow: 0 0 10px rgba(244,234,214,.25); }
.cult .btn-pri { color: #fff; border-color: rgba(244,234,214,.75); background: radial-gradient(ellipse at 50% 120%, rgba(201,55,74,.55), transparent 70%), linear-gradient(180deg, rgba(48,20,28,.92), rgba(18,8,12,.95)); text-shadow: var(--glow); }
.cult .btn-pri::before, .cult .btn-pri::after { content: ""; position: absolute; top: 50%; width: 30px; height: 18px; margin-top: -9px; background: var(--orn-arrow) center / contain no-repeat; opacity: .9; transition: transform .25s var(--ease); }
.cult .btn-pri { padding: 0 46px; font-size: 17px; letter-spacing: .1em; }
.cult .btn-pri::before { left: 10px; } .cult .btn-pri::after { right: 10px; transform: scaleX(-1); }
.cult .btn-pri:hover:not(:disabled)::before { transform: translateX(4px); } .cult .btn-pri:hover:not(:disabled)::after { transform: scaleX(-1) translateX(4px); }
.cult .btn-hot { color: #fff; border-color: #e08a5a; background: radial-gradient(ellipse at 50% 120%, rgba(224,110,50,.55), transparent 70%), linear-gradient(180deg, rgba(48,24,16,.92), rgba(18,8,6,.95)); }
.cult .btn-ghost { background: transparent; border-color: transparent; box-shadow: none; color: #d7d0c2; }
.cult .btn-ghost:hover:not(:disabled) { color: #fff; text-shadow: var(--glow); }
.cult .btn:hover:not(:disabled) { border-color: var(--bone); }
.cult .btn:active:not(:disabled) { transform: scale(.98); }
.cult .btn-sm { font-size: 13px; min-height: 38px; letter-spacing: .1em; }
/* ---------- panels: misty glass, gold hairline, corner flourishes ---------- */
.cult .card, .cult .act, .cult .region, .cult .statgrid > div, .cult .lvbox, .cult .track, .cult .gitem, .cult .trial, .cult .ware, .cult .charc, .cult .lorecard, .cult .branch, .cult .chestc, .cult .attr, .cult .pstep {
  position: relative; background: var(--panel); border: 1px solid var(--line); border-radius: 3px; box-shadow: inset 0 0 0 3px rgba(0,0,0,.35), 0 8px 24px rgba(0,0,0,.35); }
.cult .card::before, .cult .act::before, .cult .statgrid > div::before { content: ""; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; background: var(--orn-corner) center / contain no-repeat; opacity: .85; pointer-events: none; }
.cult .card::after, .cult .act::after, .cult .statgrid > div::after { content: ""; position: absolute; right: 3px; bottom: 3px; width: 16px; height: 16px; background: var(--orn-corner) center / contain no-repeat; transform: rotate(180deg); opacity: .85; pointer-events: none; }
.cult .act { padding: 16px 20px; }
.cult .act b { font-family: var(--fd); font-weight: 700; font-size: 19px; letter-spacing: .1em; color: var(--bone); text-shadow: 0 0 12px rgba(244,234,214,.2); }
.cult .act span { color: var(--mute); font-size: 14.5px; }
.cult .act:hover:not(:disabled), .cult .region:hover:not(:disabled) { border-color: var(--bone); box-shadow: inset 0 0 0 3px rgba(0,0,0,.35), 0 0 20px rgba(244,234,214,.12); }
.cult .act:disabled { opacity: .5; }
.cult .region { background: linear-gradient(120deg, rgba(12,13,19,.9), color-mix(in srgb, var(--ac, #5ec8c0) 22%, rgba(16,18,26,.9))); }
.cult .card h3 { font-family: var(--fd); font-weight: 700; font-size: 17px; letter-spacing: .08em; color: var(--bone); }
.cult .statgrid div { padding: 12px 14px; } .cult .statgrid span { font-family: var(--fd); font-weight: 600; letter-spacing: .14em; text-transform: uppercase; font-size: 11px; color: var(--mute); }
.cult .statgrid b { font-family: var(--fd); font-weight: 800; font-size: 28px; color: var(--bone); text-shadow: var(--glow); }
.cult .list { gap: 0; border-top: 1px solid var(--line); } .cult .list > div { background: transparent; border-radius: 0; border-bottom: 1px solid rgba(217,180,106,.18); padding: 10px 4px; }
.cult .list > div span { font-family: var(--fd); font-weight: 600; letter-spacing: .04em; } .cult .list > div b { font-family: var(--fd); font-weight: 600; font-size: 12px; letter-spacing: .14em; color: var(--mute); text-transform: uppercase; }
.cult .tag { font-family: var(--fd); font-weight: 600; font-size: 12.5px; letter-spacing: .06em; background: rgba(12,13,19,.8); border: 1px solid; border-radius: 2px; color: var(--bone); padding: 4px 10px; }
.cult .chip, .cult .tab { font-family: var(--fd); font-weight: 600; letter-spacing: .06em; background: rgba(12,13,19,.7); border: 1px solid rgba(217,180,106,.3); border-radius: 2px; color: #cfc8ba; }
.cult .chip.on, .cult .tab.on { background: rgba(217,180,106,.16); border-color: var(--bone); color: #fff; text-shadow: var(--glow); }
.cult .opt > label { font-family: var(--fd); font-weight: 700; color: var(--gold); letter-spacing: .2em; font-size: 12px; }
.cult .opt input { background: rgba(5,6,9,.85); border: 1px solid var(--line); border-radius: 2px; font-family: var(--fb); }
.cult .toast { background: rgba(10,11,16,.94); color: var(--bone); font-family: var(--fd); font-weight: 600; font-size: 14px; letter-spacing: .06em; border-radius: 2px; border: 1px solid var(--gold); box-shadow: 0 0 22px rgba(0,0,0,.6), var(--glow); }
.cult .lvbox { border-color: var(--gold); } .cult .lvh { font-family: var(--fd) !important; } .cult .lvbar { background: #000; border: 1px solid var(--line); height: 8px; border-radius: 0; }
/* ---------- reward cards: gold-framed boons with a glowing rarity sigil ---------- */
.cult .cards { gap: 12px; margin: 14px 0; }
.cult .ucard { position: relative; padding: 16px 16px 16px 82px; min-height: 96px; justify-content: center; border-radius: 3px; border: 1px solid color-mix(in srgb, var(--rr, #d9b46a) 70%, #000); background: linear-gradient(90deg, color-mix(in srgb, var(--rr, #d9b46a) 16%, rgba(12,13,19,.95)), rgba(12,13,19,.92) 60%); box-shadow: inset 0 0 0 3px rgba(0,0,0,.5), inset 0 0 0 4px color-mix(in srgb, var(--rr, #d9b46a) 25%, transparent), 0 10px 26px rgba(0,0,0,.45); }
.cult .ucard::before { content: "✦"; position: absolute; left: 16px; top: 50%; width: 50px; height: 50px; margin-top: -25px; display: grid; place-items: center; font-size: 22px; color: #fff; text-shadow: 0 0 10px var(--rr, #fff);
  transform: rotate(45deg); border: 1.5px solid var(--rr, var(--gold)); background: radial-gradient(circle, color-mix(in srgb, var(--rr, #d9b46a) 45%, transparent), rgba(5,6,9,.9) 70%); box-shadow: 0 0 16px color-mix(in srgb, var(--rr, #d9b46a) 50%, transparent), inset 0 0 0 3px rgba(0,0,0,.6); }
.cult .ucard small { font-family: var(--fd); color: var(--rr, var(--mute)); font-weight: 700; letter-spacing: .18em; font-size: 11px; }
.cult .ucard b { font-family: var(--fd); font-weight: 700; font-size: 21px; color: var(--bone); letter-spacing: .05em; text-shadow: 0 0 12px rgba(244,234,214,.25); line-height: 1.15; }
.cult .ucard span { color: #d2cabb; font-size: 15.5px; }
.cult .ucard em { font-family: var(--fd); font-style: normal; color: var(--gold); }
.cult .ucard:hover:not(:disabled) { border-color: var(--rr, var(--bone)); box-shadow: inset 0 0 0 3px rgba(0,0,0,.5), inset 0 0 0 4px color-mix(in srgb, var(--rr, #d9b46a) 45%, transparent), 0 0 26px color-mix(in srgb, var(--rr, #d9b46a) 30%, transparent); transform: translateX(3px); }
.cult .ucard.r-c { --rr: #cfc8ba !important; }
.cult .ucard.r-u::before { content: "◆"; } .cult .ucard.r-r::before { content: "❖"; } .cult .ucard.r-e::before { content: "✸"; } .cult .ucard.r-l::before { content: "♛"; }
.cult .ucard::before { line-height: 1; } .cult .ucard::before { font-feature-settings: normal; }
.cult .ucard > * { position: relative; }
@keyframes cardDeal { from { opacity: 0; transform: translateX(-18px); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
.cult .cards .ucard { animation: cardDeal .5s var(--ease) backwards; } .cult .cards .ucard:nth-child(2) { animation-delay: .08s; } .cult .cards .ucard:nth-child(3) { animation-delay: .16s; } .cult .cards .ucard:nth-child(4) { animation-delay: .24s; }
/* ---------- overlays: misty dark with a faint turning rune circle ---------- */
.cult #scr { background: radial-gradient(ellipse at 50% 30%, rgba(40,46,60,.55), rgba(3,3,5,.94) 70%); }
.cult #scr::before { content: ""; position: fixed; left: 50%; top: 32%; width: min(110vw, 600px); aspect-ratio: 1; transform: translate(-50%, -50%); pointer-events: none; z-index: 0; background: #b9d8e0; -webkit-mask: var(--ui-rune) center / contain no-repeat; mask: var(--ui-rune) center / contain no-repeat; opacity: .28; animation: runeSpin 90s linear infinite; }
.cult #scr .scr-in { position: relative; z-index: 1; }
@keyframes runeSpin { to { transform: translate(-50%, -50%) rotate(360deg); } }
/* ---------- run end ---------- */
.cult .end { text-align: center; } .cult .end .statgrid { text-align: left; } .cult .end .h3 { justify-content: center; } .cult .end .h3::after { display: none; }
.cult .end .h1::after { margin: 8px auto 2px; background-position: center; }
.cult .end .h1.big { font-size: 42px; } .cult .end-win .h1 { color: #fff3d6; text-shadow: 0 0 26px rgba(217,180,106,.6); } .cult .end-lose .h1 { color: #f2c6c6; text-shadow: 0 0 26px rgba(201,55,74,.5); }
/* ---------- hub, map, title ---------- */
.cult .hub-name { font-family: var(--fd); font-weight: 700; font-size: 22px; letter-spacing: .06em; color: var(--bone); text-shadow: var(--glow); } .cult .hub-sub { font-family: var(--fd); letter-spacing: .1em; }
.cult .hub-h { border-bottom: 1px solid var(--line); }
.cult .mnode { font-family: var(--fd); border: 1px solid rgba(217,180,106,.35); border-radius: 50%; background: rgba(12,13,19,.85); }
.cult .logo { font-family: var(--fd); font-weight: 600; text-transform: uppercase; letter-spacing: .06em; line-height: 1; background: none; color: #fff; -webkit-text-fill-color: #fff; animation: none; text-shadow: 0 0 22px rgba(244,234,214,.75), 0 0 60px rgba(180,210,230,.35); filter: none; }
.cult .logo span { font-weight: 600; -webkit-text-fill-color: var(--gold); font-size: .38em; letter-spacing: .4em; text-shadow: 0 0 14px rgba(217,180,106,.6); }
.cult .logo::before, .cult .logo::after { content: ""; display: block; width: min(320px, 80vw); height: 34px; background: var(--orn-div) center / contain no-repeat; filter: drop-shadow(0 0 6px rgba(244,234,214,.6)); }
.cult .logo::before { margin-bottom: 8px; } .cult .logo::after { margin-top: 10px; transform: scaleY(-1); }
.cult .title .btn { background: transparent; border-color: transparent; box-shadow: none; font-size: 19px; }
.cult .title .btn-pri { background: transparent; border-color: transparent; }
.cult .title .btn:hover:not(:disabled) { text-shadow: var(--glow); }
/* ---------- battle buttons: gold-framed rounded squares ---------- */
.cult .cb { border-radius: 16px; border: 2px solid rgba(217,180,106,.6); background: radial-gradient(circle at 50% 40%, rgba(40,44,60,.75), rgba(6,7,10,.85)); box-shadow: inset 0 0 0 3px rgba(0,0,0,.6), inset 0 0 0 4px rgba(217,180,106,.25), 0 4px 12px rgba(0,0,0,.5); font-family: var(--fd); font-weight: 700; letter-spacing: .06em; text-shadow: 0 1px 0 #000; overflow: hidden; }
.cult .cb-atk { border-color: #e06a78; background: radial-gradient(circle at 50% 40%, rgba(160,30,50,.6), rgba(10,4,6,.85)); }
.cult .cb-sp { border-color: var(--teal); } .cult .cb-ult { border-color: var(--gold); }
.cult .cb i { background: rgba(0,0,0,.6); }
@media (prefers-reduced-motion: reduce) { .cult #scr::before, .cult .cards .ucard { animation: none; } }
`;
  const st = document.createElement('style'); st.id = 'cultUi'; st.textContent = css; document.head.appendChild(st);
})();
