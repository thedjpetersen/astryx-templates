var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Norrby, a catalog of sixteen objects for the house.
 *
 * Frame: Layout height="fill". 64px header (mark, search, saved, bag) over one
 * scrolling page: a strip of departments, a filter bar that sticks, and the
 * grid. The first result takes a two by two place on wide screens.
 *
 * Every object is drawn in SVG from one base color, so picking a finish in the
 * filter bar repaints the whole catalog, not only the matching swatch. Each
 * drawing also knows its own outline, which is what "Measurements" draws on.
 *
 * Interaction contract:
 *   department, finish, price, stock, search   combine; counts ignore own group
 *   swatch on a tile        repaints that tile only
 *   plus on a tile          adds the finish shown to the bag
 *   tile                    opens the object; arrow keys step through results
 *   bag                     quantities, subtotal, and what is left to free delivery
 *
 * Responsive contract:
 *   >=1100px  four columns, first result 2x2
 *   >=720px   three columns, first result 2x2
 *   <720px    two columns, first result full width; search moves to its own
 *             row; departments and finishes scroll sideways inside their strip
 *
 * Fixture policy: fixed prices and stock, no clock, no network images.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
  MinusIcon,
  PlusIcon,
  RulerIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from 'lucide-react';

// ============= COLOR =============

