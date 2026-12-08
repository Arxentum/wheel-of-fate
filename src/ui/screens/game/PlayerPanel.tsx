import { FOREVER, faceKey, roundOrder, signOf, type GameState, type PlayerId } from '../../../engine';
import { ELEMENT_COLOR } from '../../art/colors';
import { CardArt } from '../../components/CardArt';
import { Piece } from '../../components/Piece';
import { renderFace } from '../../game/cardText';
import { signName } from '../../game/logText';
import { useLang } from '../../hooks/useLang';
import type { FloatSpec } from '../../game/tableFx';
import { activeStatuses, statusDesc, tagFor, type T } from './shared';
import type { Floater } from './useTableFx';
import styles from './Game.module.css';

interface Props {
  s: GameState;
  id: PlayerId;
  /** Player whose turn it is. */
  active: boolean;
  /** Can be picked as the target of the action being chosen. */
  targetable?: boolean;
  onTarget?: () => void;
  onViewCharacter: () => void;
  /** Notes floating up from this panel right now ("+2 FP", "Slowed"). */
  floaters?: Floater[];
}

const sign = (n: number) => (n > 0 ? '+' : '−');

function floatText(t: T, spec: FloatSpec): { text: string; tone: 'gain' | 'loss' | 'good' | 'bad' | 'lap' | 'trap' | 'cards' } {
  switch (spec.kind) {
    case 'fp':
      return { text: `${sign(spec.n)}${Math.abs(spec.n)} ${t('game.fp')}`, tone: spec.n > 0 ? 'gain' : 'loss' };
    case 'cards':
      return { text: `${sign(spec.n)}${t('game.cards', { n: Math.abs(spec.n) })}`, tone: 'cards' };
    case 'status':
      return { text: t(`status.${spec.status}`), tone: spec.status === 'shielded' ? 'good' : 'bad' };
    case 'lap':
      return { text: t('float.lap', { lap: spec.lap }), tone: 'lap' };
    case 'trap':
      return { text: t(`trap.${spec.trap}`), tone: 'trap' };
    case 'blocked':
      return { text: t('float.blocked'), tone: 'good' };
  }
}

