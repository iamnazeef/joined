import '@fontsource-variable/figtree/wght.css';
import '@fontsource-variable/big-shoulders/wght.css';
import './ui/style.css';
import * as THREE from 'three';
import { newYear } from './events/newYear';
import { LoopbackTransport, Session } from './core/session';
import { Controls } from './core/controls';
import { COATS, LOOPING, SKINS, newPlayer, type Emote, type Held, type Hat, type Look, type PlayerState, type Prop } from './core/player';
import { buildSky } from './world/sky';
import { buildCity, SCREEN } from './world/city';
import { WHEEL, buildBoats, buildScreen, buildWheel } from './world/landmarks';
import { DeepSky, LAWN, SPOTS } from './world/lawn';
import { RIDES, Rides, type Ride } from './world/rides';
import { buildRiver } from './world/river';
import { BOUNDS, SIGN, STAGE, buildPark, uLevel } from './world/park';
import { MODES, show } from './world/lights';
import { glowTexture, rng } from './world/kit';
import { Crowd, EMOTE_LENGTH } from './people/crowd';
import { Extras, angle } from './people/extras';
import { Fireworks } from './show/fireworks';
import { Cinematic } from './show/cinematic';
import { Confetti, Overhead } from './show/extras';
import { DanceFloor, Poppers } from './show/party';
import { Drop, Jets } from './show/drop';
import { Challenge, type Move } from './game/dance';
import { ChallengeView } from './ui/challenge';
import { Conga } from './people/conga';
import { MARK } from './world/booth';
import { FLOOR, SPOT } from './world/floor';
import { Wishes } from './show/wishes';
import { AudioEngine } from './audio/engine';
import { Songs } from './audio/songs';
import { SongStore } from './audio/store';
import type { Song } from './core/playlist';
import { UI, clockText, type Sound } from './ui/ui';
import type { KioskSpec } from './events/types';

const theme = newYear;
document.title = theme.title;
const KEY = 'park-visitor';

