var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * A live meeting, from the host's seat.
 *
 * Frame: a 56px top bar | the stage (what matters now, with a strip of people
 * beside it) and its captions | a dock with the controls. A 340px panel for
 * chat and people sits at the end and can be closed.
 *
 * The stage follows the conversation. Whoever the current caption belongs to
 * gets the ring, their mouth moves, and they are always in the strip even when
 * the strip is full. Captions advance on a timer through a fixed script.
 *
 * Interaction contract:
 *   focus / grid  one large tile, or everyone the same size
 *   pin           any tile can take the stage and hold it
 *   slides        the deck has pages, and presenting can be taken over
 *   reactions     float up from the corner with the sender's name
 *   hands         queue in order; giving the floor unmutes and pins the person
 *   chat, people  live counts, mute one or everyone, unread while closed
 *   leave         ends in a page with a way back in
 *
 * Responsive contract:
 *   >=1120px  stage with a side strip | panel
 *   >=760px   stage with a side strip; the panel opens in a sheet
 *   <760px    stage on top, people two across below it, chat and people share
 *             one control, presenting and captions stay with the desktop
 *
 * Container policy: only video and slides are framed. The room follows the
 * scheme; video and slides keep their own colours. Fixture policy: people are
 * drawn, the script is fixed, and the call starts at 24:18.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CaptionsIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HandIcon,
  LayoutGridIcon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  PhoneIcon,
  PinIcon,
  PinOffIcon,
  PresentationIcon,
  SendHorizontalIcon,
  SmilePlusIcon,
  SquareIcon,
  UsersRoundIcon,
  VideoIcon,
  VideoOffIcon,
  XIcon,
} from 'lucide-react';

// ============= PEOPLE =============

type Hair = 'short' | 'bob' | 'bun' | 'long' | 'curls' | 'scarf' | 'swept' | 'bald';
type Scene = 'shelf' | 'window' | 'plant' | 'lamp' | 'map' | 'tiles';

interface Look {
  skin: string;
  shade: string;
  hair: string;
  style: Hair;
  top: string;
  collar?: string;
  wall: string;
  scene: Scene;
  hasGlasses?: boolean;
  hasBeard?: boolean;
  hasHeadset?: boolean;
}

interface Person {
  name: string;
  role: string;
  look: Look;
}

const PEOPLE = {
  you: {
    name: 'Priya Raman',
    role: 'Host, you',
    look: {skin: '#B97B52', shade: '#A0653F', hair: '#231714', style: 'long', top: '#7A2E4C', wall: '#D9C7B4', scene: 'plant'},
  },
  marcus: {
    name: 'Marcus Webb',
    role: 'Engineering',
    look: {skin: '#7B4A2E', shade: '#653A22', hair: '#1B1412', style: 'short', top: '#E8E2D4', collar: '#CFC6B2', wall: '#4F6B6A', scene: 'shelf', hasBeard: true},
  },
  sofia: {
    name: 'Sofia Ortiz',
    role: 'Customer success',
    look: {skin: '#E2AC84', shade: '#CB9067', hair: '#4A2A1C', style: 'curls', top: '#2F5D8A', wall: '#E7D5C0', scene: 'window'},
  },
  jonah: {
    name: 'Jonah Fields',
    role: 'Operations',
    look: {skin: '#F1C8A6', shade: '#DBA985', hair: '#B4683A', style: 'swept', top: '#3E4A3B', collar: '#D8DCCB', wall: '#8C9FB0', scene: 'map', hasGlasses: true},
  },
  nadia: {
    name: 'Nadia Haas',
    role: 'Support',
    look: {skin: '#EBBD9A', shade: '#D49E79', hair: '#D9B26A', style: 'bob', top: '#C4573A', wall: '#C9D3C4', scene: 'lamp', hasHeadset: true},
  },
  amira: {
    name: 'Amira Saleh',
    role: 'Legal',
    look: {skin: '#D29A70', shade: '#B98056', hair: '#2E6E73', style: 'scarf', top: '#23484C', wall: '#E4D9C9', scene: 'shelf'},
  },
  tariq: {
    name: 'Tariq Aziz',
    role: 'Maps',
    look: {skin: '#A8683F', shade: '#8F5430', hair: '#2A1B16', style: 'bald', top: '#D8A23C', wall: '#5B5470', scene: 'window', hasBeard: true, hasGlasses: true},
  },
  mei: {
    name: 'Mei Lin',
    role: 'Research',
    look: {skin: '#F0CBA9', shade: '#DAAE88', hair: '#1D1A1E', style: 'bun', top: '#5E7F6B', wall: '#D3C3CF', scene: 'tiles'},
  },
} satisfies Record<string, Person>;

type PersonId = keyof typeof PEOPLE;
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
const nameOf = (id: PersonId) => PEOPLE[id].name;
const lookOf = (id: PersonId): Look => PEOPLE[id].look;
const firstName = (id: PersonId) => (id === 'you' ? 'You' : nameOf(id).split(' ')[0]);

// ============= THE CONVERSATION =============

interface Line {
  who: PersonId;
  text: string;
  /** The page of the deck this line is about. */
  slide: number;
  cheer?: [PersonId, string];
}

const SCRIPT: Line[] = [
  {who: 'marcus', slide: 0, text: 'So eleven of the thirteen checks are done, and the last two both close this week.', cheer: ['sofia', '🎉']},
  {who: 'jonah', slide: 0, text: 'The crew training one is mine. The videos are ready, we are waiting on captions.', cheer: ['mei', '👍']},
  {who: 'marcus', slide: 1, text: 'This is the one I am happiest about. A full map now syncs in seventeen seconds.', cheer: ['tariq', '👏']},
  {who: 'sofia', slide: 1, text: 'That was over forty when the pilot started. The Bergen crews noticed straight away.', cheer: ['nadia', '❤️']},
  {who: 'nadia', slide: 1, text: 'Can we put that number in the help page? It is the first thing people ask.'},
  {who: 'marcus', slide: 2, text: 'We start with forty crews in Oslo and Bergen, and only move on after a clean week.'},
  {who: 'jonah', slide: 2, text: 'Both cities have someone on site for the first three days.', cheer: ['amira', '👍']},
];
const LINE_MS = 5200;

interface Message {
  id: string;
  who: PersonId;
  at: string;
  text: string;
}

const MESSAGES: Message[] = [
  {id: 'm1', who: 'sofia', at: '14:06', text: 'Notes are in the launch plan, under Rollout.'},
  {id: 'm2', who: 'tariq', at: '14:11', text: 'Does the 1.8 GB include contour lines?'},
  {id: 'm3', who: 'marcus', at: '14:12', text: 'Yes. Without them it is about 600 MB.'},
  {id: 'm4', who: 'you', at: '14:13', text: 'Good, that is what the smaller download will use.'},
  {id: 'm5', who: 'mei', at: '14:19', text: 'I can share the three crew interviews after this if that helps.'},
  {id: 'm6', who: 'nadia', at: '14:23', text: 'Please do, I have two tickets that sound like the same thing.'},
];

const EMOJI = ['👍', '👏', '🎉', '❤️', '😂', '😮'];

interface Floater {
  id: number;
  emoji: string;
  who: PersonId;
  lane: number;
}

