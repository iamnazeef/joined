import * as THREE from 'three';
import type { ShellKind } from '../core/session';
import { glowTexture, reflected, rng } from '../world/kit';
import { trackTargetHeight } from '../world/lights';

/**
 * Fireworks as pure functions of time: each spark is written to the GPU once, and the
 * vertex shader works out where it is now. Bursts cost nothing on the CPU after launch.
 */
const VERT = /* glsl */ `
attribute vec3 vel; attribute vec3 col; attribute vec4 life; // born, lasts, drag, gravity
attribute vec3 look; // size, twinkle, delay behind the leading spark
uniform float uNow,uScale,uMin; varying vec3 vC;
void main(){
  float t=uNow-life.x-look.z, u=t/life.y; 
  if(t<0.||u>1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vC=vec3(0.); return; }
  float k=life.z; vec3 p=position+vel*(1.-exp(-k*t))/k; p.y-=life.w*(t-(1.-exp(-k*t))/k)/k;
  float fade=pow(1.-u,1.35), tail=exp(-look.z*5.5);
  float tw=mix(1.,step(.45,fract(sin(dot(vel.xy,vec2(12.9,78.2))+floor(uNow*18.))*43758.5)),look.y*smoothstep(.35,.6,u));
  vC=mix(col,vec3(1.,.95,.85),.5*exp(-u*15.))*fade*tail*tw*1.6*mix(.03,1.,smoothstep(0.,.3,t));
  vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
  gl_PointSize=max(uMin,look.x*(.45+.55*fade)*mix(.55,1.,tail)*uScale*projectionMatrix[1][1]/-mv.z);
}`;
const FRAG = `uniform sampler2D uMap; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*texture2D(uMap,gl_PointCoord).r,1.);
  #include <colorspace_fragment>
}`;

