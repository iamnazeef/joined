import { MOVES, type Challenge, type Move } from '../game/dance';

const TINT: Record<Move, string> = { left: '#ff8a5c', down: '#ffc94f', up: '#4fe0cd', right: '#ff86b8' }, TURN: Record<Move, number> = { left: -90, down: 180, up: 0, right: 90 }, LEAD = 2.1;
const arrow = (m: Move) => `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${TURN[m]}deg)" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7"/></svg>`;

/** The falling arrows and the four buttons under your thumbs. */
export class ChallengeView {
  readonly el = document.createElement('div'); private score = document.createElement('b'); private word = document.createElement('span'); private lane = document.createElement('canvas'); private keys = {} as Record<Move, HTMLButtonElement>; private lit: Partial<Record<Move, number>> = {};
  constructor(press: (m: Move) => void, stop: () => void) {
    this.el.id = 'game'; const top = document.createElement('div'); top.className = 'top'; const end = document.createElement('button'); end.className = 'btn'; end.textContent = 'Stop'; end.addEventListener('click', stop); this.word.setAttribute('role', 'status'); top.append(this.score, this.word, end);
    const pads = document.createElement('div'); pads.className = 'pads';
    for (const m of MOVES) { const b = document.createElement('button'); b.setAttribute('aria-label', m); b.style.setProperty('--c', TINT[m]); b.innerHTML = arrow(m); b.addEventListener('pointerdown', e => { e.preventDefault(); press(m); }); b.addEventListener('click', e => { if (e.detail === 0) press(m); }); this.keys[m] = b; pads.append(b); }
    this.el.append(top, this.lane, pads);
  }
  hit(m: Move, now: number) { this.lit[m] = now; }
  draw(g: Challenge, now: number) {
    const score = g.score.toLocaleString('en'); if (this.score.textContent !== score) this.score.textContent = score;
    const first = g.calls[0].at - now, l = g.last, fresh = l && now - l.at < 0.7, word = first > 0.3 ? first > 1.6 ? 'Copy the DJ' : 'Ready' : fresh ? l.grade === 'perfect' ? g.combo > 2 ? `Perfect, ${g.combo} in a row` : 'Perfect' : l.grade === 'good' ? g.combo > 2 ? `Good, ${g.combo} in a row` : 'Good' : 'Missed' : ''; if (this.word.textContent !== word) this.word.textContent = word;
    for (const m of MOVES) this.keys[m].classList.toggle('on', now - (this.lit[m] ?? -9) < 0.14);
    const c = this.lane, r = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    const x = c.getContext('2d')!; x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); const lane = w / 4, line = h - 30;
    MOVES.forEach((m, i) => { x.strokeStyle = TINT[m]; x.globalAlpha = 0.9; x.lineWidth = 3; x.beginPath(); x.arc(lane * (i + 0.5), line, 22, 0, 7); x.stroke(); }); x.globalAlpha = 1;
    for (const k of g.calls) {
      const left = k.at - now; if (left > LEAD || left < -0.45) continue; const i = MOVES.indexOf(k.move), y = line - left / LEAD * line, done = k.grade && k.grade !== 'miss', since = now - (g.last?.at ?? 0);
      x.save(); x.translate(lane * (i + 0.5), done ? line : y); x.globalAlpha = done ? Math.max(0, 1 - since * 4) : k.grade ? 0.25 : Math.min(1, (LEAD - left) * 4); if (done) x.scale(1 + since * 2.5, 1 + since * 2.5);
      x.fillStyle = TINT[k.move]; x.beginPath(); x.arc(0, 0, 19, 0, 7); x.fill(); x.rotate(TURN[k.move] * Math.PI / 180); x.strokeStyle = '#1b1410'; x.lineWidth = 3.6; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(0, 9); x.lineTo(0, -8); x.moveTo(-7, -1); x.lineTo(0, -8.5); x.lineTo(7, -1); x.stroke(); x.restore();
    }
  }
}
