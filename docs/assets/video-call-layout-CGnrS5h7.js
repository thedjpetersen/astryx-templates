var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Video Call Workspace: eight people plan a museum room together, and the stage
 * rearranges itself around whoever or whatever matters right now.
 *
 * Frame: LayoutHeader (call name, layout switcher, people and chat) |
 * LayoutContent: the stage, captions and the control dock | LayoutPanel end 332:
 * people or chat, when open.
 *
 * All three layouts come from one function that turns the stage size into a
 * rectangle per tile, so tiles glide between Gallery, Speaker and Screen instead
 * of being rebuilt. A fixed script decides who talks and how loud; the ring
 * around a tile, the mouth, the captions and the Speaker layout all follow it.
 *
 * Responsive contract:
 * - >=1100px: people and chat dock beside the stage.
 * - <1100px: they open in a drawer over it.
 * - <=640px: the strip of small tiles moves under the big one, layout buttons
 *   lose their words, and the dock keeps its six main buttons.
 *
 * Container policy: tiles are pictures, not cards.
 *
 * Color policy: tokens for chrome in both schemes. Tiles and the shared screen
 * are media, so their colors stay the same in light and dark. Green means
 * talking, red means leaving or muted.
 *
 * Fixture policy: a scripted conversation. No clocks, randomness, or network
 * assets. Every person is drawn from a few parts.
 */

import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, CaptionsIcon, HandIcon, MessageCircleIcon, MicIcon, MicOffIcon, PhoneIcon, PinIcon, ScreenShareIcon, SmileIcon, UsersIcon, VideoIcon, VideoOffIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Hair = 'bun' | 'short' | 'curly' | 'long' | 'bald' | 'bob' | 'cap' | 'scarf';
type Room = 'shelves' | 'window' | 'plant' | 'kitchen' | 'wall' | 'loft' | 'night' | 'studio';

interface Person {
  id: string;
  name: string;
  role: string;
  skin: string;
  hair: Hair;
  hairInk: string;
  top: string;
  room: Room;
  hasGlasses?: boolean;
  hasBeard?: boolean;
  isMuted: boolean;
  hasCamera: boolean;
}

const PEOPLE: Person[] = [
  {id: 'noa', name: 'Noa Levin', role: 'Curator', skin: '#E8B48C', hair: 'curly', hairInk: '#7A3B22', top: '#1F5D66', room: 'shelves', hasGlasses: true, isMuted: false, hasCamera: true},
  {id: 'jonah', name: 'Jonah Adeyemi', role: 'Exhibit design', skin: '#7A4A30', hair: 'short', hairInk: '#1C1411', top: '#E0A32E', room: 'studio', hasBeard: true, isMuted: false, hasCamera: true},
  {id: 'mina', name: 'Mina Park', role: 'Lighting', skin: '#F0C7A2', hair: 'bob', hairInk: '#221C1E', top: '#B8475A', room: 'window', isMuted: true, hasCamera: true},
  {id: 'you', name: 'You', role: 'Project lead', skin: '#C98D64', hair: 'long', hairInk: '#3A231A', top: '#5A6FB0', room: 'plant', isMuted: true, hasCamera: true},
  {id: 'arturo', name: 'Arturo Díaz', role: 'Builds', skin: '#C58A5F', hair: 'cap', hairInk: '#3E6B4B', top: '#D9D2C5', room: 'loft', hasBeard: true, isMuted: false, hasCamera: true},
  {id: 'zahra', name: 'Zahra Aziz', role: 'Education', skin: '#B87A52', hair: 'scarf', hairInk: '#4F8A8B', top: '#274B57', room: 'wall', isMuted: false, hasCamera: true},
  {id: 'piet', name: 'Piet de Wit', role: 'Aquarist', skin: '#F2C9AE', hair: 'bald', hairInk: '#C9C2B8', top: '#3C6FA8', room: 'kitchen', hasGlasses: true, hasBeard: true, isMuted: true, hasCamera: true},
  {id: 'ruth', name: 'Ruth Mbeki', role: 'Accessibility', skin: '#5E3826', hair: 'bun', hairInk: '#17100E', top: '#C96F3B', room: 'night', isMuted: true, hasCamera: true},
];

const SCREEN = 'screen';

/** Who says what. Each line is on for one turn. */
const SCRIPT: {who: string; line: string}[] = [
  {who: 'jonah', line: 'So you come in here, and the first thing you see is the big tide pool.'},
  {who: 'noa', line: 'And the kids will run straight at it. Which is fine, that is the point.'},
  {who: 'zahra', line: 'Can we put the touch tank before it? They need something to do with their hands.'},
  {who: 'jonah', line: 'We can swap them. The pipes run along that wall either way.'},
  {who: 'arturo', line: 'Swapping is cheap this week. Next week it is not.'},
  {who: 'noa', line: 'Then let us decide today. Ruth, is there room for two wheelchairs to pass?'},
];

/** Loudness while someone talks, one value per beat. */
const LEVELS = [0.35, 0.8, 0.55, 0.95, 0.4, 0.7, 1, 0.5, 0.75, 0.3, 0.6, 0.9, 0.45, 0.85, 0.2];
const BEATS_PER_LINE = 26;
const BEAT_MS = 190;
const START_SECONDS = 24 * 60 + 13;

interface Message {
  id: string;
  who: string;
  text: string;
}

const CHAT: Message[] = [
  {id: 'c1', who: 'piet', text: 'The anemones need shade until noon. Please no skylight over tank 2'},
  {id: 'c2', who: 'mina', text: 'I can angle the track lights away from it'},
  {id: 'c3', who: 'ruth', text: 'Aisles need 1.8 m for two chairs to pass. The plan shows 1.5 by the exit'},
  {id: 'c4', who: 'arturo', text: 'I can move that wall 30 cm'},
  {id: 'c5', who: 'ruth', text: 'Then I am happy'},
];

type Cheer = 'heart' | 'laugh' | 'wave' | 'yes';
const CHEERS: {id: Cheer; name: string}[] = [
  {id: 'heart', name: 'Love it'},
  {id: 'laugh', name: 'Funny'},
  {id: 'wave', name: 'Wave'},
  {id: 'yes', name: 'Agree'},
];

type Mode = 'gallery' | 'speaker' | 'screen';

