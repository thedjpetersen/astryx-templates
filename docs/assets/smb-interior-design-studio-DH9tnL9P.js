var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Interior Design & Architecture Studio — the site for Halden Rowe, two
 * architects who design houses from the inside.
 *
 * Frame: header | one large room with the house plan and the sample tray beside
 * it | three measured details | the four phases for a chosen size of job | a
 * month calendar for a first call | footer. The page scrolls as one document.
 *
 * The lookbook is a house you can change. The plan is the navigation, and every
 * sample repaints the room, so a visitor arrives at the first call with a list
 * of materials they already like.
 *
 * Responsive contract:
 * - >=1100px: room beside plan and samples.
 * - 768-1099px: room, then plan and samples in two columns.
 * - <768px: one column, the room crops to its middle, samples wrap.
 *
 * Fixture policy: four local photographs, fixed samples, fixed January 2027 call
 * times. No clocks, randomness, or outside images. A sample is painted onto the
 * photograph by regrading one traced surface, so light and texture stay real.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';

// ============= PAINTS =============
// The detail drawings read these variables, so they follow the samples too.

const TIMBER = 'var(--hr-timber)';
const CLOTH = 'var(--hr-cloth)';
const STONE = 'var(--hr-stone)';
const SHADE = '#140F0A';

/** Textures for the sample tray and the detail drawings. */
function Textures() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <pattern id="hr-veins" width="190" height="130" patternUnits="userSpaceOnUse">
          <path d="M-10 40 Q50 20 90 62 T200 50 M20 130 Q60 80 120 100 T200 96 M60 -10 Q80 20 130 14" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="3" fill="none" />
          <path d="M-10 74 Q60 60 96 92 T200 80" stroke={SHADE} strokeOpacity="0.18" strokeWidth="2" fill="none" />
        </pattern>
        <pattern id="hr-weave" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 2 H4 M4 6 H8 M2 4 V8 M6 0 V4" stroke={SHADE} strokeOpacity="0.16" strokeWidth="1.4" />
        </pattern>
        <pattern id="hr-wood" width="240" height="26" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q60 2 120 7 T240 6 M0 15 Q80 20 150 14 T240 16 M0 22 Q60 24 240 21" stroke={SHADE} strokeOpacity="0.15" strokeWidth="1.6" fill="none" />
        </pattern>
      </defs>
    </svg>
  );
}

// ============= FIXTURES =============

type RoomId = 'living' | 'kitchen' | 'bedroom' | 'study';
const ROOMS: {id: RoomId; name: string; size: string; text: string; path: string; x: number; y: number}[] = [
  {id: 'living', name: 'Living room', size: '19 by 14 feet', text: 'Five coats of plaster, rubbed back by hand. The sofa is long enough for a tall person lying down. We measured one.', path: 'M10 10 H196 V138 H10Z', x: 103, y: 74},
  {id: 'kitchen', name: 'Kitchen', size: '15 by 14 feet', text: 'We moved the sink under the window and the table followed. Nine plates live on the open shelves.', path: 'M196 10 H350 V138 H196Z', x: 273, y: 74},
  {id: 'bedroom', name: 'Bedroom', size: '17 by 12 feet', text: 'No overhead light, on purpose. The curtains are lined, so the fog can come in and the sunrise cannot.', path: 'M10 138 H214 V250 H10Z', x: 172, y: 212},
  {id: 'study', name: 'Study', size: '11 by 12 feet', text: 'The desk has no corners, because the hall runs past it and so do two small children.', path: 'M214 138 H350 V250 H214Z', x: 282, y: 196},
];

type Group = 'wall' | 'cloth' | 'timber' | 'stone';
interface Sample {
  id: string;
  name: string;
  color: string;
}
const TRAY: {id: Group; name: string; where: string; samples: Sample[]}[] = [
  {id: 'wall', name: 'Paint', where: 'walls', samples: [{id: 'chalk', name: 'Chalk', color: '#DAD5C6'}, {id: 'fen', name: 'Fen', color: '#8E9A80'}, {id: 'brick', name: 'Old brick', color: '#B5735A'}, {id: 'slate', name: 'Wet slate', color: '#5F6F78'}]},
  {id: 'cloth', name: 'Cloth and cabinets', where: 'fabric', samples: [{id: 'moss', name: 'Moss wool', color: '#4F5B34'}, {id: 'rust', name: 'Rust linen', color: '#A4502F'}, {id: 'ink', name: 'Ink velvet', color: '#2C3E52'}, {id: 'flax', name: 'Flax linen', color: '#D8CBB6'}]},
  {id: 'timber', name: 'Timber', where: 'wood', samples: [{id: 'oak', name: 'White oak', color: '#C79B66'}, {id: 'walnut', name: 'Walnut', color: '#7A5236'}, {id: 'smoked', name: 'Smoked ash', color: '#4B3A2E'}]},
  {id: 'stone', name: 'Stone', where: 'stone', samples: [{id: 'travertine', name: 'Travertine', color: '#CDB596'}, {id: 'verde', name: 'Verde', color: '#5C7568'}, {id: 'rosso', name: 'Rosso', color: '#9C5548'}]},
];
type Scheme = Record<Group, string>;
/** Only the surfaces a visitor changed. Everything else stays as photographed. */
type Changes = Partial<Scheme>;
const SCHEMES: {name: string; scheme: Changes}[] = [
  {name: 'As we built it', scheme: {}},
  {name: 'Darker', scheme: {wall: 'slate', cloth: 'ink', timber: 'walnut', stone: 'rosso'}},
  {name: 'Quieter', scheme: {wall: 'chalk', cloth: 'moss', timber: 'smoked', stone: 'verde'}},
];
function sampleOf(group: Group, id: string) {
  const list = TRAY.find(t => t.id === group)?.samples ?? [];
  return list.find(x => x.id === id) ?? list[0];
}

