var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tabletop Encounter Tracker: run a fight without losing the thread.
 *
 * Frame: LayoutHeader (mark, scene, round, undo, end turn) | LayoutContent: who
 * goes next, the battle map, then what the current creature can do and the dice |
 * LayoutPanel end 332: the picked creature and everything that has happened.
 *
 * The map is the interface. Squares you can still reach are lit; click one to
 * walk there. Click a creature to aim at it, then click an action to roll. The
 * roll is checked against armor, damage comes off, the rail, token, panel and log
 * update, and End turn counts down effects and skips anyone who is down.
 *
 * Responsive contract:
 * - >=1120px: rail, map and actions fill the height; creature in the panel.
 * - <1120px: the creature and log follow the actions and the page scrolls.
 * - <760px: the map keeps 31px squares and scrolls to whoever is acting.
 *
 * Container policy: one rail, one map, one tray. Actions are buttons.
 *
 * Color policy: ember is the accent and the monsters' side; the party is teal.
 * Health is green, ochre under half and red under a quarter.
 *
 * Fixture policy: an invented crypt. Dice come from a fixed sequence, so the same
 * clicks always give the same fight.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {BoneIcon, BowArrowIcon, CrownIcon, FlameIcon, FlaskConicalIcon, GhostIcon, HandHeartIcon, ShieldIcon, SkullIcon, SnailIcon, SwordIcon, Undo2Icon, WandSparklesIcon, ZapIcon, type LucideIcon} from 'lucide-react';

// ============= THE CRYPT =============

/** # wall, o pillar, S stone coffin, ~ water, + doorway. One square is 5 feet. */
const ROOM = [
  '##################',
  '#......##........#',
  '#.o..o.##.SS..o..#',
  '#...............~#',
  '+..............~~#',
  '+..............~~#',
  '#.o..o.##.SS..o..#',
  '#......##........#',
  '##################',
];
const WIDE = ROOM[0].length;
const TALL = ROOM.length;
const SQUARE = 58;

type Spot = [x: number, y: number];

const isWalkable = (x: number, y: number) => '.~+'.includes(ROOM[y]?.[x] ?? '#');
const apart = (one: Spot, two: Spot) => Math.max(Math.abs(one[0] - two[0]), Math.abs(one[1] - two[1])) * 5;

// ============= CREATURES =============

type Effect = 'Poisoned' | 'Burning' | 'Slowed' | 'Stunned';

const EFFECTS: {name: Effect; icon: LucideIcon; does: string}[] = [
  {name: 'Poisoned', icon: FlaskConicalIcon, does: 'Rolls twice, keeps the lower'},
  {name: 'Burning', icon: FlameIcon, does: 'Loses 3 at the start of its turn'},
  {name: 'Slowed', icon: SnailIcon, does: 'Walks half as far'},
  {name: 'Stunned', icon: ZapIcon, does: 'Cannot act'},
];

interface Action {
  name: string;
  /** Added to the 20-sided roll. Healing needs no roll. */
  hit: number | null;
  dice: [count: number, sides: number, plus: number];
  reach: number;
  gives?: Effect;
}

interface Creature {
  id: string;
  name: string;
  what: string;
  icon: LucideIcon;
  side: 'party' | 'foes';
  /** Place in the order, highest first. */
  order: number;
  armor: number;
  most: number;
  health: number;
  speed: number;
  spot: Spot;
  effects: {name: Effect; rounds: number}[];
  actions: Action[];
}

const FIRST_CREATURES: Creature[] = [
  {id: 'tobin', name: 'Tobin', what: 'Ranger', icon: BowArrowIcon, side: 'party', order: 22, armor: 15, most: 40, health: 40, speed: 35, spot: [3, 5], effects: [], actions: [{name: 'Longbow', hit: 8, dice: [1, 8, 5], reach: 150}, {name: 'Short sword', hit: 7, dice: [1, 6, 4], reach: 5}]},
  {id: 'warden', name: 'Warden', what: 'Pale keeper of the crypt', icon: CrownIcon, side: 'foes', order: 19, armor: 17, most: 120, health: 88, speed: 30, spot: [10, 4], effects: [], actions: [{name: 'Grave blade', hit: 9, dice: [2, 8, 5], reach: 10}, {name: 'Cold gaze', hit: 7, dice: [2, 6, 0], reach: 60, gives: 'Slowed'}]},
  {id: 'korrin', name: 'Korrin', what: 'Fighter', icon: SwordIcon, side: 'party', order: 17, armor: 18, most: 52, health: 34, speed: 30, spot: [8, 4], effects: [{name: 'Slowed', rounds: 1}], actions: [{name: 'Greatsword', hit: 8, dice: [2, 6, 5], reach: 5}, {name: 'Throw a spear', hit: 7, dice: [1, 8, 5], reach: 60}]},
  {id: 'ghoul', name: 'Ghoul', what: 'Hungry dead', icon: GhostIcon, side: 'foes', order: 14, armor: 12, most: 36, health: 21, speed: 30, spot: [7, 5], effects: [{name: 'Burning', rounds: 2}], actions: [{name: 'Claws', hit: 5, dice: [2, 4, 3], reach: 5, gives: 'Poisoned'}]},
  {id: 'sera', name: 'Sera', what: 'Cleric', icon: HandHeartIcon, side: 'party', order: 12, armor: 16, most: 44, health: 29, speed: 25, spot: [6, 3], effects: [], actions: [{name: 'Heal', hit: null, dice: [2, 8, 4], reach: 60}, {name: 'Mace', hit: 6, dice: [1, 6, 3], reach: 5}]},
  {id: 'guard1', name: 'Guard', what: 'Old soldier', icon: BoneIcon, side: 'foes', order: 10, armor: 13, most: 26, health: 26, speed: 30, spot: [12, 3], effects: [], actions: [{name: 'Rusty spear', hit: 4, dice: [1, 6, 2], reach: 10}]},
  {id: 'maeve', name: 'Maeve', what: 'Wizard', icon: WandSparklesIcon, side: 'party', order: 8, armor: 12, most: 31, health: 11, speed: 30, spot: [4, 4], effects: [{name: 'Poisoned', rounds: 2}], actions: [{name: 'Fire bolt', hit: 7, dice: [3, 10, 0], reach: 120, gives: 'Burning'}, {name: 'Frost ray', hit: 7, dice: [2, 8, 0], reach: 60, gives: 'Slowed'}]},
  {id: 'guard2', name: 'Archer', what: 'Old soldier', icon: SkullIcon, side: 'foes', order: 5, armor: 13, most: 26, health: 14, speed: 30, spot: [13, 6], effects: [], actions: [{name: 'Bone bow', hit: 5, dice: [1, 8, 2], reach: 80}]},
];

