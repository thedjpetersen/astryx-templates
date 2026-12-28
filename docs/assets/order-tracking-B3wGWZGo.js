var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Track one parcel: where the van is, when it gets here, how it came.
 *
 * Frame: Layout height="fill". A 432px panel with the answer (time, stops,
 * driver, drop spot, history, contents) beside a map that fills the rest. The
 * map has two scales: today's streets, and the trip across the country.
 *
 * Everything hangs off one clock, in minutes after midnight. The van's place
 * on its route, the stops it has made, the arrival time and the stage bar are
 * all read from it. The clock runs on its own; the slider under the map moves
 * it by hand, and Live hands it back.
 *
 * Interaction contract:
 *   slider                 replays the round or looks ahead to the door
 *   Live                   returns to now; the van keeps moving
 *   a line in the history  shows where that happened, on the right map
 *   drop spot              tells the driver, and changes the delivery photo
 *   reaching the door      the page turns to Delivered, with the photo
 *   report a problem       offered at any time, answered in the panel
 *
 * Responsive contract:
 *   >=900px  panel | map, each scrolls on its own
 *   <900px   map on top at 46% height, panel below it, one scroll
 *
 * Fixture policy: today is Thursday, July 9, 2026. Streets are invented and
 * the country is a dot grid, so nothing loads from a map service.
 */

import {useEffect, useMemo, useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, CopyIcon, DoorOpenIcon, HandIcon, HouseIcon, MessageCircleIcon, PackageCheckIcon, PackageIcon, PlaneIcon, TruckIcon, UsersIcon, WarehouseIcon} from 'lucide-react';

// ============= THE ROUND =============

type Point = [x: number, y: number];

/** Street corners the van turns at, from the depot to the door. */
const ROUTE: Point[] = [
  [100, 800], [240, 800], [240, 570], [380, 570], [380, 450], [240, 450], [240, 330], [380, 330], [380, 210],
  [660, 210], [660, 330], [520, 330], [520, 450], [660, 450], [660, 570], [800, 570], [800, 330], [872, 330],
];

const LEGS = ROUTE.slice(1).map(([x, y], i) => Math.abs(x - ROUTE[i][0]) + Math.abs(y - ROUTE[i][1]));
const ROUTE_LENGTH = LEGS.reduce((sum, n) => sum + n, 0);

/** Where a distance along the route is, and which way the van faces there. */
function along(distance: number): {at: Point; heading: number; leg: number} {
  let rest = Math.min(Math.max(distance, 0), ROUTE_LENGTH);
  for (let i = 0; i < LEGS.length; i++) {
    if (rest <= LEGS[i] || i === LEGS.length - 1) {
      const [ax, ay] = ROUTE[i];
      const [bx, by] = ROUTE[i + 1];
      const part = Math.min(1, rest / LEGS[i]);
      return {at: [ax + (bx - ax) * part, ay + (by - ay) * part], heading: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI, leg: i};
    }
    rest -= LEGS[i];
  }
  return {at: ROUTE[0], heading: 0, leg: 0};
}

const STOPS = 26;
const START = 12 * 60 + 40;
const DOOR = 15 * 60 + 36;
const NOW = 15 * 60 + 8;

const distanceAt = (minute: number) => ((minute - START) / (DOOR - START)) * ROUTE_LENGTH;
const stopDistance = (i: number) => ((i + 1) / STOPS) * ROUTE_LENGTH;

