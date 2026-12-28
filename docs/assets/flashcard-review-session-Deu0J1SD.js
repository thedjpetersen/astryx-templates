var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Flashcard Review Session: Spanish words, one at a time, with the forgetting
 * curve that decides when each comes back.
 *
 * Frame: LayoutHeader (name, which side first, undo) | LayoutContent: a 232 deck
 * column, the card with its answer buttons, and a 332 memory column.
 *
 * A card stores how long its memory lasts (\`lasts\`, in days) and the gaps
 * between past reviews. The four intervals on the buttons, the odds of knowing
 * it now and every line on the curve are worked out from those. Pointing at an
 * answer draws the curve you would get. Undo restores the whole session.
 *
 * Color carries grammar: el words are blue, la words are red, verbs are green
 * and other words are plain.
 *
 * Responsive contract:
 * - >=1180px: decks | card | memory.
 * - 800-1179px: card | memory, with the decks as a strip on top.
 * - <800px: one column, memory under the card, key hints gone.
 *
 * Container policy: the card is the only raised thing on the page.
 *
 * Fixture policy: 24 fixed words. No clocks, randomness, or network assets.
 */

import {Fragment, useCallback, useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Undo2Icon} from 'lucide-react';

// ============= WORDS =============

type Kind = 'el' | 'la' | 'verb' | 'other';
type Grade = 'again' | 'hard' | 'good' | 'easy';
type SideFirst = 'es' | 'en';

interface Card {
  id: string;
  word: string;
  kind: Kind;
  sound: string;
  meaning: string;
  /** The word sits between the two halves of the sentence. */
  sentence: [string, string, string];
  english: string;
  /** Days between past reviews, oldest first. Empty means it is new. */
  gaps: number[];
  /** Days until the odds of knowing it fall to 90%. */
  lasts: number;
  slips: number;
}

const card = (word: string, kind: Kind, sound: string, meaning: string, sentence: [string, string, string], english: string, gaps: number[], lasts: number, slips = 0): Card => ({id: word, word, kind, sound, meaning, sentence, english, gaps, lasts, slips});

interface Deck {
  id: string;
  name: string;
  cards: Card[];
}

const DECKS: Deck[] = [
  {
    id: 'house',
    name: 'Around the house',
    cards: [
      card('el cajón', 'el', 'ka-HON', 'the drawer', ['Las tijeras están en el ', 'cajón', ' de arriba.'], 'The scissors are in the top drawer.', [1, 4, 11], 9),
      card('la llave', 'la', 'YA-veh', 'the key', ['No encuentro la ', 'llave', ' de casa.'], 'I can’t find the house key.', [1, 3, 9, 24], 22),
      card('barrer', 'verb', 'ba-RREHR', 'to sweep', ['Tengo que ', 'barrer', ' la cocina.'], 'I have to sweep the kitchen.', [1, 2, 6], 4, 1),
      card('el enchufe', 'el', 'en-CHOO-feh', 'the socket', ['¿Hay un ', 'enchufe', ' cerca de la cama?'], 'Is there a socket near the bed?', [], 0),
      card('la manta', 'la', 'MAHN-ta', 'the blanket', ['Hace frío, pásame la ', 'manta', '.'], 'It’s cold, pass me the blanket.', [1, 4, 10, 19], 25),
      card('el pasillo', 'el', 'pa-SEE-yo', 'the hallway', ['El baño está al final del ', 'pasillo', '.'], 'The bathroom is at the end of the hallway.', [1, 5], 6),
      card('la escoba', 'la', 'es-KOH-ba', 'the broom', ['La ', 'escoba', ' está detrás de la puerta.'], 'The broom is behind the door.', [], 0),
      card('la ventana', 'la', 'ben-TAH-na', 'the window', ['Abre la ', 'ventana', ', por favor.'], 'Open the window, please.', [1, 4, 12, 30, 45], 60),
    ],
  },
  {
    id: 'kitchen',
    name: 'In the kitchen',
    cards: [
      card('la sartén', 'la', 'sar-TEN', 'the frying pan', ['Calienta el aceite en la ', 'sartén', '.'], 'Heat the oil in the frying pan.', [1, 3, 7], 6, 2),
      card('hervir', 'verb', 'ehr-BEER', 'to boil', ['El agua va a ', 'hervir', ' pronto.'], 'The water is going to boil soon.', [1, 4], 5),
      card('el cuchillo', 'el', 'koo-CHEE-yo', 'the knife', ['Cuidado con ese ', 'cuchillo', '.'], 'Careful with that knife.', [1, 4, 12, 28], 32),
      card('pelar', 'verb', 'peh-LAHR', 'to peel', ['Hay que ', 'pelar', ' las patatas.'], 'We have to peel the potatoes.', [], 0),
      card('la cuchara', 'la', 'koo-CHAH-ra', 'the spoon', ['Falta una ', 'cuchara', ' en la mesa.'], 'There is a spoon missing from the table.', [1, 3, 9, 21], 24),
      card('el horno', 'el', 'OR-no', 'the oven', ['El pan está en el ', 'horno', '.'], 'The bread is in the oven.', [1, 5, 13], 12),
      card('salado', 'other', 'sa-LAH-do', 'salty', ['El caldo está muy ', 'salado', '.'], 'The broth is very salty.', [1, 3], 3),
      card('probar', 'verb', 'pro-BAHR', 'to taste, to try', ['¿Quieres ', 'probar', ' la salsa?'], 'Do you want to taste the sauce?', [1, 4, 8], 7, 1),
    ],
  },
  {
    id: 'street',
    name: 'On the street',
    cards: [
      card('el semáforo', 'el', 'seh-MAH-fo-ro', 'the traffic light', ['Gira en el ', 'semáforo', '.'], 'Turn at the traffic light.', [1, 4, 14], 15),
      card('cruzar', 'verb', 'kroo-SAHR', 'to cross', ['Mira antes de ', 'cruzar', '.'], 'Look before you cross.', [1, 4, 10], 11),
      card('la acera', 'la', 'a-SEH-ra', 'the sidewalk', ['Camina por la ', 'acera', '.'], 'Walk on the sidewalk.', [], 0),
      card('el atasco', 'el', 'a-TAHS-ko', 'the traffic jam', ['Llegué tarde por el ', 'atasco', '.'], 'I was late because of the traffic jam.', [1, 2], 3, 1),
      card('la parada', 'la', 'pa-RAH-da', 'the bus stop', ['La ', 'parada', ' está enfrente.'], 'The bus stop is across the street.', [1, 4, 11, 26], 30),
      card('girar', 'verb', 'hee-RAHR', 'to turn', ['Tienes que ', 'girar', ' a la izquierda.'], 'You have to turn left.', [1, 5], 5),
      card('lejos', 'other', 'LEH-hos', 'far', ['El museo no está ', 'lejos', '.'], 'The museum is not far.', [1, 3, 9], 10),
      card('el billete', 'el', 'bee-YEH-teh', 'the ticket', ['Guarda el ', 'billete', ' hasta salir.'], 'Keep your ticket until you leave.', [1, 4], 4),
    ],
  },
];

const GRADES: {id: Grade; name: string; key: string}[] = [
  {id: 'again', name: 'Forgot', key: '1'},
  {id: 'hard', name: 'Hard', key: '2'},
  {id: 'good', name: 'Good', key: '3'},
  {id: 'easy', name: 'Easy', key: '4'},
];

/** How many cards pass before a forgotten one returns. */
const RETURN_AFTER = 3;

// ============= MEMORY =============

const odds = (days: number, lasts: number) => Math.pow(0.9, days / Math.max(lasts, 0.4));

/** Days until each answer would bring the card back. Forgot means today. */
function nextIn(item: Card): Record<Grade, number> {
  if (item.gaps.length === 0) return {again: 0, hard: 1, good: 3, easy: 7};
  return {again: 0, hard: Math.max(1, Math.round(item.lasts * 1.2)), good: Math.max(2, Math.round(item.lasts * 2.4)), easy: Math.max(4, Math.round(item.lasts * 3.6))};
}

function spell(days: number): string {
  if (days === 0) return 'In 3 cards';
  if (days === 1) return '1 day';
  if (days < 45) return \`\${days} days\`;
  return \`\${Math.round(days / 30)} months\`;
}

const oddsNow = (item: Card) => (item.gaps.length === 0 ? null : odds(item.gaps[item.gaps.length - 1], item.lasts));

// ============= THE SESSION =============

interface Answer {
  card: Card;
  grade: Grade;
  days: number;
}

interface Session {
  queue: Card[];
  answers: Answer[];
}

const startOf = (deck: Deck): Session => ({queue: deck.cards, answers: []});
const START_SESSIONS: Record<string, Session> = Object.fromEntries(DECKS.map(deck => [deck.id, startOf(deck)]));

function answer(session: Session, grade: Grade): Session {
  const [now, ...rest] = session.queue;
  const days = nextIn(now)[grade];
  const answers = [...session.answers, {card: now, grade, days}];
  if (grade !== 'again') return {queue: rest, answers};
  const again = {...now, lasts: 1, slips: now.slips + 1, gaps: now.gaps.length ? now.gaps : []};
  return {queue: [...rest.slice(0, RETURN_AFTER), again, ...rest.slice(RETURN_AFTER)], answers};
}

// ============= STYLES =============

const PALETTE = {
  '--fr-el': 'light-dark(#1F5FD0, #86B0FF)',
  '--fr-la': 'light-dark(#C2293F, #FF93A0)',
  '--fr-verb': 'light-dark(#177A4B, #6CD6A0)',
  '--fr-other': 'light-dark(#3E3A33, #E4DFD5)',
  '--fr-again': 'light-dark(#C23A22, #FF9C86)',
  '--fr-again-soft': 'light-dark(#FBE4DE, #45231B)',
  '--fr-hard': 'light-dark(#96600A, #F2C063)',
  '--fr-hard-soft': 'light-dark(#FAEBCB, #40300F)',
  '--fr-good': 'light-dark(#177A4B, #6CD6A0)',
  '--fr-good-soft': 'light-dark(#DAF1E4, #17392A)',
  '--fr-easy': 'light-dark(#1F5FD0, #86B0FF)',
  '--fr-easy-soft': 'light-dark(#DFE9FC, #1D2F52)',
  '--fr-key': 'light-dark(rgba(255, 255, 255, 0.2), rgba(0, 0, 0, 0.14))',
  '--fr-track': 'light-dark(#CFC6B2, #4B473C)',
  '--fr-card': 'light-dark(#FFFFFF, #26241F)',
  '--fr-under': 'light-dark(#FBF9F4, #201E1A)',
  '--fr-edge': 'light-dark(rgba(66, 54, 28, 0.13), rgba(255, 246, 224, 0.1))',
  '--color-background-body': 'light-dark(#F2EEE5, #161511)',
  '--color-background-surface': 'light-dark(#F2EEE5, #161511)',
  '--color-text-secondary': 'light-dark(#696255, #ADA594)',
  '--color-border': 'light-dark(#DFD9CB, #35322A)',
  '--color-neutral': 'light-dark(rgba(84, 66, 24, 0.12), rgba(255, 244, 214, 0.16))',
  '--color-overlay-hover': 'light-dark(rgba(84, 66, 24, 0.06), rgba(255, 244, 214, 0.06))',
  '--color-overlay-pressed': 'light-dark(rgba(84, 66, 24, 0.12), rgba(255, 244, 214, 0.12))',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const NO_DECKS = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 799px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rise = stylex.keyframes({
  from: {transform: 'translateY(12px) scale(0.975)', opacity: 0.4},
  to: {transform: 'none', opacity: 1},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11, flexGrow: 1, minWidth: 0},
  titleText: {fontSize: 16, lineHeight: '22px', whiteSpace: 'nowrap'},

  frame: {
    display: 'grid',
    boxSizing: 'border-box',
    minHeight: '100%',
    gridTemplateColumns: {default: '232px minmax(0, 1fr) 332px', [NO_DECKS]: 'minmax(0, 1fr) 332px', [PHONE]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'auto', [NO_DECKS]: 'auto 1fr', [PHONE]: 'auto'},
    columnGap: {default: 48, [NO_DECKS]: 36},
    rowGap: {default: 0, [NO_DECKS]: 20},
    maxWidth: 1360,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: {default: 32, [PHONE]: 14},
    paddingBlockEnd: 32,
  },

  // ---- decks ----
  decks: {display: {default: 'grid', [NO_DECKS]: 'flex'}, gridColumn: {default: 'auto', [NO_DECKS]: '1 / -1'}, alignContent: 'start', gap: 4, overflowX: {default: 'visible', [NO_DECKS]: 'auto'}, marginInline: {default: -12, [NO_DECKS]: 0, [PHONE]: -16}, paddingInline: {default: 0, [PHONE]: 12}},
  deck: {
    display: 'grid',
    gridTemplateColumns: '30px auto',
    alignItems: 'center',
    columnGap: 10,
    flexShrink: 0,
    paddingBlock: {default: 9, [PHONE]: 6},
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 13,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  deckOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},
  deckName: {fontSize: 15, lineHeight: '21px', whiteSpace: 'nowrap'},
  deckNameOn: {fontWeight: 600},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  legend: {display: {default: 'grid', [NO_DECKS]: 'none'}, gap: 7, marginBlockStart: 28, paddingInline: 12, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  legendRow: {display: 'flex', alignItems: 'baseline', gap: 9},
  legendWord: {width: 42, fontWeight: 600},

  // ---- grammar colors ----
  el: {color: 'var(--fr-el)'},
  la: {color: 'var(--fr-la)'},
  verb: {color: 'var(--fr-verb)'},
  other: {color: 'var(--fr-other)'},

  // ---- card ----
  middle: {display: 'grid', alignContent: 'start', rowGap: {default: 22, [PHONE]: 16}, width: '100%', maxWidth: 640, marginInline: 'auto', minWidth: 0},
  ticks: {display: 'flex', alignItems: 'center', gap: 14},
  tickBar: {display: 'flex', flexGrow: 1, gap: 4},
  tick: {flexGrow: 1, height: 8, borderRadius: 4, backgroundColor: 'var(--fr-track)'},
  tickNow: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)', backgroundColor: 'transparent'},
  again: {backgroundColor: 'var(--fr-again)'},
  hard: {backgroundColor: 'var(--fr-hard)'},
  good: {backgroundColor: 'var(--fr-good)'},
  easy: {backgroundColor: 'var(--fr-easy)'},

  pile: {position: 'relative', height: {default: 'clamp(380px, calc(100dvh - 384px), 540px)', [PHONE]: 340}, marginBlockEnd: 18, perspective: '1600px'},
  under: {position: 'absolute', inset: 0, borderRadius: 30, backgroundColor: 'var(--fr-under)', boxShadow: '0 0 0 1px var(--fr-edge)', transformOrigin: 'center bottom'},
  under1: {transform: 'translateY(9px) scale(0.965)'},
  under2: {transform: 'translateY(18px) scale(0.93)'},
  entering: {position: 'absolute', inset: 0, animationName: rise, animationDuration: {default: '0.32s', [REDUCED]: '0s'}, animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)'},
  turn: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 30,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'pointer',
    transformStyle: 'preserve-3d',
    transitionProperty: 'transform',
    transitionDuration: {default: '0.55s', [REDUCED]: '0s'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0.1, 0.2, 1)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  turned: {transform: 'rotateY(180deg)'},
  face: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    alignContent: 'center',
    justifyItems: 'center',
    textAlign: 'center',
    boxSizing: 'border-box',
    paddingInline: {default: 48, [PHONE]: 24},
    borderRadius: 30,
    backgroundColor: 'var(--fr-card)',
    boxShadow: '0 0 0 1px var(--fr-edge), 0 14px 40px var(--fr-edge)',
    backfaceVisibility: 'hidden',
  },
  back: {transform: 'rotateY(180deg)', rowGap: 6},
  word: {fontSize: {default: 68, [PHONE]: 48}, lineHeight: {default: '78px', [PHONE]: '56px'}, fontWeight: 600, letterSpacing: '-0.035em'},
  wordSmall: {fontSize: {default: 24, [PHONE]: 21}, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.015em'},
  meaning: {fontSize: {default: 46, [PHONE]: 36}, lineHeight: {default: '56px', [PHONE]: '44px'}, fontWeight: 600, letterSpacing: '-0.03em'},
  sound: {marginBlockStart: 8, fontSize: 17, lineHeight: '24px', color: 'var(--color-text-secondary)'},
  sentence: {marginBlockStart: 22, fontSize: {default: 21, [PHONE]: 18}, lineHeight: {default: '30px', [PHONE]: '26px'}, textWrap: 'balance'},
  sentenceWord: {fontWeight: 600},
  english: {fontSize: 16, lineHeight: '23px', color: 'var(--color-text-secondary)', textWrap: 'balance'},
  corner: {position: 'absolute', insetBlockStart: 22, insetInlineStart: 26, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- answers ----
  answers: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: {default: 10, [PHONE]: 7}, minHeight: 78},
  answer: {
    display: 'grid',
    justifyItems: 'center',
    alignContent: 'center',
    rowGap: 2,
    minHeight: 78,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 18,
    fontFamily: 'inherit',
    cursor: 'pointer',
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '0.12s',
    transform: {default: 'none', ':active': 'scale(0.97)'},
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: 2,
  },
  answerName: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  answerWhen: {fontSize: {default: 14, [PHONE]: 13}, lineHeight: '19px'},
  toneAgain: {backgroundColor: 'var(--fr-again-soft)', color: 'var(--fr-again)', boxShadow: {default: 'none', ':hover': 'inset 0 0 0 2px var(--fr-again)'}},
  toneHard: {backgroundColor: 'var(--fr-hard-soft)', color: 'var(--fr-hard)', boxShadow: {default: 'none', ':hover': 'inset 0 0 0 2px var(--fr-hard)'}},
  toneGood: {backgroundColor: 'var(--fr-good-soft)', color: 'var(--fr-good)', boxShadow: {default: 'none', ':hover': 'inset 0 0 0 2px var(--fr-good)'}},
  toneEasy: {backgroundColor: 'var(--fr-easy-soft)', color: 'var(--fr-easy)', boxShadow: {default: 'none', ':hover': 'inset 0 0 0 2px var(--fr-easy)'}},
  show: {
    gridColumn: '1 / -1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    minHeight: 78,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-text-primary)'},
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 18,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  key: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  keyOnDark: {paddingInline: 8, borderRadius: 7, backgroundColor: 'var(--fr-key)', fontSize: 13, lineHeight: '22px', fontWeight: 500},

  // ---- memory ----
  memory: {minWidth: 0, display: 'grid', alignContent: 'start', rowGap: 4},
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600},
  now: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', minHeight: 44},
  chart: {display: 'block', width: '100%', height: 'auto', overflow: 'visible', marginBlockStart: 8},
  axis: {fill: 'var(--color-text-secondary)', fontSize: 12, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  flag: {fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(3, auto)', justifyContent: 'space-between', margin: 0, marginBlockStart: 20, paddingBlockStart: 16, borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  factValue: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  factName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- end ----
  done: {display: 'grid', rowGap: 6, paddingBlockStart: 12},
  doneTitle: {margin: 0, fontSize: 40, lineHeight: '48px', fontWeight: 600, letterSpacing: '-0.03em'},
  doneBar: {display: 'flex', gap: 3, height: 14, marginBlockStart: 22, marginBlockEnd: 6},
  donePart: {borderRadius: 7, minWidth: 14},
  donePartSize: (count: number) => ({flexGrow: count}),
  doneKeys: {display: 'flex', flexWrap: 'wrap', gap: 18, rowGap: 6, fontSize: 14, lineHeight: '20px'},
  doneKey: {display: 'inline-flex', alignItems: 'center', gap: 7},
  dot: {width: 10, height: 10, borderRadius: 5},
  doneActions: {display: 'flex', flexWrap: 'wrap', gap: 10, marginBlockStart: 22},
  doneList: {margin: 0, marginBlockStart: 22, padding: 0, listStyle: 'none', borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  doneRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 74px', alignItems: 'center', columnGap: 14, minHeight: 42, borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 15, lineHeight: '21px'},
  doneWord: {fontWeight: 600},
  doneWhen: {textAlign: 'end'},
});

// ============= DECKS =============

const RING = 2 * Math.PI * 12;

function DeckRing({share}: {share: number}) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r="12" fill="none" stroke="var(--fr-track)" strokeWidth="4" />
      {share > 0 && <circle cx="15" cy="15" r="12" fill="none" stroke="var(--fr-good)" strokeWidth="4" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - share)} transform="rotate(-90 15 15)" />}
    </svg>
  );
}

function Decks({sessions, current, onOpen}: {sessions: Record<string, Session>; current: string; onOpen: (id: string) => void}) {
  return (
    <nav aria-label="Decks" {...stylex.props(s.decks)}>
      {DECKS.map(deck => {
        const left = new Set(sessions[deck.id].queue.map(entry => entry.id)).size;
        const isOn = deck.id === current;
        return (
          <button key={deck.id} type="button" aria-current={isOn} onClick={() => onOpen(deck.id)} {...stylex.props(s.deck, isOn && s.deckOn)}>
            <DeckRing share={1 - left / deck.cards.length} />
            <span>
              <span {...stylex.props(s.deckName, isOn && s.deckNameOn)}>{deck.name}</span>
              <br />
              <span {...stylex.props(s.small)}>{left === 0 ? 'Done for today' : \`\${left} left today\`}</span>
            </span>
          </button>
        );
      })}
      <div {...stylex.props(s.legend)}>
        <span {...stylex.props(s.legendRow)}>
          <span {...stylex.props(s.legendWord, s.el)}>el</span>masculine
        </span>
        <span {...stylex.props(s.legendRow)}>
          <span {...stylex.props(s.legendWord, s.la)}>la</span>feminine
        </span>
        <span {...stylex.props(s.legendRow)}>
          <span {...stylex.props(s.legendWord, s.verb)}>-ar</span>verb
        </span>
      </div>
    </nav>
  );
}

// ============= CARD =============

function Spanish({item, isSmall}: {item: Card; isSmall?: boolean}) {
  const {kind} = item;
  return <span {...stylex.props(isSmall ? s.wordSmall : s.word, kind === 'el' && s.el, kind === 'la' && s.la, kind === 'verb' && s.verb, kind === 'other' && s.other)}>{item.word}</span>;
}

function Sentence({item}: {item: Card}) {
  const {kind, sentence} = item;
  return (
    <span lang="es" {...stylex.props(s.sentence)}>
      {sentence[0]}
      <span {...stylex.props(s.sentenceWord, kind === 'el' && s.el, kind === 'la' && s.la, kind === 'verb' && s.verb, kind === 'other' && s.other)}>{sentence[1]}</span>
      {sentence[2]}
    </span>
  );
}

interface FlipCardProps {
  item: Card;
  first: SideFirst;
  isTurned: boolean;
  onTurn: () => void;
  under: number;
}

function FlipCard({item, first, isTurned, onTurn, under}: FlipCardProps) {
  const isNew = item.gaps.length === 0;
  return (
    <div {...stylex.props(s.pile)}>
      {under > 1 && <span {...stylex.props(s.under, s.under2)} />}
      {under > 0 && <span {...stylex.props(s.under, s.under1)} />}
      <div key={\`\${item.id}-\${item.slips}\`} {...stylex.props(s.entering)}>
        <button type="button" aria-label={isTurned ? \`\${item.word}, \${item.meaning}. \${item.sentence.join('')}\` : \`\${first === 'es' ? item.word : item.meaning}. Show the answer\`} onClick={onTurn} {...stylex.props(s.turn, isTurned && s.turned)}>
          <span aria-hidden="true" {...stylex.props(s.face)}>
            {isNew && <span {...stylex.props(s.corner)}>New word</span>}
            {first === 'es' ? (
              <>
                <Spanish item={item} />
                <span {...stylex.props(s.sound)}>{item.sound}</span>
              </>
            ) : (
              <span {...stylex.props(s.meaning)}>{item.meaning}</span>
            )}
          </span>
          <span aria-hidden="true" {...stylex.props(s.face, s.back)}>
            {first === 'es' ? (
              <>
                <Spanish item={item} isSmall />
                <span {...stylex.props(s.meaning)}>{item.meaning}</span>
              </>
            ) : (
              <>
                <span {...stylex.props(s.english)}>{item.meaning}</span>
                <Spanish item={item} />
                <span {...stylex.props(s.sound)}>{item.sound}</span>
              </>
            )}
            <Sentence item={item} />
            <span {...stylex.props(s.english)}>{item.english}</span>
          </span>
        </button>
      </div>
    </div>
  );
}

interface AnswersProps {
  item: Card;
  isTurned: boolean;
  onTurn: () => void;
  onAnswer: (grade: Grade) => void;
  onPoint: (grade: Grade | null) => void;
}

function Answers({item, isTurned, onTurn, onAnswer, onPoint}: AnswersProps) {
  const days = nextIn(item);
  if (!isTurned) {
    return (
      <div {...stylex.props(s.answers)}>
        <button type="button" onClick={onTurn} {...stylex.props(s.show)}>
          Show answer
          <span {...stylex.props(s.key, s.keyOnDark)}>Space</span>
        </button>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.answers)}>
      {GRADES.map(grade => (
        <button
          key={grade.id}
          type="button"
          onClick={() => onAnswer(grade.id)}
          onPointerEnter={() => onPoint(grade.id)}
          onPointerLeave={() => onPoint(null)}
          onFocus={() => onPoint(grade.id)}
          onBlur={() => onPoint(null)}
          {...stylex.props(s.answer, grade.id === 'again' && s.toneAgain, grade.id === 'hard' && s.toneHard, grade.id === 'good' && s.toneGood, grade.id === 'easy' && s.toneEasy)}>
          <span {...stylex.props(s.answerName)}>
            {grade.name}
            <span {...stylex.props(s.key)}>
              <Kbd keys={grade.key} />
            </span>
          </span>
          <span {...stylex.props(s.answerWhen)}>{spell(days[grade.id])}</span>
        </button>
      ))}
    </div>
  );
}

// ============= THE FORGETTING CURVE =============

const W = 332;
const H = 214;
const TOP = 26;
const FLOOR = 178;
const LOW = 0.5;

interface CurveProps {
  item: Card;
  pointed: Grade | null;
  isTurned: boolean;
}

/** Past reviews on the left of today, what each answer would do on the right. */
function Curve({item, pointed, isTurned}: CurveProps) {
  const days = nextIn(item);
  const past = item.gaps.reduce((sum, gap) => sum + gap, 0);
  // Old history is squeezed so today never drifts past the middle.
  const today = past === 0 ? 34 : 34 + Math.min(118, 40 + past * 2);
  const ahead = Math.max(days.easy * 1.3, 8);
  const pastX = (ago: number) => today - (ago / Math.max(past, 1)) * (today - 34);
  const aheadX = (day: number) => today + (day / ahead) * (W - today - 6);
  const y = (share: number) => TOP + ((1 - Math.max(LOW, share)) / (1 - LOW)) * (FLOOR - TOP);

  let ago = past;
  const saw: string[] = [];
  const reviews: number[] = [];
  item.gaps.forEach((gap, index) => {
    const isLast = index === item.gaps.length - 1;
    // Earlier reviews came right as the odds reached 90%.
    const lasts = isLast ? item.lasts : gap;
    reviews.push(pastX(ago));
    const points = Array.from({length: 9}, (_, step) => {
      const t = (gap * step) / 8;
      return \`\${pastX(ago - t).toFixed(1)} \${y(odds(t, lasts)).toFixed(1)}\`;
    });
    saw.push(\`M\${points.join('L')}L\${pastX(ago - gap).toFixed(1)} \${isLast ? y(odds(gap, lasts)).toFixed(1) : y(1).toFixed(1)}\`);
    ago -= gap;
  });

  const curveOf = (grade: Grade) => {
    const lasts = grade === 'again' ? 1 : days[grade];
    return \`M\${Array.from({length: 41}, (_, step) => {
      const t = (ahead * step) / 40;
      return \`\${aheadX(t).toFixed(1)} \${y(odds(t, lasts)).toFixed(1)}\`;
    }).join('L')}\`;
  };
  const chance = oddsNow(item);
  const shown: Grade[] = pointed ? [pointed] : ['again', 'hard', 'good', 'easy'];

  return (
    <svg viewBox={\`0 0 \${W} \${H}\`} role="img" aria-label="The odds of remembering this word over time" {...stylex.props(s.chart)}>
      {[1, 0.9, 0.5].map(share => (
        <g key={share}>
          <path d={\`M34 \${y(share)}H\${W}\`} stroke="var(--color-border)" strokeWidth="1" strokeDasharray={share === 0.9 ? '4 4' : undefined} />
          <text x="26" y={y(share) + 4} textAnchor="end" {...stylex.props(s.axis)}>
            {share * 100}
          </text>
        </g>
      ))}
      {saw.map(path => (
        <path key={path} d={path} fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.8" strokeLinejoin="round" />
      ))}
      {reviews.map(x => (
        <circle key={x} cx={x} cy={y(1)} r="3" fill="var(--color-text-secondary)" />
      ))}
      <path d={\`M\${today} \${TOP - 8}V\${FLOOR}\`} stroke="var(--color-text-primary)" strokeWidth="1.5" />
      <text x={today} y={FLOOR + 18} textAnchor={past === 0 ? 'start' : 'middle'} {...stylex.props(s.axis)}>
        Today
      </text>
      <text x={W} y={FLOOR + 18} textAnchor="end" {...stylex.props(s.axis)}>
        {spell(Math.round(ahead))}
      </text>
      {isTurned && (
        <g>
          {(['again', 'hard', 'good', 'easy'] as Grade[]).map(grade => {
            const isShown = shown.includes(grade);
            const isAlone = pointed === grade;
            const day = grade === 'again' ? 0 : days[grade];
            return (
              <Fragment key={grade}>
                <path d={curveOf(grade)} fill="none" stroke={\`var(--fr-\${grade})\`} strokeWidth={isAlone ? 3.5 : 2.2} opacity={isShown ? 1 : 0.16} strokeLinecap="round" />
                {grade !== 'again' && isShown && <circle cx={aheadX(day)} cy={y(0.9)} r={isAlone ? 6 : 4} fill={\`var(--fr-\${grade})\`} stroke="var(--color-background-body)" strokeWidth="2" />}
                {isAlone && grade !== 'again' && (
                  <text x={Math.min(aheadX(day), W - 30)} y={y(0.9) - 13} textAnchor="middle" fill={\`var(--fr-\${grade})\`} {...stylex.props(s.flag)}>
                    {spell(day)}
                  </text>
                )}
              </Fragment>
            );
          })}
        </g>
      )}
      {chance !== null && <circle cx={today} cy={y(chance)} r="5.5" fill="var(--color-text-primary)" stroke="var(--color-background-body)" strokeWidth="2" />}
    </svg>
  );
}

function Memory({item, pointed, isTurned}: CurveProps) {
  const chance = oddsNow(item);
  const last = item.gaps[item.gaps.length - 1];
  return (
    <aside aria-label="Memory" {...stylex.props(s.memory)}>
      <Heading level={2} xstyle={s.h2}>
        Your memory of it
      </Heading>
      <div {...stylex.props(s.now)}>{chance === null ? 'You have not seen this one before. Your answer sets where the curve starts.' : \`The odds of knowing it today were \${Math.round(chance * 100)}%. A word comes back when its odds get near 90%.\`}</div>
      <Curve item={item} pointed={pointed} isTurned={isTurned} />
      <dl {...stylex.props(s.facts)}>
        <div>
          <dd {...stylex.props(s.factValue)}>{item.gaps.length}</dd>
          <dt {...stylex.props(s.factName)}>times seen</dt>
        </div>
        <div>
          <dd {...stylex.props(s.factValue)}>{last === undefined ? 'Never' : last === 1 ? '1 day' : \`\${last} days\`}</dd>
          <dt {...stylex.props(s.factName)}>since last time</dt>
        </div>
        <div>
          <dd {...stylex.props(s.factValue)}>{item.slips}</dd>
          <dt {...stylex.props(s.factName)}>forgotten</dt>
        </div>
      </dl>
    </aside>
  );
}

// ============= END OF THE DECK =============

function Finished({deck, session, onMissed, onNext}: {deck: Deck; session: Session; onMissed: (cards: Card[]) => void; onNext: (() => void) | null}) {
  const {answers} = session;
  const firstTry = new Map<string, Answer>();
  const lastTry = new Map<string, Answer>();
  for (const entry of answers) {
    if (!firstTry.has(entry.card.id)) firstTry.set(entry.card.id, entry);
    lastTry.set(entry.card.id, entry);
  }
  const knew = Array.from(firstTry.values()).filter(entry => entry.grade !== 'again').length;
  const missed = Array.from(firstTry.values()).filter(entry => entry.grade === 'again' || entry.grade === 'hard');
  const rows = Array.from(lastTry.values()).sort((a, b) => a.days - b.days);
  const counts = GRADES.map(grade => ({...grade, count: answers.filter(entry => entry.grade === grade.id).length})).filter(grade => grade.count > 0);
  return (
    <div {...stylex.props(s.middle)}>
      <div {...stylex.props(s.done)}>
        <Heading level={2} xstyle={s.doneTitle}>
          {knew} of {firstTry.size} on the first try
        </Heading>
        <span {...stylex.props(s.now)}>{deck.name} is done for today.</span>
        <div aria-hidden="true" {...stylex.props(s.doneBar)}>
          {counts.map(grade => (
            <GradeBar key={grade.id} grade={grade.id} count={grade.count} />
          ))}
        </div>
        <div {...stylex.props(s.doneKeys)}>
          {counts.map(grade => (
            <span key={grade.id} {...stylex.props(s.doneKey)}>
              <GradeDot grade={grade.id} />
              {grade.count} {grade.name.toLowerCase()}
            </span>
          ))}
        </div>
        <div {...stylex.props(s.doneActions)}>
          {onNext && <Button label="Next deck" size="lg" variant="primary" onClick={onNext} />}
          {missed.length > 0 && <Button label={missed.length === 1 ? 'Practice the 1 that was hard' : \`Practice the \${missed.length} that were hard\`} size="lg" onClick={() => onMissed(missed.map(entry => entry.card))} />}
        </div>
        <ul {...stylex.props(s.doneList)}>
          {rows.map(entry => (
            <li key={entry.card.id} {...stylex.props(s.doneRow)}>
              <DoneWord item={entry.card} />
              <span>{entry.card.meaning}</span>
              <span {...stylex.props(s.small, s.doneWhen)}>{entry.days === 0 ? 'Today' : spell(entry.days)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function GradeBar({grade, count}: {grade: Grade; count: number}) {
  return <span {...stylex.props(s.donePart, s.donePartSize(count), grade === 'again' && s.again, grade === 'hard' && s.hard, grade === 'good' && s.good, grade === 'easy' && s.easy)} />;
}

function GradeDot({grade}: {grade: Grade}) {
  return <span {...stylex.props(s.dot, grade === 'again' && s.again, grade === 'hard' && s.hard, grade === 'good' && s.good, grade === 'easy' && s.easy)} />;
}

function DoneWord({item}: {item: Card}) {
  const {kind} = item;
  return <span {...stylex.props(s.doneWord, kind === 'el' && s.el, kind === 'la' && s.la, kind === 'verb' && s.verb, kind === 'other' && s.other)}>{item.word}</span>;
}

function Tick({grade, isNow}: {grade?: Grade; isNow?: boolean}) {
  return <span {...stylex.props(s.tick, isNow && s.tickNow, grade === 'again' && s.again, grade === 'hard' && s.hard, grade === 'good' && s.good, grade === 'easy' && s.easy)} />;
}

// ============= PAGE =============

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="34" height="34" rx="9" fill="var(--color-accent)" />
      <rect x="11.5" y="6.5" width="14" height="18" rx="3" fill="var(--color-on-accent)" opacity="0.4" transform="rotate(12 18 16)" />
      <rect x="8" y="9.5" width="14" height="18" rx="3" fill="var(--color-on-accent)" />
      <path d="M12 21c0-5 6-5 6 0" stroke="var(--color-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M12.2 14.600c.9-1 1.9-1 2.8-.3s1.9.7 2.8-.3" stroke="var(--color-accent)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
    </svg>
  );
}

interface Snapshot {
  deck: string;
  session: Session;
}

export default function FlashcardReviewSession() {
  const [deckId, setDeckId] = useState('house');
  const [sessions, setSessions] = useState(START_SESSIONS);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [first, setFirst] = useState<SideFirst>('es');
  const [isTurned, setIsTurned] = useState(true);
  const [pointed, setPointed] = useState<Grade | null>(null);
  const isPhone = useMediaQuery('(max-width: 799px)');

  const deck = DECKS.find(entry => entry.id === deckId) ?? DECKS[0];
  const session = sessions[deckId];
  const now = session.queue.at(0);

  const open = (id: string) => {
    setDeckId(id);
    setIsTurned(false);
    setPointed(null);
  };

  const give = useCallback(
    (grade: Grade) => {
      const current = sessions[deckId];
      if (current.queue.length === 0) return;
      setHistory(list => [...list, {deck: deckId, session: current}]);
      setSessions({...sessions, [deckId]: answer(current, grade)});
      setIsTurned(false);
      setPointed(null);
    },
    [sessions, deckId],
  );

  const undo = useCallback(() => {
    const last = history.at(-1);
    if (!last) return;
    setSessions({...sessions, [last.deck]: last.session});
    setHistory(history.slice(0, -1));
    setDeckId(last.deck);
    setIsTurned(true);
    setPointed(null);
  }, [history, sessions]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (event.key === ' ' && !target?.closest('button, input, [role=radio]')) {
        event.preventDefault();
        setIsTurned(value => !value);
        return;
      }
      if (event.key.toLowerCase() === 'z') undo();
      const grade = GRADES.find(entry => entry.key === event.key);
      if (grade && isTurned) give(grade.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [give, undo, isTurned]);

  const nextDeck = DECKS.find(entry => entry.id !== deckId && sessions[entry.id].queue.length > 0);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <Mark />
                <Heading level={1} xstyle={s.titleText}>
                  Spanish
                </Heading>
              </div>
              <SegmentedControl label="Side to show first" value={first} onChange={value => setFirst(value as SideFirst)}>
                <SegmentedControlItem value="es" label={isPhone ? 'Spanish' : 'Spanish first'} />
                <SegmentedControlItem value="en" label={isPhone ? 'English' : 'English first'} />
              </SegmentedControl>
              <IconButton label="Undo" tooltip="Undo (Z)" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={history.length === 0} onClick={undo} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.frame)}>
              <Decks sessions={sessions} current={deckId} onOpen={open} />
              {now ? (
                <>
                  <main {...stylex.props(s.middle)}>
                    <div {...stylex.props(s.ticks)}>
                      <div role="img" aria-label={\`\${session.answers.length} answered, \${session.queue.length} to go\`} {...stylex.props(s.tickBar)}>
                        {session.answers.map((entry, index) => (
                          <Tick key={index} grade={entry.grade} />
                        ))}
                        {session.queue.map((entry, index) => (
                          <Tick key={\`q\${index}\`} isNow={index === 0} />
                        ))}
                      </div>
                      <span {...stylex.props(s.small)}>{session.queue.length} to go</span>
                    </div>
                    <FlipCard item={now} first={first} isTurned={isTurned} onTurn={() => setIsTurned(!isTurned)} under={session.queue.length - 1} />
                    <Answers item={now} isTurned={isTurned} onTurn={() => setIsTurned(true)} onAnswer={give} onPoint={setPointed} />
                  </main>
                  <Memory item={now} pointed={pointed} isTurned={isTurned} />
                </>
              ) : (
                <Finished
                  deck={deck}
                  session={session}
                  onMissed={cards => {
                    setHistory([...history, {deck: deckId, session}]);
                    setSessions({...sessions, [deckId]: {queue: cards, answers: []}});
                    setIsTurned(false);
                  }}
                  onNext={nextDeck ? () => open(nextDeck.id) : null}
                />
              )}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};