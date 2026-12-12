import { splitFace, type GameState } from '../../../engine';
import { ELEMENT_COLOR } from '../../art/colors';
import { Board, type BoardPiece, type MovePreview } from '../../components/Board';
import { CardArt } from '../../components/CardArt';
import type { DiceView, Spotlight } from '../../game/controller';
import type { Ref } from 'react';
import { FxLayer, type FxItem } from '../../fx/FxLayer';
import { useLang } from '../../hooks/useLang';
import { EmoteBubbles } from './EmoteBubbles';
import type { Bubble } from './useFx';
import styles from './Game.module.css';

interface Props {
  s: GameState;
  /** The player whose turn is on screen (none after the game). */
  activePlayer: number | null;
  pieces: number[];
  spotlight: Spotlight | null;
  dice: DiceView | null;
  selectable?: number[];
  onSelectSign?: (sign: number) => void;
  /** Card effects playing over the board, and emote bubbles over the pieces. */
  fx?: readonly FxItem[];
  bubbles?: readonly Bubble[];
  stageRef?: Ref<HTMLDivElement>;
  movePreview?: MovePreview | null;
}

/** The board with the card just played and the last roll shown on the centre disc. */
export function BoardStage({ s, activePlayer, pieces, spotlight, dice, selectable, onSelectSign, fx = [], bubbles = [], stageRef, movePreview }: Props) {
  const { t } = useLang();
  const boardPieces: BoardPiece[] = s.players.map((p) => ({ id: p.id, element: p.element, sign: ((pieces[p.id] ?? 0) % 12 + 12) % 12 }));
  const traps = s.traps.map((tr) => ({ sign: tr.sign, kind: tr.kind, owner: s.players[tr.owner]!.element }));
  return (
    <div className={styles.stage} ref={stageRef}>
      <Board
        pieces={boardPieces}
        traps={traps}
        activeId={activePlayer ?? undefined}
        selectable={selectable}
        onSelectSign={onSelectSign}
        movePreview={movePreview}
      />
      <FxLayer items={fx} />
      <EmoteBubbles bubbles={bubbles} />
      <div className={styles.centre} aria-live="polite">
        {spotlight && (
          <div key={`${spotlight.p}-${spotlight.face}-${spotlight.kind}`} className={styles.spot}
            data-skill={spotlight.kind === 'skill'} style={{ ['--caster' as string]: ELEMENT_COLOR[s.players[spotlight.p]!.element] }}>
            {spotlight.kind === 'skill' && (
              <svg className={styles.rays} viewBox="-100 -100 200 200" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <path key={i} transform={`rotate(${30 * i})`} d={i % 3 ? 'M-2 -52 0 -78 2 -52Z' : 'M-4 -58 0 -96 4 -58Z'} />
                ))}
                <circle r={64} fill="none" stroke="currentColor" strokeDasharray="1 4" />
              </svg>
            )}
            <div className={styles.spotArt}>
              <CardArt id={splitFace(spotlight.face)[0]} alt="" eager />
              {splitFace(spotlight.face)[1] === 'reversed' && <span className={styles.spotRev}>▼</span>}
            </div>
            <div className={styles.spotText}>
              <strong>{t(`face.${spotlight.face}.name`)}</strong>
              <span>
                {t(`card.${splitFace(spotlight.face)[0]}`)} · {t(`side.${splitFace(spotlight.face)[1]}`)}
              </span>
            </div>
          </div>
        )}
        {dice && (
          <div key={dice.n} className={styles.dice} title={t('game.dice')}>
            {(dice.dice.length && dice.mode !== 'slowed' ? dice.dice : [dice.value]).map((value, i) => (
              <FateDie key={i} value={value} low={value !== dice.value} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Opposite faces repeat on the three-value fate die. Rest on the actual roll. */
function FateDie({ value, low }: { value: number; low: boolean }) {
  return (
    <span className={low ? `${styles.die} ${styles.dieLow}` : styles.die} role="img" aria-label={String(value)}>
      <span className={styles.cube} aria-hidden="true">
        {['rotateY(0deg)', 'rotateX(90deg)', 'rotateY(90deg)', 'rotateY(180deg)', 'rotateX(-90deg)', 'rotateY(-90deg)'].map((turn, i) => {
          const dots = (value - 1 + i) % 3 + 1;
          return (
            <span className={styles.facet} key={turn} style={{ transform: `${turn} translateZ(var(--half))` }}>
              {dots > 1 && <><i /><i /></>}
              {dots !== 2 && <b />}
            </span>
          );
        })}
      </span>
    </span>
  );
}
