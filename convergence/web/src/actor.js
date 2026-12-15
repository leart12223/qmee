import * as THREE from 'three';
const tmpV = new THREE.Vector3();
export class Actor {
  constructor(o = {}) {
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0;
    this.radius = 0.45; this.height = 1.8; this.hp = this.maxHp = 100; this.team = 'enemy';
    this.onGround = true; this.hitstun = 0; this.launched = false; this.juggle = 0; this.dead = false;
    this.poise = this.maxPoise = 0; this.status = {}; this.def = 40; this.mass = 1; this.lastEnemyStep = -99;
    Object.assign(this, o);
  }
  get airborne() { return !this.onGround; }
  center(out = tmpV) { return out.copy(this.pos).setY(this.pos.y + this.height * 0.55); }
}