function clockText(minute: number) {
  const whole = Math.round(minute);
  const h = Math.floor(whole / 60);
  return \`\${((h + 11) % 12) + 1}:\${String(whole % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}

const pathOf = (points: Point[]) => points.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x} \${y}\`).join(' ');

// ============= THE COUNTRY =============

const OUTLINE: Point[] = [
  [-124.7, 48.4], [-123, 49], [-95, 49], [-89.5, 48], [-84.5, 46.5], [-82.5, 45.3], [-82.4, 43], [-83, 41.8], [-79, 42.8], [-76.5, 43.5],
  [-75, 45], [-71.5, 45], [-69, 47.4], [-67.8, 47], [-67, 44.8], [-70, 43.7], [-70, 41.7], [-74, 40.6], [-75.5, 38.5], [-75.6, 35.3],
  [-78, 33.9], [-81, 31.9], [-81.4, 30.5], [-80, 26.8], [-80.4, 25.2], [-81.8, 26.1], [-82.7, 29], [-84, 30], [-85.5, 29.8], [-89.5, 30.3],
  [-89.2, 29.2], [-94, 29.6], [-97.2, 27.8], [-97.2, 25.9], [-99, 26.4], [-101.4, 29.8], [-103, 29], [-104.5, 29.6], [-106.5, 31.8],
  [-111, 31.3], [-114.8, 32.5], [-117.1, 32.5], [-118.5, 34], [-120.6, 34.6], [-122.4, 37.2], [-124.3, 40.4], [-124.1, 43], [-124, 46.2],
];

const project = ([lon, lat]: Point): Point => [70 + (lon + 125) * 14.8, 170 + (49.5 - lat) * 19.4];

function isInside([x, y]: Point, shape: Point[]) {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const LAND = OUTLINE.map(project);
const DOTS: Point[] = Array.from({length: 62 * 36}, (_, i): Point => [70 + (i % 62) * 14.5 + (Math.floor(i / 62) % 2) * 7.25, 170 + Math.floor(i / 62) * 13]).filter(p => isInside(p, LAND));

type HubId = 'portland' | 'saltlake' | 'austin';

const HUBS: Record<HubId, {name: string; at: Point; note: string}> = {
  portland: {name: 'Portland', at: project([-122.7, 45.5]), note: 'Packed here'},
  saltlake: {name: 'Salt Lake City', at: project([-111.9, 40.76]), note: 'Sorted overnight'},
  austin: {name: 'Austin', at: project([-97.74, 30.27]), note: 'Your city'},
};

const arc = ([ax, ay]: Point, [bx, by]: Point) => \`M\${ax} \${ay} Q\${(ax + bx) / 2 + 20} \${(ay + by) / 2 - 90} \${bx} \${by}\`;

// ============= HISTORY =============

interface Scan {
  id: string;
  day: string;
  time: string;
  text: string;
  place: string;
  hub: HubId;
  /** Set for scans on today's round. */
  minute?: number;
}

const SCANS: Scan[] = [
  {id: 'van', day: 'Today', time: '12:40 PM', text: 'On the van', place: 'Austin South depot', hub: 'austin', minute: START},
  {id: 'depot', day: 'Today', time: '6:15 AM', text: 'Reached Austin', place: 'Austin South depot', hub: 'austin'},
  {id: 'left', day: 'Wed, Jul 8', time: '11:20 AM', text: 'Left the sorting center', place: 'Salt Lake City, UT', hub: 'saltlake'},
  {id: 'sort', day: 'Wed, Jul 8', time: '2:05 AM', text: 'Reached the sorting center', place: 'Salt Lake City, UT', hub: 'saltlake'},
  {id: 'pickup', day: 'Tue, Jul 7', time: '5:40 PM', text: 'Picked up from the shop', place: 'Portland, OR', hub: 'portland'},
  {id: 'packed', day: 'Tue, Jul 7', time: '2:12 PM', text: 'Packed by Anneke', place: 'Fieldnote workshop, Portland', hub: 'portland'},
];

type DropId = 'door' | 'hand' | 'neighbor';

const DROPS: {id: DropId; name: string; icon: typeof HandIcon; told: string; done: string}[] = [
  {id: 'door', name: 'By the door', icon: DoorOpenIcon, told: 'Rosa will leave it by the door', done: 'Left by the front door'},
  {id: 'hand', name: 'Hand to me', icon: HandIcon, told: 'Rosa will ring the bell and wait', done: 'Handed to you'},
  {id: 'neighbor', name: 'Next door', icon: UsersIcon, told: 'Rosa will take it to number 2219', done: 'Left with number 2219'},
];

const PROBLEMS = [
  {value: 'late', label: 'I will not be home'},
  {value: 'address', label: 'The address is wrong'},
  {value: 'contents', label: 'I need to change the order'},
];

// ============= STYLES =============

const VARS = {
  '--trk': 'light-dark(#2450D8, #8FAEFF)',
  '--trk-on': 'light-dark(#FFFFFF, #0B1840)',
  '--trk-soft': 'light-dark(rgba(36, 80, 216, 0.1), rgba(143, 174, 255, 0.16))',
  '--land': 'light-dark(#EDEBE4, #1D2024)',
  '--block': 'light-dark(#E2DFD6, #262A30)',
  '--road': 'light-dark(#FFFFFF, #343A43)',
  '--edge': 'light-dark(#D8D4C9, #17191C)',
  '--water': 'light-dark(#B9D6E6, #1B3442)',
  '--park': 'light-dark(#CBDDBC, #24372A)',
  '--street': 'light-dark(#77736A, #9BA2AD)',
  '--left': 'light-dark(#8C9BC9, #5C6FA8)',
  '--dots': 'light-dark(#C9C5B9, #3C424B)',
  '--page': 'light-dark(#FFFFFF, #17181A)',
} as CSSProperties;

const NARROW = '@media (max-width: 899px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const ping = stylex.keyframes({
  '0%': {transform: 'scale(0.6)', opacity: 0.5},
  '100%': {transform: 'scale(1.9)', opacity: 0},
});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  stack: {display: 'flex', flexDirection: 'column', minHeight: '100dvh'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},

  panel: {display: 'flex', flexDirection: 'column', gap: 26, padding: {default: 28, [NARROW]: 20}},
  shop: {display: 'flex', alignItems: 'center', gap: 10},
  eta: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '2.5rem', lineHeight: '44px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  etaNote: {marginTop: 6, fontSize: '1.0625rem', lineHeight: '24px', color: 'var(--color-text-secondary)'},
  h2: {margin: 0, marginBottom: 10, fontFamily: 'var(--font-family-heading)', fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600},

  stages: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4},
  stage: {display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--color-text-secondary)'},
  stageOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  stageTrack: {height: 6, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)', overflow: 'hidden'},
  stageFill: (width: string) => ({width, height: '100%', borderRadius: 3, backgroundColor: 'var(--trk)'}),

  driver: {display: 'flex', alignItems: 'center', gap: 12},
  drops: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8},
  drop: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, minHeight: 78, padding: 12, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-text-secondary)'}}, borderRadius: 16, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: 2},
  dropOn: {borderColor: 'var(--trk)', backgroundColor: 'var(--trk-soft)', boxShadow: 'inset 0 0 0 1px var(--trk)'},
  told: {marginTop: 10, color: 'var(--color-text-secondary)'},

  scans: {display: 'flex', flexDirection: 'column', marginInline: -12},
  scan: {position: 'relative', display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) auto', columnGap: 14, width: '100%', paddingInline: 12, paddingBlock: 9, borderWidth: 0, borderRadius: 12, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  scanOn: {backgroundColor: 'var(--trk-soft)'},
  scanWhen: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  bead: {position: 'relative', width: 10, height: 10, marginTop: 5, marginInlineStart: 2, borderRadius: 5, backgroundColor: 'var(--left)', zIndex: 1},
  beadNow: {backgroundColor: 'var(--trk)', boxShadow: '0 0 0 4px var(--trk-soft)'},
  thread: {position: 'absolute', insetInlineStart: 18, top: 24, bottom: -12, width: 2, backgroundColor: 'var(--color-border-emphasized)'},

  things: {display: 'flex', flexDirection: 'column', gap: 12},
  thing: {display: 'flex', alignItems: 'center', gap: 14},
  thingArt: {position: 'relative', display: 'block', width: 72, height: 72, borderRadius: 16, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)', flexShrink: 0},
  foot: {display: 'flex', flexWrap: 'wrap', gap: 8},
  photo: {borderRadius: 20, overflow: 'hidden', aspectRatio: '16 / 10'},

  map: {position: 'relative', height: {default: '100%', [NARROW]: '46dvh'}, minHeight: {default: 0, [NARROW]: 340}, backgroundColor: 'var(--land)', overflow: 'hidden'},
  scale: {position: 'absolute', top: 16, insetInlineEnd: {default: 16, [NARROW]: 'auto'}, insetInlineStart: {default: 'auto', [NARROW]: 16}, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)'},
  time: {position: 'absolute', bottom: {default: 24, [NARROW]: 12}, insetInline: 16, marginInline: 'auto', maxWidth: 560, display: 'flex', alignItems: 'center', gap: 16, paddingInline: 18, paddingBlock: 10, borderRadius: 20, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)'},
  timeText: {minWidth: 72, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  live: {display: 'inline-block', width: 8, height: 8, borderRadius: 4, backgroundColor: 'var(--color-success)'},
  ping: {transformOrigin: 'center', transformBox: 'fill-box', animationName: {default: ping, [CALM]: 'none'}, animationDuration: '2s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-out'},

  dialog: {display: 'flex', flexDirection: 'column', gap: 18, padding: 20},
  dialogFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= MAPS =============

const COLS = [100, 240, 380, 520, 660, 800, 940];
const ROWS = [90, 210, 330, 450, 570, 800];
const STREETS: [name: string, x: number, y: number, isDown?: boolean][] = [
  ['Juniper Street', 450, 326],
  ['Mill Road', 756, 206],
  ['Canal Walk', 520, 566],
  ['Foundry Lane', 516, 520, true],
  ['Orchard Avenue', 796, 150, true],
  ['Lantern Street', 236, 270, true],
  ['Depot Road', 450, 796],
];

/** Building footprints, two or three to a block, sized by position. */
const HOUSES = COLS.slice(0, -1).flatMap((x, i) =>
  [90, 210, 330, 450].flatMap((y, j) => {
    const k = (i * 7 + j * 5) % 4;
    if ((i === 4 && j === 0) || (i === 1 && j === 2) || (i === 2 && j === 0)) return [];
    const parts: [number, number, number, number][] = [
      [x + 18, y + 18, 44 + k * 6, 34 + k * 4],
      [x + 74 + k * 6, y + 18, 48 - k * 6, 50 - k * 5],
      [x + 18, y + 66 + k * 4, 60 - k * 5, 36 - k * 4],
      [x + 90, y + 78 - k * 3, 32, 24 + k * 3],
    ];
    return parts;
  }),
);

function Van({at, heading}: {at: Point; heading: number}) {
  return (
    <g transform={\`translate(\${at[0]} \${at[1]})\`}>
      <circle r="30" fill="var(--trk)" {...stylex.props(s.ping)} />
      <g transform={\`rotate(\${heading})\`}>
        <rect x="-23" y="-12" width="46" height="26" rx="6" fill="#000000" opacity="0.2" />
        <rect x="-23" y="-14" width="33" height="28" rx="4" fill="var(--trk)" />
        <path d="M10 -12 h6 q8 0 8 8 v8 q0 8 -8 8 h-6z" fill="var(--trk)" />
        <path d="M12 -10 h3 q5 1 5 6 v8 q0 5 -5 6 h-3z" fill="#DCE8FF" />
        <path d="M-17 -9 h21 M-17 9 h21" stroke="var(--trk-on)" strokeWidth="1.6" opacity="0.5" />
        <rect x="-15" y="-4" width="17" height="8" rx="2" fill="var(--trk-on)" opacity="0.9" />
      </g>
    </g>
  );
}

function StreetMap({minute, isPhone}: {minute: number; isPhone: boolean}) {
  const distance = distanceAt(minute);
  const {at, heading, leg} = along(distance);
  const done = pathOf([...ROUTE.slice(0, leg + 1), at]);
  const left = pathOf([at, ...ROUTE.slice(leg + 1)]);
  const label = {fontSize: isPhone ? 15 : 13, fontWeight: 500, fill: 'var(--street)', fontFamily: 'var(--font-family-body)'} as const;
  return (
    <svg viewBox={isPhone ? '510 205 430 470' : '0 0 1000 900'} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label={\`Map of the round. The van is at stop \${Math.floor((distance / ROUTE_LENGTH) * STOPS)} of \${STOPS}.\`} style={{display: 'block'}}>
      <g transform="rotate(-7 500 450)">
        <rect x="-300" y="-300" width="1600" height="1500" fill="var(--land)" />
        {HOUSES.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} rx="3" fill="var(--block)" />
        ))}
        <path d="M676 106 h108 v88 h-108z M396 106 h108 v88 h-108z" fill="var(--park)" />
        <path d="M256 346 h108 v88 h-108z" fill="var(--park)" />
        <path d="M-300 596 H1300 V560 H-300z" fill="var(--land)" />
        <path d="M-300 660 C-60 630 120 690 330 668 S 700 616 900 660 S 1200 690 1300 660 V738 C1200 770 1060 742 900 738 S 600 706 400 742 S 0 726 -300 748z" fill="var(--water)" />
        <path d="M-300 640 C-60 612 120 672 330 650 S 700 598 900 642 S 1200 672 1300 642" fill="none" stroke="var(--park)" strokeWidth="18" />
        {[...HOUSES].slice(0, 26).map(([x, , w, h], i) => (
          <rect key={\`s\${i}\`} x={x * 1.02} y={820 + (i % 3) * 40} width={w} height={h} rx="3" fill="var(--block)" />
        ))}
        <g fill="none" strokeLinecap="round">
          <g stroke="var(--edge)">
            {COLS.map(x => (
              <path key={x} d={\`M\${x} -300 V\${x === 240 || x === 660 ? 1200 : 600}\`} strokeWidth="19" />
            ))}
            {ROWS.map(y => (
              <path key={y} d={\`M-300 \${y} H1300\`} strokeWidth="19" />
            ))}
            <path d="M170 -100 V570 M590 210 V450 M100 800 V1200 M800 800 V1200 M450 800 V1200" strokeWidth="11" />
          </g>
          <g stroke="var(--road)">
            <path d="M170 -100 V570 M590 210 V450 M100 800 V1200 M800 800 V1200 M450 800 V1200" strokeWidth="8" />
            {COLS.map(x => (
              <path key={x} d={\`M\${x} -300 V\${x === 240 || x === 660 ? 1200 : 600}\`} strokeWidth="16" />
            ))}
            {ROWS.map(y => (
              <path key={y} d={\`M-300 \${y} H1300\`} strokeWidth="16" />
            ))}
          </g>
        </g>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={done} stroke="var(--left)" strokeWidth="7" />
          <path d={left} stroke="var(--trk)" strokeWidth="7" />
        </g>
        {Array.from({length: STOPS - 1}, (_, i) => {
          const d = stopDistance(i);
          const [x, y] = along(d).at;
          const isMade = d <= distance + 1;
          return <circle key={i} cx={x} cy={y} r="5.5" fill={isMade ? 'var(--left)' : 'var(--color-background-popover)'} stroke={isMade ? 'var(--road)' : 'var(--trk)'} strokeWidth="2.6" />;
        })}
        {STREETS.map(([name, x, y, isDown]) => (
          <text key={name} x={x} y={y} dy={isDown ? 0 : 8} dx={isDown ? 8 : 0} textAnchor="middle" transform={isDown ? \`rotate(-90 \${x} \${y})\` : undefined} style={{...label, stroke: 'var(--road)', strokeWidth: 4, paintOrder: 'stroke'}}>
            {name}
          </text>
        ))}
        <g transform="translate(100 800)">
          <circle r="17" fill="var(--color-background-popover)" stroke="var(--left)" strokeWidth="3" />
          <path d="M-8 6 V-3 L0 -8 L8 -3 V6 M-4 6 V0 H4 V6" fill="none" stroke="var(--left)" strokeWidth="2.2" strokeLinejoin="round" />
        </g>
        <g transform="translate(872 330) rotate(7)">
          <path d="M0 0 L-10 -16 H10z" fill="var(--color-accent)" />
          <circle cy="-32" r="21" fill="var(--color-accent)" />
          <path d="M-9.5 -31 L0 -40 L9.5 -31 M-6.5 -33 V-23 H6.5 V-33" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <Van at={at} heading={heading} />
      </g>
    </svg>
  );
}

function CountryMap({hub, isPhone}: {hub: HubId | null; isPhone: boolean}) {
  const ids = Object.keys(HUBS) as HubId[];
  return (
    <svg viewBox={isPhone ? '60 85 900 640' : '40 25 940 760'} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The parcel went from Portland to Salt Lake City to Austin" style={{display: 'block'}}>
      <g fill="var(--dots)">
        {DOTS.map(([x, y]) => (
          <circle key={\`\${x},\${y}\`} cx={x} cy={y} r="3.6" />
        ))}
      </g>
      <g fill="none" stroke="var(--trk)" strokeWidth="4.5" strokeLinecap="round">
        <path d={arc(HUBS.portland.at, HUBS.saltlake.at)} />
        <path d={arc(HUBS.saltlake.at, HUBS.austin.at)} />
      </g>
      {ids.map(id => {
        const {name, at, note} = HUBS[id];
        const isOn = id === hub;
        const size = isPhone ? 34 : 19;
        // Each label sits where the route does not pass.
        const [lx, ly, noteY, anchor] = id === 'portland' ? ([0, -28, -52, 'start'] as const) : id === 'saltlake' ? ([0, 44, 66, 'middle'] as const) : ([24, 2, 24, 'start'] as const);
        return (
          <g key={id} transform={\`translate(\${at[0]} \${at[1]})\`}>
            {isOn && <circle r="24" fill="var(--trk)" {...stylex.props(s.ping)} />}
            <circle r={isOn ? 13 : 9} fill={isOn ? 'var(--trk)' : 'var(--color-background-popover)'} stroke="var(--trk)" strokeWidth="4.5" />
            <g fontFamily="var(--font-family-body)" stroke="var(--land)" strokeWidth="7" style={{paintOrder: 'stroke'}}>
              <text x={lx} y={ly} textAnchor={anchor} fontSize={size} fontWeight="600" fill="var(--color-text-primary)" style={{paintOrder: 'stroke'}}>
                {name}
              </text>
              {!isPhone && (
                <text x={lx} y={noteY} textAnchor={anchor} fontSize="15" fill="var(--color-text-secondary)" style={{paintOrder: 'stroke'}}>
                  {note}
                </text>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

// ============= DRAWINGS =============

function DoorPhoto({drop}: {drop: DropId}) {
  const wall = drop === 'neighbor' ? '#8FA39A' : '#C9A184';
  const door = drop === 'neighbor' ? '#C8553A' : '#2F4B6E';
  return (
    <svg viewBox="0 0 400 250" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label={\`Photo from the driver: \${DROPS.find(d => d.id === drop)?.done.toLowerCase()}\`} style={{display: 'block'}}>
      <rect width="400" height="250" fill={wall} />
      <path d="M0 24 H400 M0 52 H400 M0 80 H400 M0 108 H400 M0 136 H400 M0 164 H400" stroke="#000000" strokeWidth="2" opacity="0.08" />
      <rect y="186" width="400" height="64" fill="#8B8479" />
      <rect y="186" width="400" height="9" fill="#A8A195" />
      <rect x="136" y="16" width="116" height="172" fill="#F1ECE1" />
      <rect x="146" y="26" width="96" height="162" fill={door} />
      <rect x="158" y="40" width="72" height="50" rx="3" fill="#E9DDB9" />
      <path d="M194 40 v50" stroke={door} strokeWidth="4" />
      <rect x="158" y="104" width="72" height="66" rx="3" fill="#000000" opacity="0.14" />
      <circle cx="232" cy="112" r="4.5" fill="#E3BC62" />
      <text x="276" y="74" fontSize="22" fontWeight="700" fill="#2B2620" fontFamily="var(--font-family-body)">
        {drop === 'neighbor' ? '2219' : '2217'}
      </text>
      <path d="M60 196 h44 l-6 -38 h-32z" fill="#A65B3C" />
      <path d="M82 160 C60 140 58 110 66 96 C80 112 82 130 82 160 C84 126 96 108 108 104 C110 126 100 146 82 160" fill="#557A52" />
      <rect x="140" y="196" width="108" height="14" rx="2" fill="#5B544A" />
      {drop === 'hand' ? (
        <g>
          <path d="M400 150 C360 146 330 160 300 176 L306 206 C344 196 372 200 400 208z" fill="#A9714F" />
          <path d="M400 142 L352 150 L356 206 L400 214z" fill="#3E5A8C" />
          <rect x="238" y="140" width="78" height="62" rx="3" fill="#C79A66" />
          <path d="M238 162 h78" stroke="#E7CFA6" strokeWidth="9" />
          <path d="M296 176 q-14 2 -18 12 q8 8 24 6z" fill="#A9714F" />
        </g>
      ) : (
        <g transform={drop === 'neighbor' ? 'translate(-6 0)' : 'translate(66 4)'}>
          <ellipse cx="206" cy="222" rx="58" ry="8" fill="#000000" opacity="0.22" />
          <rect x="160" y="158" width="92" height="64" rx="3" fill="#C79A66" />
          <rect x="222" y="158" width="30" height="64" rx="3" fill="#A97F50" />
          <path d="M160 182 h92" stroke="#E7CFA6" strokeWidth="10" />
          <rect x="170" y="196" width="30" height="18" rx="2" fill="#F5F0E6" />
        </g>
      )}
    </svg>
  );
}

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

/**
 * Places a 4:3 photo inside a square frame: \`cx\` and \`cy\` say what to center on,
 * \`zoom\` how close to stand. It never shows past the edge of the photo.
 */
function crop(cx: number, cy: number, zoom: number): CSSProperties {
  const width = (zoom * 4) / 3;
  const left = Math.min(0, Math.max(1 - width, 0.5 - cx * width));
  const top = Math.min(0, Math.max(1 - zoom, 0.5 - cy * zoom));
  return {position: 'absolute', left: \`\${left * 100}%\`, top: \`\${top * 100}%\`, width: \`\${width * 100}%\`, height: \`\${zoom * 100}%\`, maxWidth: 'none', objectFit: 'cover'};
}

interface Thing {
  name: string;
  detail: string;
  src: string;
  frame: CSSProperties;
}

const THINGS: Thing[] = [
  {name: 'Harlan leather boots', detail: 'Chestnut, size 10', src: photo('catalog/shop-leather-boots.webp'), frame: crop(0.52, 0.53, 1.18)},
  {name: 'Waxed canvas backpack', detail: 'Moss, 24 liters', src: photo('catalog/ecom-backpack.webp'), frame: crop(0.48, 0.5, 1.18)},
  {name: 'Cotton chore jacket', detail: 'Rust, medium', src: photo('catalog/ecom-jacket.webp'), frame: crop(0.28, 0.51, 1.34)},
  {name: 'Stoneware pour-over', detail: 'Dripper and glass carafe', src: photo('catalog/ecom-pourover.webp'), frame: crop(0.55, 0.62, 1.12)},
];

function ShopMark() {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="32" height="32" rx="10" fill="var(--trk)" />
      <path d="M9 9 H23 V23 H9z M13 9 V23" fill="none" stroke="var(--trk-on)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M16.500 14 H20" stroke="var(--trk-on)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function DriverFace() {
  return (
    <svg viewBox="0 0 44 44" width="44" height="44" role="img" aria-label="Rosa" style={{display: 'block', flexShrink: 0, borderRadius: 22}}>
      <rect width="44" height="44" fill="#F2C48D" />
      <path d="M8 44 C8 33 15 31 22 31 C29 31 36 33 36 44z" fill="#2450D8" />
      <path d="M11 24 C9 10 16 7 22 7 C29 7 35 10 33 25 C33 31 30 33 29 28 L15 28 C13 33 11 30 11 24z" fill="#3B241B" />
      <path d="M18 27 h8 v6 q-4 3 -8 0z" fill="#A66B49" />
      <ellipse cx="22" cy="21" rx="7.500" ry="9" fill="#B97C57" />
      <path d="M13 17 C14 9 30 9 31 17 L35 18.500 H13z" fill="#1C2F6B" />
      <path d="M19 25.500 q3 2 6 0" fill="none" stroke="#6E3E27" strokeWidth="1.300" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

function Tracker() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const toast = useToast();

  const [live, setLive] = useState(NOW);
  const [scrub, setScrub] = useState<number | null>(null);
  const [scale, setScale] = useState<'today' | 'trip'>('today');
  const [scanId, setScanId] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropId>('door');
  const [isReporting, setIsReporting] = useState(false);
  const [problem, setProblem] = useState('late');
  const [note, setNote] = useState('');
  const [reported, setReported] = useState<string | null>(null);

  /** One minute on the page takes four seconds, in eight small steps. */
  useEffect(() => {
    const timer = window.setInterval(() => setLive(m => Math.min(DOOR, m + 0.125)), 500);
    return () => window.clearInterval(timer);
  }, []);

  const minute = scrub ?? live;
  const isDone = minute >= DOOR;
  const minutesLeft = Math.ceil(DOOR - minute);
  const stopsLeft = Math.max(0, STOPS - Math.floor((distanceAt(minute) / ROUTE_LENGTH) * STOPS + 0.001));
  const dropAt = DROPS.find(d => d.id === drop) ?? DROPS[0];
  const scan = SCANS.find(x => x.id === scanId) ?? null;

  const stages = useMemo(
    () => [
      {name: 'Packed', fill: 100, icon: PackageIcon},
      {name: 'Shipped', fill: 100, icon: PlaneIcon},
      {name: 'On the van', fill: Math.round(((minute - START) / (DOOR - START)) * 100), icon: TruckIcon},
      {name: 'Delivered', fill: isDone ? 100 : 0, icon: PackageCheckIcon},
    ],
    [minute, isDone],
  );
  const current = isDone ? 3 : 2;

  function openScan(next: Scan) {
    setScanId(next.id);
    if (next.minute === undefined) setScale('trip');
    else {
      setScale('today');
      setScrub(next.minute);
    }
  }

  function move(next: number) {
    setScanId(null);
    setScrub(next);
  }

  const timeline: Scan[] = isDone ? [{id: 'done', day: 'Today', time: clockText(DOOR), text: 'Delivered', place: dropAt.done, hub: 'austin', minute: DOOR}, ...SCANS] : SCANS;

  const panel = (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.shop)}>
        <ShopMark />
        <div {...stylex.props(s.grow)}>
          <div {...stylex.props(s.strong)}>Fieldnote Supply</div>
          <div {...stylex.props(s.quiet, s.num)}>Order FN-48213</div>
        </div>
        <Button
          label="Copy tracking number"
          variant="ghost"
          size="sm"
          icon={<Icon icon={CopyIcon} size="sm" />}
          onClick={() => {
            void navigator.clipboard?.writeText('MX 4821 9937 5502').catch(() => undefined);
            toast({body: 'MX 4821 9937 5502 is copied', uniqueID: 'copy', collisionBehavior: 'overwrite'});
          }}
        >
          9937 5502
        </Button>
      </div>

      <div role="status">
        <h1 {...stylex.props(s.eta)}>{isDone ? 'Delivered' : \`Here at \${clockText(DOOR)}\`}</h1>
        <div {...stylex.props(s.etaNote, s.num)}>
          {isDone ? \`\${dropAt.done} at \${clockText(DOOR)}\` : \`In \${minutesLeft} minutes, \${stopsLeft === 1 ? 'you are the next stop' : \`\${stopsLeft} stops away\`}\`}
        </div>
      </div>

      <div {...stylex.props(s.stages)}>
        {stages.map((x, i) => (
          <div key={x.name} {...stylex.props(s.stage, i === current && s.stageOn)}>
            <div {...stylex.props(s.stageTrack)}>
              <div {...stylex.props(s.stageFill(\`\${x.fill}%\`))} />
            </div>
            <span>{x.name}</span>
          </div>
        ))}
      </div>

      {reported && (
        <Banner status="info" title="We told the depot" description={\`\${reported}. Someone will text you within ten minutes.\`} isDismissable onDismiss={() => setReported(null)} />
      )}

      {isDone ? (
        <div {...stylex.props(s.photo)}>
          <DoorPhoto drop={drop} />
        </div>
      ) : (
        <>
          <div {...stylex.props(s.driver)}>
            <DriverFace />
            <div {...stylex.props(s.grow)}>
              <div {...stylex.props(s.strong)}>Rosa is driving</div>
              <div {...stylex.props(s.quiet)}>Blue van, plate KTX 2291</div>
            </div>
            <IconButton label="Message Rosa" variant="secondary" size="lg" icon={<Icon icon={MessageCircleIcon} size="sm" />} onClick={() => toast({body: 'Rosa will see your message at her next stop'})} />
          </div>
          <section>
            <h2 {...stylex.props(s.h2)}>Where should it go?</h2>
            <div {...stylex.props(s.drops)} role="radiogroup" aria-label="Where should it go?">
              {DROPS.map(d => {
                const isOn = d.id === drop;
                return (
                  <button key={d.id} type="button" role="radio" aria-checked={isOn} onClick={() => setDrop(d.id)} {...stylex.props(s.drop, isOn && s.dropOn)}>
                    <Icon icon={d.icon} size="sm" color="inherit" />
                    {d.name}
                  </button>
                );
              })}
            </div>
            <div {...stylex.props(s.told)} role="status">
              {dropAt.told}
            </div>
          </section>
        </>
      )}

      <section>
        <h2 {...stylex.props(s.h2)}>Four things in the box</h2>
        <div {...stylex.props(s.things)}>
          {THINGS.map(x => (
            <div key={x.name} {...stylex.props(s.thing)}>
              <span {...stylex.props(s.thingArt)}>
                <img src={x.src} alt="" style={x.frame} />
              </span>
              <div>
                <div {...stylex.props(s.strong)}>{x.name}</div>
                <div {...stylex.props(s.quiet)}>{x.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 {...stylex.props(s.h2)}>How it got here</h2>
        <div {...stylex.props(s.scans)}>
          {timeline.map((x, i) => {
            const isOn = x.id === scanId;
            return (
              <button key={x.id} type="button" aria-pressed={isOn} onClick={() => openScan(x)} {...stylex.props(s.scan, isOn && s.scanOn)}>
                {i < timeline.length - 1 && <span {...stylex.props(s.thread)} />}
                <span {...stylex.props(s.bead, i === 0 && s.beadNow)} />
                <span>
                  <span {...stylex.props(s.strong)}>{x.text}</span>
                  <br />
                  <span {...stylex.props(s.quiet)}>{x.place}</span>
                </span>
                <span {...stylex.props(s.scanWhen)}>
                  {x.time}
                  <br />
                  {x.day}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 {...stylex.props(s.h2)}>Going to</h2>
        <div>Mae Castellano</div>
        <div {...stylex.props(s.quiet)}>2217 Juniper Street, Austin, TX 78704</div>
      </section>

      <div {...stylex.props(s.foot)}>
        <Button label={isDone ? 'It is not here' : 'Report a problem'} variant="secondary" onClick={() => setIsReporting(true)} />
      </div>
    </div>
  );

  const map = (
    <div {...stylex.props(s.map)}>
      {scale === 'today' ? <StreetMap minute={minute} isPhone={isNarrow} /> : <CountryMap hub={scan?.hub ?? null} isPhone={isNarrow} />}
      <div {...stylex.props(s.scale)}>
        <SegmentedControl
          label="Map"
          value={scale}
          onChange={value => {
            setScale(value as 'today' | 'trip');
            setScanId(null);
          }}
        >
          <SegmentedControlItem value="today" label="Today" icon={<Icon icon={HouseIcon} size="sm" color="inherit" />} />
          <SegmentedControlItem value="trip" label="Whole trip" icon={<Icon icon={WarehouseIcon} size="sm" color="inherit" />} />
        </SegmentedControl>
      </div>
      {scale === 'today' && (
        <div {...stylex.props(s.time)}>
          <span {...stylex.props(s.timeText)}>{clockText(minute)}</span>
          <div {...stylex.props(s.grow)}>
            <Slider label="Time" isLabelHidden min={START} max={DOOR} step={1} value={Math.round(minute)} onChange={move} valueDisplay="none" formatValue={clockText} />
          </div>
          <Button label="Live" size="sm" variant={scrub === null ? 'ghost' : 'primary'} icon={scrub === null ? <span {...stylex.props(s.live)} /> : undefined} aria-pressed={scrub === null} onClick={() => setScrub(null)}>
            {scrub === null ? 'Live' : 'Back to live'}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={VARS}>
      {isNarrow ? (
        <main {...stylex.props(s.stack)}>
          {map}
          {panel}
        </main>
      ) : (
        <Layout
          height="fill"
          start={
            <LayoutPanel hasDivider width={432} padding={0} role="main" label="Your parcel" style={{backgroundColor: 'var(--page)'}}>
              {panel}
            </LayoutPanel>
          }
          content={
            <LayoutContent padding={0} isScrollable={false} role="region" label="Map">
              {map}
            </LayoutContent>
          }
        />
      )}

      <Dialog isOpen={isReporting} onOpenChange={setIsReporting} width={isNarrow ? 'calc(100vw - 24px)' : 440} padding={0} purpose="form" aria-label="Report a problem">
        <div style={{padding: '16px 16px 0 20px'}}>
          <DialogHeader title={isDone ? 'It is not here' : 'What is wrong?'} onOpenChange={setIsReporting} />
        </div>
        <div {...stylex.props(s.dialog)}>
          {!isDone && (
            <RadioList label="Problem" isLabelHidden value={problem} onChange={setProblem}>
              {PROBLEMS.map(x => (
                <RadioListItem key={x.value} value={x.value} label={x.label} />
              ))}
            </RadioList>
          )}
          <TextArea label="Anything the driver should know?" isOptional rows={3} value={note} onChange={setNote} />
          <div {...stylex.props(s.dialogFoot)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsReporting(false)} />
            <Button
              label="Send"
              variant="primary"
              icon={<Icon icon={CheckIcon} size="sm" color="inherit" />}
              onClick={() => {
                setReported(isDone ? 'The parcel is missing' : PROBLEMS.find(x => x.value === problem)?.label ?? 'There is a problem');
                setIsReporting(false);
                setNote('');
                toast({body: 'We told the depot'});
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function OrderTracking() {
  return (
    <ToastViewport position="bottomStart">
      <Tracker />
    </ToastViewport>
  );
}
`;export{e as default};