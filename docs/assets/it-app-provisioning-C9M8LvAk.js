var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * App Seats & Provisioning: what the company pays for, and the seats no one uses.
 *
 * One question runs the page: how long does a seat sit untouched before it counts as unused?
 * Changing 30, 60, or 90 days re-counts every app, the monthly waste, and the seat map.
 * Taking seats back lowers the bill straight away, with undo.
 *
 * Frame: LayoutHeader (mark, title, search) | apps (waste summary over a seat list) |
 * the chosen app (LayoutPanel end, 400px): seat map, unused people, who gets a seat.
 *
 * Responsive contract:
 * - >=1100px: the app panel is docked at the end edge.
 * - <1100px: choosing an app opens the same panel in a Drawer.
 * - <=720px: the seat bar moves under the app name, search takes the header row.
 *
 * Container policy: one bordered list for apps, plain sections in the panel.
 * Fixture policy: people and idle days come from fixed arithmetic. No clocks, randomness,
 * or network assets.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  CloudIcon,
  GitBranchIcon,
  HashIcon,
  KeyRoundIcon,
  ListChecksIcon,
  NotebookIcon,
  PenToolIcon,
  SearchIcon,
  SearchXIcon,
  VideoIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Team = 'Engineering' | 'Sales' | 'Support' | 'Finance' | 'Design' | 'People';
/** People starting in the next 30 days. */
const STARTING: Record<Team, number> = {
  Engineering: 3,
  Sales: 2,
  Support: 2,
  Finance: 0,
  Design: 1,
  People: 0,
};
const TEAMS = Object.keys(STARTING) as Team[];

interface App {
  id: string;
  name: string;
  glyph: LucideIcon;
  color: string;
  /** Dollars per seat, per month. */
  price: number;
  busy: number;
  idle: number;
  empty: number;
  renews: string;
  teams: Team[];
  isSso: boolean;
}

const APPS: App[] = [
  {id: 'salesforce', name: 'Salesforce', glyph: CloudIcon, color: '#0B79B8', price: 165, busy: 41, idle: 12, empty: 1, renews: 'Aug 14', teams: ['Sales'], isSso: true},
  {id: 'figma', name: 'Figma', glyph: PenToolIcon, color: '#B23A6B', price: 45, busy: 23, idle: 14, empty: 3, renews: 'Sep 2', teams: ['Design'], isSso: true},
  {id: 'github', name: 'GitHub', glyph: GitBranchIcon, color: '#30363D', price: 39, busy: 57, idle: 8, empty: 2, renews: 'Nov 30', teams: ['Engineering'], isSso: true},
  {id: 'zoom', name: 'Zoom', glyph: VideoIcon, color: '#2563C9', price: 16, busy: 84, idle: 17, empty: 4, renews: 'Jul 21', teams: ['Sales', 'Support', 'People'], isSso: false},
  {id: 'notion', name: 'Notion', glyph: NotebookIcon, color: '#5B5147', price: 15, busy: 108, idle: 15, empty: 6, renews: 'Jan 8', teams: ['Engineering', 'Sales', 'Support', 'Finance', 'Design', 'People'], isSso: true},
  {id: 'slack', name: 'Slack', glyph: HashIcon, color: '#7A3B7C', price: 13, busy: 131, idle: 6, empty: 5, renews: 'Dec 1', teams: ['Engineering', 'Sales', 'Support', 'Finance', 'Design', 'People'], isSso: true},
  {id: 'linear', name: 'Linear', glyph: ListChecksIcon, color: '#4A55B8', price: 10, busy: 52, idle: 5, empty: 3, renews: 'Oct 19', teams: ['Engineering', 'Design'], isSso: true},
];

