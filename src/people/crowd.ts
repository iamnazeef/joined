import * as THREE from 'three';
import { RIDES } from '../world/rides';
import { FLOOR } from '../world/floor';
import { show } from '../world/lights';
import type { Emote, Hat, PlayerState } from '../core/player';
import { Kit, glowTexture } from '../world/kit';

/** Everyone in the park, drawn together: one draw call per body part however many people there are. */
const CAP = 72;
type Part = 'torso' | 'collar' | 'head' | 'face' | 'short' | 'long' | 'curly' | 'bun' | 'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'boot' | 'cone' | 'top' | 'crown' | 'cup' | 'stick' | 'glow' | 'band' | 'glasses' | 'frame' | 'fizz' | 'popper' | 'horn' | 'shadow';

/** A chunky seven-bar digit. */
const BARS: Record<string, string> = { 0: 'abcdef', 2: 'abdeg', 7: 'abc' };
function digit(k: Kit, d: string, x: number, y: number, z: number, w: number, h: number, t: number, color: string, turn: number) {
  k.group({ p: [x, y, z], r: [0, turn, 0] }, () => { for (const b of BARS[d] ?? BARS[0]) { if ('adg'.includes(b)) k.box(w, t, t, color, { p: [0, b === 'a' ? h / 2 : b === 'd' ? -h / 2 : 0, 0] }); else k.box(t, h / 2 + t, t, color, { p: ['bc'.includes(b) ? w / 2 : -w / 2, 'bf'.includes(b) ? h / 4 : -h / 4, 0] }); } });
}

