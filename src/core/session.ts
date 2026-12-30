import type { EventTheme } from '../events/types';
import { emptyPlaylist, reducePlaylist, type Playlist, type Song, type SongCommand } from './playlist';

/**
 * The shared state of a hosted program, and the only way to change it.
 *
 * Every host control sends a HostCommand through a Transport. Today the transport
 * is a loopback, so the command comes straight back. For live events, swap in a
 * transport that sends commands to a server and receives everyone's from it.
 * Nothing else in the app needs to know which one is in use.
 */
export type LightMode = 'calm' | 'pulse' | 'wave' | 'party';
export type ShellKind = 'peony' | 'willow' | 'ring' | 'heart' | 'crackle' | 'mark';

export type HostCommand =
  | SongCommand
  | { type: 'music'; track?: string; playing?: boolean }
  | { type: 'lights'; mode?: LightMode; palette?: string }
  /** Switch the whole city off, or bring it back block by block on the beat. */
  | { type: 'power'; on: boolean; instant?: boolean }
  | { type: 'shell'; kind: ShellKind }
  | { type: 'finale' }
  /** Lift everyone's camera over the park for a few seconds, then hand it back. */
  | { type: 'cinematic'; seconds: number }
  | { type: 'autoShow'; on: boolean }
  | { type: 'moment'; id: string }
  | { type: 'rehearse'; seconds: number }
  | { type: 'endRehearsal' }
  | { type: 'confetti' }
  /** Hold everything back for a few beats, then let it go. */
  | { type: 'drop' }
  /** Someone finished the dance challenge. The best score wears the crown. */
  | { type: 'score'; id: string; name: string; score: number }
  /** Everyone raises a glass together. */
  | { type: 'toast'; text: string }
  | { type: 'announce'; text: string }
  | { type: 'extras'; on: boolean };

export interface SessionState {
  track: string;
  playing: boolean;
  /** Which of the two music sources is in charge: the park's own tracks, or the host's playlist. */
  source: 'park' | 'songs';
  list: Playlist;
  lightMode: LightMode;
  palette: string;
  power: boolean;
  autoShow: boolean;
  moment: string;
  /** Epoch ms of a practice countdown, or null when the real one is in charge. */
  rehearsalAt: number | null;
  extras: boolean;
  champion: { id: string; name: string; score: number } | null;
}

export interface Transport {
  send(command: HostCommand): void;
  onCommand(handler: (command: HostCommand, at: number) => void): void;
}

export class LoopbackTransport implements Transport {
  private handler: (command: HostCommand, at: number) => void = () => {};
  send(command: HostCommand) { this.handler(command, Date.now()); }
  onCommand(handler: (command: HostCommand, at: number) => void) { this.handler = handler; }
}

type Listener = (command: HostCommand, state: SessionState) => void;

export class Session {
  state: SessionState;
  private listeners = new Set<Listener>();

  constructor(readonly event: EventTheme, private transport: Transport, songs: Song[] = []) {
    this.state = {
      track: event.setList[0], playing: true, source: 'park', list: emptyPlaylist(songs), lightMode: 'calm', palette: event.palettes[0].id,
      power: true, autoShow: false, moment: firstOpenMoment(event), rehearsalAt: null, extras: true, champion: null,
    };
    transport.onCommand((command, at) => {
      this.state = reduce(this.state, command, at);
      for (const l of this.listeners) l(command, this.state);
    });
  }
  dispatch(command: HostCommand) { this.transport.send(command); }
  subscribe(l: Listener) { this.listeners.add(l); return () => this.listeners.delete(l); }

  /** Epoch ms of the countdown now showing. */
  get target() {
    return this.state.rehearsalAt ?? Date.parse(this.event.moments.find(m => m.id === this.state.moment)!.at);
  }
  /** Seconds since zero. Negative while counting down. */
  get clock() { return (Date.now() - this.target) / 1000; }
}

function firstOpenMoment(event: EventTheme) {
  const over = (at: string) => Date.now() > Date.parse(at) + event.finaleLength * 1000;
  const preferred = event.moments.find(m => m.id === event.defaultMoment)!;
  if (!over(preferred.at)) return preferred.id;
  return (event.moments.find(m => !over(m.at)) ?? preferred).id;
}

function reduce(s: SessionState, c: HostCommand, at: number): SessionState {
  switch (c.type) {
    case 'music': return { ...s, track: c.track ?? s.track, playing: c.playing ?? s.playing, ...(c.playing ? { source: 'park' as const, list: s.list.held ? s.list : { ...s.list, playing: false } } : {}) };
    case 'songs': {
      const list = reducePlaylist(s.list, c, at);
      if (c.do === 'release' && !s.list.held) return c.track ? { ...s, track: c.track, playing: true, source: 'park', list } : s;
      if (list.playing) return { ...s, list, source: 'songs', playing: false };
      // Nothing left to play: hand the music back to the park.
      return s.source === 'songs' && !list.current ? { ...s, list, source: 'park', playing: true } : { ...s, list };
    }
    case 'lights': return { ...s, lightMode: c.mode ?? s.lightMode, palette: c.palette ?? s.palette };
    case 'power': return { ...s, power: c.on };
    case 'autoShow': return { ...s, autoShow: c.on };
    case 'moment': return { ...s, moment: c.id, rehearsalAt: null };
    case 'rehearse': return { ...s, rehearsalAt: at + c.seconds * 1000 };
    case 'endRehearsal': return { ...s, rehearsalAt: null };
    case 'score': return c.score > (s.champion?.score ?? 0) ? { ...s, champion: { id: c.id, name: c.name, score: c.score } } : s;
    case 'extras': return { ...s, extras: c.on };
    default: return s;
  }
}
