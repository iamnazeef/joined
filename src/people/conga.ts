import type { PlayerState } from '../core/player';
import type { Solid } from '../world/park';

const GAP = 0.98, ROUTE: [number, number][] = [[-27, 24], [-12, 22], [-1, 22], [0, 12], [12, 5.5], [32, 5.5], [43, 13], [44, 24], [30, 27.5], [18, 22], [2, 22], [0, 33], [0, 45], [-16, 43], [-27, 37], [-27, 28]];
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** One conga line for the whole park: an ordered list of people. The first one leads and everyone else steps where they stepped. */
export class Conga {
  members: string[] = []; private trail: { x: number; z: number; d: number }[] = []; private goal = 0; private until = 0; private gather = 0;
  constructor(private solids: Solid[]) {}
  get leader() { return this.members[0]; }
  has(id: string) { return this.members.includes(id); }
  start(p: PlayerState, now: number, seconds = Infinity) { this.members = [p.id]; this.until = now + seconds; this.gather = now + 0.8; const s = Math.sin(p.heading), c = Math.cos(p.heading); this.trail = []; for (let i = 90; i >= 0; i--) this.trail.push({ x: p.x - s * i * 0.15, z: p.z - c * i * 0.15, d: -i * 0.15 }); let best = 99; ROUTE.forEach(([x, z], i) => { const d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; this.goal = i; } }); }
  join(id: string) { if (!this.has(id)) this.members.push(id); }
  leave(id: string, people: Map<string, PlayerState>) { const p = people.get(id); if (p) p.conga = null; if (this.leader === id) this.stop(people); else this.members = this.members.filter(m => m !== id); }
  stop(people: Map<string, PlayerState>) { for (const m of this.members) { const p = people.get(m); if (p) { p.conga = null; p.speed = 0; } } this.members = []; }
  /** How far the nearest person in the line is, or infinity. */
  reach(x: number, z: number, people: Map<string, PlayerState>) { let d = Infinity; for (const m of this.members) { const p = people.get(m); if (p) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; }
  /** `willing` are people who may wander over and tag on. `me` steers for themselves when they lead. */
  update(dt: number, now: number, people: Map<string, PlayerState>, me: PlayerState, willing: PlayerState[], most: number) {
    if (!this.members.length) return; if (now > this.until) { this.stop(people); return; }
    this.members = this.members.filter(m => people.has(m)); const lead = people.get(this.leader); if (!lead) { this.members = []; return; }
    if (now > this.gather && this.members.length < most) { this.gather = now + 1.1; const tail = people.get(this.members[this.members.length - 1])!, near = willing.filter(p => !this.has(p.id) && Math.hypot(p.x - tail.x, p.z - tail.z) < 26).sort((a, b) => Math.hypot(a.x - tail.x, a.z - tail.z) - Math.hypot(b.x - tail.x, b.z - tail.z))[0]; if (near) this.members.push(near.id); }
    if (lead !== me) {
      const [gx, gz] = ROUTE[this.goal]; if (Math.hypot(gx - lead.x, gz - lead.z) < 1.4) this.goal = (this.goal + 1) % ROUTE.length;
      lead.heading += turn(Math.atan2(gx - lead.x, gz - lead.z) - lead.heading) * Math.min(1, dt * 2); lead.speed = 2.1; lead.emote = null; lead.x += Math.sin(lead.heading) * dt * 2.1; lead.z += Math.cos(lead.heading) * dt * 2.1;
      for (const o of this.solids) { const x = lead.x - o.x, z = lead.z - o.z, d = Math.hypot(x, z), r = o.r + 0.5; if (d < r && d > 0.01) { lead.x = o.x + x / d * r + z / d * dt; lead.z = o.z + z / d * r - x / d * dt; } }
    }
    lead.conga = 'lead'; const end = this.trail[this.trail.length - 1], moved = Math.hypot(lead.x - end.x, lead.z - end.z);
    if (moved > 0.12) { this.trail.push({ x: lead.x, z: lead.z, d: end.d + moved }); if (this.trail.length > 400) this.trail.shift(); }
    const head = this.trail[this.trail.length - 1].d + (moved > 0.12 ? 0 : moved);
    for (let i = 1; i < this.members.length; i++) {
      const p = people.get(this.members[i])!, at = this.spot(head - i * GAP), dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz), step = Math.min(d, dt * (d > 1.5 ? 6 : 2.2 + d * 7)); p.emote = null; p.rest = null;
      if (d > 0.02) { p.x += dx / d * step; p.z += dz / d * step; } p.speed += (Math.min(6, step / dt) - p.speed) * Math.min(1, dt * 8); p.conga = d < 1.2 ? 'follow' : null;
      p.heading += turn((d > 1.2 ? Math.atan2(dx, dz) : at.h) - p.heading) * Math.min(1, dt * 9);
    }
  }
  private spot(d: number) { const t = this.trail; let i = t.length - 1; while (i > 1 && t[i - 1].d > d) i--; const a = t[Math.max(0, i - 1)], b = t[i], u = Math.max(0, Math.min(1, (d - a.d) / Math.max(1e-4, b.d - a.d))); return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, h: Math.atan2(b.x - a.x, b.z - a.z) }; }
}
