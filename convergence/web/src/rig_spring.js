// Secondary motion: verlet "jiggle" chains for hair, haori/coat tails, capes and sash ends.
// Runs after the AnimationMixer each step, in world space (so running / dashing drags the
// cloth behind the body), with simple capsule collision against the legs and torso.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function closestOnSeg(p, a, b, out) { const ab = _s.subVectors(b, a); const t = Math.max(0, Math.min(1, out.subVectors(p, a).dot(ab) / (ab.lengthSq() || 1))); return out.copy(a).addScaledVector(ab, t); }

export class Springs {
  constructor(defs, bones) {
    this.chains = defs.map((d) => ({ ...d, bones: d.bones.map((n) => bones[n]).filter(Boolean), p: [], v: [], init: false }));
    this.B = bones; this.caps = [];
    const cap = (a, b, r) => this.caps.push({ a: bones[a], b: bones[b], r, pa: new THREE.Vector3(), pb: new THREE.Vector3() });
    cap('thigh.L', 'shin.L', 0.1); cap('thigh.R', 'shin.R', 0.1); cap('shin.L', 'foot.L', 0.08); cap('shin.R', 'foot.R', 0.08);
    cap('hips', 'spine', 0.15); cap('spine', 'neck', 0.15);
  }
  reset() { for (const c of this.chains) c.init = false; }
  update(dt, root) {
    if (!this.chains.length) return;
    const k = Math.min(2, dt * 60);
    for (const cp of this.caps) { cp.a.getWorldPosition(cp.pa); cp.b.getWorldPosition(cp.pb); }
    const sc = root.scale.x || 1;
    for (const c of this.chains) {
      for (let i = 0; i < c.bones.length; i++) {
        const bone = c.bones[i];
        bone.quaternion.copy(bone.userData.restQ);
        bone.updateMatrixWorld(true);
        bone.getWorldPosition(_a);
        bone.getWorldQuaternion(_wq);
        const len = bone.userData.len * sc;
        _b.copy(UP).applyQuaternion(_wq).multiplyScalar(len).add(_a); // animated rest tip
        if (!c.init || !c.p[i] || c.p[i].distanceTo(_b) > len * 4) { c.p[i] = _b.clone(); c.v[i] = new THREE.Vector3(); }
        const p = c.p[i], v = c.v[i];
        v.addScaledVector(_t.subVectors(_b, p), c.stiff * k).multiplyScalar(Math.pow(c.damp, k));
        v.y -= (c.grav || 0) * 0.0025 * k * sc;
        p.addScaledVector(v, k);
        if (c.collide) for (const cp of this.caps) { closestOnSeg(p, cp.pa, cp.pb, _t); const d = p.distanceTo(_t), r = cp.r * sc; if (d < r && d > 1e-5) { p.sub(_t).multiplyScalar(r / d).add(_t); } }
        // keep the segment length
        _t.subVectors(p, _a); const l = _t.length() || 1; p.copy(_a).addScaledVector(_t, len / l);
        // rotate bone toward the particle
        const from = _s.subVectors(_b, _a).normalize(), to = _t.subVectors(p, _a).normalize();
        _q.setFromUnitVectors(from, to);
        _wq.premultiply(_q);
        bone.parent.getWorldQuaternion(_pq);
        bone.quaternion.copy(_pq.invert().multiply(_wq));
        bone.updateMatrixWorld(true);
      }
      c.init = true;
    }
  }
}