const PEOPLE =
  'Priya Raman,Marcus Webb,Leo Fontaine,Hana Watanabe,Omar Haddad,Grace Okafor,Elias Berg,Nadia Petrova,Ken Tanaka,Rosa Delgado,Ines Ferreira,Dana Whitfield,Sofia Marchetti,Jonas Weber,Mei Chen,Aisha Bello,Theo Laurent,Clara Nguyen,Ravi Shah,Ella Novak,Mateo Silva,Freya Holm,Ivan Kozlov,Lucia Romano,Sam Whitaker,Noor Aziz,Hugo Martin,Yuki Sato,Amara Diallo,Finn Murphy,Lena Fischer,Diego Ramos,Tara Singh,Oskar Lind,Maya Cohen,Paul Adeyemi,Zoe Harris'.split(',');

interface Seat {
  id: string;
  person: string;
  days: number;
}

/** Everyone who has gone 30 days or more without opening the app, longest first. */
const QUIET: Record<string, Seat[]> = Object.fromEntries(
  APPS.map((app, i) => [
    app.id,
    Array.from({length: app.idle}, (_, j) => ({
      id: \`\${app.id}-\${j}\`,
      person: PEOPLE[(i * 11 + j * 5 + 3) % PEOPLE.length],
      days: 31 + ((j * 37 + i * 23) % 118),
    })).sort((a, b) => b.days - a.days),
  ]),
);

const usd = (n: number) => \`$\${Math.round(n).toLocaleString('en-US')}\`;
const seats = (n: number) => (n === 1 ? '1 seat' : \`\${n} seats\`);

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--it-idle': 'light-dark(#E2A03A, #D9973A)',
  '--it-idle-ink': 'light-dark(#7A4A00, #F3C26B)',
  '--it-used': 'light-dark(#7FB4C2, #3E7C8C)',
} as CSSProperties;

const NARROW = '@media (max-width: 720px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', position: 'relative'},
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  h2: {fontSize: 15, lineHeight: '20px'},
  tile: {display: 'grid', placeItems: 'center', flexShrink: 0, width: 36, height: 36, borderRadius: 10, color: '#FFFFFF'},
  search: {width: 240, flexShrink: 1, minWidth: 0},

  page: {
    maxWidth: 920,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '32px 96px', [NARROW]: '20px 96px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
  },

  // ---- waste ----
  waste: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 24, rowGap: 16, alignItems: 'end'},
  big: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 52, [NARROW]: 44}, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  bigText: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-primary)'},
  spend: {display: 'flex', gap: 2, height: 14, gridColumn: '1 / -1'},
  spendPart: {display: 'block', minWidth: 3, borderRadius: 4, transition: {default: 'width .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  under: {gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: 12, marginBlockStart: -4},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  used: {backgroundColor: 'var(--it-used)'},
  idle: {backgroundColor: 'var(--it-idle)'},
  empty: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)'},
  days: {display: 'flex', alignItems: 'center', gap: 10, marginInlineStart: {default: 'auto', [NARROW]: 0}, flexWrap: 'wrap'},

  // ---- apps ----
  apps: {margin: 0, padding: 0, listStyle: 'none', borderRadius: 16, overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  app: {
    display: 'grid',
    gridTemplateColumns: {default: '36px 132px minmax(0, 1fr) 116px', [NARROW]: '36px minmax(0, 1fr) auto'},
    columnGap: 14,
    rowGap: 10,
    alignItems: 'center',
    width: '100%',
    minHeight: 68,
    boxSizing: 'border-box',
    paddingInline: 16,
    paddingBlock: 12,
    border: 'none',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  appLine: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  appOn: {backgroundColor: 'var(--it-soft)'},
  appName: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  bar: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, gridRow: {default: 'auto', [NARROW]: 2}, minWidth: 0},
  barTrack: {display: 'flex', gap: 2, height: 10},
  barText: {display: 'flex', gap: 10, marginBlockStart: 6, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  idleText: {color: 'var(--it-idle-ink)', fontWeight: 600},
  cost: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  line: {display: 'block'},
  costBig: {fontSize: 14, lineHeight: '20px', fontWeight: 600},

  // ---- app panel ----
  side: {display: 'flex', flexDirection: 'column', gap: 28, padding: 24, minHeight: '100%', boxSizing: 'border-box', backgroundColor: 'var(--color-background-surface)'},
  sideHead: {display: 'flex', alignItems: 'center', gap: 12},
  sideName: {fontSize: 18, lineHeight: '24px'},
  map: {display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 14px)', gap: 5, justifyContent: 'space-between', marginBlock: '12px 10px'},
  seat: {position: 'relative', width: 14, height: 14, padding: 0, border: 'none', borderRadius: '4px 4px 6px 6px'},
  seatIdle: {cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2, transition: {default: 'transform .15s', [CALM]: 'none'}},
  seatKept: {opacity: 0.35},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4},
  rowHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 28},
  people: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  person: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 14, lineHeight: '20px'},
  personName: {flex: 1, minWidth: 0},
  take: {position: 'sticky', insetBlockEnd: 0, marginInline: -24, paddingInline: 24, paddingBlock: 12, backgroundColor: 'var(--color-background-surface)'},
  teams: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 12},
  team: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 16,
    font: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  teamOn: {borderColor: 'transparent', backgroundColor: 'var(--it-soft)', color: 'var(--it-ink)', fontWeight: 600},
  need: {margin: 0, marginBlockStart: 12, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  toast: {position: 'absolute', zIndex: 5, insetInlineStart: '50%', insetBlockEnd: 24, transform: 'translateX(-50%)'},
  toastIn: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: 'max-content',
    maxWidth: 'calc(100vw - 32px)',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: '16px 8px',
    borderRadius: 14,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '.25s',
  },
  toastEnd: {display: 'flex', flexShrink: 0},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--it-brand)" />
      <path d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" fill="var(--it-on)" />
    </svg>
  );
}

function AppTile({app}: {app: App}) {
  const Glyph = app.glyph;
  return (
    <span {...stylex.props(s.tile)} style={{backgroundColor: app.color}}>
      <Glyph size={18} strokeWidth={1.9} aria-hidden="true" />
    </span>
  );
}

interface Tally {
  used: number;
  idle: Seat[];
  empty: number;
  total: number;
}

function SeatBar({tally, widest}: {tally: Tally; widest: number}) {
  const width = (n: number) => \`\${(n / widest) * 100}%\`;
  return (
    <span {...stylex.props(s.bar)}>
      <span {...stylex.props(s.barTrack)}>
        <span {...stylex.props(s.spendPart, s.used)} style={{width: width(tally.used)}} />
        {tally.idle.length > 0 && <span {...stylex.props(s.spendPart, s.idle)} style={{width: width(tally.idle.length)}} />}
        {tally.empty > 0 && <span {...stylex.props(s.spendPart, s.empty)} style={{width: width(tally.empty)}} />}
      </span>
      <span {...stylex.props(s.barText)}>
        <span>{tally.used} used</span>
        {tally.idle.length > 0 && <span {...stylex.props(s.idleText)}>{tally.idle.length} unused</span>}
        {tally.empty > 0 && <span>{tally.empty} empty</span>}
      </span>
    </span>
  );
}

// ============= PAGE =============

export default function ItAppProvisioning() {
  const isDocked = useMediaQuery('(min-width: 1100px)', true);
  const isNarrow = useMediaQuery('(max-width: 720px)');
  const [after, setAfter] = useState(30);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState('salesforce');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [taken, setTaken] = useState<string[]>([]);
  const [kept, setKept] = useState<string[]>([]);
  const [teams, setTeams] = useState<Record<string, Team[]>>({});
  const [sso, setSso] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);

  const tallyOf = (app: App): Tally => {
    const left = QUIET[app.id].filter(seat => !taken.includes(seat.id));
    const idle = left.filter(seat => seat.days >= after);
    const used = app.busy + left.length - idle.length;
    return {used, idle, empty: app.empty, total: used + idle.length + app.empty};
  };

  const tallies = APPS.map(app => ({app, tally: tallyOf(app)}));
  const sum = (pick: (app: App, tally: Tally) => number) => tallies.reduce((total, item) => total + pick(item.app, item.tally), 0);
  const waste = sum((app, tally) => app.price * tally.idle.length);
  const idleCount = sum((_, tally) => tally.idle.length);
  const emptyCost = sum((app, tally) => app.price * tally.empty);
  const bill = sum((app, tally) => app.price * tally.total);
  const widest = Math.max(...APPS.map(app => app.busy + app.idle + app.empty));
  const saved = APPS.reduce((total, app) => total + app.price * QUIET[app.id].filter(seat => taken.includes(seat.id)).length, 0);

  const shown = tallies
    .filter(item => item.app.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.app.price * QUIET[b.app.id].length - a.app.price * QUIET[a.app.id].length);

  const open = APPS.find(app => app.id === openId) ?? APPS[0];
  const tally = tallyOf(open);
  const picked = tally.idle.filter(seat => !kept.includes(seat.id));
  const openTeams = teams[open.id] ?? open.teams;
  const isSso = sso[open.id] ?? open.isSso;
  const starting = openTeams.reduce((total, team) => total + STARTING[team], 0);
  const toBuy = Math.max(0, starting - tally.empty);

  const take = (list: Seat[], price: (seat: Seat) => number) => {
    const ids = list.map(seat => seat.id);
    const amount = list.reduce((total, seat) => total + price(seat), 0);
    setTaken(current => [...current, ...ids]);
    setToast({
      text: \`Took back \${seats(ids.length)}. \${usd(amount)} less a month.\`,
      undo: () => {
        setTaken(current => current.filter(id => !ids.includes(id)));
        setToast(null);
      },
    });
  };
  const priceOf = (seat: Seat) => APPS.find(app => seat.id.startsWith(app.id))?.price ?? 0;
  const toggleSeat = (id: string) => setKept(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));

  const side = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideHead)}>
        <AppTile app={open} />
        <div>
          <Heading level={2} xstyle={s.sideName}>
            {open.name}
          </Heading>
          <div {...stylex.props(s.quiet, s.num)}>
            {usd(open.price)} a seat, renews {open.renews}
          </div>
        </div>
        <span {...stylex.props(s.gap)} />
        {!isDocked && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsDrawerOpen(false)} />}
      </div>

      <section>
        <div {...stylex.props(s.rowHead)}>
          <Heading level={3} xstyle={s.h2}>
            {seats(tally.total)}
          </Heading>
          <span {...stylex.props(s.quiet, s.num)}>{usd(tally.total * open.price)} a month</span>
        </div>
        <div {...stylex.props(s.map)}>
          {Array.from({length: tally.used}, (_, i) => (
            <span key={\`u\${i}\`} {...stylex.props(s.seat, s.used)} />
          ))}
          {tally.idle.map(seat => (
            <button
              key={seat.id}
              type="button"
              title={\`\${seat.person}, \${seat.days} days\`}
              aria-label={\`\${seat.person}, unused for \${seat.days} days\`}
              aria-pressed={!kept.includes(seat.id)}
              onClick={() => toggleSeat(seat.id)}
              {...stylex.props(s.seat, s.idle, s.seatIdle, kept.includes(seat.id) && s.seatKept)}
            />
          ))}
          {Array.from({length: tally.empty}, (_, i) => (
            <span key={\`e\${i}\`} {...stylex.props(s.seat, s.empty)} />
          ))}
        </div>
        <div {...stylex.props(s.keys)}>
          <span {...stylex.props(s.key)}>
            <span {...stylex.props(s.swatch, s.used)} />
            {tally.used} used
          </span>
          <span {...stylex.props(s.key)}>
            <span {...stylex.props(s.swatch, s.idle)} />
            {tally.idle.length} unused
          </span>
          <span {...stylex.props(s.key)}>
            <span {...stylex.props(s.swatch, s.empty)} />
            {tally.empty} empty
          </span>
        </div>
      </section>

      <section>
        <div {...stylex.props(s.rowHead)}>
          <Heading level={3} xstyle={s.h2}>
            Unused for {after} days or more
          </Heading>
        </div>
        {tally.idle.length === 0 ? (
          <p {...stylex.props(s.need)}>Everyone with a seat is using it.</p>
        ) : (
          <>
            <ul {...stylex.props(s.people)}>
              {tally.idle.map(seat => (
                <li key={seat.id} {...stylex.props(s.person)}>
                  <CheckboxInput
                    label={\`Take back \${seat.person}’s seat\`}
                    isLabelHidden
                    value={!kept.includes(seat.id)}
                    onChange={() => toggleSeat(seat.id)}
                  />
                  <Avatar name={seat.person} size={32} />
                  <span {...stylex.props(s.personName)}>{seat.person}</span>
                  <span {...stylex.props(s.quiet, s.num)}>{seat.days} days</span>
                </li>
              ))}
            </ul>
            <div {...stylex.props(s.take)}>
              <Button
                label={picked.length === 0 ? 'Pick a seat to take back' : \`Take back \${seats(picked.length)}, save \${usd(picked.length * open.price)}\`}
                variant="primary"
                width="100%"
                size="lg"
                isDisabled={picked.length === 0}
                onClick={() => take(picked, () => open.price)}
              />
            </div>
          </>
        )}
      </section>

      <section>
        <Heading level={3} xstyle={s.h2}>
          Given on day one to
        </Heading>
        <div {...stylex.props(s.teams)}>
          {TEAMS.map(team => {
            const isOn = openTeams.includes(team);
            return (
              <button
                key={team}
                type="button"
                aria-pressed={isOn}
                onClick={() => setTeams(current => ({...current, [open.id]: isOn ? openTeams.filter(item => item !== team) : [...openTeams, team]}))}
                {...stylex.props(s.team, isOn && s.teamOn)}>
                {isOn && <CheckIcon size={13} strokeWidth={2.5} aria-hidden="true" />}
                {team}
              </button>
            );
          })}
        </div>
        <p role="status" {...stylex.props(s.need)}>
          {starting === 0
            ? 'No one on these teams starts this month.'
            : \`\${starting === 1 ? '1 person starts' : \`\${starting} people start\`} this month. \${
                toBuy === 0 ? 'The empty seats cover them.' : \`You need to buy \${seats(toBuy)}, \${usd(toBuy * open.price)} a month.\`
              }\`}
        </p>
      </section>

      <Switch
        label="Only sign in with Kestrel"
        description={isSso ? 'Leaving the company closes this account.' : 'People can still use a password here.'}
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
        value={isSso}
        onChange={isOn => setSso(current => ({...current, [open.id]: isOn}))}
      />
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                App seats
              </Heading>
              <span {...stylex.props(s.gap)} />
              <div {...stylex.props(s.search)}>
                <TextInput label="Find an app" isLabelHidden placeholder="Find an app" width="100%" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} />
              </div>
              {!isNarrow && <Avatar name="Tom Okonkwo" size={32} tooltip />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <section {...stylex.props(s.waste)}>
                <div>
                  <p {...stylex.props(s.big)}>{usd(waste)}</p>
                  <div {...stylex.props(s.bigText)}>
                    {waste === 0 ? 'wasted. Every seat is in use.' : \`a month on \${seats(idleCount)} no one uses\`}
                    {saved > 0 && waste > 0 && \`. You saved \${usd(saved)}.\`}
                  </div>
                </div>
                {idleCount > 0 && (
                  <Button
                    label={\`Take back all \${idleCount}\`}
                    size="lg"
                    onClick={() =>
                      take(
                        tallies.flatMap(item => item.tally.idle),
                        priceOf,
                      )
                    }
                  />
                )}
                <div role="img" aria-label={\`\${usd(bill)} a month, \${usd(waste)} of it unused\`} {...stylex.props(s.spend)}>
                  <span {...stylex.props(s.spendPart, s.used)} style={{width: \`\${((bill - waste - emptyCost) / bill) * 100}%\`}} />
                  {waste > 0 && <span {...stylex.props(s.spendPart, s.idle)} style={{width: \`\${(waste / bill) * 100}%\`}} />}
                  <span {...stylex.props(s.spendPart, s.empty)} style={{width: \`\${(emptyCost / bill) * 100}%\`}} />
                </div>
                <div {...stylex.props(s.under)}>
                  <span {...stylex.props(s.key)}>
                    <span {...stylex.props(s.swatch, s.used)} />
                    Used {usd(bill - waste - emptyCost)}
                  </span>
                  <span {...stylex.props(s.key)}>
                    <span {...stylex.props(s.swatch, s.idle)} />
                    Unused {usd(waste)}
                  </span>
                  <span {...stylex.props(s.key)}>
                    <span {...stylex.props(s.swatch, s.empty)} />
                    Empty {usd(emptyCost)}
                  </span>
                  <div {...stylex.props(s.days)}>
                    <span {...stylex.props(s.quiet)}>Unused after</span>
                    <SegmentedControl label="Unused after" size="sm" value={String(after)} onChange={value => setAfter(Number(value))}>
                      <SegmentedControlItem value="30" label="30 days" />
                      <SegmentedControlItem value="60" label="60" />
                      <SegmentedControlItem value="90" label="90" />
                    </SegmentedControl>
                  </div>
                </div>
              </section>

              {shown.length === 0 ? (
                <EmptyState
                  icon={<Icon icon={SearchXIcon} size="lg" />}
                  title={\`No app called “\${query}”\`}
                  actions={<Button label="Clear search" onClick={() => setQuery('')} />}
                />
              ) : (
                <ul {...stylex.props(s.apps)}>
                  {shown.map((item, i) => {
                    const isOn = isDocked && item.app.id === open.id;
                    const cost = item.app.price * item.tally.idle.length;
                    return (
                      <li key={item.app.id} {...stylex.props(i > 0 && s.appLine)}>
                        <button
                          type="button"
                          aria-current={isOn ? 'true' : undefined}
                          onClick={() => {
                            setOpenId(item.app.id);
                            setIsDrawerOpen(true);
                          }}
                          {...stylex.props(s.app, isOn && s.appOn)}>
                          <AppTile app={item.app} />
                          <span>
                            <span {...stylex.props(s.appName)}>
                              {item.app.name}
                              {!(sso[item.app.id] ?? item.app.isSso) && <KeyRoundIcon size={13} aria-label="Passwords still work here" />}
                            </span>
                            <span {...stylex.props(s.quiet, s.num, s.line)}>Renews {item.app.renews}</span>
                          </span>
                          <SeatBar tally={item.tally} widest={widest} />
                          <span {...stylex.props(s.cost)}>
                            <span {...stylex.props(s.costBig, s.line, cost > 0 && s.idleText)}>{cost > 0 ? usd(cost) : 'None'}</span>
                            <span {...stylex.props(s.quiet, s.line)}>unused of {usd(item.app.price * item.tally.total)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel hasDivider width={400} padding={0} role="complementary" label={open.name}>
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer isOpen={isDrawerOpen && !isDocked} onOpenChange={setIsDrawerOpen} width="min(420px, 100vw)" padding={0} label={open.name}>
        {side}
      </Drawer>
      {toast != null && (
        <div role="status" {...stylex.props(s.toast)}>
          <div {...stylex.props(s.toastIn)}>
            {toast.text}
            <span {...stylex.props(s.toastEnd)}>
              {toast.undo != null && <Button label="Undo" size="sm" variant="ghost" onClick={toast.undo} />}
              <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setToast(null)} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
`;export{e as default};