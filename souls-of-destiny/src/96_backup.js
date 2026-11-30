// ================= SAVE BACKUP: export / import a save code =================
// Saves live in this browser only. A save code lets you back up, or move characters to another phone or browser.
function saveCode() { const json = JSON.stringify(SV); return 'SOD1.' + btoa(unescape(encodeURIComponent(json))); }
function readCode(code) { const c = String(code || '').trim().replace(/\s+/g, ''); if (!c.startsWith('SOD1.')) throw new Error('Not a Souls of Destiny save code'); const obj = JSON.parse(decodeURIComponent(escape(atob(c.slice(5))))); if (!obj || !Array.isArray(obj.chars)) throw new Error('Save code is damaged'); return obj; }
function backupPanel(onDone) {
  return { html: `<h3 class="h3">Back up your save</h3><p class="muted">Your progress is stored in this browser only. Copy this code somewhere safe, or paste it into the game on another device.</p>
    <textarea id="bkOut" class="bk" readonly rows="3"></textarea><div class="row2">${btn('bkCopy', 'Copy save code', '')}${btn('bkShow', 'Show code', 'btn-ghost')}</div>
    <h3 class="h3">Restore a save</h3><textarea id="bkIn" class="bk" rows="3" placeholder="Paste a save code (starts with SOD1.)"></textarea>${btn('bkLoad', 'Restore from code', 'btn-hot wide')}<p id="bkNote" class="fine"></p>`,
    bind() {
      on('bkShow', () => { $('#bkOut').value = saveCode(); });
      on('bkCopy', () => { const v = saveCode(); $('#bkOut').value = v; try { navigator.clipboard.writeText(v).then(() => toast('Save code copied'), () => { $('#bkOut').select(); toast('Select and copy the code'); }); } catch (e) { $('#bkOut').select(); toast('Select and copy the code'); } });
      let armed = false; on('bkLoad', () => { let obj; try { obj = readCode($('#bkIn').value); } catch (e) { $('#bkNote').textContent = e.message; return; }
        const n = obj.chars.length; if (!armed) { armed = true; $('#bkLoad').textContent = `Tap again: replace this device's save with ${n} character${n === 1 ? '' : 's'}`; return; }
        try { localStorage.setItem(SAVE_KEY + '-before-restore', JSON.stringify(SV)); } catch (e) {}
        SV = Object.assign(defaultSave(), obj); save(); load(); toast('Save restored'); onDone(); });
    } };
}
{ const hs = hubSettings; hubSettings = function (b) { hs(b); const bp = backupPanel(() => { $('#scr').hidden = true; leaveHubWorld(); showTitle(); }); b.insertAdjacentHTML('beforeend', bp.html); bp.bind(); }; }
{ const st = showTitle; showTitle = function () { st(); const app = $('#app .title') || $('#app'); if (!app) return; app.insertAdjacentHTML('beforeend', btn('tBackup', 'Back up / restore save', 'btn-ghost wide'));
  on('tBackup', () => { const bp = backupPanel(() => showTitle()); setApp(`<div class="cre">${bp.html}${btn('bkBack', 'Back', 'btn-ghost wide')}</div>`); bp.bind(); on('bkBack', () => showTitle()); }); }; }
