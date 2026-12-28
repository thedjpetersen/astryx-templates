var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Festival Screening Grid: four days, five screens, twelve films. Star what you
 * want to see and the page tells you whether you can get to all of it.
 *
 * Frame: LayoutHeader (festival, days, copy plan) | LayoutContent: the grid of
 * screens by hour, then the day's plan beside a map of the town | LayoutPanel
 * end 336: the chosen film with every showing of it.
 *
 * Starred films take their poster's color; the rest stay a pale tint of it. A
 * line runs through the starred films in the order you would see them, and the
 * map draws the same walk. When two overlap, or the walk is longer than the
 * gap, both turn red and the page offers another showing that does fit.
 *
 * Responsive contract:
 * - >=1180px: grid, plan, map, and film side by side.
 * - <1180px: the film opens in a drawer; the grid scrolls sideways if it must.
 * - <=720px: the grid becomes a list by time, with Films, My plan, and Map as
 *   views, and the film opens from the bottom.
 *
 * Fixture policy: a made-up festival with fixed dates. Posters are drawn in
 * SVG. No clocks, randomness, or network images.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, CopyIcon, FootprintsIcon, StarIcon, TriangleAlertIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type VenueId = 'hall' | 'rex' | 'loft' | 'boat' | 'pier';

interface Venue {
  id: VenueId;
  name: string;
  seats: number;
  /** Place on the town map. */
  x: number;
  y: number;
}

const VENUES: Venue[] = [
  {id: 'hall', name: 'Harbour Hall', seats: 620, x: 226, y: 92},
  {id: 'rex', name: 'The Rex', seats: 340, x: 122, y: 66},
  {id: 'loft', name: 'Net Loft', seats: 120, x: 330, y: 74},
  {id: 'boat', name: 'Boathouse', seats: 90, x: 414, y: 122},
  {id: 'pier', name: 'Pier Screen', seats: 400, x: 176, y: 214},
];

const DAYS = [
  {short: 'Thu', date: '10', long: 'Thursday 10 June'},
  {short: 'Fri', date: '11', long: 'Friday 11 June'},
  {short: 'Sat', date: '12', long: 'Saturday 12 June'},
  {short: 'Sun', date: '13', long: 'Sunday 13 June'},
];

interface Film {
  title: string;
  by: string;
  from: string;
  minutes: number;
  /** Poster ground, text on it, and its second color. */
  ground: string;
  ink: string;
  pop: string;
  about: string;
}

const FILMS: Record<string, Film> = {
  salt: {title: 'The Salt Road', by: 'Inês Carvalho', from: 'Portugal', minutes: 112, ground: '#C8411B', ink: '#FFF3E4', pop: '#FFC56B', about: 'Two sisters drive their father’s last truckload of salt over the mountains, and argue the whole way.'},
  lamp: {title: 'Lamplighter', by: 'Tomasz Wrona', from: 'Poland', minutes: 94, ground: '#1C2A52', ink: '#F7EFD6', pop: '#F6C445', about: 'The man who lights the last gas lamps in Wrocław is told he has one winter left.'},
  heron: {title: 'Heron Season', by: 'Aiko Mori', from: 'Japan', minutes: 101, ground: '#0F6B62', ink: '#EFFAF3', pop: '#F2A0A6', about: 'A river warden counts birds for forty years. This spring the numbers do not add up.'},
  ninth: {title: 'The Ninth Floor', by: 'Dele Okafor', from: 'Nigeria', minutes: 118, ground: '#5B1E78', ink: '#FBEFFF', pop: '#FF9A3D', about: 'A lift breaks in a Lagos tower block, and nine families have to share one staircase.'},
  bread: {title: 'Bread & Thunder', by: 'Lucia Ferri', from: 'Italy', minutes: 88, ground: '#F0B429', ink: '#2B1A05', pop: '#C23B1E', about: 'A village baker enters a race he has no business winning.'},
  glass: {title: 'Glass Mountain', by: 'Eirik Dahl', from: 'Norway', minutes: 126, ground: '#2F6FB5', ink: '#F3FAFF', pop: '#CFEBFF', about: 'Three climbers wait out a storm in a hut built for two.'},
  motel: {title: 'Motel Orion', by: 'Carla Reyes', from: 'Mexico', minutes: 97, ground: '#B31857', ink: '#FFF0F5', pop: '#4FE0D2', about: 'Every guest checks in under a false name. So does the owner.'},
  swim: {title: 'Long Swim', by: 'Maeve Quinn', from: 'Ireland', minutes: 76, ground: '#0A7FA0', ink: '#F0FCFF', pop: '#FFDE59', about: 'At seventy-one, a retired ferry captain decides to cross the water without the ferry.'},
  moth: {title: 'Moth Hour', by: 'Petra Novák', from: 'Czechia', minutes: 83, ground: '#3A3F47', ink: '#F5F2EA', pop: '#D8C4F0', about: 'A night watchman and an insect scientist fall in love over one bright window.'},
  radio: {title: 'Radio Silence, Radio Love', by: 'Anand Rao', from: 'India', minutes: 134, ground: '#E0522F', ink: '#FFF6EC', pop: '#26324F', about: 'For ten years a DJ in Kochi plays songs for a listener who never calls. Then the phone rings.'},
  ten: {title: 'Ten Small Films', by: 'Ten new directors', from: 'Shorts', minutes: 92, ground: '#DDE3EA', ink: '#1B222B', pop: '#2453D6', about: 'Ten first films, none longer than twelve minutes. Stay for the one with the goat.'},
  tiger: {title: 'Paper Tiger', by: 'Linh Trần', from: 'Vietnam', minutes: 104, ground: '#1E7A3C', ink: '#F2FFF2', pop: '#FFB02E', about: 'A forger of old maps is hired to draw a country that never existed.'},
};

