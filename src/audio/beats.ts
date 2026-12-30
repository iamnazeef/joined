import type { BeatMap } from './store';

const RATE = 22050, HOP = 256, FPS = RATE / HOP;

/** Listens to a whole song and marks where its beats fall. */
export async function findBeats(file: Blob): Promise<BeatMap> {
  // A very long mix would not fit in a phone's memory once unpacked, so judge it by its opening.
  const data = await file.slice(0, 24e6).arrayBuffer(), buf = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(data);
  return beatsIn(onsets(buf));
}

/** How suddenly the sound gets louder, 86 times a second, across bass, middle and treble. */
export function onsets(buf: AudioBuffer) {
  const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, n = Math.floor(a.length / HOP), env = new Float32Array(n);
  const kl = 1 - Math.exp(-2 * Math.PI * 150 / buf.sampleRate), kh = 1 - Math.exp(-2 * Math.PI * 2200 / buf.sampleRate); let l1 = 0, l2 = 0, h1 = 0, pl = 0, pm = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    let el = 0, em = 0, eh = 0; for (let j = i * HOP, end = j + HOP; j < end; j++) { const s = (a[j] + b[j]) / 2; l1 += (s - l1) * kl; l2 += (l1 - l2) * kl; h1 += (s - h1) * kh; const hi = s - h1, mid = h1 - l2; el += l2 * l2; em += mid * mid; eh += hi * hi; }
    const L = Math.log10(1 + el * 40), M = Math.log10(1 + em * 40), H = Math.log10(1 + eh * 40); if (i) env[i] = Math.max(0, L - pl) * 1.2 + Math.max(0, M - pm) * 0.8 + Math.max(0, H - ph) * 0.6; pl = L; pm = M; ph = H;
  }
  // Take away the local average, so a quiet verse counts as much as a loud chorus.
  const out = new Float32Array(n), w = Math.round(FPS * 1.5); let sum = 0, sq = 0; for (let i = 0; i < n + w; i++) { if (i < n) { sum += env[i]; sq += env[i] ** 2; } if (i >= 2 * w) { sum -= env[i - 2 * w]; sq -= env[i - 2 * w] ** 2; } const c = i - w; if (c >= 0 && c < n) { const m = Math.min(i + 1, 2 * w), mean = sum / m, sd = Math.sqrt(Math.max(1e-9, sq / m - mean * mean)); out[c] = Math.max(-0.5, Math.min(4, (env[c] - mean) / (sd + 0.004))); } }
  return out;
}

export function beatsIn(env: Float32Array): BeatMap {
  const n = env.length, lo = Math.floor(FPS * 60 / 200), hi = Math.ceil(FPS * 60 / 55), ac = new Float32Array(hi * 2 + 2); if (n < FPS * 8) return { bpm: 112, beats: [], sure: false };
  let zero = 0; for (let i = 0; i < n; i++) zero += env[i] ** 2; for (let g = 1; g < ac.length; g++) { let s = 0; for (let i = g; i < n; i++) s += env[i] * env[i - g]; ac[g] = s / (zero || 1) * n / (n - g); }
  const at = (g: number) => { const i = Math.floor(g); return ac[i] + (ac[i + 1] - ac[i]) * (g - i); }; let best = lo, top = -1;
  for (let g = lo; g <= hi; g += 0.1) { const bpm = 60 * FPS / g, v = (at(g) + 0.5 * at(g * 2)) * Math.exp(-0.5 * (Math.log2(bpm / 116) / 0.75) ** 2); if (v > top) { top = v; best = g; } }
  const sure = at(best) > 0.12, bpm = 60 * FPS / best;
  // Walk the song choosing beats that land on onsets while keeping an even stride.
  const score = new Float32Array(n), from = new Int32Array(n).fill(-1), near = Math.round(best * 0.6), far = Math.round(best * 1.6), cost = Float32Array.from({ length: far + 1 }, (_, g) => g ? -90 * Math.log(g / best) ** 2 : 0);
  for (let i = 0; i < n; i++) { let m = 0, k = -1; for (let g = near; g <= far && i - g >= 0; g++) { const v = score[i - g] + cost[g]; if (v > m) { m = v; k = i - g; } } score[i] = env[i] + m; from[i] = k; }
  let i = n - 1; for (let j = Math.max(0, n - far); j < n; j++) if (score[j] > score[i]) i = j; const beats: number[] = []; for (; i >= 0; i = from[i]) beats.push(Math.round((i + 0.5) / FPS * 1000) / 1000); beats.reverse();
  return { bpm: Math.round(bpm * 10) / 10, beats, sure };
}

/** Where a moment falls in the count, running on evenly past either end. */
export function countAt(m: { bpm: number; beats: number[] }, t: number) {
  const b = m.beats, n = b.length, each = 60 / m.bpm; if (!n) return t / each; if (t <= b[0]) return (t - b[0]) / each; if (t >= b[n - 1]) return n - 1 + (t - b[n - 1]) / each;
  let a = 0, z = n - 1; while (z - a > 1) { const c = (a + z) >> 1; if (b[c] <= t) a = c; else z = c; } return a + (t - b[a]) / (b[z] - b[a]);
}
