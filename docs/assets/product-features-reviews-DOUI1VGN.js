var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tessera 75, the feature story and reviews for one keyboard.
 *
 * Frame: Layout height="fill". The 60px header is the buying bar: name, jump
 * links, price and Add stay in reach while the page scrolls through five
 * parts: the keyboard, its layers, its switches, its light, its reviews.
 *
 * The keyboard is drawn key by key from a layout table, so it can do things a
 * photo cannot. It repaints in four colors, its keys go down when you type,
 * it comes apart, and it lights up.
 *
 * Interaction contract:
 *   type, or press a drawn key   the same key moves on screen
 *   color                        repaints every drawing on the page
 *   layers                       a slider lifts them apart; pick one to read it
 *   switches                     push the key down and watch weight and contact
 *   light                        brightness trades against days between charges
 *   reviews                      filter by stars, switch and photos; sort; write
 *                                one, and the average and the bars move
 *
 * Responsive contract:
 *   >=960px   drawing and text side by side; review summary sticks
 *   <960px    stacked, drawing first
 *   <640px    jump links go; the keyboard keeps its full width at 358px
 *
 * Fixture policy: fixed reviews and counts. No clock, no network.
 */

import {memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, PencilLineIcon, SearchIcon, StarIcon} from 'lucide-react';

// ============= KEYBOARD =============

type ColorId = 'dune' | 'graphite' | 'moss' | 'sky';

interface Colorway {
  name: string;
  body: string;
  bodyDark: string;
  alpha: string;
  alphaDark: string;
  mod: string;
  modDark: string;
  pop: string;
  popDark: string;
  legend: string;
  popLegend: string;
}

const COLORS: Record<ColorId, Colorway> = {
  dune: {name: 'Dune', body: '#D9CFBE', bodyDark: '#A89B85', alpha: '#F6F1E8', alphaDark: '#CFC6B6', mod: '#C6B9A3', modDark: '#9A8D76', pop: '#EA6B32', popDark: '#A9451A', legend: '#3A342B', popLegend: '#FFFFFF'},
  graphite: {name: 'Graphite', body: '#44484E', bodyDark: '#24272B', alpha: '#666B73', alphaDark: '#3E4248', mod: '#4B5057', modDark: '#2B2E33', pop: '#F08A4B', popDark: '#AE5823', legend: '#F0F1F2', popLegend: '#2A1608'},
  moss: {name: 'Moss', body: '#56674F', bodyDark: '#34402F', alpha: '#EFEBDA', alphaDark: '#C2BDA7', mod: '#93A485', modDark: '#67775A', pop: '#E6B53F', popDark: '#A67C1C', legend: '#2A3227', popLegend: '#2F2406'},
  sky: {name: 'Sky', body: '#A3B9CA', bodyDark: '#71899C', alpha: '#F3F6F8', alphaDark: '#C6D0D8', mod: '#BFCEDA', modDark: '#8DA2B3', pop: '#2F628F', popDark: '#1B4060', legend: '#24333F', popLegend: '#FFFFFF'},
};

const COLOR_IDS = Object.keys(COLORS) as ColorId[];

interface Key {
  code: string;
  label: string;
  x: number;
  y: number;
  w: number;
  tone: 'alpha' | 'mod' | 'pop';
}

type RowSpec = [code: string, label: string, width?: number, tone?: Key['tone']][];

