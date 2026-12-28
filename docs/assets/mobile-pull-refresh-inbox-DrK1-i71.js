var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Parcelo: every delivery in one list, refreshed by pulling open a box.
 *
 * Frame: one phone column. How many arrive today | the parcels, soonest first |
 * the ones that already came.
 *
 * Pulling the list down lowers a cardboard box whose flaps open as you go.
 * Past the point where they stand upright, letting go checks the carriers. The
 * first check brings news: a truck gets closer, one parcel lands and a new one
 * turns up. After that there is nothing new, and it says so. The button in the
 * header does the same thing without the pull.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page.
 *
 * Container policy: rows on the page surface; the next arrival gets the room.
 *
 * Fixture policy: fixed parcels, one fixed round of news.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon, RefreshCwIcon} from 'lucide-react';

// ============= PARCELS =============

type Pack = 'box' | 'tube' | 'mailer' | 'crate' | 'bag';
type Stage = 'coming' | 'today' | 'stuck' | 'here';

interface Parcel {
  id: string;
  name: string;
  from: string;
  pack: Pack;
  color: string;
  stage: Stage;
  /** One plain line about where it is. */
  status: string;
  /** Stops before yours, for the one out for delivery. */
  stops?: number;
  /** What to do about it, when something is needed from you. */
  ask?: string;
  steps: [string, string][];
  fresh?: boolean;
}

const PARCELS: Parcel[] = [
  {id: 'grinder', name: 'Coffee grinder', from: 'Pourly', pack: 'box', color: '#C98B4B', stage: 'today', status: '14 stops away', stops: 14, steps: [['Out for delivery', 'Today, 8:12 AM'], ['Left the Oakland hub', 'Today, 5:40 AM'], ['Shipped from Reno', 'Tuesday']]},
  {id: 'print', name: 'Map of the Sierra', from: 'North Press', pack: 'tube', color: '#5E87A8', stage: 'today', status: 'Arrives by 6 PM', steps: [['Out for delivery', 'Today, 9:05 AM'], ['Arrived in Oakland', 'Yesterday'], ['Shipped from Portland', 'Monday']]},
  {id: 'boots', name: 'Trail boots', from: 'Outpost', pack: 'box', color: '#6F8F63', stage: 'stuck', status: 'Needs an apartment number', ask: 'Add apartment 4B', steps: [['On hold, address incomplete', 'Today, 7:30 AM'], ['Arrived in Oakland', 'Yesterday'], ['Shipped from Denver', 'Sunday']]},
  {id: 'seeds', name: 'Tomato seeds', from: 'Dry Creek Farm', pack: 'mailer', color: '#D9674E', stage: 'coming', status: 'Thursday', steps: [['In Sacramento', 'Today, 6:20 AM'], ['Shipped from Davis', 'Yesterday']]},
  {id: 'chair', name: 'Desk chair', from: 'Homeroom', pack: 'crate', color: '#B9803F', stage: 'coming', status: 'Friday, someone must be home', steps: [['Loaded in Salt Lake City', 'Yesterday'], ['Shipped from Boise', 'Monday']]},
  {id: 'jacket', name: 'Rain jacket', from: 'Outpost', pack: 'bag', color: '#7C6BB0', stage: 'coming', status: 'Monday', steps: [['Label created', 'Yesterday']]},
  {id: 'filters', name: 'Paper filters', from: 'Pourly', pack: 'mailer', color: '#8D969E', stage: 'here', status: 'Mailbox, yesterday', steps: [['In your mailbox', 'Yesterday, 2:14 PM'], ['Out for delivery', 'Yesterday, 9:00 AM']]},
  {id: 'lamp', name: 'Bedside lamp', from: 'Homeroom', pack: 'box', color: '#D9A93F', stage: 'here', status: 'Front desk, Monday', steps: [['Signed for by Dana at the front desk', 'Monday, 11:48 AM']]},
];

/** What the first refresh finds. */
function news(now: Parcel[]): Parcel[] {
  const updated = now.map((p): Parcel => {
    if (p.id === 'grinder') return {...p, stops: 5, status: '5 stops away', fresh: true, steps: [['5 stops away', 'Just now'], ...p.steps]};
    if (p.id === 'print') return {...p, stage: 'here', status: 'Front desk, just now', fresh: true, steps: [['Signed for by Dana at the front desk', 'Just now'], ...p.steps]};
    return p;
  });
  return [...updated, {id: 'book', name: 'A used cookbook', from: 'Second Shelf', pack: 'mailer', color: '#3F8E8A', stage: 'coming', status: 'Wednesday', fresh: true, steps: [['Shipped from Eugene', 'Just now']]}];
}

