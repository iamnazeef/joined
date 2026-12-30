import * as THREE from 'three';
import type { EventTheme } from '../events/types';
import { Kit, glowTexture, rng } from './kit';
import { Bulbs, show, showGLSL } from './lights';
import { buildLawn, fingerpost } from './lawn';
import { buildBooth } from './booth';
import { STAGE, buildFrame } from './floor';
export { STAGE };

/** Walkable area, and round things you cannot walk through. */
export const BOUNDS = { x: 56, zMin: 1.7, zMax: 56 };
export interface Solid { x: number; z: number; r: number }
/** Where the DJ stands: on a riser on top of the platform, just behind the booth. */
export const DECK = { x: STAGE.x - 9.1, y: 1.3 };
export const SIGN = { x: 24, z: 9.4 };

const sign = (text: string, bg: string, ink: string) => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, 512, 112); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 78px "Big Shoulders Variable", sans-serif'; x.fillText(text, 256, 60, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};

export function buildPark(theme: EventTheme) {
  const group = new THREE.Group(), solids: Solid[] = [], r = rng(5);
  const lit = new Kit(), bright = new Kit(), bulbs = new Bulbs();
  const lamps: [number, number][] = [];
  const wood = '#8a5a3c', dark = '#23383c';

  // Lamp posts along the water and the market lane.
  for (let x = -54; x <= 54; x += 12) lamps.push([x, 11.2]);
  for (const x of [-4.6, 4.6]) for (const z of [22, 32, 42, 52]) lamps.push([x, z]);
  for (const [x, z] of [[-24, 38], [28, 36], [40, 20], [-46, 46], [24, 50], [-24, 52]]) lamps.push([x, z]);
  for (const [x, z] of lamps) {
    lit.add(new THREE.CylinderGeometry(0.07, 0.12, 4.2, 8), dark, { p: [x, 2.1, z] }); lit.add(new THREE.CylinderGeometry(0.22, 0.28, 0.4, 8), dark, { p: [x, 0.2, z] });
    bright.add(new THREE.SphereGeometry(0.27, 12, 8), '#ffe3b3', { p: [x, 4.4, z] }); lit.add(new THREE.ConeGeometry(0.36, 0.22, 8), dark, { p: [x, 4.75, z] });
    bulbs.add([x, 4.4, z], '#ffc287', 2.3); solids.push({ x, z, r: 0.35 });
  }

  // Embankment: paving edge, railing.
  lit.box(130, 1.9, 1.4, '#7d7468', { p: [0, -0.85, 0.3] }); lit.box(130, 0.22, 1.7, '#a99a86', { p: [0, 0.12, 0.3] });
  for (let x = -64; x <= 64; x += 2.6) lit.box(0.1, 1.05, 0.1, dark, { p: [x, 0.7, 0.5] });
  for (const y of [0.55, 0.85]) lit.box(130, 0.05, 0.05, dark, { p: [0, y, 0.5] });
  lit.box(130, 0.09, 0.16, '#b9794f', { p: [0, 1.24, 0.5] });

  // Festoon lights between the lane lamps.
  const string = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n: number) => {
    let prev = a; for (let i = 0; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= Math.sin(u * Math.PI) * sag; if (i) lit.beam(prev, p, 0.025, '#16292d'); prev = p;
      if (i && i < n) { const col = ['#ffc56b', '#ffdfa8', '#ff9a5c'][i % 3]; bright.add(new THREE.IcosahedronGeometry(0.075, 0), col, { p: [p.x, p.y - 0.1, p.z] }); bulbs.add([p.x, p.y - 0.1, p.z], col, 0.85); } }
  };
  for (const z of [22, 32, 42, 52]) string(new THREE.Vector3(-4.6, 4.5, z), new THREE.Vector3(4.6, 4.5, z), 0.8, 9);
  for (let x = -54; x < 54; x += 12) string(new THREE.Vector3(x, 4.5, 11.2), new THREE.Vector3(x + 12, 4.5, 11.2), 1, 11);

  // Trees. The middle stays open so the skyline is never blocked from the lane.
  const tree = (x: number, z: number, s: number, fairy: boolean) => {
    lit.add(new THREE.CylinderGeometry(0.16 * s, 0.3 * s, 2.6 * s, 7), '#5b4030', { p: [x, 1.3 * s, z] });
    const greens = ['#1d6b55', '#2a7d5a', '#17594d', '#3a8a5c'];
    const blobs: [number, number, number, number][] = [[0, 3.6, 0, 1.7], [1.1, 3.1, 0.4, 1.15], [-1, 3.2, -0.3, 1.2], [0.2, 4.7, -0.2, 1.15], [-0.4, 3, 1, 1]];
    for (const [a, b, c, k] of blobs) lit.add(new THREE.IcosahedronGeometry(k * s, 1), greens[Math.floor(r() * 4)], { p: [x + a * s, b * s, z + c * s], r: [r() * 3, r() * 3, 0] }, true);
    if (fairy) for (let i = 0; i < 34; i++) { const [a, b, c, k] = blobs[i % 5], t = r() * 6.28, h = r() * 1.7 - 0.85, q = Math.sqrt(1 - h * h); bulbs.add([x + (a + Math.cos(t) * q * k * 1.03) * s, (b + h * k) * s, z + (c + Math.sin(t) * q * k * 1.03) * s], i % 4 ? '#ffc56b' : '#7fe0d0', 0.5); }
    solids.push({ x, z, r: 0.55 * s });
  };
  for (const [x, z, s, f] of [[-19, 15, 1.1, 1], [-20, 47, 1.2, 1], [19, 45, 1.2, 1], [30, 15.5, 1, 1], [46, 14, 1.2, 1], [-54, 14, 1.1, 1], [55, 36, 1.15, 1], [50, 30, 1.3, 0], [-54, 38, 1.3, 1], [-34, 44, 1.2, 1], [33, 47, 1.1, 1], [52, 50, 1.4, 0], [-46, 54, 1.3, 0], [-12, 54, 1.1, 0], [12, 54, 1.1, 0], [20, 32, 0.9, 0], [-19, 36, 0.95, 1]] as const) tree(x, z, s, !!f);
  for (let i = 0; i < 74; i++) { const a = i / 73; let x: number, z: number; if (i < 40) { x = -66 + i * 3.4; z = 61 + r() * 9; } else { x = (i % 2 ? 1 : -1) * (61 + r() * 10); z = 4 + ((i - 40) / 33) * 58; } if (z < 12) z += 6; tree(x + a, z, 1.2 + r() * 0.8, false); }

  // Kiosks: striped awnings, a lit counter, and a giant version of what they sell on the roof.
  theme.kiosks.forEach(k => {
    if (k.action === 'wish') { for (const u of [-2, -0.7, 0.7, 2]) solids.push({ x: k.x + Math.cos(0.95) * u, z: k.z - Math.sin(0.95) * u, r: 0.75 }); return; } // the wishing wall draws itself, see show/wishes.ts
    const face = k.x < 0 ? 0.95 : -0.95;
    const back = new THREE.Group();
    lit.group({ p: [k.x, 0, k.z], r: [0, face, 0] }, () => {
      lit.box(3.5, 1.05, 0.25, wood, { p: [0, 0.55, 1.05] }); lit.box(3.8, 0.12, 0.7, '#c98f60', { p: [0, 1.12, 1.1] });
      for (let i = -3; i <= 3; i++) lit.box(0.05, 0.9, 0.03, '#6d432b', { p: [i * 0.5, 0.55, 1.19] });
      for (const s of [-1, 1]) { lit.box(0.2, 2.8, 2.2, '#7a4c31', { p: [s * 1.75, 1.4, 0] }); }
      lit.box(3.5, 0.15, 2.3, '#4b3022', { p: [0, 2.8, 0] });
      const N = 10; for (let i = 0; i < N; i++) { const x = (i - (N - 1) / 2) * 0.4; lit.box(0.4, 0.06, 1.7, k.awning[i % 2], { p: [x, 2.72, 1.7], r: [0.42, 0, 0] }); lit.add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10, 1, false, 0, Math.PI), k.awning[i % 2], { p: [x, 2.37, 2.49], r: [Math.PI / 2, Math.PI / 2, 0] }); }
      topper(lit, k.action);
      lit.box(3.9, 0.3, 0.12, '#2a1a12', { p: [0, 3.05, 1.06] });
    });
    bright.group({ p: [k.x, 0, k.z], r: [0, face, 0] }, () => {
      bright.box(3.3, 1.65, 0.1, '#ffb868', { p: [0, 1.95, -1] }); bright.box(3.3, 0.06, 0.4, '#8a4f2a', { p: [0, 1.8, -0.8] }); bright.box(3.3, 0.06, 0.4, '#8a4f2a', { p: [0, 2.35, -0.8] });
      const goods = ['#e5533d', '#1f9d8f', '#fff1dc', '#d8568a', '#3d6fc4', '#8e3b22'];
      for (let i = 0; i < 16; i++) { const h = 0.2 + r() * 0.18; bright.add(new THREE.CylinderGeometry(0.09, 0.09, h, 8), goods[i % 6], { p: [-1.4 + (i % 8) * 0.4, (i < 8 ? 1.83 : 2.38) + h / 2, -0.75] }); }
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.79), new THREE.MeshBasicMaterial({ map: sign(k.name, k.awning[0], '#fff6e6') }));
    board.position.set(0, 3.3, 1.14); back.add(board); back.position.set(k.x, 0, k.z); back.rotation.y = face; group.add(back);
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(back.position);
    bulbs.add(v(0, 2.2, 0.6), '#ff9d4a', 6.5); for (let i = 0; i <= 8; i++) bulbs.add(v(-1.8 + i * 0.45, 3.78, 1.2), '#ffe0a8', 0.6);
    solids.push({ x: k.x, z: k.z, r: 2.25 });
  });

  // Marquee letters by the water: the photo spot.
  const letters = theme.mark.split('');
  letters.forEach((ch, i) => { const x = SIGN.x + (i - (letters.length - 1) / 2) * 2.5; marquee(ch, x, SIGN.z - 3.6, lit, bright, bulbs); solids.push({ x, z: SIGN.z - 3.6, r: 1 }); });

  group.add(buildBooth(lit, bulbs, solids, (ch, x, y, z) => { const at = { p: [x, y, z] as [number, number, number], s: 0.3 }; lit.group(at, () => bright.group(at, () => marquee(ch, 0, 0, lit, bright, { add() {} }))); }, theme.mark));

  // Benches facing the river, and picnic rugs on the lawn.
  for (const x of [-48, -36, -26, -14, 12, 37, 48]) lit.group({ p: [x, 0, 8.6] }, () => { lit.box(2.6, 0.1, 0.7, wood, { p: [0, 0.5, 0] }); lit.box(2.6, 0.5, 0.08, wood, { p: [0, 0.95, 0.36], r: [0.15, 0, 0] }); for (const s of [-1, 1]) lit.box(0.1, 0.5, 0.6, dark, { p: [s, 0.25, 0] }); solids.push({ x, z: 8.6, r: 0.9 }); });
  for (const [x, z, c, a] of [[27, 23, '#d8568a', 0.3], [33, 38, '#e8a13a', -0.4], [43, 26, '#3d8f9c', 0.9], [-26, 46, '#3d8f9c', 0.5]] as const) lit.group({ p: [x, 0, z], r: [0, a, 0] }, () => {
    lit.box(3, 0.04, 2.4, c, { p: [0, 0.04, 0] }); for (const s of [-0.9, 0, 0.9]) lit.box(0.22, 0.045, 2.4, '#fff1dc', { p: [s, 0.043, 0] });
    lit.box(0.7, 0.42, 0.5, '#a8713f', { p: [0.8, 0.25, 0.3] }); lit.add(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 8), '#fff1dc', { p: [0.1, 0.16, -0.5] });
    bright.add(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 8), '#ffc56b', { p: [-0.6, 0.22, 0.5] }); bulbs.add([x - 0.6, 0.35, z + 0.5], '#ff9d4a', 2);
  });

  buildLawn(lit, bright, bulbs); fingerpost(lit, group, 5.4, 36.5, [{ text: 'Sky lawn', right: true }, { text: 'Dance floor', right: false }]); solids.push({ x: 5.4, z: 36.5, r: 0.3 });
  buildFrame(lit, bulbs, solids);
  const stage = buildStage(lit, bright, bulbs); group.add(stage.mesh); solids.push({ x: STAGE.x - 9, z: STAGE.z, r: 5.2 }, { x: STAGE.x - 9, z: STAGE.z - 5, r: 2.6 }, { x: STAGE.x - 9, z: STAGE.z + 5, r: 2.6 });

  // Ground: one painted map holding grass, paving and the pools of lamplight.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), new THREE.MeshLambertMaterial({ map: paintGround(lamps, theme) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 45); group.add(ground);

  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
  const lampPaint = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.add(lit.mesh(lambert), bright.mesh(lampPaint), bulbs.build(glowTexture()), grass(lambert, solids));
  return { group, solids, update() { lampPaint.color.setScalar(show.uPark.value); } };
}

