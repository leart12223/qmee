// Mission + point-of-interest layer: data for story missions and side activities per realm,
// glowing world-space pillar markers, and the minimap/compass data API used by the HUD.
import * as THREE from 'three';
import { R } from './render.js';
import { World } from './world.js';
import { canvasTex } from './worldkit.js';

// ---------------- story missions (realm, landmark key, waves) ----------------
// waves: arrays of [enemyType, count, options]; `gate` missions ask the player to travel.
export const STORY = [
  { id: 'k1', realm: 'karakura', at: 'bridge', title: 'Tear over the river', brief: 'Hollows are breaking through the sky. Purify them.', tutorial: true,
    waves: [{ text: 'Hollows are breaking through the sky. Purify them.', spawn: [['grunt', 4]] }, { text: 'More are coming — an Adjuchas leads them.', spawn: [['grunt', 3], ['adjuchas', 2]] }] },
  { id: 'k2', realm: 'karakura', at: 'arcade', title: 'Shadows in Hanamichi', brief: 'Reiatsu is pooling under the shopping arcade roof.',
    waves: [{ text: 'Hollows are feeding on the arcade crowd.', spawn: [['grunt', 3], ['adjuchas', 1]] }, { text: 'An Arrancar descends from the Garganta.', spawn: [['arrancar', 1, { name: 'Arrancar Scout' }], ['grunt', 2]] }] },
  { id: 'k3', realm: 'karakura', at: 'station', title: 'Menos at the station', brief: 'Something enormous is pushing through above the tracks.',
    waves: [{ text: 'The sky tears open — a Menos Grande!', spawn: [['menos', 1], ['grunt', 2]] }] },
  { id: 'k4', realm: 'karakura', at: 'garganta', title: 'Open the way', brief: 'The trail leads into Hueco Mundo. Reach the Garganta on the river flats.', gate: 'hueco' },
  { id: 'h1', realm: 'hueco', at: 'grove', title: 'The desert stirs', brief: 'Adjuchas packs hunt among the quartz groves.',
    waves: [{ text: 'The desert stirs. Adjuchas packs hunt here.', spawn: [['adjuchas', 3], ['grunt', 2]] }] },
  { id: 'h2', realm: 'hueco', at: 'citadelGate', title: 'Gate of Las Noches', brief: 'Arrancar guard the gate of the white fortress.',
    waves: [{ text: 'Arrancar guards hold the gate.', spawn: [['arrancar', 2], ['adjuchas', 1]] }, { text: 'A Privaron Espada blocks the way.', spawn: [['espada', 1, { name: 'Privaron Espada', title: 'PRIVARON ESPADA', kanji: '十刃落ち', hp: 3600 }]] }] },
  { id: 'h3', realm: 'hueco', at: 'ribs', title: 'The ground splits', brief: 'Black chains rise beneath the colossus bones. Pass through the gate of Hell.', gate: 'hell', spawnGate: true },
  { id: 'x1', realm: 'hell', at: 'front', title: 'Sinners at the chains', brief: 'The damned claw at their chains.',
    waves: [{ text: 'Sinners claw at the chains.', spawn: [['grunt', 4], ['adjuchas', 2]] }] },
  { id: 'x2', realm: 'hell', at: 'gate', title: 'The Gate of Hell', brief: 'A Togabito is breaking its shackles before the great gate.', final: true,
    waves: [{ text: 'A Togabito breaks its shackles.', spawn: [['togabito', 1]] }] },
];

// canon world boss (espada-type AI)
export const JUGRAM = { name: 'JUGRAM HASCHWALTH', title: 'Grandmaster of the Sternritter', kanji: '星十字騎士団', hp: 9000, dmg: 112, xp: 1600, poise: 260,
  custom: { race: 'quincy', fan: 'fan_jugram', name: 'Jugram Haschwalth', body: 'm', height: 1.04, hair: 'hair_long_straight', outfit: 'outfit_quincy_sternritter', weapon: 'wpn_katana', accessories: ['acc_pendant'],
    colors: { hair: '#eadca8', eye: '#3a5a8a', cloth_primary: '#f2f3f6', cloth_secondary: '#dfe3ec', cloth_accent: '#1d2230', glow: '#a8dcff' } } };

