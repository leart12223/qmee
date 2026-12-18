// Dialogue-choice UI (big branching story). showChoices(options, opts) -> Promise<index>
// options: string | {text, tag?, faction?: 'gotei'|'quincy'|'arrancar', locked?, hint?}
// opts: {prompt?, timeout? (s, auto-picks opts.defaultIndex ?? first unlocked), speaker?}
// Mounts inside #scene (cutscene) when one is open so it sits above the dialogue box,
// otherwise over the game on #ui. While open it swallows keys so the cutscene does not advance.
import { initInk } from './ink.js';
import { uiSfx } from './screens.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const FACTIONS = {
  gotei: { kanji: '護', name: 'Gotei 13', color: '#e8e4da' },
  quincy: { kanji: '滅', name: 'Quincy', color: '#7fd6ff' },
  arrancar: { kanji: '破', name: 'Arrancar', color: '#00c2a8' },
};
let open = null;
export function choicesOpen() { return !!open; }
export function showChoices(options, opts = {}) {
  initInk();
  if (open) open.cancel();
  const list = (options || []).map((o) => (typeof o === 'string' ? { text: o } : o || { text: '' }));
  return new Promise((resolve) => {
    const host = document.getElementById('scene') || document.getElementById('ui') || document.body;
    const e = document.createElement('div'); e.className = 'ink-choices' + (document.getElementById('scene') ? ' inscene' : '');
    e.innerHTML = `${opts.prompt ? `<div class="q">${esc(opts.prompt)}</div>` : ''}<div class="list">${list.map((o, i) => {
      const f = FACTIONS[o.faction];
      return `<button class="ch${o.locked ? ' locked' : ''}${f ? ' f-' + o.faction : ''}" style="--i:${i};${f ? '--fc:' + f.color : ''}" ${o.locked ? 'aria-disabled="true"' : ''}>
        <kbd>${i + 1}</kbd><span class="t">${esc(o.text)}</span>${o.tag ? `<em>${esc(o.tag)}</em>` : ''}${f ? `<i class="seal" title="${esc(f.name)}">${f.kanji}</i>` : ''}${o.locked && o.hint ? `<small>${esc(o.hint)}</small>` : ''}</button>`;
    }).join('')}</div>${opts.timeout ? '<div class="timer"><i></i></div>' : ''}`;
    host.appendChild(e); document.body.classList.add('choosing');
    const bs = [...e.querySelectorAll('.ch')];
    let idx = list.findIndex((o) => !o.locked); if (idx < 0) idx = 0;
    const focus = (n) => { idx = n; bs.forEach((b, k) => b.classList.toggle('focus', k === idx)); };
    const move = (d) => { const N = bs.length; let j = idx; for (let k = 0; k < N; k++) { j = (j + d + N) % N; if (!list[j].locked) break; } idx = j; focus(idx); uiSfx('ui'); };
    focus(idx);
    let done = false, tmr = 0;
    const finish = (i) => {
      if (done) return; done = true; open = null; clearTimeout(tmr); document.body.classList.remove('choosing');
      removeEventListener('keydown', key, true);
      bs.forEach((b, k) => b.classList.add(k === i ? 'picked' : 'gone'));
      e.classList.add('out'); setTimeout(() => e.remove(), 650);
      resolve(i);
    };
    const pick = (i) => {
      if (list[i]?.locked) { bs[i].classList.remove('deny'); void bs[i].offsetWidth; bs[i].classList.add('deny'); uiSfx('ui'); return; }
      uiSfx('uiOk'); finish(i);
    };
    bs.forEach((b, i) => { b.addEventListener('pointerenter', () => { if (!list[i].locked) { idx = i; focus(i); } }); b.addEventListener('click', (ev) => { ev.stopPropagation(); pick(i); }); });
    e.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    const key = (ev) => {
      if (!e.isConnected) return finish(-1);
      const c = ev.code;
      if (c === 'ArrowUp' || c === 'KeyW') move(-1);
      else if (c === 'ArrowDown' || c === 'KeyS') move(1);
      else if (c === 'Enter' || c === 'Space' || c === 'KeyJ') pick(idx);
      else if (/^Digit[1-9]$/.test(c) && +c.slice(5) <= bs.length) pick(+c.slice(5) - 1);
      else if (c !== 'Escape') return;
      ev.preventDefault(); ev.stopImmediatePropagation();
    };
    addEventListener('keydown', key, true);
    if (opts.timeout) {
      const bar = e.querySelector('.timer i'); bar.style.animationDuration = opts.timeout + 's';
      tmr = setTimeout(() => { const d = opts.defaultIndex ?? list.findIndex((o) => !o.locked); finish(Math.max(0, d)); }, opts.timeout * 1000);
    }
    open = { cancel: () => finish(-1) };
  });
}