function geometries(): Record<Part, THREE.BufferGeometry> {
  const one = (fn: (k: Kit) => void) => { const k = new Kit(); fn(k); return k.merge(); }, W = '#ffffff';
  const lathe = (p: [number, number][], seg = 14) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  return {
    torso: one(k => { k.add(lathe([[0, -0.1], [0.25, -0.1], [0.265, 0], [0.235, 0.22], [0.225, 0.4], [0.19, 0.52], [0.1, 0.58], [0, 0.59]]), W, { s: [1, 1, 0.78] }); for (let i = 0; i < 3; i++) k.add(new THREE.SphereGeometry(0.022, 6, 5), '#d9c9a8', { p: [0, 0.1 + i * 0.13, 0.187 - i * 0.004] }); }),
    collar: one(k => { k.add(new THREE.TorusGeometry(0.125, 0.062, 7, 16), W, { p: [0, 0.57, 0], r: [Math.PI / 2, 0, 0] }); k.box(0.1, 0.27, 0.05, W, { p: [0.08, 0.42, 0.18], r: [-0.12, 0, 0.08] }); }),
    head: one(k => { k.add(new THREE.SphereGeometry(0.235, 18, 14), W, { p: [0, 0.23, 0], s: [1, 1.03, 0.96] }); for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.05, 8, 6), W, { p: [s * 0.235, 0.21, 0] }); k.add(new THREE.SphereGeometry(0.03, 8, 6), W, { p: [0, 0.2, 0.228] }); }),
    face: one(k => { for (const s of [-1, 1]) { k.add(new THREE.SphereGeometry(0.028, 8, 8), '#1c1512', { p: [s * 0.085, 0.25, 0.206], s: [1, 1.35, 0.5] }); k.add(new THREE.SphereGeometry(0.009, 5, 4), '#fff', { p: [s * 0.085 + 0.01, 0.266, 0.221] }); k.add(new THREE.SphereGeometry(0.036, 8, 6), '#f08a74', { p: [s * 0.14, 0.175, 0.17], s: [1, 0.6, 0.4] }); k.box(0.06, 0.013, 0.012, '#3a2a22', { p: [s * 0.088, 0.318, 0.2], r: [0, 0, -s * 0.12] }); } k.add(new THREE.TorusGeometry(0.05, 0.009, 5, 10, Math.PI), '#7c2f28', { p: [0, 0.158, 0.214], r: [0.15, 0, Math.PI] }); }),
    short: one(k => { k.add(new THREE.SphereGeometry(0.252, 16, 10, 0, 6.283, 0, 1.45), W, { p: [0, 0.255, -0.022], r: [-0.32, 0, 0] }); k.add(new THREE.SphereGeometry(0.1, 10, 8), W, { p: [0.06, 0.45, 0.1], s: [1.5, 0.6, 1] }); }),
    long: one(k => { k.add(new THREE.SphereGeometry(0.258, 16, 10, 0, 6.283, 0, 1.5), W, { p: [0, 0.25, -0.02], r: [-0.3, 0, 0] }); k.add(new THREE.CapsuleGeometry(0.2, 0.26, 5, 14), W, { p: [0, 0.07, -0.11], s: [1.12, 1, 0.55] }); }),
    curly: one(k => { for (let i = 0; i < 17; i++) { const a = i * 2.4, h = 1 - i / 17 * 1.0, q = Math.sqrt(Math.max(0, 1 - h * h)); k.add(new THREE.IcosahedronGeometry(0.105, 1), W, { p: [Math.cos(a) * q * 0.225, 0.27 + h * 0.2, Math.sin(a) * q * 0.215 - 0.05] }); } }),
    bun: one(k => { k.add(new THREE.SphereGeometry(0.25, 16, 10, 0, 6.283, 0, 1.5), W, { p: [0, 0.25, -0.02], r: [-0.38, 0, 0] }); k.add(new THREE.SphereGeometry(0.11, 12, 9), W, { p: [0, 0.5, -0.1] }); }),
    upperArm: one(k => k.add(new THREE.CapsuleGeometry(0.075, 0.2, 4, 9), W, { p: [0, -0.12, 0] })),
    foreArm: one(k => { k.add(new THREE.CapsuleGeometry(0.066, 0.17, 4, 9), W, { p: [0, -0.11, 0] }); }),
    hand: one(k => k.add(new THREE.SphereGeometry(0.068, 9, 7), W, { p: [0, -0.27, 0] })),
    thigh: one(k => k.add(new THREE.CapsuleGeometry(0.088, 0.22, 4, 9), W, { p: [0, -0.14, 0] })),
    shin: one(k => k.add(new THREE.CapsuleGeometry(0.076, 0.2, 4, 9), W, { p: [0, -0.13, 0] })),
    boot: one(k => { k.add(new THREE.CapsuleGeometry(0.082, 0.12, 4, 9), W, { p: [0, -0.31, 0.05], r: [Math.PI / 2, 0, 0] }); k.box(0.16, 0.04, 0.29, '#efe2cc', { p: [0, -0.385, 0.05] }); }),
    cone: one(k => { k.add(new THREE.ConeGeometry(0.17, 0.42, 16), '#e5533d', { p: [0, 0.65, -0.03], r: [-0.12, 0, 0] }); k.add(new THREE.TorusGeometry(0.13, 0.022, 6, 16), '#ffd98a', { p: [0, 0.55, -0.02], r: [1.45, 0, 0] }); k.add(new THREE.TorusGeometry(0.075, 0.018, 6, 14), '#ffd98a', { p: [0, 0.69, -0.035], r: [1.45, 0, 0] }); k.add(new THREE.SphereGeometry(0.06, 8, 6), '#ffd98a', { p: [0, 0.87, -0.055] }); }),
    top: one(k => { k.add(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 20), '#1c2b30', { p: [0, 0.44, -0.02], r: [-0.08, 0, 0] }); k.add(new THREE.CylinderGeometry(0.215, 0.2, 0.32, 18), '#1c2b30', { p: [0, 0.6, -0.03], r: [-0.08, 0, 0] }); k.add(new THREE.CylinderGeometry(0.208, 0.206, 0.07, 18), '#e5533d', { p: [0, 0.49, -0.025], r: [-0.08, 0, 0] }); }),
    crown: one(k => { k.add(new THREE.CylinderGeometry(0.2, 0.19, 0.1, 18, 1, true), '#ffc94f', { p: [0, 0.47, -0.02] }); k.add(new THREE.CylinderGeometry(0.19, 0.2, 0.1, 18, 1, true).scale(-1, 1, 1), '#d79a2b', { p: [0, 0.47, -0.02] }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; k.add(new THREE.ConeGeometry(0.055, 0.15, 5), '#ffc94f', { p: [Math.sin(a) * 0.19, 0.57, Math.cos(a) * 0.19 - 0.02] }); k.add(new THREE.SphereGeometry(0.024, 6, 5), i % 2 ? '#ff5a7a' : '#5df0dc', { p: [Math.sin(a) * 0.19, 0.655, Math.cos(a) * 0.19 - 0.02] }); } }),
    cup: one(k => { k.add(new THREE.CylinderGeometry(0.075, 0.056, 0.16, 12), W, { p: [0, -0.27, 0.09] }); k.add(new THREE.CylinderGeometry(0.066, 0.066, 0.01, 12), '#7a4326', { p: [0, -0.188, 0.09] }); k.add(new THREE.CylinderGeometry(0.073, 0.066, 0.06, 12), '#e5533d', { p: [0, -0.27, 0.09] }); }),
    stick: one(k => k.add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 5), '#9a9a9a', { p: [0, -0.32, 0.24], r: [Math.PI / 2 - 0.25, 0, 0] })),
    band: one(k => k.add(new THREE.TorusGeometry(0.066, 0.02, 6, 14), W, { p: [0, -0.2, 0], r: [Math.PI / 2, 0, 0] })),
    glasses: one(k => [...'2027'].forEach((d, i) => digit(k, d, (i - 1.5) * 0.126, 0.255, 0.278 - Math.abs(i - 1.5) * 0.014, 0.084, 0.16, 0.021, i % 2 ? '#ffd15c' : '#ff6a3d', (i - 1.5) * 0.1))),
    // A gold picture frame, held up around the face.
    frame: one(k => { for (const s of [-1, 1]) { k.box(0.075, 0.98, 0.05, '#e9b244', { p: [s * 0.47, 0.72, 0.36] }); k.box(1.01, s < 0 ? 0.2 : 0.075, 0.05, '#e9b244', { p: [0, s < 0 ? 0.24 : 1.2, 0.36] }); } [...'2027'].forEach((d, i) => digit(k, d, (i - 1.5) * 0.12, 0.24, 0.392, 0.08, 0.13, 0.02, '#4b1f0c', 0)); }),
    // Held upright, like the cup: origin at the hand.
    fizz: one(k => { k.add(lathe([[0, -0.1], [0.045, -0.1], [0.04, -0.09], [0.008, -0.08], [0.008, 0.02], [0.03, 0.05], [0.042, 0.13], [0.038, 0.22]], 12), '#dfeef0'); k.add(new THREE.CylinderGeometry(0.044, 0.026, 0.13, 12), '#ffc55a', { p: [0, 0.115, 0] }); k.add(new THREE.CylinderGeometry(0.044, 0.044, 0.012, 12), '#fff3d2', { p: [0, 0.185, 0] }); }),
    popper: one(k => { k.add(new THREE.CylinderGeometry(0.075, 0.03, 0.24, 14), '#7a4fb0', { p: [0, -0.3, 0.17], r: [Math.PI / 2 - 0.2, 0, 0] }); k.add(new THREE.CylinderGeometry(0.079, 0.074, 0.035, 14), '#ffc94f', { p: [0, -0.278, 0.275], r: [Math.PI / 2 - 0.2, 0, 0] }); }),
    horn: one(k => { k.add(new THREE.CylinderGeometry(0.06, 0.014, 0.3, 14), '#ffc94f', { p: [0, -0.3, 0.17], r: [Math.PI / 2 - 0.1, 0, 0] }); k.add(new THREE.TorusGeometry(0.06, 0.012, 6, 16), '#e5533d', { p: [0, -0.285, 0.32], r: [-0.1, 0, 0] }); }),
    glow: one(k => k.add(new THREE.CapsuleGeometry(0.03, 0.42, 4, 8), W, { p: [0, -0.31, 0.22], r: [Math.PI / 2 - 0.2, 0, 0] })),
    shadow: new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2),
  };
}

