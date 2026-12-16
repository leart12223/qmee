"""Stage 2: re-inject the VRM 0.x extension (dropped by gltf-transform) into the compressed GLB,
remapping node / mesh / material / texture indices by name.  Run with python3 -I.
usage: prep_vrm2.py original.vrm stage1.glb out.vrm"""
import json, struct, sys, copy

def rd(p):
    b = open(p, 'rb').read()
    l = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + l]), b[20 + l:]

orig, _ = rd(sys.argv[1])
new, rest = rd(sys.argv[2])
V = copy.deepcopy(orig['extensions']['VRM'])
nmap = {n.get('name'): i for i, n in enumerate(new['nodes'])}
def node(i): return nmap[orig['nodes'][i]['name']] if i is not None and i >= 0 else i
mmap = {m.get('name'): i for i, m in enumerate(new['meshes'])}
def mesh(i): return mmap[orig['meshes'][i]['name']]
timg = {}
for i, t in enumerate(new.get('textures', [])):
    timg[new['images'][t['source']]['name']] = i
def tex(i):
    nm = orig['images'][orig['textures'][i]['source']]['name']
    return timg.get(nm, timg.get(nm.replace('.png', '.webp')))

for h in V['humanoid']['humanBones']: h['node'] = node(h['node'])
fp = V.get('firstPerson', {})
if 'firstPersonBone' in fp: fp['firstPersonBone'] = node(fp['firstPersonBone'])
for a in fp.get('meshAnnotations', []): a['mesh'] = mesh(a['mesh'])
sa = V.get('secondaryAnimation', {})
for g in sa.get('boneGroups', []):
    g['bones'] = [node(x) for x in g['bones']]
    if g.get('center', -1) >= 0: g['center'] = node(g['center'])
for c in sa.get('colliderGroups', []): c['node'] = node(c['node'])
for g in V['blendShapeMaster']['blendShapeGroups']:
    for bnd in g.get('binds', []): bnd['mesh'] = mesh(bnd['mesh'])
V['meta'].pop('texture', None)
props = {p['name']: p for p in V['materialProperties']}
out = []
for m in new['materials']:
    nm = m['name']
    src = props.get(nm) or props.get('body_Mat')
    p = copy.deepcopy(src); p['name'] = nm
    p['textureProperties'] = {k: tex(v) for k, v in p.get('textureProperties', {}).items() if tex(v) is not None}
    out.append(p)
V['materialProperties'] = out
new.setdefault('extensions', {})['VRM'] = V
new['extensionsUsed'] = sorted(set(new.get('extensionsUsed', []) + ['VRM']))
js = json.dumps(new, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
body = struct.pack('<I', len(js)) + b'JSON' + js + rest
open(sys.argv[3], 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + len(body)) + body)
print('ok', sys.argv[3], 12 + len(body))
