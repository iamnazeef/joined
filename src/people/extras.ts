import { COATS, HAIRS, REACTIONS, SKINS, newPlayer, type Emote, type PlayerState } from '../core/player';
import type { KioskSpec } from '../events/types';
import { rng } from '../world/kit';
import { SPOTS } from '../world/lawn';
import { BOUNDS, DECK, STAGE, type Solid } from '../world/park';

/** Park extras: scenery that keeps the park from feeling empty. They have no names, and phase 2 can drop them. */
type Job = 'watch' | 'dance' | 'stroll' | 'dj' | 'gaze';
interface Extra { p: PlayerState; job: Job; to?: [number, number]; shop?: KioskSpec; wait: number; toast?: number; had?: PlayerState['held'] }
const STOPS: [number, number][] = [[-40, 6], [-24, 5], [-9, 4.5], [7, 4.5], [34, 4.5], [42, 5], [2.4, 14], [-2.4, 24], [2.4, 34], [-2, 46], [22, 26.5], [38, 29.5], [-22, 24], [28, 42], [35, 41]];
const MOVES: Emote[] = ['bhangra', 'step', 'kuthu', 'disco', 'thumka', 'hook', 'naagin', 'kaikotti'];
/** What people by the water have picked up from the stalls. */
const HANDS: PlayerState['held'][] = ['sparkler-gold', 'none', 'cocoa', 'glow-aqua', 'none', 'sparkler-rose', 'horn', 'chai', 'none', 'popper'];
const HAIR_COLORS = ['#2a1b15', '#1a1416', '#5b3422', '#8f5a30', '#3a2a2a'];

