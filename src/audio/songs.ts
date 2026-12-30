import type { Session } from '../core/session';
import { songClock } from '../core/playlist';

/* The part of YouTube's IFrame Player API used here. */
interface Player { loadVideoById(id: string, start?: number): void; playVideo(): void; pauseVideo(): void; stopVideo(): void; seekTo(s: number, ahead: boolean): void; getCurrentTime(): number; getVideoData?(): { title?: string; video_id?: string }; setVolume(v: number): void; mute(): void; unMute(): void }
interface API { Player: new (el: HTMLElement, o: object) => Player }
const ENDED = 0, PLAYING = 1, PAUSED = 2;
const WHY: Record<number, string> = { 2: 'This link isn’t a valid video', 5: 'YouTube couldn’t play this one', 100: 'Removed or private', 101: 'It’s unavailable, or its owner doesn’t allow playing on other sites', 150: 'It’s unavailable, or its owner doesn’t allow playing on other sites' };

/**
 * Plays the shared playlist through YouTube's own visible player. YouTube's rules: the
 * player stays in view while it plays, at 200 by 200 pixels or more, with nothing on top.
 */
export class Songs {
  /** 'blocked' means this page is not able to reach YouTube at all. */
  status: 'idle' | 'loading' | 'ready' | 'blocked' = 'idle';
  onChange: () => void = () => {};
  private player?: Player; private loaded: string | null = null; private wants = false; private quiet = 0; private real = 0; private realAt = 0; private volume = 80; private muted = false; private ducked = false; private wait = 0;
  private note = document.createElement('p'); private frame = document.createElement('div');

  constructor(private session: Session, readonly box: HTMLElement) {
    this.note.hidden = true; this.note.setAttribute('role', 'status'); box.hidden = true; box.append(this.frame, this.note);
    session.subscribe(() => this.sync());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.sync(true); });
  }
  /** Fetch YouTube's player. Safe to call often. */
  prepare() {
    if (this.status !== 'idle') return; this.set('loading');
    const w = window as unknown as { YT?: API; onYouTubeIframeAPIReady?: () => void }, give = window.setTimeout(() => this.fail(), 9000);
    w.onYouTubeIframeAPIReady = () => {
      const el = document.createElement('div'); this.frame.append(el);
      this.player = new w.YT!.Player(el, { width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: {
        onReady: () => { clearTimeout(give); this.set('ready'); this.loudness(); this.sync(); },
        onStateChange: (e: { data: number }) => this.heard(e.data),
        onError: (e: { data: number }) => { if (e.data === 153) { this.fail(); return; } const key = this.loaded; if (key) this.session.dispatch({ type: 'songs', do: 'fail', key, why: WHY[e.data] ?? 'YouTube couldn’t play this one' }); },
        onAutoplayBlocked: () => this.ask(),
      } });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { clearTimeout(give); this.fail(); }; document.head.append(s);
  }
  private set(s: Songs['status']) { this.status = s; this.onChange(); }
  private fail() { if (this.status === 'blocked') return; this.set('blocked'); if (this.session.state.list.playing) this.session.dispatch({ type: 'music', playing: true }); }
  private ask() { if (!this.wants) return; this.note.textContent = 'Tap the video to start the music'; this.note.hidden = false; }

  private sync(again = false) {
    const { list, source } = this.session.state, shown = source === 'songs' && !!list.current && !list.held; this.wants = shown && list.playing;
    this.box.hidden = !shown; document.documentElement.classList.toggle('has-song', shown); if (!this.wants) this.note.hidden = true;
    if (list.playing) this.prepare(); if (!this.player || this.status !== 'ready') return;
    if (!shown) { if (this.loaded) { this.quiet = performance.now(); this.player.pauseVideo(); } return; }
    const song = list.songs.find(s => s.key === list.current)!;
    if (this.loaded !== song.key) { if (!list.playing) return; this.loaded = song.key; this.quiet = performance.now(); this.real = 0; this.realAt = 0; this.player.loadVideoById(song.video, Math.max(0, songClock(list) - 0.2)); this.nudge(); }
    else if (list.playing && (this.state !== PLAYING || again)) { this.player.playVideo(); this.nudge(); }
    else if (!list.playing && this.state !== PAUSED) { this.quiet = performance.now(); this.player.pauseVideo(); }
  }
  /** If nothing has started after a moment, the browser is waiting for a tap on the video itself. */
  private nudge() { clearTimeout(this.wait); this.wait = window.setTimeout(() => { if (this.wants && this.state !== PLAYING && this.state !== 3) this.ask(); }, 3000); }
  private state = -1;
  private heard(state: number) {
    this.state = state; const { list } = this.session.state, key = this.loaded; if (!key) return;
    if (state === PLAYING) {
      this.note.hidden = true; const data = this.player!.getVideoData?.(), song = list.songs.find(s => s.key === key);
      if (data?.title && song && data.title !== song.title && (!data.video_id || data.video_id === song.video)) this.session.dispatch({ type: 'songs', do: 'title', key, title: data.title });
      if (!this.wants) { if (this.box.hidden || list.held) this.player!.pauseVideo(); else this.session.dispatch({ type: 'songs', do: 'resume' }); } // they pressed play on the video
    } else if (state === ENDED) this.session.dispatch({ type: 'songs', do: 'next', key });
    else if (state === PAUSED && this.wants && !document.hidden && performance.now() - this.quiet > 1500) this.session.dispatch({ type: 'songs', do: 'pause', position: this.time });
  }

  /** Seconds into the song, smoothed: YouTube only reports a few times a second. */
  get time() {
    if (!this.player || this.status !== 'ready' || !this.loaded) return songClock(this.session.state.list);
    const now = performance.now() / 1000, t = this.player.getCurrentTime() || 0; if (this.state !== PLAYING) { this.real = t; this.realAt = now; return t; }
    const guess = this.real + now - this.realAt; this.real = Math.abs(guess - t) > 0.4 ? t : guess; this.realAt = now; return this.real;
  }
  get song() { const { list, source } = this.session.state; return source === 'songs' && !list.held ? list.songs.find(s => s.key === list.current) : undefined; }
  setVolume(v: number) { this.volume = Math.round(v * 100); this.loudness(); }
  setMuted(m: boolean) { this.muted = m; this.loudness(); }
  /** Step back for a burst. iPhones don't let a page change a video's volume, so this has no effect there. */
  duck(on: boolean) { if (on !== this.ducked) { this.ducked = on; this.loudness(); } }
  private loudness() { if (this.status !== 'ready' || !this.player) return; this.player.setVolume(Math.round(this.volume * (this.ducked ? 0.45 : 1))); if (this.muted) this.player.mute(); else this.player.unMute(); }
}
