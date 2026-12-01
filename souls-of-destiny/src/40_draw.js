// ================= CHARACTER & ENEMY ART (procedural canvas) =================
// Hero is drawn in a 3/4 top-down view. Unit = radius ~14 world px.
function drawHero(x, X, Y, s, o = {}) {
  const ch = o.ch || P, L = ch.look, race = ch.race, face = o.face || 0, t = o.t || 0, form = o.form || null;
  const fr = Math.cos(face) >= 0 ? 1 : -1; // looking right/left
  x.save(); x.translate(X, Y); x.scale(s, s);
  const cos = ch.cos || {}, cosAura = cos.aura && cosById(cos.aura);
  // aura
  const auraCol = o.noAura ? null : (o.aura || (form ? formColor(ch, form) : cosAura ? cosAura.col : null));
  if (auraCol) { const g = x.createRadialGradient(0, -6, 4, 0, -6, 34); g.addColorStop(0, hexA(auraCol, 0.55)); g.addColorStop(1, hexA(auraCol, 0)); x.fillStyle = g; x.beginPath(); x.arc(0, -6, 34 + Math.sin(t * 6) * 2, 0, 7); x.fill(); }
  // shadow
  x.fillStyle = 'rgba(0,0,0,.32)'; x.beginPath(); x.ellipse(0, 12, 13, 5, 0, 0, 7); x.fill();
  // body motion: walk bob, idle breathing, lean into dodges, recoil when hurt
  const bob = o.moving ? Math.abs(Math.sin(t * 14)) * -1.8 : Math.sin(t * 2.2) * 0.5;
  x.translate(0, bob); if (o.lean) x.rotate(o.lean); if (o.hurt > 0) { x.translate(-fr * o.hurt * 4, 0); x.rotate(-fr * o.hurt * 0.25); }
  if (race === 'mask' && ch.mask.stage < 5 && !o.human) { drawBeast(x, ch, face, t, form); x.restore(); return; }
  // behind-body extras
  if (form === 'halcyon') drawWings(x, ch.light.wings, ch.light.col, t);
  if (form === 'ascend' && ch.blade.ascForm === 'wings') drawWings(x, 'Shard', ch.blade.ascCol, t);
  if (form === 'ascend' && ch.blade.ascForm === 'giant') { x.globalAlpha = 0.35; x.fillStyle = ch.blade.ascCol; x.beginPath(); x.ellipse(0, -22, 26, 30, 0, 0, 7); x.fill(); x.beginPath(); x.arc(0, -50, 12, 0, 7); x.fill(); x.globalAlpha = 1; }
  if (form === 'release') drawReleaseBack(x, ch, t);
  const bw = L.build === 'Slim' ? 0.88 : L.build === 'Broad' ? 1.15 : 1;
  if (cos.cape) drawCape(x, cosById(cos.cape), bw, t, o.moving);
  const oc = L.outfitCol, oc2 = shade(oc, -0.3);
  // hair behind (long styles)
  if (['Long', 'Ponytail', 'Twin tails'].includes(L.hair)) {
    x.fillStyle = L.hairCol;
    if (L.hair === 'Long') { x.beginPath(); x.ellipse(0, -14, 9.5, 12, 0, 0, 7); x.fill(); }
    if (L.hair === 'Ponytail') { x.beginPath(); x.ellipse(-fr * 8, -16, 4, 8, fr * 0.5, 0, 7); x.fill(); }
    if (L.hair === 'Twin tails') { x.beginPath(); x.ellipse(-9, -14, 3.5, 9, 0.3, 0, 7); x.ellipse(9, -14, 3.5, 9, -0.3, 0, 7); x.fill(); }
  }
  // legs
  const step = o.moving ? Math.sin(t * 14) * 2.5 : 0;
  x.fillStyle = oc2; x.fillRect(-5 * bw, 4, 4, 8 + step); x.fillRect(1 * bw, 4, 4, 8 - step);
  x.fillStyle = '#111'; x.fillRect(-5.5 * bw, 11 + step, 5, 2.5); x.fillRect(0.5 * bw, 11 - step, 5, 2.5);
  if (race === 'relic' && ch.relic.object === 'shoes') { x.fillStyle = ch.relic.col; x.fillRect(-5.5 * bw, 11 + step, 5, 2.5); x.fillRect(0.5 * bw, 11 - step, 5, 2.5); }
  // torso by outfit
  x.fillStyle = oc;
  const tw = 9 * bw;
  x.beginPath();
  if (L.outfit === 'Robe' || L.outfit === 'Long coat') { x.moveTo(-tw, -8); x.lineTo(tw, -8); x.lineTo(tw + 2, 10); x.lineTo(-tw - 2, 10); }
  else { x.moveTo(-tw, -8); x.lineTo(tw, -8); x.lineTo(tw - 1, 5); x.lineTo(-tw + 1, 5); }
  x.closePath(); x.fill();
  x.strokeStyle = oc2; x.lineWidth = 1.2;
  if (L.outfit === 'Robe' || L.outfit === 'Wrap top') { x.beginPath(); x.moveTo(-4, -8); x.lineTo(2, 2); x.moveTo(4, -8); x.lineTo(-1, -1); x.stroke(); x.fillStyle = shade(oc, 0.35); x.fillRect(-tw, 0, tw * 2, 2.2); }
  if (L.outfit === 'Hoodie') { x.fillStyle = oc2; x.beginPath(); x.ellipse(0, -9, 7, 3, 0, 0, 7); x.fill(); x.fillStyle = shade(oc, 0.15); x.fillRect(-3, -1, 6, 4); }
  if (L.outfit === 'Uniform') { x.fillStyle = shade(oc, 0.5); for (let i = 0; i < 3; i++) x.fillRect(-0.6, -6 + i * 3.6, 1.2, 1.2); x.fillRect(-tw, -8, tw * 2, 1.6); }
  if (L.outfit === 'Jacket') { x.beginPath(); x.moveTo(0, -8); x.lineTo(0, 5); x.stroke(); x.fillStyle = '#ddd'; x.fillRect(-2, -8, 4, 3); }
  if (L.outfit === 'Long coat') { x.beginPath(); x.moveTo(0, -8); x.lineTo(0, 10); x.stroke(); }
  // race garment accent
  if (race === 'blade') { x.fillStyle = '#f2f2f2'; x.beginPath(); x.moveTo(-3, -8); x.lineTo(0, -3); x.lineTo(3, -8); x.fill(); }
  if (race === 'light') { x.fillStyle = hexA('#ffffff', 0.85); x.fillRect(-tw, -8, 2, 13); x.fillRect(tw - 2, -8, 2, 13); x.fillStyle = ch.light.col; x.beginPath(); x.moveTo(0, -4); x.lineTo(2, -1); x.lineTo(0, 2); x.lineTo(-2, -1); x.fill(); }
  if (race === 'relic' && ch.relic.object === 'necklace') { x.strokeStyle = ch.relic.col; x.lineWidth = 1; x.beginPath(); x.arc(0, -8, 4, 0.2, Math.PI - 0.2); x.stroke(); x.fillStyle = ch.relic.col; x.beginPath(); x.arc(0, -3.5, 1.8, 0, 7); x.fill(); }
  if (form === 'over' || form === 'total') drawRelicArmor(x, ch, tw, t, form);
  if (form === 'ascend' && ch.blade.ascForm === 'armor') { x.fillStyle = hexA(ch.blade.ascCol, 0.75); x.fillRect(-tw - 2, -9, 5, 6); x.fillRect(tw - 3, -9, 5, 6); x.fillRect(-tw + 2, -2, tw * 2 - 4, 3); }
  // armour shoulders
  const arm = ch.equip && ch.equip.armor && ITEMS.find(i => i.id === ch.equip.armor);
  if (arm) { x.fillStyle = arm.col || '#8a8f9a'; x.strokeStyle = shade(arm.col || '#8a8f9a', -0.4); x.lineWidth = 0.8; x.beginPath(); x.ellipse(-tw - 1, -7.5, 4.2, 3, -0.3, 0, 7); x.ellipse(tw + 1, -7.5, 4.2, 3, 0.3, 0, 7); x.fill(); x.stroke(); x.fillRect(-tw + 1, -8, tw * 2 - 2, 2.2); }
  // arms
  x.fillStyle = oc; x.fillRect(-tw - 3, -7, 3.2, 9); x.fillRect(tw - 0.2, -7, 3.2, 9);
  x.fillStyle = L.skin; x.beginPath(); x.arc(-tw - 1.4, 3, 1.9, 0, 7); x.arc(tw + 1.4, 3, 1.9, 0, 7); x.fill();
  if (race === 'relic' && ch.relic.object === 'watch') { x.fillStyle = ch.relic.col; x.fillRect(tw - 0.5, 0, 3.6, 2.2); }
  if (race === 'relic' && ch.relic.object === 'bracelet') { x.fillStyle = ch.relic.col; x.fillRect(-tw - 3.4, 0, 4, 2.2); x.fillRect(tw - 0.5, 0, 4, 2.2); }
  if (race === 'relic' && ch.relic.object === 'ring') { x.fillStyle = ch.relic.col; x.beginPath(); x.arc(tw + 1.4, 3, 1.2, 0, 7); x.fill(); }
  // head
  x.fillStyle = L.skin; x.beginPath(); x.ellipse(0, -16, 8, 8.5, 0, 0, 7); x.fill();
  // eyes (unless mask covers)
  const ey = -15.5, ex = fr * 1.2;
  const masked = race === 'mask';
  x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-3 + ex, ey, 1.9, 2.2, 0, 0, 7); x.ellipse(3 + ex, ey, 1.9, 2.2, 0, 0, 7); x.fill();
  x.fillStyle = L.eyeCol; x.beginPath(); x.arc(-3 + ex + fr * 0.5, ey + 0.3, 1.25, 0, 7); x.arc(3 + ex + fr * 0.5, ey + 0.3, 1.25, 0, 7); x.fill();
  if (L.face === 'Stern') { x.strokeStyle = '#222'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(-5 + ex, -18.6); x.lineTo(-1.5 + ex, -17.6); x.moveTo(5 + ex, -18.6); x.lineTo(1.5 + ex, -17.6); x.stroke(); }
  if (L.face === 'Bright') { x.fillStyle = '#ff9ab0'; x.globalAlpha = 0.6; x.beginPath(); x.arc(-5, -13, 1.4, 0, 7); x.arc(5, -13, 1.4, 0, 7); x.fill(); x.globalAlpha = 1; }
  if (L.face === 'Scar') { x.strokeStyle = '#a0464a'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(1.5 + ex, -20); x.lineTo(4.5 + ex, -12); x.stroke(); }
  if (L.face === 'Freckles') { x.fillStyle = '#a86a4a'; [[-5, -13], [-4, -12], [4, -13], [5, -12]].forEach(([a, b]) => x.fillRect(a, b, 0.8, 0.8)); }
  if (L.face === 'Markings') { x.fillStyle = race === 'light' ? ch.light.col : '#c43030'; x.fillRect(-6.5, -14, 2.4, 0.9); x.fillRect(4.2, -14, 2.4, 0.9); }
  x.fillStyle = '#6a3a3a'; x.fillRect(-1.2 + ex, -11.6, 2.4, 0.8);
  if (masked) drawMaskFragment(x, ch, fr);
  // hair front
  drawHair(x, L, fr);
  if (cos.hat) drawHat(x, cosById(cos.hat), fr, t);
  // accessory
  drawAcc(x, L, fr, ch);
  if (race === 'relic' && ch.relic.object === 'glasses') { x.strokeStyle = ch.relic.col; x.lineWidth = 1; x.strokeRect(-5.2 + ex, -17.6, 4.2, 3.6); x.strokeRect(1 + ex, -17.6, 4.2, 3.6); }
  // halo
  if (form === 'halcyon') drawHalo(x, ch.light.halo, ch.light.col, t);
  // weapon
  drawWeapon(x, ch, face, t, form, o.swing || 0);
  if (form === 'release') drawReleaseFront(x, ch, t);
  x.restore();
}
function drawHair(x, L, fr) {
  x.fillStyle = L.hairCol;
  switch (L.hair) {
    case 'Spiky': x.beginPath(); x.moveTo(-9, -15); for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; x.lineTo(Math.cos(a) * 12, -16 + Math.sin(a) * 12); x.lineTo(Math.cos(a + 0.26) * 8, -16 + Math.sin(a + 0.26) * 8); } x.lineTo(9, -15); x.fill(); break;
    case 'Long': case 'Bob': x.beginPath(); x.arc(0, -17, 8.8, Math.PI, 0); x.lineTo(8.8, L.hair === 'Bob' ? -10 : -6); x.lineTo(6.5, -14); x.lineTo(-6.5, -14); x.lineTo(-8.8, L.hair === 'Bob' ? -10 : -6); x.fill(); break;
    case 'Ponytail': case 'Twin tails': x.beginPath(); x.arc(0, -17, 8.6, Math.PI, 0); x.lineTo(7, -15); x.lineTo(-7, -15); x.fill(); break;
    case 'Buzz': x.beginPath(); x.arc(0, -17.5, 8.2, Math.PI * 1.05, -0.05 * Math.PI); x.fill(); break;
    case 'Messy': x.beginPath(); x.arc(0, -18, 9.4, Math.PI * 0.95, 0.05 * Math.PI); x.fill(); for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(-7 + i * 3.5, -15.5 + (i % 2) * 1.5, 2.3, 0, 7); x.fill(); } break;
    case 'Swept back': x.beginPath(); x.ellipse(-fr * 2, -19, 9.5, 6.5, -fr * 0.25, Math.PI, 0); x.fill(); x.fillRect(-8, -19, 16, 2); break;
  }
}
function drawAcc(x, L, fr, ch) {
  const ex = fr * 1.2;
  switch (L.acc) {
    case 'Headband': x.fillStyle = '#e9e9f0'; x.fillRect(-8.4, -20, 16.8, 2.2); x.fillRect(-fr * 9, -20, 3, 6); break;
    case 'Glasses': x.strokeStyle = '#222'; x.lineWidth = 0.9; x.strokeRect(-5.2 + ex, -17.6, 4.2, 3.4); x.strokeRect(1 + ex, -17.6, 4.2, 3.4); break;
    case 'Scarf': x.fillStyle = '#c43030'; x.fillRect(-8, -9.5, 16, 3); x.fillRect(-fr * 6, -9, 3, 8); break;
    case 'Earring': x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(-fr * 8, -12.5, 1.1, 0, 7); x.fill(); break;
    case 'Eyepatch': x.fillStyle = '#111'; x.beginPath(); x.ellipse(-3 + ex, -15.5, 2.6, 2.6, 0, 0, 7); x.fill(); x.fillRect(-8, -18.5, 16, 0.8); break;
    case 'Hairpin': x.fillStyle = '#ff6fa8'; x.beginPath(); x.arc(fr * 5.5, -20, 1.8, 0, 7); x.fill(); break;
    case 'Bandages': x.fillStyle = '#efe9da'; x.fillRect(-8, -13, 16, 1.6); x.fillRect(4, -20, 2.4, 6); break;
  }
}
function drawMaskFragment(x, ch, fr) {
  const M = ch.mask; x.fillStyle = '#f4f1e8';
  x.beginPath(); x.moveTo(-8, -20); x.quadraticCurveTo(-fr * 2, -24, 1, -18); x.lineTo(-1, -12); x.quadraticCurveTo(-6, -11, -8, -14); x.closePath(); x.fill();
  x.fillStyle = M.markCol; if (M.marks !== 'None') x.fillRect(-6, -17, 4, 1);
  x.fillStyle = '#222'; x.beginPath(); x.arc(-3 + fr * 1.2, -15.5, 1.3, 0, 7); x.fill();
}
function drawWeapon(x, ch, face, t, form, swing) {
  x.save(); x.translate(0, -3); x.rotate(face + swing);
  const race = ch.race;
  if (race === 'blade') {
    const B = ch.blade, rel = form === 'unsheathe' || form === 'ascend', col = rel ? ELEMENTS[B.element].col : B.bladeCol;
    const shape = rel ? B.shape : 'longblade';
    x.strokeStyle = '#2a2a33'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(6, 0); x.lineTo(11, 0); x.stroke();
    // guard
    x.fillStyle = '#c9a24a';
    if (B.hilt === 'Ring guard') { x.beginPath(); x.arc(11.5, 0, 2.4, 0, 7); x.fill(); }
    else if (B.hilt === 'Square guard') x.fillRect(10.5, -2.6, 2, 5.2);
    else if (B.hilt === 'Flower guard') { for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(11.5 + Math.cos(i * 1.26) * 1.7, Math.sin(i * 1.26) * 1.7, 1.2, 0, 7); x.fill(); } }
    else if (B.hilt === 'Cross guard') x.fillRect(11, -4, 1.6, 8);
    x.strokeStyle = col; x.fillStyle = col;
    if (rel) { x.shadowColor = col; x.shadowBlur = 8; }
    if (shape === 'longblade') { x.lineWidth = 2.2; x.beginPath(); x.moveTo(12, 0); x.quadraticCurveTo(24, -1.5, rel ? 36 : 30, -3); x.stroke(); }
    if (shape === 'twin') { x.lineWidth = 2; x.beginPath(); x.moveTo(12, 0); x.lineTo(27, -2); x.stroke(); x.beginPath(); x.moveTo(8, 4); x.lineTo(22, 6); x.stroke(); }
    if (shape === 'scythe') { x.lineWidth = 1.6; x.beginPath(); x.moveTo(12, 0); x.lineTo(34, 0); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(30, 10, 11, -Math.PI / 2, -0.1); x.stroke(); }
    if (shape === 'chain') { x.lineWidth = 1; x.setLineDash([2, 2]); x.beginPath(); x.moveTo(12, 0); x.lineTo(36, 2); x.stroke(); x.setLineDash([]); x.beginPath(); x.moveTo(36, 2); x.lineTo(46, -1); x.lineTo(36, -3); x.fill(); }
    if (shape === 'greatsword') { x.beginPath(); x.moveTo(12, -3.5); x.lineTo(38, -4.5); x.lineTo(42, 0); x.lineTo(38, 4.5); x.lineTo(12, 3.5); x.fill(); }
    x.shadowBlur = 0;
  } else if (race === 'mask') {
    if (ch.mask.stage >= 5) { x.strokeStyle = ch.mask.bladeCol; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 0); x.lineTo(30, -2); x.stroke(); }
  } else if (race === 'light') {
    const L = ch.light, c = L.col; x.strokeStyle = c; x.fillStyle = c; x.shadowColor = c; x.shadowBlur = 8;
    if (L.weapon === 'bow') { x.lineWidth = 2; x.beginPath(); x.arc(10, 0, 12, -1.2, 1.2); x.stroke(); x.lineWidth = 0.6; x.beginPath(); x.moveTo(10 + Math.cos(-1.2) * 12, Math.sin(-1.2) * 12); x.lineTo(10 + Math.cos(1.2) * 12, Math.sin(1.2) * 12); x.stroke(); }
    if (L.weapon === 'gun') { x.fillRect(8, -5, 11, 3); x.fillRect(8, 2, 11, 3); }
    if (L.weapon === 'blade') { x.lineWidth = 2.5; x.beginPath(); x.moveTo(9, 0); x.lineTo(32, 0); x.stroke(); }
    if (L.weapon === 'cannon') { x.fillRect(6, -3, 26, 6); x.fillRect(4, -5, 6, 10); }
    x.shadowBlur = 0;
  } else if (race === 'relic') {
    const R_ = ch.relic, c = R_.col, cons = constructCol(R_.construct, c);
    if (R_.object === 'sword') { x.strokeStyle = cons; x.lineWidth = 2.4; x.shadowColor = c; x.shadowBlur = 6; x.beginPath(); x.moveTo(10, 0); x.lineTo(form ? 40 : 30, 0); x.stroke(); x.shadowBlur = 0; }
    if (R_.object === 'phone') { x.fillStyle = '#222'; x.fillRect(9, -3, 5, 7); x.fillStyle = c; x.fillRect(9.8, -2.2, 3.4, 5); }
  }
  x.restore();
}
function constructCol(kind, c) { return kind === 'Crystal' ? '#bff4ff' : kind === 'Shadow' ? '#3a2f55' : kind === 'Neon' ? '#ff4fd8' : '#d8dde6'; }
function drawWings(x, kind, col, t) {
  x.save(); x.fillStyle = hexA(col, 0.6); x.strokeStyle = col; x.lineWidth = 1;
  const flap = Math.sin(t * 5) * 0.12;
  for (const sd of [-1, 1]) {
    x.save(); x.scale(sd, 1); x.rotate(flap);
    if (kind === 'Feather') { for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(10 + i * 4, -14 + i * 3, 3, 12, 0.9 + i * 0.12, 0, 7); x.fill(); } }
    if (kind === 'Shard') { for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(8, -8); x.lineTo(24 + i * 5, -22 + i * 9); x.lineTo(14 + i * 3, -4 + i * 4); x.fill(); } }
    if (kind === 'Ribbon') { x.beginPath(); x.moveTo(6, -8); x.bezierCurveTo(30, -30, 30, 10, 14, 16); x.lineWidth = 4; x.strokeStyle = hexA(col, 0.8); x.stroke(); }
    if (kind === 'Ring') { x.beginPath(); x.ellipse(18, -10, 12, 6, 0.5, 0, 7); x.lineWidth = 2.5; x.stroke(); }
    x.restore();
  }
  x.restore();
}
function drawHalo(x, kind, col, t) {
  x.save(); x.strokeStyle = col; x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 10; x.lineWidth = 1.6; x.translate(0, -30);
  if (kind === 'Ring') { x.beginPath(); x.ellipse(0, 0, 9, 3, 0, 0, 7); x.stroke(); }
  if (kind === 'Crown') { x.beginPath(); for (let i = 0; i < 5; i++) { x.moveTo(-8 + i * 4, 2); x.lineTo(-6 + i * 4, -4); x.lineTo(-4 + i * 4, 2); } x.stroke(); }
  if (kind === 'Cross') { x.fillRect(-1, -6, 2, 12); x.fillRect(-6, -2, 12, 2); }
  if (kind === 'Star') { x.rotate(t); x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 8, a = i * Math.PI / 5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); }
  x.restore();
}
function drawRelicArmor(x, ch, tw, t, form) {
  const c = constructCol(ch.relic.construct, ch.relic.col), g = ch.relic.col;
  x.fillStyle = hexA(c, 0.92); x.strokeStyle = g; x.lineWidth = 1;
  x.beginPath(); x.moveTo(-tw - 3, -9); x.lineTo(tw + 3, -9); x.lineTo(tw, 4); x.lineTo(-tw, 4); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.arc(0, -3, 2.5, 0, 7); x.fillStyle = g; x.fill();
  if (form === 'total') { x.globalAlpha = 0.7; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; x.beginPath(); x.arc(Math.cos(a) * 18, -6 + Math.sin(a) * 9, 2.5, 0, 7); x.fill(); } x.globalAlpha = 1; }
}
function drawReleaseBack(x, ch, t) {
  const f = ch.mask.form, c = ch.mask.auraCol;
  x.fillStyle = ch.mask.eclipse ? '#111' : shade(ch.mask.bodyCol, 0.2);
  if (f === 'bat' || f === 'moth') { for (const sd of [-1, 1]) { x.save(); x.scale(sd, 1); x.rotate(Math.sin(t * 6) * 0.15); x.beginPath(); x.moveTo(6, -8); x.quadraticCurveTo(30, -26, 32, 4); x.quadraticCurveTo(20, -2, 8, 4); x.fill(); x.restore(); } }
  if (f === 'serpent' || f === 'panther') { x.strokeStyle = x.fillStyle; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 8); x.quadraticCurveTo(16 * Math.sin(t * 3), 22, -10, 26); x.stroke(); }
  if (ch.mask.eclipse) { x.fillStyle = hexA(c, 0.25); x.beginPath(); x.arc(0, -8, 30, 0, 7); x.fill(); }
}
function drawReleaseFront(x, ch, t) {
  const f = ch.mask.form, c = '#f4f1e8';
  x.fillStyle = c; x.strokeStyle = c;
  if (f === 'panther') { x.beginPath(); x.moveTo(-7, -22); x.lineTo(-4, -29); x.lineTo(-1, -23); x.moveTo(7, -22); x.lineTo(4, -29); x.lineTo(1, -23); x.fill(); }
  if (f === 'ram') { x.lineWidth = 2.5; x.beginPath(); x.arc(-8, -20, 4, Math.PI * 0.5, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(8, -20, 4, Math.PI, Math.PI * 2.5); x.stroke(); }
  if (f === 'mantis') { x.lineWidth = 2; x.beginPath(); x.moveTo(-11, -4); x.lineTo(-20, -16); x.lineTo(-16, 4); x.moveTo(11, -4); x.lineTo(20, -16); x.lineTo(16, 4); x.stroke(); }
}
function drawBeast(x, ch, face, t, form) {
  const M = ch.mask, st = M.stage, body = M.bodyCol, fr = Math.cos(face) >= 0 ? 1 : -1;
  const sz = st === 2 ? 1.6 : st === 0 ? 0.95 : 1.05;
  x.save(); x.scale(sz, sz);
  if (form === 'rampage') { x.fillStyle = hexA(M.auraCol, 0.35); x.beginPath(); x.arc(0, -4, 22, 0, 7); x.fill(); }
  const run = Math.sin(t * 14);
  x.fillStyle = body;
  if (st <= 1 || st === 3) { // quadruped
    const len = st === 3 ? 15 : 13;
    x.fillRect(-9, 2, 3, 8 + run * 2); x.fillRect(6, 2, 3, 8 - run * 2); x.fillRect(-5, 3, 3, 7 - run * 2); x.fillRect(2, 3, 3, 7 + run * 2);
    x.beginPath(); x.ellipse(0, -1, len, 8, 0, 0, 7); x.fill();
    if (st === 3) { x.fillStyle = shade(body, 0.25); for (let i = -2; i <= 2; i++) { x.beginPath(); x.ellipse(i * 5, -6, 3, 2, 0, 0, 7); x.fill(); } }
    x.fillStyle = body; x.beginPath(); x.ellipse(fr * 12, -6, 7, 6.5, 0, 0, 7); x.fill();
    x.strokeStyle = body; x.lineWidth = 2.4; x.beginPath(); x.moveTo(-fr * 12, -2); x.quadraticCurveTo(-fr * 22, -10 + run * 3, -fr * 20, -16); x.stroke();
    drawBeastMask(x, M, fr * 13, -7, 1, fr);
  } else { // biped (colossus or sovereign)
    if (st === 2) { x.beginPath(); x.ellipse(0, -6, 13, 15, 0, 0, 7); x.fill(); x.fillRect(-9, 6, 6, 6); x.fillRect(3, 6, 6, 6); x.fillStyle = M.markCol; x.beginPath(); x.arc(0, -2, 2.2, 0, 7); x.fill(); drawBeastMask(x, M, 0, -18, 1.25, fr); }
    else { x.fillRect(-4, 2, 3, 10 + run); x.fillRect(1, 2, 3, 10 - run); x.beginPath(); x.ellipse(0, -5, 8, 10, 0, 0, 7); x.fill(); x.fillStyle = shade(body, 0.3); x.fillRect(-9, -10, 4, 8); x.fillRect(5, -10, 4, 8); x.strokeStyle = body; x.lineWidth = 2.2; x.beginPath(); x.moveTo(0, 6); x.quadraticCurveTo(-fr * 14, 14, -fr * 18, 6 + run * 3); x.stroke(); drawBeastMask(x, M, 0, -17, 1, fr); }
  }
  // claws
  x.strokeStyle = '#f4f1e8'; x.lineWidth = 1.1; const cl = M.claws === 'Long' ? 5 : M.claws === 'Hooked' ? 4 : 3;
  for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(fr * 10 + i * 1.5, 9); x.lineTo(fr * (10 + cl) + i * 1.5, 9 + (M.claws === 'Hooked' ? -2 : 2)); x.stroke(); }
  x.restore();
}
function drawBeastMask(x, M, cx, cy, k, fr) {
  x.save(); x.translate(cx, cy); x.scale(k, k);
  x.fillStyle = '#f4f1e8'; x.strokeStyle = '#b8b2a2'; x.lineWidth = 0.6;
  x.beginPath();
  if (M.mask === 'Skull') { x.ellipse(0, 0, 6.5, 6, 0, 0, 7); }
  if (M.mask === 'Beak') { x.moveTo(-6, -5); x.lineTo(6, -5); x.lineTo(fr * 11, 1); x.lineTo(6, 5); x.lineTo(-6, 5); x.closePath(); }
  if (M.mask === 'Fang') { x.ellipse(0, -1, 6.5, 5, 0, 0, 7); }
  if (M.mask === 'Plate') { x.rect(-6.5, -6, 13, 11); }
  if (M.mask === 'Crescent') { x.arc(0, 0, 7, 0.4, Math.PI * 2 - 0.4); x.lineTo(0, 0); }
  x.fill(); x.stroke();
  if (M.mask === 'Fang') { x.fillStyle = '#f4f1e8'; x.beginPath(); x.moveTo(-3, 3); x.lineTo(-2, 8); x.lineTo(-1, 3); x.moveTo(1, 3); x.lineTo(2, 8); x.lineTo(3, 3); x.fill(); }
  x.fillStyle = '#111'; x.beginPath(); x.ellipse(-2.4 + fr, -1, 1.5, 2, 0, 0, 7); x.ellipse(2.4 + fr, -1, 1.5, 2, 0, 0, 7); x.fill();
  x.fillStyle = M.markCol;
  if (M.marks === 'Stripes') { x.fillRect(-5, -4.5, 1.2, 4); x.fillRect(3.8, -4.5, 1.2, 4); }
  if (M.marks === 'Teardrops') { x.fillRect(-2.8 + fr, 1, 0.9, 3.5); x.fillRect(2 + fr, 1, 0.9, 3.5); }
  if (M.marks === 'Spirals') { x.strokeStyle = M.markCol; x.lineWidth = 0.7; x.beginPath(); x.arc(-3.5, 2.5, 1.5, 0, 5); x.stroke(); }
  if (M.marks === 'Jagged') { x.beginPath(); x.moveTo(-6, 2); x.lineTo(-3, 0); x.lineTo(0, 3); x.lineTo(3, 0); x.lineTo(6, 2); x.lineTo(6, 3); x.lineTo(-6, 3); x.fill(); }
  x.fillStyle = '#f4f1e8';
  if (M.horns === 'Ram') { x.strokeStyle = '#e8e2d0'; x.lineWidth = 2; x.beginPath(); x.arc(-6, -4, 3, Math.PI * 0.6, Math.PI * 1.9); x.stroke(); x.beginPath(); x.arc(6, -4, 3, Math.PI * 1.1, Math.PI * 2.4); x.stroke(); }
  if (M.horns === 'Spike') { x.beginPath(); x.moveTo(-4, -5); x.lineTo(-6, -13); x.lineTo(-2, -6); x.moveTo(4, -5); x.lineTo(6, -13); x.lineTo(2, -6); x.fill(); }
  if (M.horns === 'Crown') { x.beginPath(); for (let i = 0; i < 5; i++) { x.moveTo(-5 + i * 2.5, -5); x.lineTo(-4 + i * 2.5, -10 - (i % 2) * 2); x.lineTo(-3 + i * 2.5, -5); } x.fill(); }
  if (M.horns === 'Single') { x.beginPath(); x.moveTo(-1.5, -5); x.lineTo(0, -15); x.lineTo(1.5, -5); x.fill(); }
  x.restore();
}
function formColor(ch, form) {
  if (ch.race === 'blade') return form === 'burst' ? '#ffffff' : ch.blade.stage >= 2 && form === 'ascend' ? ch.blade.ascCol : ELEMENTS[ch.blade.element].col;
  if (ch.race === 'mask') return ch.mask.auraCol;
  if (ch.race === 'light') return ch.light.auraCol || ch.light.col;
  return ch.relic.col;
}
// ----- enemies -----
function drawEnemy(x, e, t) {
  const c = e.col, r = e.r;
  x.save(); x.translate(e.x, e.y);
  if (e.flash > 0) { x.globalAlpha = 0.6 + 0.4 * Math.sin(t * 60); }
  x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(0, r * 0.75, r * 0.9, r * 0.35, 0, 0, 7); x.fill();
  if (e.elite) { x.strokeStyle = '#ffc24a'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, r + 5 + Math.sin(t * 5) * 1.5, 0, 7); x.stroke(); }
  if (e.shield > 0) { x.strokeStyle = 'rgba(160,220,255,.85)'; x.lineWidth = 2.5; x.beginPath(); x.arc(0, 0, r + 3, 0, 7); x.stroke(); }
  const fr = e.face != null ? (Math.cos(e.face) >= 0 ? 1 : -1) : 1;
  const dark = shade(c, -0.35);
  x.fillStyle = c; x.strokeStyle = dark; x.lineWidth = 1.4;
  if (!(['grunt', 'runner', 'shooter', 'brute', 'charger', 'caster', 'swarm'].includes(e.t) && typeof drawCreature === 'function' && drawCreature(x, e, t, fr))) switch (e.t) {
    case 'grunt': x.beginPath(); x.moveTo(-r * 0.8, r * 0.7); x.quadraticCurveTo(-r, -r * 0.6, 0, -r); x.quadraticCurveTo(r, -r * 0.6, r * 0.8, r * 0.7); x.lineTo(r * 0.4, r * 0.4); x.lineTo(0, r * 0.8); x.lineTo(-r * 0.4, r * 0.4); x.closePath(); x.fill(); x.stroke(); maskFace(x, 0, -r * 0.35, r * 0.45, fr); break;
    case 'runner': x.beginPath(); x.ellipse(0, 0, r * 1.25, r * 0.7, 0, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.ellipse(fr * r, -r * 0.35, r * 0.55, r * 0.5, 0, 0, 7); x.fill(); maskFace(x, fr * r * 1.1, -r * 0.4, r * 0.35, fr); break;
    case 'shooter': x.beginPath(); x.arc(0, -r * 0.2, r, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(fr * 2, -r * 0.25, r * 0.5, 0, 7); x.fill(); x.fillStyle = '#c4204a'; x.beginPath(); x.arc(fr * 3.5, -r * 0.25, r * 0.25, 0, 7); x.fill(); break;
    case 'brute': x.beginPath(); x.roundRect ? x.roundRect(-r, -r * 0.9, r * 2, r * 1.8, r * 0.4) : x.rect(-r, -r * 0.9, r * 2, r * 1.8); x.fill(); x.stroke(); x.fillStyle = dark; x.fillRect(-r * 1.15, -r * 0.5, r * 0.4, r); x.fillRect(r * 0.75, -r * 0.5, r * 0.4, r); maskFace(x, 0, -r * 0.4, r * 0.4, fr); break;
    case 'charger': x.beginPath(); x.ellipse(0, 0, r, r * 0.85, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#f4f1e8'; x.beginPath(); x.moveTo(fr * r * 0.6, -r * 0.5); x.lineTo(fr * r * 1.5, -r * 0.9); x.lineTo(fr * r * 0.8, -r * 0.1); x.fill(); maskFace(x, fr * r * 0.3, -r * 0.2, r * 0.4, fr); break;
    case 'caster': x.beginPath(); x.moveTo(0, -r * 1.3); x.lineTo(r, r * 0.8); x.lineTo(-r, r * 0.8); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ffe36b'; x.beginPath(); x.arc(fr * 3, -r * 0.2, 2, 0, 7); x.fill(); break;
    case 'swarm': x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(fr * 2, -1, 1.6, 0, 7); x.fill(); break;
    case 'crystal': { x.fillStyle = '#fff6c8'; x.shadowColor = '#ffe27a'; x.shadowBlur = 14; x.beginPath(); x.moveTo(0, -r * 1.6); x.lineTo(r * 0.7, 0); x.lineTo(0, r * 0.6); x.lineTo(-r * 0.7, 0); x.closePath(); x.fill(); x.shadowBlur = 0; break; }
    case 'dummy': x.fillStyle = '#c8a26a'; x.fillRect(-3, -2, 6, r + 2); x.beginPath(); x.arc(0, -r * 0.5, r * 0.7, 0, 7); x.fill(); x.strokeStyle = '#7a5a3a'; x.stroke(); break;
    case 'clone': x.globalAlpha *= 0.55; drawBossBody(x, e.boss, t, fr); break;
    case 'decoy': x.globalAlpha *= 0.6; x.fillStyle = e.col; x.beginPath(); x.arc(0, -4, r, 0, 7); x.fill(); break;
  }
  if (e.boss && e.t !== 'clone') drawBossBody(x, e, t, fr);
  x.restore();
  // status icons & bar
  if (!e.boss && e.t !== 'decoy') {
    const w = Math.max(18, r * 2); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(e.x - w / 2, e.y - r - 10, w, 3.5);
    x.fillStyle = e.elite ? '#ffc24a' : '#ff5470'; x.fillRect(e.x - w / 2, e.y - r - 10, w * clamp(e.hp / e.maxHp, 0, 1), 3.5);
  }
  const st = e.st; let ix = e.x - r;
  const icon = (col) => { x.fillStyle = col; x.beginPath(); x.arc(ix, e.y - r - 15, 2.3, 0, 7); x.fill(); ix += 6; };
  if (st.burn) icon('#ff7a2e'); if (st.chill) icon('#9fe8ff'); if (st.frozen > 0) icon('#ffffff'); if (st.shock > 0) icon('#fff36b'); if (st.bleed) icon('#d0233a'); if (st.root > 0) icon('#5fd65f'); if (st.confuse > 0) icon('#ff8ad8'); if (st.mark > 0) icon('#ffc24a');
  if (st.frozen > 0) { x.fillStyle = 'rgba(190,240,255,.45)'; x.beginPath(); x.arc(e.x, e.y, r + 2, 0, 7); x.fill(); }
}
function maskFace(x, cx, cy, s, fr) {
  x.fillStyle = '#f4f1e8'; x.beginPath(); x.ellipse(cx, cy, s, s * 0.9, 0, 0, 7); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.arc(cx - s * 0.38 + fr * s * 0.15, cy, s * 0.22, 0, 7); x.arc(cx + s * 0.38 + fr * s * 0.15, cy, s * 0.22, 0, 7); x.fill();
}
function drawBossBody(x, e, t, fr) {
  const r = e.r, c = e.col, c2 = e.col2, k = e.kind;
  x.strokeStyle = shade(c, -0.4); x.lineWidth = 1.5;
  if (e.transformed) { x.fillStyle = hexA(c2, 0.3); x.beginPath(); x.arc(0, -r * 0.4, r * 1.6 + Math.sin(t * 6) * 2, 0, 7); x.fill(); }
  if (k === 'beast' || k === 'giant') {
    x.fillStyle = c; x.beginPath(); x.ellipse(0, 0, r * 1.2, r * 0.85, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = c2; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(i * r * 0.3, -r * 0.7); x.lineTo(i * r * 0.3 + 3, -r * 1.15); x.lineTo(i * r * 0.3 + 6, -r * 0.7); x.fill(); }
    x.fillStyle = c; x.beginPath(); x.ellipse(fr * r * 0.95, -r * 0.45, r * 0.55, r * 0.5, 0, 0, 7); x.fill();
    maskFace(x, fr * r * 1.05, -r * 0.5, r * 0.42, fr);
    x.fillStyle = c2; x.beginPath(); x.arc(fr * r * 0.85 - 4, -r * 0.5 - 1, r * 0.08, 0, 7); x.fill();
    return;
  }
  // humanoid boss
  x.fillStyle = shade(c2, -0.2); x.beginPath(); x.moveTo(-r * 0.8, -r * 0.5); x.lineTo(r * 0.8, -r * 0.5); x.lineTo(r * 1.1, r * 0.9); x.lineTo(-r * 1.1, r * 0.9); x.closePath(); x.fill(); // cape
  x.fillStyle = c; x.beginPath(); x.moveTo(-r * 0.6, -r * 0.55); x.lineTo(r * 0.6, -r * 0.55); x.lineTo(r * 0.55, r * 0.6); x.lineTo(-r * 0.55, r * 0.6); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#e8cdb4'; x.beginPath(); x.arc(0, -r * 0.85, r * 0.38, 0, 7); x.fill();
  x.fillStyle = c2; x.beginPath(); x.arc(0, -r * 0.98, r * 0.4, Math.PI, 0); x.fill();
  x.fillStyle = '#111'; x.fillRect(-r * 0.18 + fr * 2, -r * 0.88, 2, 2); x.fillRect(r * 0.12 + fr * 2, -r * 0.88, 2, 2);
  x.save(); x.rotate(e.face || 0);
  if (k === 'sword') { x.strokeStyle = '#e8eef8'; x.lineWidth = 3; x.beginPath(); x.moveTo(r * 0.5, 0); x.lineTo(r * 1.9, -2); x.stroke(); }
  if (k === 'archer') { x.strokeStyle = c2; x.lineWidth = 2.5; x.beginPath(); x.arc(r * 0.6, 0, r * 0.8, -1.2, 1.2); x.stroke(); }
  if (k === 'caster') { x.fillStyle = c2; x.fillRect(r * 0.4, -r * 0.35, r * 0.6, r * 0.7); }
  x.restore();
  if (k === 'caster') { x.strokeStyle = hexA(c2, 0.9); x.lineWidth = 1.5; x.beginPath(); x.ellipse(0, -r * 1.45, r * 0.5, r * 0.15, 0, 0, 7); x.stroke(); }
  bossDeco(x, e, t, r);
  if (k === 'collector') { x.fillStyle = c2; for (let i = 0; i < 4; i++) { const a = t * 1.6 + i * Math.PI / 2; x.fillRect(Math.cos(a) * r * 1.5 - 3, -r * 0.3 + Math.sin(a) * r * 0.6 - 3, 6, 6); } }
}
// boss portrait for the intro card
function drawBossPortrait(cv, id) {
  const b = BOSSES[id], x = cv.getContext('2d'), W = cv.width, H = cv.height;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, shade(b.col2, -0.5)); g.addColorStop(1, '#07070c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = hexA(b.col, 0.25); x.lineWidth = 3; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(W * 0.6, H * 0.5); x.lineTo(W * 0.6 + Math.cos(i * 0.45) * W, H * 0.5 + Math.sin(i * 0.45) * W); x.stroke(); }
  x.save(); x.translate(W * 0.62, H * 0.64); x.scale(W / 70, W / 70);
  drawBossBody(x, { r: 20, col: b.col, col2: b.col2, kind: b.kind, face: Math.PI, transformed: false }, 0, -1);
  x.restore();
}
function hexA(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }

const COS_MAP = {}; function cosById(id) { if (!COS_MAP[id]) { const c = COSMETICS.find(q => q.id === id); if (c) COS_MAP[id] = c; } return COS_MAP[id]; }
function drawCape(x, c, bw, t, moving) {
  if (!c) return; const sway = Math.sin(t * (moving ? 9 : 2.5)) * (moving ? 3 : 1.2), len = c.style === 'short' ? 12 : 20;
  x.fillStyle = c.col; if (c.glow) { x.shadowColor = c.glow; x.shadowBlur = 10; }
  x.beginPath(); x.moveTo(-9 * bw, -8); x.lineTo(9 * bw, -8);
  if (c.style === 'tatter') { x.lineTo(11 * bw + sway, -8 + len); for (let i = 0; i < 5; i++) x.lineTo(11 * bw - (i + 0.5) * 4.4 * bw + sway, -8 + len - (i % 2 ? 5 : 0)); x.lineTo(-11 * bw + sway, -8 + len); }
  else { x.quadraticCurveTo(13 * bw + sway, -8 + len * 0.6, 10 * bw + sway, -8 + len); x.lineTo(-10 * bw + sway, -8 + len); x.quadraticCurveTo(-13 * bw + sway, -8 + len * 0.6, -9 * bw, -8); }
  x.closePath(); x.fill(); x.shadowBlur = 0;
  x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(-9 * bw, -8, 18 * bw, 2);
}
function drawHat(x, c, fr, t) {
  if (!c) return; x.fillStyle = c.col; x.strokeStyle = shade(c.col, -0.4); x.lineWidth = 0.8;
  switch (c.style) {
    case 'bandana': x.fillRect(-8.6, -21, 17.2, 3.2); x.beginPath(); x.moveTo(-fr * 8, -20); x.lineTo(-fr * 13, -17 + Math.sin(t * 6) * 1.5); x.lineTo(-fr * 12, -21); x.fill(); break;
    case 'wide': x.beginPath(); x.ellipse(0, -21, 15, 4, 0, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.ellipse(0, -24, 8, 5, 0, Math.PI, 0); x.fill(); x.fillStyle = '#c43030'; x.fillRect(-8, -23, 16, 1.6); break;
    case 'hood': x.beginPath(); x.arc(0, -17, 10.2, Math.PI * 0.95, Math.PI * 0.05, false); x.lineTo(8, -10); x.lineTo(-8, -10); x.closePath(); x.globalAlpha = 0.95; x.fill(); x.globalAlpha = 1; x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, -15, 6.5, 6, 0, Math.PI, 0); x.fill(); break;
    case 'kasa': x.beginPath(); x.moveTo(-16, -19); x.lineTo(0, -30); x.lineTo(16, -19); x.closePath(); x.fill(); x.stroke(); x.strokeStyle = shade(c.col, -0.25); for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(0, -30); x.lineTo(i * 6, -19); x.stroke(); } break;
    case 'circlet': x.lineWidth = 1.4; x.strokeStyle = c.col; x.beginPath(); x.ellipse(0, -20, 8.6, 2.4, 0, 0, Math.PI); x.stroke(); x.fillStyle = '#7ff0ff'; x.beginPath(); x.arc(0, -18.2, 1.4, 0, 7); x.fill(); break;
    case 'fox': x.save(); x.translate(fr * 7, -20); x.rotate(fr * 0.5); x.beginPath(); x.ellipse(0, 0, 5, 4, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(-4, -2); x.lineTo(-3, -7); x.lineTo(-1, -3); x.moveTo(4, -2); x.lineTo(3, -7); x.lineTo(1, -3); x.fill(); x.fillStyle = '#c43030'; x.fillRect(-3, -1, 2, 0.8); x.fillRect(1, -1, 2, 0.8); x.restore(); break;
    case 'horns': x.beginPath(); x.ellipse(0, -20, 9, 4.2, 0, Math.PI, 0); x.fill(); x.fillStyle = '#e8e2d0'; x.beginPath(); x.moveTo(-6, -22); x.quadraticCurveTo(-13, -25, -12, -32); x.lineTo(-8, -23); x.moveTo(6, -22); x.quadraticCurveTo(13, -25, 12, -32); x.lineTo(8, -23); x.fill(); break;
    case 'crown': x.shadowColor = c.col; x.shadowBlur = 8; x.beginPath(); x.moveTo(-7, -21); for (let i = 0; i < 5; i++) { x.lineTo(-7 + i * 3.5 + 1.75, -27 - (i % 2 ? 0 : 2)); x.lineTo(-7 + (i + 1) * 3.5, -22); } x.closePath(); x.fill(); x.shadowBlur = 0; break;
  }
}

function bossDeco(x, e, t, r) {
  const B = BOSSES[e.bid || ''] || {}, d = B.deco, id = e.bid;
  if (d === 'lanterns') for (let i = 0; i < 5; i++) { const a = t * 1.3 + i * 1.256; x.fillStyle = '#ff9b5a'; x.shadowColor = '#ffb36b'; x.shadowBlur = 10; x.beginPath(); x.ellipse(Math.cos(a) * r * 1.8, -r * 0.4 + Math.sin(a) * r * 0.7, 3.5, 5, 0, 0, 7); x.fill(); x.shadowBlur = 0; }
  if (d === 'strings') { x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 0.6; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(i * 4, -r * 0.2); x.lineTo(i * 18, r * 1.6 + Math.sin(t * 3 + i) * 4); x.stroke(); } }
  if (d === 'blank') { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(0, -r * 0.85, r * 0.4, 0, 7); x.fill(); }
  if (d === 'junk') { x.fillStyle = '#5a6470'; x.fillRect(-r * 0.9, -r * 0.6, r * 0.6, r * 0.5); x.fillStyle = '#8a6a3a'; x.fillRect(r * 0.3, -r * 0.2, r * 0.5, r * 0.5); x.fillStyle = '#ff8a2e'; x.beginPath(); x.arc(0, -r * 0.3, r * 0.15, 0, 7); x.fill(); }
  if (id === 'gorrow') { x.fillStyle = '#c43030'; x.fillRect(-r * 0.5, -r * 0.6, r, r * 0.18); x.fillRect(r * 0.3, -r * 0.6, r * 0.15, r * 0.9 + Math.sin(t * 5) * 2); }
  if (id === 'saye') { x.fillStyle = '#cff6ff'; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(i * 4 - 2, -r * 1.2); x.lineTo(i * 4, -r * 1.5 - (i % 2 ? 0 : 3)); x.lineTo(i * 4 + 2, -r * 1.2); x.fill(); } }
  if (id === 'tallow') { x.fillStyle = '#ffe7a8'; x.beginPath(); x.arc(0, -r * 0.1, r * 0.3, 0, 7); x.fill(); x.strokeStyle = '#3a3a5a'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, -r * 0.1); x.lineTo(Math.cos(t * 2) * r * 0.22, -r * 0.1 + Math.sin(t * 2) * r * 0.22); x.stroke(); }
  if (id === 'crane') { x.fillStyle = '#111'; x.fillRect(-r * 0.32, -r * 1.75, r * 0.64, r * 0.55); x.fillRect(-r * 0.5, -r * 1.25, r, r * 0.1); }
  if (id === 'morrow') { x.fillStyle = '#d0233a'; x.fillRect(-r * 0.25, -r * 0.2, r * 0.5, r * 0.6); }
  if (id === 'vesper' || id === 'pale') { x.fillStyle = e.col2; x.beginPath(); x.moveTo(-r * 0.4, -r * 1.2); x.lineTo(-r * 0.6, -r * 1.7); x.lineTo(-r * 0.15, -r * 1.25); x.moveTo(r * 0.4, -r * 1.2); x.lineTo(r * 0.6, -r * 1.7); x.lineTo(r * 0.15, -r * 1.25); x.fill(); }
}
