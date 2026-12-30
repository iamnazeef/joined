import type { HostCommand } from '../core/session';

/** Everything that makes one hosted program different from another lives in this shape. */
export interface EventTheme {
  id: string;
  title: string;
  tagline: string;
  /** Big text on the park sign, the city screen and the finale shell. */
  mark: string;
  /** Shown when a countdown reaches zero. */
  celebration: string;
  /** Moments the host can count down to. ISO instants, so every visitor agrees on them. */
  moments: Moment[];
  defaultMoment: string;
  sky: { top: string; mid: string; low: string; glow: string };
  palettes: Palette[];
  kiosks: KioskSpec[];
  /** Track ids from src/audio/tracks.ts, in set order. */
  setList: string[];
  /** Host commands fired at a time (seconds) relative to zero. */
  cues: Cue[];
  /** Seconds after zero when the finale is considered over. */
  finaleLength: number;
}
export interface Moment { id: string; label: string; at: string }
export interface Palette { id: string; label: string; colors: [string, string, string] }
export interface Cue { at: number; run: HostCommand }

export type KioskAction = 'cocoa' | 'sparkler' | 'hat' | 'glow' | 'rocket' | 'wish' | 'party';
export interface KioskSpec {
  id: string;
  name: string;
  line: string;
  action: KioskAction;
  options: { id: string; label: string }[];
  awning: [string, string];
  x: number;
  z: number;
}
