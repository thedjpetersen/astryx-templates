var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fillin — Shift Claim Board. The day is the board: every shift sits at its real hours.
 *
 * Frame: weekend total · three day tabs · one full day from 6 AM to midnight.
 * Responsive contract: the whole day fits a tall phone without scrolling and scrolls on a
 *   short one; from 480px a centered 430px column.
 * Container policy: blocks are the content. Details and claiming live in one sheet.
 * Fixture policy: fixed shifts for July 3 to 5; pay and clashes are derived, never stored.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, FootprintsIcon, ShirtIcon, TimerIcon} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--food': 'light-dark(#FFD9A0, #6B4714)',
  '--food-ink': 'light-dark(#4A2C00, #FFE2B5)',
  '--food-deep': 'light-dark(#9A5B00, #FFB64D)',
  '--stock': 'light-dark(#C6DCFF, #223F73)',
  '--stock-ink': 'light-dark(#0C2C63, #D6E5FF)',
  '--stock-deep': 'light-dark(#1F57B8, #86B2FF)',
  '--show': 'light-dark(#F9CDE3, #6A2850)',
  '--show-ink': 'light-dark(#5C103C, #FFD9EC)',
  '--show-deep': 'light-dark(#A92A70, #FF93C6)',
  '--care': 'light-dark(#C9EBC4, #28542B)',
  '--care-ink': 'light-dark(#143F18, #D3F5CF)',
  '--care-deep': 'light-dark(#2A7A33, #86D98B)',
  '--on-deep': 'light-dark(#FFFFFF, #14161C)',
  '--hatch': 'light-dark(rgba(20,24,35,0.10), rgba(255,255,255,0.10))',
  '--color-accent': 'light-dark(#1C2333, #F2EFE6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #191713)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Kind = 'food' | 'stock' | 'show' | 'care';
type DayId = 'fri' | 'sat' | 'sun';

interface Shift {
  id: string;
  day: DayId;
  role: string;
  place: string;
  kind: Kind;
  from: number;
  to: number;
  rate: number;
  walk: string;
  wear: string;
  /** Minutes before it goes to the next person. */
  rush?: number;
}

const DAYS: {id: DayId; name: string; date: string}[] = [
  {id: 'fri', name: 'Friday', date: 'July 3'},
  {id: 'sat', name: 'Saturday', date: 'July 4'},
  {id: 'sun', name: 'Sunday', date: 'July 5'},
];

const SHIFTS: Shift[] = [
  {id: 'f1', day: 'fri', role: 'Barista', place: 'Finch Coffee', kind: 'food', from: 6, to: 11, rate: 18.5, walk: '12 minutes by bike', wear: 'Dark shirt, apron there'},
  {id: 'f2', day: 'fri', role: 'Order packer', place: 'Northdock', kind: 'stock', from: 8, to: 14, rate: 20, walk: '20 minutes by bus', wear: 'Closed shoes, vest there'},
  {id: 'f3', day: 'fri', role: 'Dog walker', place: 'Alder Park', kind: 'care', from: 11.5, to: 13.5, rate: 22, walk: '6 minutes on foot', wear: 'Whatever you like'},
  {id: 'f4', day: 'fri', role: 'Banquet server', place: 'Harbor Hotel', kind: 'food', from: 17, to: 22, rate: 19.5, walk: '15 minutes by tram', wear: 'White shirt, black trousers'},
  {id: 'f5', day: 'fri', role: 'Barback', place: 'The Lantern', kind: 'show', from: 20, to: 24, rate: 22, walk: '9 minutes on foot', wear: 'All black'},
  {id: 's1', day: 'sat', role: 'Market stall', place: 'Pier Market', kind: 'stock', from: 7, to: 13, rate: 21, walk: '10 minutes by bike', wear: 'Sun hat, water bottle'},
  {id: 's2', day: 'sat', role: 'Usher', place: 'Orpheum', kind: 'show', from: 14, to: 19, rate: 22.5, walk: '14 minutes by tram', wear: 'All black, torch there', rush: 12},
  {id: 's3', day: 'sat', role: 'Line cook', place: 'Pico Verde', kind: 'food', from: 16, to: 22, rate: 21, walk: '8 minutes on foot', wear: 'Closed shoes, apron there'},
  {id: 's4', day: 'sat', role: 'Coat check', place: 'Glass Loft', kind: 'show', from: 18, to: 23, rate: 19, walk: '11 minutes by bike', wear: 'Smart, dark colors'},
  {id: 'u1', day: 'sun', role: 'Brunch runner', place: 'Orla Bakery', kind: 'food', from: 9, to: 13, rate: 18, walk: '7 minutes on foot', wear: 'Dark shirt'},
  {id: 'u2', day: 'sun', role: 'Restocker', place: 'Corner Grocer', kind: 'stock', from: 12, to: 17, rate: 19, walk: '5 minutes on foot', wear: 'Closed shoes'},
  {id: 'u3', day: 'sun', role: 'Cat sitter', place: 'Tanner Row', kind: 'care', from: 14, to: 16.5, rate: 24, walk: '10 minutes on foot', wear: 'Not your good jumper'},
  {id: 'u4', day: 'sun', role: 'Stage crew', place: 'Bandstand', kind: 'show', from: 18, to: 22, rate: 24, walk: '13 minutes by bike', wear: 'Closed shoes, gloves there'},
];
const MINE = ['f4', 's1', 'u1'];

const payOf = (shift: Shift) => (shift.to - shift.from) * shift.rate;
const money = (n: number) => (Number.isInteger(n) ? \`$\${n}\` : \`$\${n.toFixed(2)}\`);
function hour(h: number): string {
  const whole = Math.floor(h);
  const minutes = h === whole ? '' : ':30';
  return \`\${((whole + 11) % 12) + 1}\${minutes} \${whole % 24 < 12 ? 'AM' : 'PM'}\`;
}
const isClash = (a: Shift, b: Shift) => a.id !== b.id && a.day === b.day && a.from < b.to && b.from < a.to;

interface Placed {
  shift: Shift;
  lane: number;
  lanes: number;
}

/** Side-by-side lanes for shifts that share hours, like any day calendar. */
function layOut(shifts: Shift[]): Placed[] {
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let groupEnd = 0;
  const close = () => {
    const lanes = Math.max(0, ...group.map(p => p.lane)) + 1;
    group.forEach(p => placed.push({...p, lanes}));
    group = [];
  };
  for (const shift of [...shifts].sort((a, b) => a.from - b.from)) {
    if (group.length > 0 && shift.from >= groupEnd) close();
    let lane = 0;
    while (group.some(p => p.lane === lane && p.shift.to > shift.from)) lane += 1;
    group.push({shift, lane, lanes: 1});
    groupEnd = Math.max(group.length === 1 ? 0 : groupEnd, shift.to);
  }
  close();
  return placed;
}

const DAY_START = 6;
const DAY_END = 24;
const HOUR = 36;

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

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  sum: {margin: 0, fontSize: '40px', lineHeight: '46px', fontWeight: 700, letterSpacing: '-0.04em', fontFamily: 'var(--font-family-heading)', fontVariantNumeric: 'tabular-nums'},
  booked: {fontSize: '20px', fontWeight: 600, letterSpacing: '-0.01em'},
  top: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexShrink: 0, paddingInline: '20px', paddingTop: '14px', paddingBottom: '12px'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', flexShrink: 0, paddingInline: '16px', paddingBottom: '12px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '60px', paddingInline: '14px', borderRadius: '20px', backgroundColor: 'var(--color-background-muted)', transitionProperty: 'background-color, color', transitionDuration: '160ms'},
  tabOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  tabDay: {fontSize: '16px', lineHeight: '21px', fontWeight: 650},
  tabPay: {fontSize: '14px', lineHeight: '19px', fontVariantNumeric: 'tabular-nums'},
  board: {position: 'relative', marginTop: '14px', marginBottom: '20px', marginInlineStart: '58px', marginInlineEnd: '12px'},
  rule: {position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, height: '1px', backgroundColor: 'var(--color-border)'},
  hour: {position: 'absolute', insetInlineStart: '-48px', width: '42px', transform: 'translateY(-50%)', fontSize: '13px', lineHeight: '16px', textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  shift: {position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingInline: '11px', paddingBlock: '8px', borderRadius: '16px', overflow: 'hidden', transitionProperty: 'background-color, color, transform', transitionDuration: '220ms', transform: {default: 'none', ':active': 'scale(0.985)'}},
  pay: {fontSize: '22px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
  role: {fontSize: '15px', lineHeight: '19px', fontWeight: 600},
  place: {fontSize: '14px', lineHeight: '19px'},
  food: {backgroundColor: 'var(--food)', color: 'var(--food-ink)'},
  stock: {backgroundColor: 'var(--stock)', color: 'var(--stock-ink)'},
  show: {backgroundColor: 'var(--show)', color: 'var(--show-ink)'},
  care: {backgroundColor: 'var(--care)', color: 'var(--care-ink)'},
  foodMine: {backgroundColor: 'var(--food-deep)', color: 'var(--on-deep)'},
  stockMine: {backgroundColor: 'var(--stock-deep)', color: 'var(--on-deep)'},
  showMine: {backgroundColor: 'var(--show-deep)', color: 'var(--on-deep)'},
  careMine: {backgroundColor: 'var(--care-deep)', color: 'var(--on-deep)'},
  clash: {backgroundColor: 'var(--color-background-muted)', backgroundImage: 'repeating-linear-gradient(135deg, var(--hatch) 0 5px, transparent 5px 12px)', color: 'var(--color-text-secondary)'},
  tick: {position: 'absolute', bottom: '10px', insetInlineEnd: '10px'},
  rush: {display: 'flex', alignItems: 'center', gap: '5px', marginTop: 'auto', fontSize: '14px', lineHeight: '19px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  sheetPay: {fontSize: '44px', lineHeight: '48px', fontWeight: 700, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  between: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px'},
  facts: {display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '17px', lineHeight: '24px'},
  fact: {display: 'flex', alignItems: 'center', gap: '12px'},
  hold: {position: 'relative', height: '60px', borderRadius: '30px', overflow: 'hidden', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', textAlign: 'center', fontSize: '18px', fontWeight: 650, userSelect: 'none', touchAction: 'none'},
  holdFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--care-deep)', transformOrigin: 'left', transform: 'scaleX(0)', transitionProperty: 'transform', transitionDuration: '200ms', transitionTimingFunction: 'linear'},
  holdFull: {transform: 'scaleX(1)', transitionDuration: '700ms'},
  holdText: {position: 'relative'},
  blocked: {margin: 0, paddingInline: '18px', paddingBlock: '16px', borderRadius: '20px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', lineHeight: '24px'},
});

const OPEN = {food: styles.food, stock: styles.stock, show: styles.show, care: styles.care};
const HELD = {food: styles.foodMine, stock: styles.stockMine, show: styles.showMine, care: styles.careMine};

// ---------------------------------------------------------------------------
// HOLD TO CLAIM — a held press fills the button; a keyboard press claims at once.
// ---------------------------------------------------------------------------

function HoldButton({label, onDone}: {label: string; onDone: () => void}) {
  const [isHeld, setHeld] = useState(false);
  const timer = useRef(0);
  const release = () => {
    window.clearTimeout(timer.current);
    setHeld(false);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      {...stylex.props(styles.press, styles.hold)}
      onPointerDown={() => {
        setHeld(true);
        timer.current = window.setTimeout(onDone, 700);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={event => event.preventDefault()}
      onClick={event => event.detail === 0 && onDone()}>
      <span {...stylex.props(styles.holdFill, isHeld && styles.holdFull)} />
      <span {...stylex.props(styles.holdText)}>{isHeld ? 'Keep holding' : label}</span>
    </button>
  );
}

function Fact({icon, text}: {icon: LucideIcon; text: string}) {
  return (
    <div {...stylex.props(styles.fact)}>
      <Icon icon={icon} size="md" />
      {text}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileShiftClaimBoardTemplate() {
  const [mine, setMine] = useState<string[]>(MINE);
  const [day, setDay] = useState<DayId>('sat');
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const held = SHIFTS.filter(s => mine.includes(s.id));
  const earned = (id?: DayId) => held.filter(s => id === undefined || s.day === id).reduce((sum, s) => sum + payOf(s), 0);
  const clashWith = (shift: Shift) => (mine.includes(shift.id) ? undefined : held.find(h => isClash(h, shift)));
  const openCount = SHIFTS.filter(s => s.day === day && !mine.includes(s.id) && !clashWith(s)).length;
  const open = SHIFTS.find(s => s.id === openId);
  const openClash = open ? clashWith(open) : undefined;

  const claim = (shift: Shift) => {
    const before = mine;
    setMine([...mine, shift.id]);
    setOpenId(null);
    setToast({text: \`\${shift.role} is yours, plus \${money(payOf(shift))}\`, undo: () => setMine(before)});
  };
  const drop = (shift: Shift) => {
    const before = mine;
    setMine(mine.filter(id => id !== shift.id));
    setOpenId(null);
    setToast({text: \`\${shift.role} given up\`, undo: () => setMine(before)});
  };
  const onTabKey = (event: KeyboardEvent) => {
    const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (step === undefined) return;
    const index = (DAYS.findIndex(d => d.id === day) + step + DAYS.length) % DAYS.length;
    setDay(DAYS[index].id);
    event.currentTarget.querySelectorAll('button')[index]?.focus();
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.top)}>
          <h1 {...stylex.props(styles.sum)}>
            \${earned().toFixed(2)} <span {...stylex.props(styles.booked)}>booked</span>
          </h1>
          <span {...stylex.props(styles.sub)}>
            {openCount === 0 ? 'None open' : \`\${openCount} open\`}
          </span>
        </header>
        <div role="tablist" aria-label="Day" {...stylex.props(styles.tabs)} onKeyDown={onTabKey}>
          {DAYS.map(d => (
            <button key={d.id} type="button" role="tab" aria-selected={d.id === day} tabIndex={d.id === day ? 0 : -1} {...stylex.props(styles.press, styles.tab, d.id === day && styles.tabOn)} onClick={() => setDay(d.id)}>
              <span {...stylex.props(styles.tabDay)}>{d.name}</span>
              <span {...stylex.props(styles.tabPay)}>{money(earned(d.id))}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-label={DAYS.find(d => d.id === day)?.date} {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.board)} style={{height: (DAY_END - DAY_START) * HOUR}}>
            {Array.from({length: (DAY_END - DAY_START) / 2 + 1}, (_, i) => DAY_START + i * 2).map(h => (
              <div key={h} aria-hidden {...stylex.props(styles.rule)} style={{top: (h - DAY_START) * HOUR}}>
                <span {...stylex.props(styles.hour)}>{h === 12 ? 'Noon' : hour(h)}</span>
              </div>
            ))}
            {layOut(SHIFTS.filter(s => s.day === day)).map(({shift, lane, lanes}) => {
              const isMine = mine.includes(shift.id);
              const clash = clashWith(shift);
              const isShort = shift.to - shift.from < 2.5;
              return (
                <button
                  key={shift.id}
                  type="button"
                  aria-label={\`\${shift.role} at \${shift.place}, \${hour(shift.from)} to \${hour(shift.to)}, \${money(payOf(shift))}\${isMine ? ', yours' : clash ? \`, clashes with \${clash.role}\` : ''}\`}
                  {...stylex.props(styles.press, styles.shift, isMine ? HELD[shift.kind] : OPEN[shift.kind], clash !== undefined && styles.clash)}
                  style={{top: (shift.from - DAY_START) * HOUR + 2, height: (shift.to - shift.from) * HOUR - 4, insetInlineStart: \`calc(\${(lane / lanes) * 100}% + 2px)\`, width: \`calc(\${100 / lanes}% - 4px)\`}}
                  onClick={() => setOpenId(shift.id)}>
                  <span {...stylex.props(styles.pay)}>{money(payOf(shift))}</span>
                  <span {...stylex.props(styles.role)}>{shift.role}</span>
                  {isShort ? null : <span {...stylex.props(styles.place)}>{clash ? 'Clashes with yours' : shift.place}</span>}
                  {isMine ? (
                    <span {...stylex.props(styles.tick)}>
                      <Icon icon={CheckIcon} size="md" />
                    </span>
                  ) : null}
                  {shift.rush && !isMine && !clash ? (
                    <span {...stylex.props(styles.rush)}>
                      <Icon icon={TimerIcon} size="sm" />
                      {shift.rush} min
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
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

        <BottomSheet label={open?.role ?? 'Shift'} isOpen={open !== undefined} onOpenChange={() => setOpenId(null)} height="hug" style={{maxWidth: 430}}>
          {open ? (
            <div {...stylex.props(styles.sheet)}>
              <div>
                <Heading level={2}>{open.role}</Heading>
                <p {...stylex.props(styles.sub)} style={{fontSize: 17, lineHeight: '24px'}}>
                  {open.place}, {hour(open.from)} to {hour(open.to)}
                </p>
              </div>
              <div {...stylex.props(styles.between)}>
                <span {...stylex.props(styles.sheetPay)}>{money(payOf(open))}</span>
                <span {...stylex.props(styles.sub)} style={{paddingBottom: 6}}>
                  {money(open.rate)} an hour
                </span>
              </div>
              <div {...stylex.props(styles.facts)}>
                <Fact icon={FootprintsIcon} text={open.walk} />
                <Fact icon={ShirtIcon} text={open.wear} />
                {open.rush && !mine.includes(open.id) ? <Fact icon={TimerIcon} text={\`Yours for the next \${open.rush} minutes\`} /> : null}
              </div>
              {mine.includes(open.id) ? (
                <Button label="Give up this shift" variant="secondary" style={{height: 52, fontSize: 17}} onClick={() => drop(open)} />
              ) : openClash ? (
                <p {...stylex.props(styles.blocked)}>
                  You’re at {openClash.place} until {hour(openClash.to)}. Give that one up first to take this.
                </p>
              ) : (
                <HoldButton label="Hold to claim" onDone={() => claim(open)} />
              )}
            </div>
          ) : null}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};