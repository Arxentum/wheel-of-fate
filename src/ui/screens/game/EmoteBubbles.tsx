import { VIEW } from '../../components/boardGeometry';
import { EmoteFace } from '../../fx/EmoteFace';
import { useLang } from '../../hooks/useLang';
import type { Bubble } from './useFx';
import styles from './Game.module.css';

/** Emote bubbles over the pieces (inside the board's box, positioned in percent). */
export function EmoteBubbles({ bubbles }: { bubbles: readonly Bubble[] }) {
  const { t } = useLang();
  const left = (x: number) => `clamp(68px, ${((x - VIEW.x) / VIEW.w) * 100}%, 100% - 68px)`;
  const top = (y: number) => `${((y - VIEW.y) / VIEW.h) * 100}%`;
  return (
    <>
      {bubbles.map((b) => (
        <div
          key={b.id}
          // Near the top of the board the bubble hangs below the piece, so it stays on the board.
          className={b.at[1] < VIEW.y * 0.55 ? `${styles.bubble} ${styles.bubbleBelow}` : styles.bubble}
          style={{ left: left(b.at[0]), top: top(b.at[1]) }}
          role="status"
        >
          <EmoteFace emote={b.emote} size={30} />
          <span>{t(`emote.${b.emote}`)}</span>
        </div>
      ))}
    </>
  );
}
