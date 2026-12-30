import type { Samples } from './samples';

/** What a park sounds like with the music off: people chatting, water, wind, footsteps. */
export class ParkSounds {
  private beds: { kind: string; gain: GainNode; want: number; next: number }[]; private steps = 0; private theirs = new Map<string, number>();
  constructor(private x: BaseAudioContext, private samples: Samples, private out: AudioNode) {
    this.beds = ['chatter', 'water', 'wind'].map(kind => { const gain = x.createGain(); gain.gain.value = 0; gain.connect(out); return { kind, gain, want: 0, next: 0 }; });
  }
  /** `people` is 0 for an empty park, 1 for a normal evening and more for a crowd that is getting excited. */
  mix(people: number, river: number) { const now = this.x.currentTime; for (const b of this.beds) { const want = b.kind === 'chatter' ? people : b.kind === 'water' ? 0.12 + 0.55 * river : 0.3; if (Math.abs(want - b.want) > 0.02) { b.want = want; b.gain.gain.setTargetAtTime(want, now, 0.8); } } }
  /** Plays overlapping stretches from random places, so there is no loop to notice. */
  schedule() {
    const now = this.x.currentTime;
    for (const b of this.beds) {
      if (now < b.next - 1) continue; const buf = this.samples.pick(b.kind); if (!buf) continue;
      const fade = Math.min(3, buf.duration / 4), long = Math.min(24, buf.duration), at = Math.max(now, b.next), s = this.x.createBufferSource(), g = this.x.createGain(); s.buffer = buf;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + fade); g.gain.setValueAtTime(1, at + long - fade); g.gain.linearRampToValueAtTime(0, at + long); s.connect(g).connect(b.gain); s.start(at, Math.random() * (buf.duration - long), long); b.next = at + long - fade;
    }
  }
  private step(level: number, pan: number) { const b = this.samples.pick('step'); if (!b) return; const s = this.x.createBufferSource(), g = this.x.createGain(), p = this.x.createStereoPanner(); s.buffer = b; s.playbackRate.value = 0.88 + Math.random() * 0.24; g.gain.value = level * (0.8 + Math.random() * 0.4); p.pan.value = pan; s.connect(g).connect(p).connect(this.out); s.start(); }
  /** Your own feet, and anyone strolling close by. */
  walk(dt: number, me: { x: number; z: number; speed: number }, yaw: number, others: Iterable<{ id: string; x: number; z: number; speed: number }>) {
    if (me.speed > 0.8) { this.steps += dt * (1.1 + me.speed * 0.24); if (this.steps >= 1) { this.steps %= 1; this.step(0.2, 0); } } else this.steps = 0.7;
    for (const o of others) { if (o.speed < 0.5 || o.id === 'me') continue; const dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz); if (d > 11) continue; const t = (this.theirs.get(o.id) ?? Math.random()) + dt * 1.75; this.theirs.set(o.id, t % 1); if (t >= 1) this.step(0.22 * (1 - d / 11), Math.max(-0.9, Math.min(0.9, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 7))); }
  }
}
