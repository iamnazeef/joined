/**
 * Original music, written as data and played live by the synth in engine.ts, so there is
 * nothing to license. "Auld Lang Syne" is the traditional tune, in the public domain.
 * Patterns are sixteen steps per bar. Notes are MIDI numbers.
 */
export interface Track {
  id: string; title: string; note: string; bpm: number; swing?: number;
  chords: number[][];
  drums: Partial<Record<'kick' | 'snare' | 'hat' | 'clap' | 'dhol' | 'tak', string>>;
  /** Steps play the chord root, offset by the number of semitones. */
  bass?: (number | null)[];
  arp?: { steps: string; octave: number; wave: OscillatorType; level: number };
  pad: number;
  /** [step in the loop, note, length in steps] */
  lead?: [number, number, number][];
  leadWave?: OscillatorType;
}
const _ = null;
/** Turns "note:quarters" words into lead notes. */
const tune = (s: string, start: number): [number, number, number][] => { let at = start; return s.trim().split(/\s+/).map(w => { const [n, l] = w.split(':'), len = Number(l) * 4, out: [number, number, number] = [at, Number(n), len]; at += len; return out; }); };

export const TRACKS: Track[] = [
  { id: 'riverside', title: 'Riverside', note: 'Easy house for arriving', bpm: 112, pad: 0.5,
    chords: [[53, 60, 64, 67], [50, 57, 60, 65], [58, 62, 65, 69], [48, 58, 62, 65]],
    drums: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...xx' },
    bass: [0, _, _, 0, _, _, 12, _, 0, _, _, 0, _, 7, _, _], arp: { steps: 'x..x..x.x..x..x.', octave: 12, wave: 'triangle', level: 0.5 },
    lead: [[0, 76, 4], [6, 79, 3], [12, 77, 6], [32, 74, 4], [38, 77, 3], [44, 81, 8]] },
  { id: 'lantern', title: 'Lantern Walk', note: 'Slow and warm', bpm: 82, swing: 0.17, pad: 0.75,
    chords: [[50, 60, 65, 69], [55, 59, 65, 69], [48, 59, 64, 67], [57, 60, 64, 67]],
    drums: { kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' },
    bass: [0, _, _, _, _, _, _, 0, _, _, 7, _, _, _, 12, _], arp: { steps: '..x...x...x..x..', octave: 12, wave: 'sine', level: 0.8 },
    lead: [[4, 72, 3], [8, 76, 4], [14, 74, 6], [36, 71, 3], [40, 74, 6], [52, 67, 8]] },
  { id: 'skyline', title: 'Skyline Run', note: 'Bright synths, big drums', bpm: 120, pad: 0.55,
    chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]],
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx' },
    bass: [0, _, 0, 0, _, 0, 0, _, 0, _, 0, 0, _, 0, 12, _], arp: { steps: 'xxxxxxxxxxxxxxxx', octave: 12, wave: 'sawtooth', level: 0.22 }, leadWave: 'sawtooth',
    lead: [[0, 76, 6], [6, 74, 2], [8, 72, 8], [16, 69, 6], [22, 72, 2], [24, 77, 8], [32, 76, 6], [38, 79, 2], [40, 84, 8], [48, 83, 6], [54, 79, 2], [56, 74, 8]] },
  { id: 'dhol', title: 'Midnight Dhol', note: 'For the dance floor', bpm: 104, swing: 0.12, pad: 0.28,
    chords: [[50, 57, 62, 65], [50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62]],
    drums: { kick: 'x.....x.x.....x.', dhol: 'x..x..x.x.x...x.', tak: '.xx.xx.x.x.xxx.x', clap: '....x.......x...', hat: '..x...x...x...x.' },
    bass: [0, _, _, 0, _, _, 0, _, 0, _, 12, _, _, _, 10, _], leadWave: 'sawtooth',
    lead: [[0, 74, 2], [2, 77, 2], [4, 76, 2], [6, 74, 4], [10, 72, 2], [12, 74, 4], [16, 74, 2], [18, 77, 2], [20, 81, 2], [22, 79, 4], [26, 77, 2], [28, 76, 4], [32, 76, 2], [34, 79, 2], [36, 77, 2], [38, 76, 4], [42, 74, 2], [44, 72, 4], [48, 70, 2], [50, 74, 2], [52, 77, 2], [54, 74, 4], [58, 72, 2], [60, 74, 4]] },
  { id: 'auld', title: 'Auld Lang Syne', note: 'The midnight tune', bpm: 100, pad: 0.85,
    chords: [[41, 57, 60, 65], [48, 55, 60, 64], [41, 57, 60, 65], [46, 58, 62, 65], [41, 57, 60, 65], [48, 55, 60, 64], [46, 58, 62, 65], [41, 57, 60, 65], [41, 57, 60, 65], [48, 55, 60, 64], [41, 57, 60, 65], [46, 58, 62, 65], [41, 57, 60, 65], [48, 55, 60, 64], [46, 58, 62, 65], [41, 57, 60, 65]],
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    bass: [0, _, _, _, _, _, _, _, 0, _, _, _, 7, _, _, _], arp: { steps: 'x...x...x...x...', octave: 24, wave: 'triangle', level: 0.4 }, leadWave: 'sawtooth',
    lead: tune('60:1 65:1.5 65:.5 65:1 69:1 67:1.5 65:.5 67:1 69:1 65:1.5 65:.5 69:1 72:1 74:3 74:1 72:1.5 69:.5 69:1 65:1 67:1.5 65:.5 67:1 69:1 65:1.5 62:.5 62:1 60:1 65:3 74:1 72:1.5 69:.5 69:1 65:1 67:1.5 65:.5 67:1 74:1 72:1.5 69:.5 69:1 72:1 74:3 74:1 72:1.5 69:.5 69:1 65:1 67:1.5 65:.5 67:1 69:1 65:1.5 62:.5 62:1 60:1 65:3', -4) },
];
