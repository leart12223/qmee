// Skill-tree screen (manga page of ink nodes). Reusable: the story/progression module owns the data.
// openSkillTree(data, onUnlock, onClose?) -> { close, refresh(data) }
// data = { race, points, title?, rank:{faction,title,next,merit,need},
//          branches:[{ id, name, kanji, color?, nodes:[{ id, name, kind:'move'|'kido'|'release'|'passive'|'rank',
//                       desc, cost, req:[ids], story?, state:'owned'|'available'|'locked', x?, y? }] }] }
// onUnlock(nodeId) -> true | 'error text' | Promise of either. On true the node flips to owned locally,
// points drop by its cost and nodes whose req are all owned become available; call refresh(newData)
// to replace everything with authoritative data instead.
import { initInk, inkSplash } from './ink.js';
import { uiSfx } from './screens.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KIND = { move: ['技', 'Technique'], kido: ['鬼', 'Kidō'], release: ['解', 'Release'], passive: ['心', 'Passive'], rank: ['位', 'Rank'] };
const RACE_K = { soul_reaper: '死神', quincy: '滅却師', hollow: '破面' };

function layout(nodes) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const depth = {}; const d = (n, seen = new Set()) => { if (depth[n.id] !== undefined) return depth[n.id]; if (seen.has(n.id)) return 0; seen.add(n.id); const r = (n.req || []).filter((x) => byId[x]); return (depth[n.id] = r.length ? 1 + Math.max(...r.map((x) => d(byId[x], seen))) : 0); };
  nodes.forEach((n) => d(n));
  const rows = {}; nodes.forEach((n) => (rows[depth[n.id]] = rows[depth[n.id]] || []).push(n));
  const out = {};
  const has = nodes.every((n) => typeof n.x === 'number' && typeof n.y === 'number');
  if (has) { const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); nodes.forEach((n) => (out[n.id] = [x1 > x0 ? (n.x - x0) / (x1 - x0) : 0.5, y1 > y0 ? (n.y - y0) / (y1 - y0) : 0.5])); return out; }
  const R = Object.keys(rows).length;
  for (const [k, list] of Object.entries(rows)) list.forEach((n, i) => (out[n.id] = [(i + 0.5) / list.length, R > 1 ? +k / (R - 1) : 0.5]));
  return out;
}