const START = 24 * 60 + 18;
const clock = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--ls-room': 'light-dark(#E9EDEA, #101211)',
  '--ls-panel': 'light-dark(#FFFFFF, #1C1E1D)',
  '--ls-key': 'light-dark(#FFFFFF, #2A2D2B)',
  '--ls-key-hover': 'light-dark(#F5F7F5, #353937)',
  '--ls-key-on': 'light-dark(#1B211E, #F1F4F2)',
  '--ls-key-on-ink': 'light-dark(#FFFFFF, #161A18)',
  '--ls-off': 'light-dark(#F9DADA, #4A2325)',
  '--ls-off-ink': 'light-dark(#A01526, #FFB3B8)',
  '--ls-leave': 'light-dark(#C81E33, #D93350)',
  '--ls-voice': 'light-dark(#F0A400, #FFC23D)',
  '--ls-hand': 'light-dark(#7A5000, #FFD071)',
  '--ls-hand-bg': 'light-dark(#FFF0CC, #3D3014)',
  '--ls-mine': 'light-dark(#E4EAE6, #2C312E)',
} as CSSProperties;

const SHEETED = '@media (max-width: 1119px)';
const PHONE = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const RING_ON_VIDEO = {default: 'none', ':focus-visible': '2px solid #FFFFFF'};

const rise = stylex.keyframes({
  '0%': {opacity: 0, transform: 'translateY(20px) scale(0.6)'},
  '10%': {opacity: 1, transform: 'translateY(0) scale(1.08)'},
  '18%': {transform: 'translateY(-14px) scale(1)'},
  '70%': {opacity: 1},
  '100%': {opacity: 0, transform: 'translateY(-240px) scale(1)'},
});
const fade = stylex.keyframes({'0%': {opacity: 1}, '80%': {opacity: 1}, '100%': {opacity: 0}});
const talk = stylex.keyframes({
  '0%': {transform: 'scaleY(0.35)'},
  '30%': {transform: 'scaleY(1)'},
  '55%': {transform: 'scaleY(0.5)'},
  '80%': {transform: 'scaleY(0.9)'},
  '100%': {transform: 'scaleY(0.35)'},
});
const level = stylex.keyframes({'0%': {height: '30%'}, '50%': {height: '100%'}, '100%': {height: '30%'}});

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [SHEETED]: 'minmax(0, 1fr)'},
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--ls-room)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  call: {
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    minWidth: 0,
    height: '100dvh',
    boxSizing: 'border-box',
    paddingInline: {default: 16, [PHONE]: 12},
  },
  // ---- top bar ----
  bar: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 12, minHeight: 56},
  barTitle: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  rec: {display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  recDot: {width: 9, height: 9, borderRadius: 5, backgroundColor: 'var(--ls-leave)'},
  sub: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  // ---- stage ----
  middle: {position: 'relative', display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto', minHeight: 0},
  focus: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 204px', [PHONE]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(0, 1fr)', [PHONE]: 'auto minmax(0, 1fr)'},
    gap: 10,
    minHeight: 0,
  },
  strip: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gridAutoRows: 'minmax(0, 1fr)',
    gap: 10,
    minHeight: 0,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    gridAutoRows: 'minmax(0, 1fr)',
    gap: 10,
    minHeight: 0,
  },
  tile: {
    position: 'relative',
    minWidth: 0,
    minHeight: 0,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#22312C',
    color: '#FFFFFF',
  },
  tileDark: {backgroundColor: '#3A3240'},
  tileMain: {aspectRatio: {default: 'auto', [PHONE]: '16 / 10'}},
  art: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  voice: {position: 'absolute', inset: 0, borderRadius: 16, boxShadow: 'inset 0 0 0 3px var(--ls-voice)', pointerEvents: 'none'},
  plate: {
    position: 'absolute',
    insetInlineStart: 8,
    bottom: 8,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    maxWidth: 'calc(100% - 16px)',
    height: 24,
    paddingInline: 8,
    boxSizing: 'border-box',
    borderRadius: 12,
    backgroundColor: 'rgba(12, 17, 15, 0.72)',
    fontSize: 13,
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  plateBig: {height: 32, borderRadius: 16, paddingInline: 12, fontSize: 14, insetInlineStart: 12, bottom: 12},
  raised: {
    position: 'absolute',
    insetInlineStart: 8,
    top: 8,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingInline: 8,
    borderRadius: 12,
    backgroundColor: '#FFD071',
    color: '#3A2700',
    fontSize: 13,
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  pin: {
    position: 'absolute',
    insetInlineEnd: 6,
    top: 6,
    display: 'grid',
    placeItems: 'center',
    width: 30,
    height: 30,
    borderWidth: 0,
    borderRadius: 15,
    backgroundColor: 'rgba(12, 17, 15, 0.72)',
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: RING_ON_VIDEO,
    opacity: {default: 0, ':focus-visible': 1},
  },
  pinShown: {opacity: 1},
  off: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center'},
  offFace: {position: 'relative', height: '56%', maxHeight: 160, aspectRatio: '1', borderRadius: '50%', overflow: 'hidden', boxShadow: '0 0 0 4px rgba(255, 255, 255, 0.14)'},
  more: {
    display: 'grid',
    gridTemplateRows: '1fr auto',
    width: '100%',
    minHeight: 0,
    padding: 10,
    borderWidth: 0,
    borderRadius: 16,
    boxSizing: 'border-box',
    backgroundColor: {default: 'var(--ls-key)', ':hover': 'var(--ls-key-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    outline: RING,
  },
  moreFaces: {display: 'flex', alignItems: 'center', justifyContent: 'center'},
  moreFace: {position: 'relative', width: 48, height: 48, borderRadius: 24, overflow: 'hidden', boxShadow: '0 0 0 2.5px var(--ls-key)'},
  moreNext: {marginInlineStart: -10},
  bars: {display: 'inline-flex', alignItems: 'center', gap: 2, width: 12, height: 12, color: '#FFC23D'},
  barsInList: {color: 'var(--ls-voice)', height: 14},
  barLine: {width: 2.5, height: '40%', borderRadius: 2, backgroundColor: 'currentColor', animationName: {default: level, [CALM]: 'none'}, animationDuration: '620ms', animationIterationCount: 'infinite'},
  barLate: {animationDelay: '-210ms'},
  barLater: {animationDelay: '-400ms'},
  mouthTalk: {transformBox: 'fill-box', transformOrigin: 'center', animationName: {default: talk, [CALM]: 'none'}, animationDuration: '520ms', animationIterationCount: 'infinite'},
  // ---- slides ----
  deck: {backgroundColor: '#F7F5EE', color: '#FFFFFF'},
  deckMain: {aspectRatio: {default: 'auto', [PHONE]: '16 / 12'}},
  deckArt: {position: 'absolute', inset: 0, width: '100%', height: {default: '100%', [PHONE]: 'auto'}, aspectRatio: {default: 'auto', [PHONE]: '960 / 600'}, fontFamily: 'var(--font-family-body)'},
  deckTools: {
    position: 'absolute',
    insetInlineEnd: 12,
    bottom: 12,
    display: 'flex',
    alignItems: 'center',
    height: 32,
    borderRadius: 16,
    paddingInline: 2,
    backgroundColor: 'rgba(12, 17, 15, 0.8)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
  },
  deckButton: {display: 'grid', placeItems: 'center', width: 30, height: 28, borderWidth: 0, borderRadius: 14, backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.18)'}, color: 'inherit', cursor: 'pointer', outline: RING_ON_VIDEO},
  // ---- captions ----
  captions: {display: 'grid', alignContent: 'center', justifySelf: 'center', gap: 2, width: '100%', maxWidth: 800, height: {default: 76, [PHONE]: 84}, paddingInline: {default: 8, [PHONE]: 4}, boxSizing: 'border-box'},
  caption: {display: 'grid', gridTemplateColumns: {default: '72px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 14, fontSize: {default: 17, [PHONE]: 16}, lineHeight: {default: '25px', [PHONE]: '22px'}},
  captionWho: {fontWeight: 600, textAlign: {default: 'end', [PHONE]: 'start'}, fontSize: {default: 17, [PHONE]: 13}, lineHeight: {default: '25px', [PHONE]: '18px'}},
  captionText: {textWrap: 'pretty'},
  captionOld: {color: 'var(--color-text-secondary)', fontSize: 14, lineHeight: '20px'},
  captionOldWho: {fontSize: 14, lineHeight: '20px', fontWeight: 500},
  // ---- reactions ----
  floats: {position: 'absolute', insetInlineStart: 20, bottom: 150, width: 200, height: 0, pointerEvents: 'none', zIndex: 4},
  float: {
    position: 'absolute',
    bottom: 0,
    display: 'grid',
    justifyItems: 'center',
    gap: 2,
    fontSize: 38,
    lineHeight: '44px',
    animationName: {default: rise, [CALM]: fade},
    animationDuration: '3.6s',
    animationTimingFunction: 'cubic-bezier(0.3, 0.5, 0.5, 1)',
    animationFillMode: 'forwards',
  },
  floatWho: {paddingInline: 8, borderRadius: 10, backgroundColor: 'rgba(12, 17, 15, 0.78)', color: '#FFFFFF', fontSize: 12, lineHeight: '20px', fontWeight: 500, whiteSpace: 'nowrap'},
  picker: {display: 'flex', gap: 2},
  pick: {width: 44, height: 44, borderWidth: 0, borderRadius: 14, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontSize: 24, cursor: 'pointer', outline: RING, transform: {default: 'none', ':active': 'scale(0.9)'}},
  // ---- dock ----
  dock: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr auto 1fr', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    minHeight: 76,
    paddingBlockEnd: {default: 0, [PHONE]: 'max(8px, env(safe-area-inset-bottom))'},
  },
  dockKeys: {display: 'flex', alignItems: 'center', justifyContent: {default: 'center', [PHONE]: 'space-between'}, gap: {default: 10, [PHONE]: 6}},
  dockEnd: {display: 'flex', justifyContent: 'flex-end', gap: 10},
  key: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 48,
    height: 48,
    padding: 0,
    borderWidth: 0,
    borderRadius: 24,
    backgroundColor: {default: 'var(--ls-key)', ':hover': 'var(--ls-key-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    transform: {default: 'none', ':active': 'scale(0.95)'},
    transitionProperty: 'transform, background-color',
    transitionDuration: {default: '120ms', [CALM]: '0ms'},
  },
  keyOn: {backgroundColor: {default: 'var(--ls-key-on)', ':hover': 'var(--ls-key-on)'}, color: 'var(--ls-key-on-ink)'},
  keyOff: {backgroundColor: {default: 'var(--ls-off)', ':hover': 'var(--ls-off)'}, color: 'var(--ls-off-ink)'},
  keyHand: {backgroundColor: {default: '#FFD071', ':hover': '#FFD071'}, color: '#3A2700'},
  leave: {width: {default: 72, [PHONE]: 60}, backgroundColor: {default: 'var(--ls-leave)', ':hover': 'var(--ls-leave)'}, color: '#FFFFFF'},
  leaveIcon: {display: 'grid', transform: 'rotate(135deg)'},
  dot: {position: 'absolute', insetInlineEnd: -2, top: -2, minWidth: 20, height: 20, boxSizing: 'border-box', paddingInline: 5, borderRadius: 10, backgroundColor: 'var(--ls-leave)', color: '#FFFFFF', fontSize: 12, lineHeight: '20px', fontWeight: 600, textAlign: 'center', fontVariantNumeric: 'tabular-nums'},
  // ---- panel ----
  panel: {display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', width: 340, height: 'calc(100dvh - 24px)', marginBlock: 12, marginInlineEnd: 12, borderRadius: 20, overflow: 'hidden', backgroundColor: 'var(--ls-panel)'},
  panelSheet: {display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', height: '76dvh', paddingBlockStart: 8, color: 'var(--color-text-primary)', fontSize: 14, lineHeight: '20px'},
  panelHead: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 8, padding: 12},
  panelBody: {overflowY: 'auto', paddingInline: 16, paddingBlock: 4},
  panelFoot: {padding: 12},
  messages: {display: 'grid', gap: 18, paddingBlockEnd: 8},
  message: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 10},
  messageHead: {display: 'flex', alignItems: 'baseline', gap: 8},
  messageText: {margin: 0, color: 'inherit', overflowWrap: 'anywhere', textWrap: 'pretty'},
  mine: {justifySelf: 'end', maxWidth: '84%', paddingBlock: 8, paddingInline: 14, borderRadius: 18, borderEndEndRadius: 5, backgroundColor: 'var(--ls-mine)', overflowWrap: 'anywhere', boxSizing: 'border-box'},
  avatar: {position: 'relative', display: 'block', width: 32, height: 32, borderRadius: 16, overflow: 'hidden', flexShrink: 0},
  sendRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8},
  hands: {display: 'grid', gap: 2, marginBlockEnd: 16, paddingBlock: 10, paddingInlineStart: 14, paddingInlineEnd: 8, borderRadius: 16, backgroundColor: 'var(--ls-hand-bg)'},
  handsTitle: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--ls-hand)'},
  handRow: {display: 'grid', gridTemplateColumns: '12px 32px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 8, minHeight: 42, fontVariantNumeric: 'tabular-nums'},
  listHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, marginBlockEnd: 4},
  listTitle: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'inherit'},
  personRow: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto auto', alignItems: 'center', columnGap: 10, minHeight: 52},
  status: {display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--color-text-secondary)'},
  statusVoice: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16},
  // ---- left ----
  gone: {display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 10, height: '100dvh', padding: 24, boxSizing: 'border-box', textAlign: 'center', backgroundColor: 'var(--ls-room)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 15, lineHeight: '22px'},
  goneFaces: {display: 'flex', marginBlockEnd: 10},
  goneFace: {position: 'relative', width: 64, height: 64, borderRadius: 32, overflow: 'hidden', boxShadow: '0 0 0 4px var(--ls-room)'},
  goneText: {margin: 0, maxWidth: 340, color: 'var(--color-text-secondary)', textWrap: 'balance'},
});

