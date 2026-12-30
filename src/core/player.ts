/**
 * One person in the park, as plain data. This is what will travel over the wire
 * when several people join; drawing it is the job of people/crowd.ts.
 */
export type HairStyle = 'short' | 'long' | 'curly' | 'bun';
export type Hat = 'none' | 'cone' | 'top' | 'crown';
export type Emote = 'wave' | 'cheer' | 'step' | 'bhangra' | 'disco' | 'spin' | 'jump' | 'thumka' | 'naagin' | 'kuthu' | 'kaikotti' | 'hook' | 'floss' | 'toast' | 'blow' | 'bounce' | 'left' | 'right' | 'up' | 'down' | 'star' | 'point' | 'cool';
/** Things to hold up in the photo booth. */
export type Prop = 'glasses' | 'frame';
export type Held = 'none' | 'chai' | 'cocoa' | 'sparkler-gold' | 'sparkler-rose' | 'glow-aqua' | 'glow-pink' | 'glow-lime' | 'popper' | 'horn' | 'fizz';
export type RideKind = 'board' | 'scooter';

export interface Look { skin: string; coat: string; hair: HairStyle; hairColor: string; scarf: string }

export interface PlayerState {
  id: string;
  /** Empty for park extras, who are scenery and never carry a name. */
  name: string;
  look: Look;
  hat: Hat;
  held: Held;
  x: number;
  z: number;
  /** Height of whatever they are standing on. Left out on the ground. */
  floor?: number;
  /** Radians. 0 faces away from the river, PI faces the city. */
  heading: number;
  /** Ground speed, units per second. Drives the walk cycle. */
  speed: number;
  /** Index of the blanket spot they are lying on, if they are lying down. */
  rest?: number | null;
  /** What they are riding, if anything, and how far they are leaning into the turn. */
  ride?: RideKind | null;
  tilt?: number;
  /** Their place in a conga line, if they are in one. */
  conga?: 'lead' | 'follow' | null;
  prop?: Prop | null;
  emote: Emote | null;
  emoteAt: number;
}

export const SKINS = ['#f6d3b5', '#e2ac82', '#c2855a', '#93603d', '#5f3b26'];
export const COATS = ['#e5533d', '#f0a732', '#1f9d8f', '#3d6fc4', '#d8568a', '#f3e6d0'];
export const HAIRS: { id: HairStyle; label: string }[] = [
  { id: 'short', label: 'Short' }, { id: 'long', label: 'Long' }, { id: 'curly', label: 'Curly' }, { id: 'bun', label: 'Bun' },
];
export const EMOTES: { id: Emote; label: string }[] = [
  { id: 'wave', label: 'Wave' }, { id: 'cheer', label: 'Cheer' }, { id: 'step', label: 'Two-step' }, { id: 'spin', label: 'Spin' },
  { id: 'bhangra', label: 'Bhangra' }, { id: 'kuthu', label: 'Kuthu' }, { id: 'thumka', label: 'Thumka' }, { id: 'naagin', label: 'Naagin' },
  { id: 'kaikotti', label: 'Kaikottikali' }, { id: 'hook', label: 'Hook step' }, { id: 'disco', label: 'Disco' }, { id: 'floss', label: 'Floss' },
];
/** Emotes that keep going until you move. */
export const LOOPING = new Set<Emote>(['step', 'bhangra', 'disco', 'thumka', 'naagin', 'kuthu', 'kaikotti', 'hook', 'floss', 'bounce', 'star', 'point', 'cool']);
export const REACTIONS = ['❤️', '🎉', '😂', '😮', '👏', '🔥', '🥳', '✨'];

export function newPlayer(id: string, name: string, look: Look): PlayerState {
  return { id, name, look, hat: 'none', held: 'none', x: 0, z: 0, heading: Math.PI, speed: 0, emote: null, emoteAt: 0 };
}
