var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pitchloft: brand offers for one creator, each measured against their own rates.
 *
 * Frame: one phone column. Month bar | list or open pitch | tab bar. An open
 * pitch covers the column, with its price line and answer buttons at the bottom.
 *
 * The price line is the center of the app. It puts four numbers on one scale:
 * what the brand offered, what the creator charges, what the brand has paid
 * people like them, and the price being asked for. Dragging the last one
 * rewrites the reply and shows what the month would come to.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page.
 *
 * Container policy: rows on a plain page. The letter is the only paper.
 *
 * Fixture policy: six fixed pitches and two booked deals, July. No clocks.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CalendarCheckIcon, ChevronLeftIcon, ChevronRightIcon, InboxIcon, MinusIcon, PlusIcon, TagIcon} from 'lucide-react';

// ============= MONEY =============

type Item = 'reel' | 'story' | 'photo' | 'rights';

const ITEMS: {id: Item; name: string; many: string; note: string; step: number}[] = [
  {id: 'reel', name: 'Reel', many: 'Reels', note: 'Up to 60 seconds', step: 50},
  {id: 'photo', name: 'Photo post', many: 'Photo posts', note: 'Up to five pictures', step: 25},
  {id: 'story', name: 'Story', many: 'Stories', note: 'With a link', step: 25},
  {id: 'rights', name: 'Ad rights, 30 days', many: 'Ad rights, 30 days', note: 'Runs as their own ad', step: 25},
];

type Status = 'new' | 'countered' | 'booked' | 'declined';
type Logo = 'lumira' | 'trail' | 'brew' | 'zenda' | 'quant' | 'glow' | 'harlow' | 'fern';

interface Pitch {
  id: string;
  brand: string;
  logo: Logo;
  color: string;
  person: string;
  letter: string;
  wants: Partial<Record<Item, number>>;
  offer: number;
  /** What this brand has paid creators of the same size. */
  paid: [number, number];
  status: Status;
  asked: number | null;
  when: string;
}

const PITCHES: Pitch[] = [
  {id: 'lumira', brand: 'Lumira', logo: 'lumira', color: '#C9650B', person: 'Priya', letter: 'Your desk tour is why half our team bought a lamp. Would you film the new clip-on model where you work?', wants: {reel: 1}, offer: 1350, paid: [1100, 1700], status: 'new', asked: null, when: 'Film by July 20'},
  {id: 'trail', brand: 'TrailKit', logo: 'trail', color: '#2F6B3A', person: 'Owen', letter: 'We have a 20 liter pack coming in August. Could you take it on a weekend you’d be doing anyway?', wants: {photo: 1, story: 2}, offer: 1050, paid: [800, 1300], status: 'new', asked: null, when: 'Post in August'},
  {id: 'brew', brand: 'Brewtide', logo: 'brew', color: '#1E4E79', person: 'Dana', letter: 'Cold brew, but for people who hate cold brew. We’d love a recipe reel plus one story when it goes live.', wants: {reel: 1, story: 1}, offer: 1050, paid: [900, 1600], status: 'new', asked: null, when: 'Post by July 25'},
  {id: 'zenda', brand: 'Zenda Mats', logo: 'zenda', color: '#6A4C93', person: 'Lucy', letter: 'One photo of the cork mat in your space. We’d like to run it as an ad for a month.', wants: {photo: 1, rights: 1}, offer: 700, paid: [600, 950], status: 'new', asked: null, when: 'Any time in July'},
  {id: 'quant', brand: 'Quantiq', logo: 'quant', color: '#B3261E', person: 'Marketing', letter: 'Hi creator! We are onboarding top talent for our budgeting app launch. Script attached.', wants: {reel: 1, story: 3, rights: 1}, offer: 1100, paid: [800, 1250], status: 'new', asked: null, when: 'Post by July 11'},
  {id: 'glow', brand: 'GlowPop', logo: 'glow', color: '#C2407A', person: 'Team GlowPop', letter: 'We’d send you the full serum line ($180 value) plus a small fee for one post.', wants: {photo: 1}, offer: 150, paid: [0, 300], status: 'new', asked: null, when: 'Any time'},
];

