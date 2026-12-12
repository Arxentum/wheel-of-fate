import { useLayoutEffect, useId, useRef, type KeyboardEvent } from 'react';
import { BOARD_SIZE, SIGNS, elementOfSign } from '../../engine/data/board';
import type { Element, TrapKind } from '../../engine/types';
import { ELEMENT_COLOR } from '../art/colors';
import { TRAP_PATHS, ZODIAC_PATHS } from '../art/glyphs';
import { useLang } from '../hooks/useLang';
import { BOARD, SIGN_SPAN, TILT, VIEW, onBoard, pieceSpots, signAngle, trapSpot, wedgePath, type MovePreview } from './boardGeometry';
import { ElementGlyph } from './ElementIcon';
import { cardArtUrl } from './CardArt';
import { Constellation } from './Constellation';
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

const LINE = '#a59076';
const DARK = '#191612';

// The outside graduations are fixed. Build a single printable path for each weight.
function ticks(major: boolean): string {
  return Array.from({ length: 240 }, (_, i) => {
    if ((i % 5 === 0) !== major) return '';
    const a = i * 1.5;
    return `M${onBoard(485, a)}L${onBoard(major ? 501 : 494, a)}`;
  }).join('');
}
const LONG_TICKS = ticks(true);
const SHORT_TICKS = ticks(false);

/** The near half of an ellipse of radius r, lowered by dy (the board's side and its layers). */
const nearArc = (r: number, dy: number) => `M${r} ${dy} A${r} ${r * TILT} 0 0 1 ${-r} ${dy}`;

/** The section of the ring for a sign, slightly inset (outlines on top of it). */
const inset = (sign: number, by: number) => wedgePath(BOARD.ringInner + by, BOARD.ringOuter - by, signAngle(sign) - SIGN_SPAN / 2 + by / 4, signAngle(sign) + SIGN_SPAN / 2 - by / 4);

