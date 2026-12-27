var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Focus and status sheet for a team chat app.
 *
 * Frame: one sheet (640px) beside a live preview (360px) of what teammates see.
 * The duration control is a clock face. Your focus block is a sector that
 * starts at the current time, and today's meetings sit on the same dial, so it
 * is obvious when a block would run into one.
 *
 * Interaction contract:
 *   end handle on the dial   drag, or arrow keys, in 5 minute steps
 *   preset                   fills in emoji, text, length, and pause setting
 *   save as preset           keeps the current combination in the list
 *   start                    swaps the sheet for the running block; messages
 *                            that arrive are held, and the clock moves with them
 *   weekly hours             picks a day, then a range; bars follow
 *
 * Responsive contract:
 *   >=1080px  sheet and preview side by side
 *   >=640px   preview moves under the sheet
 *   <640px    sheet spans the screen, presets become a sideways strip, and the
 *             main action stays at the bottom edge
 *
 * Fixture policy: the time is 14:00 on a fixed day. Nothing reads a clock.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {BellOffIcon, BookmarkPlusIcon, CheckIcon, HashIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const START = 14 * 60;

const TODAY = [
  {id: 'sync', name: 'Launch sync', from: 15 * 60 + 30, to: 16 * 60},
  {id: 'crit', name: 'Design review', from: 17 * 60, to: 17 * 60 + 45},
];

interface Preset {
  id: string;
  emoji: string;
  text: string;
  minutes: number;
  isPaused: boolean;
  isCustom?: boolean;
}

const PRESETS: Preset[] = [
  {id: 'deep', emoji: '🎧', text: 'Deep work', minutes: 90, isPaused: true},
  {id: 'lunch', emoji: '🥗', text: 'Lunch', minutes: 45, isPaused: false},
  {id: 'site', emoji: '🥾', text: 'Out with a field crew', minutes: 180, isPaused: true},
  {id: 'train', emoji: '🚆', text: 'On the train', minutes: 40, isPaused: false},
  {id: 'sick', emoji: '🤒', text: 'Out sick', minutes: 240, isPaused: true},
];

const EMOJI = ['🎧', '🥗', '🥾', '🚆', '🤒', '☕', '✍️', '🏃', '🎨', '🧠', '🏡', '🌙'];

type PersonId = 'nadia' | 'priya' | 'marcus' | 'sofia' | 'jonah';

const PEOPLE: Record<PersonId, {name: string; fill: string; ink: string}> = {
  nadia: {name: 'Nadia Haas', fill: 'light-dark(#D3E5FB, #234A78)', ink: 'light-dark(#0D3E78, #CDE3FF)'},
  priya: {name: 'Priya Raman', fill: 'light-dark(#FAD7E5, #6A2C48)', ink: 'light-dark(#7A1745, #FFD0E2)'},
  marcus: {name: 'Marcus Webb', fill: 'light-dark(#CDECE7, #1D4F4B)', ink: 'light-dark(#0B4A45, #B5EFE6)'},
  sofia: {name: 'Sofia Ortiz', fill: 'light-dark(#E4DAFB, #4B3B7C)', ink: 'light-dark(#46218C, #E2D7FF)'},
  jonah: {name: 'Jonah Fields', fill: 'light-dark(#FBE3B5, #5C4313)', ink: 'light-dark(#6B4400, #FFE0A3)'},
};
const TEAM: PersonId[] = ['priya', 'marcus', 'sofia', 'jonah'];

/** Messages that come in while a block runs, in order. */
const INCOMING: {id: string; who: PersonId; at: number; where: string; text: string}[] = [
  {id: 'm1', who: 'jonah', at: START + 4, where: 'Direct message', text: 'Do you have the Oslo crew list?'},
  {id: 'm2', who: 'marcus', at: START + 11, where: 'atlas-pilot', text: 'Tile fix is on staging if anyone wants to try it'},
  {id: 'm3', who: 'sofia', at: START + 17, where: 'atlas-pilot', text: '@Nadia which hazard icons did crews miss?'},
  {id: 'm4', who: 'priya', at: START + 26, where: 'Direct message', text: 'Can we move Thursday to 10:00?'},
];

interface DayHours {
  name: string;
  isOn: boolean;
  from: number;
  to: number;
}

const WEEK: DayHours[] = [
  {name: 'Monday', isOn: true, from: 8.5, to: 17.5},
  {name: 'Tuesday', isOn: true, from: 8.5, to: 17.5},
  {name: 'Wednesday', isOn: true, from: 8.5, to: 17.5},
  {name: 'Thursday', isOn: true, from: 7, to: 16},
  {name: 'Friday', isOn: true, from: 8.5, to: 15.5},
  {name: 'Saturday', isOn: false, from: 9, to: 13},
  {name: 'Sunday', isOn: false, from: 9, to: 13},
];
const TODAY_INDEX = 2;

// ============= TIME =============

function clock(minutes: number) {
  const day = ((minutes % 1440) + 1440) % 1440;
  return \`\${String(Math.floor(day / 60)).padStart(2, '0')}:\${String(Math.round(day % 60)).padStart(2, '0')}\`;
}

function span(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return \`\${m} min\`;
  return m === 0 ? \`\${h} h\` : \`\${h} h \${m} min\`;
}

const C = 140;

function polar(minutes: number, r: number): [number, number] {
  const a = ((minutes % 720) / 720) * Math.PI * 2 - Math.PI / 2;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r];
}

function arc(from: number, to: number, r: number) {
  const [x1, y1] = polar(from, r);
  const [x2, y2] = polar(to, r);
  return \`M\${x1.toFixed(2)} \${y1.toFixed(2)}A\${r} \${r} 0 \${to - from > 360 ? 1 : 0} 1 \${x2.toFixed(2)} \${y2.toFixed(2)}\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const PHONE = '@media (max-width: 639px)';
const STACKED = '@media (max-width: 1079px)';

const arrive = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-6px)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  root: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    boxSizing: 'border-box',
    width: '100%',
    minHeight: '100dvh',
    padding: {default: 32, [PHONE]: 0},
    // Tabs differ in height. A fixed top edge keeps the sheet from jumping.
    paddingTop: {default: 'max(32px, calc(50dvh - 328px))', [STACKED]: 32, [PHONE]: 0},
    backgroundColor: {default: 'var(--color-background-body)', [PHONE]: 'var(--color-background-surface)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: '640px 360px', [STACKED]: 'minmax(0, 640px)'},
    gap: {default: 48, [STACKED]: 32, [PHONE]: 0},
    alignItems: 'start',
    width: {default: 'auto', [PHONE]: '100%'},
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  end: {marginInlineStart: 'auto'},

  // Sheet -------------------------------------------------------------------
  sheet: {
    minWidth: 0,
    borderRadius: {default: 28, [PHONE]: 0},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'var(--shadow-high)', [PHONE]: 'none'},
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    padding: {default: '24px 28px 20px', [PHONE]: '20px 16px 16px'},
  },
  statusLine: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    height: 52,
    marginInline: {default: 28, [PHONE]: 16},
    paddingInline: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 'var(--radius-container)',
  },
  emojiButton: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    fontSize: 22,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  emojiGrid: {display: 'grid', gridTemplateColumns: 'repeat(4, 40px)', gap: 2},
  statusInput: {
    flexGrow: 1,
    minWidth: 0,
    height: 40,
    paddingInline: 4,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 17,
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  split: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 280px', [PHONE]: 'minmax(0, 1fr)'},
    gap: {default: 28, [PHONE]: 12},
    padding: {default: '20px 28px 8px', [PHONE]: '16px 0 0'},
  },
  presets: {
    display: 'flex',
    flexDirection: {default: 'column', [PHONE]: 'row'},
    gap: {default: 2, [PHONE]: 8},
    margin: 0,
    marginInline: {default: -10, [PHONE]: 0},
    padding: {default: 0, [PHONE]: '0 16px 4px'},
    listStyle: 'none',
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    scrollbarWidth: 'none',
  },
  presetItem: {position: 'relative', flexShrink: 0},
  preset: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 12, [PHONE]: 8},
    width: '100%',
    height: {default: 44, [PHONE]: 40},
    paddingInline: {default: 10, [PHONE]: 14},
    borderWidth: {default: 0, [PHONE]: 1},
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: {default: 'var(--radius-element)', [PHONE]: 999},
    textAlign: 'start',
    whiteSpace: 'nowrap',
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  presetOn: {backgroundColor: 'var(--brand-wash)', borderColor: 'transparent', fontWeight: 600},
  presetEmoji: {fontSize: 18, width: 22, textAlign: 'center'},
  presetName: {overflow: 'hidden', textOverflow: 'ellipsis'},
  presetTime: {marginInlineStart: 'auto', fontWeight: 400, display: {default: 'inline', [PHONE]: 'none'}},
  presetTimeCustom: {paddingInlineEnd: 26},
  presetRemove: {
    position: 'absolute',
    insetInlineEnd: 4,
    top: 8,
    display: {default: 'block', [PHONE]: 'none'},
  },

  // Dial --------------------------------------------------------------------
  dialColumn: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, minWidth: 0},
  dial: {width: 280, height: 280, display: 'block', overflow: 'visible', touchAction: 'none', userSelect: 'none'},
  handle: {
    cursor: {default: 'grab', ':active': 'grabbing'},
    outline: 'none',
  },
  handleRing: {opacity: {default: 0, ':is(:focus-visible > *)': 1}},
  conflict: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 28,
    textAlign: 'center',
  },
  nowrap: {flexShrink: 0, whiteSpace: 'nowrap'},
  meetingDot: {flexShrink: 0, width: 8, height: 8, borderRadius: 999, backgroundColor: 'var(--meeting)'},

  // Pause -------------------------------------------------------------------
  pause: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    marginInline: {default: 28, [PHONE]: 16},
    paddingBlock: 18,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  through: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10},
  pass: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    padding: '0 12px 0 6px',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 999,
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  passOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--brand-wash)'},
  passFace: {position: 'relative', display: 'grid'},
  passCheck: {
    position: 'absolute',
    insetInlineEnd: -4,
    bottom: -3,
    display: 'grid',
    placeItems: 'center',
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: {default: '0 28px 24px', [PHONE]: '12px 16px 16px'},
    position: {default: 'static', [PHONE]: 'sticky'},
    bottom: 0,
    zIndex: 2,
    backgroundColor: 'var(--color-background-surface)',
    borderEndStartRadius: {default: 28, [PHONE]: 0},
    borderEndEndRadius: {default: 28, [PHONE]: 0},
  },
  footMain: {marginInlineStart: 'auto', flexGrow: {default: 0, [PHONE]: 1}, display: 'grid'},

  // Running -----------------------------------------------------------------
  running: {
    display: 'grid',
    gridTemplateColumns: {default: '280px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    gap: {default: 32, [PHONE]: 20},
    padding: {default: '4px 28px 24px', [PHONE]: '0 16px 16px'},
    justifyItems: {default: 'stretch', [PHONE]: 'center'},
  },
  heldColumn: {display: 'flex', flexDirection: 'column', width: '100%', minWidth: 0, minHeight: {default: 280, [PHONE]: 150}},
  heldHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: 8},
  held: {margin: 0, padding: 0, listStyle: 'none'},
  heldRow: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    gap: 10,
    paddingBlock: 9,
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  heldTop: {display: 'flex', alignItems: 'center', gap: 8},
  heldText: {margin: 0, textWrap: 'pretty'},
  passed: {
    paddingInline: 7,
    borderRadius: 999,
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 500,
    color: 'var(--brand-text)',
    backgroundColor: 'var(--brand-wash)',
  },

  // Week --------------------------------------------------------------------
  week: {padding: {default: '0 28px 8px', [PHONE]: '0 16px 8px'}},
  weekAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginInlineStart: {default: 112, [PHONE]: 104},
    marginInlineEnd: 10,
    paddingBottom: 6,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  day: {
    display: 'grid',
    gridTemplateColumns: {default: '92px minmax(0, 1fr)', [PHONE]: '84px minmax(0, 1fr)'},
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 42,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  dayOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  dayTrack: {position: 'relative', height: 14, borderRadius: 999, backgroundColor: 'var(--night)', overflow: 'hidden'},
  dayBand: {
    position: 'absolute',
    insetBlock: 0,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'inset',
    transitionDuration: {default: '160ms', [CALM]: '0ms'},
  },
  dayEditor: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    margin: {default: '12px 28px 24px', [PHONE]: '12px 16px 24px'},
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  dayEditorHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32},

  // Preview -----------------------------------------------------------------
  preview: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    minWidth: 0,
    padding: {default: '24px 0 0', [STACKED]: 0, [PHONE]: '24px 16px 32px'},
  },
  card: {
    padding: 20,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-surface)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  profile: {display: 'grid', gridTemplateColumns: '60px minmax(0, 1fr)', columnGap: 16, alignItems: 'center'},
  profileFace: {position: 'relative', width: 60, height: 60},
  badge: {
    position: 'absolute',
    insetInlineEnd: -6,
    bottom: -4,
    display: 'grid',
    placeItems: 'center',
    width: 26,
    height: 26,
    borderRadius: 999,
    fontSize: 14,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
  },
  profileStatus: {
    gridColumn: '1 / -1',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    overflowWrap: 'anywhere',
  },
  chatHead: {display: 'flex', alignItems: 'center', gap: 6, paddingBottom: 14},
  line: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', gap: 10},
  lineTop: {display: 'flex', alignItems: 'center', gap: 6},
  lineText: {margin: 0},
  reply: {
    marginTop: 16,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
  },
  replyNote: {
    display: 'flex',
    gap: 8,
    padding: '9px 12px',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--brand-text)',
    backgroundColor: 'var(--brand-wash)',
  },
  replyInput: {padding: '9px 12px', color: 'var(--color-text-secondary)'},
});

const rootVars = {
  '--color-accent': 'light-dark(#5546C8, #A99DFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17103D)',
  '--brand-text': 'light-dark(#43359F, #C9C1FF)',
  '--brand-wash': 'light-dark(rgba(85,70,200,0.10), rgba(169,157,255,0.16))',
  '--dial-face': 'light-dark(#F4F3FA, #29292F)',
  '--dial-mark': 'light-dark(#B4B1C9, #5F5E6E)',
  '--meeting': 'light-dark(#D9820F, #F0AE4C)',
  '--night': 'light-dark(#E4E3EE, #35353D)',
} as CSSProperties;

// ============= PIECES =============

function Face({id, size = 24}: {id: PersonId; size?: 24 | 60}) {
  const {name, fill, ink} = PEOPLE[id];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={name} size={size} style={tint} tooltip={false} />;
}

interface DialProps {
  now: number;
  end: number;
  onEnd?: (end: number) => void;
}

/** A twelve hour clock face. The sector runs from now to the end of the block. */
function FocusDial({now, end, onEnd}: DialProps) {
  const face = useRef<SVGSVGElement>(null);
  const [hx, hy] = polar(end, 112);
  const [nx, ny] = polar(now, 112);
  const left = end - now;

  const setFrom = (clientX: number, clientY: number) => {
    const box = face.current?.getBoundingClientRect();
    if (!box || !onEnd) return;
    const angle = Math.atan2(clientY - (box.top + box.height / 2), clientX - (box.left + box.width / 2));
    const onDial = ((angle + Math.PI / 2) / (Math.PI * 2)) * 720;
    let ahead = (((onDial - (now % 720)) % 720) + 720) % 720;
    // Past the ten hour mark the hand is closer to "now" than to a real length.
    if (ahead > 600) ahead = 5;
    onEnd(now + Math.min(480, Math.max(5, Math.round(ahead / 5) * 5)));
  };

  const onDown = (event: PointerEvent<SVGGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
    event.preventDefault();
  };
  const onMove = (event: PointerEvent<SVGGElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) setFrom(event.clientX, event.clientY);
  };
  const onKey = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30};
    const delta = steps[event.key];
    if (!delta || !onEnd) return;
    event.preventDefault();
    onEnd(now + Math.min(480, Math.max(5, left + delta)));
  };

  return (
    <svg ref={face} viewBox="0 0 280 280" {...stylex.props(styles.dial)}>
      <circle cx={C} cy={C} r="112" fill="var(--dial-face)" />
      <path d={\`M\${C} \${C}L\${nx} \${ny}\${arc(now, end, 112).replace(/^M[^A]+/, '')}z\`} fill="var(--color-accent)" opacity="0.2" />
      {Array.from({length: 60}, (_, i) => {
        const isHour = i % 5 === 0;
        const [x1, y1] = polar(i * 12, isHour ? 96 : 101);
        const [x2, y2] = polar(i * 12, 105);
        return <path key={i} d={\`M\${x1} \${y1}L\${x2} \${y2}\`} stroke="var(--dial-mark)" strokeWidth={isHour ? 2 : 1} strokeLinecap="round" />;
      })}
      <g fontSize="13" fill="var(--color-text-secondary)" textAnchor="middle">
        {[12, 3, 6, 9].map(hour => {
          const [x, y] = polar(hour * 60, 82);
          return <text key={hour} x={x} y={y + 4.5}>{hour}</text>;
        })}
      </g>
      {TODAY.map(event => {
        return (
          <g key={event.id}>
            <title>{\`\${event.name}, \${clock(event.from)} to \${clock(event.to)}\`}</title>
            <path d={arc(event.from + 2, event.to - 2, 130)} fill="none" stroke="var(--meeting)" strokeWidth="7" strokeLinecap="round" />
          </g>
        );
      })}
      <path d={arc(now, end, 112)} fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" />
      <circle cx={nx} cy={ny} r="6" fill="var(--color-background-surface)" stroke="var(--color-accent)" strokeWidth="3" />
      <circle cx={C} cy={C} r="56" fill="var(--color-background-surface)" />
      <g textAnchor="middle" fill="var(--color-text-primary)" style={{fontVariantNumeric: 'tabular-nums'}}>
        <text x={C} y={C + 2} fontSize="22" fontWeight="600">{clock(end)}</text>
        <text x={C} y={C + 21} fontSize="13" fill="var(--color-text-secondary)">{onEnd ? span(left) : \`\${span(left)} left\`}</text>
      </g>
      {onEnd && (
        <g
          role="slider"
          tabIndex={0}
          aria-label="End time"
          aria-valuemin={5}
          aria-valuemax={480}
          aria-valuenow={left}
          aria-valuetext={\`\${clock(end)}, \${span(left)}\`}
          {...stylex.props(styles.handle)}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onKeyDown={onKey}
        >
          <circle cx={hx} cy={hy} r="24" fill="transparent" />
          <circle cx={hx} cy={hy} r="18" fill="none" stroke="var(--color-accent)" strokeWidth="2" {...stylex.props(styles.handleRing)} />
          <circle cx={hx} cy={hy} r="13" fill="var(--color-accent)" stroke="var(--color-background-surface)" strokeWidth="3" />
          <circle cx={hx} cy={hy} r="3.5" fill="var(--color-on-accent)" />
        </g>
      )}
    </svg>
  );
}

function EmojiField({value, onChange}: {value: string; onChange: (emoji: string) => void}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      padding={2}
      alignment="start"
      label="Choose an emoji"
      content={
        <div {...stylex.props(styles.emojiGrid)}>
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              type="button"
              aria-label={emoji}
              {...stylex.props(styles.emojiButton)}
              onClick={() => {
                onChange(emoji);
                setIsOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      }
    >
      <button type="button" aria-label={\`Status emoji, \${value}\`} {...stylex.props(styles.emojiButton)}>{value}</button>
    </Popover>
  );
}

interface PreviewProps {
  emoji: string;
  text: string;
  until: string;
  isPaused: boolean;
  isLive: boolean;
  lets: PersonId[];
}

function Preview({emoji, text, until, isPaused, isLive, lets}: PreviewProps): ReactNode {
  const status = text.trim();
  const isJonahIn = lets.includes('jonah');
  return (
    <section aria-label="Preview" {...stylex.props(styles.preview)}>
      <Heading level={4} accessibilityLevel={2}>{isLive ? 'What teammates see' : 'What teammates will see'}</Heading>
      <div {...stylex.props(styles.card, styles.profile)}>
        <span {...stylex.props(styles.profileFace)}>
          <Face id="nadia" size={60} />
          {status && <span {...stylex.props(styles.badge)}>{emoji}</span>}
        </span>
        <div>
          <div style={{fontSize: 16, fontWeight: 600}}>Nadia Haas</div>
          <div {...stylex.props(styles.quiet)}>Field research, Oslo</div>
        </div>
        <div {...stylex.props(styles.profileStatus)}>
          {status ? (
            <>
              <div {...stylex.props(styles.strong)}>{status}</div>
              <div {...stylex.props(styles.quiet)}>
                Until {until}
                {isPaused && ', notifications paused'}
              </div>
            </>
          ) : (
            <span {...stylex.props(styles.quiet)}>No status</span>
          )}
        </div>
      </div>
      <div {...stylex.props(styles.card)}>
        <div {...stylex.props(styles.chatHead, styles.strong)}>
          <Icon icon={HashIcon} size="sm" color="secondary" />
          atlas-pilot
        </div>
        <div {...stylex.props(styles.line)}>
          <Face id="nadia" />
          <div>
            <div {...stylex.props(styles.lineTop)}>
              <span {...stylex.props(styles.strong)}>Nadia Haas</span>
              {status && <span title={status}>{emoji}</span>}
              <span {...stylex.props(styles.quiet)}>13:42</span>
            </div>
            <p {...stylex.props(styles.lineText)}>Notes from the Bergen crew are in the pilot folder.</p>
          </div>
        </div>
        <div {...stylex.props(styles.reply)}>
          {isPaused && (
            <div {...stylex.props(styles.replyNote)}>
              <Icon icon={BellOffIcon} size="sm" color="inherit" />
              <span>
                {isJonahIn
                  ? 'Nadia is focusing, but your messages come through.'
                  : \`Nadia will be notified at \${until}.\`}
              </span>
            </div>
          )}
          <div {...stylex.props(styles.replyInput)}>Reply to Nadia</div>
        </div>
      </div>
    </section>
  );
}

// ============= SHEET =============

function StatusSheet() {
  const toast = useToast();
  const [tab, setTab] = useState<'now' | 'week'>('now');
  const [emoji, setEmoji] = useState('🎧');
  const [text, setText] = useState('Deep work');
  const [now, setNow] = useState(START);
  const [end, setEnd] = useState(START + 90);
  const [isPaused, setIsPaused] = useState(true);
  const [lets, setLets] = useState<PersonId[]>(['priya']);
  const [presets, setPresets] = useState(PRESETS);
  const [isRunning, setIsRunning] = useState(false);
  const [arrived, setArrived] = useState(0);
  const [week, setWeek] = useState(WEEK);
  const [dayIndex, setDayIndex] = useState(TODAY_INDEX);
  const input = useRef<HTMLInputElement>(null);
  const nextPreset = useRef(1);

  // While a block runs, messages arrive one at a time and move the clock on.
  useEffect(() => {
    if (!isRunning || arrived >= INCOMING.length) return;
    const message = INCOMING[arrived];
    if (message.at >= end) return;
    const timer = window.setTimeout(() => {
      setArrived(count => count + 1);
      setNow(message.at);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [isRunning, arrived, end]);

  const received = INCOMING.slice(0, arrived);
  const held = isPaused ? received.filter(message => !lets.includes(message.who)) : [];
  const minutes = end - now;
  const activePreset = presets.find(
    preset => preset.text === text && preset.emoji === emoji && preset.minutes === minutes && preset.isPaused === isPaused,
  );
  const clash = TODAY.find(event => event.from < end && event.to > now);
  const next = TODAY.find(event => event.from >= end);
  const day = week[dayIndex];
  const hasText = text.trim().length > 0;

  const usePreset = (preset: Preset) => {
    setEmoji(preset.emoji);
    setText(preset.text);
    setEnd(now + preset.minutes);
    setIsPaused(preset.isPaused);
  };

  const savePreset = () => {
    const id = \`mine-\${nextPreset.current}\`;
    nextPreset.current += 1;
    setPresets(all => [...all, {id, emoji, text: text.trim(), minutes, isPaused, isCustom: true}]);
  };

  const stop = () => {
    setIsRunning(false);
    setArrived(0);
    setNow(START);
    setEnd(START + 90);
    toast({body: held.length > 0 ? \`Welcome back. \${held.length} held \${held.length === 1 ? 'message' : 'messages'} delivered.\` : 'Welcome back. You missed nothing.'});
  };

  const patchDay = (change: Partial<DayHours>) =>
    setWeek(all => all.map((item, i) => (i === dayIndex ? {...item, ...change} : item)));

  return (
    <div {...stylex.props(styles.root)} style={rootVars}>
      <div {...stylex.props(styles.columns)}>
        <section aria-label="Your status" {...stylex.props(styles.sheet)}>
          <header {...stylex.props(styles.head)}>
            <Heading level={2} accessibilityLevel={1}>{isRunning ? \`\${emoji} \${text.trim()}\` : 'Your status'}</Heading>
            {!isRunning && (
              <SegmentedControl label="Status or weekly hours" value={tab} onChange={value => setTab(value as 'now' | 'week')} size="sm">
                <SegmentedControlItem value="now" label="Now" />
                <SegmentedControlItem value="week" label="Weekly hours" />
              </SegmentedControl>
            )}
          </header>

          {isRunning && (
            <>
              <div {...stylex.props(styles.running)}>
                <FocusDial now={now} end={end} />
                <div {...stylex.props(styles.heldColumn)}>
                  <div {...stylex.props(styles.heldHead)}>
                    <span {...stylex.props(styles.strong)}>{isPaused ? 'Held for you' : 'New messages'}</span>
                    <span {...stylex.props(styles.quiet)} aria-live="polite">{isPaused ? held.length : received.length}</span>
                  </div>
                  {received.length === 0 ? (
                    <span {...stylex.props(styles.quiet)}>Nothing yet. Messages that arrive before {clock(end)} wait here.</span>
                  ) : (
                    <ul {...stylex.props(styles.held)}>
                      {received.map(message => (
                        <li key={message.id} {...stylex.props(styles.heldRow)}>
                          <Face id={message.who} />
                          <div style={{minWidth: 0}}>
                            <div {...stylex.props(styles.heldTop)}>
                              <span {...stylex.props(styles.strong)}>{PEOPLE[message.who].name}</span>
                              {isPaused && lets.includes(message.who) && <span {...stylex.props(styles.passed)}>Let through</span>}
                              <span {...stylex.props(styles.quiet, styles.end)}>{clock(message.at)}</span>
                            </div>
                            <p {...stylex.props(styles.heldText)} title={message.text}>{message.text}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <footer {...stylex.props(styles.foot)}>
                <Button label="Add 15 min" size="lg" variant="secondary" onClick={() => setEnd(value => Math.min(value + 15, now + 480))} />
                <div {...stylex.props(styles.footMain)}>
                  <Button label="End now" size="lg" variant="primary" onClick={stop} />
                </div>
              </footer>
            </>
          )}

          {!isRunning && tab === 'now' && (
            <>
              <div {...stylex.props(styles.statusLine)}>
                <EmojiField value={emoji} onChange={setEmoji} />
                <input
                  ref={input}
                  value={text}
                  maxLength={60}
                  placeholder="What are you doing?"
                  aria-label="Status text"
                  {...stylex.props(styles.statusInput)}
                  onChange={event => setText(event.target.value)}
                />
                {hasText && (
                  <IconButton
                    label="Clear text"
                    variant="ghost"
                    icon={<Icon icon={XIcon} size="sm" />}
                    onClick={() => {
                      setText('');
                      input.current?.focus();
                    }}
                  />
                )}
              </div>

              <div {...stylex.props(styles.split)}>
                <div style={{minWidth: 0}}>
                  <ul aria-label="Presets" {...stylex.props(styles.presets)}>
                    {presets.map(preset => {
                      const isOn = preset.id === activePreset?.id;
                      return (
                        <li key={preset.id} {...stylex.props(styles.presetItem)}>
                          <button type="button" aria-pressed={isOn} {...stylex.props(styles.preset, isOn && styles.presetOn)} onClick={() => usePreset(preset)}>
                            <span aria-hidden {...stylex.props(styles.presetEmoji)}>{preset.emoji}</span>
                            <span {...stylex.props(styles.presetName)}>{preset.text}</span>
                            <span {...stylex.props(styles.quiet, styles.presetTime, preset.isCustom && styles.presetTimeCustom)}>{span(preset.minutes)}</span>
                          </button>
                          {preset.isCustom && (
                            <span {...stylex.props(styles.presetRemove)}>
                              <IconButton
                                label={\`Remove \${preset.text}\`}
                                size="sm"
                                variant="ghost"
                                icon={<Icon icon={XIcon} size="xsm" />}
                                onClick={() => setPresets(all => all.filter(item => item.id !== preset.id))}
                              />
                            </span>
                          )}
                        </li>
                      );
                    })}
                    {!activePreset && hasText && presets.length < 7 && (
                      <li {...stylex.props(styles.presetItem)}>
                        <button type="button" {...stylex.props(styles.preset)} style={{color: 'var(--brand-text)', fontWeight: 500}} onClick={savePreset}>
                          <span {...stylex.props(styles.presetEmoji)} style={{display: 'grid', placeItems: 'center'}}>
                            <Icon icon={BookmarkPlusIcon} size="sm" color="inherit" />
                          </span>
                          Save as preset
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
                <div {...stylex.props(styles.dialColumn)}>
                  <FocusDial now={now} end={end} onEnd={setEnd} />
                  <div {...stylex.props(styles.conflict, styles.quiet)}>
                    {(clash ?? next) && <span {...stylex.props(styles.meetingDot)} />}
                    {clash ? (
                      <>
                        <span {...stylex.props(styles.nowrap)}>Overlaps {clash.name}</span>
                        {clash.from > now && (
                          <span {...stylex.props(styles.nowrap)}>
                            <Button label={\`End at \${clock(clash.from)}\`} size="sm" variant="ghost" onClick={() => setEnd(clash.from)} />
                          </span>
                        )}
                      </>
                    ) : (
                      next ? \`\${next.name} is next, at \${clock(next.from)}\` : 'Nothing else today'
                    )}
                  </div>
                </div>
              </div>

              <div {...stylex.props(styles.pause)}>
                <Switch label="Pause notifications" value={isPaused} onChange={setIsPaused} labelPosition="start" labelSpacing="spread" />
                {isPaused && (
                  <div {...stylex.props(styles.through)} role="group" aria-label="People who can still reach you">
                    <span {...stylex.props(styles.quiet)}>Let through</span>
                    {TEAM.map(id => {
                      const isIn = lets.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={isIn}
                          {...stylex.props(styles.pass, isIn && styles.passOn)}
                          onClick={() => setLets(all => (isIn ? all.filter(item => item !== id) : [...all, id]))}
                        >
                          <span {...stylex.props(styles.passFace)}>
                            <Face id={id} />
                            {isIn && <span {...stylex.props(styles.passCheck)}><Icon icon={CheckIcon} size="xsm" color="inherit" style={{width: 10, height: 10}} /></span>}
                          </span>
                          {PEOPLE[id].name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <footer {...stylex.props(styles.foot)}>
                <div {...stylex.props(styles.footMain)}>
                  <Button label={hasText ? \`Start until \${clock(end)}\` : 'Write a status first'} size="lg" variant="primary" isDisabled={!hasText} onClick={() => setIsRunning(true)} />
                </div>
              </footer>
            </>
          )}

          {!isRunning && tab === 'week' && (
            <>
              <div {...stylex.props(styles.week)}>
                <div aria-hidden {...stylex.props(styles.weekAxis)}>
                  {['00', '06', '12', '18', '24'].map(hour => <span key={hour}>{hour}</span>)}
                </div>
                {week.map((item, i) => (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={i === dayIndex}
                    aria-label={\`\${item.name}, \${item.isOn ? \`notifications from \${clock(item.from * 60)} to \${clock(item.to * 60)}\` : 'paused all day'}\`}
                    {...stylex.props(styles.day, i === dayIndex && styles.dayOn)}
                    onClick={() => setDayIndex(i)}
                  >
                    {item.name}
                    <span {...stylex.props(styles.dayTrack)}>
                      {item.isOn && <span {...stylex.props(styles.dayBand)} style={{left: \`\${(item.from / 24) * 100}%\`, right: \`\${100 - (item.to / 24) * 100}%\`}} />}
                    </span>
                  </button>
                ))}
              </div>
              <div {...stylex.props(styles.dayEditor)}>
                <div {...stylex.props(styles.dayEditorHead)}>
                  <Switch label={\`Notify me on \${day.name}\`} value={day.isOn} onChange={isOn => patchDay({isOn})} />
                  <span {...stylex.props(styles.nowrap)}>
                    <Button
                      label="Copy to weekdays"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setWeek(all => all.map((item, i) => (i < 5 ? {...item, isOn: day.isOn, from: day.from, to: day.to} : item)));
                        toast({body: \`Monday to Friday now match \${day.name}.\`});
                      }}
                    />
                  </span>
                </div>
                <Slider
                  label={day.isOn ? \`From \${clock(day.from * 60)} to \${clock(day.to * 60)}\` : 'Paused all day'}
                  min={0}
                  max={24}
                  step={0.5}
                  minStepsBetweenThumbs={2}
                  value={[day.from, day.to]}
                  isDisabled={!day.isOn}
                  valueDisplay="tooltip"
                  formatValue={value => clock(value * 60)}
                  onChange={(value: [number, number]) => patchDay({from: value[0], to: value[1]})}
                />
              </div>
            </>
          )}
        </section>

        <Preview emoji={emoji} text={text} until={clock(end)} isPaused={isPaused} isLive={isRunning} lets={lets} />
      </div>
    </div>
  );
}

export default function FocusStatusSheet() {
  return (
    <ToastViewport position="bottomStart">
      <StatusSheet />
    </ToastViewport>
  );
}
`;export{e as default};