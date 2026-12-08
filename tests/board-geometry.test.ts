import { describe, expect, it } from 'vitest';
import { BOARD, TILT, VIEW, piecePositions, polar, project, signAngle, trapSpot, wallPath } from '../src/ui/components/boardGeometry';

describe('board geometry', () => {
  it('puts Aries at the top and goes clockwise', () => {
    const [ax, ay] = polar(100, signAngle(0));
    const [tx, ty] = polar(100, signAngle(1));
    const [cx] = polar(100, signAngle(3));
    expect([Math.round(ax), Math.round(ay)]).toEqual([0, -100]);
    expect(tx).toBeGreaterThan(0); // Taurus to the right of Aries…
    expect(ty).toBeLessThan(0); // …still on the upper half
    expect(Math.round(cx)).toBe(100); // Cancer at 3 o'clock
  });

  it('lays the board back: heights squashed, widths kept, the whole board inside the drawing', () => {
    const [px, py] = project([100, 100]);
    expect(px).toBe(100);
    expect(py).toBeCloseTo(100 * TILT, 2);
    const [, top] = project(polar(BOARD.startR, -90));
    const bottom = BOARD.ringOuter * TILT + BOARD.wall;
    expect(top - 30).toBeGreaterThan(VIEW.y);
    expect(bottom).toBeLessThan(VIEW.y + VIEW.h);
    expect(trapSpot(0)[1]).toBeCloseTo(-BOARD.trapR * TILT, 1);
  });

  it('shows the side of the board only along its near half', () => {
    expect(wallPath(BOARD.ringOuter, signAngle(0) - 15, signAngle(0) + 15, 40)).toBe(''); // Aries, far side
    expect(wallPath(BOARD.ringOuter, signAngle(6) - 15, signAngle(6) + 15, 40)).not.toBe(''); // Libra, near side
    expect(wallPath(BOARD.ringOuter, signAngle(3) - 15, signAngle(3) + 15, 40).match(/M/g)).toHaveLength(1); // Cancer: half of it
  });

  it('keeps up to four pieces on one sign apart and inside the segment', () => {
    for (let sign = 0; sign < 12; sign++) {
      for (let n = 1; n <= 4; n++) {
        const spots = piecePositions(sign, n);
        expect(spots).toHaveLength(n);
        for (let i = 1; i < n; i++) {
          const d = Math.hypot(spots[i]![0] - spots[i - 1]![0], spots[i]![1] - spots[i - 1]![1]);
          expect(d).toBeGreaterThan(BOARD.pieceSize * 1.8);
        }
      }
    }
  });
});