const BOOKED = [
  {id: 'harlow', brand: 'Harlow Mugs', logo: 'harlow' as Logo, color: '#8A5A2B', amount: 1400, due: 'Reel due Thursday, July 9'},
  {id: 'fern', brand: 'Fernway', logo: 'fern' as Logo, color: '#3B7A57', amount: 2200, due: 'Two reels due July 18'},
];

const GOAL = 9000;

function money(n: number) {
  return \`$\${Math.round(n).toLocaleString('en-US')}\`;
}

type Rates = Record<Item, number>;

function worth(p: Pitch, rates: Rates) {
  return ITEMS.reduce((sum, i) => sum + (p.wants[i.id] ?? 0) * rates[i.id], 0);
}

function wantsText(p: Pitch) {
  return ITEMS.filter(i => p.wants[i.id])
    .map(i => (i.id === 'rights' ? 'ad rights' : \`\${p.wants[i.id]} \${((p.wants[i.id] ?? 0) > 1 ? i.many : i.name).toLowerCase()}\`))
    .join(', ');
}

/** How likely the ask is to land, going by what the brand has paid before. */
function chance(ask: number, p: Pitch) {
  if (ask <= p.offer) return 'They’ve already offered this';
  if (ask <= p.paid[1]) return 'Inside what they’ve paid before';
  if (ask <= p.paid[1] * 1.2) return 'A little more than they’ve ever paid';
  return 'Well past anything they’ve paid';
}

const TOKENS = {
  '--p': 'light-dark(#74285F, #EBA3D6)',
  '--p-on': 'light-dark(#FFFFFF, #2B0B22)',
  '--p-tint': 'light-dark(#F8E9F4, #3A1D32)',
  '--over': 'light-dark(#157347, #6ED6A0)',
  '--under': 'light-dark(#A8380F, #FF9C75)',
  '--letter': 'light-dark(#FFFFFF, #202327)',
} as CSSProperties;

type Tab = 'pitches' | 'booked' | 'rates';

// ============= SCREEN =============

export default function MobileCollabPitchInbox() {
  const [tab, setTab] = useState<Tab>('pitches');
  const [pitches, setPitches] = useState(PITCHES);
  const [rates, setRates] = useState<Rates>({reel: 1200, photo: 600, story: 250, rights: 300});
  const [openId, setOpenId] = useState<string | null>(null);
  const [ask, setAsk] = useState(0);
  const [toast, setToast] = useState<{text: string; undo: Pitch[]} | null>(null);

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const open = pitches.find(p => p.id === openId);
  const fresh = pitches.filter(p => p.status === 'new');
  const countered = pitches.filter(p => p.status === 'countered');
  const won = pitches.filter(p => p.status === 'booked');
  const booked = BOOKED.reduce((n, b) => n + b.amount, 0) + won.reduce((n, p) => n + (p.asked ?? p.offer), 0);
  const waiting = countered.reduce((n, p) => n + (p.asked ?? 0), 0);
  const maybe = open && open.status === 'new' ? ask : 0;

  const groups = [
    {name: 'Good as they are', list: fresh.filter(p => p.offer >= worth(p, rates) * 0.95)},
    {name: 'Worth asking for more', list: fresh.filter(p => p.offer < worth(p, rates) * 0.95 && p.paid[1] >= worth(p, rates) * 0.95)},
    {name: 'They don’t pay your rate', list: fresh.filter(p => p.offer < worth(p, rates) * 0.95 && p.paid[1] < worth(p, rates) * 0.95)},
  ].filter(g => g.list.length > 0);

  const show = (p: Pitch) => {
    setOpenId(p.id);
    setAsk(p.asked ?? Math.max(p.offer, worth(p, rates)));
    setToast(null);
  };

  const answer = (p: Pitch, status: Status, asked: number | null, text: string) => {
    setToast({text, undo: pitches});
    setPitches(now => now.map(x => (x.id === p.id ? {...x, status, asked} : x)));
    setOpenId(null);
  };

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <Month booked={booked} waiting={waiting} maybe={maybe} />

        <div {...stylex.props(styles.scroll)} key={tab}>
          <h1 {...stylex.props(styles.title)}>{tab === 'pitches' ? 'Pitches' : tab === 'booked' ? 'Booked' : 'What you charge'}</h1>

          {tab === 'pitches' && fresh.length === 0 && countered.length === 0 ? (
            <div {...stylex.props(styles.empty)}><Heading level={2}>All answered</Heading><p {...stylex.props(styles.quiet)}>New offers land here.</p></div>
          ) : null}
          {tab === 'pitches'
            ? groups.map(g => (
                <section key={g.name} aria-label={g.name}>
                  <h2 {...stylex.props(styles.group)}>{g.name}</h2>
                  {g.list.map(p => <Row key={p.id} pitch={p} rate={worth(p, rates)} onOpen={() => show(p)} />)}
                </section>
              ))
            : null}
          {tab === 'pitches' && countered.length > 0 ? (
            <section aria-label="Waiting to hear back">
              <h2 {...stylex.props(styles.group)}>Waiting to hear back</h2>
              {countered.map(p => <Row key={p.id} pitch={p} rate={worth(p, rates)} onOpen={() => show(p)} />)}
            </section>
          ) : null}

          {tab === 'booked' ? (
            <ul {...stylex.props(styles.list)}>
              {[...BOOKED, ...won.map(p => ({id: p.id, brand: p.brand, logo: p.logo, color: p.color, amount: p.asked ?? p.offer, due: \`\${wantsText(p)}. \${p.when}\`}))].map(b => (
                <li key={b.id} {...stylex.props(styles.row, styles.rowStill)}>
                  <Mark logo={b.logo} color={b.color} />
                  <span {...stylex.props(styles.rowText)}><span {...stylex.props(styles.brand)}>{b.brand}</span><span {...stylex.props(styles.quiet)}>{b.due}</span></span>
                  <span {...stylex.props(styles.amount)}>{money(b.amount)}</span>
                </li>
              ))}
              {countered.map(p => (
                <li key={p.id} {...stylex.props(styles.row, styles.rowStill)}>
                  <Mark logo={p.logo} color={p.color} />
                  <span {...stylex.props(styles.rowText)}><span {...stylex.props(styles.brand)}>{p.brand}</span><span {...stylex.props(styles.quiet)}>Not yet. You asked for {money(p.asked ?? 0)}.</span></span>
                  <button type="button" {...stylex.props(styles.pill)} onClick={() => answer(p, 'booked', p.asked, \`\${p.brand} is booked at \${money(p.asked ?? 0)}\`)}>They said yes</button>
                </li>
              ))}
            </ul>
          ) : null}

          {tab === 'rates' ? (
            <>
              <ul {...stylex.props(styles.list)}>
                {ITEMS.map(i => (
                  <li key={i.id} {...stylex.props(styles.rate)}>
                    <span {...stylex.props(styles.rowText)}><span {...stylex.props(styles.brand)}>{i.name}</span><span {...stylex.props(styles.quiet)}>{i.note}</span></span>
                    <span {...stylex.props(styles.stepper)}>
                      <button type="button" aria-label={\`Lower \${i.name}\`} disabled={rates[i.id] <= i.step} {...stylex.props(styles.round)} onClick={() => setRates(r => ({...r, [i.id]: r[i.id] - i.step}))}><Icon icon={MinusIcon} size="sm" /></button>
                      <span {...stylex.props(styles.rateValue)}>{money(rates[i.id])}</span>
                      <button type="button" aria-label={\`Raise \${i.name}\`} {...stylex.props(styles.round)} onClick={() => setRates(r => ({...r, [i.id]: r[i.id] + i.step}))}><Icon icon={PlusIcon} size="sm" /></button>
                    </span>
                  </li>
                ))}
              </ul>
              <p {...stylex.props(styles.ratesNote)}>
                {groups.map(g => \`\${g.list.length} \${g.name.toLowerCase().replace('they don’t', 'that won’t')}\`).join(', ')}. Changing a price sorts your pitches again.
              </p>
            </>
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast && !open ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { setPitches(toast.undo); setToast(null); }}>Undo</button>
            </div>
          ) : null}
        </div>

        <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
          {([['pitches', 'Pitches', InboxIcon], ['booked', 'Booked', CalendarCheckIcon], ['rates', 'Rates', TagIcon]] as [Tab, string, typeof InboxIcon][]).map(([id, name, icon]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} {...stylex.props(styles.tab, tab === id && styles.tabOn)} onClick={() => setTab(id)}>
              <span {...stylex.props(styles.tabIcon)}><Icon icon={icon} size="lg" />{id === 'pitches' && fresh.length > 0 ? <span {...stylex.props(styles.badge)}>{fresh.length}</span> : null}</span>
              {name}
            </button>
          ))}
        </nav>

        {open ? (
          <section role="dialog" aria-label={\`\${open.brand} pitch\`} {...stylex.props(styles.sheet)} onKeyDown={e => { if (e.key === 'Escape') setOpenId(null); }}>
            <Month booked={booked} waiting={waiting - (open.status === 'countered' ? open.asked ?? 0 : 0)} maybe={ask} />
            <div {...stylex.props(styles.sheetBar)}>
              <IconButton label="Back to pitches" variant="ghost" icon={<Icon icon={ChevronLeftIcon} />} style={{width: 44, height: 44}} onClick={() => setOpenId(null)} />
              <Mark logo={open.logo} color={open.color} />
              <span {...stylex.props(styles.rowText)}><h2 {...stylex.props(styles.sheetTitle)}>{open.brand}</h2><span {...stylex.props(styles.quiet)}>{open.when}</span></span>
            </div>
            <div {...stylex.props(styles.sheetScroll)}>
              <blockquote {...stylex.props(styles.letter)}>
                <p {...stylex.props(styles.letterText)}>{open.letter}</p>
                <footer {...stylex.props(styles.quiet)}>{open.person}</footer>
              </blockquote>
              <table {...stylex.props(styles.bill)}>
                <caption {...stylex.props(styles.hidden)}>What they want, at your rates</caption>
                <tbody>
                  {ITEMS.filter(i => open.wants[i.id]).map(i => {
                    const n = open.wants[i.id] ?? 0;
                    return (
                      <tr key={i.id}>
                        <th scope="row" {...stylex.props(styles.billName)}>{n > 1 ? \`\${n} \${i.many.toLowerCase()}\` : i.name}</th>
                        <td {...stylex.props(styles.billPrice)}>{money(n * rates[i.id])}</td>
                      </tr>
                    );
                  })}
                  <tr><th scope="row" {...stylex.props(styles.billName, styles.billTotal)}>Your price</th><td {...stylex.props(styles.billPrice, styles.billTotal)}>{money(worth(open, rates))}</td></tr>
                </tbody>
              </table>
            </div>
            <div {...stylex.props(styles.deal)}>
              <div {...stylex.props(styles.askRow)}>
                <button type="button" aria-label="Ask for $25 less" {...stylex.props(styles.round)} disabled={ask <= open.offer} onClick={() => setAsk(a => Math.max(open.offer, a - 25))}><Icon icon={MinusIcon} size="sm" /></button>
                <span {...stylex.props(styles.askBlock)} aria-live="polite">
                  <span {...stylex.props(styles.askPrice)}>{money(ask)}</span>
                  <span {...stylex.props(styles.quiet)}>{chance(ask, open)}</span>
                </span>
                <button type="button" aria-label="Ask for $25 more" {...stylex.props(styles.round)} onClick={() => setAsk(a => Math.min(scaleOf(open, worth(open, rates))[1], a + 25))}><Icon icon={PlusIcon} size="sm" /></button>
              </div>
              <PriceLine pitch={open} rate={worth(open, rates)} ask={ask} onAsk={setAsk} />
              <div {...stylex.props(styles.answers)}>
                <button type="button" {...stylex.props(styles.no)} onClick={() => answer(open, 'declined', null, \`Passed on \${open.brand}\`)}>Pass</button>
                {ask <= open.offer ? (
                  <button type="button" {...stylex.props(styles.yes)} onClick={() => answer(open, 'booked', null, \`\${open.brand} is booked at \${money(open.offer)}\`)}>Accept {money(open.offer)}</button>
                ) : (
                  <button type="button" {...stylex.props(styles.yes)} onClick={() => answer(open, 'countered', ask, \`Asked \${open.brand} for \${money(ask)}\`)}>Ask for {money(ask)}</button>
                )}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

/** The month so far, on every screen. Striped is asked for, outlined is what the open pitch would add. */
function Month({booked, waiting, maybe}: {booked: number; waiting: number; maybe: number}) {
  const pct = (n: number) => \`\${(n / GOAL) * 100}%\`;
  const total = booked + waiting + maybe;
  return (
    <header {...stylex.props(styles.month)}>
      <div {...stylex.props(styles.monthTop)}>
        <span><b {...stylex.props(styles.monthNumber)}>{money(booked)}</b> booked in July</span>
        <span {...stylex.props(styles.quiet)}>{maybe > 0 || waiting > 0 ? \`\${money(total)} if \${maybe > 0 ? 'this lands' : 'they agree'}\` : \`Goal \${money(GOAL)}\`}</span>
      </div>
      <div {...stylex.props(styles.track)} role="img" aria-label={\`\${money(booked)} booked, \${money(waiting)} waiting, goal \${money(GOAL)}\`}>
        <span {...stylex.props(styles.fill)} style={{width: pct(Math.min(GOAL, booked))}} />
        <span {...stylex.props(styles.fill, styles.fillWaiting)} style={{width: pct(waiting)}} />
        <span {...stylex.props(styles.fill, styles.fillMaybe, maybe > 0 && styles.fillMaybeOn)} style={{width: pct(maybe)}} />
      </div>
    </header>
  );
}

function Row({pitch: p, rate, onOpen}: {pitch: Pitch; rate: number; onOpen: () => void}) {
  const price = p.asked ?? p.offer;
  const gap = p.offer - rate;
  return (
    <button type="button" {...stylex.props(styles.row)} onClick={onOpen}>
      <Mark logo={p.logo} color={p.color} />
      <span {...stylex.props(styles.rowText)}>
        <span {...stylex.props(styles.rowTop)}><span {...stylex.props(styles.brand)}>{p.brand}</span><span {...stylex.props(styles.amount)}>{money(price)}</span></span>
        <span {...stylex.props(styles.rowTop)}>
          <span {...stylex.props(styles.quiet, styles.clip)}>{wantsText(p)}</span>
          <span {...stylex.props(styles.gap, gap >= 0 ? styles.gapOver : styles.gapUnder)}>
            {p.asked ? \`they said \${money(p.offer)}\` : gap === 0 ? 'your rate' : gap > 0 ? \`\${money(gap)} over\` : \`\${money(-gap)} under\`}
          </span>
        </span>
      </span>
      <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
    </button>
  );
}

function scaleOf(p: Pitch, rate: number): [number, number] {
  const low = Math.min(p.offer, p.paid[0], rate);
  const high = Math.max(p.offer, p.paid[1], rate);
  const pad = Math.max(100, (high - low) * 0.18);
  return [Math.max(0, Math.floor((low - pad) / 50) * 50), Math.ceil((high + pad) / 50) * 50];
}

function PriceLine({pitch: p, rate, ask, onAsk}: {pitch: Pitch; rate: number; ask: number; onAsk: (n: number) => void}) {
  const track = useRef<HTMLDivElement>(null);
  const [low, high] = scaleOf(p, rate);
  const at = (n: number) => \`\${((n - low) / (high - low)) * 100}%\`;
  const fromPointer = (e: PointerEvent) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    const raw = low + ((e.clientX - r.left) / r.width) * (high - low);
    const snapped = Math.abs(raw - rate) < (high - low) * 0.025 ? rate : Math.round(raw / 25) * 25;
    onAsk(Math.max(p.offer, Math.min(high, snapped)));
  };
  // Keep the two labels under the line from running into each other.
  const close = Math.abs(rate - p.offer) / (high - low) < 0.3;
  const rateRight = rate >= p.offer;
  return (
    <div {...stylex.props(styles.line)}>
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label="What to ask for"
        aria-valuemin={p.offer}
        aria-valuemax={high}
        aria-valuenow={ask}
        aria-valuetext={\`\${money(ask)}. \${chance(ask, p)}\`}
        {...stylex.props(styles.lineHit)}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e); }}
        onKeyDown={e => {
          const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 25 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -25 : 0;
          if (step === 0) return;
          e.preventDefault();
          onAsk(Math.max(p.offer, Math.min(high, ask + step)));
        }}>
        <span {...stylex.props(styles.lineBase)} />
        <span {...stylex.props(styles.paid)} style={{left: at(p.paid[0]), right: \`calc(100% - \${at(p.paid[1])})\`}} />
        <span {...stylex.props(styles.tickMark)} style={{left: at(p.offer)}} />
        <span {...stylex.props(styles.tickMark)} style={{left: at(rate)}} />
        <span {...stylex.props(styles.knob)} style={{left: at(ask)}} />
      </div>
      <div {...stylex.props(styles.lineLabels)}>
        <span {...stylex.props(styles.lineLabel, close && (rateRight ? styles.labelBefore : styles.labelAfter))} style={{left: at(p.offer)}}>Offer<b>{money(p.offer)}</b></span>
        <span {...stylex.props(styles.lineLabel, close && (rateRight ? styles.labelAfter : styles.labelBefore))} style={{left: at(rate)}}>Your rate<b>{money(rate)}</b></span>
      </div>
      <p {...stylex.props(styles.paidNote)}><span {...stylex.props(styles.paidKey)} />{p.brand} has paid {money(p.paid[0])} to {money(p.paid[1])}</p>
    </div>
  );
}

function Mark({logo, color}: {logo: Logo; color: string}) {
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true" {...stylex.props(styles.logo)}>
      <rect width="46" height="46" rx="12" fill={color} />
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {logo === 'lumira' ? <><path d="M14 24a9 9 0 0 1 18 0z" fill="#fff" /><path d="M23 15v-5M23 30v4" /><circle cx="23" cy="29" r="2" fill="#FFD98A" stroke="none" /></> : null}
        {logo === 'trail' ? <path d="M9 33l9-16 6 10 4-6 9 12zM18 17l0-7 6 3-6 3" /> : null}
        {logo === 'brew' ? <><path d="M15 13h16l-2 21H17z" /><path d="M16 21q4 4 7 0t7 0" /></> : null}
        {logo === 'zenda' ? <><circle cx="17" cy="23" r="7" /><circle cx="17" cy="23" r="2" fill="#fff" stroke="none" /><path d="M17 30h20" /></> : null}
        {logo === 'quant' ? <><circle cx="22" cy="22" r="10" /><path d="M26 27l8 8" /></> : null}
        {logo === 'glow' ? <path d="M23 10q9 12 9 17a9 9 0 0 1-18 0q0-5 9-17z" /> : null}
        {logo === 'harlow' ? <><path d="M12 15h17v13q0 5-5 5h-7q-5 0-5-5z" /><path d="M29 19h4q3 0 3 4t-7 5" /></> : null}
        {logo === 'fern' ? <path d="M23 36V11M23 18q-7 0-9-6M23 18q7 0 9-6M23 26q-8 0-10-6M23 26q8 0 10-6M23 33q-5 0-7-5M23 33q5 0 7-5" /> : null}
      </g>
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const calm = '@media (prefers-reduced-motion: reduce)';
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const push = stylex.keyframes({from: {transform: 'translateX(100%)'}, to: {transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  hidden: {position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)'},
  month: {flexShrink: 0, paddingInline: '16px', paddingTop: '14px', paddingBottom: '14px', backgroundColor: 'var(--p-tint)'},
  monthTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: '8px', fontSize: '15px'},
  monthNumber: {fontSize: '20px', fontWeight: 750, letterSpacing: '-0.01em'},
  track: {display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  fill: {backgroundColor: 'var(--p)', transitionProperty: 'width', transitionDuration: {default: '320ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  fillWaiting: {backgroundColor: 'transparent', backgroundImage: 'repeating-linear-gradient(115deg, var(--p) 0 3px, transparent 3px 6px)'},
  fillMaybe: {backgroundColor: 'transparent', boxSizing: 'border-box'},
  fillMaybeOn: {borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--p)', borderRadius: '0 6px 6px 0'},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', paddingBottom: '76px'},
  title: {margin: 0, paddingInline: '16px', paddingTop: '18px', fontSize: '32px', lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.02em'},
  group: {margin: 0, paddingInline: '16px', paddingTop: '18px', paddingBottom: '4px', fontSize: '15px', lineHeight: '20px', fontWeight: 650, color: 'var(--color-text-secondary)'},
  list: {margin: 0, padding: 0, paddingTop: '10px', listStyleType: 'none'},
  row: {display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '72px', boxSizing: 'border-box', paddingInline: '16px 10px', paddingBlock: '10px', borderWidth: 0, backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  rowStill: {cursor: 'default', paddingInlineEnd: '16px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  logo: {display: 'block', flexShrink: 0},
  rowText: {display: 'flex', flexDirection: 'column', gap: '1px', flex: 1, minWidth: 0},
  rowTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px'},
  brand: {fontSize: '17px', lineHeight: '23px', fontWeight: 650},
  quiet: {margin: 0, fontSize: '14px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  amount: {fontSize: '17px', lineHeight: '23px', fontWeight: 650},
  gap: {flexShrink: 0, fontSize: '14px', lineHeight: '20px', fontWeight: 550},
  gapOver: {color: 'var(--over)'},
  gapUnder: {color: 'var(--under)'},
  pill: {height: '44px', paddingInline: '14px', flexShrink: 0, borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--p-tint)', color: 'var(--p)', fontSize: '14px', fontWeight: 650, cursor: 'pointer', ...focus},
  rate: {display: 'flex', alignItems: 'center', gap: '10px', minHeight: '78px', paddingInline: '16px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  stepper: {display: 'flex', alignItems: 'center', gap: '4px'},
  round: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'var(--color-background-muted)', color: 'inherit', cursor: 'pointer', opacity: {default: 1, ':disabled': 0.4}, transform: {default: 'none', ':active': 'scale(.94)'}, ...focus},
  rateValue: {width: '64px', textAlign: 'center', fontSize: '18px', fontWeight: 700},
  ratesNote: {margin: 0, padding: '16px', fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', paddingTop: '120px'},
  toastDock: {position: 'relative', height: 0, zIndex: 2},
  toast: {position: 'absolute', bottom: '10px', insetInline: '12px', display: 'flex', alignItems: 'center', minHeight: '50px', paddingInline: '18px 6px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', animationName: rise, animationDuration: '220ms'},
  toastText: {flex: 1, fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '14px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 750, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '66px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--p)', fontWeight: 700},
  tabIcon: {position: 'relative', display: 'flex'},
  badge: {position: 'absolute', top: '-4px', left: '15px', minWidth: '18px', height: '18px', borderRadius: '9px', backgroundColor: 'var(--p)', color: 'var(--p-on)', fontSize: '11px', lineHeight: '18px', fontWeight: 700, textAlign: 'center'},
  sheet: {position: 'absolute', inset: 0, zIndex: 4, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-background-surface)', animationName: {default: push, [calm]: 'none'}, animationDuration: '280ms', animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  sheetBar: {display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, height: '68px', paddingInline: '4px 16px'},
  sheetTitle: {margin: 0, fontSize: '19px', lineHeight: '24px', fontWeight: 700},
  sheetScroll: {flex: 1, minHeight: 0, overflowY: 'auto', paddingInline: '16px', paddingTop: '6px', paddingBottom: '16px'},
  letter: {margin: 0, padding: '18px', borderRadius: '4px 18px 18px 18px', backgroundColor: 'var(--letter)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-low)'},
  letterText: {margin: 0, paddingBottom: '8px', fontSize: '17px', lineHeight: '25px'},
  bill: {width: '100%', marginTop: '16px', borderCollapse: 'collapse', fontSize: '16px'},
  billName: {height: '36px', padding: 0, textAlign: 'start', fontWeight: 400},
  billPrice: {padding: 0, textAlign: 'end'},
  billTotal: {height: '42px', fontWeight: 700, borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border-emphasized)'},
  deal: {flexShrink: 0, paddingInline: '16px', paddingTop: '16px', paddingBottom: '20px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  askRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  askBlock: {display: 'flex', flexDirection: 'column', alignItems: 'center'},
  askPrice: {fontSize: '40px', lineHeight: '46px', fontWeight: 750, letterSpacing: '-0.025em'},
  line: {paddingTop: '8px'},
  lineHit: {position: 'relative', height: '48px', marginInline: '12px', cursor: 'grab', touchAction: 'none', borderRadius: '14px', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  lineBase: {position: 'absolute', top: '23px', insetInline: '-12px', height: '2px', borderRadius: '1px', backgroundColor: 'var(--color-border-emphasized)'},
  paid: {position: 'absolute', top: '17px', height: '14px', borderRadius: '7px', backgroundColor: 'var(--p)', opacity: 0.28},
  tickMark: {position: 'absolute', top: '12px', width: '2px', height: '24px', marginInlineStart: '-1px', borderRadius: '1px', backgroundColor: 'var(--color-text-primary)'},
  knob: {position: 'absolute', top: '10px', width: '28px', height: '28px', marginInlineStart: '-14px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '3px', borderStyle: 'solid', borderColor: 'var(--color-background-surface)', backgroundColor: 'var(--p)', boxShadow: '0 1px 5px rgba(0,0,0,.35)'},
  lineLabels: {position: 'relative', height: '36px', marginInline: '12px', marginTop: '-1px'},
  lineLabel: {position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', transform: 'translateX(-50%)', fontSize: '13px', lineHeight: '17px', whiteSpace: 'nowrap'},
  labelBefore: {alignItems: 'flex-end', transform: 'translateX(calc(-100% + 6px))'},
  labelAfter: {alignItems: 'flex-start', transform: 'translateX(-6px)'},
  paidNote: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', margin: 0, paddingTop: '8px', fontSize: '14px', color: 'var(--color-text-secondary)'},
  paidKey: {width: '22px', height: '10px', borderRadius: '5px', backgroundColor: 'var(--p)', opacity: 0.28},
  answers: {display: 'flex', gap: '10px', paddingTop: '16px'},
  no: {flex: 1, height: '52px', borderWidth: 0, borderRadius: '26px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 650, cursor: 'pointer', ...focus},
  yes: {flex: 2.2, height: '52px', borderWidth: 0, borderRadius: '26px', backgroundColor: 'var(--p)', color: 'var(--p-on)', fontSize: '17px', fontWeight: 700, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(.98)'}, ...focus},
});
`;export{e as default};