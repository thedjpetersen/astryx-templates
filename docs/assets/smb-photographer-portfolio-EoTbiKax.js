var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wedding & Portrait Photographer — the portfolio of Ines Calloway.
 *
 * Frame: one photograph fills the first screen with the header over it | a
 * filtered gallery in uneven columns | three sessions | the 2027 contact sheet
 * | a letter that writes itself | footer. The page scrolls as one document.
 *
 * Fifty-two Saturdays are the only thing this photographer sells, so the year
 * is drawn as a contact sheet: taken days are exposed frames, open days are
 * blank, and choosing one circles it in red pencil. The session, the date, and
 * the photograph a person liked all end up in the letter.
 *
 * Responsive contract:
 * - >=1024px: gallery in three columns, contact sheet thirteen frames across.
 * - 768-1023px: two gallery columns, nine frames across.
 * - <768px: two tight gallery columns, five frames across.
 *
 * Fixture policy: local photographs, each with its own crop, and a fixed 2027
 * calendar. No clocks, randomness, or outside images. Photographs keep their
 * own colors at night, and the paper around them goes dark.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'Weddings' | 'Portraits' | 'Rooms' | 'Editorial';

const photoOf = (path: string) => \`\${import.meta.env.BASE_URL}images/\${path}.webp\`;
const COVER = photoOf('smb/smb-photographer-portfolio');

interface Photo {
  id: string;
  kind: Kind;
  title: string;
  note: string;
  file: string;
  /** Width and height of the whole file. */
  side: [number, number];
  /** The part that was printed: left, top, width, height. */
  crop: [number, number, number, number];
}
/** Ordered so that each of the three columns starts with a person and mixes tall and wide frames. */
const PHOTOS: Photo[] = [
  {id: 'coast', kind: 'Portraits', title: 'Engaged, eleven minutes', note: 'He asked at the top of the beach. This is the bottom of it.', file: 'catalog/smb-portrait-couple', side: [1024, 768], crop: [150, 0, 768, 768]},
  {id: 'cake', kind: 'Weddings', title: 'The cake, uncut', note: 'Two minutes later it was not.', file: 'smb/smb-omnichannel-cake', side: [960, 960], crop: [90, 30, 740, 925]},
  {id: 'kyoto', kind: 'Editorial', title: 'Blossom week, Kyoto', note: 'For a travel magazine. I stood here three evenings in a row.', file: 'catalog/life-kyoto-travel', side: [1280, 720], crop: [60, 0, 1160, 720]},
  {id: 'kitchen', kind: 'Rooms', title: 'Green kitchen, noon', note: 'The hill did most of the work.', file: 'smb/smb-home-renovation-after', side: [1280, 720], crop: [230, 0, 900, 720]},
  {id: 'potter', kind: 'Portraits', title: 'The potter, between kilns', note: 'She had clay on both elbows and asked if that was all right.', file: 'catalog/smb-portrait-editorial', side: [1024, 768], crop: [60, 0, 614, 768]},
  {id: 'supper', kind: 'Weddings', title: 'Supper for forty', note: 'June, in her uncle’s orchard. The lights were his idea.', file: 'smb/smb-catering-private-events', side: [1280, 720], crop: [60, 0, 1080, 720]},
  {id: 'lamp', kind: 'Rooms', title: 'Nine at night', note: 'One lamp and a very patient sofa.', file: 'smb/smb-interior-design-studio', side: [1280, 720], crop: [130, 0, 960, 720]},
  {id: 'chef', kind: 'Portraits', title: 'Do not talk to him yet', note: 'Forty seconds before the plate left. He has no idea I was there.', file: 'catalog/smb-chef-plating', side: [1024, 768], crop: [184, 0, 840, 768]},
  {id: 'laugh', kind: 'Weddings', title: 'Before the vows, technically', note: 'They were meant to be looking at me.', file: 'smb/smb-photographer-portfolio', side: [1280, 720], crop: [262, 96, 424, 530]},
  {id: 'bread', kind: 'Editorial', title: 'Six in the morning', note: 'A cookbook cover. We ate the subject.', file: 'smb/smb-cafe-bakery-preorder', side: [1280, 720], crop: [0, 200, 870, 520]},
  {id: 'tulips', kind: 'Editorial', title: 'First tulips', note: 'For a seed catalog. The light lasted four minutes.', file: 'smb/smb-plant-flower-shop', side: [1280, 720], crop: [400, 0, 576, 720]},
  {id: 'fog', kind: 'Rooms', title: 'Guest room, sea fog', note: 'I slept here and did not want to leave.', file: 'smb/smb-bed-and-breakfast', side: [1280, 720], crop: [0, 0, 1280, 720]},
];

interface Session {
  id: string;
  name: string;
  price: string;
  text: string;
  phrase: string;
  usesSaturday: boolean;
}
const SESSIONS: Session[] = [
  {id: 'day', name: 'A whole wedding day', price: '$4,200', text: 'Ten hours, one of me, one of Sol. About 600 finished photographs and a box of prints, five weeks later.', phrase: 'a whole wedding day', usesSaturday: true},
  {id: 'small', name: 'A small wedding', price: '$1,900', text: 'Three hours for the courthouse, the garden, or the kitchen. About 150 photographs, two weeks later.', phrase: 'a small wedding', usesSaturday: true},
  {id: 'portrait', name: 'A portrait', price: '$480', text: 'Ninety minutes at my studio or your house. You choose twelve, and I print one for your wall.', phrase: 'a portrait', usesSaturday: false},
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Every Saturday of 2027. The first is January 2. */
const SATURDAYS = Array.from({length: 52}, (_, i) => {
  const date = new Date(Date.UTC(2027, 0, 2 + i * 7));
  return {index: i, month: date.getUTCMonth(), day: date.getUTCDate()};
});
const TAKEN = [3, 6, 14, 17, 18, 19, 21, 22, 23, 24, 25, 27, 28, 30, 31, 34, 35, 36, 37, 38, 40, 41, 43, 47, 50];
const isTaken = (index: number) => TAKEN.includes(index);
const dateName = (index: number) => \`\${MONTHS[SATURDAYS[index].month]} \${SATURDAYS[index].day}\`;
/** The open Saturdays on either side of a taken one. */
function nearestOpen(index: number) {
  const before = SATURDAYS.filter(x => x.index < index && !isTaken(x.index)).pop();
  const after = SATURDAYS.find(x => x.index > index && !isTaken(x.index));
  return [before, after].filter(x => x !== undefined).map(x => x.index);
}

// ============= THEME =============

const theme = {
  '--color-accent': 'light-dark(#151314, #F3EFEA)',
  '--color-text-accent': 'light-dark(#151314, #F3EFEA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #151314)',
  '--color-accent-muted': 'light-dark(rgba(21, 19, 20, 0.08), rgba(243, 239, 234, 0.14))',
  '--color-neutral': 'light-dark(rgba(21, 19, 20, 0.06), rgba(243, 239, 234, 0.1))',
  '--color-background-body': 'light-dark(#FFFFFF, #131112)',
  '--color-background-surface': 'light-dark(#FFFFFF, #3A3536)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D1A1B)',
  '--color-text-primary': 'light-dark(#151314, #F3EFEA)',
  '--color-text-secondary': 'light-dark(#625C5D, #ABA3A1)',
  '--color-border': 'light-dark(rgba(21, 19, 20, 0.18), rgba(243, 239, 234, 0.2))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '2px',
  '--text-body-size': '16px',
  '--text-label-size': '15px',
  '--text-supporting-size': '14px',
  '--ic-red': 'light-dark(#C81E2B, #FF5A5F)',
  '--ic-film': 'light-dark(#151314, #050404)',
  '--ic-hole': 'light-dark(#FFFFFF, #4A4445)',
  '--ic-blank': 'light-dark(#EDE7DF, #D8CFC4)',
  '--ic-letter': 'light-dark(#F5F2EE, #1D1A1B)',
} as CSSProperties;

const DIDONE = 'Didot, "Bodoni 72", "Bodoni MT", "Bodoni Moda", "Playfair Display", Georgia, serif';
const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1023px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '27px'},
  wrap: {maxWidth: 1360, marginInline: 'auto', paddingInline: {default: 48, [PHONE]: 20}},
  btn: {paddingInline: 24},

  hero: {position: 'relative', height: {default: '100dvh', [PHONE]: '88dvh'}, minHeight: 560, maxHeight: 1100, overflow: 'hidden', display: 'flex', flexDirection: 'column', backgroundColor: '#241A24'},
  heroArt: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', objectFit: 'cover', objectPosition: {default: '50% 30%', [PHONE]: '33% 50%'}},
  heroShade: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(18, 10, 20, 0.76), rgba(18, 10, 20, 0.62) 72px, rgba(18, 10, 20, 0) 190px, rgba(18, 10, 20, 0) 44%, rgba(18, 10, 20, 0.7) 70%, rgba(18, 10, 20, 0.9))'},
  header: {position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: {default: 28, [PHONE]: 16}, height: 88, width: '100%', boxSizing: 'border-box', color: '#FFFFFF'},
  brand: {marginInlineEnd: 'auto', fontFamily: DIDONE, fontSize: 25, letterSpacing: '0.01em', whiteSpace: 'nowrap'},
  navLink: {minHeight: 44, color: '#FFFFFF', fontSize: 16, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 6},
  hideOnPhone: {display: {default: 'inline-block', [PHONE]: 'none'}},
  heroWords: {position: 'relative', zIndex: 1, width: '100%', boxSizing: 'border-box', marginBlockStart: 'auto', paddingBlockEnd: {default: 52, [PHONE]: 32}},
  h1: {margin: 0, color: '#FFFFFF', fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 86, [NARROW]: 64, [PHONE]: 44}, lineHeight: {default: '88px', [NARROW]: '68px', [PHONE]: '48px'}, letterSpacing: '-0.02em', maxWidth: 1100, textWrap: 'balance'},

  section: {paddingBlock: {default: 110, [PHONE]: 68}},
  h2: {margin: 0, fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 58, [PHONE]: 38}, lineHeight: {default: '62px', [PHONE]: '43px'}, letterSpacing: '-0.015em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 34, [PHONE]: 27}, lineHeight: {default: '40px', [PHONE]: '33px'}, letterSpacing: '-0.01em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '25px'},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--ic-red)', outlineOffset: 3},

  workHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBlockEnd: 36},
  kinds: {width: {default: 'auto', [PHONE]: '100%'}},
  kind: {paddingInline: {default: 16, [PHONE]: 5}, fontSize: {default: 15, [PHONE]: 14}, flexGrow: {default: 0, [PHONE]: 1}, flexShrink: 0, flexBasis: 'auto'},
  wall: {columnCount: {default: 3, [NARROW]: 2}, columnGap: {default: 20, [PHONE]: 10}},
  frame: {display: 'block', width: '100%', breakInside: 'avoid', marginBlockEnd: {default: 20, [PHONE]: 10}, position: 'relative', overflow: 'hidden'},
  print: {display: 'block', position: 'relative', overflow: 'hidden', width: '100%'},
  photo: {position: 'absolute', maxWidth: 'none', display: 'block'},
  caption: {position: 'absolute', insetInline: 0, bottom: 0, paddingBlock: '60px 18px', paddingInline: 20, color: '#FFFFFF', fontFamily: DIDONE, fontSize: 22, lineHeight: '27px', backgroundImage: 'linear-gradient(rgba(11, 7, 9, 0), rgba(11, 7, 9, 0.72))', opacity: {default: 0, ':is(button:hover *)': 1, ':is(button:focus-visible *)': 1}, transitionProperty: 'opacity', transitionDuration: '0.2s', display: {default: 'block', [PHONE]: 'none'}},

  box: {colorScheme: 'dark', backgroundColor: '#0E0B0C', color: '#F3EFEA'},
  boxIn: {display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', height: '100dvh', boxSizing: 'border-box', padding: {default: 28, [PHONE]: 14}, gap: 18, outlineStyle: 'none'},
  boxTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 16, color: '#ABA3A1'},
  boxPhoto: {containerType: 'size', minHeight: 0, display: 'grid', placeItems: 'center'},
  boxFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 16},
  boxTitle: {margin: 0, color: '#F3EFEA', fontFamily: DIDONE, fontWeight: 400, fontSize: {default: 32, [PHONE]: 25}, lineHeight: {default: '38px', [PHONE]: '30px'}},
  boxNote: {margin: 0, color: '#ABA3A1', fontSize: 16},
  boxActs: {display: 'flex', gap: 8, alignItems: 'center'},
  light: {color: '#F3EFEA', backgroundColor: {default: 'rgba(243, 239, 234, 0.14)', ':hover': 'rgba(243, 239, 234, 0.24)'}, paddingInline: 20},
  round: {color: '#F3EFEA', backgroundColor: {default: 'rgba(243, 239, 234, 0.14)', ':hover': 'rgba(243, 239, 234, 0.24)'}},

  rows: {marginBlockStart: 40, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-text-primary)'},
  row: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 5fr) 150px 150px', [NARROW]: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 32, rowGap: 14, alignItems: 'center', paddingBlock: 32, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  rowText: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, gridRow: {default: 'auto', [NARROW]: '2'}},
  price: {fontFamily: DIDONE, fontSize: {default: 34, [PHONE]: 27}, lineHeight: '40px', textAlign: 'end', fontVariantNumeric: 'lining-nums'},
  rowAct: {display: 'flex', justifyContent: {default: 'end', [NARROW]: 'start'}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},

  yearHead: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 24, alignItems: 'end', marginBlockEnd: 36},
  sheet: {display: 'grid', gridTemplateColumns: {default: 'repeat(13, minmax(0, 1fr))', [NARROW]: 'repeat(9, minmax(0, 1fr))', [PHONE]: 'repeat(5, minmax(0, 1fr))'}, rowGap: 14, marginInline: {default: 0, [PHONE]: -20}},
  neg: {position: 'relative', display: 'block', height: {default: 92, [PHONE]: 88}, paddingBlock: 14, paddingInline: 3, backgroundColor: 'var(--ic-film)', backgroundImage: 'radial-gradient(circle, transparent 0 0)', textAlign: 'center'},
  holes: {position: 'absolute', insetInline: 0, height: 6, backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 5px, var(--ic-hole) 5px 13px, transparent 13px 18px)', opacity: 0.85},
  holesTop: {top: 4},
  holesEnd: {bottom: 4},
  pane: {display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', borderRadius: 2, fontSize: 14, lineHeight: '17px', fontVariantNumeric: 'tabular-nums'},
  paneOpen: {backgroundColor: 'var(--ic-blank)', color: '#151314'},
  paneTaken: {backgroundImage: 'linear-gradient(160deg, #5B4A3F, #241B1C 70%)', color: '#B9AFAA'},
  paneDay: {fontFamily: DIDONE, fontSize: 25, lineHeight: '27px', fontVariantNumeric: 'lining-nums'},
  pencil: {position: 'absolute', top: -8, bottom: -8, insetInline: -7, width: 'calc(100% + 14px)', height: 'calc(100% + 16px)', zIndex: 1, pointerEvents: 'none', overflow: 'visible'},
  answer: {marginBlockStart: 32, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20, minHeight: 52},
  answerText: {margin: 0, fontFamily: DIDONE, fontSize: {default: 28, [PHONE]: 23}, lineHeight: {default: '36px', [PHONE]: '30px'}, maxWidth: 780},

  letterBand: {backgroundColor: 'var(--ic-letter)'},
  letter: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 88, [NARROW]: 40}, alignItems: 'start'},
  words: {marginBlock: '28px 0', fontFamily: DIDONE, fontSize: {default: 34, [PHONE]: 25}, lineHeight: {default: '48px', [PHONE]: '36px'}},
  fill: {color: 'var(--ic-red)'},
  form: {display: 'flex', flexDirection: 'column', gap: 20},
  footer: {paddingBlock: 40},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12},
});

/** One finished print: the photograph, cropped the way it was printed. */
function Print({photo, isLarge}: {photo: Photo; isLarge?: boolean}) {
  const [left, top, w, h] = photo.crop;
  const frame: CSSProperties = {aspectRatio: \`\${w} / \${h}\`, width: isLarge ? \`min(100cqw, calc(100cqh * \${w / h}))\` : undefined};
  const place: CSSProperties = {width: \`\${(photo.side[0] / w) * 100}%\`, height: \`\${(photo.side[1] / h) * 100}%\`, left: \`\${(-left / w) * 100}%\`, top: \`\${(-top / h) * 100}%\`};
  return (
    <span {...stylex.props(s.print)} style={frame}>
      <img src={photoOf(photo.file)} alt={\`\${photo.title}. \${photo.note}\`} {...stylex.props(s.photo)} style={place} />
    </span>
  );
}

// ============= PAGE =============

export default function SmbPhotographerPortfolio() {
  const [kind, setKind] = useState<Kind | 'All'>('All');
  const [openId, setOpenId] = useState<string | null>(null);
  const [likedId, setLikedId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState('day');
  const [picked, setPicked] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [extra, setExtra] = useState('');
  const [isTried, setTried] = useState(false);
  const [isSent, setSent] = useState(false);
  const workRef = useRef<HTMLElement>(null);
  const priceRef = useRef<HTMLElement>(null);
  const yearRef = useRef<HTMLElement>(null);
  const letterRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const shown = PHOTOS.filter(p => kind === 'All' || p.kind === kind);
  const openIndex = shown.findIndex(p => p.id === openId);
  const open = shown[openIndex];
  const step = (by: number) => {
    if (openIndex >= 0) setOpenId(shown[(openIndex + by + shown.length) % shown.length].id);
  };
  const session = SESSIONS.find(x => x.id === sessionId) ?? SESSIONS[0];
  const liked = PHOTOS.find(p => p.id === likedId);
  const isPickedTaken = picked !== null && isTaken(picked);
  const isPickedOpen = picked !== null && !isPickedTaken;
  const others = picked !== null && isPickedTaken ? nearestOpen(picked) : [];
  const hasMail = email.includes('@');
  const send = () => {
    setTried(true);
    if (name.trim() && hasMail) setSent(true);
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <section {...stylex.props(s.hero)}>
        <img src={COVER} alt="A couple laughing on a windy hillside at sunset, her veil blown out behind them" {...stylex.props(s.heroArt)} />
        <div {...stylex.props(s.heroShade)} />
        <header {...stylex.props(s.wrap, s.header)}>
          <span {...stylex.props(s.brand)}>Ines Calloway</span>
          <button type="button" onClick={() => go(workRef)} {...stylex.props(s.tap, s.navLink, s.hideOnPhone)}>
            Work
          </button>
          <button type="button" onClick={() => go(priceRef)} {...stylex.props(s.tap, s.navLink, s.hideOnPhone)}>
            Prices
          </button>
          <button type="button" onClick={() => go(yearRef)} {...stylex.props(s.tap, s.navLink)}>
            Open dates
          </button>
        </header>
        <div {...stylex.props(s.wrap, s.heroWords)}>
          <h1 {...stylex.props(s.h1)}>Photographs for people who hate being photographed</h1>
        </div>
      </section>

      <main>
        <section ref={workRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.workHead)}>
            <h2 {...stylex.props(s.h2)}>Twelve from last year</h2>
            <SegmentedControl label="Kind of work" xstyle={s.kinds} value={kind} onChange={value => setKind(value as Kind | 'All')}>
              <SegmentedControlItem xstyle={s.kind} value="All" label="All" />
              <SegmentedControlItem xstyle={s.kind} value="Weddings" label="Weddings" />
              <SegmentedControlItem xstyle={s.kind} value="Portraits" label="Portraits" />
              <SegmentedControlItem xstyle={s.kind} value="Rooms" label="Rooms" />
              <SegmentedControlItem xstyle={s.kind} value="Editorial" label="Editorial" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.wall)}>
            {shown.map(photo => (
              <button key={photo.id} type="button" aria-label={\`Open \${photo.title}\`} onClick={() => setOpenId(photo.id)} {...stylex.props(s.tap, s.frame)}>
                <Print photo={photo} />
                <span {...stylex.props(s.caption)}>{photo.title}</span>
              </button>
            ))}
          </div>
        </section>

        <section ref={priceRef} {...stylex.props(s.wrap)}>
          <h2 {...stylex.props(s.h2)}>What it costs</h2>
          <div {...stylex.props(s.rows)}>
            {SESSIONS.map(item => {
              const isOn = item.id === sessionId;
              return (
                <article key={item.id} {...stylex.props(s.row)}>
                  <h3 {...stylex.props(s.h3)}>{item.name}</h3>
                  <p {...stylex.props(s.quiet, s.rowText)}>{item.text}</p>
                  <div {...stylex.props(s.price)}>{item.price}</div>
                  <div {...stylex.props(s.rowAct)}>
                    <Button
                      variant={isOn ? 'primary' : 'secondary'}
                      xstyle={s.btn}
                      label={isOn ? \`\${item.name}, chosen\` : \`Choose \${item.name.toLowerCase()}\`}
                      onClick={() => {
                        setSessionId(item.id);
                        go(item.usesSaturday ? yearRef : letterRef);
                      }}>
                      {isOn ? 'Chosen' : 'Choose'}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section ref={yearRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.yearHead)}>
            <h2 {...stylex.props(s.h2)}>I have 52 Saturdays in 2027, and {52 - TAKEN.length} are still blank</h2>
            <p {...stylex.props(s.quiet)}>Pale frames are open and dark ones are taken. Circle one. Weekdays are almost always free, so just ask.</p>
          </div>
          <div role="group" aria-label="Saturdays in 2027" {...stylex.props(s.sheet)}>
            {SATURDAYS.map(x => {
              const isGone = isTaken(x.index);
              const isOn = picked === x.index;
              return (
                <button key={x.index} type="button" aria-pressed={isOn} aria-label={\`\${dateName(x.index)}, \${isGone ? 'taken' : 'open'}\`} onClick={() => setPicked(isOn ? null : x.index)} {...stylex.props(s.tap, s.neg)}>
                  <span {...stylex.props(s.holes, s.holesTop)} />
                  <span {...stylex.props(s.pane, isGone ? s.paneTaken : s.paneOpen)}>
                    <span>{MONTHS[x.month].slice(0, 3)}</span>
                    <span {...stylex.props(s.paneDay)}>{x.day}</span>
                  </span>
                  <span {...stylex.props(s.holes, s.holesEnd)} />
                  {isOn && (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.pencil)}>
                      <path d="M62 5 C24 -2 4 22 5 52 C6 84 30 99 58 95 C88 91 98 66 94 40 C90 14 66 2 38 9 M44 12 C70 2 94 18 97 44" fill="none" stroke="#E02733" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
          <div aria-live="polite" {...stylex.props(s.answer)}>
            {picked === null && <p {...stylex.props(s.quiet)}>Nothing circled yet.</p>}
            {isPickedOpen && picked !== null && (
              <>
                <p {...stylex.props(s.answerText)}>{dateName(picked)} is yours to ask for.</p>
                <Button variant="primary" size="lg" xstyle={s.btn} label="Put it in the letter" onClick={() => go(letterRef)} />
              </>
            )}
            {isPickedTaken && picked !== null && (
              <>
                <p {...stylex.props(s.answerText)}>Someone has {dateName(picked)}. The closest I can do:</p>
                {others.map(i => (
                  <Button key={i} variant="secondary" size="lg" xstyle={s.btn} label={dateName(i)} onClick={() => setPicked(i)} />
                ))}
              </>
            )}
          </div>
        </section>

        <section ref={letterRef} {...stylex.props(s.letterBand)}>
          <div {...stylex.props(s.wrap, s.section, s.letter)}>
            <div>
              <h2 {...stylex.props(s.h2)}>{isSent ? 'Thank you. I read these myself.' : 'Your letter, mostly written'}</h2>
              <p {...stylex.props(s.words)}>
                Dear Ines, my name is <span {...stylex.props(s.fill)}>{name.trim() || 'still blank'}</span> and I am asking about <span {...stylex.props(s.fill)}>{session.phrase}</span>
                {session.usesSaturday ? (
                  <>
                    {' '}
                    on <span {...stylex.props(s.fill)}>{isPickedOpen && picked !== null ? dateName(picked) : 'a date we can talk about'}</span>
                  </>
                ) : (
                  <> on any weekday</>
                )}
                .{liked ? \` I keep going back to “\${liked.title}”.\` : ''} {extra.trim()}
              </p>
            </div>
            {isSent ? (
              <div role="status" {...stylex.props(s.form)}>
                <p {...stylex.props(s.answerText)}>I will write back to {email.trim()} within two days, with a yes or with another date.</p>
                <Button variant="secondary" xstyle={s.btn} label="Change the letter" onClick={() => setSent(false)} style={{alignSelf: 'start'}} />
              </div>
            ) : (
              <div {...stylex.props(s.form)}>
                <TextInput label="Your name" size="lg" value={name} onChange={setName} autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'Please sign it'} : undefined} />
                <TextInput label="Email" type="email" size="lg" value={email} onChange={setEmail} autoComplete="email" status={isTried && !hasMail ? {type: 'error', message: 'I need somewhere to reply'} : undefined} />
                <TextArea label="Anything else" isOptional rows={3} value={extra} onChange={setExtra} placeholder="Where it is, who is coming, what you dread" />
                <Button variant="primary" size="lg" width="100%" label="Send the letter" onClick={send} />
              </div>
            )}
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.quiet)}>Ines Calloway, 9 Tannery Row, Hudson, New York</p>
          <p {...stylex.props(s.quiet)}>(518) 555-0167, ines@calloway.example</p>
        </div>
      </footer>

      <Dialog isOpen={open !== undefined} onOpenChange={isOpen => !isOpen && setOpenId(null)} variant="fullscreen" padding={0} xstyle={s.box} aria-label={open ? open.title : 'Photograph'}>
        {open && (
          <div
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'ArrowRight') step(1);
              if (e.key === 'ArrowLeft') step(-1);
            }}
            {...stylex.props(s.boxIn)}>
            <div {...stylex.props(s.boxTop)}>
              <span>
                {openIndex + 1} of {shown.length}
              </span>
              <IconButton variant="ghost" xstyle={s.round} label="Close" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={() => setOpenId(null)} />
            </div>
            <div {...stylex.props(s.boxPhoto)}>
              <Print photo={open} isLarge />
            </div>
            <div {...stylex.props(s.boxFoot)}>
              <div>
                <h2 {...stylex.props(s.boxTitle)}>{open.title}</h2>
                <p {...stylex.props(s.boxNote)}>{open.note}</p>
              </div>
              <div {...stylex.props(s.boxActs)}>
                <Button
                  variant="ghost"
                  xstyle={s.light}
                  label="Mention it in my letter"
                  onClick={() => {
                    setLikedId(open.id);
                    setOpenId(null);
                    window.setTimeout(() => go(letterRef), 60);
                  }}
                />
                <IconButton variant="ghost" xstyle={s.round} label="Previous photograph" icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />} onClick={() => step(-1)} />
                <IconButton variant="ghost" xstyle={s.round} label="Next photograph" icon={<Icon icon={ArrowRightIcon} size="md" color="inherit" />} onClick={() => step(1)} />
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};