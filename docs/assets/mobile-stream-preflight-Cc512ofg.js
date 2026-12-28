var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Airlume: everything that has to be right before you go live.
 *
 * Frame: camera view, checks with the broken ones first, a dock with seven lamps
 *   and one button. Counting down and live, the camera takes the whole screen.
 * Responsive contract: the camera crops to its box, short or full height. From
 *   480px up the column stays 430px wide and centered.
 * Container policy: the camera is a dark media surface in both schemes; checks are
 *   flat rows on Astryx surface tokens.
 * Fixture policy: readings are fixed arrays stepped by a counter. Lamps, button,
 *   order and headline all derive from the same seven checks.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BatteryChargingIcon, BatteryLowIcon, BellIcon, CheckIcon, EyeIcon, MicIcon, MusicIcon, RadioIcon, ShieldIcon, TypeIcon, WifiIcon} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';

const THEME = {
  '--color-accent': 'light-dark(#C8172F, #FF7A85)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3D040C)',
  '--live': '#E2203A',
  '--lamp': 'light-dark(#12813F, #4ADE80)',
  '--lamp-off': 'light-dark(#D5DBE2, #44474D)',
  '--fault': 'light-dark(#FFE9D6, #46301C)',
  '--fault-ink': 'light-dark(#8A3D00, #FFB877)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

const UPLOAD = [42, 44, 41, 43, 46, 45, 40, 38, 42, 44, 47, 46, 43, 41, 44, 45, 42, 39, 41, 44, 46, 45, 43, 42, 44, 46, 45, 41, 43, 42];
const LEVELS = [52, 64, 58, 72, 80, 62, 48, 55, 70, 76, 66, 58, 44, 60, 74, 82, 68, 54, 62, 70];

const MODS = [
  {id: 'theo', name: 'Theo Park', note: 'Kept the last four streams calm', color: '#2C6E8F'},
  {id: 'inez', name: 'Inez Carrow', note: 'Online now', color: '#8C4A2F'},
  {id: 'wren', name: 'Wren Adeyemi', note: 'Online now, first time', color: '#5B4A9C'},
];
const CHAT = [
  {who: 'junebug', text: 'made it!!'},
  {who: 'patchbay', text: 'that filter sweep already'},
  {who: 'marco_v', text: 'what is the blue module?'},
  {who: 'theo', text: 'Mods are here. Be kind.'},
  {who: 'lowpass', text: 'late night crew'},
  {who: 'tapeloop', text: 'turn it up'},
];

type CheckId = 'title' | 'reach' | 'upload' | 'mic' | 'battery' | 'music' | 'mod';

// ---------------------------------------------------------------------------
// CAMERA
// ---------------------------------------------------------------------------

function Studio({level, isFull}: {level: number; isFull: boolean}) {
  return (
    <svg viewBox={isFull ? '0 0 390 520' : '0 122 390 296'} preserveAspectRatio="xMidYMax slice" aria-hidden {...stylex.props(styles.studio)}>
      <rect width="390" height="520" fill="#1A1424" />
      <path d="M0 0h390v404H0Z" fill="#2A1E3C" />
      <path d="M64 0h110v210H64Z" fill="#0E1B33" />
      <path d="M64 0h110v210H64ZM119 0v210M64 104h110" fill="none" stroke="#4A3A60" strokeWidth="7" />
      <g fill="#FFD778">
        <path d="M76 158h8v9h-8ZM92 172h8v9h-8ZM76 184h8v9h-8ZM134 146h8v9h-8ZM150 168h8v9h-8ZM134 182h8v9h-8Z" opacity="0.8" />
      </g>
      <circle cx="146" cy="44" r="13" fill="#F1ECDD" />
      <path d="M232 96h138" stroke="#5B4470" strokeWidth="8" strokeLinecap="round" />
      <path d="M244 92V52h16v40ZM264 92V44h11v48ZM279 92V56h18v36ZM301 92V48h10v44Z" fill="#D8593F" />
      <path d="M264 92V44h11v48ZM301 92V48h10v44Z" fill="#E9B44C" />
      <path d="M328 92c-2-14 4-26 14-30-2 12-4 22-8 30ZM336 92c4-16 14-24 26-24-4 12-14 20-22 24Z" fill="#3E8A5B" />
      <path d="M326 92h22l-3-14h-16Z" fill="#C9C2D6" />
      <path d="M228 146q34 16 70 0t72 0" stroke="#FF5D7A" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M228 146q34 16 70 0t72 0" stroke="#FF5D7A" strokeWidth="18" strokeLinecap="round" fill="none" opacity="0.2" />

      <path d="M108 420c0-92 26-136 88-136s88 44 88 136Z" fill="#E9B44C" />
      <path d="M168 300q28 26 56 0v-34h-56Z" fill="#A8683F" />
      <path d="M142 262c-14-74 12-116 54-116s70 42 54 116c-10 14-20 18-20 18l-68 0s-12-6-20-18Z" fill="#231612" />
      <ellipse cx="196" cy="222" rx="39" ry="47" fill="#B9774C" />
      <path d="M155 220c-4-42 16-60 41-60s46 18 41 60c-10-10-16-20-18-32-16 14-46 18-64 32Z" fill="#231612" />
      <path d="M150 214a46 50 0 0 1 92 0" fill="none" stroke="#F4F0E6" strokeWidth="9" />
      <rect x="140" y="206" width="19" height="35" rx="9" fill="#F4F0E6" />
      <rect x="233" y="206" width="19" height="35" rx="9" fill="#F4F0E6" />
      <path d="M176 226q6 5 12 0M204 226q6 5 12 0" stroke="#231612" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M183 247q13 10 26 0" stroke="#231612" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M116 400c10-40 22-58 38-66l26 66ZM276 400c-10-40-22-58-38-66l-26 66Z" fill="#D79C2E" />

      <path d="M24 404h342l16 116H8Z" fill="#30333F" />
      <path d="M24 404h342l3 22H21Z" fill="#454A5A" />
      <g>
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <g key={i} transform={\`translate(\${62 + i * 26} 448) rotate(\${-120 + ((level * (i + 3)) % 200)})\`}>
            <circle r="9" fill="#1A1C24" />
            <path d="M0-2v-6" stroke="#F4F0E6" strokeWidth="2.600" strokeLinecap="round" />
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <rect key={i} x={252 + i * 12} y="436" width="8" height="24" rx="2" fill={level / 10 > i ? (i > 6 ? '#FF5D7A' : '#4ADE80') : '#1A1C24'} />
        ))}
      </g>
      <path d="M34 474h322l6 46H28Z" fill="#F4F0E6" />
      <path d={Array.from({length: 14}, (_, i) => \`M\${55 + i * 23} 474v46\`).join('')} stroke="#30333F" strokeWidth="2.500" />
      <path d="M50 474h11v27H50ZM73 474h11v27H73ZM119 474h11v27h-11ZM142 474h11v27h-11ZM165 474h11v27h-11ZM211 474h11v27h-11ZM234 474h11v27h-11ZM280 474h11v27h-11ZM303 474h11v27h-11ZM326 474h11v27h-11Z" fill="#1A1C24" />
      <path d="M128 474c-10-20-6-48 8-66l26 12c-8 18-4 36 0 52Z" fill="#B9774C" />
      <path d="M264 474c10-20 6-48-8-66l-26 12c8 18 4 36 0 52Z" fill="#B9774C" />
    </svg>
  );
}

const pulse = stylex.keyframes({'0%, 100%': {opacity: 1}, '50%': {opacity: 0.35}});
const tick = stylex.keyframes({'0%': {transform: 'scale(1.35)', opacity: 0}, '20%': {transform: 'none', opacity: 1}, '100%': {transform: 'scale(0.94)', opacity: 1}});
const flash = stylex.keyframes({'0%, 60%': {backgroundColor: 'var(--fault)'}, '100%': {backgroundColor: 'transparent'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  camera: {position: 'relative', flexShrink: 0, height: '296px', overflow: 'hidden', backgroundColor: '#1A1424', color: '#FFFFFF'},
  cameraFull: {flexGrow: 1, height: '100%'},
  studio: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  top: {position: 'absolute', insetInline: 0, top: 0, display: 'flex', alignItems: 'center', gap: '10px', height: '60px', paddingInlineStart: '16px', paddingInlineEnd: '12px'},
  low: {top: 'auto', bottom: 0},
  tag: {display: 'inline-flex', alignItems: 'center', gap: '8px', height: '36px', paddingInline: '14px', borderRadius: '18px', backgroundColor: 'rgba(14,10,22,0.72)', fontSize: '15px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  tagLive: {backgroundColor: 'var(--live)'},
  dot: {width: '9px', height: '9px', borderRadius: '5px', backgroundColor: '#FFFFFF', animationName: {default: pulse, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '1400ms', animationIterationCount: 'infinite'},
  meter: {position: 'absolute', insetInlineEnd: '14px', bottom: '14px', display: 'flex', flexDirection: 'column-reverse', gap: '3px'},
  meterBar: {width: '18px', height: '5px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.28)', transitionProperty: 'background-color', transitionDuration: '120ms'},
  meterOn: {backgroundColor: '#4ADE80'},
  meterHot: {backgroundColor: '#FF5D7A'},
  summary: {paddingInline: '20px', paddingTop: '18px', paddingBottom: '8px'},
  check: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '72px', paddingInline: '20px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  called: {animationName: flash, animationDuration: '1600ms'},
  badge: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  badgeBad: {backgroundColor: 'var(--fault)', color: 'var(--fault-ink)'},
  ok: {color: 'var(--lamp)', flexShrink: 0, display: 'grid'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: '2px', height: '30px', width: '88px', flexShrink: 0},
  bar: {flexGrow: 1, borderRadius: '1px', backgroundColor: 'var(--lamp)', transitionProperty: 'height', transitionDuration: '200ms'},
  dock: {flexShrink: 0, paddingInline: '16px', paddingTop: '14px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  lamps: {display: 'flex', gap: '6px', marginBottom: '14px'},
  lamp: {flexGrow: 1, height: '8px', borderRadius: '4px', backgroundColor: 'var(--lamp-off)', transitionProperty: 'background-color', transitionDuration: '260ms'},
  lampOn: {backgroundColor: 'var(--lamp)'},
  shade: {position: 'absolute', inset: 0, backgroundColor: 'rgba(16,8,24,0.58)'},
  count: {position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', justifyItems: 'center', paddingBottom: '80px'},
  countNumber: {fontSize: '220px', lineHeight: '220px', fontWeight: 750, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums', animationName: {default: tick, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '1000ms', animationTimingFunction: 'ease-out'},
  countNote: {margin: 0, color: '#FFFFFF', fontSize: '19px', lineHeight: '26px', fontWeight: 600},
  foot: {position: 'absolute', insetInline: '16px', bottom: 'max(24px, env(safe-area-inset-bottom))'},
  wide: {display: 'grid', placeItems: 'center', width: '100%', height: '60px', borderRadius: '30px', fontSize: '18px', fontWeight: 650, textAlign: 'center', backgroundColor: '#FFFFFF', color: '#1A1424', outlineColor: '#FFFFFF'},
  chat: {display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px'},
  line: {alignSelf: 'flex-start', maxWidth: '86%', paddingInline: '14px', paddingBlock: '8px', borderRadius: '18px', backgroundColor: 'rgba(14,10,22,0.72)', fontSize: '16px', lineHeight: '22px', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '260ms'},
  who: {fontWeight: 700, marginInlineEnd: '8px'},
  person: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '72px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  initial: {display: 'grid', placeItems: 'center', width: '46px', height: '46px', flexShrink: 0, borderRadius: '23px', color: '#FFFFFF', fontSize: '19px', fontWeight: 700},
  confirm: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '122px', zIndex: 30, pointerEvents: 'none'},
});

/** A thumb-sized confirmation, in the same place as the button that asked. */
function Confirm({isOpen, title, note, action, stay, isDestructive, onAction, onClose}: {isOpen: boolean; title: string; note: string; action: string; stay: string; isDestructive?: boolean; onAction: () => void; onClose: () => void}) {
  return (
    <BottomSheet label={title} isOpen={isOpen} onOpenChange={onClose} height="hug" style={{maxWidth: 430}}>
      <div {...stylex.props(styles.sheet)}>
        <div>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>{title}</Heading>
          </div>
          <p {...stylex.props(styles.sub)}>{note}</p>
        </div>
        <div {...stylex.props(styles.confirm)}>
          <Button label={stay} variant="secondary" style={{height: 54, fontSize: 17}} onClick={onClose} />
          <Button label={action} variant={isDestructive === true ? 'destructive' : 'primary'} style={{height: 54, fontSize: 17}} onClick={onAction} />
        </div>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

interface Check {
  id: CheckId;
  icon: LucideIcon;
  title: string;
  note: string;
  isOk: boolean;
  aside?: ReactNode;
  fix?: {label: string; run: () => void};
}

function MeterStack({level}: {level: number}) {
  return (
    <span aria-hidden {...stylex.props(styles.meter)}>
      {Array.from({length: 12}, (_, i) => {
        const isOn = level / 8 > i;
        return <span key={i} {...stylex.props(styles.meterBar, isOn && (i > 9 ? styles.meterHot : styles.meterOn))} />;
      })}
    </span>
  );
}

export default function MobileStreamPreflightTemplate() {
  const [beat, setBeat] = useState(0);
  const [title, setTitle] = useState('Late night synth build');
  const [isPlugged, setPlugged] = useState(false);
  const [scan, setScan] = useState<'todo' | 'busy' | 'clear'>('todo');
  const [mod, setMod] = useState<string | null>(null);
  const [isPicking, setPicking] = useState(false);
  const [isNaming, setNaming] = useState(false);
  const [phase, setPhase] = useState<'check' | 'count' | 'live'>('check');
  const [seconds, setSeconds] = useState(0);
  const [isEnding, setEnding] = useState(false);
  const [called, setCalled] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setBeat(b => b + 1), 320);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (scan !== 'busy') return undefined;
    const timer = window.setTimeout(() => setScan('clear'), 1500);
    return () => window.clearTimeout(timer);
  }, [scan]);
  useEffect(() => {
    if (phase === 'check') return undefined;
    const timer = window.setTimeout(() => {
      if (phase === 'count' && seconds <= 1) {
        setPhase('live');
        setSeconds(0);
      } else setSeconds(phase === 'count' ? seconds - 1 : seconds + 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, seconds]);

  const level = LEVELS[beat % LEVELS.length];
  const upload = UPLOAD.map((_, i) => UPLOAD[(i + beat) % UPLOAD.length]);
  const chosen = MODS.find(m => m.id === mod);

  const checks: Check[] = [
    {
      id: 'battery',
      icon: isPlugged ? BatteryChargingIcon : BatteryLowIcon,
      title: isPlugged ? 'Charging' : 'Battery at 18%',
      note: isPlugged ? 'Enough for all night' : 'About 25 minutes left',
      isOk: isPlugged,
      fix: {label: 'Plugged in', run: () => setPlugged(true)},
    },
    {
      id: 'music',
      icon: MusicIcon,
      title: scan === 'clear' ? 'Music is cleared' : 'Music not checked',
      note: scan === 'clear' ? '3 tracks, all yours to play' : scan === 'busy' ? 'Listening to 3 tracks' : '3 tracks could mute you',
      isOk: scan === 'clear',
      fix: {label: scan === 'busy' ? 'Checking' : 'Check', run: () => setScan('busy')},
    },
    {
      id: 'mod',
      icon: ShieldIcon,
      title: chosen == null ? 'No moderator' : \`\${chosen.name} has the chat\`,
      note: chosen == null ? 'Nobody has the chat' : chosen.note,
      isOk: chosen != null,
      fix: {label: 'Choose', run: () => setPicking(true)},
    },
    {
      id: 'upload',
      icon: WifiIcon,
      title: 'Strong connection',
      note: \`\${(upload[29] / 10).toFixed(1)} Mbps, needs 2.5\`,
      isOk: true,
      aside: (
        <span aria-hidden {...stylex.props(styles.bars)}>
          {upload.slice(12).map((v, i) => (
            <span key={i} {...stylex.props(styles.bar)} style={{height: \`\${(v - 30) * 5.6}%\`}} />
          ))}
        </span>
      ),
    },
    {id: 'mic', icon: MicIcon, title: 'Sound is good', note: 'Peaks at −14 dB, no clipping', isOk: true},
    {id: 'title', icon: TypeIcon, title, note: 'Tap to rename', isOk: title.trim() !== ''},
    {id: 'reach', icon: BellIcon, title: '1,284 people will be told', note: '941 by phone, 343 by email', isOk: true},
  ];
  // Broken checks stay in place while you fix them, so nothing jumps under a thumb.
  const missing = checks.filter(c => !c.isOk);
  const ready = checks.length - missing.length;
  const isReady = missing.length === 0;

  const press = () => {
    if (isReady) {
      setPhase('count');
      setSeconds(5);
      setToast(null);
      return;
    }
    list.current?.scrollTo({top: 0, behavior: 'smooth'});
    setCalled(called + 1);
  };
  const clock = \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
  const chat = CHAT.slice(0, Math.floor(seconds / 2)).slice(-4);

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <section aria-label="Camera" {...stylex.props(styles.camera, phase !== 'check' && styles.cameraFull)}>
          <Studio level={level} isFull={phase !== 'check'} />
          {phase === 'count' ? (
            <>
              <div {...stylex.props(styles.shade)} />
              <div {...stylex.props(styles.count)} role="timer" aria-live="assertive">
                <span key={seconds} {...stylex.props(styles.countNumber)}>
                  {seconds}
                </span>
                <p {...stylex.props(styles.countNote)}>Telling 1,284 people</p>
              </div>
              <div {...stylex.props(styles.foot)}>
                <button type="button" {...stylex.props(styles.press, styles.wide)} onClick={() => setPhase('check')}>
                  Not yet
                </button>
              </div>
            </>
          ) : (
            <>
              <div {...stylex.props(styles.top, phase === 'check' && styles.low)}>
                <span {...stylex.props(styles.grow)}>
                  <span {...stylex.props(styles.tag, phase === 'live' && styles.tagLive)}>
                    {phase === 'live' ? <span {...stylex.props(styles.dot)} /> : null}
                    {phase === 'live' ? \`Live \${clock}\` : 'Only you can see this'}
                  </span>
                </span>
                {phase === 'live' ? (
                  <span {...stylex.props(styles.tag)}>
                    <Icon icon={EyeIcon} size="sm" color="inherit" />
                    {Math.min(1284, 12 + seconds * 17)}
                  </span>
                ) : null}
              </div>
              {phase === 'check' ? <MeterStack level={level} /> : null}
              {phase === 'live' ? (
                <div {...stylex.props(styles.foot)}>
                  <div aria-label="Chat" {...stylex.props(styles.chat)}>
                    {chat.map(c => (
                      <span key={c.who} {...stylex.props(styles.line)}>
                        <span {...stylex.props(styles.who)}>{c.who}</span>
                        {c.text}
                      </span>
                    ))}
                  </div>
                  <button type="button" {...stylex.props(styles.press, styles.wide)} onClick={() => setEnding(true)}>
                    End stream
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>

        {phase === 'check' ? (
          <>
            <div ref={list} {...stylex.props(styles.scroll)}>
              <div {...stylex.props(styles.summary)} aria-live="polite">
                <Heading level={1}>{isReady ? 'Ready when you are' : \`\${missing.length} \${missing.length === 1 ? 'thing' : 'things'} to fix first\`}</Heading>
              </div>
              {checks.map(c => {
                const row = (
                  <>
                    <span {...stylex.props(styles.badge, !c.isOk && styles.badgeBad)}>
                      <Icon icon={c.icon} size="md" color="inherit" />
                    </span>
                    <span {...stylex.props(styles.grow)}>
                      <p {...stylex.props(styles.title)}>{c.title}</p>
                      <p {...stylex.props(styles.sub)}>{c.note}</p>
                    </span>
                    {c.aside}
                    {c.isOk ? (
                      <span {...stylex.props(styles.ok)}>
                        <Icon icon={CheckIcon} size="md" color="inherit" />
                      </span>
                    ) : null}
                  </>
                );
                if (c.id === 'title') {
                  return (
                    <button key={c.id} type="button" {...stylex.props(styles.press, styles.check)} style={{width: '100%'}} onClick={() => setNaming(true)}>
                      {row}
                    </button>
                  );
                }
                return (
                  <div key={\`\${c.id}-\${c.isOk ? 0 : called}\`} {...stylex.props(styles.check, !c.isOk && called > 0 && styles.called)}>
                    {row}
                    {!c.isOk && c.fix != null ? (
                      <Button label={c.fix.label} variant="secondary" isLoading={c.id === 'music' && scan === 'busy'} style={{height: 44, paddingInline: 18, flexShrink: 0}} onClick={c.fix.run} />
                    ) : null}
                  </div>
                );
              })}
            </div>
        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
            <footer {...stylex.props(styles.dock)}>
              <div role="img" aria-label={\`\${ready} of \${checks.length} checks pass\`} {...stylex.props(styles.lamps)}>
                {checks.map((c, i) => (
                  <span key={c.id} {...stylex.props(styles.lamp, i < ready && styles.lampOn)} />
                ))}
              </div>
              <Button
                label={isReady ? 'Go live' : \`\${ready} of \${checks.length} ready\`}
                variant={isReady ? 'primary' : 'secondary'}
                width="100%"
                icon={isReady ? <Icon icon={RadioIcon} size="md" color="inherit" /> : undefined}
                style={{height: 60, fontSize: 18}}
                onClick={press}
              />
            </footer>
          </>
        ) : null}

        <BottomSheet label="Moderator" isOpen={isPicking} onOpenChange={setPicking} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>Who has the chat?</Heading>
          </div>
          {MODS.map(m => (
            <button
              key={m.id}
              type="button"
              {...stylex.props(styles.press, styles.person)}
              onClick={() => {
                setMod(m.id);
                setPicking(false);
                setToast({text: \`\${m.name} is your moderator\`, undo: () => setMod(null)});
              }}>
              <span {...stylex.props(styles.initial)} style={{backgroundColor: m.color}}>
                {m.name[0]}
              </span>
              <span {...stylex.props(styles.grow)}>
                <p {...stylex.props(styles.title)}>{m.name}</p>
                <p {...stylex.props(styles.sub)}>{m.note}</p>
              </span>
              {m.id === mod ? <Icon icon={CheckIcon} size="md" /> : null}
            </button>
          ))}
        </BottomSheet>

        <BottomSheet label="Stream title" isOpen={isNaming} onOpenChange={setNaming} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <TextInput label="Stream title" value={title} onChange={setTitle} size="lg" controlStyle={{height: 48, fontSize: 17}} />
            <Button label="Done" variant="primary" width="100%" isDisabled={title.trim() === ''} style={{height: 52, fontSize: 17}} onClick={() => setNaming(false)} />
          </div>
        </BottomSheet>

        <Confirm
          isOpen={isEnding}
          onClose={() => setEnding(false)}
          title="End the stream?"
          note="Everyone watching will be sent out. The recording is saved."
          stay="Keep going"
          action="End stream"
          isDestructive
          onAction={() => {
            setEnding(false);
            setPhase('check');
            setToast({text: \`Stream saved, \${clock} long\`});
          }}
        />
      </main>
    </div>
  );
}
`;export{e as default};