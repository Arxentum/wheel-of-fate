import { WheelMark } from '../../components/WheelMark';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardDef, isSuit, type Action, type CardUid } from '../../../engine';
import { Button, Segmented } from '../../components/controls';
import { LangSwitch } from '../../components/LangSwitch';
import { SoundButton } from '../../components/SoundButton';
import { EmoteButton } from '../../components/EmoteButton';
import { useFx } from './useFx';
import { saveSpeed } from '../../game/speedStore';
import { useGameSound, useMusicScene } from '../../audio/useSound';
import type { GameController, Speed } from '../../game/controller';
import { cardSideOption, skillOption } from '../../game/options';
import { useLang } from '../../hooks/useLang';
import { BoardStage } from './BoardStage';
import { DecisionPanel } from './DecisionPanel';
import { Hand } from './Hand';
import { LogPanel } from './LogPanel';
import { CardInspector, CardViewer, GameOver, Handoff } from './Overlays';
import { PlayerPanel } from './PlayerPanel';
import { Reference } from './Reference';
import { TurnBanner } from './TurnBanner';
import { RaceTrack } from './RaceTrack';
import { Coach } from './Coach';
import { useTableFx } from './useTableFx';
import { turnOnScreen } from '../../game/tableFx';
import { movePreviewFor } from '../../game/movePreview';
import { targetOf, useGameView, type UiMode } from './shared';
import styles from './Game.module.css';

interface Props {
  controller: GameController;
  seed: string;
  onNewGame: () => void;
  onRematch: () => void;
}

