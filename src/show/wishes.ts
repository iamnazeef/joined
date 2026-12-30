import * as THREE from 'three';
import type { KioskSpec } from '../events/types';
import { Kit, rng } from '../world/kit';
import { show } from '../world/lights';

const PAPER = ['#ffe08a', '#ffb3a1', '#a9dcd3', '#fff1dc', '#f7b7cf', '#b9d2f3'];
const KEY = 'park-wishes', KEEP = 8;

function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []; let line = '';
  for (const word of text.split(/\s+/)) { const next = line ? `${line} ${word}` : word; if (line && g.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }
  lines.push(line); return lines;
}
function write(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) {
  let size = h * 0.3, lines: string[]; do { size *= 0.92; g.font = `650 ${size}px Figtree Variable, sans-serif`; lines = wrap(g, text, w * 0.86); } while (size > 6 && (lines.length * size * 1.15 > h * 0.8 || lines.some(l => g.measureText(l).width > w * 0.9)));
  g.fillStyle = '#26312f'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.15));
}

/** A wall of paper notes. What visitors pin here comes down with the confetti at midnight. */
export class Wishes {
  readonly group = new THREE.Group();
  private list: string[] = load(); private canvas = document.createElement('canvas'); private tex: THREE.CanvasTexture; private board: THREE.MeshBasicMaterial;
  private falling: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; wait: number; seed: number }[] = []; private around = new THREE.Vector3();

  constructor(spot: KioskSpec) {
    this.canvas.width = 1024; this.canvas.height = 512; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const wall = new THREE.Group(), k = new Kit(), wood = '#6f4a33';
    for (const x of [-2.9, 2.9]) k.box(0.22, 3.9, 0.22, wood, { p: [x, 1.95, 0] });
    k.box(6.2, 0.2, 0.7, '#4b3022', { p: [0, 3.95, 0.1], r: [0.12, 0, 0] }); k.box(5.7, 2.95, 0.12, '#8a5f42', { p: [0, 2.05, -0.02] }); k.box(5.9, 0.14, 0.3, wood, { p: [0, 0.5, 0.05] });
    this.board = new THREE.MeshBasicMaterial({ map: this.tex }); const face = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.75), this.board); face.position.set(0, 2.05, 0.06);
    wall.add(k.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })), face); wall.position.set(spot.x, 0, spot.z); wall.rotation.y = 0.95;
    this.group.add(wall); this.name = spot.name; this.draw();
  }
  private name: string;
  private draw() {
    const g = this.canvas.getContext('2d')!, r = rng(12); g.fillStyle = '#b98a62'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(90,55,30,.14)' : 'rgba(255,230,190,.1)'; g.fillRect(r() * 1024, r() * 512, 3 + r() * 6, 2 + r() * 3); }
    const note = (x: number, y: number, w: number, h: number, a: number, c: string, text?: string) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(40,20,10,.28)'; g.fillRect(-w / 2 + 4, -h / 2 + 5, w, h); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); if (text) write(g, text, 0, 0, w, h); else { g.fillStyle = 'rgba(38,49,47,.35)'; for (let i = 0; i < 3; i++) g.fillRect(-w * 0.36, -h * 0.2 + i * h * 0.2, w * (0.45 + r() * 0.27), 2.5); } g.fillStyle = '#d8482f'; g.beginPath(); g.arc(0, -h / 2 + 8, 5, 0, 7); g.fill(); g.restore(); };
    for (let j = 0; j < 5; j++) for (let i = 0; i < 11; i++) if (r() > 0.12) note(50 + i * 92 + r() * 22, 118 + j * 86 + r() * 16, 78, 62, (r() - 0.5) * 0.3, PAPER[Math.floor(r() * 6)]);
    this.list.slice(-KEEP).forEach((w, i) => note(150 + (i % 4) * 242, 200 + Math.floor(i / 4) * 180, 212, 142, ((i * 37) % 9 - 4) * 0.014, PAPER[(i * 2 + 3) % 6], w));
    g.fillStyle = '#d8482f'; g.fillRect(0, 0, 1024, 74); g.fillStyle = '#fff6e6'; g.font = '800 60px "Big Shoulders Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.name, 512, 41); this.tex.needsUpdate = true;
  }
  pin(text: string) { this.list = [...this.list, text].slice(-KEEP); try { localStorage.setItem(KEY, JSON.stringify(this.list)); } catch { /* private mode */ } this.draw(); }

  /** Let the pinned wishes fall in front of the visitor, a few seconds from now. */
  release(at: THREE.Vector3, delay: number) {
    this.clear(); this.around.copy(at); if (!this.list.length) return;
    for (let i = 0; i < 9; i++) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d')!; g.fillStyle = PAPER[i % 6]; g.fillRect(0, 0, 256, 160); write(g, this.list[(this.list.length - 1 + i) % this.list.length], 128, 80, 256, 160);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })); mesh.visible = false; this.group.add(mesh); this.falling.push({ mesh, wait: delay + i * 0.8, seed: i });
    }
  }
  clear() { for (const f of this.falling) { this.group.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.map?.dispose(); f.mesh.material.dispose(); } this.falling = []; }
  update(dt: number, t: number) {
    this.board.color.setScalar(0.72 * show.uPark.value + 0.08);
    let left = false; for (const f of this.falling) { f.wait -= dt; if (f.wait > 0) { left = true; continue; } const a = -f.wait, y = 6.4 - a * 0.75, m = f.mesh; m.visible = y > 0.05; if (m.visible) left = true; const side = ((f.seed * 0.618) % 1 - 0.5) * 7; m.position.set(this.around.x + side + Math.sin(t * 0.9 + f.seed * 2) * 0.5, y, this.around.z - 3.5 - (f.seed % 3) * 1.3); m.rotation.set(Math.sin(t * 1.3 + f.seed) * 0.45, Math.sin(t * 0.8 + f.seed * 3) * 0.55, Math.sin(t * 0.9 + f.seed * 2) * 0.28); }
    if (!left && this.falling.length) this.clear();
  }
}
function load(): string[] { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(-KEEP) : []; } catch { return []; } }
