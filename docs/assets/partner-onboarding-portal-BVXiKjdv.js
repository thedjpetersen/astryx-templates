var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Harbor for Partners: take one integration from signed to live.
 *
 * Frame: LayoutHeader 56 (both marks, support) | LayoutPanel start 264 (six
 * milestones on one line) | LayoutContent (the chosen milestone) | LayoutPanel
 * end 332 (the store listing, which fills in as milestones are finished).
 *
 * Every milestone is a real screen. The tests are drawn as messages between
 * the two companies, so a failure points at the exact arrow that broke.
 *
 * Responsive contract:
 * - >=1200px: milestones, work and listing side by side.
 * - 860 to 1199px: the listing moves under the work.
 * - <860px: milestones become a numbered strip above the work.
 *
 * Fixture policy: fixed keys, dates and transcripts. No clocks, no network.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {CopyIcon, DownloadIcon, EyeIcon, EyeOffIcon, LockIcon, PlayIcon, RotateCwIcon} from 'lucide-react';

// ============= DATA =============

type StepId = 'company' | 'terms' | 'keys' | 'tests' | 'kit' | 'live';

const STEPS: {id: StepId; name: string}[] = [
  {id: 'company', name: 'Your company'},
  {id: 'terms', name: 'Agreement'},
  {id: 'keys', name: 'Sandbox keys'},
  {id: 'tests', name: 'Tests'},
  {id: 'kit', name: 'Launch kit'},
  {id: 'live', name: 'Go live'},
];

interface Message {
  from: 'us' | 'them';
  text: string;
  note?: string;
  isBad?: boolean;
}

interface Test {
  id: string;
  name: string;
  why: string;
  start: 'pass' | 'fail' | 'new';
  good: Message[];
  bad?: Message[];
  fix?: {why: string; from: string; to: string};
}

const TESTS: Test[] = [
  {id: 'label', name: 'Make a return label', why: 'A buyer sends a jacket back from Tucson to Reno.', start: 'pass', good: [{from: 'us', text: 'POST /labels', note: '1.2 lb, Tucson to Reno'}, {from: 'them', text: '201 Created', note: 'lbl_7Q2 with a PDF'}]},
  {id: 'address', name: 'Turn down a bad address', why: 'The ZIP code does not match the city.', start: 'pass', good: [{from: 'us', text: 'POST /labels', note: 'ZIP 00000'}, {from: 'them', text: '422 Bad address', note: 'zip does not match city'}, {from: 'us', text: 'Ask the buyer again', note: 'no label charged'}]},
  {id: 'retry', name: 'Retry without charging twice', why: 'The first answer is lost, so your app asks again.', start: 'pass', good: [{from: 'us', text: 'POST /labels', note: 'key order-4471'}, {from: 'them', text: 'No answer', note: 'we drop it on purpose'}, {from: 'us', text: 'POST /labels', note: 'same key order-4471'}, {from: 'them', text: '200 OK', note: 'the same label, one charge'}]},
  {id: 'cancel', name: 'Cancel a label', why: 'The buyer keeps the jacket after all.', start: 'pass', good: [{from: 'us', text: 'DELETE /labels/lbl_7Q2'}, {from: 'them', text: '200 OK', note: '$6.40 given back'}]},
  {id: 'refund', name: 'Refund the buyer', why: 'The parcel is scanned at the warehouse.', start: 'pass', good: [{from: 'them', text: 'parcel.arrived', note: 'lbl_7Q2'}, {from: 'us', text: 'POST /refunds', note: '$118.00'}, {from: 'them', text: '201 Created', note: 'paid back in 2 days'}]},
  {
    id: 'signature',
    name: 'Check our signature',
    why: 'We sign every event. You make sure it came from us.',
    start: 'fail',
    good: [{from: 'them', text: 'parcel.arrived', note: 'signature 9f3c…b71a'}, {from: 'us', text: '200 OK', note: 'signature matches'}],
    bad: [{from: 'them', text: 'parcel.arrived', note: 'signature 9f3c…b71a'}, {from: 'us', text: '401 Wrong signature', note: 'you worked out 02de…4c90', isBad: true}],
    fix: {why: 'Your app reads the JSON and writes it out again before signing, which moves the spaces. Sign the bytes exactly as they arrive.', from: 'sign(JSON.stringify(request.body))', to: 'sign(request.rawBody)'},
  },
  {id: 'twice', name: 'Hear the same event twice', why: 'We send again if we are unsure. You refund once.', start: 'new', good: [{from: 'them', text: 'parcel.arrived', note: 'event evt_31'}, {from: 'us', text: '200 OK', note: 'refund sent'}, {from: 'them', text: 'parcel.arrived', note: 'event evt_31 again'}, {from: 'us', text: '200 OK', note: 'nothing sent'}]},
  {id: 'slow', name: 'Slow down when asked', why: 'You send 200 calls in one second.', start: 'pass', good: [{from: 'us', text: 'GET /labels', note: '200 at once'}, {from: 'them', text: '429 Slow down', note: 'wait 2 seconds'}, {from: 'us', text: 'GET /labels', note: 'after 2 seconds'}, {from: 'them', text: '200 OK'}]},
];