/** Each line is one screen on one day: film@start. */
const PROGRAM: Record<VenueId, string>[] = [
  {
    hall: 'heron@14:00 bread@16:30 salt@19:00 lamp@21:40',
    rex: 'ten@13:00 tiger@15:15 moth@17:50 ninth@20:00',
    loft: 'swim@12:30 motel@14:40 glass@17:15 heron@20:10',
    boat: 'moth@13:45 lamp@16:00 swim@18:30 bread@20:30',
    pier: 'radio@21:30',
  },
  {
    hall: 'glass@12:00 ninth@15:00 salt@18:00 radio@20:45',
    rex: 'lamp@11:30 heron@13:50 motel@16:30 tiger@19:15 moth@21:50',
    loft: 'ten@12:15 swim@14:30 bread@16:40 heron@19:00 lamp@21:30',
    boat: 'bread@13:00 tiger@15:10 ten@17:50 swim@20:15 motel@22:10',
    pier: 'motel@21:20',
  },
  {
    hall: 'bread@11:15 radio@13:30 glass@16:45 ninth@19:45 moth@22:30',
    rex: 'swim@11:45 salt@13:40 lamp@16:15 ten@18:40 heron@21:00',
    loft: 'tiger@12:00 moth@14:30 motel@16:40 salt@19:00 bread@21:40',
    boat: 'heron@12:40 swim@15:00 glass@17:00 tiger@20:00',
    pier: 'bread@21:30',
  },
  {
    hall: 'swim@11:00 tiger@13:00 heron@15:30 salt@18:15 glass@21:00',
    rex: 'motel@12:00 ninth@14:20 radio@17:10 lamp@20:20',
    loft: 'ten@11:30 glass@13:45 moth@16:40 swim@18:50 motel@20:50',
    boat: 'lamp@12:15 bread@14:30 ten@16:45 ninth@19:10',
    pier: 'lamp@21:30',
  },
];

interface Showing {
  id: string;
  day: number;
  venue: VenueId;
  film: string;
  start: number;
  end: number;
}

