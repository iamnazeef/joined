import * as THREE from 'three';
import { Kit, glowTexture } from './kit';
import { Bulbs } from './lights';

/** The sky lawn: a dark corner of grass, far from the stage, with blankets to lie on. */
export const LAWN = { x: 45, z: 39, r: 8.5 };
/** Places to lie, feet towards the river. A person's `rest` is an index into this list, so guests can share them later. */
export const SPOTS = [[-6.2, 0.6], [-2.1, -1.6], [2.1, -1.4], [6.1, 0.9]].flatMap(([x, z]) => [-0.62, 0.62].map(s => ({ x: LAWN.x + x + s, z: LAWN.z + z })));

export function buildLawn(lit: Kit, bright: Kit, bulbs: Bulbs) {
  const cloth = ['#b9506e', '#2f7f8c', '#d08f35', '#5566a8'], trim = '#f3e6d0';
  for (let i = 0; i < 4; i++) {
    const a = SPOTS[i * 2], x = a.x + 0.62, z = a.z - 0.05;
    lit.box(2.7, 0.05, 2.5, cloth[i], { p: [x, 0.04, z] }); for (const s of [-1.2, 1.2]) lit.box(2.7, 0.055, 0.12, trim, { p: [x, 0.042, z + s] });
    for (const s of [-0.62, 0.62]) lit.add(new THREE.CapsuleGeometry(0.17, 0.44, 4, 10), trim, { p: [x + s, 0.13, z + 0.86], r: [0, 0, Math.PI / 2], s: [0.7, 1, 1] });
  }
  // Two low lanterns, just enough to find the way without spoiling the dark.
  for (const x of [-9, 9]) { bright.add(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 8), '#c98a4a', { p: [LAWN.x + x * 0.93, 0.18, LAWN.z - 3.4] }); bulbs.add([LAWN.x + x * 0.93, 0.3, LAWN.z - 3.4], '#ff9d4a', 0.9); }
}

/** A wooden post with arms pointing the way. */
export function fingerpost(lit: Kit, group: THREE.Group, x: number, z: number, arms: { text: string; right: boolean }[]) {
  lit.add(new THREE.CylinderGeometry(0.07, 0.09, 2.9, 8), '#6d432b', { p: [x, 1.45, z] }); lit.add(new THREE.SphereGeometry(0.12, 10, 8), '#c98f60', { p: [x, 2.95, z] });
  arms.forEach(({ text, right }, i) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d')!; g.fillStyle = '#f3e6d0'; g.beginPath();
    if (right) { g.moveTo(0, 6); g.lineTo(452, 6); g.lineTo(508, 56); g.lineTo(452, 106); g.lineTo(0, 106); } else { g.moveTo(512, 6); g.lineTo(60, 6); g.lineTo(4, 56); g.lineTo(60, 106); g.lineTo(512, 106); } g.fill();
    g.fillStyle = '#4b2c1c'; g.font = '800 74px "Big Shoulders Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, right ? 232 : 280, 60, 420);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.38), new THREE.MeshBasicMaterial({ map: t, transparent: true, color: '#cfc4b4' })); m.position.set(x + (right ? 0.62 : -0.62), 2.6 - i * 0.46, z + 0.1); group.add(m);
  });
}

