import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { BOARD_SIZE, SIGNS, elementOfSign } from '../../engine/data/board';
import type { Element, TrapKind } from '../../engine/types';
import { ELEMENT_COLOR, ELEMENT_ON_COLOR } from '../art/colors';
import { TRAP_PATHS, ZODIAC_PATHS } from '../art/glyphs';
import { useLang } from '../hooks/useLang';
import { BOARD, SIGN_SPAN, TILT, VIEW, kitePath, onBoard, pieceSpots, signAngle, trapSpot, wedgePath, type MovePreview } from './boardGeometry';
import { PieceToken } from './Piece';
import styles from './Board.module.css';

export interface BoardPiece {
  /** Stable key, e.g. the player id. */
  id: string | number;
  element: Element;
  /** Sign index 0..11 (progress mod 12). */
  sign: number;
}

export interface BoardTrap {
  sign: number;
  kind: TrapKind;
  /** Element of the player who placed it (coloured border). */
  owner: Element;
}

interface BoardProps {
  pieces?: readonly BoardPiece[];
  traps?: readonly BoardTrap[];
  /** Piece to mark as the one taking its turn. */
  activeId?: string | number;
  /** Signs that can be picked (e.g. where a trap may go). */
  selectable?: readonly number[];
  onSelectSign?: (sign: number) => void;
  className?: string;
  /** Where the current move would go: the signs passed, where it lands, where a boost lands, traps on the way. */
  movePreview?: MovePreview | null;
}

export type { MovePreview } from './boardGeometry';

/** Compass star colours: the vertical points fire, horizontal air, diagonals earth and water. */
const STAR_LONG: [number, Element][] = [
  [-90, 'fire'],
  [90, 'fire'],
  [0, 'air'],
  [180, 'air'],
];
const STAR_SHORT: [number, Element][] = [
  [-45, 'earth'],
  [135, 'earth'],
  [-135, 'water'],
  [45, 'water'],
];

/** Soft lines: the board's own, and the faint star tracks drawn on the table round it. */
const LINE = 'rgb(110 86 56 / 38%)';
const TRACK = 'rgb(130 108 78 / 20%)';
const DARK = '#3a322b';

/** The near half of an ellipse of radius r, lowered by dy (the board's side and its layers). */
const nearArc = (r: number, dy: number) => `M${r} ${dy} A${r} ${r * TILT} 0 0 1 ${-r} ${dy}`;

/** The section of the ring for a sign, slightly inset (outlines on top of it). */
const inset = (sign: number, by: number) => wedgePath(BOARD.ringInner + by, BOARD.ringOuter - by, signAngle(sign) - SIGN_SPAN / 2 + by / 4, signAngle(sign) + SIGN_SPAN / 2 - by / 4);

/**
 * The board as a disc on the table: the twelve signs round a cream disc with the compass
 * star, its side and shadow in front, the pieces standing on the track.
 */
