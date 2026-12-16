// Rigid character parts: weapons (socketed to the hands), hollow masks and accessories.
// Everything is built in socket / bone space and gets its own outline hull.
import * as THREE from 'three';
import { charMat, outlineMat, lineColorFor } from './rig_toon.js';

const ownLine = (mesh, col, w = 1) => {
  const g = mesh.geometry; if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!g.attributes.outlineNormal) {
    // smooth outline normals across split vertices
    const map = new Map(), acc = new Float32Array(n * 3), ids = new Int32Array(n), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 3000)}_${Math.round(P.getY(i) * 3000)}_${Math.round(P.getZ(i) * 3000)}`; let id = map.get(k); if (id === undefined) { id = map.size; map.set(k, id); } ids[i] = id; }
    const sum = new Float32Array(map.size * 3); for (let i = 0; i < n; i++) { sum[ids[i] * 3] += N.getX(i); sum[ids[i] * 3 + 1] += N.getY(i); sum[ids[i] * 3 + 2] += N.getZ(i); }
    for (let i = 0; i < n; i++) { const x = sum[ids[i] * 3], y = sum[ids[i] * 3 + 1], z = sum[ids[i] * 3 + 2], l = Math.hypot(x, y, z) || 1; acc[i * 3] = x / l; acc[i * 3 + 1] = y / l; acc[i * 3 + 2] = z / l; }
    g.setAttribute('outlineNormal', new THREE.BufferAttribute(acc, 3));
  }
  g.setAttribute('outlineWidth', new THREE.BufferAttribute(new Float32Array(n).fill(w), 1));
  const lc = new Float32Array(n * 3), c = new THREE.Color(col); for (let i = 0; i < n; i++) c.toArray(lc, i * 3);
  g.setAttribute('lineColor', new THREE.BufferAttribute(lc, 3));
  const o = new THREE.Mesh(g, outlineMat(0.0032)); o.userData.isOutline = true; o.userData.noOutline = true; o.raycast = () => {}; o.castShadow = false;
  mesh.add(o); return mesh;
};
export function rigidMesh(geo, mat, opts = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  const m0 = Array.isArray(mat) ? mat[0] : mat;
  if (opts.line !== false && !m0.transparent) ownLine(m, opts.lineColor || lineColorFor('#' + m0.color.getHexString(), m0.userData.kind), opts.lineW ?? 1);
  m.userData.noOutline = true; // has its own hull; keep render.js addOutlines away
  return m;
}
const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };

// ---------------- blades ----------------
// curved blade along -Z, edge toward +X. Two materials: steel body + bright edge (hamon).
function bladeGeo(len, wid, thick, curve, { tip = 0.1, back = 0, serr = 0, zig = 0 } = {}) {
  const segs = 24, P = [], idx = [], groups = [[], []];
  const ring = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, z = -t * len;
    const bend = -curve * Math.sin(t * Math.PI * 0.5) * len * 0.12; // spine-side sweep (sori)
    let w = wid * (t > 1 - tip ? Math.max(0.02, (1 - t) / tip) ** 0.8 : 1 - t * 0.12) + (back * Math.sin(t * Math.PI));
    if (serr) w *= 1 + serr * (((i % 3) === 0) ? 1 : 0) * (t < 0.9 ? 1 : 0);
    const zz = zig ? Math.sin(i * 1.9) * zig * wid : 0;
    const th = thick * (t > 1 - tip ? Math.max(0.15, (1 - t) / tip) : 1);
    const ex = bend + w * 0.55 + zz, sx = bend - w * 0.45, rx = bend + w * 0.12;
    const tipCut = t > 1 - tip ? (t - (1 - tip)) / tip : 0;
    ring.push([[ex, 0, z - tipCut * 0.02], [rx, th, z], [sx, th * 0.7, z], [sx, -th * 0.7, z], [rx, -th, z]]);
  }
  const faceMat = [1, 0, 0, 0, 1];
  const quads = [[], []];
  for (let i = 0; i < segs; i++) for (let k = 0; k < 5; k++) {
    const a = ring[i][k], b = ring[i][(k + 1) % 5], c = ring[i + 1][(k + 1) % 5], d = ring[i + 1][k];
    quads[faceMat[k]].push(a, d, c, a, c, b);
  }
  const r0 = ring[0]; quads[0].push(r0[0], r0[1], r0[2], r0[0], r0[2], r0[3], r0[0], r0[3], r0[4]);
  // two geometries (steel body, bright edge): single-material meshes so game code can clone materials
  const out = quads.map((q) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3)); g.computeVertexNormals(); return g; });
  out.translate = (x, y, z) => { out.forEach((g) => g.translate(x, y, z)); return out; };
  return out;
}
function hiltGeo(len, r, z0 = 0) { const g = new THREE.CylinderGeometry(r, r * 1.08, len, 8, 1); g.rotateX(Math.PI / 2); g.scale(1, 0.78, 1); g.translate(0, 0, z0 + len / 2); return g; }

export function buildWeaponMesh(id, J, ch, opts = {}) {
  const w = J.weapon, off = J.offhand;
  const g = new THREE.Group(); g.name = 'weaponMesh'; w.add(g);
  const g2 = new THREE.Group(); g2.name = 'offhandMesh'; off.add(g2);
  const metal = ch('metal'), glow = ch('glow'), blk = ch('black'), edgeM = ch('edge');
  const rel = opts.release || 0, race = opts.race || 'soul_reaper', elemCol = opts.elemColor;
  const accent = ch('cloth_accent');
  let tipLen = 1.0;
  const add = (m, parent = g) => { parent.add(m); return m; };
  // the socket's +Z points back toward the pommel; the grip is centred at 0
  const katana = ({ len = 0.98, wid = 0.034, curve = 0.5, guard = 'round', bladeM = metal, edge = edgeM, hiltM = blk, hiltLen = 0.26, parent = g, tsubaM = metal } = {}) => {
    add(rigidMesh(hiltGeo(hiltLen, 0.016, -0.04), hiltM), parent);
    // ray-skin diamonds on the wrap
    const dm = ch('cloth_secondary');
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(rigidMesh(at(new THREE.Mesh(new THREE.OctahedronGeometry(0.008, 0)), s * 0.0125, 0, -0.01 + i * 0.05).geometry.clone().scale(0.5, 1, 1.4).translate(s * 0.0128, 0, -0.01 + i * 0.05), dm, { line: false }), parent);
    // pommel cap
    add(rigidMesh(at(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 8)), 0, 0, hiltLen - 0.035, Math.PI / 2).geometry.clone().rotateX(Math.PI / 2).translate(0, 0, hiltLen - 0.035), tsubaM), parent);
    // guard
    let gg;
    if (guard === 'round') { gg = new THREE.CylinderGeometry(0.046, 0.046, 0.012, 16); gg.rotateX(Math.PI / 2); gg.scale(1, 0.85, 1); }
    else if (guard === 'square') { gg = new THREE.BoxGeometry(0.075, 0.06, 0.012); }
    else if (guard === 'star') { const sh = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.024 : 0.07; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } gg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); gg.translate(0, 0, -0.006); }
    else if (guard === 'hollow') { const sh = new THREE.Shape(); sh.moveTo(-0.05, -0.02); sh.lineTo(0.05, -0.035); sh.lineTo(0.035, 0.03); sh.lineTo(-0.035, 0.035); sh.closePath(); gg = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false }); gg.translate(0, 0, -0.007); }
    if (gg) { gg.translate(0, 0, -0.045); add(rigidMesh(gg, tsubaM), parent); }
    // habaki
    add(rigidMesh(new THREE.BoxGeometry(wid * 0.9, 0.014, 0.03).translate(0.002, 0, -0.065), ch('gold')), parent);
    const [bs, be] = bladeGeo(len, wid, 0.0055, curve).translate(0, 0, -0.05);
    const bm = rigidMesh(bs, bladeM); bm.userData.blade = true; add(bm, parent);
    const em = rigidMesh(be, edge, { lineColor: lineColorFor('#' + bladeM.color.getHexString(), 'metal') }); em.userData.blade = true; add(em, parent);
    return len + 0.05;
  };
  const isSR = race === 'soul_reaper';
  switch (id) {
    case 'wpn_zangetsu_cleaver': {
      add(rigidMesh(hiltGeo(0.3, 0.017, -0.05), ch('cloth_secondary')));
      const sh = new THREE.Shape(); sh.moveTo(-0.11, 0); sh.lineTo(0.13, 0); sh.lineTo(0.13, 1.18); sh.lineTo(0.04, 1.42); sh.lineTo(-0.11, 1.42); sh.closePath();
      const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 1 });
      bg.translate(0, 0, -0.006); bg.rotateX(-Math.PI / 2); bg.translate(0, 0, -0.06);
      add(rigidMesh(bg, metal)); add(rigidMesh(new THREE.BoxGeometry(0.02, 0.013, 1.34).translate(0.13, 0, -0.73), edgeM, { line: false }));
      // cloth tail streaming from the pommel
      const tail = rigidMesh(new THREE.PlaneGeometry(0.03, 0.5, 1, 4).translate(0, -0.25, 0), ch('cloth_secondary_ds'), { line: false }); at(tail, 0, 0, 0.25, 0.4, 0, 0); tail.userData.dangle = 1; add(tail);
      tipLen = 1.5; break;
    }
    case 'wpn_tensa_daito': tipLen = katana({ len: 1.0, wid: 0.03, curve: 0.2, guard: 'star', bladeM: ch('blackblade'), edge: ch('blackedge'), tsubaM: blk }); break;
    case 'wpn_sode_white': { tipLen = katana({ len: 0.96, wid: 0.034, curve: 0.45, guard: 'round', bladeM: ch('white'), edge: ch('white'), hiltM: ch('white'), tsubaM: ch('white') });
      const rib = rigidMesh(new THREE.PlaneGeometry(0.025, 0.55, 1, 4).translate(0, -0.27, 0), ch('white_ds'), { line: false }); at(rib, 0, 0, 0.22, 0.2, 0, 0); rib.userData.dangle = 1; add(rib); break; }
    case 'wpn_nodachi': tipLen = katana({ len: 1.38, wid: 0.036, curve: 0.6, guard: isSR ? 'round' : 'hollow', hiltLen: 0.34 }); break;
    case 'wpn_dual_blades': {
      tipLen = katana({ len: 0.6, wid: 0.03, curve: 0.3, guard: 'square', hiltLen: 0.16 });
      katana({ len: 0.6, wid: 0.03, curve: 0.3, guard: 'square', hiltLen: 0.16, parent: g2 }); break;
    }
    case 'wpn_spear': {
      add(rigidMesh(new THREE.CylinderGeometry(0.016, 0.016, 2.0, 8).rotateX(Math.PI / 2).translate(0, 0, 0.28), ch('wood')));
      { const [a, b] = bladeGeo(0.32, 0.05, 0.006, 0, { tip: 0.4 }).translate(-0.004, 0, -0.74); add(rigidMesh(a, metal)); add(rigidMesh(b, edgeM)); }
      add(rigidMesh(new THREE.CylinderGeometry(0.026, 0.02, 0.06, 8).rotateX(Math.PI / 2).translate(0, 0, -0.72), ch('gold')));
      const tas = rigidMesh(new THREE.ConeGeometry(0.03, 0.14, 6).translate(0, -0.07, 0), accent, { line: false }); at(tas, 0, -0.03, -0.68); tas.userData.dangle = 1; add(tas);
      tipLen = 1.08; break;
    }
    case 'wpn_quincy_bow': {
      // held in the LEFT hand (bow arm); a crescent of reishi with a glowing string
      const arcR = rel ? 0.62 : 0.48;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(arcR, 0.012, 5, 40, Math.PI * 0.86), glow);
      // limbs along the socket's -Z/+Z axis (through the fist), bowing toward +X (away from the archer)
      arc.rotation.set(0, Math.PI / 2, 0); arc.geometry.rotateZ(-Math.PI * 0.43); arc.geometry.translate(-arcR * 0.86, 0, 0);
      arc.userData.noOutline = true; g2.add(arc);
      const strG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.0, 0, -arcR * 0.97), new THREE.Vector3(0, 0, arcR * 0.97)]);
      const str = new THREE.Line(strG, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 })); str.position.x = -arcR * 0.25; g2.add(str);
      // cross-shaped grip
      add(rigidMesh(new THREE.BoxGeometry(0.03, 0.03, 0.12), ch('white')), g2);
      add(rigidMesh(new THREE.BoxGeometry(0.03, 0.09, 0.03).translate(0.02, 0, -0.02), ch('white')), g2);
      g.userData.bow = g2; tipLen = 0.4; break;
    }
    case 'wpn_seele_schneider': {
      add(rigidMesh(hiltGeo(0.2, 0.014, -0.02), ch('white')));
      add(rigidMesh(new THREE.BoxGeometry(0.05, 0.02, 0.02).translate(0, 0, -0.03), ch('white')));
      for (const gg of bladeGeo(0.9, 0.04, 0.003, 0, { tip: 0.08, serr: 0.25 }).translate(0, 0, -0.04)) { const bl = new THREE.Mesh(gg, glow); bl.userData.noOutline = true; bl.userData.blade = true; add(bl); }
      tipLen = 0.94; break;
    }
    case 'wpn_arrancar_claws': {
      for (const [parent, s] of [[g, 1], [g2, -1]]) for (let i = -1; i <= 1; i++) {
        const cg = new THREE.ConeGeometry(0.011, 0.24, 5); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, -0.12); cg.rotateY(-0.15 * s);
        add(rigidMesh(cg.translate(0.06, i * 0.022 - 0.01, 0.02 + Math.abs(i) * 0.01), ch('bone')), parent);
      }
      tipLen = 0.34; break;
    }
    case 'wpn_gauntlets': {
      for (const parent of [g, g2]) {
        add(rigidMesh(new THREE.BoxGeometry(0.1, 0.075, 0.12).translate(0.03, 0.005, 0), metal), parent);
        add(rigidMesh(new THREE.CylinderGeometry(0.05, 0.045, 0.16, 8).rotateZ(Math.PI / 2).translate(-0.09, 0, 0), ch('metal_dark')), parent);
      }
      tipLen = 0.15; break;
    }
    default: tipLen = katana({ guard: isSR ? 'round' : race === 'hollow' ? 'hollow' : 'square' });
  }
  // release looks: shikai grows and gains an elemental edge; bankai darkens and lengthens
  if (rel && !['wpn_quincy_bow', 'wpn_gauntlets', 'wpn_arrancar_claws'].includes(id)) {
    g.traverse((m) => { if (m.userData.blade) { m.scale.set(rel === 2 ? 1.5 : 1.35, 1.2, rel === 2 ? 1.18 : 1.12); m.position.z = -0.01; } });
    tipLen *= rel === 2 ? 1.18 : 1.12;
    const tasM = ch('glow');
    const ch1 = rigidMesh(new THREE.TorusGeometry(0.02, 0.005, 4, 10), tasM, { line: false }); at(ch1, 0, -0.025, 0.24, 0, Math.PI / 2, 0); add(ch1);
    const tas = rigidMesh(new THREE.BoxGeometry(0.012, 0.34, 0.006).translate(0, -0.17, 0), tasM, { line: false }); at(tas, 0, -0.03, 0.24); tas.userData.dangle = 1; add(tas);
  }
  // sheath for katana-likes (on the left hip, edge up)
  let sheath = null;
  if (['wpn_katana', 'wpn_tensa_daito', 'wpn_nodachi', 'wpn_sode_white'].includes(id) && J.hips) {
    const L = id === 'wpn_nodachi' ? 1.3 : 1.0;
    const sg = new THREE.CylinderGeometry(0.019, 0.023, L, 8); sg.scale(1, 1, 0.62); sg.translate(0, -L / 2, 0);
    sheath = rigidMesh(sg, id === 'wpn_sode_white' ? ch('white') : ch('sheath'));
    sheath.position.set(0.125, 0.0, 0.09); sheath.rotation.set(1.15, 0, 0.3); // mouth at the front of the left hip, tip back and down sheath.userData.sheath = true; J.hips.add(sheath);
    sheath.add(rigidMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8).scale(1, 1, 0.62).translate(0, -0.08, 0), accent));
  }
  return { group: g, offGroup: g2, tipLen, ranged: id === 'wpn_quincy_bow', fists: id === 'wpn_gauntlets' || id === 'wpn_arrancar_claws', dual: id === 'wpn_dual_blades', id, sheath };
}

// ---------------- hollow masks (head bone space; hs = head scale) ----------------
function shellGeo(rx, ry, rz, theta0, theta1, phi0, phi1, seg = 18) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7), phi0, phi1 - phi0, theta0, theta1 - theta0); g.scale(rx, ry, rz); return g;
}
export function buildMask(id, head, hs, ch, accent) {
  if (!id || id === 'none') return;
  const bone = ch('bone'), blk = ch('black'), red = ch('maskstripe');
  const grp = new THREE.Group(); grp.scale.setScalar(hs); head.add(grp);
  const add = (m) => (grp.add(m), m);
  const C = [0, 0.085, 0.0]; // head centre relative to the head joint (kit space)
  const teeth = (y, z, w = 0.07, n = 7) => { for (let i = 0; i < n; i++) { const t = new THREE.ConeGeometry(0.0055, 0.016, 4); t.rotateZ(Math.PI); t.translate(-w / 2 + (i + 0.5) * (w / n), y, z); add(rigidMesh(t, bone, { line: false })); } };
  switch (id) {
    case 'mask_jaw_fragment': {
      // jaw guard following the chin, left side broken off higher
      const g = shellGeo(0.088, 0.062, 0.1, Math.PI * 0.45, Math.PI * 0.98, -Math.PI * 0.05, Math.PI * 1.05); g.translate(C[0], 0.04, 0.012);
      add(rigidMesh(g, bone)); teeth(0.035, 0.103, 0.07);
      const sp = new THREE.ConeGeometry(0.012, 0.07, 5); sp.rotateZ(-1.0); sp.translate(0.085, 0.03, 0.02); add(rigidMesh(sp, bone));
      add(rigidMesh(new THREE.BoxGeometry(0.006, 0.04, 0.006).translate(-0.05, 0.03, 0.093), red, { line: false }));
      break;
    }
    case 'mask_horn_fragment': {
      const g = shellGeo(0.1, 0.09, 0.11, 0, Math.PI * 0.32, 0, Math.PI * 2); g.translate(0, 0.11, 0.0); add(rigidMesh(g, bone));
      for (const s of [-1, 1]) { const h = new THREE.ConeGeometry(0.022, 0.2, 6); h.translate(0, 0.1, 0); h.rotateZ(-0.6 * s); h.rotateX(-0.35); h.translate(0.06 * s, 0.17, 0.0); add(rigidMesh(h, bone)); }
      break;
    }
    case 'mask_helmet': {
      const g = shellGeo(0.105, 0.1, 0.115, 0, Math.PI * 0.42, 0, Math.PI * 2); g.translate(0, 0.1, 0.0); add(rigidMesh(g, bone));
      const fin = new THREE.BoxGeometry(0.01, 0.06, 0.16); fin.translate(0, 0.2, -0.01); add(rigidMesh(fin, bone));
      break;
    }
    case 'mask_full_hollow': case 'mask_visored': {
      const g = shellGeo(0.093, 0.118, 0.11, Math.PI * 0.08, Math.PI * 0.98, -Math.PI * 0.42, Math.PI * 0.42); g.rotateY(0); g.translate(0, 0.085, 0.006);
      // eye holes: dark slanted plates
      add(rigidMesh(g, bone));
      for (const s of [-1, 1]) { const e = new THREE.CircleGeometry(0.019, 10); e.scale(1.3, 0.7, 1); e.rotateZ(0.35 * s); e.translate(0.031 * s, 0.09, 0.114); add(rigidMesh(e, blk, { line: false })); }
      teeth(0.032, 0.103, 0.07, 9);
      if (id === 'mask_visored') { for (const s of [-1, 1]) { const st = new THREE.BoxGeometry(0.012, 0.13, 0.004); st.translate(0.047 * s, 0.08, 0.112); add(rigidMesh(st, ch('glowflat'), { line: false })); } }
      else { for (const s of [-1, 1]) { const h = new THREE.ConeGeometry(0.018, 0.13, 6); h.translate(0, 0.065, 0); h.rotateZ(-0.7 * s); h.translate(0.07 * s, 0.17, 0.02); add(rigidMesh(h, bone)); }
        const st = new THREE.BoxGeometry(0.008, 0.12, 0.004); st.translate(-0.03, 0.06, 0.113); add(rigidMesh(st, red, { line: false })); }
      break;
    }
  }
}

// ---------------- accessories ----------------
// B: bones by original name; hs: head scale; P(bone): rest joint pos
export function buildAccessory(id, B, hs, ch, rig) {
  const headG = () => { const g = new THREE.Group(); g.scale.setScalar(hs); B.head.add(g); return g; };
  switch (id) {
    case 'acc_glasses': { const g = headG(); const fr = ch('metal'); for (const s of [-1, 1]) { const r = new THREE.TorusGeometry(0.017, 0.0018, 4, 16); r.scale(1.3, 0.85, 1); r.translate(0.031 * s, 0.092, 0.094); g.add(rigidMesh(r, fr, { line: false })); }
      g.add(rigidMesh(new THREE.BoxGeometry(0.018, 0.002, 0.002).translate(0, 0.094, 0.097), fr, { line: false })); for (const s of [-1, 1]) g.add(rigidMesh(new THREE.BoxGeometry(0.002, 0.002, 0.09).translate(0.06 * s, 0.093, 0.05), fr, { line: false })); break; }
    case 'acc_badge': { const b = rigidMesh(new THREE.BoxGeometry(0.09, 0.075, 0.008), ch('white')); b.add(rigidMesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), ch('cloth_accent'), { line: false })); placeOnLimb(b, B['upper_arm.L'], 0.1, 0.06, rig, 'L'); break; }
    case 'acc_pendant': { const c = ch('accentflat'); const g = new THREE.Group(); g.add(rigidMesh(new THREE.BoxGeometry(0.008, 0.05, 0.004), c, { line: false }), rigidMesh(new THREE.BoxGeometry(0.035, 0.008, 0.004).translate(0, 0.008, 0), c, { line: false })); g.position.set(0, 0.14, 0.13); B.chest.add(g); break; }
    case 'acc_hole': { const h = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), ch('void')); h.position.set(0, 0.06, 0.112); h.userData.noOutline = true; B.chest.add(h);
      const rim = rigidMesh(new THREE.TorusGeometry(0.041, 0.005, 4, 16), ch('skin'), { line: false }); rim.position.copy(h.position); B.chest.add(rim); break; }
    case 'acc_headband': { const g = headG(); const b = new THREE.CylinderGeometry(0.103, 0.103, 0.022, 20, 1, true); b.scale(1, 1, 1.12); b.translate(0, 0.125, -0.004); g.add(rigidMesh(b, ch('accent_ds')));
      for (const s of [-1, 1]) { const t = rigidMesh(new THREE.PlaneGeometry(0.022, 0.2).translate(0, -0.1, 0), ch('accent_ds'), { line: false }); t.position.set(0.02 * s, 0.125, -0.115); t.rotation.set(0.3, 0, 0.2 * s); t.userData.dangle = 1; g.add(t); } break; }
    case 'acc_eyepatch': { const g = headG(); const p = new THREE.CircleGeometry(0.02, 12); p.scale(1.2, 1, 1); p.translate(-0.031, 0.093, 0.097); g.add(rigidMesh(p, ch('black'), { line: false }));
      const st = new THREE.CylinderGeometry(0.104, 0.104, 0.005, 20, 1, true); st.scale(1, 1, 1.12); st.rotateZ(0.28); st.translate(0, 0.1, 0); g.add(rigidMesh(st, ch('black_ds'), { line: false })); break; }
    case 'acc_wraps': { for (const s of ['L', 'R']) { const l = rig.J('hand.' + s).distanceTo(rig.J('forearm.' + s)); for (let i = 0; i < 4; i++) { const w = rigidMesh(new THREE.CylinderGeometry(0.038, 0.036, 0.026, 10).rotateZ(0.12), ch('wrap'), { line: false }); w.position.set(0, l * (0.5 + i * 0.12), 0); B['forearm.' + s].add(w); } } break; }
    case 'acc_earrings': { const g = headG(); for (const s of [-1, 1]) { const e = new THREE.TorusGeometry(0.009, 0.0022, 4, 10); e.translate(0.088 * s, 0.045, 0.005); g.add(rigidMesh(e, ch('gold'), { line: false })); } break; }
    case 'acc_shoulder': { const g = new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45); g.scale(1, 0.7, 1.05); const m = rigidMesh(g, ch('metal')); placeOnLimb(m, B['upper_arm.L'], 0.02, 0.0, rig, 'L', true); break; }
    case 'acc_hairpins': { const g = headG(); for (let i = 0; i < 2; i++) { const p = new THREE.BoxGeometry(0.006, 0.05, 0.006); p.rotateZ(0.9); p.translate(0.075, 0.15 - i * 0.02, 0.04); g.add(rigidMesh(p, ch('glowflat'), { line: false })); } break; }
    case 'acc_choker': { const c = new THREE.CylinderGeometry(0.052, 0.052, 0.018, 16, 1, true); c.scale(1, 1, 0.95); c.translate(0, 0.05, 0.004); B.neck.add(rigidMesh(c, ch('black_ds'), { line: false })); break; }
    case 'acc_gloves': { for (const s of ['L', 'R']) { const g = new THREE.CylinderGeometry(0.036, 0.034, 0.07, 10); g.translate(0, 0.02, 0); B['hand.' + s].add(rigidMesh(g, ch('black'))); } break; }
  }
}
function placeOnLimb(m, bone, along, outward, rig, side, top = false) {
  m.position.set((side === 'L' ? 1 : -1) * 0 + 0, along, 0); bone.add(m);
  // push outward from the limb axis toward the character's side
  m.position.x += 0; m.translateZ(0); m.position.add(new THREE.Vector3(side === 'L' ? -0.055 : 0.055, 0, 0).multiplyScalar(top ? 0 : 1));
  if (top) { m.position.set(0, 0.03, 0); m.rotation.z = side === 'L' ? 0.2 : -0.2; }
}
