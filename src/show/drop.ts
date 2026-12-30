import * as THREE from 'three';
import { glowTexture } from '../world/kit';
import { FLOOR, STAGE } from '../world/floor';

/** The Drop: everything holds back for a few beats, then lets go at once. Times are in seconds on the visitor's own clock. */
export class Drop {
  from = -99; at = -99; private fired = true;
  /** Lands on the first beat of a bar, at least three seconds away. */
  start(now: number, beat: number, bpm: number) { const bar = Math.ceil((beat + bpm / 60 * 3) / 4) * 4; this.from = now; this.at = now + Math.min(6.5, (bar - beat) * 60 / bpm); this.fired = false; return this.at - now; }
  cancel() { this.at = this.from = -99; this.fired = true; }
  busy(now: number) { return now < this.at + 6; }
  /** 0 to 1 while it builds. */
  build(now: number) { return now < this.at ? (now - this.from) / (this.at - this.from) : 0; }
  /** 1 as it lands, easing back to 0. */
  release(now: number) { const t = now - this.at; return t < 0 || t > 7 ? 0 : 1 - (t / 7) ** 2; }
  /** True once, on the frame it lands. */
  lands(now: number) { if (this.fired || now < this.at) return false; this.fired = true; return true; }
}

/** Columns of cold smoke from the front of the stage and the far corners of the floor. */
export class Jets {
  readonly points: THREE.Points; private n: number; private p: Float32Array; private v: Float32Array; private size: Float32Array; private soft: Float32Array; private age: Float32Array; private next = 0; private left = 0; private at: [number, number, number][] = []; private owed = 0;
  constructor(private each: number) {
    for (const z of [-5, -2.5, 2.5, 5]) this.at.push([STAGE.x - 5.2, 0.95, STAGE.z + z]); for (const z of [-1, 1]) this.at.push([FLOOR.x + 6.9, 0.1, FLOOR.z + z * 6.9]);
    this.n = this.at.length * each; const g = new THREE.BufferGeometry(), a = (name: string, k: number) => { const f = new Float32Array(this.n * k); g.setAttribute(name, new THREE.BufferAttribute(f, k)); return f; };
    this.p = a('position', 3); this.size = a('size', 1); this.soft = a('soft', 1); this.v = new Float32Array(this.n * 3); this.age = new Float32Array(this.n).fill(9);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: glowTexture() }, tint: { value: new THREE.Color('#fff') }, high: { value: innerHeight } },
      vertexShader: 'attribute float size,soft; uniform float high; varying float vA; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vA=soft*smoothstep(1.,5.,-p.z); gl_Position=projectionMatrix*p; gl_PointSize=min(size*high*projectionMatrix[1][1]*.5/max(.1,-p.z),high*.3); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 tint; varying float vA; void main(){ float a=sqrt(texture2D(map,gl_PointCoord).r)*vA; if(a<.004) discard; gl_FragColor=vec4(tint,a);\n#include <colorspace_fragment>\n}' }));
    this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 5;
  }
  fire(seconds: number) { this.left = seconds; this.points.visible = true; }
  stop() { this.left = 0; this.age.fill(9); this.points.visible = false; }
  update(dt: number, tint: THREE.Color, high: number) {
    if (!this.points.visible) return; const m = this.points.material as THREE.ShaderMaterial; m.uniforms.high.value = high; (m.uniforms.tint.value as THREE.Color).set('#c9d6dc').lerp(tint, 0.35);
    this.left -= dt; if (this.left > 0) { this.owed += dt * this.each / 1.5; while (this.owed >= 1) { this.owed--; for (const [x, y, z] of this.at) { const i = this.next = (this.next + 1) % this.n, q = Math.random() * 6.3, s = Math.random() * 0.75; this.p.set([x, y, z], i * 3); this.v.set([Math.cos(q) * s, 11 + Math.random() * 3, Math.sin(q) * s], i * 3); this.age[i] = 0; } } }
    let live = this.left > 0; for (let i = 0; i < this.n; i++) { const a = (this.age[i] += dt); if (a > 1.6) { this.soft[i] = 0; continue; } live = true; const k = Math.exp(-dt * 2.7); for (let j = 0; j < 3; j++) { this.v[i * 3 + j] *= k; this.p[i * 3 + j] += this.v[i * 3 + j] * dt; } this.size[i] = 0.6 + a * 2.6; this.soft[i] = 0.8 * (1 - a / 1.6) ** 1.4; }
    for (const n of ['position', 'size', 'soft']) this.points.geometry.attributes[n].needsUpdate = true; this.points.visible = live;
  }
}