export function Board({ pieces = [], traps = [], activeId, selectable = [], onSelectSign, className, movePreview }: BoardProps) {
  const { t, lang } = useLang();
  // Slide a piece only when it moves to a neighbouring sign; a longer jump (a skip, a big push)
  // would cut straight across the disc, so it moves at once.
  const lastSign = useRef(new Map<string | number, number>());
  const before = lastSign.current;
  const glide = (id: string | number, sign: number) => {
    const was = before.get(id);
    if (was === undefined) return false;
    const d = (((sign - was) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
    return d === 1 || d === BOARD_SIZE - 1;
  };
  useEffect(() => {
    lastSign.current = new Map(pieces.map((p) => [p.id, p.sign]));
  });
  const spots = pieceSpots(pieces);
  // Ids for the shade and the shadow, unique per board (the rules window can show a second one).
  const uid = useId().replace(/:/g, '');
  const shade = `ring-shade-${uid}`;
  const blur = `board-blur-${uid}`;
  const near = `board-near-${uid}`;
  const linen = `board-linen-${uid}`;
  const R = BOARD.ringOuter;
  const RIM = BOARD.rim;
  const W = BOARD.wall;

  const pick = (sign: number) => onSelectSign?.(sign);
  const onKey = (sign: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(sign);
    }
  };

  return (
    <svg
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      className={[styles.board, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={t('board.label')}
      data-lang={lang}
    >
      <defs>
        {/* Across the ring: lighter at the inner edge, darker towards the rim, so the ring reads as raised. */}
        <radialGradient id={shade} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={R} gradientTransform={`scale(1 ${TILT})`}>
          <stop offset={BOARD.ringInner / R} stopColor="#fff" stopOpacity={0.18} />
          <stop offset={BOARD.trackLine / R} stopColor="#fff" stopOpacity={0} />
          <stop offset={BOARD.trackLine / R} stopColor="#000" stopOpacity={0} />
          <stop offset={1} stopColor="#000" stopOpacity={0.14} />
        </radialGradient>
        <filter id={blur} x="-20%" y="-30%" width="140%" height="160%">
          <feGaussianBlur stdDeviation={16} />
        </filter>
        <filter id={near} x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation={5} />
        </filter>
        {/* The side: light linen, darker towards the table. */}
        <linearGradient id={linen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ece2cf" />
          <stop offset="1" stopColor="#cbb998" />
        </linearGradient>
      </defs>

      {/* Faint star tracks on the table round the board */}
      <g fill="none" stroke={TRACK} strokeWidth={1.2} aria-hidden="true">
        <ellipse rx={RIM + 22} ry={(RIM + 22) * TILT} />
        <ellipse rx={RIM + 52} ry={(RIM + 52) * TILT} />
        {SIGNS.map((id, sign) => {
          const [x0, y0] = onBoard(RIM + 10, signAngle(sign) - SIGN_SPAN / 2);
          const [x1, y1] = onBoard(RIM + 62, signAngle(sign) - SIGN_SPAN / 2);
          return <path key={id} d={`M${x0} ${y0} L${x1} ${y1}`} />;
        })}
      </g>

      {/* The board on the table: a wide soft shadow, a close contact shadow, then its linen side with its layers */}
      <ellipse cy={W + 14} rx={RIM + 14} ry={(RIM + 14) * TILT} fill="#5a4630" opacity={0.2} filter={`url(#${blur})`} aria-hidden="true" />
      <ellipse cy={W + 3} rx={RIM + 2} ry={(RIM + 2) * TILT} fill="#5a4630" opacity={0.22} filter={`url(#${near})`} aria-hidden="true" />
      <g aria-hidden="true">
        <path d={`${nearArc(RIM, 0)} L${-RIM} ${W} A${RIM} ${RIM * TILT} 0 0 0 ${RIM} ${W} Z`} fill={`url(#${linen})`} stroke={LINE} strokeWidth={1.5} />
        <path d={nearArc(RIM, W * 0.36)} fill="none" stroke="rgb(255 255 255 / 45%)" strokeWidth={1.4} />
        <path d={nearArc(RIM, W * 0.68)} fill="none" stroke="rgb(110 86 56 / 22%)" strokeWidth={1.2} />
      </g>
      {/* The ivory rim round the signs */}
      <ellipse rx={RIM} ry={RIM * TILT} fill="#f6f0e4" stroke={LINE} strokeWidth={1.5} />

      {/* Sign segments */}
      {SIGNS.map((id, sign) => {
        const element = elementOfSign(sign);
        const mid = signAngle(sign);
        const canPick = selectable.includes(sign) && !!onSelectSign;
        const label = t('board.signLabel', { sign: t(`sign.${id}`), element: t(`element.${element}`) });
        return (
          <g
            key={id}
            data-sign={sign}
            className={canPick ? `${styles.sign} ${styles.selectable}` : styles.sign}
            role={canPick ? 'button' : 'img'}
            tabIndex={canPick ? 0 : undefined}
            aria-label={label}
            onClick={canPick ? () => pick(sign) : undefined}
            onKeyDown={canPick ? onKey(sign) : undefined}
          >
            <path d={wedgePath(BOARD.ringInner, R, mid - SIGN_SPAN / 2, mid + SIGN_SPAN / 2)} fill={ELEMENT_COLOR[element]} stroke="#fbf7ef" strokeWidth={3} />
            <path d={wedgePath(BOARD.ringInner, R, mid - SIGN_SPAN / 2, mid + SIGN_SPAN / 2)} fill={`url(#${shade})`} pointerEvents="none" />
            {canPick && <path d={inset(sign, 6)} className={styles.pickOutline} />}
          </g>
        );
      })}

      {/* Move preview: the way along the track, the landing sign (and with a boost), traps in the way */}
      {movePreview && (
        <g className={styles.movePreview} aria-hidden="true">
          {movePreview.path.map((sign) => {
            const mid = signAngle(sign);
            return <path key={`p${sign}`} d={wedgePath(BOARD.trackLine + 2, R - 2, mid - SIGN_SPAN / 2 + 1, mid + SIGN_SPAN / 2 - 1)} className={styles.movePath} />;
          })}
          {movePreview.boostLand !== undefined && <path d={inset(movePreview.boostLand, 5)} className={styles.moveBoost} />}
          <path d={inset(movePreview.land, 5)} className={styles.moveLand} />
          {movePreview.danger.map((sign) => (
            <path key={`d${sign}`} d={inset(sign, 5)} className={styles.moveDanger} />
          ))}
        </g>
      )}

      {/* Track line, the board's edge and the cream disc */}
      <ellipse rx={BOARD.trackLine} ry={BOARD.trackLine * TILT} fill="none" stroke="#fbf7ef" strokeWidth={1.5} opacity={0.7} pointerEvents="none" />
      <ellipse rx={R} ry={R * TILT} fill="none" stroke={LINE} strokeWidth={1.5} pointerEvents="none" />
      <ellipse rx={BOARD.disc} ry={BOARD.disc * TILT} fill="#f3ecdf" stroke={LINE} strokeWidth={2} />
      {/* Thin rings round the compass */}
      <g fill="none" stroke="rgb(130 108 78 / 30%)" strokeWidth={1.2} aria-hidden="true">
        <ellipse rx={250} ry={250 * TILT} />
        <ellipse rx={150} ry={150 * TILT} />
        <ellipse rx={96} ry={96 * TILT} />
      </g>

      {/* Compass star */}
      <g stroke={DARK} strokeWidth={2} strokeLinejoin="round">
        {STAR_SHORT.map(([deg, el]) => (
          <path key={deg} d={kitePath(deg, 168, 30, 30)} fill={ELEMENT_COLOR[el]} />
        ))}
        {STAR_LONG.map(([deg, el]) => (
          <path key={deg} d={kitePath(deg, 228, 40, 40)} fill={ELEMENT_COLOR[el]} />
        ))}
      </g>
      <ellipse rx={58} ry={58 * TILT} fill="#f6f0e4" stroke={DARK} strokeWidth={2.5} />
      <ellipse rx={45} ry={45 * TILT} fill={DARK} />

      {/* Glyph and name of each sign, standing upright */}
      <g pointerEvents="none" aria-hidden="true">
        {SIGNS.map((id, sign) => {
          const element = elementOfSign(sign);
          const [x, y] = onBoard(BOARD.labelR, signAngle(sign));
          const g = BOARD.glyphSize;
          const ink = ELEMENT_ON_COLOR[element];
          return (
            <g key={id}>
              <path
                d={ZODIAC_PATHS[id]}
                transform={`translate(${x - g / 2} ${y - g + 4}) scale(${g / 100})`}
                fill="none"
                stroke={ink}
                strokeWidth={10}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x={x} y={y + 20} className={styles.signName} fill={ink} textAnchor="middle">
                {t(`sign.${id}`)}
              </text>
            </g>
          );
        })}
      </g>

      {/* Start marker: an arrow along the edge over Aries, pointing the way round */}
      <StartMarker label={t('board.start')} />

      {/* Traps on the inner edge of their sign */}
      {traps.map((trap) => {
        const [x, y] = trapSpot(trap.sign);
        const s = BOARD.trapSize;
        const label = t('trap.label', { trap: t(`trap.${trap.kind}`), sign: t(`sign.${SIGNS[trap.sign % BOARD_SIZE]!}`) });
        return (
          <g key={`trap-${trap.sign}`} className={styles.trap} role="img" aria-label={label} data-trap={trap.kind}>
            <rect x={x - s} y={y - s} width={s * 2} height={s * 2} transform={`rotate(45 ${x} ${y})`} fill="var(--ink)" stroke={ELEMENT_COLOR[trap.owner]} strokeWidth={5} />
            <path
              d={TRAP_PATHS[trap.kind]}
              transform={`translate(${x - 12} ${y - 12}) scale(0.24)`}
              fill="none"
              stroke="var(--paper)"
              strokeWidth={11}
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      {/* Pieces standing on the track, each with a small shadow */}
      {pieces.map((p) => {
        const [x, y] = spots.get(p.id)!;
        const r = BOARD.pieceSize;
        return (
          <g
            key={p.id}
            data-piece={p.element}
            className={glide(p.id, p.sign) ? `${styles.piece} ${styles.glide}` : styles.piece}
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <title>{t('piece.label', { element: t(`element.${p.element}`) })}</title>
            <ellipse cy={r * 1.05} rx={r * 1.05} ry={r * 0.36} fill="var(--ink)" opacity={0.25} />
            <PieceToken element={p.element} x={0} y={0} r={r} active={p.id === activeId} />
          </g>
        );
      })}
    </svg>
  );
}

function StartMarker({ label }: { label: string }) {
  const r = BOARD.startR;
  const a0 = signAngle(0) - 13;
  const a1 = signAngle(0) + 13;
  const [x0, y0] = onBoard(r, a0);
  const [x1, y1] = onBoard(r, a1);
  // Arrow head at the clockwise end, pointing along the edge.
  const [hx, hy] = onBoard(r, a1 + 2.6);
  const [bx1, by1] = onBoard(r - 16, a1 - 1.4);
  const [bx2, by2] = onBoard(r + 16, a1 - 1.4);
  return (
    <g className={styles.start} aria-hidden="true">
      <path d={`M${x0} ${y0} A${r} ${r * TILT} 0 0 1 ${x1} ${y1}`} fill="none" stroke="#3a322b" strokeWidth={3.5} strokeLinecap="round" />
      <path d={`M${hx} ${hy} L${bx1} ${by1} L${bx2} ${by2} Z`} fill="#3a322b" stroke="#3a322b" strokeWidth={2} strokeLinejoin="round" />
      <text x={0} y={-r * TILT - 14} textAnchor="middle" className={styles.startLabel}>
        {label}
      </text>
    </g>
  );
}
