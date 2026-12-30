/** The dance challenge as plain data and rules. Drawing it is up to ui/challenge.ts. */
export type Move = 'left' | 'down' | 'up' | 'right';
export const MOVES: Move[] = ['left', 'down', 'up', 'right'];
export type Grade = 'perfect' | 'good' | 'miss';
export interface Call { at: number; move: Move; grade?: Grade }
/** Seconds either side of the beat that still count. Generous, because phones and wireless earphones lag. */
const PERFECT = 0.13, GOOD = 0.28;

export class Challenge {
  readonly calls: Call[] = []; score = 0; combo = 0; best = 0; last?: { grade: Grade; at: number };
  /** @param first when the first move lands @param step seconds between beats */
  constructor(first: number, readonly step: number, random: () => number = Math.random) {
    let t = first, was: Move | undefined; const add = (gap: number) => { let m: Move; do m = MOVES[Math.floor(random() * 4)]; while (m === was); was = m; this.calls.push({ at: t, move: m }); t += gap * step; };
    for (let i = 0; i < 6; i++) add(2); // find the beat
    for (let i = 0; i < 4; i++) { add(1); add(1); add(2); }
    for (let i = 0; i < 3; i++) { add(1); add(1); add(1); add(1); add(2); } add(1);
  }
  get end() { return this.calls[this.calls.length - 1].at + 1.4; }
  get top() { let s = 0; this.calls.forEach((_, i) => (s += 100 + Math.min(i, 10) * 10)); return s; }
  press(move: Move, now: number): Grade | null {
    const c = this.calls.find(c => !c.grade && Math.abs(c.at - now) <= GOOD); if (!c) return null; // a tap between beats costs nothing
    return this.mark(c, c.move !== move ? 'miss' : Math.abs(c.at - now) <= PERFECT ? 'perfect' : 'good', now);
  }
  update(now: number) { for (const c of this.calls) if (!c.grade && now - c.at > GOOD) this.mark(c, 'miss', now); }
  private mark(c: Call, grade: Grade, now: number) { c.grade = grade; this.last = { grade, at: now }; if (grade === 'miss') this.combo = 0; else { this.score += (grade === 'perfect' ? 100 : 60) + Math.min(this.combo, 10) * 10; this.combo++; this.best = Math.max(this.best, this.combo); } return grade; }
}
