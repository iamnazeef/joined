import { SITE_NAME } from '../brand';
import type { LightMode, Session, ShellKind } from '../core/session';
import { COATS, EMOTES, HAIRS, REACTIONS, SKINS, type Emote, type Look } from '../core/player';
import type { KioskSpec } from '../events/types';
import { TRACKS } from '../audio/tracks';
import type { Songs } from '../audio/songs';
import { icons } from './icons';

export interface BoothActions { props: { id: string; label: string }[]; poses: { id: string; label: string }[]; prop(id: string): void; pose(id: string): void; shoot(): void; done(): void }
export interface Actions {
  look(look: Look): void; join(name: string): void; react(emoji: string): void; emote(e: Emote): void;
  kiosk(k: KioskSpec, option: string): void; interact(): void; drop(): void; use(): void; conga(): void; booth: BoothActions; sound(s: Sound): void; photo(): void;
}
type Kid = Node | string | null | undefined | false;
/** Tiny element builder. Text goes in as text, never as markup. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener); else if (k === 'icon') el.innerHTML = icons[v as keyof typeof icons]; else if (v !== undefined) el.setAttribute(k, String(v)); }
  el.append(...kids.filter(Boolean) as (Node | string)[]); return el;
}
const pad = (n: number) => String(n).padStart(2, '0');
export function clockText(s: number) { s = Math.max(0, Math.ceil(s)); const H = Math.floor(s / 3600); return H ? `${H}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; }

/** One visitor's own sound settings. Levels run 0 to 1. */
export interface Sound { muted: boolean; all: number; music: number; park: number }

export class UI {
  private root = document.getElementById('ui')!; private clockBig = h('b'); private clockSmall = h('span'); private dropBtn = h('button', { id: 'drop', class: 'btn', hidden: '', onclick: () => this.act.drop() }); private useBtn = h('button', { id: 'use', class: 'btn main', hidden: '', onclick: () => this.act.use() }); private near = h('button', { id: 'near', class: 'btn main', hidden: '' });
  private hint = h('p', { id: 'hint', hidden: '' }); private news = h('p', { id: 'news', role: 'status', hidden: '' }); private big = h('div', { id: 'big', hidden: '' }, h('b')); private hud?: HTMLElement; private sheet?: HTMLElement; private sheetId = ''; private opener?: HTMLElement | null;
  private reacts!: HTMLElement; private dances!: HTMLElement; private reactBtn!: HTMLElement; private danceBtn!: HTMLElement; private timers: Record<string, number> = {}; private soundBtn?: HTMLElement; private number = h('div', { id: 'count', 'aria-hidden': 'true' }, h('b'));
  stick = h('div', { id: 'stick', 'aria-hidden': 'true' }, h('i'));

  constructor(private session: Session, private act: Actions, private songs: Songs, private level: Sound) { songs.onChange = () => { if (this.sheetId === 'host') this.host(true); }; session.subscribe(c => { if (this.sheetId === 'host') this.host(true); if (c.type === 'announce' || c.type === 'toast') this.say(c.text, 6); }); }