function clock(total: number): string {
  return \`\${Math.floor(total / 60)}:\${String(total % 60).padStart(2, '0')}\`;
}

// ============= WHERE TILES GO =============

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const GAP = 10;

/** The biggest even tiles that fit, last row centred. */
function gallery(count: number, w: number, h: number): Box[] {
  let best = {area: 0, cols: 1, tw: w, th: h};
  for (let cols = 1; cols <= count; cols++) {
    const lines = Math.ceil(count / cols);
    const cellW = (w - GAP * (cols - 1)) / cols;
    const cellH = (h - GAP * (lines - 1)) / lines;
    const tw = Math.min(cellW, cellH * 1.75);
    const th = Math.min(cellH, tw * 1.25);
    // A half-empty last row looks unfinished, so full rows get a small head start.
    const area = tw * th * (count % cols === 0 ? 1.12 : 1);
    if (area > best.area) best = {area, cols, tw, th};
  }
  const {cols, tw, th} = best;
  const lines = Math.ceil(count / cols);
  const top = (h - lines * th - GAP * (lines - 1)) / 2;
  return Array.from({length: count}, (_, index) => {
    const line = Math.floor(index / cols);
    const inLine = line === lines - 1 ? count - cols * (lines - 1) : cols;
    const left = (w - inLine * tw - GAP * (inLine - 1)) / 2;
    return {x: left + (index % cols) * (tw + GAP), y: top + line * (th + GAP), w: tw, h: th};
  });
}

/** One big tile and a strip of the rest: beside it when wide, under it when not. */
function spotlight(count: number, focus: number, w: number, h: number): Box[] {
  const rest = count - 1;
  const isTall = w < 720;
  const boxes: Box[] = [];
  if (isTall) {
    const cols = 4;
    const lines = Math.ceil(rest / cols);
    const tw = (w - GAP * (cols - 1)) / cols;
    const th = Math.min(tw * 1.1, 104);
    const strip = lines * th + (lines - 1) * GAP;
    let slot = 0;
    for (let i = 0; i < count; i++) {
      if (i === focus) boxes.push({x: 0, y: 0, w, h: h - strip - GAP});
      else {
        boxes.push({x: (slot % cols) * (tw + GAP), y: h - strip + Math.floor(slot / cols) * (th + GAP), w: tw, h: th});
        slot += 1;
      }
    }
    return boxes;
  }
  const th = Math.min((h - GAP * (rest - 1)) / rest, 116);
  const tw = Math.min(th * 1.6, 176);
  const top = (h - rest * th - GAP * (rest - 1)) / 2;
  let slot = 0;
  for (let i = 0; i < count; i++) {
    if (i === focus) boxes.push({x: 0, y: 0, w: w - tw - GAP, h});
    else {
      boxes.push({x: w - tw, y: top + slot * (th + GAP), w: tw, h: th});
      slot += 1;
    }
  }
  return boxes;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#17363C, #D8EEF0)',
  '--color-text-accent': 'light-dark(#17363C, #D8EEF0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0E2226)',
  '--color-background-body': 'light-dark(#EEF1F0, #0F1314)',
  '--color-background-surface': 'light-dark(#EEF1F0, #0F1314)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B2122)',
  '--color-background-popover': 'light-dark(#FFFFFF, #222A2B)',
  '--color-text-secondary': 'light-dark(#5A6668, #9EABAD)',
  '--color-border': 'light-dark(#D9E0DF, #2C3536)',
  '--vc-talk': '#35C777',
  '--vc-talk-ink': 'light-dark(#13784A, #5EDB98)',
  '--vc-off': 'light-dark(#BF2F2B, #FF8D85)',
  '--vc-off-soft': 'light-dark(#FBDEDB, #4A2321)',
  '--vc-lift': 'light-dark(rgba(16, 32, 34, 0.12), rgba(0, 0, 0, 0.5))',
  '--vc-seg': 'light-dark(#DDE4E3, #1E2526)',
} as CSSProperties;

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const float = stylex.keyframes({
  '0%': {transform: 'translate(-50%, 10px) scale(0.5)', opacity: 0},
  '15%': {transform: 'translate(-50%, -8px) scale(1.15)', opacity: 1},
  '75%': {opacity: 1},
  '100%': {transform: 'translate(-50%, -90px) scale(1)', opacity: 0},
});
const ping = stylex.keyframes({from: {transform: 'translate(-50%, -50%) scale(0.4)', opacity: 1}, to: {transform: 'translate(-50%, -50%) scale(2.6)', opacity: 0}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 36},
  brand: {display: 'flex', alignItems: 'center', gap: 11, flexGrow: 1, flexBasis: 0, minWidth: 0},
  callName: {fontSize: 16, lineHeight: '21px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  time: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', display: {default: 'inline', [PHONE]: 'none'}},
  modes: {display: 'inline-flex', gap: 2, padding: 3, borderRadius: 13, backgroundColor: 'var(--vc-seg)'},
  mode: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 34,
    paddingInlineStart: 9,
    paddingInlineEnd: {default: 14, [PHONE]: 9},
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)', ':disabled': 'var(--color-text-disabled)'},
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  modeOn: {backgroundColor: 'var(--color-background-card)', color: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}, boxShadow: '0 1px 3px var(--vc-lift)'},
  modeWord: {display: {default: 'inline', [PHONE]: 'none'}},
  headEnd: {display: 'flex', justifyContent: 'flex-end', gap: 4, flexGrow: {default: 1, [PHONE]: 0}, flexBasis: {default: 0, [PHONE]: 'auto'}},

  // ---- stage ----
  main: {display: 'flex', flexDirection: 'column', height: '100%'},
  stage: {position: 'relative', flexGrow: 1, minHeight: 0, marginInline: {default: 16, [PHONE]: 10}, marginBlockStart: 4},
  tile: {
    position: 'absolute',
    top: 0,
    insetInlineStart: 0,
    overflow: 'hidden',
    borderRadius: 16,
    padding: 0,
    borderWidth: 0,
    backgroundColor: '#23303A',
    color: '#FFFFFF',
    transitionProperty: {default: 'transform, width, height', [REDUCED]: 'none'},
    transitionDuration: '0.42s',
    transitionTimingFunction: 'cubic-bezier(0.25, 0.85, 0.3, 1)',
  },
  tileHit: {position: 'absolute', inset: 0, zIndex: 1, width: '100%', padding: 0, borderWidth: 0, borderRadius: 16, backgroundColor: 'transparent', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '3px solid #FFFFFF'}, outlineOffset: -5},
  tileRing: {position: 'absolute', inset: 0, zIndex: 2, borderRadius: 16, pointerEvents: 'none', transitionProperty: 'box-shadow', transitionDuration: '0.18s'},
  art: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  plate: {
    position: 'absolute',
    insetInlineStart: 8,
    bottom: 8,
    zIndex: 3,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    maxWidth: 'calc(100% - 16px)',
    boxSizing: 'border-box',
    height: 28,
    paddingInline: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(10, 16, 18, 0.68)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    pointerEvents: 'none',
  },
  plateSmall: {insetInlineStart: 5, bottom: 5, height: 22, paddingInline: 7, fontSize: 12, borderRadius: 11},
  plateName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  plateOff: {display: 'inline-flex', color: '#FF9C94', flexShrink: 0},
  bars: {display: 'inline-flex', alignItems: 'center', gap: 2, height: 14, flexShrink: 0},
  barLine: {width: 3, borderRadius: 2, backgroundColor: 'var(--vc-talk)', transitionProperty: 'height', transitionDuration: '0.16s'},
  hand: {position: 'absolute', top: 8, insetInlineStart: 8, zIndex: 3, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 30, height: 30, borderRadius: 15, backgroundColor: '#FFC94D', color: '#3D2A00', pointerEvents: 'none'},
  pinned: {position: 'absolute', top: 8, insetInlineEnd: 8, zIndex: 3, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(10, 16, 18, 0.68)', pointerEvents: 'none'},
  noCam: {position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'},
  noCamDisc: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', fontWeight: 600},
  cheer: {position: 'absolute', insetInlineStart: '50%', bottom: '26%', zIndex: 4, pointerEvents: 'none', animationName: {default: float, [REDUCED]: 'none'}, animationDuration: '2.4s', animationTimingFunction: 'ease-out', animationFillMode: 'both'},
  mouth: {transformBox: 'fill-box', transformOrigin: 'center', transitionProperty: 'transform', transitionDuration: '0.14s'},

  // ---- shared screen ----
  screen: {backgroundColor: '#F7F3EA', colorScheme: 'light'},
  screenHit: {cursor: 'crosshair'},
  pointer: {position: 'absolute', zIndex: 3, pointerEvents: 'none', transitionProperty: {default: 'left, top', [REDUCED]: 'none'}, transitionDuration: '1.1s', transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)'},
  pointerName: {position: 'absolute', insetInlineStart: 14, top: 18, paddingInline: 8, height: 22, display: 'inline-flex', alignItems: 'center', borderRadius: 11, borderStartStartRadius: 3, backgroundColor: '#B06A00', color: '#FFFFFF', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap'},
  mark: {position: 'absolute', zIndex: 3, width: 14, height: 14, borderRadius: 7, transform: 'translate(-50%, -50%)', backgroundColor: '#3F56C5', boxShadow: '0 0 0 3px #FFFFFF', pointerEvents: 'none'},
  markPing: {position: 'absolute', insetInlineStart: '50%', top: '50%', width: 26, height: 26, borderRadius: 13, borderWidth: 3, borderStyle: 'solid', borderColor: '#3F56C5', boxSizing: 'border-box', animationName: {default: ping, [REDUCED]: 'none'}, animationDuration: '1.1s', animationIterationCount: 2, animationFillMode: 'both'},

  // ---- captions and dock ----
  foot: {display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0, gap: 8, paddingBlockStart: 10, paddingBlockEnd: {default: 16, [PHONE]: 14}, paddingInline: {default: 16, [PHONE]: 10}},
  caption: {display: 'flex', justifyContent: 'center', minHeight: {default: 26, [PHONE]: 44}, maxWidth: 820, fontSize: {default: 17, [PHONE]: 15}, lineHeight: {default: '26px', [PHONE]: '22px'}, textAlign: 'center', textWrap: 'balance'},
  captionWho: {fontWeight: 650, marginInlineEnd: 8},
  dock: {display: 'flex', alignItems: 'center', gap: {default: 6, [PHONE]: 5}, padding: 7, borderRadius: 30, backgroundColor: 'var(--color-background-card)', boxShadow: '0 1px 2px var(--vc-lift), 0 6px 22px var(--vc-lift)'},
  dockBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: {default: 52, [PHONE]: 46},
    height: 46,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 23,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  dockOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  dockHand: {backgroundColor: {default: '#FFC94D', ':hover': '#FFC94D'}, color: '#3D2A00'},
  dockOff: {backgroundColor: {default: 'var(--vc-off-soft)', ':hover': 'var(--vc-off-soft)'}, color: 'var(--vc-off)'},
  dockLeave: {width: {default: 64, [PHONE]: 52}, backgroundColor: {default: '#D0342F', ':hover': '#B52A26'}, color: '#FFFFFF'},
  dockWide: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  cheers: {display: 'flex', gap: 2},
  cheerBtn: {display: 'inline-flex', padding: 7, borderWidth: 0, borderRadius: 12, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-card)'},
  sideHead: {display: 'flex', alignItems: 'center', flexShrink: 0, minHeight: 32, paddingBlock: 12, paddingInlineStart: 18, paddingInlineEnd: 10},
  sideTitle: {margin: 0, marginInlineEnd: 'auto', fontSize: 16, lineHeight: '22px', fontWeight: 600},
  sideBody: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 10, paddingBlockEnd: 16},
  sideNote: {margin: 0, paddingInline: 8, paddingBlockStart: 14, paddingBlockEnd: 4, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  row: {display: 'flex', alignItems: 'center', gap: 11, minHeight: 54, paddingInline: 8, borderRadius: 12},
  rowWords: {minWidth: 0, flexGrow: 1, fontSize: 15, lineHeight: '20px'},
  rowRole: {display: 'block', fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)'},
  rowTalk: {color: 'var(--vc-talk-ink)'},
  rowOff: {color: 'var(--vc-off)'},
  face: {position: 'relative', width: 36, height: 36, flexShrink: 0, borderRadius: 18, overflow: 'hidden'},
  sideFoot: {flexShrink: 0, paddingInline: 14, paddingBlockStart: 8, paddingBlockEnd: 14, display: 'flex', gap: 8, alignItems: 'center'},
  sideInput: {flexGrow: 1, minWidth: 0},
  message: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 11, paddingInline: 8, paddingBlock: 8, fontSize: 15, lineHeight: '21px'},
  messageName: {display: 'block', fontWeight: 600},

  // ---- after ----
  after: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, padding: 24, textAlign: 'center'},
  afterTitle: {margin: 0, fontSize: 30, lineHeight: '38px', fontWeight: 650, letterSpacing: '-0.02em'},
  afterNote: {margin: 0, marginBlockEnd: 12, maxWidth: 380, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'balance'},
});

// ============= GLYPHS =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="30" height="30" rx="8" fill="#17555F" />
      <path d="M6 18c2.2-2 3.8-2 6 0s3.8 2 6 0 3.8-2 6 0" fill="none" stroke="#8FE0DA" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 22.5c2.2-2 3.8-2 6 0s3.8 2 6 0 3.8-2 6 0" fill="none" stroke="#8FE0DA" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <circle cx="15" cy="10" r="3.5" fill="#FFB765" />
    </svg>
  );
}

function ModeGlyph({mode}: {mode: Mode}) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      {mode === 'gallery' && [2.5, 7.75, 13].flatMap(x => [4, 10.75].map(y => <rect key={\`\${x}-\${y}\`} x={x} y={y} width="4.25" height="5.25" rx="1.3" />))}
      {mode === 'speaker' && (
        <>
          <rect x="2.5" y="4" width="10.5" height="12" rx="2" />
          <rect x="14.3" y="4" width="3.2" height="3.3" rx="1" />
          <rect x="14.3" y="8.35" width="3.2" height="3.3" rx="1" />
          <rect x="14.3" y="12.7" width="3.2" height="3.3" rx="1" />
        </>
      )}
      {mode === 'screen' && (
        <>
          <rect x="3" y="4" width="14" height="9.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <path d="M7 16.5h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M6 10.5l2.5-3 2 2 1.5-1.5 2 2.5Z" />
        </>
      )}
    </svg>
  );
}

function CheerArt({id, size}: {id: Cheer; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{display: 'block'}}>
      {id === 'heart' && <path d="M12 20.5C5 15.6 2.5 12.3 2.5 8.7A4.9 4.9 0 0 1 12 6.8a4.9 4.9 0 0 1 9.5 1.9c0 3.6-2.5 6.9-9.5 11.8Z" fill="#F2545B" />}
      {id === 'laugh' && (
        <>
          <circle cx="12" cy="12" r="10" fill="#FFC83D" />
          <path d="M6 9.5l3 1-3 1.3M18 9.5l-3 1 3 1.3" fill="none" stroke="#5C3B08" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.5 13.5h11c0 3.3-2.3 5.5-5.5 5.5s-5.5-2.2-5.5-5.5Z" fill="#5C3B08" />
        </>
      )}
      {id === 'wave' && (
        <>
          <path d="M9 21c-3.5-1.3-6-5-5.5-8L5 8.5c.3-1 1.7-.9 1.8.2l.4 2.6L10.5 4c.5-1 2-.4 1.7.7l-1.5 5L14.5 4c.7-1 2-.2 1.5.9l-3 5.8 3.7-3.9c.8-.8 2 .2 1.3 1.2L14.3 13l3-1.3c1-.4 1.7.9.8 1.6L13.5 20c-1.2 1.5-3 1.7-4.5 1Z" fill="#FFB27A" />
          <path d="M19.5 14.5c.3 2-.6 4-2.2 5.2M21.7 15c.3 2.8-1 5.4-3.2 6.9" fill="none" stroke="#4FA6D8" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {id === 'yes' && (
        <>
          <circle cx="12" cy="12" r="10" fill="#2FA866" />
          <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

// ============= PEOPLE, DRAWN =============

function RoomArt({room}: {room: Room}): ReactNode {
  switch (room) {
    case 'shelves':
      return (
        <>
          <rect width="320" height="220" fill="#D9CBB4" />
          <path d="M0 52h104M0 112h104M216 52h104M216 112h104" stroke="#8D6B47" strokeWidth="5" />
          {['#B8553F', '#2F6B73', '#D9A441', '#5B5F8A', '#7C9A6B', '#B8553F'].map((ink, i) => (
            <g key={i}>
              <rect x={8 + i * 15} y={18 + (i % 3) * 4} width="12" height={32 - (i % 3) * 4} fill={ink} />
              <rect x={226 + i * 14} y={80 + ((i + 1) % 3) * 4} width="11" height={30 - ((i + 1) % 3) * 4} fill={ink} />
            </g>
          ))}
          <circle cx="260" cy="34" r="15" fill="#6FA3A0" />
          <path d="M20 110c0-16 8-26 20-26s20 10 20 26Z" fill="#6F8F5E" />
        </>
      );
    case 'window':
      return (
        <>
          <rect width="320" height="220" fill="#E3D5DA" />
          <rect x="18" y="14" width="96" height="124" rx="4" fill="#A9D3E6" />
          <path d="M18 106c22-18 40-16 56-6s28 4 40-2v40H18Z" fill="#86B58C" />
          <path d="M66 14v124M18 72h96" stroke="#FFFFFF" strokeWidth="6" />
          <rect x="18" y="14" width="96" height="124" rx="4" fill="none" stroke="#FFFFFF" strokeWidth="7" />
          <path d="M236 28h54v66h-54Z" fill="#F4E9DE" stroke="#C78E97" strokeWidth="5" />
          <circle cx="263" cy="60" r="15" fill="#C78E97" />
        </>
      );
    case 'plant':
      return (
        <>
          <rect width="320" height="220" fill="#C6D3C2" />
          <path d="M44 220c-4-50-8-80-30-108M44 220c0-60 4-96 26-120M44 220c-2-44-2-88-8-138" fill="none" stroke="#40704A" strokeWidth="4" />
          <g fill="#4F8A58">
            <ellipse cx="14" cy="104" rx="26" ry="11" transform="rotate(38 14 104)" />
            <ellipse cx="74" cy="92" rx="28" ry="11" transform="rotate(-44 74 92)" />
            <ellipse cx="34" cy="70" rx="28" ry="12" transform="rotate(80 34 70)" />
            <ellipse cx="78" cy="136" rx="24" ry="10" transform="rotate(-24 78 136)" fill="#3F7549" />
            <ellipse cx="10" cy="150" rx="24" ry="10" transform="rotate(26 10 150)" fill="#3F7549" />
          </g>
          <circle cx="262" cy="56" r="30" fill="#F1E6C8" />
          <path d="M262 26v-26" stroke="#7D8A78" strokeWidth="3" />
        </>
      );
    case 'kitchen':
      return (
        <>
          <rect width="320" height="220" fill="#CFDDE2" />
          <path d="M0 0h320v44H0Z" fill="#7C9AA8" />
          <path d="M78 0v44M160 0v44M242 0v44" stroke="#66838F" strokeWidth="3" />
          <path d="M0 78h320M0 112h320M0 146h320" stroke="#B7CAD1" strokeWidth="2" />
          <rect x="22" y="96" width="42" height="50" rx="6" fill="#D86F4B" />
          <path d="M64 108h8a7 7 0 0 1 0 22h-8" fill="none" stroke="#D86F4B" strokeWidth="6" />
          <path d="M250 146v-40c0-10 30-10 30 0v40Z" fill="#F2E3B6" />
          <path d="M0 146h320v74H0Z" fill="#8D7156" />
        </>
      );
    case 'wall':
      return (
        <>
          <rect width="320" height="220" fill="#EBC9A7" />
          <circle cx="58" cy="60" r="34" fill="#D98B5F" />
          <path d="M24 100c22-20 46-20 68 0v44H24Z" fill="#A9583B" />
          <rect x="228" y="22" width="70" height="92" rx="35" fill="#F7E6D2" />
          <path d="M263 114V62M263 86l-16-14M263 78l16-14" stroke="#A9583B" strokeWidth="5" strokeLinecap="round" />
        </>
      );
    case 'loft':
      return (
        <>
          <rect width="320" height="220" fill="#B7674C" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <path key={i} d={\`M0 \${22 + i * 26}h320M\${i % 2 ? 20 : 48} \${-4 + i * 26}v26M\${i % 2 ? 100 : 128} \${-4 + i * 26}v26M\${i % 2 ? 180 : 208} \${-4 + i * 26}v26M\${i % 2 ? 260 : 288} \${-4 + i * 26}v26\`} stroke="#A2573E" strokeWidth="3" />
          ))}
          <path d="M34 0v34" stroke="#2D2522" strokeWidth="3" />
          <path d="M16 52c0-12 8-20 18-20s18 8 18 20Z" fill="#2D2522" />
          <ellipse cx="34" cy="54" rx="12" ry="4" fill="#FFE2A0" />
          <rect x="236" y="26" width="62" height="82" fill="#E9DCC6" stroke="#2D2522" strokeWidth="4" />
          <path d="M248 90l14-26 12 16 8-10 10 20Z" fill="#6E8E7E" />
        </>
      );
    case 'night':
      return (
        <>
          <rect width="320" height="220" fill="#34405E" />
          <rect x="196" y="16" width="106" height="108" rx="4" fill="#151C33" />
          <circle cx="274" cy="42" r="10" fill="#F6E7B4" />
          <path d="M196 98h16V78h18v14h14V66h20v26h16V82h22v42H196Z" fill="#25304F" />
          <path d="M216 86h4M224 86h4M250 76h4M250 86h4M286 92h4" stroke="#FFD98A" strokeWidth="4" />
          <rect x="196" y="16" width="106" height="108" rx="4" fill="none" stroke="#5C6A8F" strokeWidth="6" />
          <path d="M40 150V84" stroke="#C9A46A" strokeWidth="4" />
          <path d="M18 84l10-34h26l10 34Z" fill="#FFD28A" />
        </>
      );
    default:
      return (
        <>
          <rect width="320" height="220" fill="#5E7F86" />
          <rect x="16" y="20" width="92" height="70" fill="#EFE6D4" />
          <path d="M26 78V44h32v34M58 60h38M70 78V60M84 44v16" fill="none" stroke="#5E7F86" strokeWidth="3" />
          <rect x="222" y="14" width="42" height="54" fill="#F2B84B" transform="rotate(-4 243 41)" />
          <rect x="266" y="34" width="42" height="54" fill="#E9775A" transform="rotate(5 287 61)" />
          <rect x="226" y="80" width="40" height="46" fill="#EFE6D4" transform="rotate(3 246 103)" />
          <path d="M0 132h320v88H0Z" fill="#4B6A71" />
        </>
      );
  }
}

const HAIR_BACK: Partial<Record<Hair, string>> = {
  long: 'M112 96c-4-42 18-66 48-66s52 24 48 66l6 78H106Z',
  bob: 'M110 92c-2-40 20-62 50-62s52 22 50 62l-2 34H112Z',
  curly: 'M106 118c-14-8-16-26-6-36-6-16 6-32 20-32 4-16 26-24 40-16 14-8 36 0 40 16 14 0 26 16 20 32 10 10 8 28-6 36Z',
  scarf: 'M108 100c-4-44 20-70 52-70s56 26 52 70c-2 26 4 48 16 66H92c12-18 18-40 16-66Z',
};

function Portrait({person, level}: {person: Person; level: number}) {
  const {skin, hair, hairInk, top} = person;
  const back = HAIR_BACK[hair];
  return (
    <svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.art)}>
      <RoomArt room={person.room} />
      {back && <path d={back} fill={hairInk} />}
      {hair === 'bun' && <circle cx="160" cy="26" r="17" fill={hairInk} />}
      <path d="M78 224c0-38 30-58 82-58s82 20 82 58Z" fill={top} />
      <path d="M143 136h34v30c0 14-34 14-34 0Z" fill={skin} />
      <path d="M143 148c10 8 24 8 34 0v8c-10 8-24 8-34 0Z" fill="#000000" opacity="0.14" />
      {hair !== 'scarf' && (
        <>
          <circle cx="119" cy="102" r="8" fill={skin} />
          <circle cx="201" cy="102" r="8" fill={skin} />
        </>
      )}
      <path d="M120 92c0-30 16-46 40-46s40 16 40 46c0 34-16 58-40 58s-40-24-40-58Z" fill={skin} />
      {person.hasBeard && <path d="M121 104c4 6 8 12 16 12 8-6 38-6 46 0 8 0 12-6 16-12-1 28-16 47-39 47s-38-19-39-47Z" fill={hair === 'cap' ? '#3A2620' : hairInk} />}
      {hair === 'short' && <path d="M118 92c-4-34 14-54 44-54 28 0 44 20 40 54-4-16-10-24-18-28-16 4-36 4-48 0-8 4-14 12-18 28Z" fill={hairInk} />}
      {hair === 'bun' && <path d="M117 96c-4-36 14-58 43-58s47 22 43 58c-4-20-16-34-43-34s-39 14-43 34Z" fill={hairInk} />}
      {hair === 'curly' && <path d="M116 88c0-30 18-46 44-46s44 16 44 46c-8-8-12-14-14-20-10 4-20 0-26-6-8 8-20 10-32 6-4 8-10 14-16 20Z" fill={hairInk} />}
      {hair === 'long' && <path d="M118 104c-6-38 12-62 42-62s48 24 42 62c-4-24-14-36-30-42-14 16-36 22-54 42Z" fill={hairInk} />}
      {hair === 'bob' && <path d="M117 92c-2-34 16-52 43-52s45 18 43 52c-2-8-4-14-8-18H125c-4 4-6 10-8 18Z" fill={hairInk} />}
      {hair === 'cap' && (
        <>
          <path d="M118 78c0-28 16-42 42-42s42 14 42 42Z" fill={hairInk} />
          <path d="M112 78c14-8 82-8 96 0 4 6-4 8-10 6-20-6-56-6-76 0-6 2-14 0-10-6Z" fill={hairInk} />
          <path d="M112 78c14-8 82-8 96 0" fill="none" stroke="#000000" strokeWidth="3" opacity="0.2" />
        </>
      )}
      {hair === 'scarf' && <path d="M112 120c-6-50 14-80 48-80s54 30 48 80c-4 30-22 46-48 46s-44-16-48-46Zm12-24c0 32 14 52 36 52s36-20 36-52c0-26-14-38-36-38s-36 12-36 38Z" fill={hairInk} fillRule="evenodd" />}
      <g fill="none" stroke="#1D1412" strokeWidth="3" strokeLinecap="round" opacity="0.75">
        <path d="M136 88c4-3 9-3 13-1M171 87c4-2 9-2 13 1" />
      </g>
      <circle cx="143" cy="99" r="3.6" fill="#1D1412" />
      <circle cx="177" cy="99" r="3.6" fill="#1D1412" />
      {person.hasGlasses && (
        <g fill="none" stroke="#1D2A33" strokeWidth="3">
          <rect x="129" y="88" width="27" height="22" rx="9" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="164" y="88" width="27" height="22" rx="9" fill="#FFFFFF" fillOpacity="0.16" />
          <path d="M156 97h8" />
        </g>
      )}
      <path d="M160 102c-2 6-4 9 1 11" fill="none" stroke="#000000" strokeWidth="2.5" strokeLinecap="round" opacity="0.22" />
      {level > 0 ? (
        <ellipse cx="160" cy="127" rx="9.5" ry="7.5" fill="#5B1E1C" {...stylex.props(s.mouth)} style={{transform: \`scaleY(\${0.28 + level * 0.8})\`}} />
      ) : (
        <path d="M149 125c6 6 16 6 22 0" fill="none" stroke={person.hasBeard ? '#F3D9C8' : '#5B1E1C'} strokeWidth="3" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** A small round crop of the same portrait. */
function Face({person}: {person: Person}) {
  return (
    <span {...stylex.props(s.face)}>
      <svg viewBox="96 24 128 128" aria-hidden="true" style={{display: 'block', width: '100%', height: '100%'}}>
        <svg x="0" y="0" width="320" height="220" viewBox="0 0 320 220">
          <Portrait person={person} level={0} />
        </svg>
      </svg>
    </span>
  );
}

// ============= THE PLAN BEING SHARED =============

/** Where Jonah points during each line, on the plan. */
const POINTS: [number, number][] = [
  [470, 330],
  [236, 300],
  [300, 236],
  [390, 470],
  [640, 350],
  [741, 474],
];

const PLAN_W = 960;
const PLAN_H = 600;

/** How the plan sits inside its tile: scaled to fit, then centred. */
function planFit(box: Box) {
  const scale = Math.min(box.w / PLAN_W, box.h / PLAN_H);
  return {scale, left: (box.w - PLAN_W * scale) / 2, top: (box.h - PLAN_H * scale) / 2};
}

function PlanArt() {
  return (
    <svg viewBox="0 0 960 600" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Floor plan of the Tidepools room, with an entrance, a touch tank, a large tide pool, a kelp wall and an exit" {...stylex.props(s.art)}>
      <rect x="-720" y="-900" width="2400" height="2400" fill="#F7F3EA" />
      <g stroke="#E9E2D2" strokeWidth="1">
        {Array.from({length: 60}, (_, i) => (
          <path key={\`v\${i}\`} d={\`M\${40 * i - 720} -900v2400\`} />
        ))}
        {Array.from({length: 60}, (_, i) => (
          <path key={\`h\${i}\`} d={\`M-720 \${40 * i - 900}h2400\`} />
        ))}
      </g>
      <path d="M840 440V520H280M200 520H120V80H840V360" fill="none" stroke="#25424A" strokeWidth="12" strokeLinejoin="round" />
      <path d="M640 520V400M640 300V80" stroke="#25424A" strokeWidth="8" />
      <path d="M200 520a80 80 0 0 1 80-80" fill="none" stroke="#25424A" strokeWidth="2.5" strokeDasharray="5 6" />
      <path d="M280 520v-80" stroke="#25424A" strokeWidth="4" />
      <path d="M840 360a80 80 0 0 0-80 80h80" fill="none" stroke="#25424A" strokeWidth="2.5" strokeDasharray="5 6" />
      <path d="M390 190c60-34 150-24 176 26 22 44-4 108-70 116-54 8-76 34-124 16-52-20-52-120 18-158Z" fill="#8CCFD0" stroke="#2F7F87" strokeWidth="5" />
      <path d="M414 214c44-24 108-16 126 18 14 30-6 70-54 76-40 6-60 24-94 10-36-14-32-80 22-104Z" fill="#5FB3BA" />
      <g fill="#F7D9A4" stroke="#B98A45" strokeWidth="3">
        <ellipse cx="432" cy="262" rx="26" ry="18" />
        <ellipse cx="506" cy="240" rx="17" ry="12" />
        <ellipse cx="482" cy="292" rx="13" ry="9" />
      </g>
      <g stroke="#D9643F" strokeWidth="5" strokeLinecap="round">
        <path d="M432 262v-10M432 262l9-4M432 262l6 8M432 262l-6 8M432 262l-9-4" />
      </g>
      <rect x="160" y="190" width="150" height="66" rx="33" fill="#BFE3DF" stroke="#2F7F87" strokeWidth="5" />
      <g fill="#E98A5B">
        <circle cx="200" cy="222" r="9" />
        <circle cx="236" cy="230" r="7" />
        <circle cx="268" cy="216" r="10" />
      </g>
      <rect x="672" y="96" width="152" height="44" fill="#CFE3C3" stroke="#4D7F4F" strokeWidth="5" />
      <path d="M690 138c-6-16 8-20 0-38M718 138c-6-16 8-20 0-38M746 138c-6-16 8-20 0-38M774 138c-6-16 8-20 0-38M802 138c-6-16 8-20 0-38" fill="none" stroke="#4D7F4F" strokeWidth="5" strokeLinecap="round" />
      <rect x="690" y="220" width="104" height="60" rx="8" fill="#F0DFC3" stroke="#A98352" strokeWidth="4" />
      <path d="M240 500C230 420 190 330 236 290S340 400 450 400 580 350 660 350 760 400 860 400" fill="none" stroke="#D9643F" strokeWidth="5" strokeDasharray="2 13" strokeLinecap="round" />
      <g fontFamily="var(--font-family-body)" fontSize="22" fontWeight="600" fill="#25424A" textAnchor="middle">
        <text x="235" y="174">Touch tank</text>
        <text x="470" y="150">Tide pool</text>
        <text x="748" y="172">Kelp wall</text>
        <text x="742" y="257" fontSize="19">Benches</text>
        <text x="240" y="562">In</text>
        <text x="886" y="407">Out</text>
      </g>
      <g stroke="#25424A" strokeWidth="2.5" fill="#25424A">
        <path d="M660 466h162M660 457v18M822 457v18" />
        <text x="741" y="496" fontFamily="var(--font-family-body)" fontSize="19" fontWeight="600" stroke="none" textAnchor="middle">
          1.5 m
        </text>
      </g>
    </svg>
  );
}

// ============= PAGE =============

type Side = 'people' | 'chat';

export default function VideoCallLayout() {
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const [mode, setMode] = useState<Mode>('gallery');
  const [people, setPeople] = useState(PEOPLE);
  const [isSharing, setIsSharing] = useState(true);
  const [pin, setPin] = useState<string | null>(null);
  const [hands, setHands] = useState<string[]>(['ruth']);
  const [side, setSide] = useState<Side>('people');
  const [isSideOpen, setIsSideOpen] = useState<boolean | null>(null);
  const [hasCaptions, setHasCaptions] = useState(true);
  const [beat, setBeat] = useState(1);
  const [seconds, setSeconds] = useState(START_SECONDS);
  const [cheers, setCheers] = useState<{key: number; who: string; id: Cheer}[]>([]);
  const [isCheerOpen, setIsCheerOpen] = useState(false);
  const [spot, setSpot] = useState<{x: number; y: number; key: number} | null>(null);
  const [chat, setChat] = useState(CHAT);
  const [draft, setDraft] = useState('');
  const [hasLeft, setHasLeft] = useState(false);
  const [size, setSize] = useState<{w: number; h: number} | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const serial = useRef(0);

  // Docked beside the stage it starts open; as a drawer it starts closed.
  const isOpen = isSideOpen ?? !isNarrow;

  useEffect(() => {
    if (hasLeft) return undefined;
    const talk = window.setInterval(() => setBeat(n => n + 1), BEAT_MS);
    const tick = window.setInterval(() => setSeconds(n => n + 1), 1000);
    return () => {
      window.clearInterval(talk);
      window.clearInterval(tick);
    };
  }, [hasLeft]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const measure = () => setSize({w: el.clientWidth, h: el.clientHeight});
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [hasLeft]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({block: 'nearest'});
  }, [chat, side]);

  const turn = Math.floor(beat / BEATS_PER_LINE) % SCRIPT.length;
  const line = SCRIPT[turn];
  const you = people.find(person => person.id === 'you') ?? people[0];
  const speaker = people.find(person => person.id === line.who);
  const isHeard = Boolean(speaker && !speaker.isMuted);
  const levelOf = (id: string) => (isHeard && id === line.who ? LEVELS[beat % LEVELS.length] : 0);

  const ids = useMemo(() => [...people.map(person => person.id), ...(isSharing ? [SCREEN] : [])], [people, isSharing]);
  const shownMode: Mode = mode === 'screen' && !isSharing ? 'gallery' : mode;
  const focus = shownMode === 'screen' ? SCREEN : (pin ?? line.who);
  const boxes = useMemo(() => {
    if (!size) return [];
    return shownMode === 'gallery' ? gallery(ids.length, size.w, size.h) : spotlight(ids.length, Math.max(ids.indexOf(focus), 0), size.w, size.h);
  }, [focus, ids, shownMode, size]);

  const patch = (id: string, change: Partial<Person>) => setPeople(list => list.map(person => (person.id === id ? {...person, ...change} : person)));

  const choose = (id: string) => {
    if (shownMode === 'speaker' && pin === id) {
      setPin(null);
      return;
    }
    setPin(id);
    setMode('speaker');
  };

  const pickMode = (next: Mode) => {
    setPin(null);
    setMode(next);
  };

  const toggleHand = useCallback(() => setHands(list => (list.includes('you') ? list.filter(id => id !== 'you') : [...list, 'you'])), []);

  const cheer = (id: Cheer) => {
    serial.current += 1;
    const key = serial.current;
    setCheers(list => [...list.slice(-5), {key, who: 'you', id}]);
    setIsCheerOpen(false);
  };

  const openSide = (next: Side) => {
    if (isOpen && side === next) setIsSideOpen(false);
    else {
      setSide(next);
      setIsSideOpen(true);
    }
  };

  const pointAt = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const fit = planFit({x: 0, y: 0, w: rect.width, h: rect.height});
    serial.current += 1;
    setSpot({x: (event.clientX - rect.left - fit.left) / fit.scale, y: (event.clientY - rect.top - fit.top) / fit.scale, key: serial.current});
  };

  const send = () => {
    if (!draft.trim()) return;
    serial.current += 1;
    setChat(list => [...list, {id: \`y\${serial.current}\`, who: 'you', text: draft.trim()}]);
    setDraft('');
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (/^(INPUT|TEXTAREA)$/.test(target.tagName) || event.metaKey || event.ctrlKey) return;
      if (event.key === 'm') patch('you', {isMuted: !you.isMuted});
      else if (event.key === 'v') patch('you', {hasCamera: !you.hasCamera});
      else if (event.key === 'h') toggleHand();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleHand, you.hasCamera, you.isMuted]);

  if (hasLeft) {
    return (
      <div {...stylex.props(s.page)} style={PALETTE}>
        <div {...stylex.props(s.after)}>
          <Mark />
          <h1 {...stylex.props(s.afterTitle)}>You left the call</h1>
          <p {...stylex.props(s.afterNote)}>You were in for {Math.floor(seconds / 60)} minutes. The other {people.length - 1} are still talking about the touch tank.</p>
          <Button label="Join again" variant="primary" size="lg" onClick={() => setHasLeft(false)} />
        </div>
      </div>
    );
  }

  const sidePanel = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideHead)}>
        <h2 {...stylex.props(s.sideTitle)}>{side === 'people' ? \`\${people.length} people\` : 'Chat'}</h2>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsSideOpen(false)} />
      </div>
      {side === 'people' ? (
        <div {...stylex.props(s.sideBody)}>
          {hands.map(id => {
            const person = people.find(other => other.id === id);
            if (!person) return null;
            return (
              <div key={id} {...stylex.props(s.row)} style={{backgroundColor: 'light-dark(#FFF0C9, #3B301A)', marginBlockEnd: 6}}>
                <Icon icon={HandIcon} size="sm" />
                <span {...stylex.props(s.rowWords)}>{id === 'you' ? 'Your hand is up' : \`\${person.name} wants to talk\`}</span>
                <Button
                  label={id === 'you' ? 'Lower' : 'Let in'}
                  variant="secondary"
                  onClick={() => {
                    setHands(list => list.filter(other => other !== id));
                    if (id !== 'you') patch(id, {isMuted: false});
                  }}
                />
              </div>
            );
          })}
          {people.map(person => {
            const isTalking = levelOf(person.id) > 0;
            return (
              <div key={person.id} {...stylex.props(s.row)}>
                <Face person={person} />
                <span {...stylex.props(s.rowWords)}>
                  {person.name}
                  <span {...stylex.props(s.rowRole, isTalking && s.rowTalk)}>{isTalking ? 'Talking' : person.role}</span>
                </span>
                <IconButton
                  label={person.isMuted ? \`\${person.name} is muted\` : \`Mute \${person.name}\`}
                  variant="ghost"
                  isDisabled={person.isMuted && person.id !== 'you'}
                  icon={
                    <span {...stylex.props(person.isMuted && s.rowOff)} style={{display: 'inline-flex'}}>
                      <Icon icon={person.isMuted ? MicOffIcon : MicIcon} size="sm" color="inherit" />
                    </span>
                  }
                  onClick={() => patch(person.id, {isMuted: !person.isMuted})}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div {...stylex.props(s.sideBody)}>
            {chat.map(message => {
              const person = people.find(other => other.id === message.who) ?? people[0];
              return (
                <div key={message.id} {...stylex.props(s.message)}>
                  <Face person={person} />
                  <span>
                    <span {...stylex.props(s.messageName)}>{person.name}</span>
                    {message.text}
                  </span>
                </div>
              );
            })}
            <div ref={chatEnd} />
          </div>
          <div {...stylex.props(s.sideFoot)}>
            <div {...stylex.props(s.sideInput)}>
              <TextInput label="Message" isLabelHidden size="lg" width="100%" placeholder="Write to everyone" value={draft} onChange={setDraft} onEnter={send} />
            </div>
            <IconButton label="Send" size="lg" variant="primary" isDisabled={!draft.trim()} icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={send} />
          </div>
        </>
      )}
    </div>
  );

  const [pointX, pointY] = POINTS[turn];

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.callName}>
                  Tidepools
                </Heading>
                <span {...stylex.props(s.time)}>{clock(seconds)}</span>
              </div>
              <div {...stylex.props(s.modes)} role="group" aria-label="Layout">
                {(['gallery', 'speaker', 'screen'] as const).map(option => (
                  <button
                    key={option}
                    type="button"
                    aria-label={option === 'gallery' ? 'Gallery' : option === 'speaker' ? 'Speaker' : 'Screen'}
                    aria-pressed={shownMode === option}
                    disabled={option === 'screen' && !isSharing}
                    onClick={() => pickMode(option)}
                    {...stylex.props(s.mode, shownMode === option && s.modeOn)}>
                    <ModeGlyph mode={option} />
                    <span {...stylex.props(s.modeWord)}>{option === 'gallery' ? 'Gallery' : option === 'speaker' ? 'Speaker' : 'Screen'}</span>
                  </button>
                ))}
              </div>
              <div {...stylex.props(s.headEnd)}>
                <IconButton label="People" tooltip="People" variant={isOpen && side === 'people' ? 'secondary' : 'ghost'} aria-pressed={isOpen && side === 'people'} icon={<Icon icon={UsersIcon} size="sm" />} onClick={() => openSide('people')} />
                <IconButton label="Chat" tooltip="Chat" variant={isOpen && side === 'chat' ? 'secondary' : 'ghost'} aria-pressed={isOpen && side === 'chat'} icon={<Icon icon={MessageCircleIcon} size="sm" />} onClick={() => openSide('chat')} />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div ref={stage} {...stylex.props(s.stage)}>
                {boxes.length === ids.length &&
                  ids.map((id, index) => {
                    const box = boxes[index];
                    const place: CSSProperties = {width: box.w, height: box.h, transform: \`translate(\${box.x}px, \${box.y}px)\`};
                    const isSmall = box.w < 190 || box.h < 120;
                    if (id === SCREEN) {
                      const isBig = shownMode !== 'gallery' && focus === SCREEN;
                      const fit = planFit(box);
                      return (
                        <div key={id} {...stylex.props(s.tile, s.screen)} style={place}>
                          <PlanArt />
                          {isBig ? (
                            <button type="button" aria-label="Point at the plan" onClick={pointAt} {...stylex.props(s.tileHit, s.screenHit)} />
                          ) : (
                            <button type="button" aria-label="Show the shared screen big" onClick={() => pickMode('screen')} {...stylex.props(s.tileHit)} />
                          )}
                          {isBig && (
                            <span {...stylex.props(s.pointer)} style={{left: fit.left + pointX * fit.scale, top: fit.top + pointY * fit.scale}}>
                              <svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true">
                                <path d="M2 2l15 7.5-6.5 2L7.5 18Z" fill="#B06A00" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
                              </svg>
                              <span {...stylex.props(s.pointerName)}>Jonah</span>
                            </span>
                          )}
                          {spot && isBig && (
                            <span key={spot.key} {...stylex.props(s.mark)} style={{left: fit.left + spot.x * fit.scale, top: fit.top + spot.y * fit.scale}}>
                              <span {...stylex.props(s.markPing)} />
                            </span>
                          )}
                          {!isBig && (
                            <span {...stylex.props(s.plate, isSmall && s.plateSmall)}>
                              <span {...stylex.props(s.plateName)}>{isSmall ? 'Floor plan' : 'Jonah’s floor plan'}</span>
                            </span>
                          )}
                        </div>
                      );
                    }
                    const person = people[index];
                    const level = levelOf(id);
                    const ring = level > 0 ? \`inset 0 0 0 \${isSmall ? 3 : 4}px var(--vc-talk), inset 0 0 \${Math.round(8 + level * 30)}px \${Math.round(level * 6)}px color-mix(in srgb, var(--vc-talk) 65%, transparent)\` : 'inset 0 0 0 0 transparent';
                    const disc = Math.min(box.w, box.h) * 0.42;
                    return (
                      <div key={id} {...stylex.props(s.tile)} style={place}>
                        {person.hasCamera ? (
                          <Portrait person={person} level={level} />
                        ) : (
                          <span {...stylex.props(s.noCam)}>
                            <span {...stylex.props(s.noCamDisc)} style={{width: disc, height: disc, fontSize: disc * 0.4, backgroundColor: person.top}}>
                              {person.name[0]}
                            </span>
                          </span>
                        )}
                        <span {...stylex.props(s.tileRing)} style={{boxShadow: ring}} />
                        <button type="button" aria-label={pin === id && shownMode === 'speaker' ? \`Unpin \${person.name}\` : \`Pin \${person.name}\`} onClick={() => choose(id)} {...stylex.props(s.tileHit)} />
                        {hands.includes(id) && (
                          <span {...stylex.props(s.hand)}>
                            <Icon icon={HandIcon} size="sm" color="inherit" label="Hand raised" />
                          </span>
                        )}
                        {pin === id && shownMode === 'speaker' && (
                          <span {...stylex.props(s.pinned)}>
                            <Icon icon={PinIcon} size="sm" color="inherit" label="Pinned" />
                          </span>
                        )}
                        {cheers
                          .filter(item => item.who === id)
                          .map(item => (
                            <span key={item.key} {...stylex.props(s.cheer)}>
                              <CheerArt id={item.id} size={isSmall ? 34 : 54} />
                            </span>
                          ))}
                        <span {...stylex.props(s.plate, isSmall && s.plateSmall)}>
                          {person.isMuted ? (
                            <span {...stylex.props(s.plateOff)}>
                              <Icon icon={MicOffIcon} size={isSmall ? 'xsm' : 'sm'} color="inherit" label="Muted" />
                            </span>
                          ) : level > 0 ? (
                            <span {...stylex.props(s.bars)}>
                              {[0.6, 1, 0.75].map((weight, at) => (
                                <span key={at} {...stylex.props(s.barLine)} style={{height: 4 + level * weight * 10}} />
                              ))}
                            </span>
                          ) : null}
                          <span {...stylex.props(s.plateName)}>{isSmall ? person.name.split(' ')[0] : person.name}</span>
                        </span>
                      </div>
                    );
                  })}
              </div>

              <div {...stylex.props(s.foot)}>
                {hasCaptions && (
                  <div {...stylex.props(s.caption)}>
                    {isHeard && (
                      <span>
                        <span {...stylex.props(s.captionWho)}>{speaker?.name.split(' ')[0]}</span>
                        {line.line}
                      </span>
                    )}
                  </div>
                )}
                <div {...stylex.props(s.dock)} role="toolbar" aria-label="Call controls">
                  <button type="button" aria-label={you.isMuted ? 'Unmute' : 'Mute'} title={you.isMuted ? 'Unmute (M)' : 'Mute (M)'} onClick={() => patch('you', {isMuted: !you.isMuted})} {...stylex.props(s.dockBtn, you.isMuted && s.dockOff)}>
                    <Icon icon={you.isMuted ? MicOffIcon : MicIcon} size="md" color="inherit" />
                  </button>
                  <button type="button" aria-label={you.hasCamera ? 'Turn camera off' : 'Turn camera on'} title={you.hasCamera ? 'Camera off (V)' : 'Camera on (V)'} onClick={() => patch('you', {hasCamera: !you.hasCamera})} {...stylex.props(s.dockBtn, !you.hasCamera && s.dockOff)}>
                    <Icon icon={you.hasCamera ? VideoIcon : VideoOffIcon} size="md" color="inherit" />
                  </button>
                  <button type="button" aria-label="Share the floor plan" aria-pressed={isSharing} title={isSharing ? 'Stop showing the plan' : 'Show the plan'} onClick={() => setIsSharing(on => !on)} {...stylex.props(s.dockBtn, s.dockWide, isSharing && s.dockOn)}>
                    <Icon icon={ScreenShareIcon} size="md" color="inherit" />
                  </button>
                  <button type="button" aria-label="Raise hand" aria-pressed={hands.includes('you')} title="Raise hand (H)" onClick={toggleHand} {...stylex.props(s.dockBtn, hands.includes('you') && s.dockHand)}>
                    <Icon icon={HandIcon} size="md" color="inherit" />
                  </button>
                  <Popover
                    label="React"
                    placement="above"
                    padding={1}
                    isOpen={isCheerOpen}
                    onOpenChange={setIsCheerOpen}
                    content={
                      <div {...stylex.props(s.cheers)}>
                        {CHEERS.map(item => (
                          <button key={item.id} type="button" aria-label={item.name} onClick={() => cheer(item.id)} {...stylex.props(s.cheerBtn)}>
                            <CheerArt id={item.id} size={30} />
                          </button>
                        ))}
                      </div>
                    }>
                    {trigger => (
                      <button type="button" aria-label="React" title="React" {...trigger} {...stylex.props(s.dockBtn)}>
                        <Icon icon={SmileIcon} size="md" color="inherit" />
                      </button>
                    )}
                  </Popover>
                  <button type="button" aria-label="Captions" aria-pressed={hasCaptions} title="Captions" onClick={() => setHasCaptions(on => !on)} {...stylex.props(s.dockBtn, hasCaptions && s.dockOn)}>
                    <Icon icon={CaptionsIcon} size="md" color="inherit" />
                  </button>
                  <button type="button" aria-label="Leave call" title="Leave" onClick={() => setHasLeft(true)} {...stylex.props(s.dockBtn, s.dockLeave)}>
                    <Icon icon={PhoneIcon} size="md" color="inherit" style={{transform: 'rotate(135deg)'}} />
                  </button>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isOpen && !isNarrow ? (
            <LayoutPanel width={332} padding={0} isScrollable={false} label={side === 'people' ? 'People' : 'Chat'}>
              {sidePanel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {isNarrow && (
        <Drawer isOpen={isOpen} onOpenChange={setIsSideOpen} label={side === 'people' ? 'People' : 'Chat'} width={360} padding={0} style={PALETTE}>
          {sidePanel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};