/** Tilted, layered paperboard with upright printed labels and standing pieces. */
export function Board({ pieces = [], traps = [], activeId, selectable = [], onSelectSign, className, movePreview }: BoardProps) {
  const { t, lang } = useLang();
  const board = useRef<SVGSVGElement>(null);
  const previous = useRef(new Map<BoardPiece['id'], { sign: number; x: number; y: number }>());
  const spots = pieceSpots(pieces);
  useLayoutEffect(() => {
    const svg = board.current;
    if (!svg) return;
    const last = previous.current;
    previous.current = new Map();
    if (!pieces.length) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = Number(getComputedStyle(svg).getPropertyValue('--speed')) || 1;
    for (const p of pieces) {
      const from = last.get(p.id);
      const [x, y] = spots.get(p.id)!;
      previous.current.set(p.id, { sign: p.sign, x, y });
      if (!from || reduced || (x === from.x && y === from.y)) continue;
      const token = svg.querySelector<SVGGElement>(`[data-piece="${p.element}"]`);
      if (!token) continue;
      token.getAnimations().forEach((a) => a.cancel());
      // Only animate a single step or a neighbour making room on the same sign.
      const delta = Math.abs(from.sign - p.sign);
      if (delta > 1 && delta !== BOARD_SIZE - 1) continue;
      const before = `translate(${from.x}px, ${from.y}px)`;
      const after = `translate(${x}px, ${y}px)`;
      const midX = (from.x + x) / 2;
      const midY = (from.y + y) / 2;
      // A small radial offset follows the outside arc. Only the moving piece lifts.
      const hop = `translate(${midX * 1.032}px, ${midY * 1.032 - 12}px) scale(1.055)`;
      token.animate({ transform: delta && speed < 4 ? [before, hop, after] : [before, after] },
        { duration: 145 / speed, easing: 'cubic-bezier(.28,.03,.37,1)' });
    }
  }, [pieces, spots]);
  // Ids for the shade and the shadow, unique per board (the rules window can show a second one).
  const uid = useId().replace(/:/g, '');
  const shade = `ring-shade-${uid}`;
  const blur = `board-blur-${uid}`;
  const near = `board-near-${uid}`;
  const linen = `board-linen-${uid}`;
  const grain = `grain-${uid}`;
  const stock = `stock-${uid}`;
  const glaze = `glaze-${uid}`;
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
      ref={board}
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      className={[styles.board, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={t('board.label')}
      data-lang={lang}
    >
      <defs>
        <linearGradient id={shade} x1="0" y1="0" x2="0.35" y2="1">
          <stop stopColor="#fffdf7" />
          <stop offset=".6" stopColor="#faf3e7" />
          <stop offset="1" stopColor="#f6eddc" />
        </linearGradient>
        <linearGradient id={glaze} x1=".25" y1="0" x2=".65" y2="1">
          <stop stopColor="white" stopOpacity=".28" />
          <stop offset=".4" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity=".28" />
        </linearGradient>
        <filter id={blur} x="-20%" y="-30%" width="140%" height="160%">
          <feGaussianBlur stdDeviation={16} />
        </filter>
        <filter id={near} x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation={5} />
        </filter>
        <filter id={grain} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence baseFrequency=".72 .95" type="fractalNoise" numOctaves={3} stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.28 0 0 0 0 0.17 0 0 0 0 0.06 0 0 0 0.24 -0.065" />
        </filter>
        <pattern id={stock} patternUnits="userSpaceOnUse" width="128" height="112">
          <rect width="128" height="112" filter={`url(#${grain})`} />
        </pattern>
        {/* The side: light linen, darker towards the table. */}
        <linearGradient id={linen}>
          <stop stopColor="#c8af89" />
          <stop offset=".17" stopColor="#f2e6cf" />
          <stop offset=".48" stopColor="#ddc8a7" />
          <stop offset=".88" stopColor="#c0a680" />
          <stop offset="1" stopColor="#ad9068" />
        </linearGradient>
      </defs>

      {/* The board on the table: a wide soft shadow, a close contact shadow, then its linen side with its layers */}
      <ellipse cy={W + 10} rx={RIM + 5} ry={(RIM + 5) * TILT} fill="#5a4630" opacity={0.23} filter={`url(#${blur})`} aria-hidden="true" />
      <ellipse cy={W + 4} rx={RIM + 2} ry={(RIM + 2) * TILT} fill="#55351e" opacity={0.29} filter={`url(#${near})`} aria-hidden="true" />
      <g aria-hidden="true">
        <path d={`${nearArc(RIM, 0)} L${-RIM} ${W} A${RIM} ${RIM * TILT} 0 0 0 ${RIM} ${W} Z`} fill={`url(#${linen})`} stroke={LINE} strokeWidth={0.8} />
        <path d={`${nearArc(RIM, 0)} L${-RIM} ${W} A${RIM} ${RIM * TILT} 0 0 0 ${RIM} ${W} Z`} fill={`url(#${stock})`} />
        {[.09, .22, .42, .54, .77, .94].map((fraction, i) => (
          <g key={fraction} fill="none">
            <path d={nearArc(RIM, W * fraction)} stroke="#624326" strokeOpacity={i % 2 ? .14 : .3} strokeWidth=".9" />
            <path d={nearArc(RIM, W * fraction - 1)} stroke="#fffdf4" strokeOpacity=".54" />
          </g>
        ))}
      </g>
      {/* The ivory rim round the signs */}
      <ellipse rx={RIM} ry={RIM * TILT} fill={`url(#${shade})`} stroke="#d8c5aa" strokeWidth={1.2} />
      <g fill="none" stroke="#574537" aria-hidden="true">
        <ellipse rx={RIM - 4} ry={(RIM - 4) * TILT} strokeOpacity=".2" />
        <path d={SHORT_TICKS} strokeOpacity=".55" />
        <path d={LONG_TICKS} strokeWidth="1.6" />
      </g>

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
            <path d={wedgePath(BOARD.ringInner, R, mid - SIGN_SPAN / 2, mid + SIGN_SPAN / 2)}
              fill="transparent" stroke="#766a60" strokeWidth={0.85} />
            <path d={wedgePath(BOARD.trackLine, R, mid - SIGN_SPAN / 2, mid + SIGN_SPAN / 2)}
              fill={ELEMENT_COLOR[element]} stroke="#fffaf1" strokeWidth={1.5} pointerEvents="none" />
            {canPick && <path d={inset(sign, 6)} className={styles.pickOutline} />}
          </g>
        );
      })}

      {/* Move preview: the way along the track, the landing sign (and with a boost), traps in the way */}
      {movePreview && (
        <g className={styles.movePreview} aria-hidden="true">
          {movePreview.path.map((sign) => <Direction key={sign} sign={sign} />)}
          {movePreview.boostLand !== undefined && <path d={inset(movePreview.boostLand, 5)} className={styles.moveBoost} />}
          <path d={inset(movePreview.land, 5)} className={styles.moveLand} />
          {movePreview.danger.map((sign) => (
            <path key={`d${sign}`} d={inset(sign, 5)} className={styles.moveDanger} />
          ))}
        </g>
      )}

      {/* Print the original illustration onto the paper, with its white stock knocked out. */}
      <g pointerEvents="none" aria-hidden="true">
        <ellipse rx={BOARD.disc} ry={BOARD.disc * TILT} fill="#fffcf5" stroke={LINE} strokeWidth={1} />
        <path d="M-161 79 C-84 128 204 100 204 11 C204 -32 162 -57 87 -66"
          fill="none" stroke={DARK} strokeWidth="1" />
        <circle cx={188} cy={46} r={5.5} fill="var(--fire)" />
        <image href={cardArtUrl('wheelOfFortune', 2)} x={-170} y={-175} width={340} height={350}
          preserveAspectRatio="none" style={{ mixBlendMode: 'multiply' }} />
      </g>

      {/* Glyph and name of each sign, standing upright */}
      <g pointerEvents="none" aria-hidden="true">
        {SIGNS.map((id, sign) => {
          const [x, y] = onBoard(BOARD.labelR, signAngle(sign));
          const g = BOARD.glyphSize;
          const ink = DARK;
          return (
            <g key={id}>
              <path
                d={ZODIAC_PATHS[id]}
                transform={`translate(${x - g / 2} ${y - g - 10}) scale(${g / 100})`}
                fill="none"
                stroke={ink}
                strokeWidth={9}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x={x} y={y + 6} className={styles.signName} fill={ink} textAnchor="middle">
                {t(`sign.${id}`)}
              </text>
              <g transform={`translate(${x} ${y + 28})`}>
                <Constellation sign={id} />
              </g>
            </g>
          );
        })}
      </g>

      <ellipse rx={RIM - 1} ry={(RIM - 1) * TILT} fill={`url(#${stock})`} opacity=".50"
        stroke="#fffef9" strokeWidth="2" pointerEvents="none" aria-hidden="true" />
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
            pointerEvents="none"
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <title>{t('piece.label', { element: t(`element.${p.element}`) })}</title>
            <ellipse cx="1" cy="6" rx={r + 1} ry={r * .9} fill="#4e321e" opacity=".25" filter={`url(#${near})`} />
            <g transform="scale(1 .9)" className={styles.token}>
              {p.id === activeId && <circle r={r + 5} fill="none" stroke={DARK} strokeWidth="1.8" strokeDasharray="4 4" />}
              <circle cy="5" r={r} fill={DARK} />
              <circle cy="3" r={r} fill={ELEMENT_COLOR[p.element]} />
              <circle cy="3" r={r} fill="black" opacity=".42" />
              <circle r={r} fill={ELEMENT_COLOR[p.element]} />
              <circle r={r} fill={`url(#${glaze})`} stroke="#171310" strokeWidth="1.2" />
              <circle r={r - 2} fill="none" stroke="white" strokeOpacity=".33" />
              <ElementGlyph element={p.element} x={0} y={p.element === 'fire' || p.element === 'air' ? 1 : -1}
                size={r * 1.18} color="white" weight={10} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** A clockwise arrow travels along each space in the projected move. */
