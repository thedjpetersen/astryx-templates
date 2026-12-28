var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Choreo: the sticker chart from the fridge door, for three kids on a Saturday.
 *
 * Frame: one phone column. Title | kid picker | the kid's chores | tab bar.
 *
 * Finishing a chore puts its sticker down. Every sticker is also a marble in
 * the family jar, and a kid whose chores are all done gets today's star on the
 * chart, which is what a streak counts. Chores a grown-up has to look at are
 * pressed and held. Trades swap two chores between two lists.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page. New trades are made in a bottom sheet.
 *
 * Container policy: rows on a plain page. Only trade tickets and the jar are objects.
 *
 * Fixture policy: fixed on Saturday, July 4. Three kids, 15 chores, no clocks.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowUpDownIcon, HandIcon} from 'lucide-react';

// ============= THE FAMILY =============

type KidId = 'maya' | 'leo' | 'zoe';
type Art = 'bed' | 'dog' | 'plant' | 'dishes' | 'towel' | 'tub' | 'table' | 'recycle' | 'vacuum' | 'toys' | 'sock' | 'mail';

interface Kid {
  id: KidId;
  name: string;
  age: number;
  hair: string;
  skin: string;
  /** Sunday through Friday, then today is worked out. s star, c sick day, - missed. */
  week: string;
  /** Days in a row up to yesterday. */
  streak: number;
}

const KIDS: Kid[] = [
  {id: 'maya', name: 'Maya', age: 10, hair: '#3A2116', skin: '#C98B5E', week: 'sssscs', streak: 11},
  {id: 'leo', name: 'Leo', age: 8, hair: '#2A1710', skin: '#B97A4E', week: 's-ssss', streak: 4},
  {id: 'zoe', name: 'Zoe', age: 5, hair: '#5A3420', skin: '#D49A6C', week: 'ssssss', streak: 6},
];

interface Chore {
  id: string;
  name: string;
  art: Art;
  kid: KidId;
  done: boolean;
  /** A grown-up has to look before it counts. */
  check: boolean;
}

const CHORES: Chore[] = [
  {id: 'm1', name: 'Make the bed', art: 'bed', kid: 'maya', done: true, check: false},
  {id: 'm2', name: 'Water the plants', art: 'plant', kid: 'maya', done: true, check: false},
  {id: 'm3', name: 'Empty the dishwasher', art: 'dishes', kid: 'maya', done: true, check: false},
  {id: 'm4', name: 'Fold the towels', art: 'towel', kid: 'maya', done: true, check: false},
  {id: 'm5', name: 'Clean the bathtub', art: 'tub', kid: 'maya', done: false, check: true},
  {id: 'm6', name: 'Feed Pickle', art: 'dog', kid: 'maya', done: false, check: false},
  {id: 'l1', name: 'Make the bed', art: 'bed', kid: 'leo', done: true, check: false},
  {id: 'l2', name: 'Set the table', art: 'table', kid: 'leo', done: true, check: false},
  {id: 'l3', name: 'Sort the recycling', art: 'recycle', kid: 'leo', done: false, check: false},
  {id: 'l4', name: 'Vacuum the hall', art: 'vacuum', kid: 'leo', done: false, check: true},
  {id: 'l5', name: 'Bring in the mail', art: 'mail', kid: 'leo', done: false, check: false},
  {id: 'z1', name: 'Make the bed', art: 'bed', kid: 'zoe', done: true, check: false},
  {id: 'z2', name: 'Put the blocks away', art: 'toys', kid: 'zoe', done: true, check: false},
  {id: 'z3', name: 'Socks in the hamper', art: 'sock', kid: 'zoe', done: true, check: false},
  {id: 'z4', name: 'Napkins on the table', art: 'table', kid: 'zoe', done: true, check: false},
];

interface Trade {
  id: string;
  from: string;
  to: string;
  why: string;
}

const TRADES: Trade[] = [
  {id: 't1', from: 'l5', to: 'm6', why: 'Leo wants to feed Pickle'},
  {id: 't2', from: 'l3', to: 'm5', why: 'Leo likes the tub, Maya doesn’t'},
];

const MARBLES_BEFORE = {maya: 15, leo: 11, zoe: 10};
const JAR_GOAL = 60;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOLD_MS = 900;

const TOKENS = {
  '--maya': 'light-dark(#C9285F, #FF7FA8)',
  '--maya-tint': 'light-dark(#FDE7EE, #3E1B29)',
  '--leo': 'light-dark(#1B62C9, #7DB1FF)',
  '--leo-tint': 'light-dark(#E3EEFD, #172B47)',
  '--zoe': 'light-dark(#A85800, #FFB454)',
  '--zoe-tint': 'light-dark(#FFEFD8, #3C2A11)',
  '--leaf': 'light-dark(#1E7A3E, #6FD391)',
  '--on-kid': 'light-dark(#FFFFFF, #15181A)',
  '--flame': 'light-dark(#C2410C, #FF9A5C)',
} as CSSProperties;

