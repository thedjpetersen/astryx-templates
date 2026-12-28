var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * E-Signature Envelope: a lease, three people, and who has to sign where.
 *
 * Frame: LayoutHeader (document, how much is done, the next thing to do) |
 * start 148: page thumbnails | center: real pages on a desk | end 336: the
 * signing order, what the current person still owes, and everything that happened.
 *
 * Two modes over one document. Editing: pick a tag and put it on a paragraph,
 * drag tags around, change the order. Signing: walk from tag to tag. A signature
 * is typed or drawn once, then stamps every place that asks for it.
 *
 * Responsive contract:
 * - >1180px: thumbnails, pages, panel.
 * - 861-1180px: the thumbnails go.
 * - <=860px: the panel opens from the faces in the header; pages use the full
 *   width and lose their fixed height, so the text stays readable.
 *
 * Container policy: paper is the only card. Tags stick out past its edge.
 *
 * Color policy: tokens for the frame. Paper and ink look like paper and ink in
 * both schemes. One tint for each person.
 *
 * Fixture policy: fixed text and times. Letterforms come from
 * Dr. A. V. Hershey's script font (US National Bureau of Standards), redrawn
 * here as a pen line.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowDownIcon, ArrowUpIcon, CalendarIcon, CheckIcon, PenLineIcon, Trash2Icon, TypeIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Cut = 'short' | 'bob' | 'bun' | 'curly' | 'long';