const WARM = ['#ffb84d', '#ff6a3d', '#ff3d6e', '#ffe0a0'], ALL = [...WARM, '#3fe0cf', '#5aa2ff', '#ff70c0', '#a6f060'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class Fireworks {
  readonly points: THREE.Points;
  /** Drifting smoke, which catches the colour of later bursts. */
  readonly smoke = new THREE.Group();
  private puffs: { s: THREE.Sprite; born: number; size: number }[] = []; private puff = 0;
  /** Colour thrown on the park, sky and water by whatever is bursting now. */
  readonly flash = new THREE.Color(0, 0, 0);
  onBurst: (kind: ShellKind, size: number, x: number, distance: number) => void = () => {};
  onLaunch: (x: number) => void = () => {};
  onHiss: (seconds: number, level: number) => void = () => {};
  private now = 0; private head = 0; private dirty: [number, number][] = [];
  private queue: { at: number; run: () => void }[] = [];
  private attr: Record<'position' | 'vel' | 'col' | 'life' | 'look', THREE.BufferAttribute>;
  private mat: THREE.ShaderMaterial; private c = new THREE.Color();

  constructor(private max: number, private density: number, private mark: string, private flashScale: number) {
    const g = new THREE.BufferGeometry(), A = (n: number) => { const a = new THREE.BufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.attr = { position: A(3), vel: A(3), col: A(3), life: A(4), look: A(3) };
    (this.attr.life.array as Float32Array).fill(-1);
    for (const k in this.attr) g.setAttribute(k, this.attr[k as 'vel']);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNow: { value: 0 }, uMap: { value: glowTexture() }, uScale: { value: 400 }, uMin: { value: 1.3 } } });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5; trackTargetHeight(this.points, this.mat); reflected(this.points);
    const map = smokeTexture(); for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0 })); s.visible = false; s.renderOrder = 4; this.smoke.add(s); this.puffs.push({ s, born: -99, size: 30 }); }
  }

  private haze(x: number, y: number, z: number, size: number) { const p = this.puffs[this.puff++ % this.puffs.length]; p.born = this.now; p.size = size; p.s.position.set(x + between(-6, 6), y - 6, z - 6); p.s.material.rotation = Math.random() * 6; }

  spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, o: { life: number; drag: number; g: number; size: number; twinkle?: number; delay?: number }) {
    const i = this.head; this.head = (this.head + 1) % this.max; const a = this.attr;
    a.position.setXYZ(i, x, y, z); a.vel.setXYZ(i, vx, vy, vz); a.col.setXYZ(i, color.r, color.g, color.b); a.life.setXYZW(i, this.now, o.life, o.drag, o.g); a.look.setXYZ(i, o.size, o.twinkle ?? 0, o.delay ?? 0);
    const last = this.dirty[this.dirty.length - 1]; if (last && last[0] + last[1] === i) last[1]++; else this.dirty.push([i, 1]);
  }
  after(seconds: number, run: () => void) { this.queue.push({ at: this.now + seconds, run }); }
  clear() { this.queue = []; }

  /** Send a shell up from the river and burst it at the top. */
  launch(kind: ShellKind, x = between(-52, 46), y = between(46, 82), z = between(-96, -78), colors?: string[], scale = 1) {
    this.onLaunch(x); const rise = 1.25 + y / 110, k = 0.9, g = 14, from = x + between(-5, 5);
    const vy = (y + g * (rise - (1 - Math.exp(-k * rise)) / k) / k) * k / (1 - Math.exp(-k * rise)), vx = (x - from) * k / (1 - Math.exp(-k * rise)), gold = new THREE.Color('#ffc77a');
    for (let i = 0; i < 12; i++) this.spark(from, 0, z, vx + between(-0.2, 0.2), vy, 0, gold, { life: rise * 1.02, drag: k, g, size: 1.5, delay: i * 0.035 });
    this.after(rise, () => this.burst(kind, x, y, z, colors, scale));
  }

  burst(kind: ShellKind, x: number, y: number, z: number, colors?: string[], scale = 1) {
    const cols = (colors ?? [pick(ALL), pick(ALL)]).map(c => new THREE.Color(c)), D = this.density;
    const ball = (n: number, v: number, o: { life: number; drag: number; g: number; size: number; twinkle?: number }, trail: number, color: (i: number) => THREE.Color, shell = 0.93) => {
      for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + 0.3, q = Math.sqrt(1 - h * h), s = v * (Math.random() * (1 - shell) + shell); for (let j = 0; j < trail; j++) this.spark(x, y, z, Math.cos(a) * q * s, h * s, Math.sin(a) * q * s, color(i), { ...o, life: o.life * (0.85 + 0.15 * ((i * 7) % 5) / 4), delay: j * 0.045 }); }
    };
    if (kind === 'peony') { ball(150 * D, 46 * scale, { life: 2.5, drag: 1.7, g: 5.5, size: 2.1, twinkle: 0.5 }, 4, () => cols[0]); ball(54 * D, 23 * scale, { life: 2, drag: 1.7, g: 5, size: 1.9 }, 3, () => cols[1] ?? cols[0]); }
    if (kind === 'willow') { const gold = colors ? cols[0] : new THREE.Color('#ffb950'); ball(104 * D, 34 * scale, { life: 4.6, drag: 1.25, g: 8.5, size: 1.7, twinkle: 0.7 }, 9, () => gold, 0.7); }
    if (kind === 'crackle') { ball(110 * D, 38 * scale, { life: 1.9, drag: 1.8, g: 5, size: 1.8 }, 3, () => cols[0]); for (let i = 0; i < 26 * D; i++) { const a = Math.random() * 6.283, h = between(-1, 1), q = Math.sqrt(1 - h * h), R = 21 * scale; this.after(between(0.85, 1.7), () => { for (let j = 0; j < 7; j++) this.spark(x + Math.cos(a) * q * R, y + h * R - 3, z + Math.sin(a) * q * R, between(-9, 9), between(-9, 9), between(-9, 9), this.c.set('#fff2d0'), { life: 0.55, drag: 3, g: 5, size: 1.6, twinkle: 1 }); }); } }
    if (kind === 'ring') { const tilt = between(-0.6, 0.6), n = 72 * D; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = (r ? 25 : 42) * scale, px = Math.cos(a) * s, py = Math.sin(a) * s; for (let j = 0; j < 4; j++) this.spark(x, y, z, px * Math.cos(tilt) - py * 0.45 * Math.sin(tilt), px * Math.sin(tilt) + py * (r ? 0.9 : 0.55) * Math.cos(tilt), py * 0.7, cols[r] ?? cols[0], { life: 2.4, drag: 1.7, g: 4, size: 2, delay: j * 0.04 }); } }
    if (kind === 'heart') { const n = 90 * D, col = colors ? cols[0] : new THREE.Color('#ff3d6e'); for (let i = 0; i < n; i++) { const a = i / n * 6.283, hx = 16 * Math.sin(a) ** 3, hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); for (let j = 0; j < 3; j++) { this.spark(x, y, z, hx * 2.3 * scale, hy * 2.3 * scale, 0, col, { life: 2.9, drag: 1.8, g: 2.4, size: 2.2, delay: j * 0.04 }); } this.spark(x, y, z, hx * 1.3 * scale, hy * 1.3 * scale, 0, this.c.set('#ffb3c8'), { life: 2.4, drag: 1.8, g: 2.4, size: 1.6 }); } }
    if (kind === 'mark') { for (const [px, py] of letterPoints(this.mark)) for (let j = 0; j < 3; j++) this.spark(x, y, z, px * 76 * scale, py * 76 * scale, 0, cols[0], { life: 4.6, drag: 1.8, g: 1, size: 2.1, delay: j * 0.03 }); }
    const f = kind === 'mark' ? 1.3 : kind === 'willow' ? 0.8 : 1; this.c.copy(cols[0]).lerp(new THREE.Color('#fff0d8'), 0.35);
    this.haze(x, y, z, 34 * scale); this.flash.lerp(this.c.multiplyScalar(f * this.flashScale), 0.75); this.onBurst(kind, f * scale, x, Math.hypot(x, y, z - 25));
  }

  /** Sparks pouring from the bridge deck. */
  waterfall(point: (u: number, out: THREE.Vector3) => THREE.Vector3, seconds: number) {
    this.onHiss(seconds, 0.34); const p = new THREE.Vector3(), gold = new THREE.Color('#ffd690');
    for (let t = 0; t < seconds; t += 0.07) this.after(t, () => { for (let i = 0; i < 22 * this.density; i++) { point(Math.random(), p); this.spark(p.x, p.y, p.z, between(-0.6, 0.6), between(-3, 0), between(0, 1), gold, { life: 1.35, drag: 0.5, g: 11, size: 1.25, twinkle: 0.5 }); } });
  }
  fountain(x: number, z: number, color: string, seconds: number) {
    this.onHiss(seconds, 0.16); const c = new THREE.Color(color); for (let t = 0; t < seconds; t += 0.05) this.after(t, () => { for (let i = 0; i < 7 * this.density; i++) { const a = Math.random() * 6.283, s = between(0, 5); this.spark(x, 0, z, Math.cos(a) * s, between(24, 34), Math.sin(a) * s, c, { life: 2.1, drag: 0.7, g: 15, size: 1.5, twinkle: 0.4 }); } });
  }

  /** The midnight show: four movements, about eighty seconds. */
  finale(deck: (u: number, out: THREE.Vector3) => THREE.Vector3) {
    this.clear(); const L = (t: number, k: ShellKind, x?: number, y?: number, c?: string[], s?: number) => this.after(t, () => this.launch(k, x, y, undefined, c, s));
    this.after(0.7, () => this.burst('mark', -8, 60, -92, ['#ffc870'], 1)); this.waterfall(deck, 17);
    for (const x of [-46, -8, 32]) this.fountain(x, -84, '#ffc56b', 9);
    for (let i = 0; i < 9; i++) L(0.1 + i * 0.22, 'peony', -52 + i * 12, 40 + Math.abs(4 - i) * 6, [pick(WARM), '#fff0d0'], 0.8);
    for (let t = 5; t < 24; t += 1.05) L(t, pick(['peony', 'crackle', 'ring', 'peony']));
    for (let i = 0; i < 9; i++) L(25 + i * 1.1, 'willow', -46 + ((i * 37) % 92), 58 + (i % 3) * 11, undefined, 1.1);
    L(37, 'heart', -28, 62); L(37.6, 'heart', 26, 66); L(38.6, 'heart', 0, 78, undefined, 1.25);
    for (const t of [42, 45, 48]) for (const x of [-46, -8, 32]) this.after(t, () => this.fountain(x, -84, pick(ALL), 2));
    for (let t = 41; t < 60; t += 0.85) L(t, pick(['ring', 'crackle', 'peony', 'heart']));
    this.after(60, () => this.waterfall(deck, 14));
    for (let t = 60; t < 72; t += 0.36) L(t, pick(['peony', 'crackle', 'peony', 'willow']), undefined, undefined, undefined, between(0.85, 1.2));
    this.after(74.5, () => this.burst('mark', 0, 60, -92, ['#ffd890'], 1)); for (let i = 0; i < 6; i++) L(73.5, 'willow', -50 + i * 20, 78, undefined, 1.25);
  }

  update(dt: number) {
    this.now += dt; this.mat.uniforms.uNow.value = this.now;
    if (this.queue.length) { const due = this.queue.filter(q => q.at <= this.now); if (due.length) { this.queue = this.queue.filter(q => q.at > this.now); due.forEach(q => q.run()); } }
    this.flash.multiplyScalar(Math.exp(-dt * 2.6));
    for (const p of this.puffs) { const a = this.now - p.born, u = a / 16; p.s.visible = u < 1; if (!p.s.visible) continue; p.s.scale.setScalar(p.size * (0.7 + u * 1.3)); p.s.position.x += dt * 1.9; p.s.position.y += dt * 0.3; p.s.material.opacity = 0.3 * Math.min(1, a * 0.8) * (1 - u) ** 1.4; p.s.material.color.setRGB(0.045 + this.flash.r * 0.3, 0.043 + this.flash.g * 0.3, 0.045 + this.flash.b * 0.3); }
    if (this.dirty.length) { for (const k in this.attr) { const a = this.attr[k as 'vel']; for (const [s, n] of this.dirty) a.addUpdateRange(s * a.itemSize, n * a.itemSize); a.needsUpdate = true; } this.dirty = []; }
  }
}

function smokeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = rng(8);
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = r() * 34, R = 12 + r() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.7, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c);
}

let cache: [number, number][] | undefined;
function letterPoints(text: string) {
  if (cache) return cache;
  const W = 96, H = 44, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.font = '800 46px "Big Shoulders Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2, W);
  const d = g.getImageData(0, 0, W, H).data, out: [number, number][] = [];
  for (let j = 0; j < H; j += 2) for (let i = (j / 2) % 2; i < W; i += 2) if (d[(j * W + i) * 4 + 3] > 120) out.push([(i / W - 0.5), (H / 2 - j) / W]);
  return (cache = out);
}
