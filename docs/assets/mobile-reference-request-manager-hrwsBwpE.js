var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vouchly: five people to vouch for you, and who still owes you a word.
 *
 * Frame: one phone column. The five places the job asks for, as speech bubbles
 * that fill up | what people have said, who you're waiting on, who you could
 * ask next | share what's in.
 *
 * Every person has one state: could ask, asked or in. The bubbles, the counts
 * and the lists all come from it. Asking writes a real message you can shape
 * before it goes; nudging is rested for a few days after each one.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page.
 *
 * Container policy: quotes are speech bubbles, people are rows.
 *
 * Fixture policy: one job, seven people, and today is always July 4.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, SendIcon} from 'lucide-react';

// ============= PEOPLE =============

type Role = 'manager' | 'peer' | 'report';
type State = 'could' | 'asked' | 'in';

interface Person {
  id: string;
  name: string;
  role: Role;
  how: string;
  state: State;
  /** Days since you asked, and since the last nudge if there was one. */
  asked?: number;
  nudged?: number;
  quote?: string;
  look: Look;
}

const NEED: Record<Role, {count: number; one: string; many: string}> = {
  manager: {count: 2, one: 'manager', many: 'Managers'},
  peer: {count: 2, one: 'peer', many: 'Peers'},
  report: {count: 1, one: 'direct report', many: 'Report'},
};
const ROLES: Role[] = ['manager', 'peer', 'report'];

const PEOPLE: Person[] = [
  {id: 'priya', name: 'Priya Raman', role: 'manager', how: 'Your manager at Loomwork', state: 'in', quote: 'She turned a stalled launch around in six weeks, and the team liked her more at the end of it.', look: {back: '#BFD6FF', skin: '#B97A4F', hair: '#1C1413', cut: 'long', top: '#A32B5E'}},
  {id: 'theo', name: 'Theo Lindqvist', role: 'peer', how: 'Led design beside you', state: 'in', quote: 'The person I’d call first when two teams want opposite things.', look: {back: '#CDE7D8', skin: '#F0C3A0', hair: '#B5582A', cut: 'short', top: '#1F6B4C', beard: true}},
  {id: 'marcus', name: 'Marcus Bell', role: 'peer', how: 'Ran data at Loomwork', state: 'asked', asked: 9, nudged: 2, look: {back: '#FFD0A1', skin: '#6B4129', hair: '#130D0B', cut: 'short', top: '#7A3E00', glasses: true}},
  {id: 'lena', name: 'Lena Fischer', role: 'report', how: 'Reported to you for two years', state: 'asked', asked: 6, look: {back: '#F4C9DA', skin: '#F4CDB0', hair: '#E0B252', cut: 'bob', top: '#8A2F5A'}},
  {id: 'elena', name: 'Elena Torres', role: 'manager', how: 'Your manager at Brightside', state: 'could', look: {back: '#BFE6E6', skin: '#E2AF88', hair: '#4A2A1B', cut: 'bun', top: '#0C6C74'}},
  {id: 'jonah', name: 'Jonah Okafor', role: 'manager', how: 'Head of product, Brightside', state: 'could', look: {back: '#D9D4C7', skin: '#5F3B27', hair: '#17110F', cut: 'bald', top: '#3E5C3A', beard: true}},
  {id: 'hana', name: 'Hana Mori', role: 'peer', how: 'Engineering lead, Brightside', state: 'could', look: {back: '#FAD1CE', skin: '#EFC39A', hair: '#15100F', cut: 'bob', top: '#C23B3B', glasses: true}},
];

const LENA = 'She gave me the hard feedback early and stood next to me while I fixed it.';
/** Days to leave someone alone after a nudge. */
const REST = 4;

const MEMORIES: Record<string, string[]> = {
  elena: ['the billing rewrite', 'hiring our first four PMs', 'the pricing test'],
  jonah: ['the pricing test', 'our board updates'],
  hana: ['the billing rewrite', 'the on-call week in March'],
};