export function Game({ controller: c, seed, onNewGame, onRematch }: Props) {
  const { t } = useLang();
  const v = useGameView(c);
  const s = v.shown;
  const [ui, setUi] = useState<UiMode>({ kind: 'idle' });
  const [selected, setSelected] = useState<CardUid[]>([]);
  const [overOpen, setOverOpen] = useState(true);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  // The playback waits while the rules are open, and while the player has paused it.
  const [held, setHeld] = useState(false);
  const openRules = (on: boolean) => setRulesOpen(on);
  useEffect(() => c.setPaused(rulesOpen || held), [c, rulesOpen, held]);

  // A new decision (or a new playback) clears what was being chosen.
  const decisionKey = `${v.latest.pending?.kind ?? 'none'}-${v.latest.pending?.player ?? -1}-${v.log.length}`;
  const actNow = c.canAct();
  useEffect(() => {
    setUi((u) => (u.kind === 'view' ? u : { kind: 'idle' }));
    setSelected([]);
  }, [decisionKey]);

  const d = actNow ? v.latest.pending : null;
  const skill = d?.kind === 'chooseAction' ? skillOption(v.latest, d.player) : null;
  const discardMode = d?.kind === 'discardToLimit' || (ui.kind === 'skill' && skill?.ok && skill.pick === 'discard');
  const playMode = d?.kind === 'chooseAction' ? ui.kind === 'idle' || ui.kind === 'inspect' : d?.kind === 'conjure';

  const act = (a: Action) => {
    setUi({ kind: 'idle' });
    setSelected([]);
    c.act(a);
  };

  // Hand clicks: open a card to play it, or select cards to discard.
  const playable = useMemo(() => {
    const ok = new Set<CardUid>();
    if (!playMode || !d) return ok;
    for (const uid of v.latest.players[d.player]!.hand) {
      if (d.kind === 'conjure' && !isSuit(cardDef(uid))) continue;
      if (cardSideOption(v.latest, uid, 'upright').ok || cardSideOption(v.latest, uid, 'reversed').ok) ok.add(uid);
    }
    return ok;
  }, [playMode, d, v.latest]);

  const onCard = (uid: CardUid) => {
    if (discardMode) {
      setSelected((cur) => (cur.includes(uid) ? cur.filter((x) => x !== uid) : [...cur, uid]));
      return;
    }
    if (playMode) setUi({ kind: 'inspect', card: uid });
  };

  const handHint = !actNow
    ? null
    : discardMode
      ? t('decide.handDiscardHint')
      : playMode
        ? d?.kind === 'conjure'
          ? t('decide.conjureHint')
          : t('decide.playCardHint')
        : null;

  // Targets can also be picked on the player panels.
  const targetActions: Action[] =
    ui.kind === 'target' ? ui.actions : ui.kind === 'skill' && skill?.ok && skill.pick === 'target' ? skill.actions : [];
  const targetOfPlayer = (id: number) => targetActions.find((a) => targetOf(a) === id);

  // Signs for a trap.
  const signChoices = ui.kind === 'skill' && skill?.ok && skill.pick === 'sign' ? skill.choices.map((ch) => ch.sign!) : [];

  const over = v.latest.result && !v.busy;
  const round = s.round;
  // Whose turn the playback has reached (the panels' numbers follow a little later).
  const eventKind = v.busy ? v.log.at(-1)?.event.t : undefined;
  const turnNow = s.result ? null : (turnOnScreen(v.log.map((i) => i.event))?.p ?? s.turn.player);
  useGameSound(c);
  const fx = useTableFx(c);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardFx = useFx(c, stageRef);
  useMusicScene(over ? 'menu' : s.finalRound ? 'final' : 'game');
  // Playback starts once the sounds and table effects above are listening.
  useEffect(() => c.start(), [c]);
  useShortcuts();

  return (
    <div className={styles.game} data-paused={held || rulesOpen} style={{ ['--speed' as string]: v.speed }}>
      <main className={styles.main}>
        <div className={styles.mainGrid}>
          {/* The full-height table shares coordinates with effects and emotes. */}
          <div className={styles.table}>
            <button type="button" className={styles.rules} onClick={() => openRules(true)} title={t('game.rulesTitle')}>
              {t('game.rules')}
              <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <circle cx="14" cy="14" r="13" />
                <path d="M14 11 7 9V17L14 19 21 17V9L14 11V19" />
              </svg>
            </button>
            {held && (
              <p className={styles.heldBadge} role="status">
                {t('game.paused')}
              </p>
            )}
            {fx.banner && <TurnBanner s={v.latest} banner={fx.banner} />}
            <BoardStage
              s={s}
              activePlayer={turnNow}
              fx={cardFx.items}
              movePreview={d?.kind === 'move' ? movePreviewFor(v.latest, d.player) : null}
              bubbles={cardFx.bubbles}
              stageRef={stageRef}
              pieces={v.pieces}
              spotlight={eventKind === 'play' && v.moving === null ? v.spotlight : null}
              dice={eventKind === 'roll' || eventKind === 'effectRoll' ? v.dice : null}
              selectable={signChoices}
              onSelectSign={signChoices.length ? (sign) => act({ type: 'useSkill', choice: { sign } }) : undefined}
            />
            <Hand
              s={s}
              viewer={v.viewer}
              clickable={(uid) => (discardMode ? true : playable.has(uid))}
              dimmed={(uid) => !!playMode && !playable.has(uid)}
              selected={selected}
              onCard={onCard}
              hint={handHint}
            />
          </div>
          {/* Beside the table: the race, the players' seats, the decision and the log. */}
          <div className={styles.rail}>
            <header>
              <div className={styles.brand}>
                <h1>{t('app.title')}</h1>
                <WheelMark className={styles.mark} />
              </div>
              <div className={styles.roundInfo}>
                <span>{t('game.round', { n: String(round).padStart(2, '0') })}</span>
                {s.finalRound && !s.result && <span className={styles.finalBadge}>{t('game.finalRound')}</span>}
                <span className={styles.lapsGoal}>{t('game.goal', { laps: s.config.laps })}</span>
              </div>
            </header>
            <RaceTrack s={s} pieces={v.pieces} active={turnNow} />
            <div className={styles.players} data-count={s.players.length}>
              {s.order.map((id) => {
                const target = targetOfPlayer(id);
                return (
                  <PlayerPanel
                    key={id}
                    s={s}
                    id={id}
                    active={turnNow === id}
                    targetable={!!target}
                    onTarget={target ? () => act(target) : undefined}
                    onViewCharacter={() => setUi({ kind: 'view', id: s.players[id]!.major, turned: s.players[id]!.orientation === 'reversed', owner: id })}
                    floaters={fx.floaters.filter((f) => f.p === id)}
                  />
                );
              })}
            </div>
            <div className={styles.lower}>
              <DecisionPanel
                c={c}
                v={v}
                ui={ui}
                setUi={setUi}
                selected={selected}
                setSelected={setSelected}
                onShowResults={over && !overOpen ? () => setOverOpen(true) : undefined}
                extra={<EmoteButton disabled={v.viewer === null} onSend={(e) => v.viewer !== null && cardFx.sendEmote(v.viewer, e)} />}
                footer={<Coach s={v.latest} active={actNow} />}
              />
              <LogPanel s={s} items={v.log} />
            </div>
            <footer className={styles.controls}>
              <span className={styles.controlLabel}>{t('game.speed')}</span>
              <Segmented<Speed>
                size="sm"
                label={t('game.speed')}
                value={v.speed}
                onChange={(sp) => {
                  c.setSpeed(sp);
                  saveSpeed(sp);
                }}
                options={[1, 2, 4].map((n) => ({ value: n as Speed, label: `${n}×` }))}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setHeld((h) => !h)}
                pressed={held}
                label={held ? t('game.resume') : t('game.pause')}
                title={held ? t('game.resume') : t('game.pause')}
                shortcut="p"
              >
                <PauseIcon held={held} />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setHeld(false);
                  c.skip();
                }}
                disabled={!v.busy || v.handoffTo !== null}
                label={t('game.skip')}
                title={t('game.skipTitle')}
              >
                <svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true">
                  <path d="M1 2 9 8 1 14Z M9 2 17 8 9 14Z" fill="currentColor" />
                </svg>
              </Button>
              <SoundButton />
              <LangSwitch compact />
              {confirmLeave ? (
                <Button size="sm" variant="danger" onClick={onNewGame}>
                  {t('game.confirmLeave')}
                </Button>
              ) : (
                <Button size="sm" title={t('game.newGame')} label={t('game.newGame')} onClick={() => (over ? onNewGame() : setConfirmLeave(true))}>
                  <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
                    <path d="M3 8A7.5 7.5 0 1 1 3 13M3 2V8H9" stroke="currentColor" strokeWidth="2" fill="none" />
                  </svg>
                  <span>{t('game.newGame')}</span>
                </Button>
              )}
            </footer>
          </div>
        </div>
      </main>

      {ui.kind === 'inspect' && actNow && (
        <CardInspector s={v.latest} card={ui.card} onClose={() => setUi({ kind: 'idle' })} onPlay={act} />
      )}
      {ui.kind === 'view' && (
        <CardViewer s={s} id={ui.id} turned={ui.turned} owner={ui.owner} onClose={() => setUi({ kind: 'idle' })} />
      )}
      {v.handoffTo !== null && !v.busy && <Handoff s={v.latest} to={v.handoffTo} onReady={() => c.takeOver()} onLeave={onNewGame} />}
      {rulesOpen && <Reference s={v.latest} onClose={() => openRules(false)} />}
      {over && overOpen && (
        <GameOver s={v.latest} seed={seed} events={v.log.map((i) => i.event)} onAgain={onRematch} onNew={onNewGame} onClose={() => setOverOpen(false)} />
      )}
    </div>
  );
}

/** Pause (two bars) or play (a triangle), drawn so it does not depend on a font. */
function PauseIcon({ held }: { held: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      {held ? <path d="M4 2 L14 8 L4 14 Z" fill="currentColor" /> : <path d="M3 2 H7 V14 H3 Z M9 2 H13 V14 H9 Z" fill="currentColor" />}
    </svg>
  );
}

/**
 * Keyboard: a key presses the button that carries it (data-key), inside the open dialog if
 * there is one; 1–9 open the cards of the hand.
 */
function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key === ' ' ? 'space' : e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : e.key.toLowerCase();
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (!dialog && /^[1-9]$/.test(k)) {
        const slot = document.querySelectorAll('[data-hand-card]')[Number(k) - 1];
        const card = slot?.querySelector<HTMLButtonElement>('button:not([disabled])');
        if (card) {
          e.preventDefault();
          card.click();
        }
        return;
      }
      const button = (dialog ?? document).querySelector<HTMLButtonElement>(`[data-key="${k}"]:not([disabled])`);
      if (button) {
        e.preventDefault();
        button.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
