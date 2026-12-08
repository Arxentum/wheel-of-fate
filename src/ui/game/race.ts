import type { PlayerId } from '../../engine';

/**
 * The race strip under the board: the track unrolled from the start to the finish, one
 * cell per space. Where each piece stands on it, and how pieces on the same space share it.
 */

export interface RaceMark {
  id: PlayerId;
  /** The cell the piece stands on: 0 is the start box, `finish` the last cell. */
  cell: number;
  /** Spaces past the finish (the strip stops there). */
  over: number;
  /** Place among the pieces on the same cell, and how many there are. */
  slot: number;
  of: number;
}

/** `progress[id]` for each player still on the table. */
export function raceMarks(progress: readonly number[], finish: number): RaceMark[] {
  const cells = progress.map((p) => Math.max(0, Math.min(finish, Math.round(p))));
  const marks: RaceMark[] = [];
  const seen = new Map<number, number>();
  progress.forEach((p, id) => {
    const cell = cells[id]!;
    const slot = seen.get(cell) ?? 0;
    seen.set(cell, slot + 1);
    marks.push({ id, cell, over: Math.max(0, Math.round(p) - finish), slot, of: 0 });
  });
  for (const m of marks) m.of = seen.get(m.cell)!;
  return marks;
}

/** The element of the sign a cell stands for: the strip repeats fire, earth, air, water like the board. */
export function cellElement(cell: number): 'fire' | 'earth' | 'air' | 'water' {
  return (['fire', 'earth', 'air', 'water'] as const)[((cell % 4) + 4) % 4]!;
}

/**
 * Places markers wanted at `xs` (any order) at least `gap` apart, keeping their order: a
 * crowd spreads out evenly around where it wanted to be, and the row stays within lo..hi.
 */
export function spread(xs: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x || a.i - b.i);
  const n = order.length;
  if (n === 0) return [];
  const push = (p: number[]) => {
    for (let k = 1; k < n; k++) p[k] = Math.max(p[k]!, p[k - 1]! + gap);
  };
  const p = order.map((o) => o.x);
  push(p);
  // Centre each crowd (markers pushed against each other) on where its markers wanted to be.
  let start = 0;
  for (let k = 1; k <= n; k++) {
    if (k < n && p[k]! - p[k - 1]! <= gap + 1e-9) continue;
    let wanted = 0;
    let got = 0;
    for (let j = start; j < k; j++) {
      wanted += order[j]!.x;
      got += p[j]!;
    }
    const shift = (wanted - got) / (k - start);
    for (let j = start; j < k; j++) p[j] = p[j]! + shift;
    start = k;
  }
  // Keep inside the bounds, then make sure the gaps still hold.
  const over = Math.max(0, p[n - 1]! - hi);
  for (let k = 0; k < n; k++) p[k] = p[k]! - over;
  p[0] = Math.max(lo, p[0]!);
  push(p);
  const out = new Array<number>(n);
  order.forEach((o, k) => (out[o.i] = p[k]!));
  return out;
}
