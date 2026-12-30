/**
 * The host's YouTube playlist, as plain shared state. It holds which song is on and
 * where it was at a given moment, so guests who join later can start at the same place.
 */
export interface Song { key: string; video: string; title?: string; failed?: string; beat?: { bpm: number; offset: number } }
export interface Playlist {
  songs: Song[];
  current: string | null;
  playing: boolean;
  /** Set aside for the countdown and the midnight show. It carries on afterwards. */
  held: boolean;
  /** Seconds into the song at `at` (epoch ms). */
  position: number; at: number;
  made: number;
}
export type SongCommand =
  | { type: 'songs'; do: 'add'; videos: string[] }
  | { type: 'songs'; do: 'play' | 'remove' | 'up' | 'down'; key: string }
  | { type: 'songs'; do: 'resume' | 'skip' | 'hold' }
  | { type: 'songs'; do: 'pause'; position: number }
  /** Moves on from `key`, and does nothing if another song is already on. */
  | { type: 'songs'; do: 'next'; key: string }
  | { type: 'songs'; do: 'fail'; key: string; why: string }
  | { type: 'songs'; do: 'title'; key: string; title: string }
  | { type: 'songs'; do: 'beat'; key: string; bpm: number; offset: number }
  /** After the show: pick the playlist up again, or play this park track if there is none. */
  | { type: 'songs'; do: 'release'; track?: string };

export const emptyPlaylist = (songs: Song[] = []): Playlist => ({ songs, current: null, playing: false, held: false, position: 0, at: 0, made: Date.now() });

/** Seconds into the current song, by the shared clock. */
export const songClock = (p: Playlist, now = Date.now()) => p.position + (p.playing ? (now - p.at) / 1000 : 0);

const start = (p: Playlist, key: string | null, now: number): Playlist => ({ ...p, current: key, playing: !!key, held: false, position: 0, at: now });
function after(p: Playlist, key: string | null) {
  const i = p.songs.findIndex(s => s.key === key), n = p.songs.length;
  for (let k = 1; k <= n; k++) { const s = p.songs[(i + k + n) % n]; if (!s.failed) return s.key; }
  return null;
}

export function reducePlaylist(p: Playlist, c: SongCommand, now: number): Playlist {
  switch (c.do) {
    case 'add': { const have = c.videos.map((video, i) => ({ key: `s${p.made + i}`, video })); return { ...p, songs: [...p.songs, ...have].slice(0, 100), made: p.made + c.videos.length }; }
    case 'play': return start({ ...p, songs: p.songs.map(s => s.key === c.key ? { ...s, failed: undefined } : s) }, p.songs.some(s => s.key === c.key) ? c.key : null, now);
    case 'pause': return p.playing ? { ...p, playing: false, position: c.position, at: now } : p;
    case 'resume': return p.current ? { ...p, playing: true, held: false, at: now } : start(p, after(p, null), now);
    case 'skip': return start(p, after(p, p.current), now);
    case 'next': return p.current === c.key ? start(p, after(p, c.key), now) : p;
    case 'hold': return p.playing ? { ...p, playing: false, held: true, position: songClock(p, now), at: now } : p;
    case 'release': return p.held ? { ...p, playing: true, held: false, at: now } : p;
    case 'fail': { const q = { ...p, songs: p.songs.map(s => s.key === c.key ? { ...s, failed: c.why } : s) }; return q.current === c.key ? { ...start(q, after(q, c.key), now), playing: p.playing && !!after(q, c.key), held: p.held } : q; }
    case 'title': return { ...p, songs: p.songs.map(s => s.key === c.key ? { ...s, title: c.title } : s) };
    case 'beat': return { ...p, songs: p.songs.map(s => s.key === c.key ? { ...s, beat: { bpm: c.bpm, offset: c.offset } } : s) };
    case 'remove': { const next = p.current === c.key ? after({ ...p, songs: p.songs }, c.key) : p.current, songs = p.songs.filter(s => s.key !== c.key), on = next === c.key ? null : next; return p.current === c.key ? { ...start({ ...p, songs }, on, now), playing: p.playing && !!on } : { ...p, songs }; }
    case 'up': case 'down': { const i = p.songs.findIndex(s => s.key === c.key), j = i + (c.do === 'up' ? -1 : 1); if (i < 0 || j < 0 || j >= p.songs.length) return p; const songs = [...p.songs]; [songs[i], songs[j]] = [songs[j], songs[i]]; return { ...p, songs }; }
  }
}

/** Finds every YouTube video in a block of pasted text, and counts the links it could not use. */
export function readLinks(text: string): { videos: string[]; lists: number; bad: number } {
  const videos: string[] = []; let lists = 0, bad = 0;
  // Links are often pasted with no space between them, so split before each http as well.
  for (const raw of text.replace(/https?:\/\//gi, ' $&').split(/[\s,<>"']+/)) {
    if (!/[./]/.test(raw)) continue;
    let u: URL; try { u = new URL(/^https?:/i.test(raw) ? raw : `https://${raw}`); } catch { if (/https?:/i.test(raw)) bad++; continue; }
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), path = u.pathname.split('/').filter(Boolean); let id: string | null | undefined;
    if (host === 'youtu.be') id = path[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = path[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'live', 'embed', 'v'].includes(path[0]) ? path[1] : null;
    else { if (/^https?:/i.test(raw)) bad++; continue; }
    if (id && /^[\w-]{11}$/.test(id)) videos.push(id); else if (u.searchParams.get('list')) lists++; else bad++;
  }
  return { videos, lists, bad };
}
