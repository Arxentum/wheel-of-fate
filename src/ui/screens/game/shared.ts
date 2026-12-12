import { useSyncExternalStore } from 'react';
import { statusOf, type Action, type CardId, type CardUid, type GameState, type PlayerId, type StatusKind } from '../../../engine';
import type { GameController, GameView } from '../../game/controller';
import type { MessageKey, Params } from '../../../i18n';

export type T = (key: MessageKey, params?: Params) => string;

/** Local UI state of the game screen: what the human is in the middle of choosing. */
export type UiMode =
  | { kind: 'idle' }
  /** A hand card opened to choose its side (and fuel or target). */
  | { kind: 'inspect'; card: CardUid }
  /** A card shown full size, read only (characters). */
  | { kind: 'view'; id: CardId; turned: boolean; owner?: PlayerId }
  /** The skill was picked; a target, sign or discard may still be needed. */
  | { kind: 'skill' }
  /** Several actions differ only by target: pick the player. */
  | { kind: 'target'; actions: Action[] };

export function useGameView(c: GameController): GameView {
  return useSyncExternalStore(c.subscribe, c.getView);
}

/** Whether a player label should say "You" (one human at the table) or name the seat. */
export function humansOf(s: GameState): PlayerId[] {
  return s.players.filter((p) => p.controller === 'human').map((p) => p.id);
}

export function tagFor(t: T, s: GameState, id: PlayerId): string {
  const p = s.players[id]!;
  if (p.controller === 'computer') return t('tag.computer');
  return humansOf(s).length === 1 ? t('tag.you') : t('tag.human');
}

/** Target of an action, if any. */
export function targetOf(a: Action): PlayerId | undefined {
  if (a.type === 'playMinor' || a.type === 'playCourt') return a.target;
  if (a.type === 'useSkill') return a.choice?.target;
  if (a.type === 'conjurePlay') return a.play?.target;
  return undefined;
}

/** Why an option is greyed out, with the game's own costs and trap reach. */
export function reasonText(t: T, s: GameState, reason: string | undefined): string | undefined {
  if (!reason) return undefined;
  const b = s.config.balance;
  const n = reason === 'cannotReroll' ? b.rerollCost : reason === 'cannotBoost' ? b.boostCost : reason === 'cannotFlip' ? b.flipCost : 0;
  return t(`reason.${reason}` as MessageKey, { n, reach: b.trapReach > 0 ? b.trapReach : 12 });
}

const STATUS_ORDER: StatusKind[] = ['shielded', 'wrongTurn', 'rooted', 'stunned', 'slowed', 'silenced', 'drained'];

/** The statuses a player has now (still to come or running), and whether traps cannot touch them. */
export function activeStatuses(s: GameState, id: PlayerId) {
  const p = s.players[id]!;
  const statuses = STATUS_ORDER.map((k) => statusOf(p, k)).filter((st): st is NonNullable<typeof st> => !!st && st.until >= p.turnNo);
  const immune = p.trapImmuneTurn !== null && p.trapImmuneTurn >= p.turnNo;
  return { statuses, immune };
}

/** A status's description, with the Wrong Turn distance filled in. */
export function statusDesc(t: T, s: GameState, kind: StatusKind | 'trapImmune', amount?: number): string {
  return t(`status.${kind}.desc` as MessageKey, { n: amount ?? s.config.balance.cards['fool.reversed']?.back ?? 2 });
}

/** Skill availability is also shown in the full card view on touch screens. */
export function characterSkill(t: T, s: GameState, id: PlayerId, active: boolean) {
  const p = s.players[id]!;
  const cooldown = p.lastSkillTurn !== null && p.lastSkillTurn >= p.turnNo - (active ? 1 : 0);
  const used = p.major === 'world' && p.onceUsed[p.orientation];
  const state = used ? t('game.skillUsed') : cooldown ? t('game.skillCooldown') : t('game.skillReady');
  return { state, ready: !used && !cooldown };
}
