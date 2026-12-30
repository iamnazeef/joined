import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
export interface Place { p?: V3; r?: V3; s?: V3 | number }

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
export function matrix({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place, out = new THREE.Matrix4()) {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return out.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), sc);
}

/** Collects coloured shapes and merges them, so a whole park costs a couple of draw calls. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Everything added inside `fn` is placed relative to `at`. */
  group(at: Place, fn: () => void) {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrix(at)));
    fn();
    this.stack.pop();
  }
  add(geo: THREE.BufferGeometry, color: string | THREE.Color, at: Place = {}, facet = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(matrix(at, m4)).applyMatrix4(this.stack[this.stack.length - 1]);
    if (facet) g.computeVertexNormals();
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: string | THREE.Color, at: Place = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, at); }
  /** A square beam between two points. */
  beam(a: THREE.Vector3, b: THREE.Vector3, t: number, color: string) {
    const d = b.clone().sub(a), g = new THREE.BoxGeometry(t, t, d.length());
    const mat = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(g.applyMatrix4(mat), color);
  }
  merge() { const g = mergeGeometries(this.parts); this.parts = []; return g; }
  mesh(material: THREE.Material) { const m = new THREE.Mesh(this.merge(), material); m.matrixAutoUpdate = false; return m; }
}

/** Small seeded generator, so the city looks the same on every device. */
export function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Objects on this layer also appear in the river's reflection. */
export const REFLECTED = 1;
export function reflected<T extends THREE.Object3D>(o: T): T { o.traverse(c => c.layers.enable(REFLECTED)); return o; }

let glow: THREE.Texture | undefined;
export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.1, 'rgba(255,255,255,.72)'); g.addColorStop(0.22, 'rgba(255,255,255,.27)'); g.addColorStop(0.42, 'rgba(255,255,255,.09)'); g.addColorStop(0.68, 'rgba(255,255,255,.022)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (glow = new THREE.CanvasTexture(c));
}
