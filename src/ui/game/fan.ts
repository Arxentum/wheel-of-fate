/** Most the middle of the fan rises (px), and most a card turns per step from the middle (degrees). */
const FAN_RISE = 12;
const FAN_TURN = 3.5;

/** Where card i of n lies in the fan: turned out from the middle, the middle ones raised along an arc. */
export function fanPose(i: number, n: number): { turn: number; rise: number } {
  const half = (n - 1) / 2;
  if (half <= 0) return { turn: 0, rise: 0 };
  const d = i - half;
  const rise = Math.min(FAN_RISE, half * half * 3) * (1 - (d * d) / (half * half));
  const turn = d * Math.min(FAN_TURN, 9 / half);
  return { turn: Math.round(turn * 100) / 100, rise: Math.round(rise * 100) / 100 };
}
