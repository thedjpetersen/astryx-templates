var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Shuttlebee: four families, one school run, ten drives a week.
 *
 * Frame: one phone column. Title | the week as a 5 by 2 board of drivers | the
 * chosen drive (map, times, seats, action) | tab bar.
 *
 * The route and every time on it are worked out from where the driver lives, so
 * changing the driver redraws the map. Drives given are counted per family
 * against an even share; taking a drive moves your count.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page. Asking for help is a bottom sheet.
 *
 * Container policy: the board and the map are the two objects. The rest is rows.
 *
 * Fixture policy: one fixed week, Monday March 2 to Friday March 6. "Now" is
 * Thursday at noon.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ArmchairIcon, BellIcon, CalendarDaysIcon, CheckIcon, ClockIcon, UsersIcon} from 'lucide-react';

// ============= THE CARPOOL =============

type FamilyId = 'you' | 'osei' | 'nakamura' | 'delgado';

interface Family {
  id: FamilyId;
  name: string;
  driver: string;
  short: string;
  color: string;
  car: string;
  /** Where the house is on the 358 by 210 map. */
  at: [number, number];
  /** Drives given since January. */
  given: number;
}

const FAMILIES: Family[] = [
  {id: 'you', name: 'Bennett', driver: 'You', short: 'B', color: '#1F5FCC', car: 'Honda Odyssey', at: [52, 162], given: 11},
  {id: 'osei', name: 'Osei', driver: 'Ama Osei', short: 'O', color: '#B93E12', car: 'Kia Carnival', at: [98, 52], given: 16},
  {id: 'nakamura', name: 'Nakamura', driver: 'Jun Nakamura', short: 'N', color: '#0B7565', car: 'Toyota Sienna', at: [196, 124], given: 14},
  {id: 'delgado', name: 'Delgado', driver: 'Rosa Delgado', short: 'D', color: '#7C3A9E', car: 'Honda Odyssey', at: [172, 184], given: 15},
];

const SCHOOL: [number, number] = [308, 66];

interface Kid {
  id: string;
  name: string;
  family: FamilyId;
  booster: boolean;
}

const KIDS: Kid[] = [
  {id: 'ada', name: 'Ada', family: 'you', booster: false},
  {id: 'kofi', name: 'Kofi', family: 'osei', booster: false},
  {id: 'abena', name: 'Abena', family: 'osei', booster: true},
  {id: 'ren', name: 'Ren', family: 'nakamura', booster: true},
  {id: 'milo', name: 'Milo', family: 'delgado', booster: false},
];

type Half = 'am' | 'pm';

