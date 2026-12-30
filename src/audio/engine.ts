import { makeBangs, type Bangs } from './bangs';
import { TRACKS, type Track } from './tracks';

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** A small synth and sequencer. Also the park's clock: lights and dancing follow `beat`. */
export class AudioEngine {
  private ctx?: AudioContext; private master!: GainNode; private music!: GainNode; private duck!: GainNode; private fx!: GainNode; private echo!: DelayNode; private room!: ConvolverNode; private noise!: AudioBuffer;
  private track: Track = TRACKS[0]; private playing = false; private step = 0; private nextAt = 0; private zeroAt = 0; private volume = 0.8; private muted = false; private lastBoom = 0; private out!: GainNode; private dip!: GainNode; private bangs!: Bangs; private loudUntil = 0; private follow: (() => { beat: number; bpm: number } | null) = () => null;

  /** Browsers only allow sound after a tap, so call this from one. */
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback'; // play even when an iPhone is on silent
    const x = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), g = (v: number) => { const n = x.createGain(); n.gain.value = v; return n; };
    const squeeze = (threshold: number, ratio: number, attack: number, release: number) => { const c = x.createDynamicsCompressor(); c.threshold.value = threshold; c.ratio.value = ratio; c.attack.value = attack; c.release.value = release; c.knee.value = 4; return c; };
    // Music and effects are levelled separately, so a finale never turns to mush, then share one safety limiter.
    this.out = g(this.muted ? 0 : this.volume); this.out.connect(squeeze(-3, 20, 0.001, 0.12)).connect(x.destination);
    this.master = g(1); this.dip = g(1); this.master.connect(squeeze(-16, 5, 0.003, 0.25)).connect(this.dip).connect(this.out);
    this.music = g(0.62); this.duck = g(1); this.fx = g(1.15); this.duck.connect(this.music).connect(this.master); this.fx.connect(squeeze(-11, 6, 0.004, 0.2)).connect(this.out); this.bangs = makeBangs(x);
    this.noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = x.createBuffer(2, x.sampleRate * 2.4, x.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3.2; }
    this.room = x.createConvolver(); this.room.buffer = ir; const wet = g(0.3); this.room.connect(wet).connect(this.master);
    this.echo = x.createDelay(1); this.echo.delayTime.value = 0.3; const fb = g(0.34), ew = g(0.4); this.echo.connect(fb).connect(this.echo); this.echo.connect(ew).connect(this.music); this.echo.connect(this.room);
    this.nextAt = x.currentTime + 0.08; this.zeroAt = this.nextAt; void x.resume();
    setInterval(() => this.schedule(), 40);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void x.resume(); });
  }
  set(trackId: string, playing: boolean) {
    const next = TRACKS.find(t => t.id === trackId) ?? TRACKS[0], changed = next !== this.track, start = playing && !this.playing; this.track = next; this.playing = playing;
    if (this.ctx && (changed || start)) { this.nextAt = Math.max(this.ctx.currentTime + 0.08, this.nextAt); this.step = next.lead && next.lead[0][0] < 0 ? next.lead[0][0] : 0; this.zeroAt = this.nextAt - this.step * this.sixteenth; this.echo.delayTime.value = Math.min(0.9, this.sixteenth * 3); }
  }
  setVolume(v: number) { this.volume = v; this.apply(); }
  setMuted(m: boolean) { this.muted = m; this.apply(); }
  private apply() { if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05); }
  private get sixteenth() { return 15 / this.track.bpm; }
  get tempo() { return this.follow()?.bpm ?? this.track.bpm; }
  /** Lets another source, such as a playlist song, set the pulse while it plays. */
  followBeat(fn: () => { beat: number; bpm: number } | null) { this.follow = fn; }
  /** 'ambient' lets the park's effects mix with a video's sound on iPhones instead of cutting it off. */
  shareWith(video: boolean) { const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (session) session.type = video ? 'ambient' : 'playback'; }
  get audible() { return this.playing && !!this.ctx && this.ctx.state === 'running'; }
  /** Beats since the track began. Keeps ticking without sound, so dancing always has a pulse. */
  get beat() { const f = this.follow(); return f ? Math.max(0, f.beat) : this.ctx && this.ctx.state === 'running' ? Math.max(0, (this.ctx.currentTime - this.zeroAt) / (this.sixteenth * 4)) : performance.now() / 1000 * this.track.bpm / 60; }

  private schedule() {
    const x = this.ctx!; if (!this.playing || x.state !== 'running') { this.nextAt = Math.max(this.nextAt, x.currentTime + 0.08); return; }
    if (this.nextAt < x.currentTime - 0.3) { const skip = Math.ceil((x.currentTime - this.nextAt) / this.sixteenth); this.step += skip; this.nextAt += skip * this.sixteenth; }
    while (this.nextAt < x.currentTime + 0.16) { const sw = this.step % 2 ? (this.track.swing ?? 0) * this.sixteenth : 0; this.play(this.step, this.nextAt + sw); this.step++; this.nextAt += this.sixteenth; }
  }
  private play(step: number, at: number) {
    const t = this.track, s16 = this.sixteenth, loop = t.chords.length * 16, pos = ((step % loop) + loop) % loop, i = pos % 16, chord = t.chords[Math.floor(pos / 16)], hit = (p?: string) => p?.[i] === 'x', D = t.drums;
    if (t.lead) { const second = Math.floor(step / loop) % 2 === 1 || t.id === 'auld' || step < 0; for (const [s, n, len] of t.lead) if (second && ((s + loop) % loop) === pos) this.lead(n, at, len * s16 * 0.95, t.leadWave ?? 'triangle'); }
    if (step < 0) return;
    if (hit(D.kick)) this.kick(at); if (hit(D.snare)) this.snare(at, 1500, 0.34); if (hit(D.clap)) this.snare(at, 2100, 0.3); if (hit(D.hat)) this.burst(at, 'highpass', 8200, i % 4 === 2 ? 0.12 : 0.07, i % 4 === 2 ? 0.09 : 0.035); if (hit(D.dhol)) this.drum(at, 150, 62, 0.5, 0.2); if (hit(D.tak)) this.drum(at, 520, 360, 0.16, 0.05);
    const b = t.bass?.[i]; if (b != null) this.bass(chord[0] - (chord[0] > 47 ? 12 : 0) + b, at, s16 * 1.8);
    if (i === 0) for (const n of chord.slice(1)) this.pad(n, at, s16 * 16, t.pad);
    if (t.arp?.steps[i] === 'x') { const n = chord[1 + ([0, 1, 2, 1, 0, 2][step % 6])] + t.arp.octave; this.pluck(n, at, t.arp.wave, t.arp.level); }
  }
  private env(at: number, peak: number, attack: number, end: number, to: AudioNode) { const g = this.ctx!.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + end); g.connect(to); return g; }
  private osc(type: OscillatorType, f: number, at: number, end: number, to: AudioNode, detune = 0) { const o = this.ctx!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.detune.value = detune; o.connect(to); o.start(at); o.stop(at + end); return o; }
  private lp(f: number, to: AudioNode, q = 0.7) { const n = this.ctx!.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; }
  private kick(at: number) { const g = this.env(at, 0.85, 0.003, 0.32, this.music), o = this.osc('sine', 150, at, 0.34, g); o.frequency.exponentialRampToValueAtTime(44, at + 0.12); this.duck.gain.setValueAtTime(0.55, at); this.duck.gain.linearRampToValueAtTime(1, at + 0.22); }
  private drum(at: number, a: number, b: number, v: number, len: number) { const g = this.env(at, v, 0.002, len, this.music), o = this.osc('triangle', a, at, len + 0.02, g); o.frequency.exponentialRampToValueAtTime(b, at + len * 0.6); this.burst(at, 'bandpass', a * 6, v * 0.35, 0.03); }
  private burst(at: number, type: BiquadFilterType, f: number, v: number, len: number, to: AudioNode = this.music) { const x = this.ctx!, s = x.createBufferSource(), q = x.createBiquadFilter(); s.buffer = this.noise; q.type = type; q.frequency.value = f; s.connect(q).connect(this.env(at, v, 0.002, len, to)); s.start(at, Math.random()); s.stop(at + len + 0.02); return q; }
  private snare(at: number, f: number, v: number) { this.burst(at, 'bandpass', f, v, 0.17); this.burst(at, 'bandpass', f, v * 0.25, 0.1, this.room); this.osc('triangle', 190, at, 0.09, this.env(at, v * 0.5, 0.002, 0.08, this.music)); }
  private bass(n: number, at: number, len: number) { const g = this.env(at, 0.36, 0.008, len, this.duck), f = this.lp(620, g, 3); f.frequency.setValueAtTime(900, at); f.frequency.exponentialRampToValueAtTime(190, at + len); this.osc('sawtooth', hz(n), at, len, f); this.osc('sine', hz(n), at, len, g); }
  private pad(n: number, at: number, len: number, v: number) { const x = this.ctx!, g = x.createGain(), f = this.lp(1100, g); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.06 * v, at + 0.25); g.gain.setValueAtTime(0.06 * v, at + len - 0.1); g.gain.linearRampToValueAtTime(0.0001, at + len + 0.35); g.connect(this.duck); g.connect(this.room); for (const d of [-8, 7]) this.osc('sawtooth', hz(n), at, len + 0.4, f, d); }
  private pluck(n: number, at: number, w: OscillatorType, v: number) { const g = this.env(at, 0.13 * v, 0.004, 0.32, this.duck); g.connect(this.echo); const f = this.lp(2600, g); f.frequency.exponentialRampToValueAtTime(500, at + 0.3); this.osc(w, hz(n), at, 0.34, f); }
  private lead(n: number, at: number, len: number, w: OscillatorType) { const x = this.ctx!, g = x.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.13, at + 0.03); g.gain.setTargetAtTime(0.085, at + 0.05, 0.2); g.gain.setTargetAtTime(0.0001, at + len, 0.09); g.connect(this.music); g.connect(this.echo); const f = this.lp(w === 'sawtooth' ? 2000 : 4200, g); this.osc(w, hz(n), at, len + 0.5, f, 5); this.osc(w, hz(n), at, len + 0.5, f, -5); }

  private live() { return this.ctx?.state === 'running' && !document.hidden; }
  private sample(pool: AudioBuffer[], at: number, level: number, x = 0, rate = 1, dull = 0) {
    const c = this.ctx!, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = pool[Math.floor(Math.random() * pool.length)]; s.playbackRate.value = rate * (0.9 + Math.random() * 0.22); g.gain.value = level; p.pan.value = Math.max(-0.8, Math.min(0.8, x / 70));
    let to: AudioNode = g; if (dull) to = this.lp(dull, g); s.connect(to); g.connect(p).connect(this.fx); s.start(at);
  }
  /** True for a moment after each burst, so other sound can step back. */
  get loud() { return !!this.ctx && this.ctx.currentTime < this.loudUntil; }
  burstSound(kind: string, size: number, x: number, distance: number) {
    if (!this.live()) return; const c = this.ctx!, at = Math.max(c.currentTime + Math.min(0.3, distance / 600), this.lastBoom + 0.05); if (at > c.currentTime + 0.7) return; this.lastBoom = at; const near = Math.min(1.15, 95 / Math.max(60, distance));
    this.sample(this.bangs.booms, at, 1.4 * size * near, x, 1.12 - size * 0.14);
    if (kind === 'crackle') { this.sample(this.bangs.crackles, at + 0.5, 1.15, x - 12); this.sample(this.bangs.crackles, at + 0.95, 0.95, x + 14, 1.15); }
    else if (kind === 'willow') { this.sample(this.bangs.sizzles, at + 0.2, 0.7, x); this.sample(this.bangs.crackles, at + 1.5, 0.32, x, 1.2); }
    else if (kind === 'mark') this.sample(this.bangs.sizzles, at + 0.1, 0.8, x); else if (Math.random() < 0.45) this.sample(this.bangs.crackles, at + 0.7, 0.3, x, 1.1);
    this.loudUntil = at + 0.8; const d = this.dip.gain; d.cancelScheduledValues(at); d.setTargetAtTime(0.5, at, 0.02); d.setTargetAtTime(1, at + 0.45, 0.35);
  }
  launchSound(x: number) { if (!this.live()) return; const at = this.ctx!.currentTime; this.sample(this.bangs.lifts, at, 0.38, x); if (Math.random() < 0.6) this.sample(this.bangs.whistles, at + 0.12, 0.2, x); }
  /** A long bright hiss, for fountains and the bridge waterfall. */
  hiss(seconds: number, level = 0.3) { if (!this.live()) return; const at = this.ctx!.currentTime; for (let t = 0; t < seconds; t += 1.1) this.sample(this.bangs.sizzles, at + t, level, Math.sin(t) * 40); }
  tick(final: boolean) { if (!this.live()) return; const at = this.ctx!.currentTime; this.osc('triangle', final ? 1046 : 523, at, 0.5, this.env(at, 0.3, 0.004, 0.45, this.fx)); this.osc('sine', final ? 523 : 262, at, 0.5, this.env(at, 0.3, 0.004, 0.4, this.room)); }
  pop(pitch = 1) { if (!this.live()) return; const at = this.ctx!.currentTime, o = this.osc('sine', 420 * pitch, at, 0.14, this.env(at, 0.16, 0.004, 0.13, this.fx)); o.frequency.exponentialRampToValueAtTime(860 * pitch, at + 0.09); }
  crowd(seconds: number) { if (!this.live()) return; const x = this.ctx!, at = x.currentTime; for (const [f, v] of [[900, 0.2], [1500, 0.13], [2300, 0.07]]) { const s = x.createBufferSource(), q = x.createBiquadFilter(), g = x.createGain(), l = x.createOscillator(), lg = x.createGain(); s.buffer = this.noise; s.loop = true; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 2.4; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.5); g.gain.linearRampToValueAtTime(v * 0.5, at + seconds * 0.5); g.gain.linearRampToValueAtTime(0.0001, at + seconds); l.frequency.value = 3 + f / 700; lg.gain.value = f * 0.16; l.connect(lg).connect(q.frequency); s.connect(q).connect(g).connect(this.fx); g.connect(this.room); s.start(at); l.start(at); s.stop(at + seconds); l.stop(at + seconds); } }
}