interface Pose { y: number; sway: number; lean: number; roll: number; twist: number; headX: number; headY: number; headZ: number;
  aL: [number, number]; eL: number; aR: [number, number]; eR: number; lL: number; kL: number; lR: number; kR: number; splay: number; spin: number }
// Arms are [forward, outward]; e is the elbow, l the hip, k the knee.
const rest = (): Pose => ({ y: 0, sway: 0, lean: 0, roll: 0, twist: 0, headX: 0, headY: 0, headZ: 0, aL: [0, 0.16], eL: 0.25, aR: [0, 0.16], eR: 0.25, lL: 0, kL: 0, lR: 0, kR: 0, splay: 0.03, spin: 0 });
const { sin, cos, abs, PI } = Math;

function emotePose(p: Pose, e: Emote, t: number, b: number) {
  const beat = b * PI, bounce = abs(sin(beat));
  switch (e) {
    case 'wave': p.aR = [0.15, 2.65 + sin(t * 11) * 0.28]; p.eR = 0.35 + sin(t * 11) * 0.25; p.headZ = 0.12; p.roll = 0.04; break;
    case 'cheer': p.y = abs(sin(t * 7.5)) * 0.2; p.aL = p.aR = [0.2, 2.6 + sin(t * 15) * 0.2]; p.eL = p.eR = 0.3; p.headX = -0.22; p.kL = p.kR = 0.5 * (1 - abs(sin(t * 7.5))); p.lL = p.lR = -p.kL / 2; break;
    case 'jump': { const u = Math.min(t / 0.62, 1); p.y = 4 * u * (1 - u) * 0.95; p.aL = p.aR = [0.5, 0.5 + sin(u * PI) * 1.7]; p.kL = sin(u * PI) * 1.2; p.kR = sin(u * PI) * 0.7; p.lL = -p.kL * 0.6; p.lR = -p.kR * 0.4; break; }
    case 'step': { const s = sin(beat); p.sway = s * 0.2; p.roll = -s * 0.09; p.y = -0.05 + abs(cos(beat)) * 0.06; p.lL = -Math.max(0, s) * 0.5; p.kL = Math.max(0, s) * 0.9; p.lR = -Math.max(0, -s) * 0.5; p.kR = Math.max(0, -s) * 0.9; p.aL = [0.7 + s * 0.6, 0.3]; p.aR = [0.7 - s * 0.6, 0.3]; p.eL = p.eR = 1.5; p.twist = s * 0.28; p.headZ = s * 0.12; break; }
    case 'bhangra': { const s = sin(beat), up = sin(beat * 2); p.y = bounce * 0.17; p.aL = [0.1, 2.35 + up * 0.28]; p.aR = [0.1, 2.35 - up * 0.28]; p.eL = 0.9 - up * 0.5; p.eR = 0.9 + up * 0.5; p.lL = s > 0 ? -1.05 * s : 0; p.kL = s > 0 ? 1.35 * s : 0; p.lR = s < 0 ? 1.05 * s : 0; p.kR = s < 0 ? -1.35 * s : 0; p.roll = s * 0.09; p.headZ = -s * 0.14; p.splay = 0.14; break; }
    case 'disco': { const s = sin(beat), hi = s > 0 ? s : 0; p.aR = [0.5 + hi * 0.35, 0.3 + hi * 2.15]; p.eR = 0.5 - hi * 0.45; p.aL = [-0.2, 0.75]; p.eL = 1.75; p.twist = -0.35 + hi * 0.7; p.roll = 0.09 - hi * 0.2; p.sway = 0.08 - hi * 0.14; p.kR = 0.35 * bounce; p.lR = -0.2 * bounce; p.splay = 0.17; p.headY = -0.3 + hi * 0.7; p.headX = -hi * 0.22; p.y = -0.04 + bounce * 0.05; break; }
    case 'spin': { const u = Math.min(t / 1.7, 1), q = u * u * (3 - 2 * u); p.spin = q * PI * 4; const o = sin(u * PI); p.aL = p.aR = [0.1, 0.2 + o * 1.35]; p.eL = p.eR = 0.2; p.y = o * 0.1; p.kL = o * 0.9; p.lL = -o * 0.5; p.headX = -0.1 * o; break; }
    case 'toast': { const up = Math.min(1, t / 0.35), sip = t > 2 ? Math.min(1, (t - 2) / 0.35) : 0; p.aR = [0.75 + up * 1.15 - sip * 0.95, 0.12 + up * 0.1 - sip * 0.3]; p.eR = 0.95 - up * 0.6 + sip * 1.6; p.headX = -0.2 * up; p.lean = -0.04; break; }
    case 'blow': p.aR = [1.0, -0.35]; p.eR = 1.55; p.lean = t < 0.9 ? 0.16 : 0; p.headX = t < 0.9 ? -0.1 : 0; break;
    // Everyone off the ground together, once a beat.
    case 'bounce': { const u = abs(sin(beat)), s = sin(beat * 2); p.y = u * 0.34; p.aR = [0.25, 2.5 + s * 0.22]; p.aL = [0.3, 2.2 - s * 0.3]; p.eR = p.eL = 0.35; p.kL = p.kR = 0.7 * (1 - u); p.lL = p.lR = -p.kL * 0.5; p.headX = -0.18; p.roll = sin(beat / 2) * 0.07; break; }
    case 'left': case 'right': { const q = hit(t), s = e === 'left' ? 1 : -1; p.sway = s * 0.26 * q; p.roll = -s * 0.34 * q; const out: [number, number] = [0.1, 0.16 + 1.5 * q], tuck: [number, number] = [0.7 * q, 0.2]; p.aL = s > 0 ? out : tuck; p.aR = s > 0 ? tuck : out; p.eL = s > 0 ? 0.1 : 0.25 + 1.5 * q; p.eR = s > 0 ? 0.25 + 1.5 * q : 0.1; p.splay = 0.03 + 0.2 * q; p.headZ = s * 0.2 * q; break; }
    case 'up': { const q = hit(t); p.y = 0.16 * q; p.aL = p.aR = [0.15, 0.16 + 2.55 * q]; p.eL = p.eR = 0.15; p.headX = -0.25 * q; break; }
    case 'down': { const q = hit(t); p.y = -0.2 * q; p.kL = p.kR = 1.5 * q; p.lL = p.lR = -0.85 * q; p.splay = 0.03 + 0.14 * q; p.lean = 0.3 * q; p.aL = p.aR = [0.9 * q, 0.3]; p.eL = p.eR = 0.25 + 0.5 * q; break; }
    case 'star': p.aL = p.aR = [0.05, 2.1]; p.eL = p.eR = 0.08; p.splay = 0.32; p.y = -0.03; p.headZ = 0.1; break;
    case 'point': p.aR = [1.45, 0.12]; p.eR = 0.05; p.aL = [-0.2, 0.8]; p.eL = 1.75; p.lean = 0.08; p.roll = 0.08; p.headZ = -0.14; p.kL = 0.3; p.lL = -0.18; break;
    case 'cool': p.aL = [0.72, -0.12]; p.aR = [0.88, -0.12]; p.eL = p.eR = 1.5; p.lean = -0.07; p.headX = -0.08; p.headZ = 0.12; p.splay = 0.12; p.twist = 0.18; break;
    // Hips lead and one hand flicks high, changing sides every four beats.
    case 'thumka': { const s = sin(beat), left = Math.floor(b / 4) % 2 ? -1 : 1, hi: [number, number] = [0.35, 2.0 + sin(beat * 2) * 0.22], hip: [number, number] = [-0.25, 0.8]; p.sway = s * 0.17; p.roll = -s * 0.2; p.twist = left * 0.3 + s * 0.16; p.aR = left > 0 ? hi : hip; p.aL = left > 0 ? hip : hi; p.eR = left > 0 ? 0.55 + s * 0.3 : 1.8; p.eL = left > 0 ? 1.8 : 0.55 - s * 0.3; p.kL = Math.max(0, s) * 0.75; p.lL = -p.kL * 0.5; p.kR = Math.max(0, -s) * 0.75; p.lR = -p.kR * 0.5; p.headZ = s * 0.2; p.y = -0.04; break; }
    // Hands joined over the head like a snake's hood, the whole body weaving under them.
    case 'naagin': { const s = sin(beat / 2), low = 0.5 - 0.5 * cos(beat / 4), n = sin(beat * 2) * 0.1; p.aL = p.aR = [2.8 + n, 0.42]; p.eL = p.eR = 0.2 - n; p.sway = s * 0.16; p.roll = -s * 0.24; p.twist = sin(beat / 2 + 0.9) * 0.45; p.lean = 0.16 + low * 0.14; p.headZ = s * 0.25; p.headY = -s * 0.3; p.kL = p.kR = 0.35 + low * 0.95; p.lL = p.lR = -p.kL * 0.52; p.y = -0.03 - low * 0.17; p.splay = 0.1; break; }
    // Street style: low, fast stamps with both fists rolling.
    case 'kuthu': { const f = sin(beat * 2), g = cos(beat * 2), s = sin(beat); p.y = -0.1 + abs(f) * 0.13; p.lean = 0.24; p.lL = -0.35 - Math.max(0, f) * 0.95; p.kL = 0.6 + Math.max(0, f) * 1.0; p.lR = -0.35 - Math.max(0, -f) * 0.95; p.kR = 0.6 + Math.max(0, -f) * 1.0; p.splay = 0.24; p.aL = [1.25 + f * 0.55, 0.5 + g * 0.2]; p.aR = [1.25 - f * 0.55, 0.5 - g * 0.2]; p.eL = 1.5 + g * 0.45; p.eR = 1.5 - g * 0.45; p.roll = s * 0.12; p.twist = s * 0.35; p.headX = -0.12 + abs(f) * 0.14; p.headZ = -s * 0.14; break; }
    // Bend and clap low to one side, rise and clap high on the other.
    case 'kaikotti': { const c = cos(beat), up = 0.5 + 0.5 * sin(beat / 2), side = sin(beat / 2 + 0.7), open = abs(c); p.lean = 0.42 * (1 - up); p.twist = side * 0.6; p.aL = p.aR = [0.95 + up * 1.35, (open * 0.75 - 0.3) * (1 - 2 * up)]; p.eL = p.eR = 0.55; p.sway = side * 0.15; p.lL = -Math.max(0, side) * 0.45; p.kL = 0.25 + Math.max(0, side) * 0.5; p.lR = -Math.max(0, -side) * 0.45; p.kR = 0.25 + Math.max(0, -side) * 0.5; p.y = -0.05 - (1 - up) * 0.05; p.headX = 0.2 - up * 0.35; break; }
    // One arm out as if round a friend's shoulders while the feet kick out and hook back.
    case 'hook': { const f = sin(beat * 2), left = Math.floor(b / 4) % 2, kick = [-0.25 - f * 0.65, 0.35 + Math.max(0, -f) * 1.2]; p.y = -0.04 + abs(cos(beat * 2)) * 0.09; p.aL = [0.15, 1.45]; p.eL = 0.15; p.aR = [0.75 + f * 0.2, 0.25]; p.eR = 1.75; if (left) { p.lL = kick[0]; p.kL = kick[1]; p.lR = -0.12; p.kR = 0.28; } else { p.lR = kick[0]; p.kR = kick[1]; p.lL = -0.12; p.kL = 0.28; } p.roll = (left ? 1 : -1) * 0.08; p.lean = 0.05 - f * 0.08; p.splay = 0.08; p.headZ = (left ? -1 : 1) * 0.1; break; }
    // Straight arms swing one way, hips the other, passing in front and behind by turns.
    case 'floss': { const s = sin(beat * 2), front = Math.floor(b + 0.25) % 2 ? 0.45 : -0.45; p.sway = -s * 0.15; p.roll = s * 0.08; p.aL = [front, 0.12 + s * 0.72]; p.aR = [-front, 0.12 - s * 0.72]; p.eL = p.eR = 0.06; p.kL = 0.2 + Math.max(0, -s) * 0.3; p.kR = 0.2 + Math.max(0, s) * 0.3; p.lL = -p.kL * 0.5; p.lR = -p.kR * 0.5; p.y = -0.03; p.splay = 0.1; break; }
  }
}
/** In fast, held a moment, out again. */
function hit(t: number) { return Math.min(1, t / 0.09) * Math.max(0, Math.min(1, (0.58 - t) / 0.22)); }
export const EMOTE_LENGTH: Partial<Record<Emote, number>> = { wave: 2.4, cheer: 2.6, jump: 0.62, spin: 1.7, toast: 3.4, blow: 1.3, left: 0.6, right: 0.6, up: 0.6, down: 0.6 };

