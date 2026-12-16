// World construction kit shared by every realm:
//  - a chunked static batcher: thousands of primitives are written straight into
//    per-chunk vertex-coloured buffers (one draw call per chunk per material),
//    so a whole town costs ~2 draw calls per 48 m tile, and tiles are culled by distance;
//  - painterly background materials (soft toon ramp, world-space brush noise,
//    ground occlusion and tinted shadows, no ink lines) so outlined fighters pop;
//  - a text-sign atlas (all shop signs share one texture and one draw call);
//  - small procedural canvas textures (CC0 by construction).
import * as THREE from 'three';
import { World } from './world.js';

// ---------------- template geometry (non-indexed, position + normal) ----------------
function prep(g) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; }
export const GEO = {
  box: prep(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), // base at y=0
  cbox: prep(new THREE.BoxGeometry(1, 1, 1)), // centred
  cyl: prep(new THREE.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0)),
  cyl6: prep(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0)),
  cone: prep(new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0)),
  cone4: prep(new THREE.ConeGeometry(0.7071, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0)), // hip roof
  sph: prep(new THREE.IcosahedronGeometry(1, 1)),
  sph0: prep(new THREE.IcosahedronGeometry(1, 0)),
  plane: prep(new THREE.PlaneGeometry(1, 1)), // faces +z
  ground: prep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), // faces +y
  prism: (() => { // gable roof: ridge along x, base 1x1 at y=0, height 1
    const g = new THREE.BufferGeometry();
    const v = [-.5, 0, -.5, .5, 1, 0, .5, 0, -.5, -.5, 0, -.5, -.5, 1, 0, .5, 1, 0,
      .5, 0, .5, -.5, 1, 0, -.5, 0, .5, .5, 0, .5, .5, 1, 0, -.5, 1, 0,
      -.5, 0, .5, -.5, 1, 0, -.5, 0, -.5, .5, 0, -.5, .5, 1, 0, .5, 0, .5];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  })(),
  // curved temple-style roof: a prism whose eaves flare up at the ends
  flare: (() => {
    const g = new THREE.BufferGeometry(); const v = [];
    const N = 6, prof = (t) => [(-0.5 + t) , Math.pow(t, 1.8)]; // z offset, y
    for (const side of [-1, 1]) for (let i = 0; i < N; i++) {
      const [z0, y0] = [side * (0.5 - i / N * 0.5), Math.pow(i / N, 1.6)], [z1, y1] = [side * (0.5 - (i + 1) / N * 0.5), Math.pow((i + 1) / N, 1.6)];
      const up = (x, y, z) => [x, y + (Math.abs(x) > 0.42 ? (Math.abs(x) - 0.42) * 0.9 * (1 - y) : 0), z];
      const a = up(-.5, y0, z0), b = up(.5, y0, z0), c = up(.5, y1, z1), d = up(-.5, y1, z1);
      if (side > 0) v.push(...a, ...b, ...c, ...a, ...c, ...d); else v.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  })(),
};

// ---------------- materials ----------------
let _ramp = null;
function ramp() {
  if (_ramp) return _ramp;
  // soft 4-band ramp: painted, not hard-cel (backgrounds stay calmer than fighters)
  const d = new Uint8Array([118, 160, 214, 255]);
  _ramp = new THREE.DataTexture(d, 4, 1, THREE.RedFormat); _ramp.minFilter = _ramp.magFilter = THREE.LinearFilter; _ramp.needsUpdate = true; return _ramp;
}
const NOISE = `
float wkH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wkN(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wkH(i), wkH(i + vec3(1,0,0)), f.x), mix(wkH(i + vec3(0,1,0)), wkH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wkH(i + vec3(0,0,1)), wkH(i + vec3(1,0,1)), f.x), mix(wkH(i + vec3(0,1,1)), wkH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const matCache = {};
// lit, vertex-coloured, painterly background material
export function worldMat(opts = {}) {
  const key = 'w' + JSON.stringify(opts); if (matCache[key]) return matCache[key];
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp(), side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 });
  const brush = opts.brush ?? 1, tint = new THREE.Color(opts.shadeTint || '#5a4f8a');
  m.onBeforeCompile = (sh) => {
    sh.uniforms.wkTint = { value: tint }; sh.uniforms.wkBrush = { value: brush };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wkW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nwkW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wkW; uniform vec3 wkTint; uniform float wkBrush;' + NOISE)
      .replace('#include <opaque_fragment>', `
        // painterly: low-frequency brush variation + a fine dry-brush grain, both in world space
        float bn = wkN(wkW * 0.35) * 0.6 + wkN(wkW * 1.7) * 0.4;
        outgoingLight *= 1.0 + (bn - 0.5) * 0.16 * wkBrush;
        // tinted shadows: pull dark values toward a cool violet instead of grey
        float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        float base = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) + 0.001;
        float sh = clamp(1.0 - lum / (base * 1.05), 0.0, 1.0);
        outgoingLight = mix(outgoingLight, outgoingLight * 0.55 + wkTint * base * 0.55, sh * 0.55);
        #include <opaque_fragment>`);
  };
  m.userData.noOutline = true;
  return (matCache[key] = m);
}
// unlit vertex-coloured material (lit windows, lamps, signs' glow)
export function glowMat(opts = {}) {
  const key = 'g' + JSON.stringify(opts); if (matCache[key]) return matCache[key];
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: opts.side ?? THREE.FrontSide, fog: opts.fog ?? true, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: !opts.transparent, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  return (matCache[key] = m);
}

