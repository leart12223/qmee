// Minimal synchronous GLB reader for the v2 character kit (models_v2/*.glb, embedded by
// build.mjs as `virtual:models2`). The game builds characters synchronously, so we can't use
// GLTFLoader (async). Reads skinned triangle meshes, the armature, material names and the
// kit's custom attributes (_OUTLINE_NORMAL, _OUTLINE_WIDTH).
import * as THREE from 'three';
import KIT from 'virtual:models2';

const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const cache = new Map();

function b64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

function readAccessor(js, bin, idx) {
  const a = js.accessors[idx], bv = js.bufferViews[a.bufferView];
  const T = CT[a.componentType], n = NC[a.type], off = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || 0, es = T.BYTES_PER_ELEMENT;
  let arr;
  if (!stride || stride === n * es) arr = new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * es));
  else { arr = new T(a.count * n); const dv = new DataView(bin.buffer, bin.byteOffset); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) { const p = off + i * stride + k * es; arr[i * n + k] = T === Float32Array ? dv.getFloat32(p, true) : T === Uint16Array ? dv.getUint16(p, true) : T === Uint8Array ? dv.getUint8(p) : dv.getInt16(p, true); } }
  let out = arr;
  if (a.normalized && T !== Float32Array) { const m = T === Uint8Array ? 255 : T === Uint16Array ? 65535 : T === Int8Array ? 127 : 32767; out = new Float32Array(arr.length); for (let i = 0; i < arr.length; i++) out[i] = Math.max(-1, arr[i] / m); }
  return { array: out, itemSize: n, count: a.count };
}

// Parsed asset: { nodes:[{name,t,r,s,children,parent}], boneNames:[...], meshes:[{name, geometry, materials:[name], groups}] }
export function loadKitAsset(id) {
  if (cache.has(id)) return cache.get(id);
  const data = KIT.files && KIT.files[id];
  if (!data) { cache.set(id, null); return null; }
  const u = b64(data);
  const dv = new DataView(u.buffer);
  const jl = dv.getUint32(12, true);
  const js = JSON.parse(new TextDecoder().decode(u.subarray(20, 20 + jl)));
  const binOff = 20 + jl + 8; const bin = u.subarray(binOff);
  const nodes = js.nodes.map((n) => ({ name: n.name, t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1], children: n.children || [], parent: -1, mesh: n.mesh, skin: n.skin }));
  nodes.forEach((n, i) => n.children.forEach((c) => (nodes[c].parent = i)));
  const skin = js.skins && js.skins[0];
  const jointNames = skin ? skin.joints.map((j) => nodes[j].name) : [];
  const meshes = [];
  for (const n of nodes) {
    if (n.mesh === undefined) continue;
    const m = js.meshes[n.mesh];
    // merge primitives into one geometry with groups (one per material)
    const parts = m.primitives.map((p) => {
      const at = {}; for (const [k, v] of Object.entries(p.attributes)) at[k] = readAccessor(js, bin, v);
      const idx = p.indices !== undefined ? readAccessor(js, bin, p.indices).array : null;
      const mat = p.material !== undefined ? js.materials[p.material] : null;
      return { at, idx, mat: mat ? mat.name : 'skin', color: mat?.pbrMetallicRoughness?.baseColorFactor };
    });
    let vcount = 0, icount = 0; for (const p of parts) { vcount += p.at.POSITION.count; icount += p.idx ? p.idx.length : p.at.POSITION.count; }
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), sk = new Uint16Array(vcount * 4), sw = new Float32Array(vcount * 4), on = new Float32Array(vcount * 3), ow = new Float32Array(vcount);
    const uv = new Float32Array(vcount * 2);
    const index = new Uint32Array(icount); let vo = 0, io = 0; const groups = [];
    for (const p of parts) {
      const c = p.at.POSITION.count;
      pos.set(p.at.POSITION.array, vo * 3);
      if (p.at.NORMAL) nor.set(p.at.NORMAL.array, vo * 3);
      if (p.at.TEXCOORD_0) uv.set(p.at.TEXCOORD_0.array, vo * 2);
      if (p.at.JOINTS_0) for (let i = 0; i < c * 4; i++) sk[vo * 4 + i] = p.at.JOINTS_0.array[i];
      if (p.at.WEIGHTS_0) sw.set(p.at.WEIGHTS_0.array, vo * 4); else for (let i = 0; i < c; i++) sw[(vo + i) * 4] = 1;
      if (p.at._OUTLINE_NORMAL) on.set(p.at._OUTLINE_NORMAL.array, vo * 3); else if (p.at.NORMAL) on.set(p.at.NORMAL.array, vo * 3);
      if (p.at._OUTLINE_WIDTH) { const a = p.at._OUTLINE_WIDTH.array; for (let i = 0; i < c; i++) ow[vo + i] = a[i * p.at._OUTLINE_WIDTH.itemSize]; } else ow.fill(1, vo, vo + c);
      const start = io;
      if (p.idx) for (let i = 0; i < p.idx.length; i++) index[io++] = p.idx[i] + vo; else for (let i = 0; i < c; i++) index[io++] = vo + i;
      groups.push({ start, count: io - start, material: p.mat, color: p.color });
      vo += c;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(sk, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setAttribute('outlineNormal', new THREE.BufferAttribute(on, 3));
    g.setAttribute('outlineWidth', new THREE.BufferAttribute(ow, 1));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    meshes.push({ name: n.name, geometry: g, groups, jointNames });
  }
  const asset = { id, nodes, jointNames, meshes };
  cache.set(id, asset);
  return asset;
}

export const kitManifest = () => KIT.manifest || {};
export const hasKit = (id) => !!(KIT.files && KIT.files[id]);