// ============= PORTRAITS =============

const BOOKS: Array<[number, number, string]> = [
  [14, 26, '#C8643C'], [28, 32, '#E3C98B'], [42, 24, '#3C5B73'], [56, 30, '#A9B79A'], [70, 27, '#7F3F4F'],
  [230, 30, '#E3C98B'], [244, 24, '#7F3F4F'], [258, 32, '#3C5B73'], [272, 27, '#C8643C'], [286, 30, '#A9B79A'], [300, 25, '#E3C98B'],
];
const TILE_LINES =
  'M0 40h320M0 80h320M0 120h320M0 160h320M40 0v200M80 0v200M120 0v200M160 0v200M200 0v200M240 0v200M280 0v200';

/** What is behind them. Everything is flat shapes on the wall colour. */
function Backdrop({scene, wall}: {scene: Scene; wall: string}) {
  return (
    <>
      <rect x="-20" y="-20" width="360" height="240" fill={wall} />
      {scene === 'shelf' &&
        [62, 124].map((y, row) => (
          <g key={y}>
            <rect y={y} width="320" height="5" fill="#000000" opacity="0.22" />
            {BOOKS.map(([x, h, fill], i) => (
              <rect key={x} x={x} y={y - h + ((i + row) % 3) * 3} width={10 + ((i + row) % 2) * 2} height={h - ((i + row) % 3) * 3} rx="1.5" fill={fill} opacity="0.9" />
            ))}
          </g>
        ))}
      {scene === 'window' && (
        <g>
          <rect x="206" y="14" width="104" height="112" rx="4" fill="#F6F1E4" />
          <rect x="213" y="21" width="90" height="98" fill="#A9D0DE" />
          <path d="M213 92c18-22 34-24 48-8s26 6 42-10v45h-90z" fill="#6D9A7C" />
          <circle cx="284" cy="42" r="10" fill="#FBE3A2" />
          <path d="M258 21v98M213 68h90" stroke="#F6F1E4" strokeWidth="5" />
          <rect x="200" y="124" width="116" height="7" rx="2" fill="#F6F1E4" />
        </g>
      )}
      {scene === 'plant' && (
        <g>
          <rect x="22" y="28" width="58" height="72" rx="3" fill="#F6F0E3" />
          <circle cx="51" cy="58" r="15" fill="#C8643C" />
          <path d="M28 82c12-12 20-12 28-4s12 6 18-2v18H28z" fill="#35564C" />
          <path d="M272 176v-46M272 150c-26-4-36-24-32-46 22 2 34 20 32 46zM272 138c-2-28 12-46 36-50 4 26-10 46-36 50zM272 168c14-14 30-14 40-4-10 14-28 14-40 4z" fill="#4C7A5A" stroke="#3C6448" strokeWidth="2" />
          <path d="M250 170h44l-6 30h-32z" fill="#B65B38" />
        </g>
      )}
      {scene === 'lamp' && (
        <g>
          <path d="M60 0v44" stroke="#33413A" strokeWidth="3" />
          <path d="M34 66a26 26 0 0 1 52 0z" fill="#33413A" />
          <path d="M38 66h44l20 84H18z" fill="#FFF3C9" opacity="0.45" />
          <rect x="232" y="36" width="70" height="50" rx="3" fill="#F7F3EA" />
          <path d="M240 78l18-24 12 14 8-8 16 18z" fill="#8AA38E" />
          <rect y="150" width="320" height="50" fill="#A9B8A3" />
        </g>
      )}
      {scene === 'map' && (
        <g>
          <rect x="216" y="22" width="92" height="76" rx="3" fill="#F4EFE2" />
          <path d="M224 44c20-10 34 2 48-6s18-4 30 2M224 62c24-8 40 6 78-2" fill="none" stroke="#9DB3A6" strokeWidth="1.6" />
          <path d="M226 82c12-34 28-10 40-30s18-14 32-14" fill="none" stroke="#C8643C" strokeWidth="2.5" strokeDasharray="4 4" />
          <circle cx="299" cy="37" r="4" fill="#C8643C" />
          <rect x="12" y="108" width="66" height="92" rx="3" fill="#6E8294" />
          <path d="M12 138h66M12 168h66" stroke="#5C7082" strokeWidth="3" />
          <rect x="22" y="92" width="26" height="16" rx="2" fill="#E3C98B" />
        </g>
      )}
      {scene === 'tiles' && (
        <g>
          <path d={TILE_LINES} stroke="#FFFFFF" strokeWidth="2" opacity="0.35" />
          <rect x="236" y="90" width="84" height="6" fill="#8D7387" />
          <rect x="246" y="64" width="16" height="26" rx="3" fill="#F2E8DB" />
          <rect x="268" y="56" width="12" height="34" rx="6" fill="#5E7F6B" />
          <circle cx="298" cy="78" r="12" fill="#D8A23C" />
        </g>
      )}
    </>
  );
}

