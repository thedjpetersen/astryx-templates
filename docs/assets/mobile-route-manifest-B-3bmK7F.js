var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Parceline — Route Manifest. The van empties as the driver works down the street.
 *
 * Frame: header with count and clock · cutaway van · next stop · slide to deliver · the rest.
 * Responsive contract: one column at every width; from 480px a centered 430px column.
 * Container policy: the next stop is the page itself. Later stops are rows on a road line.
 * Fixture policy: sixteen stops and twenty-nine parcels left, arrival times derived from order.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, MouseEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowUpToLineIcon, ChevronsRightIcon, DogIcon, KeyRoundIcon, StickyNoteIcon} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--brand': 'light-dark(#5B2FD6, #B49BFF)',
  '--road': 'light-dark(#E9E6F3, #26232F)',
  '--van': 'light-dark(#5B2FD6, #7C57EE)',
  '--van-dark': 'light-dark(#43209F, #573AB8)',
  '--hold': 'light-dark(#FFFFFF, #14121A)',
  '--kraft': 'light-dark(#D3A36B, #A67C4E)',
  '--kraft-line': 'light-dark(#B07F48, #7E5C37)',
  '--next': 'light-dark(#FFC93C, #FFD257)',
  '--next-line': 'light-dark(#C98E00, #B88400)',
  '--color-accent': 'light-dark(#5B2FD6, #B49BFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D0E4B)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

interface Note {
  icon: LucideIcon;
  text: string;
}

interface Stop {
  id: number;
  street: string;
  person: string;
  parcels: number;
  /** Minutes this stop runs against plan. Negative wins time back. */
  drift: number;
  note?: Note;
  failed?: string;
}

const STOPS: Stop[] = [
  {id: 8, street: '2205 Harrow Lane', person: 'Dana Okafor', parcels: 3, drift: -3, note: {icon: KeyRoundIcon, text: 'Side gate, code 4410'}},
  {id: 9, street: '2219 Harrow Lane', person: 'Luis Prado', parcels: 1, drift: -1, note: {icon: StickyNoteIcon, text: 'Leave behind the planter'}},
  {id: 10, street: '14 Coble Court', person: 'Mina Sato', parcels: 2, drift: 2, note: {icon: DogIcon, text: 'Friendly dog in the yard'}},
  {id: 11, street: '31 Coble Court', person: 'The Abara family', parcels: 1, drift: 0},
  {id: 12, street: '802 Quill Street', person: 'Quill Street Dental', parcels: 4, drift: -2, note: {icon: StickyNoteIcon, text: 'Reception on floor 2'}},
  {id: 13, street: '816 Quill Street', person: 'Rosa Lindqvist', parcels: 1, drift: 1},
  {id: 14, street: '5 Tanner Row', person: 'Eli Navarro', parcels: 2, drift: 0},
  {id: 15, street: '9 Tanner Row', person: 'Priya Raman', parcels: 1, drift: -1},
  {id: 16, street: '47 Tanner Row', person: 'Jo Bellamy', parcels: 1, drift: -2},
  {id: 17, street: '120 Mercer Hill', person: 'Hill Pottery', parcels: 3, drift: 3, note: {icon: StickyNoteIcon, text: 'Fragile, use the ramp'}},
  {id: 18, street: '133 Mercer Hill', person: 'Omar Haddad', parcels: 2, drift: 0},
  {id: 19, street: '8 Lantern Way', person: 'Tess Moreau', parcels: 1, drift: -1},
  {id: 20, street: '22 Lantern Way', person: 'Ben Achterberg', parcels: 2, drift: 1},
  {id: 21, street: '36 Lantern Way', person: 'Yuki Tan', parcels: 1, drift: 0},
  {id: 22, street: '410 Orchard Road', person: 'Orchard Clinic', parcels: 3, drift: -2},
  {id: 23, street: '455 Orchard Road', person: 'Sam Whitlock', parcels: 1, drift: 0},
];
const TOTAL = 23;
const DONE_EARLIER = TOTAL - STOPS.length;
const PLAN_START = 10 * 60 + 45; // 10:45, the planned time for the next stop
const PER_STOP = 14;

const clock = (minutes: number) => \`\${((Math.floor(minutes / 60) + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')}\`;
const parcelWord = (n: number) => (n === 1 ? '1 parcel' : \`\${n} parcels\`);
const pace = (drift: number) => (drift === 0 ? 'On time' : drift > 0 ? \`\${drift} min behind\` : \`\${-drift} min ahead\`);

/** Each parcel keeps the shelf slot it was loaded into this morning. */
const SLOTS = STOPS.flatMap(stop => Array.from({length: stop.parcels}, () => stop.id));

const REASONS = ['Nobody home', 'Can’t get in', 'Wrong address', 'Not safe'];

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
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  pace: {display: 'grid', placeItems: 'center', height: '36px', paddingInline: '14px', borderRadius: '18px', marginInlineEnd: '8px', fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  late: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  good: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  yard: {flexShrink: 0, backgroundColor: 'var(--road)'},
  parcel: {transitionProperty: 'transform, opacity', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  next: {display: 'flex', flexDirection: 'column', paddingInline: '20px', paddingTop: '20px', paddingBottom: '18px'},
  street: {margin: 0, fontSize: '38px', lineHeight: '42px', fontWeight: 700, letterSpacing: '-0.03em', textWrap: 'balance', fontFamily: 'var(--font-family-heading)'},
  person: {margin: 0, marginTop: '8px', fontSize: '19px', lineHeight: '26px'},
  note: {display: 'flex', alignItems: 'center', gap: '10px', marginTop: '14px', minHeight: '48px', paddingInline: '16px', borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', fontWeight: 600},
  slide: {position: 'relative', display: 'block', width: '100%', height: '68px', marginTop: '16px', borderRadius: '34px', backgroundColor: 'var(--brand)', color: 'var(--color-on-accent)', touchAction: 'pan-y', userSelect: 'none', overflow: 'hidden'},
  slideText: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', paddingInlineStart: '56px', fontSize: '19px', fontWeight: 650},
  knob: {position: 'absolute', top: '6px', insetInlineStart: '6px', display: 'grid', placeItems: 'center', width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--color-on-accent)', color: 'var(--brand)', cursor: 'grab'},
  knobBack: {transitionProperty: 'transform', transitionDuration: '220ms'},
  miss: {alignSelf: 'center', height: '48px', paddingInline: '20px', marginTop: '6px', borderRadius: '16px', fontSize: '16px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  later: {position: 'relative', paddingInline: '20px', paddingBottom: '28px'},
  row: {position: 'relative', display: 'grid', gridTemplateColumns: '32px 1fr auto', alignItems: 'center', gap: '14px', width: '100%', minHeight: '72px'},
  dot: {display: 'grid', placeItems: 'center', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--color-background-surface)', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', fontSize: '14px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  dotFailed: {borderColor: 'var(--color-error)', color: 'var(--color-text-error)'},
  spine: {position: 'absolute', insetInlineStart: '15px', top: 0, bottom: 0, width: '2px', backgroundColor: 'var(--color-border-emphasized)'},
  failed: {color: 'var(--color-text-error)'},
  time: {fontSize: '17px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  reasons: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  reason: {minHeight: '64px', paddingInline: '18px', borderRadius: '20px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', fontWeight: 600},
});

// ---------------------------------------------------------------------------
// VAN
// ---------------------------------------------------------------------------

function Van({delivered, nextId}: {delivered: number[]; nextId: number | null}) {
  const left = SLOTS.filter(id => !delivered.includes(id)).length;
  return (
    <svg viewBox="0 0 390 172" role="img" aria-label={\`\${parcelWord(left)} left in the van\`} {...stylex.props(styles.block)}>
      <path d="M0 158h390" stroke="var(--color-border-emphasized)" strokeWidth="3" />
      <path d="M20 14h252v130H20a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8Z" fill="var(--van)" />
      <path d="M272 40h46c10 0 18 5 23 13l21 34c10 3 16 11 16 21v28a8 8 0 0 1-8 8h-98Z" fill="var(--van)" />
      <path d="M290 54h28c5 0 9 2 12 7l15 26h-55Z" fill="var(--hold)" opacity="0.92" />
      <path d="M12 128h366v8a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8Z" fill="var(--van-dark)" />
      <path d="M366 104h12v14h-12Z" fill="var(--next)" />
      <path d="M294 100h16" stroke="var(--hold)" strokeWidth="4" strokeLinecap="round" />
      <rect x="22" y="24" width="242" height="98" rx="5" fill="var(--hold)" />
      {SLOTS.map((id, i) => {
        const x = 25 + Math.floor(i / 3) * 23.8;
        const y = 91 - (i % 3) * 30;
        const isNext = id === nextId;
        const isGone = delivered.includes(id);
        return (
          <g key={i} {...stylex.props(styles.parcel)} style={{transform: isGone ? 'translateX(-70px)' : 'none', opacity: isGone ? 0 : 1}}>
            <rect x={x} y={y} width="21.8" height="28" rx="2.5" fill={isNext ? 'var(--next)' : 'var(--kraft)'} />
            <path d={\`M\${x + 10.9} \${y}v11\`} stroke={isNext ? 'var(--next-line)' : 'var(--kraft-line)'} strokeWidth="5" />
            <path d={\`M\${x + 4} \${y + 21}h9\`} stroke={isNext ? 'var(--next-line)' : 'var(--kraft-line)'} strokeWidth="2.5" />
          </g>
        );
      })}
      {[74, 316].map(x => (
        <g key={x}>
          <circle cx={x} cy="142" r="21" fill="#1E1B26" />
          <circle cx={x} cy="142" r="9" fill="#BDB8CC" />
        </g>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SLIDE TO DELIVER — drag the knob across, or press Enter.
// ---------------------------------------------------------------------------

function SlideToDeliver({label, onDone}: {label: string; onDone: () => void}) {
  const [offset, setOffset] = useState(0);
  const [isDragging, setDragging] = useState(false);
  const start = useRef(0);

  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = event.clientX;
    setDragging(true);
  };
  const reach = (event: PointerEvent<HTMLButtonElement>) => event.currentTarget.clientWidth - 68;
  const onMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (isDragging) setOffset(Math.max(0, Math.min(reach(event), event.clientX - start.current)));
  };
  const onUp = (event: PointerEvent<HTMLButtonElement>) => {
    const isAcross = offset > reach(event) * 0.72;
    setDragging(false);
    setOffset(0);
    if (isAcross) onDone();
  };
  // Keyboard and assistive tech fire a click with no pointer behind it.
  const onClick = (event: MouseEvent) => {
    if (event.detail === 0) onDone();
  };

  return (
    <button
      type="button"
      aria-label={label}
      {...stylex.props(styles.press, styles.slide)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => {
        setDragging(false);
        setOffset(0);
      }}
      onClick={onClick}>
      <span {...stylex.props(styles.slideText)} style={{opacity: 1 - offset / 160}}>
        {label}
      </span>
      <span {...stylex.props(styles.knob, !isDragging && styles.knobBack)} style={{transform: \`translateX(\${offset}px)\`}}>
        <Icon icon={ChevronsRightIcon} size="lg" />
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileRouteManifestTemplate() {
  const [queue, setQueue] = useState<Stop[]>(STOPS);
  const [delivered, setDelivered] = useState<number[]>([]);
  const [drift, setDrift] = useState(8);
  const [isMissing, setMissing] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const next = queue.at(0);
  const later = queue.slice(1);
  const doneCount = DONE_EARLIER + delivered.length;
  const position = STOPS.length - queue.length;
  const dueAt = (index: number) => clock(PLAN_START + (position + index) * PER_STOP + drift);
  const open = later.find(s => s.id === openId);

  const snapshot = () => {
    const before = {queue, delivered, drift};
    return () => {
      setQueue(before.queue);
      setDelivered(before.delivered);
      setDrift(before.drift);
    };
  };
  const deliver = () => {
    if (!next) return;
    const undo = snapshot();
    setQueue(later);
    setDelivered([...delivered, next.id]);
    setDrift(drift + next.drift);
    setToast({text: \`\${next.street} delivered\`, undo});
  };
  const fail = (reason: string) => {
    if (!next) return;
    const undo = snapshot();
    setQueue([...later, {...next, failed: reason}]);
    setMissing(false);
    setToast({text: \`\${next.street} moved to the end\`, undo});
  };
  const pullForward = (stop: Stop) => {
    const undo = snapshot();
    setQueue([stop, ...queue.filter(s => s.id !== stop.id)]);
    setOpenId(null);
    setToast({text: \`\${stop.street} is next\`, undo});
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)} style={{backgroundColor: 'var(--road)'}}>
          <div {...stylex.props(styles.grow)}>
            <Heading level={1} style={{fontSize: 20}}>
              {doneCount} of {TOTAL} delivered
            </Heading>
          </div>
          <span {...stylex.props(styles.pace, drift > 0 ? styles.late : styles.good)}>{pace(drift)}</span>
        </header>
        <div {...stylex.props(styles.yard)}>
          <Van delivered={delivered} nextId={next?.id ?? null} />
        </div>

        <div {...stylex.props(styles.scroll)}>
          {next ? (
            <section aria-label="Next stop" {...stylex.props(styles.next)}>
              <h2 {...stylex.props(styles.street)}>{next.street}</h2>
              <p {...stylex.props(styles.person)}>
                {next.person}, {parcelWord(next.parcels)}
              </p>
              <p {...stylex.props(styles.sub)}>{next.failed ? \`Second try. \${next.failed} earlier.\` : \`Around \${dueAt(0)}, promised by \${clock(PLAN_START + position * PER_STOP + 30)}\`}</p>
              {next.note ? (
                <div {...stylex.props(styles.note)}>
                  <Icon icon={next.note.icon} size="md" />
                  {next.note.text}
                </div>
              ) : null}
              <SlideToDeliver key={next.id} label="Slide to deliver" onDone={deliver} />
              <button type="button" {...stylex.props(styles.press, styles.miss)} onClick={() => setMissing(true)}>
                Can’t deliver
              </button>
            </section>
          ) : (
            <EmptyState title="Van’s empty" description="Every parcel on Route 12 is delivered. Head back whenever you’re ready." style={{paddingTop: 48}} />
          )}

          {later.length > 0 ? (
            <section aria-label="Later stops" {...stylex.props(styles.later)}>
              <ul {...stylex.props(styles.list)} style={{position: 'relative'}}>
                <span aria-hidden {...stylex.props(styles.spine)} />
                {later.map((stop, i) => (
                  <li key={stop.id}>
                    <button type="button" {...stylex.props(styles.press, styles.row)} onClick={() => setOpenId(stop.id)}>
                      <span {...stylex.props(styles.dot, stop.failed !== undefined && styles.dotFailed)}>{stop.id}</span>
                      <span>
                        <span {...stylex.props(styles.title)}>{stop.street}</span>
                        <p {...stylex.props(styles.sub, stop.failed !== undefined && styles.failed)}>{stop.failed ? \`Try again, \${stop.failed.toLowerCase()}\` : parcelWord(stop.parcels)}</p>
                      </span>
                      <span {...stylex.props(styles.time)}>{dueAt(i + 1)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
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

        <BottomSheet label="Why can’t you deliver?" isOpen={isMissing} onOpenChange={setMissing} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>What went wrong?</Heading>
            <div {...stylex.props(styles.reasons)}>
              {REASONS.map(reason => (
                <button key={reason} type="button" {...stylex.props(styles.press, styles.reason)} onClick={() => fail(reason)}>
                  {reason}
                </button>
              ))}
            </div>
            <p {...stylex.props(styles.sub)}>The stop moves to the end of the route so you can try again.</p>
          </div>
        </BottomSheet>

        <BottomSheet label={open?.street ?? 'Stop'} isOpen={open !== undefined} onOpenChange={() => setOpenId(null)} height="hug" style={{maxWidth: 430}}>
          {open ? (
            <div {...stylex.props(styles.sheet)}>
              <div>
                <Heading level={2}>{open.street}</Heading>
                <p {...stylex.props(styles.person)}>
                  {open.person}, {parcelWord(open.parcels)}
                </p>
                {open.note ? (
                  <div {...stylex.props(styles.note)}>
                    <Icon icon={open.note.icon} size="md" />
                    {open.note.text}
                  </div>
                ) : null}
              </div>
              <Button label="Do this one next" variant="primary" icon={<Icon icon={ArrowUpToLineIcon} size="md" />} style={{height: 50, fontSize: 17}} onClick={() => pullForward(open)} />
            </div>
          ) : null}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};