import * as THREE from 'three';
import { Kit, glowTexture } from './kit';
import type { PlayerState, RideKind } from '../core/player';
import type { Solid } from './park';

/** A skateboard or scooter anyone can use. Plain data, like a player, so guests can share them later. */
export interface Ride { id: number; kind: RideKind; color: string; x: number; z: number; heading: number; tilt: number; rider: string | null }
/** How high the deck is, how fast it goes, how quickly it picks up and how long it rolls on. */
export const RIDES: Record<RideKind, { name: string; deck: number; top: number; push: number; roll: number; turn: number }> = {
  scooter: { name: 'scooter', deck: 0.19, top: 13, push: 1.5, roll: 1.9, turn: 2.9 },
  board: { name: 'skateboard', deck: 0.17, top: 11.5, push: 1.9, roll: 0.75, turn: 3.4 },
};
// Four in plain sight. The rest take some finding.
const PARKED: [RideKind, string, number, number, number][] = [
  ['scooter', '#ff8a5c', 6.2, 47.5, -2.4], ['board', '#5df0dc', -5.6, 46.6, 0.6], ['scooter', '#7fd6ff', 29.5, 7.6, 2.6], ['board', '#ffd98a', -14, 7.4, 1.4],
  ['scooter', '#c5f25a', 53.2, 21, 2.2], ['board', '#ff8fb4', 15.8, 38.6, 0.4], ['board', '#b7a4ff', -17, 29.5, 1.1], ['scooter', '#ffd98a', -51.6, 47.5, 0.8], ['board', '#ff8a5c', 54, 45, 2.7], ['scooter', '#ff8fb4', -53.5, 24, 1.5],
];
const JUMP = 0.62;
export const hop = (p: PlayerState, now: number) => { const u = (now - p.emoteAt) / JUMP; return p.emote === 'jump' && u > 0 && u < 1 ? 4 * u * (1 - u) * 1.02 : 0; };

export class Rides {
  readonly group = new THREE.Group(); readonly list: Ride[];
  private mesh: Record<RideKind, THREE.InstancedMesh>; private lights: THREE.Points; private m = new THREE.Matrix4(); private t = new THREE.Matrix4(); private v = new THREE.Vector3();
  constructor(solids: Solid[]) {
    this.list = PARKED.map(([kind, color, x, z, heading], id) => { for (const o of solids) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1, r = o.r + 0.6; if (d < r) { x = o.x + dx / d * r; z = o.z + dz / d * r; } } return { id, kind, color, x, z, heading, tilt: 0, rider: null }; });
    const make = (geo: THREE.BufferGeometry, kind: RideKind) => { const mine = this.list.filter(r => r.kind === kind), m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), mine.length); m.frustumCulled = false; mine.forEach((r, i) => m.setColorAt(i, new THREE.Color(r.color))); this.group.add(m); return m; };
    this.mesh = { scooter: make(scooter(), 'scooter'), board: make(board(), 'board') };
    const n = this.list.length * 2, g = new THREE.BufferGeometry(), c = new Float32Array(n * 3); this.list.forEach((r, i) => { const s = r.kind === 'scooter'; new THREE.Color(s ? '#fff0d0' : r.color).multiplyScalar(s ? 1 : 0.5).toArray(c, i * 6); new THREE.Color(s ? '#ff3b30' : r.color).multiplyScalar(s ? 0.8 : 0.5).toArray(c, i * 6 + 3); });
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.lights = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.75, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.lights.frustumCulled = false; this.group.add(this.lights);
  }
  /** The closest free ride within reach. */
  near(x: number, z: number, reach: number) { let best: Ride | null = null, d = reach; for (const r of this.list) { const q = Math.hypot(r.x - x, r.z - z); if (!r.rider && q < d) { d = q; best = r; } } return best; }
  update(people: Map<string, PlayerState>, now: number) {
    const at = { scooter: 0, board: 0 }, p = this.lights.geometry.attributes.position as THREE.BufferAttribute;
    this.list.forEach((r, i) => {
      const who = r.rider ? people.get(r.rider) : undefined; let y = 0.05; if (who) { r.x = who.x; r.z = who.z; r.heading = who.heading; r.tilt = who.tilt ?? 0; y += hop(who, now); }
      this.m.makeRotationY(r.heading).setPosition(r.x, y, r.z).multiply(this.t.makeRotationZ(who ? r.tilt : r.kind === 'scooter' ? 0.13 : 0)); this.mesh[r.kind].setMatrixAt(at[r.kind]++, this.m);
      const s = r.kind === 'scooter'; this.v.set(0, s ? 0.98 : 0.1, s ? 0.5 : 0.36).applyMatrix4(this.m); p.setXYZ(i * 2, this.v.x, this.v.y, this.v.z); this.v.set(0, s ? 0.2 : 0.1, s ? -0.56 : -0.36).applyMatrix4(this.m); p.setXYZ(i * 2 + 1, this.v.x, this.v.y, this.v.z);
    });
    p.needsUpdate = true; for (const k of ['scooter', 'board'] as const) this.mesh[k].instanceMatrix.needsUpdate = true;
  }
}
const W = '#ffffff', wheel = (k: Kit, r: number, w: number, x: number, z: number, c: string) => k.add(new THREE.CylinderGeometry(r, r, w, 14), c, { p: [x, r, z], r: [0, 0, Math.PI / 2] });
function board() {
  const k = new Kit(); k.box(0.24, 0.025, 0.58, '#3a4247', { p: [0, 0.125, 0] }); k.box(0.245, 0.018, 0.58, W, { p: [0, 0.106, 0] });
  for (const s of [-1, 1]) { k.box(0.24, 0.025, 0.2, '#3a4247', { p: [0, 0.152, s * 0.375], r: [-s * 0.32, 0, 0] }); k.box(0.245, 0.018, 0.2, W, { p: [0, 0.133, s * 0.378], r: [-s * 0.32, 0, 0] }); k.box(0.2, 0.03, 0.05, '#b8c0c2', { p: [0, 0.07, s * 0.24] }); for (const x of [-0.1, 0.1]) wheel(k, 0.05, 0.05, x, s * 0.24, W); }
  return k.merge();
}
function scooter() {
  const k = new Kit(); k.box(0.2, 0.06, 0.72, '#30383c', { p: [0, 0.155, -0.06] }); k.box(0.205, 0.03, 0.72, W, { p: [0, 0.13, -0.06] }); for (const z of [-0.5, 0.5]) { wheel(k, 0.115, 0.06, 0, z, '#20272a'); wheel(k, 0.06, 0.065, 0, z, '#c4cccd'); }
  k.box(0.09, 0.03, 0.24, W, { p: [0, 0.255, -0.5] }); k.box(0.06, 0.22, 0.06, '#30383c', { p: [0, 0.25, 0.4], r: [0.5, 0, 0] });
  k.beam(new THREE.Vector3(0, 0.24, 0.49), new THREE.Vector3(0, 1.12, 0.4), 0.06, W); k.box(0.52, 0.035, 0.035, '#30383c', { p: [0, 1.12, 0.4] }); for (const x of [-0.22, 0.22]) k.box(0.13, 0.05, 0.05, W, { p: [x, 1.12, 0.4] }); k.box(0.08, 0.08, 0.07, W, { p: [0, 0.98, 0.45] });
  return k.merge();
}