interface Surface {
  group: Group;
  /** How bright the surface is in the photograph, 0 to 1. */
  light: number;
  /** Which colors inside the outline belong to it: red, green, blue, alpha, offset. */
  key: string;
  on: string;
  off: string;
}
/** Outlines are traced on the 1280 by 720 photograph. */
const PHOTOS: Record<RoomId, {src: string; alt: string; built: Scheme; surfaces: Surface[]}> = {
  living: {
    src: 'interior-design-studio',
    alt: 'Living room at dusk: plaster walls, a long sofa, a thick stone table, and a paper lamp',
    built: {wall: 'fen', cloth: 'rust', timber: 'oak', stone: 'travertine'},
    surfaces: [
      {group: 'wall', light: 0.52, key: '-5 4 0 0 2.3', on: 'M0 0H1046V568L962 560H866V452L800 444V396L684 394L640 406L528 398L264 402L238 402H0Z', off: 'M872 318Q875 297 916 294Q957 297 959 318V486Q955 508 916 508Q876 508 872 486ZM30 484H86V520H30ZM150 560H240V620H150ZM0 510H60V560H0Z'},
      {group: 'wall', light: 0.52, key: '0 11 0 0 -2.6', on: 'M0 398H262L238 450L230 520V545H0Z', off: 'M30 484H86V520H30ZM150 530H240V620H150ZM0 500H60V560H0Z'},
      {group: 'stone', light: 0.62, key: '0 0 0 0 1', on: 'M440 584L600 556L868 558L984 580V598L912 608V702L880 703L790 668V622L616 645V720H512V645Z', off: 'M534 552Q580 540 627 552Q622 592 582 595Q545 592 534 552ZM624 578Q640 552 690 552L712 580Q700 600 668 600Q632 598 624 578ZM717 546H752V584H717ZM752 560L800 548L842 556L838 578H766ZM836 540H874V578Q855 584 838 576Z'},
      {group: 'timber', light: 0.62, key: '10 -10 0 0 0.65', on: 'M616 650L790 625V670L880 704L912 703V606L984 598L985 575L1060 562L1180 588L1280 606V720H616ZM0 655L230 640L290 672L511 650V720H0Z', off: 'M110 600H232V668H110ZM1204 570H1280V632L1240 640L1212 632ZM40 560H146V655H40Z'},
      {group: 'cloth', light: 0.34, key: '9 -7 -4 0 -0.55', on: 'M236 440L262 398L526 394L738 394L800 440L866 446V545L868 558L600 556L440 584L512 645V655L290 672L236 640Z', off: ''},
    ],
  },
  kitchen: {
    src: 'home-renovation-after',
    alt: 'Kitchen with painted cabinets, a stone counter, an oak island, and a wide window over hills',
    built: {wall: 'chalk', cloth: 'moss', timber: 'oak', stone: 'travertine'},
    surfaces: [
      {group: 'cloth', light: 0.32, key: '-13 14 -3 0 0.9', on: 'M0 0H42V120L145 165V244L42 232V328H145V435L230 430H725V443H1040L1118 452V440L1160 445V250L1145 0H1280V240L1250 258V450H1120V690L1000 640V520H270L240 620L120 700L0 720V462L40 456V0ZM92 32L340 60L330 430H145V165L92 130ZM935 60L1150 0V260H1255V445H945ZM1255 490H1280V720H1255Z', off: 'M334 105H941V430H334ZM80 262H158V320H80ZM748 360H880V480H748ZM560 440H722V470H560Z'},
      {group: 'timber', light: 0.42, key: '5 0 -5 0 -0.2', on: 'M284 522H1000V720H284ZM375 0H473V78H436ZM806 78L842 78L896 0H812Z', off: ''},
      {group: 'stone', light: 0.88, key: '-5 0 5 0 2', on: 'M271 508L370 466H905L1010 508V522H271ZM0 462L230 430H560V442L240 443L0 488ZM722 430L1050 430L1125 442V450L1040 443H722Z', off: 'M424 452Q456 440 488 452Q488 472 472 476H440Q424 472 424 452ZM497 468L520 457L560 462L614 480L602 491L545 494L500 474ZM754 450H781L778 487H757Z'},
      {group: 'wall', light: 0.86, key: '-8 0 8 0 2.6', on: 'M60 0H1150L1060 50L940 60L945 116H335L330 60L215 55L190 35H92Z', off: ''},
    ],
  },
  bedroom: {
    src: 'bed-and-breakfast',
    alt: 'Bedroom with a linen throw, wooden furniture, and tall windows over a foggy coast',
    built: {wall: 'chalk', cloth: 'flax', timber: 'oak', stone: 'travertine'},
    surfaces: [
      {group: 'wall', light: 0.74, key: '9 0 0 0 -2.9', on: 'M0 0H640L516 68V40H455L440 200V428L388 436V372L372 370H346V350L330 352V316L292 320V356L250 344L165 344L150 380L122 380V470L108 430V372L0 378Z', off: 'M108 116H223V264H108Z'},
      {group: 'cloth', light: 0.8, key: '0 0 0 0 1', on: 'M205 632L228 500Q240 462 300 445Q420 418 560 411Q660 408 706 418Q560 432 420 470Q380 490 372 560L346 670ZM454 40L512 36L516 250L520 412L452 428ZM1204 0H1280V318L1204 312Z', off: ''},
      {group: 'timber', light: 0.42, key: '6 0 -12 0 0.2', on: 'M0 0H470V60H0ZM0 366H122L200 370H390V436L240 470L190 540L120 600V640H0ZM205 640L240 636L380 660L540 690L520 720H215ZM735 690L860 700V720H735ZM850 625L945 572H1040L1228 615L1200 720H870ZM1194 316H1280V720H1210L1230 612L1196 580ZM108 116H223V264H108Z', off: 'M948 588H1032V628H948ZM1036 530H1098V616H1036ZM1068 576H1134V650H1068ZM119 131H212V253H119Z'},
    ],
  },
  study: {
    src: 'dental-wellness-clinic',
    alt: 'Study with two round chairs, a curved desk, and a small round table in morning light',
    built: {wall: 'chalk', cloth: 'flax', timber: 'oak', stone: 'travertine'},
    surfaces: [
      {group: 'wall', light: 0.8, key: '9 0 0 0 -3.2', on: 'M432 0H1010L1006 330L985 330V385H965V402H672V330H608V408L555 405L560 425L572 440L570 464L500 438L432 430Z', off: 'M612 330H672V412H616Q600 370 612 330ZM774 322Q776 306 792 306Q806 308 806 322ZM816 290Q828 280 842 290V322H816ZM832 320L838 290Q850 280 846 242H860Q858 270 872 280Q886 300 868 322ZM892 322V316L904 312V292H936V312L922 322ZM690 362H712V414H690ZM722 412Q730 400 760 394L796 410V418H722Z'},
      {group: 'timber', light: 0.76, key: '8 0 0 0 -2.6', on: 'M555 408Q560 402 610 402H1080Q1106 408 1104 432L1100 440V600Q1090 646 990 650L926 644Q900 600 850 595L836 588H740L700 575H608V480L571 440Q554 420 555 408ZM210 114L268 118V418L210 420Z', off: 'M618 398H668V411H618ZM690 396H712V416H690ZM722 416Q724 404 760 400L796 412V418ZM868 404L920 398L964 406L966 420L930 426L872 418ZM965 385H997V420H965ZM1004 380H1036V418H1004ZM735 582H773V610H735ZM784 588H839V610H784ZM608 578L640 570L708 584V600H608Z'},
      {group: 'cloth', light: 0.86, key: '0 0 0 0 1', on: 'M22 580Q16 518 90 501Q200 494 350 528Q386 543 385 610Q416 620 418 660V720H42Q22 650 22 580ZM320 486Q326 434 420 430Q520 434 582 468Q611 482 608 560V576L580 588L545 612Q515 630 518 660Q524 676 545 686L430 706L415 650Q410 620 385 612Q386 545 340 530Q322 512 320 486Z', off: ''},
      {group: 'stone', light: 0.82, key: '8 0 0 0 -3', on: 'M517 640Q530 590 640 582H800Q900 590 928 640Q920 680 850 700V720H600L580 700Q520 680 517 640Z', off: 'M574 592L582 578L640 570L708 588L712 618L690 632L650 645L576 630ZM735 578H773V626Q754 634 735 626ZM784 588H839L836 630Q812 640 788 630ZM694 654Q740 642 791 652Q786 670 744 671Q700 670 694 654Z'},
    ],
  },
};

