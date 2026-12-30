/** Real recordings, all in the public domain. Where each one comes from is in samples/SOURCES.md. */
const FILES = import.meta.glob('./samples/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Loads the recordings and hands them out by kind: `boom-1.mp3` and `boom-2.mp3` are both a `boom`. */
export class Samples {
  private raw?: Promise<{ kind: string; data: ArrayBuffer }[]>; private pools = new Map<string, AudioBuffer[]>(); private last = new Map<string, number>();
  /** Fetch early, so the first firework after joining already has its sound. */
  fetch() { return this.raw ??= Promise.all(Object.entries(FILES).map(async ([path, url]) => ({ kind: path.split('/').pop()!.replace(/-?\d*\.mp3$/, ''), data: await bytes(url).catch(() => new ArrayBuffer(0)) }))); }
  async decode(x: BaseAudioContext) {
    for (const { kind, data } of await this.fetch()) { if (!data.byteLength) continue; try { const b = await x.decodeAudioData(data); this.pools.set(kind, [...this.pools.get(kind) ?? [], b]); } catch { /* one missing sound is not worth stopping for */ } }
  }
  /** A random take, never the same one twice running. */
  pick(kind: string): AudioBuffer | undefined { const p = this.pools.get(kind); if (!p) return; let i = Math.floor(Math.random() * p.length); if (p.length > 1 && i === this.last.get(kind)) i = (i + 1) % p.length; this.last.set(kind, i); return p[i]; }
}
async function bytes(url: string) {
  if (!url.startsWith('data:')) { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.arrayBuffer(); }
  const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; // the single-file preview may not fetch
}
