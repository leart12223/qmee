// Fallback minimap + compass, drawn from openworld.mapData(). Self-contained DOM (top-right
// minimap, top-centre compass strip) so the open world is navigable even before the HUD owner
// adopts the data API. Call mountMinimap() once and updateMinimap(data) each frame.
const KIND_GLYPH = { story: '!', side: '⚔', menos: '☠', pack: '✖', breach: '✦', gate: '⛩' };
let root = null, cv = null, ctx = null, comp = null, compInner = null, label = null, dist = null;
export function mountMinimap(parent = document.getElementById('ui')) {
  if (root) return;
  const css = document.createElement('style');
  css.textContent = `
  #owmap{position:absolute;left:22px;top:118px;width:184px;height:184px;pointer-events:none;z-index:5;filter:drop-shadow(0 3px 8px rgba(0,0,0,.45))}
  #owmap canvas{width:184px;height:184px;border-radius:50%;border:2px solid rgba(244,239,226,.85);background:#1a1620}
  #owmap .lbl{position:absolute;left:0;right:0;top:188px;text-align:center;font:700 11px Oswald,sans-serif;letter-spacing:.22em;color:#f4efe2;text-shadow:0 1px 3px #000}
  #owcomp{position:absolute;left:50%;top:10px;width:440px;height:30px;transform:translateX(-50%);overflow:hidden;pointer-events:none;z-index:5;
    -webkit-mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
  #owcomp .in{position:absolute;left:0;top:0;height:30px;width:100%}
  #owcomp .t{position:absolute;top:2px;transform:translateX(-50%);font:700 12px Oswald,sans-serif;color:#f4efe2;text-shadow:0 1px 2px #000}
  #owcomp .t.m{color:rgba(244,239,226,.45);font-size:9px;top:5px}
  #owcomp .p{position:absolute;top:14px;transform:translateX(-50%);font:900 12px "Noto Sans JP",sans-serif;text-shadow:0 0 6px currentColor}
  #owcomp .c{position:absolute;left:50%;top:0;width:2px;height:12px;background:#f4efe2;transform:translateX(-50%)}
  #owdist{position:absolute;left:50%;top:40px;transform:translateX(-50%);font:700 11px Oswald,sans-serif;letter-spacing:.14em;color:#ffd88a;text-shadow:0 1px 3px #000;pointer-events:none;z-index:5;white-space:nowrap}
  body:not(.ingame) #owmap, body:not(.ingame) #owcomp, body:not(.ingame) #owdist, body.cutscene #owmap, body.cutscene #owcomp, body.cutscene #owdist{display:none}`;
  document.head.appendChild(css);
  root = document.createElement('div'); root.id = 'owmap'; root.innerHTML = '<canvas width="368" height="368"></canvas><div class="lbl"></div>';
  parent.appendChild(root); cv = root.querySelector('canvas'); ctx = cv.getContext('2d'); label = root.querySelector('.lbl');
  comp = document.createElement('div'); comp.id = 'owcomp'; comp.innerHTML = '<div class="in"></div><div class="c"></div>'; parent.appendChild(comp); compInner = comp.querySelector('.in');
  dist = document.createElement('div'); dist.id = 'owdist'; parent.appendChild(dist);
}
export function setMinimapVisible(v) { for (const e of [root, comp, dist]) if (e) e.style.display = v ? '' : 'none'; }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let lastLbl = '';
export function updateMinimap(d) {
  if (!root || !d) return;
  const W = 368, C = W / 2, zoom = d.realm === 'karakura' ? 1.9 : 1.1; // px per metre
  ctx.save(); ctx.clearRect(0, 0, W, W);
  ctx.beginPath(); ctx.arc(C, C, C, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#2a2430'; ctx.fillRect(0, 0, W, W);
  ctx.translate(C, C); ctx.rotate(-d.heading); // forward is up
  const img = d.image;
  if (img) { const s = zoom / img.scale; ctx.globalAlpha = 0.92; ctx.drawImage(img.canvas, (img.minX - d.player.x) * zoom, (img.minZ - d.player.z) * zoom, img.canvas.width * s, img.canvas.height * s); ctx.globalAlpha = 1; }
  for (const e of d.enemies) { const x = (e.x - d.player.x) * zoom, y = (e.z - d.player.z) * zoom; ctx.fillStyle = e.boss ? '#ff2a4a' : '#ff5a5a'; ctx.beginPath(); ctx.arc(x, y, e.boss ? 7 : 4.5, 0, 7); ctx.fill(); }
  ctx.restore();
  // POIs (clamped to the rim) drawn upright
  for (const o of d.pois) {
    const rel = wrap(o.bearing - d.heading); let r = o.dist * zoom; const edge = r > C - 14; if (edge) r = C - 14;
    const x = C + Math.sin(rel) * r, y = C - Math.cos(rel) * r;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(12,10,18,.9)'; const s = o.tracked ? 13 : 10; ctx.fillRect(-s, -s, s * 2, s * 2); ctx.strokeStyle = o.color; ctx.lineWidth = o.tracked ? 4 : 3; ctx.strokeRect(-s, -s, s * 2, s * 2); ctx.restore();
    ctx.fillStyle = o.color; ctx.font = '900 15px "Noto Sans JP",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(KIND_GLYPH[o.kind] || '!', x, y + 1);
  }
  // player arrow
  ctx.save(); ctx.translate(C, C); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1a1620'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  // north tick on the rim
  const nr = -d.heading; ctx.fillStyle = '#f4efe2'; ctx.font = '700 18px Oswald,sans-serif'; ctx.fillText('N', C + Math.sin(nr) * (C - 14), C - Math.cos(nr) * (C - 14));
  const lbl = (d.district && d.realm === 'karakura' ? d.district.toUpperCase() : d.realmTitle) || ''; if (lbl !== lastLbl) { label.textContent = lbl; lastLbl = lbl; }
  // compass strip: 180° field, 440 px
  const px = (a) => 220 + wrap(a - d.heading) / (Math.PI / 2) * 200;
  let html = '';
  const cards = [['N', 0], ['NE', Math.PI / 4], ['E', Math.PI / 2], ['SE', 3 * Math.PI / 4], ['S', Math.PI], ['SW', -3 * Math.PI / 4], ['W', -Math.PI / 2], ['NW', -Math.PI / 4]];
  for (const [n, a] of cards) { if (Math.abs(wrap(a - d.heading)) > Math.PI / 2 * 1.1) continue; html += `<span class="t${n.length > 1 ? ' m' : ''}" style="left:${px(a)}px">${n}</span>`; }
  for (const o of d.pois) { if (Math.abs(wrap(o.bearing - d.heading)) > Math.PI / 2 * 1.1) continue; html += `<span class="p" style="left:${px(o.bearing)}px;color:${o.color};${o.tracked ? 'font-size:16px' : ''}">${KIND_GLYPH[o.kind] || '!'}</span>`; }
  compInner.innerHTML = html;
  dist.textContent = d.tracked ? `${d.tracked.label.toUpperCase()} · ${Math.round(d.tracked.dist)} M` : '';
}