const CURLS: Array<[number, number, number]> = [
  [126, 100, 13], [122, 82, 14], [127, 64, 15], [141, 50, 16], [160, 44, 17], [179, 50, 16], [193, 64, 15], [198, 82, 14], [194, 100, 13], [125, 117, 11], [195, 117, 11],
];

const HAIR_BACK: Partial<Record<Hair, string>> = {
  bob: 'M121 128C108 76 126 42 160 42s52 34 39 86c-4 12-18 14-24 6h-30c-6 8-20 6-24-6z',
  long: 'M116 176c-6-20 0-40-1-66-1-42 14-68 45-68s46 26 45 68c-1 26 5 46-1 66-12 8-28 6-34 0h-20c-6 6-22 8-34 0z',
  scarf: 'M160 40c-34 0-46 28-42 62 2 22 4 34-10 52 14 18 90 18 104 0-14-18-12-30-10-52 4-34-8-62-42-62z',
};
const HAIR_FRONT: Record<Hair, string> = {
  short: 'M129 90c-5-30 9-45 31-45s36 15 31 45c-1-8-3-14-6-18-14-6-36-6-50 0-3 4-5 10-6 18z',
  swept: 'M129 92c-6-24-2-38 8-44 14-10 44-10 54 6 6 10 4 24 0 38-1-12-5-20-11-24-14 6-30 4-41-2-4 6-8 14-10 26z',
  bob: 'M129 96c0-26 10-44 33-44 20 0 30 14 30 42-6-16-16-24-28-26-10 12-24 16-35 28z',
  long: 'M160 47c-20 0-32 20-32 48 14-6 26-18 32-34 6 16 18 28 32 34 0-28-12-48-32-48z',
  bun: 'M129 90c-1-28 11-43 31-43s32 15 31 43c-6-16-15-26-31-26s-25 10-31 26z',
  curls: 'M130 82c2-18 12-28 30-28s28 10 30 28c-8-10-14-13-18-14-8 6-16 0-20 2-8 2-14 4-22 12z',
  scarf: 'M160 44c-30 0-40 24-38 54 2 24 12 40 26 48-10-14-18-28-18-54 0-22 10-34 30-34s30 12 30 34c0 26-8 40-18 54 14-8 24-24 26-48 2-30-8-54-38-54z',
  bald: '',
};

