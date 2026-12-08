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
    <div className={styles.game}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <span className={styles.brandDots} aria-hidden="true">
            <i style={{ background: 'var(--fire)' }} />
            <i style={{ background: 'var(--earth)' }} />
            <i style={{ background: 'var(--water)' }} />
          </span>
          <span className={styles.brandName}>{t('app.title')}</span>
        </div>
        <div className={styles.roundInfo}>
          <span className={styles.round}>{t('game.round', { n: round })}</span>
          <span className={styles.lapsGoal}>{t('game.goal', { laps: s.config.laps })}</span>
          {s.finalRound && !s.result && <span className={styles.finalBadge}>{t('game.finalRound')}</span>}
        </div>
        <div className={styles.controls}>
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
            title={t('game.skipTitle')}
          >
            {t('game.skip')}
          </Button>
          <SoundButton />
          <Button size="sm" onClick={() => openRules(true)} title={t('game.rulesTitle')}>
            {t('game.rules')}
          </Button>
          <LangSwitch compact />
          {confirmLeave ? (
            <Button size="sm" variant="danger" onClick={onNewGame}>
              {t('game.confirmLeave')}
            </Button>
          ) : (
            <Button size="sm" onClick={() => (over ? onNewGame() : setConfirmLeave(true))}>
              {t('game.newGame')}
            </Button>
          )}
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.mainGrid}>
        {/* The table: the board, and the hand in its tray in front of it. */}
        <div className={styles.table}>
          <BoardOrnament />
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
            spotlight={v.spotlight}
            dice={v.dice}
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
            <Coach s={v.latest} active={actNow} />
            <DecisionPanel
              c={c}
              v={v}
              ui={ui}
              setUi={setUi}
              selected={selected}
              setSelected={setSelected}
              onShowResults={over && !overOpen ? () => setOverOpen(true) : undefined}
              extra={<EmoteButton disabled={v.viewer === null} onSend={(e) => v.viewer !== null && cardFx.sendEmote(v.viewer, e)} />}
            />
            <LogPanel s={s} items={v.log} />
          </div>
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

/** A constructivist corner beside the board: a red quarter disc, yellow bars and a thin compass line. */
function BoardOrnament() {
  return (
    <svg className={styles.ornament} viewBox="0 0 120 120" aria-hidden="true">
      <path d="M120 0 H64 A56 56 0 0 0 120 56 Z" fill="var(--fire)" />
      <rect x={14} y={0} width={40} height={8} fill="var(--earth)" />
      <rect x={112} y={66} width={8} height={40} fill="var(--earth)" />
      <circle cx={92} cy={28} r={44} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <path d="M40 80 L104 16 M96 16 H104 V24" fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <path d="M22 98 H38 M30 90 V106" stroke="var(--ink)" strokeWidth={1.5} />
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
