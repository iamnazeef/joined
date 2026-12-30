import { REACTIONS, type Emote } from './player';

/** Keyboard, mouse and touch, reduced to "where to walk" and "where to look". */
export class Controls {
  x = 0; y = 0; yaw = 0; pitch: number; zoom = 1; enabled = false; lastLook = -99; maxPitch = 0.75; now = 0;
  private keys = new Set<string>(); private walk?: { id: number; x: number; y: number }; private look = new Map<number, { x: number; y: number }>(); private sx = 0; private sy = 0; private pinch = 0;
  constructor(view: HTMLElement, private knob: () => HTMLElement, on: { emote(e: Emote): void; react(r: string): void; interact(): void; drop(): void; use(): void; escape(): void }, public homePitch: number) {
    this.pitch = homePitch;
    const typing = (e: Event) => e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement && (e.target as HTMLInputElement).type === 'text' || (e.target as HTMLElement).id === 'name';
    addEventListener('keydown', e => { if (!this.enabled) return; if (e.key === 'Escape') { on.escape(); return; } if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(), slider = e.target instanceof HTMLInputElement; if (slider && k.startsWith('arrow')) return; this.keys.add(k); if (e.repeat) return; if (k === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); on.emote('jump'); } if (k === 'e') on.interact(); if (k === 'q') on.drop(); if (k === 'r') on.use(); const n = Number(k); if (n >= 1 && n <= REACTIONS.length) on.react(REACTIONS[n - 1]); const em = ({ z: 'wave', x: 'cheer', c: 'step', v: 'bhangra', b: 'disco', n: 'spin', f: 'kuthu', g: 'thumka', h: 'naagin', j: 'kaikotti', k: 'hook', l: 'floss' } as Record<string, Emote>)[k]; if (em) on.emote(em); });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { this.keys.clear(); this.drop(); });
    view.addEventListener('pointerdown', e => { if (!this.enabled) return; view.setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse' && !this.walk && e.clientX < innerWidth * 0.46 && e.clientY > innerHeight * 0.45) { this.walk = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = this.knob(); s.style.left = `${e.clientX - 62}px`; s.style.top = `${e.clientY - 62}px`; s.style.bottom = 'auto'; } else this.look.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    view.addEventListener('pointermove', e => {
      if (this.walk?.id === e.pointerId) { let dx = e.clientX - this.walk.x, dy = e.clientY - this.walk.y; const d = Math.hypot(dx, dy), m = 46; if (d > m) { dx *= m / d; dy *= m / d; } this.sx = dx / m; this.sy = -dy / m; (this.knob().firstElementChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)`; return; }
      const p = this.look.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (this.look.size === 2) { const [a, b] = [...this.look.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.setZoom(this.zoom * this.pinch / d); this.pinch = d; return; }
      this.yaw -= dx * 0.0048; this.pitch = Math.max(-0.35, Math.min(this.maxPitch, this.pitch + dy * 0.0036)); this.lastLook = this.now;
    });
    const up = (e: PointerEvent) => { if (this.walk?.id === e.pointerId) this.drop(); this.look.delete(e.pointerId); this.pinch = 0; };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.zoom * (1 + e.deltaY * 0.001)); }, { passive: false });
  }
  private setZoom(z: number) { this.zoom = Math.max(0.55, Math.min(2.1, z)); }
  private drop() { this.walk = undefined; this.sx = this.sy = 0; const s = this.knob(); s.style.left = s.style.top = s.style.bottom = ''; (s.firstElementChild as HTMLElement).style.transform = ''; }
  read(dt: number) {
    const k = (...n: string[]) => n.some(x => this.keys.has(x)) ? 1 : 0; let x = this.sx + k('d', 'arrowright') - k('a', 'arrowleft'), y = this.sy + k('w', 'arrowup') - k('s', 'arrowdown'); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } this.x = x; this.y = y;
    // Turn gently with the walker on touch, where the other thumb may be busy.
    if (this.walk && Math.abs(x) > 0.25 && this.look.size === 0) this.yaw -= x * dt * 0.7;
  }
}