function topper(k: Kit, kind: string) {
  k.group({ p: [0, 3.9, 0] }, () => {
    if (kind === 'cocoa') { k.add(new THREE.CylinderGeometry(0.62, 0.45, 0.95, 16), '#fff1dc', { p: [0, 0.3, 0] }); k.add(new THREE.TorusGeometry(0.28, 0.08, 8, 14), '#fff1dc', { p: [0.68, 0.32, 0] }); k.add(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 16), '#8a4b2a', { p: [0, 0.77, 0] }); }
    if (kind === 'sparkler') for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI; k.box(1.7, 0.09, 0.09, i % 2 ? '#ffd98a' : '#ff9a5c', { p: [0, 0.6, 0], r: [0, 0, a] }); }
    if (kind === 'hat') { k.add(new THREE.ConeGeometry(0.55, 1.3, 18), '#e5533d', { p: [0, 0.5, 0], r: [0, 0, 0.12] }); k.add(new THREE.SphereGeometry(0.17, 10, 8), '#ffe3a0', { p: [-0.08, 1.2, 0] }); k.add(new THREE.TorusGeometry(0.42, 0.06, 6, 18), '#ffe3a0', { p: [0, 0.2, 0], r: [Math.PI / 2, 0.12, 0] }); }
    if (kind === 'glow') ['#5df0dc', '#ff6fb0', '#c5f25a'].forEach((c, i) => k.add(new THREE.CapsuleGeometry(0.11, 1.1, 4, 10), c, { p: [(i - 1) * 0.42, 0.5, 0], r: [0, 0, (1 - i) * 0.35] }));
    if (kind === 'party') { k.add(new THREE.ConeGeometry(0.42, 1.2, 16), '#7a4fb0', { p: [0, 0.45, 0], r: [Math.PI, 0, 0.35] }); ['#ffc56b', '#3fe0cf', '#ff70a8', '#fff1dc', '#ff6a3d'].forEach((c, i) => k.box(0.16, 0.16, 0.05, c, { p: [0.05 + (i - 2) * 0.26, 1.25 + (i % 2) * 0.3, (i % 3) * 0.1], r: [i, i * 2, i] })); }
    if (kind === 'rocket') { k.add(new THREE.CylinderGeometry(0.26, 0.26, 0.95, 14), '#fff1dc', { p: [0, 0.6, 0], r: [0, 0, 0.2] }); k.add(new THREE.ConeGeometry(0.34, 0.5, 14), '#e5533d', { p: [-0.15, 1.3, 0], r: [0, 0, 0.2] }); k.box(0.06, 1.2, 0.06, '#8a5a3c', { p: [0.34, 0.2, 0], r: [0, 0, 0.2] }); }
  });
}

