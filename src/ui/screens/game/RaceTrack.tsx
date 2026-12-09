import { useEffect, useRef, useState } from 'react';
import type { GameState, PlayerId } from '../../../engine';
import { ELEMENT_COLOR } from '../../art/colors';
import { PieceToken } from '../../components/Piece';
import { playerName } from '../../game/logText';
import { cellElement, raceMarks, spread } from '../../game/race';
import { useLang } from '../../hooks/useLang';
import styles from './Game.module.css';

/** Drawn in screen pixels, so words and pieces keep their size whatever the board's width. */
const H = 72;
const START_W = 36;
const X0 = 42;
const END_ROOM = 26;
const STRIP_Y = 36;
const STRIP_H = 12;
const PIECE_Y = 17;
const PIECE_R = 10;
const LABEL_Y = 65;

interface Props {
  s: GameState;
  /** Each player's progress as the playback shows it (the pieces move space by space). */
  pieces: readonly number[];
  /** The player whose turn is on screen. */
  active: PlayerId | null;
}

/**
 * The track unrolled under the board, from the start to the finish: one cell per space in
 * its sign's colour, the laps marked, every piece standing on it. Who is ahead of whom (the
 * players a reversed card can hit) shows at a glance.
 */
export function RaceTrack({ s, pieces, active }: Props) {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(480);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const finish = s.config.finish;
  const laps = s.config.laps;
  const x1 = w - END_ROOM;
  const cw = (x1 - X0) / finish;
  const progress = s.players.map((p) => pieces[p.id] ?? p.progress);
  const marks = raceMarks(progress, finish);
  const cellX = (cell: number) => (cell === 0 ? X0 - START_W / 2 : X0 + (cell - 0.5) * cw);
  // Pieces close together stand apart (in order), each pinned to its own cell.
  const xs = spread(
    marks.map((m) => cellX(m.cell)),
    PIECE_R * 2 + 3,
    PIECE_R + 4,
    w - PIECE_R - 4,
  );
  const list = [...s.players]
    .sort((a, b) => progress[b.id]! - progress[a.id]!)
    .map((p) => t('race.item', { player: playerName(t, s, p.id), n: progress[p.id]! }))
    .join(t('list.sep'));

  return (
    <div ref={box} className={styles.race}>
      <svg viewBox={`0 0 ${w} ${H}`} width={w} height={H} role="img" aria-label={t('race.label', { list })}>
        {/* Start box */}
        <rect x={X0 - START_W} y={STRIP_Y} width={START_W} height={STRIP_H} fill="var(--paper)" stroke="var(--edge-strong)" strokeWidth={1.5} rx={3} />
        <text x={X0 - START_W} y={LABEL_Y} textAnchor="start" className={styles.raceLabel}>
          {t('board.start')}
        </text>

        {/* One cell per space, coloured like its sign */}
        {Array.from({ length: finish }, (_, i) => (
          <rect
            key={i}
            x={X0 + i * cw}
            y={STRIP_Y}
            width={cw}
            height={STRIP_H}
            fill={ELEMENT_COLOR[cellElement(i + 1)]}
            stroke="var(--paper)"
            strokeWidth={cw > 10 ? 1.5 : 1}
          />
        ))}
        <rect x={X0} y={STRIP_Y} width={x1 - X0} height={STRIP_H} fill="none" stroke="rgb(110 86 56 / 35%)" strokeWidth={1} />

        {/* Where each new lap begins */}
        {Array.from({ length: laps - 1 }, (_, i) => {
          const x = X0 + (i + 1) * 12 * cw;
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={STRIP_Y - 8} y2={STRIP_Y + STRIP_H + 4} stroke="#3a322b" strokeWidth={2} />
              <text x={x} y={LABEL_Y} textAnchor="middle" className={styles.raceLabel}>
                {t('over.lapLine', { n: i + 2 })}
              </text>
            </g>
          );
        })}

        {/* The finish: a chequered post */}
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={x1 + (i % 2) * 5} y={STRIP_Y - 8 + Math.floor(i / 2) * 5} width={5} height={5} fill={(i + Math.floor(i / 2)) % 2 ? 'var(--paper)' : 'var(--ink)'} />
        ))}
        <rect x={x1} y={STRIP_Y - 8} width={10} height={30} fill="none" stroke="#3a322b" strokeWidth={1} />
        <text x={x1 + 10} y={LABEL_Y} textAnchor="end" className={s.finalRound && !s.result ? `${styles.raceLabel} ${styles.raceFinal}` : styles.raceLabel}>
          {t('over.finish')}
        </text>

        {/* The pieces, each pinned to its cell */}
        {marks.map((m, k) => {
          const pin = cellX(m.cell);
          const x = xs[k]!;
          const p = s.players[m.id]!;
          return (
            <g key={m.id} className={styles.racePiece} style={{ transform: `translateX(${x}px)` }}>
              <title>{`${playerName(t, s, m.id)} · ${progress[m.id]} / ${finish}`}</title>
              <line x1={0} y1={PIECE_Y + PIECE_R} x2={pin - x} y2={STRIP_Y - 1} stroke="rgb(58 50 43 / 55%)" strokeWidth={1.2} />
              <PieceToken element={p.element} x={0} y={PIECE_Y} r={PIECE_R} active={m.id === active} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