// ---------------- the chunked batcher ----------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color(), _n3 = new THREE.Matrix3();
const colCache = new Map();
function lin(c) { let v = colCache.get(c); if (!v) { _c.set(c); v = [_c.r, _c.g, _c.b]; colCache.set(c, v); } return v; }

export class Batcher {
  constructor(chunk = 48, kinds = {}) {
    this.CH = chunk; this.chunks = new Map(); this.seed = 7;
    this.kinds = { lit: { mat: () => worldMat(), shadow: true }, flat: { mat: () => worldMat({ brush: 1.4 }), shadow: false }, glow: { mat: () => glowMat(), shadow: false }, ...kinds };
  }
  _bucket(x, z, kind) {
    const ix = Math.floor(x / this.CH), iz = Math.floor(z / this.CH), k = ix + ',' + iz;
    let ch = this.chunks.get(k); if (!ch) { ch = { ix, iz, b: {} }; this.chunks.set(k, ch); }
    return ch.b[kind] || (ch.b[kind] = { p: [], n: [], c: [] });
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  // geo: template (GEO.*); color: css colour; position, yaw, scale; opts: { kind, rx, rz, jitter, ao, chunkAt:[x,z] }
  put(geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, o = {}) {
    const kind = o.kind || 'lit';
    const bk = this._bucket(o.at ? o.at[0] : x, o.at ? o.at[1] : z, kind);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, ry, o.rz || 0, 'YXZ')), _s.set(sx, sy, sz));
    _n3.getNormalMatrix(_m);
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, e = _m.elements, ne = _n3.elements;
    const [cr, cg, cb] = lin(color); const j = 1 + ((o.jitter ?? 0.05) ? (this.rnd() - 0.5) * 2 * (o.jitter ?? 0.05) : 0);
    const ao = kind === 'glow' ? 0 : (o.ao ?? 1);
    for (let i = 0; i < P.length; i += 3) {
      const vx = P[i], vy = P[i + 1], vz = P[i + 2];
      const wx = e[0] * vx + e[4] * vy + e[8] * vz + e[12], wy = e[1] * vx + e[5] * vy + e[9] * vz + e[13], wz = e[2] * vx + e[6] * vy + e[10] * vz + e[14];
      bk.p.push(wx, wy, wz);
      const nx = N[i], ny = N[i + 1], nz = N[i + 2];
      let ox = ne[0] * nx + ne[3] * ny + ne[6] * nz, oy = ne[1] * nx + ne[4] * ny + ne[7] * nz, oz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
      const l = Math.hypot(ox, oy, oz) || 1; bk.n.push(ox / l, oy / l, oz / l);
      // baked contact occlusion: walls darken toward the ground, a cheap painted AO
      const a = ao ? 1 - ao * 0.22 * Math.max(0, 1 - (wy - (o.aoBase ?? 0)) / 2.2) : 1;
      bk.c.push(cr * j * a, cg * j * a, cb * j * a);
    }
  }
  box(c, x, y, z, w, h, d, ry = 0, o) { this.put(GEO.box, c, x, y, z, ry, w, h, d, o); }
  flush(parent, cullList) {
    for (const ch of this.chunks.values()) {
      const g = new THREE.Group(); g.userData.chunk = true;
      for (const kind in ch.b) {
        const bk = ch.b[kind]; if (!bk.p.length) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.p, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.n, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.c, 3));
        geo.computeBoundingSphere();
        const K = this.kinds[kind];
        const mesh = new THREE.Mesh(geo, K.mat()); mesh.userData.noOutline = true;
        mesh.castShadow = !!K.shadow; mesh.receiveShadow = kind !== 'glow';
        mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        if (K.order !== undefined) mesh.renderOrder = K.order;
        g.add(mesh);
      }
      // the chunk's culling sphere covers all its meshes
      const sph = new THREE.Sphere(); let first = true;
      for (const m of g.children) { if (first) { sph.copy(m.geometry.boundingSphere); first = false; } else sph.union(m.geometry.boundingSphere); }
      g.userData.sphere = sph; parent.add(g); cullList && cullList.push(g);
    }
    this.chunks.clear();
  }
}