type Result = 'pass' | 'fail' | 'new' | 'running';

const KEYS = [
  {id: 'public', name: 'Public key', value: 'hbr_test_pub_51c8Rk0QmV2', isSecret: false, note: 'Safe to use in a browser'},
  {id: 'secret', name: 'Secret key', value: 'hbr_test_sec_9dTz4WqL8yNf', isSecret: true, note: 'Keep it on your server'},
  {id: 'hook', name: 'Event secret', value: 'hbr_test_evt_a17GhX3uPb6', isSecret: true, note: 'Checks events we send you'},
];
const ROTATED: Record<string, string> = {public: 'hbr_test_pub_77f2Nn3KsE9', secret: 'hbr_test_sec_2bVx6HcR0mJa', hook: 'hbr_test_evt_e90TqL5wZd1'};

type Paint = 'dusk' | 'sand' | 'pine' | 'ink';
const PAINT: Record<Paint, {name: string; from: string; to: string; ink: string; tape: string}> = {
  dusk: {name: 'Dusk', from: '#2447C6', to: '#6E8BF5', ink: '#FFFFFF', tape: '#FFB98A'},
  sand: {name: 'Sand', from: '#F6DEC4', to: '#FCF0E2', ink: '#33231A', tape: '#EE6A3B'},
  pine: {name: 'Pine', from: '#11503F', to: '#2F8168', ink: '#FFFFFF', tape: '#F4D06A'},
  ink: {name: 'Ink', from: '#15182B', to: '#2B3052', ink: '#FFFFFF', tape: '#EE6A3B'},
};
const PAINTS: Paint[] = ['dusk', 'sand', 'pine', 'ink'];
const DATES = ['Jul 21', 'Jul 28', 'Aug 4'];

// ============= STYLES =============

