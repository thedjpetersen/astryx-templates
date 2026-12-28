var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dental, Chiro & Private Practice Clinic — the site for Juniper Dental, three
 * dentists on a corner.
 *
 * Frame: sticky header | corner clinic scene | insurance lookup over the price
 * shelf | mouth map beside the booking form | dentists | footer. The page
 * scrolls as one document.
 *
 * Money is answered first: finding a plan rewrites every price on the shelf to
 * what that patient would pay. The mouth map and the price shelf both write
 * into the booking form, so nobody types the same thing twice.
 *
 * Responsive contract:
 * - >=1024px: map and form side by side, prices three across.
 * - 768-1023px: prices two across, map above form.
 * - <768px: one column, plans become full-width rows.
 *
 * Fixture policy: fixed plans, prices, and open times in January 2027. No
 * clocks, randomness, or network images. At night the clinic turns its lights on.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Level = 'basic' | 'middle' | 'major' | 'none';

interface Plan {
  id: string;
  name: string;
  isIn: boolean;
  /** Share the plan pays for each level of work, in percent. */
  pays: Record<Level, number>;
  note: string;
}
const PLANS: Plan[] = [
  {id: 'harbor', name: 'Harbor Dental PPO', isIn: true, pays: {basic: 100, middle: 80, major: 50, none: 0}, note: 'We send the claim for you. Most people pay nothing for a cleaning.'},
  {id: 'cascadia', name: 'Cascadia Health', isIn: true, pays: {basic: 100, middle: 70, major: 50, none: 0}, note: 'Two cleanings a year, any time you like.'},
  {id: 'bluepine', name: 'Bluepine', isIn: true, pays: {basic: 100, middle: 80, major: 60, none: 25}, note: 'One of the few plans that helps with aligners.'},
  {id: 'union', name: 'Union 41 Trades Trust', isIn: true, pays: {basic: 100, middle: 100, major: 75, none: 0}, note: 'Bring your union card to the first visit.'},
  {id: 'state', name: 'State Kids Dental', isIn: true, pays: {basic: 100, middle: 100, major: 100, none: 0}, note: 'Covers everyone under 19. We keep Thursday afternoons open for it.'},
  {id: 'northline', name: 'Northline PPO', isIn: false, pays: {basic: 70, middle: 50, major: 30, none: 0}, note: 'We are outside their network, so they pay you back directly. We fill in the form.'},
  {id: 'meridian', name: 'Meridian HMO', isIn: false, pays: {basic: 0, middle: 0, major: 0, none: 0}, note: 'They only pay their own clinics. Our yearly plan is $310 and covers two cleanings.'},
];

interface Treatment {
  id: string;
  name: string;
  price: number;
  mins: string;
  level: Level;
  text: string;
  back: string;
}
const TREATMENTS: Treatment[] = [
  {id: 'clean', name: 'Cleaning and checkup', price: 145, mins: '50 minutes', level: 'basic', text: 'We scale, polish, and look at every tooth. X-rays once a year, only if you need them.', back: '#BFE0EA'},
  {id: 'fill', name: 'Filling', price: 220, mins: '40 minutes', level: 'middle', text: 'Matched to the tooth beside it, so nobody finds it but us.', back: '#F7C6B4'},
  {id: 'crown', name: 'Crown in a day', price: 1180, mins: 'One morning', level: 'major', text: 'We scan, mill, and fit it before lunch. No temporary, no second numbing.', back: '#FFD978'},
  {id: 'align', name: 'Clear aligners', price: 3900, mins: 'Six to ten months', level: 'none', text: 'A tray every ten days. Pay monthly, with no interest.', back: '#CFD8F7'},
  {id: 'night', name: 'Night guard', price: 340, mins: 'Two short visits', level: 'middle', text: 'For people who wake up with a sore jaw. It also saves your partner from the noise.', back: '#B9B4E2'},
  {id: 'kids', name: 'First visit for kids', price: 60, mins: '20 minutes', level: 'basic', text: 'They ride the chair, count the teeth, and leave with a brush. That is the whole visit.', back: '#C8E3B8'},
];

interface Dentist {
  id: string;
  name: string;
  role: string;
  bio: string;
  back: string;
  skin: string;
  hair: string;
  coat: string;
}
const DENTISTS: Dentist[] = [
  {id: 'park', name: 'Dr. Hana Park', role: 'Crowns and fillings', bio: 'Hana opened the clinic in 2014. She hums while she works, and she will stop if you raise a hand.', back: '#FFD978', skin: '#F0CBA8', hair: '#221A1C', coat: '#2746B8'},
  {id: 'osei', name: 'Dr. Kwame Osei', role: 'Kids and nervous adults', bio: 'Kwame keeps a jar of retired teeth, all donated. He explains each step first, then asks if he can start.', back: '#BFE0EA', skin: '#6E432C', hair: '#17110F', coat: '#F4F6FA'},
  {id: 'ruiz', name: 'Dr. Lena Ruiz', role: 'Aligners and jaw pain', bio: 'Lena wore braces twice and has opinions about both times. She answers aligner questions by text.', back: '#F7C6B4', skin: '#D8A07A', hair: '#6B3A22', coat: '#2F7F78'},
];
const dentistName = (id: string) => DENTISTS.find(x => x.id === id)?.name ?? 'Any dentist';

