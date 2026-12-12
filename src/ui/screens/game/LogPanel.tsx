import { useState } from 'react';
import type { GameEvent, GameState, PlayerId } from '../../../engine';
import { ElementIcon } from '../../components/ElementIcon';
import { ELEMENT_COLOR } from '../../art/colors';
import type { LogItem } from '../../game/controller';
import { describeEvent, playerName } from '../../game/logText';
import { useLang } from '../../hooks/useLang';
import styles from './Game.module.css';

const MAX_ITEMS = 400;
const FILTER_KEY = 'wof.logKey';
const OPEN_KEY = 'wof.logOpen';
/** Lines standing in the folded log. */
const LATEST = 3;

/** Events worth seeing when only the key events are shown. */
function isKey(e: GameEvent): boolean {
  switch (e.t) {
    case 'play':
    case 'trapPlace':
    case 'trapTrigger':
    case 'status':
    case 'shieldBlock':
    case 'lap':
    case 'finalRound':
    case 'gameOver':
    case 'steal':
      return true;
    case 'move':
      return e.cause !== 'move';
    default:
      return false;
  }
}

/** The player a line is about (its colour bar). */
function who(e: GameEvent): PlayerId | undefined {
  if (e.t === 'steal') return e.to;
  if (e.t === 'trapPlace' || e.t === 'trapExpire') return e.trap.owner;
  return 'p' in e ? e.p : undefined;
}

/** Good or bad news for that player: ▲ / ▼ at the start of the line. */
function tone(e: GameEvent): 'up' | 'down' | undefined {
  if (e.t === 'fp') return e.delta > 0 ? 'up' : e.delta < 0 ? 'down' : undefined;
  if (e.t === 'move') return e.to > e.from ? 'up' : e.to < e.from ? 'down' : undefined;
  if (e.t === 'status') return e.kind === 'shielded' ? 'up' : 'down';
  if (e.t === 'trapTrigger') return e.blocked ? undefined : 'down';
  if (e.t === 'lap' || e.t === 'shieldBlock') return 'up';
  return undefined;
}

function loadFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function saveFlag(key: string, on: boolean): void {
  try {
    window.localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Not saved.
  }
}

/**
 * The game log, newest first: the latest lines stand under the decision panel (the actor's
 * colour on the left of each); "All" opens the whole game, one block per turn.
 */
export function LogPanel({ s, items }: { s: GameState; items: LogItem[] }) {
  const { t } = useLang();
  const [keyOnly, setKeyOnly] = useState(() => loadFlag(FILTER_KEY));
  const [open, setOpen] = useState(() => loadFlag(OPEN_KEY));

  const toggle = () =>
    setKeyOnly((v) => {
      saveFlag(FILTER_KEY, !v);
      return !v;
    });
  const fold = () =>
    setOpen((v) => {
      saveFlag(OPEN_KEY, !v);
      return !v;
    });

  const shown = items.slice(-MAX_ITEMS);
  const line = ({ id, event }: LogItem) => {
    if (event.t === 'turnStart') return null;
    if (open && keyOnly && !isKey(event)) return null;
    const text = describeEvent(t, s, event);
    if (!text) return null;
    const important = event.t === 'play' || event.t === 'trapTrigger' || event.t === 'finalRound' || event.t === 'gameOver';
    const p = who(event);
    return (
      <p
        key={id}
        className={important ? `${styles.logLine} ${styles.logStrong}` : styles.logLine}
        style={p !== undefined ? { ['--who' as string]: ELEMENT_COLOR[s.players[p]!.element] } : undefined}
        data-tone={tone(event)}
      >
        {p !== undefined && <ElementIcon className={styles.logIcon} element={s.players[p]!.element} size={14} />}
        {text}
      </p>
    );
  };

  let body: React.ReactNode;
  if (!open) {
    // The latest lines (CSS shows fewer on short screens).
    const latest: React.ReactNode[] = [];
    for (let i = shown.length - 1; i >= 0 && latest.length < LATEST; i--) {
      const row = line(shown[i]!);
      if (row) latest.push(row);
    }
    body = latest;
  } else {
    // Every turn, newest first, each under its heading.
    const turns: { head: LogItem | null; rows: LogItem[] }[] = [{ head: null, rows: [] }];
    for (const item of shown) {
      if (item.event.t === 'turnStart') turns.push({ head: item, rows: [] });
      else turns.at(-1)!.rows.push(item);
    }
    body = turns
      .reverse()
      .map(({ head, rows }, k) => (
        <div key={head?.id ?? `start-${k}`}>
          {head && head.event.t === 'turnStart' && (
            <div className={styles.logHead}>
              <i style={{ background: ELEMENT_COLOR[s.players[head.event.p]!.element] }} />
              {t('log.turnHeading', { round: head.event.round, player: playerName(t, s, head.event.p) })}
            </div>
          )}
          {[...rows].reverse().map(line)}
        </div>
      ));
  }

  return (
    <section className={open ? `${styles.log} ${styles.logOpen}` : styles.log} aria-label={t('game.log')}>
      <div className={styles.logTools}>
        <h2>{t('game.log')}</h2>
        {open && (
          <button type="button" className={keyOnly ? `${styles.logFilter} ${styles.logFilterOn}` : styles.logFilter} aria-pressed={keyOnly} onClick={toggle}>
            {t('game.logKey')}
          </button>
        )}
        <button type="button" className={styles.logFilter} aria-expanded={open} onClick={fold}>
          {open ? t('game.logLess') : t('game.logMore')}
        </button>
      </div>
      <div className={styles.logList} aria-live="polite">
        {body}
      </div>
    </section>
  );
}