async function start() {
  await Promise.all(['800 60px "Big Shoulders Variable"', '600 40px "Figtree Variable"'].map(f => document.fonts.load(f))).catch(() => {});
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(pointer: coarse)').matches;
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, phone ? 1.75 : 2); renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 1.1, 2000);
  scene.fog = new THREE.Fog('#040b12', 45, 150);

  const store = new SongStore(), session = new Session(theme, new LoopbackTransport(), await loadSongs(store)), audio = new AudioEngine(), songs = new Songs(session, audio, store);
  audio.followBeat(() => songs.beat); void audio.samples.fetch();

  // The place
  const city = buildCity(theme.sky.low), wheel = buildWheel(), boats = buildBoats(), screen = buildScreen(SCREEN), park = buildPark(theme), river = buildRiver(theme.sky.low, phone ? 512 : 1024);
  const crowd = new Crowd(), extras = new Extras(park.solids, theme.kiosks.filter(k => k.options.length && k.action !== 'rocket')), conga = new Conga(park.solids), drop = new Drop(), jets = new Jets(phone ? 22 : 36), overhead = new Overhead(), wishes = new Wishes(theme.kiosks.find(k => k.action === 'wish')!), confetti = new Confetti(phone ? 260 : 420);
  const works = new Fireworks(phone ? 14000 : 26000, phone ? 0.62 : 1, theme.mark, calm ? 0.25 : 1);
  const rides = new Rides(park.solids), dance = new DanceFloor(phone ? 44 : 70), poppers = new Poppers(phone ? 240 : 360, phone ? 60 : 80);
  const deep = new DeepSky(phone ? 1700 : 2600, rng(77));
  scene.add(buildSky(theme), deep.group, city.group, wheel.group, boats.group, screen.mesh, river.mesh, park.group, crowd.group, rides.group, dance.group, poppers.mesh, jets.points, overhead.group, wishes.group, confetti.mesh, works.points, works.smoke);

  // City glow from across the water, cool night from behind, and whatever the fireworks throw.
  const sky = new THREE.HemisphereLight('#a9d3dc', '#5a5a48', 1.75), cityGlow = new THREE.DirectionalLight('#ffb27a', 1.5), soft = new THREE.DirectionalLight('#ffe9d2', 1.2), burst = new THREE.DirectionalLight('#fff', 0);
  cityGlow.position.set(-10, 22, -60); soft.position.set(12, 26, 40); burst.position.set(0, 60, -70); scene.add(sky, cityGlow, soft, burst);
  const spark = new THREE.PointLight('#ffcf80', 0, 9, 1.6), sparkGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sparkGlow.visible = false; scene.add(spark, sparkGlow);

  // The visitor
  const saved = load(), look: Look = { skin: SKINS[2], coat: COATS[0], scarf: COATS[1], hair: 'short', hairColor: '#2a1b15', ...saved.look };
  const me: PlayerState = newPlayer('me', '', look); me.x = SIGN.x; me.z = 13.4; me.heading = 0;
  const people = new Map<string, PlayerState>([['me', me]]); let joined = false, mode: 'dance' | 'booth' | null = null, near: KioskSpec | Ride | 'toast' | 'dance' | 'booth' | 'conga' | 'photo' | 'sound' | 'sky' | null = null, clock = 0, sparkleUntil = 0, homeUntil = 0;

  const actions = {
    look(l: Look) { me.look = { ...l }; save({ name: load().name, look: me.look }); },
    join(name: string) { me.name = name; save({ name, look: me.look }); audio.unlock(); songs.unlock(); audio.set(session.state.track, session.state.playing); joined = true; controls.enabled = true; controls.pitch = homePitch(); me.x = 0; me.z = 44; me.heading = Math.PI; view.set(0, 3, 54); overhead.setName('me', name); ui.enter(); resize(); canvas.focus({ preventScroll: true }); },
    react(emoji: string) { overhead.react('me', emoji, clock); audio.pop(0.9 + Math.random() * 0.4); },
    emote(e: Emote) { if (mode) return; if (conga.has('me') && conga.leader !== 'me') leaveConga(); if (me.rest != null) { if (e === 'jump') actions.rise(); return; } if (me.ride && !['jump', 'wave', 'cheer', 'toast', 'blow'].includes(e)) actions.stepOff(); if (e === 'jump' && me.emote === 'jump') return; if (me.emote === e && LOOPING.has(e)) { me.emote = null; return; } me.emote = e; me.emoteAt = clock; },
    /** Put down whatever is in your hand. */
    drop() { if (mode || me.held === 'none') return; const a = me.heading - 0.5, r = me.rest != null ? 0.75 : 0.6; crowd.setDown(me.held, me.x + Math.sin(a) * r, me.z + Math.cos(a) * r, clock + 45); me.held = 'none'; audio.pop(0.7); },
    /** Pop the popper, blow the horn or raise the glass. */
    use() {
      const h = me.held; if (mode) return; if (me.emote === 'blow' && clock - me.emoteAt < 0.5) return;
      if (h === 'horn') { me.emote = 'blow'; me.emoteAt = clock; audio.horn(); }
      else if (h === 'fizz') { me.emote = 'toast'; me.emoteAt = clock; audio.clink(); }
      else if (h === 'popper') { const p = crowd.anchors.get('me')?.hand; if (p) poppers.fire(p.x, p.y, p.z, me.heading); me.held = 'none'; if (me.rest == null) { me.emote = 'cheer'; me.emoteAt = clock; } audio.bang(); }
    },
    hop(r: Ride) {
      r.rider = 'me'; me.ride = r.kind; me.x = r.x; me.z = r.z; me.heading = r.heading; me.speed = 0; me.tilt = 0; me.emote = null; mine = r; audio.pop(0.8);
      if (found.has(r.id)) return; found.add(r.id); ui.tip(found.size === rides.list.length ? `You found all ${found.size} rides.` : `Ride ${found.size} of ${rides.list.length} found. ${r.kind === 'board' ? 'Try a jump.' : 'Push the way you want to go.'}`, 4.5);
    },
    /** Leaves the ride right here, for whoever comes next. */
    stepOff() { if (!mine) return; const r = mine; r.rider = null; r.tilt = 0; me.ride = null; me.tilt = 0; parked = r; mine = null; me.x += Math.cos(me.heading) * 0.7; me.z -= Math.sin(me.heading) * 0.7; me.speed = Math.min(me.speed, 3); },
    lie(i: number) { const s = SPOTS[i]; ui.close(); me.rest = i; me.x = s.x; me.z = s.z; me.heading = Math.PI; me.speed = 0; me.emote = null; controls.maxPitch = 1.45; settle = clock; ui.tip('Lie back and look around. Get up whenever you like.', 5); },
    rise() { if (me.rest == null) return; me.rest = null; controls.maxPitch = 0.75; settle = clock; },
    kiosk(k: KioskSpec, option: string) {
      if (k.action === 'hat') me.hat = option as Hat;
      else if (k.action === 'cocoa') { me.held = option as Held; ui.tip('Mind the steam.'); }
      else if (k.action === 'glow') { me.held = `glow-${option}` as Held; ui.tip('Head to the dance floor and wave it.'); }
      else if (k.action === 'party') { me.held = option as Held; ui.tip(option === 'popper' ? 'Aim it somewhere good, then pop it.' : 'Your neighbours will love this.'); }
      else if (k.action === 'sparkler') { me.held = `sparkler-${option}` as Held; sparkleUntil = clock + 60; }
      else if (k.action === 'rocket') works.launch(option as 'peony', me.x * 0.6 + (Math.random() - 0.5) * 24, 52 + Math.random() * 18);
      else if (k.action === 'wish') { wishes.pin(option); ui.tip('Pinned. It comes down with the confetti at midnight.', 6); }
      audio.pop(1.2);
    },
    /** Lead a conga. Anyone strolling nearby tags on behind. */
    conga() { if (mode) return; if (me.rest != null) actions.rise(); actions.stepOff(); if (conga.has('me')) { leaveConga(); return; } conga.stop(people); me.emote = null; conga.start(me, clock); ui.tip('You’re leading. Walk anywhere and they’ll follow.', 5); },
    booth: {
      props: [{ id: 'none', label: 'None' }, { id: 'glasses', label: `${theme.mark} glasses` }, { id: 'frame', label: 'Gold frame' }, { id: 'cone', label: 'Party cone' }, { id: 'top', label: 'Top hat' }, { id: 'crown', label: 'Crown' }],
      poses: [{ id: 'none', label: 'Smile' }, { id: 'star', label: 'Star' }, { id: 'point', label: 'Point' }, { id: 'cool', label: 'Too cool' }, { id: 'cheer', label: 'Cheer' }, { id: 'wave', label: 'Wave' }],
      prop(id: string) { const hat = ['cone', 'top', 'crown'].includes(id); me.prop = id === 'glasses' || id === 'frame' ? id as Prop : null; me.hat = hat ? id as Hat : before.hat; if (id === 'glasses') me.hat = 'none'; audio.pop(1.1); },
      pose(id: string) { pose = id === 'none' ? null : id as Emote; me.emote = pose; me.emoteAt = clock; audio.pop(0.9); },
      shoot() { if (shootAt < clock + 9 && shootAt > clock) return; shootAt = clock + 3; (document.getElementById('shoot') as HTMLButtonElement).disabled = true; },
      done() { leaveMode(); },
    },
    interact() { if (mode) return; if (ui.busy) { ui.close(); return; } if (me.rest != null) actions.rise(); else if (me.ride) actions.stepOff(); else if (near === 'conga') { if (conga.has('me')) leaveConga(); else { conga.join('me'); me.emote = null; ui.tip('You’re in. Walk off whenever you like.', 4); } } else if (near === 'dance') startDance(); else if (near === 'booth') startBooth(); else if (near === 'toast') { me.held = 'fizz'; actions.use(); } else if (near === 'sky') { const i = freeSpot(); if (i >= 0) actions.lie(i); } else if (near === 'photo') actions.photo(); else if (near === 'sound') ui.sound(); else if (near && 'kind' in near) actions.hop(near); else if (near) ui.kiosk(near); },
    sound(s: Sound) { audio.setMuted(s.muted); audio.setVolume(s.all); audio.setMusic(s.music); audio.setPark(s.park); try { localStorage.setItem(SOUND, JSON.stringify(s)); } catch { /* private mode */ } },
    photo() { if (mode) return; render(); ui.photo(canvas.toDataURL('image/jpeg', 0.9)); },
  };
  const level = loadSound(); audio.setMuted(level.muted); audio.setVolume(level.all); audio.setMusic(level.music); audio.setPark(level.park);
  const ui = new UI(session, actions, songs, level); songs.onNeedTap = () => ui.tip('Tap anywhere to start the music.', 8);
  // Things that take over the controls for a while: the dance challenge and the photo booth.
  let game: Challenge | null = null, called = 0, shootAt = -9, pose: Emote | null = null, nextConga = 30; const before = { hat: 'none' as Hat, yaw: 0 };
  const press = (m: Move) => { if (!game) return; lanes.hit(m, clock); const g = game.press(m, clock); me.emote = m; me.emoteAt = clock; if (g === 'perfect') audio.pop(1.5); else if (g === 'good') audio.pop(1.1); };
  const lanes = new ChallengeView(press, () => leaveMode());
  addEventListener('keydown', e => { if (!game || e.repeat) return; const m = ({ arrowleft: 'left', a: 'left', arrowdown: 'down', s: 'down', arrowup: 'up', w: 'up', arrowright: 'right', d: 'right' } as Record<string, Move>)[e.key.toLowerCase()]; if (m) { e.preventDefault(); press(m); } });
  function enterMode(m: 'dance' | 'booth', x: number, z: number, heading: number) { if (conga.has('me')) leaveConga(); actions.stepOff(); mode = m; me.x = x; me.z = z; me.heading = heading; me.speed = 0; me.emote = null; before.yaw = controls.yaw; }
  function startDance() { if (session.clock > -60 && session.clock < 6 || drop.busy(clock)) { ui.tip('The floor is busy. Try again in a moment.'); return; } const bpm = audio.tempo, step = 60 / bpm * (bpm > 150 ? 2 : 1), b = audio.beat, first = clock + (Math.ceil(b) - b) * 60 / bpm + step * Math.ceil(3 / step); enterMode('dance', SPOT.x, SPOT.z, -Math.PI / 2); game = new Challenge(first, step); called = 0; ui.stage(lanes.el); }
  function startBooth() { enterMode('booth', MARK.x, MARK.z, 0); before.hat = me.hat; pose = null; shootAt = -9; ui.boothPanel(); }
  function leaveMode() { if (!mode) return; if (mode === 'booth') { me.prop = null; me.hat = before.hat; controls.yaw = 0; } else controls.yaw = Math.PI / 2; mode = null; game = null; extras.call = null; me.emote = null; controls.pitch = homePitch(); ui.count(null); ui.stage(null); resize(); }
  function leaveConga() { const led = conga.leader === 'me'; conga.leave('me', people); me.conga = null; if (led) nextConga = clock + 60; }
  function playDance() {
    const g = game!; g.update(clock);
    // The DJ shows each move half a beat ahead, mirrored, so left on screen is left for you.
    while (called < g.calls.length && g.calls[called].at - clock < g.step * 0.5) { const m = g.calls[called++].move; extras.call = m === 'left' ? 'right' : m === 'right' ? 'left' : m; const dj = extras.list.find(e => e.job === 'dj')!.p; dj.emote = extras.call; dj.emoteAt = clock; }
    lanes.draw(g, clock);
    if (clock > g.end) { const { score, top, best } = g, was = session.state.champion; leaveMode(); session.dispatch({ type: 'score', id: 'me', name: me.name, score }); const now = session.state.champion, won = now !== was && !!now; if (won) audio.cheer(4); ui.result(score, top, best, won, now, startDance); }
  }
  function playBooth() {
    const left = shootAt - clock; if (me.emote !== pose || pose && EMOTE_LENGTH[pose] && clock - me.emoteAt > EMOTE_LENGTH[pose]! - 0.1) { me.emote = pose; me.emoteAt = clock; }
    if (left > 0) { ui.count(String(Math.ceil(left))); return; } if (shootAt < 0) return; shootAt = -9; ui.count(null); audio.shutter(); const url = portrait(); leaveMode(); ui.photo(url);
  }
  /** A clean 4 by 5 picture with a cream border, whatever shape the screen is. */
  function portrait() {
    const w = innerWidth, h = innerHeight, tall = w / h < 0.8, cw = tall ? w : h * 0.8, ch = tall ? w * 1.25 : h, k = canvas.width / w; camera.clearViewOffset(); camera.aspect = w / h; camera.fov = tall ? 2 * Math.atan(Math.tan(0.36) * h / ch) * 180 / Math.PI : 2 * 0.36 * 180 / Math.PI; camera.position.set(MARK.x, 1.55, MARK.z + 3.7); camera.lookAt(MARK.x, 1.32, MARK.z); camera.updateProjectionMatrix(); overhead.group.visible = false; render(); overhead.group.visible = true;
    const c = document.createElement('canvas'), W = 1080, H = 1350, pad = 54, foot = 170; c.width = W; c.height = H + foot - pad; const g = c.getContext('2d')!; g.fillStyle = '#fff3df'; g.fillRect(0, 0, c.width, c.height); const iw = W - pad * 2, ih = H - pad * 2, sw = Math.min(cw, ch * iw / ih); g.drawImage(canvas, (w - sw) / 2 * k, (h - ch) / 2 * k, sw * k, ch * k, pad, pad, iw, ih);
    g.fillStyle = '#4b1f0c'; g.textBaseline = 'middle'; g.font = '800 84px "Big Shoulders Variable", sans-serif'; g.fillText(theme.celebration, pad, H + foot / 2 - pad - 18, 760); g.textAlign = 'right'; g.fillStyle = '#e5533d'; g.fillText(theme.mark, W - pad, H + foot / 2 - pad - 18); return c.toDataURL('image/jpeg', 0.92);
  }
  let mine: Ride | null = null, parked: Ride | null = null, toastUntil = 0; const found = new Set<number>();
  let hypedUntil = 0, settle = -9, wished = false;
  function freeSpot() { const taken = new Set([...people.values()].map(p => p.rest)); let best = -1, d = 99; SPOTS.forEach((s, i) => { const q = Math.hypot(s.x - me.x, s.z - me.z); if (!taken.has(i) && q < d) { d = q; best = i; } }); return best; }
  deep.onStreak = () => { if (!wished) { wished = true; ui.tip('A shooting star. Make a wish.', 4); } };
  const homePitch = () => innerHeight > innerWidth ? 0.16 : 0.06;
  const controls = new Controls(canvas, () => ui.stick, { emote: actions.emote, react: actions.react, interact: actions.interact, drop: actions.drop, use: actions.use, escape: () => mode ? leaveMode() : ui.busy ? ui.close() : actions.rise() }, homePitch());

  // Host commands
  works.onBurst = (kind, size, x, d) => audio.burstSound(kind, size, x, d); works.onLaunch = x => audio.launchSound(x);
  let heard = { track: session.state.track, playing: session.state.playing };
  session.subscribe((c, s) => {
    if (c.type === 'power') { if (c.instant) show.uLit.value = 20; else if (c.on) { const b = audio.beat; show.uLit.value = Math.min(show.uLit.value, b - Math.ceil(b + 0.1)); } else show.uLit.value = Math.min(show.uLit.value, 6); }
    if (c.type === 'music' || c.type === 'songs') { if (s.track !== heard.track || s.playing !== heard.playing) { heard = { track: s.track, playing: s.playing }; if (joined) audio.set(s.track, s.playing); } }
    if (c.type === 'songs') saveSongs(s.list.songs);
    if (c.type === 'shell') works.launch(c.kind, c.kind === 'mark' ? 0 : undefined, c.kind === 'mark' ? 60 : undefined, undefined, c.kind === 'mark' ? ['#ffe0a0'] : undefined);
    if (c.type === 'finale') { works.finale(wheel.rimPoint); confetti.fire(new THREE.Vector3(me.x, 0, me.z), 14); wishes.release(new THREE.Vector3(me.x, 0, me.z), 9); homeUntil = clock + 5; partyUntil = clock + theme.finaleLength; audio.cheer(11); }
    if (c.type === 'cinematic' && joined && !calm && me.rest == null && !ui.typing) { ui.close(); ui.dim(dimmed = true); cinema.start(clock, c.seconds, me); }
    if (c.type === 'finale') { dance.drop(); jets.fire(2.2); neighbours = 6; nextPop = clock + 5; }
    if (c.type === 'drop') { if (session.clock > -25 && session.clock < 6) { if (joined) ui.tip('Not during the countdown.'); } else if (!drop.busy(clock)) { leaveMode(); audio.drop(drop.start(clock, audio.beat, audio.tempo)); if (joined) ui.say('Wait for it…', drop.at - clock); } }
    if (c.type === 'score') { const won = s.champion?.id === 'me'; if (won) me.hat = 'crown'; }
    if (c.type === 'toast') { toastUntil = clock + 40; if (s.extras) extras.toast(clock); if (joined) audio.clink(0.25, -30); }
    if (c.type === 'confetti') confetti.fire(new THREE.Vector3(me.x, 0, me.z));
    if (c.type === 'extras') for (const e of extras.list) if (!s.extras) { people.delete(e.p.id); crowd.anchors.delete(e.p.id); }
    if (c.type === 'rehearse' || c.type === 'moment' || c.type === 'endRehearsal') { lastClock = session.clock; works.clear(); dance.reset(); drop.cancel(); jets.stop(); audio.undrop(); extras.hype(0); conga.stop(people); extras.calm(); toastUntil = neighbours = 0; partyUntil = 0; wishes.clear(); ui.quiet(); cinema.release(clock, 0.7); wheel.face.show(null); if (!s.power) session.dispatch({ type: 'power', on: true, instant: true }); }
  });

  /** After midnight a few people in the crowd let off poppers and horns. */
  let neighbours = 0, nextPop = 0;
  function crowdPops() {
    if (!neighbours || clock < nextPop || !session.state.extras) return; neighbours--; nextPop = clock + 0.6 + Math.random() * 1.6; const some = extras.list.filter(e => e.job === 'dance' || e.job === 'watch'), { p } = some[Math.floor(Math.random() * some.length)];
    poppers.fire(p.x, 1.6, p.z, p.heading); const s = Math.max(0, 1 - Math.hypot(p.x - me.x, p.z - me.z) / 45); if (s > 0.05) { audio.bang(0.4 * s, (p.x - me.x) * 2); if (neighbours % 2) audio.horn(0.3 * s, (p.x - me.x) * 2); }
  }

  // The night's timeline
  let lastClock = session.clock, lastTick = 99, nextAuto = 3, partyUntil = 0;
  function director() {
    const t = session.clock, label = session.state.rehearsalAt ? 'Rehearsal' : theme.moments.find(m => m.id === session.state.moment)!.label;
    // After a long sleep (a locked phone), skip cues that are already history.
    if (t - lastClock < 5) for (const cue of theme.cues) if (lastClock < cue.at && t >= cue.at) session.dispatch(cue.run);
    // Never leave anyone in the dark because their phone slept through the switch.
    if (!session.state.power && (t < -12 || t > 4)) session.dispatch({ type: 'power', on: true, instant: true });
    if (session.state.list.held && (t < -12 || t > theme.finaleLength)) session.dispatch({ type: 'songs', do: 'release' });
    if (t > -13 && t < 0) { leaveMode(); if (conga.members.length) conga.stop(people); }
    if (t >= -10 && t < 0) wheel.face.show(String(Math.ceil(-t)), 1 - (-t % 1 || 1)); else wheel.face.show(null);
    // The wheel carries the countdown. Anyone who can't see it gets the number on screen instead.
    if (mode !== 'booth') ui.count(joined && t >= -10 && t < 0 && away ? String(Math.ceil(-t)) : null);
    if (t < 0) {
      const left = Math.ceil(-t), text = clockText(-t), small = session.state.rehearsalAt ? 'Rehearsing midnight' : `until midnight in ${label}`; if (joined) ui.setClock(text, small); screen.draw(session.state.rehearsalAt ? 'Rehearsal' : `Midnight in ${label}`, text, '#08303c', '#fff3df');
      if (left <= 10 && left !== lastTick) { audio.tick(left <= 3); } lastTick = left;
    } else {
      if (lastClock < 0 && t < 5 && joined) ui.shout(theme.celebration, true, 6.5); if (joined) ui.setClock(theme.mark, session.state.rehearsalAt ? 'Rehearsal' : `It’s midnight in ${label}`.replace('It’s midnight', t > theme.finaleLength ? 'The new year is here' : 'It’s midnight'));
      screen.draw(theme.celebration, theme.mark, '#ffc56b', '#3a1205'); if (t > theme.finaleLength + 10) { if (session.state.rehearsalAt) session.dispatch({ type: 'endRehearsal' }); else { const next = theme.moments.find(m => Date.parse(m.at) > Date.now()); if (next && t > 600) session.dispatch({ type: 'moment', id: next.id }); } }
    }
    lastClock = session.clock;
  }

  // Camera
  const cinema = new Cinematic(); let baseFov = 54, dimmed = false, zoom = 0, away = false, lead = false; const spot = new THREE.Vector3();
  const view = new THREE.Vector3(3, 1.6, 18), want = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3();
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = baseFov = w / h < 0.75 ? 68 : w / h < 1.2 ? 62 : 54; if (joined || w >= 760) camera.clearViewOffset(); else camera.setViewOffset(w, h, 0, Math.round(h * 0.25), w, h); camera.updateProjectionMatrix(); controls.homePitch = homePitch(); }
  addEventListener('resize', resize); resize();
  canvas.addEventListener('pointerdown', () => cinema.release(clock, 0.8));
  /** Whether the giant wheel, and so the countdown on it, is out of view. */
  function findWheel() { camera.updateMatrixWorld(); spot.copy(WHEEL).project(camera); const edge = away ? 0.78 : 0.95; away = spot.z > 1 || Math.abs(spot.x) > edge || Math.abs(spot.y) > edge; }
  function moveCamera(dt: number) {
    if (!joined) { const wide = innerWidth >= 760, a = calm ? 0 : Math.sin(clock * 0.16) * 0.1; camera.position.set(me.x + Math.sin(a) * 5 + (wide ? -0.6 : 0), 1.55, me.z + Math.cos(a) * (wide ? 5.2 : 5.6)); camera.lookAt(me.x + (wide ? -0.6 : 0), wide ? 2.2 : 2.35, me.z - 1); return; }
    if (mode) {
      const w = innerWidth, h = innerHeight, tall = w / h < 0.8, low = h < 520; camera.clearViewOffset(); camera.aspect = w / h;
      if (mode === 'booth') { camera.fov = tall ? 58 : low ? 44 : 50; camera.setViewOffset(w, h, low ? w * 0.24 : 0, low ? 0 : Math.round(h * (tall ? 0.15 : 0.17)), w, h); want.set(MARK.x, 1.55, MARK.z + 3.7); view.lerp(want, 1 - Math.exp(-dt * 5)); camera.position.copy(view); camera.lookAt(MARK.x, 1.3, MARK.z); }
      else { camera.fov = tall ? 56 : 44; camera.setViewOffset(w, h, low ? w * 0.22 : 0, low ? 0 : Math.round(h * (tall ? 0.19 : 0.16)), w, h); want.set(SPOT.x + 4.6, 2.5, SPOT.z + 0.9); view.lerp(want, 1 - Math.exp(-dt * 4)); camera.position.copy(view); camera.lookAt(SPOT.x - 8, 1.7, SPOT.z - 0.6); }
      camera.updateProjectionMatrix(); return;
    }
    if (me.rest != null) {
      // Flat on your back: eyes at the pillow, and the view drifts up until you steer it yourself.
      const t = session.clock, show = t > -1 && t < theme.finaleLength || clock < partyUntil, own = controls.lastLook > settle && clock - controls.lastLook < (show ? 14 : 1e9);
      if (!own) { const k = Math.min(1, dt * 1.3); controls.yaw += angle((show ? 0.28 : 0) - controls.yaw) * k; controls.pitch += ((show ? 0.62 : 0.98) - controls.pitch) * k; }
      const cp = Math.cos(controls.pitch); dir.set(-Math.sin(controls.yaw) * cp, Math.sin(controls.pitch), -Math.cos(controls.yaw) * cp); want.set(me.x, 0.85, me.z + 0.55); view.lerp(want, 1 - Math.exp(-dt * 2.4)); zoom *= Math.exp(-dt * 3);
      camera.position.copy(view); camera.lookAt(view.x + dir.x * 40, view.y + dir.y * 40, view.z + dir.z * 40); cinema.apply(camera, clock, controls.yaw, controls.pitch, baseFov - zoom * 16); lead = false; findWheel(); if (dimmed && !cinema.flying) ui.dim(dimmed = false); return;
    }
    if (controls.pitch > 0.75) controls.pitch += (homePitch() - controls.pitch) * Math.min(1, dt * 3.5);
    if (clock < homeUntil && clock - 1 > homeUntil - 5) controls.pitch += (homePitch() + 0.12 - controls.pitch) * Math.min(1, dt * 1.2);
    // Lights out: turn towards the wheel and close in, unless they are steering for themselves.
    const t = session.clock, count = !calm && t > -10.2 && t < 0, own = clock - controls.lastLook < 12 && clock - controls.lastLook < t + 11;
    // Someone facing the other way is left alone: they get the big numbers instead.
    if (!count) lead = Math.abs(angle(controls.yaw - Math.atan2(camera.position.x - WHEEL.x, camera.position.z - WHEEL.z))) < 1.1;
    const turn = count && lead && !own && !ui.busy; if (turn) { const k = Math.min(1, dt * 2.2), aim = Math.atan2(camera.position.x - WHEEL.x, camera.position.z - WHEEL.z), up = Math.atan2(WHEEL.y - camera.position.y, camera.position.distanceTo(WHEEL)); controls.yaw += angle(aim - controls.yaw) * k; controls.pitch += (up - controls.pitch) * k; }
    zoom += ((turn ? 1 : 0) - zoom) * Math.min(1, dt * (count ? 0.9 : 2.5));
    const d = 7.4 * controls.zoom, cp = Math.cos(controls.pitch); dir.set(-Math.sin(controls.yaw) * cp, Math.sin(controls.pitch), -Math.cos(controls.yaw) * cp);
    eye.set(me.x, 2.75 + 0.35 * controls.zoom, me.z); let back = d; // step in front of anything that would block the view
    for (const o of park.solids) { if (o.r < 0.5 && me.ride && me.speed > 2) continue; /* posts whip past too quickly to dodge */ const ox = me.x - o.x, oz = me.z - o.z, along = (ox * dir.x + oz * dir.z) / cp, off = Math.abs(ox * dir.z - oz * dir.x) / cp; if (along > 1 && along < d + o.r && off < Math.min(o.r, 1.6) + 0.35) back = Math.min(back, Math.max(2.4, along - o.r - 0.3)); }
    want.copy(eye).addScaledVector(dir, -back); want.y = Math.max(0.7, Math.min(want.y + 0.35, 11)) + zoom * 2.6 - Math.max(0, 1 - back / d) * 1.1;
    view.lerp(want, 1 - Math.exp(-dt * 11)); camera.position.copy(view); camera.lookAt(view.x + dir.x * 40, view.y + dir.y * 40, view.z + dir.z * 40);
    if (cinema.aloft(clock)) { controls.yaw = 0.2; controls.pitch = homePitch() + 0.08; } // come back facing the show
    if (cinema.flying && Math.hypot(controls.x, controls.y) > 0.08) cinema.release(clock, 0.8);
    cinema.apply(camera, clock, controls.yaw, controls.pitch, baseFov - zoom * (camera.aspect < 0.75 ? 24 : 16));
    findWheel();
    if (dimmed && !cinema.flying) ui.dim(dimmed = false);
  }

  /** Rides steer rather than strafe: they swing round towards where you push, build up speed, and roll on when you let go. */
  function ride(dt: number, x: number, y: number, push: number) {
    const spec = RIDES[me.ride!], s = Math.sin(controls.yaw), c = Math.cos(controls.yaw), on = push > 0.08 && !(ui.busy && phone); let steer = 0;
    if (on) { const off = angle(Math.atan2(x * c - y * s, -x * s - y * c) - me.heading), most = spec.turn - me.speed * 0.09; steer = Math.max(-most, Math.min(most, off * 4)); me.speed += (push * spec.top * Math.max(0.22, Math.cos(off)) - me.speed) * Math.min(1, dt * spec.push); if (ui.busy) ui.close(); } else me.speed *= Math.exp(-dt * spec.roll);
    if (me.speed < 0.08) me.speed = 0; me.heading = angle(me.heading + steer * dt); me.tilt = (me.tilt ?? 0) + (-steer * me.speed * 0.0095 - (me.tilt ?? 0)) * Math.min(1, dt * 7); me.x += Math.sin(me.heading) * me.speed * dt; me.z += Math.cos(me.heading) * me.speed * dt;
    for (const p of people.values()) if (p !== me && p.rest == null && !p.floor) { const dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz); if (d < 0.85 && d > 0.001) { me.x = p.x + dx / d * 0.85; me.z = p.z + dz / d * 0.85; me.speed *= Math.exp(-dt * 7); } }
    // The view swings in behind, unless they are looking around or the countdown has it.
    if (me.speed > 1.5 && clock - controls.lastLook > 1.6 && !(session.clock > -11 && session.clock < 0) && !cinema.flying) { const a = angle(me.heading + Math.PI - controls.yaw); if (Math.abs(a) < 2.2) controls.yaw += a * Math.min(1, dt * 0.16 * me.speed); }
  }
  function walk(dt: number) {
    controls.read(dt); const { x, y } = controls, push = Math.hypot(x, y);
    if (mode) { me.speed = 0; near = null; ui.setNear(null); if (mode === 'dance') { const len = me.emote && EMOTE_LENGTH[me.emote]; if (len && clock - me.emoteAt > len) me.emote = null; playDance(); } else playBooth(); return; }
    ui.setHeld(me.held);
    // In someone else's conga the line does the walking, until you push off on your own.
    if (conga.has('me') && conga.leader !== 'me') { if (push > 0.4) leaveConga(); else { near = 'conga'; ui.setNear('Leave the conga'); if (clock - controls.lastLook > 1.6) controls.yaw += angle(me.heading + Math.PI - controls.yaw) * Math.min(1, dt * 1.3); return; } }
    if (me.rest != null) { if (push > 0.3) actions.rise(); else { near = null; ui.setNear('Get up'); return; } }
    if (me.ride) ride(dt, x, y, push); else if (push > 0.08 && !(ui.busy && phone)) {
      const s = Math.sin(controls.yaw), c = Math.cos(controls.yaw), wx = x * c - y * s, wz = -x * s - y * c, speed = push * (conga.leader === 'me' ? 3.2 : 7.2);
      me.heading += angle(Math.atan2(wx, wz) - me.heading) * Math.min(1, dt * 12); me.speed += (speed - me.speed) * Math.min(1, dt * 9); if (me.emote && me.emote !== 'jump') me.emote = null;
      me.x += wx / push * me.speed * dt; me.z += wz / push * me.speed * dt; if (ui.busy) ui.close();
    } else me.speed *= Math.exp(-dt * 14);
    for (const o of park.solids) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz), r = o.r + (me.ride ? 0.5 : 0.32); if (d < r && d > 0.001) { if (me.ride) me.speed *= Math.exp(-dt * 9 * Math.max(0, -(dx * Math.sin(me.heading) + dz * Math.cos(me.heading)) / d)); me.x = o.x + dx / d * r; me.z = o.z + dz / d * r; } }
    if (me.ride && (Math.abs(me.x) > BOUNDS.x || me.z < BOUNDS.zMin || me.z > BOUNDS.zMax)) me.speed *= Math.exp(-dt * 4);
    me.x = Math.max(-BOUNDS.x, Math.min(BOUNDS.x, me.x)); me.z = Math.max(BOUNDS.zMin, Math.min(BOUNDS.zMax, me.z));
    const len = me.emote && EMOTE_LENGTH[me.emote]; if (len && clock - me.emoteAt > len) me.emote = null;
    if (me.ride) { near = null; ui.setNear('Step off'); return; }
    if (conga.leader === 'me') { near = 'conga'; ui.setNear('End the conga'); return; }
    near = null; let best = 4.6; for (const k of theme.kiosks) { const d = Math.hypot(k.x - me.x, k.z - me.z); if (d < best) { best = d; near = k; } } if (!near && Math.abs(me.x - SIGN.x) < 6.5 && Math.abs(me.z - SIGN.z) < 2.6) near = 'photo';
    if (!near && Math.hypot(me.x - STAGE.x + 5.6, me.z - STAGE.z) < 3.6) near = 'sound';
    if (!near && Math.hypot(me.x - LAWN.x, me.z - LAWN.z) < LAWN.r && freeSpot() >= 0) near = 'sky';
    if (Math.hypot(me.x - SPOT.x, me.z - SPOT.z) < 1.5) near = 'dance'; if (Math.hypot(me.x - MARK.x, me.z - MARK.z - 0.6) < 2.3) near = 'booth';
    // A ride within arm's reach wins, except the one you just parked in front of something.
    if (parked && Math.hypot(parked.x - me.x, parked.z - me.z) > 2.2) parked = null; const r = rides.near(me.x, me.z, 2); if (r && !(near && r === parked)) near = r;
    if (!near && clock < toastUntil && me.held !== 'fizz') near = 'toast';
    if (conga.members.length > 1 && conga.reach(me.x, me.z, people) < 2.3) near = 'conga';
    ui.setNear(near === 'conga' ? 'Join the conga' : near === 'dance' ? 'Start the dance challenge' : near === 'booth' ? 'Step into the photo booth' : near === 'toast' ? 'Take a glass for the toast' : near && typeof near === 'object' && 'kind' in near ? `Ride the ${RIDES[near.kind].name}` : near === 'sky' ? 'Lie down and watch the sky' : near === 'photo' ? 'Take a photo' : near === 'sound' ? 'Music volume' : near ? `Visit ${near.name}` : null);
  }

  const palette = theme.palettes.map(p => p.colors.map(c => new THREE.Color(c)));
  const flash = new THREE.Color(0, 0, 0); // eased, so a burst glows across the park and never strobes
  function lights(dt: number) {
    const s = session.state, p = palette[theme.palettes.findIndex(q => q.id === s.palette)], k = Math.min(1, dt * 3); [show.uA, show.uB, show.uC].forEach((u, i) => u.value.lerp(p[i], k)); show.uMode.value = MODES[s.lightMode]; 
    if (s.power) { if (show.uLit.value < 20) show.uLit.value = show.uLit.value > 12 ? 20 : show.uLit.value + dt * audio.tempo / 60; } else show.uLit.value = Math.max(-1, show.uLit.value - dt * 7);
    if (drop.lands(clock)) { jets.fire(2.6); extras.hype(clock + 8); const close = Math.max(0.25, 1 - Math.hypot(me.x - FLOOR.x, me.z - FLOOR.z) / 60); audio.land(close); audio.cheer(5); if (joined && !mode && !me.ride && me.rest == null && me.speed < 0.5 && !me.conga && close > 0.55) { me.emote = 'bounce'; me.emoteAt = clock; hypedUntil = clock + 8; } }
    if (hypedUntil && clock > hypedUntil) { hypedUntil = 0; if (me.emote === 'bounce') me.emote = null; }
    const held = drop.build(clock), free = drop.release(clock); crowd.thrill = free;
    show.uCity.value = Math.max(0, Math.min(1, show.uLit.value / 5)); show.uPark.value += ((show.uLit.value > 3 ? 1 - 0.55 * Math.min(1, held * 1.6) : 0.32) - show.uPark.value) * Math.min(1, dt * 3);
    const dusk = 0.42 + 0.58 * show.uPark.value; sky.intensity = 1.6 * dusk; soft.intensity = 1.15 * dusk; cityGlow.intensity = 0.15 + 1.25 * show.uCity.value; flash.lerp(works.flash, Math.min(1, dt * 7));  show.uTime.value += dt; show.uBeat.value = calm ? audio.beat * 0.25 : audio.beat; show.uFlash.value.copy(flash);
    uLevel.value += (((s.playing ? 1 : s.list.playing ? 0.3 + 0.7 * songs.level(dt) : 0.08)) * (held ? 0.35 : 1) + free * 0.7 - uLevel.value) * (free > 0.9 ? Math.min(1, dt * 12) : k); const f = Math.max(flash.r, flash.g, flash.b); burst.intensity = f * 1.7; if (f > 0.01) burst.color.copy(flash).multiplyScalar(1 / f);
  }

  const tint = new THREE.Color();
  function sparkler() {
    const on = me.held.startsWith('sparkler'); if (on && clock > sparkleUntil) me.held = 'none'; const hand = crowd.anchors.get('me')?.hand; sparkGlow.visible = on && !!hand; spark.intensity = 0; if (!on || !hand) return;
    tint.set(me.held === 'sparkler-rose' ? '#ff8fb4' : '#ffd27a'); const fl = 0.8 + Math.random() * 0.4; spark.position.copy(hand); spark.color.copy(tint); spark.intensity = 9 * fl; sparkGlow.position.copy(hand); sparkGlow.material.color.copy(tint); sparkGlow.scale.setScalar(1 * fl);
    for (let i = 0; i < 4; i++) works.spark(hand.x, hand.y, hand.z, (Math.random() - 0.5) * 5, (Math.random() - 0.3) * 5, (Math.random() - 0.5) * 5, tint, { life: 0.45, drag: 4, g: 5, size: 0.05, twinkle: 0.6 });
  }

  /** Chatter follows how many people are about, builds towards midnight, and the river is louder by the rail. */
  function parkSounds(dt: number) {
    const t = session.clock, rise = t > -30 && t < 0 ? 1 + (t + 30) / 50 : clock < partyUntil ? 1.7 : 1;
    audio.park?.mix(session.state.extras ? rise : 0, Math.max(0, Math.min(1, 1 - (me.z - BOUNDS.zMin) / 26))); audio.roll(me.ride ? me.speed / 13 : 0, me.ride !== 'board'); audio.park?.walk(dt, me.ride ? { x: me.x, z: me.z, speed: 0 } : me, controls.yaw, people.values());
  }
  /** The music comes from the stage. At midnight every speaker in the park joins in, so the song reaches everyone. */
  let everywhere = 0;
  function stageSound(dt: number) {
    const dx = STAGE.x + 3 - me.x, dz = STAGE.z - me.z, d = Math.hypot(dx, dz), near = 1 - Math.max(0, Math.min(1, (d - 8) / 48)); everywhere += ((clock < partyUntil ? 1 : drop.busy(clock) ? 0.6 : 0) - everywhere) * Math.min(1, dt * 0.9);
    audio.hearStage(near + (Math.max(near, 0.85) - near) * everywhere, (dx * Math.cos(controls.yaw) - dz * Math.sin(controls.yaw)) / Math.max(d, 10) * (1 - everywhere));
  }
  function render() { renderer.render(scene, camera); }
  let slow = 0, frames = 0;
  function tick(dt: number) {
    clock += dt; controls.now = clock; if (joined) { walk(dt); parkSounds(dt); stageSound(dt); } director(); lights(dt);
    const party = clock < partyUntil; if (session.state.extras) { extras.update(dt, clock, -session.clock, party, me, id => conga.has(id), (id, e) => overhead.react(id, e, clock, false)); if (!people.has('extra-0')) for (const e of extras.list) people.set(e.p.id, e.p); }
    if (!conga.members.length && session.state.extras && clock > nextConga && (session.clock < -80 || session.clock > 30) && !drop.busy(clock)) { nextConga = clock + 130; const from = extras.walkers.filter(p => Math.hypot(p.x - me.x, p.z - me.z) < 60); if (from.length) conga.start(from[Math.floor(Math.random() * from.length)], clock, 75); }
    conga.update(dt, clock, people, me, session.state.extras ? extras.walkers : [], conga.leader === 'me' ? 9 : 6);
    if (session.state.autoShow && !party && session.clock < -18 && clock > nextAuto) { nextAuto = clock + 4 + Math.random() * 6; works.launch((['peony', 'willow', 'ring', 'crackle', 'peony'] as const)[Math.floor(Math.random() * 5)], undefined, undefined, undefined, undefined, 0.85); }
    crowd.update(people.values(), clock, audio.beat, dt); rides.update(people, clock); dance.update(dt, clock, audio.beat, people.values(), drop.build(clock) ** 0.6 * (drop.build(clock) ? 1 : 0)); jets.update(dt, show.uB.value, canvas.height); crowdPops(); poppers.update(dt); sparkler(); if (joined) for (const p of people.values()) if (p !== me && p.held.startsWith('sparkler') && Math.hypot(p.x - me.x, p.z - me.z) < 26) { const h = crowd.anchors.get(p.id)?.hand; tint.set(p.held === 'sparkler-rose' ? '#ff8fb4' : '#ffd27a'); if (h) for (let i = 0; i < 2; i++) works.spark(h.x, h.y, h.z, (Math.random() - 0.5) * 4.5, (Math.random() - 0.3) * 4.5, (Math.random() - 0.5) * 4.5, tint, { life: 0.4, drag: 4, g: 5, size: 0.05, twinkle: 0.6 }); }
    works.update(dt); river.update(clock, flash); city.update(dt, clock, audio.beat, party || session.state.lightMode !== 'calm'); park.update(); screen.update(); wheel.update(clock, dt); boats.update(clock); deep.update(dt, clock, me.rest != null, controls.yaw); wishes.update(dt, clock); confetti.update(dt, clock, camera.position); if (me.rest != null) crowd.anchors.get('me')?.head.copy(view).addScaledVector(dir, 5); overhead.update(clock, crowd.anchors, people, joined, camera.position); moveCamera(dt);
  }
  let last = performance.now();
  function loop(now: number) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; tick(Math.min(raw, 0.1)); render();
    // Trade sharpness for smoothness on slower devices.
    if (raw < 0.5 && ++frames > 60) { slow += raw > 0.026 ? 1 : -0.5; slow = Math.max(0, slow); if (slow > 50 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); renderer.setPixelRatio(ratio); resize(); slow = 0; } }
  }
  ui.door(look, saved.name); tick(0.016); render(); document.getElementById('loading')?.remove();
  if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { park: { songs, session, me, people, controls, works, tick, render, audio, renderer, camera, crowd, rides, dance, scene, conga, drop, extras, resize, get game() { return game; }, get mode() { return mode; }, cinema } });
  if (location.hash === '#test') return; // the test drives time itself
  requestAnimationFrame(t => { last = t; loop(t); });
}
function load(): { name: string; look?: Look } { try { return { name: '', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { name: '' }; } }
const SOUND = 'park-sound';
function loadSound(): Sound { const s: Sound = { muted: false, all: 0.8, music: 0.8, park: 0.6 }; try { const v = JSON.parse(localStorage.getItem(SOUND) ?? '{}'); for (const k of ['all', 'music', 'park'] as const) if (typeof v[k] === 'number') s[k] = Math.max(0, Math.min(1, v[k])); s.muted = v.muted === true; } catch { /* private mode */ } return s; }
const SONGS = 'park-playlist';
/** The list from last time, less any song whose file the browser has since cleared away. */
async function loadSongs(store: SongStore): Promise<Song[]> { try { const v = JSON.parse(localStorage.getItem(SONGS) ?? '[]') as Song[]; if (!Array.isArray(v) || !v.length) return []; const have = await store.keys(); return v.filter(s => typeof s?.title === 'string' && (!have || have.has(s.key))); } catch { return []; } }
function saveSongs(songs: Song[]) { try { localStorage.setItem(SONGS, JSON.stringify(songs)); } catch { /* private mode */ } }
function save(v: { name: string; look: Look }) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } }

start().catch(e => { console.error(e); const l = document.getElementById('loading'); if (l) l.textContent = 'This browser can’t draw the park. Try an up-to-date Safari or Chrome.'; });
