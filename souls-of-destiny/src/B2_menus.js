// ================= MENUS v2: hand-inked cult-grimoire UI =================
// A look built from scratch for this game (inspired by the hand-drawn, crimson-and-bone mood of cult games, not copied):
// wobbly inked shapes from an SVG roughness filter, Grenze / Grenze Gotisch / Alegreya Sans type (SIL OFL),
// parchment Echo cards with a wax-seal rarity, a spinning rune circle behind overlays, and ribbon banners.
// CC0 textures from OpenGameArt live in assets_v2/ (see CREDITS.md). Purely presentational: no menu logic changes.
(function () {
  const root = document.documentElement; root.classList.add('cult');
  root.style.setProperty('--ui-parch', `url(${ART2_SRC.ui_parchment})`);
  root.style.setProperty('--ui-rune', `url(${ART2_SRC.ui_rune_circle})`);
  root.style.setProperty('--ui-splat', `url(${ART2_SRC.ui_ink_splat})`);
  // hand-drawn edges: shapes are drawn on a ::before layer that goes through this filter, so text stays crisp
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
  svg.innerHTML = `<defs>
    <filter id="rough" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="rough2" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="21" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>
  </defs>`;
  const add = () => document.body.appendChild(svg); document.body ? add() : addEventListener('DOMContentLoaded', add);
  // paper grain for the page background
  const grain = `url("data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.9  0 0 0 0 0.8  0 0 0 0 0.7  0 0 0 0.09 0"/></filter><rect width="160" height="160" filter="url(#g)"/></svg>')}")`;
  root.style.setProperty('--ui-grain', grain);
  const css = `
.cult { --bg: #120a0d; --panel: #1d1014; --panel2: #2a1519; --line: #5a2e2e; --text: #f1e6cc; --mute: #b9a48a; --pri: #c4223b; --pri2: #ff6a6a; --gold: #e2b24f;
  --bone: #efe3c6; --ink: #0d0709; --blood: #8e1b2b; --blood2: #b3263a; --moss: #8fbf7a; --seal: #a3172c; }
.cult body { background-color: var(--bg); background-image: radial-gradient(900px 520px at 50% -8%, rgba(150,30,45,.35), transparent 62%), radial-gradient(700px 500px at 50% 115%, rgba(60,10,30,.55), transparent 70%), var(--ui-grain); font-size: 16px; letter-spacing: .005em; }
/* type */
.cult .h1 { font-family: var(--fg); font-weight: 800; font-size: 34px; line-height: 1.02; letter-spacing: .01em; color: var(--bone); text-shadow: 0 3px 0 var(--ink), 0 0 26px rgba(196,34,59,.35); }
.cult .h1.big { font-size: 46px; }
.cult .eyebrow { display: inline-block; position: relative; font-family: var(--fd); font-weight: 800; font-size: 13px; letter-spacing: .22em; color: var(--bone); padding: 5px 18px 5px 14px; margin: 2px 0 4px; isolation: isolate; }
.cult .eyebrow::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--blood); clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 50%, 100% 100%, 0 100%, 6px 50%); filter: url(#rough); }
.cult .h3 { font-family: var(--fd); font-weight: 700; color: var(--gold); letter-spacing: .2em; font-size: 14px; }
.cult .h3::after { height: 2px; background: linear-gradient(90deg, var(--gold), transparent); opacity: .5; }
.cult .h3::before { content: "✦"; color: var(--blood2); letter-spacing: 0; }
.cult .quote { font-family: var(--fb); font-style: italic; font-size: 17px; color: var(--bone); border-left: 0; padding: 4px 0 4px 26px; position: relative; }
.cult .quote::before { content: "❝"; position: absolute; left: 0; top: -6px; font-size: 30px; color: var(--blood2); font-style: normal; }
.cult .muted { color: var(--mute); }
/* buttons: inked slabs with a wobble */
.cult .btn { position: relative; isolation: isolate; border: 0; background: transparent; font-family: var(--fd); font-weight: 800; font-size: 19px; letter-spacing: .08em; color: var(--bone); text-shadow: 0 2px 0 var(--ink); min-height: 52px; border-radius: 0; }
.cult .btn::before { content: ""; position: absolute; inset: 3px 2px; z-index: -1; background: #2a1418; border: 3px solid var(--bone); border-radius: 6px 14px 8px 12px; filter: url(#rough); box-shadow: 0 5px 0 var(--ink); transition: transform .18s var(--ease), background .2s; }
.cult .btn-pri::before { background: linear-gradient(180deg, var(--blood2), var(--blood)); border-color: var(--bone); }
.cult .btn-hot::before { background: linear-gradient(180deg, #d2572a, var(--blood)); }
.cult .btn-ghost::before { background: rgba(13,7,9,.55); border: 2px dashed rgba(239,227,198,.55); box-shadow: none; }
.cult .btn-pri::after { content: ""; position: absolute; left: -10px; top: 50%; width: 46px; height: 46px; transform: translateY(-50%) rotate(20deg); z-index: -2; background: var(--blood2); -webkit-mask: var(--ui-splat) center / contain no-repeat; mask: var(--ui-splat) center / contain no-repeat; opacity: .8; }
.cult .btn:hover:not(:disabled)::before { transform: rotate(-1deg) scale(1.02); }
.cult .btn:active:not(:disabled) { transform: translateY(3px); } .cult .btn:active:not(:disabled)::before { box-shadow: 0 2px 0 var(--ink); }
.cult .btn-sm { font-size: 15px; min-height: 40px; }
.cult .wide:nth-of-type(2n)::before { border-radius: 14px 6px 12px 8px; }
/* panels: ink-black slabs with bone edges and corner sigils */
.cult .card, .cult .act, .cult .region, .cult .statgrid > div, .cult .lvbox, .cult .list > div, .cult .track, .cult .gitem, .cult .trial, .cult .ware, .cult .charc, .cult .lorecard, .cult .branch, .cult .chestc, .cult .attr, .cult .pstep { position: relative; isolation: isolate; background: transparent; border: 0; box-shadow: none; }
.cult .card::before, .cult .act::before, .cult .region::before, .cult .statgrid > div::before, .cult .lvbox::before, .cult .list > div::before, .cult .track::before, .cult .gitem::before, .cult .trial::before, .cult .ware::before, .cult .charc::before, .cult .lorecard::before, .cult .branch::before, .cult .chestc::before, .cult .attr::before, .cult .pstep::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: linear-gradient(180deg, rgba(42,20,24,.94), rgba(20,10,13,.96)); border: 2px solid rgba(239,227,198,.32); border-radius: 10px 4px 12px 6px; filter: url(#rough2); box-shadow: 0 4px 0 rgba(0,0,0,.45); }
.cult .act::after, .cult .card::after { content: "✠"; position: absolute; right: 10px; top: 6px; font-size: 13px; color: rgba(226,178,79,.55); pointer-events: none; }
.cult .act b { font-family: var(--fd); font-weight: 800; font-size: 21px; letter-spacing: .06em; color: var(--bone); text-shadow: 0 2px 0 var(--ink); }
.cult .act span, .cult .card p { color: #cdb99c; }
.cult .act:hover:not(:disabled)::before, .cult .region:hover:not(:disabled)::before { border-color: var(--gold); }
.cult .region::before { background: linear-gradient(120deg, rgba(20,10,13,.96), color-mix(in srgb, var(--ac, #8e1b2b) 30%, #1d1014)); }
.cult .statgrid span { font-family: var(--fd); font-weight: 600; letter-spacing: .12em; text-transform: uppercase; font-size: 12px; color: var(--mute); }
.cult .statgrid b { font-family: var(--fd); font-weight: 800; font-size: 30px; color: var(--bone); text-shadow: 0 2px 0 var(--ink); }
.cult .list > div span, .cult .list > div b { font-family: var(--fd); font-weight: 600; letter-spacing: .03em; } .cult .list > div { padding: 9px 12px; }
.cult .tag { font-family: var(--fd); font-weight: 600; background: rgba(13,7,9,.6); border-width: 2px; border-radius: 3px 8px 4px 9px; color: var(--bone); padding: 3px 9px; }
.cult .chip, .cult .tab { font-family: var(--fd); font-weight: 700; letter-spacing: .05em; background: rgba(13,7,9,.6); border: 2px solid rgba(239,227,198,.25); border-radius: 4px 10px 6px 9px; color: var(--bone); }
.cult .chip.on, .cult .tab.on { background: var(--blood); border-color: var(--bone); color: var(--bone); box-shadow: 0 3px 0 var(--ink); }
.cult .opt > label { font-family: var(--fd); font-weight: 700; color: var(--gold); letter-spacing: .16em; }
.cult .opt input { background: rgba(13,7,9,.7); border: 2px solid rgba(239,227,198,.3); border-radius: 4px 10px 6px 10px; font-family: var(--fb); }
.cult .toast { background: var(--bone); color: var(--ink); font-family: var(--fd); font-weight: 700; letter-spacing: .03em; border-radius: 3px 10px 5px 9px; box-shadow: 0 4px 0 var(--ink), 0 0 0 2px var(--blood) inset; }
.cult .lvh { font-family: var(--fd) !important; } .cult .lvbar { background: rgba(0,0,0,.5); border: 1px solid rgba(239,227,198,.25); }
/* ------- reward cards: torn parchment with a wax seal ------- */
.cult .cards { gap: 14px; margin: 14px 4px; }
.cult .ucard { position: relative; isolation: isolate; border: 0; background: var(--ui-parch) center / 100% 100% no-repeat; padding: 18px 54px 18px 20px; min-height: 92px; color: #2a1410; box-shadow: none; filter: drop-shadow(0 6px 0 rgba(0,0,0,.55)) drop-shadow(0 0 18px rgba(0,0,0,.4)); transform: rotate(var(--tilt, 0deg)); }
.cult .ucard:nth-child(1) { --tilt: -1.2deg; } .cult .ucard:nth-child(2) { --tilt: .9deg; } .cult .ucard:nth-child(3) { --tilt: -.5deg; } .cult .ucard:nth-child(4) { --tilt: 1.3deg; }
.cult .ucard small { color: #6a2a1e; font-weight: 700; letter-spacing: .16em; font-size: 12px; }
.cult .ucard b { font-family: var(--fg); font-weight: 800; font-size: 24px; color: #1e0c0a; letter-spacing: .01em; line-height: 1.05; }
.cult .ucard span { color: #3c2620; font-size: 15.5px; font-weight: 500; }
.cult .ucard em { font-family: var(--fd); font-weight: 800; font-style: normal; color: var(--blood); }
.cult .ucard::after { content: ""; position: absolute; right: 12px; top: 50%; width: 36px; height: 36px; margin-top: -18px; border-radius: 50%; z-index: 1;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--rr, #a3172c) 60%, #fff) 0 12%, var(--rr, #a3172c) 30%, color-mix(in srgb, var(--rr, #a3172c) 55%, #000) 100%); box-shadow: 0 2px 0 rgba(0,0,0,.45), inset 0 0 0 3px color-mix(in srgb, var(--rr, #a3172c) 70%, #000); filter: url(#rough); }
.cult .ucard::before { content: "✦"; position: absolute; right: 23px; top: 50%; margin-top: -11px; z-index: 2; font-size: 15px; color: rgba(255,255,255,.75); text-shadow: 0 1px 0 rgba(0,0,0,.5); }
.cult .ucard:hover:not(:disabled) { transform: rotate(0deg) translateY(-3px) scale(1.02); }
.cult .ucard:disabled { filter: grayscale(.8) drop-shadow(0 4px 0 rgba(0,0,0,.5)); }
.cult .ucard.r-l { box-shadow: none; filter: drop-shadow(0 6px 0 rgba(0,0,0,.55)) drop-shadow(0 0 16px rgba(226,178,79,.65)); }
.cult .ucard.r-e { filter: drop-shadow(0 6px 0 rgba(0,0,0,.55)) drop-shadow(0 0 12px rgba(180,110,255,.45)); }
.cult .ucard .syn, .cult .ucard [class*="syn"] { color: #1d5a46 !important; }
@keyframes cardDeal { from { opacity: 0; transform: translateY(40px) rotate(calc(var(--tilt, 0deg) * -6)) scale(.9); } to { opacity: 1; transform: rotate(var(--tilt, 0deg)); } }
.cult .cards .ucard { animation: cardDeal .55s var(--ease) backwards; } .cult .cards .ucard:nth-child(2) { animation-delay: .09s; } .cult .cards .ucard:nth-child(3) { animation-delay: .18s; } .cult .cards .ucard:nth-child(4) { animation-delay: .27s; }
/* ------- overlays (pause, in-battle choices): candle-lit ritual circle ------- */
.cult #scr { background: radial-gradient(ellipse at 50% 32%, rgba(110,18,32,.55), rgba(8,4,6,.94) 62%); }
.cult #scr::before { content: ""; position: fixed; left: 50%; top: 30%; width: min(120vw, 640px); aspect-ratio: 1; transform: translate(-50%, -50%); pointer-events: none; z-index: 0; background: #ff4a5e; -webkit-mask: var(--ui-rune) center / contain no-repeat; mask: var(--ui-rune) center / contain no-repeat; opacity: 1; filter: drop-shadow(0 0 6px rgba(255,60,80,.6)); animation: runeSpin 60s linear infinite; }
.cult #scr::after { content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 0; background: radial-gradient(circle at 12% 88%, rgba(255,170,80,.12), transparent 22%), radial-gradient(circle at 88% 88%, rgba(255,170,80,.12), transparent 22%); animation: candle 3.2s ease-in-out infinite alternate; }
.cult #scr .scr-in { position: relative; z-index: 1; }
/* commons get plain crimson wax */
.cult .ucard.r-c { --rr: #a3172c !important; }
/* title: gothic logo in bone with a blood-red 'of' */
.cult .logo { font-family: var(--fg); font-weight: 800; text-transform: none; letter-spacing: 0; line-height: .85; background: linear-gradient(100deg, var(--bone) 30%, #fff6e0 45%, var(--bone) 60%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 4px 0 var(--ink)) drop-shadow(0 0 26px rgba(196,34,59,.45)); }
.cult .logo span { font-family: var(--fd); font-weight: 800; -webkit-text-fill-color: var(--blood2); font-size: .36em; letter-spacing: .4em; }
@keyframes runeSpin { to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes candle { 0% { opacity: .7; } 40% { opacity: 1; } 60% { opacity: .82; } 100% { opacity: 1; } }
/* run end: a blood-red page with a big gothic verdict */
.cult .end { text-align: center; } .cult .end .statgrid { text-align: left; } .cult .end .h3 { justify-content: center; } .cult .end .h3::after { display: none; }
.cult .end .h1.big { font-size: 54px; margin-top: 8px; } .cult .end-win .h1 { color: #ffe7a8; text-shadow: 0 3px 0 var(--ink), 0 0 34px rgba(226,178,79,.55); } .cult .end-lose .h1 { color: #ffb3b3; text-shadow: 0 3px 0 var(--ink), 0 0 34px rgba(196,34,59,.6); }
.cult .end::before { content: ""; position: absolute; left: 50%; top: 80px; width: 380px; height: 380px; transform: translate(-50%, -50%); z-index: -1; pointer-events: none; background: #e0364c; -webkit-mask: var(--ui-rune) center / contain no-repeat; mask: var(--ui-rune) center / contain no-repeat; opacity: .8; animation: runeSpin 90s linear infinite; }
/* hub header + map */
.cult .hub-name { font-family: var(--fg); font-weight: 800; font-size: 28px; color: var(--bone); text-shadow: 0 2px 0 var(--ink); } .cult .hub-sub { font-family: var(--fd); letter-spacing: .08em; }
.cult .hub-h { border-bottom: 0; background: linear-gradient(90deg, transparent, rgba(239,227,198,.4), transparent) bottom / 100% 2px no-repeat; }
.cult .mnode { font-family: var(--fd); border: 2px solid rgba(239,227,198,.25); border-radius: 50% 46% 52% 44%; background: rgba(13,7,9,.75); }
.cult .mnode.avail, .cult .mnode:not(:disabled) { border-color: var(--gold); }
@media (prefers-reduced-motion: reduce) { .cult #scr::before, .cult #scr::after, .cult .cards .ucard { animation: none; } }
`;
  const st = document.createElement('style'); st.id = 'cultUi'; st.textContent = css; document.head.appendChild(st);
})();