// ---------------- side activities ----------------
export const SIDE = {
  karakura: [
    { id: 'ks1', at: 'school', title: 'Duel on the school field', kind: 'side', repeat: 240, waves: [{ text: 'A masked Arrancar is waiting on the field.', spawn: [['arrancar', 1, { name: 'Wandering Arrancar' }]] }] },
    { id: 'ks2', at: 'hub', title: 'Menos sighting', kind: 'menos', repeat: 420, after: 'a1_station', waves: [{ text: 'A Menos Grande looms over downtown!', spawn: [['menos', 1], ['brute', 1], ['adjuchas', 1]] }] },
    { id: 'ks3', at: 'clinic', title: 'Clinic under siege', kind: 'side', repeat: 300, waves: [{ text: 'Hollows are drawn to the wounded at the clinic.', spawn: [['grunt', 4]] }, { text: 'A huge Hollow smashes through the wall!', spawn: [['brute', 1], ['adjuchas', 1]] }] },
  ],
  hueco: [
    { id: 'hs1', at: 'ribs', title: 'Bone-yard hunt', kind: 'side', repeat: 200, waves: [{ text: 'Hollows nest in the colossus bones.', spawn: [['grunt', 3], ['adjuchas', 2]] }] },
  ],
  soul: [
    { id: 'ss1', at: 'dojo', title: 'Training-ground trial', kind: 'side', repeat: 180, waves: [{ text: 'A rogue swordsman challenges you.', spawn: [['arrancar', 1, { name: 'Rogue Swordsman', rogue: true }]] }] },
    { id: 'ss2', at: 'village', title: 'Raid on the outer village', kind: 'side', repeat: 240, waves: [{ text: 'Hollows have slipped past the outer wall!', spawn: [['grunt', 4], ['adjuchas', 1]] }, { text: 'A larger one follows.', spawn: [['adjuchas', 2]] }] },
    { id: 'ss3', at: 'plaza', title: 'Incursion at the Senzaikyū', kind: 'menos', repeat: 400, waves: [{ text: 'A Menos has torn into the court itself!', spawn: [['menos', 1], ['grunt', 3]] }] },
    // world boss: the Wandenreich's Grandmaster. Uses the private fan model in --fan builds (custom.fan),
    // otherwise a Sternritter built from the character kit.
    { id: 'ssb1', at: 'tower1', title: 'The Grandmaster of the Sternritter', kind: 'menos', repeat: 600, waves: [{ text: 'A Quincy in a white cloak stands where the shadows gather. Jugram Haschwalth.', spawn: [['espada', 1, JUGRAM]] }] },
  ],
  hell: [
    { id: 'xs1', at: 'gate', title: 'Chain-breakers', kind: 'side', repeat: 200, waves: [{ text: 'Togabito test the chains again.', spawn: [['adjuchas', 3], ['arrancar', 1, { name: 'Damned Arrancar' }]] }] },
  ],
};
// realm gates: where they stand in each realm and where they lead
export const GATES = {
  karakura: [{ to: 'soul', at: 'senkaimon', kind: 'senkaimon', label: 'Senkaimon — Soul Society' }, { to: 'hueco', at: 'garganta', kind: 'garganta', label: 'Garganta — Hueco Mundo' }, { to: 'hell', at: 'hell', kind: 'hell', label: 'Gate of Hell' }],
  soul: [{ to: 'karakura', at: 'gateS', kind: 'senkaimon', label: 'Senkaimon — Karakura', offset: [0, 0, 20] }],
  hueco: [{ to: 'karakura', at: 'home', kind: 'garganta', label: 'Garganta — Karakura' }],
  hell: [{ to: 'karakura', at: 'home', kind: 'hell', label: 'Gate of Hell — Karakura' }],
};
export const REALM_INFO = {
  karakura: { title: 'KARAKURA TOWN', sub: 'WORLD OF THE LIVING' },
  soul: { title: 'SOUL SOCIETY', sub: 'THE HAKUUN COURT' },
  hueco: { title: 'HUECO MUNDO', sub: 'THE DESERT BEYOND THE GARGANTA' },
  hell: { title: 'HELL', sub: 'THE CONVERGENCE OF THE ABYSS' },
};
export const KIND_COL = { story: '#ffc84a', side: '#6ad8ff', menos: '#ff4a5a', pack: '#ff7a3a', breach: '#ff2a4a', gate: '#e8e4ff' };