const HATS: Hat[] = ['cone', 'top', 'crown'];
const GLOW: Record<string, string> = { 'glow-aqua': '#5df0dc', 'glow-pink': '#ff6fb0', 'glow-lime': '#c5f25a' };
const M = () => new THREE.Matrix4();

/** Height of each deck, wheels included. */
const DECKS = { scooter: RIDES.scooter.deck + 0.05, board: RIDES.board.deck + 0.05 };

export class Crowd {
  readonly group = new THREE.Group();
  /** Where each person's head and right hand ended up this frame, by id. */
  readonly anchors = new Map<string, { head: THREE.Vector3; hand: THREE.Vector3 }>();
  private mesh = {} as Record<Part, THREE.InstancedMesh>;
  private count = {} as Record<Part, number>;
  private phase = new Map<string, { walk: number; blend: number; lie: number; turn: number; pose: Pose }>();
  /** Cups and sticks people have put down. They stay a while, then someone tidies up. */
  private left: { held: PlayerState['held']; at: THREE.Matrix4; until: number }[] = [];
  setDown(held: PlayerState['held'], x: number, z: number, until: number) { this.left.push({ held, at: new THREE.Matrix4().makeRotationY(Math.random() * 6).setPosition(x, 0, z), until }); if (this.left.length > 12) this.left.shift(); }