function letter(p: Person, memory: string | null, brief: boolean) {
  const first = p.name.split(' ')[0];
  const open = brief ? \`Hi \${first}, quick favor.\` : \`Hi \${first}, I hope you’re well. I still think about how much I learned working with you.\`;
  const middle = \`I’m up for Senior PM at Meridian Labs, and they’d like a few words from a \${NEED[p.role].one}.\`;
  const recall = memory ? \` If it helps, \${memory} would be a good thing to mention.\` : '';
  const close = brief ? 'Two or three lines by July 12 is plenty. Thank you!' : 'A short paragraph by July 12 would mean a lot, and no hard feelings if the timing is bad.';
  return \`\${open}\\n\\n\${middle}\${recall}\\n\\n\${close}\`;
}

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

const TOKENS = {
  '--sun': 'light-dark(#FFD94A, #4B3D0B)',
  '--cobalt': 'light-dark(#1D45CF, #A9BCFF)',
  '--fill': 'light-dark(#1D45CF, #5B7DFA)',
  '--on-fill': 'light-dark(#FFFFFF, #050B24)',
  '--bubble': 'light-dark(#FFFFFF, #26262B)',
  '--quote': 'light-dark(#EEF2FF, #282D42)',
  '--ink': 'light-dark(#1B1704, #F3EBCB)',
} as CSSProperties;

type Sheet = {kind: 'ask'; id: string} | {kind: 'share'};

// ============= SCREEN =============

export default function MobileReferenceRequestManager() {
  const [people, setPeople] = useState(PEOPLE);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [memory, setMemory] = useState<string | null>(null);
  const [brief, setBrief] = useState(false);
  const [replying, setReplying] = useState(false);
  const [shared, setShared] = useState(0);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const patch = (id: string, change: Partial<Person>) => setPeople(ps => ps.map(p => (p.id === id ? {...p, ...change} : p)));

  // Lena answers a moment after you nudge her.
  useEffect(() => {
    if (!replying) return;
    const t = window.setTimeout(() => {
      setPeople(ps => ps.map(p => (p.id === 'lena' ? {...p, state: 'in', quote: LENA} : p)));
      setToast({text: 'Lena just wrote back'});
      setReplying(false);
    }, 2600);
    return () => window.clearTimeout(t);
  }, [replying, setToast]);

  const inn = people.filter(p => p.state === 'in');
  const asked = people.filter(p => p.state === 'asked');
  /** People in each kind of place, the ones who answered first. */
  const seats = ROLES.map(role => ({role, people: [...inn, ...asked].filter(p => p.role === role).slice(0, NEED[role].count)}));
  const short = seats.find(s => s.people.length < NEED[s.role].count);
  const could = people.filter(p => p.state === 'could').sort((a, b) => Number(b.role === short?.role) - Number(a.role === short?.role));
  const target = sheet?.kind === 'ask' ? people.find(p => p.id === sheet.id) : undefined;

  const nudge = (p: Person) => {
    patch(p.id, {nudged: 0});
    setToast({text: \`Nudged \${p.name.split(' ')[0]}\`});
    if (p.id === 'lena') setReplying(true);
  };
  const send = (p: Person) => {
    patch(p.id, {state: 'asked', asked: 0});
    setSheet(null);
    setToast({text: \`Asked \${p.name.split(' ')[0]}\`, undo: () => patch(p.id, {state: 'could', asked: undefined})});
  };

  const headline = inn.length >= 5 ? 'All five are in' : \`\${NUMBER[Math.min(5, inn.length)]} of five are in\`;

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll, styles.pad)}>
          <header {...stylex.props(styles.hero)}>
            <p {...stylex.props(styles.job)}>Senior PM, Meridian Labs. Due July 12.</p>
            <h1 {...stylex.props(styles.title)}>{headline}</h1>
            <div {...stylex.props(styles.seats)}>
              {seats.map(s => (
                <div key={s.role} {...stylex.props(styles.group)}>
                  <div {...stylex.props(styles.groupSeats)}>
                    {Array.from({length: NEED[s.role].count}, (_, i) => <Seat key={s.people[i]?.id ?? i} person={s.people[i]} role={s.role} />)}
                  </div>
                  <span {...stylex.props(styles.groupName)}>{NEED[s.role].many}</span>
                </div>
              ))}
            </div>
          </header>

          {inn.length > 0 ? (
            <section aria-label="What they said">
              <h2 {...stylex.props(styles.h2)}>What they said</h2>
              <ul {...stylex.props(styles.list)}>
                {inn.map(p => (
                  <li key={p.id} {...stylex.props(styles.said)}>
                    <Face look={p.look} size={44} />
                    <figure {...stylex.props(styles.quote)}>
                      <blockquote {...stylex.props(styles.words)}>{p.quote}</blockquote>
                      <figcaption {...stylex.props(styles.by)}>{p.name}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {asked.length > 0 ? (
            <section aria-label="Waiting to hear">
              <h2 {...stylex.props(styles.h2)}>Waiting to hear</h2>
              <ul {...stylex.props(styles.list)}>
                {asked.map(p => {
                  const rest = p.nudged === undefined ? 0 : REST - p.nudged;
                  const isNew = p.asked === 0;
                  return (
                    <li key={p.id} {...stylex.props(styles.row)}>
                      <Face look={p.look} size={48} />
                      <span {...stylex.props(styles.rowText)}>
                        <span {...stylex.props(styles.name)}>{p.name}</span>
                        <span {...stylex.props(styles.sub)}>{isNew ? 'Asked just now' : rest > 0 ? (p.nudged === 0 ? 'Nudged just now' : \`Nudged \${p.nudged} days ago\`) : \`Asked \${p.asked} days ago\`}</span>
                      </span>
                      {isNew ? null : rest > 0 ? (
                        <Rest days={rest} />
                      ) : (
                        <button type="button" aria-label={\`Nudge \${p.name}\`} {...stylex.props(styles.secondary, styles.small)} onClick={() => nudge(p)}>Nudge</button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {could.length > 0 ? (
            <section aria-label="You could ask">
              <h2 {...stylex.props(styles.h2)}>{short ? \`You still need a \${NEED[short.role].one}\` : 'You could also ask'}</h2>
              <ul {...stylex.props(styles.list)}>
                {could.map(p => (
                  <li key={p.id} {...stylex.props(styles.row)}>
                    <Face look={p.look} size={48} />
                    <span {...stylex.props(styles.rowText)}>
                      <span {...stylex.props(styles.name)}>{p.name}</span>
                      <span {...stylex.props(styles.sub)}>{p.how}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={\`Ask \${p.name}\`}
                      {...stylex.props(styles.secondary, styles.small, p.role === short?.role && styles.wanted)}
                      onClick={() => {
                        setMemory(MEMORIES[p.id]?.[0] ?? null);
                        setBrief(false);
                        setSheet({kind: 'ask', id: p.id});
                      }}
                    >
                      Ask
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        <div {...stylex.props(styles.bar)}>
          <button type="button" disabled={shared === inn.length} {...stylex.props(styles.primary, styles.wide)} onClick={() => setSheet({kind: 'share'})}>
            {shared === inn.length ? <><Icon icon={CheckIcon} size="sm" />Meridian has all {inn.length}</> : <><Icon icon={SendIcon} size="sm" />Share {inn.length} with Meridian</>}
          </button>
        </div>
      </main>

      <BottomSheet height="hug" label="Ask for a reference" isOpen={target !== undefined} onOpenChange={o => { if (!o) setSheet(null); }}>
        {target ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.to)}>
              <Face look={target.look} size={48} />
              <div>
                <Heading level={2}>Ask {target.name}</Heading>
                <p {...stylex.props(styles.sub)}>{target.how}</p>
              </div>
            </div>
            <p {...stylex.props(styles.message)}>{letter(target, memory, brief)}</p>
            <p {...stylex.props(styles.label)}>Remind them of</p>
            <div {...stylex.props(styles.chips)}>
              {(MEMORIES[target.id] ?? []).map(m => <button key={m} type="button" aria-pressed={memory === m} {...stylex.props(styles.chip, memory === m && styles.chipOn)} onClick={() => setMemory(now => (now === m ? null : m))}>{m}</button>)}
            </div>
            <div role="radiogroup" aria-label="Length" {...stylex.props(styles.tones)}>
              {[false, true].map(b => <button key={String(b)} type="button" role="radio" aria-checked={brief === b} {...stylex.props(styles.tone, brief === b && styles.toneOn)} onClick={() => setBrief(b)}>{b ? 'Short' : 'Warm'}</button>)}
            </div>
            <button type="button" {...stylex.props(styles.primary)} onClick={() => send(target)}><Icon icon={SendIcon} size="sm" />Send to {target.name.split(' ')[0]}</button>
          </div>
        ) : null}
      </BottomSheet>

      <BottomSheet height="hug" label="Share references" isOpen={sheet?.kind === 'share'} onOpenChange={o => { if (!o) setSheet(null); }}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>Send these to Meridian Labs?</Heading>
          <p {...stylex.props(styles.sub)}>They’ll see each name, how you worked together and what was said. Later ones can follow.</p>
          <ul {...stylex.props(styles.list)}>
            {inn.map(p => <li key={p.id} {...stylex.props(styles.row, styles.flush)}><Face look={p.look} size={48} /><span {...stylex.props(styles.rowText)}><span {...stylex.props(styles.name)}>{p.name}</span><span {...stylex.props(styles.sub)}>{p.how}</span></span></li>)}
          </ul>
          <button type="button" {...stylex.props(styles.primary)} onClick={() => { setShared(inn.length); setSheet(null); setToast({text: \`Sent \${inn.length} to Meridian Labs\`}); }}>Send {inn.length}</button>
        </div>
      </BottomSheet>
    </div>
  );
}

const SPEECH = 'M22 3h16a19 19 0 0 1 0 38h-9l-11 11v-11.400A19 19 0 0 1 22 3z';

/** Solid with a face once they've answered, dotted while you wait, empty until you ask. */
function Seat({person, role}: {person?: Person; role: Role}) {
  const answered = person?.state === 'in';
  const label = person ? \`\${person.name}, \${answered ? 'answered' : 'asked'}\` : \`Open place for a \${NEED[role].one}\`;
  return (
    <span role="img" aria-label={label} {...stylex.props(styles.seat)}>
      <svg viewBox="0 0 60 54" aria-hidden="true" {...stylex.props(styles.seatArt)}>
        <path d={SPEECH} fill={answered ? 'var(--fill)' : person ? 'var(--bubble)' : 'none'} stroke={answered ? 'var(--fill)' : 'var(--ink)'} strokeWidth="2" strokeDasharray={person ? undefined : '4 4'} strokeLinejoin="round" />
        {person && !answered ? <g fill="var(--ink)" {...stylex.props(styles.typing)}><circle cx="22" cy="22" r="2.600" /><circle cx="30" cy="22" r="2.600" /><circle cx="38" cy="22" r="2.600" /></g> : null}
        {answered ? null : person ? null : <path d="M30 15v14M23 22h14" stroke="var(--ink)" strokeWidth="2.200" strokeLinecap="round" />}
      </svg>
      {answered && person ? <span {...stylex.props(styles.seatFace)}><Face look={person.look} size={34} /></span> : null}
    </span>
  );
}

/** One notch for each day before you can nudge again. */
function Rest({days}: {days: number}) {
  return (
    <span {...stylex.props(styles.rest)}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        {Array.from({length: REST}, (_, i) => <circle key={i} cx="12" cy="12" r="9" fill="none" stroke={i < REST - days ? 'var(--cobalt)' : 'var(--color-border-emphasized)'} strokeWidth="4" pathLength={REST} strokeDasharray={\`0.8 \${REST}\`} strokeDashoffset={-i} transform="rotate(-90 12 12)" />)}
      </svg>
      {days === 1 ? 'Tomorrow' : \`In \${days} days\`}
    </span>
  );
}

interface Look {
  back: string;
  skin: string;
  hair: string;
  cut: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'bob' | 'wrap';
  top: string;
  glasses?: boolean;
  beard?: boolean;
}

function Face({look, size}: {look: Look; size: number}) {
  const {back, skin, hair, cut, top, glasses, beard} = look;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(styles.face)}>
      <rect width="40" height="40" fill={back} />
      {cut === 'long' ? <path d="M9 34V18a11 11 0 0 1 22 0v16z" fill={hair} /> : null}
      {cut === 'bob' ? <path d="M9.500 26v-8a10.500 10.500 0 0 1 21 0v8z" fill={hair} /> : null}
      {cut === 'bun' ? <circle cx="20" cy="6.500" r="4.500" fill={hair} /> : null}
      {cut === 'curly' ? <g fill={hair}><circle cx="12" cy="15" r="5.500" /><circle cx="28" cy="15" r="5.500" /><circle cx="16" cy="10" r="5.500" /><circle cx="24" cy="10" r="5.500" /><circle cx="11" cy="21" r="4" /><circle cx="29" cy="21" r="4" /></g> : null}
      {cut === 'wrap' ? <path d="M8.500 40V19a11.500 11.500 0 0 1 23 0v21z" fill={hair} /> : null}
      <path d="M5 42q1-11 11-11.500h8Q34 31 35 42z" fill={top} />
      <path d="M16.500 25h7v6.500q-3.500 3.500-7 0z" fill={skin} /><path d="M16.500 27.500q3.500 2 7 0v2q-3.500 2-7 0z" fill="#000" opacity=".14" />
      <ellipse cx="20" cy="19.500" rx="7.800" ry="9" fill={skin} />
      {beard ? <path d="M12.300 20q.6 9.500 7.700 9.500t7.700-9.500q-2 3.500-7.700 3.500T12.300 20z" fill={hair} /> : null}
      {cut === 'short' ? <path d="M11.800 19q-1.500-10.500 8.200-10.500T28.200 19q-1.200-4.500-3-5.500-5 1.500-10-.5-2.200 1.500-3.400 6z" fill={hair} /> : null}
      {cut === 'long' || cut === 'bob' || cut === 'bun' ? <path d="M11.800 18.500Q11.500 9 20 9t8.200 9.500Q25 16.500 21.500 12.500q-3 5-9.700 6z" fill={hair} /> : null}
      {cut === 'curly' ? <path d="M12.500 16q2-5.500 7.500-5.500t7.500 5.500q-7.500-3-15 0z" fill={hair} /> : null}
      {cut === 'wrap' ? <path d="M11.500 20Q11 10 20 10t8.500 10q-2-6.500-8.500-6.500T11.500 20z" fill={hair} /> : null}
      <g fill="#1D1614"><circle cx="16.800" cy="19.500" r="1.100" /><circle cx="23.200" cy="19.500" r="1.100" /></g>
      {glasses ? <g fill="none" stroke="#1D1614" strokeWidth="1.100"><circle cx="16.700" cy="19.500" r="2.900" /><circle cx="23.300" cy="19.500" r="2.900" /><path d="M19.600 19.500h.8" /></g> : null}
      <path d="M17.300 24.200q2.700 2 5.400 0" fill="none" stroke={beard ? '#fff' : '#1D1614'} strokeWidth="1.200" strokeLinecap="round" />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  face: {display: 'block', flexShrink: 0, borderRadius: '50%'},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  secondary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '18px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  pad: {paddingBottom: '24px'},
  hero: {paddingInline: '16px', paddingTop: '18px', paddingBottom: '20px', backgroundColor: 'var(--sun)', color: 'var(--ink)'},
  job: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--ink)'},
  title: {margin: 0, paddingTop: '2px', fontSize: '34px', lineHeight: '40px', fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--ink)'},
  seats: {display: 'grid', gridTemplateColumns: '2fr 2fr 1fr', gap: '12px', paddingTop: '18px'},
  group: {display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0},
  groupSeats: {display: 'flex', gap: '4px'},
  groupName: {fontSize: '15px', lineHeight: '20px', fontWeight: 600, color: 'var(--ink)'},
  seat: {position: 'relative', display: 'block', flex: 1, maxWidth: '62px'},
  seatArt: {display: 'block', width: '100%', overflow: 'visible'},
  seatFace: {position: 'absolute', left: '50%', top: '41%', transform: 'translate(-50%, -50%)'},
  typing: {opacity: 0.8},
  h2: {margin: 0, paddingInline: '16px', paddingTop: '22px', paddingBottom: '8px', fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  said: {display: 'flex', alignItems: 'flex-end', gap: '10px', paddingInline: '16px', paddingBlock: '5px'},
  quote: {flex: 1, minWidth: 0, margin: 0, paddingInline: '16px', paddingBlock: '13px', borderRadius: '20px', borderEndStartRadius: '5px', backgroundColor: 'var(--quote)'},
  words: {textWrap: 'pretty', margin: 0, padding: 0, borderWidth: 0, fontSize: '17px', lineHeight: '24px'},
  by: {paddingTop: '6px', fontSize: '15px', lineHeight: '20px', fontWeight: 650, color: 'var(--cobalt)'},
  row: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '68px', paddingInline: '16px'},
  flush: {paddingInline: 0},
  rowText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  name: {fontSize: '17px', lineHeight: '22px', fontWeight: 650},
  small: {minHeight: '44px', minWidth: '76px', fontSize: '15px', borderRadius: '22px'},
  wanted: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  rest: {display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  bar: {flexShrink: 0, paddingInline: '16px', paddingTop: '10px', paddingBottom: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  wide: {width: '100%'},
  to: {display: 'flex', alignItems: 'center', gap: '12px'},
  message: {textWrap: 'pretty', margin: 0, minHeight: '184px', boxSizing: 'border-box', paddingInline: '16px', paddingBlock: '14px', borderRadius: '20px', borderEndEndRadius: '5px', backgroundColor: 'var(--quote)', fontSize: '16px', lineHeight: '23px', whiteSpace: 'pre-line'},
  label: {margin: 0, paddingTop: '6px', fontSize: '15px', lineHeight: '20px', fontWeight: 650},
  chips: {display: 'flex', flexWrap: 'wrap', gap: '8px'},
  chip: {height: '44px', paddingInline: '15px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', cursor: 'pointer', ...focus},
  chipOn: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontWeight: 600},
  tones: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', padding: '4px', marginBlock: '8px', borderRadius: '18px', backgroundColor: 'var(--color-background-muted)'},
  tone: {height: '44px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontSize: '16px', cursor: 'pointer', ...focus},
  toneOn: {backgroundColor: 'var(--color-background-popover)', fontWeight: 650, boxShadow: 'var(--shadow-low)'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '88px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};