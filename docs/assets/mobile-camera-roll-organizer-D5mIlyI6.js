var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Shoebox: an unsorted camera roll that you empty one day at a time.
 *
 * Frame: one phone column. Title bar | scrolling photos | tab bar. In select
 * mode the tab bar is replaced by a tray holding the picked photos.
 *
 * Filing a photo moves it out of the roll and into an album, so the count in
 * the title goes down. Every day suggests an album; the button beside the date
 * files the whole day. Tap Select and slide a finger sideways to pick a run.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px and sits in the middle of the page. Sheets come up from the bottom.
 *
 * Container policy: photos run edge to edge with 2px gaps. No cards.
 *
 * Fixture policy: 33 unsorted and 14 filed photos, all drawn in SVG. No clocks, randomness or network.
 */

import {useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  FolderIcon,
  HeartIcon,
  ImagesIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';

// ============= PHOTOS =============

type Light = 'dawn' | 'noon' | 'gold' | 'dusk' | 'night' | 'fog';
type Subject =
  | 'ridge' | 'lake' | 'forest' | 'falls' | 'tent' | 'coast' | 'plate' | 'coffee'
  | 'dog' | 'people' | 'street' | 'flower' | 'board' | 'trail';

interface Photo {
  id: string;
  name: string;
  subject: Subject;
  light: Light;
  /** 0 to 1. Shifts the framing so two photos of one thing differ. */
  shift: number;
  /** Shots of the same moment share a set. */
  set?: string;
  album: string | null;
  loved: boolean;
  removed: boolean;
}

interface Day {
  id: string;
  date: string;
  place: string;
  suggest: string;
  photos: string[];
}

const DAYS: Day[] = [
  {id: 'jun28', date: 'Saturday, June 28', place: 'Ramona Falls', suggest: 'hikes', photos: []},
  {id: 'jun19', date: 'Thursday, June 19', place: 'Peninsula Park', suggest: 'family', photos: []},
  {id: 'jun14', date: 'Saturday, June 14', place: 'Cannon Beach', suggest: 'coast', photos: []},
  {id: 'jun5', date: 'Thursday, June 5', place: 'Work', suggest: 'keep', photos: []},
  {id: 'may30', date: 'Friday, May 30', place: 'Lost Lake', suggest: 'camping', photos: []},
  {id: 'may17', date: 'Saturday, May 17', place: 'Home', suggest: 'biscuit', photos: []},
];

type Shot = [name: string, subject: Subject, light: Light, shift: number, set?: string];

const SHOTS: Record<string, Shot[]> = {
  jun28: [
    ['Ramona Falls from the bridge', 'falls', 'noon', 0.35, 'falls'],
    ['The falls, a step left', 'falls', 'noon', 0.45, 'falls'],
    ['The falls, too bright', 'falls', 'fog', 0.4, 'falls'],
    ['Mount Hood from the river', 'ridge', 'dawn', 0.2],
    ['Sandy River trail', 'trail', 'noon', 0.6],
    ['Old growth', 'forest', 'fog', 0.3],
    ['Lunch on a log', 'people', 'noon', 0.2],
    ['Biscuit, tired', 'dog', 'gold', 0.7],
  ],
  jun19: [
    ['Everyone at the cookout', 'people', 'gold', 0.1, 'group'],
    ['Everyone, Dad blinking', 'people', 'gold', 0.15, 'group'],
    ['Peach cobbler', 'plate', 'gold', 0.3],
    ['Roses by the bandstand', 'flower', 'noon', 0.2],
    ['Aunt Bea and Theo', 'people', 'dusk', 0.7],
    ['Rose garden, wide', 'flower', 'gold', 0.8],
  ],
  jun14: [
    ['Haystack Rock at low tide', 'coast', 'fog', 0.4],
    ['Haystack Rock at sunset', 'coast', 'gold', 0.5, 'rock'],
    ['Sunset, a minute later', 'coast', 'gold', 0.58, 'rock'],
    ['Sunset, last light', 'coast', 'dusk', 0.52, 'rock'],
    ['Cortado before the drive', 'coffee', 'dawn', 0.4],
  ],
  jun5: [['Whiteboard from the planning meeting', 'board', 'noon', 0.3]],
  may30: [
    ['Lost Lake at first light', 'lake', 'dawn', 0.4],
    ['Tent with the lantern on', 'tent', 'night', 0.5],
    ['Canoe rental dock', 'lake', 'noon', 0.7],
    ['Stars over the tent', 'tent', 'dusk', 0.2],
    ['Hood across the lake', 'ridge', 'gold', 0.5],
    ['Camp pancakes', 'plate', 'dawn', 0.7],
    ['Fir trees in fog', 'forest', 'dawn', 0.6],
    ['Walk out to the road', 'trail', 'gold', 0.3],
  ],
  may17: [
    ['Biscuit on the porch', 'dog', 'noon', 0.3, 'porch'],
    ['Biscuit, looking away', 'dog', 'noon', 0.4, 'porch'],
    ['Peonies opened', 'flower', 'dawn', 0.5],
    ['Alberta Street', 'street', 'dusk', 0.4],
    ['Flat white', 'coffee', 'noon', 0.6],
  ],
};

const PHOTOS: Photo[] = [];
for (const day of DAYS) {
  SHOTS[day.id].forEach(([name, subject, light, shift, set], i) => {
    const id = \`\${day.id}-\${i}\`;
    day.photos.push(id);
    PHOTOS.push({id, name, subject, light, shift, set, album: null, loved: false, removed: false});
  });
}

/** Photos that were already filed, so albums have covers from the start. */
const FILED: [string, Shot][] = [
  ['hikes', ['Angel’s Rest', 'ridge', 'gold', 0.8]],
  ['hikes', ['Eagle Creek', 'forest', 'noon', 0.2]],
  ['hikes', ['Dog Mountain', 'trail', 'dawn', 0.9]],
  ['family', ['Easter table', 'plate', 'noon', 0.5]],
  ['family', ['Theo and Mom', 'people', 'dawn', 0.9]],
  ['family', ['The cousins', 'people', 'gold', 0.4]],
  ['coast', ['Manzanita', 'coast', 'dawn', 0.2]],
  ['coast', ['Yaquina Head', 'coast', 'night', 0.7]],
  ['camping', ['Timothy Lake', 'lake', 'dusk', 0.2]],
  ['camping', ['First night out', 'tent', 'night', 0.8]],
  ['camping', ['Morning coffee', 'coffee', 'gold', 0.3]],
  ['biscuit', ['Puppy class', 'dog', 'dawn', 0.5]],
  ['biscuit', ['Bath day', 'dog', 'fog', 0.2]],
  ['keep', ['Paint colors', 'board', 'gold', 0.6]],
];
FILED.forEach(([album, [name, subject, light, shift]], i) => {
  PHOTOS.push({id: \`old-\${i}\`, name, subject, light, shift, album, loved: i % 5 === 0, removed: false});
});

interface Album {
  id: string;
  name: string;
}

const ALBUMS: Album[] = [
  {id: 'hikes', name: 'Hikes'},
  {id: 'family', name: 'Family'},
  {id: 'coast', name: 'The coast'},
  {id: 'camping', name: 'Camping'},
  {id: 'biscuit', name: 'Biscuit'},
  {id: 'keep', name: 'To remember'},
];

const SETS = [
  {id: 'falls', title: 'Ramona Falls', best: 'jun28-0', why: 'Sharpest, and the sky isn’t blown out'},
  {id: 'rock', title: 'Haystack Rock at sunset', best: 'jun14-1', why: 'Most color in the sky'},
  {id: 'group', title: 'The cookout', best: 'jun19-0', why: 'Everyone’s eyes are open'},
  {id: 'porch', title: 'Biscuit on the porch', best: 'may17-0', why: 'Looking at the camera'},
];

// ============= DRAWN PHOTOS =============

const LIGHTS: Record<Light, {top: string; low: string; sun: string; far: string; mid: string; near: string; water: string; land: string}> = {
  dawn: {top: '#8FB0D6', low: '#F9D3B4', sun: '#FFF3DC', far: '#97A9C4', mid: '#5F7C90', near: '#2C4850', water: '#B3C6D6', land: '#D8C0A2'},
  noon: {top: '#5FAEE3', low: '#D8EFFA', sun: '#FFFDEB', far: '#93B6C9', mid: '#5A9276', near: '#2A5E45', water: '#3C93BA', land: '#EAD8B0'},
  gold: {top: '#EE9A52', low: '#FCE5AE', sun: '#FFF7D6', far: '#C08F74', mid: '#8B6047', near: '#46362B', water: '#DDA262', land: '#E3B679'},
  dusk: {top: '#38487F', low: '#EC9C7B', sun: '#FFDDB8', far: '#6E6497', mid: '#444572', near: '#232646', water: '#8580AC', land: '#8F7C88'},
  night: {top: '#0A142B', low: '#2E466E', sun: '#EEF3FF', far: '#243859', mid: '#172643', near: '#0A1323', water: '#1F3558', land: '#1C2A3D'},
  fog: {top: '#C3CFD3', low: '#EEF1F0', sun: '#FBFCFB', far: '#B4C2C5', mid: '#879C9E', near: '#4F686A', water: '#A5B7BC', land: '#CBCDC4'},
};

const FIR = 'l4 -9 h-2.4 l3.6 -8 h-2 l3 -8 l3 8 h-2 l3.6 8 h-2.4 l4 9 z';

function Scene({photo}: {photo: Photo}) {
  const id = useId();
  const c = LIGHTS[photo.light];
  const s = photo.shift;
  const x = (s - 0.5) * 40;
  const sky = <rect width="100" height="100" fill={\`url(#\${id})\`} />;
  let art;
  switch (photo.subject) {
    case 'ridge':
      art = (
        <>
          {sky}
          <circle cx={74 - x} cy="24" r="7" fill={c.sun} />
          <path d={\`M\${-20 + x} 78 L\${22 + x} 44 L\${38 + x} 26 L\${46 + x} 20 L\${55 + x} 30 L\${74 + x} 50 L\${130 + x} 80 V100 H-20z\`} fill={c.far} />
          <path d={\`M\${38 + x} 26 L\${46 + x} 20 L\${55 + x} 30 L\${66 + x} 42 L\${58 + x} 39 L\${52 + x} 46 L\${46 + x} 36 L\${39 + x} 44 L\${30 + x} 41z\`} fill="#fff" opacity=".85" />
          <path d="M-5 70 Q20 58 42 68 T105 62 V100 H-5z" fill={c.mid} />
          <path d="M-5 86 Q30 74 60 84 T105 80 V100 H-5z" fill={c.near} />
          {[6, 16, 25, 78, 88].map(px => <path key={px} d={\`M\${px} 94 \${FIR}\`} fill={c.near} />)}
        </>
      );
      break;
    case 'lake':
      art = (
        <>
          {sky}
          <circle cx={30 + x} cy="26" r="6" fill={c.sun} />
          <path d={\`M-10 54 L\${30 - x} 24 L\${50 - x} 40 L\${66 - x} 30 L112 54z\`} fill={c.far} />
          <path d="M-5 54 Q15 42 34 50 T70 47 T105 54z" fill={c.mid} />
          <rect y="54" width="100" height="46" fill={c.water} />
          <path d={\`M-10 54 L\${30 - x} 80 L\${50 - x} 67 L\${66 - x} 75 L112 54z\`} fill={c.far} opacity=".4" />
          <g stroke={c.sun} strokeWidth=".9" opacity=".55"><path d="M20 66h22M54 72h26M10 82h30M58 88h30" /></g>
          <path d={\`M\${44 + x} 77 q14 7 28 0 q-3 7 -14 7 t-14 -7z\`} fill="#B5402C" />
          <path d={\`M\${57 + x} 77 v-9 q3 -3 5 0 v9z\`} fill={c.near} />
        </>
      );
      break;
    case 'falls':
      art = (
        <>
          {sky}
          <path d="M0 14 Q26 6 50 12 T100 10 V100 H0z" fill={c.near} />
          <path d={\`M\${26 + x} 18 H\${70 + x} L\${80 + x} 84 H\${14 + x}z\`} fill={c.mid} />
          <g fill="#fff">
            {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} opacity={0.92 - (i % 3) * 0.16} d={\`M\${30 + x + i * 5.6} \${20 + (i % 2) * 3} q\${(i - 3) * 1.2} 30 \${(i - 3) * 2.4} 62 h3.6 q\${(3 - i) * 1.1} -30 \${(3 - i) * 2.2} -62z\`} />)}
          </g>
          <ellipse cx={47 + x} cy="86" rx="40" ry="7" fill="#fff" opacity=".6" />
          <path d="M0 88 Q24 82 50 89 T100 86 V100 H0z" fill={c.water} />
          <path d="M-4 100 q8 -18 22 -8 q8 2 10 8zM76 100 q6 -14 18 -10 q8 2 12 10z" fill={c.near} />
        </>
      );
      break;
    case 'forest':
      art = (
        <>
          {sky}
          {[8, 24, 39, 55, 68, 84].map((px, i) => <rect key={px} x={px + x * 0.4} width={i % 2 ? 4 : 6} height="100" fill={i % 2 ? c.far : c.mid} />)}
          <path d="M0 74 Q30 64 60 74 T100 70 V100 H0z" fill={c.mid} />
          {[-2, 32, 74].map(px => <rect key={px} x={px + x} width="11" height="100" fill={c.near} />)}
          <path d="M100 0 L38 100 H66 L100 40z" fill={c.sun} opacity=".28" />
          <path d="M0 88 q8 -12 14 0 q8 -14 16 0 q10 -12 18 0 q8 -10 16 0 q8 -14 18 0 q8 -10 18 0 V100 H0z" fill={c.near} />
        </>
      );
      break;
    case 'trail':
      art = (
        <>
          {sky}
          <circle cx={72 + x * 0.5} cy="22" r="6" fill={c.sun} />
          <path d="M-5 50 L28 30 L52 46 L80 34 L106 52 V100 H-5z" fill={c.far} />
          <path d="M-5 58 Q30 44 60 54 T105 50 V100 H-5z" fill={c.mid} />
          <path d={\`M\${54 + x} 54 q-14 8 -2 15 t-26 31 h44 q2 -20 -6 -30 t-4 -16z\`} fill={c.land} />
          {[4, 14, 82, 90].map((px, i) => <path key={px} d={\`M\${px} \${80 + i * 3} \${FIR}\`} fill={c.near} />)}
        </>
      );
      break;
    case 'tent':
      art = (
        <>
          {sky}
          <g fill="#fff">{[[12, 12], [26, 24], [38, 9], [55, 18], [70, 8], [82, 26], [92, 14], [46, 30], [18, 38]].map(([sx, sy]) => <circle key={sx} cx={sx} cy={sy} r={sx % 3 ? 0.7 : 1.1} />)}</g>
          {[2, 14, 74, 86].map((px, i) => <path key={px} transform={\`translate(\${px - 2} \${66 + (i % 2) * 4}) scale(1.5)\`} d={\`M0 0 \${FIR}\`} fill={c.near} />)}
          <path d="M0 74 Q40 68 100 74 V100 H0z" fill={c.near} />
          <path d={\`M\${50 + x * 0.5} 50 L\${22 + x * 0.5} 84 H\${80 + x * 0.5}z\`} fill="#F4A63A" />
          <path d={\`M\${50 + x * 0.5} 50 L\${43 + x * 0.5} 84 H\${59 + x * 0.5}z\`} fill="#FFE2A0" />
          <path d={\`M\${50 + x * 0.5} 50 L\${80 + x * 0.5} 84 H\${66 + x * 0.5}z\`} fill="#CE7D21" />
        </>
      );
      break;
    case 'coast':
      art = (
        <>
          {sky}
          <circle cx={26 + x * 0.6} cy="40" r="7" fill={c.sun} />
          <rect y="52" width="100" height="22" fill={c.water} />
          <path d={\`M\${44 + x} 62 q2 -26 14 -34 q6 -4 11 3 q10 12 13 31z\`} fill={c.near} />
          <path d={\`M\${34 + x} 62 q1 -10 4 -13 q4 3 5 13z\`} fill={c.near} />
          <path d="M0 68 q12 -4 25 0 t25 0 t25 0 t25 0 V76 H0z" fill="#fff" opacity=".7" />
          <path d="M0 74 Q30 69 56 76 T100 73 V100 H0z" fill={c.land} />
          <path d={\`M\${40 + x} 80 q20 -4 44 0 q-20 6 -44 0z\`} fill={c.near} opacity=".25" />
        </>
      );
      break;
    case 'plate':
      art = (
        <>
          <rect width="100" height="100" fill={photo.light === 'gold' ? '#7C5136' : '#6E8A8C'} />
          <path d="M0 22h100M0 50h100M0 78h100" stroke="#000" strokeOpacity=".12" />
          <circle cx={50 + x * 0.4} cy="52" r="36" fill="#F6F2EA" />
          <circle cx={50 + x * 0.4} cy="52" r="27" fill="#E9E2D4" />
          <circle cx={46 + x * 0.4} cy="50" r="19" fill="#D9964B" />
          <circle cx={53 + x * 0.4} cy="55" r="18" fill="#E8AE62" />
          <path d={\`M\${48 + x * 0.4} 48 h11 v10 h-11z\`} fill="#FCE9A8" />
          {[[38, 40], [44, 66], [66, 44], [36, 56]].map(([bx, by], i) => <circle key={bx} cx={bx + x * 0.4} cy={by} r="4" fill={i % 2 ? '#3B4A86' : '#B52F3E'} />)}
        </>
      );
      break;
    case 'coffee':
      art = (
        <>
          <rect width="100" height="100" fill={photo.light === 'noon' ? '#DCE3E2' : '#C98F62'} />
          <path d="M-10 90 L90 -10 H110 V20 L20 110 H-10z" fill="#fff" opacity=".22" />
          <circle cx={48 + x * 0.4} cy="52" r="35" fill="#fff" opacity=".9" />
          <circle cx={48 + x * 0.4} cy="52" r="24" fill="#2B4B57" />
          <circle cx={48 + x * 0.4} cy="52" r="20" fill="#9B6238" />
          <path d={\`M\${48 + x * 0.4} 66 q-15 -10 -12 -18 q5 -7 12 1 q7 -8 12 -1 q3 8 -12 18z\`} fill="#F5E3C8" />
          <path d={\`M\${70 + x * 0.4} 43 q13 -3 13 8 t-13 9\`} fill="none" stroke="#2B4B57" strokeWidth="5" />
        </>
      );
      break;
    case 'dog':
      art = (
        <>
          {sky}
          <rect y="66" width="100" height="34" fill={c.land} />
          <g transform={\`translate(\${x * 0.5} 4) rotate(\${(s - 0.4) * 22} 50 50)\`}>
            <path d="M24 100 q0 -34 26 -34 t26 34z" fill="#C98544" />
            <path d="M50 22 q24 0 24 26 q0 26 -24 26 t-24 -26 q0 -26 24 -26z" fill="#D9995A" />
            <path d="M28 28 q-16 6 -11 30 q8 4 13 -8zM72 28 q16 6 11 30 q-8 4 -13 -8z" fill="#8E5526" />
            <path d="M50 24 q8 14 7 26 q8 4 8 12 q-3 12 -15 12 t-15 -12 q0 -8 8 -12 q-1 -12 7 -26z" fill="#FBF3E7" />
            <circle cx="40" cy="45" r="3" fill="#2A1A10" /><circle cx="60" cy="45" r="3" fill="#2A1A10" />
            <path d="M44 56 h12 q0 7 -6 7 t-6 -7z" fill="#2A1A10" />
            {s > 0.45 ? null : <path d="M46 66 h8 v6 q-4 5 -8 0z" fill="#E77982" />}
          </g>
        </>
      );
      break;
    case 'people': {
      const heads: [number, string, string, string][] = [
        [22, '#7A4A2F', '#1E1512', '#D9483B'],
        [44, '#A3683F', '#2B1B14', '#F2C14E'],
        [66, '#5D3825', '#120D0B', '#3E7CB1'],
        [86, '#8A5636', '#5B5B60', '#4F8A5B'],
      ];
      art = (
        <>
          {sky}
          <path d="M-5 48 Q20 34 50 44 T105 40 V100 H-5z" fill={c.mid} />
          {heads.slice(s > 0.6 ? 1 : 0, s > 0.6 ? 3 : 4).map(([hx, skin, hair, shirt], i) => {
            const y = 52 + ((i * 7) % 10);
            const k = s > 0.6 ? 1.5 : 1;
            return (
              <g key={hx} transform={\`translate(\${s > 0.6 ? 30 + i * 40 : hx + x * 0.2} \${y}) scale(\${k})\`}>
                <path d="M-14 50 q0 -34 14 -34 t14 34z" fill={shirt} />
                <rect x="-3" y="8" width="6" height="9" fill={skin} />
                <path d="M-9.5 1 q-1 -13 9.500 -13 t9.500 13 v6 h-19z" fill={hair} />
                <ellipse cy="2" rx="7.600" ry="9.200" fill={skin} />
                <path d="M-7.600 -1 q2 -8 8 -7.400 t7.400 7 q-6 -3 -15.400 .4z" fill={hair} />
                <path d="M-3 5.500 q3 3 6 0" stroke="#fff" strokeWidth="1.300" fill="none" strokeLinecap="round" />
              </g>
            );
          })}
        </>
      );
      break;
    }
    case 'street':
      art = (
        <>
          {sky}
          <path d="M0 26h26v60H0z" fill="#A6523F" /><path d="M26 16h30v70H26z" fill="#D9A441" /><path d="M56 32h22v54H56z" fill="#4F7F86" /><path d="M78 22h24v64H78z" fill="#7C4A5E" />
          <g fill="#FFE9B0">{[5, 15, 31, 43, 61, 70, 83, 92].map((wx, i) => <rect key={wx} x={wx} y={38 + (i % 2) * 3} width="5" height="9" />)}</g>
          <path d="M2 60h20l3 7H0zM29 60h24l3 7H26z" fill="#F3EFE4" /><path d="M58 60h18l3 7H55z" fill="#E36E4E" />
          <path d="M0 84h100v16H0z" fill={c.near} /><path d="M10 92h18M44 92h18M78 92h18" stroke={c.low} strokeWidth="1.500" />
        </>
      );
      break;
    case 'flower':
      art = (
        <>
          <rect width="100" height="100" fill={photo.light === 'dawn' ? '#40635A' : '#2F5A3E'} />
          <path d="M20 100 Q34 70 48 52M84 100 Q76 78 72 34" stroke="#79A36A" strokeWidth="2.500" fill="none" />
          <path d="M24 82 q-16 -2 -20 -16 q18 0 20 16zM80 74 q14 -4 18 -18 q-18 2 -18 18z" fill="#6A9860" />
          {[[46 + x * 0.4, 46, 1.300], [74, 26, 0.700], [20, 24, 0.600]].map(([fx, fy, k]) => (
            <g key={fx} transform={\`translate(\${fx} \${fy}) scale(\${k})\`}>
              {[0, 60, 120, 180, 240, 300].map(a => <ellipse key={a} transform={\`rotate(\${a})\`} cy="-12" rx="10" ry="13" fill={photo.light === 'dawn' ? '#F3B7C4' : '#E2564F'} />)}
              {[30, 90, 150, 210, 270, 330].map(a => <ellipse key={a} transform={\`rotate(\${a})\`} cy="-7" rx="6" ry="8" fill={photo.light === 'dawn' ? '#F9D7DD' : '#F08A74'} />)}
              <circle r="4" fill="#F7D36B" />
            </g>
          ))}
        </>
      );
      break;
    default:
      art = (
        <>
          <rect width="100" height="100" fill="#B9BDC1" />
          <rect x="6" y="14" width="88" height="66" rx="2" fill="#FBFCFC" stroke="#8D9399" strokeWidth="2" />
          <g fill="none" strokeWidth="1.800" strokeLinecap="round">
            <path d="M14 26h30M14 34h22M14 42h26" stroke="#2D5FB8" />
            <path d="M58 26h26v16H58zM71 42v12M58 54h26v14H58z" stroke="#C23B36" />
            <path d="M14 56l8 8 14 -14" stroke="#2C8455" /><path d="M14 70h30" stroke="#3A3F44" />
          </g>
          {photo.light === 'gold' ? <rect x="50" y="20" width="40" height="54" fill="#E7C78D" opacity=".7" /> : null}
        </>
      );
  }
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(styles.scene)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.top} />
          <stop offset=".72" stopColor={c.low} />
        </linearGradient>
      </defs>
      {art}
    </svg>
  );
}

// ============= STATE =============

type Tab = 'roll' | 'alike' | 'albums';

const TABS: {id: Tab; name: string; icon: typeof ImagesIcon}[] = [
  {id: 'roll', name: 'Unsorted', icon: ImagesIcon},
  {id: 'alike', name: 'Look-alikes', icon: CopyIcon},
  {id: 'albums', name: 'Albums', icon: FolderIcon},
];

function plural(n: number, one: string, many = \`\${one}s\`) {
  return \`\${n} \${n === 1 ? one : many}\`;
}

/**
 * How each photo in a day of \`n\` sits on the 4-wide grid. The first is 2 by 2;
 * the next few are 2 wide, as many as it takes for the last row to come out full.
 */
function span(i: number, n: number): 'hero' | 'big' | 'wide' | 'one' {
  if (n === 1) return 'hero';
  if (n === 2) return 'big';
  if (i === 0) return 'big';
  const wides = (4 - ((n + 3) % 4)) % 4;
  return i <= wides ? 'wide' : 'one';
}

const TOKENS = {
  '--sb': 'light-dark(#1B4FD8, #8AABFF)',
  '--sb-on': 'light-dark(#FFFFFF, #0A1430)',
  '--sb-tint': 'light-dark(#E6EDFF, #1C2745)',
} as CSSProperties;

export default function MobileCameraRollOrganizer() {
  const [tab, setTab] = useState<Tab>('roll');
  const [photos, setPhotos] = useState(PHOTOS);
  const [albums, setAlbums] = useState(ALBUMS);
  const [keepers, setKeepers] = useState<Record<string, string>>(() => Object.fromEntries(SETS.map(s => [s.id, s.best])));
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [filing, setFiling] = useState<string[] | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const [openAlbum, setOpenAlbum] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const sweep = useRef<{adding: boolean; seen: Set<string>} | null>(null);

  const byId = new Map(photos.map(p => [p.id, p]));
  const inRoll = (id: string) => {
    const p = byId.get(id);
    return p !== undefined && p.album === null && !p.removed;
  };
  const days = DAYS.map(d => ({...d, photos: d.photos.filter(inRoll)})).filter(d => d.photos.length > 0);
  const unsorted = days.reduce((n, d) => n + d.photos.length, 0);
  const sets = SETS.map(s => ({...s, photos: photos.filter(p => p.set === s.id && !p.removed)})).filter(
    s => s.photos.length > 1 && !reviewed.includes(s.id),
  );
  const albumPhotos = (id: string) => photos.filter(p => p.album === id && !p.removed);

  useEffect(() => {
    if (leaving.length === 0) return;
    const t = window.setTimeout(() => setLeaving([]), 220);
    return () => window.clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const goTo = (next: Tab) => {
    setTab(next);
    setToast(null);
    setOpenAlbum(null);
    setSelecting(false);
    setPicked([]);
    setScrolled(false);
    scroller.current?.scrollTo({top: 0});
  };

  const file = (ids: string[], albumId: string, name = albums.find(a => a.id === albumId)?.name ?? '') => {
    const before = photos;
    setFiling(null);
    setNewName(null);
    setViewing(null);
    setLeaving(ids);
    window.setTimeout(() => {
      setPhotos(now => now.map(p => (ids.includes(p.id) ? {...p, album: albumId} : p)));
      setPicked([]);
      setSelecting(false);
      setToast({text: \`\${plural(ids.length, 'photo')} filed in \${name}\`, undo: () => setPhotos(before)});
    }, 180);
  };

  const createAlbum = () => {
    const name = (newName ?? '').trim();
    if (name === '' || filing === null) return;
    const id = \`new-\${albums.length}\`;
    setAlbums(now => [{id, name}, ...now]);
    file(filing, id, name);
  };

  const keepOne = (setId: string) => {
    const set = sets.find(s => s.id === setId);
    if (!set) return;
    const before = photos;
    const drop = set.photos.filter(p => p.id !== keepers[setId]).map(p => p.id);
    setPhotos(now => now.map(p => (drop.includes(p.id) ? {...p, removed: true} : p)));
    setToast({text: \`Kept one, deleted \${drop.length}\`, undo: () => setPhotos(before)});
  };

  const toggle = (id: string) => setPicked(now => (now.includes(id) ? now.filter(x => x !== id) : [...now, id]));

  const sweepOver = (e: PointerEvent) => {
    const run = sweep.current;
    if (!run) return;
    const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-photo]');
    const id = tile?.getAttribute('data-photo');
    if (!id || run.seen.has(id)) return;
    run.seen.add(id);
    setPicked(now => (run.adding ? (now.includes(id) ? now : [...now, id]) : now.filter(x => x !== id)));
  };

  const startSweep = (e: PointerEvent) => {
    if (!selecting || e.button !== 0) return;
    const id = (e.target as Element).closest('[data-photo]')?.getAttribute('data-photo');
    if (!id) return;
    sweep.current = {adding: !picked.includes(id), seen: new Set([id])};
    toggle(id);
  };

  const album = albums.find(a => a.id === openAlbum);
  const viewed = viewing ? byId.get(viewing) : undefined;
  const reel = viewed ? (viewed.album === null ? days.flatMap(d => d.photos) : albumPhotos(viewed.album).map(p => p.id)) : [];
  const at = viewed ? reel.indexOf(viewed.id) : -1;
  const title = album ? album.name : TABS.find(t => t.id === tab)?.name ?? '';

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.bar, scrolled && styles.barLine)}>
          {album ? (
            <IconButton label="Back to albums" variant="ghost" icon={<Icon icon={ChevronLeftIcon} />} style={TOUCH} onClick={() => setOpenAlbum(null)} />
          ) : (
            <BoxMark />
          )}
          <span {...stylex.props(styles.barTitle, scrolled && styles.barTitleOn)} aria-hidden="true">{title}</span>
          {tab === 'roll' && unsorted > 0 ? (
            <button
              type="button"
              {...stylex.props(styles.textButton)}
              onClick={() => {
                setSelecting(!selecting);
                setPicked([]);
              }}>
              {selecting ? 'Cancel' : 'Select'}
            </button>
          ) : (
            <span {...stylex.props(styles.barSpace)} />
          )}
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)} onScroll={e => setScrolled(e.currentTarget.scrollTop > 34)}>
          <div {...stylex.props(styles.titleBlock)}>
            <h1 {...stylex.props(styles.title)}>{title}</h1>
            <p {...stylex.props(styles.lede)}>
              {tab === 'roll' ? (unsorted === 0 ? 'Nothing left to sort' : \`\${plural(unsorted, 'photo')} from \${plural(days.length, 'day')}\`) : null}
              {tab === 'alike' ? (sets.length === 0 ? 'No near-copies left' : \`\${plural(sets.length, 'moment')} you shot more than once\`) : null}
              {tab === 'albums' ? (album ? plural(albumPhotos(album.id).length, 'photo') : plural(albums.length, 'album')) : null}
            </p>
          </div>

          {tab === 'roll' && unsorted === 0 ? (
            <Empty title="The box is empty" body="Every photo has a home. New ones will show up here." action="See your albums" onAction={() => goTo('albums')} />
          ) : null}

          {tab === 'roll' ? (
            <div
              {...stylex.props(selecting && styles.sweepable)}
              onPointerDown={startSweep}
              onPointerMove={sweepOver}
              onPointerUp={() => (sweep.current = null)}
              onPointerCancel={() => (sweep.current = null)}>
              {days.map(day => {
                const allPicked = day.photos.every(id => picked.includes(id));
                const suggestion = albums.find(a => a.id === day.suggest);
                return (
                  <section key={day.id} aria-label={day.date}>
                    <div {...stylex.props(styles.dayHead)}>
                      <div {...stylex.props(styles.dayText)}>
                        <h2 {...stylex.props(styles.dayPlace)}>{day.place}</h2>
                        <span {...stylex.props(styles.dayDate)}>{day.date}</span>
                      </div>
                      {selecting ? (
                        <button
                          type="button"
                          {...stylex.props(styles.dayFile)}
                          onClick={() => setPicked(now => (allPicked ? now.filter(id => !day.photos.includes(id)) : [...new Set([...now, ...day.photos])]))}>
                          {allPicked ? 'None' : 'All'}
                        </button>
                      ) : suggestion ? (
                        <button type="button" {...stylex.props(styles.dayFile)} aria-label={\`File all \${day.photos.length} in \${suggestion.name}\`} onClick={() => file(day.photos, suggestion.id)}>
                          <Icon icon={FolderIcon} size="sm" />
                          <span {...stylex.props(styles.dayFileName)}>{suggestion.name}</span>
                        </button>
                      ) : null}
                    </div>
                    <div {...stylex.props(styles.grid)}>
                      {day.photos.map((id, i) => {
                        const photo = byId.get(id);
                        if (!photo) return null;
                        const size = span(i, day.photos.length);
                        const on = picked.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            data-photo={id}
                            aria-label={photo.name}
                            aria-pressed={selecting ? on : undefined}
                            {...stylex.props(styles.tile, styles[size], leaving.includes(id) && styles.tileGone)}
                            onClick={e => {
                              if (!selecting) setViewing(id);
                              else if (e.detail === 0) toggle(id);
                            }}>
                            <span {...stylex.props(styles.tileArt, on && styles.tileArtOn)}><Scene photo={photo} /></span>
                            {photo.loved ? <span {...stylex.props(styles.tileHeart)}><Icon icon={HeartIcon} size="xsm" fill="currentColor" /></span> : null}
                            {selecting ? <span {...stylex.props(styles.tick, on && styles.tickOn)}>{on ? <Icon icon={CheckIcon} size="xsm" strokeWidth={3} /> : null}</span> : null}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : null}

          {tab === 'alike' && sets.length === 0 ? (
            <Empty title="One of each" body="When you take several shots of the same thing, they’ll be grouped here so you can keep the best." action="Back to unsorted" onAction={() => goTo('roll')} />
          ) : null}

          {tab === 'alike'
            ? sets.map(set => {
                const keeper = set.photos.find(p => p.id === keepers[set.id]) ?? set.photos[0];
                const extra = set.photos.length - 1;
                return (
                  <section key={set.id} aria-label={set.title} {...stylex.props(styles.set)}>
                    <div {...stylex.props(styles.setStage)}><Scene photo={keeper} /></div>
                    <div {...stylex.props(styles.setStrip)} role="radiogroup" aria-label={\`Which \${set.title} photo to keep\`}>
                      {set.photos.map(p => {
                        const on = p.id === keeper.id;
                        return (
                          <button key={p.id} type="button" role="radio" aria-checked={on} aria-label={p.name} {...stylex.props(styles.setThumb, on && styles.setThumbOn)} onClick={() => setKeepers(now => ({...now, [set.id]: p.id}))}>
                            <Scene photo={p} />
                          </button>
                        );
                      })}
                      <div {...stylex.props(styles.setText)}>
                        <h2 {...stylex.props(styles.setTitle)}>{set.title}</h2>
                        <span {...stylex.props(styles.setWhy)}>{keeper.id === set.best ? set.why : keeper.name}</span>
                      </div>
                    </div>
                    <div {...stylex.props(styles.setActions)}>
                      <Button label="Keep all" size="lg" style={TALL} onClick={() => {
                        setReviewed(now => [...now, set.id]);
                        setToast({text: \`Kept all \${set.photos.length}\`, undo: () => setReviewed(now => now.filter(x => x !== set.id))});
                      }} />
                      <button type="button" {...stylex.props(styles.primary)} onClick={() => keepOne(set.id)}>Keep this, delete {extra}</button>
                    </div>
                  </section>
                );
              })
            : null}

          {tab === 'albums' && !album ? (
            <div {...stylex.props(styles.albumGrid)}>
              {albums.map(a => {
                const inside = albumPhotos(a.id);
                const cover = inside.slice(-3).reverse();
                return (
                  <button key={a.id} type="button" {...stylex.props(styles.album)} onClick={() => setOpenAlbum(a.id)}>
                    <span {...stylex.props(styles.pile)}>
                      {cover.length === 0 ? <span {...stylex.props(styles.pileEmpty)}><Icon icon={ImagesIcon} /></span> : null}
                      {cover[2] ? <span {...stylex.props(styles.sheet, styles.sheetC)}><Scene photo={cover[2]} /></span> : null}
                      {cover[1] ? <span {...stylex.props(styles.sheet, styles.sheetB)}><Scene photo={cover[1]} /></span> : null}
                      {cover[0] ? <span {...stylex.props(styles.sheet)}><Scene photo={cover[0]} /></span> : null}
                    </span>
                    <span {...stylex.props(styles.albumName)}>{a.name}</span>
                    <span {...stylex.props(styles.albumCount)}>{inside.length}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {album ? (
            <div {...stylex.props(styles.grid3)}>
              {albumPhotos(album.id).map(p => (
                <button key={p.id} type="button" aria-label={p.name} {...stylex.props(styles.tile)} onClick={() => setViewing(p.id)}>
                  <span {...stylex.props(styles.tileArt)}><Scene photo={p} /></span>
                  {p.loved ? <span {...stylex.props(styles.tileHeart)}><Icon icon={HeartIcon} size="xsm" fill="currentColor" /></span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
              <button type="button" aria-label="Dismiss" {...stylex.props(styles.toastButton, styles.toastClose)} onClick={() => setToast(null)}><Icon icon={XIcon} size="sm" /></button>
            </div>
          ) : null}
        </div>

        {selecting ? (
          <div {...stylex.props(styles.tray)}>
            <div {...stylex.props(styles.trayPile)} aria-hidden="true">
              {picked.length === 0 ? <span {...stylex.props(styles.trayBlank)} /> : null}
              {picked.slice(-3).map((id, i, all) => {
                const p = byId.get(id);
                const back = all.length - 1 - i;
                return p ? <span key={id} {...stylex.props(styles.trayShot, back === 1 && styles.trayShotB, back === 2 && styles.trayShotC)}><Scene photo={p} /></span> : null;
              })}
            </div>
            <span {...stylex.props(styles.trayText)}>{picked.length === 0 ? 'Tap photos, or slide across a row' : \`\${picked.length} picked\`}</span>
            {picked.length > 0 ? <button type="button" {...stylex.props(styles.primary)} onClick={() => setFiling(picked)}>File</button> : null}
          </div>
        ) : (
          <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
            {TABS.map(t => {
              const on = t.id === tab;
              const badge = t.id === 'alike' ? sets.length : 0;
              return (
                <button key={t.id} type="button" aria-current={on ? 'page' : undefined} {...stylex.props(styles.tab, on && styles.tabOn)} onClick={() => goTo(t.id)}>
                  <span {...stylex.props(styles.tabIcon)}>
                    <Icon icon={t.icon} size="lg" strokeWidth={on ? 2.2 : 1.8} />
                    {badge > 0 ? <span {...stylex.props(styles.tabBadge)}>{badge}</span> : null}
                  </span>
                  {t.name}
                </button>
              );
            })}
          </nav>
        )}

        {viewed ? (
          <div role="dialog" aria-modal="true" aria-label={viewed.name} {...stylex.props(styles.viewer)} onKeyDown={e => {
            if (e.key === 'Escape') setViewing(null);
            if (e.key === 'ArrowRight' && at < reel.length - 1) setViewing(reel[at + 1]);
            if (e.key === 'ArrowLeft' && at > 0) setViewing(reel[at - 1]);
          }}>
            <div {...stylex.props(styles.viewerBar)}>
              <button type="button" autoFocus aria-label="Close photo" {...stylex.props(styles.viewerButton)} onClick={() => setViewing(null)}><Icon icon={XIcon} /></button>
              <span {...stylex.props(styles.viewerCount)}>{at + 1} of {reel.length}</span>
              <button type="button" aria-label="Love this photo" aria-pressed={viewed.loved} {...stylex.props(styles.viewerButton, viewed.loved && styles.viewerLoved)} onClick={() => setPhotos(now => now.map(p => (p.id === viewed.id ? {...p, loved: !p.loved} : p)))}>
                <Icon icon={HeartIcon} fill={viewed.loved ? 'currentColor' : 'none'} />
              </button>
            </div>
            <div {...stylex.props(styles.viewerArt)}><Scene photo={viewed} /></div>
            <div {...stylex.props(styles.viewerFoot)}>
              <button type="button" aria-label="Previous photo" disabled={at <= 0} {...stylex.props(styles.viewerButton)} onClick={() => setViewing(reel[at - 1])}><Icon icon={ChevronLeftIcon} /></button>
              <span {...stylex.props(styles.viewerName)}>{viewed.name}</span>
              <button type="button" aria-label="Next photo" disabled={at >= reel.length - 1} {...stylex.props(styles.viewerButton)} onClick={() => setViewing(reel[at + 1])}><Icon icon={ChevronRightIcon} /></button>
            </div>
            <button type="button" {...stylex.props(styles.viewerFile)} onClick={() => setFiling([viewed.id])}>{viewed.album === null ? 'File in an album' : 'Move to another album'}</button>
          </div>
        ) : null}
      </main>

      <BottomSheet
        label="Choose an album"
        isOpen={filing !== null}
        onOpenChange={open => {
          if (!open) {
            setFiling(null);
            setNewName(null);
          }
        }}>
        <div style={TOKENS} {...stylex.props(styles.pick)}>
          <Heading level={2}>File {plural(filing?.length ?? 0, 'photo')}</Heading>
          {newName === null ? (
            <button type="button" {...stylex.props(styles.pickRow)} onClick={() => setNewName('')}>
              <span {...stylex.props(styles.pickThumb, styles.pickNew)}><Icon icon={PlusIcon} /></span>
              <span {...stylex.props(styles.pickName)}>New album</span>
            </button>
          ) : (
            <form {...stylex.props(styles.newForm)} onSubmit={e => { e.preventDefault(); createAlbum(); }}>
              <TextInput label="Album name" value={newName} onChange={setNewName} size="lg" hasAutoFocus placeholder="Summer at the lake" width="100%" />
              <button type="submit" disabled={newName.trim() === ''} {...stylex.props(styles.primary, newName.trim() === '' && styles.primaryOff)}>Create</button>
            </form>
          )}
          {albums.map(a => {
            const inside = albumPhotos(a.id);
            const cover = inside.at(-1);
            return (
              <button key={a.id} type="button" {...stylex.props(styles.pickRow)} onClick={() => filing && file(filing, a.id)}>
                <span {...stylex.props(styles.pickThumb)}>{cover ? <Scene photo={cover} /> : null}</span>
                <span {...stylex.props(styles.pickName)}>{a.name}</span>
                <span {...stylex.props(styles.albumCount)}>{inside.length}</span>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}

function BoxMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" role="img" aria-label="Shoebox" {...stylex.props(styles.mark)}>
      <path d="M8 9l3-6 9 3-1.200 3z" fill="currentColor" opacity=".45" />
      <path d="M13 9l6.500-5 5 5z" fill="currentColor" opacity=".7" />
      <path d="M2.500 9h25v5h-25z" fill="currentColor" />
      <path d="M4 15.500h22V25a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="currentColor" />
      <rect x="11" y="18.500" width="8" height="4" rx="1" fill="var(--color-background-surface)" />
    </svg>
  );
}

function Empty({title, body, action, onAction}: {title: string; body: string; action: string; onAction: () => void}) {
  return (
    <div {...stylex.props(styles.empty)}>
      <svg width="132" height="96" viewBox="0 0 132 96" aria-hidden="true">
        <path d="M22 40h88v46a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="var(--sb)" />
        <path d="M22 40h88l-9 13H31z" fill="var(--sb-on)" opacity=".22" />
        <path d="M22 40L8 22h34l12 18zM110 40l14-18H90L78 40z" fill="var(--sb)" opacity=".5" />
        <rect x="54" y="64" width="24" height="12" rx="2" fill="var(--sb-on)" />
      </svg>
      <Heading level={2}>{title}</Heading>
      <p {...stylex.props(styles.emptyBody)}>{body}</p>
      <button type="button" {...stylex.props(styles.primary)} onClick={onAction}>{action}</button>
    </div>
  );
}

const TOUCH: CSSProperties = {width: 44, height: 44};
const TALL: CSSProperties = {height: 44};

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const appear = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '52px', flexShrink: 0, paddingInline: '8px 4px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'transparent', transitionProperty: 'border-color', transitionDuration: '160ms'},
  barLine: {borderBottomColor: 'var(--color-border)'},
  barTitle: {position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: '17px', fontWeight: 600, opacity: 0, transitionProperty: 'opacity', transitionDuration: '160ms', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  barTitleOn: {opacity: 1},
  barSpace: {width: '44px'},
  mark: {color: 'var(--sb)', marginInlineStart: '8px'},
  textButton: {height: '44px', paddingInline: '14px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--sb)', fontSize: '17px', fontWeight: 600, cursor: 'pointer', borderRadius: 'var(--radius-element)', ...focus},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: '20px', overscrollBehavior: 'contain', containerType: 'inline-size'},
  titleBlock: {paddingInline: '16px', paddingBottom: '2px'},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '34px', lineHeight: 1.12, fontWeight: 700, letterSpacing: '-0.02em'},
  lede: {margin: 0, marginTop: '2px', fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sweepable: {touchAction: 'pan-y', userSelect: 'none'},
  dayHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingInline: '16px 8px', paddingTop: '16px', paddingBottom: '8px'},
  dayText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  dayPlace: {margin: 0, fontSize: '19px', lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.01em'},
  dayDate: {fontSize: '13px', color: 'var(--color-text-secondary)'},
  dayFile: {display: 'flex', alignItems: 'center', gap: '6px', height: '44px', minWidth: '44px', justifyContent: 'center', maxWidth: '180px', paddingInline: '10px', borderWidth: 0, backgroundColor: {default: 'transparent', ':active': 'var(--sb-tint)'}, borderRadius: 'var(--radius-element)', color: 'var(--sb)', fontSize: '15px', fontWeight: 600, cursor: 'pointer', flexShrink: 0, ...focus},
  dayFileName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  grid: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gridAutoRows: 'calc((100cqw - 6px) / 4)', gridAutoFlow: 'dense', gap: '2px'},
  grid3: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '2px', paddingTop: '12px'},
  tile: {position: 'relative', aspectRatio: '1', padding: 0, borderWidth: 0, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', cursor: 'pointer', transitionProperty: 'opacity, transform', transitionDuration: '180ms', outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'}, outlineOffset: '-3px'},
  tileGone: {opacity: 0, transform: {default: 'scale(0.7) translateY(20px)', '@media (prefers-reduced-motion: reduce)': 'none'}},
  one: {aspectRatio: 'auto'},
  wide: {gridColumn: 'span 2', aspectRatio: 'auto'},
  big: {gridColumn: 'span 2', gridRow: 'span 2', aspectRatio: 'auto'},
  hero: {gridColumn: 'span 4', gridRow: 'span 2', aspectRatio: 'auto'},
  tileArt: {position: 'absolute', inset: 0, overflow: 'hidden', transitionProperty: 'transform, border-radius', transitionDuration: '140ms'},
  tileArtOn: {transform: 'scale(0.86)', borderRadius: '8px'},
  scene: {display: 'block', width: '100%', height: '100%'},
  tileHeart: {position: 'absolute', left: '7px', bottom: '6px', color: '#fff', display: 'flex', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.5))'},
  tick: {position: 'absolute', right: '6px', bottom: '6px', width: '22px', height: '22px', boxSizing: 'border-box', display: 'grid', placeItems: 'center', borderRadius: '50%', borderWidth: '2px', borderStyle: 'solid', borderColor: '#fff', backgroundColor: 'rgba(0,0,0,.22)', color: 'var(--sb-on)'},
  tickOn: {backgroundColor: 'var(--sb)'},
  set: {paddingTop: '18px'},
  setStage: {height: '246px', overflow: 'hidden'},
  setStrip: {display: 'flex', alignItems: 'center', gap: '8px', paddingInline: '16px', paddingTop: '10px'},
  setThumb: {width: '48px', height: '48px', flexShrink: 0, padding: 0, borderWidth: 0, borderRadius: '8px', overflow: 'hidden', cursor: 'pointer', opacity: 0.62, ...focus},
  setThumbOn: {opacity: 1, boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--sb)'},
  setText: {display: 'flex', flexDirection: 'column', minWidth: 0, paddingInlineStart: '6px'},
  setTitle: {margin: 0, fontSize: '16px', lineHeight: '20px', fontWeight: 650},
  setWhy: {fontSize: '13px', lineHeight: '17px', color: 'var(--color-text-secondary)'},
  setActions: {display: 'flex', justifyContent: 'space-between', gap: '10px', paddingInline: '16px', paddingTop: '12px'},
  primary: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: '44px', paddingInline: '20px', flexShrink: 0, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--sb)', color: 'var(--sb-on)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.97)'}, transitionProperty: 'transform', transitionDuration: '120ms', ...focus},
  primaryOff: {opacity: 0.4, cursor: 'default'},
  albumGrid: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '20px', rowGap: '22px', paddingInline: '20px', paddingTop: '22px'},
  album: {display: 'grid', gridTemplateColumns: '1fr auto', columnGap: '8px', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: '10px', ...focus},
  pile: {position: 'relative', gridColumn: '1 / -1', aspectRatio: '1', marginBottom: '12px'},
  pileEmpty: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', borderRadius: '6px', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  sheet: {position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '4px', borderWidth: '4px', borderStyle: 'solid', borderColor: '#fff', boxShadow: '0 1px 5px rgba(0,0,0,.28)'},
  sheetB: {transform: 'rotate(3.5deg)'},
  sheetC: {transform: 'rotate(-4deg)'},
  albumName: {fontSize: '16px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  albumCount: {fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  toastDock: {position: 'relative', height: 0, zIndex: 3},
  toast: {position: 'absolute', bottom: '10px', insetInline: '12px', display: 'flex', alignItems: 'center', minHeight: '48px', paddingInlineStart: '16px', paddingInlineEnd: '4px', borderRadius: '14px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', animationName: rise, animationDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '1ms'}},
  toastText: {flex: 1, fontSize: '15px', fontWeight: 500},
  toastButton: {height: '44px', minWidth: '44px', paddingInline: '12px', borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', borderRadius: '10px', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  toastClose: {display: 'grid', placeItems: 'center', paddingInline: 0, opacity: 0.7},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '66px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--sb)'},
  tabIcon: {position: 'relative', display: 'flex'},
  tabBadge: {position: 'absolute', top: '-4px', left: '15px', minWidth: '18px', height: '18px', boxSizing: 'border-box', paddingInline: '5px', borderRadius: '9px', backgroundColor: 'var(--sb)', color: 'var(--sb-on)', fontSize: '11px', lineHeight: '18px', fontWeight: 700, textAlign: 'center', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  tray: {display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0, height: '72px', paddingInline: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  trayPile: {position: 'relative', width: '46px', height: '46px', flexShrink: 0},
  trayBlank: {position: 'absolute', inset: '1px', borderRadius: '5px', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)'},
  trayShot: {position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '4px', borderWidth: '2px', borderStyle: 'solid', borderColor: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,.3)', animationName: rise, animationDuration: '180ms'},
  trayShotB: {transform: 'rotate(8deg)'},
  trayShotC: {transform: 'rotate(-8deg)'},
  trayText: {flex: 1, fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  viewer: {position: 'absolute', inset: 0, zIndex: 5, display: 'flex', flexDirection: 'column', backgroundColor: '#0B0C0E', color: '#fff', animationName: appear, animationDuration: '160ms'},
  viewerBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '56px', paddingInline: '6px'},
  viewerButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'rgba(255,255,255,.16)'}, color: '#fff', cursor: 'pointer', opacity: {default: 1, ':disabled': 0.3}, outline: {default: 'none', ':focus-visible': '2px solid #fff'}},
  viewerLoved: {color: '#FF6B81'},
  viewerCount: {fontSize: '15px', fontVariantNumeric: 'tabular-nums', color: 'rgba(255,255,255,.72)'},
  viewerArt: {flex: 1, minHeight: 0, overflow: 'hidden'},
  viewerFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '6px', paddingTop: '10px'},
  viewerName: {fontSize: '17px', fontWeight: 600, textAlign: 'center'},
  viewerFile: {height: '48px', marginInline: '16px', marginTop: '10px', marginBottom: '22px', borderWidth: 0, borderRadius: '24px', backgroundColor: '#fff', color: '#0B0C0E', fontSize: '16px', fontWeight: 650, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid #fff'}, outlineOffset: '3px'},
  pick: {display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '8px'},
  pickRow: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '60px', paddingInline: '4px 8px', borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', ...focus},
  pickThumb: {display: 'grid', placeItems: 'center', width: '46px', height: '46px', flexShrink: 0, borderRadius: '8px', overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  pickNew: {backgroundColor: 'var(--sb-tint)', color: 'var(--sb)'},
  pickName: {flex: 1, minWidth: 0, fontSize: '17px', fontWeight: 550},
  newForm: {display: 'flex', alignItems: 'flex-end', gap: '10px', paddingBlock: '8px'},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', paddingInline: '36px', paddingTop: '96px', textAlign: 'center'},
  emptyBody: {margin: 0, marginBottom: '8px', fontSize: '16px', lineHeight: 1.45, color: 'var(--color-text-secondary)'},
});
`;export{e as default};