export class Extras {
  readonly list: Extra[] = []; private r = rng(404);
  constructor(private solids: Solid[], private shops: KioskSpec[]) {
    const r = this.r, make = (job: Job, x: number, z: number, h: number) => { const p = newPlayer(`extra-${this.list.length}`, '', { skin: SKINS[Math.floor(r() * 5)], coat: COATS[Math.floor(r() * 6)], hair: HAIRS[Math.floor(r() * 4)].id, hairColor: HAIR_COLORS[Math.floor(r() * 5)], scarf: COATS[Math.floor(r() * 6)] }); p.x = x; p.z = z; p.heading = h; p.hat = (['none', 'none', 'cone', 'none', 'top', 'none', 'crown'] as const)[Math.floor(r() * 7)]; this.list.push({ p, job, wait: r() * 6 }); return p; };
    for (const x of [-47, -31, -29.7, -18, -16.6, -9, 10.5, 12, 19, 31, 32.3, 45]) make('watch', x, 1.9 + r() * 0.5, Math.PI + (r() - 0.5) * 0.5).held = HANDS[this.list.length % HANDS.length];
    ([[0, 0], [3, 3.6], [-1.5, -3.6], [4.6, -1.8], [6.8, 2.2], [1.8, -5], [6, -4.8], [-0.6, 4.8]] as const).forEach(([x, z], i) => { const p = make('dance', STAGE.x + 1.5 + x, STAGE.z + z, -Math.PI / 2 + (r() - 0.5) * 0.9); p.emote = MOVES[i % MOVES.length]; p.held = (['glow-pink', 'none', 'glow-aqua', 'horn', 'glow-lime', 'none', 'popper', 'glow-pink'] as const)[i]; });
    for (let i = 0; i < 9; i++) { const s = STOPS[(i * 5 + 1) % STOPS.length]; const p = make('stroll', s[0] + r(), s[1] + r(), r() * 6); p.held = (['cocoa', 'none', 'glow-aqua', 'chai', 'none', 'sparkler-gold', 'chai', 'none', 'cocoa'] as const)[i]; }
    for (const i of [0, 1, 4, 7]) { const p = make('gaze', SPOTS[i].x, SPOTS[i].z, Math.PI); p.rest = i; p.hat = 'none'; }
    const dj = make('dj', DECK.x, STAGE.z, Math.PI / 2); dj.hat = 'none'; dj.floor = DECK.y;
  }
  /** Glasses up, a moment apart, for anyone on their feet. */
  toast(now: number) { for (const e of this.list) if (e.job !== 'gaze' && e.job !== 'dj' && e.toast == null) { e.toast = now + this.r() * 1.2; e.had = e.p.held; } }
  calm() { for (const e of this.list) if (e.toast != null) { e.p.held = e.had!; e.toast = undefined; e.p.emote = null; e.wait = 0; } }
  private hyped = 0;
  /** The move the DJ is calling in the dance challenge, if one is on. */
  call: Emote | null = null;
  hype(until: number) { this.hyped = until; }
  /** People on foot, who might tag on to a conga line. */
  get walkers() { return this.list.filter(e => e.job === 'stroll' && e.toast == null).map(e => e.p); }
  /** Whatever a stall sells. */
  private take(p: PlayerState, shop: KioskSpec) { const r = this.r, o = shop.options.filter(o => o.id !== 'none'), id = o[Math.floor(r() * o.length)].id; if (shop.action === 'hat') p.hat = id as PlayerState['hat']; else p.held = (shop.action === 'sparkler' || shop.action === 'glow' ? `${shop.action}-${id}` : id) as PlayerState['held']; }
  /** Closer to midnight, empty hands fill up with things that glow. */
  private stock(p: PlayerState) { const r = this.r; p.held = r() < 0.6 ? r() < 0.6 ? 'sparkler-gold' : 'sparkler-rose' : (['glow-aqua', 'glow-pink', 'glow-lime'] as const)[Math.floor(r() * 3)]; }
  update(dt: number, now: number, left: number, party: boolean, me: PlayerState, inLine: (id: string) => boolean, react: (id: string, emoji: string) => void) {
    const r = this.r;
    for (const e of this.list) {
      const p = e.p; e.wait -= dt;
      if (r() < dt * (party ? 0.16 : e.job === 'gaze' ? 0.008 : 0.02)) react(p.id, REACTIONS[Math.floor(r() * REACTIONS.length)]);
      if (e.job === 'dj') { const m = this.call ?? (now < this.hyped ? 'bounce' : 'step'); if (p.emote !== m) { p.emote = m; p.emoteAt = now; } continue; }
      if (e.job === 'gaze') continue;
      if (left < 100 && p.held === 'none' && e.job !== 'dance' && e.toast == null && r() < dt * 0.03) this.stock(p);
      if (inLine(p.id)) { e.to = e.shop = undefined; e.wait = 2; continue; }
      if (now < this.hyped) { p.speed = 0; p.emote = 'bounce'; e.wait = 0; continue; }
      if (p.emote === 'bounce') p.emote = null;
      if (e.toast != null) { const t = now - e.toast; if (t > 11) { p.held = e.had!; e.toast = undefined; p.emote = null; if (e.job === 'dance') e.wait = 0; } else if (t > 0) { p.speed = 0; p.held = 'fizz'; if (p.emote !== 'toast') { p.emote = 'toast'; p.emoteAt = now; } if (now - p.emoteAt > 5.5) p.emoteAt = now; continue; } }
      if (e.job === 'watch') { if (party && !p.emote) { p.emote = r() > 0.5 ? 'cheer' : 'wave'; p.emoteAt = now - r(); } if (!party) p.emote = null; continue; }
      if (e.job === 'dance') { if (e.wait < 0) { p.emote = MOVES[Math.floor(r() * MOVES.length)]; e.wait = 9 + r() * 14; } continue; }
      if (party && Math.hypot(p.x - me.x, p.z - me.z) < 40) { p.speed = 0; p.heading += angle(Math.PI - p.heading) * Math.min(1, dt * 3); if (!p.emote) { p.emote = r() > 0.4 ? 'cheer' : 'step'; p.emoteAt = now - r(); } continue; }
      p.emote = null;
      if (!e.to) { p.speed = 0; if (e.shop && e.wait < 0) { this.take(p, e.shop); e.shop = undefined; e.wait = 1.2; } else if (e.wait < 0) { if (r() < 0.45) { const k = e.shop = this.shops[Math.floor(r() * this.shops.length)], s = Math.sign(k.x); e.to = [k.x - s * 3.1, k.z + 2.2 + r()]; } else e.to = STOPS[Math.floor(r() * STOPS.length)]; } else if (e.shop) p.heading += angle(Math.atan2(e.shop.x - p.x, e.shop.z - p.z) - p.heading) * Math.min(1, dt * 5); continue; }
      const dx = e.to[0] - p.x, dz = e.to[1] - p.z, d = Math.hypot(dx, dz); if (d < 0.6) { e.to = undefined; e.wait = e.shop ? 1.6 + r() * 1.5 : 3 + r() * 9; continue; }
      let h = Math.atan2(dx, dz); const mx = me.x - p.x, mz = me.z - p.z, md = Math.hypot(mx, mz); if (md < 2 && Math.abs(angle(Math.atan2(mx, mz) - h)) < 1.2) h += 1.1;
      p.heading += angle(h - p.heading) * Math.min(1, dt * 4); p.speed = 1.7; p.x += Math.sin(p.heading) * p.speed * dt; p.z += Math.cos(p.heading) * p.speed * dt; for (const o of this.solids) { const ox = p.x - o.x, oz = p.z - o.z, q = Math.hypot(ox, oz), R = o.r + 0.35; if (q < R && q > 0.001) { p.x = o.x + ox / q * R + oz / q * dt * 1.7; p.z = o.z + oz / q * R - ox / q * dt * 1.7; } }
      p.z = Math.max(BOUNDS.zMin, p.z);
    }
  }
}
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