/** A color matrix that keeps the light on a surface and replaces its color. */
function regrade(color: string, surface: Surface) {
  const channels = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255);
  const isPale = channels[0] * 0.21 + channels[1] * 0.72 + channels[2] * 0.07 > 0.7;
  const lift = isPale && surface.light < 0.6 ? 0.42 : 0;
  const gain = (1 - lift) / surface.light;
  const rows = channels.map(c => \`\${(c * gain * 0.21).toFixed(3)} \${(c * gain * 0.72).toFixed(3)} \${(c * gain * 0.07).toFixed(3)} 0 \${(c * lift).toFixed(3)}\`);
  return \`\${rows.join(' ')} \${surface.key}\`;
}

function RoomPhoto({roomId, scheme}: {roomId: RoomId; scheme: Scheme}) {
  const photo = PHOTOS[roomId];
  const src = \`\${import.meta.env.BASE_URL}images/smb/smb-\${photo.src}.webp\`;
  const changed = photo.surfaces.filter(x => scheme[x.group] !== photo.built[x.group]);
  return (
    <div {...stylex.props(s.room)}>
      <img src={src} alt={photo.alt} {...stylex.props(s.roomPhoto)} />
      {changed.length > 0 && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.roomPhoto)}>
          <defs>
            <filter id="hr-edge">
              <feGaussianBlur stdDeviation="1.2" />
            </filter>
            {changed.map((x, i) => (
              <g key={x.on}>
                <filter id={\`hr-f-\${i}\`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
                  <feColorMatrix values={regrade(sampleOf(x.group, scheme[x.group]).color, x)} />
                </filter>
                <mask id={\`hr-m-\${i}\`} maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="720">
                  <g filter="url(#hr-edge)">
                    <path d={x.on} fill="#FFFFFF" />
                    <path d={x.off} fill="#000000" />
                  </g>
                </mask>
              </g>
            ))}
          </defs>
          {changed.map((x, i) => (
            <g key={x.on} mask={\`url(#hr-m-\${i})\`}>
              <image href={src} width="1280" height="720" filter={\`url(#hr-f-\${i})\`} />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

const isSame = (a: Changes, b: Changes) => a.wall === b.wall && a.cloth === b.cloth && a.timber === b.timber && a.stone === b.stone;

type Size = 'room' | 'floor' | 'house';
const JOBS: Record<Size, {fee: string; note: string; weeks: [number, number, number, number]}> = {
  room: {fee: '$4,800', note: 'One room, drawn and installed. Furniture and builders are billed at cost.', weeks: [1, 3, 6, 1]},
  floor: {fee: '$14,500', note: 'Up to 900 square feet, including permits if a wall moves.', weeks: [2, 6, 10, 8]},
  house: {fee: '$38,000', note: 'Every room, plus the structural drawings. We take two of these a year.', weeks: [3, 12, 14, 26]},
};
const PHASES = [
  {name: 'Measure', text: 'We spend a day in your house with a laser and a lot of questions.', paint: 'var(--hr-p1)'},
  {name: 'Draw', text: 'Plans first, then every wall. You get samples in a box, not a mood board.', paint: 'var(--hr-p2)'},
  {name: 'Order', text: 'We buy it, check it, and store it. You see one invoice a month.', paint: 'var(--hr-p3)'},
  {name: 'Install', text: 'Builders in, then us. We hang the last picture ourselves.', paint: 'var(--hr-p4)'},
];

/** January 2027 starts on a Friday. */
const OPEN_CALLS: Record<number, string[]> = {
  12: ['9:00 am', '1:30 pm'],
  13: ['10:00 am', '11:00 am', '4:00 pm'],
  15: ['9:30 am'],
  19: ['9:00 am', '2:00 pm', '3:00 pm'],
  21: ['11:00 am', '4:30 pm'],
  22: ['10:00 am', '1:00 pm'],
  26: ['9:00 am', '10:00 am', '2:30 pm'],
  28: ['1:00 pm', '4:00 pm'],
};
const WEEKDAYS = ['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
const dayName = (day: number) => WEEKDAYS[(day - 1) % 7];

// ============= THEME =============

const GROTESK = '"Helvetica Neue", "Neue Haas Grotesk Text", Archivo, Arial, system-ui, sans-serif';

const theme = {
  '--font-family-body': GROTESK,
  '--color-accent': 'light-dark(#6E2218, #E9A48F)',
  '--color-text-accent': 'light-dark(#6E2218, #F0B5A3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A0D07)',
  '--color-accent-muted': 'light-dark(rgba(110, 34, 24, 0.1), rgba(233, 164, 143, 0.16))',
  '--color-neutral': 'light-dark(rgba(35, 38, 28, 0.07), rgba(233, 235, 224, 0.1))',
  '--color-background-body': 'light-dark(#EFF0EB, #15170F)',
  '--color-background-surface': 'light-dark(#FFFFFF, #3A3F30)',
  '--color-background-card': 'light-dark(#FFFFFF, #20231A)',
  '--color-text-primary': 'light-dark(#1F2218, #ECEEE3)',
  '--color-text-secondary': 'light-dark(#5A5F50, #A9AE9C)',
  '--color-border': 'light-dark(rgba(35, 38, 28, 0.2), rgba(233, 235, 224, 0.2))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '0px',
  '--text-body-size': '16px',
  '--text-label-size': '15px',
  '--text-supporting-size': '14px',
  '--hr-paper': 'light-dark(#E2E4DB, #1D2017)',
  '--hr-line': 'light-dark(#1F2218, #ECEEE3)',
  '--hr-onbar': 'light-dark(#FFFFFF, #14160F)',
  '--hr-p1': 'light-dark(#8E9A80, #8E9A80)',
  '--hr-p2': 'light-dark(#6E2218, #C2705C)',
  '--hr-p3': 'light-dark(#C79B66, #C79B66)',
  '--hr-p4': 'light-dark(#2C3E52, #7E99B5)',
} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1099px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: GROTESK, fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1392, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 20}},
  header: {display: 'flex', alignItems: 'center', gap: 8, height: 72},
  brand: {marginInlineEnd: 'auto', fontWeight: 700, fontSize: 22, letterSpacing: '-0.03em'},
  btn: {paddingInline: 22},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 8fr) minmax(0, 4fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 16, alignItems: 'end', paddingBlock: {default: '26px 30px', [PHONE]: '18px 24px'}},
  h1: {margin: 0, fontFamily: GROTESK, fontWeight: 600, fontSize: {default: 80, [NARROW]: 62, [PHONE]: 44}, lineHeight: {default: '78px', [NARROW]: '62px', [PHONE]: '45px'}, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, fontSize: 18, lineHeight: '27px', maxWidth: 400},

  stage: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 8fr) minmax(0, 4fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 24, alignItems: 'start'},
  figure: {margin: 0},
  room: {position: 'relative', overflow: 'hidden', width: '100%', height: {default: 'clamp(460px, calc(100dvh - 330px), 640px)', [NARROW]: 520, [PHONE]: 340}},
  roomPhoto: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', objectFit: 'cover'},
  roomWords: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 2fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 4, paddingBlockStart: 16},
  roomName: {margin: 0, fontFamily: GROTESK, fontWeight: 600, fontSize: 24, lineHeight: '28px', letterSpacing: '-0.03em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},
  side: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 26},
  plan: {display: 'block', width: '100%', height: 'auto'},
  planRoom: {cursor: 'pointer', outlineStyle: 'none', fill: {default: 'transparent', ':hover': 'var(--color-accent-muted)', ':focus-visible': 'var(--color-accent-muted)'}},
  planOn: {fill: 'var(--color-accent)'},

  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 3},
  tray: {display: 'flex', flexDirection: 'column', gap: 14},
  trayRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center'},
  trayName: {fontWeight: 600, fontSize: 16, lineHeight: '20px'},
  traySample: {display: 'block', color: 'var(--color-text-secondary)', fontSize: 15, lineHeight: '20px', fontWeight: 400},
  samples: {display: 'flex', gap: 6},
  sample: {width: 48, height: 48, overflow: 'hidden', transitionProperty: 'transform', transitionDuration: '0.18s', transform: {default: 'translateY(0)', ':hover': 'translateY(-3px)'}},
  sampleOn: {outlineWidth: 3, outlineColor: 'var(--color-text-primary)', outlineOffset: 2},
  looks: {display: 'flex', flexWrap: 'wrap', gap: 18},
  look: {minHeight: 44, fontSize: 16, color: 'var(--color-text-secondary)', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 5},
  lookOn: {color: 'var(--color-text-primary)', fontWeight: 600, textDecorationLine: 'underline'},

  section: {paddingBlock: {default: 112, [PHONE]: 68}},
  h2: {margin: 0, fontFamily: GROTESK, fontWeight: 600, fontSize: {default: 56, [PHONE]: 36}, lineHeight: {default: '57px', [PHONE]: '38px'}, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: 760},
  details: {display: 'grid', gridTemplateColumns: {default: '5fr 4fr 3fr', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 32, marginBlockStart: 44, alignItems: 'start'},
  detail: {display: 'block', width: '100%', height: {default: 380, [PHONE]: 300}, backgroundColor: 'var(--hr-paper)', marginBlockEnd: 14},

  phaseHead: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: 24},
  fee: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 20, rowGap: 4, marginBlock: '40px 24px'},
  feeBig: {fontWeight: 600, fontSize: {default: 72, [PHONE]: 54}, lineHeight: 1, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  bar: {display: 'flex', height: 84, gap: 3},
  seg: {minWidth: 34, display: 'flex', alignItems: 'end', padding: 10, color: '#FFFFFF', fontWeight: 600, fontSize: 16, lineHeight: '18px', transitionProperty: 'flex-grow', transitionDuration: '0.45s', transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.2, 1)'},
  phases: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 28, marginBlockStart: 28},
  phaseName: {display: 'flex', alignItems: 'center', gap: 10, margin: '0 0 6px', fontFamily: GROTESK, fontWeight: 600, fontSize: 21, lineHeight: '26px', letterSpacing: '-0.025em'},
  dot: {width: 14, height: 14, flexShrink: 0},

  callBand: {backgroundColor: 'var(--color-background-card)'},
  call: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 4fr) minmax(0, 4fr)', [NARROW]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 48, [PHONE]: 36}, alignItems: 'start'},
  callWords: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  chosen: {marginBlock: '26px 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8},
  chosenRow: {display: 'flex', alignItems: 'center', gap: 12, fontSize: 16},
  chip: {width: 28, height: 28, flexShrink: 0},
  month: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 2, textAlign: 'center'},
  monthName: {margin: '0 0 12px', fontFamily: GROTESK, fontWeight: 600, fontSize: 21, letterSpacing: '-0.025em'},
  week: {fontSize: 14, color: 'var(--color-text-secondary)', paddingBlock: 6},
  date: {height: 46, textAlign: 'center', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', cursor: 'default', opacity: 0.55, display: 'grid', placeItems: 'center'},
  dateOpen: {cursor: 'pointer', opacity: 1, fontWeight: 600, color: 'var(--color-text-primary)', backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-accent-muted)'}},
  dateOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  form: {display: 'flex', flexDirection: 'column', gap: 18},
  times: {display: 'flex', flexWrap: 'wrap', gap: 8},
  time: {minHeight: 46, paddingInline: 16, backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-accent-muted)'}, fontSize: 16, fontWeight: 600},
  timeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  bad: {margin: 0, color: 'var(--color-text-error)', fontSize: 15},

  footer: {paddingBlock: 40},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12},
});

// ============= PLAN AND DETAILS =============

function HousePlan({roomId, onPick}: {roomId: RoomId; onPick: (id: RoomId) => void}) {
  return (
    <svg viewBox="0 0 360 260" role="group" aria-label="Plan of the house. Choose a room." {...stylex.props(s.plan)}>
      {ROOMS.map(room => {
        const isOn = room.id === roomId;
        const pick = () => onPick(room.id);
        return (
          <g
            key={room.id}
            role="button"
            tabIndex={0}
            aria-pressed={isOn}
            aria-label={room.name}
            onClick={pick}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pick();
              }
            }}
            {...stylex.props(s.planRoom, isOn && s.planOn)}>
            <path d={room.path} />
          </g>
        );
      })}
      <g fill="none" stroke="var(--hr-line)" strokeWidth="1.4" opacity="0.42" pointerEvents="none">
        <path d="M18 40 h16 v70 h-16Z M70 104 h84 v22 h-84Z M92 60 h40 v18 h-40Z M330 20 h14 v110 h-14Z M236 52 h64 v26 h-64Z M206 20 h110 M60 170 h72 v66 h-72Z M66 176 h26 v14 h-26Z M100 176 h26 v14 h-26Z M250 224 h64 v18 h-64Z M222 150 h18 v34 h-18Z" />
        <circle cx="231" cy="167" r="5" />
      </g>
      <g fill="none" stroke="var(--hr-line)" pointerEvents="none">
        <path d="M10 10 H350 V250 H10Z" strokeWidth="6" />
        <path d="M196 10 V84 M196 112 V138 M10 138 H60 M88 138 H350 M214 138 V176 M214 204 V250" strokeWidth="5" />
        <path d="M196 112 A28 28 0 0 0 168 84 H196 M60 138 A28 28 0 0 1 88 166 V138 M214 204 A28 28 0 0 1 186 176 H214" strokeWidth="1.4" />
      </g>
      <g stroke="var(--color-background-body)" strokeWidth="3" pointerEvents="none">
        <path d="M10 34 V116 M244 10 H304 M10 176 V226 M350 176 V224" />
      </g>
      <g fontSize="13" fontWeight="600" textAnchor="middle" pointerEvents="none">
        {ROOMS.map(room => (
          <text key={room.id} x={room.x} y={room.y + (room.id === 'kitchen' ? 34 : room.id === 'living' ? -34 : 12)} fill={room.id === roomId ? 'var(--color-on-accent)' : 'var(--color-text-primary)'}>
            {room.name}
          </text>
        ))}
      </g>
    </svg>
  );
}

function Dim({x1, x2, y, label}: {x1: number; x2: number; y: number; label: string}) {
  return (
    <g>
      <path d={\`M\${x1} \${y} H\${x2} M\${x1} \${y - 9} V\${y + 9} M\${x2} \${y - 9} V\${y + 9}\`} stroke="var(--hr-line)" strokeWidth="1.5" />
      <text x={(x1 + x2) / 2} y={y - 10} textAnchor="middle" fontSize="16" fill="var(--hr-line)">
        {label}
      </text>
    </g>
  );
}

function SeatDetail() {
  return (
    <svg viewBox="0 0 520 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Section through the window seat, 24 inches deep and 18 inches high" {...stylex.props(s.detail)}>
      <path d="M96 30 H122 V320 H96Z" fill="var(--hr-line)" opacity="0.8" />
      <path d="M102 60 H116 V190 H102Z" fill="var(--hr-paper)" />
      <path d="M122 206 H392 V222 H122Z M376 222 H392 V320 H376Z" fill={TIMBER} />
      <path d="M126 176 Q126 168 136 168 H378 Q390 168 390 180 V206 H126Z" fill={CLOTH} />
      <path d="M128 90 Q160 84 172 108 L166 168 H128Z" fill={CLOTH} opacity="0.7" />
      <path d="M150 246 H300 V304 H150Z" fill="none" stroke="var(--hr-line)" strokeWidth="2" />
      <path d="M172 246 V304 M196 246 V304 M220 246 V304 M244 246 V304 M270 246 V304" stroke="var(--hr-line)" strokeWidth="2" />
      <path d="M320 292 q24 -14 0 -28 q24 -14 0 -28" stroke="var(--color-accent)" strokeWidth="2.4" fill="none" />
      <path d="M40 320 H480" stroke="var(--hr-line)" strokeWidth="3" />
      <path d="M210 150 Q220 118 244 126 M200 156 Q250 134 296 154 L362 146 M296 156 L340 120 L386 166" stroke="var(--hr-line)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.24" />
      <circle cx="204" cy="118" r="18" fill="var(--hr-line)" opacity="0.24" />
      <Dim x1={122} x2={392} y={354} label="24 in" />
      <path d="M432 168 V320 M423 168 H441 M423 320 H441" stroke="var(--hr-line)" strokeWidth="1.5" />
      <text x="446" y="250" fontSize="16" fill="var(--hr-line)">
        18 in
      </text>
    </svg>
  );
}

function RailDetail() {
  return (
    <svg viewBox="0 0 420 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Stair rail turning a corner in one piece of timber" {...stylex.props(s.detail)}>
      <path d="M40 340 V290 H110 V240 H180 V190 H250 V140 H320 V90 H390" fill="none" stroke="var(--hr-line)" strokeWidth="3" />
      <path d="M40 340 V290 H110 V240 H180 V190 H250 V140 H320 V90 H390 V340Z" fill={STONE} opacity="0.5" />
      {[75, 145, 215, 285, 355].map((x, i) => (
        <path key={x} d={\`M\${x} \${290 - i * 50} V\${170 - i * 30}\`} stroke="var(--hr-line)" strokeWidth="3" />
      ))}
      <path d="M46 204 Q34 180 62 172 L346 44 Q374 34 382 60" fill="none" stroke={TIMBER} strokeWidth="22" strokeLinecap="round" />
      <path d="M46 204 Q34 180 62 172 L346 44 Q374 34 382 60" fill="none" stroke={SHADE} strokeOpacity="0.2" strokeWidth="3" />
      <circle cx="96" cy="84" r="46" fill="var(--color-background-card)" stroke="var(--hr-line)" strokeWidth="1.6" />
      <path d="M128 118 L176 126" stroke="var(--hr-line)" strokeWidth="1.6" />
      <path d="M72 84 Q72 60 96 60 Q120 60 120 84 Q120 102 108 104 H84 Q72 102 72 84Z" fill={TIMBER} stroke="var(--hr-line)" strokeWidth="2" />
    </svg>
  );
}

function PullDetail() {
  return (
    <svg viewBox="0 0 320 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Two drawers with a finger pull cut into the top edge, five eighths of an inch deep" {...stylex.props(s.detail)}>
      <path d="M50 56 H270 V170 H50Z M50 182 H270 V296 H50Z" fill={TIMBER} />
      <path d="M50 56 H270 V170 H50Z M50 182 H270 V296 H50Z" fill="url(#hr-wood)" />
      <path d="M116 56 H204 Q200 84 160 84 Q120 84 116 56Z M116 182 H204 Q200 210 160 210 Q120 210 116 182Z" fill={SHADE} opacity="0.6" />
      <path d="M50 56 H270 V170 H50Z M50 182 H270 V296 H50Z" fill="none" stroke="var(--hr-line)" strokeWidth="2.4" />
      <Dim x1={116} x2={204} y={42} label="3 1/2 in" />
      <Dim x1={50} x2={270} y={338} label="22 in" />
    </svg>
  );
}

// ============= PAGE =============

export default function SmbInteriorDesignStudio() {
  const [roomId, setRoomId] = useState<RoomId>('living');
  const [changes, setChanges] = useState<Changes>({});
  const [size, setSize] = useState<Size>('floor');
  const [day, setDay] = useState<number>(13);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isTried, setTried] = useState(false);
  const [isBooked, setBooked] = useState(false);
  const roomRef = useRef<HTMLElement>(null);
  const howRef = useRef<HTMLElement>(null);
  const callRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const room = ROOMS.find(r => r.id === roomId) ?? ROOMS[0];
  const scheme: Scheme = {...PHOTOS[roomId].built, ...changes};
  const job = JOBS[size];
  const weeks = job.weeks[0] + job.weeks[1] + job.weeks[2] + job.weeks[3];
  const paint = {
    '--hr-cloth': sampleOf('cloth', scheme.cloth).color,
    '--hr-timber': sampleOf('timber', scheme.timber).color,
    '--hr-stone': sampleOf('stone', scheme.stone).color,
  } as CSSProperties;
  const hasMail = email.includes('@');
  const book = () => {
    setTried(true);
    if (time && name.trim() && hasMail) setBooked(true);
  };

  return (
    <div style={{...theme, ...paint}} {...stylex.props(s.root)}>
      <Textures />
      <header {...stylex.props(s.wrap, s.header)}>
        <span {...stylex.props(s.brand)}>Halden Rowe</span>
        <Button variant="ghost" xstyle={s.hideOnPhone} label="The house" onClick={() => go(roomRef)} />
        <Button variant="ghost" xstyle={s.hideOnPhone} label="How it works" onClick={() => go(howRef)} />
        <Button variant="primary" xstyle={s.btn} label="Talk to us" onClick={() => go(callRef)} />
      </header>

      <main>
        <section ref={roomRef} {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.top)}>
            <h1 {...stylex.props(s.h1)}>We design houses from the inside</h1>
            <p {...stylex.props(s.lede)}>This is one we finished on Alder Street. Walk through it, then swap the samples until it looks like yours.</p>
          </div>
          <div {...stylex.props(s.stage)}>
            <figure {...stylex.props(s.figure)}>
              <RoomPhoto roomId={roomId} scheme={scheme} />
              <figcaption aria-live="polite" {...stylex.props(s.roomWords)}>
                <div>
                  <h2 {...stylex.props(s.roomName)}>{room.name}</h2>
                  <p {...stylex.props(s.quiet)}>{room.size}</p>
                </div>
                <p {...stylex.props(s.quiet)}>{room.text}</p>
              </figcaption>
            </figure>
            <div {...stylex.props(s.side)}>
              <HousePlan roomId={roomId} onPick={setRoomId} />
              <div {...stylex.props(s.tray)}>
                {TRAY.map(group => (
                  <div key={group.id} role="group" aria-label={group.name} {...stylex.props(s.trayRow)}>
                    <span {...stylex.props(s.trayName)}>
                      {group.name}
                      <span {...stylex.props(s.traySample)}>{sampleOf(group.id, scheme[group.id]).name}</span>
                    </span>
                    <span {...stylex.props(s.samples)}>
                      {group.samples.map(sample => {
                        const isOn = scheme[group.id] === sample.id;
                        const pattern = group.id === 'wall' ? undefined : group.id === 'cloth' ? 'url(#hr-weave)' : group.id === 'timber' ? 'url(#hr-wood)' : 'url(#hr-veins)';
                        return (
                          <button key={sample.id} type="button" aria-pressed={isOn} aria-label={sample.name} title={sample.name} onClick={() => setChanges({...changes, [group.id]: sample.id})} {...stylex.props(s.tap, s.sample, isOn && s.sampleOn)}>
                            <svg width="48" height="48" aria-hidden="true" style={{display: 'block'}}>
                              <rect width="48" height="48" fill={sample.color} />
                              {pattern && <rect width="48" height="48" fill={pattern} />}
                              {group.id === 'wall' && <path d="M0 38 H48 V48 H0Z" fill="#FFFFFF" opacity="0.4" />}
                            </svg>
                          </button>
                        );
                      })}
                    </span>
                  </div>
                ))}
                <div {...stylex.props(s.looks)}>
                  {SCHEMES.map(x => {
                    const isOn = isSame(x.scheme, changes);
                    return (
                      <button key={x.name} type="button" aria-pressed={isOn} onClick={() => setChanges(x.scheme)} {...stylex.props(s.tap, s.look, isOn && s.lookOn)}>
                        {x.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>Three things nobody notices, on purpose</h2>
          <div {...stylex.props(s.details)}>
            <article>
              <SeatDetail />
              <h3 {...stylex.props(s.roomName)}>The seat</h3>
              <p {...stylex.props(s.quiet)}>Heat comes up through a gap behind the cushion. In January the cat knows this.</p>
            </article>
            <article>
              <RailDetail />
              <h3 {...stylex.props(s.roomName)}>The rail</h3>
              <p {...stylex.props(s.quiet)}>One piece from the hall to the landing, so your hand never crosses a joint.</p>
            </article>
            <article>
              <PullDetail />
              <h3 {...stylex.props(s.roomName)}>The drawer</h3>
              <p {...stylex.props(s.quiet)}>No handles to catch a pocket on. You pull the wood itself.</p>
            </article>
          </div>
        </section>

        <section ref={howRef} {...stylex.props(s.wrap)}>
          <div {...stylex.props(s.phaseHead)}>
            <h2 {...stylex.props(s.h2)}>How long, and how much</h2>
            <SegmentedControl label="Size of the job" value={size} onChange={value => setSize(value as Size)}>
              <SegmentedControlItem value="room" label="One room" />
              <SegmentedControlItem value="floor" label="One floor" />
              <SegmentedControlItem value="house" label="A house" />
            </SegmentedControl>
          </div>
          <div aria-live="polite" {...stylex.props(s.fee)}>
            <span {...stylex.props(s.feeBig)}>{job.fee}</span>
            <span>
              and about {weeks} weeks. {job.note}
            </span>
          </div>
          <div aria-hidden="true" {...stylex.props(s.bar)}>
            {PHASES.map((phase, i) => (
              <div key={phase.name} style={{flexGrow: job.weeks[i], flexBasis: 0, backgroundColor: phase.paint, color: i === 0 || i === 2 ? '#1F2218' : 'var(--hr-onbar)'}} {...stylex.props(s.seg)}>
                {job.weeks[i]}
              </div>
            ))}
          </div>
          <div {...stylex.props(s.phases)}>
            {PHASES.map((phase, i) => (
              <article key={phase.name}>
                <h3 {...stylex.props(s.phaseName)}>
                  <span style={{backgroundColor: phase.paint}} {...stylex.props(s.dot)} />
                  {phase.name}, {job.weeks[i]} {job.weeks[i] === 1 ? 'week' : 'weeks'}
                </h3>
                <p {...stylex.props(s.quiet)}>{phase.text}</p>
              </article>
            ))}
          </div>
        </section>

        <div {...stylex.props(s.section)} style={{paddingBottom: 0}}>
          <section ref={callRef} {...stylex.props(s.callBand)}>
            <div {...stylex.props(s.wrap, s.section, s.call)}>
              <div {...stylex.props(s.callWords)}>
                <h2 {...stylex.props(s.h2)}>Thirty minutes, no charge</h2>
                <p {...stylex.props(s.quiet)} style={{marginTop: 16, maxWidth: 420}}>
                  Bring one photo of the room that bothers you most. We will have your samples on the table.
                </p>
                <ul {...stylex.props(s.chosen)}>
                  {TRAY.map(group => {
                    const sample = sampleOf(group.id, scheme[group.id]);
                    return (
                      <li key={group.id} {...stylex.props(s.chosenRow)}>
                        <span style={{backgroundColor: sample.color}} {...stylex.props(s.chip)} />
                        {sample.name}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div>
                <h3 {...stylex.props(s.monthName)}>January 2027</h3>
                <div {...stylex.props(s.month)}>
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={\`\${d}\${i}\`} aria-hidden="true" {...stylex.props(s.week)}>
                      {d}
                    </span>
                  ))}
                  {[0, 1, 2, 3, 4].map(i => (
                    <span key={i} />
                  ))}
                  {Array.from({length: 31}, (_, i) => {
                    const date = i + 1;
                    const isOpen = date in OPEN_CALLS;
                    const isOn = date === day;
                    return isOpen ? (
                      <button
                        key={date}
                        type="button"
                        aria-pressed={isOn}
                        aria-label={\`\${dayName(date)}, January \${date}\`}
                        onClick={() => {
                          setDay(date);
                          setTime(null);
                          setBooked(false);
                        }}
                        {...stylex.props(s.tap, s.date, s.dateOpen, isOn && s.dateOn)}>
                        {date}
                      </button>
                    ) : (
                      <span key={date} {...stylex.props(s.date)}>
                        {date}
                      </span>
                    );
                  })}
                </div>
              </div>
              {isBooked && time ? (
                <div role="status" {...stylex.props(s.form)}>
                  <h3 {...stylex.props(s.monthName)} style={{marginBottom: 0}}>
                    {dayName(day)}, January {day}, {time}
                  </h3>
                  <p {...stylex.props(s.quiet)}>
                    Marit will call you, {name.trim().split(' ')[0]}. The link and a short list of questions are on their way to {email.trim()}.
                  </p>
                  <Button variant="secondary" xstyle={s.btn} label="Pick another time" onClick={() => setBooked(false)} style={{alignSelf: 'start'}} />
                </div>
              ) : (
                <div {...stylex.props(s.form)}>
                  <h3 {...stylex.props(s.monthName)} style={{marginBottom: 0}}>
                    {dayName(day)}, January {day}
                  </h3>
                  <div role="group" aria-label="Time" {...stylex.props(s.times)}>
                    {(OPEN_CALLS[day] ?? []).map(t => {
                      const isOn = t === time;
                      return (
                        <button key={t} type="button" aria-pressed={isOn} onClick={() => setTime(t)} {...stylex.props(s.tap, s.time, isOn && s.timeOn)}>
                          {t}
                        </button>
                      );
                    })}
                  </div>
                  {isTried && !time && <p {...stylex.props(s.bad)}>Pick a time first.</p>}
                  <TextInput label="Your name" size="lg" value={name} onChange={setName} autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'Who should we ask for?'} : undefined} />
                  <TextInput label="Email" type="email" size="lg" value={email} onChange={setEmail} autoComplete="email" status={isTried && !hasMail ? {type: 'error', message: 'We send the link here'} : undefined} />
                  <Button variant="primary" size="lg" width="100%" label={time ? \`Book \${time}\` : 'Book the call'} onClick={book} />
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.quiet)}>Halden Rowe Architecture, 211 Water Street, Portland, Maine</p>
          <p {...stylex.props(s.quiet)}>(207) 555-0133, studio@haldenrowe.example</p>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};