type Tab = 'today' | 'chart' | 'trades';

function kidOf(id: KidId): Kid {
  return KIDS.find(k => k.id === id) ?? KIDS[0];
}

// ============= SCREEN =============

export default function MobileChoreStreakChart() {
  const [tab, setTab] = useState<Tab>('today');
  const [kidId, setKidId] = useState<KidId>('maya');
  const [chores, setChores] = useState(CHORES);
  const [trades, setTrades] = useState(TRADES);
  const [making, setMaking] = useState(false);
  const [give, setGive] = useState<string | null>(null);
  const [want, setWant] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const kid = kidOf(kidId);
  const listOf = (id: KidId) => chores.filter(c => c.kid === id);
  const mine = listOf(kidId);
  const left = mine.filter(c => !c.done).length;
  const doneAll = chores.filter(c => c.done).length;
  const allDone = (id: KidId) => listOf(id).every(c => c.done);
  const streak = (k: Kid) => k.streak + (allDone(k.id) ? 1 : 0);
  const openTrades = trades.filter(t => [t.from, t.to].every(id => chores.find(c => c.id === id)?.done === false));
  const marbles = (id: KidId) => MARBLES_BEFORE[id] + listOf(id).filter(c => c.done).length;
  const inJar = KIDS.reduce((n, k) => n + marbles(k.id), 0);

  const setDone = (chore: Chore, done: boolean) => {
    const before = chores;
    setChores(now => now.map(c => (c.id === chore.id ? {...c, done} : c)));
    const finishes = done && listOf(chore.kid).every(c => c.done || c.id === chore.id);
    const who = kidOf(chore.kid);
    setToast({
      text: finishes ? \`\${who.name} is done for today. Day \${who.streak + 1}!\` : done ? \`\${chore.name}, done\` : \`\${chore.name} is back on the list\`,
      undo: () => setChores(before),
    });
  };

  const accept = (t: Trade) => {
    const before = chores;
    const a = chores.find(c => c.id === t.from);
    const b = chores.find(c => c.id === t.to);
    if (!a || !b) return;
    setChores(now => now.map(c => (c.id === a.id ? {...c, kid: b.kid} : c.id === b.id ? {...c, kid: a.kid} : c)));
    setTrades(now => now.filter(x => x.id !== t.id));
    setToast({
      text: \`\${kidOf(a.kid).name} and \${kidOf(b.kid).name} traded\`,
      undo: () => {
        setChores(before);
        setTrades(trades);
      },
    });
  };

  const giving = chores.find(c => c.id === give);
  const wanting = chores.find(c => c.id === want);
  const offer = () => {
    if (!giving || !wanting) return;
    setTrades(now => [...now, {id: \`t-\${now.length}-\${giving.id}\`, from: giving.id, to: wanting.id, why: \`\${kidOf(giving.kid).name} asked\`}]);
    setMaking(false);
    setToast({text: \`Asked \${kidOf(wanting.kid).name}. A grown-up has to say yes.\`});
  };

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll)} key={tab}>
          <header {...stylex.props(styles.head)}>
            <h1 {...stylex.props(styles.title)}>{tab === 'today' ? 'Saturday chores' : tab === 'chart' ? 'This week' : 'Trades'}</h1>
            <p {...stylex.props(styles.sub)}>
              {tab === 'today' ? \`\${doneAll} of \${chores.length} done around the house\` : null}
              {tab === 'chart' ? 'A star for every day with nothing left' : null}
              {tab === 'trades' ? (openTrades.length === 0 ? 'No one’s asking' : \`\${openTrades.length} waiting for a grown-up\`) : null}
            </p>
          </header>

          {tab === 'today' ? (
            <>
              <div role="radiogroup" aria-label="Kid" {...stylex.props(styles.kids)}>
                {KIDS.map(k => {
                  const list = listOf(k.id);
                  const on = k.id === kidId;
                  return (
                    <button key={k.id} type="button" role="radio" aria-checked={on} aria-label={\`\${k.name}, \${list.filter(c => c.done).length} of \${list.length} done\`} {...stylex.props(styles.kid)} onClick={() => setKidId(k.id)}>
                      <Ring kid={k} chores={list} on={on} />
                      <span {...stylex.props(styles.kidName, on && styles.kidNameOn)}>{k.name}</span>
                    </button>
                  );
                })}
              </div>

              <section aria-label={\`\${kid.name}’s chores\`} style={kidVars(kid.id)} {...stylex.props(styles.board)}>
                <div {...stylex.props(styles.boardHead)}>
                  <h2 {...stylex.props(styles.h2)}>{left === 0 ? \`\${kid.name} is all done\` : \`\${kid.name} has \${left} left\`}</h2>
                  <Streak days={streak(kid)} lit={allDone(kid.id)} />
                </div>
                <ul {...stylex.props(styles.list)}>
                  {mine.map((c, i) => <ChoreRow key={c.id} chore={c} tilt={((i * 37) % 17) - 8} onDone={done => setDone(c, done)} />)}
                </ul>
              </section>
            </>
          ) : null}

          {tab === 'chart' ? (
            <>
              <div {...stylex.props(styles.chart)} role="table" aria-label="Stars this week">
                <div role="row" {...stylex.props(styles.chartRow)}>
                  <span role="columnheader" {...stylex.props(styles.hidden)}>Kid</span><span aria-hidden="true" />
                  {DAYS.map((d, i) => <span key={d} role="columnheader" {...stylex.props(styles.day, i === 6 && styles.dayToday)}>{d}</span>)}
                </div>
                {KIDS.map((k, row) => (
                  <div key={k.id} role="row" style={kidVars(k.id)} {...stylex.props(styles.chartRow, styles.chartKid)}>
                    <span role="rowheader" {...stylex.props(styles.chartFace)}><Face kid={k} size={40} /><span {...stylex.props(styles.hidden)}>{k.name}</span></span>
                    {[...k.week, allDone(k.id) ? 's' : 'o'].map((mark, i) => <Mark key={i} mark={mark} tilt={((i * 29 + row * 13) % 23) - 11} today={i === 6} />)}
                  </div>
                ))}
              </div>
              <ul {...stylex.props(styles.streaks)}>
                {KIDS.map(k => (
                  <li key={k.id} style={kidVars(k.id)} {...stylex.props(styles.streakRow)}>
                    <span {...stylex.props(styles.streakName)}>{k.name}</span>
                    <span {...stylex.props(styles.streakNote)}>
                      {allDone(k.id) ? 'Today counts' : \`\${listOf(k.id).filter(c => !c.done).length} to go to keep it\`}
                      {k.week.includes('c') ? ', sick day skipped' : ''}
                    </span>
                    <Streak days={streak(k)} lit={allDone(k.id)} />
                  </li>
                ))}
              </ul>
              <section aria-label="Family jar" {...stylex.props(styles.jarRow)}>
                <Jar counts={KIDS.map(k => ({id: k.id, n: marbles(k.id)}))} />
                <div>
                  <h2 {...stylex.props(styles.h2)}>Pizza night</h2>
                  <p {...stylex.props(styles.jarCount)}>{inJar}<span {...stylex.props(styles.jarOf)}> of {JAR_GOAL}</span></p>
                  <p {...stylex.props(styles.sub)}>One marble per chore, from everyone.</p>
                </div>
              </section>
            </>
          ) : null}

          {tab === 'trades' ? (
            <div {...stylex.props(styles.tickets)}>
              {openTrades.length === 0 ? (
                <div {...stylex.props(styles.empty)}>
                  <Heading level={2}>Everyone’s keeping their own</Heading>
                  <p {...stylex.props(styles.sub)}>Two kids can trade any chores that aren’t done yet.</p>
                </div>
              ) : null}
              {openTrades.map(t => {
                const a = chores.find(c => c.id === t.from);
                const b = chores.find(c => c.id === t.to);
                if (!a || !b) return null;
                return (
                  <article key={t.id} {...stylex.props(styles.ticket)} aria-label={t.why}>
                    <div style={kidVars(a.kid)} {...stylex.props(styles.half)}>
                      <Sticker art={a.art} size={46} />
                      <span {...stylex.props(styles.halfText)}><b {...stylex.props(styles.halfKid)}>{kidOf(a.kid).name} gives</b>{a.name}</span>
                    </div>
                    <span {...stylex.props(styles.swapDot)} aria-hidden="true"><Icon icon={ArrowUpDownIcon} size="sm" /></span>
                    <div style={kidVars(b.kid)} {...stylex.props(styles.half, styles.halfLow)}>
                      <Sticker art={b.art} size={46} />
                      <span {...stylex.props(styles.halfText)}><b {...stylex.props(styles.halfKid)}>{kidOf(b.kid).name} gives</b>{b.name}</span>
                    </div>
                    <div {...stylex.props(styles.ticketFoot)}>
                      <button type="button" {...stylex.props(styles.no)} onClick={() => { const before = trades; setTrades(now => now.filter(x => x.id !== t.id)); setToast({text: 'Trade turned down', undo: () => setTrades(before)}); }}>No</button>
                      <button type="button" {...stylex.props(styles.yes)} onClick={() => accept(t)}>Yes, trade</button>
                    </div>
                  </article>
                );
              })}
              <button type="button" {...stylex.props(styles.ask)} onClick={() => { setGive(null); setWant(null); setMaking(true); }}>Ask for a trade</button>
            </div>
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

        <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
          {([['today', 'Today'], ['chart', 'Chart'], ['trades', 'Trades']] as [Tab, string][]).map(([id, name]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} {...stylex.props(styles.tab, tab === id && styles.tabOn)} onClick={() => { setTab(id); setToast(null); }}>
              <span {...stylex.props(styles.tabIcon)}><TabGlyph id={id} />{id === 'trades' && openTrades.length > 0 ? <span {...stylex.props(styles.badge)}>{openTrades.length}</span> : null}</span>
              {name}
            </button>
          ))}
        </nav>
      </main>

      <BottomSheet label="Ask for a trade" isOpen={making} onOpenChange={setMaking}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>{giving ? \`What does \${kidOf(giving.kid).name} want instead?\` : 'Which chore would you give away?'}</Heading>
          {chores.filter(c => !c.done && (giving ? c.kid !== giving.kid : true)).map(c => (
            <button key={c.id} type="button" aria-pressed={c.id === want} style={kidVars(c.kid)} {...stylex.props(styles.pick, c.id === want && styles.pickOn)} onClick={() => (giving ? setWant(c.id) : setGive(c.id))}>
              <Sticker art={c.art} size={40} />
              <span {...stylex.props(styles.halfText)}><b {...stylex.props(styles.halfKid)}>{kidOf(c.kid).name}</b>{c.name}</span>
            </button>
          ))}
          {giving ? (
            <div {...stylex.props(styles.ticketFoot, styles.sheetFoot)}>
              <button type="button" {...stylex.props(styles.no)} onClick={() => { setGive(null); setWant(null); }}>Back</button>
              <button type="button" disabled={!wanting} {...stylex.props(styles.yes, !wanting && styles.off)} onClick={offer}>Ask</button>
            </div>
          ) : null}
        </div>
      </BottomSheet>
    </div>
  );
}

function kidVars(id: KidId) {
  return {'--kid': \`var(--\${id})\`, '--kid-tint': \`var(--\${id}-tint)\`} as CSSProperties;
}

function ChoreRow({chore, tilt, onDone}: {chore: Chore; tilt: number; onDone: (done: boolean) => void}) {
  const [hold, setHold] = useState(0);
  const [hint, setHint] = useState(false);
  const frame = useRef(0);
  const started = useRef(0);
  /** The click that ends a finished hold must not undo it. */
  const held = useRef(false);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  const stop = () => {
    window.cancelAnimationFrame(frame.current);
    setHold(0);
  };
  const start = () => {
    held.current = false;
    if (!chore.check || chore.done) return;
    started.current = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - started.current) / HOLD_MS);
      setHold(p);
      if (p < 1) frame.current = window.requestAnimationFrame(step);
      else {
        setHold(0);
        setHint(false);
        held.current = true;
        onDone(true);
      }
    };
    frame.current = window.requestAnimationFrame(step);
  };

  return (
    <li>
      <button
        type="button"
        aria-pressed={chore.done}
        aria-label={\`\${chore.name}\${chore.check && !chore.done ? ', press and hold when a grown-up has looked' : ''}\`}
        {...stylex.props(styles.row)}
        onPointerDown={start}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={e => chore.check && e.preventDefault()}
        onClick={e => {
          if (held.current) held.current = false;
          else if (chore.done) onDone(false);
          else if (!chore.check || e.detail === 0) onDone(true);
          else setHint(true);
        }}>
        <span {...stylex.props(styles.slot)}>
          {chore.done ? (
            <span {...stylex.props(styles.stuck)} style={{rotate: \`\${tilt}deg\`}}><Sticker art={chore.art} size={52} /></span>
          ) : (
            <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
              <circle cx="26" cy="26" r="22" fill="var(--color-background-surface)" stroke="var(--kid)" strokeWidth="2" strokeDasharray="4 4.600" />
              {hold > 0 ? <circle cx="26" cy="26" r="22" fill="none" stroke="var(--kid)" strokeWidth="5" strokeLinecap="round" pathLength={1} strokeDasharray={\`\${hold} 1\`} transform="rotate(-90 26 26)" /> : null}
            </svg>
          )}
        </span>
        <span {...stylex.props(styles.rowText)}>
          <span {...stylex.props(styles.rowName, chore.done && styles.rowDone)}>{chore.name}</span>
          {chore.check && !chore.done ? <span {...stylex.props(styles.rowNote, hint && styles.rowHint)}><Icon icon={HandIcon} size="xsm" />{hint ? 'Keep holding until the ring closes' : 'Hold when a grown-up has looked'}</span> : null}
        </span>
      </button>
    </li>
  );
}

/** One arc per chore, so the ring shows how many there are as well as how many are left. */
function Ring({kid, chores, on}: {kid: Kid; chores: Chore[]; on: boolean}) {
  const n = chores.length;
  const sorted = [...chores].sort((a, b) => Number(b.done) - Number(a.done));
  const gap = 0.022;
  return (
    <span style={kidVars(kid.id)} {...stylex.props(styles.ring, on && styles.ringOn)}>
      <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
        {sorted.map((c, i) => (
          <circle key={i} cx="42" cy="42" r="38" fill="none" strokeWidth="6" strokeLinecap="butt" pathLength={1} stroke={c.done ? 'var(--kid)' : 'var(--color-border-emphasized)'} strokeDasharray={\`\${1 / n - gap} \${1 - 1 / n + gap}\`} transform={\`rotate(\${-90 + (i * 360) / n + (gap / 2) * 360} 42 42)\`} {...stylex.props(styles.arc)} />
        ))}
      </svg>
      <span {...stylex.props(styles.ringFace)}><Face kid={kid} size={60} /></span>
    </span>
  );
}

function Face({kid, size}: {kid: Kid; size: number}) {
  const {hair, skin, id} = kid;
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" {...stylex.props(styles.face)}>
      <rect width="60" height="60" fill={id === 'maya' ? '#F7B4CB' : id === 'leo' ? '#A9CBF7' : '#FFD08A'} />
      {id === 'maya' ? <path d="M14 54V26Q14 9 30 9t16 17v28z" fill={hair} /> : null}
      {id === 'zoe' ? <><circle cx="13" cy="24" r="8" fill={hair} /><circle cx="47" cy="24" r="8" fill={hair} /></> : null}
      <path d="M10 62q2-14 20-14t20 14z" fill={id === 'maya' ? '#C9285F' : id === 'leo' ? '#1B62C9' : '#D97A0B'} />
      <rect x="25" y="40" width="10" height="11" rx="4" fill={skin} />
      <circle cx="30" cy="30" r="14.500" fill={skin} />
      {id === 'maya' ? <path d="M15 30Q14 13 30 12.500T45 30Q40 27 37 19 30 27 15 30z" fill={hair} /> : null}
      {id === 'leo' ? <path d="M15 27q-1-7 3-10l2 1 2-5 4 2 4-5 4 4 5-2 1 5 4 1q3 3 1 9-4-6-9-6-13 1-21 6z" fill={hair} /> : null}
      {id === 'zoe' ? <path d="M15.500 28Q15 14 30 14t14.500 14Q38 20 30 20.500T15.500 28z" fill={hair} /> : null}
      <circle cx="24.500" cy="31" r="2" fill="#24140C" /><circle cx="35.500" cy="31" r="2" fill="#24140C" />
      <path d="M24 36.500q6 5.500 12 0" stroke="#24140C" strokeWidth="2" strokeLinecap="round" fill="none" />
      {id === 'leo' ? <><circle cx="24.500" cy="31" r="5" fill="none" stroke="#24140C" strokeWidth="1.500" /><circle cx="35.500" cy="31" r="5" fill="none" stroke="#24140C" strokeWidth="1.500" /></> : null}
    </svg>
  );
}

/** Die-cut sticker: white edge, kid's color, one drawing. */
function Sticker({art, size}: {art: Art; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" {...stylex.props(styles.sticker)}>
      <circle cx="26" cy="26" r="25" fill="#fff" />
      <circle cx="26" cy="26" r="21.500" fill="var(--kid)" />
      <g fill="var(--on-kid)" stroke="var(--on-kid)" strokeWidth="2.400" strokeLinejoin="round" strokeLinecap="round">
        {art === 'bed' ? <><path d="M12 18v18M12 31h28M40 36v-9q0-3-3-3H22v7" fill="none" /><rect x="14.500" y="24.500" width="5" height="4" rx="1.500" /></> : null}
        {art === 'dog' ? <><ellipse cx="26" cy="31" rx="6.500" ry="5.500" /><circle cx="16.500" cy="25" r="2.200" /><circle cx="22.500" cy="19" r="2.400" /><circle cx="29.500" cy="19" r="2.400" /><circle cx="35.500" cy="25" r="2.200" /></> : null}
        {art === 'plant' ? <><path d="M19 30h14l-2 8H21z" /><path d="M26 29V19" fill="none" /><path d="M26 22q-8 0-9-8 8 0 9 8zM26 19q1-7 9-7-1 8-9 7z" /></> : null}
        {art === 'dishes' ? <><circle cx="26" cy="26" r="11" fill="none" /><circle cx="26" cy="26" r="4.500" fill="none" /></> : null}
        {art === 'towel' ? <><path d="M15 21h22v5H15zM15 28h22v5H15z" /><path d="M15 17h22" fill="none" /></> : null}
        {art === 'tub' ? <><path d="M12 27h28q0 9-7 9H19q-7 0-7-9z" /><path d="M16 26v-9q0-3 3-3t3 3" fill="none" /><circle cx="30" cy="20" r="1.600" /><circle cx="35" cy="16.500" r="1" /></> : null}
        {art === 'table' ? <><path d="M18 14v8q0 3 2.500 3t2.500-3v-8M20.500 25v13" fill="none" /><path d="M32 38V14q-5 3-4 13h4" /></> : null}
        {art === 'recycle' ? <path d="M20 22l6-10 6 10M35 25l5 10H29M17 25l-5 10h11M26 12l-4 .5M40 35l-2-4M12 35l2-4" fill="none" /> : null}
        {art === 'vacuum' ? <><path d="M20 13q-5 0-5 5v16" fill="none" /><path d="M11 38h9l-1-5h-6z" /><circle cx="31" cy="31" r="7" /><path d="M20 13h4q7 0 7 11" fill="none" /></> : null}
        {art === 'toys' ? <><rect x="13" y="27" width="11" height="11" rx="1" /><rect x="28" y="27" width="11" height="11" rx="1" /><path d="M20 24l6-10 6 10z" /></> : null}
        {art === 'sock' ? <path d="M21 13h11v13q0 3-3 5l-7 6q-4 3-7-1t1-7l5-4z" /> : null}
        {art === 'mail' ? <><rect x="13" y="18" width="26" height="17" rx="2" fill="none" /><path d="M14 20l12 9 12-9" fill="none" /></> : null}
      </g>
    </svg>
  );
}

function Mark({mark, tilt, today}: {mark: string; tilt: number; today: boolean}) {
  const label = mark === 's' ? 'star' : mark === 'c' ? 'sick day' : mark === '-' ? 'missed' : 'not yet';
  return (
    <span role="cell" aria-label={label} {...stylex.props(styles.cell, today && styles.cellToday)}>
      {mark === 's' ? <svg key="s" width="34" height="34" viewBox="0 0 36 36" aria-hidden="true" style={{rotate: \`\${tilt}deg\`}} {...stylex.props(styles.star)}><path d="M18 3l4.300 9.300 10.200 1.200-7.500 7 2 10L18 25.500 9 30.500l2-10-7.500-7 10.200-1.200z" fill="var(--kid)" stroke="#fff" strokeWidth="3" strokeLinejoin="round" /></svg> : null}
      {mark === 'c' ? <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true"><g transform="rotate(-38 18 18)"><rect x="4" y="12" width="28" height="12" rx="6" fill="#E9B98C" stroke="#fff" strokeWidth="2" /><rect x="13" y="12.500" width="10" height="11" fill="#D79E69" /><path d="M16 16h.1M20 16h.1M16 20h.1M20 20h.1" stroke="#8C5A2C" strokeWidth="1.800" strokeLinecap="round" /></g></svg> : null}
      {mark === '-' ? <span {...stylex.props(styles.missed)} /> : null}
      {mark === 'o' ? <span {...stylex.props(styles.pending)} /> : null}
    </span>
  );
}

function Streak({days, lit}: {days: number; lit: boolean}) {
  return (
    <span {...stylex.props(styles.streak, lit && styles.streakLit)} aria-label={\`\${days} days in a row\`}>
      <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true"><path d="M9.500 1Q10 6 13.500 9T17 15q0 6.500-8 6.500T1 15q0-4 3-7 .5 3 2.500 3.500Q5.500 5 9.500 1z" fill="currentColor" />{lit ? <path d="M9 12q3.500 2.500 3.500 5 0 3-3.500 3t-3.500-3q0-2.500 3.500-5z" fill="#FFD35C" /> : null}</svg>
      <span key={days} {...stylex.props(styles.streakNumber)}>{days} days</span>
    </span>
  );
}

function Jar({counts}: {counts: {id: KidId; n: number}[]}) {
  const pool = counts.map(c => ({...c}));
  const marbles: KidId[] = [];
  while (pool.some(p => p.n > 0)) for (const p of pool) if (p.n-- > 0) marbles.push(p.id);
  const perRow = 8;
  return (
    <svg width="148" height="176" viewBox="0 0 148 176" role="img" aria-label={\`\${marbles.length} marbles in the jar\`}>
      <path d="M30 26h88q18 10 18 30v92q0 20-20 20H32q-20 0-20-20V56q0-20 18-30z" fill="var(--color-background-muted)" />
      {marbles.map((id, i) => {
        const row = Math.floor(i / perRow);
        const x = 24.500 + (i % perRow) * 14 + (row % 2 ? 1.500 : -0.500);
        const y = 158 - row * 13;
        return <g key={i}><circle cx={x} cy={y} r="6.800" fill={\`var(--\${id})\`} /><circle cx={x - 2.200} cy={y - 2.400} r="1.800" fill="#fff" opacity=".65" /></g>;
      })}
      <path d={\`M14 \${158 - (JAR_GOAL / perRow) * 13 + 4}h120\`} stroke="var(--color-text-primary)" strokeWidth="1.500" strokeDasharray="4 4" />
      <path d="M30 26h88q18 10 18 30v92q0 20-20 20H32q-20 0-20-20V56q0-20 18-30z" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="3" />
      <rect x="26" y="8" width="96" height="18" rx="5" fill="var(--leaf)" />
    </svg>
  );
}

function TabGlyph({id}: {id: Tab}) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {id === 'today' ? <><circle cx="13" cy="13" r="9.500" /><path d="M8.500 13.500l3 3 6-6.500" /></> : null}
      {id === 'chart' ? <path d="M13 3l3 6.500 7 .8-5.200 4.900 1.400 7L13 18.700l-6.200 3.500 1.400-7L3 10.300l7-.8z" /> : null}
      {id === 'trades' ? <path d="M4 9h16M16 5l4 4-4 4M22 17H6M10 13l-4 4 4 4" /> : null}
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const calm = '@media (prefers-reduced-motion: reduce)';
const slap = stylex.keyframes({'0%': {transform: 'scale(1.9) rotate(-14deg)', opacity: 0}, '55%': {transform: 'scale(.9)', opacity: 1}, '100%': {transform: 'none'}});
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const tick = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-8px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', paddingBottom: '24px'},
  head: {paddingInline: '20px', paddingTop: '18px'},
  title: {margin: 0, fontSize: '32px', lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.02em'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  hidden: {position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)'},
  kids: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', paddingInline: '12px', paddingTop: '18px', paddingBottom: '16px'},
  kid: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: 0, borderWidth: 0, borderRadius: '20px', backgroundColor: 'transparent', color: 'inherit', cursor: 'pointer', ...focus},
  kidName: {fontSize: '15px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  kidNameOn: {fontWeight: 700, color: 'var(--color-text-primary)'},
  ring: {position: 'relative', display: 'grid', placeItems: 'center', width: '84px', height: '84px', opacity: 0.62, transform: 'scale(.86)', transitionProperty: 'transform, opacity', transitionDuration: {default: '260ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.9,.3,1.200)'},
  ringOn: {opacity: 1, transform: 'none'},
  ringFace: {position: 'absolute', inset: '12px'},
  arc: {transitionProperty: 'stroke', transitionDuration: '300ms'},
  face: {display: 'block', borderRadius: '50%'},
  board: {backgroundColor: 'var(--kid-tint)', paddingTop: '16px', paddingBottom: '10px'},
  boardHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '20px', paddingBottom: '6px'},
  h2: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  row: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '64px', paddingBlock: '4px', paddingInline: '18px', borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'pan-y', userSelect: 'none', WebkitTouchCallout: 'none', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  slot: {display: 'grid', placeItems: 'center', width: '52px', height: '52px', flexShrink: 0},
  stuck: {display: 'block', height: '52px', animationName: {default: slap, [calm]: 'none'}, animationDuration: '340ms', animationTimingFunction: 'cubic-bezier(.3,.8,.4,1)'},
  sticker: {display: 'block', flexShrink: 0, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.28))'},
  rowText: {display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0},
  rowName: {fontSize: '18px', lineHeight: '24px', fontWeight: 600},
  rowDone: {color: 'var(--color-text-secondary)', fontWeight: 500},
  rowNote: {display: 'flex', alignItems: 'center', gap: '5px', fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  rowHint: {color: 'var(--kid)', fontWeight: 600},
  streak: {display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--color-text-secondary)', fontSize: '16px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  streakLit: {color: 'var(--flame)'},
  streakNumber: {display: 'inline-block', animationName: {default: tick, [calm]: 'none'}, animationDuration: '260ms'},
  chart: {marginTop: '16px', paddingInline: '10px'},
  chartRow: {position: 'relative', display: 'grid', gridTemplateColumns: '52px repeat(7, minmax(0, 1fr))', alignItems: 'center'},
  chartKid: {height: '64px', borderRadius: '16px', backgroundColor: 'var(--kid-tint)', marginBottom: '8px'},
  chartFace: {display: 'grid', placeItems: 'center'},
  day: {textAlign: 'center', fontSize: '13px', lineHeight: '28px', color: 'var(--color-text-secondary)'},
  dayToday: {color: 'var(--color-text-primary)', fontWeight: 750},
  cell: {display: 'grid', placeItems: 'center', height: '100%'},
  cellToday: {borderInlineStartWidth: '2px', borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--color-background-surface)'},
  star: {filter: 'drop-shadow(0 1px 1.500px rgba(0,0,0,.25))', animationName: {default: slap, [calm]: 'none'}, animationDuration: '320ms'},
  missed: {width: '14px', height: '3px', borderRadius: '2px', backgroundColor: 'var(--color-text-secondary)', opacity: 0.6},
  pending: {width: '24px', height: '24px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--kid)'},
  streaks: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '20px', paddingTop: '8px'},
  streakRow: {display: 'flex', alignItems: 'center', gap: '10px', minHeight: '48px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  streakName: {width: '44px', fontSize: '16px', fontWeight: 650},
  streakNote: {flex: 1, minWidth: 0, fontSize: '14px', color: 'var(--color-text-secondary)'},
  jarRow: {display: 'flex', alignItems: 'center', gap: '22px', paddingInline: '20px', paddingTop: '24px'},
  jarCount: {margin: 0, fontSize: '40px', lineHeight: '48px', fontWeight: 750, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  jarOf: {fontSize: '18px', fontWeight: 500, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  tickets: {display: 'flex', flexDirection: 'column', gap: '16px', paddingInline: '16px', paddingTop: '18px'},
  ticket: {position: 'relative', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  half: {display: 'flex', alignItems: 'center', gap: '14px', height: '78px', paddingInline: '16px', backgroundColor: 'var(--kid-tint)'},
  halfLow: {borderTopWidth: '2px', borderTopStyle: 'dashed', borderTopColor: 'var(--color-background-surface)'},
  halfText: {display: 'flex', flexDirection: 'column', fontSize: '17px', lineHeight: '23px', fontWeight: 550},
  halfKid: {fontSize: '14px', lineHeight: '19px', fontWeight: 650, color: 'var(--kid)'},
  swapDot: {position: 'absolute', right: '20px', top: '58px', display: 'grid', placeItems: 'center', width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  ticketFoot: {display: 'flex', gap: '10px', padding: '12px'},
  sheetFoot: {paddingInline: 0, paddingBottom: 0},
  no: {flex: 1, height: '48px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 650, cursor: 'pointer', ...focus},
  yes: {flex: 2, height: '48px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'var(--leaf)', color: 'var(--on-kid)', fontSize: '16px', fontWeight: 700, cursor: 'pointer', ...focus},
  off: {opacity: 0.4, cursor: 'default'},
  ask: {height: '52px', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)', borderRadius: '18px', backgroundColor: 'transparent', color: 'inherit', fontSize: '16px', fontWeight: 650, cursor: 'pointer', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '6px', paddingBottom: '8px'},
  pick: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '62px', paddingInline: '10px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', ...focus},
  pickOn: {backgroundColor: 'var(--kid-tint)', boxShadow: 'inset 0 0 0 2px var(--kid)'},
  empty: {paddingBlock: '56px 24px', textAlign: 'center'},
  toastDock: {position: 'relative', height: 0, zIndex: 3},
  toast: {position: 'absolute', bottom: '10px', insetInline: '12px', display: 'flex', alignItems: 'center', minHeight: '50px', paddingInline: '18px 6px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', animationName: rise, animationDuration: '220ms'},
  toastText: {flex: 1, fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '14px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 750, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '68px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--leaf)', fontWeight: 700},
  tabIcon: {position: 'relative', display: 'flex'},
  badge: {position: 'absolute', top: '-4px', left: '17px', minWidth: '18px', height: '18px', borderRadius: '9px', backgroundColor: 'var(--leaf)', color: 'var(--on-kid)', fontSize: '11px', lineHeight: '18px', fontWeight: 750, textAlign: 'center'},
});
`;export{e as default};