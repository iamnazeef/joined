import type { Kit } from './kit';
import type { Bulbs } from './lights';

export const STAGE = { x: -39, z: 24 };
/** The dance floor in front of the stage, and the height of the frame over it. */
export const FLOOR = { x: STAGE.x + 3, z: STAGE.z, half: 6.5 }, TOP = 6.6;

/** Where you stand for the dance challenge. */
export const SPOT = { x: -33.4, z: STAGE.z + 0.4 };

/** The frame that holds it all up. */
export function buildFrame(lit: Kit, bulbs: Bulbs, solids: { x: number; z: number; r: number }[]) {
  const h = FLOOR.half + 0.3, steel = '#6d8a8f';
  for (const x of [-h, h]) for (const z of [-h, h]) { lit.box(0.16, TOP + 1.3, 0.16, steel, { p: [FLOOR.x + x, (TOP + 1.3) / 2, FLOOR.z + z] }); solids.push({ x: FLOOR.x + x, z: FLOOR.z + z, r: 0.2 }); }
  for (const y of [TOP + 0.15, TOP + 1.25]) for (const s of [-h, h]) { lit.box(h * 2, 0.1, 0.1, steel, { p: [FLOOR.x, y, FLOOR.z + s] }); lit.box(0.1, 0.1, h * 2, steel, { p: [FLOOR.x + s, y, FLOOR.z] }); }
  for (let i = -3; i <= 3; i++) { lit.box(h * 2, 0.02, 0.02, '#8f9ba0', { p: [FLOOR.x, TOP, FLOOR.z + i * 1.35] }); lit.box(0.02, 0.02, h * 2, '#8f9ba0', { p: [FLOOR.x + i * 1.35, TOP, FLOOR.z] }); }
  lit.box(0.04, 0.6, 0.04, '#c4cccd', { p: [FLOOR.x, 6.35, FLOOR.z] });
  for (let i = 0; i < 40; i++) { const e = i / 10, u = (e % 1) * 2 * h - h, s = Math.floor(e); bulbs.add([FLOOR.x + (s === 0 ? u : s === 1 ? h : s === 2 ? -u : -h), TOP + 0.25, FLOOR.z + (s === 0 ? -h : s === 1 ? u : s === 2 ? h : -u)], i % 2 ? '#ffc56b' : '#ff9a5c', 0.8, 1, i / 40); }
}