const SHOWINGS: Showing[] = PROGRAM.flatMap((venues, day) =>
  VENUES.flatMap(({id: venue}) =>
    venues[venue].split(' ').map(entry => {
      const [film, clock] = entry.split('@');
      const [hour, minute] = clock.split(':').map(Number);
      const start = hour * 60 + minute;
      return {id: \`\${day}-\${venue}-\${film}\`, day, venue, film, start, end: start + FILMS[film].minutes};
    }),
  ),
);

const START_STARS = ['1-rex-lamp', '1-loft-swim', '1-hall-salt', '1-rex-tiger', '1-pier-motel', '2-hall-radio', '2-boat-glass', '3-hall-heron', '0-loft-glass'];

const OPEN = 11 * 60;
const CLOSE = 24 * 60 + 15;

// ============= HELPERS =============

function venueOf(id: VenueId): Venue {
  return VENUES.find(venue => venue.id === id) ?? VENUES[0];
}

function clockOf(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function clockLong(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  return \`\${clockOf(minutes)} \${hour < 12 ? 'am' : 'pm'}\`;
}

/** Minutes on foot, from the distance on the map. */
function walkBetween(a: VenueId, b: VenueId): number {
  const [from, to] = [venueOf(a), venueOf(b)];
  return Math.round(Math.hypot(from.x - to.x, from.y - to.y) / 17);
}

interface Hop {
  from: Showing;
  to: Showing;
  gap: number;
  walk: number;
  isClash: boolean;
}

function hopsOf(plan: Showing[]): Hop[] {
  return plan.slice(1).map((to, i) => {
    const from = plan[i];
    const gap = to.start - from.end;
    const walk = walkBetween(from.venue, to.venue);
    return {from, to, gap, walk, isClash: gap < walk};
  });
}

function planFor(stars: string[], day: number): Showing[] {
  return SHOWINGS.filter(show => show.day === day && stars.includes(show.id)).sort((a, b) => a.start - b.start);
}

function clashNote({from, to, gap, walk}: Hop): string {
  if (gap < 0) return \`\${FILMS[to.film].title} starts \${-gap} min before \${FILMS[from.film].title} ends\`;
  return \`\${gap} min between them, and the walk takes \${walk}\`;
}

/** The first other showing of either film that fits with everything else. */
function wayOut(hop: Hop, stars: string[]): {drop: Showing; add: Showing} | null {
  for (const drop of [hop.to, hop.from]) {
    const rest = stars.filter(id => id !== drop.id);
    for (const add of SHOWINGS) {
      if (add.film !== drop.film || add.id === drop.id || rest.includes(add.id)) continue;
      const clashes = hopsOf(planFor([...rest, add.id], add.day)).some(other => other.isClash && (other.from.id === add.id || other.to.id === add.id));
      if (!clashes) return {drop, add};
    }
  }
  return null;
}

/** A pale wash of the poster's color, for films that are not starred. */
function tintOf(ground: string): string {
  return \`light-dark(color-mix(in srgb, \${ground} 14%, #FFFFFF), color-mix(in srgb, \${ground} 42%, #1D1F22))\`;
}

function toggled(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter(other => other !== id) : [...list, id];
}

// ============= POSTERS =============

function posterArt(id: string, pop: string, ink: string): ReactNode {
  switch (id) {
    case 'salt':
      return (
        <>
          <circle cx="86" cy="30" r="17" fill={pop} />
          <path d="M-4 92 34 38 58 66 78 46 126 92Z" fill={ink} />
          <path d="M52 92 60 72 66 72 86 92Z" fill="#7E2410" />
        </>
      );
    case 'lamp':
      return (
        <>
          <path d="M60 28 -6 100H126Z" fill={pop} opacity="0.28" />
          <rect x="57" y="34" width="6" height="66" fill={ink} />
          <path d="M48 34 52 14H68L72 34Z" fill={pop} />
          <path d="M50 14H70L60 6Z" fill={ink} />
        </>
      );
    case 'heron':
      return (
        <>
          <circle cx="82" cy="34" r="22" fill={pop} />
          <path d="M20 20 44 24C54 26 48 42 52 50 58 60 82 56 92 66 76 72 52 72 44 58 38 48 46 34 40 30Z" fill={ink} />
          <path d="M60 66V94M70 67V94" stroke={ink} strokeWidth="2.4" />
          <path d="M0 84H120" stroke={ink} strokeWidth="1.6" opacity="0.5" />
        </>
      );
    case 'ninth':
      return (
        <>
          <rect x="28" y="8" width="64" height="90" fill={ink} opacity="0.16" />
          {Array.from({length: 20}, (_, i) => (
            <rect key={i} x={35 + (i % 4) * 14} y={15 + Math.floor(i / 4) * 16} width="8" height="10" fill={i === 6 ? pop : ink} opacity={i === 6 ? 1 : 0.55} />
          ))}
        </>
      );
    case 'bread':
      return (
        <>
          <path d="M66 4 42 44H58L46 80 84 34H66L78 4Z" fill={pop} />
          <ellipse cx="60" cy="76" rx="38" ry="15" fill={ink} />
          <path d="M40 72 48 82M55 69 63 81M70 70 78 80" stroke="#F0B429" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'glass':
      return (
        <>
          <path d="M60 8 104 92H16Z" fill={pop} />
          <path d="M60 8 74 92H16Z" fill={ink} />
          <path d="M60 8 50 60 74 92 104 92Z" fill="#8FC4EE" />
          <rect x="24" y="78" width="13" height="10" fill="#17395E" />
        </>
      );
    case 'motel':
      return (
        <>
          <path d="M22 26H82L98 42 82 58H22Z" fill={pop} />
          {[34, 47, 60].map(x => (
            <circle key={x} cx={x} cy={42 + (x - 47) / 5} r="4" fill="#B31857" />
          ))}
          <rect x="48" y="58" width="6" height="40" fill={ink} />
          <circle cx="102" cy="18" r="3" fill={ink} />
          <circle cx="14" cy="14" r="2.4" fill={ink} />
        </>
      );
    case 'swim':
      return (
        <>
          <circle cx="60" cy="40" r="15" fill={pop} />
          <path d="M0 48Q15 40 30 48T60 48 90 48 120 48V92H0Z" fill="#07607B" />
          <path d="M0 64Q15 56 30 64T60 64 90 64 120 64" stroke={ink} strokeWidth="3" fill="none" />
          <path d="M0 80Q15 72 30 80T60 80 90 80 120 80" stroke={ink} strokeWidth="3" fill="none" opacity="0.6" />
        </>
      );
    case 'moth':
      return (
        <>
          <circle cx="60" cy="42" r="34" fill={pop} opacity="0.25" />
          <path d="M60 38C44 10 14 18 20 42 24 56 48 56 60 48 72 56 96 56 100 42 106 18 76 10 60 38Z" fill={pop} />
          <path d="M60 48C46 56 38 74 50 78 58 80 60 64 60 58 60 64 62 80 70 78 82 74 74 56 60 48Z" fill={ink} />
          <circle cx="38" cy="36" r="6" fill="#3A3F47" />
          <circle cx="82" cy="36" r="6" fill="#3A3F47" />
        </>
      );
    case 'radio':
      return (
        <>
          {[14, 26, 38, 50].map(r => (
            <circle key={r} cx="60" cy="46" r={r} fill="none" stroke={ink} strokeWidth="4" opacity={1.1 - r / 60} />
          ))}
          <path d="M60 58C36 42 44 26 53 28 58 29 60 34 60 36 60 34 62 29 67 28 76 26 84 42 60 58Z" fill={pop} />
        </>
      );
    case 'ten':
      return (
        <>
          {Array.from({length: 10}, (_, i) => (
            <circle key={i} cx={20 + (i % 5) * 20} cy={32 + Math.floor(i / 5) * 26} r={i === 7 ? 11 : 7} fill={i === 7 ? pop : ink} />
          ))}
        </>
      );
    default:
      return (
        <>
          <path d="M20 18 48 10 76 20 102 12V74L76 82 48 72 20 80Z" fill={ink} />
          <path d="M48 10V72M76 20V82" stroke="#1E7A3C" strokeWidth="2" />
          <path d="M28 60C38 34 54 62 62 42S88 30 96 26" fill="none" stroke={pop} strokeWidth="6" strokeDasharray="9 6" />
        </>
      );
  }
}

function Poster({film}: {film: string}) {
  const {ground, pop, ink} = FILMS[film];
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" {...stylex.props(s.art)} aria-hidden>
      <rect x="-10" y="-10" width="140" height="110" fill={ground} />
      {posterArt(film, pop, ink)}
    </svg>
  );
}

// ============= PAGE =============

export default function FestivalScreeningGrid() {
  const [day, setDay] = useState(1);
  const [stars, setStars] = useState(START_STARS);
  const [film, setFilm] = useState('salt');
  const [isFilmOpen, setIsFilmOpen] = useState(false);
  const [venue, setVenue] = useState<VenueId | null>(null);
  const [view, setView] = useState('films');
  const [copied, setCopied] = useState('');

  const isNarrow = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 720px)');

  const plan = planFor(stars, day);
  const hops = hopsOf(plan);
  const clashing = new Set(hops.filter(hop => hop.isClash).flatMap(hop => [hop.from.id, hop.to.id]));

  const star = (id: string) => setStars(list => toggled(list, id));
  const open = (id: string) => {
    setFilm(id);
    setIsFilmOpen(true);
  };
  const swap = (drop: string, add: string) => setStars(list => [...list.filter(id => id !== drop), add]);

  const planText = DAYS.flatMap(({long}, index) => {
    const list = planFor(stars, index);
    return list.length ? [long, ...list.map(show => \`  \${clockLong(show.start)}  \${FILMS[show.film].title}, \${venueOf(show.venue).name}\`)] : [];
  }).join('\\n');

  const filmPane = <FilmPane film={film} stars={stars} day={day} onStar={star} onDay={setDay} onClose={isNarrow ? () => setIsFilmOpen(false) : undefined} />;
  const planPane = <PlanPane day={day} plan={plan} hops={hops} stars={stars} onOpen={open} onStar={star} onSwap={swap} />;
  const mapPane = <TownMap plan={plan} hops={hops} venue={venue} onVenue={id => setVenue(venue === id ? null : id)} />;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <svg viewBox="0 0 36 36" {...stylex.props(s.mark)} aria-hidden>
                  <circle cx="18" cy="18" r="18" fill="var(--sea)" />
                  <path d="M4.5 21q4.5-4 9 0t9 0 9 0" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M8 27q3.4-3 6.7 0t6.7 0 6.6 0" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
                  <circle cx="18" cy="11.5" r="4" fill="#FFC56B" />
                </svg>
                <h1 {...stylex.props(s.h1)}>Low Tide Film Festival</h1>
              </div>
              <div {...stylex.props(s.days)} role="tablist" aria-label="Day">
                {DAYS.map(({short, date, long}, index) => {
                  const count = planFor(stars, index).length;
                  return (
                    <button
                      key={short}
                      type="button"
                      role="tab"
                      aria-selected={index === day}
                      aria-label={\`\${long}, \${count} starred\`}
                      onClick={() => setDay(index)}
                      {...stylex.props(s.day, index === day && s.dayOn)}>
                      <span {...stylex.props(s.dayName)}>
                        {short} {date}
                      </span>
                      <span {...stylex.props(s.dayStars, index === day && s.dayStarsOn)}>
                        {count > 0 && <StarGlyph isOn />}
                        {count > 0 ? count : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              {!isPhone && (
                <Button
                  label={copied === planText ? 'Copied' : 'Copy my plan'}
                  variant="primary"
                  isDisabled={stars.length === 0}
                  icon={<Icon icon={copied === planText ? CheckIcon : CopyIcon} size="sm" />}
                  onClick={() => {
                    void navigator.clipboard?.writeText(planText).catch(() => undefined);
                    setCopied(planText);
                  }}
                />
              )}
            </div>
          </LayoutHeader>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={336} hasDivider padding={0} label="Film">
              {filmPane}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0}>
            {isPhone ? (
              <div {...stylex.props(s.phone)}>
                <SegmentedControl label="View" layout="fill" value={view} onChange={setView}>
                  <SegmentedControlItem value="films" label="Films" />
                  <SegmentedControlItem value="plan" label="My plan" icon={clashing.size ? <Icon icon={TriangleAlertIcon} size="sm" /> : undefined} />
                  <SegmentedControlItem value="map" label="Map" />
                </SegmentedControl>
                {view === 'films' && <TimeList day={day} stars={stars} clashing={clashing} onOpen={open} onStar={star} />}
                {view === 'plan' && planPane}
                {view === 'map' && mapPane}
              </div>
            ) : (
              <div {...stylex.props(s.main)}>
                <Grid day={day} stars={stars} hops={hops} clashing={clashing} film={film} venue={venue} onOpen={open} onStar={star} />
                <div {...stylex.props(s.lower)}>
                  {planPane}
                  {mapPane}
                </div>
              </div>
            )}
          </LayoutContent>
        }
      />
      {isPhone ? (
        <BottomSheet label={FILMS[film].title} isOpen={isFilmOpen} onOpenChange={setIsFilmOpen} padding={0} height="tall">
          {filmPane}
        </BottomSheet>
      ) : (
        isNarrow && (
          <Drawer label={FILMS[film].title} isOpen={isFilmOpen} onOpenChange={setIsFilmOpen} width={360} padding={0}>
            {filmPane}
          </Drawer>
        )
      )}
    </div>
  );
}

function StarGlyph({isOn}: {isOn: boolean}) {
  return (
    <svg viewBox="0 0 20 20" {...stylex.props(s.star, isOn && s.starOn)} aria-hidden>
      <path d="M10 2.2l2.4 5 5.4.7-4 3.8 1 5.4L10 14.5l-4.8 2.6 1-5.4-4-3.8 5.4-.7z" />
    </svg>
  );
}

// ============= GRID =============

function across(minutes: number): number {
  return ((minutes - OPEN) / (CLOSE - OPEN)) * 100;
}

const ROW = 82;

interface GridProps {
  day: number;
  stars: string[];
  hops: Hop[];
  clashing: Set<string>;
  film: string;
  venue: VenueId | null;
  onOpen: (film: string) => void;
  onStar: (id: string) => void;
}

function Grid({day, stars, hops, clashing, film, venue, onOpen, onStar}: GridProps) {
  const hours = Array.from({length: 14}, (_, i) => 11 + i);
  const rowOf = (id: VenueId) => VENUES.findIndex(other => other.id === id) * ROW + ROW / 2;
  return (
    <section {...stylex.props(s.gridScroll)} aria-label={\`Films on \${DAYS[day].long}\`}>
      <div {...stylex.props(s.grid)}>
        <div {...stylex.props(s.names)}>
          {VENUES.map(({id, name, seats}, index) => (
            <div key={id} {...stylex.props(s.name, venue === id && s.nameOn)}>
              <span {...stylex.props(s.venueNumber, venue === id && s.venueNumberOn)}>{index + 1}</span>
              <span {...stylex.props(s.nameText)}>
                <span {...stylex.props(s.strong)}>{name}</span>
                <span {...stylex.props(s.quiet)}>{seats} seats</span>
              </span>
            </div>
          ))}
        </div>
        <div {...stylex.props(s.time)}>
          <div {...stylex.props(s.ruler)}>
            {hours.map(hour => (
              <span key={hour} {...stylex.props(s.hour, s.left(across(hour * 60)))}>
                {hour === 12 ? 'Noon' : hour === 24 ? '12' : hour % 12}
              </span>
            ))}
          </div>
          <div {...stylex.props(s.field)}>
            {hours.map(hour => (
              <span key={hour} {...stylex.props(s.hourLine, s.left(across(hour * 60)))} />
            ))}
            {VENUES.map(({id}, index) => (
              <span key={id} {...stylex.props(s.lane, venue === id && s.laneOn, s.top(index * ROW))} />
            ))}
            <svg viewBox={\`0 0 100 \${ROW * VENUES.length}\`} preserveAspectRatio="none" {...stylex.props(s.route)} aria-hidden>
              {hops.filter(hop => hop.gap >= 0).map(({from, to, isClash}) => {
                const [x1, y1, x2, y2] = [across(from.end) - 0.4, rowOf(from.venue), across(to.start) + 0.4, rowOf(to.venue)];
                const bend = Math.max(2, Math.abs(x2 - x1) / 2);
                return (
                  <path
                    key={to.id}
                    d={\`M\${x1} \${y1}C\${x1 + bend} \${y1} \${x2 - bend} \${y2} \${x2} \${y2}\`}
                    vectorEffect="non-scaling-stroke"
                    {...stylex.props(s.routeLine, isClash && s.routeClash)}
                  />
                );
              })}
            </svg>
            {hops
              .filter(hop => hop.isClash)
              .map(({from, to, gap, walk}) => (
                <span key={to.id} {...stylex.props(s.overlap, s.left(across((from.end + to.start) / 2)), s.top((rowOf(from.venue) + rowOf(to.venue)) / 2))}>
                  {gap < 0 ? \`\${-gap} min overlap\` : \`\${walk - gap} min late\`}
                </span>
              ))}
            {SHOWINGS.filter(show => show.day === day).map(show => {
              const {title, ground, ink, pop} = FILMS[show.film];
              const isStarred = stars.includes(show.id);
              return (
                <div
                  key={show.id}
                  {...stylex.props(
                    s.block,
                    s.place(across(show.start), across(show.end) - across(show.start), VENUES.findIndex(other => other.id === show.venue) * ROW + 5),
                    isStarred ? s.blockStarred(ground, ink) : s.blockPlain(tintOf(show.film === 'ten' ? pop : ground)),
                    film === show.film && s.blockChosen,
                    clashing.has(show.id) && s.blockClash,
                  )}>
                  <button type="button" onClick={() => onOpen(show.film)} {...stylex.props(s.blockButton)}>
                    <span {...stylex.props(s.blockTitle)}>{title}</span>
                    <span {...stylex.props(s.blockTime)}>{clockOf(show.start)}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={isStarred}
                    aria-label={\`\${isStarred ? 'Unstar' : 'Star'} \${title} at \${clockLong(show.start)}\`}
                    onClick={() => onStar(show.id)}
                    {...stylex.props(s.blockStar)}>
                    <StarGlyph isOn={isStarred} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

interface TimeListProps {
  day: number;
  stars: string[];
  clashing: Set<string>;
  onOpen: (film: string) => void;
  onStar: (id: string) => void;
}

function TimeList({day, stars, clashing, onOpen, onStar}: TimeListProps) {
  const list = SHOWINGS.filter(show => show.day === day).sort((a, b) => a.start - b.start);
  return (
    <ul {...stylex.props(s.list)}>
      {list.map(show => {
        const isStarred = stars.includes(show.id);
        return (
          <li key={show.id} {...stylex.props(s.listRow, isStarred && s.listRowOn, clashing.has(show.id) && s.listRowClash)}>
            <button type="button" onClick={() => onOpen(show.film)} {...stylex.props(s.listButton)}>
              <span {...stylex.props(s.listTime)}>{clockLong(show.start)}</span>
              <span {...stylex.props(s.listArt)}>
                <Poster film={show.film} />
              </span>
              <span {...stylex.props(s.nameText)}>
                <span {...stylex.props(s.strong)}>{FILMS[show.film].title}</span>
                <span {...stylex.props(s.quiet)}>
                  {venueOf(show.venue).name}, {FILMS[show.film].minutes} min
                </span>
              </span>
            </button>
            <IconButton
              label={\`\${isStarred ? 'Unstar' : 'Star'} \${FILMS[show.film].title}\`}
              variant="ghost"
              icon={<StarGlyph isOn={isStarred} />}
              onClick={() => onStar(show.id)}
            />
          </li>
        );
      })}
    </ul>
  );
}

// ============= PLAN =============

interface PlanPaneProps {
  day: number;
  plan: Showing[];
  hops: Hop[];
  stars: string[];
  onOpen: (film: string) => void;
  onStar: (id: string) => void;
  onSwap: (drop: string, add: string) => void;
}

function PlanPane({day, plan, hops, stars, onOpen, onStar, onSwap}: PlanPaneProps) {
  const clashes = hops.filter(hop => hop.isClash).length;
  return (
    <section {...stylex.props(s.plan)} aria-label="My plan">
      <h2 {...stylex.props(s.h2)}>
        My {DAYS[day].long.split(' ')[0]}
        {plan.length > 0 && (
          <span {...stylex.props(s.h2Note, clashes > 0 && s.bad)}>
            {clashes > 0 ? \`\${clashes} \${clashes === 1 ? 'clash' : 'clashes'}\` : 'It all fits'}
          </span>
        )}
      </h2>
      {plan.length === 0 && <EmptyState title="Nothing starred yet" description="Star a film and it shows up here, with the walk between screens." icon={<Icon icon={StarIcon} size="lg" />} isCompact />}
      <ol {...stylex.props(s.planList)}>
        {plan.map((show, index) => {
          const hop = index > 0 ? hops[index - 1] : null;
          const way = hop?.isClash ? wayOut(hop, stars) : null;
          return (
            <li key={show.id} {...stylex.props(s.planItem)}>
              {hop && !hop.isClash && (
                <p {...stylex.props(s.hop)}>
                  <Icon icon={FootprintsIcon} size="xsm" />
                  {hop.walk === 0 ? 'Same screen' : \`\${hop.walk} min walk\`}, {hop.gap - hop.walk} min to spare
                </p>
              )}
              {hop?.isClash && (
                <div {...stylex.props(s.clash)}>
                  <p {...stylex.props(s.clashText)}>
                    <Icon icon={TriangleAlertIcon} size="sm" />
                    {clashNote(hop)}
                  </p>
                  {way && (
                    <Button
                      size="sm"
                      variant="secondary"
                      label={\`See \${FILMS[way.add.film].title} on \${DAYS[way.add.day].short} at \${clockLong(way.add.start)}\`}
                      onClick={() => onSwap(way.drop.id, way.add.id)}
                    />
                  )}
                </div>
              )}
              <div {...stylex.props(s.planRow)}>
                <span {...stylex.props(s.planTime)}>{clockLong(show.start)}</span>
                <button type="button" onClick={() => onOpen(show.film)} {...stylex.props(s.planFilm)}>
                  <span {...stylex.props(s.planArt)}>
                    <Poster film={show.film} />
                  </span>
                  <span {...stylex.props(s.nameText)}>
                    <span {...stylex.props(s.strong)}>{FILMS[show.film].title}</span>
                    <span {...stylex.props(s.quiet)}>{venueOf(show.venue).name}</span>
                  </span>
                </button>
                <IconButton label={\`Take \${FILMS[show.film].title} off my plan\`} size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onStar(show.id)} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ============= MAP =============

interface TownMapProps {
  plan: Showing[];
  hops: Hop[];
  venue: VenueId | null;
  onVenue: (id: VenueId) => void;
}

function TownMap({plan, hops, venue, onVenue}: TownMapProps) {
  const steps = hops.reduce((sum, hop) => sum + hop.walk, 0);
  return (
    <section {...stylex.props(s.map)} aria-label="Map">
      <svg viewBox="0 -44 500 340" preserveAspectRatio="xMidYMid slice" {...stylex.props(s.mapArt)} role="group" aria-label="Town map">
        <rect y="-44" width="500" height="340" fill="var(--water)" />
        <path d="M0-44H500V176C470 186 452 158 424 160 392 162 380 126 346 126 306 126 300 146 262 146 226 146 214 132 180 136 130 142 96 176 58 168 34 164 20 176 0 172Z" fill="var(--sand)" />
        <path d="M0-44H500V160C470 170 456 142 426 144 394 146 384 110 348 110 304 110 298 130 262 130 224 130 212 116 178 120 128 126 96 160 58 152 34 148 20 160 0 156Z" fill="var(--land)" />
        <g stroke="var(--street)" strokeWidth="7" fill="none" strokeLinecap="round">
          <path d="M-10 84C90 92 150 88 226 104S380 92 510 112" />
          <path d="M122-50V92M226-50V104M330-50V98M414-50V120M60-50 40 88" strokeWidth="4.5" />
          <path d="M-10 30H510" strokeWidth="4.5" />
        </g>
        <path d="M348 30h42v36h-42zM140 4h64v18h-64zM420 40h60v44h-60z" fill="var(--park)" />
        <path d="M184 128 168 236H182L198 128Z" fill="var(--street)" />
        <path d="M150 232h52v20h-52z" fill="var(--street)" />
        <g fill="none" stroke="var(--wave)" strokeWidth="2.4" strokeLinecap="round">
          <path d="M256 196q8-6 16 0t16 0M340 240q8-6 16 0t16 0M60 226q8-6 16 0t16 0M430 210q8-6 16 0t16 0M262 262q8-6 16 0t16 0" />
        </g>
        {hops.map(({from, to, isClash}) => {
          const [a, b] = [venueOf(from.venue), venueOf(to.venue)];
          const lift = Math.hypot(a.x - b.x, a.y - b.y) / 5;
          return <path key={to.id} d={\`M\${a.x} \${a.y}Q\${(a.x + b.x) / 2 + lift / 2} \${(a.y + b.y) / 2 + lift} \${b.x} \${b.y}\`} {...stylex.props(s.mapRoute, isClash && s.mapRouteClash)} />;
        })}
        {VENUES.map(({id, name, x, y}, index) => {
          const isUsed = plan.some(show => show.venue === id);
          return (
            <g
              key={id}
              role="button"
              tabIndex={0}
              aria-pressed={venue === id}
              aria-label={name}
              onClick={() => onVenue(id)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onVenue(id);
                }
              }}
              {...stylex.props(s.pin)}>
              <circle cx={x} cy={y} r={venue === id ? 17 : 14} {...stylex.props(s.pinDot, isUsed && s.pinDotOn)} />
              <text x={x} y={y + 5} textAnchor="middle" {...stylex.props(s.pinNumber, isUsed && s.pinNumberOn)}>
                {index + 1}
              </text>
              <text x={x} y={id === 'pier' ? y + 32 : y - 22} textAnchor="middle" {...stylex.props(s.pinName)}>
                {name}
              </text>
            </g>
          );
        })}
      </svg>
      <p {...stylex.props(s.mapNote)}>{steps > 0 ? \`\${steps} min of walking\` : 'No walking yet'}</p>
    </section>
  );
}

// ============= FILM =============

interface FilmPaneProps {
  film: string;
  stars: string[];
  day: number;
  onStar: (id: string) => void;
  onDay: (day: number) => void;
  /** Set when the film is in a drawer or sheet. */
  onClose?: () => void;
}

function FilmPane({film, stars, day, onStar, onDay, onClose}: FilmPaneProps) {
  const {title, by, from, minutes, about} = FILMS[film];
  return (
    <article {...stylex.props(s.film)}>
      <div {...stylex.props(s.filmArt)}>
        <Poster film={film} />
        {onClose && (
          <button type="button" aria-label="Close" onClick={onClose} {...stylex.props(s.close)}>
            <Icon icon={XIcon} size="sm" />
          </button>
        )}
      </div>
      <div {...stylex.props(s.filmText)}>
        <h2 {...stylex.props(s.filmTitle)}>{title}</h2>
        <p {...stylex.props(s.filmBy)}>
          {by}
          <br />
          {from}, {minutes} minutes
        </p>
        <p {...stylex.props(s.about)}>{about}</p>
        <h3 {...stylex.props(s.h2, s.showingsHead)}>Showings</h3>
        <ul {...stylex.props(s.showings)}>
          {SHOWINGS.filter(show => show.film === film).map(show => {
            const isStarred = stars.includes(show.id);
            const others = isStarred ? stars : [...stars, show.id];
            const clash = hopsOf(planFor(others, show.day)).find(hop => hop.isClash && (hop.from.id === show.id || hop.to.id === show.id));
            const other = clash && (clash.from.id === show.id ? clash.to : clash.from);
            return (
              <li key={show.id} {...stylex.props(s.showing)}>
                <button type="button" onClick={() => onDay(show.day)} {...stylex.props(s.showingButton)}>
                  <span {...stylex.props(s.strong, show.day === day && s.showingToday)}>
                    {DAYS[show.day].short} {clockLong(show.start)}
                  </span>
                  <span {...stylex.props(s.quiet)}>{venueOf(show.venue).name}</span>
                  {other && <span {...stylex.props(s.quiet, isStarred && s.bad)}>{other.film === film ? 'Overlaps the one you starred' : \`Clashes with \${FILMS[other.film].title}\`}</span>}
                </button>
                <Button
                  label={isStarred ? 'Starred' : 'Star'}
                  size="sm"
                  variant={isStarred ? 'primary' : 'secondary'}
                  aria-pressed={isStarred}
                  icon={<StarGlyph isOn={isStarred} />}
                  onClick={() => onStar(show.id)}
                  style={{flexShrink: 0}}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 720px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--sea': 'light-dark(#0B5F73, #2596AE)',
  '--water': 'light-dark(#BFE0E6, #123841)',
  '--wave': 'light-dark(#8CC4CF, #24596A)',
  '--sand': 'light-dark(#F3E3BF, #4A422F)',
  '--land': 'light-dark(#F7F4EC, #26282B)',
  '--street': 'light-dark(#FFFFFF, #3B3E43)',
  '--park': 'light-dark(#CFE5C4, #28402F)',
  '--clash': 'light-dark(#D01F3C, #FF6B7E)',
  '--clash-soft': 'light-dark(#FDE6E9, #48202A)',
  '--color-background-body': 'light-dark(#FFFFFF, #17181A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1F22)',
  '--color-border': 'light-dark(#E1E4E8, #33373C)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  strong: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  bad: {color: 'var(--clash)'},
  h2: {display: 'flex', alignItems: 'baseline', gap: 10, margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 650},
  h2Note: {fontSize: 14, lineHeight: '20px', fontWeight: 500, color: 'var(--color-text-secondary)'},
  art: {display: 'block', width: '100%', height: '100%'},

  // ---- header ----
  header: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: {default: 'nowrap', [PHONE]: 'wrap'},
    columnGap: 20,
    rowGap: 8,
    minHeight: 64,
    paddingInline: 16,
    paddingBlock: {default: 0, [PHONE]: 10},
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  mark: {width: 36, height: 36, flexShrink: 0},
  h1: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  days: {display: 'flex', flexGrow: 1, justifyContent: 'center', gap: 4, width: {default: 'auto', [PHONE]: '100%'}},
  day: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    flexGrow: {default: 0, [PHONE]: 1},
    paddingInline: {default: 16, [PHONE]: 4},
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  dayOn: {
    backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'},
    color: 'var(--color-on-accent)',
  },
  dayName: {fontSize: 16, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  dayStars: {display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  dayStarsOn: {color: 'inherit'},
  star: {width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round', flexShrink: 0},
  starOn: {fill: 'currentColor'},

  // ---- main ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 790},
  phone: {display: 'flex', flexDirection: 'column', gap: 12, padding: 12},
  gridScroll: {overflowX: 'auto', paddingInline: 16, paddingBlockEnd: 14, flexShrink: 0},
  grid: {display: 'grid', gridTemplateColumns: '156px minmax(860px, 1fr)'},
  names: {paddingBlockStart: 34, position: 'sticky', insetInlineStart: -16, zIndex: 3, backgroundColor: 'var(--color-background-surface)'},
  name: {display: 'flex', alignItems: 'center', gap: 10, height: 82, paddingInlineEnd: 8},
  nameOn: {color: 'var(--sea)'},
  venueNumber: {
    display: 'grid',
    placeItems: 'center',
    width: 26,
    height: 26,
    flexShrink: 0,
    borderRadius: 13,
    boxShadow: 'inset 0 0 0 1.5px currentColor',
    fontSize: 14,
    fontWeight: 650,
  },
  venueNumberOn: {backgroundColor: 'var(--sea)', color: 'var(--color-background-surface)'},
  nameText: {display: 'flex', flexDirection: 'column', minWidth: 0, textAlign: 'start'},
  time: {minWidth: 0},
  ruler: {position: 'relative', height: 34},
  hour: {
    position: 'absolute',
    insetBlockEnd: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  left: (at: number) => ({insetInlineStart: \`\${at.toFixed(3)}%\`}),
  top: (at: number) => ({insetBlockStart: at}),
  field: {position: 'relative', height: 410},
  hourLine: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border)', opacity: 0.7},
  lane: {position: 'absolute', insetInline: 0, height: 82, boxShadow: 'inset 0 1px 0 var(--color-border)'},
  laneOn: {backgroundColor: 'color-mix(in srgb, var(--sea) 14%, transparent)'},
  route: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible'},
  routeLine: {fill: 'none', stroke: 'var(--color-text-primary)', strokeWidth: 2.5, strokeLinecap: 'round', strokeDasharray: '1 6'},
  routeClash: {stroke: 'var(--clash)', strokeWidth: 3, strokeDasharray: 'none'},
  overlap: {
    position: 'absolute',
    zIndex: 2,
    transform: 'translate(-50%, -50%)',
    paddingInline: 9,
    paddingBlock: 2,
    borderRadius: 999,
    backgroundColor: 'var(--clash)',
    color: 'var(--color-background-surface)',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  place: (at: number, width: number, top: number) => ({
    insetInlineStart: \`calc(\${at.toFixed(3)}% + 1px)\`,
    width: \`calc(\${width.toFixed(3)}% - 2px)\`,
    insetBlockStart: top,
  }),
  block: {
    position: 'absolute',
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
    transitionProperty: 'background-color, color',
    transitionDuration: '160ms',
  },
  blockPlain: (tint: string) => ({backgroundColor: tint}),
  blockStarred: (ground: string, ink: string) => ({backgroundColor: ground, color: ink}),
  blockChosen: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)'},
  blockClash: {boxShadow: 'inset 0 0 0 3px var(--clash), inset 0 0 0 5px var(--color-background-surface)'},
  blockButton: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    paddingInline: 9,
    paddingBlock: 8,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  blockTitle: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
    overflow: 'hidden',
    fontSize: 14,
    lineHeight: '17px',
    fontWeight: 650,
  },
  blockTime: {fontSize: 14, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  blockStar: {
    position: 'absolute',
    insetBlockEnd: 0,
    insetInlineEnd: 0,
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 32,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },

  // ---- plan and map ----
  lower: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    flexGrow: 1,
    minHeight: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  plan: {display: 'flex', flexDirection: 'column', gap: 10, paddingInline: {default: 16, [PHONE]: 4}, paddingBlock: 16, minWidth: 0, overflowY: {default: 'auto', [PHONE]: 'visible'}},
  planList: {display: 'flex', flexDirection: 'column', margin: 0, padding: 0, listStyle: 'none'},
  planItem: {display: 'flex', flexDirection: 'column'},
  planRow: {display: 'flex', alignItems: 'center', gap: 10},
  planTime: {width: 66, flexShrink: 0, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  planFilm: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    minWidth: 0,
    padding: 4,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  planArt: {width: 48, height: 40, borderRadius: 7, overflow: 'hidden', flexShrink: 0},
  hop: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    margin: 0,
    marginInlineStart: 80,
    paddingBlock: 2,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  clash: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 8,
    marginBlock: 4,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: 12,
    backgroundColor: 'var(--clash-soft)',
  },
  clashText: {display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 550, color: 'var(--clash)'},

  map: {position: 'relative', display: 'flex', minHeight: {default: 300, [PHONE]: 0}, aspectRatio: {default: 'auto', [PHONE]: '500 / 340'}, overflow: 'hidden', borderRadius: {default: 0, [PHONE]: 16}},
  mapArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  mapRoute: {fill: 'none', stroke: 'var(--color-text-primary)', strokeWidth: 3, strokeDasharray: '1 7', strokeLinecap: 'round'},
  mapRouteClash: {stroke: 'var(--clash)', strokeWidth: 4, strokeDasharray: 'none'},
  mapNote: {
    position: 'absolute',
    insetInlineEnd: 12,
    insetBlockEnd: 12,
    margin: 0,
    paddingInline: 12,
    paddingBlock: 5,
    borderRadius: 999,
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 550,
  },
  pin: {cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  pinDot: {fill: 'var(--color-background-surface)', stroke: 'var(--sea)', strokeWidth: 2.5},
  pinDotOn: {fill: 'var(--sea)'},
  pinNumber: {fill: 'var(--color-text-primary)', fontSize: 15, fontWeight: 700},
  pinNumberOn: {fill: 'var(--color-background-surface)'},
  pinName: {
    fill: 'var(--color-text-primary)',
    fontSize: 13.5,
    fontWeight: 600,
    paintOrder: 'stroke',
    stroke: 'var(--land)',
    strokeWidth: 4,
    strokeLinejoin: 'round',
  },

  // ---- film ----
  film: {display: 'flex', flexDirection: 'column'},
  filmArt: {position: 'relative', height: {default: 248, [NARROW]: 220}, flexShrink: 0},
  close: {
    position: 'absolute',
    insetBlockStart: 14,
    insetInlineEnd: 14,
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  filmText: {display: 'flex', flexDirection: 'column', gap: 8, padding: 20},
  filmTitle: {margin: 0, fontSize: 28, lineHeight: '32px', fontWeight: 700, letterSpacing: '-0.02em', textWrap: 'balance'},
  filmBy: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  about: {margin: 0, fontSize: 16, lineHeight: '24px'},
  showingsHead: {marginBlockStart: 12},
  showings: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10},
  showing: {display: 'flex', alignItems: 'flex-start', gap: 8},
  showingButton: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  showingToday: {fontWeight: 700},

  // ---- phone list ----
  list: {display: 'flex', flexDirection: 'column', gap: 4, margin: 0, padding: 0, listStyle: 'none'},
  listRow: {display: 'flex', alignItems: 'center', gap: 4, padding: 6, borderRadius: 14},
  listRowOn: {backgroundColor: 'var(--color-accent-muted)'},
  listRowClash: {backgroundColor: 'var(--clash-soft)'},
  listButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 10,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  listTime: {width: 62, flexShrink: 0, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  listArt: {width: 56, height: 46, borderRadius: 8, overflow: 'hidden', flexShrink: 0},
});
`;export{e as default};