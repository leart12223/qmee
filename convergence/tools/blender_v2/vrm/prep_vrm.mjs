// VRM preprocessing for BLEACH: CONVERGENCE characters.
// usage: NODE_PATH=<dir with @gltf-transform/* + meshoptimizer> node prep_vrm.mjs in.vrm out_stage1.glb [dropRect u0,v0,u1,v1]
// Splits the body primitive into body / hair_Mat / eye_Mat primitives by UV island (VIPE Heroes atlas layout:
// hair islands live at u > 0.805, irises at u 0.30..0.50, v > 0.815), optionally drops a UV rect (face accessories),
// then meshopt-compresses. VRM extension JSON is re-injected afterwards by prep_vrm2.py (gltf-transform drops it).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const [inp, out, drop] = process.argv.slice(2);
const dr = drop ? drop.split(',').map(Number) : null;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
const root = doc.getRoot();
const body = root.listMeshes().find((m) => m.getName() === 'body') || root.listMeshes()[0];
const prim = body.listPrimitives()[0];
const bodyMat = prim.getMaterial();
const uv = prim.getAttribute('TEXCOORD_0').getArray();
const idx = prim.getIndices().getArray();
const groups = { body: [], hair: [], eye: [] };
for (let t = 0; t < idx.length; t += 3) {
  let u = 0, v = 0;
  for (let k = 0; k < 3; k++) { u += uv[idx[t + k] * 2] / 3; v += uv[idx[t + k] * 2 + 1] / 3; }
  if (dr && u > dr[0] && v > dr[1] && u < dr[2] && v < dr[3]) continue;
  const g = u > 0.805 ? 'hair' : (u > 0.295 && u < 0.505 && v > 0.815 ? 'eye' : 'body');
  groups[g].push(idx[t], idx[t + 1], idx[t + 2]);
}
const mk = (arr) => doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(arr)).setBuffer(prim.getIndices().getBuffer());
prim.setIndices(mk(groups.body));
for (const g of ['hair', 'eye']) {
  if (!groups[g].length) continue;
  const p2 = prim.clone(); p2.setIndices(mk(groups[g]));
  p2.setMaterial(bodyMat.clone().setName(g + '_Mat'));
  body.addPrimitive(p2);
}
// textures: drop thumbnail, re-encode the rest as WebP (python3 -I + PIL), max SIZE px
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const SIZE = +(process.env.TEX || 1024);
for (const t of root.listTextures()) {
  if (/thumbnail/i.test(t.getName()) || t.listParents().length <= 1) { t.dispose(); continue; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vrmtex'));
  fs.writeFileSync(tmp + '/a.png', Buffer.from(t.getImage()));
  execFileSync('python3', ['-I', '-c', `from PIL import Image\nim=Image.open('${tmp}/a.png'); im.thumbnail((${SIZE},${SIZE}), Image.LANCZOS)\nim.save('${tmp}/a.webp','WEBP',quality=84,method=6)`]);
  t.setImage(fs.readFileSync(tmp + '/a.webp')).setMimeType('image/webp').setURI(t.getName().replace(/\.png$/, '.webp'));
  fs.rmSync(tmp, { recursive: true });
}
console.log('tris', Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length / 3])));
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