/** A small drawn portrait, so people are told apart by more than initials. */
function portrait(back: string, skin: string, hair: string, shirt: string, cut: Cut): string {
  const behind =
    cut === 'long'
      ? \`<path d="M10 18a10 10 0 0 1 20 0v13H10z" fill="\${hair}"/>\`
      : cut === 'bob'
        ? \`<path d="M10.5 18a9.5 9.5 0 0 1 19 0v6a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z" fill="\${hair}"/>\`
        : cut === 'bun'
          ? \`<circle cx="20" cy="6.5" r="4" fill="\${hair}"/>\`
          : cut === 'curly'
            ? \`<g fill="\${hair}"><circle cx="13" cy="13" r="5"/><circle cx="20" cy="10" r="6"/><circle cx="27" cy="13" r="5"/><circle cx="11.5" cy="19" r="3.5"/><circle cx="28.5" cy="19" r="3.5"/></g>\`
            : '';
  const front = cut === 'curly' ? '' : \`<path d="M12.3 18.5c-.6-6.5 3-9.7 7.7-9.7s8.3 3.2 7.7 9.7c-1.2-3-3-4.6-5-5-3.2 1.6-7.4 1-8.4 1.2-1 .8-1.7 2.2-2 3.8z" fill="\${hair}"/>\`;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/>\${behind}<path d="M6 41c0-8.5 6-12 14-12s14 3.5 14 12z" fill="\${shirt}"/><path d="M16.5 23h7v6.5a3.5 3.5 0 0 1-7 0z" fill="\${skin}"/><ellipse cx="20" cy="18.5" rx="7.2" ry="8.3" fill="\${skin}"/>\${front}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

type PersonId = 'maya' | 'dana' | 'theo';

const PEOPLE: Record<PersonId, {name: string; role: string; src: string; tint: string; ink: string}> = {
  maya: {name: 'Maya Chen', role: 'Agent', src: portrait('#CFEBDD', '#F0C9A4', '#17181C', '#1F7A55', 'bob'), tint: '#BFE6D2', ink: '#14573C'},
  dana: {name: 'Dana Whitfield', role: 'Tenant', src: portrait('#FFE59A', '#C98F63', '#2A1C14', '#A86A00', 'curly'), tint: '#FFDD66', ink: '#5B4200'},
  theo: {name: 'Theo Lindqvist', role: 'Owner', src: portrait('#D3DEFF', '#F2CDB0', '#B9772F', '#2F55D4', 'short'), tint: '#BFD0FF', ink: '#1E3A94'},
};

type Kind = 'signature' | 'initials' | 'date';

const KINDS: {id: Kind; name: string; tag: string; icon: typeof PenLineIcon}[] = [
  {id: 'signature', name: 'Signature', tag: 'Sign', icon: PenLineIcon},
  {id: 'initials', name: 'Initials', tag: 'Initial', icon: TypeIcon},
  {id: 'date', name: 'Date', tag: 'Date', icon: CalendarIcon},
];

interface Clause {
  id: string;
  title: string;
  text: string;
  /** The signature page: whose block this is. */
  who?: PersonId;
}

const PAGES: Clause[][] = [
  [
    {id: 'c1', title: '1. The studio', text: 'Theo Lindqvist rents the studio at 214 Alder Street, Unit 3B, to Dana Whitfield. The rent includes the desk, the two shelves and the kiln in the back room.'},
    {id: 'c2', title: '2. How long', text: 'The lease starts on August 1, 2026 and ends on July 31, 2027. If both people want to go on after that, they sign a new lease before June 1.'},
    {id: 'c3', title: '3. Rent', text: 'Rent is $1,640 a month, paid by the first. If it is more than five days late, Theo may add $40 once. Heat and water are included. Dana pays for electricity.'},
    {id: 'c4', title: '4. Deposit', text: 'Dana pays a deposit of $1,640 before moving in. Theo returns it within 14 days of the last day, less the cost of any damage, with a photo and a receipt for each repair.'},
  ],
  [
    {id: 'c5', title: '5. Repairs', text: 'Theo fixes the roof, the windows, the heat and the kiln within seven days of hearing about a problem. Dana replaces bulbs and keeps the drain clear of clay.'},
    {id: 'c6', title: '6. Noise and guests', text: 'The building is quiet from 10 PM to 7 AM. Dana may hold classes of up to eight people, and tells the neighbors a day ahead.'},
    {id: 'c7', title: '7. Coming in', text: 'Theo gives a day of notice before entering, except when there is water, smoke or fire. Dana may say no to a time once, and then offers another.'},
    {id: 'c8', title: '8. Leaving early', text: 'Either person can end the lease with 60 days of notice in writing. If Dana leaves early, the deposit cannot be used as the last month of rent.'},
  ],
  [
    {id: 'c9', title: 'Maya Chen, agent', text: '', who: 'maya'},
    {id: 'c10', title: 'Dana Whitfield, tenant', text: '', who: 'dana'},
    {id: 'c11', title: 'Theo Lindqvist, owner', text: '', who: 'theo'},
  ],
];

interface Tag {
  id: string;
  clause: string;
  kind: Kind;
  who: PersonId;
  /** Set once it is filled in: the time it happened. */
  at: string | null;
}

const TAGS: Tag[] = [
  {id: 'f1', clause: 'c4', kind: 'initials', who: 'dana', at: '9:38 AM'},
  {id: 'f2', clause: 'c6', kind: 'initials', who: 'dana', at: '9:40 AM'},
  {id: 'f3', clause: 'c8', kind: 'initials', who: 'dana', at: '9:41 AM'},
  {id: 'f4', clause: 'c8', kind: 'initials', who: 'theo', at: null},
  {id: 'f5', clause: 'c9', kind: 'signature', who: 'maya', at: '8:02 AM'},
  {id: 'f6', clause: 'c9', kind: 'date', who: 'maya', at: '8:02 AM'},
  {id: 'f7', clause: 'c10', kind: 'signature', who: 'dana', at: null},
  {id: 'f8', clause: 'c10', kind: 'date', who: 'dana', at: null},
  {id: 'f9', clause: 'c11', kind: 'signature', who: 'theo', at: null},
  {id: 'f10', clause: 'c11', kind: 'date', who: 'theo', at: null},
];

interface Happening {
  id: string;
  who: PersonId;
  what: string;
  time: string;
}

const HISTORY: Happening[] = [
  {id: 'h5', who: 'dana', what: 'initialed page 2 again', time: '9:41 AM'},
  {id: 'h4', who: 'dana', what: 'initialed page 2', time: '9:40 AM'},
  {id: 'h3', who: 'dana', what: 'initialed page 1', time: '9:38 AM'},
  {id: 'h2', who: 'dana', what: 'opened it', time: '9:36 AM'},
  {id: 'h1', who: 'maya', what: 'signed and sent it', time: '8:02 AM'},
];

const TODAY = 'June 30, 2026';

const pageOf = (clause: string): number => PAGES.findIndex(page => page.some(item => item.id === clause)) + 1;
/** The last page has room for names. Elsewhere, tags are small. */
function isSignaturePage(tag: Tag): boolean {
  return pageOf(tag.clause) === PAGES.length;
}
const firstName = (who: PersonId): string => PEOPLE[who].name.split(' ')[0];
const kindOf = (kind: Kind) => KINDS.find(item => item.id === kind) ?? KINDS[0];
/** The clock moves a minute with each thing that happens. */
const clock = (count: number): string => \`\${9 + Math.floor((41 + count) / 60)}:\${String((41 + count) % 60).padStart(2, '0')} AM\`;

// ============= INK =============

type Point = [number, number];

/** Width, then strokes. Two letters a point, counted from "P". */
const LETTERS: Record<string, [number, string]> = {
  A: [20, 'PYRXUUXQ\\\\J_D_Y^V\\\\SZQWOUOTPTRUTWVZX]YbY'],
  B: [23, ']F^G^J]N\\\\Q[SYVWXUYTYSXSUTPUMVKXHZF\\\\E_DbDdEeGeIdKcLaM^N ]N^NaObPcRcUbWaX_Y\\\\YZXYV'],
  C: [20, '\\\\J\\\\K]L_LaKbIbGaE_D\\\\DYEWGUJTLSPSTTWUXWYYY\\\\X^V_T'],
  D: [23, ']D[EZGYKXQWTVVTXRYPYOXOVPURUTVVXYY\\\\Y_XaVcRdMdIcFbE\`D]D[F[H\\\\K^N\`PcReS'],
  E: [20, '^H^I_JaJbIbGaE^DZDWEVGVJWLXM[NXNUOTPSRSUTWUXXY[Y^X\`VaT'],
  F: [20, 'ZJXJVIUGVEYD\\\\D\`EcEeD \`E^L\\\\RZVXXVYTYRXQVQTRSTSVT YNbN'],
  G: [23, 'PYRXVTYOZL[H[EZDYDXEWGWJXLZM^MaLbKcIcObTaV_X\\\\YXYUXSVRTRR'],
  H: [24, 'WKUJTHTGUEWDXDZE[G[IZMXSVWTYRYQXQV WP\`MbLeJgHhFhEgDfDdFbJ\`P_U_X\`YaYcXdWfT'],
  I: [17, '^T\\\\RZOYMXJXGYEZD\\\\D]E^G^J]O[TZVXXVYTYRXQVQTRSTSVT'],
  J: [15, 'Z\\\\XYVTUNUHVEXDZD[E\\\\H\\\\K[PXYV_UbTdReQdQbR_T\\\\VZYX]V'],
  K: [24, 'WKUJTHTGUEWDXDZE[G[IZMXSVWTYRYQXQV hGhEgDfDdEbG\`J^L\\\\MZM \\\\M]O]V^X_Y\`YbXcWeT'],
  L: [19, 'TPVPZO]M_K\`I\`F_D]D\\\\E[GZLYQXTWVUXSYQYPXPVQUSUUVXX[Y]Y\`XbV'],
  M: [33, 'UKSJRHRGSEUDVDXEYGYIXNWRUY WRZJ\\\\F]E_D\`DbEcGcIbNaR_Y aRdJfFgEiDjDlEmGmIlNjUjXkYlYnXoWqT'],
  N: [24, 'UKSJRHRGSEUDVDXEYGYIXNWRUY WRZJ\\\\F]E_DaDcEdGdIcNaUaXbYcYeXfWhT'],
  O: [21, '\\\\DYEWGUJTLSPSTTWUXWYYY\\\\X^V\`SaQbMbIaF\`E^D\\\\DZFZI[L]O_QbSdT'],
  P: [25, ']F^G^J]N\\\\Q[SYVWXUYTYSXSUTPUMVKXHZF\\\\E_DdDfEgFhHhKgMfNdOaO_N^M'],
  Q: [22, ']J\\\\L[MYNWNVLVJWGYE\\\\D_DaEbGbKaN_Q[UXWVXSYQYPXPVQUSUUVXX[Y^YaXcV'],
  R: [25, ']F^G^J]N\\\\Q[SYVWXUYTYSXSUTPUMVKXHZF\\\\E_DcDeEfFgHgKfMeNcO\`O]N^O_Q_V\`XbYdXeWgT'],
  S: [20, 'PYRXTVWRYO[K\\\\H\\\\E[DZDYEXGXIYK[M^O\`QaSaU\`W_X\\\\YXYUXSVRTRR'],
  T: [19, 'ZJXJVIUGVEYD\\\\D\`EcEeD \`E^L\\\\RZVXXVYTYRXQVQTRSTSVT'],
  U: [24, 'UKSJRHRGSEUDVDXEYGYIXMWPVTVVWXYY[Y]X^W\`ScKeD cKbOaUaXbYcYeXfWhT'],
  V: [23, 'UKSJRHRGSEUDVDXEYGYIXMWPVTVWWYYY[X^U\`RbNcKdGdEcDbDaE\`G\`IaLcNeO'],
  W: [28, 'UKSJRHRGSEUDVDXEYGYJXY bDXY bD\`Y nDlEiHfLcR\`Y'],
  X: [24, 'XJVJUIUGVEXDZD\\\\E]G]J[S[V\\\\X^Y\`YbXcVcTbS\`S gGgEfDdDbE\`G^JZSXVVXTYRYQXQV'],
  Y: [23, 'UKSJRHRGSEUDVDXEYGYIXMWPVTVVWXXYZY\\\\X^V\`SaQcK eDcK\`U^[\\\\\`ZdXeWdWbX_Z\\\\]Y\`WeT'],
  Z: [21, ']J\\\\L[MYNWNVLVJWGYE\\\\D_DaEbGbKaN_R\\\\UXXVYSYRXRVSUVUXVYWZYZ\\\\Y_XaVdTeSdSbT_V\\\\YY\\\\WbT'],
  a: [16, 'YSXQVPTPRQQRPTPVQXSYUYWXXVZPYUYXZY[Y]X^W\`T'],
  b: [14, 'PTRQULVJWGWEVDTESGRKQRQXRYSYUXWVXSXPYTZU\\\\U^T'],
  c: [11, 'WRWQVPTPRQQRPTPVQXSYVYYW[T'],
  d: [16, 'YSXQVPTPRQQRPTPVQXSYUYWXXV^D ZPYUYXZY[Y]X^W\`T'],
  e: [10, 'QWSVTUUSUQTPSPQQPSPVQXSYUYWXXWZT'],
  f: [8, 'PTTOVLWJXGXEWDUETGROOXL_KbKdLeNdOaPXQYSYUXVWXT'],
  g: [15, 'YSXQVPTPRQQRPTPVQXSYUYWXXW ZPXWTbSdQePdPbQ_T\\\\WZYY\\\\W_T'],
  h: [15, 'PTRQULVJWGWEVDTESGRKQQPY PYQVRTTQVPXPYQYSXVXXYYZY\\\\X]W_T'],
  i: [7, 'SKSLTLTKSK PTRPPVPXQYRYTXUWWT'],
  j: [7, 'SKSLTLTKSK PTRPLbKdIeHdHbI_L\\\\OZQYTWWT'],
  k: [14, 'PTRQULVJWGWEVDTESGRKQQPY PYQVRTTQVPXPYQYSWTTT TTVUWXXYYY[X\\\\W^T'],
  l: [8, 'PTRQULVJWGWEVDTESGRKQRQXRYSYUXVWXT'],
  m: [25, 'PTRQTPUQURTVSY TVUTWQYP[P\\\\Q\\\\R[VZY [V\\\\T^Q\`PbPcQcSbVbXcYdYfXgWiT'],
  n: [18, 'PTRQTPUQURTVSY TVUTWQYP[P\\\\Q\\\\S[V[X\\\\Y]Y_X\`WbT'],
  o: [14, 'VPTPRQQRPTPVQXSYUYWXXWYUYSXQVPUQUSVUXV[V]U^T'],
  p: [15, 'PTRQSORSLe RSSQUPWPYQZSZUYWXXVY RXTYWYZX\\\\W_T'],
  q: [15, 'YSXQVPTPRQQRPTPVQXSYUYWX ZPYSWXT_SbSdTeVdWaWZYY\\\\W_T'],
  r: [13, 'PTRQSOSQVQWRWTVWVXWYXYZX[W]T'],
  s: [11, 'PTRQSOSQUTVVVXTY PXRYVYXXYW[T'],
  t: [9, 'PTRQTM WDQVQXRYTYVXWWYT QLXL'],
  u: [15, 'PTRPPVPXQYSYUXWVYS ZPXVXXYYZY\\\\X]W_T'],
  v: [15, 'PTRPQUQXRYSYVXXVYSYP YPZT[U]U_T'],
  w: [21, 'SPQRPUPWQYSYUXWV YPWVWXXYZY\\\\X^V_S_P _P\`TaUcUeT'],
  x: [16, 'PTRQTPVPWQWXXY[Y^W\`T ]Q\\\\PZPYQUXTYRYQX'],
  y: [15, 'PTRPPVPXQYSYUXWVYS ZPTbSdQePdPbQ_T\\\\WZYY\\\\W_T'],
  z: [14, 'PTRQTPVPXRXTWVUXRYTZU\\\\U_TbSdQePdPbQ_T\\\\WZ[W^T'],
  '.': [10, 'UWTXUYVXUW'],
  '-': [26, 'TPfP'],
  "'": [11, 'XFWEXDYEYFXHVJ'],
};

/** Straight pen, a leaning pen, and a quick wide one. */
const HANDS = [
  {id: 'round', name: 'Round', lean: 0, spread: 1, weight: 1.9},
  {id: 'quick', name: 'Quick', lean: 0.28, spread: 1.12, weight: 1.5},
  {id: 'bold', name: 'Bold', lean: 0.1, spread: 0.94, weight: 2.9},
];

interface Signature {
  hand: string;
  text: string;
  /** Used instead of the letters when it was drawn. */
  drawn: Point[][];
}

function lettersToStrokes(text: string, handId: string): Point[][] {
  const hand = HANDS.find(item => item.id === handId) ?? HANDS[0];
  const strokes: Point[][] = [];
  let x = 0;
  for (const letter of text) {
    const glyph = LETTERS[letter];
    if (!glyph) {
      x += 5;
      continue;
    }
    for (const run of glyph[1].split(' ')) {
      const stroke: Point[] = [];
      for (let i = 0; i < run.length; i += 2) {
        const py = run.charCodeAt(i + 1) - 80;
        stroke.push([(x + run.charCodeAt(i) - 80) * hand.spread - (py - 9) * hand.lean, py]);
      }
      strokes.push(stroke);
    }
    x += glyph[0];
  }
  return strokes;
}

/** Rounds the corners off a stroke. */
function smooth(stroke: Point[]): Point[] {
  if (stroke.length < 3) return stroke;
  const out: Point[] = [];
  for (let i = 0; i < stroke.length - 1; i += 1) {
    const [a, b, c, d] = [stroke[Math.max(0, i - 1)], stroke[i], stroke[i + 1], stroke[Math.min(stroke.length - 1, i + 2)]];
    for (let step = 0; step < 5; step += 1) {
      const t = step / 5;
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  out.push(stroke[stroke.length - 1]);
  return out;
}

/** A pen line: thicker going down, thinner going up, like a real nib. */
function nib(stroke: Point[], weight: number): string {
  const line = smooth(stroke);
  if (line.length < 2) {
    const [x, y] = line[0] ?? [0, 0];
    return \`M\${x - weight / 2} \${y}a\${weight / 2} \${weight / 2} 0 1 0 \${weight} 0a\${weight / 2} \${weight / 2} 0 1 0 \${-weight} 0Z\`;
  }
  const left: string[] = [];
  const right: string[] = [];
  let width = weight * 0.5;
  line.forEach(([x, y], i) => {
    const [px, py] = line[Math.max(0, i - 1)];
    const [nx, ny] = line[Math.min(line.length - 1, i + 1)];
    const length = Math.hypot(nx - px, ny - py) || 1;
    const down = (ny - py) / length;
    const wanted = weight * (0.62 + 0.42 * down);
    width += (wanted - width) * 0.35;
    const taper = Math.min(1, 0.35 + i * 0.2, 0.35 + (line.length - 1 - i) * 0.2);
    const ox = (-(ny - py) / length) * (width * taper) * 0.5;
    const oy = ((nx - px) / length) * (width * taper) * 0.5;
    left.push(\`\${(x + ox).toFixed(2)} \${(y + oy).toFixed(2)}\`);
    right.push(\`\${(x - ox).toFixed(2)} \${(y - oy).toFixed(2)}\`);
  });
  return \`M\${left.join('L')}L\${right.reverse().join('L')}Z\`;
}

function InkLine({strokes, weight, label, height}: {strokes: Point[][]; weight: number; label: string; height: number}) {
  const points = strokes.flat();
  if (points.length === 0) return null;
  const xs = points.map(point => point[0]);
  const ys = points.map(point => point[1]);
  const [left, right, top, bottom] = [Math.min(...xs) - weight, Math.max(...xs) + weight, Math.min(...ys) - weight, Math.max(...ys) + weight];
  return (
    <svg viewBox={\`\${left} \${top} \${right - left} \${bottom - top}\`} height={height} preserveAspectRatio="xMinYMid meet" role="img" aria-label={label} {...stylex.props(s.ink)}>
      {strokes.map((stroke, i) => (
        <path key={i} d={nib(stroke, weight)} fill="#1D2F86" stroke="#1D2F86" strokeWidth={weight * 0.18} strokeLinejoin="round" />
      ))}
    </svg>
  );
}

function SignatureInk({signature, height, isShort = false}: {signature: Signature; height: number; isShort?: boolean}) {
  const strokes = useMemo(() => {
    if (!isShort && signature.drawn.length > 0) return signature.drawn;
    const text = isShort
      ? signature.text
          .split(' ')
          .map(word => word[0] ?? '')
          .join('')
          .toUpperCase()
      : signature.text;
    return lettersToStrokes(text, signature.hand);
  }, [signature, isShort]);
  const isDrawn = !isShort && signature.drawn.length > 0;
  return <InkLine strokes={strokes} weight={isDrawn ? 3.4 : (HANDS.find(hand => hand.id === signature.hand)?.weight ?? 2)} height={height} label={isShort ? \`Initials of \${signature.text}\` : \`Signature of \${signature.text}\`} />;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#23389C, #A9B9FF)',
  '--color-text-accent': 'light-dark(#23389C, #A9B9FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #12183A)',
  '--color-background-body': 'light-dark(#E9E6DF, #1A1917)',
  '--color-background-surface': 'light-dark(#FBFAF7, #232220)',
  '--color-background-card': 'light-dark(#FFFFFF, #2B2A27)',
  '--color-background-popover': 'light-dark(#FFFFFF, #2F2E2A)',
  '--color-text-primary': 'light-dark(#24221D, #EFEDE7)',
  '--color-text-secondary': 'light-dark(#68645A, #ABA79C)',
  '--color-border': 'light-dark(#DFDBD1, #3A3834)',
  '--es-paper': 'light-dark(#FFFFFF, #F1EFE9)',
  '--es-track': 'light-dark(#DFDBD1, #3F3D38)',
  '--es-done': 'light-dark(#1C7A4C, #5CCB93)',
  '--es-lift': 'light-dark(0 1px 2px rgba(60, 50, 30, 0.16), 0 1px 2px rgba(0, 0, 0, 0.5))',
  '--es-far': 'light-dark(0 14px 34px rgba(60, 50, 30, 0.14), 0 14px 34px rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const NARROW = '@media (max-width: 1180px)';
const PHONE = '@media (max-width: 860px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const write = stylex.keyframes({from: {clipPath: 'inset(-20% 100% -20% 0)'}, to: {clipPath: 'inset(-20% -5% -20% 0)'}});
const nudge = stylex.keyframes({'0%': {transform: 'translateX(0)'}, '50%': {transform: 'translateX(5px)'}, '100%': {transform: 'translateX(0)'}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  frame: {backgroundColor: 'var(--color-background-surface)'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  progress: {display: 'flex', alignItems: 'center', gap: 10, marginInlineStart: 6, marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  progressTrack: {position: 'relative', width: 132, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--es-track)', display: {default: 'block', [PHONE]: 'none'}},
  progressFill: (width: string) => ({width}),
  progressFillBase: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 3, backgroundColor: 'var(--es-done)', transitionProperty: 'width', transitionDuration: {default: '0.3s', [STILL]: '0s'}},
  faces: {display: 'flex', padding: 2, borderWidth: 0, borderRadius: 18, backgroundColor: 'transparent', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  face: {marginInlineStart: {default: -8, ':first-child': 0}, borderRadius: 16, boxShadow: '0 0 0 2px var(--color-background-surface)'},

  // ---- thumbnails ----
  thumbs: {display: 'flex', flexDirection: 'column', gap: 16, paddingBlock: 28, paddingInline: 24},
  thumb: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  thumbPaper: {width: 88, height: 114, borderRadius: 3, backgroundColor: 'var(--es-paper)', boxShadow: 'var(--es-lift)'},
  thumbOn: {boxShadow: '0 0 0 2px var(--color-accent)'},

  // ---- desk ----
  desk: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: {default: 32, [PHONE]: 16}, boxSizing: 'border-box', paddingBlock: {default: 32, [PHONE]: 16}, paddingInline: {default: 48, [PHONE]: 12}},
  paper: {
    position: 'relative',
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 680,
    minHeight: {default: 880, [PHONE]: 0},
    paddingBlock: {default: 64, [PHONE]: 28},
    paddingInline: {default: 72, [PHONE]: 22},
    backgroundColor: 'var(--es-paper)',
    color: '#24221D',
    borderRadius: 3,
    boxShadow: 'var(--es-lift), var(--es-far)',
    fontFamily: 'Charter, "Bitstream Charter", Georgia, "Times New Roman", serif',
  },
  paperTitle: {margin: 0, fontFamily: 'inherit', fontSize: 28, lineHeight: '34px', fontWeight: 400, color: '#24221D'},
  paperLead: {margin: 0, marginBlockStart: 8, marginBlockEnd: 24, fontSize: 15, lineHeight: '23px', color: '#5E5A50'},
  pageNumber: {position: {default: 'absolute', [PHONE]: 'static'}, insetBlockEnd: 28, insetInline: 0, marginBlockStart: {default: 0, [PHONE]: 20}, textAlign: 'center', fontSize: 13, lineHeight: '18px', color: '#5E5A50'},
  clause: {position: 'relative', marginInline: -16, paddingBlock: 13, paddingInline: 16, borderRadius: 8, outline: 'none'},
  clauseOpen: {cursor: 'copy', backgroundColor: {default: 'transparent', ':hover': 'rgba(36, 56, 156, 0.07)', ':focus-visible': 'rgba(36, 56, 156, 0.07)'}},
  clauseOver: {backgroundColor: 'rgba(36, 56, 156, 0.12)'},
  clauseTitle: {margin: 0, fontFamily: 'inherit', fontSize: 16, lineHeight: '24px', fontWeight: 700, color: '#24221D'},
  clauseText: {margin: 0, fontSize: 15.5, lineHeight: '25px', textWrap: 'pretty'},
  slots: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: {default: 14, [PHONE]: 8}, marginBlockStart: 10},
  slotsBlock: {justifyContent: 'flex-start', marginBlockStart: 8, gap: {default: 24, [PHONE]: 14}},
  signBlock: {paddingBlock: 18},

  // ---- tags ----
  tag: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    boxSizing: 'border-box',
    height: 44,
    paddingInline: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 7,
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '18px',
    fontWeight: 600,
    outline: {default: 'none', ':focus-visible': '2px solid #23389C'},
    outlineOffset: 2,
  },
  tagInk: (tint: string, ink: string) => ({backgroundColor: tint, borderColor: ink, color: ink}),
  tagActive: {cursor: 'pointer', borderStyle: 'solid', boxShadow: {default: '0 1px 0 rgba(0, 0, 0, 0.18)', ':hover': '0 3px 8px rgba(0, 0, 0, 0.2)'}},
  tagWaiting: {opacity: 0.55, cursor: 'default'},
  tagEdit: {cursor: 'grab'},
  tagPicked: {borderStyle: 'solid', boxShadow: '0 0 0 3px rgba(35, 56, 156, 0.35)'},
  wide: {width: {default: 300, [PHONE]: '100%'}, height: 60},
  mid: {width: {default: 160, [PHONE]: '100%'}, height: 60},
  initials: {width: {default: 104, [PHONE]: 88}, paddingInline: {default: 12, [PHONE]: 9}},
  flag: {
    position: 'absolute',
    insetInlineEnd: 'calc(100% + 10px)',
    display: 'flex',
    alignItems: 'center',
    height: 34,
    paddingInlineStart: 14,
    paddingInlineEnd: 26,
    backgroundColor: '#E8452C',
    color: '#FFFFFF',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    fontWeight: 650,
    whiteSpace: 'nowrap',
    clipPath: 'polygon(0 0, calc(100% - 15px) 0, 100% 50%, calc(100% - 15px) 100%, 0 100%)',
    animationName: {default: nudge, [STILL]: 'none'},
    animationDuration: '1.4s',
    animationIterationCount: 3,
    pointerEvents: 'none',
  },
  flagEnd: {insetInlineEnd: 'auto', insetInlineStart: 'calc(100% + 10px)', paddingInlineStart: 26, paddingInlineEnd: 14, clipPath: 'polygon(15px 0, 100% 0, 100% 100%, 15px 100%, 0 50%)'},
  flagPhone: {position: 'static', display: {default: 'none', [PHONE]: 'flex'}, marginInlineEnd: 'auto'},
  flagDesk: {display: {default: 'flex', [PHONE]: 'none'}},
  signed: {position: 'relative', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: 60, paddingInlineStart: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: '#8D887B', fontSize: 16, lineHeight: '22px'},
  signedShort: {height: 44},
  signedDate: {paddingBlockEnd: 4},
  bracket: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 4, insetBlockEnd: 6, width: 7, borderInlineStartWidth: 1.5, borderBlockStartWidth: 1.5, borderBlockEndWidth: 1.5, borderInlineEndWidth: 0, borderStyle: 'solid', borderColor: '#23389C', borderStartStartRadius: 5, borderEndStartRadius: 5},
  ink: {display: 'block', maxWidth: '100%', overflow: 'visible', marginBlockEnd: 2},
  inkFresh: {animationName: {default: write, [STILL]: 'none'}, animationDuration: '0.7s', animationTimingFunction: 'ease-out'},

  seal: {position: 'absolute', insetInlineEnd: {default: 64, [PHONE]: 20}, insetBlockStart: {default: 44, [PHONE]: 16}, transform: 'rotate(-9deg)'},

  // ---- panel ----
  panel: {paddingBlock: 24, paddingInline: 22, boxSizing: 'border-box'},
  panelBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockEnd: 10},
  sub: {fontSize: 15, lineHeight: '20px'},
  block: {marginBlockStart: 30},
  route: {margin: 0, padding: 0, marginBlockStart: 12, listStyle: 'none'},
  stop: {position: 'relative', display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', paddingBlockEnd: 20},
  stopLine: {position: 'absolute', insetInlineStart: 19, insetBlockStart: 44, insetBlockEnd: 4, width: 2, borderRadius: 1, backgroundColor: 'var(--es-track)'},
  stopLineDone: {backgroundColor: 'var(--es-done)'},
  ringed: {display: 'grid', placeItems: 'center', width: 40, height: 40, position: 'relative'},
  ringSvg: {position: 'absolute', inset: 0},
  stopName: {fontWeight: 600, fontSize: 14.5},
  stopNow: {color: 'var(--color-text-primary)'},
  owes: {gridColumn: '2 / -1', margin: 0, padding: 0, marginBlockStart: 8, listStyle: 'none'},
  owe: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: 'calc(100% + 10px)',
    height: 34,
    marginInline: -10,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  oweOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  push: {marginInlineStart: 'auto'},
  tick: {display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: 9, boxSizing: 'border-box', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'var(--color-background-surface)'},
  tickDone: {backgroundColor: 'var(--es-done)', borderColor: 'var(--es-done)'},
  happening: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, paddingBlock: 9, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  happenings: {margin: 0, padding: 0, marginBlockStart: 8, listStyle: 'none'},
  strong: {fontWeight: 600},

  // ---- tools ----
  tools: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBlockStart: 12},
  tool: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    paddingBlock: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 10,
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '18px',
    cursor: 'grab',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  toolOn: {borderColor: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  forWho: {display: 'flex', gap: 8, marginBlockStart: 12},
  whoButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingInlineStart: 5,
    paddingInlineEnd: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 17,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  moves: {display: 'flex'},
  picked: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockStart: 14, minHeight: 36},

  // ---- signature dialog ----
  dialog: {display: 'flex', flexDirection: 'column', gap: 18, padding: 24},
  dialogTitle: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em'},
  dialogBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  hands: {display: 'flex', flexDirection: 'column', gap: 8},
  hand: {
    display: 'flex',
    alignItems: 'center',
    height: 76,
    paddingInline: 20,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 10,
    backgroundColor: 'var(--es-paper)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  handOn: {borderColor: '#23389C', boxShadow: 'inset 0 0 0 1.5px #23389C'},
  pad: {position: 'relative', height: 236, borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', backgroundColor: 'var(--es-paper)', cursor: 'crosshair', touchAction: 'none', overflow: 'hidden'},
  padSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'},
  padHint: {position: 'absolute', insetInlineStart: 24, insetBlockEnd: 22, fontSize: 14, color: '#6D685C', pointerEvents: 'none'},
  dialogFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.5 18.5c3.5 0 6-9.5 8.4-9.5 2 0-2.6 9.5-.4 9.5 1.7 0 2.6-3.6 4-3.6 1.1 0 .3 3.6 3 3.6" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Thumb({page, tags, isOn, onOpen}: {page: number; tags: Tag[]; isOn: boolean; onOpen: () => void}) {
  const clauses = PAGES[page - 1];
  return (
    <button type="button" aria-label={\`Page \${page}\`} aria-current={isOn ? 'page' : undefined} onClick={onOpen} {...stylex.props(s.thumb)}>
      <svg viewBox="0 0 88 114" aria-hidden="true" {...stylex.props(s.thumbPaper, isOn && s.thumbOn)}>
        {page === 1 && <rect x="10" y="10" width="34" height="4" rx="1" fill="#24221D" />}
        {clauses.map((clause, i) => {
          const top = page === 3 ? 30 + i * 24 : 20 + i * 21;
          const mine = tags.filter(tag => tag.clause === clause.id);
          return (
            <g key={clause.id}>
              <rect x="10" y={top} width="22" height="2" fill="#8D887B" />
              {page < 3 && [68, 64, 40].map((width, line) => <rect key={line} x="10" y={top + 4 + line * 3.4} width={width} height="1.4" fill="#D5D1C6" />)}
              {mine.map((tag, at) => (
                <rect key={tag.id} x={page === 3 ? 10 + at * 40 : 66 - at * 15} y={top + (page === 3 ? 6 : 11.5)} width={tag.kind === 'signature' ? 34 : page === 3 ? 20 : 12} height="6" rx="1.5" fill={tag.at ? '#1D2F86' : PEOPLE[tag.who].tint} />
              ))}
            </g>
          );
        })}
      </svg>
      {page}
    </button>
  );
}

interface TagProps {
  tag: Tag;
  signature: Signature;
  mode: 'edit' | 'sign';
  isMine: boolean;
  isNext: boolean;
  isPicked: boolean;
  /** Filled in just now, so the pen should be seen moving. */
  isFresh: boolean;
  onPress: () => void;
}

function TagView({tag, signature, mode, isMine, isNext, isPicked, isFresh, onPress}: TagProps) {
  const person = PEOPLE[tag.who];
  const kind = kindOf(tag.kind);
  const isWide = tag.kind === 'signature';
  const isBlock = isSignaturePage(tag);
  if (tag.at !== null && mode === 'sign') {
    return (
      <div data-tag={tag.id} title={\`\${person.name}, \${TODAY} at \${tag.at}\`} {...stylex.props(s.signed, !isBlock && s.signedShort, isWide ? s.wide : isBlock ? s.mid : s.initials, tag.kind === 'date' && s.signedDate, isFresh && s.inkFresh)}>
        {tag.kind !== 'date' && <span {...stylex.props(s.bracket)} />}
        {tag.kind === 'date' ? TODAY : <SignatureInk signature={signature} height={isWide ? 48 : 34} isShort={tag.kind === 'initials'} />}
      </div>
    );
  }
  const isLive = mode === 'edit' || isMine;
  return (
    <>
      {isNext && <span {...stylex.props(s.flag, s.flagPhone)}>{kind.tag} here</span>}
      <button
        type="button"
        data-tag={tag.id}
        disabled={!isLive}
        draggable={mode === 'edit'}
        aria-pressed={mode === 'edit' ? isPicked : undefined}
        aria-label={\`\${kind.name} for \${person.name}, page \${pageOf(tag.clause)}\`}
        onDragStart={event => event.dataTransfer.setData('text/plain', \`move:\${tag.id}\`)}
        onClick={event => {
          event.stopPropagation();
          onPress();
        }}
        {...stylex.props(s.tag, s.tagInk(person.tint, person.ink), isWide ? s.wide : isBlock ? s.mid : s.initials, mode === 'sign' && (isMine ? s.tagActive : s.tagWaiting), mode === 'edit' && s.tagEdit, isPicked && s.tagPicked)}>
        {isNext && <span {...stylex.props(s.flag, s.flagDesk, isBlock && tag.kind === 'date' && s.flagEnd)}>{kind.tag} here</span>}
        <Icon icon={kind.icon} size="sm" color="inherit" />
        {mode === 'edit' || !isMine ? firstName(tag.who) : kind.tag}
      </button>
    </>
  );
}

function Seal() {
  return (
    <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label="Everyone has signed" {...stylex.props(s.seal)}>
      <path
        d={\`M\${Array.from({length: 48}, (_, i) => {
          const radius = i % 2 === 0 ? 54 : 49;
          const angle = (i / 48) * Math.PI * 2;
          return \`\${(56 + radius * Math.sin(angle)).toFixed(1)} \${(56 - radius * Math.cos(angle)).toFixed(1)}\`;
        }).join('L')}Z\`}
        fill="#1C7A4C"
      />
      <circle cx="56" cy="56" r="41" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
      <path d="M42 50l10 10 19-20" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <text x="56" y="80" textAnchor="middle" fontSize="13" fontWeight="650" fill="#FFFFFF" fontFamily="var(--font-family-body)">
        Signed
      </text>
    </svg>
  );
}

/** Each person's face inside a ring of what they have done. */
function PersonRing({who, done, total}: {who: PersonId; done: number; total: number}) {
  const around = Math.PI * 2 * 18;
  return (
    <span {...stylex.props(s.ringed)}>
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(s.ringSvg)}>
        <circle cx="20" cy="20" r="18" fill="none" stroke="var(--es-track)" strokeWidth="3" />
        {done > 0 && <circle cx="20" cy="20" r="18" fill="none" stroke="var(--es-done)" strokeWidth="3" strokeLinecap="round" strokeDasharray={\`\${(around * done) / Math.max(1, total)} \${around}\`} transform="rotate(-90 20 20)" />}
      </svg>
      <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={32} tooltip={false} />
    </span>
  );
}

function SignDialog({who, start, onClose, onUse}: {who: PersonId; start: Signature; onClose: () => void; onUse: (signature: Signature) => void}) {
  const [way, setWay] = useState('type');
  const [draft, setDraft] = useState(start);
  const [line, setLine] = useState<Point[]>([]);
  const isDraw = way === 'draw';
  const at = (event: PointerEvent<HTMLDivElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return [Math.round((event.clientX - box.left) * 10) / 10, Math.round((event.clientY - box.top) * 10) / 10];
  };
  const lift = () => {
    if (line.length > 0) setDraft({...draft, drawn: [...draft.drawn, line]});
    setLine([]);
  };
  return (
    <div {...stylex.props(s.dialog)} style={PALETTE}>
      <div {...stylex.props(s.dialogBar)}>
        <Heading level={2} xstyle={s.dialogTitle}>
          Your signature, {firstName(who)}
        </Heading>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <SegmentedControl label="How to sign" layout="fill" value={way} onChange={setWay}>
        <SegmentedControlItem value="type" label="Type it" />
        <SegmentedControlItem value="draw" label="Draw it" />
      </SegmentedControl>
      {isDraw ? (
        <div
          role="application"
          aria-label="Draw your signature"
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setLine([at(event)]);
          }}
          onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId) || line.length === 0) return;
            const next = at(event);
            const last = line[line.length - 1];
            if (Math.hypot(next[0] - last[0], next[1] - last[1]) > 3) setLine([...line, next]);
          }}
          onPointerUp={lift}
          onPointerCancel={lift}
          {...stylex.props(s.pad)}>
          <svg aria-hidden="true" {...stylex.props(s.padSvg)}>
            <path d="M24 176H2000" stroke="#C9C4B6" strokeWidth="1.5" />
            <path d="M24 158l8 8m0-8l-8 8" stroke="#8D887B" strokeWidth="1.8" strokeLinecap="round" />
            {[...draft.drawn, line].map((stroke, i) => stroke.length > 0 && <path key={i} d={nib(stroke, 3.6)} fill="#1D2F86" stroke="#1D2F86" strokeWidth="0.6" />)}
          </svg>
          {draft.drawn.length === 0 && line.length === 0 && <span {...stylex.props(s.padHint)}>Use your finger, a pen or the mouse</span>}
        </div>
      ) : (
        <>
          <TextInput label="Name" value={draft.text} onChange={text => setDraft({...draft, text})} width="100%" />
          <div role="radiogroup" aria-label="Handwriting" {...stylex.props(s.hands)}>
            {HANDS.map(hand => (
              <button key={hand.id} type="button" role="radio" aria-checked={draft.hand === hand.id} aria-label={hand.name} onClick={() => setDraft({...draft, hand: hand.id})} {...stylex.props(s.hand, draft.hand === hand.id && s.handOn)}>
                <InkLine strokes={lettersToStrokes(draft.text, hand.id)} weight={hand.weight} height={48} label={draft.text} />
              </button>
            ))}
          </div>
        </>
      )}
      <div {...stylex.props(s.dialogFoot)}>
        {isDraw && draft.drawn.length > 0 && <Button label="Clear" variant="ghost" onClick={() => setDraft({...draft, drawn: []})} />}
        <Button label="Sign" variant="primary" isDisabled={isDraw ? draft.drawn.length === 0 : draft.text.trim() === ''} onClick={() => onUse({...draft, text: draft.text.trim() || PEOPLE[who].name, drawn: isDraw ? draft.drawn : []})} />
      </div>
    </div>
  );
}

// ============= PAGE =============

const startSignature = (who: PersonId): Signature => ({hand: who === 'maya' ? 'quick' : who === 'theo' ? 'bold' : 'round', text: PEOPLE[who].name, drawn: []});

export default function EsignatureEnvelopeFlow() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [mode, setMode] = useState<'edit' | 'sign'>('sign');
  const [order, setOrder] = useState<PersonId[]>(['maya', 'dana', 'theo']);
  const [finished, setFinished] = useState<PersonId[]>(['maya']);
  const [tags, setTags] = useState(TAGS);
  const [signatures, setSignatures] = useState<Record<PersonId, Signature>>({maya: startSignature('maya'), dana: startSignature('dana'), theo: startSignature('theo')});
  const [adopted, setAdopted] = useState<PersonId[]>(['maya']);
  const [history, setHistory] = useState(HISTORY);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [tool, setTool] = useState<Kind | null>(null);
  const [toolWho, setToolWho] = useState<PersonId>('dana');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [freshId, setFreshId] = useState<string | null>(null);
  const desk = useRef<HTMLDivElement>(null);

  const byPage = (a: Tag, b: Tag) => PAGES.flat().findIndex(clause => clause.id === a.clause) - PAGES.flat().findIndex(clause => clause.id === b.clause);
  const now = order.find(who => !finished.includes(who)) ?? null;
  const owed = tags.filter(tag => tag.who === now).sort(byPage);
  const next = mode === 'sign' ? (owed.find(tag => tag.at === null) ?? null) : null;
  const doneCount = tags.filter(tag => tag.at !== null).length;
  const isComplete = mode === 'sign' && now === null;
  const picked = tags.find(tag => tag.id === pickedId);
  const signing = tags.find(tag => tag.id === signingId);
  const nextId = next?.id ?? null;

  const goTo = (selector: string, isSmooth = true) => {
    const target = desk.current?.querySelector(selector);
    target?.scrollIntoView({block: selector.includes('tag') ? 'center' : 'start', behavior: isSmooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'});
  };

  // Keep the next tag in view, the way someone passing the paper would point at it.
  const isFirst = useRef(true);
  useEffect(() => {
    if (nextId === null) return;
    goTo(\`[data-tag="\${nextId}"]\`, !isFirst.current);
    isFirst.current = false;
  }, [nextId]);

  useEffect(() => {
    const scroller = desk.current?.closest('[role="main"]');
    if (!scroller) return;
    const look = () => {
      const middle = scroller.getBoundingClientRect().top + scroller.clientHeight / 2;
      desk.current?.querySelectorAll('[data-page]').forEach((element, i) => {
        const box = element.getBoundingClientRect();
        if (box.top <= middle && box.bottom >= middle) setPage(i + 1);
      });
    };
    look();
    scroller.addEventListener('scroll', look, {passive: true});
    return () => scroller.removeEventListener('scroll', look);
  }, []);

  const tell = (who: PersonId, what: string, steps = 1) => {
    setHistory(list => [{id: \`n\${list.length}\`, who, what, time: clock(count + steps)}, ...list]);
    setCount(count + steps);
  };

  const fill = (tag: Tag) => {
    setFreshId(tag.id);
    setTags(list => list.map(item => (item.id === tag.id ? {...item, at: clock(count + 1)} : item)));
    tell(tag.who, tag.kind === 'date' ? \`dated page \${pageOf(tag.clause)}\` : \`\${tag.kind === 'signature' ? 'signed' : 'initialed'} page \${pageOf(tag.clause)}\`);
  };

  const press = (tag: Tag) => {
    if (mode === 'edit') {
      setPickedId(pickedId === tag.id ? null : tag.id);
      setTool(null);
      return;
    }
    if (tag.who !== now) return;
    if (tag.kind === 'signature' && !adopted.includes(tag.who)) setSigningId(tag.id);
    else fill(tag);
  };

  const finish = () => {
    if (now === null) return;
    setFinished([...finished, now]);
    if (finished.length === order.length - 1) goTo('[data-page="3"]');
    const after = order.find(who => who !== now && !finished.includes(who));
    tell(now, after ? \`finished. It went to \${firstName(after)}\` : 'finished. Everyone has a copy');
  };

  const put = (clause: string, what: string) => {
    setOverId(null);
    if (what.startsWith('move:')) {
      setTags(list => list.map(tag => (tag.id === what.slice(5) ? {...tag, clause} : tag)));
      return;
    }
    const kind = KINDS.find(item => item.id === what);
    if (!kind) return;
    const id = \`t\${count}-\${tags.length}\`;
    setTags(list => [...list, {id, clause, kind: kind.id, who: toolWho, at: null}]);
    setFinished(list => list.filter(who => who !== toolWho));
    setCount(count + 1);
    setPickedId(id);
    setTool(null);
  };

  const reorder = (at: number, by: number) => {
    const list = [...order];
    [list[at], list[at + by]] = [list[at + by], list[at]];
    setOrder(list);
  };

  const startOver = () => {
    setTags(TAGS);
    setFinished(['maya']);
    setAdopted(['maya']);
    setHistory(HISTORY);
    setCount(0);
    setMode('sign');
    isFirst.current = true;
  };

  const route = (
    <ol {...stylex.props(s.route)}>
      {order.map((who, i) => {
        const mine = tags.filter(tag => tag.who === who);
        const filled = mine.filter(tag => tag.at !== null).length;
        const isNow = who === now && mode === 'sign';
        const isDone = finished.includes(who);
        return (
          <li key={who} {...stylex.props(s.stop)}>
            {i < order.length - 1 && <span {...stylex.props(s.stopLine, isDone && s.stopLineDone)} />}
            <PersonRing who={who} done={filled} total={mine.length} />
            <div>
              <div {...stylex.props(s.stopName)}>{PEOPLE[who].name}</div>
              <div {...stylex.props(s.small)}>
                {mode === 'edit' ? \`\${PEOPLE[who].role}, \${mine.length} \${mine.length === 1 ? 'tag' : 'tags'}\` : isDone ? 'Finished' : isNow ? (filled === mine.length ? 'Ready to finish' : 'Signing now') : now ? \`Waits for \${firstName(order[i - 1])}\` : ''}
              </div>
            </div>
            {mode === 'edit' ? (
              <span {...stylex.props(s.moves)}>
                <IconButton label={\`Move \${firstName(who)} up\`} variant="ghost" size="sm" isDisabled={i === 0} icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={() => reorder(i, -1)} />
                <IconButton label={\`Move \${firstName(who)} down\`} variant="ghost" size="sm" isDisabled={i === order.length - 1} icon={<Icon icon={ArrowDownIcon} size="sm" />} onClick={() => reorder(i, 1)} />
              </span>
            ) : (
              <span {...stylex.props(s.soft)}>
                {filled} of {mine.length}
              </span>
            )}
            {isNow && (
              <ul {...stylex.props(s.owes)}>
                {owed.map(tag => (
                  <li key={tag.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPanelOpen(false);
                        goTo(\`[data-tag="\${tag.id}"]\`);
                      }}
                      {...stylex.props(s.owe, tag.id === nextId && s.oweOn)}>
                      <span {...stylex.props(s.tick, tag.at !== null && s.tickDone)}>{tag.at !== null && <Icon icon={CheckIcon} size="xsm" color="inherit" />}</span>
                      {kindOf(tag.kind).name}
                      <span {...stylex.props(s.small, s.push)}>Page {pageOf(tag.clause)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );

  const panel = (
    <div {...stylex.props(s.panel)}>
      {isPhone && (
        <div {...stylex.props(s.panelBar)}>
          {mode === 'sign' && !isComplete ? (
            <Button
              label="Edit"
              variant="secondary"
              onClick={() => setMode('edit')}
            />
          ) : (
            <span />
          )}
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsPanelOpen(false)} />
        </div>
      )}
      {mode === 'edit' && (
        <section style={{marginBlockEnd: 30}}>
          <Heading level={2} xstyle={s.sub}>
            Add a tag
          </Heading>
          <div role="group" aria-label="Who it is for" {...stylex.props(s.forWho)}>
            {order.map(who => (
              <button
                key={who}
                type="button"
                aria-pressed={(picked?.who ?? toolWho) === who}
                onClick={() => {
                  setToolWho(who);
                  if (picked) {
                    setTags(list => list.map(tag => (tag.id === picked.id ? {...tag, who, at: null} : tag)));
                    setFinished(list => list.filter(item => item !== who));
                  }
                }}
                {...stylex.props(s.whoButton, (picked?.who ?? toolWho) === who && s.toolOn)}>
                <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={24} tooltip={false} />
                {firstName(who)}
              </button>
            ))}
          </div>
          <div {...stylex.props(s.tools)}>
            {KINDS.map(kind => (
              <button
                key={kind.id}
                type="button"
                draggable
                aria-pressed={tool === kind.id}
                onDragStart={event => event.dataTransfer.setData('text/plain', kind.id)}
                onClick={() => {
                  setTool(tool === kind.id ? null : kind.id);
                  setPickedId(null);
                  setIsPanelOpen(false);
                }}
                {...stylex.props(s.tool, tool === kind.id && s.toolOn)}>
                <Icon icon={kind.icon} size="sm" />
                {kind.name}
              </button>
            ))}
          </div>
          <div {...stylex.props(s.picked)}>
            {picked ? (
              <>
                <span>
                  {kindOf(picked.kind).name}, page {pageOf(picked.clause)}
                </span>
                <Button
                  label="Remove"
                  variant="ghost"
                  icon={<Icon icon={Trash2Icon} size="sm" />}
                  onClick={() => {
                    setTags(list => list.filter(tag => tag.id !== picked.id));
                    setPickedId(null);
                  }}
                />
              </>
            ) : (
              <span {...stylex.props(s.small)}>{tool ? 'Now pick a paragraph.' : 'Drag one onto a paragraph, or click it first.'}</span>
            )}
          </div>
        </section>
      )}
      <Heading level={2} xstyle={s.sub}>
        {mode === 'edit' ? 'Who signs first' : 'Signing order'}
      </Heading>
      {route}
      {mode === 'sign' && (
        <section {...stylex.props(s.block)}>
          <Heading level={2} xstyle={s.sub}>
            What happened
          </Heading>
          <ol {...stylex.props(s.happenings)}>
            {history.map(item => (
              <li key={item.id} {...stylex.props(s.happening)}>
                <span>
                  <span {...stylex.props(s.strong)}>{firstName(item.who)}</span> {item.what}
                </span>
                <span {...stylex.props(s.small)}>{item.time}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );

  let action;
  if (mode === 'edit') action = <Button label="Send" variant="primary" isDisabled={tags.length === 0} onClick={() => { setMode('sign'); setPickedId(null); setTool(null); tell('maya', 'changed it and sent it again'); }} />;
  else if (isComplete) action = <Button label="Start over" variant="secondary" onClick={startOver} />;
  else if (next) action = <Button label={kindOf(next.kind).tag} variant="primary" onClick={() => { goTo(\`[data-tag="\${next.id}"]\`); press(next); }} />;
  else action = <Button label={\`Finish as \${now ? firstName(now) : ''}\`} variant="primary" onClick={finish} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider xstyle={s.frame}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Studio lease
              </Heading>
              <div {...stylex.props(s.progress)}>
                <span {...stylex.props(s.progressTrack)}>
                  <span {...stylex.props(s.progressFillBase, s.progressFill(\`\${(doneCount / Math.max(1, tags.length)) * 100}%\`))} />
                </span>
                <span {...stylex.props(s.soft)}>{isComplete ? 'All signed' : \`\${doneCount} of \${tags.length}\`}</span>
              </div>
              {isPhone && (
                <button type="button" aria-label="Who signs" aria-haspopup="dialog" onClick={() => setIsPanelOpen(true)} {...stylex.props(s.faces)}>
                  {order.map(who => (
                    <span key={who} {...stylex.props(s.face)}>
                      <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={24} tooltip={false} />
                    </span>
                  ))}
                </button>
              )}
              {mode === 'sign' && !isComplete && !isPhone && <Button label="Edit" variant="ghost" onClick={() => setMode('edit')} />}
              {action}
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel width={138} padding={0} label="Pages">
              <div {...stylex.props(s.thumbs)}>
                {PAGES.map((_, i) => (
                  <Thumb key={i} page={i + 1} tags={tags} isOn={page === i + 1} onOpen={() => goTo(\`[data-page="\${i + 1}"]\`)} />
                ))}
              </div>
            </LayoutPanel>
          )
        }
        end={
          isPhone ? undefined : (
            <LayoutPanel width={336} hasDivider padding={0} label="Signing" xstyle={s.frame}>
              {panel}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Studio lease">
            <div ref={desk} {...stylex.props(s.desk)}>
              {PAGES.map((clauses, i) => (
                <article key={i} data-page={i + 1} aria-label={\`Page \${i + 1}\`} {...stylex.props(s.paper)}>
                  {i === 0 && (
                    <>
                      <h2 {...stylex.props(s.paperTitle)}>Studio lease</h2>
                      <p {...stylex.props(s.paperLead)}>214 Alder Street, Unit 3B</p>
                    </>
                  )}
                  {i === 2 && (
                    <>
                      <h2 {...stylex.props(s.paperTitle)}>Signatures</h2>
                      <p {...stylex.props(s.paperLead)} style={{maxWidth: 380}}>
                        By signing here, each person agrees to everything on the two pages before this one.
                      </p>
                      {isComplete && <Seal />}
                    </>
                  )}
                  {clauses.map(clause => {
                    const isOpen = tool !== null;
                    return (
                      <section
                        key={clause.id}
                        role={isOpen ? 'button' : undefined}
                        tabIndex={isOpen ? 0 : undefined}
                        aria-label={isOpen ? \`Put it on \${clause.title}\` : undefined}
                        onClick={() => tool && put(clause.id, tool)}
                        onKeyDown={event => {
                          if (tool && (event.key === 'Enter' || event.key === ' ')) {
                            event.preventDefault();
                            put(clause.id, tool);
                          }
                        }}
                        onDragOver={event => {
                          if (mode !== 'edit') return;
                          event.preventDefault();
                          if (overId !== clause.id) setOverId(clause.id);
                        }}
                        onDragLeave={() => setOverId(null)}
                        onDrop={event => {
                          event.preventDefault();
                          if (mode === 'edit') put(clause.id, event.dataTransfer.getData('text/plain'));
                        }}
                        {...stylex.props(s.clause, clause.who && s.signBlock, isOpen && s.clauseOpen, overId === clause.id && s.clauseOver)}>
                        <h3 {...stylex.props(s.clauseTitle)}>{clause.title}</h3>
                        {clause.text && <p {...stylex.props(s.clauseText)}>{clause.text}</p>}
                        <div {...stylex.props(s.slots, clause.who && s.slotsBlock)}>
                          {tags
                            .filter(tag => tag.clause === clause.id)
                            .map(tag => (
                              <TagView key={tag.id} tag={tag} signature={signatures[tag.who]} mode={mode} isMine={tag.who === now} isNext={tag.id === nextId} isPicked={tag.id === pickedId} isFresh={tag.id === freshId} onPress={() => press(tag)} />
                            ))}
                        </div>
                      </section>
                    );
                  })}
                  <div {...stylex.props(s.pageNumber)}>{i + 1} of 3</div>
                </article>
              ))}
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={isPhone && isPanelOpen} onOpenChange={setIsPanelOpen} side="end" width={360} padding={0} label="Signing">
        <div style={PALETTE}>{panel}</div>
      </Drawer>
      <Dialog isOpen={signing !== undefined} onOpenChange={isOpen => !isOpen && setSigningId(null)} width={520} purpose="form" padding={0}>
        {signing && (
          <SignDialog
            who={signing.who}
            start={signatures[signing.who]}
            onClose={() => setSigningId(null)}
            onUse={signature => {
              setSignatures({...signatures, [signing.who]: signature});
              setAdopted([...adopted, signing.who]);
              setSigningId(null);
              fill(signing);
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};