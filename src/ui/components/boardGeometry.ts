/**
 * Board geometry in SVG units, centre (0, 0), y down. Aries is centred at the top and
 * the signs go clockwise (rule §3.1), so a larger angle is further along the track.
 *
 * The board is drawn as a disc lying on the table, seen from the front and above: every
 * point of the flat board (`polar`) is squashed vertically by TILT (`project`), and the near
 * half of its edge shows a wall of the board's thickness. Words, glyphs and pieces stand
 * upright at their projected places, so they read like the table's pieces, not like print.
 */
export const BOARD = {
  /** Half the drawing's width. */
  half: 540,
  /** Cream disc with the compass star. */
  disc: 290,
  /** Coloured ring: glyph and sign name, then the track the pieces stand on. */
  ringInner: 292,
  ringOuter: 470,
  /** Line between the label part and the track part of each segment. */
  trackLine: 392,
  /** Centre of the label part (glyph above the name). */
  labelR: 336,
  glyphSize: 38,
  pieceR: 431,
  pieceSize: 21,
  /** Least angle (degrees) between neighbouring pieces on one sign. */
  pieceSpread: 7,
  trapR: 256,
  trapSize: 21,
  /** The ivory rim round the signs, and the start arrow outside it. */
  rim: 486,
  startR: 506,
  /** Height of the board's side under its near edge, and how far its shadow falls. */
  wall: 40,
} as const;

/** Vertical squash of the board's plane (the cosine of its tilt, about 55°). */
export const TILT = 0.58;

/** The drawing's box: the full width, and the tilted board with its start mark, side and shadow. */
export const VIEW = { x: -540, y: -332, w: 1080, h: 664 } as const;

export const SIGN_SPAN = 30;

export type Pt = [number, number];

/** Where a move would go (drawn on the board): signs passed, landing sign, landing with a boost, traps in the way. */
export interface MovePreview {
  path: number[];
  land: number;
  boostLand?: number;
  danger: number[];
}

/** Centre angle of a sign in degrees (0 = Aries at 12 o'clock is -90°). */
export function signAngle(sign: number): number {
  return -90 + sign * SIGN_SPAN;
}

/** A point of the flat board. */
export function polar(r: number, deg: number): Pt {
  const a = (deg * Math.PI) / 180;
  return [round(r * Math.cos(a)), round(r * Math.sin(a))];
}

/** A flat point as drawn on the tilted board. */
export function project([x, y]: Pt): Pt {
  return [x, round(y * TILT)];
}

/** `polar`, then `project`: a point on the tilted board. */
export function onBoard(r: number, deg: number): Pt {
  return project(polar(r, deg));
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Annular wedge between radii r0 < r1 and angles a0 < a1 (degrees, clockwise), on the tilted board. */
export function wedgePath(r0: number, r1: number, a0: number, a1: number): string {
  const [x0, y0] = onBoard(r1, a0);
  const [x1, y1] = onBoard(r1, a1);
  const [x2, y2] = onBoard(r0, a1);
  const [x3, y3] = onBoard(r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0} ${y0} A${r1} ${round(r1 * TILT)} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${round(r0 * TILT)} 0 ${large} 0 ${x3} ${y3} Z`;
}

/**
 * The board's side under the edge at radius r between angles a0 < a1: only the part that
 * faces the viewer (the near half, 0°–180°) shows. Empty when none of it does.
 */
export function wallPath(r: number, a0: number, a1: number, depth: number): string {
  const start = ((a0 % 360) + 360) % 360;
  const end = start + (a1 - a0);
  const parts: string[] = [];
  for (const [lo, hi] of [
    [0, 180],
    [360, 540],
  ] as const) {
    const b0 = Math.max(start, lo);
    const b1 = Math.min(end, hi);
    if (b1 <= b0) continue;
    const [x0, y0] = onBoard(r, b0);
    const [x1, y1] = onBoard(r, b1);
    const ry = round(r * TILT);
    parts.push(`M${x0} ${y0} A${r} ${ry} 0 0 1 ${x1} ${y1} L${x1} ${round(y1 + depth)} A${r} ${ry} 0 0 0 ${x0} ${round(y0 + depth)} Z`);
  }
  return parts.join(' ');
}

/**
 * Positions of n pieces sharing one sign: side by side along the track, centred, on the
 * tilted board. Where the track runs towards the viewer (left and right) the same angle
 * covers less of the screen, so the pieces spread a little wider there.
 */
export function piecePositions(sign: number, n: number): Pt[] {
  const mid = signAngle(sign);
  const a = (mid * Math.PI) / 180;
  const across = Math.hypot(Math.sin(a), TILT * Math.cos(a));
  const step = Math.min(9, Math.max(BOARD.pieceSpread, (BOARD.pieceSize * 2.2) / ((BOARD.pieceR * Math.PI) / 180) / across));
  return Array.from({ length: n }, (_, i) => onBoard(BOARD.pieceR, mid + (i - (n - 1) / 2) * step));
}

/**
 * Where each piece stands: pieces on the same sign side by side, in the order given. The
 * board and the card effects drawn over it both use this, so they always agree.
 */
export function pieceSpots<Id extends string | number>(pieces: readonly { id: Id; sign: number }[]): Map<Id, Pt> {
  const bySign = new Map<number, Id[]>();
  for (const p of pieces) bySign.set(p.sign, [...(bySign.get(p.sign) ?? []), p.id]);
  const out = new Map<Id, Pt>();
  for (const [sign, ids] of bySign) {
    const spots = piecePositions(sign, ids.length);
    ids.forEach((id, i) => out.set(id, spots[i]!));
  }
  return out;
}

/** Where a trap on a sign is drawn (and where a thrown trap lands). */
export function trapSpot(sign: number): Pt {
  return onBoard(BOARD.trapR, signAngle(sign));
}

/** An eight-pointed compass star's kite point of the given length and half width, on the tilted board. */
export function kitePath(deg: number, length: number, halfWidth: number, base: number): string {
  const [tx, ty] = onBoard(length, deg);
  const [lx, ly] = onBoard(halfWidth, deg - 90);
  const [rx, ry] = onBoard(halfWidth, deg + 90);
  const [bx, by] = onBoard(base, deg + 180);
  return `M${tx} ${ty} L${lx} ${ly} L${bx} ${by} L${rx} ${ry} Z`;
}