interface Drive {
  id: string;
  day: number;
  half: Half;
  driver: FamilyId | null;
  /** Kids not riding, with the reason. */
  out: Record<string, string>;
  /** The driver would like someone else to take it. */
  wantsOut: boolean;
  asked: FamilyId | null;
  note?: string;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TODAY = 3;

const DRIVES: Drive[] = [
  {id: '0am', day: 0, half: 'am', driver: 'osei', out: {}, wantsOut: false, asked: null},
  {id: '0pm', day: 0, half: 'pm', driver: 'delgado', out: {ren: 'clarinet'}, wantsOut: false, asked: null},
  {id: '1am', day: 1, half: 'am', driver: 'you', out: {}, wantsOut: false, asked: null},
  {id: '1pm', day: 1, half: 'pm', driver: 'nakamura', out: {}, wantsOut: false, asked: null},
  {id: '2am', day: 2, half: 'am', driver: 'nakamura', out: {}, wantsOut: false, asked: null},
  {id: '2pm', day: 2, half: 'pm', driver: 'osei', out: {ada: 'soccer'}, wantsOut: false, asked: null},
  {id: '3am', day: 3, half: 'am', driver: 'delgado', out: {}, wantsOut: false, asked: null},
  {id: '3pm', day: 3, half: 'pm', driver: null, out: {kofi: 'chess club'}, wantsOut: false, asked: null},
  {id: '4am', day: 4, half: 'am', driver: 'you', out: {}, wantsOut: false, asked: null},
  {id: '4pm', day: 4, half: 'pm', driver: 'nakamura', out: {}, wantsOut: true, asked: null, note: 'Jun’s flight home might be late'},
];

function family(id: FamilyId): Family {
  return FAMILIES.find(f => f.id === id) ?? FAMILIES[0];
}

function minutesBetween(a: [number, number], b: [number, number]) {
  return Math.max(2, Math.round((Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) / 26));
}

function clock(min: number) {
  return \`\${((Math.floor(min / 60) + 11) % 12) + 1}:\${String(min % 60).padStart(2, '0')}\`;
}

interface Stop {
  key: string;
  at: [number, number];
  time: number;
  title: string;
  family: Family | null;
}

/** Nearest house first. Mornings end at school at 8:05; afternoons leave it at 3:10. */
function route(drive: Drive): Stop[] {
  const riders = KIDS.filter(k => !drive.out[k.id]);
  const homes = FAMILIES.filter(f => riders.some(k => k.family === f.id));
  const names = (f: Family) => riders.filter(k => k.family === f.id).map(k => k.name).join(' and ');
  const base = drive.driver ? family(drive.driver) : null;
  let here: [number, number] = drive.half === 'pm' || !base ? SCHOOL : base.at;
  const left = homes.filter(f => f.id !== base?.id);
  const order: Family[] = [];
  while (left.length > 0) {
    left.sort((p, q) => minutesBetween(here, p.at) - minutesBetween(here, q.at));
    const next = left.shift();
    if (next) {
      order.push(next);
      here = next.at;
    }
  }
  const points: Omit<Stop, 'time'>[] = order.map(f => ({key: f.id, at: f.at, title: names(f), family: f}));
  const school = {key: 'school', at: SCHOOL, title: 'Alder Creek School', family: null};
  if (drive.half === 'am') {
    if (base) points.unshift({key: base.id, at: base.at, title: names(base) || base.driver, family: base});
    points.push(school);
  } else {
    points.unshift(school);
    if (base) points.push({key: base.id, at: base.at, title: names(base) || base.driver, family: base});
  }
  let t = 0;
  const timed = points.map((p, i) => {
    if (i > 0) t += minutesBetween(points[i - 1].at, p.at) + 1;
    return {...p, time: t};
  });
  const shift = drive.half === 'am' ? 485 - t : 910;
  return timed.map(s => ({...s, time: s.time + shift}));
}

const TOKENS = {
  '--bee': '#FFC81F',
  '--bee-on': '#1D1604',
  '--bee-tint': 'light-dark(#FFF4CF, #3A2F0C)',
  '--alarm': 'light-dark(#B42318, #FF8A7A)',
  '--alarm-tint': 'light-dark(#FEECE9, #40201C)',
  '--map-land': 'light-dark(#EDF1EC, #1B211E)',
  '--map-road': 'light-dark(#FFFFFF, #323A36)',
  '--map-park': 'light-dark(#CFE5C8, #26402C)',
  '--map-water': 'light-dark(#C3DEEE, #1C3A4B)',
} as CSSProperties;

type Tab = 'week' | 'families' | 'updates';

// ============= SCREEN =============

export default function MobileCarpoolCoordinator() {
  const [tab, setTab] = useState<Tab>('week');
  const [drives, setDrives] = useState(DRIVES);
  const [openId, setOpenId] = useState('3pm');
  const [asking, setAsking] = useState<string | null>(null);
  const [cleared, setCleared] = useState<string[]>([]);
  const [toast, setToast] = useState<{text: string; undo?: Drive[]} | null>(null);

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const drive = drives.find(d => d.id === openId) ?? drives[0];
  const driver = drive.driver ? family(drive.driver) : null;
  const stops = route(drive);
  const riders = KIDS.filter(k => !drive.out[k.id]);
  const past = drive.day < TODAY || (drive.day === TODAY && drive.half === 'am');
  const open = drives.filter(d => d.driver === null || d.wantsOut);
  const nameOf = (d: Drive) => \`\${DAY_NAMES[d.day]} \${d.half === 'am' ? 'morning' : 'afternoon'}\`;

  /** Settled drives, plus what changed hands this week. */
  const count = (id: FamilyId) => family(id).given + drives.filter(d => d.driver === id).length - DRIVES.filter(d => d.driver === id).length;
  const total = FAMILIES.reduce((n, f) => n + count(f.id), 0);
  const share = total / FAMILIES.length;

  const change = (id: string, patch: Partial<Drive>, text: string) => {
    setToast({text, undo: drives});
    setDrives(now => now.map(d => (d.id === id ? {...d, ...patch} : d)));
  };
  const take = (d: Drive) => change(d.id, {driver: 'you', wantsOut: false, asked: null}, \`You’re driving \${nameOf(d)}\`);

  const updates = [
    ...open.map(d => ({
      id: d.id,
      drive: d as Drive | null,
      title: d.driver === null ? \`\${nameOf(d)} has no driver\` : \`\${family(d.driver).driver.split(' ')[0]} may need cover on \${nameOf(d)}\`,
      body: d.asked ? \`Waiting to hear from \${family(d.asked).driver.split(' ')[0]}\` : d.note ?? 'Four kids still need a ride home',
    })),
    {id: 'early', drive: null, title: 'Early pickup next Wednesday', body: 'School lets out at 1:15 on March 11'},
    {id: 'booster', drive: null, title: 'Ren has a new booster seat', body: 'It clips in with the belt, no anchors needed'},
  ].filter(u => !cleared.includes(u.id));

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll)} key={tab}>
          <header {...stylex.props(styles.head)}>
            <div>
              <h1 {...stylex.props(styles.title)}>{tab === 'week' ? 'This week' : tab === 'families' ? 'Families' : 'Updates'}</h1>
              <p {...stylex.props(styles.sub)}>
                {tab === 'week' ? (open.length === 0 ? 'Every drive is covered' : \`\${10 - open.length} of 10 drives covered\`) : null}
                {tab === 'families' ? \`An even share is \${share % 1 === 0 ? share : share.toFixed(1)} drives each\` : null}
                {tab === 'updates' ? (updates.length === 0 ? 'All caught up' : \`\${updates.length} to look at\`) : null}
              </p>
            </div>
            <Bee />
          </header>

          {tab === 'week' ? (
            <>
              <div {...stylex.props(styles.board)} role="group" aria-label="Drives this week">
                <span />
                {DAY_NAMES.map((d, i) => (
                  <span key={d} {...stylex.props(styles.dayName, i === TODAY && styles.dayToday)}>{d.slice(0, 3)}<b {...stylex.props(styles.dayNumber)}>{i + 2}</b></span>
                ))}
                {(['am', 'pm'] as Half[]).map(half => (
                  <BoardRow key={half} half={half} drives={drives.filter(d => d.half === half)} openId={openId} onOpen={setOpenId} label={nameOf} />
                ))}
              </div>

              <section aria-label={nameOf(drive)} {...stylex.props(styles.detail)}>
                <div {...stylex.props(styles.detailHead)}>
                  <div>
                    <h2 {...stylex.props(styles.h2)}>{nameOf(drive)}</h2>
                    <p {...stylex.props(styles.sub)}>
                      {driver ? \`\${driver.driver}, in \${driver.id === 'you' ? 'your' : 'the'} \${driver.car}\` : 'No one is driving yet'}
                    </p>
                  </div>
                  {driver ? <Coin family={driver} size={44} /> : <span {...stylex.props(styles.noCoin)}>?</span>}
                </div>

                <RouteMap stops={stops} driver={driver} />

                <ol {...stylex.props(styles.stops)}>
                  {stops.map((s, i) => (
                    <li key={s.key} {...stylex.props(styles.stop)}>
                      <span {...stylex.props(styles.stopTime)}>{clock(s.time)}</span>
                      <span {...stylex.props(styles.stopTrack)} aria-hidden="true">
                        {i > 0 ? <span {...stylex.props(styles.stopUp)} /> : null}
                        {i < stops.length - 1 ? <span {...stylex.props(styles.stopDown)} /> : null}
                        <span {...stylex.props(styles.stopDot)} style={{backgroundColor: s.family?.color ?? 'var(--bee)'}} />
                      </span>
                      <span {...stylex.props(styles.stopTitle)}>{s.title}</span>
                    </li>
                  ))}
                </ol>

                <Van riders={riders} driver={driver} />
                {Object.entries(drive.out).map(([id, why]) => (
                  <p key={id} {...stylex.props(styles.absent)}>{KIDS.find(k => k.id === id)?.name} isn’t riding: {why}</p>
                ))}
                {drive.note && drive.wantsOut ? <p {...stylex.props(styles.absent)}>{drive.note}</p> : null}
              </section>
            </>
          ) : null}

          {tab === 'families' ? (
            <ul {...stylex.props(styles.list)}>
              {[...FAMILIES].sort((a, b) => count(a.id) - count(b.id)).map(f => {
                const n = count(f.id);
                const diff = Math.round(n - share);
                return (
                  <li key={f.id} {...stylex.props(styles.fam)}>
                    <Coin family={f} size={44} />
                    <div {...stylex.props(styles.famBody)}>
                      <div {...stylex.props(styles.famTop)}>
                        <span {...stylex.props(styles.famName)}>{f.id === 'you' ? 'You' : f.name}</span>
                        <span {...stylex.props(styles.famCount)}>{n} drives</span>
                      </div>
                      <div {...stylex.props(styles.ticks)} role="img" aria-label={\`\${n} drives, even share \${Math.round(share)}\`}>
                        {Array.from({length: 20}, (_, i) => (
                          <span key={i} {...stylex.props(styles.mark)} style={i < n ? {backgroundColor: f.color} : undefined} />
                        ))}
                        <span {...stylex.props(styles.shareLine)} style={{left: \`\${(share / 20) * 100}%\`}} />
                      </div>
                      <span {...stylex.props(styles.famNote)}>
                        {KIDS.filter(k => k.family === f.id).map(k => k.name).join(' and ')}
                        {diff === 0 ? ', right on share' : diff < 0 ? \`, \${-diff} behind\` : \`, \${diff} ahead\`}
                      </span>
                    </div>
                  </li>
                );
              })}
              <li {...stylex.props(styles.famFoot)}>Counted since January, with this week’s changes.</li>
            </ul>
          ) : null}

          {tab === 'updates' ? (
            updates.length === 0 ? (
              <div {...stylex.props(styles.empty)}><Bee big /><Heading level={2}>Quiet hive</Heading><p {...stylex.props(styles.emptyText)}>If a drive opens up or a time changes, you’ll see it here.</p></div>
            ) : (
              <ul {...stylex.props(styles.list)}>
                {updates.map(u => (
                  <li key={u.id} {...stylex.props(styles.update)}>
                    <span {...stylex.props(styles.updateIcon, u.drive !== null && styles.updateAlarm)}><Icon icon={u.drive ? ClockIcon : BellIcon} /></span>
                    <div {...stylex.props(styles.updateText)}>
                      <span {...stylex.props(styles.updateTitle)}>{u.title}</span>
                      <span {...stylex.props(styles.updateBody)}>{u.body}</span>
                      <div {...stylex.props(styles.updateActions)}>
                        {u.drive ? (
                          <button type="button" {...stylex.props(styles.pill)} onClick={() => { setOpenId(u.drive?.id ?? openId); setTab('week'); }}>See the drive</button>
                        ) : (
                          <button type="button" {...stylex.props(styles.pill)} onClick={() => setCleared(now => [...now, u.id])}>Got it</button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <Icon icon={CheckIcon} size="sm" />
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { if (toast.undo) setDrives(toast.undo); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        {tab === 'week' && !toast ? (
          <div {...stylex.props(styles.action)}>
            {past ? (
              <span {...stylex.props(styles.doneNote)}><Icon icon={CheckIcon} size="sm" />Everyone got there</span>
            ) : drive.driver === 'you' ? (
              <button type="button" {...stylex.props(styles.secondary)} onClick={() => setAsking(drive.id)}>I can’t make this one</button>
            ) : drive.driver === null || drive.wantsOut ? (
              <>
                <button type="button" {...stylex.props(styles.secondary)} onClick={() => setAsking(drive.id)}>{drive.asked ? \`Asked \${family(drive.asked).driver.split(' ')[0]}\` : 'Ask someone'}</button>
                <button type="button" {...stylex.props(styles.primary)} onClick={() => take(drive)}>I’ll drive</button>
              </>
            ) : (
              <button type="button" {...stylex.props(styles.secondary)} onClick={() => take(drive)}>Offer to take it</button>
            )}
          </div>
        ) : null}

        <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
          {([['week', 'Week', CalendarDaysIcon], ['families', 'Families', UsersIcon], ['updates', 'Updates', BellIcon]] as [Tab, string, typeof BellIcon][]).map(([id, name, icon]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} {...stylex.props(styles.tab, tab === id && styles.tabOn)} onClick={() => setTab(id)}>
              <span {...stylex.props(styles.tabIcon, tab === id && styles.tabIconOn)}>
                <Icon icon={icon} size="md" />
                {id === 'updates' && open.length > 0 ? <span {...stylex.props(styles.badge)}>{open.length}</span> : null}
              </span>
              {name}
            </button>
          ))}
        </nav>
      </main>

      <BottomSheet label="Ask someone to drive" isOpen={asking !== null} onOpenChange={o => { if (!o) setAsking(null); }}>
        <div style={TOKENS} {...stylex.props(styles.ask)}>
          <Heading level={2}>Who could take {nameOf(drive)}?</Heading>
          <p {...stylex.props(styles.sub)}>Furthest behind on drives first. They’ll get a message.</p>
          {FAMILIES.filter(f => f.id !== 'you' && f.id !== drive.driver).sort((a, b) => count(a.id) - count(b.id)).map(f => {
            const mine = drives.find(d => d.day === drive.day && d.id !== drive.id && d.driver === f.id);
            const trip = route({...drive, driver: f.id});
            return (
              <button key={f.id} type="button" {...stylex.props(styles.askRow)} onClick={() => {
                setAsking(null);
                change(drive.id, drive.driver === 'you' ? {asked: f.id, wantsOut: true, note: 'You asked for cover'} : {asked: f.id}, \`Asked \${f.driver}\`);
              }}>
                <Coin family={f} size={44} />
                <span {...stylex.props(styles.askText)}>
                  <span {...stylex.props(styles.famName)}>{f.driver}</span>
                  <span {...stylex.props(styles.famNote)}>{mine ? \`Already driving that \${mine.half === 'am' ? 'morning' : 'afternoon'}\` : drive.half === 'am' ? \`Would leave at \${clock(trip[0].time)}\` : \`Would be home by \${clock(trip[trip.length - 1].time)}\`}</span>
                </span>
                <span {...stylex.props(styles.famCount)}>{count(f.id)} drives</span>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}

function BoardRow({half, drives, openId, onOpen, label}: {half: Half; drives: Drive[]; openId: string; onOpen: (id: string) => void; label: (d: Drive) => string}) {
  return (
    <>
      <span {...stylex.props(styles.halfName)}>{half === 'am' ? 'To' : 'Home'}</span>
      {drives.map(d => {
        const who = d.driver ? family(d.driver) : null;
        const on = d.id === openId;
        const past = d.day < TODAY || (d.day === TODAY && d.half === 'am');
        return (
          <button key={d.id} type="button" aria-pressed={on} aria-label={\`\${label(d)}, \${who ? \`\${who.driver} driving\` : 'no driver'}\${d.wantsOut ? ', needs cover' : ''}\`} {...stylex.props(styles.cell, on && styles.cellOn)} onClick={() => onOpen(d.id)}>
            {who ? <span {...stylex.props(past && !on && styles.faded)}><Coin family={who} size={38} /></span> : <span {...stylex.props(styles.gapCoin)}>?</span>}
            {d.wantsOut ? <span {...stylex.props(styles.flag)}>!</span> : null}
          </button>
        );
      })}
    </>
  );
}

function Coin({family: f, size}: {family: Family; size: number}) {
  return (
    <span aria-hidden="true" {...stylex.props(styles.coin)} style={{width: size, height: size, backgroundColor: f.color, fontSize: size * 0.4}}>
      {f.id === 'you' ? 'You' : f.short}
    </span>
  );
}

/** Streets run along the grid, so the line turns once between stops. */
function RouteMap({stops, driver}: {stops: Stop[]; driver: Family | null}) {
  const line = stops.map((s, i) => (i === 0 ? \`M\${s.at[0]} \${s.at[1]}\` : \`H\${s.at[0]} V\${s.at[1]}\`)).join(' ');
  return (
    <svg viewBox="0 0 358 210" {...stylex.props(styles.map)} role="img" aria-label={\`Route: \${stops.map(s => s.title).join(', then ')}\`}>
      <rect width="358" height="210" fill="var(--map-land)" />
      <path d="M0 0h70q-10 26-34 30T0 58z" fill="var(--map-water)" />
      <rect x="216" y="136" width="126" height="58" rx="8" fill="var(--map-park)" />
      <rect x="112" y="66" width="72" height="44" rx="6" fill="var(--map-park)" />
      <g stroke="var(--map-road)" strokeWidth="9" fill="none">
        <path d="M0 52H358M0 124H358M0 162H200M0 184H200M52 40V210M98 0V210M196 0V210M308 0V124M172 124V210M250 0V124M0 66H98M196 66H358" />
      </g>
      <g stroke="var(--map-road)" strokeWidth="4" fill="none"><path d="M20 90H98M140 124V184M274 66V124M0 24H358M330 0V210M216 196H358" /></g>
      <path d={line} fill="none" stroke="var(--bee-on)" strokeOpacity=".9" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
      <path key={line} pathLength={1} d={line} fill="none" stroke="var(--bee)" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" {...stylex.props(driver ? styles.draw : styles.pending)} />
      {stops.map(s =>
        s.family ? (
          <g key={s.key} transform={\`translate(\${s.at[0]} \${s.at[1]})\`}>
            <path d="M0 -20 L16 -7 V12 a3 3 0 0 1 -3 3 H-13 a3 3 0 0 1 -3 -3 V-7z" fill={s.family.color} stroke="#fff" strokeWidth="2.500" strokeLinejoin="round" />
            <text y="9" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="700">{s.family.short}</text>
          </g>
        ) : (
          <g key={s.key} transform={\`translate(\${s.at[0]} \${s.at[1]})\`}>
            <path d="M-24 16V-4L0 -20 24 -4V16z" fill="var(--bee)" stroke="var(--bee-on)" strokeWidth="2" strokeLinejoin="round" />
            <path d="M-4.500 16V6h9v10M-16 1h6M10 1h6" fill="none" stroke="var(--bee-on)" strokeWidth="2" />
            <path d="M0 -20v-11h11l-3 4 3 4H0" fill="var(--bee)" stroke="var(--color-text-primary)" strokeWidth="2" strokeLinejoin="round" />
          </g>
        ),
      )}
    </svg>
  );
}

/** Seen from above: driver in front, two booster seats in the middle, three behind. */
function Van({riders, driver}: {riders: Kid[]; driver: Family | null}) {
  const sorted = [...riders].sort((a, b) => Number(b.booster) - Number(a.booster));
  const seats: {x: number; y: number; kid: Kid | undefined}[] = [
    {x: 118, y: 18, kid: sorted[0]}, {x: 118, y: 70, kid: sorted[1]},
    {x: 196, y: 10, kid: sorted[2]}, {x: 196, y: 44, kid: sorted[3]}, {x: 196, y: 78, kid: sorted[4]},
  ];
  return (
    <div {...stylex.props(styles.vanWrap)}>
      <svg viewBox="0 0 280 124" {...stylex.props(styles.van)} role="img" aria-label={\`Seats: \${sorted.map(k => k.name).join(', ')}. \${5 - sorted.length} free.\`}>
        <g fill="var(--color-text-primary)" opacity=".75"><rect x="40" y="-1" width="34" height="8" rx="3" /><rect x="40" y="117" width="34" height="8" rx="3" /><rect x="204" y="-1" width="34" height="8" rx="3" /><rect x="204" y="117" width="34" height="8" rx="3" /></g>
        <path d="M30 4H252q18 0 20 18v80q-2 18-20 18H30Q8 118 6 62 8 6 30 4z" fill="var(--color-background-muted)" stroke="var(--color-border-emphasized)" strokeWidth="2" />
        <path d="M42 14q-14 6-15 48t15 48l12-8q-7-10-7-40t7-40z" fill="var(--map-water)" />
        <Seat x={62} y={66} w={42} h={40} fill={driver?.color} label={driver ? (driver.id === 'you' ? 'You' : driver.driver.split(' ')[0]) : 'Driver'} booster={false} />
        {seats.map(s => <Seat key={\`\${s.x}\${s.y}\`} x={s.x} y={s.y} w={s.x === 118 ? 58 : 60} h={s.x === 118 ? 36 : 30} fill={s.kid ? family(s.kid.family).color : undefined} label={s.kid?.name ?? ''} booster={s.kid?.booster ?? false} />)}
      </svg>
      <p {...stylex.props(styles.vanNote)}><Icon icon={ArmchairIcon} size="sm" />{riders.length} riding, {riders.filter(k => k.booster).length} in boosters{riders.length === 5 ? ', van is full' : \`, \${5 - riders.length} seat free\`}</p>
    </div>
  );
}

function Seat({x, y, w, h, fill, label, booster}: {x: number; y: number; w: number; h: number; fill?: string; label: string; booster: boolean}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <rect width={w} height={h} rx="8" fill={fill ?? 'transparent'} stroke={fill ? 'none' : 'var(--color-border-emphasized)'} strokeWidth="1.500" strokeDasharray={fill ? undefined : '4 3'} />
      {booster ? <rect x={w - 7} y="5" width="3" height={h - 10} rx="1.500" fill="#fff" opacity=".7" /> : null}
      <text x={w / 2 - (booster ? 2 : 0)} y={h / 2 + 4.500} textAnchor="middle" fontSize="12.500" fontWeight="650" fill={fill ? '#fff' : 'var(--color-text-secondary)'}>{label}</text>
    </g>
  );
}

function Bee({big = false}: {big?: boolean}) {
  return (
    <svg width={big ? 88 : 48} height={big ? 77 : 42} viewBox="0 0 48 42" role="img" aria-label="Shuttlebee" {...stylex.props(styles.bee)}>
      <ellipse cx="22" cy="10" rx="7" ry="10" fill="var(--map-water)" transform="rotate(-24 22 10)" /><ellipse cx="33" cy="10" rx="6" ry="9" fill="var(--map-water)" transform="rotate(16 33 10)" />
      <rect x="6" y="15" width="38" height="20" rx="9" fill="var(--bee)" /><path d="M16 15v20M25 15v20M34 15v20" stroke="var(--bee-on)" strokeWidth="4" />
      <circle cx="14" cy="36" r="4.500" fill="var(--color-text-primary)" /><circle cx="35" cy="36" r="4.500" fill="var(--color-text-primary)" /><circle cx="10.500" cy="22" r="1.800" fill="var(--bee-on)" />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const drawIn = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', paddingBottom: '24px'},
  head: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '16px', paddingTop: '14px', paddingBottom: '14px'},
  title: {margin: 0, fontSize: '32px', lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.02em'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  bee: {display: 'block', flexShrink: 0},
  board: {display: 'grid', gridTemplateColumns: '44px repeat(5, minmax(0, 1fr))', alignItems: 'center', rowGap: '4px', columnGap: '2px', paddingInline: '12px', paddingBottom: '14px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  dayName: {display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: '4px', fontSize: '13px', color: 'var(--color-text-secondary)'},
  dayNumber: {fontSize: '17px', lineHeight: '26px', minWidth: '26px', textAlign: 'center', fontWeight: 600, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  dayToday: {color: 'var(--color-text-primary)', fontWeight: 700},
  halfName: {fontSize: '13px', color: 'var(--color-text-secondary)', paddingInlineStart: '4px'},
  cell: {position: 'relative', display: 'grid', placeItems: 'center', height: '52px', padding: 0, borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', cursor: 'pointer', ...focus},
  cellOn: {backgroundColor: 'var(--bee)'},
  faded: {opacity: 0.45},
  coin: {display: 'grid', placeItems: 'center', flexShrink: 0, borderRadius: '50%', color: '#fff', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1},
  gapCoin: {display: 'grid', placeItems: 'center', width: '38px', height: '38px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--alarm)', backgroundColor: 'var(--color-background-surface)', color: 'var(--alarm)', fontSize: '18px', fontWeight: 700},
  flag: {position: 'absolute', top: '3px', right: 'calc(50% - 24px)', display: 'grid', placeItems: 'center', width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#B42318', color: '#fff', fontSize: '12px', fontWeight: 800, boxShadow: '0 0 0 2px var(--color-background-surface)'},
  detail: {paddingTop: '16px'},
  detailHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '16px', paddingBottom: '14px'},
  h2: {margin: 0, fontSize: '21px', lineHeight: '27px', fontWeight: 650, letterSpacing: '-0.01em'},
  noCoin: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--alarm)', color: 'var(--alarm)', fontSize: '20px', fontWeight: 700},
  map: {display: 'block', width: '100%'},
  draw: {strokeDasharray: 1, animationName: {default: drawIn, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '900ms', animationTimingFunction: 'cubic-bezier(.3,.7,.2,1)'},
  pending: {strokeDasharray: '0.012 0.02', strokeLinecap: 'butt'},
  stops: {margin: 0, padding: 0, paddingInline: '16px', paddingTop: '10px', listStyleType: 'none'},
  stop: {display: 'flex', alignItems: 'center', height: '40px', gap: '12px', fontSize: '16px'},
  stopTime: {width: '40px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', textAlign: 'end'},
  stopTrack: {position: 'relative', width: '14px', height: '100%', flexShrink: 0},
  stopUp: {position: 'absolute', left: '6px', top: 0, height: '50%', width: '2px', backgroundColor: 'var(--color-border-emphasized)'},
  stopDown: {position: 'absolute', left: '6px', bottom: 0, height: '50%', width: '2px', backgroundColor: 'var(--color-border-emphasized)'},
  stopDot: {position: 'absolute', top: '13px', left: 0, width: '14px', height: '14px', borderRadius: '50%', boxShadow: '0 0 0 3px var(--color-background-surface)'},
  stopTitle: {fontWeight: 550},
  vanWrap: {paddingInline: '16px', paddingTop: '14px'},
  van: {display: 'block', width: '100%', overflow: 'visible'},
  vanNote: {display: 'flex', alignItems: 'center', gap: '8px', margin: 0, paddingTop: '14px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  absent: {margin: 0, paddingInline: '40px 16px', paddingTop: '4px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  action: {display: 'flex', gap: '10px', flexShrink: 0, paddingInline: '16px', paddingBlock: '10px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  primary: {flex: 1.4, height: '50px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--bee)', color: 'var(--bee-on)', fontSize: '17px', fontWeight: 700, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, ...focus},
  secondary: {flex: 1, height: '50px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  doneNote: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flex: 1, height: '50px', fontSize: '16px', color: 'var(--color-text-secondary)'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '68px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--color-text-primary)', fontWeight: 700},
  tabIcon: {position: 'relative', display: 'grid', placeItems: 'center', width: '52px', height: '28px', borderRadius: '14px'},
  tabIconOn: {backgroundColor: 'var(--bee)', color: 'var(--bee-on)'},
  badge: {position: 'absolute', top: '-3px', right: '5px', minWidth: '17px', height: '17px', borderRadius: '9px', backgroundColor: '#B42318', color: '#fff', fontSize: '11px', lineHeight: '17px', fontWeight: 700, textAlign: 'center'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  fam: {display: 'flex', gap: '14px', paddingInline: '16px', paddingBlock: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  famBody: {flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '8px'},
  famTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'},
  famName: {fontSize: '17px', lineHeight: '22px', fontWeight: 650},
  famCount: {fontSize: '15px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  famNote: {fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  famFoot: {paddingInline: '16px', paddingBlock: '16px', fontSize: '14px', color: 'var(--color-text-secondary)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  ticks: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(20, 1fr)', gap: '3px', height: '22px'},
  mark: {borderRadius: '3px', backgroundColor: 'var(--color-background-muted)', transitionProperty: 'background-color', transitionDuration: '300ms'},
  shareLine: {position: 'absolute', top: '-4px', bottom: '-4px', width: '2px', marginInlineStart: '-1px', backgroundColor: 'var(--color-text-primary)'},
  update: {display: 'flex', gap: '14px', paddingInline: '16px', paddingTop: '16px', paddingBottom: '12px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  updateIcon: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', flexShrink: 0, borderRadius: '50%', backgroundColor: 'var(--color-background-muted)'},
  updateAlarm: {backgroundColor: 'var(--alarm-tint)', color: 'var(--alarm)'},
  updateText: {display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0},
  updateTitle: {fontSize: '16px', lineHeight: '22px', fontWeight: 650},
  updateBody: {fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  updateActions: {display: 'flex', paddingTop: '8px'},
  pill: {height: '44px', paddingInline: '18px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', fontWeight: 650, cursor: 'pointer', ...focus},
  ask: {display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '8px'},
  askRow: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '68px', padding: 0, paddingInline: '4px', borderWidth: 0, borderRadius: '12px', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', ...focus},
  askText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', paddingInline: '40px', paddingTop: '110px', textAlign: 'center'},
  emptyText: {margin: 0, fontSize: '16px', lineHeight: '23px', color: 'var(--color-text-secondary)'},
  toastDock: {flexShrink: 0},
  toast: {display: 'flex', alignItems: 'center', gap: '10px', minHeight: '50px', boxSizing: 'border-box', marginInline: '16px', marginBlock: '10px', paddingInline: '16px 4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', animationName: rise, animationDuration: '220ms'},
  toastText: {flex: 1, fontSize: '14px', lineHeight: '18px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '14px', borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', borderRadius: '12px', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
});
`;export{e as default};