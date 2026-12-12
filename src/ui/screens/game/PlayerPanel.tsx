import { FOREVER, faceKey, roundOrder, signOf, type GameState, type MajorId, type PlayerId } from '../../../engine';
import { ELEMENT_COLOR } from '../../art/colors';
import { cardArtUrl } from '../../components/CardArt';
import { ElementIcon } from '../../components/ElementIcon';
import { renderFace } from '../../game/cardText';
import { signName } from '../../game/logText';
import { useLang } from '../../hooks/useLang';
import type { FloatSpec } from '../../game/tableFx';
import { activeStatuses, characterSkill, statusDesc, tagFor, type T } from './shared';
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

// Portrait windows in the 390 x 503 prints, preserving the character's own proportions.
const PORTRAITS: Record<MajorId, string> = {
  fool: '72 0 220 132', magician: '36 5 301 181', highPriestess: '82 42 226 136',
  empress: '4 26 284 170', emperor: '71 18 228 137', hierophant: '78 0 277 166',
  lovers: '42 12 305 183', chariot: '80 29 232 139', strength: '14 10 259 155',
  hermit: '44 16 294 176', wheelOfFortune: '35 77 319 191', justice: '86 11 213 128',
  hangedMan: '60 256 268 161', death: '16 17 348 209', temperance: '49 10 290 174',
  devil: '36 10 321 193', tower: '51 12 251 151', star: '24 230 262 157',
  moon: '75 5 245 147', sun: '64 9 283 170', judgement: '16 10 274 164', world: '74 57 244 146',
};

// Suppress fragments of props outside the portrait without modifying the source plates.
const MASKS: Partial<Record<MajorId, string>> = {
  chariot: 'path("M137 25H253V119L271 166V185H119V166L137 119Z")',
  highPriestess: 'path("M133 30H262V104L287 164V185H104V164L133 104Z")',
  emperor: 'inset(0 26% 0 27%)',
  justice: 'inset(0 26% 0 26%)',
  star: 'path("M0 220H148L189 273H310V400H0Z")',
  tower: 'path("M90 0H264V96L224 166H120L90 96Z")',
  world: 'path("M150 63H249V115L274 174L279 211H115V177L150 117Z")',
};

export function PlayerPanel({ s, id, active, targetable = false, onTarget, onViewCharacter, floaters = [] }: Props) {
  const { t, lang } = useLang();
  const p = s.players[id]!;
  const finish = s.config.finish;
  const lap = Math.min(s.config.laps, Math.floor(p.progress / 12) + 1);
  const finished = p.progress >= finish;
  const first = roundOrder(s)[0] === id;
  const face = faceKey(p.major, p.orientation);
  const skill = renderFace(lang, s.config.balance, s.players.length, face);
  const { statuses, immune } = activeStatuses(s, id);
  const { state, ready } = characterSkill(t, s, id, active);
  const name = t(`card.${p.major}`);
  const location = signName(t, signOf(p.progress));
  const progress = finished ? t('game.finished') : t('game.lap', { lap, laps: s.config.laps });
  const side = t(`side.${p.orientation}`);
  const details = [tagFor(t, s, id), name, side, skill.name, state, location, progress, first && t('game.firstPlayer')].filter(Boolean).join(' · ');
  const you = p.controller === 'human' && s.players.filter((x) => x.controller === 'human').length === 1;

  return (
    <article
      className={[styles.player, active ? styles.playerActive : '', targetable ? styles.playerTarget : ''].filter(Boolean).join(' ')}
      aria-label={t(`player.${p.element}`)}
      data-player={p.element}
      style={{ ['--seat' as string]: ELEMENT_COLOR[p.element] }}
    >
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
      <button type="button" className={styles.character} onClick={onViewCharacter}
        aria-label={`${t('game.viewCard')} · ${details}`} title={details}>
        <span className={styles.portrait} aria-hidden="true">
          <svg viewBox={PORTRAITS[p.major]} data-side={p.orientation}>
            <image style={{ clipPath: MASKS[p.major] }} href={cardArtUrl(p.major, 2)} width={390} height={503} />
          </svg>
          {first && <i className={styles.firstMark} title={t('game.firstPlayer')} />}
        </span>
        <span className={styles.playerHead}>
          <ElementIcon element={p.element} size={13} />
          {t(`player.${p.element}`)}
          {you && <span>· {t('tag.you')}</span>}
        </span>
        <span className={styles.charName}>
          <span className={styles.charSide} data-side={p.orientation} title={side}>
            {p.orientation === 'upright' ? '▲' : '▼'}
          </span>
          {name}
        </span>
        <span className={styles.seatWhere} title={progress}>{location} · {finished ? t('game.finished') : `${lap}/${s.config.laps}`}</span>
        <span className={styles.headStats}>
          <span className={styles.fpValue} title={t('game.fpTitle')}>
            <svg viewBox="0 0 20 20" width={14} height={14} aria-hidden="true">
              <circle cx={10} cy={10} r={8} fill="var(--earth)" stroke="var(--ink)" strokeWidth={2} />
              <circle cx={10} cy={10} r={4} fill="none" stroke="var(--ink)" strokeWidth={1.3} />
            </svg>
            {p.fp} <span>{t('game.fp')}</span>
          </span>
          <span className={styles.handCount} title={t('game.handTitle')}>
            <i className={styles.miniBack} aria-hidden="true" />
            {p.hand.length}
          </span>
        </span>
        <span className={ready ? styles.skillReady : styles.skillCool} title={state} />
      </button>
      {targetable && onTarget && (
        <button type="button" className={styles.targetButton} onClick={onTarget}>
          {t('game.chooseThis')}
        </button>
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
    </article>
  );
}
