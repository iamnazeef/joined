/**
 * Keeps the host's song files on this device, in the browser's own database. Nothing is
 * uploaded. If the browser won't store them, they last until the page is closed.
 */
interface Row { data: ArrayBuffer; type: string }
export interface BeatMap { bpm: number; beats: number[]; sure: boolean }

export class SongStore {
  private live = new Map<string, Blob>(); private db: Promise<IDBDatabase | null>;
  constructor() {
    this.db = new Promise(done => {
      try { const r = indexedDB.open('park-songs', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('beats'); }; r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null); } catch { done(null); }
    });
  }
  private async run<T>(table: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
    const db = await Promise.race([this.db, new Promise<null>(r => setTimeout(() => r(null), 8000))]); if (!db) throw new Error('No storage');
    return new Promise((ok, no) => { const t = db.transaction(table, mode), r = fn(t.objectStore(table)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
  }
  /** Resolves to true if the file will still be here after a reload. */
  async put(key: string, file: Blob) {
    this.live.set(key, file);
    try { const data = await file.arrayBuffer(); await this.run('files', 'readwrite', s => s.put({ data, type: file.type } satisfies Row, key)); void navigator.storage?.persist?.().catch(() => {}); return true; } catch { return false; }
  }
  async get(key: string): Promise<Blob | undefined> {
    const have = this.live.get(key); if (have) return have;
    try { const r = await this.run<Row>('files', 'readonly', s => s.get(key)); return r && new Blob([r.data], { type: r.type || 'audio/mpeg' }); } catch { return undefined; }
  }
  /** Which files are here, or null if the browser won't say. */
  async keys(): Promise<Set<string> | null> { try { return new Set((await this.run('files', 'readonly', s => s.getAllKeys()) ?? []) as string[]); } catch { return null; } }
  async remove(key: string) { this.live.delete(key); for (const t of ['files', 'beats']) try { await this.run(t, 'readwrite', s => s.delete(key)); } catch { /* already gone */ } }
  async beats(key: string) { try { return await this.run<BeatMap>('beats', 'readonly', s => s.get(key)); } catch { return undefined; } }
  async keepBeats(key: string, map: BeatMap) { try { await this.run('beats', 'readwrite', s => s.put(map, key)); } catch { /* worked out again next time */ } }
}
