// Full-screen ink screens: defeat, mission-complete splash, loading, credits, chapter card,
// in-world speech. All are plain DOM on #ui, styled by style.css (".ink-*" classes).
import { initInk, inkWipe, inkSplash, brushPath } from './ink.js';
import credits from './credits_data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const host = () => document.getElementById('ui') || document.body;
function mk(cls, html, id) { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; if (id) e.id = id; host().appendChild(e); return e; }
let sfx = () => {}; export function setUiSfx(fn) { sfx = fn || (() => {}); }
export const uiSfx = (n) => sfx(n);
function close(e, ms = 380) { if (!e || e._closing) return; e._closing = true; e.classList.add('out'); setTimeout(() => e.remove(), ms); }

// keyboard focus for a list of buttons: arrows/WS + Enter/Space, number keys pick directly
export function menuKeys(root, buttons, { onBack, horizontal = false, digits = true } = {}) {
  let i = Math.max(0, buttons.findIndex((b) => b.classList.contains('focus')));
  const set = (n) => { if (!buttons.length) return; i = (n + buttons.length) % buttons.length; buttons.forEach((b, k) => b.classList.toggle('focus', k === i)); };
  set(i); buttons.forEach((b, k) => b.addEventListener('pointerenter', () => set(k)));
  const key = (e) => {
    if (!root.isConnected) return removeEventListener('keydown', key, true);
    const prev = horizontal ? ['ArrowLeft', 'KeyA'] : ['ArrowUp', 'KeyW'], next = horizontal ? ['ArrowRight', 'KeyD'] : ['ArrowDown', 'KeyS'];
    if (prev.includes(e.code)) { set(i - 1); sfx('ui'); }
    else if (next.includes(e.code)) { set(i + 1); sfx('ui'); }
    else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); buttons[i] && !buttons[i].disabled && buttons[i].click(); }
    else if (digits && /^Digit[1-9]$/.test(e.code) && buttons[+e.code.slice(5) - 1]) buttons[+e.code.slice(5) - 1].click();
    else if ((e.code === 'Escape' || e.code === 'Backspace') && onBack) { e.preventDefault(); onBack(); }
    else return;
    e.stopPropagation();
  };
  addEventListener('keydown', key, true);
  return { set, dispose: () => removeEventListener('keydown', key, true) };
}

