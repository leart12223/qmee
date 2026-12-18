// Settings UI (used by the pause menu and the title screen). Ink-on-paper manga page.
import * as RN from '../render.js';
import { R } from '../render.js';
import { setVolumes, setVolume } from '../audio.js';
import { Settings, setSetting } from '../settings.js';
import { initInk } from './ink.js';
import { uiSfx, menuKeys } from './screens.js';

export function applySettings() {
  try { setVolumes({ master: Settings.volume ?? 0.8, music: Settings.musicVolume ?? 0.7, sfx: Settings.sfxVolume ?? 0.9, ambience: Settings.ambienceVolume ?? 0.8 }); } catch { try { setVolume(Settings.volume ?? 0.8); } catch {} }
  if (RN.setQuality) { try { RN.setQuality(Settings.quality); } catch {} }
  else if (R.renderer) R.renderer.setPixelRatio(Math.min(devicePixelRatio, Settings.quality === 'low' ? 0.75 : Settings.quality === 'med' ? 1 : 2));
  document.body.classList.toggle('nohints', Settings.hints === false);
}
const pct = (v) => Math.round(v * 100) + '%';
const FMT = { fov: (v) => v + '°', shake: pct, volume: pct, musicVolume: pct, sfxVolume: pct, ambienceVolume: pct, uiScale: pct };
export function settingsPanel(panel) {
  initInk();
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(Settings[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const rng = (k, min, max, step, d) => { const v = Settings[k] ?? d; return `<div class="rng"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}" style="--f:${(v - min) / (max - min)}"><output>${(FMT[k] || ((x) => (+x).toFixed(2)))(v)}</output></div>`; };
  panel.innerHTML = `<h3><i>設定</i>Settings</h3>
  <div class="grp"><h4>Graphics</h4><label><span>Quality</span>${seg('quality', [['low', 'Low'], ['med', 'Medium'], ['high', 'High']])}</label>
  <label><span>Field of view</span>${rng('fov', 50, 80, 1, 62)}</label>
  <label><span>Camera shake</span>${rng('shake', 0, 1.5, 0.1, 1)}</label></div>
  <div class="grp"><h4>Controls</h4><label><span>Mouse sensitivity</span>${rng('sens', 0.2, 3, 0.05, 1)}</label>
  <label><span>Stick sensitivity</span>${rng('padSens', 0.3, 2.5, 0.05, 1)}</label>
  <label><span>Invert Y</span>${seg('invertY', [[false, 'Off'], [true, 'On']])}</label>
  <label><span>Soft lock-on</span>${seg('autoLock', [[true, 'On'], [false, 'Off']])}</label></div>
  <div class="grp"><h4>Audio</h4><label><span>Master</span>${rng('volume', 0, 1, 0.05, 0.8)}</label>
  <label><span>Music</span>${rng('musicVolume', 0, 1, 0.05, 0.7)}</label>
  <label><span>Effects</span>${rng('sfxVolume', 0, 1, 0.05, 0.9)}</label>
  <label><span>Ambience</span>${rng('ambienceVolume', 0, 1, 0.05, 0.8)}</label></div>
  <div class="grp"><h4>Interface</h4><label><span>Control hints</span>${seg('hints', [[true, 'On'], [false, 'Off']])}</label>
  <label><span>Style rank &amp; combo</span>${seg('styleHud', [[true, 'On'], [false, 'Off']])}</label>
  <label><span>Relearn hints</span><div class="seg"><button data-reset="1">Reset</button></div></label></div>`;
  panel.querySelectorAll('.seg button[data-v]').forEach((b) => (b.onclick = () => {
    const k = b.parentElement.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false;
    setSetting(k, v); b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); uiSfx('ui'); applySettings();
  }));
  const rs = panel.querySelector('[data-reset]'); if (rs) rs.onclick = () => { setSetting('learned', {}); uiSfx('uiOk'); rs.textContent = 'Done'; };
  panel.querySelectorAll('input[type=range]').forEach((r) => (r.oninput = () => {
    const k = r.dataset.k; setSetting(k, +r.value); r.style.setProperty('--f', (r.value - r.min) / (r.max - r.min));
    r.nextElementSibling.textContent = (FMT[k] || ((v) => (+v).toFixed(2)))(+r.value); if (/olume$/.test(k)) applySettings();
  }));
  panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in');
}
// standalone settings screen (title menu)
export function settingsScreen(onClose) {
  const e = document.createElement('div'); e.className = 'ink-settings ink-screen';
  e.innerHTML = `<div class="kj">設</div><div class="pr"></div><button class="inkbtn back"><i>戻</i><span>Back</span></button>`;
  (document.getElementById('ui') || document.body).appendChild(e);
  settingsPanel(e.querySelector('.pr'));
  const back = () => { uiSfx('ui'); keys.dispose(); e.classList.add('out'); setTimeout(() => e.remove(), 380); onClose && onClose(); };
  e.querySelector('.back').onclick = back;
  const keys = menuKeys(e, [e.querySelector('.back')], { onBack: back, digits: false });
  return { el: e, close: back };
}