/** A person drawn from a few choices. \`isTalking\` moves the mouth. */
function Portrait({look, isTalking = false, isClose = false}: {look: Look; isTalking?: boolean; isClose?: boolean}) {
  const {skin, shade, hair, style, top} = look;
  const brow = style === 'scarf' ? '#2A1B16' : hair;
  return (
    <svg viewBox={isClose ? '94 32 132 132' : '0 0 320 200'} preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.art)}>
      <Backdrop scene={look.scene} wall={look.wall} />
      <g transform={isClose ? undefined : 'translate(-24 -2) scale(1.15)'}>
        <path d={HAIR_BACK[style] ?? ''} fill={hair} />
        {style === 'bun' && <circle cx="160" cy="37" r="15" fill={hair} />}
        {style === 'curls' && CURLS.map(([x, y, r]) => <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r={r} fill={hair} />)}
        <path d="M146 116h28v32c0 10-28 10-28 0z" fill={shade} />
        <path d="M84 210c0-42 22-58 62-64 6 12 22 12 28 0 40 6 62 22 62 64z" fill={top} />
        {look.collar && <path d="M146 145l-10 6 15 21 9-14 9 14 15-21-10-6c-5 13-23 13-28 0z" fill={look.collar} />}
        {style !== 'scarf' && (
          <g fill={shade}>
            <circle cx="130" cy="96" r="6" />
            <circle cx="190" cy="96" r="6" />
          </g>
        )}
        <path d="M130 86c0-26 12-38 30-38s30 12 30 38c0 28-12 46-30 46s-30-18-30-46z" fill={skin} />
        {look.hasBeard && <path d="M130 90c0 29 12 46 30 46s30-17 30-46c-3 13-9 17-16 16-9-3-19-3-28 0-7 1-13-3-16-16z" fill={hair} />}
        <path d={HAIR_FRONT[style]} fill={hair} />
        {style === 'scarf' && <path d="M134 138c8 14 44 14 52 0 10 10 8 24-4 31-14 7-34 6-46-1-11-7-12-20-2-30z" fill={hair} />}
        <g fill="#1C1512">
          <ellipse cx="148.5" cy="90" rx="2.5" ry="3" />
          <ellipse cx="171.5" cy="90" rx="2.5" ry="3" />
        </g>
        <path d="M143 81.5c3-2.5 7-2.5 10-.8M167 80.7c3-1.7 7-1.7 10 .8" fill="none" stroke={brow} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M160 92c1 5 2.5 8 0 10" fill="none" stroke={shade} strokeWidth="2.2" strokeLinecap="round" />
        {isTalking ? (
          <ellipse cx="160" cy="114.5" rx="7" ry="5" fill="#6B2323" stroke={look.hasBeard ? '#C98A72' : 'none'} strokeWidth="1.5" {...stylex.props(s.mouthTalk)} />
        ) : (
          <path d="M152 112.5c5 4.5 11 4.5 16 0" fill="none" stroke={look.hasBeard ? '#E9B8A0' : '#8A3B32'} strokeWidth="2.4" strokeLinecap="round" />
        )}
        {look.hasGlasses && (
          <g fill="rgba(255, 255, 255, 0.16)" stroke="#1F1B1A" strokeWidth="2.2">
            <rect x="139" y="83" width="18" height="14" rx="6" />
            <rect x="163" y="83" width="18" height="14" rx="6" />
            <path d="M157 88h6M139 88l-8-2M181 88l8-2" fill="none" />
          </g>
        )}
        {look.hasHeadset && (
          <g fill="none" stroke="#22282B" strokeWidth="4.5" strokeLinecap="round">
            <path d="M123 92c-4-36 15-55 37-55s41 19 37 55" />
            <path d="M125 104c2 14 12 20 22 18" strokeWidth="2.5" />
            <g fill="#22282B" stroke="none">
              <rect x="117" y="86" width="11" height="21" rx="5" />
              <rect x="192" y="86" width="11" height="21" rx="5" />
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

function Avatar({id}: {id: PersonId}) {
  return (
    <span aria-hidden {...stylex.props(s.avatar)}>
      <Portrait look={lookOf(id)} isClose />
    </span>
  );
}

function VoiceBars({isInList = false}: {isInList?: boolean}) {
  return (
    <span aria-hidden {...stylex.props(s.bars, isInList && s.barsInList)}>
      <span {...stylex.props(s.barLine)} />
      <span {...stylex.props(s.barLine, s.barLate)} />
      <span {...stylex.props(s.barLine, s.barLater)} />
    </span>
  );
}

// ============= SLIDES =============

const SYNC = [41, 40, 38, 39, 34, 31, 32, 27, 24, 22, 19, 17];
const DECK_LABELS = [
  'Eleven of thirteen checks are done',
  'A full map syncs in 17 seconds, down from 41',
  'Forty crews in Oslo and Bergen start on 13 July',
];
const STAGES: Array<{when: string; crews: string; where: string; r: number}> = [
  {when: '13 July', crews: '40 crews', where: 'Oslo and Bergen', r: 26},
  {when: '10 August', crews: '600 crews', where: 'All Nordics', r: 56},
  {when: '8 September', crews: '4,100 crews', where: 'Everyone', r: 92},
];
const INK = '#17211D';
const SOFT = '#5E6A64';
const GREEN = '#1F7A55';
const AMBER = '#E9A21B';

function Slide({page}: {page: number}) {
  const x = (i: number) => 80 + (i / (SYNC.length - 1)) * 800;
  const y = (v: number) => 490 - (v / 45) * 270;
  const line = SYNC.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(1)} \${y(v).toFixed(1)}\`).join('');
  return (
    <svg viewBox="0 0 960 600" role="img" aria-label={DECK_LABELS[page]} {...stylex.props(s.deckArt)}>
      {page === 0 && (
        <g>
          <text x="80" y="104" fontSize="50" fontWeight="700" letterSpacing="-1.4" fill={INK}>
            Ready for 13 July?
          </text>
          <text x="74" y="292" fontSize="168" fontWeight="700" letterSpacing="-6" fill={GREEN}>
            11
          </text>
          <text x="232" y="292" fontSize="44" fontWeight="600" letterSpacing="-0.8" fill={SOFT}>
            of 13 checks done
          </text>
          {Array.from({length: 13}, (_, i) => (
            <rect key={i} x={80 + i * 62} y="336" width="52" height="52" rx="13" fill={i < 11 ? GREEN : 'none'} stroke={i < 11 ? 'none' : AMBER} strokeWidth="4" strokeDasharray={i < 11 ? undefined : '8 7'} />
          ))}
          {Array.from({length: 11}, (_, i) => (
            <path key={i} d={\`M\${94 + i * 62} 363l8 8 15-17\`} fill="none" stroke="#F7F5EE" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          <circle cx="90" cy="440" r="8" fill={AMBER} />
          <text x="112" y="450" fontSize="30" fill={INK}>
            Crew training videos, Friday
          </text>
          <circle cx="90" cy="488" r="8" fill={AMBER} />
          <text x="112" y="498" fontSize="30" fill={INK}>
            Smaller download for old tablets, Thursday
          </text>
        </g>
      )}
      {page === 1 && (
        <g>
          <text x="80" y="104" fontSize="50" fontWeight="700" letterSpacing="-1.4" fill={INK}>
            A full map syncs in 17 seconds
          </text>
          <text x="80" y="152" fontSize="28" fill={SOFT}>
            Slowest one in twenty, by week of the pilot
          </text>
          <path d={\`\${line}V490H80Z\`} fill={GREEN} opacity="0.12" />
          <path d={\`M80 \${y(20)}H880\`} stroke={AMBER} strokeWidth="4" strokeDasharray="3 11" strokeLinecap="round" />
          <text x="96" y={y(20) + 36} fontSize="24" fontWeight="600" fill="#7A5000">
            Goal, 20 s
          </text>
          <path d={line} fill="none" stroke={GREEN} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(0)} cy={y(41)} r="9" fill={GREEN} />
          <circle cx={x(11)} cy={y(17)} r="13" fill={GREEN} stroke="#F7F5EE" strokeWidth="5" />
          <text x="80" y={y(41) - 24} fontSize="32" fontWeight="700" fill={INK}>
            41 s
          </text>
          <text x="880" y={y(17) - 52} fontSize="48" fontWeight="700" textAnchor="end" fill={GREEN}>
            17 s
          </text>
          <path d="M80 490H880" stroke="#CFCBBD" strokeWidth="3" />
          <text x="80" y="526" fontSize="24" fill={SOFT}>
            Week 1
          </text>
          <text x="880" y="526" fontSize="24" textAnchor="end" fill={SOFT}>
            Week 12
          </text>
        </g>
      )}
      {page === 2 && (
        <g>
          <text x="80" y="104" fontSize="50" fontWeight="700" letterSpacing="-1.4" fill={INK}>
            Three stages, one rule
          </text>
          <text x="80" y="152" fontSize="28" fill={SOFT}>
            We only move on after a clean week
          </text>
          <path d="M224 300H390M524 300H630" stroke={GREEN} strokeWidth="5" strokeDasharray="2 13" strokeLinecap="round" />
          {STAGES.map((stage, i) => (
            <g key={stage.when}>
              <circle cx={186 + i * 272} cy="300" r={stage.r} fill={i === 0 ? GREEN : '#E3EDE4'} stroke={GREEN} strokeWidth="5" />
              <text x={186 + i * 272} y="440" fontSize="31" fontWeight="700" textAnchor="middle" fill={INK}>
                {stage.crews}
              </text>
              <text x={186 + i * 272} y="476" fontSize="25" textAnchor="middle" fill={INK}>
                {stage.where}
              </text>
              <text x={186 + i * 272} y="511" fontSize="25" textAnchor="middle" fill={SOFT}>
                {stage.when}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

// ============= DOCK KEY =============

function Key({
  label,
  icon,
  tone,
  count = 0,
  onPress,
  isPressed,
}: {
  label: string;
  icon: IconType;
  tone?: 'on' | 'off' | 'hand';
  count?: number;
  onPress: () => void;
  isPressed?: boolean;
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={count > 0 ? \`\${label}, \${count}\` : label}
        aria-pressed={isPressed}
        onClick={onPress}
        {...stylex.props(s.key, tone === 'on' && s.keyOn, tone === 'off' && s.keyOff, tone === 'hand' && s.keyHand)}>
        <Icon icon={icon} size="md" color="inherit" />
        {count > 0 && <span {...stylex.props(s.dot)}>{count}</span>}
      </button>
    </Tooltip>
  );
}

// ============= PAGE =============

type Panel = 'chat' | 'people';
type Main = PersonId | 'slides';

export default function MeetLiveStage() {
  const isWide = useMediaQuery('(min-width: 1120px)');
  const isPhone = useMediaQuery('(max-width: 759px)');

  const [elapsed, setElapsed] = useState(START);
  const [at, setAt] = useState(0);
  const [layout, setLayout] = useState<'focus' | 'grid'>('focus');
  const [pinned, setPinned] = useState<Main | null>(null);
  const [presenter, setPresenter] = useState<PersonId | null>('marcus');
  const [slide, setSlide] = useState(0);
  const [muted, setMuted] = useState<PersonId[]>(['you', 'tariq', 'mei', 'amira']);
  const [dark, setDark] = useState<PersonId[]>(['mei']);
  const [hands, setHands] = useState<PersonId[]>(['tariq', 'amira']);
  const [hasCaptions, setHasCaptions] = useState(true);
  const [panel, setPanel] = useState<Panel | null>('chat');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [messages, setMessages] = useState(MESSAGES);
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(2);
  const [floaters, setFloaters] = useState<Floater[]>([{id: 0, emoji: '🎉', who: 'sofia', lane: 0}]);
  const [isReacting, setIsReacting] = useState(false);
  const [removed, setRemoved] = useState<PersonId[]>([]);
  const [hovered, setHovered] = useState<Main | null>(null);
  const [hasLeft, setHasLeft] = useState(false);
  const nextId = useRef(1);
  const bodyRef = useRef<HTMLDivElement>(null);

  const here = PERSON_IDS.filter(id => !removed.includes(id));
  const line = SCRIPT[at];
  const speaker: PersonId | null = here.includes(line.who) && !muted.includes(line.who) ? line.who : null;

  const cheer = (who: PersonId, emoji: string) => {
    const id = nextId.current++;
    setFloaters(list => [...list, {id, emoji, who, lane: id % 4}]);
  };

  // ---- time ----
  useEffect(() => {
    if (hasLeft) return;
    const timer = window.setInterval(() => setElapsed(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [hasLeft]);
  useEffect(() => {
    if (hasLeft) return;
    const timer = window.setTimeout(() => {
      const next = (at + 1) % SCRIPT.length;
      setAt(next);
      if (presenter === 'marcus') setSlide(SCRIPT[next].slide);
      const reaction = SCRIPT[next].cheer;
      if (reaction) cheer(reaction[0], reaction[1]);
    }, LINE_MS);
    return () => window.clearTimeout(timer);
  }, [at, hasLeft, presenter]);
  useEffect(() => {
    if (panel === 'chat') bodyRef.current?.scrollTo({top: bodyRef.current.scrollHeight});
  }, [messages, panel, isSheetOpen]);

  // ---- actions ----
  const flip = (list: PersonId[], id: PersonId) =>
    list.includes(id) ? list.filter(entry => entry !== id) : [...list, id];
  const openPanel = (next: Panel) => {
    if (isWide) setPanel(panel === next ? null : next);
    else {
      setPanel(next);
      setIsSheetOpen(true);
    }
    if (next === 'chat') setUnread(0);
  };
  const send = () => {
    if (!draft.trim()) return;
    setMessages([...messages, {id: \`u\${nextId.current++}\`, who: 'you', at: '14:24', text: draft.trim()}]);
    setDraft('');
  };
  const pin = (id: Main) => {
    setPinned(pinned === id ? null : id);
    setLayout('focus');
  };
  const giveFloor = (id: PersonId) => {
    setHands(hands.filter(entry => entry !== id));
    setMuted(muted.filter(entry => entry !== id));
    setPinned(id);
    setLayout('focus');
    setIsSheetOpen(false);
  };
  const present = () => {
    if (presenter === 'you') return setPresenter(null);
    setPresenter('you');
    setPinned(null);
    setLayout('focus');
  };
  const remove = (id: PersonId) => {
    setRemoved([...removed, id]);
    setHands(hands.filter(entry => entry !== id));
    if (pinned === id) setPinned(null);
    if (presenter === id) setPresenter(null);
  };

  if (hasLeft) {
    return (
      <main style={PALETTE} {...stylex.props(s.gone)}>
        <span aria-hidden {...stylex.props(s.goneFaces)}>
          {here
            .filter(id => id !== 'you')
            .slice(0, 4)
            .map((id, i) => (
              <span key={id} {...stylex.props(s.goneFace)} style={{marginInlineStart: i ? -12 : 0}}>
                <Portrait look={lookOf(id)} isClose />
              </span>
            ))}
        </span>
        <Heading level={1} style={{fontSize: 26, lineHeight: '32px'}}>
          You left the meeting
        </Heading>
        <p {...stylex.props(s.goneText)}>
          {here.length - 1} people are still talking. You were there for {Math.floor(elapsed / 60)} minutes.
        </p>
        <div style={{marginBlockStart: 12}}>
          <Button label="Go back in" variant="primary" size="lg" onClick={() => setHasLeft(false)} />
        </div>
      </main>
    );
  }

  // ---- tiles ----
  const pinButton = (id: Main, label: string) => {
    const isPinned = pinned === id;
    const isShown = isPinned || hovered === id;
    return (
      <button type="button" aria-label={label} aria-pressed={isPinned} onClick={() => pin(id)} {...stylex.props(s.pin, isShown && s.pinShown)}>
        <Icon icon={isPinned ? PinOffIcon : PinIcon} size="sm" color="inherit" />
      </button>
    );
  };
  const tile = (id: PersonId, isMain = false) => {
    const name = nameOf(id);
    const isSpeaking = speaker === id;
    const isMuted = muted.includes(id);
    const isDark = dark.includes(id);
    const place = hands.indexOf(id);
    return (
      <div
        key={id}
        role="group"
        aria-label={isSpeaking ? \`\${name}, speaking\` : name}
        onMouseEnter={() => setHovered(id)}
        onMouseLeave={() => setHovered(null)}
        {...stylex.props(s.tile, isMain && s.tileMain, isDark && s.tileDark)}>
        {isDark ? (
          <div {...stylex.props(s.off)}>
            <span {...stylex.props(s.offFace)}>
              <Portrait look={lookOf(id)} isClose />
            </span>
          </div>
        ) : (
          <Portrait look={lookOf(id)} isTalking={isSpeaking} />
        )}
        {isSpeaking && <span aria-hidden {...stylex.props(s.voice)} />}
        {place >= 0 && (
          <span aria-label={\`Hand raised, \${place + 1} in line\`} {...stylex.props(s.raised)}>
            <Icon icon={HandIcon} size="xsm" color="inherit" />
            {place + 1}
          </span>
        )}
        <span {...stylex.props(s.plate, isMain && s.plateBig)}>
          {isSpeaking && <VoiceBars />}
          {isMuted && <Icon icon={MicOffIcon} size="xsm" color="inherit" />}
          <span {...stylex.props(s.clip)}>{isMain ? name : firstName(id)}</span>
        </span>
        {pinButton(id, pinned === id ? \`Unpin \${name}\` : \`Pin \${name}\`)}
      </div>
    );
  };
  const slides = (isMain: boolean) => (
    <div
      key="slides"
      role="group"
      aria-label="Slides"
      onMouseEnter={() => setHovered('slides')}
      onMouseLeave={() => setHovered(null)}
      {...stylex.props(s.tile, s.deck, isMain && s.deckMain)}>
      <Slide page={slide} />
      {isMain && (
        <span {...stylex.props(s.plate, s.plateBig)}>
          <Icon icon={PresentationIcon} size="xsm" color="inherit" />
          <span {...stylex.props(s.clip)}>
            {presenter === 'you' ? 'You are presenting' : \`\${firstName(presenter ?? 'marcus')} is presenting\`}
          </span>
        </span>
      )}
      {isMain ? (
        <div {...stylex.props(s.deckTools)}>
          <button type="button" aria-label="Previous slide" onClick={() => setSlide((slide + 2) % 3)} {...stylex.props(s.deckButton)}>
            <Icon icon={ChevronLeftIcon} size="sm" color="inherit" />
          </button>
          {slide + 1} of 3
          <button type="button" aria-label="Next slide" onClick={() => setSlide((slide + 1) % 3)} {...stylex.props(s.deckButton)}>
            <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
          </button>
        </div>
      ) : (
        pinButton('slides', 'Pin the slides')
      )}
    </div>
  );

  // The stage: what is pinned, else the slides, else whoever speaks.
  const canPin = pinned !== null && (pinned === 'slides' ? presenter !== null : here.includes(pinned));
  const main: Main = canPin && pinned ? pinned : presenter ? 'slides' : (speaker ?? here[1] ?? 'you');
  const hasSmallSlides = presenter !== null && main !== 'slides';
  const others = here.filter(id => id !== main);
  const room = isPhone ? 4 : 5;
  const needsMore = others.length + (hasSmallSlides ? 1 : 0) > room;
  const slots = room - (needsMore ? 1 : 0) - (hasSmallSlides ? 1 : 0);
  // The presenter comes first, and whoever speaks always has a place.
  const strip = [...others].sort((a, b) => Number(b === presenter) - Number(a === presenter)).slice(0, slots);
  if (speaker && speaker !== main && !strip.includes(speaker)) strip[strip.length - 1] = speaker;
  const unseen = others.filter(id => !strip.includes(id));

  let stage: ReactNode;
  if (layout === 'grid') {
    stage = (
      <div {...stylex.props(s.grid)}>
        {presenter && slides(false)}
        {here.map(id => tile(id))}
      </div>
    );
  } else {
    stage = (
      <div {...stylex.props(s.focus)}>
        {main === 'slides' ? slides(true) : tile(main, true)}
        <div {...stylex.props(s.strip)}>
          {hasSmallSlides && slides(false)}
          {strip.map(id => tile(id))}
          {needsMore && (
            <button type="button" onClick={() => openPanel('people')} {...stylex.props(s.more)}>
              <span aria-hidden {...stylex.props(s.moreFaces)}>
                {unseen.slice(0, 3).map((id, i) => (
                  <span key={id} {...stylex.props(s.moreFace, i > 0 && s.moreNext)}>
                    <Portrait look={lookOf(id)} isClose />
                  </span>
                ))}
              </span>
              {unseen.length} more
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---- panel ----
  const previous = SCRIPT[(at + SCRIPT.length - 1) % SCRIPT.length];
  const isMicOn = !muted.includes('you');
  const isCameraOn = !dark.includes('you');
  const isHandUp = hands.includes('you');
  const isPanelShown = isWide ? panel !== null : isSheetOpen;

  const peopleView = (
    <>
      {hands.length > 0 && (
        <section aria-label="Raised hands" {...stylex.props(s.hands)}>
          <h2 {...stylex.props(s.handsTitle)}>{hands.length === 1 ? 'One hand up' : \`\${hands.length} hands up\`}</h2>
          {hands.map((id, i) => (
            <div key={id} {...stylex.props(s.handRow)}>
              {i + 1}
              <Avatar id={id} />
              <span {...stylex.props(s.clip)}>{firstName(id)}</span>
              {id === 'you' ? (
                <Button label="Lower" size="sm" variant="ghost" onClick={() => setHands(flip(hands, 'you'))} />
              ) : (
                <Button label="Give the floor" size="sm" variant={i === 0 ? 'primary' : 'ghost'} onClick={() => giveFloor(id)} />
              )}
            </div>
          ))}
        </section>
      )}
      <div {...stylex.props(s.listHead)}>
        <h2 {...stylex.props(s.listTitle)}>In the call</h2>
        <Button label="Mute everyone" size="sm" variant="ghost" onClick={() => setMuted(here.filter(id => id !== 'you' || !isMicOn))} />
      </div>
      {here.map(id => {
        const isSpeaking = speaker === id;
        const isMuted = muted.includes(id);
        return (
          <div key={id} {...stylex.props(s.personRow)}>
            <Avatar id={id} />
            <div style={{minWidth: 0}}>
              <div {...stylex.props(s.clip, s.strong)}>{nameOf(id)}</div>
              <div {...stylex.props(s.sub, s.clip)}>{PEOPLE[id].role}</div>
            </div>
            <span {...stylex.props(s.status)}>
              {dark.includes(id) && <Icon icon={VideoOffIcon} size="sm" color="inherit" label="Camera off" />}
              {isSpeaking ? (
                <span {...stylex.props(s.statusVoice)}>
                  <VoiceBars isInList />
                </span>
              ) : (
                <Icon icon={isMuted ? MicOffIcon : MicIcon} size="sm" color="inherit" label={isMuted ? 'Muted' : 'Mic on'} />
              )}
            </span>
            <MoreMenu
              size="sm"
              label={\`More for \${nameOf(id)}\`}
              items={[
                {label: pinned === id ? 'Unpin' : 'Pin to the stage', onClick: () => pin(id)},
                {label: isMuted ? 'Unmute' : 'Mute', onClick: () => setMuted(flip(muted, id))},
                ...(id === 'you'
                  ? []
                  : [
                      {type: 'divider' as const},
                      {label: 'Remove from the call', variant: 'destructive' as const, onClick: () => remove(id)},
                    ]),
              ]}
            />
          </div>
        );
      })}
    </>
  );
  const chatView = (
    <div role="log" aria-label="Chat" {...stylex.props(s.messages)}>
      {messages.map(message =>
        message.who === 'you' ? (
          <div key={message.id} {...stylex.props(s.mine)}>
            {message.text}
          </div>
        ) : (
          <div key={message.id} {...stylex.props(s.message)}>
            <Avatar id={message.who} />
            <div>
              <div {...stylex.props(s.messageHead)}>
                <span {...stylex.props(s.strong)}>{firstName(message.who)}</span>
                <span {...stylex.props(s.sub)}>{message.at}</span>
              </div>
              <p {...stylex.props(s.messageText)}>{message.text}</p>
            </div>
          </div>
        ),
      )}
    </div>
  );
  const panelView = (
    <>
      <div {...stylex.props(s.panelHead)}>
        <SegmentedControl
          label="Panel"
          layout="fill"
          value={panel ?? 'chat'}
          onChange={value => {
            setPanel(value as Panel);
            if (value === 'chat') setUnread(0);
          }}>
          <SegmentedControlItem value="chat" label="Chat" />
          <SegmentedControlItem value="people" label={\`People \${here.length}\`} />
        </SegmentedControl>
        {isWide && <IconButton label="Close panel" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setPanel(null)} />}
      </div>
      <div ref={bodyRef} {...stylex.props(s.panelBody)}>
        {panel === 'people' ? peopleView : chatView}
      </div>
      {panel !== 'people' && (
        <div {...stylex.props(s.panelFoot)}>
          <div {...stylex.props(s.sendRow)}>
            <TextInput label="Message everyone" isLabelHidden size="lg" placeholder="Message everyone" value={draft} onChange={setDraft} onEnter={send} />
            <IconButton label="Send" size="lg" variant="primary" isDisabled={!draft.trim()} icon={<Icon icon={SendHorizontalIcon} size="sm" color="inherit" />} onClick={send} />
          </div>
        </div>
      )}
    </>
  );

  const reactKey = (
    <Popover
      isOpen={isReacting}
      onOpenChange={setIsReacting}
      placement="above"
      padding={1}
      label="React"
      content={
        <div {...stylex.props(s.picker)}>
          {EMOJI.map(emoji => (
            <button key={emoji} type="button" aria-label={\`React with \${emoji}\`} onClick={() => cheer('you', emoji)} {...stylex.props(s.pick)}>
              {emoji}
            </button>
          ))}
        </div>
      }>
      <button type="button" aria-label="React" title="React" {...stylex.props(s.key)}>
        <Icon icon={SmilePlusIcon} size="md" color="inherit" />
      </button>
    </Popover>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <main {...stylex.props(s.call)}>
        <header {...stylex.props(s.bar)}>
          <div {...stylex.props(s.barTitle)}>
            <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '22px'}}>
              Atlas launch readiness
            </Heading>
            <span {...stylex.props(s.rec)}>
              <span role="img" aria-label="Recording" title="Recording" {...stylex.props(s.recDot)} />
              {clock(elapsed)}
            </span>
          </div>
          {isPhone ? (
            <IconButton
              label={layout === 'grid' ? 'Show one large' : 'Show everyone'}
              variant="ghost"
              icon={<Icon icon={layout === 'grid' ? SquareIcon : LayoutGridIcon} size="sm" />}
              onClick={() => setLayout(layout === 'grid' ? 'focus' : 'grid')}
            />
          ) : (
            <SegmentedControl label="Layout" value={layout} onChange={value => setLayout(value as 'focus' | 'grid')}>
              <SegmentedControlItem value="focus" label="Focus" />
              <SegmentedControlItem value="grid" label="Grid" />
            </SegmentedControl>
          )}
        </header>

        <div {...stylex.props(s.middle)}>
          {stage}
          {hasCaptions && (
            <div aria-live="polite" aria-label="Captions" {...stylex.props(s.captions)}>
              {!isPhone && (
                <div aria-hidden {...stylex.props(s.caption, s.captionOld)}>
                  <span {...stylex.props(s.captionWho, s.captionOldWho)}>{firstName(previous.who)}</span>
                  <span {...stylex.props(s.clip)}>{previous.text}</span>
                </div>
              )}
              <div {...stylex.props(s.caption)}>
                <span {...stylex.props(s.captionWho)}>{firstName(line.who)}</span>
                <span {...stylex.props(s.captionText)}>{speaker ? line.text : 'is muted'}</span>
              </div>
            </div>
          )}
          <div aria-hidden {...stylex.props(s.floats)}>
            {floaters.map(floater => (
              <span
                key={floater.id}
                onAnimationEnd={() => setFloaters(list => list.filter(entry => entry.id !== floater.id))}
                {...stylex.props(s.float)}
                style={{insetInlineStart: floater.lane * 46}}>
                {floater.emoji}
                <span {...stylex.props(s.floatWho)}>{firstName(floater.who)}</span>
              </span>
            ))}
          </div>
        </div>

        <footer {...stylex.props(s.dock)}>
          {!isPhone && <span {...stylex.props(s.sub, s.clip)}>{isWide ? 'meet.kestrel.app/atlas' : ''}</span>}
          <div role="toolbar" aria-label="Call controls" {...stylex.props(s.dockKeys)}>
            <Key label={isMicOn ? 'Mute' : 'Unmute'} icon={isMicOn ? MicIcon : MicOffIcon} tone={isMicOn ? undefined : 'off'} onPress={() => setMuted(flip(muted, 'you'))} />
            <Key label={isCameraOn ? 'Turn camera off' : 'Turn camera on'} icon={isCameraOn ? VideoIcon : VideoOffIcon} tone={isCameraOn ? undefined : 'off'} onPress={() => setDark(flip(dark, 'you'))} />
            {!isPhone && <Key label={presenter === 'you' ? 'Stop presenting' : 'Present'} icon={PresentationIcon} tone={presenter === 'you' ? 'on' : undefined} isPressed={presenter === 'you'} onPress={present} />}
            {reactKey}
            <Key label={isHandUp ? 'Lower hand' : 'Raise hand'} icon={HandIcon} tone={isHandUp ? 'hand' : undefined} isPressed={isHandUp} onPress={() => setHands(flip(hands, 'you'))} />
            {!isPhone && <Key label={hasCaptions ? 'Hide captions' : 'Show captions'} icon={CaptionsIcon} tone={hasCaptions ? 'on' : undefined} isPressed={hasCaptions} onPress={() => setHasCaptions(!hasCaptions)} />}
            {isPhone && <Key label="Chat and people" icon={MessageSquareIcon} count={unread} onPress={() => openPanel('chat')} />}
            <Tooltip content="Leave">
              <button type="button" aria-label="Leave" onClick={() => setHasLeft(true)} {...stylex.props(s.key, s.leave)}>
                <span {...stylex.props(s.leaveIcon)}>
                  <Icon icon={PhoneIcon} size="md" color="inherit" />
                </span>
              </button>
            </Tooltip>
          </div>
          {!isPhone && (
            <div {...stylex.props(s.dockEnd)}>
              <Key label="People" icon={UsersRoundIcon} count={hands.length} tone={isPanelShown && panel === 'people' ? 'on' : undefined} onPress={() => openPanel('people')} />
              <Key label="Chat" icon={MessageSquareIcon} count={isPanelShown && panel === 'chat' ? 0 : unread} tone={isPanelShown && panel === 'chat' ? 'on' : undefined} onPress={() => openPanel('chat')} />
            </div>
          )}
        </footer>
      </main>

      {isWide && panel && (
        <aside aria-label="Chat and people" {...stylex.props(s.panel)}>
          {panelView}
        </aside>
      )}
      {!isWide && (
        <BottomSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} label="Chat and people" height="hug" padding={0}>
          <div style={PALETTE} {...stylex.props(s.panelSheet)}>
            {panelView}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};