/** Monsters read as "the Ghoul"; friends go by name. */
function called(creature: Creature, isFirst = false): string {
  return creature.side === 'party' ? creature.name : \`\${isFirst ? 'The' : 'the'} \${creature.name}\`;
}

interface Roll {
  /** Counts up so the same number still tumbles again. */
  turn: number;
  words: string;
  verdict: string;
  isGood: boolean;
  dice: {sides: number; value: number; isDropped?: boolean}[];
}

interface Game {
  creatures: Creature[];
  round: number;
  active: string;
  picked: string;
  walked: number;
  hasActed: boolean;
  seed: number;
  roll: Roll | null;
  log: {round: number; words: string}[];
}

const FIRST_GAME: Game = {
  creatures: FIRST_CREATURES,
  round: 3,
  active: 'korrin',
  picked: 'warden',
  walked: 0,
  hasActed: false,
  seed: 22,
  roll: {turn: 0, dice: [{sides: 20, value: 14}, {sides: 6, value: 5}, {sides: 6, value: 4}], verdict: 'Hits Korrin for 9', words: '14 + 7 is 21, armor is 18', isGood: true},
  log: [
    {round: 3, words: 'The Warden’s cold gaze slows Korrin for 9'},
    {round: 3, words: 'Tobin hits the Archer for 12'},
    {round: 2, words: 'The Archer misses Tobin'},
    {round: 2, words: 'Maeve burns the Ghoul for 15'},
    {round: 2, words: 'The Guard misses Sera'},
    {round: 2, words: 'Sera heals Korrin for 11'},
    {round: 2, words: 'The Ghoul poisons Maeve for 8'},
    {round: 2, words: 'Korrin hits the Warden for 17'},
    {round: 1, words: 'Korrin hits the Warden for 15'},
  ],
};

/** A fixed sequence of numbers, so nothing here is truly random. */
function rollDie(seed: number, sides: number): [value: number, next: number] {
  const next = (seed * 1103515245 + 12345) % 2147483648;
  return [1 + (Math.floor(next / 65536) % sides), next];
}

const isUp = (creature: Creature) => creature.health > 0;
const has = (creature: Creature, effect: Effect) => creature.effects.some(one => one.name === effect);
const speedOf = (creature: Creature) => (has(creature, 'Slowed') ? Math.floor(creature.speed / 10) * 5 : creature.speed);

function hurt(creature: Creature, amount: number): Creature {
  return {...creature, health: Math.max(0, Math.min(creature.most, creature.health - amount))};
}

/** Every square the acting creature can still walk to. */
function reachable(game: Game, creature: Creature): Map<string, number> {
  const taken = new Set(game.creatures.filter(one => one.id !== creature.id && isUp(one)).map(one => one.spot.join(',')));
  const steps = (speedOf(creature) - game.walked) / 5;
  const found = new Map<string, number>([[creature.spot.join(','), 0]]);
  let edge: Spot[] = [creature.spot];
  for (let step = 1; step <= steps; step += 1) {
    const next: Spot[] = [];
    for (const [x, y] of edge) {
      for (let across = -1; across <= 1; across += 1) {
        for (let down = -1; down <= 1; down += 1) {
          const key = \`\${x + across},\${y + down}\`;
          if (found.has(key) || taken.has(key) || !isWalkable(x + across, y + down)) continue;
          if (across && down && (!isWalkable(x + across, y) || !isWalkable(x, y + down))) continue;
          found.set(key, step * 5);
          next.push([x + across, y + down]);
        }
      }
    }
    edge = next;
  }
  found.delete(creature.spot.join(','));
  return found;
}

/** The living, starting with whoever is acting now. */
function comingUp(game: Game): {creature: Creature; round: number}[] {
  const all = [...game.creatures].sort((one, two) => two.order - one.order);
  const from = all.findIndex(one => one.id === game.active);
  return all.map((_, index) => ({creature: all[(from + index) % all.length], round: game.round + (from + index >= all.length ? 1 : 0)})).filter(one => isUp(one.creature));
}

const diceWords = ([count, sides, plus]: Action['dice']) => \`\${count}d\${sides}\${plus ? \` + \${plus}\` : ''}\`;

/** Why this action cannot be used right now, or null. */
function blockedBy(game: Game, actor: Creature, target: Creature, action: Action): string | null {
  if (has(actor, 'Stunned')) return \`\${called(actor, true)} is stunned\`;
  if (game.hasActed) return 'Already acted this turn';
  const wantsFriend = action.hit === null;
  if (wantsFriend !== (target.side === actor.side)) return wantsFriend ? 'Pick a friend' : 'Pick an enemy';
  if (!wantsFriend && !isUp(target)) return \`\${called(target, true)} is already down\`;
  const far = apart(actor.spot, target.spot);
  return far > action.reach ? \`\${called(target, true)} is \${far} ft away\` : null;
}

function act(game: Game, action: Action): Game {
  const actor = game.creatures.find(one => one.id === game.active);
  const target = game.creatures.find(one => one.id === game.picked);
  if (!actor || !target || blockedBy(game, actor, target, action)) return game;
  let {seed} = game;
  const dice: Roll['dice'] = [];
  const next = (sides: number) => {
    const [value, after] = rollDie(seed, sides);
    seed = after;
    return value;
  };
  let isHit = true;
  let isBest = false;
  let words = '';
  if (action.hit !== null) {
    let face = next(20);
    if (has(actor, 'Poisoned')) {
      const other = next(20);
      dice.push({sides: 20, value: Math.min(face, other)}, {sides: 20, value: Math.max(face, other), isDropped: true});
      face = Math.min(face, other);
    } else dice.push({sides: 20, value: face});
    isBest = face === 20;
    isHit = isBest || (face !== 1 && face + action.hit >= target.armor);
    words = \`\${face} + \${action.hit} is \${face + action.hit}, armor is \${target.armor}\`;
  }
  let amount = 0;
  if (isHit) {
    const [count, sides, plus] = action.dice;
    amount = plus;
    for (let die = 0; die < count * (isBest ? 2 : 1); die += 1) {
      const value = next(sides);
      dice.push({sides, value});
      amount += value;
    }
  }
  const isHeal = action.hit === null;
  const verdict = isHeal ? \`Heals \${called(target)} for \${amount}\` : isHit ? \`\${isBest ? 'Perfect hit on' : 'Hits'} \${called(target)} for \${amount}\` : \`Misses \${called(target)}\`;
  const after = hurt(target, isHeal ? -amount : amount);
  const isDown = !isHeal && isHit && !isUp(after);
  if (action.gives && isHit && !isDown) after.effects = [...after.effects.filter(one => one.name !== action.gives), {name: action.gives, rounds: 2}];
  const line = isHeal && target.id === actor.id ? \`\${called(actor, true)} recovers \${amount}\` : isHeal ? \`\${called(actor, true)} heals \${called(target)} for \${amount}\` : isHit ? \`\${called(actor, true)} hits \${called(target)} for \${amount}\` : \`\${called(actor, true)} misses \${called(target)}\`;
  return {
    ...game,
    seed,
    hasActed: true,
    creatures: game.creatures.map(one => (one.id === target.id ? after : one)),
    roll: {turn: (game.roll?.turn ?? 0) + 1, dice, verdict, words: isHeal ? diceWords(action.dice) : words, isGood: isHit},
    log: [...(isDown ? [{round: game.round, words: \`\${called(target, true)} goes down\`}] : []), {round: game.round, words: line}, ...game.log],
  };
}

function nearestEnemy(creatures: Creature[], actor: Creature): string {
  const others = creatures.filter(one => one.side !== actor.side && isUp(one)).sort((one, two) => apart(actor.spot, one.spot) - apart(actor.spot, two.spot));
  return (others[0] ?? actor).id;
}

function endTurn(game: Game): Game {
  const log = [...game.log];
  let creatures = game.creatures.map(one => {
    if (one.id !== game.active) return one;
    const effects = one.effects.map(effect => ({...effect, rounds: effect.rounds - 1}));
    for (const effect of effects) if (effect.rounds <= 0) log.unshift({round: game.round, words: \`\${called(one, true)} is no longer \${effect.name.toLowerCase()}\`});
    return {...one, effects: effects.filter(effect => effect.rounds > 0)};
  });
  let current: Game = {...game, creatures};
  for (let tries = 0; tries < creatures.length; tries += 1) {
    const next = comingUp(current).find(one => one.creature.id !== current.active);
    if (!next) break;
    let actor = next.creature;
    if (has(actor, 'Burning')) {
      actor = hurt(actor, 3);
      creatures = creatures.map(one => (one.id === actor.id ? actor : one));
      log.unshift({round: next.round, words: isUp(actor) ? \`\${called(actor, true)} burns for 3\` : \`\${called(actor, true)} burns and goes down\`});
    }
    current = {...current, creatures, active: actor.id, round: next.round};
    if (isUp(actor)) return {...current, picked: nearestEnemy(creatures, actor), walked: 0, hasActed: false, roll: null, log};
  }
  return {...current, log};
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#A33A22, #FF9C7E)',
  '--color-text-accent': 'light-dark(#A33A22, #FFA88D)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0F04)',
  '--color-accent-muted': 'light-dark(#F9ECE8, #33211C)',
  '--color-background-body': 'light-dark(#FFFFFF, #151312)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151312)',
  '--color-text-secondary': 'light-dark(#66605C, #ADA6A1)',
  '--ttr-party': 'light-dark(#1F6B78, #3E93A2)',
  '--ttr-foes': 'light-dark(#A33A22, #C0553B)',
  '--ttr-token-ink': 'light-dark(#FFFFFF, #FFFFFF)',
  '--ttr-down': 'light-dark(#9D968F, #57514C)',
  '--ttr-wall': 'light-dark(#7C7267, #0C0B0A)',
  '--ttr-wall-top': 'light-dark(#93897D, #1D1A18)',
  '--ttr-floor': 'light-dark(#E9E2D6, #302C28)',
  '--ttr-floor-alt': 'light-dark(#E3DBCD, #2C2824)',
  '--ttr-grout': 'light-dark(#D5CBBA, #23201D)',
  '--ttr-stone': 'light-dark(#B9AE9E, #4A443E)',
  '--ttr-stone-top': 'light-dark(#CFC5B6, #5A534C)',
  '--ttr-water': 'light-dark(#A9C8CC, #1F3B40)',
  '--ttr-water-line': 'light-dark(#C6DDE0, #2C5057)',
  '--ttr-reach': 'light-dark(rgba(255, 255, 255, 0.62), rgba(255, 196, 150, 0.17))',
  '--ttr-glow': 'light-dark(rgba(255, 214, 140, 0.55), rgba(255, 160, 80, 0.32))',
  '--ttr-flame': 'light-dark(#F0923A, #F59A45)',
  '--ttr-flame-core': 'light-dark(#FFE9AE, #FFE9AE)',
  '--ttr-aim': 'light-dark(#2A2420, #FFE9DC)',
  '--ttr-plate': 'light-dark(rgba(255, 255, 255, 0.92), rgba(20, 17, 15, 0.86))',
  '--ttr-good': 'light-dark(#3E9159, #58B57A)',
  '--ttr-half': 'light-dark(#DB9A17, #EDB64A)',
  '--ttr-low': 'light-dark(#C9372C, #F2766B)',
  '--ttr-track': 'light-dark(#E8E4DF, #35302C)',
  '--ttr-die': 'light-dark(#F3EFEA, #2A2622)',
  '--ttr-die-edge': 'light-dark(#B8AFA5, #6B625A)',
} as CSSProperties;

const NO_END = '@media (max-width: 1119px)';
const PHONE = '@media (max-width: 759px)';

const tumble = stylex.keyframes({from: {transform: 'rotate(-200deg) scale(0.6)', opacity: 0}, to: {transform: 'none', opacity: 1}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  words: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  keep: {flexShrink: 0},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  main: {display: 'flex', flexDirection: 'column', height: {default: '100%', [NO_END]: 'auto'}, minHeight: {default: 640, [NO_END]: 0}},

  // ---- rail ----
  rail: {display: 'flex', alignItems: 'stretch', margin: 0, paddingInline: {default: 20, [PHONE]: 10}, paddingBlock: 8, listStyle: 'none', overflowX: 'auto', scrollbarWidth: 'none', flexShrink: 0},
  railItem: {display: 'flex', flexGrow: 1, flexBasis: 0, minWidth: 122, maxWidth: 220},
  railNow: {flexGrow: 1.35, minWidth: 150},
  railButton: {display: 'flex', alignItems: 'center', gap: 9, width: '100%', paddingInline: 9, paddingBlock: 8, borderWidth: 0, borderRadius: 12, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontFamily: 'inherit', fontSize: 14, lineHeight: '19px', color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  railButtonNow: {backgroundColor: 'var(--color-accent-muted)'},
  railWords: {minWidth: 0, flexGrow: 1},
  railName: {display: 'block', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  railSub: {display: 'block', fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  round: {display: 'grid', placeItems: 'center', flexShrink: 0, paddingInline: 6, fontSize: 13, lineHeight: '16px', color: 'var(--color-text-secondary)', textAlign: 'center', borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border-emphasized)', marginBlock: 8, marginInlineStart: 4, paddingInlineStart: 10},
  bar: {position: 'relative', display: 'block', height: 5, marginBlockStart: 4, borderRadius: 3, backgroundColor: 'var(--ttr-track)', overflow: 'hidden'},
  barFill: (width: string, color: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, backgroundColor: color, transitionProperty: 'width, background-color', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}}),
  barBig: {height: 12, borderRadius: 6, marginBlock: 8},
  token: {display: 'block', flexShrink: 0},

  // ---- map ----
  mapBox: {flexGrow: {default: 1, [NO_END]: 0}, minHeight: 0, backgroundColor: 'var(--ttr-wall)', overflowX: {default: 'hidden', [PHONE]: 'auto'}, scrollbarWidth: 'none', outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'}, outlineOffset: -3},
  map: {display: 'block', width: {default: '100%', [PHONE]: 560}, height: {default: '100%', [NO_END]: 'auto'}, fontFamily: 'inherit', userSelect: 'none'},
  walk: {cursor: 'pointer', stroke: {default: 'transparent', ':hover': 'var(--ttr-aim)'}, strokeWidth: 2},
  piece: {cursor: 'pointer', transitionProperty: 'transform', transitionDuration: {default: '280ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.2, 1)'},
  still: {pointerEvents: 'none'},

  // ---- turn ----
  turn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 372px', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 16, flexShrink: 0, paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 16},
  turnHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, marginBlockEnd: 10},
  turnTitle: {fontSize: 21, lineHeight: '27px', letterSpacing: '-0.01em'},
  actions: {display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8},
  action: {
    display: 'block', minHeight: 66, paddingInline: 14, paddingBlock: 10, borderWidth: 1.5, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-accent)'}, borderRadius: 12, backgroundColor: {default: 'transparent', ':hover': 'var(--color-accent-muted)'},
    fontFamily: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2,
  },
  actionOff: {cursor: 'not-allowed', borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border)'}, backgroundColor: {default: 'transparent', ':hover': 'transparent'}, color: 'var(--color-text-secondary)'},
  actionName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600},

  tray: {display: 'grid', alignContent: 'space-between', gap: 8, minHeight: 104},
  result: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 58},
  resultDice: {display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0},
  verdict: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.01em'},
  verdictGood: {color: 'var(--color-text-accent)'},
  die: {display: 'block', animationName: {default: tumble, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '340ms', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'},
  dropped: {opacity: 0.4},
  dieRow: {display: 'flex', justifyContent: 'space-between', gap: 4},
  dieButton: {display: 'grid', placeItems: 'center', width: 52, height: 42, padding: 0, borderWidth: 0, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'inherit', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},

  // ---- panel ----
  side: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 22, paddingInline: {default: 22, [NO_END]: 28, [PHONE]: 16}, paddingBlock: {default: 20, [NO_END]: 8}},
  who: {display: 'flex', alignItems: 'center', gap: 12},
  whoName: {fontSize: 21, lineHeight: '26px', letterSpacing: '-0.01em'},
  health: {display: 'flex', alignItems: 'baseline', gap: 6, marginBlockStart: 14},
  healthBig: {fontSize: 34, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em'},
  nudge: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6},
  stats: {display: 'flex', gap: 28, margin: 0, marginBlockStart: 14},
  stat: {display: 'flex', flexDirection: 'column-reverse'},
  statValue: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 600},
  sideTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 8},
  effects: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6},
  effect: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 38, paddingInline: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontFamily: 'inherit', fontSize: 14, color: 'var(--color-text-secondary)', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 1},
  effectOn: {backgroundColor: 'var(--color-accent-muted)', borderColor: 'var(--color-accent)', color: 'var(--color-text-primary)', fontWeight: 600},
  effectRounds: {marginInlineStart: 'auto'},
  log: {margin: 0, padding: 0, listStyle: 'none'},
  entry: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 10, paddingBlock: 7, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
});

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M14 4.500c.6 3 4 4.300 4 7.600a4 4 0 0 1-8 0c0-1.500.8-2.300 1.500-3.200.3 1.100.8 1.600 1.400 1.800C12.600 8.600 12.700 6.600 14 4.500Z" fill="var(--color-on-accent)" />
      <path d="M10.500 17.800h7M12 20l1 4h2l1-4" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function healthInk(creature: Creature): string {
  const share = creature.health / creature.most;
  return share <= 0.25 ? 'var(--ttr-low)' : share <= 0.5 ? 'var(--ttr-half)' : 'var(--ttr-good)';
}

interface TokenProps {
  creature: Creature;
  size: number;
}

/** A round piece with its health as the rim. */
function TokenArt({creature, size}: TokenProps) {
  const middle = size / 2;
  const rim = middle - size * 0.055;
  const around = 2 * Math.PI * rim;
  const Glyph = isUp(creature) ? creature.icon : SkullIcon;
  const glyph = size * 0.46;
  return (
    <>
      <circle cx={middle} cy={middle} r={middle} fill="var(--color-background-body)" />
      <circle cx={middle} cy={middle} r={rim} fill="none" stroke="var(--ttr-track)" strokeWidth={size * 0.085} />
      <circle cx={middle} cy={middle} r={rim} fill="none" stroke={healthInk(creature)} strokeWidth={size * 0.085} strokeDasharray={\`\${(around * creature.health) / creature.most} \${around}\`} transform={\`rotate(-90 \${middle} \${middle})\`} />
      <circle cx={middle} cy={middle} r={middle - size * 0.13} fill={!isUp(creature) ? 'var(--ttr-down)' : creature.side === 'party' ? 'var(--ttr-party)' : 'var(--ttr-foes)'} />
      <Glyph x={middle - glyph / 2} y={middle - glyph / 2} width={glyph} height={glyph} color="var(--ttr-token-ink)" strokeWidth={2} />
    </>
  );
}

function Token({creature, size}: TokenProps) {
  return (
    <svg width={size} height={size} viewBox={\`0 0 \${size} \${size}\`} aria-hidden="true" {...stylex.props(s.token)}>
      <TokenArt creature={creature} size={size} />
    </svg>
  );
}

const DIE_SHAPE: Record<number, {edge: string; folds: string; textY: number}> = {
  4: {edge: 'M24 5 44 41H4Z', folds: '', textY: 35},
  6: {edge: 'M9 7h30q2 0 2 2v30q0 2-2 2H9q-2 0-2-2V9q0-2 2-2Z', folds: '', textY: 30},
  8: {edge: 'M24 3 43 24 24 45 5 24Z', folds: 'M5 24 24 33 43 24', textY: 26},
  10: {edge: 'M24 3 44 20 41 29 24 45 7 29 4 20Z', folds: 'M4 20 12 26 24 33 36 26 44 20M24 33v12', textY: 26},
  12: {edge: 'M24 3 44 18 36 42H12L4 18Z', folds: '', textY: 31},
  20: {edge: 'M24 2 43 13v22L24 46 5 35V13Z', folds: 'M24 2 11 32h26ZM5 13l6 19-6 3M43 13l-6 19 6 3M11 32l13 14 13-14', textY: 28},
};

function Die({sides, value, size = 50}: {sides: number; value?: number; size?: number}) {
  const shape = DIE_SHAPE[sides];
  const isTop = value === sides && value !== undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d={shape.edge} fill={isTop ? 'var(--color-accent)' : 'var(--ttr-die)'} stroke={isTop ? 'var(--color-accent)' : 'var(--ttr-die-edge)'} strokeWidth="1.800" strokeLinejoin="round" />
      {shape.folds && <path d={shape.folds} fill="none" stroke={isTop ? 'var(--color-on-accent)' : 'var(--ttr-die-edge)'} strokeWidth="1.200" strokeLinejoin="round" opacity="0.5" />}
      <text x="24" y={shape.textY} textAnchor="middle" fontSize={value === undefined ? 13 : 16} fontWeight="700" fill={isTop ? 'var(--color-on-accent)' : 'var(--color-text-primary)'} stroke={isTop ? 'var(--color-accent)' : 'var(--ttr-die)'} strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
        {value ?? sides}
      </text>
    </svg>
  );
}

/** Torches hang where a wall faces the room. */
const TORCHES: Spot[] = [[2, 0], [7, 2], [11, 0], [15, 0]];

/** The room never changes, so it is drawn once. */
const ROOM_ART = (
  <g {...stylex.props(s.still)}>
    <defs>
      <radialGradient id="ttr-torch">
        <stop offset="0" stopColor="var(--ttr-glow)" />
        <stop offset="1" stopColor="var(--ttr-glow)" stopOpacity="0" />
      </radialGradient>
      <clipPath id="ttr-room">
        <rect width={WIDE * SQUARE} height={TALL * SQUARE} />
      </clipPath>
    </defs>
    {ROOM.flatMap((row, y) =>
      [...row].map((what, x) => {
        const left = x * SQUARE;
        const top = y * SQUARE;
        if (what === '#') return null;
        return (
          <g key={\`\${x},\${y}\`}>
            <rect x={left} y={top} width={SQUARE} height={SQUARE} fill={what === '~' ? 'var(--ttr-water)' : (x + y) % 2 ? 'var(--ttr-floor)' : 'var(--ttr-floor-alt)'} stroke="var(--ttr-grout)" />
            {what === '~' && <path d={\`M\${left + 10} \${top + 22}q7 -6 14 0t14 0M\${left + 20} \${top + 40}q7 -6 14 0t14 0\`} fill="none" stroke="var(--ttr-water-line)" strokeWidth="2.500" strokeLinecap="round" />}
            {what === 'o' && (
              <>
                <circle cx={left + SQUARE / 2} cy={top + SQUARE / 2 + 3} r="23" fill="var(--ttr-grout)" />
                <circle cx={left + SQUARE / 2} cy={top + SQUARE / 2} r="21" fill="var(--ttr-stone)" />
                <circle cx={left + SQUARE / 2} cy={top + SQUARE / 2} r="14" fill="var(--ttr-stone-top)" />
              </>
            )}
          </g>
        );
      }),
    )}
    {[2, 6].map(y => (
      <g key={y}>
        <rect x={10 * SQUARE + 6} y={y * SQUARE + 10} width={SQUARE * 2 - 12} height={SQUARE - 16} rx="5" fill="var(--ttr-stone)" />
        <rect x={10 * SQUARE + 12} y={y * SQUARE + 14} width={SQUARE * 2 - 24} height={SQUARE - 26} rx="3" fill="var(--ttr-stone-top)" />
        <path d={\`M\${10 * SQUARE + 30} \${y * SQUARE + 28}h\${SQUARE * 2 - 60}M\${10 * SQUARE + 44} \${y * SQUARE + 20}v16\`} stroke="var(--ttr-stone)" strokeWidth="4" strokeLinecap="round" />
      </g>
    ))}
    {TORCHES.map(([x, y]) => (
      <circle key={\`\${x},\${y}\`} cx={(x + 0.5) * SQUARE} cy={(y + 1.2) * SQUARE} r="190" fill="url(#ttr-torch)" clipPath="url(#ttr-room)" />
    ))}
    {ROOM.flatMap((row, y) =>
      [...row].map((what, x) =>
        what !== '#' ? null : (
          <g key={\`\${x},\${y}\`}>
            <rect x={x * SQUARE - 0.5} y={y * SQUARE - 0.5} width={SQUARE + 1} height={SQUARE + 1} fill="var(--ttr-wall)" />
            {(ROOM[y + 1]?.[x] ?? '#') !== '#' && <rect x={x * SQUARE - 0.5} y={(y + 1) * SQUARE - 18} width={SQUARE + 1} height="18" fill="var(--ttr-wall-top)" />}
          </g>
        ),
      ),
    )}
    {TORCHES.map(([x, y]) => (
      <g key={\`\${x},\${y}\`} transform={\`translate(\${(x + 0.5) * SQUARE} \${(y + 1) * SQUARE - 10})\`}>
        <path d="M0 -16C1 -10 7 -7 7 -1a7 7 0 0 1-14 0C-7 -6 -1 -9 0 -16Z" fill="var(--ttr-flame)" />
        <path d="M0 -7C1 -4 3.500 -3 3.500 0a3.500 3.500 0 0 1-7 0C-3.500 -3 -1 -4 0 -7Z" fill="var(--ttr-flame-core)" />
      </g>
    ))}
  </g>
);

// ============= PAGE =============

export default function TtrpgEncounterTracker() {
  const hasEnd = useMediaQuery('(min-width: 1120px)', true);
  const [game, setGame] = useState(FIRST_GAME);
  const [past, setPast] = useState<Game[]>([]);
  const mapBox = useRef<HTMLDivElement>(null);

  const actor = game.creatures.find(one => one.id === game.active) ?? game.creatures[0];
  const picked = game.creatures.find(one => one.id === game.picked) ?? actor;
  const open = reachable(game, actor);
  const left = Math.max(0, speedOf(actor) - game.walked);
  const queue = comingUp(game);
  const far = apart(actor.spot, picked.spot);

  const go = (next: Game) => {
    setPast([...past.slice(-30), game]);
    setGame(next);
  };
  const pick = (id: string) => setGame({...game, picked: id});
  const walk = (spot: Spot) => {
    const cost = open.get(spot.join(','));
    if (cost === undefined) return;
    go({...game, walked: game.walked + cost, creatures: game.creatures.map(one => (one.id === actor.id ? {...one, spot} : one))});
  };
  const change = (next: Partial<Creature>, words: string) => go({...game, creatures: game.creatures.map(one => (one.id === picked.id ? {...one, ...next} : one)), log: [{round: game.round, words}, ...game.log]});
  const nudge = (amount: number) => {
    const next = hurt(picked, -amount).health;
    if (next !== picked.health) change({health: next}, \`\${called(picked, true)} \${amount < 0 ? 'loses' : 'gains'} \${Math.abs(next - picked.health)}\`);
  };
  const rollOne = (sides: number) => {
    const [value, seed] = rollDie(game.seed, sides);
    go({...game, seed, roll: {turn: (game.roll?.turn ?? 0) + 1, dice: [{sides, value}], verdict: String(value), words: \`One \${sides}-sided die\`, isGood: value === sides}});
  };

  const onKey = (event: KeyboardEvent) => {
    const step: Record<string, Spot> = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]};
    const way = step[event.key];
    if (!way || event.target !== event.currentTarget) return;
    event.preventDefault();
    walk([actor.spot[0] + way[0], actor.spot[1] + way[1]]);
  };

  const actorX = actor.spot[0];
  useEffect(() => {
    const box = mapBox.current;
    if (box) box.scrollLeft = ((actorX + 1.5) / WIDE) * box.scrollWidth - box.clientWidth / 2;
  }, [actorX]);

  const middle = ([x, y]: Spot): Spot => [(x + 0.5) * SQUARE, (y + 0.5) * SQUARE];
  const [fromX, fromY] = middle(actor.spot);
  const [toX, toY] = middle(picked.spot);
  const long = Math.hypot(toX - fromX, toY - fromY) || 1;
  const cut = 31 / long;

  const side = (
    <div {...stylex.props(s.side)}>
      <section aria-label={picked.name}>
        <div {...stylex.props(s.who)}>
          <Token creature={picked} size={56} />
          <div>
            <Heading level={2} xstyle={s.whoName}>
              {picked.name}
            </Heading>
            <p {...stylex.props(s.small)}>{picked.what}</p>
          </div>
        </div>
        <div {...stylex.props(s.health)}>
          <span {...stylex.props(s.healthBig)}>{picked.health}</span>
          <span {...stylex.props(s.note)}>{isUp(picked) ? \`of \${picked.most} health\` : \`of \${picked.most}, down\`}</span>
        </div>
        <span {...stylex.props(s.bar, s.barBig)}>
          <span {...stylex.props(s.barFill(\`\${(picked.health / picked.most) * 100}%\`, healthInk(picked)))} />
        </span>
        <div {...stylex.props(s.nudge)}>
          {[-5, -1, 1, 5].map(amount => (
            <Button key={amount} label={amount < 0 ? \`−\${-amount}\` : \`+\${amount}\`} aria-label={\`\${amount < 0 ? 'Take away' : 'Add'} \${Math.abs(amount)} health\`} variant="secondary" onClick={() => nudge(amount)} />
          ))}
        </div>
        <dl {...stylex.props(s.stats)}>
          {[['Armor', String(picked.armor)], ['Walks', \`\${speedOf(picked)} ft\`], ['Goes at', String(picked.order)]].map(([name, value]) => (
            <div key={name} {...stylex.props(s.stat)}>
              <dt {...stylex.props(s.small)}>{name}</dt>
              <dd {...stylex.props(s.statValue)}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          Effects
        </Heading>
        <div {...stylex.props(s.effects)}>
          {EFFECTS.map(effect => {
            const on = picked.effects.find(one => one.name === effect.name);
            return (
              <button
                key={effect.name}
                type="button"
                title={effect.does}
                aria-pressed={on !== undefined}
                onClick={() => change({effects: on ? picked.effects.filter(one => one !== on) : [...picked.effects, {name: effect.name, rounds: 2}]}, \`\${called(picked, true)} is \${on ? 'no longer ' : ''}\${effect.name.toLowerCase()}\`)}
                {...stylex.props(s.effect, on !== undefined && s.effectOn)}>
                <Icon icon={effect.icon} size="sm" color="inherit" />
                {effect.name}
                {on && (
                  <span aria-label={\`\${on.rounds} rounds left\`} {...stylex.props(s.effectRounds)}>
                    {on.rounds}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          What happened
        </Heading>
        <ol {...stylex.props(s.log)}>
          {game.log.slice(0, 20).map((entry, index) => (
            <li key={game.log.length - index} {...stylex.props(s.entry)}>
              {entry.words}
              <span {...stylex.props(s.note)}>{index === 0 || game.log[index - 1].round !== entry.round ? \`Round \${entry.round}\` : ''}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.words)}>
                <Heading level={1} xstyle={s.title}>
                  The Hollow Crypt
                </Heading>
                <span {...stylex.props(s.note)}>Round {game.round}</span>
              </div>
              <IconButton
                label="Undo"
                icon={<Icon icon={Undo2Icon} size="sm" />}
                variant="ghost"
                isDisabled={past.length === 0}
                onClick={() => {
                  setGame(past[past.length - 1]);
                  setPast(past.slice(0, -1));
                }}
              />
              <span {...stylex.props(s.keep)}>
                <Button label="End turn" variant="primary" size="lg" onClick={() => go(endTurn(game))} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Fight">
            <div {...stylex.props(s.main)}>
              <ol aria-label="Turn order" {...stylex.props(s.rail)}>
                {queue.flatMap(({creature, round}, index) => [
                  index > 0 && round !== queue[index - 1].round ? (
                    <li key={\`round-\${round}\`} {...stylex.props(s.round)}>
                      Round {round}
                    </li>
                  ) : null,
                  <li key={creature.id} aria-current={index === 0 ? 'step' : undefined} {...stylex.props(s.railItem, index === 0 && s.railNow)}>
                    <button type="button" aria-pressed={creature.id === picked.id} onClick={() => pick(creature.id)} {...stylex.props(s.railButton, index === 0 && s.railButtonNow)}>
                      <Token creature={creature} size={index === 0 ? 48 : 36} />
                      <span {...stylex.props(s.railWords)}>
                        <span {...stylex.props(s.railName)}>{creature.name}</span>
                        <span {...stylex.props(s.railSub)}>{index === 0 ? 'Acting now' : \`\${creature.health} of \${creature.most}\`}</span>
                      </span>
                    </button>
                  </li>,
                ])}
              </ol>

              <div ref={mapBox} tabIndex={0} role="group" aria-label={\`Map. Arrow keys move \${actor.name}.\`} onKeyDown={onKey} {...stylex.props(s.mapBox)}>
                <svg viewBox={\`0 0 \${WIDE * SQUARE} \${TALL * SQUARE}\`} {...stylex.props(s.map)}>
                  {ROOM_ART}
                  {[...open.keys()].map(key => {
                    const [x, y] = key.split(',').map(Number);
                    return <rect key={key} x={x * SQUARE + 3} y={y * SQUARE + 3} width={SQUARE - 6} height={SQUARE - 6} rx="8" fill="var(--ttr-reach)" onClick={() => walk([x, y])} {...stylex.props(s.walk)} />;
                  })}
                  {[...game.creatures].sort((one, two) => Number(isUp(one)) - Number(isUp(two))).map(creature => {
                    const isActor = creature.id === actor.id;
                    const isPicked = creature.id === picked.id;
                    return (
                      <g key={creature.id} role="button" aria-label={\`\${creature.name}, \${creature.health} of \${creature.most} health\`} aria-pressed={isPicked} onClick={() => pick(creature.id)} {...stylex.props(s.piece)} style={{transform: \`translate(\${creature.spot[0] * SQUARE}px, \${creature.spot[1] * SQUARE}px)\`, opacity: isUp(creature) ? 1 : 0.6}}>
                        <title>{creature.name}</title>
                        <ellipse cx={SQUARE / 2} cy={SQUARE - 5} rx="21" ry="5" fill="var(--ttr-wall)" opacity="0.35" />
                        {isActor && <circle cx={SQUARE / 2} cy={SQUARE / 2} r="31" fill="none" stroke="var(--ttr-aim)" strokeWidth="3" />}
                        <g transform="translate(3 3)">
                          <TokenArt creature={creature} size={SQUARE - 6} />
                        </g>
                        {isPicked && !isActor && <path d="M2 14V2h12M44 2h12v12M56 44v12H44M14 56H2V44" fill="none" stroke="var(--ttr-aim)" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />}
                      </g>
                    );
                  })}
                  {picked.id !== actor.id && far > 5 && (
                    <g {...stylex.props(s.still)}>
                      <path d={\`M\${fromX + (toX - fromX) * cut} \${fromY + (toY - fromY) * cut}L\${toX - (toX - fromX) * cut} \${toY - (toY - fromY) * cut}\`} stroke="var(--ttr-aim)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
                      <rect x={(fromX + toX) / 2 - 27} y={(fromY + toY) / 2 - 13} width="54" height="26" rx="8" fill="var(--ttr-plate)" />
                      <text x={(fromX + toX) / 2} y={(fromY + toY) / 2 + 6} textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--color-text-primary)">
                        {far} ft
                      </text>
                    </g>
                  )}
                </svg>
              </div>

              <section {...stylex.props(s.turn)}>
                <div>
                  <div {...stylex.props(s.turnHead)}>
                    <Heading level={2} xstyle={s.turnTitle}>
                      {called(actor, true)}
                      {picked.id !== actor.id && \` \${picked.side === actor.side ? 'and' : 'against'} \${called(picked)}\`}
                    </Heading>
                    <span {...stylex.props(s.note)}>{left > 0 ? \`\${left} ft left to walk\` : 'No walking left'}</span>
                  </div>
                  <div {...stylex.props(s.actions)}>
                    {actor.actions.map(action => {
                      const why = blockedBy(game, actor, picked, action);
                      return (
                        <button key={action.name} type="button" aria-disabled={why !== null} onClick={() => why === null && go(act(game, action))} {...stylex.props(s.action, why !== null && s.actionOff)}>
                          <span {...stylex.props(s.actionName)}>{action.name}</span>
                          {why ?? \`\${action.hit === null ? 'Always works' : \`+\${action.hit} to hit\`}, \${diceWords(action.dice)}\${action.gives ? \`, \${action.gives.toLowerCase()}\` : ''}\`}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div {...stylex.props(s.tray)}>
                  <div aria-live="polite" {...stylex.props(s.result)}>
                    {game.roll ? (
                      <>
                        <span {...stylex.props(s.resultDice)}>
                          {game.roll.dice.slice(0, 5).map((die, index) => (
                            <span key={\`\${game.roll?.turn}-\${index}\`} {...stylex.props(s.die, die.isDropped && s.dropped)}>
                              <Die sides={die.sides} value={die.value} size={index === 0 ? 56 : 40} />
                            </span>
                          ))}
                        </span>
                        <div>
                          <p {...stylex.props(s.verdict, game.roll.isGood && s.verdictGood)}>{game.roll.verdict}</p>
                          <p {...stylex.props(s.small)}>{game.roll.words}</p>
                        </div>
                      </>
                    ) : (
                      <p {...stylex.props(s.note)} style={{margin: 0}}>
                        Pick an action, or roll a single die.
                      </p>
                    )}
                  </div>
                  <div {...stylex.props(s.dieRow)}>
                    {[4, 6, 8, 10, 12, 20].map(sides => (
                      <button key={sides} type="button" aria-label={\`Roll a \${sides}-sided die\`} onClick={() => rollOne(sides)} {...stylex.props(s.dieButton)}>
                        <Die sides={sides} size={36} />
                      </button>
                    ))}
                  </div>
                </div>
              </section>
              {!hasEnd && side}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={332} padding={0} label="Creature and log">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};