export function openSkillTree(data, onUnlock, onClose) {
  initInk();
  document.querySelectorAll('.ink-tree').forEach((x) => x.remove());
  let D = data || { branches: [] }, bi = 0, sel = null, busy = false;
  const e = document.createElement('div'); e.className = 'ink-tree ink-screen'; e.id = 'skilltree';
  (document.getElementById('ui') || document.body).appendChild(e);
  const close = () => { if (!e.isConnected || e._c) return; e._c = true; removeEventListener('keydown', key, true); e.classList.add('out'); setTimeout(() => e.remove(), 380); onClose && onClose(); (D.onClose && D.onClose()); };
  const nodesOf = () => (D.branches[bi]?.nodes || []);
  const recompute = () => {
    for (const b of D.branches) { const own = new Set(b.nodes.filter((n) => n.state === 'owned').map((n) => n.id)); for (const br of D.branches) for (const n of br.nodes) if (n.state === 'owned') own.add(n.id);
      for (const n of b.nodes) if (n.state === 'locked' && !n.story && (n.req || []).every((r) => own.has(r))) n.state = 'available'; }
  };
  const draw = () => {
    const B = D.branches[bi] || { nodes: [] }, nodes = B.nodes, pos = layout(nodes);
    if (!sel || !nodes.find((n) => n.id === sel)) sel = (nodes.find((n) => n.state === 'available') || nodes[0] || {}).id;
    const rk = D.rank || {}; const mf = rk.need ? Math.max(0, Math.min(1, (rk.merit || 0) / rk.need)) : 0;
    const W = 100, Hh = 100;
    const P = (id) => { const p = pos[id] || [0.5, 0.5]; return [8 + p[0] * (W - 16), 10 + p[1] * (Hh - 20)]; };
    let links = '';
    for (const n of nodes) for (const r of n.req || []) { if (!pos[r]) continue; const [x1, y1] = P(r), [x2, y2] = P(n.id); const lit = nodes.find((m) => m.id === r)?.state === 'owned'; const my = (y1 + y2) / 2; links += `<path class="${lit ? 'lit' : ''} ${n.state === 'owned' && lit ? 'own' : ''}" d="M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}"/>`; }
    e.innerHTML = `<div class="paper"></div>
      <header><div class="race"><i>${esc(RACE_K[D.race] || '霊')}</i><div><small>${esc(rk.faction || '')}</small><b>${esc(rk.title || D.title || 'Skill Tree')}</b>
        ${rk.next ? `<div class="merit"><i style="--f:${mf}"></i><span>${esc(rk.merit ?? 0)} / ${esc(rk.need ?? '?')} merit → ${esc(rk.next)}</span></div>` : ''}</div></div>
        <div class="pts"><b>${esc(D.points ?? 0)}</b><span>SKILL<br>POINTS</span></div>
        <button class="x" title="Close (Esc)">✕</button></header>
      <nav class="tabs">${D.branches.map((b, i) => `<button class="${i === bi ? 'sel' : ''}" data-b="${i}" style="--bc:${esc(b.color || '#e8433a')}"><i>${esc(b.kanji || '')}</i><span>${esc(b.name)}</span><small>${b.nodes.filter((n) => n.state === 'owned').length}/${b.nodes.length}</small></button>`).join('')}</nav>
      <div class="board" style="--bc:${esc(B.color || '#e8433a')}"><div class="bk">${esc(B.kanji || '')}</div>
        <svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none">${links}</svg>
        ${nodes.map((n) => { const [x, y] = P(n.id); const k = KIND[n.kind] || KIND.move; return `<button class="nd k-${esc(n.kind || 'move')} s-${esc(n.state)}${n.id === sel ? ' sel' : ''}" data-id="${esc(n.id)}" style="left:${x}%;top:${y}%"><i>${k[0]}</i><span>${esc(n.name)}</span></button>`; }).join('')}
      </div>
      <aside class="det"></aside>
      <footer><span><kbd>←↑→↓</kbd> select</span><span><kbd>Enter</kbd> unlock</span><span><kbd>Q</kbd>/<kbd>E</kbd> branch</span><span><kbd>Esc</kbd> close</span></footer>`;
    e.querySelector('.x').onclick = () => { uiSfx('ui'); close(); };
    e.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { bi = +b.dataset.b; sel = null; uiSfx('ui'); draw(); }));
    e.querySelectorAll('.nd').forEach((b) => { b.onclick = () => { if (sel === b.dataset.id) unlock(); else { sel = b.dataset.id; uiSfx('ui'); detail(); mark(); } }; });
    detail();
  };
  const mark = () => e.querySelectorAll('.nd').forEach((b) => b.classList.toggle('sel', b.dataset.id === sel));
  const detail = (err) => {
    const n = nodesOf().find((m) => m.id === sel), det = e.querySelector('.det'); if (!det) return;
    if (!n) { det.innerHTML = ''; return; }
    const k = KIND[n.kind] || KIND.move, can = n.state === 'available' && (D.points ?? 0) >= (n.cost ?? 1);
    det.innerHTML = `<div class="kk">${k[0]}</div><small>${esc(k[1])}</small><h3>${esc(n.name)}</h3><p>${esc(n.desc || '')}</p>
      ${n.req && n.req.length ? `<div class="req">Requires: ${n.req.map((r) => { const m = D.branches.flatMap((b) => b.nodes).find((x) => x.id === r); return `<b class="${m && m.state === 'owned' ? 'ok' : ''}">${esc(m ? m.name : r)}</b>`; }).join(' ')}</div>` : ''}
      ${n.story ? `<div class="story">⚑ ${esc(n.story)}</div>` : ''}
      ${n.state === 'owned' ? '<div class="stamp">習得</div>' : `<button class="inkbtn un" ${can ? '' : 'disabled'}><i>解</i><span>${n.state === 'locked' ? 'Locked' : 'Unlock'} · ${esc(n.cost ?? 1)} SP</span></button>`}
      ${err ? `<div class="err">${esc(err)}</div>` : ''}`;
    const un = det.querySelector('.un'); if (un) un.onclick = unlock;
  };
  const unlock = async () => {
    const n = nodesOf().find((m) => m.id === sel); if (!n || busy || n.state === 'owned') return;
    if (n.state !== 'available') { uiSfx('ui'); return detail(n.story || 'Unlock the techniques before it first.'); }
    if ((D.points ?? 0) < (n.cost ?? 1)) { uiSfx('ui'); return detail('Not enough skill points.'); }
    busy = true; let r = true;
    try { r = onUnlock ? await onUnlock(n.id) : true; } catch (err) { r = String(err && err.message || err); }
    busy = false;
    if (r === true || r === undefined) {
      n.state = 'owned'; D.points = (D.points ?? 0) - (n.cost ?? 1); recompute(); uiSfx('uiOk');
      draw(); const b = e.querySelector(`.nd[data-id="${CSS.escape(n.id)}"]`); if (b) { const rc = b.getBoundingClientRect(); inkSplash(rc.left + rc.width / 2, rc.top + rc.height / 2, { size: 200, ms: 650 }); b.classList.add('just'); }
    } else { uiSfx('ui'); detail(typeof r === 'string' ? r : 'Cannot unlock yet.'); }
  };
  const nav = (dx, dy) => {
    const ns = nodesOf(); if (!ns.length) return; const pos = layout(ns); const c = pos[sel] || [0.5, 0.5]; let best = null, bd = 1e9;
    for (const n of ns) { if (n.id === sel) continue; const p = pos[n.id], vx = p[0] - c[0], vy = p[1] - c[1]; const along = vx * dx + vy * dy; if (along <= 0.001) continue; const perp = Math.abs(vx * dy - vy * dx); const s = along + perp * 2.5; if (s < bd) { bd = s; best = n; } }
    if (best) { sel = best.id; uiSfx('ui'); mark(); detail(); }
  };
  const key = (ev) => {
    if (!e.isConnected) return removeEventListener('keydown', key, true);
    const c = ev.code;
    if (c === 'Escape' || c === 'KeyO' || c === 'Backspace') close();
    else if (c === 'ArrowLeft' || c === 'KeyA') nav(-1, 0); else if (c === 'ArrowRight' || c === 'KeyD') nav(1, 0);
    else if (c === 'ArrowUp' || c === 'KeyW') nav(0, -1); else if (c === 'ArrowDown' || c === 'KeyS') nav(0, 1);
    else if (c === 'Enter' || c === 'Space') unlock();
    else if (c === 'KeyQ' || c === 'KeyE' || c === 'Tab') { const N = D.branches.length || 1; bi = (bi + (c === 'KeyQ' ? -1 : 1) + N) % N; sel = null; uiSfx('ui'); draw(); }
    else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  };
  addEventListener('keydown', key, true);
  draw();
  return { el: e, close, refresh(nd) { D = nd || D; if (bi >= D.branches.length) bi = 0; draw(); } };
}