  door(look: Look, name: string) {
    const e = this.session.event, input = h('input', { id: 'name', maxlength: 18, autocomplete: 'nickname', placeholder: 'What should we call you?', value: name, enterkeyhint: 'go' });
    const group = (label: string, key: 'coat' | 'skin' | 'hair', items: { v: string; label: string }[]) => {
      const row = h('div', { class: 'row', role: 'radiogroup', 'aria-label': label }), draw = () => row.replaceChildren(...items.map(o => { const on = look[key] === o.v, pick = () => { (look[key] as string) = o.v; if (key === 'coat') look.scarf = COATS[(COATS.indexOf(o.v) + 1) % COATS.length]; this.act.look(look); draw(); (row.querySelector('[aria-checked=true]') as HTMLElement).focus({ preventScroll: true }); };
        return key === 'hair' ? h('button', { type: 'button', class: 'chip', role: 'radio', 'aria-checked': on, onclick: pick }, o.label) : h('button', { type: 'button', class: 'swatch', role: 'radio', 'aria-checked': on, 'aria-label': o.label, onclick: pick }, h('i', { style: `--c:${o.v}` })); }));
      draw(); return h('div', { class: 'pick' }, h('span', { class: 'label' }, label), row);
    };
    const door = h('main', { id: 'door' },
      h('header', {}, h('p', { class: 'site' }, SITE_NAME), h('h1', {}, e.title), h('p', {}, e.tagline)),
      h('form', { onsubmit: (ev: Event) => { ev.preventDefault(); input.blur(); door.remove(); this.act.join(input.value.trim() || 'Guest'); } },
        h('label', { for: 'name' }, 'Your name', input),
        group('Coat', 'coat', COATS.map((v, i) => ({ v, label: ['Red', 'Yellow', 'Teal', 'Blue', 'Pink', 'Cream'][i] }))),
        group('Skin', 'skin', SKINS.map((v, i) => ({ v, label: `Tone ${i + 1}` }))),
        group('Hair', 'hair', HAIRS.map(x => ({ v: x.id, label: x.label }))),
        h('button', { class: 'btn main', id: 'enter' }, 'Enter the park'),
        h('p', { class: 'solo' }, 'It’s just you for now. The other people in the park are scenery.')));
    this.root.append(door);
  }

