import * as THREE from 'three';
import { type PlayerState } from '../core/player';

/** Paper confetti that tumbles down around whoever is watching. */
export class Confetti {
  readonly mesh: THREE.InstancedMesh; private bits: { p: THREE.Vector3; v: number; a: number; s: number; w: number }[] = []; private left = 0; private o = new THREE.Object3D();
  constructor(n: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.17), new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide }), n); this.mesh.frustumCulled = false; this.mesh.visible = false;
    const cols = ['#ff6a3d', '#ffc56b', '#3fe0cf', '#ff70a8', '#fff1dc', '#5aa2ff'];
    for (let i = 0; i < n; i++) { this.mesh.setColorAt(i, new THREE.Color(cols[i % 6])); this.bits.push({ p: new THREE.Vector3(0, -9, 0), v: 0, a: Math.random() * 6, s: 2 + Math.random() * 5, w: Math.random() * 6 }); }
  }
  fire(at: THREE.Vector3, seconds = 9) { this.left = seconds; this.mesh.visible = true; for (const b of this.bits) { b.p.set(at.x + (Math.random() - 0.5) * 26, 6 + Math.random() * 16, at.z + (Math.random() - 0.65) * 26); b.v = 1.3 + Math.random() * 1.3; } }
  update(dt: number, t: number, at: THREE.Vector3) {
    if (!this.mesh.visible) return; this.left -= dt; let alive = 0;
    this.bits.forEach((b, i) => { b.p.y -= b.v * dt; b.p.x += Math.sin(t * 1.4 + b.w) * dt * 0.9; b.a += b.s * dt; if (b.p.y < 0.05 && this.left > 0) b.p.set(at.x + (Math.random() - 0.5) * 26, 13, at.z + (Math.random() - 0.65) * 26); if (b.p.y > 0) alive++; this.o.position.copy(b.p); this.o.scale.setScalar(b.p.distanceToSquared(at) < 9 ? 0 : 1); this.o.rotation.set(b.a, b.a * 0.7, b.w); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); });
    this.mesh.instanceMatrix.needsUpdate = true; if (!alive) this.mesh.visible = false;
  }
}

/** Reactions and names that float above people's heads. */
export class Overhead {
  readonly group = new THREE.Group(); private live: { s: THREE.Sprite; id: string; born: number; kind: number; dx: number }[] = []; private tex = new Map<string, THREE.Texture>(); private names = new Map<string, THREE.Sprite>();
  private texture(emoji: string, bubble: boolean) {
    const key = emoji + bubble; let t = this.tex.get(key); if (t) return t; const c = document.createElement('canvas'); c.width = 160; c.height = 176; const g = c.getContext('2d')!;
    if (bubble) { g.fillStyle = '#fff6e6'; g.beginPath(); g.arc(80, 76, 70, 0, 7); g.fill(); g.beginPath(); g.moveTo(58, 136); g.lineTo(80, 172); g.lineTo(102, 136); g.fill(); }
    g.font = '84px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(emoji, 80, 82); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.tex.set(key, t); return t;
  }
  react(id: string, emoji: string, now: number, burst = true) {
    for (const l of this.live) if (l.id === id && l.kind === 0) l.born = Math.min(l.born, now - 2.6);
    const mk = (kind: number, born: number, dx: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture(emoji, kind === 0), transparent: true, depthWrite: false })); s.renderOrder = 8 - kind; s.visible = false; this.group.add(s); this.live.push({ s, id, born, kind, dx }); };
    mk(0, now, 0); if (burst) for (let i = 0; i < 5; i++) mk(1, now + 0.15 + i * 0.17, (i % 2 ? 1 : -1) * (0.3 + Math.random() * 0.4));
  }
  setName(id: string, name: string) {
    const old = this.names.get(id); if (old) { this.group.remove(old); this.names.delete(id); } if (!name) return;
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d')!; g.font = '700 46px Figtree Variable, sans-serif'; g.textAlign = 'center'; g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = 'rgba(4,19,31,.75)'; g.strokeText(name, 256, 62, 490); g.fillStyle = '#fff6e6'; g.fillText(name, 256, 62, 490);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.9, 0.356, 1); s.renderOrder = 6; this.group.add(s); this.names.set(id, s);
  }
  update(now: number, anchors: Map<string, { head: THREE.Vector3 }>, people: Map<string, PlayerState>, showNames: boolean, eye: THREE.Vector3) {
    for (const [id, s] of this.names) { const a = anchors.get(id); s.visible = !!a && showNames && !(id === 'me' && people.get(id)?.rest != null); if (a) s.position.copy(a.head).add(new THREE.Vector3(0, people.get(id)?.hat !== 'none' ? 0.62 : 0.24, 0)); }
    this.live = this.live.filter(l => {
      const a = now - l.born, an = anchors.get(l.id), dur = l.kind ? 1.7 : 3; if (a > dur || !an) { this.group.remove(l.s); l.s.material.dispose(); return false; } if (a < 0) return true; l.s.visible = l.id === 'me' || an.head.distanceToSquared(eye) > 20;
      const hat = people.get(l.id)?.hat !== 'none' ? 0.4 : 0, pop = Math.min(1, a * 6), k = l.kind ? 0.42 : 0.92 * (1 + 0.35 * Math.sin(pop * Math.PI) * (1 - pop * 0.4)) * pop; l.s.scale.set(k, k * 1.1, 1);
      l.s.position.copy(an.head); l.s.position.y += hat + (l.kind ? 1.1 + a * 1.1 : 0.88 + Math.sin(now * 3) * 0.03); l.s.position.x += l.dx * (0.6 + a * 0.6) + (l.kind ? Math.sin(a * 5 + l.dx * 9) * 0.1 : 0); l.s.material.opacity = Math.min(1, (dur - a) * 2.5); return true;
    });
  }
}