/** Stars too faint to see until you lie back and let your eyes adjust, and the odd shooting star. */
export class DeepSky {
  readonly group = new THREE.Group(); private gain: { value: number }; private stars: THREE.Points; private band: THREE.Mesh; private bandGain = { value: 0 }; private mix = 0; private next = 14;
  private streaks: { mesh: THREE.Mesh; from: THREE.Vector3; way: THREE.Vector3; born: number; life: number }[] = [];
  /** Called each time a shooting star crosses while someone is lying down. */
  onStreak = () => {};
  constructor(count: number, random: () => number) {
    const b = new Bulbs(), tilt = new THREE.Euler(0.5, 0.4, 0.75), v = new THREE.Vector3(), tint = ['#cfe2ff', '#ffffff', '#ffe6c8', '#dfeaff', '#ffd2b0'];
    for (let i = 0; i < count; i++) {
      const milky = i % 5 < 3, a = random() * 6.283, h = milky ? (random() + random() + random() - 1.5) * 0.36 : random() * 2 - 1, q = Math.sqrt(1 - h * h); v.set(Math.cos(a) * q, h, Math.sin(a) * q); if (milky) v.applyEuler(tilt); if (v.y < 0.12) v.y = Math.abs(v.y) + 0.12; v.setLength(840);
      b.add(v, tint[i % 5], milky ? 1.7 + random() ** 3 * 3.4 : 2.2 + random() ** 4 * 9, 0, random());
    }
    this.stars = b.build(glowTexture(), -2); this.stars.frustumCulled = false; this.stars.renderOrder = -8; const mat = this.stars.material as THREE.ShaderMaterial; this.gain = mat.uniforms.uGain;
    this.band = new THREE.Mesh(new THREE.SphereGeometry(860, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uGain: this.bandGain, uAxis: { value: new THREE.Vector3(0, 1, 0).applyEuler(tilt) } },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uGain; uniform vec3 uAxis; varying vec3 vP; float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 d=normalize(vP); float a=dot(d,uAxis), n=n3(d*6.+9.)*.34+n3(d*15.)*.3+n3(d*37.)*.2+n3(d*80.)*.16; float glow=exp(-a*a*34.)*(.35+.65*smoothstep(.3,.7,n)), dust=smoothstep(.45,.62,n3(d*9.+3.)*.6+n3(d*24.)*.4)*exp(-pow(a*11.+(n-.5)*1.6,2.));
          vec3 c=mix(vec3(.22,.29,.46),vec3(.40,.37,.42),exp(-a*a*120.))*glow*(1.-.8*dust)*smoothstep(.05,.4,d.y); gl_FragColor=vec4(c*uGain*.15,1.);
          #include <colorspace_fragment>
        }` }));
    this.band.renderOrder = -9; this.band.frustumCulled = false; this.group.add(this.band, this.stars);
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = -7; this.group.add(mesh); this.streaks.push({ mesh, from: new THREE.Vector3(), way: new THREE.Vector3(), born: -9, life: 1 });
    }
  }
  private side = new THREE.Vector3(); private head = new THREE.Vector3(); private tail = new THREE.Vector3();
  update(dt: number, now: number, lying: boolean, yaw: number) {
    this.mix += ((lying ? 1 : 0) - this.mix) * Math.min(1, dt * (lying ? 0.7 : 2)); this.gain.value = this.mix; this.bandGain.value = this.mix; this.stars.visible = this.band.visible = this.mix > 0.01;
    if (lying && this.next - now > 9) this.next = now + 5;
    if (now > this.next) {
      this.next = now + (lying ? 7 + Math.random() * 9 : 30 + Math.random() * 40); const s = this.streaks.find(s => !s.mesh.visible);
      // Out of the visitor's view on an ordinary evening, more or less overhead for anyone lying down.
      if (s) { const a = (lying ? yaw : 0) + (Math.random() - 0.5) * 1.5, h = 0.6 + Math.random() * 0.55; s.from.set(-Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)); s.way.set(Math.random() < 0.5 ? -1 : 1, -0.25 - Math.random() * 0.5, Math.random() - 0.5).addScaledVector(s.from, -s.way.dot(s.from)).normalize(); s.born = now; s.life = 0.7 + Math.random() * 0.6; s.mesh.visible = true; if (lying) this.onStreak(); }
    }
    for (const s of this.streaks) if (s.mesh.visible) {
      const u = (now - s.born) / s.life; if (u >= 1.25) { s.mesh.visible = false; continue; } const at = Math.min(1, u) * 0.42, back = Math.max(0, at - 0.16 * Math.sin(Math.min(1, u) * Math.PI) - 0.01); this.head.copy(s.from).addScaledVector(s.way, at).setLength(800); this.tail.copy(s.from).addScaledVector(s.way, back).setLength(800); this.side.crossVectors(this.head, s.way).setLength(1.7);
      const p = s.mesh.geometry.attributes.position as THREE.BufferAttribute; p.setXYZ(0, this.head.x + this.side.x, this.head.y + this.side.y, this.head.z + this.side.z); p.setXYZ(1, this.head.x - this.side.x, this.head.y - this.side.y, this.head.z - this.side.z); p.setXYZ(2, this.tail.x, this.tail.y, this.tail.z); p.setXYZ(3, this.tail.x, this.tail.y, this.tail.z); p.needsUpdate = true; (s.mesh.material as THREE.MeshBasicMaterial).color.setScalar(Math.max(0, Math.min(1, u * 6) * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.55)));
    }
  }
}