const letters = (text: string): RowSpec => [...text].map(c => [\`Key\${c}\`, c]);
const M = 'mod' as const;

const ROWS: RowSpec[] = [
  [['Escape', 'esc', 1, 'pop'], ...Array.from({length: 12}, (_, i): RowSpec[number] => [\`F\${i + 1}\`, \`F\${i + 1}\`, 1, i > 3 && i < 8 ? 'mod' : 'alpha']), ['PrintScreen', 'prt', 1, M], ['Delete', 'del', 1, M]],
  [['Backquote', '\`', 1, M], ...Array.from({length: 10}, (_, i): RowSpec[number] => [\`Digit\${(i + 1) % 10}\`, \`\${(i + 1) % 10}\`]), ['Minus', '-'], ['Equal', '='], ['Backspace', 'delete', 2, M], ['Home', 'home', 1, M]],
  [['Tab', 'tab', 1.5, M], ...letters('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\\\', 1.5, M], ['PageUp', 'pg up', 1, M]],
  [['CapsLock', 'caps', 1.75, M], ...letters('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'return', 2.25, 'pop'], ['PageDown', 'pg dn', 1, M]],
  [['ShiftLeft', 'shift', 2.25, M], ...letters('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'shift', 1.75, M], ['ArrowUp', '↑', 1, M], ['End', 'end', 1, M]],
  [['ControlLeft', 'ctrl', 1.25, M], ['AltLeft', 'opt', 1.25, M], ['MetaLeft', 'cmd', 1.25, M], ['Space', '', 6.25], ['MetaRight', 'cmd', 1, M], ['Fn', 'fn', 1, M], ['ControlRight', 'ctrl', 1, M], ['ArrowLeft', '←', 1, M], ['ArrowDown', '↓', 1, M], ['ArrowRight', '→', 1, M]],
];

const U = 40;
const KEYS: Key[] = ROWS.flatMap((row, r) => {
  let x = 0;
  return row.map(([code, label, w = 1, tone = 'alpha']) => {
    const key: Key = {code, label, x: x * U, y: r * U + (r > 0 ? 8 : 0), w: w * U, tone};
    x += w;
    return key;
  });
});
const KEYS_WIDE = 16 * U;
const KEYS_TALL = 6 * U + 8;

/** One key: skirt, then a dished top that drops when it is held. */
const KeyCap = memo(function KeyCap({k, c, isDown, glow, onPress}: {k: Key; c: Colorway; isDown: boolean; glow: string | null; onPress?: (code: string) => void}) {
  const top = k.tone === 'alpha' ? c.alpha : k.tone === 'mod' ? c.mod : c.pop;
  const side = k.tone === 'alpha' ? c.alphaDark : k.tone === 'mod' ? c.modDark : c.popDark;
  const legend = glow ?? (k.tone === 'pop' ? c.popLegend : c.legend);
  const small = k.label.length > 1;
  return (
    <g onPointerDown={onPress ? () => onPress(k.code) : undefined} style={{cursor: onPress ? 'pointer' : undefined}}>
      <rect x={k.x + 1.2} y={k.y + 1.2} width={k.w - 2.4} height={U - 2.4} rx="5" fill={side} />
      <g {...stylex.props(s.cap, isDown && s.capDown)}>
        <rect x={k.x + 4.6} y={k.y + 2.6} width={k.w - 9.2} height={U - 11} rx="4.5" fill={top} />
        <rect x={k.x + 6.6} y={k.y + 3.6} width={k.w - 13.2} height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.35" />
        {k.code === 'KeyF' || k.code === 'KeyJ' ? <rect x={k.x + k.w / 2 - 4} y={k.y + 26} width="8" height="1.6" rx="0.8" fill={legend} opacity="0.6" /> : null}
        {k.label && (
          <text x={small ? k.x + 9 : k.x + k.w / 2} y={small ? k.y + 24 : k.y + 21.5} textAnchor={small ? 'start' : 'middle'} fontSize={small ? 8.4 : 13} fontWeight="600" fill={legend} fontFamily="var(--font-family-body)" style={{userSelect: 'none', filter: glow ? \`drop-shadow(0 0 2.5px \${glow})\` : undefined}}>
            {k.label}
          </text>
        )}
      </g>
    </g>
  );
});

function Keys({c, down, glow = null, onPress}: {c: Colorway; down?: string[]; glow?: string | null; onPress?: (code: string) => void}) {
  return (
    <g>
      {KEYS.map(k => (
        <KeyCap key={k.code} k={k} c={c} isDown={down?.includes(k.code) ?? false} glow={glow} onPress={onPress} />
      ))}
    </g>
  );
}

function Keyboard({c, down, glow = null, spill = 0, onPress, turn = 0}: {c: Colorway; down?: string[]; glow?: string | null; spill?: number; onPress?: (code: string) => void; turn?: number}) {
  const pad = 16;
  return (
    <g>
      <rect x={-pad} y={-pad + 9} width={KEYS_WIDE + pad * 2} height={KEYS_TALL + pad * 2 + 2} rx="20" fill={c.bodyDark} />
      <rect x={-pad} y={-pad} width={KEYS_WIDE + pad * 2} height={KEYS_TALL + pad * 2} rx="20" fill={c.body} />
      <rect x={-pad + 18} y={-pad + 1.5} width={KEYS_WIDE + pad * 2 - 36} height="1.6" rx="0.8" fill="#FFFFFF" opacity="0.4" />
      <rect x="-5" y="-5" width={KEYS_WIDE + 10} height={KEYS_TALL + 10} rx="9" fill={c.bodyDark} />
      {glow && <rect x="-3" y="-3" width={KEYS_WIDE + 6} height={KEYS_TALL + 6} rx="8" fill={glow} opacity={spill} />}
      <Keys c={c} down={down} glow={glow} onPress={onPress} />
      <g transform={\`translate(\${15.5 * U} \${U / 2})\`}>
        <circle r="17.5" fill={c.bodyDark} />
        <circle r="15.5" fill={c.popDark} />
        <circle r="13.5" fill={c.pop} />
        <path d="M0 -12 V-6" stroke={c.popLegend} strokeWidth="2" strokeLinecap="round" transform={\`rotate(\${turn})\`} />
        <path d="M-9 -7 A11.5 11.5 0 0 1 5 -10" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.4" strokeLinecap="round" />
      </g>
    </g>
  );
}

// ============= LAYERS =============

type LayerId = 'caps' | 'switches' | 'plate' | 'gasket' | 'board' | 'foam' | 'body';

const LAYERS: {id: LayerId; name: string; text: string; weight: string}[] = [
  {id: 'caps', name: 'Keycaps', text: 'PBT plastic, 1.5 mm thick. The letters are dyed into it, so they cannot wear off.', weight: '112 g'},
  {id: 'switches', name: 'Switches', text: 'They pull out and push in by hand. Change one, or all 83.', weight: '141 g'},
  {id: 'plate', name: 'Plate', text: 'Fiberglass. It gives a little under your fingers, where steel would not.', weight: '64 g'},
  {id: 'gasket', name: 'Gaskets', text: 'Ten soft strips. The plate rests on these and never touches the metal, which is why it sounds low.', weight: '4 g'},
  {id: 'board', name: 'Circuit board', text: 'Reads every key 1,000 times a second. The battery sits under it.', weight: '96 g'},
  {id: 'foam', name: 'Foam', text: 'Fills the hollow, so the case does not ring.', weight: '9 g'},
  {id: 'body', name: 'Case', text: 'Cut from one block of aluminium and blasted with glass beads.', weight: '914 g'},
];

function Slab({depth, side, top, inset = 0}: {depth: number; side: string; top: string; inset?: number}) {
  const box = {x: -14 + inset, y: -14 + inset, width: KEYS_WIDE + 28 - inset * 2, height: KEYS_TALL + 28 - inset * 2, rx: 18 - inset / 2};
  return (
    <g>
      {Array.from({length: depth}, (_, i) => (
        // Down the page is (+x, +y) in the tilted plane, solved from ISO below.
        <rect key={i} {...box} fill={side} transform={\`translate(\${(depth - i) * 0.95} \${(depth - i) * 1.38})\`} />
      ))}
      <rect {...box} fill={top} />
    </g>
  );
}

const ISO = 'matrix(0.86 0.26 -0.594 0.42 0 0)';

function LayerArt({id, c}: {id: LayerId; c: Colorway}): ReactNode {
  switch (id) {
    case 'caps':
      return (
        <g>
          {KEYS.map(k => {
            const top = k.tone === 'alpha' ? c.alpha : k.tone === 'mod' ? c.mod : c.pop;
            const side = k.tone === 'alpha' ? c.alphaDark : k.tone === 'mod' ? c.modDark : c.popDark;
            return (
              <g key={k.code}>
                <rect x={k.x + 9} y={k.y + 12} width={k.w - 4} height={U - 4} rx="5" fill={side} />
                <rect x={k.x + 5} y={k.y + 6} width={k.w - 4} height={U - 4} rx="5" fill={side} />
                <rect x={k.x + 2} y={k.y + 2} width={k.w - 4} height={U - 4} rx="5" fill={top} />
              </g>
            );
          })}
        </g>
      );
    case 'switches':
      return (
        <g>
          {KEYS.map(k => {
            const x = k.x + k.w / 2;
            const y = k.y + U / 2;
            return (
              <g key={k.code}>
                <rect x={x - 6} y={y - 4} width="24" height="24" rx="3" fill="#2B2E33" />
                <rect x={x - 12} y={y - 12} width="24" height="24" rx="3" fill="#4C5158" />
                <path d={\`M\${x - 6} \${y} h12 M\${x} \${y - 6} v12\`} stroke={c.pop} strokeWidth="5" />
              </g>
            );
          })}
        </g>
      );
    case 'plate':
      return (
        <g>
          <Slab depth={3} side="#A9A48F" top="#DEDAC8" />
          {KEYS.map(k => (
            <rect key={k.code} x={k.x + k.w / 2 - 12} y={k.y + U / 2 - 12} width="24" height="24" rx="2" fill="#8F8A76" />
          ))}
        </g>
      );
    case 'gasket':
      return (
        <g>
          {[0, 1, 2, 3].flatMap(i =>
            [-10, KEYS_TALL - 2].map(y => (
              <g key={\`\${i}\${y}\`}>
                <rect x={24 + i * 160 + 5} y={y + 7} width="112" height="12" rx="6" fill="#8D2E2E" />
                <rect x={24 + i * 160} y={y} width="112" height="12" rx="6" fill="#D2544E" />
              </g>
            )),
          )}
          {[-10, KEYS_WIDE - 2].map(x => (
            <g key={x}>
              <rect x={x + 5} y="77" width="12" height="110" rx="6" fill="#8D2E2E" />
              <rect x={x} y="70" width="12" height="110" rx="6" fill="#D2544E" />
            </g>
          ))}
        </g>
      );
    case 'board':
      return (
        <g>
          <Slab depth={3} side="#16432F" top="#23684A" inset={4} />
          <g fill="none" stroke="#5BA37F" strokeWidth="2">
            {Array.from({length: 9}, (_, i) => (
              <path key={i} d={\`M\${20 + i * 34} 8 V\${70 + i * 12} H\${330 + i * 30} V240\`} opacity="0.6" />
            ))}
          </g>
          {KEYS.map(k => (
            <circle key={k.code} cx={k.x + k.w / 2} cy={k.y + U / 2} r="4.5" fill="#D8B45A" />
          ))}
          <rect x="470" y="84" width="52" height="52" rx="4" fill="#1B1E21" />
          <rect x="60" y="196" width="90" height="26" rx="4" fill="#C9CDD0" />
        </g>
      );
    case 'foam':
      return (
        <g>
          <Slab depth={8} side="#30343A" top="#565C64" inset={8} />
          {Array.from({length: 56}, (_, i) => (
            <circle key={i} cx={24 + ((i * 97) % 600)} cy={16 + ((i * 61) % 222)} r="3" fill="#434950" />
          ))}
        </g>
      );
    case 'body':
      return (
        <g>
          <Slab depth={26} side={c.bodyDark} top={c.body} />
          <rect x="2" y="2" width={KEYS_WIDE - 4} height={KEYS_TALL - 4} rx="8" fill={c.bodyDark} />
          <rect x="2" y="2" width={KEYS_WIDE - 4} height="12" rx="6" fill="#000000" opacity="0.25" />
          <rect x="230" y="120" width="180" height="60" rx="6" fill="#000000" opacity="0.18" />
        </g>
      );
  }
}

function Exploded({c, lift, picked}: {c: Colorway; lift: number; picked: LayerId}) {
  const step = 8 + lift * 0.62;
  const tall = 330 + LAYERS.length * step;
  return (
    <svg viewBox={\`0 0 760 \${330 + LAYERS.length * 70}\`} width="100%" aria-hidden="true" style={{display: 'block'}}>
      <g transform={\`translate(172 \${(330 + LAYERS.length * 70 - tall) / 2 + 24})\`}>
        <ellipse cx="206" cy={LAYERS.length * step + 170} rx="330" ry="74" fill="var(--cast)" />
        {[...LAYERS].reverse().map((layer, i) => {
          const at = LAYERS.length - 1 - i;
          // Everything stacked on top of the picked layer steps aside.
          const dim = at < LAYERS.findIndex(x => x.id === picked);
          return (
            <g key={layer.id} style={{transform: \`translateY(\${at * step}px)\`, opacity: dim ? 0.1 : 1, transition: 'opacity 180ms'}}>
              <g transform={ISO}>
                <LayerArt id={layer.id} c={c} />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// ============= SWITCHES =============

type SwitchId = 'glide' | 'nudge' | 'hush';

interface SwitchKind {
  name: string;
  stem: string;
  text: string;
  sound: string;
  /** Depth in mm at which the key registers. */
  contact: number;
  force: (mm: number) => number;
}

const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

const SWITCHES: Record<SwitchId, SwitchKind> = {
  glide: {name: 'Glide', stem: '#D9483B', text: 'The same push all the way down. Fast, and easy to hold.', sound: '52 dB', contact: 1.8, force: x => 34 + x * 6.5 + bump(x, 4.05, 0.22) * 18},
  nudge: {name: 'Nudge', stem: '#B5762F', text: 'A small bump tells your finger the key has registered, so you can stop there.', sound: '55 dB', contact: 1.6, force: x => 32 + x * 5.2 + bump(x, 1.1, 0.42) * 24 - bump(x, 1.85, 0.34) * 9 + bump(x, 4.05, 0.22) * 18},
  hush: {name: 'Hush', stem: '#6E8FA8', text: 'Rubber feet catch the stem at both ends. Made for shared rooms and late nights.', sound: '38 dB', contact: 1.9, force: x => 36 + x * 5.6 + bump(x, 4.1, 0.75) * 10},
};

const SWITCH_IDS = Object.keys(SWITCHES) as SwitchId[];

function SwitchCut({kind, travel}: {kind: SwitchKind; travel: number}) {
  const drop = travel * 15;
  const coil = 118 - drop;
  const turns = 7;
  return (
    <svg viewBox="0 0 240 320" width="100%" height="100%" aria-hidden="true" style={{display: 'block'}}>
      <path d="M58 152 L70 92 H170 L182 152z" fill="var(--glass)" />
      <g transform={\`translate(0 \${drop})\`}>
        <path d="M94 44 h52 v14 h-19 v30 h-14 v-30 h-19z" fill={kind.stem} />
        <path d="M84 86 h72 v44 h-12 v38 h-48 v-38 h-12z" fill={kind.stem} />
        <path d="M84 86 h72 v7 h-72z" fill="#FFFFFF" opacity="0.28" />
        <path d="M112 168 h16 v44 h-16z" fill={kind.stem} />
      </g>
      <g fill="none" stroke="var(--spring)" strokeWidth="4" strokeLinecap="round">
        {Array.from({length: turns}, (_, i) => {
          const y = 168 + drop + (i * coil) / turns;
          return <path key={i} d={\`M98 \${y} L142 \${y + coil / turns / 2} L98 \${y + coil / turns}\`} strokeLinejoin="round" />;
        })}
      </g>
      <path d="M46 152 H76 V276 H164 V152 H194 V296 Q194 304 186 304 H54 Q46 304 46 296z" fill="var(--housing)" />
      <path d="M46 152 H76 V162 H46z M164 152 H194 V162 H164z" fill="#FFFFFF" opacity="0.16" />
      <path d={\`M164 \${196} h-8 l\${travel >= kind.contact ? -2 : -14} 22 l\${travel >= kind.contact ? 2 : 14} 22 h8z\`} fill="#D8AE4C" />
      <circle cx="179" cy="218" r="7" fill={travel >= kind.contact ? 'var(--key)' : 'var(--color-border-emphasized)'} />
      <path d="M96 304 v12 M144 304 v12" stroke="#D8AE4C" strokeWidth="6" />
    </svg>
  );
}

const CHART = {w: 350, h: 256, l: 30, r: 10, t: 14, b: 32};
const chartX = (mm: number) => CHART.l + (mm / 4) * (CHART.w - CHART.l - CHART.r);
const chartY = (g: number) => CHART.h - CHART.b - ((g - 20) / 60) * (CHART.h - CHART.t - CHART.b);
const curve = (kind: SwitchKind) => Array.from({length: 81}, (_, i) => \`\${i ? 'L' : 'M'}\${chartX(i / 20).toFixed(1)} \${chartY(kind.force(i / 20)).toFixed(1)}\`).join(' ');

function ForceChart({id, travel}: {id: SwitchId; travel: number}) {
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '');
  const kind = SWITCHES[id];
  const label = {fontSize: 14, fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'} as const;
  return (
    <svg viewBox={\`0 0 \${CHART.w} \${CHART.h}\`} width="100%" role="img" aria-label={\`\${kind.name}: \${Math.round(kind.force(travel))} grams at \${travel} millimetres\`} style={{display: 'block'}}>
      {[20, 40, 60, 80].map(g => (
        <g key={g}>
          <path d={\`M\${CHART.l} \${chartY(g)} H\${CHART.w - CHART.r}\`} stroke="var(--color-border)" />
          <text x={CHART.l - 8} y={chartY(g) + 4} textAnchor="end" style={label}>
            {g}
          </text>
        </g>
      ))}
      {[0, 1, 2, 3, 4].map(mm => (
        <text key={mm} x={chartX(mm)} y={CHART.h - 10} textAnchor={mm === 4 ? 'end' : 'middle'} style={label}>
          {mm === 4 ? '4 mm' : mm}
        </text>
      ))}
      {SWITCH_IDS.filter(x => x !== id).map(x => (
        <path key={x} d={curve(SWITCHES[x])} fill="none" stroke="var(--color-text-disabled)" strokeWidth="1.5" />
      ))}
      <clipPath id={clip}>
        <rect x="0" y="0" width={chartX(travel)} height={CHART.h} />
      </clipPath>
      <path d={curve(kind)} fill="none" stroke={kind.stem} strokeWidth="3" opacity="0.35" />
      <path d={curve(kind)} fill="none" stroke={kind.stem} strokeWidth="3.5" clipPath={\`url(#\${clip})\`} />
      <path d={\`M\${chartX(kind.contact)} \${chartY(20)} V\${CHART.t + 14}\`} stroke="var(--color-text-primary)" strokeDasharray="3 4" />
      <text x={chartX(kind.contact) + 7} y={CHART.t + 16} style={{...label, fill: 'var(--color-text-primary)'}}>
        registers
      </text>
      <circle cx={chartX(travel)} cy={chartY(kind.force(travel))} r="7" fill={kind.stem} stroke="var(--page)" strokeWidth="3" />
    </svg>
  );
}

// ============= REVIEWS =============

type SceneId = 'studio' | 'cafe' | 'night' | 'attic';

interface Review {
  id: string;
  who: string;
  stars: number;
  title: string;
  text: string;
  kind: SwitchId;
  color: ColorId;
  days: number;
  helpful: number;
  /** 1 quiet to 5 loud. */
  sound: number;
  scene?: SceneId;
  isMine?: boolean;
}

const REVIEWS: Review[] = [
  {id: 'k1', who: 'Dana Achterberg', stars: 5, title: 'Finally a keyboard my office can live with', text: 'I sit a meter from two people who take calls all day. With Hush switches nobody has said a word. It feels soft without feeling mushy.', kind: 'hush', color: 'moss', days: 4, helpful: 88, sound: 1, scene: 'studio'},
  {id: 'k2', who: 'Yusuf Demir', stars: 5, title: 'Heavy in the best way', text: 'It has not moved on the desk once. I swapped the whole thing to Nudge in half an hour with the puller from the box.', kind: 'nudge', color: 'dune', days: 11, helpful: 63, sound: 3, scene: 'cafe'},
  {id: 'k3', who: 'Priya Raman', stars: 4, title: 'Great typing, plain software', text: 'Remapping works in the browser and stays on the board, which is what I wanted. Making a macro took me three tries to work out.', kind: 'glide', color: 'graphite', days: 19, helpful: 41, sound: 3, scene: 'night'},
  {id: 'k4', who: 'Lars Heikkinen', stars: 5, title: 'Coffee test passed', text: 'Half a cup went into it on day two. I took it apart, dried it, put it back. All the screws are the same size, thank you.', kind: 'nudge', color: 'sky', days: 26, helpful: 57, sound: 4, scene: 'attic'},
  {id: 'k5', who: 'Camille Fournier', stars: 3, title: 'Taller than I expected', text: 'The front edge is 19 mm high and I needed a wrist rest after a week. With the rest it is lovely.', kind: 'glide', color: 'dune', days: 33, helpful: 36, sound: 3},
  {id: 'k6', who: 'Owen Mbeki', stars: 5, title: 'Quiet, but not silent', text: 'The space bar still makes a low knock. Everything else disappears.', kind: 'hush', color: 'graphite', days: 40, helpful: 24, sound: 2},
  {id: 'k7', who: 'Sofia Lindgren', stars: 2, title: 'Two keys double typed', text: 'E and T sent twice from the first day. Support posted new switches and that fixed it, but it should not leave the factory like that.', kind: 'glide', color: 'sky', days: 52, helpful: 45, sound: 3},
  {id: 'k8', who: 'Theo Marchetti', stars: 4, title: 'Lights off, battery forever', text: 'I charged it in spring and again in autumn. With lights on I get about three weeks.', kind: 'nudge', color: 'moss', days: 61, helpful: 19, sound: 4},
];

/** Ratings left without a comment, so the totals look like a real product. */
const SILENT: Record<number, number> = {5: 608, 4: 146, 3: 35, 2: 10, 1: 7};

const SCENES: Record<SceneId, ReactNode> = {
  studio: (
    <g>
      <rect width="400" height="300" fill="#D8C3A5" />
      <path d="M0 70 H400 M0 160 H400 M0 246 H400" stroke="#C6AE8D" strokeWidth="2" />
      <rect x="262" y="-30" width="170" height="110" rx="6" fill="#F5F0E6" transform="rotate(7 340 20)" />
      <circle cx="66" cy="52" r="34" fill="#F6F2EA" />
      <circle cx="66" cy="52" r="26" fill="#5E3B25" />
    </g>
  ),
  cafe: (
    <g>
      <rect width="400" height="300" fill="#56665E" />
      <circle cx="350" cy="46" r="56" fill="#E9E4D8" />
      <circle cx="350" cy="46" r="38" fill="#D2CBBB" />
      <path d="M318 40 q30 -28 60 4 q-10 30 -40 24z" fill="#D59A4E" />
      <rect x="-20" y="230" width="150" height="100" rx="8" fill="#2C3531" transform="rotate(-8 40 270)" />
    </g>
  ),
  night: (
    <g>
      <rect width="400" height="300" fill="#1E2026" />
      <ellipse cx="200" cy="40" rx="260" ry="120" fill="#2D3350" />
      <rect x="60" y="-60" width="280" height="96" rx="8" fill="#0F1116" />
      <rect x="70" y="-60" width="260" height="86" fill="#4E63B8" />
      <path d="M92 -8 h90 M92 6 h140" stroke="#AEBBF0" strokeWidth="4" />
    </g>
  ),
  attic: (
    <g>
      <rect width="400" height="300" fill="#C78A62" />
      <path d="M0 40 L400 90 M0 120 L400 170 M0 200 L400 250" stroke="#B27750" strokeWidth="3" />
      <path d="M30 330 C30 250 70 240 84 200 M60 330 C70 270 110 260 130 240" stroke="#4F6B45" strokeWidth="5" fill="none" />
      <ellipse cx="86" cy="206" rx="16" ry="34" fill="#6B8B5C" transform="rotate(24 86 206)" />
      <ellipse cx="40" cy="236" rx="16" ry="34" fill="#5B7A4E" transform="rotate(-20 40 236)" />
      <rect x="290" y="-14" width="80" height="76" rx="8" fill="#F1E9DA" transform="rotate(12 330 20)" />
    </g>
  ),
};

const TILT: Record<SceneId, string> = {
  studio: 'translate(72 104) rotate(-6) scale(0.42)',
  cafe: 'translate(48 92) rotate(5) scale(0.44)',
  night: 'translate(58 100) scale(0.44)',
  attic: 'translate(84 118) rotate(-9) scale(0.42)',
};

function Photo({review}: {review: Review}) {
  if (!review.scene) return null;
  return (
    <svg viewBox="0 0 400 300" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label={\`\${review.who}'s \${COLORS[review.color].name} keyboard on a desk\`} style={{display: 'block'}}>
      {SCENES[review.scene]}
      <g transform={TILT[review.scene]}>
        <rect x="-6" y="6" width={KEYS_WIDE + 32} height={KEYS_TALL + 46} rx="22" fill="#000000" opacity="0.22" />
        <Keyboard c={COLORS[review.color]} glow={review.scene === 'night' ? '#FFD9A0' : null} spill={0.5} />
      </g>
    </svg>
  );
}

const ago = (days: number) => (days === 0 ? 'Just now' : days < 14 ? \`\${days} days ago\` : days < 60 ? \`\${Math.round(days / 7)} weeks ago\` : \`\${Math.round(days / 30)} months ago\`);
const SOUND_WORDS = ['Silent', 'Quiet', 'Medium', 'Clicky', 'Loud'];
const range = (n: number) => Array.from({length: n}, (_, i) => i);

const SORTS = [
  {value: 'helpful', label: 'Most helpful'},
  {value: 'recent', label: 'Newest'},
  {value: 'low', label: 'Lowest rated'},
];

// ============= STYLES =============

const VARS = {
  '--key': 'light-dark(#C24A17, #F7995F)',
  '--key-soft': 'light-dark(rgba(194, 74, 23, 0.1), rgba(247, 153, 95, 0.16))',
  '--stage': 'light-dark(#ECE9E4, #26272A)',
  '--cast': 'light-dark(rgba(50, 40, 28, 0.13), rgba(0, 0, 0, 0.4))',
  '--glass': 'light-dark(rgba(120, 130, 140, 0.24), rgba(210, 220, 230, 0.16))',
  '--housing': 'light-dark(#3D4249, #6A7079)',
  '--spring': 'light-dark(#8D969F, #C3CAD1)',
  '--star': 'light-dark(#C98A00, #F2C14E)',
  '--page': 'light-dark(#FFFFFF, #17181A)',
} as CSSProperties;

const NARROW = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  cap: {transitionProperty: 'transform, filter', transitionDuration: {default: '90ms', [CALM]: '0ms'}},
  capDown: {transform: 'translateY(4px)', filter: 'brightness(0.9)'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  header: {display: 'flex', alignItems: 'center', gap: {default: 20, [PHONE]: 12}, width: '100%', height: 60},
  mini: {width: 58, flexShrink: 0},
  name: {fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', fontWeight: 600, whiteSpace: 'nowrap'},
  jumps: {display: {default: 'flex', [NARROW]: 'none'}, gap: 2, marginInlineStart: 12},
  jump: {height: 32, paddingInline: 12, borderWidth: 0, borderRadius: 16, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, cursor: 'pointer', outline: RING},
  jumpOn: {color: 'var(--color-text-primary)', backgroundColor: 'var(--color-overlay-pressed)'},
  push: {flexGrow: 1},

  hero: {backgroundColor: 'var(--stage)', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 40, [PHONE]: 28}, paddingBottom: {default: 36, [PHONE]: 24}, scrollMarginTop: 0},
  wrap: {maxWidth: 1160, marginInline: 'auto'},
  heroTop: {display: 'flex', alignItems: {default: 'flex-end', [NARROW]: 'flex-start'}, flexDirection: {default: 'row', [NARROW]: 'column'}, justifyContent: 'space-between', gap: {default: 32, [NARROW]: 12}, marginBottom: {default: 28, [PHONE]: 20}},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '3.5rem', [PHONE]: '2.5rem'}, lineHeight: 1.02, fontWeight: 600, letterSpacing: '-0.035em'},
  lede: {margin: 0, maxWidth: 440, fontSize: '1.0625rem', lineHeight: '26px', color: 'var(--color-text-secondary)'},
  board: {touchAction: 'manipulation'},
  heroFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginTop: {default: 22, [PHONE]: 16}},
  colors: {display: 'flex', gap: {default: 6, [PHONE]: 0}, flexWrap: 'wrap', marginInlineStart: {default: 0, [PHONE]: -4}},
  color: {display: 'flex', alignItems: 'center', gap: {default: 8, [PHONE]: 6}, height: 40, paddingInlineStart: 6, paddingInlineEnd: {default: 14, [PHONE]: 11}, borderWidth: 0, borderRadius: 20, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, cursor: 'pointer', outline: RING},
  colorOn: {backgroundColor: 'var(--page)', boxShadow: 'var(--shadow-low)'},
  chip: (left: string, right: string) => ({width: 28, height: 28, borderRadius: 14, backgroundImage: \`linear-gradient(90deg, \${left} 50%, \${right} 50%)\`, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14)'}),
  typed: {display: 'flex', alignItems: 'center', minHeight: 40, minWidth: {default: 260, [PHONE]: 0}, justifyContent: {default: 'flex-end', [PHONE]: 'flex-start'}, fontSize: '1.0625rem', fontWeight: 500, whiteSpace: 'pre', overflow: 'hidden'},

  section: {maxWidth: 1224, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 88, [PHONE]: 56}, scrollMarginTop: 0},
  split: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.25fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 28, alignItems: 'center'},
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2rem', [PHONE]: '1.625rem'}, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.02em'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  art: {borderRadius: {default: 24, [PHONE]: 18}, backgroundColor: 'var(--stage)', overflow: 'hidden', padding: {default: '8px 16px 20px', [PHONE]: '4px 4px 16px'}},
  artFoot: {maxWidth: 320, marginInline: 'auto', paddingInline: 12},
  layers: {display: 'flex', flexDirection: 'column', marginTop: 20, marginInline: -12},
  layer: {display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 12, width: '100%', paddingInline: 12, paddingBlock: 10, borderWidth: 0, borderRadius: 12, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: '0.9375rem', lineHeight: '22px', textAlign: 'start', cursor: 'pointer', outline: RING},
  layerOn: {backgroundColor: 'var(--key-soft)'},
  layerText: {gridColumn: '1 / -1', marginTop: 2, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},

  bench: {display: 'grid', gridTemplateColumns: {default: '190px minmax(0, 1fr)', [PHONE]: '92px minmax(0, 1fr)'}, columnGap: {default: 24, [PHONE]: 8}, alignItems: 'center', padding: {default: 28, [PHONE]: 14}, borderRadius: {default: 24, [PHONE]: 18}, backgroundColor: 'var(--stage)'},
  benchFoot: {gridColumn: '1 / -1', marginTop: 12},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, margin: 0, marginTop: 24},
  fact: {margin: 0, fontSize: '1.375rem', lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},

  dark: {marginTop: {default: 88, [PHONE]: 56}, backgroundColor: '#0E0F12', color: '#EDEEF0', paddingBlock: {default: 72, [PHONE]: 44}, paddingInline: {default: 32, [PHONE]: 16}, colorScheme: 'dark'},
  darkRow: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'}, gap: 32, alignItems: 'end', marginTop: 36},
  darkText: {color: '#A9ADB5'},
  days: {fontSize: '3rem', lineHeight: 1, fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  glows: {display: 'flex', gap: 10},
  glow: (color: string) => ({width: 40, height: 40, padding: 0, borderWidth: 0, borderRadius: 20, backgroundColor: color, cursor: 'pointer'}),
  glowRing: {outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'}, outlineOffset: 5},
  glowOn: {boxShadow: '0 0 0 3px #0E0F12, 0 0 0 5px #FFFFFF'},

  reviews: {display: 'grid', gridTemplateColumns: {default: '320px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 36, alignItems: 'start', marginTop: 24, paddingBottom: 88},
  summary: {position: {default: 'sticky', [NARROW]: 'static'}, top: 24, display: 'flex', flexDirection: 'column', gap: 26},
  mean: {display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12},
  band: {display: 'grid', gridTemplateColumns: '14px 1fr 34px', alignItems: 'center', gap: 12, width: '100%', height: 32, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 8, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, fontVariantNumeric: 'tabular-nums'},
  bandOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  track: {height: 8, borderRadius: 4, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  fill: (width: string) => ({display: 'block', width, height: '100%', borderRadius: 4, backgroundColor: 'var(--star)', transitionProperty: 'width', transitionDuration: '240ms'}),
  end: {textAlign: 'end'},
  meters: {display: 'flex', flexDirection: 'column', gap: 18},
  meterRow: {display: 'flex', justifyContent: 'space-between', gap: 8},
  meter: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', alignItems: 'end', gap: 3, height: 34, marginBlock: 6},
  cell: (height: string) => ({height, minHeight: 4, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)'}),
  cellTop: {backgroundColor: 'var(--key)'},
  photos: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: {default: 12, [PHONE]: 8}, marginBottom: 20},
  photo: {aspectRatio: '4 / 3', padding: 0, borderWidth: 0, borderRadius: 14, overflow: 'hidden', cursor: 'zoom-in', backgroundColor: 'var(--stage)', outline: RING, outlineOffset: 2},
  tools: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingBottom: 6},
  review: {paddingBlock: 22, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 8},
  mine: {backgroundColor: 'var(--key-soft)', marginInline: -16, paddingInline: 16, borderRadius: 16, borderBottomColor: 'transparent'},
  reviewTitle: {fontSize: '1.0625rem', fontWeight: 600, lineHeight: '24px'},
  meta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2, color: 'var(--color-text-secondary)'},
  verified: {display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--color-text-success)'},
  stars: {display: 'inline-flex', gap: 2, color: 'var(--star)'},

  form: {display: 'flex', flexDirection: 'column', gap: 18, padding: 20},
  pick: {display: 'flex', gap: 4, marginInlineStart: -6},
  pickStar: {display: 'grid', placeItems: 'center', width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 12, backgroundColor: 'transparent', color: 'var(--star)', cursor: 'pointer', outline: RING},
  error: {color: 'var(--color-text-error)'},
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  big: {padding: 24, display: 'flex', flexDirection: 'column', gap: 8},
});

// ============= PIECES =============

function Stars({value, size = 14}: {value: number; size?: number}) {
  return (
    <span role="img" aria-label={\`\${value} out of 5\`} {...stylex.props(s.stars)}>
      {range(5).map(i => (
        <StarIcon key={i} size={size} fill={i < Math.round(value) ? 'currentColor' : 'none'} strokeWidth={1.6} />
      ))}
    </span>
  );
}

function Meter({name, low, high, cells}: {name: string; low: string; high: string; cells: number[]}) {
  const top = Math.max(...cells);
  return (
    <div>
      <div {...stylex.props(s.strong)}>{name}</div>
      <div {...stylex.props(s.meter)} role="img" aria-label={\`\${name}, from \${low.toLowerCase()} to \${high.toLowerCase()}: \${cells.join(', ')} percent\`}>
        {cells.map((n, i) => {
          const height = \`\${(n / top) * 100}%\`;
          return <span key={i} {...stylex.props(s.cell(height), n === top && s.cellTop)} />;
        })}
      </div>
      <div {...stylex.props(s.meterRow, s.quiet)}>
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

function ReviewForm({kind, color, onSend, onClose}: {kind: SwitchId; color: ColorId; onSend: (review: Review) => void; onClose: () => void}) {
  const [stars, setStars] = useState(0);
  const [who, setWho] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [sound, setSound] = useState(3);
  const [isTried, setIsTried] = useState(false);
  const need = (value: string, message: string) => (isTried && value.trim() === '' ? ({type: 'error', message} as const) : undefined);

  function send() {
    setIsTried(true);
    if (stars === 0 || !who.trim() || !title.trim() || !text.trim()) return;
    onSend({id: 'mine', who: who.trim(), stars, title: title.trim(), text: text.trim(), kind, color, days: 0, helpful: 0, sound, isMine: true});
  }

  return (
    <div {...stylex.props(s.form)}>
      <div>
        <span {...stylex.props(s.strong)}>How was it?</span>
        <div {...stylex.props(s.pick)} role="radiogroup" aria-label="Stars">
          {range(5).map(i => (
            <button key={i} type="button" role="radio" aria-checked={stars === i + 1} aria-label={\`\${i + 1} stars\`} onClick={() => setStars(i + 1)} {...stylex.props(s.pickStar)}>
              <StarIcon size={28} fill={i < stars ? 'currentColor' : 'none'} strokeWidth={1.4} />
            </button>
          ))}
        </div>
        {isTried && stars === 0 && <span {...stylex.props(s.error)}>Pick a number of stars</span>}
      </div>
      <TextInput label="Your name" value={who} onChange={setWho} status={need(who, 'Add the name to show')} />
      <TextInput label="In one line" value={title} onChange={setTitle} status={need(title, 'Give it a title')} />
      <TextArea label="What should people know?" rows={4} value={text} onChange={setText} status={need(text, 'Write a sentence or two')} />
      <Slider label={\`Sound: \${SOUND_WORDS[sound - 1].toLowerCase()}\`} min={1} max={5} step={1} value={sound} onChange={setSound} valueDisplay="none" />
      <div {...stylex.props(s.formFoot)}>
        <Button label="Cancel" variant="ghost" onClick={onClose} />
        <Button label="Post review" variant="primary" onClick={send} />
      </div>
    </div>
  );
}

// ============= PAGE =============

const PARTS = [
  {id: 'board', name: 'Keyboard'},
  {id: 'layers', name: 'Inside'},
  {id: 'switches', name: 'Switches'},
  {id: 'light', name: 'Light'},
  {id: 'reviews', name: 'Reviews'},
];

const GLOWS = [
  {name: 'Lamp', color: '#FFC98A'},
  {name: 'White', color: '#F1F4FF'},
  {name: 'Coral', color: '#FF8B73'},
  {name: 'Lagoon', color: '#6FE3D6'},
];

function FeaturePage() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const toast = useToast();
  const rootRef = useRef<HTMLDivElement>(null);

  const [part, setPart] = useState('board');
  const [colorId, setColorId] = useState<ColorId>('dune');
  const [kindId, setKindId] = useState<SwitchId>('nudge');
  const [down, setDown] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [lift, setLift] = useState(70);
  const [picked, setPicked] = useState<LayerId>('caps');
  const [travel, setTravel] = useState(1.6);
  const [light, setLight] = useState(60);
  const [glow, setGlow] = useState(GLOWS[0].color);
  const [cart, setCart] = useState(0);
  const [mine, setMine] = useState<Review[]>([]);
  const [band, setBand] = useState<number | null>(null);
  const [onlyKind, setOnlyKind] = useState('all');
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [sort, setSort] = useState('helpful');
  const [voted, setVoted] = useState<string[]>([]);
  const [isWriting, setIsWriting] = useState(false);
  const [photoId, setPhotoId] = useState<string | null>(null);

  const c = COLORS[colorId];
  const kind = SWITCHES[kindId];

  /** Marks which part is under the header, for the jump links. */
  useEffect(() => {
    const seen = new IntersectionObserver(
      entries => {
        for (const entry of entries) if (entry.isIntersecting) setPart(entry.target.id);
      },
      {rootMargin: '-35% 0px -60% 0px'},
    );
    for (const {id} of PARTS) {
      const el = document.getElementById(id);
      if (el) seen.observe(el);
    }
    return () => seen.disconnect();
  }, []);

  /** The real keyboard drives the drawn one, unless you are filling in a field. */
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.closest('input, textarea, dialog, [role="slider"], [role="listbox"]') !== null;
    function press(event: KeyboardEvent) {
      if (isTyping(event.target) || part !== 'board') return;
      const onButton = event.target instanceof HTMLElement && event.target.closest('button') !== null;
      if (event.code === 'Space' && !onButton) event.preventDefault();
      setDown(prev => (prev.includes(event.code) ? prev : [...prev, event.code]));
      if (event.metaKey || event.ctrlKey || onButton) return;
      if (event.key === 'Backspace') setTyped(prev => prev.slice(0, -1));
      else if (event.key.length === 1) setTyped(prev => (prev + event.key).slice(-28));
    }
    function release(event: KeyboardEvent) {
      setDown(prev => (event.code.startsWith('Meta') ? [] : prev.filter(code => code !== event.code)));
    }
    window.addEventListener('keydown', press);
    window.addEventListener('keyup', release);
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('keyup', release);
    };
  }, [part]);

  function tap(code: string) {
    const key = KEYS.find(k => k.code === code);
    setDown(prev => [...prev, code]);
    window.setTimeout(() => setDown(prev => prev.filter(x => x !== code)), 130);
    if (code === 'Space') setTyped(prev => \`\${prev} \`.slice(-28));
    else if (code === 'Backspace') setTyped(prev => prev.slice(0, -1));
    else if (key?.label.length === 1 && key.tone === 'alpha') setTyped(prev => (prev + key.label.toLowerCase()).slice(-28));
  }

  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  const all = useMemo(() => [...mine, ...REVIEWS], [mine]);
  const counts = [5, 4, 3, 2, 1].map(n => ({n, count: SILENT[n] + all.filter(r => r.stars === n).length}));
  const total = counts.reduce((sum, x) => sum + x.count, 0);
  const mean = Math.round((counts.reduce((sum, x) => sum + x.n * x.count, 0) / total) * 10) / 10;
  const listed = all
    .filter(r => (band === null || r.stars === band) && (onlyKind === 'all' || r.kind === onlyKind) && (!onlyPhotos || r.scene))
    .sort((a, b) => Number(b.isMine ?? false) - Number(a.isMine ?? false) || (sort === 'recent' ? a.days - b.days : sort === 'low' ? a.stars - b.stars : b.helpful - a.helpful));
  const isFiltered = band !== null || onlyKind !== 'all' || onlyPhotos;
  const photo = REVIEWS.find(r => r.id === photoId) ?? null;
  const days = Math.round(140 / (1 + light * 0.145));

  function clear() {
    setBand(null);
    setOnlyKind('all');
    setOnlyPhotos(false);
  }

  return (
    <div ref={rootRef} {...stylex.props(s.root)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.mini)}>
                <svg viewBox={\`-18 -18 \${KEYS_WIDE + 36} \${KEYS_TALL + 46}\`} width="100%" aria-hidden="true" style={{display: 'block'}}>
                  <Keyboard c={c} />
                </svg>
              </div>
              <div>
                <div {...stylex.props(s.name)}>Tessera 75</div>
                {isPhone && <div {...stylex.props(s.quiet, s.num)}>$189</div>}
              </div>
              <nav aria-label="On this page" {...stylex.props(s.jumps)}>
                {PARTS.map(p => {
                  const isOn = p.id === part;
                  return (
                    <button key={p.id} type="button" aria-current={isOn ? 'true' : undefined} onClick={() => jump(p.id)} {...stylex.props(s.jump, isOn && s.jumpOn)}>
                      {p.name}
                    </button>
                  );
                })}
              </nav>
              <div {...stylex.props(s.push)} />
              {!isPhone && (
                <span {...stylex.props(s.num)}>
                  {c.name}, {kind.name} switches, <span {...stylex.props(s.strong)}>$189</span>
                </span>
              )}
              <Button
                label={cart > 0 ? \`In cart, \${cart}\` : 'Add to cart'}
                variant="primary"
                size="lg"
                icon={cart > 0 ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
                onClick={() => {
                  setCart(n => n + 1);
                  toast({body: \`Tessera 75 in \${c.name} with \${kind.name} switches is in your cart\`, uniqueID: 'cart', collisionBehavior: 'overwrite'});
                }}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <section id="board" {...stylex.props(s.hero)}>
              <div {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.heroTop)}>
                  <h1 {...stylex.props(s.h1)}>Go on, type.</h1>
                  <p {...stylex.props(s.lede)}>A 75 percent keyboard in solid aluminium. 83 keys, one knob, and nothing inside that you cannot take out.</p>
                </div>
                <svg viewBox={\`-18 -18 \${KEYS_WIDE + 36} \${KEYS_TALL + 46}\`} width="100%" role="img" aria-label={\`Tessera 75 in \${c.name}\`} {...stylex.props(s.board)} style={{display: 'block'}}>
                  <Keyboard c={c} down={down} onPress={tap} turn={typed.length * 14} />
                </svg>
                <div {...stylex.props(s.heroFoot)}>
                  <div {...stylex.props(s.colors)} role="group" aria-label="Color">
                    {COLOR_IDS.map(id => {
                      const isOn = id === colorId;
                      return (
                        <button key={id} type="button" aria-pressed={isOn} onClick={() => setColorId(id)} {...stylex.props(s.color, isOn && s.colorOn)}>
                          <span {...stylex.props(s.chip(COLORS[id].body, COLORS[id].pop))} />
                          {COLORS[id].name}
                        </button>
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.typed)} aria-live="off">
                    {typed || <span {...stylex.props(s.quiet)}>{isPhone ? 'Tap a key' : 'Use your own keyboard'}</span>}
                  </div>
                </div>
              </div>
            </section>

            <section id="layers" {...stylex.props(s.section)}>
              <div {...stylex.props(s.split)}>
                <div {...stylex.props(s.art)}>
                  <Exploded c={c} lift={lift} picked={picked} />
                  <div {...stylex.props(s.artFoot)}>
                    <Slider label="Lift the layers apart" isLabelHidden min={0} max={100} value={lift} onChange={setLift} valueDisplay="none" />
                  </div>
                </div>
                <div>
                  <h2 {...stylex.props(s.h2)}>Seven layers, eight screws</h2>
                  <div {...stylex.props(s.layers)}>
                    {LAYERS.map(layer => {
                      const isOn = layer.id === picked;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          aria-pressed={isOn}
                          onClick={() => {
                            setPicked(layer.id);
                            if (lift < 40) setLift(70);
                          }}
                          {...stylex.props(s.layer, isOn && s.layerOn)}
                        >
                          <span {...stylex.props(s.strong)}>{layer.name}</span>
                          <span {...stylex.props(s.quiet, s.num)}>{layer.weight}</span>
                          {isOn && <span {...stylex.props(s.layerText)}>{layer.text}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section id="switches" {...stylex.props(s.section)}>
              <div {...stylex.props(s.split)}>
                <div {...stylex.props(s.bench)}>
                  <SwitchCut kind={kind} travel={travel} />
                  <ForceChart id={kindId} travel={travel} />
                  <div {...stylex.props(s.benchFoot)}>
                    <Slider label="Push the key down" min={0} max={4} step={0.1} value={travel} onChange={setTravel} valueDisplay="text" formatValue={v => \`\${v.toFixed(1)} mm\`} />
                  </div>
                </div>
                <div>
                  <h2 {...stylex.props(s.h2)}>Pick how it pushes back</h2>
                  <div style={{marginBlock: 20}}>
                    <SegmentedControl label="Switch" value={kindId} onChange={value => setKindId(value as SwitchId)} layout="fill" size="lg">
                      {SWITCH_IDS.map(id => (
                        <SegmentedControlItem key={id} value={id} label={SWITCHES[id].name} />
                      ))}
                    </SegmentedControl>
                  </div>
                  <p {...stylex.props(s.prose)}>{kind.text}</p>
                  <dl {...stylex.props(s.facts)}>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Weight here</dt>
                      <dd {...stylex.props(s.fact)}>{Math.round(kind.force(travel))} g</dd>
                    </div>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Key press</dt>
                      <dd {...stylex.props(s.fact)}>{travel >= kind.contact ? 'Sent' : 'Not yet'}</dd>
                    </div>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Sound</dt>
                      <dd {...stylex.props(s.fact)}>{kind.sound}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>

            <section id="light" {...stylex.props(s.dark)}>
              <div {...stylex.props(s.wrap)}>
                <svg viewBox={\`-60 -50 \${KEYS_WIDE + 120} \${KEYS_TALL + 110}\`} width="100%" aria-hidden="true" style={{display: 'block'}}>
                  <ellipse cx={KEYS_WIDE / 2} cy={KEYS_TALL / 2 + 10} rx="380" ry="170" fill={glow} opacity={light / 1100} style={{filter: 'blur(26px)'}} />
                  <Keyboard c={COLORS.graphite} glow={light > 0 ? glow : null} spill={(light / 100) * 0.85} />
                  <rect x="-18" y="-18" width={KEYS_WIDE + 36} height={KEYS_TALL + 46} rx="20" fill="#0E0F12" opacity={0.42 - light * 0.0032} />
                </svg>
                <div {...stylex.props(s.darkRow)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>Light when you want it</h2>
                    <p {...stylex.props(s.prose, s.darkText)}>It turns off when you walk away, and comes back when a finger lands.</p>
                  </div>
                  <div>
                    <div {...stylex.props(s.meterRow)} style={{marginBottom: 8}}>
                      <span {...stylex.props(s.strong)}>Brightness</span>
                      <span {...stylex.props(s.num)}>{light === 0 ? 'Off' : \`\${light}%\`}</span>
                    </div>
                    <Slider label="Brightness" isLabelHidden min={0} max={100} step={5} value={light} onChange={setLight} valueDisplay="none" />
                    <div {...stylex.props(s.glows)} role="group" aria-label="Light color" style={{marginTop: 18}}>
                      {GLOWS.map(g => {
                        const isOn = g.color === glow;
                        return <button key={g.name} type="button" aria-label={g.name} title={g.name} aria-pressed={isOn} onClick={() => setGlow(g.color)} {...stylex.props(s.glow(g.color), s.glowRing, isOn && s.glowOn)} />;
                      })}
                    </div>
                  </div>
                  <div role="status">
                    <div {...stylex.props(s.days)}>{days} days</div>
                    <div {...stylex.props(s.darkText)}>between charges, at eight hours a day</div>
                  </div>
                </div>
              </div>
            </section>

            <section id="reviews" {...stylex.props(s.section)}>
              <h2 {...stylex.props(s.h2)}>Reviews</h2>
              <div {...stylex.props(s.reviews)}>
                <div {...stylex.props(s.summary)}>
                  <div>
                    <div {...stylex.props(s.mean)}>
                      <span {...stylex.props(s.days)}>{mean.toFixed(1)}</span>
                      <div>
                        <Stars value={mean} size={18} />
                        <div {...stylex.props(s.quiet, s.num)}>{total} ratings</div>
                      </div>
                    </div>
                    {counts.map(({n, count}) => {
                      const isOn = band === n;
                      const width = \`\${(count / total) * 100}%\`;
                      return (
                        <button key={n} type="button" aria-pressed={isOn} aria-label={\`\${n} stars, \${count} ratings\`} onClick={() => setBand(isOn ? null : n)} {...stylex.props(s.band, isOn && s.bandOn)}>
                          <span>{n}</span>
                          <span {...stylex.props(s.track)}>
                            <span {...stylex.props(s.fill(width))} />
                          </span>
                          <span {...stylex.props(s.quiet, s.end)}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.meters)}>
                    <Meter name="Sound" low="Silent" high="Loud" cells={[14, 27, 38, 16, 5]} />
                    <Meter name="Key weight" low="Light" high="Heavy" cells={[6, 21, 49, 19, 5]} />
                    <Meter name="Height at the front" low="Low" high="Tall" cells={[2, 9, 34, 41, 14]} />
                  </div>
                  <Button label={mine.length > 0 ? 'Thanks for your review' : 'Write a review'} variant="secondary" size="lg" isDisabled={mine.length > 0} icon={<Icon icon={PencilLineIcon} size="sm" />} onClick={() => setIsWriting(true)} />
                </div>

                <div>
                  <div {...stylex.props(s.photos)}>
                    {REVIEWS.filter(r => r.scene).map(r => (
                      <button key={r.id} type="button" aria-label={\`Open \${r.who}'s photo\`} onClick={() => setPhotoId(r.id)} {...stylex.props(s.photo)}>
                        <Photo review={r} />
                      </button>
                    ))}
                  </div>
                  <div {...stylex.props(s.tools)}>
                    <Selector label="Sort" isLabelHidden options={SORTS} value={sort} onChange={setSort} width={150} />
                    <Selector label="Switch" isLabelHidden options={[{value: 'all', label: 'Any switch'}, ...SWITCH_IDS.map(id => ({value: id, label: SWITCHES[id].name}))]} value={onlyKind} onChange={setOnlyKind} width={136} />
                    <Switch label="With photos" size="sm" value={onlyPhotos} onChange={setOnlyPhotos} />
                    {isFiltered && <Button label={band ? \`Clear \${band} star filter\` : 'Clear filters'} variant="ghost" size="sm" onClick={clear} />}
                  </div>
                  {listed.length === 0 && <EmptyState isCompact icon={<Icon icon={SearchIcon} size="lg" />} title="No written reviews match" description="People left ratings here without a comment." actions={<Button label="Clear filters" variant="secondary" onClick={clear} />} />}
                  {listed.map(r => {
                    const hasVoted = voted.includes(r.id);
                    return (
                      <article key={r.id} {...stylex.props(s.review, r.isMine && s.mine)}>
                        <Stars value={r.stars} />
                        <div {...stylex.props(s.reviewTitle)}>{r.title}</div>
                        <p {...stylex.props(s.prose)}>{r.text}</p>
                        <div {...stylex.props(s.meta)}>
                          <span>{r.isMine ? \`\${r.who} (you)\` : r.who}</span>
                          {!r.isMine && (
                            <span {...stylex.props(s.verified)}>
                              <CheckIcon size={14} /> Bought here
                            </span>
                          )}
                          <span>
                            {COLORS[r.color].name}, {SWITCHES[r.kind].name}, {SOUND_WORDS[r.sound - 1].toLowerCase()}
                          </span>
                          <span>{ago(r.days)}</span>
                          {!r.isMine && <Button label={\`Helpful, \${r.helpful + (hasVoted ? 1 : 0)}\`} variant={hasVoted ? 'secondary' : 'ghost'} size="sm" aria-pressed={hasVoted} onClick={() => setVoted(prev => (hasVoted ? prev.filter(x => x !== r.id) : [...prev, r.id]))} />}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          </LayoutContent>
        }
      />

      <Dialog isOpen={isWriting} onOpenChange={setIsWriting} width={isPhone ? 'calc(100vw - 24px)' : 480} padding={0} purpose="form" aria-label="Write a review">
        <div style={{padding: '16px 16px 0 20px'}}>
          <DialogHeader title="Write a review" subtitle={\`Tessera 75, \${c.name}, \${kind.name}\`} onOpenChange={setIsWriting} />
        </div>
        <ReviewForm
          kind={kindId}
          color={colorId}
          onClose={() => setIsWriting(false)}
          onSend={review => {
            setMine([review]);
            clear();
            setIsWriting(false);
            toast({body: 'Your review is posted'});
          }}
        />
      </Dialog>

      <Dialog isOpen={photo !== null} onOpenChange={isOpen => !isOpen && setPhotoId(null)} width={isPhone ? 'calc(100vw - 24px)' : 720} padding={0} aria-label="Photo from a review">
        {photo && (
          <div>
            <div style={{aspectRatio: '4 / 3'}}>
              <Photo review={photo} />
            </div>
            <div {...stylex.props(s.big)}>
              <div {...stylex.props(s.meterRow)}>
                <span {...stylex.props(s.reviewTitle)}>{photo.title}</span>
                <Button label="Close" variant="secondary" onClick={() => setPhotoId(null)} />
              </div>
              <div {...stylex.props(s.quiet)}>
                {photo.who}, {COLORS[photo.color].name} with {SWITCHES[photo.kind].name} switches
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

export default function ProductFeaturesReviews() {
  return (
    <ToastViewport position="bottomStart">
      <FeaturePage />
    </ToastViewport>
  );
}
`;export{e as default};