  enter() {
    const mute = this.soundBtn = h('button', { class: 'round', id: 'mute', 'aria-label': 'Sound', 'aria-expanded': false, onclick: () => this.sheetId === 'sound' ? this.close() : this.sound() }); this.showMuted();
    const host = h('button', { class: 'round', id: 'hostbtn', icon: 'host', 'aria-label': 'Host desk', onclick: () => this.sheetId === 'host' ? this.close() : this.host() });
    const photo = h('button', { class: 'round', id: 'photobtn', icon: 'camera', 'aria-label': 'Take a photo', onclick: () => this.act.photo() });
    this.reacts = h('div', { id: 'reacts', class: 'tray', hidden: '', role: 'group', 'aria-label': 'Reactions' }, ...REACTIONS.map((r, i) => h('button', { 'aria-label': `React ${r}`, title: `Key ${i + 1}`, onclick: () => this.act.react(r) }, r)));
    this.dances = h('div', { id: 'dances', class: 'tray', hidden: '', role: 'group', 'aria-label': 'Emotes' }, ...EMOTES.map(e => h('button', { class: 'chip', onclick: () => { this.act.emote(e.id); if (innerWidth < 760) this.trays(); } }, e.label)), h('button', { class: 'chip wide', id: 'congabtn', onclick: () => { this.trays(); this.act.conga(); } }, 'Start a conga line'));
    this.reactBtn = h('button', { class: 'round', id: 'reactbtn', icon: 'react', 'aria-label': 'Reactions', 'aria-expanded': false, onclick: () => this.trays('reacts') });
    this.danceBtn = h('button', { class: 'round', id: 'dancebtn', icon: 'dance', 'aria-label': 'Dance and emotes', 'aria-expanded': false, onclick: () => this.trays('dances') });
    this.near.addEventListener('click', () => this.act.interact());
    this.hud = h('div', { id: 'hud' }, h('div', { id: 'clock', role: 'timer' }, this.clockBig, this.clockSmall), h('div', { id: 'tools' }, photo, mute, host), this.stick, h('div', { id: 'acts' }, this.useBtn, this.dropBtn, h('button', { class: 'round', id: 'jump', icon: 'jump', 'aria-label': 'Jump', onclick: () => this.act.emote('jump') }), this.danceBtn, this.reactBtn), this.reacts, this.dances, this.near, this.hint, this.news);
    this.root.append(this.hud, this.big, this.number, this.picker);
    this.tip(matchMedia('(pointer: coarse)').matches ? 'Left thumb walks. Drag anywhere else to look around.' : 'WASD or arrows to walk, drag to look, E at a stall, 1 to 8 to react.', 9);
  }
  private trays(open?: 'reacts' | 'dances') { for (const [n, t, b] of [['reacts', this.reacts, this.reactBtn], ['dances', this.dances, this.danceBtn]] as const) { const show = n === open && t.hidden; t.hidden = !show; b.setAttribute('aria-expanded', String(show)); } }
  private flash(el: HTMLElement, text: string, s: number) { el.textContent = text; el.hidden = false; clearTimeout(this.timers[el.id]); this.timers[el.id] = window.setTimeout(() => (el.hidden = true), s * 1000); }
  tip(t: string, s = 4) { this.flash(this.hint, t, s); }
  say(t: string, s = 5) { if (t) this.flash(this.news, t, s); }
  /** The display font has no fixed-width digits, so each one sits in a slot of its own. */
  setClock(big: string, small: string) { if (this.clockBig.textContent !== big) this.clockBig.replaceChildren(...[...big].map(c => c >= '0' && c <= '9' ? h('i', {}, c) : c)); if (this.clockSmall.textContent !== small) this.clockSmall.textContent = small; }
  private holding = 'none';
  setHeld(held: string) { if (held === this.holding) return; this.holding = held; const b = this.dropBtn; b.hidden = held === 'none'; b.textContent = `Put down ${held.startsWith('sparkler') ? 'sparkler' : held.startsWith('glow') ? 'glow stick' : held === 'fizz' ? 'glass' : held}`; const u = ({ popper: 'Pop it', horn: 'Blow the horn', fizz: 'Raise a glass' } as Record<string, string>)[held]; this.useBtn.hidden = !u; this.useBtn.textContent = u ?? ''; }
  setNear(label: string | null) { const hide = !label || !!this.sheet; if (this.near.hidden !== hide) this.near.hidden = hide; if (label && this.near.textContent !== label) this.near.textContent = label; }
  shout(text: string, words = false, seconds = 0.98) { const b = this.big.firstElementChild!; b.textContent = text; this.big.className = words ? 'words' : ''; this.big.hidden = false; void this.big.offsetWidth; this.big.classList.add('go'); clearTimeout(this.timers.big); this.timers.big = window.setTimeout(() => (this.big.hidden = true), seconds * 1000); }
  /** The big numbers, for whoever is facing away from the wheel. */
  count(n: string | null) { const b = this.number.firstElementChild!; this.number.classList.toggle('on', !!n); if (n && b.textContent !== n) { b.textContent = n; b.classList.remove('go'); void this.number.offsetWidth; b.classList.add('go'); } }
  quiet() { this.big.hidden = true; }
  /** Fade the controls out while the camera is telling the story. */
  dim(on: boolean) { if (!this.hud) return; this.hud.classList.toggle('dim', on); this.hud.inert = on; }
  /** Someone is part-way through writing, so leave their screen alone. */
  get typing() { const a = document.activeElement; return (a instanceof HTMLTextAreaElement || a instanceof HTMLInputElement && a.type === 'text') && !!a.value; }
  get busy() { return !!this.sheet; }

