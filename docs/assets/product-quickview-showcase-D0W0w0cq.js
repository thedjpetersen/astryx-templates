var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vega, eight pieces for winter, and three ways to look at one quickly.
 *
 * Frame: Layout height="fill". A 60px header (mark, bag) over one scrolling
 * page: a title row with the three-way switch, then the grid.
 *
 * One quick look, three containers. "In place" opens a full-width row under
 * the piece you picked and keeps the page readable. "Drawer" has no scrim, so
 * the grid stays live and picking another piece swaps the drawer. "Dialog"
 * takes over. The contents and the choices you made are the same in all three.
 *
 * Interaction contract:
 *   piece               opens it; picking it again closes it
 *   left, right, Esc    previous piece, next piece, close
 *   color               repaints the drawing in the grid and in the quick look
 *   size                shows chest or waist and length; sold out offers email
 *   add to bag          needs a size; the bag counts up and the look stays open
 *
 * Responsive contract:
 *   >=1040px  four columns, three beside an open drawer; quick look is
 *             drawing | choices | fabric
 *   >=720px   three columns; quick look is drawing | choices
 *   <720px    two columns; quick look stacks; drawer leaves a strip of grid
 *
 * Fixture policy: fixed stock and prices. Every garment is drawn. No network.
 */

import {useEffect, useId, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {BellIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, PanelRightIcon, Rows3Icon, ShoppingBagIcon, SquareIcon, XIcon} from 'lucide-react';

// ============= COLOR =============

function mix(from: string, to: string, amount: number) {
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const channel = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * amount);
  return \`rgb(\${channel(16)}, \${channel(8)}, \${channel(0)})\`;
}

const HUES = {
  camel: {name: 'Camel', hex: '#BD9162'},
  charcoal: {name: 'Charcoal', hex: '#50545B'},
  bordeaux: {name: 'Bordeaux', hex: '#863246'},
  oat: {name: 'Oat', hex: '#E6DCCB'},
  forest: {name: 'Forest', hex: '#476050'},
  mist: {name: 'Mist', hex: '#A5BACB'},
  rust: {name: 'Rust', hex: '#BC6040'},
  navy: {name: 'Navy', hex: '#394866'},
  butter: {name: 'Butter', hex: '#E8CC82'},
} as const;

type HueId = keyof typeof HUES;

interface Tone {
  base: string;
  shade: string;
  deep: string;
  light: string;
  line: string;
}

function toneOf(id: HueId): Tone {
  const hex = HUES[id].hex;
  return {base: hex, shade: mix(hex, '#17110F', 0.2), deep: mix(hex, '#17110F', 0.48), light: mix(hex, '#FFFFFF', 0.24), line: mix(hex, '#17110F', 0.34)};
}

// ============= GARMENTS (240 x 280) =============

type PieceId = 'coat' | 'cable' | 'trouser' | 'shirt' | 'scarf' | 'beanie' | 'tote' | 'skirt';

const range = (n: number) => Array.from({length: n}, (_, i) => i);

/** Draws the right half again, mirrored, so both sides always match. */
function Both({children}: {children: ReactNode}) {
  return (
    <>
      {children}
      <g transform="translate(240 0) scale(-1 1)">{children}</g>
    </>
  );
}

function Garment({id, hue}: {id: PieceId; hue: HueId}): ReactNode {
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '');
  const t = toneOf(hue);
  const stroke = {fill: 'none', stroke: t.line, strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;
  switch (id) {
    case 'coat':
      return (
        <g>
          <path d="M96 30 Q120 44 144 30 L142 60 L120 82 L98 60z" fill={t.deep} />
          <Both>
            <path d="M74 44 Q50 52 44 84 L32 196 Q31 204 39 205 L54 206 Q60 206 61 199 L72 110z" fill={t.shade} />
            <path d="M34 186 L59 189" {...stroke} />
          </Both>
          <path d="M96 30 L70 44 Q64 48 64 58 L54 254 Q54 260 60 260 H180 Q186 260 186 254 L176 58 Q176 48 170 44 L144 30 L120 78z" fill={t.base} />
          <path d="M120 78 L144 30 L170 44 Q176 48 176 58 L186 254 Q186 260 180 260 H132z" fill={t.shade} opacity="0.35" />
          <path d="M132 92 V260" {...stroke} />
          <path d="M96 30 L82 38 L76 78 L92 82 L88 90 L120 128 L120 78z" fill={t.light} />
          <path d="M144 30 L158 38 L164 78 L148 82 L152 90 L120 128 L120 78z" fill={t.light} />
          <path d="M96 30 L82 38 L76 78 L92 82 L88 90 L120 128 L152 90 L148 82 L164 78 L158 38 L144 30" {...stroke} />
          <path d="M66 172 L92 168 V178 L66 182z M176 172 L156 169 V179 L176 182z" fill={t.light} stroke={t.line} strokeWidth="1.2" />
          {[142, 176, 210].map(y => (
            <g key={y}>
              <circle cx="112" cy={y} r="4.4" fill={t.deep} />
              <circle cx="146" cy={y} r="4.4" fill={t.deep} />
            </g>
          ))}
        </g>
      );
    case 'cable':
      return (
        <g>
          <clipPath id={clip}>
            <path d="M92 52 Q120 70 148 52 L172 62 Q184 68 184 82 L182 220 H58 L56 82 Q56 68 68 62z" />
          </clipPath>
          <Both>
            <path d="M68 62 Q44 72 38 104 L26 198 L52 204 L70 130z" fill={t.shade} />
            <path d="M26 198 L52 204 L50 222 Q48 226 44 225 L27 221 Q23 220 24 216z" fill={t.light} />
            <path d="M30 200 l-2 20 M36 201 l-2 21 M42 202 l-2 22 M48 203 l-2 21 M60 74 L44 190" {...stroke} strokeWidth="1.1" />
          </Both>
          <g clipPath={\`url(#\${clip})\`}>
            <rect x="50" y="40" width="140" height="190" fill={t.base} />
            <rect x="150" y="40" width="40" height="190" fill={t.shade} opacity="0.35" />
            {[74, 107, 140].map(x => (
              <g key={x} {...stroke} strokeWidth="2">
                {range(9).map(i => (
                  <g key={i}>
                    <path d={\`M\${x} \${48 + i * 21} C\${x} \${60 + i * 21} \${x + 26} \${57 + i * 21} \${x + 26} \${69 + i * 21}\`} />
                    <path d={\`M\${x + 26} \${48 + i * 21} C\${x + 26} \${54 + i * 21} \${x + 19} \${56 + i * 21} \${x + 16} \${57.5 + i * 21} M\${x + 10} \${60 + i * 21} C\${x + 5} \${62 + i * 21} \${x} \${64 + i * 21} \${x} \${69 + i * 21}\`} />
                  </g>
                ))}
              </g>
            ))}
            {[70, 103.5, 136.5, 170].map(x => (
              <path key={x} d={\`M\${x} 40 V230\`} {...stroke} strokeWidth="1" strokeDasharray="1 4" />
            ))}
          </g>
          <path d="M58 218 H182 L180 240 Q180 244 176 244 H64 Q60 244 60 240z" fill={t.light} />
          <path d={range(19).map(i => \`M\${66 + i * 6} 220 V242\`).join(' ')} {...stroke} strokeWidth="1.1" />
          <path d="M90 50 Q120 74 150 50 L146 42 Q120 58 94 42z" fill={t.light} />
          <path d="M94 42 Q120 58 146 42 Q120 48 94 42" fill={t.deep} />
          <path d="M90 50 Q120 74 150 50" {...stroke} />
        </g>
      );
    case 'trouser':
      return (
        <g>
          <path d="M78 34 H162 L176 252 Q176 258 170 258 H138 Q133 258 132 252 L121 118 H119 L108 252 Q107 258 102 258 H70 Q64 258 64 252z" fill={t.base} />
          <path d="M120 34 H162 L176 252 Q176 258 170 258 H138 Q133 258 132 252 L121 118z" fill={t.shade} opacity="0.4" />
          <path d="M78 34 H162 L163 48 H77z" fill={t.light} />
          <path d="M77 48 H163 M120 48 V104 Q128 98 128 84 V48" {...stroke} />
          <path d="M96 50 L90 256 M144 50 L151 256" {...stroke} strokeWidth="1.1" />
          <path d="M80 54 Q82 74 74 84 M160 54 Q158 74 166 84" {...stroke} />
          <path d="M90 32 v18 M150 32 v18 M106 32 v18 M134 32 v18" stroke={t.shade} strokeWidth="4" />
          <circle cx="124" cy="41" r="2.6" fill={t.deep} />
          <path d="M64 246 H108 M132 246 H176" {...stroke} strokeWidth="1.1" />
        </g>
      );
    case 'shirt':
      return (
        <g>
          <clipPath id={clip}>
            <path d="M96 42 L68 52 Q58 56 57 68 L56 226 Q88 250 120 236 Q152 250 184 226 L183 68 Q182 56 172 52 L144 42 L120 62z" />
          </clipPath>
          <clipPath id={\`\${clip}s\`}>
            <path d="M68 52 Q42 62 36 94 L26 204 L52 208 L64 120z" />
          </clipPath>
          <Both>
            <g clipPath={\`url(#\${clip}s)\`}>
              <rect x="20" y="40" width="60" height="180" fill={t.shade} />
              <path d={range(9).map(i => \`M\${10 + i * 9} 230 L\${26 + i * 9} 40\`).join(' ')} stroke={t.deep} strokeWidth="1.4" opacity="0.4" />
              <path d={range(12).map(i => \`M16 \${50 + i * 15} L90 \${58 + i * 15}\`).join(' ')} stroke={t.deep} strokeWidth="1.4" opacity="0.4" />
            </g>
            <path d="M26 188 L53 192 L52 208 L26 204z" fill={t.light} />
          </Both>
          <g clipPath={\`url(#\${clip})\`}>
            <rect x="50" y="36" width="140" height="220" fill={t.base} />
            <path d={range(10).map(i => \`M\${59 + i * 13.6} 30 V260\`).join(' ')} stroke={t.deep} strokeWidth="1.6" opacity="0.42" />
            <path d={range(10).map(i => \`M\${65.8 + i * 13.6} 30 V260\`).join(' ')} stroke={t.light} strokeWidth="2.4" opacity="0.6" />
            <path d={range(14).map(i => \`M50 \${52 + i * 15} H190\`).join(' ')} stroke={t.deep} strokeWidth="1.6" opacity="0.42" />
            <path d={range(14).map(i => \`M50 \${59.5 + i * 15} H190\`).join(' ')} stroke={t.light} strokeWidth="2.4" opacity="0.6" />
          </g>
          <path d="M114 62 H127 V239 L120 236 L114 238z" fill={t.base} stroke={t.line} strokeWidth="1.1" />
          {range(7).map(i => (
            <circle key={i} cx="120.5" cy={78 + i * 24} r="2.3" fill="#F7F3EC" stroke={t.line} strokeWidth="0.8" />
          ))}
          <path d="M142 96 H168 V122 L155 128 L142 122z" fill={t.base} stroke={t.line} strokeWidth="1.2" />
          <path d="M142 103 H168" {...stroke} strokeWidth="1.1" />
          <path d="M96 42 Q120 30 144 42 L122 66 H118z" fill={t.deep} />
          <path d="M96 41 L84 52 L100 74 L120 58z M144 41 L156 52 L140 74 L120 58z" fill={t.light} stroke={t.line} strokeWidth="1.2" strokeLinejoin="round" />
        </g>
      );
    case 'scarf':
      return (
        <g>
          <path d="M126 96 L166 90 L184 238 L142 244z" fill={t.shade} />
          <path d="M128 118 L170 112 M130 128 L171 122 M139 214 L181 208 M140 224 L182 218" stroke={t.light} strokeWidth="5" />
          <path d="M74 96 L118 104 L112 226 L66 222z" fill={t.base} />
          <path d="M73 118 L117 124 M72 130 L116 136 M67 196 L113 202 M66 208 L112 214" stroke={t.light} strokeWidth="6" />
          <g stroke={t.shade} strokeWidth="2.2" strokeLinecap="round">
            {range(9).map(i => (
              <path key={i} d={\`M\${68 + i * 5.2} \${222 + i * 0.4} l\${i % 2 ? -1 : 1} 20\`} />
            ))}
            {range(8).map(i => (
              <path key={\`b\${i}\`} d={\`M\${145 + i * 5.4} \${243 - i * 0.7} l\${i % 2 ? 2 : 0} 18\`} stroke={t.deep} />
            ))}
          </g>
          <path d="M58 76 C58 40 182 40 182 76 C182 108 150 118 120 118 C90 118 58 108 58 76z M88 74 C88 88 152 88 152 74 C152 62 88 62 88 74z" fill={t.base} fillRule="evenodd" />
          <path d="M88 74 C88 62 152 62 152 74 C152 68 88 68 88 74z" fill={t.deep} />
          <path d="M66 64 C84 98 150 104 178 88 M72 56 C92 60 90 60 96 54 M62 86 C84 112 130 116 158 108" {...stroke} />
          <path d="M100 98 Q126 90 134 118 L108 124 Q94 112 100 98z" fill={t.light} opacity="0.7" />
        </g>
      );
    case 'beanie':
      return (
        <g>
          <path d="M58 176 C52 92 84 62 120 62 C156 62 188 92 182 176z" fill={t.base} />
          <path d="M120 62 C156 62 188 92 182 176 H152 C160 110 146 74 120 62z" fill={t.shade} opacity="0.55" />
          <g {...stroke} strokeWidth="1.6">
            {range(9).map(i => {
              const x = 70 + i * 12.5;
              return <path key={i} d={\`M\${x} 176 C\${x - 2 + (i - 4) * 0.4} 124 \${x + (120 - x) * 0.55} 82 \${120 + (i - 4) * 1.6} 64\`} />;
            })}
          </g>
          <path d="M50 164 Q120 184 190 164 Q194 164 194 169 L191 208 Q190 214 184 215 Q120 230 56 215 Q50 214 49 208 L46 169 Q46 164 50 164z" fill={t.light} />
          <path d={range(22).map(i => \`M\${54 + i * 6.3} \${168 + Math.round(Math.sin((i / 21) * Math.PI) * 90) / 10} v44\`).join(' ')} {...stroke} strokeWidth="1.3" />
          <rect x="108" y="186" width="24" height="16" rx="2" fill="#F7F3EC" stroke={t.line} strokeWidth="0.8" />
          <text x="120" y="197" textAnchor="middle" fontSize="7" fontWeight="700" letterSpacing="0.8" fill="#4A3A35" fontFamily="var(--font-family-body)">
            VEGA
          </text>
        </g>
      );
    case 'tote':
      return (
        <g>
          <path d="M86 112 C84 40 156 40 154 112" fill="none" stroke={t.deep} strokeWidth="9" />
          <path d="M46 104 H194 L202 236 Q202 246 192 246 H48 Q38 246 38 236z" fill={t.base} />
          <path d="M150 104 H194 L202 236 Q202 246 192 246 H158z" fill={t.shade} opacity="0.45" />
          <path d="M46 104 H194 L195 118 H45z" fill={t.light} />
          <path d="M38 222 Q120 232 202 222" {...stroke} />
          <path d="M78 116 V150 H94 V116 M146 116 V150 H162 V116" fill={t.shade} stroke={t.line} strokeWidth="1" />
          <path d="M86 122 C84 58 156 58 154 122" fill="none" stroke={t.shade} strokeWidth="9" />
          <path d="M86 122 C84 58 156 58 154 122" fill="none" stroke={t.light} strokeWidth="1.2" strokeDasharray="4 4" />
          <path d="M50 126 H190" {...stroke} strokeDasharray="4 3" strokeWidth="1.2" />
          <circle cx="86" cy="142" r="2.4" fill="#D8B25C" />
          <circle cx="154" cy="142" r="2.4" fill="#D8B25C" />
          <rect x="100" y="164" width="40" height="22" rx="3" fill={t.shade} />
          <text x="120" y="179" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="1.4" fill={t.light} fontFamily="var(--font-family-body)">
            VEGA
          </text>
        </g>
      );
    case 'skirt':
      return (
        <g>
          <path d="M80 52 H160 L200 232 Q160 250 120 246 Q80 250 40 232z" fill={t.base} />
          {range(8).map(i => {
            const top = 80 + i * 10;
            const bottom = 40 + i * 20;
            return <path key={i} d={\`M\${top + 5} 60 L\${bottom + 11} 243 L\${bottom + 20} 241 L\${top + 10} 60z\`} fill={i > 4 ? t.deep : t.shade} opacity={i > 4 ? 0.55 : 0.7} />;
          })}
          <path d={range(7).map(i => \`M\${90 + i * 10} 60 L\${60 + i * 20} 242\`).join(' ')} {...stroke} strokeWidth="1.2" />
          <path d="M79 40 H161 V60 Q120 66 79 60z" fill={t.light} />
          <path d="M79 60 Q120 66 161 60" {...stroke} />
          <path d="M142 44 h12 v12 h-12z" fill={t.deep} opacity="0.5" />
          <circle cx="148" cy="50" r="3" fill="#D8B25C" />
        </g>
      );
  }
}

// ============= CATALOG =============

interface Piece {
  id: PieceId;
  name: string;
  price: number;
  was?: number;
  hues: HueId[];
  sizes: string[];
  /** "hue size" pairs with none left, then with the number left. */
  out: string[];
  low: Record<string, number>;
  /** What the size changes, as [name, smallest, step] in cm. */
  measures: [string, number, number][];
  fit: string;
  text: string;
  fabric: [string, number][];
  care: string;
}

const LETTERS = ['XS', 'S', 'M', 'L', 'XL'];

const PIECES: Piece[] = [
  {id: 'coat', name: 'Harbor coat', price: 620, hues: ['camel', 'charcoal', 'bordeaux'], sizes: LETTERS, out: ['camel S', 'bordeaux XL'], low: {'camel M': 2, 'charcoal XS': 1}, measures: [['Chest', 98, 6], ['Length', 104, 2]], fit: 'Cut wide. Take your usual size and it goes over a thick sweater.', text: 'Double-faced wool, sewn by hand along every edge, so there is no lining to wear through.', fabric: [['Wool', 90], ['Cashmere', 10]], care: 'Brush it, air it, dry clean once a year.'},
  {id: 'cable', name: 'Three cable sweater', price: 245, hues: ['oat', 'forest', 'rust', 'navy'], sizes: LETTERS, out: ['oat L', 'rust XS'], low: {'forest S': 3, 'oat M': 2}, measures: [['Chest', 100, 6], ['Length', 60, 2]], fit: 'True to size. The cables pull in a little when it is new.', text: 'Knitted in one piece from the hem up, so there are no side seams to twist.', fabric: [['Merino', 70], ['Alpaca', 30]], care: 'Hand wash cold and dry it flat.'},
  {id: 'trouser', name: 'Pressed trouser', price: 210, was: 260, hues: ['charcoal', 'camel', 'navy'], sizes: LETTERS, out: ['navy M'], low: {'camel L': 1}, measures: [['Waist', 68, 5], ['Inside leg', 78, 1]], fit: 'High in the waist. Between sizes, go up.', text: 'A straight leg with the crease stitched in, so it survives a train and a week in a bag.', fabric: [['Wool', 96], ['Elastane', 4]], care: 'Steam it. Dry clean when it needs it.'},
  {id: 'shirt', name: 'Checked overshirt', price: 165, hues: ['rust', 'mist', 'forest'], sizes: LETTERS, out: ['mist XL', 'mist L'], low: {}, measures: [['Chest', 104, 6], ['Length', 72, 2]], fit: 'Cut to go over a T-shirt. Take one size down to wear it alone.', text: 'Brushed on both sides. It is a shirt until October and a jacket after that.', fabric: [['Cotton', 100]], care: 'Machine wash at 30 degrees.'},
  {id: 'scarf', name: 'Long scarf', price: 95, hues: ['bordeaux', 'mist', 'camel', 'charcoal'], sizes: ['One size'], out: ['mist One size'], low: {'camel One size': 4}, measures: [['Length', 200, 0], ['Width', 32, 0]], fit: 'Goes round twice with enough left to tuck in.', text: 'Woven slowly on old looms in the Borders, then brushed with thistles. Really.', fabric: [['Lambswool', 100]], care: 'Hand wash cold and dry it flat.'},
  {id: 'beanie', name: 'Rib beanie', price: 48, hues: ['butter', 'navy', 'rust', 'forest'], sizes: ['One size'], out: [], low: {}, measures: [['Around', 52, 0], ['Height', 23, 0]], fit: 'Stretches from 52 to 62 cm. Fold the cuff once or twice.', text: 'A deep rib with a cuff that stays where you put it.', fabric: [['Merino', 100]], care: 'Hand wash cold.'},
  {id: 'tote', name: 'Market tote', price: 180, hues: ['forest', 'camel', 'bordeaux'], sizes: ['One size'], out: ['bordeaux One size'], low: {'forest One size': 2}, measures: [['Width', 42, 0], ['Height', 36, 0]], fit: 'Holds a 16 inch laptop and dinner for four.', text: 'Heavy waxed canvas with leather at the handles, where bags like this usually give up.', fabric: [['Waxed cotton', 85], ['Leather', 15]], care: 'Wipe it down. Wax it again each spring.'},
  {id: 'skirt', name: 'Knife pleat skirt', price: 198, hues: ['navy', 'bordeaux', 'oat'], sizes: LETTERS, out: ['navy XS', 'oat M'], low: {'bordeaux M': 1}, measures: [['Waist', 64, 5], ['Length', 76, 1]], fit: 'Sits at the natural waist. True to size.', text: 'Forty pleats, set with steam. Sit down, stand up, they fall straight back.', fabric: [['Wool', 55], ['Polyester', 45]], care: 'Dry clean only.'},
];

function indexOfPiece(id: PieceId | null) {
  return PIECES.findIndex(p => p.id === id);
}

const byId = (id: PieceId) => PIECES.find(p => p.id === id) as Piece;
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

type Mode = 'row' | 'drawer' | 'dialog';

// ============= STYLES =============

const VARS = {
  '--vega': 'light-dark(#7E2A40, #F1A9B9)',
  '--vega-on': 'light-dark(#FFFFFF, #35101B)',
  '--tile': 'light-dark(#F1EEE9, #2C2B2E)',
  '--panel': 'light-dark(#F7F5F1, #222124)',
  '--drop': 'light-dark(rgba(50, 34, 26, 0.2), rgba(0, 0, 0, 0.5))',
  '--page': 'light-dark(#FFFFFF, #171618)',
} as CSSProperties;

const MID = '@media (max-width: 1039px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const pop = stylex.keyframes({
  '0%': {transform: 'scale(1)'},
  '40%': {transform: 'scale(1.35)'},
  '100%': {transform: 'scale(1)'},
});
const open = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-10px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  header: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: 60},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.02em'},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--vega)', color: 'var(--vega-on)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  popped: {animationName: {default: pop, [CALM]: 'none'}, animationDuration: '320ms'},

  page: {maxWidth: 1440, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBottom: 72},
  top: {display: 'flex', alignItems: {default: 'center', [PHONE]: 'stretch'}, justifyContent: 'space-between', flexDirection: {default: 'row', [PHONE]: 'column'}, gap: 14, paddingBlock: {default: 24, [PHONE]: 18}},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.75rem', [PHONE]: '1.5rem'}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em'},

  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [MID]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 28, [PHONE]: 22}},
  /** With the drawer docked, the page makes room so no piece sits under it. */
  docked: {paddingInlineEnd: 420},
  gridDocked: {gridTemplateColumns: 'repeat(3, minmax(0, 1fr))'},
  tile: {display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0},
  stage: {'--lift': {default: '0px', [HOVER]: {default: '0px', ':hover': '-4px'}, [CALM]: '0px'}, position: 'relative', display: 'block', width: '100%', aspectRatio: {default: '1 / 1.06', [PHONE]: '1 / 1.16'}, padding: 0, borderWidth: 0, borderRadius: {default: 18, [PHONE]: 14}, overflow: 'hidden', backgroundColor: 'var(--tile)', cursor: 'pointer', outline: RING, outlineOffset: 2},
  stageOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 4px var(--vega)'},
  cloth: {transform: 'translateY(var(--lift, 0px))', transitionProperty: 'transform', transitionDuration: {default: '220ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)'},
  sale: {position: 'absolute', top: 14, insetInlineStart: 16, color: 'var(--vega)', fontWeight: 600, fontSize: '0.8125rem'},
  line: {display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, justifyContent: 'space-between', columnGap: 10},
  name: {fontSize: '0.9375rem', fontWeight: 600},
  was: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', marginInlineEnd: 6},
  dots: {display: 'flex', marginInlineStart: -5, marginTop: 2},
  dotHit: {display: 'grid', placeItems: 'center', width: 24, height: 28, padding: 0, borderWidth: 0, borderRadius: 8, backgroundColor: 'transparent', cursor: 'pointer', outline: RING},
  dot: (color: string) => ({width: 14, height: 14, borderRadius: 7, backgroundColor: color, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.16), inset 0 0 0 1.5px rgba(255, 255, 255, 0.14)'}),
  dotOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 3.5px var(--color-text-primary)'},

  row: {gridColumn: '1 / -1', position: 'relative', borderRadius: {default: 24, [PHONE]: 18}, backgroundColor: 'var(--panel)', scrollMarginBlock: 20, animationName: {default: open, [CALM]: 'none'}, animationDuration: '200ms'},
  notch: (left: string) => ({position: 'absolute', top: -9, left, width: 20, height: 20, marginLeft: -10, borderRadius: 4, backgroundColor: 'var(--panel)', transform: 'rotate(45deg)'}),

  look: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '340px minmax(0, 1fr) 280px', [MID]: '260px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 24, padding: {default: 28, [PHONE]: 16}},
  lookNarrow: {gridTemplateColumns: 'minmax(0, 1fr)', padding: {default: 20, [PHONE]: 16}},
  lookDialog: {gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, padding: {default: 24, [PHONE]: 16}},
  lookArt: {position: 'relative', borderRadius: 18, overflow: 'hidden', backgroundColor: 'var(--tile)', aspectRatio: {default: '1 / 1.12', [PHONE]: '1 / 0.94'}, alignSelf: 'start'},
  lookArtNarrow: {aspectRatio: '1 / 0.86'},
  step: {position: 'absolute', bottom: 12, insetInlineStart: 12, display: 'flex', gap: 6},
  close: {position: 'absolute', top: {default: 16, [PHONE]: 24}, insetInlineEnd: {default: 16, [PHONE]: 24}, zIndex: 2},
  closeNarrow: {top: 28, insetInlineEnd: 28},
  choices: {display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0},
  lookName: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.5rem', lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.015em', paddingInlineEnd: 48},
  price: {fontSize: '1.0625rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  swatches: {display: 'flex', gap: 10, marginTop: 8},
  swatch: {width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 14, overflow: 'hidden', cursor: 'pointer', outline: RING, outlineOffset: 5},
  swatchFill: (color: string) => ({backgroundColor: color}),
  ringOn: {boxShadow: '0 0 0 3px var(--panel), 0 0 0 5px var(--color-text-primary)'},
  sizes: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8},
  size: {minWidth: 52, height: 44, paddingInline: 14, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-text-secondary)'}}, borderRadius: 14, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2},
  sizeOut: {borderStyle: 'dashed', color: 'var(--color-text-secondary)', fontWeight: 400},
  sizeOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  hint: {minHeight: 20, marginTop: 8},
  error: {color: 'var(--color-text-error)'},
  buy: {marginTop: 'auto'},

  facts: {display: {default: 'flex', [MID]: 'none'}, flexDirection: 'column', gap: 20, paddingInlineStart: 28, paddingTop: 44, borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  factsShown: {display: 'flex', paddingInlineStart: 0, paddingTop: 0, borderInlineStartWidth: 0},
  factsWide: {display: 'grid', gridColumn: '1 / -1', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 24, paddingInlineStart: 0, paddingTop: {default: 20, [PHONE]: 0}, borderInlineStartWidth: 0, borderTopWidth: {default: 1, [PHONE]: 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  weave: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', marginBlock: 8},
  thread: (width: string, color: string) => ({width, backgroundColor: color}),
  measure: {display: 'flex', gap: 28},
  big: {fontSize: '1.375rem', lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},

  bag: {width: 'min(340px, calc(100vw - 32px))', padding: 16},
  bagRow: {display: 'grid', gridTemplateColumns: '56px 1fr auto', gap: 12, alignItems: 'center', paddingBlock: 8},
  bagArt: {width: 56, height: 60, borderRadius: 10, backgroundColor: 'var(--tile)', overflow: 'hidden'},
  bagFoot: {display: 'flex', justifyContent: 'space-between', paddingBlock: 12, marginTop: 6, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontWeight: 600},
});

// ============= PIECES OF UI =============

function VegaMark() {
  return (
    <svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true" style={{display: 'block'}}>
      <path d="M2 3 H9 L13 14 L17 3 H24 L15.5 24 H10.5z" fill="var(--vega)" />
      <path d="M13 14 L17 3 H24 L15.5 24 H13z" fill="var(--page)" opacity="0.28" />
    </svg>
  );
}

function Cloth({id, hue, isMoving = false}: {id: PieceId; hue: HueId; isMoving?: boolean}) {
  return (
    <svg viewBox="0 0 240 280" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style={{display: 'block'}}>
      <g transform="translate(16 18.7) scale(0.8666)">
        <g {...stylex.props(isMoving && s.cloth)} style={{filter: 'drop-shadow(0 5px 6px var(--drop))'}}>
          <Garment id={id} hue={hue} />
        </g>
      </g>
    </svg>
  );
}

interface LookProps {
  piece: Piece;
  hue: HueId;
  size: string | null;
  mode: Mode;
  hasError: boolean;
  isWaiting: boolean;
  onHue: (hue: HueId) => void;
  onSize: (size: string) => void;
  onAdd: () => void;
  onStep: (by: number) => void;
  onClose: () => void;
}

function QuickLook({piece, hue, size, mode, hasError, isWaiting, onHue, onSize, onAdd, onStep, onClose}: LookProps) {
  const isNarrow = mode === 'drawer';
  const isOut = size !== null && piece.out.includes(\`\${hue} \${size}\`);
  const left = size !== null ? piece.low[\`\${hue} \${size}\`] : undefined;
  const at = size === null ? Math.floor(piece.sizes.length / 2) : piece.sizes.indexOf(size);
  const tone = toneOf(hue);
  const hint = hasError ? 'Pick a size first' : isOut ? \`Sold out in \${HUES[hue].name.toLowerCase()}. Back in about three weeks.\` : left ? \`\${left} left\` : size ? 'In stock, ships today' : piece.fit;
  return (
    <div {...stylex.props(s.look, isNarrow && s.lookNarrow, mode === 'dialog' && s.lookDialog)}>
      <div {...stylex.props(s.close, isNarrow && s.closeNarrow)}>
        <IconButton label="Close" variant="secondary" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <div {...stylex.props(s.lookArt, isNarrow && s.lookArtNarrow)}>
        <Cloth id={piece.id} hue={hue} />
        <div {...stylex.props(s.step)}>
          <IconButton label="Previous piece" variant="secondary" icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => onStep(-1)} />
          <IconButton label="Next piece" variant="secondary" icon={<Icon icon={ChevronRightIcon} size="sm" />} onClick={() => onStep(1)} />
        </div>
      </div>

      <div {...stylex.props(s.choices)}>
        <div>
          <h2 {...stylex.props(s.lookName)}>{piece.name}</h2>
          <div {...stylex.props(s.price)}>
            {piece.was && <span {...stylex.props(s.was)}>{money(piece.was)}</span>}
            {money(piece.price)}
          </div>
        </div>
        <p {...stylex.props(s.prose)}>{piece.text}</p>
        <div>
          <span {...stylex.props(s.strong)}>{HUES[hue].name}</span>
          <div {...stylex.props(s.swatches)} role="group" aria-label="Color">
            {piece.hues.map(id => {
              const isOn = id === hue;
              return <button key={id} type="button" aria-label={HUES[id].name} aria-pressed={isOn} onClick={() => onHue(id)} {...stylex.props(s.swatch, s.swatchFill(HUES[id].hex), isOn && s.ringOn)} />;
            })}
          </div>
        </div>
        <div>
          <span {...stylex.props(s.strong)}>Size</span>
          <div {...stylex.props(s.sizes)} role="group" aria-label="Size">
            {piece.sizes.map(id => {
              const isOn = id === size;
              const isGone = piece.out.includes(\`\${hue} \${id}\`);
              return (
                <button key={id} type="button" aria-pressed={isOn} aria-label={isGone ? \`\${id}, sold out\` : id} onClick={() => onSize(id)} {...stylex.props(s.size, isGone && s.sizeOut, isOn && s.sizeOn)}>
                  {id}
                </button>
              );
            })}
          </div>
          <div role={hasError ? 'alert' : 'status'} {...stylex.props(s.hint, hasError ? s.error : s.quiet)}>
            {hint}
          </div>
        </div>
        <div {...stylex.props(s.buy)}>
          <Button
            label={isOut ? (isWaiting ? 'We will email you' : 'Email me when it is back') : 'Add to bag'}
            variant={isOut && isWaiting ? 'secondary' : 'primary'}
            size="lg"
            width="100%"
            icon={isOut ? <Icon icon={isWaiting ? CheckIcon : BellIcon} size="sm" color="inherit" /> : undefined}
            onClick={onAdd}
          />
        </div>
      </div>

      <div {...stylex.props(s.facts, isNarrow && s.factsShown, mode === 'dialog' && s.factsWide)}>
        <div>
          <span {...stylex.props(s.quiet)}>{size ? \`Measured flat, \${size}\` : \`Measured flat, \${piece.sizes[at]}\`}</span>
          <div {...stylex.props(s.measure)}>
            {piece.measures.map(([name, from, by]) => (
              <div key={name}>
                <div {...stylex.props(s.big)}>{from + by * at} cm</div>
                <div>{name}</div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <span {...stylex.props(s.quiet)}>Made of</span>
          <div {...stylex.props(s.weave)} aria-hidden="true">
            {piece.fabric.map(([name, share], i) => {
              const color = i === 0 ? tone.base : tone.line;
              return <span key={name} {...stylex.props(s.thread(\`\${share}%\`, color))} />;
            })}
          </div>
          {piece.fabric.map(([name, share]) => \`\${share}% \${name.toLowerCase()}\`).join(', ')}
        </div>
        <div>
          <span {...stylex.props(s.quiet)}>Care</span>
          <div>{piece.care}</div>
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

interface BagLine {
  id: PieceId;
  hue: HueId;
  size: string;
  qty: number;
}

function Lookbook() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isMid = useMediaQuery('(max-width: 1039px)');
  const columns = isPhone ? 2 : isMid ? 3 : 4;
  const toast = useToast();
  const rowRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<Mode>('row');
  const [openId, setOpenId] = useState<PieceId | null>('cable');
  const [hues, setHues] = useState<Partial<Record<PieceId, HueId>>>({});
  const [sizes, setSizes] = useState<Partial<Record<PieceId, string>>>({cable: 'M'});
  const [errorId, setErrorId] = useState<PieceId | null>(null);
  const [waiting, setWaiting] = useState<string[]>([]);
  const [bag, setBag] = useState<BagLine[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);

  const at = indexOfPiece(openId);
  const piece = at < 0 ? null : PIECES[at];
  const hueOf = (p: Piece) => hues[p.id] ?? p.hues[0];
  const sizeOf = (p: Piece) => sizes[p.id] ?? (p.sizes.length === 1 ? p.sizes[0] : null);
  const count = bag.reduce((sum, l) => sum + l.qty, 0);
  const total = bag.reduce((sum, l) => sum + l.qty * byId(l.id).price, 0);
  /** The open row goes after the last piece on the picked piece's line. */
  const rowAfter = at < 0 ? -1 : Math.min(PIECES.length, (Math.floor(at / columns) + 1) * columns) - 1;

  function show(id: PieceId | null) {
    setErrorId(null);
    setOpenId(id);
    if (id && mode === 'row') window.requestAnimationFrame(() => rowRef.current?.scrollIntoView({block: 'nearest', behavior: 'smooth'}));
  }

  function step(by: number) {
    if (at < 0) return;
    show(PIECES[(at + by + PIECES.length) % PIECES.length].id);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (openId === null || (event.target instanceof HTMLElement && event.target.closest('[role="radiogroup"]'))) return;
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'Escape' && mode === 'row') setOpenId(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function add(p: Piece) {
    const hue = hueOf(p);
    const size = sizeOf(p);
    if (size === null) {
      setErrorId(p.id);
      return;
    }
    const key = \`\${p.id} \${hue} \${size}\`;
    if (p.out.includes(\`\${hue} \${size}\`)) {
      setWaiting(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));
      return;
    }
    setBag(prev => {
      const hit = prev.find(l => l.id === p.id && l.hue === hue && l.size === size);
      return hit ? prev.map(l => (l === hit ? {...l, qty: l.qty + 1} : l)) : [...prev, {id: p.id, hue, size, qty: 1}];
    });
    toast({body: \`\${p.name}, \${HUES[hue].name.toLowerCase()}, \${size} is in your bag\`, uniqueID: 'bag', collisionBehavior: 'overwrite'});
  }

  const look = piece && (
    <QuickLook
      key={piece.id}
      piece={piece}
      hue={hueOf(piece)}
      size={sizeOf(piece)}
      mode={mode}
      hasError={errorId === piece.id}
      isWaiting={waiting.includes(\`\${piece.id} \${hueOf(piece)} \${sizeOf(piece)}\`)}
      onHue={hue => setHues(prev => ({...prev, [piece.id]: hue}))}
      onSize={size => {
        setErrorId(null);
        setSizes(prev => ({...prev, [piece.id]: size}));
      }}
      onAdd={() => add(piece)}
      onStep={step}
      onClose={() => show(null)}
    />
  );
  const isDocked = mode === 'drawer' && piece !== null && !isMid;
  const notchLeft = \`\${(((at % columns) + 0.5) / columns) * 100}%\`;

  const bagPanel = (
    <div {...stylex.props(s.bag)}>
      {bag.length === 0 ? (
        <EmptyState isCompact icon={<Icon icon={ShoppingBagIcon} size="lg" />} title="Nothing in your bag" description="Open a piece, pick a size, add it." />
      ) : (
        <>
          {bag.map(l => (
            <div key={\`\${l.id}\${l.hue}\${l.size}\`} {...stylex.props(s.bagRow)}>
              <div {...stylex.props(s.bagArt)}>
                <Cloth id={l.id} hue={l.hue} />
              </div>
              <div>
                <div {...stylex.props(s.strong)}>{byId(l.id).name}</div>
                <div {...stylex.props(s.quiet)}>
                  {HUES[l.hue].name}, {l.size}
                  {l.qty > 1 ? \`, \${l.qty} of them\` : ''}
                </div>
              </div>
              <IconButton label={\`Remove \${byId(l.id).name}\`} variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setBag(prev => prev.filter(x => x !== l))} />
            </div>
          ))}
          <div {...stylex.props(s.bagFoot)}>
            <span>Total</span>
            <span {...stylex.props(s.num)}>{money(total)}</span>
          </div>
          <Button label="Go to checkout" variant="primary" width="100%" onClick={() => toast({body: 'Checkout would open here'})} />
        </>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root, isDocked && s.docked)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <VegaMark />
                Vega
              </div>
              <Popover label="Bag" isOpen={isBagOpen} onOpenChange={setIsBagOpen} padding={0} placement="below" alignment="end" content={<div style={VARS}>{bagPanel}</div>}>
                <Button
                  label={\`Bag, \${count}\`}
                  variant="ghost"
                  size="lg"
                  icon={<Icon icon={ShoppingBagIcon} size="sm" />}
                  endContent={
                    <span key={count} {...stylex.props(s.count, count > 0 && s.popped)}>
                      {count}
                    </span>
                  }
                >
                  Bag
                </Button>
              </Popover>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.top)}>
                <h1 {...stylex.props(s.h1)}>Eight pieces for winter</h1>
                <SegmentedControl label="How a piece opens" value={mode} onChange={value => setMode(value as Mode)} layout={isPhone ? 'fill' : 'hug'}>
                  <SegmentedControlItem value="row" label="In place" icon={<Icon icon={Rows3Icon} size="sm" color="inherit" />} />
                  <SegmentedControlItem value="drawer" label="Drawer" icon={<Icon icon={PanelRightIcon} size="sm" color="inherit" />} />
                  <SegmentedControlItem value="dialog" label="Dialog" icon={<Icon icon={SquareIcon} size="sm" color="inherit" />} />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.grid, isDocked && s.gridDocked)}>
                {PIECES.flatMap((p, i) => {
                  const hue = hueOf(p);
                  const isOn = p.id === openId;
                  const tile = (
                    <article key={p.id} {...stylex.props(s.tile)}>
                      <button type="button" aria-label={\`Quick look at \${p.name}\`} aria-expanded={isOn} onClick={() => show(isOn ? null : p.id)} {...stylex.props(s.stage, isOn && s.stageOn)}>
                        <Cloth id={p.id} hue={hue} isMoving />
                        {p.was && <span {...stylex.props(s.sale)}>Save {money(p.was - p.price)}</span>}
                      </button>
                      <div>
                        <div {...stylex.props(s.line)}>
                          <span {...stylex.props(s.name)}>{p.name}</span>
                          <span {...stylex.props(s.num)}>
                            {p.was && !isPhone && <span {...stylex.props(s.was)}>{money(p.was)}</span>}
                            {money(p.price)}
                          </span>
                        </div>
                        <div {...stylex.props(s.dots)} role="group" aria-label={\`\${p.name} colors\`}>
                          {p.hues.map(id => {
                            const isHue = id === hue;
                            return (
                              <button key={id} type="button" aria-label={HUES[id].name} aria-pressed={isHue} title={HUES[id].name} onClick={() => setHues(prev => ({...prev, [p.id]: id}))} {...stylex.props(s.dotHit)}>
                                <span {...stylex.props(s.dot(HUES[id].hex), isHue && s.dotOn)} />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                  if (mode !== 'row' || i !== rowAfter) return [tile];
                  return [
                    tile,
                    <div key="row" ref={rowRef} role="region" aria-label={piece?.name} {...stylex.props(s.row)}>
                      <span {...stylex.props(s.notch(notchLeft))} />
                      {look}
                    </div>,
                  ];
                })}
              </div>
            </div>
          </LayoutContent>
        }
      />

      <Drawer isOpen={mode === 'drawer' && piece !== null} onOpenChange={isOpen => !isOpen && show(null)} label={piece?.name ?? 'Piece'} hasScrim={false} width={isPhone ? '88vw' : 420} padding={0} style={{['--panel' as string]: 'var(--color-background-surface)'}}>
        <div style={{height: '100%', overflowY: 'auto'}}>{mode === 'drawer' && look}</div>
      </Drawer>

      <Dialog isOpen={mode === 'dialog' && piece !== null} onOpenChange={isOpen => !isOpen && show(null)} width={isPhone ? 'calc(100vw - 24px)' : 820} padding={0} aria-label={piece?.name ?? 'Piece'} style={{['--panel' as string]: 'var(--color-background-surface)'}}>
        {mode === 'dialog' && look}
      </Dialog>
    </div>
  );
}

export default function ProductQuickviewShowcase() {
  return (
    <ToastViewport position="bottomStart">
      <Lookbook />
    </ToastViewport>
  );
}
`;export{e as default};