const ORDER: Record<Stage, number> = {today: 0, stuck: 1, coming: 2, here: 3};
/** Pull this far and letting go refreshes. */
const OPEN_AT = 96;
const HOLD = 104;

const TOKENS = {
  '--teal': 'light-dark(#0A6B70, #6FD3D6)',
  '--fill': 'light-dark(#0A6B70, #4FBDC1)',
  '--on-fill': 'light-dark(#FFFFFF, #032224)',
  '--floor': 'light-dark(#CDE7E6, #173537)',
  '--road': 'light-dark(#B9CBCB, #46585A)',
  '--tray': 'light-dark(#EDF2F2, #2E3538)',
  '--alert': 'light-dark(#A33E08, #FFAE7C)',
} as CSSProperties;

type Phase = 'rest' | 'pulling' | 'checking';

// ============= SCREEN =============

export default function MobilePullRefreshInboxTemplate() {
  const [parcels, setParcels] = useState(PARCELS);
  const [checked, setChecked] = useState(0);
  const [phase, setPhase] = useState<Phase>('rest');
  const [pull, setPull] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const scroller = useRef<HTMLDivElement>(null);
  const distance = useRef(0);
  const busy = useRef(false);

  const check = () => {
    if (busy.current) return;
    busy.current = true;
    setPhase('checking');
    setPull(HOLD);
    scroller.current?.scrollTo({top: 0});
  };

  useEffect(() => {
    if (phase !== 'checking') return;
    const t = window.setTimeout(() => {
      setParcels(now => (checked === 0 ? news(now) : now.map(p => ({...p, fresh: false}))));
      setToast({text: checked === 0 ? 'Three updates' : 'Nothing new since last time'});
      setChecked(n => n + 1);
      setPhase('rest');
      setPull(0);
      busy.current = false;
    }, 1400);
    return () => window.clearTimeout(t);
  }, [phase, checked, setToast]);

  // Touch and mouse share one path. The list only gives way when it is already at the top.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let from: number | null = null;
    const start = (y: number) => { from = el.scrollTop <= 0 && !busy.current ? y : null; };
    const drag = (y: number, e: Event) => {
      if (from === null) return;
      const d = y - from;
      if (d < 8 && distance.current === 0) return;
      if (e.cancelable) e.preventDefault();
      distance.current = Math.max(0, 150 * (1 - Math.exp(-Math.max(0, d - 8) / 170)));
      setPhase('pulling');
      setPull(distance.current);
    };
    const end = () => {
      from = null;
      if (distance.current === 0) return;
      const far = distance.current >= OPEN_AT;
      distance.current = 0;
      // The tap that would follow a pull is not a tap.
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      el.addEventListener('click', swallow, true);
      window.setTimeout(() => el.removeEventListener('click', swallow, true), 60);
      if (far) {
        busy.current = true;
        setPhase('checking');
        setPull(HOLD);
      } else {
        setPhase('rest');
        setPull(0);
      }
    };
    const ts = (e: TouchEvent) => start(e.touches[0].clientY);
    const tm = (e: TouchEvent) => drag(e.touches[0].clientY, e);
    const md = (e: MouseEvent) => start(e.clientY);
    const mm = (e: MouseEvent) => { if (e.buttons === 1) drag(e.clientY, e); };
    el.addEventListener('touchstart', ts, {passive: true});
    el.addEventListener('touchmove', tm, {passive: false});
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('mousedown', md);
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', end);
    return () => {
      el.removeEventListener('touchstart', ts);
      el.removeEventListener('touchmove', tm);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('mousedown', md);
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', end);
    };
  }, []);

  const sorted = [...parcels].sort((a, b) => ORDER[a.stage] - ORDER[b.stage]);
  const today = parcels.filter(p => p.stage === 'today');
  const next = today.find(p => p.stops !== undefined);
  const open = parcels.find(p => p.id === openId);
  const see = (id: string) => {
    setOpenId(id);
    setParcels(ps => ps.map(p => (p.id === id ? {...p, fresh: false} : p)));
  };

  const group = (title: string, stage: Stage) => {
    const items = sorted.filter(p => p.stage === stage);
    if (items.length === 0) return null;
    return (
      <section aria-label={title}>
        <h2 {...stylex.props(styles.h2)}>{title}</h2>
        <ul {...stylex.props(styles.list)}>
          {items.map(p => (
            <li key={p.id} {...stylex.props(p.fresh && styles.arrive)}>
              <button type="button" {...stylex.props(styles.row)} onClick={() => see(p.id)}>
                <span {...stylex.props(styles.tray)}><PackArt pack={p.pack} color={p.color} size={56} /></span>
                <span {...stylex.props(styles.rowText)}>
                  <span {...stylex.props(styles.name)}>{p.name}{p.fresh ? <span role="img" aria-label="New" {...stylex.props(styles.dot)} /> : null}</span>
                  <span {...stylex.props(styles.sub, stage === 'stuck' && styles.alert)}>{p.status}</span>
                </span>
                <span {...stylex.props(styles.chevron)}><Icon icon={ChevronRightIcon} size="sm" /></span>
              </button>
              {p.id === next?.id ? <Road stops={p.stops ?? 0} /> : null}
            </li>
          ))}
        </ul>
      </section>
    );
  };

  const COUNT = ['Nothing', 'One parcel', 'Two parcels', 'Three parcels'];

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.head)}>
          <div>
            <h1 {...stylex.props(styles.title)}>{COUNT[today.length]} today</h1>
            <p {...stylex.props(styles.checkedAt)}>{phase === 'checking' ? 'Asking the carriers' : checked === 0 ? 'Checked at 9:41' : 'Checked just now'}</p>
          </div>
          <button type="button" aria-label="Check for updates" disabled={phase === 'checking'} {...stylex.props(styles.iconButton, styles.refresh)} onClick={check}><Icon icon={RefreshCwIcon} size="md" /></button>
        </header>

        <div {...stylex.props(styles.stage)}>
          <div aria-hidden="true" {...stylex.props(styles.floor)}>
            <OpeningBox open={phase === 'checking' ? 1 : Math.min(1, pull / OPEN_AT)} lift={Math.min(0, pull - HOLD)} busy={phase === 'checking'} />
          </div>
          <div ref={scroller} {...stylex.props(styles.scroll, styles.sheetTop, phase !== 'pulling' && styles.settle)} style={{transform: \`translateY(\${pull}px)\`}}>
            <div {...stylex.props(styles.inner, phase === 'pulling' && styles.held)}>
              {group('Out for delivery', 'today')}
              {group('Needs you', 'stuck')}
              {group('On the way', 'coming')}
              {group('Already here', 'here')}
            </div>
          </div>
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>
      </main>

      <BottomSheet height="hug" label={open?.name ?? 'Parcel'} isOpen={open !== undefined} onOpenChange={o => { if (!o) setOpenId(null); }}>
        {open ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.sheetHead)}>
              <PackArt pack={open.pack} color={open.color} size={92} />
              <div>
                <Heading level={2}>{open.name}</Heading>
                <p {...stylex.props(styles.sub)}>From {open.from}</p>
                <p {...stylex.props(styles.now, open.stage === 'stuck' && styles.alert)}>{open.status}</p>
              </div>
            </div>
            <ol {...stylex.props(styles.steps)}>
              {open.steps.map(([what, when], i) => (
                <li key={what} {...stylex.props(styles.step)}>
                  {i < open.steps.length - 1 ? <span aria-hidden="true" {...stylex.props(styles.thread)} /> : null}
                  <span aria-hidden="true" {...stylex.props(styles.bead, i === 0 && styles.beadNow)} />
                  <span {...stylex.props(i === 0 && styles.stepNow)}>{what}</span>
                  <span {...stylex.props(styles.sub)}>{when}</span>
                </li>
              ))}
            </ol>
            {open.ask ? (
              <button
                type="button"
                {...stylex.props(styles.primary)}
                onClick={() => {
                  const before = parcels;
                  setParcels(ps => ps.map(p => (p.id === open.id ? {...p, stage: 'coming', status: 'Friday', ask: undefined, steps: [['Address fixed', 'Just now'], ...p.steps]} : p)));
                  setOpenId(null);
                  setToast({text: \`\${open.name} will come Friday\`, undo: () => setParcels(before)});
                }}
              >
                {open.ask}
              </button>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

/** The truck's distance to your door, one mark per stop. */
function Road({stops}: {stops: number}) {
  const x = (n: number) => 318 - n * 19;
  return (
    <div {...stylex.props(styles.road)}>
      <svg viewBox="0 0 358 62" role="img" aria-label={\`\${stops} stops before yours\`} {...stylex.props(styles.roadArt)}>
        <path d="M6 52H352" stroke="var(--road)" strokeWidth="6" strokeLinecap="round" />
        <path d={\`M\${x(stops)} 52H318\`} stroke="var(--teal)" strokeWidth="6" strokeLinecap="round" />
        {Array.from({length: stops}, (_, i) => <circle key={i} cx={x(i)} cy="52" r="1.800" fill="var(--color-background-surface)" />)}
        <g transform="translate(318 0)"><path d="M-18 48V24L2 8l20 16v24z" fill="#D9674E" /><path d="M-23 27 2 6l25 21" fill="none" stroke="#8D3524" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><path d="M-4 48V34H8v14z" fill="#FFE7B0" /></g>
        <g {...stylex.props(styles.truck)} style={{transform: \`translateX(\${x(stops) - 44}px)\`}}>
          <path d="M0 20q0-4 4-4h26v28H0z" fill="#F0B23F" /><path d="M30 23h10q3 0 5 3l6 9v9H30z" fill="#0A6B70" /><path d="M34 27h6l5 8H34z" fill="#CFEDEE" /><path d="M6 27h16M14 21v12" stroke="#A87411" strokeWidth="2.500" /><circle cx="11" cy="46" r="6" fill="#20292B" /><circle cx="40" cy="46" r="6" fill="#20292B" /><circle cx="11" cy="46" r="2.200" fill="#C7D0D1" /><circle cx="40" cy="46" r="2.200" fill="#C7D0D1" />
        </g>
      </svg>
    </div>
  );
}

/** Flaps start shut over the box and swing out as the list comes down. */
function OpeningBox({open, lift, busy}: {open: number; lift: number; busy: boolean}) {
  const a = open * 118;
  return (
    <svg width="150" height="104" viewBox="0 0 150 104" style={{transform: \`translateY(\${lift * 0.6}px)\`}} {...stylex.props(styles.block)}>
      <ellipse cx="75" cy="99" rx="56" ry="5" fill="#000" opacity=".16" />
      <path d="M33 46h84v14H33z" fill="#6E4520" />
      {open > 0.6 ? (
        <>
          <g {...stylex.props(busy && styles.bob)}><rect x="46" y="22" width="26" height="34" rx="3" fill="#F4EEE2" transform="rotate(-10 59 39)" /><path d="M46 26l14 10 11-14" stroke="#B9AF9B" strokeWidth="2" fill="none" /></g>
          <g {...stylex.props(busy && styles.bob, busy && styles.bobLate)}><rect x="78" y="26" width="24" height="30" rx="4" fill="#D9674E" transform="rotate(8 90 41)" /><path d="M89 26v30" stroke="#fff" strokeWidth="3" transform="rotate(8 90 41)" /></g>
        </>
      ) : null}
      <path d="M30 50h90v44q0 4-4 4H34q-4 0-4-4z" fill="#C98B4B" /><path d="M67 50h16v48H67z" fill="#E4BC8A" /><path d="M96 82h14M96 88h9" stroke="#8A5A29" strokeWidth="2.500" strokeLinecap="round" />
      <g transform={\`rotate(\${-a} 30 50)\`}><path d="M30 46h44v5H30z" fill="#B47838" /></g>
      <g transform={\`rotate(\${a} 120 50)\`}><path d="M76 46h44v5H76z" fill="#A86D2F" /></g>
    </svg>
  );
}

function PackArt({pack, color, size}: {pack: Pack; color: string; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" {...stylex.props(styles.block)}>
      {pack === 'box' ? <><path d="M32 12 56 23v23L32 57 8 46V23z" fill={color} /><path d="M32 34 56 23v23L32 57z" fill="#000" opacity=".2" /><path d="M32 12 56 23 32 34 8 23z" fill="#fff" opacity=".28" /><path d="M20 17.500 44 28.500v8l-6 2.700v-8L14 20.300z" fill="#fff" opacity=".6" /></> : null}
      {pack === 'tube' ? <><path d="M12 40 44 12l9 11-32 28z" fill={color} /><path d="M17 46 49 18l4 5-32 28z" fill="#000" opacity=".18" /><ellipse cx="16.500" cy="45.500" rx="5" ry="7.500" transform="rotate(-41 16.500 45.500)" fill="#F4EEE2" /><path d="M26 28l9 11M37 18l9 11" stroke="#fff" strokeWidth="3" opacity=".7" /></> : null}
      {pack === 'mailer' ? <><rect x="7" y="17" width="50" height="33" rx="4" fill={color} /><path d="M7 21q0-4 4-4h42q4 0 4 4L32 38z" fill="#000" opacity=".18" /><path d="M8 19 32 36l24-17" fill="none" stroke="#fff" strokeWidth="2.500" opacity=".75" /><circle cx="32" cy="35" r="5" fill="#fff" /></> : null}
      {pack === 'crate' ? <><rect x="9" y="6" width="46" height="52" rx="3" fill={color} /><path d="M9 6h46v7H9zM9 51h46v7H9z" fill="#000" opacity=".22" /><path d="M13 15 51 49" stroke="#000" strokeOpacity=".22" strokeWidth="6" /><path d="M23 6v52M41 6v52" stroke="#fff" strokeOpacity=".35" strokeWidth="2" /></> : null}
      {pack === 'bag' ? <><path d="M12 14q20 5 40 0l3 40q-23 6-46 0z" fill={color} /><path d="M12 14q20 5 40 0l.6 7q-20 5-41.200 0z" fill="#000" opacity=".22" /><rect x="20" y="28" width="24" height="16" rx="2" fill="#fff" opacity=".9" /><path d="M24 33h16M24 38h10" stroke="#667" strokeWidth="2" /></> : null}
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const land = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-18px)'}, to: {opacity: 1, transform: 'none'}});
const float = stylex.keyframes({'0%': {transform: 'none'}, '50%': {transform: 'translateY(-13px) rotate(-4deg)'}, '100%': {transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '16px', zIndex: 5, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  head: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, paddingInlineStart: '16px', paddingInlineEnd: '10px', paddingTop: '16px', paddingBottom: '14px', backgroundColor: 'var(--floor)'},
  title: {margin: 0, fontSize: '30px', lineHeight: '36px', fontWeight: 700, letterSpacing: '-0.025em'},
  checkedAt: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  refresh: {opacity: {default: 1, ':disabled': 0.4}},
  stage: {position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: 'var(--floor)'},
  floor: {position: 'absolute', insetInline: 0, top: 0, display: 'flex', justifyContent: 'center', height: '110px', overflow: 'hidden'},
  sheetTop: {position: 'relative', borderStartStartRadius: '24px', borderStartEndRadius: '24px', backgroundColor: 'var(--color-background-surface)', userSelect: 'none'},
  settle: {transitionProperty: 'transform', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(.3,1.25,.5,1)'},
  inner: {paddingTop: '6px', paddingBottom: '84px'},
  held: {pointerEvents: 'none'},
  h2: {margin: 0, paddingInline: '16px', paddingTop: '16px', paddingBottom: '4px', fontSize: '18px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  arrive: {animationName: {default: land, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '420ms'},
  row: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '78px', paddingInline: '16px', paddingBlock: 0, borderWidth: 0, backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  tray: {display: 'grid', placeItems: 'center', width: '64px', height: '64px', flexShrink: 0, borderRadius: '18px', backgroundColor: 'var(--tray)'},
  rowText: {display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0},
  name: {display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px', lineHeight: '22px', fontWeight: 650},
  dot: {width: '9px', height: '9px', borderRadius: '50%', backgroundColor: 'var(--teal)'},
  alert: {color: 'var(--alert)', fontWeight: 650},
  chevron: {color: 'var(--color-text-secondary)'},
  road: {paddingInline: '16px', paddingTop: '4px', paddingBottom: '10px'},
  roadArt: {display: 'block', width: '100%', overflow: 'visible'},
  truck: {transitionProperty: 'transform', transitionDuration: {default: '1100ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(.4,0,.2,1)'},
  bob: {animationName: {default: float, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '700ms', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out', transformBox: 'fill-box', transformOrigin: 'center'},
  bobLate: {animationDelay: '220ms'},
  sheetHead: {display: 'flex', alignItems: 'center', gap: '16px'},
  now: {margin: 0, paddingTop: '4px', fontSize: '16px', lineHeight: '22px', fontWeight: 650},
  steps: {margin: 0, padding: 0, paddingTop: '10px', paddingBottom: '8px', listStyleType: 'none'},
  step: {position: 'relative', display: 'flex', flexDirection: 'column', paddingInlineStart: '30px', paddingBottom: '16px', fontSize: '16px', lineHeight: '22px'},
  stepNow: {fontWeight: 650},
  bead: {position: 'absolute', left: '4px', top: '5px', width: '12px', height: '12px', borderRadius: '50%', backgroundColor: 'var(--road)'},
  beadNow: {backgroundColor: 'var(--teal)', boxShadow: '0 0 0 4px var(--floor)'},
  thread: {position: 'absolute', left: '9px', top: '10px', bottom: '-10px', width: '2px', backgroundColor: 'var(--road)'},
});
`;export{e as default};