// ---------------- text sign atlas ----------------
// Horizontal cells 256x64 (rows 0..23) and vertical cells 64x256 at the bottom. All signs = 1 draw call.
export class SignAtlas {
  constructor() {
    this.cv = document.createElement('canvas'); this.cv.width = 2048; this.cv.height = 2048;
    this.items = []; this.h = 0; this.v = 0; this.quads = { p: [], uv: [], c: [] };
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
  }
  _draw(it) {
    const g = this.cv.getContext('2d'); const { x, y, w, h, text, bg, fg, vertical, font, border } = it;
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 4; g.strokeRect(x + 4, y + 4, w - 8, h - 8); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fam = font || '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", Oswald, sans-serif';
    if (vertical) {
      const chars = [...text]; const step = Math.min(56, (h - 16) / chars.length);
      g.font = `900 ${Math.floor(step * 0.86)}px ${fam}`;
      chars.forEach((ch, i) => g.fillText(ch, x + w / 2, y + 8 + step * (i + 0.5)));
    } else {
      let size = 44; g.font = `900 ${size}px ${fam}`;
      while (g.measureText(text).width > w - 24 && size > 12) { size -= 2; g.font = `900 ${size}px ${fam}`; }
      g.fillText(text, x + w / 2, y + h / 2 + 2);
    }
  }
  // place a sign quad in the world. (x,y,z) centre, ry yaw (0 faces +z), w,h size in metres
  add(text, x, y, z, ry, w, h, bg = '#f4efe2', fg = '#2a2a34', o = {}) {
    const vertical = !!o.vertical; let cell;
    if (vertical) { if (this.v >= 32) return; cell = { x: (this.v % 32) * 64, y: 1536, w: 64, h: 512 > 0 ? 512 : 256 }; cell.h = 512; this.v++; }
    else { if (this.h >= 192) return; cell = { x: (this.h % 8) * 256, y: Math.floor(this.h / 8) * 64, w: 256, h: 64 }; this.h++; }
    const it = { ...cell, text, bg, fg, vertical, font: o.font, border: o.border }; this.items.push(it); this._draw(it);
    const u0 = cell.x / 2048, u1 = (cell.x + cell.w) / 2048, v1 = 1 - cell.y / 2048, v0 = 1 - (cell.y + cell.h) / 2048;
    const cs = Math.cos(ry), sn = Math.sin(ry), hw = w / 2, hh = h / 2;
    const P = (lx, ly) => [x + lx * cs, y + ly, z - lx * sn];
    const a = P(-hw, -hh), b = P(hw, -hh), c = P(hw, hh), d = P(-hw, hh);
    this.quads.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.quads.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    const k = o.bright ?? 1; for (let i = 0; i < 6; i++) this.quads.c.push(k, k, k);
    if (o.double) this.add(text, x - sn * 0.02 * 0, y, z, ry + Math.PI, w, h, bg, fg, { ...o, double: false });
  }
  redraw() { const g = this.cv.getContext('2d'); g.clearRect(0, 0, 2048, 2048); for (const it of this.items) this._draw(it); this.tex.needsUpdate = true; }
  mesh() {
    if (!this.quads.p.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.quads.p, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.quads.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.quads.c, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, vertexColors: true, side: THREE.DoubleSide }));
    m.userData.noOutline = true;
    // re-render once web fonts (Noto Sans JP) arrive so kana/kanji signs use the right face
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.redraw());
    return m;
  }
}

// ---------------- procedural textures ----------------
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4; return t;
}
// soft radial glow sprite
let _glow = null;
export function glowTex() {
  return _glow || (_glow = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }));
}

// ---------------- distance culling for chunk groups ----------------
const _v = new THREE.Vector3();
export function cullChunks(list, cam, viewDist) {
  for (const g of list) { const s = g.userData.sphere; g.visible = _v.copy(s.center).distanceTo(cam) - s.radius < viewDist; }
}
export { World };