function Direction({ sign }: { sign: number }) {
  const r = BOARD.trackLine - 30;
  const mid = signAngle(sign);
  const from = onBoard(r, mid - 12);
  const to = onBoard(r, mid + 9);
  const tip = onBoard(r, mid + 11);
  return (
    <g className={styles.movePath}>
      <path d={`M${from} A${r} ${r * TILT} 0 0 1 ${to}`} stroke="currentColor" strokeWidth="2.8" strokeDasharray="6 4" fill="none" />
      <path d={`M${tip} L${onBoard(r - 8, mid + 8)} L${onBoard(r + 8, mid + 8)} Z`} fill="currentColor" />
    </g>
  );
}

function StartMarker({ label }: { label: string }) {
  const r = BOARD.startR;
  const a0 = signAngle(0) - 13;
  const a1 = signAngle(0) + 13;
  const [x0, y0] = onBoard(r, a0);
  const [x1, y1] = onBoard(r, a1);
  // Arrow head at the clockwise end, pointing along the edge.
  const [hx, hy] = onBoard(r, a1 + 1);
  const [bx1, by1] = onBoard(r - 11, a1 - 1.4);
  const [bx2, by2] = onBoard(r + 11, a1 - 1.4);
  return (
    <g className={styles.start} aria-hidden="true">
      <path d={`M${x0} ${y0} A${r} ${r * TILT} 0 0 1 ${x1} ${y1}`} fill="none" stroke={DARK} strokeWidth={2} strokeLinecap="round" />
      <path d={`M${hx} ${hy} L${bx1} ${by1} L${bx2} ${by2} Z`} fill={DARK} stroke={DARK} strokeWidth={2} strokeLinejoin="round" />
      <text x={0} y={-r * TILT - 14} textAnchor="middle" className={styles.startLabel}>
        {label}
      </text>
    </g>
  );
}