// ---------- defeat ----------
// defeatScreen({onRetry, onSafe, stats:[[label, value]], tip}) — monochrome splash, "敗" brush kanji.
export function defeatScreen({ onRetry, onSafe, stats = [], tip = '', title = 'DEFEATED' } = {}) {
  initInk(); document.querySelectorAll('.ink-defeat').forEach((x) => x.remove());
  const e = mk('ink-defeat ink-screen', `<div class="bleed"></div><div class="kj">敗</div>
    <div class="col"><h1><span>${esc(title)}</span></h1><p class="sub">Your reiatsu fades… but your soul is not finished.</p>
    ${stats.length ? `<div class="stats">${stats.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
    <nav><button class="inkbtn" data-a="retry"><i>再</i><span>Retry from checkpoint</span></button>
    <button class="inkbtn" data-a="safe"><i>退</i><span>Return to safe point</span></button></nav>
    ${tip ? `<p class="tip"><b>TIP</b> ${esc(tip)}</p>` : ''}</div>`);
  const bs = [...e.querySelectorAll('nav button')];
  const go = (fn) => () => { sfx('uiOk'); keys.dispose(); inkWipe(() => { e.remove(); fn && fn(); }); };
  bs[0].onclick = go(onRetry); bs[1].onclick = go(onSafe);
  const keys = menuKeys(e, bs);
  return { el: e, close: () => { keys.dispose(); close(e); } };
}

// ---------- mission complete splash ----------
// missionComplete({title, sub, rank:'S', rows:[[k,v]], rewards:[text], onDone, button})
export function missionComplete({ title = 'MISSION COMPLETE', sub = '', rank = '', rows = [], rewards = [], onDone, button = 'Continue' } = {}) {
  initInk();
  const e = mk('ink-mission ink-screen', `<div class="panels"><i></i><i></i><i></i></div>
    <div class="kj">完</div>
    <div class="head"><small>任務完了</small><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
    ${rank ? `<div class="rank r-${esc(String(rank).toLowerCase())}"><b>${esc(rank)}</b><span>STYLE</span></div>` : ''}
    <div class="sheet">${rows.map(([k, v], i) => `<div style="--i:${i}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}
    ${rewards.length ? `<div class="rw">${rewards.map((r) => `<em>${esc(r)}</em>`).join('')}</div>` : ''}</div>
    <button class="inkbtn go"><i>進</i><span>${esc(button)}</span></button>`);
  sfx('choirHit');
  const b = e.querySelector('.go'); const keys = menuKeys(e, [b]);
  b.onclick = () => { sfx('uiOk'); keys.dispose(); close(e, 450); onDone && onDone(); };
  return { el: e, close: () => { keys.dispose(); close(e); } };
}

// ---------- loading ----------
const TIPS = ['Dodge at the last instant to trigger a perfect dodge and slow time.', 'Hold heavy, or heavy after a jump, to launch enemies into the air.', 'Variety raises your style rank. Repeating one move does not.', 'Guard just before a hit lands for a Just Guard counter.', 'A full reiatsu gauge lets you release your power.', 'Hollow breaches tear open every few minutes. Answer them for merit.', 'Kidō hit harder when you chant the full incantation.'];
export function loadingScreen(text = 'Loading', { tip } = {}) {
  initInk(); document.querySelectorAll('.ink-loading').forEach((x) => x.remove());
  const e = mk('ink-loading ink-screen', `<canvas class="enso" width="440" height="440"></canvas><div class="kj">霊</div><div class="lbl"><b>${esc(text)}</b><span class="pc">0%</span></div><p class="tip">${esc(tip || TIPS[Math.floor(Math.random() * TIPS.length)])}</p>`);
  const cv = e.querySelector('.enso'), cx = cv.getContext('2d'), pc = e.querySelector('.pc');
  // the ensō is painted stroke by stroke as loading progresses
  const P = []; for (let i = 0; i <= 64; i++) { const a = -2.2 + (i / 64) * Math.PI * 2 * 0.9, r = 168 + 7 * Math.sin(i * 0.7); P.push([220 + Math.cos(a) * r, 220 + Math.sin(a) * r]); }
  let shown = -1;
  const api = {
    el: e,
    progress(f) {
      f = Math.max(0, Math.min(1, f)); pc.textContent = Math.round(f * 100) + '%';
      const n = Math.max(2, Math.round(f * 64) + 1); if (n === shown) return; shown = n;
      cx.clearRect(0, 0, 440, 440); if (f > 0) brushPath(cx, P.slice(0, n), { width: 38, bristles: 80, seed: 11, color: '#f2ede2', dry: 0.7, taperIn: Math.min(0.4, 3.2 / n), taperOut: f >= 1 ? 0.35 : 0.08 });
    },
    text(t) { e.querySelector('.lbl b').textContent = t; },
    done() { api.progress(1); setTimeout(() => close(e, 600), 250); },
  };
  api.progress(0); return api;
}

// ---------- chapter / splash card ----------
export function chapterCard(num, title, kanji = '', { ms = 3200 } = {}) {
  initInk();
  const e = mk('ink-chapter passthru', `<div class="brush"></div><small>${num !== undefined && num !== '' ? (typeof num === 'number' ? 'CHAPTER ' + num : esc(num)) : ''}</small><b>${esc(title)}</b>${kanji ? `<i>${esc(kanji)}</i>` : ''}`);
  setTimeout(() => close(e, 700), ms);
  return e;
}

// ---------- credits ----------
function md(src) {
  const inl = (s) => { const codes = []; s = esc(s).replace(/`([^`]+)`/g, (_, c) => '\u0000' + (codes.push(c) - 1) + '\u0000');
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<u>$1</u> <small>$2</small>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[+i] + '</code>'); };
  const out = []; let table = null, list = false;
  const flush = () => { if (table) { out.push('<table>' + table.map((r, i) => '<tr>' + r.map((c) => (i ? '<td>' : '<th>') + inl(c) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table>'); table = null; } if (list) { out.push('</ul>'); list = false; } };
  for (const raw of src.split('\n')) {
    const l = raw.trimEnd();
    if (/^\|/.test(l)) { if (/^\|[\s:|-]+\|$/.test(l)) continue; (table = table || []).push(l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())); continue; }
    if (/^\s*[-*] /.test(l)) { if (table) flush(); if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + inl(l.replace(/^\s*[-*] /, '')) + '</li>'); continue; }
    flush();
    const h = l.match(/^(#{1,4}) (.*)/); if (h) { out.push(`<h${h[1].length + 1}>${inl(h[2])}</h${h[1].length + 1}>`); continue; }
    if (l.trim()) out.push('<p>' + inl(l) + '</p>');
  }
  flush(); return out.join('');
}
export function creditsScreen(onClose, extra = {}) {
  initInk();
  const data = { ...(credits || {}), ...(typeof window !== 'undefined' && window.__CREDITS ? window.__CREDITS : {}), ...extra };
  const files = Object.keys(data).sort();
  const e = mk('ink-credits ink-screen', `<div class="side"><div class="kj">謝辞</div><h1>CREDITS</h1><p>Bleach: Convergence of the Abyss is a private, non-commercial fan project. Bleach © Tite Kubo / Shueisha. No assets from any commercial game were used. Every external asset is free-licensed and listed here.</p>
    <nav>${files.map((f, i) => `<button class="tab${i ? '' : ' sel'}" data-f="${esc(f)}">${esc(f.replace(/\.md$/, '').replace(/[_-]/g, ' ').toUpperCase())}</button>`).join('')}</nav>
    <button class="inkbtn back"><i>戻</i><span>Back</span></button></div>
    <div class="page"><div class="roll"></div></div>`);
  const roll = e.querySelector('.roll');
  const show = (f) => { roll.innerHTML = md(data[f] || ''); roll.parentElement.scrollTop = 0; e.querySelectorAll('.tab').forEach((t) => t.classList.toggle('sel', t.dataset.f === f)); };
  e.querySelectorAll('.tab').forEach((t) => (t.onclick = () => { sfx('ui'); show(t.dataset.f); auto = true; }));
  if (files.length) show(files[0]); else roll.innerHTML = '<p>No credits files found.</p>';
  const back = () => { sfx('ui'); keys.dispose(); close(e); onClose && onClose(); };
  e.querySelector('.back').onclick = back;
  const keys = menuKeys(e, [...e.querySelectorAll('.tab')], { onBack: back });
  // slow auto-scroll like an ending roll; wheel / drag takes over
  const pg = e.querySelector('.page'); let auto = true, last = performance.now(), acc = 0;
  pg.addEventListener('wheel', () => (auto = false), { passive: true }); pg.addEventListener('pointerdown', () => (auto = false));
  const tick = (now) => { if (!e.isConnected) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (auto) { acc += dt * 30; if (acc >= 1) { pg.scrollTop += Math.floor(acc); acc -= Math.floor(acc); } } requestAnimationFrame(tick); };
  setTimeout(() => { last = performance.now(); requestAnimationFrame(tick); }, 2500);
  return { el: e, close: back };
}

// ---------- in-world speech (non-blocking dialogue box outside cutscenes) ----------
// say({who, text, color, side:'left'|'right', ms, kanji}) -> Promise (resolves when dismissed / timed out)
export function say({ who = '', text = '', color = '#e8433a', side = 'left', ms = 0, kanji = '' } = {}) {
  initInk(); document.querySelectorAll('.ink-say').forEach((x) => x.remove());
  return new Promise((res) => {
    const e = mk('ink-say passthru ' + side, `<div class="tag" style="--c:${esc(color)}">${kanji ? `<i>${esc(kanji)}</i>` : ''}<b>${esc(who)}</b></div><p></p>`);
    const p = e.querySelector('p'); let n = 0, done = false;
    const end = () => { if (done) return; done = true; clearInterval(t); removeEventListener('keydown', k, true); close(e, 300); res(); };
    const t = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n >= text.length) { clearInterval(t); setTimeout(end, ms || Math.max(2200, text.length * 55)); } }, 30);
    const k = (ev) => { if (ev.code === 'Enter') { if (n < text.length) { n = text.length; p.textContent = text; } else end(); } };
    addEventListener('keydown', k, true);
  });
}
