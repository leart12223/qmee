// Player settings (camera, audio, graphics, HUD). Persisted to localStorage; any module may read
// Settings.* directly. setSetting() saves and broadcasts to subscribers (onSettings).
const KEY = 'bleach_convergence_settings_v1';
export const DEFAULTS = {
  quality: 'high',      // 'low' | 'med' | 'high' (forwarded to render.setQuality when available)
  sens: 1.0,            // mouse sensitivity multiplier
  padSens: 1.0,         // right-stick sensitivity multiplier
  invertY: false,
  fov: 62,              // base gameplay FOV
  shake: 1.0,           // camera shake scale (0..1.5)
  volume: 0.8,          // master volume
  hints: true,          // on-screen control hints
  dmgNumbers: false,     // floating damage numbers were removed (ink HUD); kept so old saves load
  styleHud: true,       // combo counter + DMC-style rank
  learned: {},          // control hints already learned: { action: timesUsed } (hints fade out after 3 uses)
  autoLock: true,       // soft lock (attack assist + camera drift toward the current target)
};
export const Settings = { ...DEFAULTS };
try { Object.assign(Settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
Settings.dmgNumbers = false;
Settings.learned = Settings.learned && typeof Settings.learned === 'object' ? { ...Settings.learned } : {};
const subs = [];
export function onSettings(fn) { subs.push(fn); }
export function setSetting(k, v) {
  Settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(Settings)); } catch {}
  for (const f of subs) { try { f(k, v, Settings); } catch (e) { console.error(e); } }
}