  constructor() {
    const lambert = new THREE.MeshLambertMaterial({ vertexColors: true }), basic = new THREE.MeshBasicMaterial({ vertexColors: true });
    const shade = new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#000', transparent: true, opacity: 0.0, depthWrite: false });
    shade.alphaMap = glowTexture(); shade.map = null; shade.opacity = 0.85; shade.polygonOffset = true; shade.polygonOffsetFactor = -2;
    for (const [name, geo] of Object.entries(geometries()) as [Part, THREE.BufferGeometry][]) {
      const two = ['upperArm', 'foreArm', 'hand', 'thigh', 'shin', 'boot'].includes(name);
      const mesh = new THREE.InstancedMesh(geo, name === 'shadow' ? shade : name === 'glow' || name === 'band' ? basic : lambert, CAP * (two ? 2 : 1));
      mesh.frustumCulled = false; if (name !== 'shadow') mesh.setColorAt(0, new THREE.Color()); this.mesh[name] = mesh; this.group.add(mesh);
    }
    const lg = new THREE.BufferGeometry(); for (const n of ['position', 'color']) lg.setAttribute(n, new THREE.BufferAttribute(new Float32Array(CAP * 6), 3)); this.lights.geometry = lg; this.lights.material = new THREE.PointsMaterial({ size: 0.62, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.lights.frustumCulled = false; this.group.add(this.lights);
  }
  private c = new THREE.Color();
  private put(part: Part, m: THREE.Matrix4, color?: string) {
    const i = this.count[part]++, mesh = this.mesh[part]; if (i >= mesh.instanceMatrix.count) return;
    mesh.setMatrixAt(i, m); if (part !== 'shadow') mesh.setColorAt(i, this.c.set(color ?? '#ffffff'));
  }

  private a = M(); private b = M(); private base = M(); private body = M(); private e = new THREE.Euler(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  private joint(out: THREE.Matrix4, parent: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    this.b.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YZX')), this.one); return out.multiplyMatrices(parent, this.b);
  }

  /** How hard the wristbands glow, for a drop or a quiet moment. */
  thrill = 0; private w = new THREE.Color(); private lights = new THREE.Points(); private lit = 0;
  /** Every wristband shows the same colour and changes on the bar. They burn brightest by the dance floor. */
  private wrist(s: PlayerState, beat: number) {
    const near = Math.max(0, 1 - Math.max(0, Math.hypot(s.x - FLOOR.x, s.z - FLOOR.z) - 9) / 45), t = ((Math.floor(beat / 4) * 0.21) % 1) * 3, i = Math.floor(t), c = [show.uA.value, show.uB.value, show.uC.value];
    return this.w.copy(c[i % 3]).lerp(c[(i + 1) % 3], t - i).multiplyScalar(Math.min(1, (0.3 + 0.7 * Math.exp(-2.6 * (beat % 1))) * (0.35 + 0.65 * near) + this.thrill * 0.6));
  }
  private shine(at: THREE.Vector3, c: THREE.Color, k: number) { const g = this.lights.geometry; if (this.lit >= CAP * 2) return; g.attributes.position.setXYZ(this.lit, at.x, at.y, at.z); g.attributes.color.setXYZ(this.lit++, c.r * k, c.g * k, c.b * k); }

  /** @param now seconds @param beat beats since the music began */
  update(people: Iterable<PlayerState>, now: number, beat: number, dt: number) {
    for (const k in this.mesh) this.count[k as Part] = 0; this.lit = 0;
    for (const p of people) this.draw(p, now, beat, dt);
    const g = this.lights.geometry; g.setDrawRange(0, this.lit); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    this.left = this.left.filter(l => now < l.until);
    for (const l of this.left) { if (l.held === 'fizz' || l.held === 'popper' || l.held === 'horn') { this.put(l.held, this.b.makeTranslation(0, l.held === 'fizz' ? 0.15 : 0.37, 0).premultiply(l.at)); continue; } const cup = l.held === 'chai' || l.held === 'cocoa', m = this.b.makeTranslation(0, cup ? 0.35 : l.held.startsWith('glow') ? 0.085 : 0.03, 0).premultiply(l.at); if (!cup) m.multiply(this.a.makeRotationX(l.held.startsWith('glow') ? 0.2 : 0.25)).multiply(this.a.makeTranslation(0, l.held.startsWith('glow') ? 0.31 : 0.32, 0)); this.put(cup ? 'cup' : l.held.startsWith('glow') ? 'glow' : 'stick', m, cup ? '#fff1dc' : GLOW[l.held]); }
    for (const k in this.mesh) { const m = this.mesh[k as Part]; m.count = Math.min(this.count[k as Part], m.instanceMatrix.count); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  private draw(s: PlayerState, now: number, beat: number, dt: number) {
    let st = this.phase.get(s.id); if (!st) { st = { walk: Math.random() * 6, blend: 0, lie: 0, turn: 0, pose: rest() }; this.phase.set(s.id, st); }
    st.blend += ((s.speed > 0.2 && !s.ride ? Math.min(1, s.speed / 4) : 0) - st.blend) * Math.min(1, dt * 10); st.walk += dt * (2.2 + (s.ride ? 0 : s.speed) * 1.35);
    const w = rest(), g = st.blend, sw = sin(st.walk), run = s.ride ? 0 : Math.max(0, (s.speed - 5) / 4);
    const breathe = sin(now * 1.7 + st.walk * 0.02);
    w.lL = sw * 0.72 * g; w.lR = -sw * 0.72 * g; w.kL = Math.max(0, cos(st.walk)) * 0.95 * g; w.kR = Math.max(0, -cos(st.walk)) * 0.95 * g;
    w.aL = [-sw * 0.62 * g, 0.16 + breathe * 0.015]; w.aR = [sw * 0.62 * g, 0.16 + breathe * 0.015]; w.eL = w.eR = 0.25 + 0.5 * g + run * 0.6; w.lean = (0.06 + run * 0.12) * g; w.y = abs(cos(st.walk)) * 0.045 * g + breathe * 0.006; w.twist = sw * 0.12 * g;
    if (s.ride === 'scooter') { w.aL = w.aR = [0.98, -0.02]; w.eL = w.eR = 0.12; w.lL = -0.2; w.kL = 0.16; w.lR = 0.22; w.kR = 0.1; w.lean = 0.05; }
    if (s.ride === 'board') { const push = Math.min(1, s.speed / 9), bob = sin(now * 5) * 0.03 * push; w.splay = 0.27; w.kL = w.kR = 0.3 + push * 0.35 + bob; w.lL = w.lR = -w.kL * 0.5; w.y = -0.05 - push * 0.05; w.aL = [0.15, 0.75 + push * 0.35 + bob * 2]; w.aR = [0.1, 0.6 + push * 0.3 - bob * 2]; w.eL = w.eR = 0.4; w.headY = -1.05; w.lean = 0.1 + push * 0.08; }
    if (s.conga) { const kick = Math.floor(beat) % 4 === 3 ? sin((beat % 1) * PI) : 0, side = Math.floor(beat / 4) % 2; w.sway = sin(beat * PI) * 0.09; w.roll = -sin(beat * PI) * 0.1; if (side) { w.lL = -0.95 * kick + w.lL * (1 - kick); } else w.lR = -0.95 * kick + w.lR * (1 - kick); if (s.conga === 'follow') { w.aL = w.aR = [1.28, -0.04]; w.eL = w.eR = 0.12; } else { w.aL = [0.2, 2.2 + sin(beat * PI) * 0.3]; w.aR = [0.2, 2.2 - sin(beat * PI) * 0.3]; } }
    if (s.held !== 'none') { const up = s.held.startsWith('glow'); w.aR = up ? [2.2 + sin(beat * PI) * 0.25, 0.25 + sin(beat * PI) * 0.2] : [0.75, 0.12]; w.eR = up ? 0.35 : 0.95; }
    if (s.emote) { const keep = w.aR; emotePose(w, s.emote, now - s.emoteAt, beat); if (s.held.startsWith('glow') && w.aR === keep) w.aR = [2.2, 0.3]; if ((s.held === 'chai' || s.held === 'cocoa' || s.held === 'fizz') && s.emote !== 'cheer' && s.emote !== 'toast') { w.aR = [0.75, 0.12]; w.eR = 0.95; } } // nobody dances their drink onto the floor
    if (s.rest != null) { Object.assign(w, rest()); w.aL = [-0.1, 0.42]; w.eL = 0.35; w.aR = s.held === 'none' ? [0.55, 0.3] : [0.5, 0.4]; w.eR = s.held === 'none' ? 1.7 : 1.0; w.headX = 0.12; w.y = breathe * 0.004; if (s.rest % 3 !== 1) { w.lR = -0.75; w.kR = 1.45; } }
    if (s.prop === 'frame') { w.aL = w.aR = [1.15, 0.72]; w.eL = w.eR = 0.75; }
    // Ease between poses so nothing snaps.
    const k = Math.min(1, dt * 16), P = st.pose; for (const key in P) { const kk = key as keyof Pose, to = w[kk]; if (Array.isArray(to)) { const f = P[kk] as [number, number]; f[0] += (to[0] - f[0]) * k; f[1] += (to[1] - f[1]) * k; } else (P as unknown as Record<string, number>)[kk] = kk === 'spin' ? to as number : (P[kk] as number) + ((to as number) - (P[kk] as number)) * k; }

    const L = s.look, trousers = '#2c3f4a', up = (s.floor ?? 0) + (s.ride ? DECKS[s.ride] : 0), root = this.base.makeRotationY(s.heading).setPosition(s.x, up, s.z), HIP = 0.79;
    st.turn += ((s.ride === 'board' ? 1.25 : 0) - st.turn) * Math.min(1, dt * 9); if (s.ride && s.tilt) root.multiply(this.a.makeRotationZ(s.tilt)); root.multiply(this.a.makeRotationY(P.spin + st.turn));
    st.lie += ((s.rest != null ? 1 : 0) - st.lie) * Math.min(1, dt * 4.5); if (st.lie > 0.002) root.multiply(this.a.makeTranslation(0, 0.24 * st.lie, 0.85 * st.lie)).multiply(this.a.makeRotationX(-PI / 2 * st.lie));
    const hips = this.joint(this.body, root, P.sway, HIP + P.y, 0, 0, 0, 0), t = this.a;
    // A lower stance when knees bend keeps feet near the ground.
    this.put('shadow', new THREE.Matrix4().makeTranslation(s.x, (s.floor ?? 0) + 0.06, s.z));
    const torso = this.joint(M(), hips, 0, 0.06, 0, P.lean, P.twist, P.roll);
    this.put('torso', torso, L.coat); this.put('collar', torso, L.scarf);
    const head = this.joint(M(), torso, 0, 0.6, 0, P.headX - P.lean, P.headY - P.twist * 0.5, P.headZ);
    this.put('head', head, L.skin); this.put('face', head); this.put(L.hair, head, L.hairColor);
    if (s.hat !== 'none' && HATS.includes(s.hat)) this.put(s.hat as Part, head);
    if (s.prop) this.put(s.prop, s.prop === 'frame' ? torso : head, '#ffffff');
    for (const side of [-1, 1] as const) { // -1 is the person's right
      const [f, o] = side < 0 ? P.aR : P.aL, el = side < 0 ? P.eR : P.eL;
      const arm = this.joint(M(), torso, side * 0.235, 0.46, 0, -f, 0, side * o); this.put('upperArm', arm, L.coat);
      const fore = this.joint(M(), arm, 0, -0.26, 0, -el, 0, 0); this.put('foreArm', fore, L.coat); this.put('hand', fore, L.skin);
      if (side > 0) { this.put('band', fore, '#' + this.wrist(s, beat).getHexString()); this.v.set(0, -0.2, 0).applyMatrix4(fore); this.shine(this.v, this.w, 0.5); }
      if (side < 0) this.hold(s, fore, P.spin + st.turn);
      const [l, kn] = side < 0 ? [P.lR, P.kR] : [P.lL, P.kL];
      const thigh = this.joint(M(), hips, side * 0.115, 0, 0, l, 0, side * P.splay); this.put('thigh', thigh, trousers);
      const shin = this.joint(t, thigh, 0, -0.33, 0, kn, 0, 0); this.put('shin', shin, trousers); this.put('boot', this.joint(M(), shin, 0, -0.065, 0, 0, 0, 0), '#6b3f2a');
    }
    let an = this.anchors.get(s.id); if (!an) this.anchors.set(s.id, an = { head: new THREE.Vector3(), hand: new THREE.Vector3() });
    an.head.set(0, 0.55, 0).applyMatrix4(head);
  }
  private hold(s: PlayerState, fore: THREE.Matrix4, spin: number) {
    const an = this.anchors.get(s.id);
    if (s.held === 'chai' || s.held === 'cocoa') { // drinks stay level whatever the arm is doing
      this.v.set(0, -0.27, 0.05).applyMatrix4(fore); const { x, y, z } = this.v; this.put('cup', this.b.makeRotationY(s.heading + spin).setPosition(x, y, z).multiply(this.a.makeTranslation(0, 0.27, -0.03)), '#fff1dc'); }
    else if (s.held === 'fizz') { this.v.set(0, -0.27, 0.05).applyMatrix4(fore); const { x, y, z } = this.v; this.put('fizz', this.b.makeRotationY(s.heading + spin).setPosition(x, y, z)); }
    else if (s.held === 'popper' || s.held === 'horn') { this.put(s.held, fore); an?.hand.set(0, -0.28, 0.32).applyMatrix4(fore); }
    else if (s.held.startsWith('sparkler')) { this.put('stick', fore); an?.hand.set(0, -0.38, 0.48).applyMatrix4(fore); if (an && s.id !== 'me') this.shine(an.hand, this.w.set(s.held === 'sparkler-rose' ? '#ff8fb4' : '#ffd27a'), 0.75 + Math.random() * 0.35); }
    else if (GLOW[s.held]) this.put('glow', fore, GLOW[s.held]);
  }
}