/** Block letter with a bulb outline, sampled from the display font. */
function marquee(ch: string, x: number, z: number, lit: Kit, bright: Kit, bulbs: Pick<Bulbs, 'add'>) {
  const W = 36, H = 52, c = document.createElement('canvas'); c.width = W * 4; c.height = H * 4; const g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = `800 ${H * 5.1}px "Big Shoulders Variable", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(ch, W * 2, H * 3.92, W * 4);
  const d = g.getImageData(0, 0, W * 4, H * 4).data, on = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && d[((j * 4 + 2) * W * 4 + i * 4 + 2) * 4 + 3] > 110;
  const s = 0.065;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on(i, j)) {
    let k = i; while (on(k, j)) k++; const w = (k - i) * s, px = x + ((i + k) / 2 - W / 2) * s, py = 0.25 + (H - j) * s;
    lit.box(w, s, 0.62, '#c8452f', { p: [px, py, z - 0.05] }); bright.box(w - s * 1.2, s, 0.04, '#d98a3a', { p: [px, py, z + 0.28] }); bright.box(w - s * 1.2, s, 0.04, '#d98a3a', { p: [px, py, z - 0.38] });
    for (let m = i; m < k; m++) if (m % 3 === 1 && j % 3 === 1 && m > i + 1 && m < k - 2) bulbs.add([x + (m + 0.5 - W / 2) * s, py, z + 0.36], '#ffcf7a', 0.3);
    i = k;
  }
  lit.box(2, 0.25, 1.1, '#23383c', { p: [x, 0.12, z] }); bulbs.add([x, 1.8, z + 1], '#a8501c', 6);
}

function buildStage(lit: Kit, bright: Kit, bulbs: Bulbs) {
  const mesh = new THREE.Group(), sx = STAGE.x - 9;
  lit.box(7, 0.9, 13, '#2b3f43', { p: [sx, 0.45, STAGE.z] }); bright.box(0.06, 0.14, 13, '#ffb45e', { p: [sx + 3.52, 0.8, STAGE.z] });
  for (const z of [-6.8, 6.8]) { for (const x of [-0.4, 0.4]) lit.box(0.12, 8, 0.12, '#6d8a8f', { p: [sx + x, 4, STAGE.z + z] }); for (let y = 0; y < 9; y++) lit.box(0.9, 0.08, 0.08, '#6d8a8f', { p: [sx, 0.6 + y * 0.9, STAGE.z + z] }); }
  for (const x of [-0.4, 0.4]) lit.box(0.12, 0.12, 13.7, '#6d8a8f', { p: [sx + x, 7.9, STAGE.z] });
  for (let i = 0; i < 9; i++) { bulbs.add([sx + 0.6, 7.6, STAGE.z - 6 + i * 1.5], '#fff', 3.2, 1, i / 9); lit.add(new THREE.CylinderGeometry(0.14, 0.22, 0.4, 8), '#16292d', { p: [sx + 0.3, 7.65, STAGE.z - 6 + i * 1.5], r: [0, 0, 0.7] }); }
  // Booth, decks and speakers
  lit.box(1.5, 0.4, 3.2, '#22363a', { p: [DECK.x - 0.1, DECK.y - 0.2, STAGE.z] });
  lit.box(1.1, 0.95, 3.6, '#16292d', { p: [sx + 1, 1.375, STAGE.z] }); for (const z of [-0.95, 0.95]) { lit.add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 20), '#33474b', { p: [sx + 1, 1.89, STAGE.z + z] }); bright.add(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12), '#ff6a3d', { p: [sx + 1, 1.9, STAGE.z + z] }); }
  for (const z of [-5, 5]) for (let i = 0; i < 2; i++) { lit.box(1.3, 1.5, 1.5, '#16292d', { p: [sx + 1.8, 1.65 + i * 1.55, STAGE.z + z] }); lit.add(new THREE.CylinderGeometry(0.52, 0.42, 0.1, 18), '#4d666b', { p: [sx + 2.46, 1.65 + i * 1.55, STAGE.z + z], r: [0, 0, Math.PI / 2] }); }
  const mk = (frag: string) => new THREE.ShaderMaterial({ uniforms: { ...show, uLevel }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `${showGLSL} uniform float uLevel; varying vec2 vUv; void main(){ ${frag} 
    #include <colorspace_fragment>
  }` });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 6.4), mk(/* glsl */ `
    vec2 q=vUv*vec2(32.,18.), g=floor(q), f=fract(q)-.5; float x=abs(g.x-15.5)/16.;
    float hgt=.22+uLevel*(.35+.65*hash(vec2(g.x,floor(uBeat*2.))))*(1.-x*.5)*exp(-1.6*fract(uBeat*2.));
    float bar=step(abs(vUv.y-.5)*2.,hgt); float ring=smoothstep(.12,.0,abs(length((vUv-.5)*vec2(2.,1.))-fract(uBeat*.5)*1.2));
    vec3 c=showColor(vUv.x*.4+uBeat*.03)*bar+showColor(.5+uBeat*.07)*ring*.5*uLevel+uB*.05; gl_FragColor=vec4(c*uPark*smoothstep(.5,.38,max(abs(f.x),abs(f.y))),1.);`));
  wall.rotation.y = Math.PI / 2; wall.position.set(sx - 2.6, 4.6, STAGE.z); mesh.add(wall);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.8, 13), new THREE.MeshLambertMaterial({ color: '#16292d' })); back.position.set(sx - 2.9, 4.6, STAGE.z); mesh.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), mk(/* glsl */ `
    vec2 q=vUv*10., g=floor(q), f=abs(fract(q)-.5); float k=hash(g+floor(uBeat)*3.1); float on=step(.42,k)*(.25+.75*exp(-1.8*fract(uBeat)))*mix(.25,1.,uLevel);
    vec3 c=mix(vec3(.02,.05,.06),showColor(k+uBeat*.02)*.85,on); gl_FragColor=vec4(c*uPark*smoothstep(.5,.44,max(f.x,f.y))+vec3(.01),1.);`));
  floor.rotation.x = -Math.PI / 2; floor.position.set(STAGE.x + 3, 0.05, STAGE.z); mesh.add(floor);
  return { mesh };
}
/** How loud the music is, 0 to 1. Drives the stage wall and dance floor. */
export const uLevel = { value: 0 };

function paintGround(lamps: [number, number][], theme: EventTheme) {
  const S = 2048, sx = S / 160, sz = 1152 / 90, c = document.createElement('canvas'); c.width = S; c.height = 1152;
  const g = c.getContext('2d')!, r = rng(9), X = (x: number) => (x + 80) * sx, Z = (z: number) => z * sz;
  g.fillStyle = '#1f6a4a'; g.fillRect(0, 0, S, 1152);
  for (let i = 0; i < 9000; i++) { g.fillStyle = ['#23754f', '#1b5f44', '#2b7f53', '#195a42'][i % 4]; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(r() * S, r() * 1152, 3 + r() * 12, 2 + r() * 5, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const stone = (pts: [number, number][], w: number) => { for (const [ww, col] of [[w + 0.7, '#5d6462'], [w, '#8f948c']] as const) { g.strokeStyle = col; g.lineWidth = ww * sx; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); } };
  stone([[-82, 5.4], [82, 5.4]], 10.4); stone([[0, 8], [0, 60]], 7.5); stone([[-44, 24], [0, 24], [46, 30]], 4); stone([[0, 46], [34, 42], [46, 30], [44, 8]], 3); stone([[0, 46], [-32, 40], [-36, 30]], 3);
  for (const k of theme.kiosks) { g.fillStyle = '#8f948c'; g.beginPath(); g.arc(X(k.x - Math.sign(k.x) * 1.6), Z(k.z), 4.2 * sx, 0, 7); g.fill(); }
  // Paving joints on the promenade
  g.strokeStyle = 'rgba(60,52,44,.35)'; g.lineWidth = 1.4;
  for (let z = 0; z < 11; z += 1.35) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(S, Z(z)); g.stroke(); for (let x = (Math.round(z / 1.35) % 2) * 1.1; x < 160; x += 2.2) { g.beginPath(); g.moveTo(x * sx, Z(z)); g.lineTo(x * sx, Z(z + 1.35)); g.stroke(); } }
  for (let i = 0; i < 5200; i++) { const x = r() * S, z = r() * 1152; g.fillStyle = r() > 0.5 ? 'rgba(255,240,210,.05)' : 'rgba(20,20,20,.06)'; g.fillRect(x, z, 2 + r() * 14, 2 + r() * 5); }
  // Night falls off away from the lamps, then each lamp paints its pool back in.
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#7d95a0'; g.fillRect(0, 0, S, 1152); g.globalCompositeOperation = 'source-over';
  g.globalCompositeOperation = 'soft-light';
  const pool = (x: number, z: number, R: number, col: string) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), R * sx); q.addColorStop(0, col); q.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = q; g.fillRect(X(x - R), Z(z - R), 2 * R * sx, 2 * R * sz); };
  for (let n = 0; n < 2; n++) { for (const [x, z] of lamps) pool(x, z, 7.5, 'rgba(255,190,120,.62)'); for (const k of theme.kiosks) pool(k.x - Math.sign(k.x) * 2.9, k.z + 0.8, 6.5, 'rgba(255,186,110,.75)'); pool(SIGN.x, SIGN.z - 2, 8, 'rgba(255,190,110,.6)'); }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function grass(mat: THREE.Material, solids: Solid[]) {
  const k = new Kit(), r = rng(31);
  for (const [a, h, c] of [[0, 0.34, '#2f8a57'], [2.1, 0.27, '#247a50'], [4.2, 0.3, '#3a9660']] as const) k.add(new THREE.ConeGeometry(0.045, h, 3), c, { p: [Math.cos(a) * 0.07, h / 2, Math.sin(a) * 0.07], r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] });
  const n = 3200, mesh = new THREE.InstancedMesh(k.merge(), mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  let i = 0; while (i < n) {
    const x = (r() - 0.5) * 118, z = 11.6 + r() * 47;
    const path = Math.abs(x) < 4.6 || (Math.abs(z - (x > 0 ? 24 + x * 0.13 : 24)) < 2.6 && x > -46 && x < 48) || (Math.abs(x) > 6 && Math.abs(x) < 15 && z > 12 && z < 42) || (x < -29 && x > -56 && z > 16 && z < 32);
    if (path || solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r)) { if (r() < 0.002) i++; continue; }
    const s = 0.5 + r() * 0.6; mesh.setMatrixAt(i++, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, r() * 6), new THREE.Vector3(s, s, s)));
  }
  return mesh;
}