export function PlayerPanel({ s, id, active, targetable = false, onTarget, onViewCharacter, floaters = [] }: Props) {
  const { t, lang } = useLang();
  const p = s.players[id]!;
  const finish = s.config.finish;
  const lap = Math.min(s.config.laps, Math.floor(p.progress / 12) + 1);
  const finished = p.progress >= finish;
  const first = roundOrder(s)[0] === id;
  const face = faceKey(p.major, p.orientation);
  const skill = renderFace(lang, s.config.balance, s.players.length, face);
  const cooldown = p.lastSkillTurn !== null && p.lastSkillTurn >= p.turnNo - (active ? 1 : 0);
  const used = p.major === 'world' && p.onceUsed[p.orientation];
  const { statuses, immune } = activeStatuses(s, id);
  // "You" stays by the name; who else plays a seat (computer, player) goes on the bottom line.
  const you = p.controller === 'human' && s.players.filter((x) => x.controller === 'human').length === 1;

  return (
    <article
      className={[styles.player, active ? styles.playerActive : '', targetable ? styles.playerTarget : ''].filter(Boolean).join(' ')}
      aria-label={t(`player.${p.element}`)}
      data-player={p.element}
    >
      <span className={styles.playerBar} style={{ background: ELEMENT_COLOR[p.element] }} />
      {floaters.length > 0 && (
        <div className={styles.floaters} aria-hidden="true">
          {floaters.map((f, i) => {
            const { text, tone } = floatText(t, f.spec);
            return (
              <span key={f.id} className={`${styles.floater} ${styles[`float_${tone}`]}`} style={{ ['--i' as string]: i }}>
                {text}
              </span>
            );
          })}
        </div>
      )}
      {/* The character card, face up in front of the player (upside down while reversed). */}
      <span className={styles.seatCard} data-side={p.orientation} aria-hidden="true">
        <CardArt id={p.major} alt="" />
      </span>

      <div className={styles.seatBody}>
      <header className={styles.playerHead}>
        <Piece element={p.element} size={24} active={active} />
        <span className={styles.playerName}>{t(`player.${p.element}`)}</span>
        {you && <span className={styles.playerTag}>{t('tag.you')}</span>}
        {targetable && onTarget && (
          <button type="button" className={styles.targetButton} onClick={onTarget}>
            {t('game.chooseThis')}
          </button>
        )}
        <span className={styles.headStats}>
          <span className={styles.fpValue} title={t('game.fpTitle')}>
            <svg viewBox="0 0 20 20" width={15} height={15} aria-hidden="true">
              <circle cx={10} cy={10} r={8} fill="var(--earth)" stroke="var(--ink)" strokeWidth={2.2} />
              <circle cx={10} cy={10} r={4} fill="none" stroke="var(--ink)" strokeWidth={1.4} />
            </svg>
            {p.fp}
          </span>
          <span className={styles.handCount} title={t('game.handTitle')}>
            <span className={styles.miniBack} aria-hidden="true" />
            {p.hand.length}
          </span>
        </span>
      </header>

      <div className={styles.charRow}>
      <button type="button" className={styles.character} onClick={onViewCharacter} title={t('game.viewCard')}>
        <span className={styles.charSide} data-side={p.orientation}>
          {p.orientation === 'upright' ? '▲' : '▼'}
        </span>
        <span className={styles.charName}>{t(`card.${p.major}`)}</span>
        <span className={styles.charFace}>{skill.name}</span>
        <span className={used ? styles.skillUsed : cooldown ? styles.skillCool : styles.skillReady}>
          {used ? t('game.skillUsed') : cooldown ? t('game.skillCooldown') : t('game.skillReady')}
        </span>
      </button>
      </div>

      <div className={styles.seatWhere}>
        <span className={styles.sign}>{signName(t, signOf(p.progress))}</span>
        <span>{finished ? t('game.finished') : t('game.lap', { lap, laps: s.config.laps })}</span>
        {!you && (
          // Who plays this seat, as an icon: a screen for the computer, a person for another player.
          <span className={styles.seatWho} role="img" aria-label={tagFor(t, s, id)} title={tagFor(t, s, id)}>
            <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
              {p.controller === 'computer' ? (
                <path d="M2 3 H14 V11 H2 Z M5.5 14.5 H10.5 M8 11 V14.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
              ) : (
                <path d="M8 2.2 A2.8 2.8 0 1 1 7.99 2.2 Z M2.5 14.5 C3.2 10.2 12.8 10.2 13.5 14.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
              )}
            </svg>
          </span>
        )}
        {first && (
          <span className={styles.firstMark} title={t('game.firstPlayer')}>
            {t('game.firstShort')}
          </span>
        )}
        {(statuses.length > 0 || immune) && (
          // A tap opens the character card with every status explained (no hover on a tablet).
          <button type="button" className={styles.statuses} onClick={onViewCharacter} title={t('game.viewCard')}>
            {statuses.map((st) => (
              <span key={st.kind} className={st.kind === 'shielded' ? styles.statusGood : styles.statusBad} title={statusDesc(t, s, st.kind, st.amount)}>
                {t(`status.${st.kind}`)}
                {/* During your own turn, mark what only starts next turn. Off turn, everything shown is for your next turn. */}
                {active && st.kind !== 'shielded' && st.until < FOREVER && st.from > p.turnNo && <small>{t('game.statusNext')}</small>}
              </span>
            ))}
            {immune && (
              <span className={styles.statusGood} title={statusDesc(t, s, 'trapImmune')}>
                {t('status.trapImmune')}
              </span>
            )}
          </button>
        )}
      </div>
      </div>
    </article>
  );
}