const PHONE = '@media (max-width: 859px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const pop = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});
const turn = stylex.keyframes({to: {transform: 'rotate(360deg)'}});

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [PHONE]: 16}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- milestones ----
  rail: {listStyle: 'none', margin: 0, padding: '18px 12px', display: 'flex', flexDirection: 'column'},
  stop: {position: 'relative'},
  stopLine: {position: 'absolute', insetInlineStart: 25, insetBlockStart: 42, height: 26, width: 2, backgroundColor: 'var(--po-track)', zIndex: 1},
  stopLineDone: {backgroundColor: 'var(--color-accent)'},
  stopButton: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', width: '100%', minHeight: 58, paddingInline: 12, borderWidth: 0, borderRadius: 14, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  stopOn: {backgroundColor: 'var(--po-tint)'},
  stopName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  stopNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strip: {listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginBlockEnd: 22},
  stripStop: {position: 'relative', display: 'grid', placeItems: 'center'},
  stripLine: {position: 'absolute', insetBlockStart: 21, insetInlineStart: 'calc(50% + 17px)', width: 'calc(100% - 34px)', height: 2, backgroundColor: 'var(--po-track)'},
  stripButton: {display: 'grid', placeItems: 'center', width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 22, backgroundColor: 'transparent', color: 'inherit', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  stripOn: {backgroundColor: 'var(--po-tint-2)'},

  // ---- work ----
  page: {boxSizing: 'border-box', maxWidth: 940, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: '30px 48px', [PHONE]: '12px 36px'}},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 32, [PHONE]: 28}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.03em', textWrap: 'balance'},
  top: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16, marginBlockEnd: 22},
  topWords: {flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 4},
  card: {backgroundColor: 'var(--color-background-surface)', borderRadius: 18, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},

  // ---- tests ----
  lab: {display: 'grid', gridTemplateColumns: {default: '276px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, overflow: 'hidden'},
  tests: {listStyle: 'none', margin: 0, padding: 8, borderInlineEndWidth: {default: 1, [PHONE]: 0}, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)', borderBlockEndWidth: {default: 0, [PHONE]: 1}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  test: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 10, alignItems: 'center', width: '100%', minHeight: 44, paddingInline: 10, borderWidth: 0, borderRadius: 10, font: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  testOn: {backgroundColor: 'var(--po-tint)', fontWeight: 600},
  spin: {animationName: turn, animationDuration: '.8s', animationTimingFunction: 'linear', animationIterationCount: 'infinite', transformOrigin: '9px 9px'},
  wire: {padding: {default: 24, [PHONE]: 16}, display: 'flex', flexDirection: 'column', gap: 18, minHeight: {default: 404, [PHONE]: 0}, boxSizing: 'border-box'},
  ends: {display: 'flex', justifyContent: 'space-between', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  end: {display: 'flex', alignItems: 'center', gap: 8},
  sea: {position: 'relative', listStyle: 'none', margin: 0, paddingInline: 12, paddingBlock: '2px 8px', borderInlineWidth: 2, borderInlineStyle: 'solid', borderInlineColor: 'var(--po-track)', marginInline: 11, minHeight: 96},
  msg: {position: 'relative', minHeight: 58, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', paddingBlockEnd: 10, textAlign: 'center', animationName: pop, animationDuration: {default: '.25s', [CALM]: '0s'}, animationTimingFunction: 'ease-out'},
  msgText: {fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '18px', fontWeight: 600, overflowWrap: 'anywhere'},
  msgNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  msgBad: {color: 'var(--color-text-error)'},
  arrowLine: {position: 'absolute', insetInline: -10, insetBlockEnd: 4, height: 2, borderRadius: 1, backgroundColor: 'var(--po-us)'},
  arrowHead: {position: 'absolute', insetBlockEnd: 0, width: 10, height: 10},
  headUs: {insetInlineEnd: -11},
  headThem: {insetInlineStart: -11},
  fix: {display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 14, backgroundColor: 'var(--po-wrong)'},
  fixText: {margin: 0, fontSize: 14, lineHeight: '21px', textWrap: 'pretty'},
  code: {margin: 0, padding: '10px 12px', borderRadius: 10, backgroundColor: 'var(--color-background-surface)', fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '22px', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap'},
  codeOld: {display: 'block', color: 'var(--color-text-error)', textDecorationLine: 'line-through'},
  codeNew: {display: 'block', color: 'var(--color-text-success)'},

  // ---- keys ----
  keyList: {listStyle: 'none', margin: 0, padding: 0},
  key: {display: 'grid', gridTemplateColumns: {default: '148px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 12, alignItems: 'center', minHeight: 60, paddingInline: 18, borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  keyName: {gridColumn: {default: 'auto', [PHONE]: '1'}, paddingBlockStart: {default: 0, [PHONE]: 10}, fontWeight: 600},
  keyValue: {fontFamily: 'var(--font-family-code)', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', gridRow: {default: 'auto', [PHONE]: 2}, paddingBlockEnd: {default: 0, [PHONE]: 10}},
  keyTools: {display: 'flex', gridRow: {default: 'auto', [PHONE]: '1 / 3'}, gridColumn: {default: 'auto', [PHONE]: 2}},
  sectionGap: {marginBlockStart: 28, display: 'flex', flexDirection: 'column', gap: 12},

  facts: {margin: 0, paddingInline: 18, paddingBlock: 6},
  fact: {display: 'grid', gridTemplateColumns: {default: '180px minmax(0, 1fr)', [PHONE]: '120px minmax(0, 1fr)'}, columnGap: 16, alignItems: 'center', minHeight: 48, borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0},

  // ---- kit ----
  banner: {display: 'block', width: '100%', height: 'auto', borderRadius: 18},
  kitGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 24, marginBlockStart: 22, alignItems: 'start'},
  swatches: {display: 'flex', gap: 10},
  swatch: {width: 44, height: 44, padding: 0, borderRadius: 14, borderWidth: 0, cursor: 'pointer', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 3},
  swatchOn: {outline: '2px solid var(--color-accent)', outlineOffset: 3},
  field: {display: 'flex', flexDirection: 'column', gap: 8},
  label: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  lockups: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10},
  lockup: {display: 'grid', placeItems: 'center', minHeight: 84, borderRadius: 14},
  onLight: {backgroundColor: '#FFFFFF', color: '#15182B', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  onDark: {backgroundColor: '#15182B', color: '#FFFFFF', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  row: {display: 'flex', flexWrap: 'wrap', gap: 10},

  // ---- listing ----
  side: {padding: 24, display: 'flex', flexDirection: 'column', gap: 14},
  sideIn: {maxWidth: 420, paddingInline: {default: 32, [PHONE]: 16}, marginInline: {default: 'auto', [PHONE]: 0}, paddingBlock: '0 44px', boxSizing: 'border-box'},
  listing: {overflow: 'hidden', boxShadow: 'var(--shadow-med)'},
  listingBody: {padding: 18, display: 'flex', flexDirection: 'column', gap: 12},
  listingTop: {display: 'flex', alignItems: 'center', gap: 12},
  appName: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-0.01em'},
  hole: {display: 'grid', placeItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--po-hole)', color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px', borderRadius: 12, textAlign: 'center', paddingInline: 12},
  holeArt: {aspectRatio: '2 / 1', borderRadius: 0, borderWidth: 0, backgroundColor: 'var(--po-hatch)'},
  proof: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, paddingInline: 12, borderRadius: 12, backgroundColor: 'var(--po-tint)', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  holeRow: {minHeight: 41},
});

const ROOT = {
  '--color-accent': 'light-dark(#2447C6, #9DB2FF)',
  '--po-us': 'light-dark(#D9531E, #FF9A6B)',
  '--po-tint': 'light-dark(#E0E7FB, #252B44)',
  '--po-tint-2': 'light-dark(#D3DDF9, #2C3454)',
  '--po-wrong': 'light-dark(#FCE9EB, #3B2227)',
  '--po-track': 'light-dark(#CBD5E3, #41454E)',
  '--po-hole': 'light-dark(#A9B6C7, #565B65)',
  '--po-hatch': 'light-dark(#E6ECF4, #28292E)',
} as CSSProperties;

// ============= MARKS =============

function HarborMark({size = 28}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="#2447C6" />
      <path d="M8 7.500v13M20 7.500v13" stroke="#FFFFFF" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M8 15c2-2.200 4-2.200 6 0s4 2.200 6 0" fill="none" stroke="#FFFFFF" strokeWidth="2.600" strokeLinecap="round" />
    </svg>
  );
}

function LoopMark({size = 28}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="#EE6A3B" />
      <path d="M8 12.500 14 9l6 3.500v6.500l-6 3.500L8 19Z" fill="#FFF1E8" />
      <path d="m8 12.500 6 3.500 6-3.500M14 16v6.500" fill="none" stroke="#B9411A" strokeWidth="1.500" strokeLinejoin="round" />
      <path d="M9.500 7.500a6.500 6.500 0 0 1 9 0" fill="none" stroke="#FFF1E8" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
  );
}

function Lockup() {
  return (
    <span style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600}}>
      <LoopMark size={24} />
      <span style={{opacity: 0.6, fontWeight: 400}}>+</span>
      <HarborMark size={24} />
    </span>
  );
}

function Banner({paint, headline, id}: {paint: Paint; headline: string; id: string}) {
  const c = PAINT[paint];
  const words = headline.trim().split(/\\s+/);
  const lines: string[] = [''];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last && \`\${last} \${word}\`.length > 17 && lines.length < 3) lines.push(word);
    else lines[lines.length - 1] = last ? \`\${last} \${word}\` : word;
  }
  return (
    <svg id={id} viewBox="0 0 600 300" role="img" aria-label={\`Banner: \${headline}\`} xmlns="http://www.w3.org/2000/svg" {...stylex.props(s.banner)}>
      <defs><linearGradient id={\`\${id}-bg\`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={c.from} /><stop offset="1" stopColor={c.to} /></linearGradient></defs>
      <rect width="600" height="300" fill={\`url(#\${id}-bg)\`} />
      <path d="M330 300c70-40 110 0 170-26s60-60 100-54v80Z" fill={c.ink} opacity=".1" />
      <path d="M322 96a118 118 0 0 1 214 14" fill="none" stroke={c.tape} strokeWidth="9" strokeLinecap="round" />
      <path d="m541 78-3 36-34-12" fill="none" stroke={c.tape} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(432 176)">
        <path d="m-82-36 82-42 82 42v84L0 92l-82-44Z" fill="#E9BE93" />
        <path d="m-82-36 82 42v86l-82-44Z" fill="#D9A777" />
        <path d="M0 6v86l82-44v-84Z" fill="#C79261" />
        <path d="m-48-53.500 82 42V22l16-8.500v-33l-82-42Z" fill={c.tape} />
        <path d="M22 44v24l24-13V31Z" fill="#FFFFFF" />
        <path d="M27 50.500v9M31 48.500v9M35 46.300v9M40 43.700v9" stroke="#33231A" strokeWidth="2" />
      </g>
      <g fill={c.ink} fontFamily="Figtree, system-ui, sans-serif" fontWeight="600">
        {lines.map((line, i) => <text key={i} x="36" y={118 + i * 40 - (lines.length - 2) * 14} fontSize="33" letterSpacing="-1">{line}</text>)}
        <text x="36" y="262" fontSize="15" fontWeight="500" opacity=".85">Loop Parcel on Harbor</text>
      </g>
    </svg>
  );
}

function Glyph({kind}: {kind: Result}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" role="img" aria-label={{pass: 'Passed', fail: 'Failed', new: 'Not run', running: 'Running'}[kind]}>
      {kind === 'pass' && <><circle cx="9" cy="9" r="8.500" fill="var(--color-success)" /><path d="m5.500 9.300 2.300 2.300 4.700-5" fill="none" stroke="#FFFFFF" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" /></>}
      {kind === 'fail' && <><circle cx="9" cy="9" r="8.500" fill="var(--color-error)" /><path d="m6.200 6.200 5.600 5.600m0-5.600-5.600 5.600" stroke="#FFFFFF" strokeWidth="1.900" strokeLinecap="round" /></>}
      {kind === 'new' && <circle cx="9" cy="9" r="7.500" fill="none" stroke="var(--po-hole)" strokeWidth="1.600" />}
      {kind === 'running' && <g {...stylex.props(s.spin)}><circle cx="9" cy="9" r="7.500" fill="none" stroke="var(--po-track)" strokeWidth="2" /><path d="M9 1.500A7.500 7.500 0 0 1 16.500 9" fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinecap="round" /></g>}
    </svg>
  );
}

function StopGlyph({n, isDone, isLocked}: {n: number; isDone: boolean; isLocked: boolean}) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      {isDone ? (
        <><circle cx="14" cy="14" r="14" fill="var(--color-accent)" /><path d="m8.800 14.400 3.500 3.500 7-7.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></>
      ) : (
        <><circle cx="14" cy="14" r="12.900" fill="var(--color-background-surface)" stroke={isLocked ? 'var(--po-track)' : 'var(--color-accent)'} strokeWidth="2.200" /><text x="14" y="18.800" textAnchor="middle" fontSize="13" fontWeight="600" fill={isLocked ? 'var(--color-text-secondary)' : 'var(--color-text-primary)'}>{n}</text></>
      )}
    </svg>
  );
}

// ============= SCREENS =============

interface MilestonesProps {
  step: StepId;
  done: Record<StepId, boolean>;
  note: Record<StepId, string>;
  isReady: boolean;
  onStep: (id: StepId) => void;
  isStrip: boolean;
}

function Milestones({step, done, note, isReady, onStep, isStrip}: MilestonesProps) {
  if (isStrip) {
    return (
      <ol {...stylex.props(s.strip)}>
        {STEPS.map((x, i) => (
          <li key={x.id} {...stylex.props(s.stripStop)}>
            <button type="button" aria-label={\`\${x.name}, \${note[x.id]}\`} aria-current={x.id === step ? 'step' : undefined} onClick={() => onStep(x.id)} {...stylex.props(s.stripButton, x.id === step && s.stripOn)}>
              <StopGlyph n={i + 1} isDone={done[x.id]} isLocked={x.id === 'live' && !isReady} />
            </button>
            {i < STEPS.length - 1 && <span aria-hidden {...stylex.props(s.stripLine, done[x.id] && s.stopLineDone)} />}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol {...stylex.props(s.rail)}>
      {STEPS.map((x, i) => (
        <li key={x.id} {...stylex.props(s.stop)}>
          <button type="button" aria-current={x.id === step ? 'step' : undefined} onClick={() => onStep(x.id)} {...stylex.props(s.stopButton, x.id === step && s.stopOn)}>
            <StopGlyph n={i + 1} isDone={done[x.id]} isLocked={x.id === 'live' && !isReady} />
            <span><span {...stylex.props(s.stopName)}>{x.name}</span><span {...stylex.props(s.stopNote)}>{note[x.id]}</span></span>
          </button>
          {i < STEPS.length - 1 && <span aria-hidden {...stylex.props(s.stopLine, done[x.id] && s.stopLineDone)} style={{insetBlockStart: 45}} />}
        </li>
      ))}
    </ol>
  );
}

function Wire({test, result, onRerun, isBusy}: {test: Test; result: Result; onRerun: () => void; isBusy: boolean}) {
  const messages = result === 'fail' && test.bad ? test.bad : test.good;
  return (
    <div id="po-wire" {...stylex.props(s.wire)}>
      <div>
        <h2 {...stylex.props(s.h2)}>{test.name}</h2>
        <p {...stylex.props(s.quiet)}>{test.why}</p>
      </div>
      <div>
        <div {...stylex.props(s.ends)}>
          <span {...stylex.props(s.end)}><LoopMark size={24} />You</span>
          <span {...stylex.props(s.end)}>Harbor<HarborMark size={24} /></span>
        </div>
        {result === 'new' || result === 'running' ? (
          <div {...stylex.props(s.sea)} style={{display: 'grid', placeItems: 'center'}}><p {...stylex.props(s.quiet)}>{result === 'running' ? 'Sending…' : 'Nothing sent yet'}</p></div>
        ) : (
          <ol key={result} {...stylex.props(s.sea)}>
            {messages.map((m, i) => {
              const isUs = m.from === 'us';
              const ink = m.isBad ? 'var(--color-error)' : isUs ? 'var(--po-us)' : 'var(--color-accent)';
              return (
                <li key={i} {...stylex.props(s.msg)} style={{animationDelay: \`\${i * 70}ms\`, animationFillMode: 'backwards'}}>
                  <span {...stylex.props(s.msgText, m.isBad && s.msgBad)}>{m.text}</span>
                  <span {...stylex.props(s.msgNote, m.isBad && s.msgBad)}>{m.note ?? '\\u00a0'}</span>
                  <span aria-hidden {...stylex.props(s.arrowLine)} style={{backgroundColor: ink}} />
                  <svg viewBox="0 0 10 10" aria-hidden {...stylex.props(s.arrowHead, isUs ? s.headUs : s.headThem)}><path d={isUs ? 'M1 0 10 5 1 10Z' : 'M9 0 0 5 9 10Z'} fill={ink} /></svg>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {result === 'fail' && test.fix && (
        <div {...stylex.props(s.fix)}>
          <p {...stylex.props(s.fixText)}>{test.fix.why}</p>
          <code {...stylex.props(s.code)}><span {...stylex.props(s.codeOld)}>{test.fix.from}</span><span {...stylex.props(s.codeNew)}>{test.fix.to}</span></code>
          <div><Button label="I fixed it, run again" variant="primary" icon={<Icon icon={RotateCwIcon} size="sm" color="inherit" />} isDisabled={isBusy} onClick={onRerun} /></div>
        </div>
      )}
      {result === 'pass' && <div><Button label="Run again" variant="secondary" icon={<Icon icon={RotateCwIcon} size="sm" />} isDisabled={isBusy} onClick={onRerun} /></div>}
      {result === 'new' && <div><Button label="Run this test" variant="primary" icon={<Icon icon={PlayIcon} size="sm" color="inherit" />} isDisabled={isBusy} onClick={onRerun} /></div>}
    </div>
  );
}

function KeyRow({name, value, isSecret}: {name: string; value: string; isSecret: boolean}) {
  const toast = useToast();
  const [isShown, setIsShown] = useState(!isSecret);
  const masked = \`\${value.slice(0, 13)}••••••••\${value.slice(-3)}\`;
  return (
    <li {...stylex.props(s.key)}>
      <span {...stylex.props(s.keyName)}>{name}</span>
      <span {...stylex.props(s.keyValue)}>{isShown ? value : masked}</span>
      <span {...stylex.props(s.keyTools)}>
        {isSecret && <IconButton label={isShown ? \`Hide \${name}\` : \`Show \${name}\`} variant="ghost" icon={<Icon icon={isShown ? EyeOffIcon : EyeIcon} size="sm" />} onClick={() => setIsShown(!isShown)} />}
        <IconButton
          label={\`Copy \${name}\`}
          variant="ghost"
          icon={<Icon icon={CopyIcon} size="sm" />}
          onClick={() => {
            void navigator.clipboard?.writeText(value).catch(() => undefined);
            toast({body: \`\${name} copied\`});
          }}
        />
      </span>
    </li>
  );
}

function Facts({rows}: {rows: [string, ReactNode][]}) {
  return (
    <dl {...stylex.props(s.card, s.facts)}>
      {rows.map(([name, value]) => <div key={name} {...stylex.props(s.fact)}><dt {...stylex.props(s.factName)}>{name}</dt><dd {...stylex.props(s.factValue)}>{value}</dd></div>)}
    </dl>
  );
}

// ============= PAGE =============

export default function PartnerOnboardingPortal() {
  const toast = useToast();
  const hasSide = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 859px)');
  const [step, setStep] = useState<StepId>('tests');
  const [results, setResults] = useState<Record<string, Result>>(() => Object.fromEntries(TESTS.map(t => [t.id, t.start])));
  const [fixed, setFixed] = useState<string[]>([]);
  const [queue, setQueue] = useState<string[]>([]);
  const [testId, setTestId] = useState('signature');
  const [isRotated, setIsRotated] = useState(false);
  const [paint, setPaint] = useState<Paint>('dusk');
  const [headline, setHeadline] = useState('Returns that ship themselves');
  const [isKitSent, setIsKitSent] = useState(false);
  const [date, setDate] = useState('Jul 21');
  const [isLive, setIsLive] = useState(false);
  const fixedRef = useRef(fixed);
  fixedRef.current = fixed;

  // Tests run one at a time, in order.
  const running = queue[0];
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      const test = TESTS.find(t => t.id === running)!;
      const isOk = !test.bad || fixedRef.current.includes(test.id);
      setResults(r => ({...r, [running]: isOk ? 'pass' : 'fail'}));
      setQueue(q => q.slice(1));
    }, 380);
    return () => clearTimeout(timer);
  }, [running]);

  const run = (ids: string[]) => {
    setQueue(ids);
    setResults(r => ({...r, ...Object.fromEntries(ids.map(id => [id, 'running' as Result]))}));
  };
  const rerun = (id: string) => {
    if (results[id] === 'fail') setFixed([...fixed, id]);
    run([id]);
  };

  const passed = TESTS.filter(t => results[t.id] === 'pass').length;
  const failed = TESTS.filter(t => results[t.id] === 'fail').length;
  const isTested = passed === TESTS.length;
  const done: Record<StepId, boolean> = {company: true, terms: true, keys: true, tests: isTested, kit: isKitSent, live: isLive};
  const note: Record<StepId, string> = {
    company: 'Loop Parcel',
    terms: 'Signed June 12',
    keys: isRotated ? 'New keys today' : 'Made June 15',
    tests: \`\${passed} of \${TESTS.length} pass\`,
    kit: isKitSent ? 'Approved' : 'Not started',
    live: isLive ? \`From \${date}\` : isTested && isKitSent ? 'Ready' : 'After the rest',
  };
  const isReady = isTested && isKitSent;
  const left = STEPS.filter(x => !done[x.id]).length;
  const test = TESTS.find(t => t.id === testId)!;

  const saveBanner = () => {
    const svg = document.getElementById('po-kit');
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], {type: 'image/svg+xml'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'loop-parcel-on-harbor.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const screens: Record<StepId, ReactNode> = {
    company: (
      <>
        <div {...stylex.props(s.top)}><div {...stylex.props(s.topWords)}><h1 {...stylex.props(s.title)}>Your company</h1><p {...stylex.props(s.quiet)}>Shoppers see the first three on your listing.</p></div></div>
        <Facts rows={[['Name', 'Loop Parcel'], ['Says', 'Print-free returns for online shops'], ['Kind', 'Shipping and returns'], ['Based in', 'Reno, Nevada'], ['Your engineer', 'Noor Haddad'], ['Your Harbor partner lead', 'Theo Marsh']]} />
      </>
    ),
    terms: (
      <>
        <div {...stylex.props(s.top)}><div {...stylex.props(s.topWords)}><h1 {...stylex.props(s.title)}>You keep 85% of every sale</h1><p {...stylex.props(s.quiet)}>Signed by Noor Haddad and Theo Marsh on June 12, 2026.</p></div></div>
        <Facts rows={[['Harbor keeps', '15%, and nothing on the first $100,000'], ['Paid', 'On the 1st, for the month before'], ['Lasts', 'One year, then month to month'], ['Either side can leave', 'With 60 days of notice']]} />
      </>
    ),
    keys: (
      <>
        <div {...stylex.props(s.top)}>
          <div {...stylex.props(s.topWords)}><h1 {...stylex.props(s.title)}>Sandbox keys</h1><p {...stylex.props(s.quiet)}>These only work in the sandbox. No real parcels, no real money.</p></div>
          <Button label={isRotated ? 'Keys replaced' : 'Replace all keys'} variant="secondary" icon={<Icon icon={RotateCwIcon} size="sm" />} isDisabled={isRotated} onClick={() => { setIsRotated(true); toast({body: 'New keys are ready. The old ones stop in 24 hours.'}); }} />
        </div>
        <ul {...stylex.props(s.card, s.keyList)}>
          <KeyRow name="Address" value="https://sandbox.harbor.example/v1" isSecret={false} />
          {KEYS.map(k => <KeyRow key={k.id + String(isRotated)} name={k.name} value={isRotated ? ROTATED[k.id] : k.value} isSecret={k.isSecret} />)}
        </ul>
      </>
    ),
    tests: (
      <>
        <div {...stylex.props(s.top)}>
          <div {...stylex.props(s.topWords)} aria-live="polite">
            <h1 {...stylex.props(s.title)}>{isTested ? 'All 8 tests pass' : \`\${passed} of 8 tests pass\`}</h1>
            <p {...stylex.props(s.quiet)}>{isTested ? 'Next, the launch kit.' : failed > 0 ? 'One answer from your app is wrong. The rest look good.' : queue.length > 0 ? 'Running them in order.' : 'One test still has to run.'}</p>
          </div>
          {isTested ? <Button label="Open the launch kit" variant="primary" onClick={() => setStep('kit')} /> : <Button label="Run all" variant="secondary" icon={<Icon icon={PlayIcon} size="sm" />} isDisabled={queue.length > 0} onClick={() => run(TESTS.map(t => t.id))} />}
        </div>
        <div {...stylex.props(s.card, s.lab)}>
          <ul {...stylex.props(s.tests)}>
            {TESTS.map(t => (
              <li key={t.id}>
                <button type="button" aria-pressed={t.id === testId} onClick={() => { setTestId(t.id); if (isPhone) document.getElementById('po-wire')?.scrollIntoView({block: 'start', behavior: 'smooth'}); }} {...stylex.props(s.test, t.id === testId && s.testOn)}>
                  <Glyph kind={results[t.id]} />
                  {t.name}
                </button>
              </li>
            ))}
          </ul>
          <Wire test={test} result={results[test.id]} isBusy={queue.length > 0} onRerun={() => rerun(test.id)} />
        </div>
        <section {...stylex.props(s.sectionGap)}>
          <h2 {...stylex.props(s.h2)}>Sandbox keys</h2>
          <ul {...stylex.props(s.card, s.keyList)}>
            {KEYS.slice(1).map(k => <KeyRow key={k.id + String(isRotated)} name={k.name} value={isRotated ? ROTATED[k.id] : k.value} isSecret={k.isSecret} />)}
          </ul>
        </section>
      </>
    ),
    kit: (
      <>
        <div {...stylex.props(s.top)}>
          <div {...stylex.props(s.topWords)}><h1 {...stylex.props(s.title)}>Launch kit</h1><p {...stylex.props(s.quiet)}>{isKitSent ? 'Theo approved it. We post the banner on launch day.' : 'Make the banner that runs on both of our sites.'}</p></div>
          <div {...stylex.props(s.row)}>
            <Button label="Download" variant="secondary" icon={<Icon icon={DownloadIcon} size="sm" />} onClick={saveBanner} />
            <Button label={isKitSent ? 'Change it' : 'Approve banner'} variant={isKitSent ? 'secondary' : 'primary'} isDisabled={headline.trim().length === 0} onClick={() => setIsKitSent(!isKitSent)} />
          </div>
        </div>
        <Banner id="po-kit" paint={paint} headline={headline.trim() || 'Your headline'} />
        <div {...stylex.props(s.kitGrid)}>
          <div {...stylex.props(s.field)} style={{gap: 20}}>
            <TextInput label="Headline" value={headline} onChange={v => setHeadline(v.slice(0, 44))} isDisabled={isKitSent} width="100%" />
            <div {...stylex.props(s.field)}>
              <span {...stylex.props(s.label)}>Colors</span>
              <div {...stylex.props(s.swatches)}>
                {PAINTS.map(p => <button key={p} type="button" aria-label={PAINT[p].name} aria-pressed={p === paint} disabled={isKitSent} onClick={() => setPaint(p)} {...stylex.props(s.swatch, p === paint && s.swatchOn)} style={{background: \`linear-gradient(135deg, \${PAINT[p].from} 62%, \${PAINT[p].tape} 62%)\`}} />)}
              </div>
            </div>
          </div>
          <div {...stylex.props(s.field)}>
            <span {...stylex.props(s.label)}>Logos together</span>
            <div {...stylex.props(s.lockups)}>
              <div {...stylex.props(s.lockup, s.onLight)}><Lockup /></div>
              <div {...stylex.props(s.lockup, s.onDark)}><Lockup /></div>
            </div>
            <p {...stylex.props(s.small)}>Keep one mark of space around them.</p>
          </div>
        </div>
      </>
    ),
    live: (
      <>
        <div {...stylex.props(s.top)}>
          <div {...stylex.props(s.topWords)}>
            <h1 {...stylex.props(s.title)}>{isLive ? \`Live from \${date}\` : isReady ? 'You are ready' : 'Not yet'}</h1>
            <p {...stylex.props(s.quiet)}>{isLive ? 'Shops can install Loop Parcel from the Harbor store.' : isReady ? 'Pick a day. Your live keys work from that morning.' : [!isTested && \`\${TESTS.length - passed} \${TESTS.length - passed === 1 ? 'test' : 'tests'} to pass\`, !isKitSent && 'the banner to approve'].filter(Boolean).join(', and ').replace(/^./, c => c.toUpperCase())}</p>
          </div>
          {!isReady && <Button label={isTested ? 'Open the launch kit' : 'Back to the tests'} variant="primary" onClick={() => setStep(isTested ? 'kit' : 'tests')} />}
        </div>
        <div {...stylex.props(s.card)} style={{padding: 18, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between'}}>
          {isLive ? (
            <span {...stylex.props(s.label)}>Live keys work from the morning of {date}</span>
          ) : (
            <SegmentedControl label="Launch day" value={date} onChange={setDate} isDisabled={!isReady}>
              {DATES.map(d => <SegmentedControlItem key={d} value={d} label={d} />)}
            </SegmentedControl>
          )}
          <Button label={isLive ? 'Take it back' : \`Launch on \${date}\`} variant={isLive ? 'secondary' : 'primary'} isDisabled={!isReady} onClick={() => setIsLive(!isLive)} />
        </div>
        <section {...stylex.props(s.sectionGap)}>
          <h2 {...stylex.props(s.h2)}>Live keys</h2>
          {isLive ? (
            <ul {...stylex.props(s.card, s.keyList)}><KeyRow name="Secret key" value="hbr_live_sec_X8mPq2LrT5vK" isSecret /><KeyRow name="Event secret" value="hbr_live_evt_c4NyS7eWb0Gd" isSecret /></ul>
          ) : (
            <div {...stylex.props(s.hole)} style={{minHeight: 96}}><span style={{display: 'flex', alignItems: 'center', gap: 8}}><Icon icon={LockIcon} size="sm" color="secondary" />They appear when you launch</span></div>
          )}
        </section>
      </>
    ),
  };

  const listing = (
    <aside {...stylex.props(s.side, !hasSide && s.sideIn)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Your listing</h2>
        <p {...stylex.props(s.small)}>{left === 0 ? 'Complete' : \`\${left} \${left === 1 ? 'step' : 'steps'} to go\`}</p>
      </div>
      <article {...stylex.props(s.card, s.listing)}>
        {isKitSent ? <Banner id="po-listing" paint={paint} headline={headline} /> : <div {...stylex.props(s.hole, s.holeArt)}>Your banner goes here</div>}
        <div {...stylex.props(s.listingBody)}>
          <div {...stylex.props(s.listingTop)}>
            <LoopMark size={48} />
            <div><h3 {...stylex.props(s.appName)}>Loop Parcel</h3><p {...stylex.props(s.small)}>Shipping and returns</p></div>
          </div>
          <p {...stylex.props(s.quiet)}>Print-free returns for online shops. Buyers show a code, the store does the rest.</p>
          {isTested ? <div {...stylex.props(s.proof)}><Glyph kind="pass" />Tested by Harbor</div> : <div {...stylex.props(s.hole, s.holeRow)}>Tested by Harbor, after 8 of 8</div>}
          <Button label={isLive ? 'Install' : 'Install, coming soon'} variant="primary" width="100%" isDisabled={!isLive} onClick={() => toast({body: 'This is a preview of your listing.'})} />
          <p {...stylex.props(s.small)} style={{textAlign: 'center'}}>Free to install, $0.40 a label</p>
        </div>
      </article>
    </aside>
  );

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <HarborMark />
              <Heading level={2} xstyle={s.brand}>Harbor for Partners</Heading>
              <span {...stylex.props(s.gap)} />
              <Button label={isPhone ? 'Ask Theo' : 'Ask Theo, your partner lead'} variant="ghost" onClick={() => toast({body: 'Theo usually answers within an hour.'})} />
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={264} padding={0} label="Milestones">
              <Milestones {...{step, done, note, isReady}} onStep={setStep} isStrip={false} />
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              {isPhone && (
                <Milestones {...{step, done, note, isReady}} onStep={setStep} isStrip />
              )}
              {screens[step]}
            </div>
            {!hasSide && listing}
          </LayoutContent>
        }
        end={hasSide ? <LayoutPanel hasDivider width={332} padding={0} label="Your listing">{listing}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};