function mix(from: string, to: string, amount: number) {
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const channel = (shift: number) => {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    return Math.round(x + (y - x) * amount);
  };
  return \`rgb(\${channel(16)}, \${channel(8)}, \${channel(0)})\`;
}

interface Tone {
  base: string;
  shade: string;
  deep: string;
  light: string;
  glint: string;
}

function toneOf(hex: string): Tone {
  return {
    base: hex,
    shade: mix(hex, '#1A120C', 0.24),
    deep: mix(hex, '#1A120C', 0.5),
    light: mix(hex, '#FFFFFF', 0.2),
    glint: mix(hex, '#FFFFFF', 0.45),
  };
}

type FinishId = 'oak' | 'walnut' | 'clay' | 'brass' | 'sage' | 'bone' | 'ink';

const FINISHES: Record<FinishId, {name: string; hex: string}> = {
  oak: {name: 'Oak', hex: '#CF9F68'},
  walnut: {name: 'Walnut', hex: '#80543A'},
  clay: {name: 'Clay', hex: '#BC5C3D'},
  brass: {name: 'Brass', hex: '#CBA045'},
  sage: {name: 'Sage', hex: '#7F9378'},
  bone: {name: 'Bone', hex: '#E9DFCE'},
  ink: {name: 'Ink', hex: '#3D434B'},
};

const FINISH_IDS = Object.keys(FINISHES) as FinishId[];

const TONES = Object.fromEntries(FINISH_IDS.map(id => [id, toneOf(FINISHES[id].hex)])) as Record<FinishId, Tone>;

// ============= DRAWINGS (240 x 240, floor at 206) =============

type ArtId =
  | 'arc' | 'sling' | 'pendants' | 'sidetable' | 'vase' | 'stool' | 'bench' | 'mushroom'
  | 'pitcher' | 'bowls' | 'cushion' | 'throw' | 'shelf' | 'candles' | 'armchair' | 'mirror';

function Drawing({art, t}: {art: ArtId; t: Tone}): ReactNode {
  switch (art) {
    case 'arc':
      return (
        <g>
          <path d="M66 200 V104 C66 20 178 10 178 74" fill="none" stroke={t.shade} strokeWidth="5" strokeLinecap="round" />
          <path d="M65 200 V104 C65 21 177 11 177 74" fill="none" stroke={t.glint} strokeWidth="1.2" opacity="0.7" />
          <path d="M36 200 a30 7 0 0 1 60 0 v3 a30 7 0 0 1 -60 0z" fill="#8E8A84" />
          <ellipse cx="66" cy="200" rx="30" ry="7" fill="#C9C5BE" />
          <path d="M50 199 q10 -4 18 1 t16 -1" fill="none" stroke="#A5A099" strokeWidth="1" />
          <path d="M142 109 L214 109 L226 204 a48 8 0 0 1 -96 0z" fill="var(--glow)" />
          <circle cx="178" cy="110" r="13" fill="#FFF1CC" />
          <path d="M142 110 C142 84 158 74 178 74 C198 74 214 84 214 110z" fill={t.base} />
          <path d="M142 110 C142 84 158 74 178 74 C160 80 154 92 153 110z" fill={t.light} />
          <path d="M200 110 C200 92 194 80 178 74 C198 74 214 84 214 110z" fill={t.shade} />
          <rect x="173" y="68" width="10" height="8" rx="2" fill={t.deep} />
        </g>
      );
    case 'sling':
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M96 140 L70 204 M176 134 L190 204" stroke={t.deep} strokeWidth="6" />
          <path d="M60 62 L104 154 L196 128" stroke={t.shade} strokeWidth="6" />
          <path d="M92 150 L176 204 M168 142 L82 204" stroke={t.shade} strokeWidth="5.5" />
          <path d="M66 70 C78 112 84 138 104 146 C130 155 160 142 190 126" stroke={t.base} strokeWidth="17" />
          <path d="M64 66 C76 108 82 133 102 141 C128 150 158 137 188 121" stroke={t.light} strokeWidth="5" />
          <path d="M71 86 l10 -4 M80 112 l10 -5 M122 153 l1 -12 M154 145 l-4 -12" stroke={t.shade} strokeWidth="1.4" />
          <path d="M56 60 l14 -5" stroke={t.deep} strokeWidth="7" />
        </g>
      );
    case 'pendants':
      return (
        <g>
          {([[76, 96, 27], [122, 142, 31], [170, 82, 23]] as const).map(([x, y, r]) => (
            <g key={x}>
              <path d={\`M\${x} -80 V\${y - r}\`} stroke={t.deep} strokeWidth="1.8" />
              <circle cx={x} cy={y} r={r} fill={t.base} />
              <path d={\`M\${x} \${y - r} a\${r} \${r} 0 0 1 0 \${2 * r} a\${r * 0.62} \${r} 0 0 0 0 \${-2 * r}\`} fill={t.shade} opacity="0.75" />
              <ellipse cx={x - r * 0.38} cy={y - r * 0.4} rx={r * 0.2} ry={r * 0.32} fill={t.glint} transform={\`rotate(28 \${x - r * 0.38} \${y - r * 0.4})\`} />
              <path d={\`M\${x - r * 0.62} \${y + r * 0.78} a\${r} \${r * 0.36} 0 0 0 \${r * 1.24} 0\`} fill="#FFF1CC" />
              <rect x={x - 5} y={y - r - 7} width="10" height="9" rx="2" fill={t.deep} />
            </g>
          ))}
        </g>
      );
    case 'sidetable':
      return (
        <g>
          <path d="M118 124 L122 124 L128 192 L112 192z" fill={t.deep} />
          <path d="M80 124 L90 124 L82 204 L74 204z" fill={t.shade} />
          <path d="M150 124 L160 124 L166 204 L158 204z" fill={t.shade} />
          <path d="M58 112 v7 a62 13 0 0 0 124 0 v-7z" fill={t.shade} />
          <ellipse cx="120" cy="112" rx="62" ry="13" fill={t.base} />
          <path d="M72 109 q46 -9 92 -1 M80 116 q42 6 84 -1 M96 112 q26 -3 50 0" fill="none" stroke={t.shade} strokeWidth="1" opacity="0.6" />
          <path d="M96 109 v-15 h20 v15 a10 3 0 0 1 -20 0z" fill="#F4F0E8" />
          <path d="M116 97 q9 0 8 6 q-1 5 -8 5" fill="none" stroke="#F4F0E8" strokeWidth="2.6" />
          <ellipse cx="106" cy="94" rx="10" ry="2.6" fill="#5B4030" />
        </g>
      );
    case 'vase':
      return (
        <g>
          <g fill="none" stroke="#6E5A45" strokeLinecap="round" strokeWidth="2">
            <path d="M120 74 C116 48 100 36 92 14 M120 74 C124 46 142 38 150 20 M112 50 C104 46 96 46 88 40" />
          </g>
          <g fill="#8D9C79">
            <ellipse cx="90" cy="12" rx="5" ry="10" transform="rotate(-24 90 12)" />
            <ellipse cx="104" cy="32" rx="5" ry="10" transform="rotate(40 104 32)" />
            <ellipse cx="84" cy="38" rx="5" ry="10" transform="rotate(-70 84 38)" />
            <ellipse cx="152" cy="18" rx="5" ry="10" transform="rotate(30 152 18)" />
            <ellipse cx="134" cy="32" rx="5" ry="10" transform="rotate(-38 134 32)" />
          </g>
          <path d="M106 72 C106 94 74 108 74 150 C74 186 96 204 120 204 C144 204 166 186 166 150 C166 108 134 94 134 72z" fill={t.base} />
          <path d="M106 72 C106 94 74 108 74 150 C74 186 96 204 120 204 C98 196 90 176 92 150 C94 116 116 98 116 72z" fill={t.light} />
          <path d="M134 72 C134 94 166 108 166 150 C166 186 144 204 120 204 C146 190 150 168 148 146 C146 118 128 96 128 72z" fill={t.shade} />
          <ellipse cx="120" cy="72" rx="14" ry="3.6" fill={t.deep} />
          <path d="M76 138 q44 10 88 0 M74 152 q46 11 92 0" fill="none" stroke={t.deep} strokeWidth="1.2" opacity="0.45" />
        </g>
      );
    case 'stool':
      return (
        <g>
          <path d="M116 116 h9 l3 84 h-14z" fill={t.deep} />
          <path d="M84 114 h11 l-13 92 h-8z" fill={t.shade} />
          <path d="M145 114 h11 l10 92 h-8z" fill={t.shade} />
          <path d="M81 164 q39 10 79 0" fill="none" stroke={t.base} strokeWidth="5" />
          <path d="M72 102 q0 -9 14 -10 q34 -4 68 0 q14 1 14 10 v6 q0 9 -14 10 q-34 4 -68 0 q-14 -1 -14 -10z" fill={t.shade} />
          <ellipse cx="120" cy="101" rx="48" ry="11" fill={t.base} />
          <path d="M84 98 q34 -7 70 0 M82 104 q38 5 74 0" fill="none" stroke={t.shade} strokeWidth="1" opacity="0.6" />
        </g>
      );
    case 'bench':
      return (
        <g>
          <path d="M42 142 h12 l-4 64 h-10z M186 142 h12 l2 64 h-10z" fill={t.shade} />
          <path d="M62 142 h9 l-2 50 h-7z M169 142 h9 l0 50 h-7z" fill={t.deep} />
          <rect x="20" y="130" width="200" height="14" rx="3" fill={t.base} />
          <rect x="20" y="130" width="200" height="4" rx="2" fill={t.light} />
          <path d="M30 138 h70 M116 139 h84 M54 141 h60" stroke={t.shade} strokeWidth="1" opacity="0.6" />
          <path d="M66 130 q-3 -13 12 -13 h54 q14 0 12 13z" fill="#D9D2C5" />
          <path d="M68 126 q36 -5 74 0" fill="none" stroke="#BDB4A3" strokeWidth="1.4" />
        </g>
      );
    case 'mushroom':
      return (
        <g>
          <path d="M60 122 L180 122 L206 203 a86 9 0 0 1 -172 0z" fill="var(--glow)" />
          <path d="M104 120 h32 l6 74 h-44z" fill={t.shade} />
          <path d="M104 120 h12 l-6 74 h-12z" fill={t.base} />
          <path d="M84 198 a36 9 0 0 1 72 0 v3 a36 8 0 0 1 -72 0z" fill={t.shade} />
          <ellipse cx="120" cy="197" rx="36" ry="8" fill={t.base} />
          <ellipse cx="120" cy="120" rx="60" ry="9" fill="#FFF1CC" />
          <path d="M54 120 C54 78 84 56 120 56 C156 56 186 78 186 120 a66 9 0 0 0 -132 0z" fill={t.base} />
          <path d="M54 120 C54 78 84 56 120 56 C92 66 76 86 74 114 q-14 2 -20 6z" fill={t.light} />
          <path d="M186 120 C186 78 156 56 120 56 C150 70 164 90 166 114 q14 2 20 6z" fill={t.shade} />
        </g>
      );
    case 'pitcher':
      return (
        <g>
          <path d="M150 112 C184 104 188 164 152 172" fill="none" stroke={t.shade} strokeWidth="9" strokeLinecap="round" />
          <path d="M84 88 L74 78 C90 82 140 82 150 88 C150 122 160 138 160 166 C160 192 144 204 118 204 C92 204 76 192 76 166 C76 138 86 122 86 98z" fill={t.base} />
          <path d="M84 88 L74 78 C80 80 90 81 100 82 C104 112 92 138 92 168 C92 186 100 198 112 204 C90 203 76 192 76 166 C76 138 86 122 86 98z" fill={t.light} />
          <path d="M150 88 C150 122 160 138 160 166 C160 192 144 204 122 204 C142 194 146 178 144 160 C142 136 136 118 136 85z" fill={t.shade} />
          <path d="M80 82 C96 78 140 80 150 88 C130 92 96 92 84 88z" fill={t.deep} />
          <path d="M77 162 q42 9 83 0" fill="none" stroke={t.deep} strokeWidth="1.2" opacity="0.4" />
        </g>
      );
    case 'bowls':
      return (
        <g>
          <path d="M88 118 h64 c0 14 -14 24 -32 24 s-32 -10 -32 -24z" fill={t.light} />
          <ellipse cx="120" cy="118" rx="32" ry="6" fill={t.shade} />
          <path d="M74 136 h92 c0 18 -20 30 -46 30 s-46 -12 -46 -30z" fill={t.base} />
          <path d="M74 136 a46 8 0 0 1 14 -5 c4 12 16 18 32 18 s28 -6 32 -18 a46 8 0 0 1 14 5 q-46 12 -92 0z" fill={t.shade} />
          <path d="M56 160 h128 c0 26 -24 42 -48 42 h-32 c-24 0 -48 -16 -48 -42z" fill={t.shade} />
          <path d="M56 160 q30 -9 24 -8 c4 10 20 18 40 18 s36 -8 40 -18 q14 3 24 8 q-64 16 -128 0z" fill={t.deep} />
          <path d="M56 160 q64 16 128 0 c0 6 -2 12 -5 17 q-60 12 -118 0 c-3 -5 -5 -11 -5 -17z" fill={t.base} />
          <rect x="98" y="200" width="44" height="5" rx="1.5" fill={t.deep} />
        </g>
      );
    case 'cushion':
      return (
        <g>
          <path d="M52 92 C82 100 158 100 190 88 C180 118 180 172 192 204 C160 194 84 194 50 206 C62 172 62 122 52 92z" fill={t.base} />
          <path d="M52 92 C82 100 158 100 190 88 C188 95 186 102 185 110 C150 118 94 118 59 112 C57 104 55 98 52 92z" fill={t.light} />
          <path d="M190 88 C180 118 180 172 192 204 C184 201 176 199 166 198 C158 168 160 124 172 94z" fill={t.shade} />
          <g fill="none" stroke={t.deep} strokeWidth="1.3" opacity="0.5">
            <path d="M80 98 C86 130 84 168 78 199 M100 100 C104 130 104 166 100 197 M120 100 V197 M140 99 C136 130 136 166 141 197 M160 96 C154 130 155 166 162 198" />
          </g>
          <path d="M52 92 C82 100 158 100 190 88 M50 206 C84 194 160 194 192 204" fill="none" stroke={t.glint} strokeWidth="1.4" />
        </g>
      );
    case 'throw':
      return (
        <g>
          <rect x="46" y="176" width="148" height="28" rx="13" fill={t.shade} />
          <rect x="46" y="150" width="148" height="29" rx="13" fill={t.base} />
          <rect x="50" y="125" width="140" height="28" rx="13" fill={t.light} />
          <path d="M104 125 h40 v79 h-40z" fill={t.glint} opacity="0.55" />
          <path d="M110 125 v79 M116 125 v79 M132 125 v79 M138 125 v79" stroke={t.deep} strokeWidth="1.4" opacity="0.5" />
          <path d="M58 146 q60 8 126 0 M54 172 q64 8 132 0 M54 198 q64 6 132 0" fill="none" stroke={t.deep} strokeWidth="1.2" opacity="0.4" />
          <g stroke={t.shade} strokeWidth="2" strokeLinecap="round">
            {[0, 1, 2, 3, 4, 5, 6].map(i => (
              <path key={i} d={\`M\${106 + i * 6} 203 v\${8 + (i % 2) * 3}\`} />
            ))}
          </g>
        </g>
      );
    case 'shelf':
      return (
        <g>
          <path d="M56 36 h6 v170 h-6z M178 36 h6 v170 h-6z" fill={t.shade} />
          <path d="M68 44 h3 v154 h-3z M169 44 h3 v154 h-3z" fill={t.deep} />
          <g>
            <path d="M74 50 h9 v30 h-9z" fill="#A65A3E" />
            <path d="M84 46 h7 v34 h-7z" fill="#E7DDCB" />
            <path d="M92 52 h10 v28 h-10z" fill="#5F7580" />
            <circle cx="146" cy="68" r="12" fill="#D8CDB9" />
            <path d="M82 108 h30 c0 12 -7 18 -15 18 s-15 -6 -15 -18z" fill="#8D9C79" />
            <path d="M136 98 h18 l4 28 h-26z" fill="#BFB4A0" />
            <rect x="76" y="156" width="36" height="16" rx="2" fill="#C7A77C" />
            <rect x="78" y="146" width="30" height="10" rx="2" fill="#E7DDCB" />
            <path d="M140 172 v-24 q0 -6 8 -6 t8 6 v24z" fill="#6E5A52" />
          </g>
          {[36, 80, 126, 172].map(y => (
            <g key={y}>
              <rect x="54" y={y} width="132" height="7" rx="1" fill={t.base} />
              <rect x="54" y={y} width="132" height="2" rx="1" fill={t.light} />
            </g>
          ))}
        </g>
      );
    case 'candles':
      return (
        <g>
          {([[84, 128, 15], [120, 96, 17], [158, 146, 14]] as const).map(([x, y, r]) => (
            <g key={x}>
              <path d={\`M\${x} \${y - 57} q7 9 0 15 q-7 -6 0 -15\`} fill="#F3B544" />
              <rect x={x - 5} y={y - 41} width="10" height="44" rx="1.5" fill="#F4EEE1" />
              <rect x={x + 1} y={y - 41} width="4" height="44" rx="1.5" fill="#DDD3BF" />
              <path d={\`M\${x - 9} \${y} h18 l-3 8 h-12z\`} fill={t.light} />
              <path d={\`M\${x - 3.5} \${y + 8} h7 V198 h-7z\`} fill={t.shade} />
              <path d={\`M\${x - r - 4} 202 q\${r} -12 \${r + 4} -12 q4 0 \${r + 4} 12 v3 h\${-2 * r - 8}z\`} fill={t.base} />
              <circle cx={x} cy={(y + 200) / 2 + 2} r="6" fill={t.base} />
            </g>
          ))}
        </g>
      );
    case 'armchair':
      return (
        <g>
          <path d="M52 190 h9 v16 h-7z M179 190 h9 l-2 16 h-7z" fill="#6B4A34" />
          <path d="M58 104 q0 -18 18 -18 h88 q18 0 18 18 v56 h-124z" fill={t.base} />
          <path d="M66 104 q0 -11 12 -11 h84 q12 0 12 11 v50 h-108z" fill={t.light} />
          <path d="M120 93 v61" stroke={t.shade} strokeWidth="1.4" opacity="0.6" />
          <rect x="62" y="148" width="116" height="25" rx="8" fill={t.light} />
          <path d="M62 163 h116 v2 q0 8 -8 8 h-100 q-8 0 -8 -8z" fill={t.shade} opacity="0.5" />
          <rect x="56" y="170" width="128" height="24" rx="4" fill={t.shade} />
          <path d="M34 142 q0 -14 16 -14 t16 14 v52 h-28 q-4 0 -4 -5z" fill={t.base} />
          <path d="M174 142 q0 -14 16 -14 t16 14 v47 q0 5 -4 5 h-28z" fill={t.shade} />
          <path d="M34 142 q0 -14 16 -14 t16 14 q-4 -7 -16 -7 t-16 7z" fill={t.glint} opacity="0.8" />
        </g>
      );
    case 'mirror':
      return (
        <g>
          <path d="M72 206 V90 C72 54 92 34 122 34 C152 34 172 54 172 90 V206z" fill={t.base} />
          <path d="M72 206 V90 C72 54 92 34 122 34 C94 38 78 58 78 92 V206z" fill={t.light} />
          <path d="M81 198 V92 C81 62 98 43 122 43 C146 43 163 62 163 92 V198z" fill="#C5D2D8" />
          <path d="M81 170 L163 112 V198 H81z" fill="#A9BAC2" />
          <path d="M92 142 L142 58 M100 158 L154 70" stroke="#F2F7F9" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
          <rect x="68" y="199" width="108" height="7" rx="2" fill={t.shade} />
        </g>
      );
  }
}

// ============= CATALOG =============

type DeptId = 'lighting' | 'seating' | 'tables' | 'vessels' | 'textiles' | 'accents';

const DEPARTMENTS: {id: DeptId; name: string; art: ArtId; finish: FinishId}[] = [
  {id: 'lighting', name: 'Lighting', art: 'mushroom', finish: 'clay'},
  {id: 'seating', name: 'Seating', art: 'armchair', finish: 'sage'},
  {id: 'tables', name: 'Tables and storage', art: 'sidetable', finish: 'oak'},
  {id: 'vessels', name: 'Vessels', art: 'pitcher', finish: 'bone'},
  {id: 'textiles', name: 'Textiles', art: 'throw', finish: 'walnut'},
  {id: 'accents', name: 'Mirrors and candles', art: 'mirror', finish: 'brass'},
];

interface Product {
  id: string;
  name: string;
  maker: string;
  material: string;
  dept: DeptId;
  art: ArtId;
  price: number;
  was?: number;
  finishes: FinishId[];
  /** Units on hand; 0 means the note in \`back\` applies. */
  stock: number;
  back?: string;
  isNew?: boolean;
  /** Outline in drawing units: left, top, right, bottom. */
  box: [number, number, number, number];
  wide: number;
  tall: number;
  deep: number;
  text: string;
}

const PRODUCTS: Product[] = [
  {id: 'arc', name: 'Halo arc lamp', maker: 'Ferrow', material: 'Steel, travertine foot', dept: 'lighting', art: 'arc', price: 480, finishes: ['clay', 'brass', 'ink'], stock: 14, isNew: true, box: [36, 28, 214, 206], wide: 142, tall: 198, deep: 38, text: 'One bent tube carries the shade out over a sofa, so the light lands on the page and not in your eyes. The travertine foot weighs 16 kg and keeps it standing.'},
  {id: 'sling', name: 'Sling chair', maker: 'Fern & Frame', material: 'Ash, saddle leather', dept: 'seating', art: 'sling', price: 640, finishes: ['walnut', 'ink', 'clay'], stock: 6, box: [56, 55, 196, 206], wide: 68, tall: 82, deep: 74, text: 'A single hide hung between two ash frames. It is firm for the first month and then takes your shape.'},
  {id: 'vase', name: 'Shoulder vase', maker: 'Kiln House', material: 'Stoneware', dept: 'vessels', art: 'vase', price: 86, finishes: ['sage', 'bone', 'clay', 'ink'], stock: 32, box: [74, 70, 166, 205], wide: 19, tall: 28, deep: 19, text: 'Thrown on the wheel, with two finger lines left at the shoulder. Watertight, and heavy enough for branches.'},
  {id: 'sidetable', name: 'Drift side table', maker: 'Fern & Frame', material: 'Solid wood', dept: 'tables', art: 'sidetable', price: 239, was: 289, finishes: ['oak', 'walnut', 'ink'], stock: 11, box: [58, 98, 182, 205], wide: 48, tall: 46, deep: 48, text: 'Three legs, so it never rocks on an old floor. The top is turned from one board.'},
  {id: 'pendants', name: 'Lumen pendant trio', maker: 'Ferrow', material: 'Spun aluminium', dept: 'lighting', art: 'pendants', price: 349, finishes: ['bone', 'brass', 'sage', 'ink'], stock: 3, box: [49, 52, 194, 173], wide: 72, tall: 60, deep: 30, text: 'Three shades from one ceiling plate. Set each cord to its own height when you hang it.'},
  {id: 'armchair', name: 'Block armchair', maker: 'Fern & Frame', material: 'Wool boucle, oak feet', dept: 'seating', art: 'armchair', price: 890, finishes: ['sage', 'bone', 'clay'], stock: 4, box: [34, 86, 206, 206], wide: 92, tall: 71, deep: 84, text: 'Deep enough to sit sideways in. The covers zip off, and the seat cushion turns over.'},
  {id: 'pitcher', name: 'Pour pitcher', maker: 'Kiln House', material: 'Stoneware, 1.2 L', dept: 'vessels', art: 'pitcher', price: 58, finishes: ['bone', 'sage', 'clay'], stock: 41, box: [74, 78, 180, 205], wide: 17, tall: 20, deep: 13, text: 'The spout is cut sharp so it does not drip. Fine for water, milk or cut flowers.'},
  {id: 'throw', name: 'Waffle throw', maker: 'Alba', material: 'Merino wool', dept: 'textiles', art: 'throw', price: 129, finishes: ['clay', 'sage', 'bone', 'ink'], stock: 27, box: [46, 125, 194, 212], wide: 130, tall: 180, deep: 1, text: 'A deep waffle weave that traps warm air without the weight. Washed before it ships, so it will not shrink on you.'},
  {id: 'mushroom', name: 'Morel table lamp', maker: 'Ferrow', material: 'Powder-coated steel', dept: 'lighting', art: 'mushroom', price: 195, was: 230, finishes: ['brass', 'clay', 'sage', 'ink'], stock: 19, box: [54, 56, 186, 206], wide: 32, tall: 37, deep: 32, text: 'Turn the cap to dim it. The light stays low on the table and leaves the room dark.'},
  {id: 'stool', name: 'Three leg stool', maker: 'Fern & Frame', material: 'Solid wood', dept: 'seating', art: 'stool', price: 165, finishes: ['oak', 'walnut', 'ink'], stock: 0, back: 'Back in March', box: [72, 90, 168, 206], wide: 36, tall: 45, deep: 36, text: 'A dished seat and a ring to put your feet on. Also a good bedside table.'},
  {id: 'mirror', name: 'Arch floor mirror', maker: 'Osk', material: 'Glass, metal frame', dept: 'accents', art: 'mirror', price: 420, finishes: ['brass', 'ink', 'bone'], stock: 8, box: [68, 34, 176, 206], wide: 76, tall: 172, deep: 4, text: 'Stands on the floor and leans on the wall. A strap for fixing it to the wall is in the box.'},
  {id: 'bowls', name: 'Nesting bowls, three', maker: 'Kiln House', material: 'Stoneware', dept: 'vessels', art: 'bowls', price: 74, finishes: ['sage', 'bone', 'clay', 'ink'], stock: 38, isNew: true, box: [56, 112, 184, 205], wide: 26, tall: 11, deep: 26, text: 'One for salad, one for dough, one for eggs. They stack into the space of the largest.'},
  {id: 'bench', name: 'Long bench', maker: 'Fern & Frame', material: 'Solid wood', dept: 'seating', art: 'bench', price: 395, finishes: ['oak', 'walnut', 'ink'], stock: 5, box: [20, 117, 220, 206], wide: 140, tall: 45, deep: 34, text: 'Seats three at a table or one person with a boot to tie in the hall.'},
  {id: 'cushion', name: 'Channel cushion', maker: 'Alba', material: 'Cotton velvet', dept: 'textiles', art: 'cushion', price: 64, finishes: ['clay', 'sage', 'brass', 'ink'], stock: 52, box: [50, 88, 192, 206], wide: 50, tall: 50, deep: 14, text: 'Stitched in even channels so the filling stays where it is. Duck feather inside.'},
  {id: 'shelf', name: 'Open shelf', maker: 'Osk', material: 'Ash, steel pins', dept: 'tables', art: 'shelf', price: 560, finishes: ['oak', 'walnut', 'ink'], stock: 7, box: [54, 36, 186, 206], wide: 110, tall: 142, deep: 32, text: 'Goes together without tools in about ten minutes. Put two side by side and they share a post.'},
  {id: 'candles', name: 'Turned holders, three', maker: 'Osk', material: 'Cast metal', dept: 'accents', art: 'candles', price: 98, finishes: ['brass', 'ink', 'clay'], stock: 0, back: 'Back in April', box: [65, 39, 176, 205], wide: 26, tall: 24, deep: 9, text: 'Three heights, sold together. They take a standard 22 mm dinner candle.'},
];

const byId = (id: string) => PRODUCTS.find(p => p.id === id) as Product;
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
const PRICE_MAX = 900;
const PRICE_STEP = 100;
const FREE_DELIVERY = 600;

type Sort = 'featured' | 'low' | 'high' | 'new';

const SORTS = [
  {value: 'featured', label: 'Featured'},
  {value: 'new', label: 'Newest'},
  {value: 'low', label: 'Price, low to high'},
  {value: 'high', label: 'Price, high to low'},
];

// ============= STYLES =============

const VARS = {
  '--norr': 'light-dark(#8C3F22, #F0A88A)',
  '--norr-on': 'light-dark(#FFFFFF, #2A1209)',
  '--norr-soft': 'light-dark(rgba(140, 63, 34, 0.1), rgba(240, 168, 138, 0.16))',
  '--wall': 'light-dark(#F1ECE4, #34322F)',
  '--floor': 'light-dark(#E5DDD1, #2A2826)',
  '--cast': 'light-dark(rgba(66, 46, 30, 0.2), rgba(0, 0, 0, 0.42))',
  '--glow': 'light-dark(rgba(255, 226, 160, 0.3), rgba(255, 226, 160, 0.13))',
  '--rule': 'light-dark(#8C3F22, #F6C2AA)',
  '--page': 'light-dark(#FFFFFF, #18181A)',
} as CSSProperties;

const MID = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},

  header: {display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, columnGap: {default: 24, [PHONE]: 4}, rowGap: 10, width: '100%', minHeight: 64, paddingBlock: {default: 0, [PHONE]: 12}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em', flexGrow: {default: 0, [PHONE]: 1}},
  searchBox: {flexGrow: 1, maxWidth: {default: 440, [PHONE]: 'none'}, order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  push: {flexGrow: {default: 1, [PHONE]: 0}},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--norr)', color: 'var(--norr-on)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  page: {maxWidth: 1480, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBottom: 72},

  strip: {display: 'grid', gridAutoFlow: 'column', gridAutoColumns: {default: 'minmax(0, 1fr)', [MID]: '148px', [PHONE]: '116px'}, gap: {default: 12, [PHONE]: 8}, paddingTop: {default: 20, [PHONE]: 16}, overflowX: {default: 'visible', [MID]: 'auto'}, scrollbarWidth: 'none', paddingBlockEnd: 4, marginInline: {default: 0, [MID]: -32, [PHONE]: -16}, paddingInline: {default: 0, [MID]: 32, [PHONE]: 16}},
  dept: {display: 'flex', flexDirection: 'column', gap: 8, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 14, outline: RING, outlineOffset: 2},
  deptArt: {display: 'block', height: {default: 84, [PHONE]: 72}, borderRadius: 14, overflow: 'hidden', backgroundColor: 'var(--wall)', boxShadow: {default: 'inset 0 0 0 1px transparent', [HOVER]: {default: 'inset 0 0 0 1px transparent', ':hover': 'inset 0 0 0 1px var(--color-border-emphasized)'}}, transitionProperty: 'box-shadow', transitionDuration: {default: '140ms', [CALM]: '0ms'}},
  deptOn: {boxShadow: 'inset 0 0 0 2px var(--norr)'},
  deptName: {display: 'flex', justifyContent: 'space-between', gap: 6, paddingInline: 2, fontWeight: 500, whiteSpace: 'nowrap'},
  deptText: {overflow: 'hidden', textOverflow: 'ellipsis'},

  bar: {position: 'sticky', top: 0, zIndex: 5, display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [MID]: 'wrap'}, columnGap: 20, rowGap: 10, paddingBlock: 14, marginTop: 14, marginInline: -8, paddingInline: 8, backgroundColor: 'var(--page)'},
  barTitle: {display: 'flex', alignItems: 'baseline', gap: 10, flexGrow: 1, minWidth: 0, width: {default: 'auto', [PHONE]: '100%'}},
  swatches: {display: 'flex', alignItems: 'center', gap: 6, paddingBlock: 3},
  swatchHit: {display: 'grid', placeItems: 'center', width: 32, height: 32, padding: 0, borderWidth: 0, borderRadius: 16, backgroundColor: 'transparent', cursor: 'pointer', outline: RING, outlineOffset: 1},
  swatch: (color: string) => ({width: 22, height: 22, borderRadius: 11, backgroundColor: color, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14), inset 0 0 0 2px rgba(255, 255, 255, 0.12)'}),
  swatchOn: {boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14), 0 0 0 2px var(--page), 0 0 0 4px var(--color-text-primary)'},
  controls: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: {default: 12, [PHONE]: 8}},
  pop: {width: 296, padding: 18},
  popHead: {display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontWeight: 600},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 64, marginInline: 10},
  histo: (height: string) => ({flexGrow: 1, flexBasis: 0, height, minHeight: 2, borderRadius: '4px 4px 0 0'}),
  histoIn: {backgroundColor: 'var(--norr)'},
  histoOut: {backgroundColor: 'var(--color-border-emphasized)'},

  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [MID]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 32, [PHONE]: 24}, gridAutoFlow: 'dense', paddingTop: 4},
  tile: {'--lift': {default: '0px', [HOVER]: {default: '0px', ':hover': '-3px'}, [CALM]: '0px'}, position: 'relative', display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0},
  lead: {gridColumn: 'span 2', gridRow: {default: 'span 2', [PHONE]: 'auto'}},
  stage: {position: 'relative', display: 'block', width: '100%', aspectRatio: '1 / 1', padding: 0, borderWidth: 0, borderRadius: {default: 18, [PHONE]: 14}, overflow: 'hidden', backgroundColor: 'var(--wall)', cursor: 'pointer', outline: RING, outlineOffset: 2},
  stageLead: {aspectRatio: {default: 'auto', [PHONE]: '1 / 1'}, flexGrow: 1, minHeight: 0},
  object: {transform: 'translateY(var(--lift))', transitionProperty: 'transform', transitionDuration: {default: '220ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)'},
  note: {position: 'absolute', top: {default: 14, [PHONE]: 10}, insetInlineStart: {default: 16, [PHONE]: 12}, color: 'var(--norr)', fontWeight: 600, fontSize: '0.8125rem', pointerEvents: 'none'},
  heart: {position: 'absolute', top: {default: 8, [PHONE]: 4}, insetInlineEnd: {default: 8, [PHONE]: 4}, display: 'grid', placeItems: 'center', width: 40, height: 40, padding: 0, borderWidth: 0, borderRadius: 20, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-primary)', cursor: 'pointer', outline: RING},
  heartOn: {color: 'var(--norr)'},
  text: {display: 'flex', gap: 10, alignItems: 'flex-start'},
  name: {fontSize: '0.9375rem', fontWeight: 600, overflowWrap: 'anywhere'},
  line: {display: 'flex', flexWrap: 'wrap', columnGap: 8},
  was: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  dots: {display: 'flex', marginInlineStart: -5, marginTop: 4},
  dotHit: {display: 'grid', placeItems: 'center', width: 24, height: 28, padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', borderRadius: 8, outline: RING},
  dot: (color: string) => ({width: 14, height: 14, borderRadius: 7, backgroundColor: color, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.16), inset 0 0 0 1.5px rgba(255, 255, 255, 0.14)'}),
  dotOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 3.5px var(--color-text-primary)'},
  add: {display: 'grid', placeItems: 'center', flexShrink: 0, width: 40, height: 40, padding: 0, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-text-primary)'}}, borderRadius: 20, backgroundColor: 'transparent', color: 'var(--color-text-primary)', cursor: 'pointer', outline: RING, outlineOffset: 2, transitionProperty: 'background-color, border-color', transitionDuration: {default: '140ms', [CALM]: '0ms'}},
  addOn: {backgroundColor: 'var(--norr)', borderColor: 'var(--norr)', color: 'var(--norr-on)'},
  addOff: {opacity: 0.35, cursor: 'not-allowed'},

  look: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  lookArt: {position: 'relative', aspectRatio: {default: 'auto', [PHONE]: '1 / 0.92'}, minHeight: {default: 540, [PHONE]: 0}, backgroundColor: 'var(--wall)', overflow: 'hidden'},
  lookNav: {position: 'absolute', bottom: 14, insetInlineStart: 14, display: 'flex', gap: 6},
  lookBody: {display: 'flex', flexDirection: 'column', gap: 18, padding: {default: 28, [PHONE]: 20}},
  lookClose: {position: 'absolute', top: 14, insetInlineEnd: 14, zIndex: 2},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  facts: {display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 20, rowGap: 6, margin: 0},
  fact: {margin: 0},
  buy: {display: 'flex', alignItems: 'center', gap: 12, marginTop: 'auto'},
  stepper: {display: 'flex', alignItems: 'center', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 20, height: 36, paddingInline: 2, flexShrink: 0},
  qty: {minWidth: 22, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  bag: {display: 'flex', flexDirection: 'column', height: '100%'},
  bagList: {flexGrow: 1, overflowY: 'auto', paddingInline: 20},
  bagRow: {display: 'flex', gap: 14, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  bagArt: {width: 84, height: 84, borderRadius: 12, overflow: 'hidden', flexShrink: 0, backgroundColor: 'var(--wall)'},
  bagMeta: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8},
  bagFoot: {padding: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 14},
  track: {height: 6, borderRadius: 3, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', marginTop: 8},
  fill: (width: string) => ({height: '100%', width, borderRadius: 3, backgroundColor: 'var(--norr)', transitionProperty: 'width', transitionDuration: '240ms'}),
  total: {display: 'flex', justifyContent: 'space-between', fontSize: '1.0625rem', fontWeight: 600},
});

// ============= PIECES =============

function NorrbyMark() {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M3 25 V13 A11 11 0 0 1 14 2 V25z" fill="var(--norr)" />
      <path d="M14 25 A11 11 0 0 0 25 14 V3 H14z" fill="var(--norr)" opacity="0.45" />
    </svg>
  );
}

/** Lines and numbers drawn on the outline of one object. */
function Measures({product}: {product: Product}) {
  const [x0, y0, x1, y1] = product.box;
  const below = Math.min(y1 + 12, 222);
  const right = Math.min(x1 + 12, 222);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const label = {fontSize: 9.5, fontWeight: 600, fill: 'var(--rule)', stroke: 'none', fontFamily: 'var(--font-family-body)'} as const;
  return (
    <g stroke="var(--rule)" strokeWidth="1" fill="none">
      <path d={\`M\${x0} \${below} H\${cx - 21} M\${cx + 21} \${below} H\${x1} M\${x0} \${below - 4} v8 M\${x1} \${below - 4} v8\`} />
      <path d={\`M\${right} \${y0} V\${cy - 23} M\${right} \${cy + 23} V\${y1} M\${right - 4} \${y0} h8 M\${right - 4} \${y1} h8\`} />
      <text x={cx} y={below + 3.4} textAnchor="middle" style={label}>
        {product.wide} cm
      </text>
      <text x={right} y={cy} textAnchor="middle" transform={\`rotate(-90 \${right} \${cy})\`} dy="3.4" style={label}>
        {product.tall} cm
      </text>
    </g>
  );
}

function Scene({product, finish, isMeasured = false}: {product: Product; finish: FinishId; isMeasured?: boolean}) {
  const [x0, , x1] = product.box;
  const hangs = product.art === 'pendants';
  // The arc lamp only touches the floor at its foot.
  const isArc = product.art === 'arc';
  return (
    <svg viewBox="0 0 240 240" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{display: 'block'}}>
      <rect x="-200" y="-200" width="640" height="386" fill="var(--wall)" />
      <rect x="-200" y="186" width="640" height="260" fill="var(--floor)" />
      <g {...stylex.props(s.object)}>
        {!hangs && <ellipse cx={isArc ? 74 : (x0 + x1) / 2 + 5} cy="206" rx={isArc ? 34 : (x1 - x0) / 2 + 5} ry="7" fill="var(--cast)" />}
        <g transform={isArc ? 'translate(8 20.6) scale(0.9)' : undefined}>
          <Drawing art={product.art} t={TONES[finish]} />
          {isMeasured && <Measures product={product} />}
        </g>
      </g>
    </svg>
  );
}

function Thumb({art, finish}: {art: ArtId; finish: FinishId}) {
  return (
    <svg viewBox="-40 14 320 204" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true" style={{display: 'block', overflow: 'visible'}}>
      <rect x="-600" y="186" width="1440" height="60" fill="var(--floor)" />
      <ellipse cx="124" cy="206" rx="76" ry="6" fill="var(--cast)" />
      <Drawing art={art} t={TONES[finish]} />
    </svg>
  );
}

function Quantity({value, onChange, label}: {value: number; onChange: (next: number) => void; label: string}) {
  return (
    <div {...stylex.props(s.stepper)} role="group" aria-label={label}>
      <IconButton label="One less" variant="ghost" size="sm" isDisabled={value <= 1} icon={<Icon icon={MinusIcon} size="xsm" />} onClick={() => onChange(value - 1)} />
      <span {...stylex.props(s.qty)}>{value}</span>
      <IconButton label="One more" variant="ghost" size="sm" isDisabled={value >= 9} icon={<Icon icon={PlusIcon} size="xsm" />} onClick={() => onChange(value + 1)} />
    </div>
  );
}

function Finishes({ids, value, onPick, isLarge = false}: {ids: FinishId[]; value: FinishId; onPick: (id: FinishId) => void; isLarge?: boolean}) {
  return (
    <div {...stylex.props(isLarge ? s.swatches : s.dots)}>
      {ids.map(id => {
        const isOn = id === value;
        return (
          <button key={id} type="button" aria-label={FINISHES[id].name} aria-pressed={isOn} title={FINISHES[id].name} onClick={() => onPick(id)} {...stylex.props(isLarge ? s.swatchHit : s.dotHit)}>
            {isLarge ? <span {...stylex.props(s.swatch(FINISHES[id].hex), isOn && s.swatchOn)} /> : <span {...stylex.props(s.dot(FINISHES[id].hex), isOn && s.dotOn)} />}
          </button>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

interface BagLine {
  id: string;
  finish: FinishId;
  qty: number;
}

function Storefront() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [dept, setDept] = useState<DeptId | 'all'>('all');
  const [finish, setFinish] = useState<FinishId | null>(null);
  const [range, setRange] = useState<[number, number]>([0, PRICE_MAX]);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState<Sort>('featured');
  const [isMeasured, setIsMeasured] = useState(false);
  const [painted, setPainted] = useState<Record<string, FinishId>>({});
  const [saved, setSaved] = useState<string[]>(['vase']);
  const [onlySaved, setOnlySaved] = useState(false);
  const [bag, setBag] = useState<BagLine[]>([{id: 'bowls', finish: 'sage', qty: 1}]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isPriceOpen, setIsPriceOpen] = useState(false);
  const [lookId, setLookId] = useState<string | null>(null);
  const [lookQty, setLookQty] = useState(1);

  /** Applies every filter but the ones named, so a group can count itself. */
  const pick = (skip: {dept?: boolean; price?: boolean}) =>
    PRODUCTS.filter(p => {
      const words = \`\${p.name} \${p.maker} \${p.material}\`.toLowerCase();
      return (
        words.includes(query.trim().toLowerCase()) &&
        (skip.dept || dept === 'all' || p.dept === dept) &&
        (finish === null || p.finishes.includes(finish)) &&
        (skip.price || (p.price >= range[0] && p.price <= range[1])) &&
        (!inStock || p.stock > 0) &&
        (!onlySaved || saved.includes(p.id))
      );
    });

  const results = useMemo(() => {
    const list = pick({});
    if (sort === 'low') return [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') return [...list].sort((a, b) => b.price - a.price);
    if (sort === 'new') return [...list].sort((a, b) => Number(b.isNew ?? false) - Number(a.isNew ?? false));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, dept, finish, range, inStock, sort, onlySaved, saved]);

  const forDept = pick({dept: true});
  const forPrice = pick({price: true});
  const bins = Array.from({length: PRICE_MAX / PRICE_STEP}, (_, i) => forPrice.filter(p => p.price >= i * PRICE_STEP && p.price < (i + 1) * PRICE_STEP).length);
  const tallest = Math.max(1, ...bins);
  const isPriced = range[0] > 0 || range[1] < PRICE_MAX;
  const isFiltered = query !== '' || dept !== 'all' || finish !== null || isPriced || inStock || onlySaved;

  const shown = (p: Product): FinishId => (finish && p.finishes.includes(finish) ? finish : painted[p.id] ?? p.finishes[0]);
  const bagCount = bag.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = bag.reduce((sum, line) => sum + line.qty * byId(line.id).price, 0);
  const look = lookId ? byId(lookId) : null;
  const lookIndex = results.findIndex(p => p.id === lookId);
  const heading = onlySaved ? 'Saved' : dept === 'all' ? 'All objects' : DEPARTMENTS.find(d => d.id === dept)?.name ?? '';

  function clear() {
    setQuery('');
    setDept('all');
    setFinish(null);
    setRange([0, PRICE_MAX]);
    setInStock(false);
    setOnlySaved(false);
  }

  function paint(id: string, next: FinishId) {
    setPainted(prev => ({...prev, [id]: next}));
    // The page-wide finish would hide this choice, so it gives way.
    if (finish !== null && finish !== next) setFinish(null);
  }

  function addToBag(p: Product, qty: number) {
    const tone = shown(p);
    setBag(prev => {
      const hit = prev.find(line => line.id === p.id && line.finish === tone);
      return hit ? prev.map(line => (line === hit ? {...line, qty: Math.min(9, line.qty + qty)} : line)) : [...prev, {id: p.id, finish: tone, qty}];
    });
    toast({body: \`\${p.name} in \${FINISHES[tone].name.toLowerCase()} is in your bag\`, uniqueID: 'bag', collisionBehavior: 'overwrite'});
  }

  function setQty(line: BagLine, qty: number) {
    setBag(prev => prev.map(l => (l.id === line.id && l.finish === line.finish ? {...l, qty} : l)));
  }

  function toggleSaved(id: string) {
    setSaved(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  function openLook(id: string) {
    setLookQty(1);
    setLookId(id);
  }

  function step(by: number) {
    if (results.length === 0) return;
    const next = (Math.max(lookIndex, 0) + by + results.length) % results.length;
    openLook(results[next].id);
  }

  const pricePanel = (
    <div {...stylex.props(s.pop)}>
      <div {...stylex.props(s.popHead)}>
        <span>Price</span>
        <span {...stylex.props(s.num)}>
          {money(range[0])} to {money(range[1])}
        </span>
      </div>
      <div {...stylex.props(s.bars)} aria-hidden="true">
        {bins.map((n, i) => {
          const isIn = (i + 1) * PRICE_STEP > range[0] && i * PRICE_STEP < range[1];
          const height = \`\${(n / tallest) * 100}%\`;
          return <span key={i} {...stylex.props(s.histo(height), isIn ? s.histoIn : s.histoOut)} />;
        })}
      </div>
      <Slider label="Price range" isLabelHidden min={0} max={PRICE_MAX} step={25} value={range} onChange={setRange} valueDisplay="none" formatValue={money} />
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <NorrbyMark />
                Norrby
              </div>
              <div {...stylex.props(s.searchBox)}>
                <TextInput label="Search objects" isLabelHidden size="lg" startIcon={SearchIcon} placeholder="Search lamps, chairs, stoneware" value={query} onChange={setQuery} hasClear />
              </div>
              <div {...stylex.props(s.push)} />
              <Button label={\`Saved, \${saved.length}\`} variant={onlySaved ? 'secondary' : 'ghost'} size="lg" icon={<Icon icon={HeartIcon} size="sm" />} isIconOnly={isPhone} aria-pressed={onlySaved} onClick={() => setOnlySaved(v => !v)}>
                {isPhone ? undefined : \`Saved \${saved.length}\`}
              </Button>
              <Button label={\`Bag, \${bagCount}\`} variant="ghost" size="lg" icon={<Icon icon={ShoppingBagIcon} size="sm" />} endContent={<span {...stylex.props(s.count)}>{bagCount}</span>} onClick={() => setIsBagOpen(true)}>
                {isPhone ? '' : 'Bag'}
              </Button>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.strip)} role="group" aria-label="Departments">
                {DEPARTMENTS.map(d => {
                  const isOn = dept === d.id;
                  const n = forDept.filter(p => p.dept === d.id).length;
                  return (
                    <button key={d.id} type="button" aria-pressed={isOn} onClick={() => setDept(isOn ? 'all' : d.id)} {...stylex.props(s.dept)}>
                      <span {...stylex.props(s.deptArt, isOn && s.deptOn)}>
                        <Thumb art={d.art} finish={finish ?? d.finish} />
                      </span>
                      <span {...stylex.props(s.deptName)}>
                        <span {...stylex.props(s.deptText)}>{d.name}</span>
                        <span {...stylex.props(s.quiet, s.num)}>{n}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div {...stylex.props(s.bar)}>
                <div {...stylex.props(s.barTitle)}>
                  <Heading level={1}>{heading}</Heading>
                  <span {...stylex.props(s.quiet, s.num)} role="status">
                    {results.length} of {PRODUCTS.length}
                  </span>
                  {isFiltered && <Button label="Clear filters" variant="ghost" size="sm" onClick={clear} />}
                </div>
                <div {...stylex.props(s.swatches)} role="group" aria-label="Show everything in one finish">
                  {FINISH_IDS.map(id => {
                    const isOn = finish === id;
                    return (
                      <button key={id} type="button" aria-label={\`Show in \${FINISHES[id].name.toLowerCase()}\`} title={FINISHES[id].name} aria-pressed={isOn} onClick={() => setFinish(isOn ? null : id)} {...stylex.props(s.swatchHit)}>
                        <span {...stylex.props(s.swatch(FINISHES[id].hex), isOn && s.swatchOn)} />
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.controls)}>
                  <Popover label="Price" isOpen={isPriceOpen} onOpenChange={setIsPriceOpen} padding={0} placement="below" content={pricePanel}>
                    <Button label="Price" variant="secondary" endContent={<Icon icon={ChevronDownIcon} size="xsm" />}>
                      {isPriced ? \`\${money(range[0])} to \${money(range[1])}\` : 'Price'}
                    </Button>
                  </Popover>
                  <Button label="Measurements" variant={isMeasured ? 'primary' : 'secondary'} aria-pressed={isMeasured} icon={<Icon icon={RulerIcon} size="sm" color="inherit" />} isIconOnly={isPhone} onClick={() => setIsMeasured(v => !v)} />
                  <Selector label="Sort" isLabelHidden options={SORTS} value={sort} onChange={value => setSort(value as Sort)} width={isPhone ? 116 : 176} />
                  <Switch label="In stock" size="sm" value={inStock} onChange={setInStock} />
                </div>
              </div>

              {results.length === 0 ? (
                <EmptyState
                  icon={<Icon icon={SearchIcon} size="lg" />}
                  title="Nothing fits all of that"
                  description="Try another finish or a wider price range."
                  actions={<Button label="Clear filters" variant="primary" onClick={clear} />}
                />
              ) : (
                <div {...stylex.props(s.grid)}>
                  {results.map((p, i) => {
                    const tone = shown(p);
                    const isLead = i === 0 && results.length > 2;
                    const isSaved = saved.includes(p.id);
                    const isIn = bag.some(line => line.id === p.id && line.finish === tone);
                    const isOut = p.stock === 0;
                    const note = p.back ?? (p.stock <= 3 ? \`\${p.stock} left\` : p.isNew ? 'New' : p.was ? \`Save \${money(p.was - p.price)}\` : null);
                    return (
                      <article key={p.id} {...stylex.props(s.tile, isLead && s.lead)}>
                        <button type="button" aria-label={\`Look at \${p.name}\`} onClick={() => openLook(p.id)} {...stylex.props(s.stage, isLead && s.stageLead)}>
                          <Scene product={p} finish={tone} isMeasured={isMeasured} />
                        </button>
                        {note && <span {...stylex.props(s.note)}>{note}</span>}
                        <button type="button" aria-label={isSaved ? \`Remove \${p.name} from saved\` : \`Save \${p.name}\`} aria-pressed={isSaved} onClick={() => toggleSaved(p.id)} {...stylex.props(s.heart, isSaved && s.heartOn)}>
                          <HeartIcon size={18} fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                        <div {...stylex.props(s.text)}>
                          <div {...stylex.props(s.grow)}>
                            <div {...stylex.props(s.name)}>{p.name}</div>
                            <div {...stylex.props(s.line)}>
                              <span {...stylex.props(s.num)}>{money(p.price)}</span>
                              {p.was && <span {...stylex.props(s.was, s.num)}>{money(p.was)}</span>}
                              {!isPhone && <span {...stylex.props(s.quiet)}>{p.material}</span>}
                            </div>
                            <Finishes ids={p.finishes} value={tone} onPick={id => paint(p.id, id)} />
                          </div>
                          <button type="button" disabled={isOut} aria-label={isOut ? \`\${p.name} is sold out\` : \`Add \${p.name} to bag\`} onClick={() => addToBag(p, 1)} {...stylex.props(s.add, isIn && s.addOn, isOut && s.addOff)}>
                            <Icon icon={isIn ? CheckIcon : PlusIcon} size="sm" color="inherit" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />

      <Dialog
        isOpen={look !== null}
        onOpenChange={isOpen => !isOpen && setLookId(null)}
        width={isPhone ? 'calc(100vw - 24px)' : 920}
        padding={0}
        aria-label={look?.name ?? 'Object'}
        onKeyDown={event => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        {look && (
          <div {...stylex.props(s.look)}>
            <div {...stylex.props(s.lookArt)}>
              <Scene product={look} finish={shown(look)} isMeasured />
              <div {...stylex.props(s.lookNav)}>
                <IconButton label="Previous object" variant="secondary" icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => step(-1)} />
                <IconButton label="Next object" variant="secondary" icon={<Icon icon={ChevronRightIcon} size="sm" />} onClick={() => step(1)} />
              </div>
            </div>
            <div {...stylex.props(s.lookBody)}>
              <div {...stylex.props(s.lookClose)}>
                <IconButton label="Close" variant="secondary" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setLookId(null)} />
              </div>
              <div style={{paddingInlineEnd: 44}}>
                <Heading level={2}>{look.name}</Heading>
                <div {...stylex.props(s.quiet)}>
                  {look.maker}, {look.material.toLowerCase()}
                </div>
              </div>
              <div {...stylex.props(s.line, s.name)} style={{fontSize: '1.25rem'}}>
                <span {...stylex.props(s.num)}>{money(look.price)}</span>
                {look.was && <span {...stylex.props(s.was, s.num)}>{money(look.was)}</span>}
              </div>
              <p {...stylex.props(s.prose)}>{look.text}</p>
              <div>
                <div {...stylex.props(s.strong)}>{FINISHES[shown(look)].name}</div>
                <div style={{marginInlineStart: -5}}>
                  <Finishes isLarge ids={look.finishes} value={shown(look)} onPick={id => paint(look.id, id)} />
                </div>
              </div>
              <dl {...stylex.props(s.facts)}>
                <dt {...stylex.props(s.quiet)}>Size</dt>
                <dd {...stylex.props(s.fact, s.num)}>
                  {look.wide} × {look.deep} × {look.tall} cm
                </dd>
                <dt {...stylex.props(s.quiet)}>Stock</dt>
                <dd {...stylex.props(s.fact)}>{look.back ?? \`\${look.stock} ready to ship\`}</dd>
                <dt {...stylex.props(s.quiet)}>Returns</dt>
                <dd {...stylex.props(s.fact)}>60 days, we collect it</dd>
              </dl>
              <div {...stylex.props(s.buy)}>
                {look.stock > 0 && <Quantity label="Quantity" value={lookQty} onChange={next => setLookQty(Math.min(next, look.stock))} />}
                <Button label={look.stock > 0 ? \`Add to bag, \${money(look.price * lookQty)}\` : 'Sold out'} variant="primary" size="lg" width="100%" isDisabled={look.stock === 0} onClick={() => addToBag(look, lookQty)} />
              </div>
            </div>
          </div>
        )}
      </Dialog>

      <Drawer isOpen={isBagOpen} onOpenChange={setIsBagOpen} label="Bag" width="min(420px, 100vw)" padding={0}>
        <div {...stylex.props(s.bag)}>
          <div style={{padding: '16px 12px 8px 20px'}}>
            <DrawerHeader title="Bag" onOpenChange={setIsBagOpen} />
          </div>
          <div {...stylex.props(s.bagList)}>
            {bag.length === 0 && <EmptyState isCompact icon={<Icon icon={ShoppingBagIcon} size="lg" />} title="Your bag is empty" description="Use the plus on any object to add it." />}
            {bag.map(line => {
              const p = byId(line.id);
              return (
                <div key={\`\${line.id}-\${line.finish}\`} {...stylex.props(s.bagRow)}>
                  <div {...stylex.props(s.bagArt)}>
                    <Scene product={p} finish={line.finish} />
                  </div>
                  <div {...stylex.props(s.grow)}>
                    <div style={{display: 'flex', justifyContent: 'space-between', gap: 8}}>
                      <span {...stylex.props(s.strong)}>{p.name}</span>
                      <span {...stylex.props(s.num)}>{money(p.price * line.qty)}</span>
                    </div>
                    <div {...stylex.props(s.quiet)}>{FINISHES[line.finish].name}</div>
                    <div {...stylex.props(s.bagMeta)}>
                      <Quantity label={\`Quantity of \${p.name}\`} value={line.qty} onChange={qty => setQty(line, qty)} />
                      <Button label="Remove" variant="ghost" size="sm" onClick={() => setBag(prev => prev.filter(l => l !== line))} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div {...stylex.props(s.bagFoot)}>
            <div>
              <span>{subtotal >= FREE_DELIVERY ? 'Delivery is free on this order' : \`\${money(FREE_DELIVERY - subtotal)} more for free delivery\`}</span>
              <div {...stylex.props(s.track)}>
                <div {...stylex.props(s.fill(\`\${Math.min(100, (subtotal / FREE_DELIVERY) * 100)}%\`))} />
              </div>
            </div>
            <div {...stylex.props(s.total)}>
              <span>Subtotal</span>
              <span {...stylex.props(s.num)}>{money(subtotal)}</span>
            </div>
            <Button label="Go to checkout" variant="primary" size="lg" width="100%" isDisabled={bag.length === 0} onClick={() => toast({body: 'Checkout would open here'})} />
          </div>
        </div>
      </Drawer>
    </div>
  );
}

export default function StorefrontBrowse() {
  return (
    <ToastViewport position="bottomStart">
      <Storefront />
    </ToastViewport>
  );
}
`;export{e as default};