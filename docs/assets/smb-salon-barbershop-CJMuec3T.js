var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hair Salon & Barbershop — the site for Third Chair, five people with five
 * chairs on West Cary Street.
 *
 * Frame: LayoutHeader (mark, links, book) | LayoutContent, one scrolling page:
 * the shop floor, the person you picked, the price list, the chair board,
 * find us.
 *
 * The photograph is the shop. Under it, five names are the staff directory.
 * Each name is a chair: its lamp comes on, the price list moves to that
 * person's prices, and the chair board marks their row.
 *
 * Responsive contract:
 * - >=1000px: five names across, prices in three columns, board as a grid.
 * - 641-999px: the names scroll sideways, the board keeps its grid.
 * - <=640px: the price list shows one person's prices, the board becomes one
 *   person's times as big buttons.
 *
 * Container policy: no cards. One photograph, a ruled price list and the board
 * carry the page.
 *
 * Fixture policy: one photo of the shop, five fixed days in January, bookings from
 * fixed lists. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-salon-barbershop.webp\`;

type Kind = 'cuts' | 'barber' | 'color';
interface Stylist {
  id: string;
  name: string;
  job: string;
  /** Which price column they charge: 0 junior, 1 senior, 2 owner. */
  tier: 0 | 1 | 2;
  does: Kind[];
  best: string;
  bio: string;
  good: string[];
  off: string;
}
const STYLISTS: Stylist[] = [
  {id: 'odile', name: 'Odile Baptiste', job: 'Owner, first chair', tier: 2, does: ['cuts', 'color'], best: 'Curls, cut dry', bio: 'Odile cuts curls dry, one at a time, so what you see in the mirror is what you wake up with. She opened the shop in 2014 with a loan from her aunt.', good: ['Curls and coils', 'Big chops', 'Wedding hair'], off: 'tue'},
  {id: 'dez', name: 'Dez Moreau', job: 'Senior barber', tier: 1, does: ['barber', 'cuts'], best: 'Fades and hot shaves', bio: 'Dez learned on his brothers, then on half the football team at Thomas Jefferson. He does a skin fade in 40 minutes and does not rush the towel.', good: ['Skin fades', 'Beards', 'Hot towel shaves'], off: 'thu'},
  {id: 'wren', name: 'Wren Kowalski', job: 'Senior colorist', tier: 1, does: ['color', 'cuts'], best: 'Copper, and getting out of box dye', bio: 'Wren will ask what you put on it and will not be cross. Most color corrections take two visits, and she tells you that at the start.', good: ['Copper and red', 'Color correction', 'Soft balayage'], off: 'fri'},
  {id: 'teo', name: 'Teo Alvarado', job: 'Junior stylist', tier: 0, does: ['cuts', 'barber'], best: 'Long layers and first haircuts', bio: 'Teo finished with us in May and still books extra time so nobody feels hurried. Ask him about kids, he has the good stickers.', good: ['Long layers', 'Kids', 'Fringe trims'], off: 'wed'},
  {id: 'june', name: 'June Nakahara', job: 'Senior stylist', tier: 1, does: ['cuts', 'color'], best: 'Short hair, gray hair', bio: 'June cuts the sharpest bob in Richmond and has talked forty people through growing out their gray. Bring a photo, or do not.', good: ['Bobs and pixies', 'Growing out gray', 'Glosses'], off: 'sat'},
];
const TIERS = ['Junior', 'Senior', 'Owner'];

interface Service {
  id: string;
  kind: Kind;
  name: string;
  text: string;
  mins: number;
  /** Junior, senior, owner. Zero when that level does not offer it. */
  price: [number, number, number];
}
const SERVICES: Service[] = [
  {id: 'cut', kind: 'cuts', name: 'Cut and finish', text: 'Wash, cut, and dried the way you wear it.', mins: 45, price: [48, 68, 92]},
  {id: 'long', kind: 'cuts', name: 'Long or thick hair', text: 'The same cut with the time it needs.', mins: 75, price: [62, 86, 118]},
  {id: 'curl', kind: 'cuts', name: 'Curl cut', text: 'Cut dry, washed, then shaped with your own products.', mins: 90, price: [70, 98, 135]},
  {id: 'kids', kind: 'cuts', name: 'Kids under ten', text: 'Stickers included. Tears are fine.', mins: 30, price: [26, 34, 44]},
  {id: 'barber', kind: 'barber', name: 'Barber cut', text: 'Clippers and shears, neck cleaned up with a razor.', mins: 30, price: [32, 42, 0]},
  {id: 'fade', kind: 'barber', name: 'Skin fade', text: 'Down to nothing and blended back up.', mins: 45, price: [38, 50, 0]},
  {id: 'beard', kind: 'barber', name: 'Cut and beard', text: 'Both, with a hot towel in between.', mins: 60, price: [48, 64, 0]},
  {id: 'shave', kind: 'barber', name: 'Hot towel shave', text: 'Three towels, straight razor, no phone calls.', mins: 45, price: [0, 48, 0]},
  {id: 'root', kind: 'color', name: 'Root color', text: 'Up to six weeks of growth, one shade.', mins: 90, price: [0, 88, 112]},
  {id: 'bal', kind: 'color', name: 'Balayage', text: 'Painted by hand, toned, and blown out.', mins: 180, price: [0, 210, 265]},
  {id: 'fix', kind: 'color', name: 'Color correction', text: 'First visit. We talk before we touch it.', mins: 225, price: [0, 280, 340]},
  {id: 'gloss', kind: 'color', name: 'Gloss', text: 'Shine and a small push in tone. Lasts five weeks.', mins: 45, price: [0, 54, 72]},
];
const KINDS: {id: Kind; label: string}[] = [
  {id: 'cuts', label: 'Cuts'},
  {id: 'barber', label: 'Barber'},
  {id: 'color', label: 'Color'},
];

const DAYS = [
  {id: 'tue', label: 'Tue 5', full: 'Tuesday, January 5'},
  {id: 'wed', label: 'Wed 6', full: 'Wednesday, January 6'},
  {id: 'thu', label: 'Thu 7', full: 'Thursday, January 7'},
  {id: 'fri', label: 'Fri 8', full: 'Friday, January 8'},
  {id: 'sat', label: 'Sat 9', full: 'Saturday, January 9'},
];
const TIMES = ['9:00', '9:45', '10:30', '11:15', '12:00', '12:45', '1:30', '2:15', '3:00', '3:45', '4:30', '5:15'];
const STEP = 45;
/** Slots already booked. One string per day, one character per slot. */
const BOOKED: Record<string, string[]> = {
  odile: ['xxxxxxxxxxxx', '.xx...xx....', 'xx....xxx...', '...xx....xx.', 'xxx..xxxx..x'],
  dez: ['x.x...xx.x..', '..xx.x...xxx', 'xxxxxxxxxxxx', 'xx.xx...x.xx', 'xxxx.xxx.x.x'],
  wren: ['xxxx....x...', '....xxxx....', 'xx......xxxx', 'xxxxxxxxxxxx', '..xxxx...xx.'],
  teo: ['...x....xx..', 'xxxxxxxxxxxx', '.x...x......', 'x....xx...x.', '.xx.x..xx...'],
  june: ['xx...xx...x.', 'x...xx....x.', '...xx...xx..', '.xx....xx..x', 'xxxxxxxxxxxx'],
};

const stylistOf = (id: string) => STYLISTS.find(item => item.id === id) ?? STYLISTS[0];
const serviceOf = (id: string) => SERVICES.find(item => item.id === id) ?? SERVICES[0];
const slotsFor = (mins: number) => Math.ceil(mins / STEP);
const canDo = (who: Stylist, service: Service) => who.does.includes(service.kind) && service.price[who.tier] > 0;
const isFree = (whoId: string, day: number, slot: number) => BOOKED[whoId][day][slot] === '.';
function canStart(whoId: string, day: number, slot: number, need: number) {
  if (slot + need > TIMES.length) return false;
  for (let i = 0; i < need; i += 1) if (!isFree(whoId, day, slot + i)) return false;
  return true;
}
function firstOpening(who: Stylist, need: number) {
  for (let day = 0; day < DAYS.length; day += 1)
    for (let slot = 0; slot < TIMES.length; slot += 1) if (canStart(who.id, day, slot, need)) return {day, slot};
  return {day: 0, slot: 0};
}
function length(mins: number) {
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} hr\` : \`\${hours} hr \${rest} min\`;
}
const ampm = (time: string) => \`\${time} \${Number(time.split(':')[0]) >= 9 && Number(time.split(':')[0]) < 12 ? 'am' : 'pm'}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#7A1C2C, #F0A3A0)',
  '--color-text-accent': 'light-dark(#7A1C2C, #F4B0AC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2E060E)',
  '--color-accent-muted': 'light-dark(rgba(122, 28, 44, 0.09), rgba(240, 163, 160, 0.16))',
  '--color-neutral': 'light-dark(rgba(28, 33, 27, 0.07), rgba(236, 240, 228, 0.12))',
  '--color-background-body': 'light-dark(#FBFBF8, #131613)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D211D)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D211D)',
  '--color-text-primary': 'light-dark(#1C211B, #EEF1E8)',
  '--color-text-secondary': 'light-dark(#59614F, #A9B2A0)',
  '--color-border': 'light-dark(rgba(28, 33, 27, 0.17), rgba(236, 240, 228, 0.18))',
  '--size-element-md': '40px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-body-size': '16px',
  '--tc-wall': 'light-dark(#F1E1D4, #2A1E19)',
  '--tc-taken': 'light-dark(#E2CBB9, #3A2B24)',
  '--tc-open': 'light-dark(#FFFFFF, #5C473C)',
  '--tc-lamp': 'light-dark(#D29A35, #FFD27F)',
  '--tc-lamp-off': 'light-dark(#D8D3C8, #40433C)',
  '--tc-halo': 'light-dark(rgba(232, 176, 72, 0.32), rgba(255, 210, 127, 0.24))',
} as CSSProperties;

const DISPLAY = 'Didot, "Bodoni 72", "Playfair Display", "Hoefler Text", Georgia, serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--color-background-body)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 25, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- the shop floor ----
  intro: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 440px)', [STACK]: 'minmax(0, 1fr)'}, justifyContent: 'space-between', alignItems: 'end', columnGap: 56, rowGap: 14, paddingBlockStart: {default: 34, [PHONE]: 14}, paddingBlockEnd: {default: 34, [PHONE]: 22}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 'clamp(60px, 6.6vw, 96px)', [PHONE]: 'min(52px, 13vw)'}, lineHeight: 0.98, whiteSpace: {default: 'nowrap', [PHONE]: 'normal'}, letterSpacing: '-0.035em'},
  lede: {margin: 0, fontSize: {default: 19, [PHONE]: 17}, lineHeight: 1.5, maxWidth: 460, paddingBlockEnd: {default: 10, [STACK]: 0}, textWrap: 'pretty'},
  shop: {display: 'block', width: '100%', height: {default: 500, [STACK]: 440, [PHONE]: 330}, objectFit: 'cover', objectPosition: {default: '50% 62%', [PHONE]: '36% 60%'}, borderRadius: {default: 6, [PHONE]: 0}, backgroundColor: 'var(--tc-wall)'},
  shopWrap: {paddingInline: {default: 36, [PHONE]: 0}},
  crew: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(5, 208px)', [PHONE]: 'repeat(5, 172px)'}, columnGap: {default: 20, [PHONE]: 14}, overflowX: {default: 'visible', [STACK]: 'auto'}, scrollbarWidth: 'none', paddingInline: {default: 0, [PHONE]: 20}},
  chair: {
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'start',
    minHeight: 92,
    paddingBlock: 18,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockEndWidth: 2,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: {default: 'var(--color-border)', ':hover': 'var(--color-text-secondary)'},
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    outlineOffset: -3,
  },
  chairOn: {borderBlockEndColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}},
  lamp: {width: 12, height: 12, marginBlockStart: 9, borderRadius: 6, backgroundColor: 'var(--tc-lamp-off)', transitionProperty: 'background-color, box-shadow', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}},
  lampOn: {backgroundColor: 'var(--tc-lamp)', boxShadow: '0 0 0 6px var(--tc-halo)'},
  chairName: {display: 'block', fontFamily: DISPLAY, fontSize: 27, lineHeight: '30px', letterSpacing: '-0.02em'},
  chairJob: {display: 'block', color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '22px'},

  // ---- the person ----
  person: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 5fr) minmax(0, 3fr)', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 22, paddingBlockStart: {default: 44, [PHONE]: 30}, minHeight: {default: 178, [PHONE]: 420}, alignItems: 'start', alignContent: 'start'},
  personName: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 46, [PHONE]: 40}, lineHeight: 1.05, letterSpacing: '-0.025em'},
  quiet: {color: 'var(--color-text-secondary)'},
  body: {margin: 0, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  cta: {paddingInline: 22},
  list: {margin: 0, padding: 0, listStyleType: 'none', display: 'grid', gap: 4},
  tick: {display: 'flex', alignItems: 'center', gap: 10},
  personCta: {display: 'grid', gap: 10, justifyItems: 'start', gridColumn: {default: 'auto', [STACK]: '1 / -1'}},

  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 400, fontSize: {default: 64, [PHONE]: 44}, lineHeight: 1.02, letterSpacing: '-0.03em', textWrap: 'balance'},
  head: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', marginBlockEnd: {default: 34, [PHONE]: 24}},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 520, textWrap: 'pretty'},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- prices ----
  row: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 110px repeat(3, 88px) 108px', [STACK]: 'minmax(0, 1fr) 100px repeat(3, 70px) 104px', [PHONE]: 'minmax(0, 1fr) auto auto'}, columnGap: {default: 12, [PHONE]: 16}, rowGap: 6, alignItems: 'center', paddingBlock: {default: 17, [PHONE]: 18}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  rowHead: {display: {default: 'grid', [PHONE]: 'none'}, borderBlockStartWidth: 0, paddingBlock: 8, color: 'var(--color-text-secondary)', fontSize: 16},
  what: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  serviceName: {fontSize: 21, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em'},
  cell: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)', fontSize: 18},
  cellOn: {display: 'block', color: 'var(--color-text-primary)', fontWeight: 650, fontSize: {default: 20, [PHONE]: 22}},
  mins: {textAlign: {default: 'end', [PHONE]: 'start'}, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  pick: {display: 'flex', justifyContent: 'end'},
  end: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- the board ----
  book: {marginBlockStart: {default: 120, [PHONE]: 80}, paddingBlock: {default: 84, [PHONE]: 52}, backgroundColor: 'var(--tc-wall)'},
  controls: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 340px) minmax(0, 520px)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 20, [PHONE]: 14}, alignItems: 'end', marginBlockStart: 28},
  board: {display: 'grid', gridTemplateColumns: {default: '148px repeat(12, minmax(0, 1fr))', [STACK]: '78px repeat(12, minmax(0, 1fr))'}, gap: 4, marginBlockStart: 26},
  boardTime: {textAlign: 'start', fontSize: 15, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'visible'},
  boardName: {display: 'flex', alignItems: 'center', fontWeight: 500},
  boardNameOn: {fontWeight: 700, color: 'var(--color-text-accent)'},
  slot: {height: 48, padding: 0, borderRadius: 6, borderWidth: 0, font: 'inherit', fontSize: 15, cursor: 'pointer', color: 'var(--color-text-primary)', backgroundColor: {default: 'var(--tc-open)', ':hover': 'var(--color-accent-muted)'}, outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2, display: 'grid', placeItems: 'center'},
  slotShort: {backgroundColor: 'var(--tc-open)', opacity: 0.4, cursor: 'default'},
  slotTaken: {backgroundColor: 'var(--tc-taken)', color: 'var(--color-text-secondary)', cursor: 'default'},
  slotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  offRow: {gridColumn: 'span 12', display: 'flex', alignItems: 'center', height: 48, color: 'var(--color-text-secondary)'},
  times: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBlockStart: 14},
  finish: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 260px) auto', [STACK]: 'minmax(0, 1fr)'}, gap: {default: 28, [PHONE]: 16}, alignItems: 'end', marginBlockStart: 32},
  sumup: {fontFamily: DISPLAY, fontSize: {default: 30, [PHONE]: 27}, lineHeight: 1.2, letterSpacing: '-0.015em', textWrap: 'balance'},
  ticket: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 220px) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, marginBlockStart: 30, maxWidth: 820, backgroundColor: 'var(--color-background-surface)', borderRadius: 8, overflow: 'hidden'},
  ticketArt: {display: 'block', width: '100%', height: {default: '100%', [PHONE]: 220}, minHeight: 220, objectFit: 'cover', objectPosition: '44% 70%'},
  ticketText: {display: 'grid', gap: 14, alignContent: 'center', justifyItems: 'start', padding: {default: 36, [PHONE]: 24}},

  // ---- find us ----
  find: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 3fr) minmax(0, 3fr)', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 28, paddingBlock: {default: 84, [PHONE]: 56}, alignItems: 'start'},
  findHead: {gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  small: {margin: 0, color: 'inherit', fontSize: 17, fontWeight: 650, lineHeight: '26px'},
  hours: {display: 'grid', gridTemplateColumns: 'auto auto', justifyContent: 'start', columnGap: 24, fontVariantNumeric: 'tabular-nums'},
});

// ============= THE CHAIRS =============

function Crew({pickedId, onPick}: {pickedId: string; onPick: (id: string) => void}) {
  const rowRef = useRef<HTMLDivElement>(null);
  // On a phone the picked chair starts in the middle of the strip.
  useEffect(() => {
    const row = rowRef.current;
    const chair = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && chair) row.scrollTo({left: chair.offsetLeft - row.offsetLeft + chair.offsetWidth / 2 - row.clientWidth / 2});
  }, []);
  return (
    <div ref={rowRef} data-scroll role="group" aria-label="Who is here" {...stylex.props(s.crew)}>
      {STYLISTS.map(who => {
        const isOn = who.id === pickedId;
        return (
          <button key={who.id} type="button" aria-pressed={isOn} onClick={() => onPick(who.id)} {...stylex.props(s.chair, isOn && s.chairOn)}>
            <span {...stylex.props(s.lamp, isOn && s.lampOn)} />
            <span>
              <span {...stylex.props(s.chairName)}>{who.name.split(' ')[0]}</span>
              <span {...stylex.props(s.chairJob)}>{who.job}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============= PRICES =============

function Prices({who, serviceId, onPick}: {who: Stylist; serviceId: string; onPick: (service: Service) => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [kind, setKind] = useState<Kind>(who.does[0]);
  const shown = SERVICES.filter(item => item.kind === kind);
  const first = who.name.split(' ')[0];
  return (
    <>
      <div {...stylex.props(s.head)}>
        <div>
          <h2 {...stylex.props(s.h2)}>What it costs</h2>
          <p {...stylex.props(s.sub)}>Price goes by who cuts it, never by who is sitting down. {first}’s prices are in bold.</p>
        </div>
        <SegmentedControl label="Kind of service" size="lg" value={kind} onChange={value => setKind(value as Kind)} xstyle={s.wide} layout={isPhone ? 'fill' : 'hug'}>
          {KINDS.map(item => (
            <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
          ))}
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.row, s.rowHead)}>
        <span />
        <span {...stylex.props(s.mins)}>Time</span>
        {TIERS.map((tier, i) => {
          const isOn = i === who.tier;
          return (
            <span key={tier} {...stylex.props(s.cell, isOn && s.cellOn)}>
              {tier}
            </span>
          );
        })}
        <span />
      </div>
      {shown.map(service => {
        const isOffered = canDo(who, service);
        return (
          <div key={service.id} {...stylex.props(s.row)}>
            <div {...stylex.props(s.what)}>
              <div {...stylex.props(s.serviceName)}>{service.name}</div>
              <div {...stylex.props(s.quiet)}>{service.text}</div>
            </div>
            <span {...stylex.props(s.mins)}>{length(service.mins)}</span>
            {service.price.map((price, i) => {
              const isOn = i === who.tier;
              return (
                <span key={TIERS[i]} {...stylex.props(s.cell, isOn && isOffered && s.cellOn)}>
                  {price === 0 ? '–' : \`$\${price}\`}
                </span>
              );
            })}
            <span {...stylex.props(s.pick)}>
              {isOffered ? (
                <Button size="lg" variant={service.id === serviceId ? 'primary' : 'secondary'} label={service.id === serviceId ? 'Picked' : 'Pick'} aria-label={\`Pick \${service.name}\`} xstyle={s.cta} onClick={() => onPick(service)} />
              ) : (
                <span {...stylex.props(s.quiet)}>Not {first}</span>
              )}
            </span>
          </div>
        );
      })}
      <div {...stylex.props(s.end)} />
    </>
  );
}

// ============= THE BOARD =============

interface BoardProps {
  who: Stylist;
  service: Service;
  day: number;
  slot: number | null;
  onWho: (id: string) => void;
  onService: (id: string) => void;
  onDay: (day: number) => void;
  onSlot: (whoId: string, slot: number) => void;
}

function Board({who, service, day, slot, onWho, onService, onDay, onSlot}: BoardProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStack = useMediaQuery('(max-width: 999px)');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isBooked, setBooked] = useState(false);
  const need = slotsFor(service.mins);
  const price = service.price[who.tier];
  const first = who.name.split(' ')[0];

  if (isBooked && slot !== null) {
    return (
      <div {...stylex.props(s.wrap)}>
        <h2 {...stylex.props(s.h2)}>The chair is yours</h2>
        <div role="status" {...stylex.props(s.ticket)}>
          <img src={PHOTO} alt="" {...stylex.props(s.ticketArt)} />
          <div {...stylex.props(s.ticketText)}>
            <div {...stylex.props(s.sumup)}>
              {name.trim()}, {ampm(TIMES[slot])} on {DAYS[day].full}
            </div>
            <div>
              {service.name} with {who.name}. {length(service.mins)}, \${price}. Come as you are, we will wash it. If something comes up, tell us by the evening before.
            </div>
            <Button size="lg" variant="secondary" xstyle={s.cta} label="Change the time" onClick={() => setBooked(false)} />
          </div>
        </div>
      </div>
    );
  }

  const book = () => {
    if (name.trim() === '') setError('We need a name to call out');
    else setBooked(true);
  };
  const crew = STYLISTS.filter(item => canDo(item, service));
  const isOff = DAYS[day].id === who.off;

  return (
    <div {...stylex.props(s.wrap)}>
      <h2 {...stylex.props(s.h2)}>Pick a time</h2>
      <div {...stylex.props(s.controls)}>
        <Selector size="lg" label="Service" width="100%" value={service.id} onChange={onService} options={KINDS.map(kind => ({type: 'section' as const, title: kind.label, options: SERVICES.filter(item => item.kind === kind.id).map(item => ({value: item.id, label: \`\${item.name}, \${length(item.mins)}\`}))}))} />
        <SegmentedControl size="lg" layout="fill" label="Day" value={String(day)} onChange={value => onDay(Number(value))}>
          {DAYS.map((item, i) => (
            <SegmentedControlItem key={item.id} value={String(i)} label={isPhone ? item.label.slice(0, 3) : item.label} />
          ))}
        </SegmentedControl>
      </div>

      {isPhone ? (
        <>
          <div style={{marginBlockStart: 14}}>
            <Selector size="lg" label="With" width="100%" value={who.id} onChange={onWho} options={crew.map(item => ({value: item.id, label: \`\${item.name}, $\${service.price[item.tier]}\`}))} />
          </div>
          {isOff ? (
            <p {...stylex.props(s.body)} style={{marginBlockStart: 16}}>
              {first} is off on {DAYS[day].full}. Try another day.
            </p>
          ) : (
            <div {...stylex.props(s.times)}>
              {TIMES.map((time, i) => {
                const isOpen = canStart(who.id, day, i, need);
                const isOn = slot === i;
                return (
                  <button key={time} type="button" disabled={!isOpen} aria-pressed={isOn} onClick={() => onSlot(who.id, i)} {...stylex.props(s.slot, !isOpen && s.slotTaken, isOn && s.slotOn)}>
                    {isOpen ? ampm(time) : 'Booked'}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div {...stylex.props(s.board)}>
          <span />
          {TIMES.map(time => (
            <span key={time} {...stylex.props(s.boardTime)}>
              {time}
            </span>
          ))}
          {crew.map(item => {
            const isPicked = item.id === who.id;
            const isAway = DAYS[day].id === item.off;
            return [
              <span key={item.id} {...stylex.props(s.boardName, isPicked && s.boardNameOn)}>
                {isStack ? item.name.split(' ')[0] : \`\${item.name.split(' ')[0]}, $\${service.price[item.tier]}\`}
              </span>,
              isAway && (
                <span key={\`\${item.id}-off\`} {...stylex.props(s.offRow)}>
                  Off on {DAYS[day].full.split(',')[0]}s
                </span>
              ),
              ...(isAway
                ? []
                : TIMES.map((time, i) => {
                    const isFreeSlot = isFree(item.id, day, i);
                    const isOpen = canStart(item.id, day, i, need);
                    const isOn = isPicked && slot !== null && i >= slot && i < slot + need;
                    const isStart = isPicked && slot === i;
                    return (
                      <button
                        key={\`\${item.id}-\${time}\`}
                        type="button"
                        disabled={!isOpen}
                        aria-pressed={isStart}
                        aria-label={\`\${item.name}, \${ampm(time)}\${isOpen ? '' : ', not open'}\`}
                        onClick={() => onSlot(item.id, i)}
                        {...stylex.props(s.slot, !isFreeSlot && s.slotTaken, isFreeSlot && !isOpen && s.slotShort, isOn && s.slotOn)}
                      >
                        {isStart && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                      </button>
                    );
                  })),
            ];
          })}
        </div>
      )}

      <div {...stylex.props(s.finish)}>
        <div aria-live="polite" {...stylex.props(s.sumup)}>
          {slot === null ? \`Light squares are open. \${service.name} takes \${length(service.mins)}.\` : \`\${service.name} with \${first}, \${DAYS[day].full.split(',')[0]} at \${ampm(TIMES[slot])}. $\${price}.\`}
        </div>
        <TextInput
          size="lg"
          label="Your name"
          value={name}
          width="100%"
          onChange={value => {
            setName(value);
            setError('');
          }}
          onEnter={slot === null ? undefined : book}
          status={error ? {type: 'error', message: error} : undefined}
        />
        <Button size="lg" variant="primary" label="Hold this chair" isDisabled={slot === null} onClick={book} xstyle={[s.cta, s.wide]} />
      </div>
    </div>
  );
}

// ============= PAGE =============

function Mark() {
  return (
    <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden>
      <path d="M6 2h14c2 0 3 1 3 3v11H3V5c0-2 1-3 3-3Z" fill="var(--color-accent)" />
      <path d="M1 14h24v5c0 2-1 3-3 3H4c-2 0-3-1-3-3ZM11 22h4v4h5v2H6v-2h5Z" fill="var(--color-text-primary)" />
    </svg>
  );
}

export default function SmbSalonBarbershop() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [whoId, setWhoId] = useState('wren');
  const [serviceId, setServiceId] = useState('gloss');
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState<number | null>(null);
  const crewRef = useRef<HTMLElement>(null);
  const pricesRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLElement>(null);
  const findRef = useRef<HTMLElement>(null);

  const who = stylistOf(whoId);
  const service = serviceOf(serviceId);
  const first = who.name.split(' ')[0];
  const next = firstOpening(who, slotsFor(service.mins));
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const pickWho = (id: string) => {
    const picked = stylistOf(id);
    setWhoId(id);
    setSlot(null);
    if (!canDo(picked, service)) {
      const other = SERVICES.find(item => canDo(picked, item) && item.kind === picked.does[0]);
      if (other) setServiceId(other.id);
    }
  };
  const pickService = (id: string) => {
    const wanted = serviceOf(id);
    setServiceId(id);
    setSlot(null);
    if (!canDo(who, wanted)) {
      const other = STYLISTS.find(item => canDo(item, wanted));
      if (other) setWhoId(other.id);
    }
  };
  const links = [
    {label: 'Who’s here', onClick: () => go(crewRef)},
    {label: 'Prices', onClick: () => go(pricesRef)},
    {label: 'Find us', onClick: () => go(findRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                Third Chair
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" size={isPhone ? 'lg' : 'md'} label="Book" xstyle={s.cta} onClick={() => go(bookRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={crewRef}>
                <div {...stylex.props(s.wrap, s.intro)}>
                  <h1 {...stylex.props(s.h1)}>Pull up a chair</h1>
                  <p {...stylex.props(s.lede)}>A hair salon and barbershop on West Cary Street. Five of us, each good at something different. Press a name to see whose chair it is.</p>
                </div>
                <div {...stylex.props(s.wrap, s.shopWrap)}>
                  <img src={PHOTO} alt="The shop in morning light: a terracotta wall, brass mirrors and a row of oxblood leather barber chairs" {...stylex.props(s.shop)} />
                  <Crew pickedId={whoId} onPick={pickWho} />
                </div>
                <div aria-live="polite" {...stylex.props(s.wrap, s.person)}>
                  <div>
                    <h2 {...stylex.props(s.personName)}>{who.name}</h2>
                    <div {...stylex.props(s.quiet)}>
                      {who.job}. {who.best}.
                    </div>
                  </div>
                  <p {...stylex.props(s.body)}>{who.bio}</p>
                  <div>
                    <ul {...stylex.props(s.list)}>
                      {who.good.map(item => (
                        <li key={item} {...stylex.props(s.tick)}>
                          <Icon icon={CheckIcon} size="sm" color="accent" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div {...stylex.props(s.personCta)}>
                    <Button
                      size="lg"
                      variant="primary"
                      xstyle={s.cta}
                      label={\`\${first} is free \${DAYS[next.day].full.split(',')[0]} at \${ampm(TIMES[next.slot])}\`}
                      onClick={() => {
                        setDay(next.day);
                        setSlot(next.slot);
                        go(bookRef);
                      }}
                    />
                  </div>
                </div>
              </section>

              <section ref={pricesRef} {...stylex.props(s.wrap, s.section)}>
                <Prices
                  key={whoId}
                  who={who}
                  serviceId={serviceId}
                  onPick={picked => {
                    setServiceId(picked.id);
                    setSlot(null);
                    go(bookRef);
                  }}
                />
              </section>

              <section ref={bookRef} {...stylex.props(s.book)}>
                <Board
                  who={who}
                  service={service}
                  day={day}
                  slot={slot}
                  onWho={id => {
                    setWhoId(id);
                    setSlot(null);
                  }}
                  onService={pickService}
                  onDay={value => {
                    setDay(value);
                    setSlot(null);
                  }}
                  onSlot={(id, value) => {
                    setWhoId(id);
                    setSlot(value);
                  }}
                />
              </section>
            </main>

            <footer ref={findRef} {...stylex.props(s.wrap, s.find)}>
              <div {...stylex.props(s.findHead)}>
                <h2 {...stylex.props(s.personName)}>Terracotta wall, leather chairs, next to the bakery</h2>
              </div>
              <div>
                <h3 {...stylex.props(s.small)}>3114 West Cary Street</h3>
                Richmond, Virginia
                <br />
                Parking behind the bakery
                <br />
                (804) 555-0143
              </div>
              <div>
                <h3 {...stylex.props(s.small)}>Open</h3>
                <div {...stylex.props(s.hours)}>
                  <span>Tue to Fri</span>
                  <span>9 to 6</span>
                  <span>Saturday</span>
                  <span>9 to 6</span>
                  <span>Walk-ins</span>
                  <span>before 10</span>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};