// ---------------- world-space marker pillars ----------------
const pillarMat = (col) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { col: { value: new THREE.Color(col) }, t: { value: 0 }, fade: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 col; uniform float t; uniform float fade; varying vec2 vUv;
    void main(){ float h = vUv.y; float a = pow(1.0 - h, 1.6) * (0.55 + 0.45 * sin(h * 40.0 - t * 4.0) * 0.5 + 0.25);
      float edge = 1.0 - abs(vUv.x - 0.5) * 2.0; a *= 0.35 + 0.65 * edge;
      gl_FragColor = vec4(col * a * fade * 1.4, 1.0); }`,
});
const ICON = { story: '!', side: '⚔', menos: '☠', pack: '✖', breach: '✦', gate: '⛩' };
const iconTex = {};
function getIcon(kind, col) {
  const k = kind + col; if (iconTex[k]) return iconTex[k];
  return (iconTex[k] = canvasTex(128, 128, (g) => {
    g.translate(64, 64); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(10,8,16,0.85)'; g.fillRect(-34, -34, 68, 68); g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(-34, -34, 68, 68); g.rotate(-Math.PI / 4);
    g.fillStyle = col; g.font = '900 52px "Noto Sans JP", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ICON[kind] || '!', 0, 3);
  }));
}
export function makeMarker(kind, pos, col = KIND_COL[kind]) {
  const g = new THREE.Group(); g.position.copy(pos);
  const mat = pillarMat(col);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 140, 16, 1, true).translate(0, 70, 0), mat); beam.userData.noOutline = true; beam.renderOrder = 6; beam.frustumCulled = false; g.add(beam);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 140, 8, 1, true).translate(0, 70, 0), mat); core.userData.noOutline = true; core.renderOrder = 6; g.add(core);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.0, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; ring.userData.noOutline = true; g.add(ring);
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: getIcon(kind, col), depthTest: false, transparent: true, fog: false })); icon.position.y = 5.5; icon.scale.setScalar(1.8); icon.renderOrder = 20; g.add(icon);
  g.userData = { mat, ring, icon, kind };
  World.group.add(g);
  return g;
}
const _v = new THREE.Vector3();
export function tickMarker(m, dt, cam) {
  const u = m.userData; u.mat.uniforms.t.value += dt;
  const d = _v.copy(m.position).distanceTo(cam);
  u.mat.uniforms.fade.value = Math.min(1, Math.max(0.12, (d - 8) / 30)); // fade out up close so fights stay readable
  u.ring.scale.setScalar(1 + Math.sin(u.mat.uniforms.t.value * 3) * 0.08);
  u.icon.position.y = 5.5 + Math.min(40, d * 0.06) + Math.sin(u.mat.uniforms.t.value * 2) * 0.3;
  u.icon.scale.setScalar(Math.max(1.6, d * 0.045));
  u.icon.visible = d > 6;
}

// ---------------- minimap / compass data API ----------------
// The HUD reads this each frame; it is pure data (no DOM) so any HUD can draw it.
const _f = new THREE.Vector3();
export function mapSnapshot(OW, G) {
  const p = G.player; if (!p || !World.realm) return null;
  R.camera.getWorldDirection(_f); const heading = Math.atan2(_f.x, -_f.z); // 0 = north (-z), clockwise
  const pois = OW.pois.filter((o) => o.active).map((o) => {
    const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z;
    return { id: o.id, kind: o.kind, label: o.label, x: o.pos.x, z: o.pos.z, color: o.color, dist: Math.hypot(dx, dz), bearing: Math.atan2(dx, -dz), tracked: o.id === OW.trackedId };
  });
  return {
    realm: World.realm, realmTitle: (REALM_INFO[World.realm] || {}).title, district: OW.district,
    player: { x: p.pos.x, z: p.pos.z, yaw: p.yaw }, heading, bounds: World.bounds, image: World.mapImage,
    pois, enemies: G.enemies.filter((e) => !e.dead).map((e) => ({ x: e.pos.x, z: e.pos.z, boss: !!(e.T && (e.T.boss || e.bossBar)) || e.type === 'menos' })),
    tracked: pois.find((o) => o.tracked) || null, objective: OW.objective,
  };
}
