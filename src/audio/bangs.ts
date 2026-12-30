/**
 * Firework sounds, worked out sample by sample once and then played back, so that a
 * finale with dozens in the air stays cheap. Nothing here is a recording.
 */
export interface Bangs { booms: AudioBuffer[]; crackles: AudioBuffer[]; sizzles: AudioBuffer[]; lifts: AudioBuffer[]; whistles: AudioBuffer[] }

export function makeBangs(x: BaseAudioContext): Bangs {
  const rate = x.sampleRate, noise = () => Math.random() * 2 - 1;
  const make = (seconds: number, level: number, fill: (d: Float32Array) => void) => { const b = x.createBuffer(1, Math.ceil(rate * seconds), rate), d = b.getChannelData(0); fill(d); let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= level / peak * Math.min(1, (d.length - i) / 400); return b; };
  const many = (n: number, fn: (k: number) => AudioBuffer) => Array.from({ length: n }, (_, k) => fn(k));

  // Crack, then body, then thump, then a rumble that rolls back over the water.
  const booms = many(5, k => make(2.6, 0.95, d => {
    const deep = 62 + k * 7, tail = 0.5 + k * 0.07, echoes = [0.31 + k * 0.035, 0.66 + k * 0.05, 1.08 + k * 0.03]; let a = 0, b = 0, c = 0, r = 0, phase = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = noise(); a += (n - a) * 0.55; const sharp = (n - a) * Math.exp(-t * 58) * 1.9; b += (n - b) * (0.05 + 0.24 * Math.exp(-t * 13)); const body = b * Math.exp(-t * 7.5) * 2.3;
      phase += (deep + 95 * Math.exp(-t * 26)) / rate; const thump = Math.sin(phase * 6.2832) * Math.exp(-t * 6.2) * 0.95; c += (n - c) * 0.045; r += (c - r) * 0.2; const rumble = r * Math.exp(-t / tail) * 2.2;
      d[i] = Math.tanh((sharp + body + thump) * Math.min(1, t * 3000) * 1.5) + rumble;
    }
    // Each return off the far bank is quieter and duller than the last.
    const dry = d.slice(); echoes.forEach((e, j) => { let lp = 0; const off = Math.floor(e * rate), dull = 0.16 / (j + 1); for (let i = off; i < d.length; i++) { lp += (dry[i - off] - lp) * dull; d[i] += lp * (0.62 - j * 0.15); } });
  }));
  // Dozens of tiny snaps, thick at first and then thinning out.
  const crackles = many(4, k => make(1.9, 0.75, d => { const n = 85 + k * 15; for (let j = 0; j < n; j++) { const at = Math.floor((Math.random() ** 1.5) * 1.7 * rate), loud = 0.25 + Math.random() ** 2, fall = 300 + Math.random() * 500, ring = 2200 + Math.random() * 4200; for (let i = 0; i < rate * 0.016 && at + i < d.length; i++) { const t = i / rate; d[at + i] += (noise() * 0.7 + Math.sin(t * ring * 6.2832) * 0.5) * Math.exp(-t * fall) * loud; } } }));
  // Falling embers: a hiss that flutters as it dies away.
  const sizzles = many(3, k => make(3.4, 0.5, d => { let lp = 0, gust = 1; for (let i = 0; i < d.length; i++) { const t = i / rate, n = noise(); lp += (n - lp) * 0.42; if (i % 380 === 0) gust = 0.35 + Math.random() * 0.65; d[i] = (n - lp) * gust * Math.min(1, t * 5) * Math.exp(-t * (1.05 + k * 0.15)); if (Math.random() < 0.0009) d[i] += noise() * 2.2 * Math.exp(-t); } }));
  // The mortar on the barge.
  const lifts = many(3, k => make(0.5, 0.7, d => { let lp = 0, phase = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; lp += (noise() - lp) * 0.14; phase += (85 + k * 12 + 130 * Math.exp(-t * 30)) / rate; d[i] = lp * Math.exp(-t * 17) * 2.4 + Math.sin(phase * 6.2832) * Math.exp(-t * 15) * 0.8; } }));
  const whistles = many(3, k => make(1.5, 0.35, d => { let phase = 0, lp = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, u = t / 1.5; phase += (900 + k * 260 + 1500 * Math.sqrt(u) + Math.sin(t * 60) * 25) / rate; lp += (noise() - lp) * 0.3; d[i] = (Math.sin(phase * 6.2832) * 0.6 + lp * 0.5) * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.7; } }));
  return { booms, crackles, sizzles, lifts, whistles };
}