  close() { if (!this.sheet) return; this.sheet.remove(); this.sheet = undefined; this.sheetId = ''; document.getElementById('hostbtn')?.setAttribute('aria-expanded', 'false'); this.soundBtn?.setAttribute('aria-expanded', 'false'); this.opener?.focus({ preventScroll: true }); }
  private open(id: string, title: string, sub: string, ...kids: Kid[]) {
    const keep = this.sheetId === id && this.sheet ? this.sheet.scrollTop : 0, again = this.sheetId === id, focusId = (document.activeElement as HTMLElement | null)?.dataset.k; if (!again) { this.close(); this.opener = document.activeElement as HTMLElement; }
    const s = h('div', { id, class: 'sheet', role: 'dialog', 'aria-label': title, style: again ? 'animation:none' : undefined }, h('header', {}, h('div', {}, h('h2', {}, title), sub && h('p', {}, sub)), h('button', { class: 'round', icon: 'close', 'aria-label': 'Close', onclick: () => this.close() })), ...kids);
    if (again) this.sheet!.replaceWith(s); else this.root.append(s); this.sheet = s; this.sheetId = id; s.scrollTop = keep; if (focusId) (s.querySelector(`[data-k="${focusId}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); this.trays();
  }

  private showMuted() { if (this.soundBtn) this.soundBtn.innerHTML = icons[this.level.muted ? 'muted' : 'sound']; }
  private slider(key: 'all' | 'music' | 'park', label: string) { return h('label', { class: 'line' }, label, h('input', { type: 'range', 'data-k': 'v-' + key, min: 0, max: 100, value: Math.round(this.level[key] * 100), oninput: (e: Event) => { this.level[key] = Number((e.target as HTMLInputElement).value) / 100; this.act.sound(this.level); } })); }
  /** Each visitor's own volume. It changes nothing for anyone else. */
  sound() {
    const mute = h('button', { class: 'toggle', 'data-k': 'mute', role: 'switch', 'aria-checked': !this.level.muted, onclick: () => { this.level.muted = !this.level.muted; this.act.sound(this.level); this.showMuted(); mute.setAttribute('aria-checked', String(!this.level.muted)); } }, 'Sound on', h('i'));
    this.open('sound', 'Sound', 'The music gets louder as you walk to the dance floor.', h('div', { class: 'sliders' }, this.slider('music', 'Music'), this.slider('park', 'People and park'), this.slider('all', 'Everything'), mute)); this.soundBtn?.setAttribute('aria-expanded', 'true');
  }

  kiosk(k: KioskSpec) {
    if (k.action === 'wish') {
      const input = h('input', { type: 'text', id: 'wish', maxlength: 60, placeholder: 'My wish is…', 'aria-label': 'Your wish', autocomplete: 'off' });
      this.open('kiosk', k.name, k.line, h('form', { onsubmit: (e: Event) => { e.preventDefault(); const v = input.value.trim(); if (!v) { input.focus(); return; } input.blur(); this.close(); this.act.kiosk(k, v); } }, h('div', { class: 'field' }, input, h('button', { class: 'btn main' }, 'Pin it up')))); return;
    }
    this.open('kiosk', k.name, k.line, h('div', { class: 'row' }, ...k.options.map(o => h('button', { class: 'btn', onclick: () => { this.act.kiosk(k, o.id); if (k.action !== 'rocket') this.close(); } }, o.label))));
  }
  /** Clear the walking controls away for something that needs the whole screen, or bring them back with `null`. */
  stage(el: HTMLElement | null) { this.trays(); if (el) this.close(); this.hud?.classList.toggle('away', !!el); this.panel?.remove(); this.panel = el; if (el) this.root.append(el); }
  private panel: HTMLElement | null = null;
  boothPanel() {
    const b = this.act.booth, group = (label: string, items: { id: string; label: string }[], pick: (id: string) => void) => { const row = h('div', { class: 'strip', role: 'radiogroup', 'aria-label': label }), chips = items.map((o, i) => h('button', { class: 'chip', role: 'radio', 'aria-checked': i === 0, onclick: () => { chips.forEach((c, j) => c.setAttribute('aria-checked', String(j === i))); pick(o.id); } }, o.label)); row.append(...chips); return h('div', {}, h('span', { class: 'label' }, label), row); };
    this.stage(h('div', { id: 'booth' }, group('Props', b.props, b.prop), group('Pose', b.poses, b.pose), h('div', { class: 'row' }, h('button', { class: 'btn main', id: 'shoot', onclick: () => b.shoot() }, 'Take the photo'), h('button', { class: 'btn', id: 'boothdone', onclick: () => b.done() }, 'Done'))));
  }
  result(score: number, top: number, best: number, crowned: boolean, champion: { name: string; score: number } | null, again: () => void) {
    this.open('score', crowned ? 'The crown is yours' : 'Nice moves', crowned ? 'It stays on until somebody beats your score.' : champion ? `${champion.name} holds the crown with ${champion.score.toLocaleString('en')}.` : 'Land a few moves on the beat to win the crown.',
      h('p', { class: 'tally' }, h('b', {}, score.toLocaleString('en')), h('span', {}, `of ${top.toLocaleString('en')}. Longest run: ${best}.`)), h('div', { class: 'row' }, h('button', { class: 'btn main', id: 'again', onclick: () => { this.close(); again(); } }, 'Dance again'), h('button', { class: 'btn', onclick: () => this.close() }, 'Done')));
  }
  photo(url: string) { this.open('photo', 'Your photo', '', h('img', { src: url, alt: 'Your photo from the park' }), h('p', { style: 'margin-top:10px' }, 'Press and hold the picture to save it. On a computer, right-click it.')); }

  private added = ''; private taps: number[] = []; private late = false;
  /** Counts taps on the beat, and settles on a tempo once there are enough of them. */
  private tapBeat() {
    const song = this.songs.song, now = this.songs.time; if (!song) return; if (this.taps.length && (now - this.taps[this.taps.length - 1] > 2 || now < this.taps[this.taps.length - 1])) this.taps = []; this.taps.push(now); const n = this.taps.length; if (n < 4) return;
    // Best straight line through the taps: slope is the beat, start is where beat one falls.
    const mid = (n - 1) / 2, avg = this.taps.reduce((a, b) => a + b, 0) / n; let top = 0, low = 0; this.taps.forEach((t, i) => { top += (i - mid) * (t - avg); low += (i - mid) ** 2; }); const beat = top / low, bpm = 60 / beat; if (bpm > 50 && bpm < 220) this.session.dispatch({ type: 'songs', do: 'beat', key: song.key, bpm: Math.round(bpm * 10) / 10, offset: avg - mid * beat });
  }
  // Lives outside the host desk, so a redraw while the phone's file list is open can't lose the choice.
  private picker = h('input', { type: 'file', id: 'files', accept: '.mp3,.m4a,.aac,.wav,.ogg,.flac,audio/*', multiple: '', hidden: '', onchange: () => void this.addFiles() });
  private async addFiles() {
    const files = [...this.picker.files ?? []]; this.picker.value = ''; if (!files.length) return; this.added = `Adding ${files.length} ${files.length === 1 ? 'song' : 'songs'}…`; this.host(true);
    const r = await this.songs.add(files), say: string[] = []; if (r.added) say.push(`Added ${r.added} ${r.added === 1 ? 'song' : 'songs'}.`); if (r.refused) say.push(r.refused === 1 ? '1 file wasn’t a song.' : `${r.refused} files weren’t songs.`); if (r.added && !r.kept) say.push('This browser won’t store them, so add them again if you reload the page.'); this.added = say.join(' '); if (this.sheetId === 'host') this.host(true);
  }
  private playlist() {
    const { list, source } = this.session.state, go = this.session.dispatch.bind(this.session), on = source === 'songs' && !list.held, now = on ? list.songs.find(s => s.key === list.current) : undefined, beat = now && this.songs.beatOf(now);
    const icon = (k: string, name: 'up' | 'down' | 'close', label: string, off: boolean, fn: () => void) => { const b = h('button', { type: 'button', 'data-k': k, icon: name, 'aria-label': label, onclick: fn }); b.disabled = off; return b; };
    const rows = list.songs.map((s, i) => { const playing = on && s.key === list.current; return h('li', { class: playing ? 'on' : '' },
      h('button', { type: 'button', class: 'pickone', 'data-k': 'y-' + s.key, 'aria-label': `Play ${s.title}`, onclick: () => go({ type: 'songs', do: 'play', key: s.key }) }, h('span', {}, h('b', {}, s.title), s.failed ? h('small', { class: 'bad' }, `Skipped. ${s.failed}`) : playing ? h('small', {}, list.playing ? 'Playing now' : 'Paused') : null)),
      icon('u-' + s.key, 'up', `Move ${s.title} up`, i === 0, () => go({ type: 'songs', do: 'up', key: s.key })), icon('d-' + s.key, 'down', `Move ${s.title} down`, i === list.songs.length - 1, () => go({ type: 'songs', do: 'down', key: s.key })), icon('r-' + s.key, 'close', `Remove ${s.title}`, false, () => this.songs.remove(s.key))); });
    const tap = h('button', { type: 'button', class: 'btn', 'data-k': 'tap', onpointerdown: () => this.tapBeat(), onclick: (e: Event) => { if ((e as MouseEvent).detail === 0) this.tapBeat(); } }, 'Tap the beat');
    return h('section', { id: 'playlist' }, h('h3', {}, 'Your songs'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: list.songs.length ? 'btn' : 'btn main', 'data-k': 'addsongs', onclick: () => this.picker.click() }, list.songs.length ? 'Add more' : 'Add MP3 files'), list.songs.length > 0 && h('button', { type: 'button', class: 'btn main', 'data-k': 'yplay', onclick: () => go(on && list.playing ? { type: 'songs', do: 'pause', position: this.songs.time } : { type: 'songs', do: 'resume' }) }, on && list.playing ? 'Pause' : 'Play'), now && h('button', { type: 'button', class: 'btn', 'data-k': 'yskip', onclick: () => go({ type: 'songs', do: 'skip' }) }, 'Skip')),
      h('p', { class: 'said', role: 'status' }, this.added || (list.songs.length ? '' : 'Pick several at once and they play one after another. The files stay on this device.')),
      list.held && h('p', { class: 'said' }, 'On hold for midnight. It carries on after the fireworks.'),
      list.songs.length > 0 && h('ol', { class: 'queue' }, ...rows),
      now && h('div', { class: 'beat' }, h('p', { class: 'said' }, !beat ? 'Listening for the beat…' : beat.sure ? `Lights and dancers follow the song, at ${Math.round(beat.bpm)} beats a minute. If they look off, tap along four times or more.` : 'This song has no steady beat to follow. Tap along four times or more to set one.'), tap));
  }

  host(again = false) {
    // Redrawing would close the phone's keyboard, so wait until they have finished typing.
    const a = document.activeElement; if (again && a instanceof HTMLElement && this.sheet?.contains(a) && a.matches('textarea, input[type=text]')) { if (!this.late) { this.late = true; a.addEventListener('blur', () => setTimeout(() => { this.late = false; if (this.sheetId === 'host') this.host(true); }, 300), { once: true }); } return; }
    if (!again) document.getElementById('hostbtn')?.setAttribute('aria-expanded', 'true');
    const s = this.session, st = s.state, go = s.dispatch.bind(s), chip = (k: string, label: string, on: boolean | undefined, fn: () => void) => h('button', { class: 'chip', 'data-k': k, 'aria-pressed': on, onclick: fn }, label);
    const toggle = (k: string, label: string, on: boolean, fn: () => void) => h('button', { class: 'toggle', 'data-k': k, role: 'switch', 'aria-checked': on, onclick: fn }, label, h('i'));
    const shells: [ShellKind, string][] = [['peony', 'Peony'], ['willow', 'Willow'], ['ring', 'Ring'], ['heart', 'Heart'], ['crackle', 'Crackle'], ['mark', s.event.mark]], modes: [LightMode, string][] = [['calm', 'Calm'], ['pulse', 'On the beat'], ['wave', 'Wave'], ['party', 'Full party']];
    const msg = h('input', { type: 'text', id: 'announce', maxlength: 80, placeholder: 'Say something to everyone', 'aria-label': 'Announcement', autocomplete: 'off' });
    const old = document.getElementById('announce') as HTMLInputElement | null; if (old) msg.value = old.value;
    this.open('host', 'Host desk', 'You run the night from here.',
      h('section', {}, h('h3', {}, 'Countdown'), h('div', { class: 'row' }, ...s.event.moments.map(m => chip('m-' + m.id, m.label, st.moment === m.id && !st.rehearsalAt, () => go({ type: 'moment', id: m.id })))),
        h('div', { class: 'row' }, h('button', { class: 'btn main', 'data-k': 'r15', onclick: () => { go({ type: 'rehearse', seconds: 15 }); this.close(); } }, 'Rehearse midnight'), !!st.rehearsalAt && h('button', { class: 'btn', 'data-k': 'rx', onclick: () => go({ type: 'endRehearsal' }) }, 'Stop rehearsal'))),
      h('section', {}, h('h3', {}, 'Fireworks'), h('div', { class: 'row' }, ...shells.map(([k, l]) => chip('s-' + k, l, undefined, () => go({ type: 'shell', kind: k })))), h('div', { class: 'row' }, h('button', { class: 'btn', 'data-k': 'fin', onclick: () => { go({ type: 'finale' }); this.close(); } }, 'Play the full show'), h('button', { class: 'btn', 'data-k': 'conf', onclick: () => go({ type: 'confetti' }) }, 'Confetti')), toggle('auto', 'Fireworks now and then', st.autoShow, () => go({ type: 'autoShow', on: !st.autoShow }))),
      h('section', {}, h('h3', {}, 'Dance floor'), h('div', { class: 'row' }, h('button', { class: 'btn main', 'data-k': 'drop', onclick: () => { go({ type: 'drop' }); this.close(); } }, 'The Drop'), h('button', { class: 'btn', 'data-k': 'toast', onclick: () => { go({ type: 'toast', text: 'Raise a glass, everyone.' }); this.close(); } }, 'Toast'))),
      this.playlist(),
      h('section', {}, h('h3', {}, 'Park music'), h('div', { class: 'songs' }, ...s.event.setList.map(id => { const t = TRACKS.find(x => x.id === id)!, on = st.track === id && st.playing; return h('button', { 'data-k': 't-' + id, 'aria-pressed': on, onclick: () => go({ type: 'music', track: id, playing: !on }) }, h('span', { class: on ? 'on' : '', icon: on ? 'pause' : 'play' }), h('span', {}, h('b', {}, t.title), h('small', {}, t.note))); })),
        this.slider('music', 'Music volume')),
      h('section', {}, h('h3', {}, 'City lights'), h('div', { class: 'row' }, ...modes.map(([m, l]) => chip('l-' + m, l, st.lightMode === m, () => go({ type: 'lights', mode: m })))),
        h('div', { class: 'row' }, ...s.event.palettes.map(p => h('button', { class: 'chip pal', 'data-k': 'p-' + p.id, 'aria-pressed': st.palette === p.id, onclick: () => go({ type: 'lights', palette: p.id }) }, h('i', {}, ...p.colors.map(c => h('s', { style: `background:${c}` }))), p.label)))),
      h('section', {}, h('h3', {}, 'Announcement'), h('form', { class: 'field', onsubmit: (e: Event) => { e.preventDefault(); const v = msg.value.trim(); if (v) { msg.value = ''; msg.blur(); go({ type: 'announce', text: v }); } } }, msg, h('button', { class: 'btn' }, 'Show')), toggle('ex', 'Fill the park with scenery people', st.extras, () => go({ type: 'extras', on: !st.extras }))));
  }
}