interface Slot {
  id: string;
  day: string;
  time: string;
  who: string;
}
const OPEN_DAYS = [
  {id: 'tue12', short: 'Tue', date: '12', long: 'Tuesday, January 12'},
  {id: 'wed13', short: 'Wed', date: '13', long: 'Wednesday, January 13'},
  {id: 'thu14', short: 'Thu', date: '14', long: 'Thursday, January 14'},
  {id: 'fri15', short: 'Fri', date: '15', long: 'Friday, January 15'},
  {id: 'tue19', short: 'Tue', date: '19', long: 'Tuesday, January 19'},
];
const RAW_SLOTS: Record<string, [string, string][]> = {
  tue12: [['8:20 am', 'park'], ['11:40 am', 'osei'], ['3:10 pm', 'ruiz']],
  wed13: [['9:00 am', 'ruiz'], ['10:30 am', 'park'], ['1:15 pm', 'osei'], ['4:00 pm', 'park']],
  thu14: [['8:20 am', 'osei'], ['2:30 pm', 'osei'], ['3:30 pm', 'osei'], ['4:30 pm', 'ruiz']],
  fri15: [['8:00 am', 'park'], ['12:00 pm', 'ruiz']],
  tue19: [['8:20 am', 'park'], ['9:10 am', 'osei'], ['11:00 am', 'ruiz'], ['1:40 pm', 'park'], ['5:00 pm', 'osei']],
};
const SLOTS: Slot[] = Object.entries(RAW_SLOTS).flatMap(([day, list]) => list.map(([time, who]) => ({id: \`\${day}-\${time}\`, day, time, who})));

const REASONS = [
  {id: 'checkup', label: 'Checkup'},
  {id: 'hurts', label: 'It hurts'},
  {id: 'looks', label: 'The look'},
];

type RegionId = 'ur' | 'uf' | 'ul' | 'lr' | 'lf' | 'll';
const REGIONS: {id: RegionId; name: string; arch: 'upper' | 'lower'; from: number; to: number}[] = [
  {id: 'ur', name: 'Upper right', arch: 'upper', from: 0, to: 4},
  {id: 'uf', name: 'Upper front', arch: 'upper', from: 4, to: 10},
  {id: 'ul', name: 'Upper left', arch: 'upper', from: 10, to: 14},
  {id: 'lr', name: 'Lower right', arch: 'lower', from: 0, to: 4},
  {id: 'lf', name: 'Lower front', arch: 'lower', from: 4, to: 10},
  {id: 'll', name: 'Lower left', arch: 'lower', from: 10, to: 14},
];

function findPlan(id: string | null) {
  return PLANS.find(p => p.id === id);
}
const dollars = (n: number) => \`$\${n.toLocaleString('en-US')}\`;
const planPrice = (item: Treatment, plan: Plan | undefined) => Math.round((item.price * (100 - (plan?.pays[item.level] ?? 0))) / 100);

// ============= THEME =============

const theme = {
  '--color-accent': 'light-dark(#2746B8, #FFD978)',
  '--color-text-accent': 'light-dark(#2746B8, #FFDF90)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1B3A)',
  '--color-accent-muted': 'light-dark(rgba(39, 70, 184, 0.1), rgba(255, 217, 120, 0.16))',
  '--color-neutral': 'light-dark(rgba(24, 28, 74, 0.07), rgba(232, 236, 255, 0.11))',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1129)',
  '--color-background-surface': 'light-dark(#FFFFFF, #343A70)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1D3D)',
  '--color-text-primary': 'light-dark(#181C4A, #F1F2FF)',
  '--color-text-secondary': 'light-dark(#535880, #B3B8DA)',
  '--color-border': 'light-dark(rgba(24, 28, 74, 0.16), rgba(232, 236, 255, 0.18))',
  '--color-track': 'light-dark(rgba(24, 28, 74, 0.2), rgba(232, 236, 255, 0.24))',
  '--size-element-md': '46px',
  '--size-element-lg': '52px',
  '--radius-element': '14px',
  '--text-body-size': '16px',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--jd-sun': 'light-dark(#FFD978, #1B1F4C)',
  '--jd-disc': 'light-dark(#FFE8A8, #2A2F68)',
  '--jd-moon': 'light-dark(#FFF3CC, #F3EBCB)',
  '--jd-wash': 'light-dark(#EEF3FC, #161938)',
  '--jd-brick': 'light-dark(#F4F1EA, #353A72)',
  '--jd-brick2': 'light-dark(#DDD8CC, #282C5E)',
  '--jd-trim': 'light-dark(#2746B8, #111433)',
  '--jd-room': 'light-dark(#BFE0EA, #FFE2A0)',
  '--jd-room2': 'light-dark(#A5CFDD, #F2C46C)',
  '--jd-walk': 'light-dark(#E9B65B, #13163A)',
  '--jd-tree': 'light-dark(#2F7F78, #1C4A5A)',
  '--jd-tree2': 'light-dark(#246660, #153A4B)',
  '--jd-tooth': 'light-dark(#FFFFFF, #F4F3EC)',
  '--jd-gum': 'light-dark(#F0A493, #A9574F)',
  '--jd-hurt': 'light-dark(#D13F2C, #E8503A)',
  '--jd-good': 'light-dark(#DDF1DF, #1D3B34)',
  '--jd-warn': 'light-dark(#FFEBC4, #3E3320)',
} as CSSProperties;

const ROUND = '"SF Pro Rounded", Nunito, "Arial Rounded MT Bold", ui-rounded, Quicksand, var(--font-family-body)';
const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1023px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1240, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  header: {position: 'sticky', top: 0, zIndex: 5, backgroundColor: 'var(--jd-sun)'},
  headerIn: {display: 'flex', alignItems: 'center', gap: 6, height: 76},
  brand: {display: 'flex', alignItems: 'center', gap: 12, marginInlineEnd: 'auto', fontFamily: ROUND, fontWeight: 800, fontSize: 23, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  nav: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  btn: {paddingInline: 22},

  hero: {position: 'relative', backgroundColor: 'var(--jd-sun)', overflow: 'hidden'},
  heroGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [NARROW]: 'minmax(0, 1fr)'}, alignItems: 'end', gap: {default: 24, [NARROW]: 12}, minHeight: {default: 'min(calc(100dvh - 76px), 760px)', [NARROW]: 0}},
  heroWords: {alignSelf: 'center', paddingBlock: {default: '20px 90px', [NARROW]: '40px 0'}, position: 'relative', zIndex: 1},
  h1: {margin: 0, fontFamily: ROUND, fontWeight: 800, fontSize: {default: 66, [PHONE]: 44}, lineHeight: {default: '68px', [PHONE]: '47px'}, letterSpacing: '-0.03em', textWrap: 'balance'},
  lede: {marginBlock: '20px 28px', fontSize: 20, lineHeight: '30px', maxWidth: 420, color: 'var(--color-text-primary)'},
  heroActs: {display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center'},
  heroNext: {marginBlock: '18px 0', fontSize: 16, color: 'var(--color-text-primary)'},
  ground: {position: 'absolute', insetInline: 0, bottom: 0, height: {default: 62, [PHONE]: 30}, backgroundColor: 'var(--jd-walk)'},
  scene: {display: 'block', overflow: 'visible', position: 'relative', width: {default: '112%', [NARROW]: '100%'}, height: 'auto', marginInlineEnd: {default: -100, [NARROW]: 0}},

  section: {paddingBlock: {default: 100, [PHONE]: 64}},
  wash: {backgroundColor: 'var(--jd-wash)'},
  h2: {margin: 0, fontFamily: ROUND, fontWeight: 800, fontSize: {default: 46, [PHONE]: 34}, lineHeight: {default: '50px', [PHONE]: '38px'}, letterSpacing: '-0.025em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: ROUND, fontWeight: 700, fontSize: 22, lineHeight: '28px', letterSpacing: '-0.01em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},

  look: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 64, [NARROW]: 28}, alignItems: 'start', marginBlockEnd: 56},
  lookText: {marginBlock: '14px 0', maxWidth: 420},
  plans: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 14},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},
  plan: {minHeight: 46, paddingInline: 18, borderRadius: 23, backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-accent-muted)'}, fontSize: 16, fontWeight: 600},
  planOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  verdict: {marginBlockStart: 18, borderRadius: 20, padding: 22, display: 'flex', gap: 16, alignItems: 'start'},
  verdictIn: {backgroundColor: 'var(--jd-good)'},
  verdictOut: {backgroundColor: 'var(--jd-warn)'},
  verdictIdle: {backgroundColor: 'var(--jd-wash)'},

  shelf: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 48},
  item: {display: 'flex', flexDirection: 'column', gap: 6},
  art: {display: 'block', width: '100%', aspectRatio: '4 / 2.7', borderRadius: 24, marginBlockEnd: 12},
  itemTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12},
  cost: {fontFamily: ROUND, fontWeight: 800, fontSize: 24, lineHeight: '28px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  was: {marginInlineEnd: 8, fontWeight: 600, fontSize: 17, color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  itemAct: {alignSelf: 'start', minHeight: 44, fontWeight: 700, color: 'var(--color-text-accent)', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 4},

  book: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 6fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 72, [NARROW]: 40}, alignItems: 'start'},
  mouth: {display: 'block', width: '100%', maxWidth: 460, height: 'auto', marginBlockStart: 24},
  tooth: {cursor: 'pointer', outlineStyle: 'none', stroke: {default: 'transparent', ':focus-visible': 'var(--color-accent)'}, strokeWidth: 3},
  form: {backgroundColor: 'var(--color-background-card)', borderRadius: 28, padding: {default: 36, [PHONE]: 22}, display: 'flex', flexDirection: 'column', gap: 26},
  label: {display: 'block', marginBlockEnd: 10, fontWeight: 600, fontSize: 16},
  dayRow: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8},
  day: {height: 68, borderRadius: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: {default: 'var(--jd-wash)', ':hover': 'var(--color-accent-muted)'}, fontSize: 15, lineHeight: '20px'},
  dayNum: {fontFamily: ROUND, fontWeight: 800, fontSize: 22, lineHeight: '26px'},
  on: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  slots: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 8, marginBlockStart: 12},
  slot: {minHeight: 62, borderRadius: 16, paddingInline: 14, backgroundColor: {default: 'var(--jd-wash)', ':hover': 'var(--color-accent-muted)'}, fontSize: 15, lineHeight: '20px'},
  slotTime: {display: 'block', fontWeight: 700, fontSize: 17, lineHeight: '22px'},
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 16},
  checks: {display: 'flex', flexDirection: 'column', gap: 12},
  done: {display: 'flex', flexDirection: 'column', gap: 18},
  facts: {margin: 0, display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', columnGap: 16, rowGap: 12},
  dt: {color: 'var(--color-text-secondary)'},
  dd: {margin: 0, fontWeight: 600},

  people: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 32, [PHONE]: 44}, marginBlockStart: 44},
  face: {display: 'block', width: '100%', height: 'auto', marginBlockEnd: 18},

  footer: {backgroundColor: '#181C4A', color: '#F1F2FF', paddingBlock: {default: 60, [PHONE]: 48}},
  footIn: {display: 'grid', gridTemplateColumns: {default: '2fr 1fr 1fr', [PHONE]: 'minmax(0, 1fr)'}, gap: 32},
  footBig: {margin: 0, color: '#FFFFFF', fontFamily: ROUND, fontWeight: 800, fontSize: 30, lineHeight: '36px', letterSpacing: '-0.02em', maxWidth: 420},
  footText: {margin: 0, color: '#C6CBEE', fontSize: 16, lineHeight: '27px'},
});

// ============= PICTURES =============

const TOOTH = 'M-30 -34 Q-16 -46 0 -36 Q16 -46 30 -34 Q42 -18 30 10 Q26 44 14 46 Q6 46 0 16 Q-6 46 -14 46 Q-26 44 -30 10 Q-42 -18 -30 -34Z';

function CornerClinic() {
  return (
    <svg viewBox="30 66 830 574" role="img" aria-label="Juniper Dental on its corner: a low pale building with a blue awning, a big window with a dental chair inside, and a tall juniper by the door" {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="jd-room-g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--jd-room)" />
          <stop offset="1" stopColor="var(--jd-room2)" />
        </linearGradient>
        <linearGradient id="jd-side" x1="0" x2="1">
          <stop offset="0" stopColor="var(--jd-brick)" />
          <stop offset="1" stopColor="var(--jd-brick2)" />
        </linearGradient>
        <radialGradient id="jd-spill">
          <stop offset="0" stopColor="#FFE2A0" stopOpacity="0.4" />
          <stop offset="1" stopColor="#FFE2A0" stopOpacity="0" />
        </radialGradient>
        <clipPath id="jd-glass">
          <rect x="232" y="262" width="326" height="210" rx="10" />
        </clipPath>
        <pattern id="jd-bricks" width="46" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 0.5 H46 M0 12.5 H46 M12 0 V12 M35 12 V24" stroke="var(--jd-brick2)" strokeWidth="1.4" fill="none" />
        </pattern>
      </defs>
      <circle cx="470" cy="300" r="300" fill="var(--jd-disc)" />
      <circle cx="672" cy="84" r="46" fill="var(--jd-moon)" />
      <path d="M96 176 q26 -30 56 -10 q34 -34 66 2 q34 -4 34 20 H84 q-6 -10 12 -12Z" fill="#FFFFFF" opacity="0.5" />

      <rect x="170" y="196" width="560" height="382" fill="url(#jd-side)" />
      <rect x="170" y="196" width="560" height="382" fill="url(#jd-bricks)" opacity="0.7" />
      <rect x="152" y="176" width="596" height="26" rx="6" fill="var(--jd-trim)" />
      <rect x="170" y="548" width="560" height="30" fill="var(--jd-brick2)" />

      <rect x="222" y="252" width="346" height="230" rx="14" fill="var(--jd-trim)" />
      <g clipPath="url(#jd-glass)">
        <rect x="232" y="262" width="326" height="210" fill="url(#jd-room-g)" />
        <rect x="232" y="432" width="326" height="40" fill="#2746B8" opacity="0.18" />
        <path d="M412 262 V304 M412 304 L372 334" stroke="#535880" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M344 330 L382 318 L392 346 L352 356Z" fill="#F4F6FA" />
        <path d="M352 356 L392 346 L420 420 L318 420Z" fill="#FFFBE8" opacity="0.6" />
        <path d="M300 404 Q318 398 332 410 L368 420 H438 Q450 420 450 430 Q450 440 438 440 H346 Q330 440 320 426Z" fill="#D13F2C" />
        <path d="M284 366 Q300 356 310 376 L334 420 Q326 434 312 426Z" fill="#E8604A" />
        <rect x="374" y="438" width="16" height="26" fill="#535880" />
        <rect x="346" y="460" width="76" height="9" rx="4" fill="#535880" />
        <path d="M478 472 V400 Q478 372 502 372 Q528 372 528 400 V472Z" fill="#2F7F78" />
        <circle cx="503" cy="346" r="19" fill="#D8A07A" />
        <path d="M483 348 Q480 322 504 322 Q528 324 523 350 Q518 334 502 336 Q490 338 483 348Z" fill="#3A2018" />
        <path d="M492 350 H515 V360 Q503 368 492 360Z" fill="#F4F6FA" />
        <path d="M482 398 Q464 412 446 402" stroke="#D8A07A" strokeWidth="10" strokeLinecap="round" fill="none" />
        <path d="M252 262 V300 M252 300 h0" stroke="#535880" strokeWidth="3" />
        <path d="M234 318 Q236 292 252 292 Q268 292 270 318Z" fill="#FFD978" />
        <path d="M244 262 L300 262 L232 380 V290Z" fill="#FFFFFF" opacity="0.22" />
        <path d="M322 262 L352 262 L252 440 L238 440Z" fill="#FFFFFF" opacity="0.16" />
      </g>
      <path d="M395 262 V472" stroke="var(--jd-trim)" strokeWidth="5" opacity="0.55" />
      <g>
        <path d="M206 236 H584 L600 280 H190Z" fill="#F4F6FA" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <path key={i} d={\`M\${206 + i * 47.25} 236 h23.6 L\${190 + i * 51.25 + 25.6} 280 h-25.6Z\`} fill="#2746B8" />
        ))}
        {Array.from({length: 16}, (_, i) => (
          <circle key={i} cx={190 + 12.8 + i * 25.6} cy="280" r="12.8" fill={i % 2 ? '#F4F6FA' : '#2746B8'} />
        ))}
      </g>
      <g transform="translate(270 484)">
        <path d="M0 0 h32 l-4 -14 q-8 -26 -12 0 q-6 -24 -12 -2Z" fill="var(--jd-tree)" transform="translate(212 0)" />
        <path d="M8 0 Q2 -22 14 -28 L12 -40 L20 -32 H28 L36 -40 L34 -26 Q42 -14 40 0Z" fill="#E8843A" />
        <path d="M40 -4 Q62 0 58 -16" stroke="#E8843A" strokeWidth="7" fill="none" strokeLinecap="round" />
        <path d="M18 -24 h1 M29 -24 h1" stroke="#181C4A" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect x="214" y="482" width="362" height="12" rx="4" fill="var(--jd-trim)" />

      <rect x="614" y="290" width="88" height="288" rx="10" fill="var(--jd-trim)" />
      <rect x="626" y="304" width="64" height="150" rx="6" fill="url(#jd-room-g)" />
      <path d="M626 380 L668 304 H690 L626 420Z" fill="#FFFFFF" opacity="0.24" />
      <circle cx="684" cy="482" r="5" fill="#FFD978" />
      <g transform="translate(658 246)">
        <circle r="35" fill="#FFFFFF" />
        <circle r="35" fill="none" stroke="var(--jd-trim)" strokeWidth="6" />
        <path d={TOOTH} transform="scale(0.5) translate(0 -3)" fill="#2746B8" />
      </g>
      <ellipse cx="658" cy="590" rx="120" ry="18" fill="url(#jd-spill)" />

      <rect x="0" y="576" width="860" height="64" fill="var(--jd-walk)" />
      <g transform="translate(22 0)">
      <ellipse cx="768" cy="590" rx="74" ry="9" fill="#181C4A" opacity="0.18" />
      <rect x="760" y="520" width="16" height="70" fill="#8A5636" />
      <path d="M768 96 Q802 150 798 204 Q826 252 816 308 Q848 368 838 430 Q858 500 832 540 Q768 566 704 540 Q678 500 698 430 Q688 368 720 308 Q710 252 738 204 Q734 150 768 96Z" fill="var(--jd-tree)" />
      <path d="M768 96 Q802 150 798 204 Q826 252 816 308 Q848 368 838 430 Q858 500 832 540 Q802 554 768 555 Q800 480 784 400 Q800 320 776 250 Q786 170 768 96Z" fill="var(--jd-tree2)" />
      {[[742, 260], [756, 340], [726, 400], [764, 456], [730, 500], [800, 330], [812, 470], [780, 200]].map(([x, y]) => (
        <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="6" fill="#8FB3F0" />
      ))}
      </g>
      <g transform="translate(66 520)" fill="none" stroke="var(--jd-trim)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="0" cy="36" r="29" />
        <circle cx="92" cy="36" r="29" />
        <path d="M0 36 L26 -4 H72 L46 36Z M72 -4 L92 36 M20 -14 H36 M26 -4 L46 36 M66 -20 L72 -4 M66 -20 H80" stroke="#D13F2C" />
      </g>
    </svg>
  );
}

function TreatmentArt({id, back}: {id: string; back: string}) {
  const ink = '#181C4A';
  return (
    <svg viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.art)}>
      <rect width="400" height="270" fill={back} />
      <path d="M0 214 H400 V270 H0Z" fill={ink} opacity="0.08" />
      {id === 'clean' && (
        <g>
          <ellipse cx="200" cy="222" rx="130" ry="10" fill={ink} opacity="0.16" />
          <g transform="rotate(38 200 140)">
            <rect x="192" y="60" width="16" height="190" rx="8" fill="#2746B8" />
            <circle cx="200" cy="40" r="40" fill="#535880" />
            <circle cx="200" cy="40" r="32" fill="#EAF6FA" />
            <path d="M176 54 Q184 16 216 18 Q196 26 188 60Z" fill="#FFFFFF" />
          </g>
          <g transform="rotate(-34 180 150)">
            <rect x="170" y="70" width="18" height="180" rx="9" fill="#D13F2C" />
            <rect x="172" y="10" width="14" height="64" rx="6" fill="#D13F2C" />
            {[0, 1, 2, 3, 4].map(i => (
              <rect key={i} x="150" y={14 + i * 11} width="22" height="8" rx="3" fill="#FFFFFF" />
            ))}
          </g>
        </g>
      )}
      {id === 'fill' && (
        <g>
          <ellipse cx="200" cy="222" rx="140" ry="10" fill={ink} opacity="0.16" />
          {['#FFFDF6', '#FFF6E0', '#F9EBC9', '#F1DEB4', '#E6CE9E'].map((c, i) => (
            <g key={c} transform={\`rotate(\${(i - 2) * 19} 200 270)\`}>
              <rect x="186" y="90" width="28" height="112" rx="6" fill="#535880" />
              <path d="M176 92 Q174 40 200 36 Q226 40 224 92 Q212 106 200 104 Q188 106 176 92Z" fill={c} />
              <path d="M184 84 Q184 54 196 48" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" fill="none" />
            </g>
          ))}
        </g>
      )}
      {id === 'crown' && (
        <g>
          <ellipse cx="200" cy="224" rx="96" ry="12" fill={ink} opacity="0.16" />
          <path d="M148 226 Q140 168 158 148 H242 Q260 168 252 226 Q226 232 218 196 Q210 180 200 180 Q190 180 182 196 Q174 232 148 226Z" fill="#E9A89A" />
          <path d="M162 150 Q172 124 200 124 Q228 124 238 150Z" fill="#F4F1EA" />
          <path d="M126 108 Q112 50 148 38 Q176 26 200 42 Q224 26 252 38 Q288 50 274 108 Q200 130 126 108Z" fill="#FFFFFF" />
          <path d="M126 108 Q200 130 274 108 Q276 98 277 90 Q200 112 123 90 Q124 98 126 108Z" fill="#CFD8F7" />
          <path d="M146 88 Q138 60 158 50" stroke="#EEF3FC" strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M200 124 V136 M170 130 V140 M230 130 V140" stroke={ink} strokeWidth="3" strokeDasharray="4 5" />
        </g>
      )}
      {id === 'align' && (
        <g>
          <ellipse cx="200" cy="226" rx="124" ry="10" fill={ink} opacity="0.16" />
          <path d="M84 206 Q74 60 200 56 Q326 60 316 206 L262 206 Q266 116 200 114 Q134 116 138 206Z" fill="#FFFFFF" opacity="0.72" />
          <path d="M84 206 Q74 60 200 56 Q326 60 316 206 M138 206 Q134 116 200 114 Q266 116 262 206" fill="none" stroke="#2746B8" strokeWidth="4" />
          {[[92, 150, 134, 160], [112, 104, 148, 134], [150, 72, 170, 120], [200, 57, 200, 114], [250, 72, 230, 120], [288, 104, 252, 134], [308, 150, 266, 160]].map(([a, b, c, d]) => (
            <path key={\`\${a}-\${b}\`} d={\`M\${a} \${b} L\${c} \${d}\`} stroke="#2746B8" strokeWidth="2.6" opacity="0.6" />
          ))}
          <path d="M108 180 Q106 92 180 76" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" fill="none" />
        </g>
      )}
      {id === 'night' && (
        <g>
          <circle cx="304" cy="74" r="40" fill="#FFF3CC" />
          <circle cx="322" cy="62" r="36" fill={back} />
          {[[70, 52], [120, 90], [210, 44], [356, 140], [52, 130]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="4" fill="#FFF3CC" />
          ))}
          <ellipse cx="190" cy="226" rx="130" ry="10" fill={ink} opacity="0.2" />
          <path d="M66 160 Q60 220 110 222 H270 Q324 220 316 160 Q300 134 270 156 Q190 176 112 156 Q84 134 66 160Z" fill="#F4F6FA" />
          <path d="M66 160 Q90 184 112 156 M316 160 Q292 184 270 156" stroke="#CFD8F7" strokeWidth="5" fill="none" />
          <path d="M122 160 Q124 116 190 114 Q256 116 258 160 L228 164 Q226 142 190 142 Q154 142 152 164Z" fill="#2F7F78" />
          <path d="M136 152 Q142 126 184 124" stroke="#8FD0C4" strokeWidth="5" strokeLinecap="round" fill="none" />
        </g>
      )}
      {id === 'kids' && (
        <g>
          <ellipse cx="200" cy="228" rx="130" ry="9" fill={ink} opacity="0.16" />
          <path d="M108 226 V178 H180 V132 H292 V226 H270 V198 H130 V226Z" fill="#E8843A" />
          <path d="M104 168 H184 V184 H104Z M176 122 H298 V138 H176Z" fill="#F7A968" />
          <g transform="translate(238 78) scale(0.92)">
            <path d={TOOTH} fill="#FFFFFF" />
            <path d="M-12 -12 h1 M12 -12 h1" stroke={ink} strokeWidth="7" strokeLinecap="round" />
            <path d="M-10 4 Q0 14 11 4" stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />
          </g>
          <g transform="translate(142 138) rotate(12)">
            <rect x="-5" y="-60" width="10" height="90" rx="5" fill="#2746B8" />
            <rect x="-5" y="-86" width="10" height="28" rx="4" fill="#2746B8" />
            <rect x="5" y="-84" width="12" height="24" rx="3" fill="#FFFFFF" />
          </g>
        </g>
      )}
    </svg>
  );
}

function DentistPortrait({who}: {who: Dentist}) {
  const isOsei = who.id === 'osei';
  return (
    <svg viewBox="0 0 320 340" role="img" aria-label={\`Portrait of \${who.name}\`} {...stylex.props(s.face)}>
      <defs>
        <clipPath id={\`jd-c-\${who.id}\`}>
          <path d="M0 340 V160 A160 160 0 0 1 320 160 V340Z" />
        </clipPath>
      </defs>
      <g clipPath={\`url(#jd-c-\${who.id})\`}>
        <rect width="320" height="340" fill={who.back} />
        <circle cx="236" cy="96" r="84" fill="#FFFFFF" opacity="0.28" />
        {who.id === 'park' && <path d="M92 158 Q82 60 162 58 Q240 60 230 158 L234 262 H88Z" fill={who.hair} />}
        {who.id === 'ruiz' && <path d="M84 168 Q62 128 90 100 Q92 54 160 52 Q226 52 232 100 Q258 130 238 168 Q254 204 222 226 H98 Q66 204 84 168Z" fill={who.hair} />}
        <path d="M34 340 Q38 268 116 250 L160 262 L204 250 Q282 268 286 340Z" fill={who.coat} />
        <path d="M132 206 H188 V252 L160 284 L132 252Z" fill={who.skin} />
        <path d="M116 250 L132 240 L160 284 L144 310Z M204 250 L188 240 L160 284 L176 310Z" fill={isOsei ? '#DCE1EE' : '#FFFFFF'} opacity={isOsei ? 1 : 0.22} />
        <path d="M132 218 Q160 240 188 218 V230 Q160 252 132 232Z" fill="#3A1408" opacity="0.2" />
        <circle cx="106" cy="154" r="13" fill={who.skin} />
        <circle cx="214" cy="154" r="13" fill={who.skin} />
        <path d="M108 142 Q108 82 160 82 Q212 82 212 142 Q212 198 160 226 Q108 198 108 142Z" fill={who.skin} />
        {who.id === 'park' && <path d="M104 148 Q100 72 162 72 Q222 74 216 148 Q210 112 186 100 Q136 116 104 148Z" fill={who.hair} />}
        {isOsei && <path d="M104 132 Q98 66 160 64 Q222 66 216 132 Q208 106 192 100 H128 Q112 106 104 132Z" fill={who.hair} />}
        {who.id === 'ruiz' && <path d="M102 150 Q96 70 160 70 Q226 72 218 150 Q214 116 160 98 Q112 112 102 150Z" fill={who.hair} />}
        <path d="M126 134 q11 -8 22 -1 M172 133 q11 -7 22 1" stroke={who.hair} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <circle cx="138" cy="150" r="5" fill="#1B1210" />
        <circle cx="183" cy="150" r="5" fill="#1B1210" />
        <path d="M161 150 Q168 168 156 172" stroke="#3A1408" strokeOpacity="0.42" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d="M134 184 Q160 194 187 184 Q182 210 160 210 Q138 210 134 184Z" fill="#8C2F22" />
        <path d="M138 187 Q160 195 183 187 L181 194 Q160 202 140 194Z" fill="#FFFFFF" />
        {isOsei && <path d="M118 140 h34 v22 q-17 12 -34 0Z M168 140 h34 v22 q-17 12 -34 0Z M152 146 h16" fill="none" stroke="#181C4A" strokeWidth="3.6" />}
        {who.id === 'ruiz' && <path d="M98 176 v12 M222 176 v12" stroke="#FFD978" strokeWidth="6" strokeLinecap="round" />}
      </g>
    </svg>
  );
}

const TOOTH_WIDTH = [40, 40, 32, 30, 28, 26, 30, 30, 26, 28, 30, 32, 40, 40];

function toothAt(arch: 'upper' | 'lower', index: number) {
  const angle = ((184 + (172 / 13) * index) * Math.PI) / 180;
  const isUpper = arch === 'upper';
  const x = 210 + Math.cos(angle) * 158;
  const y = isUpper ? 206 + Math.sin(angle) * 168 : 268 - Math.sin(angle) * 168;
  const turn = ((184 + (172 / 13) * index) + 90) * (isUpper ? 1 : -1);
  return {x: Math.round(x), y: Math.round(y), turn: Math.round(turn), w: TOOTH_WIDTH[index]};
}

function MouthMap({picked, onToggle}: {picked: RegionId[]; onToggle: (id: RegionId) => void}) {
  return (
    <svg viewBox="0 0 420 474" role="group" aria-label="Map of your mouth. Choose where it bothers you." {...stylex.props(s.mouth)}>
      <path d="M210 4 Q402 10 402 214 Q402 232 384 232 Q336 232 332 214 Q326 96 210 90 Q94 96 88 214 Q84 232 36 232 Q18 232 18 214 Q18 10 210 4Z" fill="var(--jd-gum)" />
      <path d="M210 470 Q402 464 402 260 Q402 242 384 242 Q336 242 332 260 Q326 378 210 384 Q94 378 88 260 Q84 242 36 242 Q18 242 18 260 Q18 464 210 470Z" fill="var(--jd-gum)" />
      {REGIONS.map(region => {
        const isOn = picked.includes(region.id);
        const toggle = () => onToggle(region.id);
        return (
          <g
            key={region.id}
            role="button"
            tabIndex={0}
            aria-pressed={isOn}
            aria-label={region.name}
            onClick={toggle}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
              }
            }}
            {...stylex.props(s.tooth)}>
            {Array.from({length: region.to - region.from}, (_, i) => {
              const t = toothAt(region.arch, region.from + i);
              return (
                <g key={i} transform={\`translate(\${t.x} \${t.y}) rotate(\${t.turn})\`}>
                  <rect x={-t.w / 2} y="-25" width={t.w} height="50" rx="12" fill={isOn ? 'var(--jd-hurt)' : 'var(--jd-tooth)'} />
                  <path d={\`M\${-t.w / 2 + 8} -12 q\${t.w / 2 - 8} 8 \${t.w - 16} 0\`} stroke={isOn ? '#FFFFFF' : '#A9B2D0'} strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.7" />
                </g>
              );
            })}
          </g>
        );
      })}
      <g fontSize="16" fontWeight="600" fill="var(--color-text-secondary)" textAnchor="middle">
        <text x="210" y="168">Upper</text>
        <text x="210" y="318">Lower</text>
        <text x="142" y="242">Your right</text>
        <text x="280" y="242">Your left</text>
      </g>
    </svg>
  );
}

function Field({label, children}: {label: string; children: ReactNode}) {
  return (
    <div role="group" aria-label={label}>
      <span {...stylex.props(s.label)}>{label}</span>
      {children}
    </div>
  );
}

// ============= PAGE =============

export default function SmbDentalWellnessClinic() {
  const [query, setQuery] = useState('');
  const [planId, setPlanId] = useState<string | null>(null);
  const [reason, setReason] = useState('checkup');
  const [spots, setSpots] = useState<RegionId[]>([]);
  const [who, setWho] = useState('any');
  const [day, setDay] = useState('tue12');
  const [slotId, setSlotId] = useState<string | null>(null);
  const [wants, setWants] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isNervous, setNervous] = useState(false);
  const [hasAllergy, setAllergy] = useState(false);
  const [isTried, setTried] = useState(false);
  const [isSent, setSent] = useState(false);
  const costRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const plan = findPlan(planId);
  const found = PLANS.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const slots = SLOTS.filter(x => x.day === day && (who === 'any' || x.who === who));
  const slot = SLOTS.find(x => x.id === slotId);
  const slotDay = OPEN_DAYS.find(d => d.id === slot?.day);
  const spotNames = REGIONS.filter(r => spots.includes(r.id)).map(r => r.name.toLowerCase());
  const treatment = TREATMENTS.find(t => t.id === wants);
  const canSend = Boolean(slot && name.trim() && phone.trim());

  const toggleSpot = (id: RegionId) => {
    setSpots(before => (before.includes(id) ? before.filter(x => x !== id) : [...before, id]));
    setReason('hurts');
    setSent(false);
  };
  const ask = (item: Treatment) => {
    setWants(item.id);
    setSent(false);
    if (item.id === 'align') setWho('ruiz');
    if (item.id === 'kids') setWho('osei');
    go(bookRef);
  };
  const send = () => {
    setTried(true);
    if (canSend) setSent(true);
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.wrap, s.headerIn)}>
          <div {...stylex.props(s.brand)}>
            <svg width="38" height="38" viewBox="-50 -52 100 104" aria-hidden="true">
              <path d={TOOTH} fill="var(--color-text-primary)" />
              <path d="M-14 -14 Q0 0 14 -14" stroke="var(--jd-sun)" strokeWidth="7" strokeLinecap="round" fill="none" />
            </svg>
            Juniper Dental
          </div>
          <nav aria-label="Main" {...stylex.props(s.nav)}>
            <Button variant="ghost" label="Prices" onClick={() => go(costRef)} />
            <Button variant="ghost" label="Dentists" onClick={() => go(peopleRef)} />
          </nav>
          <Button variant="primary" xstyle={s.btn} label="Book" onClick={() => go(bookRef)} />
        </div>
      </header>

      <main>
        <section {...stylex.props(s.hero)}>
          <div {...stylex.props(s.ground)} />
          <div {...stylex.props(s.wrap, s.heroGrid)}>
            <div {...stylex.props(s.heroWords)}>
              <h1 {...stylex.props(s.h1)}>The dentist who tells you the price first</h1>
              <p {...stylex.props(s.lede)}>Find your plan, see what each visit costs you, and pick a time. New patients are welcome, even if it has been a while.</p>
              <div {...stylex.props(s.heroActs)}>
                <Button variant="primary" size="lg" xstyle={s.btn} label="Check my insurance" onClick={() => go(costRef)} />
                <Button
                  variant="ghost"
                  size="lg"
                  label="Take Tuesday at 8:20 am"
                  onClick={() => {
                    setDay('tue12');
                    setSlotId('tue12-8:20 am');
                    go(bookRef);
                  }}
                />
              </div>
            </div>
            <CornerClinic />
          </div>
        </section>

        <section ref={costRef} style={{scrollMarginTop: 76}} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.look)}>
            <div>
              <h2 {...stylex.props(s.h2)}>What will it cost me?</h2>
              <p {...stylex.props(s.quiet, s.lookText)}>Choose your plan and every price below changes to your share. No plan is fine too, and those prices are the full amount.</p>
            </div>
            <div>
              <TextInput label="Find your insurance" value={query} onChange={setQuery} size="lg" placeholder="Start typing a plan" startIcon={SearchIcon} hasClear />
              <div {...stylex.props(s.plans)}>
                {found.map(p => {
                  const isOn = p.id === planId;
                  return (
                    <button key={p.id} type="button" aria-pressed={isOn} onClick={() => setPlanId(isOn ? null : p.id)} {...stylex.props(s.tap, s.plan, isOn && s.planOn)}>
                      {p.name}
                    </button>
                  );
                })}
              </div>
              <div aria-live="polite" {...stylex.props(s.verdict, plan ? (plan.isIn ? s.verdictIn : s.verdictOut) : s.verdictIdle)}>
                <div>
                  <h3 {...stylex.props(s.h3)}>{plan ? (plan.isIn ? \`Yes, we take \${plan.name}\` : \`We are not in \${plan.name}\`) : found.length === 0 ? 'We do not know that one' : 'No plan chosen'}</h3>
                  <p {...stylex.props(s.quiet)}>{plan ? plan.note : found.length === 0 ? 'Call (206) 555-0118 and Dee will look it up while you wait.' : 'Prices below are what you pay without insurance.'}</p>
                </div>
              </div>
            </div>
          </div>

          <div {...stylex.props(s.shelf)}>
            {TREATMENTS.map(item => {
              const price = planPrice(item, plan);
              const isLess = price < item.price;
              return (
                <article key={item.id} {...stylex.props(s.item)}>
                  <TreatmentArt id={item.id} back={item.back} />
                  <div {...stylex.props(s.itemTop)}>
                    <h3 {...stylex.props(s.h3)}>{item.name}</h3>
                    <span {...stylex.props(s.cost)}>
                      {isLess && <span {...stylex.props(s.was)}>{dollars(item.price)}</span>}
                      {price === 0 ? 'Free' : dollars(price)}
                    </span>
                  </div>
                  <p {...stylex.props(s.quiet)}>
                    {item.text} {item.mins}.
                  </p>
                  <button type="button" onClick={() => ask(item)} {...stylex.props(s.tap, s.itemAct)}>
                    Book this
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        <section ref={bookRef} style={{scrollMarginTop: 76}} {...stylex.props(s.wash)}>
          <div {...stylex.props(s.wrap, s.section)}>
            <div {...stylex.props(s.book)}>
              <div>
                <h2 {...stylex.props(s.h2)}>Show us where, then pick a time</h2>
                <p {...stylex.props(s.quiet, s.lookText)}>Tap any part that bothers you. If nothing does, skip this and book a checkup.</p>
                <MouthMap picked={spots} onToggle={toggleSpot} />
              </div>

              <div {...stylex.props(s.form)}>
                {isSent && slot && slotDay ? (
                  <div role="status" {...stylex.props(s.done)}>
                    <h3 {...stylex.props(s.h2)}>See you {slotDay.long.split(',')[0]}, {name.trim().split(' ')[0]}</h3>
                    <dl {...stylex.props(s.facts)}>
                      <dt {...stylex.props(s.dt)}>When</dt>
                      <dd {...stylex.props(s.dd)}>
                        {slotDay.long}, {slot.time}
                      </dd>
                      <dt {...stylex.props(s.dt)}>With</dt>
                      <dd {...stylex.props(s.dd)}>{dentistName(slot.who)}</dd>
                      <dt {...stylex.props(s.dt)}>For</dt>
                      <dd {...stylex.props(s.dd)}>{treatment ? treatment.name : spotNames.length ? \`Pain, \${spotNames.join(' and ')}\` : (REASONS.find(r => r.id === reason)?.label ?? '')}</dd>
                      <dt {...stylex.props(s.dt)}>Plan</dt>
                      <dd {...stylex.props(s.dd)}>{plan ? plan.name : 'None yet'}</dd>
                      <dt {...stylex.props(s.dt)}>Bring</dt>
                      <dd {...stylex.props(s.dd)}>{plan ? 'Your insurance card and a list of medicines' : 'A list of medicines you take'}</dd>
                    </dl>
                    <p {...stylex.props(s.quiet)}>
                      We will text {phone} the day before.{isNervous ? ' We noted that you are nervous, and booked ten extra minutes so nobody rushes.' : ''}
                      {hasAllergy ? ' Dee will call about your allergy first.' : ''}
                    </p>
                    <Button variant="secondary" xstyle={s.btn} label="Change something" onClick={() => setSent(false)} style={{alignSelf: 'start'}} />
                  </div>
                ) : (
                  <>
                    <Field label={treatment ? \`You asked for: \${treatment.name.toLowerCase()}\` : 'What brings you in?'}>
                      {treatment ? (
                        <Button variant="secondary" xstyle={s.btn} label="Ask about something else" onClick={() => setWants(null)} />
                      ) : (
                        <SegmentedControl label="What brings you in?" layout="fill" value={reason} onChange={setReason}>
                          {REASONS.map(r => (
                            <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
                          ))}
                        </SegmentedControl>
                      )}
                      {reason === 'hurts' && spotNames.length > 0 && !treatment && <p style={{marginTop: 10}} {...stylex.props(s.quiet)}>Marked: {spotNames.join(', ')}. We will look there first.</p>}
                    </Field>
                    <Field label="Which dentist?">
                      <div {...stylex.props(s.plans)} style={{marginTop: 0}}>
                        {[{id: 'any', name: 'Anyone'}, ...DENTISTS].map(d => {
                          const isOn = d.id === who;
                          return (
                            <button key={d.id} type="button" aria-pressed={isOn} onClick={() => setWho(d.id)} {...stylex.props(s.tap, s.plan, isOn && s.planOn)}>
                              {d.id === 'any' ? d.name : \`Dr. \${d.name.split(' ')[2]}\`}
                            </button>
                          );
                        })}
                      </div>
                    </Field>
                    <Field label="When?">
                      <div {...stylex.props(s.dayRow)}>
                        {OPEN_DAYS.map(d => {
                          const isOn = d.id === day;
                          return (
                            <button key={d.id} type="button" aria-pressed={isOn} aria-label={d.long} onClick={() => setDay(d.id)} {...stylex.props(s.tap, s.day, isOn && s.on)}>
                              <span>{d.short}</span>
                              <span {...stylex.props(s.dayNum)}>{d.date}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div {...stylex.props(s.slots)}>
                        {slots.map(x => {
                          const isOn = x.id === slotId;
                          return (
                            <button key={x.id} type="button" aria-pressed={isOn} onClick={() => setSlotId(x.id)} {...stylex.props(s.tap, s.slot, isOn && s.on)}>
                              <span {...stylex.props(s.slotTime)}>{x.time}</span>
                              {dentistName(x.who).replace(/ \\w+ /, ' ')}
                            </button>
                          );
                        })}
                      </div>
                      {slots.length === 0 && <p style={{marginTop: 12}} {...stylex.props(s.quiet)}>{dentistName(who)} is not in that day. Try another day or choose anyone.</p>}
                      {isTried && !slot && <p style={{marginTop: 12, color: 'var(--color-text-error)'}} {...stylex.props(s.quiet)}>Pick a time first.</p>}
                    </Field>
                    <div {...stylex.props(s.two)}>
                      <TextInput label="Your name" value={name} onChange={setName} size="lg" autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'We need a name'} : undefined} />
                      <TextInput label="Mobile number" value={phone} onChange={setPhone} size="lg" autoComplete="tel" status={isTried && !phone.trim() ? {type: 'error', message: 'So we can text you'} : undefined} />
                    </div>
                    <div {...stylex.props(s.checks)}>
                      <CheckboxInput label="Dentists make me nervous" value={isNervous} onChange={setNervous} />
                      <CheckboxInput label="I have an allergy, like latex or penicillin" value={hasAllergy} onChange={setAllergy} />
                    </div>
                    <Button variant="primary" size="lg" width="100%" label={slot && slotDay ? \`Book \${slotDay.short} \${slotDay.date}, \${slot.time}\` : 'Book this visit'} icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={send} />
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        <section ref={peopleRef} style={{scrollMarginTop: 76}} {...stylex.props(s.wrap, s.section)}>
          <h2 {...stylex.props(s.h2)}>The faces above the paper masks</h2>
          <div {...stylex.props(s.people)}>
            {DENTISTS.map(d => (
              <article key={d.id}>
                <DentistPortrait who={d} />
                <h3 {...stylex.props(s.h3)}>{d.name}</h3>
                <p {...stylex.props(s.quiet)}>
                  {d.role}. {d.bio}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setWho(d.id);
                    setSent(false);
                    go(bookRef);
                  }}
                  {...stylex.props(s.tap, s.itemAct)}>
                  Book with Dr. {d.name.split(' ')[2]}
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.footBig)}>Broken tooth? Call before 10 and we will see you today.</p>
          <p {...stylex.props(s.footText)}>
            (206) 555-0118
            <br />
            412 Juniper Street, Seattle
            <br />
            Bike rack and two parking spots out front
          </p>
          <p {...stylex.props(s.footText)}>
            Tuesday to Friday, 8 to 6
            <br />
            One Saturday a month
            <br />
            Closed Monday, January 18
          </p>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};