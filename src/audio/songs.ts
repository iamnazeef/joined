import type { Session } from '../core/session';
import type { Song } from '../core/playlist';
import type { AudioEngine } from './engine';
import { countAt, findBeats } from './beats';
import type { BeatMap, SongStore } from './store';

const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';

/** Plays the host's own song files, following the playlist in the shared state. */
export class Songs {
  /** Something the host desk shows has changed. */
  onChange = () => {}; onNeedTap = () => {}; private el = new Audio(); private wired = false; private key = ''; private url = ''; private want = false; private mark = 0; private est = 0; private seen = 0; private stop = 0; private maps = new Map<string, BeatMap>(); private working = false; private loud = 0;
  constructor(private session: Session, private audio: AudioEngine, private store: SongStore) {
    this.el.preload = 'auto';
    this.el.addEventListener('ended', () => { if (this.key) this.session.dispatch({ type: 'songs', do: 'next', key: this.key }); });
    this.el.addEventListener('error', () => { if (this.key && this.url) this.fail('This file can’t be played'); });
    session.subscribe(c => { if (c.type === 'songs' || c.type === 'music') this.sync(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.want && this.el.paused) this.start(); });
  }
  /** Phones only let a player start by itself once a tap has started it, so do that on the way in. */
  unlock() { if (this.wired) return; this.wired = true; this.audio.connectSong(this.el); this.el.src = SILENCE; void this.el.play().catch(() => {}); this.sync(); void this.listen(); }

  async add(files: File[]) {
    const good = files.filter(f => f.size && (/^(audio|video)\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac|opus|mp4)$/i.test(f.name))), stamp = Date.now(); let kept = true;
    const songs = good.map((f, i) => ({ key: `f${stamp}-${i}`, title: f.name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_+/g, ' ').trim().slice(0, 90) || `Song ${i + 1}` }));
    for (const [i, f] of good.entries()) kept = await this.store.put(songs[i].key, f) && kept;
    if (songs.length) this.session.dispatch({ type: 'songs', do: 'add', songs }); void this.listen(); return { added: songs.length, refused: files.length - good.length, kept };
  }
  remove(key: string) { this.session.dispatch({ type: 'songs', do: 'remove', key }); this.maps.delete(key); void this.store.remove(key); }

  /** Works out the beats of each song in turn, but never during the countdown or the show. */
  private async listen() {
    if (this.working) return; this.working = true;
    try { for (;;) {
      const t = this.session.clock, s = this.session.state.list.songs.find(s => !this.maps.has(s.key)); if (!s) return;
      if (t > -25 && t < 80 && this.session.state.list.playing === false) { await new Promise(r => setTimeout(r, 5000)); continue; }
      let map = await this.store.beats(s.key); if (!map) { const f = await this.store.get(s.key); try { map = f && await findBeats(f); } catch { /* the player will say if the file is bad */ } if (map) void this.store.keepBeats(s.key, map); }
      this.maps.set(s.key, map ?? { bpm: 112, beats: [], sure: false }); this.onChange(); await new Promise(r => setTimeout(r, 300));
    } } finally { this.working = false; }
  }
  beatOf(s: Song): BeatMap | undefined { return s.beat ? { bpm: s.beat.bpm, beats: [], sure: true } : this.maps.get(s.key); }

  private get list() { return this.session.state.list; }
  private fail(why: string) { this.session.dispatch({ type: 'songs', do: 'fail', key: this.key, why }); }
  private async sync() {
    const l = this.list, on = this.session.state.source === 'songs' && l.playing && !!l.current; this.want = on;
    if (!on) { if (!this.el.paused && this.key) { this.audio.fadeSong(0, 0.25); clearTimeout(this.stop); this.stop = window.setTimeout(() => this.el.pause(), 900); } return; }
    if (!this.wired) return; clearTimeout(this.stop);
    if (this.key !== l.current) {
      const key = this.key = l.current!, old = this.url; this.url = ''; this.el.pause(); const f = await this.store.get(key); if (this.key !== key) return;
      if (!f) { this.fail('This file is no longer on this device'); return; }
      this.url = URL.createObjectURL(f); this.el.src = this.url; if (old) URL.revokeObjectURL(old); this.est = this.list.position; this.mark = 0;
    }
    if (this.mark !== this.list.at) { this.mark = this.list.at; const to = this.list.position; if (Math.abs(this.el.currentTime - to) > 1.5 || this.el.ended) { this.est = to; if (this.el.readyState) this.el.currentTime = to; else this.el.addEventListener('loadedmetadata', () => { this.el.currentTime = to; }, { once: true }); } }
    if (this.want) this.start();
  }
  private start() {
    this.audio.fadeSong(1, 0.12);
    this.el.play().catch((e: Error) => { if (e.name !== 'NotAllowedError' || !this.want) return; this.onNeedTap(); addEventListener('pointerup', () => { if (this.want) this.start(); }, { once: true }); });
  }

  /** Seconds into the song. Smoothed, because browsers only report it a few times a second. */
  get time() {
    const now = performance.now(), dt = (now - this.seen) / 1000; this.seen = now; if (!this.el.paused && this.el.readyState > 2) this.est += Math.min(dt, 0.5);
    const off = this.el.currentTime - this.est; this.est += Math.abs(off) > 0.3 ? off : off * Math.min(1, dt * 2); return this.est;
  }
  get song(): Song | undefined { const l = this.list; return this.session.state.source === 'songs' && l.playing ? l.songs.find(s => s.key === l.current) : undefined; }
  get beat() { const s = this.song; if (!s) return null; const t = this.time, m = this.beatOf(s) ?? { bpm: 112, beats: [] }; return { bpm: m.bpm, beat: 64 + (s.beat ? (t - s.beat.offset) * s.beat.bpm / 60 : countAt(m, t)) }; }
  /** How loud the song is right now, 0 to 1, for the lights. */
  level(dt: number) { this.loud += (Math.min(1, this.audio.songLevel() * 4.5) - this.loud) * Math.min(1, dt * 5); return this.loud; }
}
