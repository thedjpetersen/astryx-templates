var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Theme Token Studio: change a design system's tokens and watch one real page
 * repaint in light and dark at the same time.
 *
 * Frame: LayoutHeader (theme, undo, copy) | LayoutPanel start 328: starting
 * looks, color tokens, type, and shape | LayoutContent: the same shop page in
 * light and dark, then how readable each pair is | LayoutPanel end 320: the
 * tokens as code, with what changed marked.
 *
 * A color token is one hue and strength with a lightness for each scheme, so
 * light and dark stay related. Colors are worked out in OKLCH and brought back
 * inside what a screen can show. Clicking anything on the page picks the token
 * that paints it. A pair that is hard to read can be fixed in one press, which
 * moves only the lightness until it passes.
 *
 * Responsive contract:
 * - >=1240px: tokens, both pages, and code side by side.
 * - 760 to 1239px: the code moves under the pages.
 * - <760px: one page at a time with a Light and Dark switch, then the tokens,
 *   readability, and code in one column.
 *
 * Color: chrome is plain ink and paper so only the page under design is
 * colored. Fixture policy: fixed looks and copy; no clocks, randomness, or
 * network assets.
 */

import {useState, type CSSProperties, type MouseEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {CheckIcon, CopyIcon, MinusIcon, PlusIcon, RotateCcwIcon, Undo2Icon, WandSparklesIcon} from 'lucide-react';

// ============= COLOR MATH =============

/** Hue 0 to 360, strength 0 to 0.3, lightness 0 to 1. */
function toLinear(l: number, c: number, h: number): number[] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
  const M = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
  const S = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}

function fits(rgb: number[]): boolean {
  return rgb.every(value => value >= -0.0005 && value <= 1.0005);
}

/** The nearest color a screen can show, keeping hue and lightness. */
function hexOf(l: number, c: number, h: number): string {
  let strength = c;
  if (!fits(toLinear(l, c, h))) {
    let low = 0;
    let high = c;
    for (let i = 0; i < 14; i++) {
      const mid = (low + high) / 2;
      if (fits(toLinear(l, mid, h))) low = mid;
      else high = mid;
    }
    strength = low;
  }
  return \`#\${toLinear(l, strength, h)
    .map(value => {
      const v = Math.min(1, Math.max(0, value));
      const curved = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      return Math.round(curved * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}\`.toUpperCase();
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(at => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// ============= TOKENS =============

type Scheme = 0 | 1;
type ColorId = 'accent' | 'page' | 'card' | 'text' | 'quiet' | 'border' | 'good' | 'bad';
type FontId = 'plain' | 'book' | 'narrow' | 'typed';

interface Color {
  h: number;
  c: number;
  /** Lightness in light, then in dark. */
  l: [number, number];
}

interface Theme {
  name: string;
  colors: Record<ColorId, Color>;
  font: FontId;
  size: number;
  radius: number;
  space: number;
  shadow: number;
}

const COLOR_IDS: {id: ColorId; name: string}[] = [
  {id: 'accent', name: 'Accent'},
  {id: 'page', name: 'Page'},
  {id: 'card', name: 'Card'},
  {id: 'text', name: 'Text'},
  {id: 'quiet', name: 'Quiet text'},
  {id: 'border', name: 'Border'},
  {id: 'good', name: 'Good news'},
  {id: 'bad', name: 'Bad news'},
];

const FONTS: Record<FontId, {name: string; stack: string}> = {
  plain: {name: 'Plain', stack: 'Figtree, "Helvetica Neue", Arial, sans-serif'},
  book: {name: 'Book', stack: '"Iowan Old Style", "Palatino Linotype", Utopia, Georgia, serif'},
  narrow: {name: 'Narrow', stack: '"Avenir Next Condensed", "Arial Narrow", "DejaVu Sans Condensed", sans-serif'},
  typed: {name: 'Typed', stack: 'Menlo, "DejaVu Sans Mono", Consolas, monospace'},
};

interface Seed {
  name: string;
  hue: number;
  strength: number;
  light: [number, number];
  paper: number;
  paperStrength: number;
  font: FontId;
  radius: number;
  space: number;
  shadow: number;
}

function grow({name, hue, strength, light, paper, paperStrength, font, radius, space, shadow}: Seed): Theme {
  return {
    name,
    font,
    radius,
    space,
    shadow,
    size: 16,
    colors: {
      accent: {h: hue, c: strength, l: light},
      page: {h: paper, c: paperStrength, l: [0.965, 0.17]},
      card: {h: paper, c: paperStrength / 2, l: [0.995, 0.225]},
      text: {h: paper, c: Math.min(0.03, paperStrength), l: [0.23, 0.95]},
      quiet: {h: paper, c: Math.min(0.03, paperStrength), l: [0.6, 0.7]},
      border: {h: paper, c: paperStrength, l: [0.89, 0.34]},
      good: {h: 152, c: 0.13, l: [0.51, 0.79]},
      bad: {h: 27, c: 0.19, l: [0.54, 0.72]},
    },
  };
}

const LOOKS: Theme[] = [
  grow({name: 'Bramble', hue: 358, strength: 0.2, light: [0.52, 0.72], paper: 350, paperStrength: 0.012, font: 'plain', radius: 14, space: 16, shadow: 2}),
  grow({name: 'Fjord', hue: 236, strength: 0.13, light: [0.5, 0.76], paper: 230, paperStrength: 0.014, font: 'plain', radius: 6, space: 14, shadow: 1}),
  grow({name: 'Moss', hue: 140, strength: 0.13, light: [0.45, 0.78], paper: 120, paperStrength: 0.02, font: 'book', radius: 20, space: 18, shadow: 0}),
  grow({name: 'Marigold', hue: 72, strength: 0.17, light: [0.76, 0.82], paper: 80, paperStrength: 0.022, font: 'narrow', radius: 28, space: 16, shadow: 3}),
  grow({name: 'Receipt', hue: 280, strength: 0.01, light: [0.2, 0.93], paper: 280, paperStrength: 0.002, font: 'typed', radius: 0, space: 14, shadow: 0}),
];

type Paint = Record<ColorId | 'onAccent', string>;

function paintOf({colors}: Theme, scheme: Scheme): Paint {
  const paint = Object.fromEntries(COLOR_IDS.map(({id}) => [id, hexOf(colors[id].l[scheme], colors[id].c, colors[id].h)])) as Paint;
  paint.onAccent = contrast(paint.accent, '#FFFFFF') >= contrast(paint.accent, '#111111') ? '#FFFFFF' : '#111111';
  return paint;
}

function shadowOf(level: number, scheme: Scheme): string {
  if (level === 0) return 'none';
  const strength = scheme === 0 ? 0.05 + level * 0.025 : 0.25 + level * 0.09;
  return \`0 \${level}px \${level * 2}px rgba(0, 0, 0, \${strength.toFixed(2)}), 0 \${level * 4}px \${level * 11}px rgba(0, 0, 0, \${strength.toFixed(2)})\`;
}

const PAIRS: {name: string; front: ColorId | 'onAccent'; back: ColorId; move: ColorId}[] = [
  {name: 'Text on a card', front: 'text', back: 'card', move: 'text'},
  {name: 'Quiet text on a card', front: 'quiet', back: 'card', move: 'quiet'},
  {name: 'Words on a button', front: 'onAccent', back: 'accent', move: 'accent'},
  {name: 'A link on the page', front: 'accent', back: 'page', move: 'accent'},
  {name: 'Good news on a card', front: 'good', back: 'card', move: 'good'},
  {name: 'Bad news on a card', front: 'bad', back: 'card', move: 'bad'},
];

const PASS = 4.5;

function ratioOf(theme: Theme, pair: (typeof PAIRS)[number], scheme: Scheme): number {
  const paint = paintOf(theme, scheme);
  return contrast(paint[pair.front], paint[pair.back]);
}

/** Moves one lightness, a hair at a time, away from its background until the pair passes. */
function fixPair(theme: Theme, pair: (typeof PAIRS)[number]): Theme {
  let next = theme;
  for (const scheme of [0, 1] as Scheme[]) {
    for (let i = 0; i < 120 && ratioOf(next, pair, scheme) < PASS; i++) {
      const color = next.colors[pair.move];
      const l: [number, number] = [...color.l];
      l[scheme] = Math.min(1, Math.max(0, l[scheme] + (scheme === 0 ? -0.006 : 0.006)));
      next = {...next, colors: {...next.colors, [pair.move]: {...color, l}}};
    }
  }
  return next;
}

// ============= CODE =============

interface Line {
  key: string;
  css: string;
  json: string;
  revert: (now: Theme, was: Theme) => Theme;
}

function linesOf(theme: Theme): Line[] {
  const [light, dark] = [paintOf(theme, 0), paintOf(theme, 1)];
  return [
    ...COLOR_IDS.map(({id}): Line => ({
      key: id,
      css: \`light-dark(\${light[id]}, \${dark[id]})\`,
      json: \`["\${light[id]}", "\${dark[id]}"]\`,
      revert: (now, was) => ({...now, colors: {...now.colors, [id]: was.colors[id]}}),
    })),
    {key: 'font', css: FONTS[theme.font].stack.split(',')[0], json: \`"\${theme.font}"\`, revert: (now, was) => ({...now, font: was.font})},
    {key: 'text-size', css: \`\${theme.size}px\`, json: \`\${theme.size}\`, revert: (now, was) => ({...now, size: was.size})},
    {key: 'radius', css: \`\${theme.radius}px\`, json: \`\${theme.radius}\`, revert: (now, was) => ({...now, radius: was.radius})},
    {key: 'space', css: \`\${theme.space}px\`, json: \`\${theme.space}\`, revert: (now, was) => ({...now, space: was.space})},
    {key: 'shadow', css: theme.shadow === 0 ? 'none' : \`var(--shadow-\${theme.shadow})\`, json: \`\${theme.shadow}\`, revert: (now, was) => ({...now, shadow: was.shadow})},
  ];
}

// ============= PAGE =============

export default function ThemeTokenStudio() {
  const [theme, setTheme] = useState<Theme>({...LOOKS[0], colors: {...LOOKS[0].colors}});
  const [base, setBase] = useState<Theme>(LOOKS[0]);
  const [past, setPast] = useState<{theme: Theme; base: Theme}[]>([]);
  const [open, setOpen] = useState<ColorId | null>('accent');
  const [scheme, setScheme] = useState('0');
  const [format, setFormat] = useState('css');
  const [copied, setCopied] = useState('');
  const [boxes, setBoxes] = useState(2);
  const isWide = useMediaQuery('(min-width: 1240px)');
  const isPhone = useMediaQuery('(max-width: 759px)');

  const remember = () => setPast(list => [...list.slice(-40), {theme, base}]);
  const change = (next: Theme) => {
    remember();
    setTheme(next);
  };
  const undo = () => {
    const back = past[past.length - 1];
    if (!back) return;
    setTheme(back.theme);
    setBase(back.base);
    setPast(past.slice(0, -1));
  };

  const lines = linesOf(theme);
  const before = linesOf(base);
  const changed = lines.filter((line, i) => line.css !== before[i].css).length;
  const code =
    format === 'css' ? \`:root {\\n\${lines.map(({key, css}) => \`  --\${key}: \${css};\`).join('\\n')}\\n}\` : \`{\\n\${lines.map(({key, json}) => \`  "\${key}": \${json}\`).join(',\\n')}\\n}\`;

  /** Clicking the page picks whichever token paints that spot. */
  const pickFrom = (event: MouseEvent) => {
    const hit = (event.target as HTMLElement).closest<HTMLElement>('[data-token]')?.dataset.token;
    if (hit) setOpen(hit as ColorId);
  };

  const controls = (
    <Controls
      theme={theme}
      open={open}
      onOpen={setOpen}
      onStart={remember}
      onChange={setTheme}
      onLook={look => {
        remember();
        setTheme(look);
        setBase(look);
      }}
    />
  );
  const codePane = (
    <CodePane
      lines={lines}
      before={before}
      changed={changed}
      format={format}
      onFormat={setFormat}
      onRevert={line => change(line.revert(theme, base))}
      onReset={() => change(base)}
    />
  );
  const shown: Scheme[] = isPhone ? [Number(scheme) as Scheme] : [0, 1];

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 32 32" {...stylex.props(s.mark)} aria-hidden>
                <path d="M16 1a15 15 0 0 0 0 30Z" fill={paintOf(theme, 0).accent} />
                <path d="M16 1a15 15 0 0 1 0 30Z" fill={paintOf(theme, 1).accent} />
                <path d="M16 9a7 7 0 0 0 0 14Z" fill={paintOf(theme, 0).card} />
                <path d="M16 9a7 7 0 0 1 0 14Z" fill={paintOf(theme, 1).card} />
              </svg>
              <div {...stylex.props(s.titles)}>
                <h1 {...stylex.props(s.h1)}>{theme.name}</h1>
                <p {...stylex.props(s.sub)}>{changed === 0 ? 'No changes yet' : \`\${changed} \${changed === 1 ? 'token' : 'tokens'} changed\`}</p>
              </div>
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
              <Button
                label={copied === code ? 'Copied' : isPhone ? 'Copy' : 'Copy tokens'}
                variant="primary"
                icon={<Icon icon={copied === code ? CheckIcon : CopyIcon} size="sm" />}
                style={{flexShrink: 0}}
                onClick={() => {
                  void navigator.clipboard?.writeText(code).catch(() => undefined);
                  setCopied(code);
                }}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel width={328} hasDivider padding={0} label="Tokens">
              {controls}
            </LayoutPanel>
          )
        }
        end={
          isWide ? (
            <LayoutPanel width={320} hasDivider padding={0} label="Code">
              {codePane}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.main)}>
              {isPhone && (
                <div {...stylex.props(s.phoneSwitch)}>
                  <SegmentedControl label="Scheme" layout="fill" value={scheme} onChange={setScheme}>
                    <SegmentedControlItem value="0" label="Light" />
                    <SegmentedControlItem value="1" label="Dark" />
                  </SegmentedControl>
                </div>
              )}
              <div {...stylex.props(s.pages)} onClickCapture={pickFrom}>
                {shown.map(which => (
                  <ShopPage key={which} theme={theme} scheme={which} open={open} boxes={boxes} onBoxes={setBoxes} />
                ))}
              </div>
              {isPhone && controls}
              <Readability theme={theme} onFix={pair => change(fixPair(theme, pair))} />
              {!isWide && codePane}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= CONTROLS =============

interface TrackProps {
  label: string;
  value: number;
  max: number;
  stops: string[];
  read: string;
  onStart: () => void;
  onChange: (value: number) => void;
}

/** A slider whose track shows every color it could give you. */
function Track({label, value, max, stops, read, onStart, onChange}: TrackProps) {
  return (
    <label {...stylex.props(s.trackRow)}>
      <span {...stylex.props(s.trackName)}>{label}</span>
      <input
        type="range"
        min={0}
        max={max}
        step={max / 200}
        value={value}
        onPointerDown={onStart}
        onKeyDown={event => event.key.startsWith('Arrow') && !event.repeat && onStart()}
        onChange={event => onChange(Number(event.target.value))}
        {...stylex.props(s.track)}
        style={{backgroundImage: \`linear-gradient(to right, \${stops.join(', ')})\`}}
      />
      <span {...stylex.props(s.trackRead)}>{read}</span>
    </label>
  );
}

interface ControlsProps {
  theme: Theme;
  open: ColorId | null;
  onOpen: (id: ColorId | null) => void;
  /** Called once before a run of changes, so one drag is one undo. */
  onStart: () => void;
  onChange: (theme: Theme) => void;
  onLook: (theme: Theme) => void;
}

function Controls({theme, open, onOpen, onStart, onChange, onLook}: ControlsProps) {
  const [light, dark] = [paintOf(theme, 0), paintOf(theme, 1)];
  const steps = Array.from({length: 13}, (_, i) => i / 12);
  const setColor = (id: ColorId, color: Color) => onChange({...theme, colors: {...theme.colors, [id]: color}});
  return (
    <div {...stylex.props(s.controls)}>
      <section {...stylex.props(s.set)}>
        <h2 {...stylex.props(s.h2)}>Start from</h2>
        <div {...stylex.props(s.looks)}>
          {LOOKS.map(look => {
            const paint = paintOf(look, 0);
            return (
              <button key={look.name} type="button" aria-pressed={theme.name === look.name} aria-label={look.name} onClick={() => onLook(look)} {...stylex.props(s.look)}>
                <span {...stylex.props(s.lookChip, theme.name === look.name && s.lookOn)} style={{backgroundColor: paint.page, borderRadius: Math.min(16, look.radius)}}>
                  <span {...stylex.props(s.lookDot)} style={{backgroundColor: paint.accent, color: paint.onAccent, borderRadius: Math.min(12, look.radius), fontFamily: FONTS[look.font].stack}}>
                    A
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section {...stylex.props(s.set, s.tight)}>
        <h2 {...stylex.props(s.h2)}>Colors</h2>
        {COLOR_IDS.map(({id, name}) => {
          const color = theme.colors[id];
          const isOpen = open === id;
          const {h, c, l} = color;
          return (
            <div key={id} {...stylex.props(s.token, isOpen && s.tokenOpen)}>
              <button type="button" aria-expanded={isOpen} onClick={() => onOpen(isOpen ? null : id)} {...stylex.props(s.tokenButton)}>
                <span {...stylex.props(s.halves)}>
                  <span {...stylex.props(s.half)} style={{backgroundColor: light[id]}} />
                  <span {...stylex.props(s.half)} style={{backgroundColor: dark[id]}} />
                </span>
                <span {...stylex.props(s.tokenName)}>{name}</span>
                {!isOpen && <span {...stylex.props(s.hex)}>{light[id]}</span>}
              </button>
              {isOpen && (
                <div {...stylex.props(s.tracks)}>
                  <Track
                    label="Hue"
                    value={h}
                    max={360}
                    read={\`\${Math.round(h)}°\`}
                    stops={steps.map(share => hexOf(0.68, Math.max(0.12, c), share * 360))}
                    onStart={onStart}
                    onChange={value => setColor(id, {...color, h: value})}
                  />
                  <Track
                    label="Strength"
                    value={c}
                    max={0.28}
                    read={\`\${Math.round((c / 0.28) * 100)}\`}
                    stops={steps.map(share => hexOf(0.62, share * 0.28, h))}
                    onStart={onStart}
                    onChange={value => setColor(id, {...color, c: value})}
                  />
                  <Track
                    label="In light"
                    value={l[0]}
                    max={1}
                    read={light[id]}
                    stops={steps.map(share => hexOf(share, c, h))}
                    onStart={onStart}
                    onChange={value => setColor(id, {...color, l: [value, l[1]]})}
                  />
                  <Track
                    label="In dark"
                    value={l[1]}
                    max={1}
                    read={dark[id]}
                    stops={steps.map(share => hexOf(share, c, h))}
                    onStart={onStart}
                    onChange={value => setColor(id, {...color, l: [l[0], value]})}
                  />
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section {...stylex.props(s.set)}>
        <h2 {...stylex.props(s.h2)}>Type</h2>
        <div {...stylex.props(s.fonts)}>
          {(Object.keys(FONTS) as FontId[]).map(id => (
            <button
              key={id}
              type="button"
              aria-pressed={theme.font === id}
              onClick={() => {
                onStart();
                onChange({...theme, font: id});
              }}
              {...stylex.props(s.font, theme.font === id && s.fontOn)}>
              <span {...stylex.props(s.fontSample)} style={{fontFamily: FONTS[id].stack}}>
                Ag
              </span>
              {FONTS[id].name}
            </button>
          ))}
        </div>
        <Slider label="Text size" min={13} max={20} step={1} value={theme.size} valueDisplay="text" formatValue={(value: number) => \`\${value}px\`} onChange={(size: number) => onChange({...theme, size})} />
      </section>

      <section {...stylex.props(s.set)}>
        <h2 {...stylex.props(s.h2)}>Shape</h2>
        <Slider label="Corners" min={0} max={32} step={1} value={theme.radius} valueDisplay="text" formatValue={(value: number) => \`\${value}px\`} onChange={(radius: number) => onChange({...theme, radius})} />
        <Slider label="Space" min={8} max={26} step={1} value={theme.space} valueDisplay="text" formatValue={(value: number) => \`\${value}px\`} onChange={(space: number) => onChange({...theme, space})} />
        <Slider label="Shadow" min={0} max={5} step={1} value={theme.shadow} valueDisplay="text" onChange={(shadow: number) => onChange({...theme, shadow})} />
      </section>
    </div>
  );
}

// ============= THE PAGE BEING THEMED =============

interface ShopPageProps {
  theme: Theme;
  scheme: Scheme;
  open: ColorId | null;
  boxes: number;
  onBoxes: (boxes: number) => void;
}

function ShopPage({theme, scheme, open, boxes, onBoxes}: ShopPageProps) {
  const paint = paintOf(theme, scheme);
  const vars = {
    ...Object.fromEntries(Object.entries(paint).map(([id, hex]) => [\`--t-\${id}\`, hex])),
    '--t-font': FONTS[theme.font].stack,
    '--t-size': \`\${theme.size}px\`,
    '--t-radius': \`\${theme.radius}px\`,
    '--t-radius-in': \`\${Math.round(theme.radius * 0.7)}px\`,
    '--t-space': \`\${theme.space}px\`,
    '--t-shadow': shadowOf(theme.shadow, scheme),
  } as CSSProperties;
  const lit = (id: ColorId) => open === id;
  return (
    <article {...stylex.props(s.shop, lit('page') && s.lit)} style={vars} data-token="page" aria-label={scheme === 0 ? 'Shop page in light' : 'Shop page in dark'}>
      <header {...stylex.props(s.shopTop)}>
        <span {...stylex.props(s.shopName)} data-token="text">
          Early Bread
        </span>
        <span {...stylex.props(s.shopLink, lit('accent') && s.lit)} data-token="accent">
          My orders
        </span>
      </header>

      <div {...stylex.props(s.shopCard, lit('card') && s.lit, lit('border') && s.litEdge)} data-token="card">
        <Loaves />
        <div {...stylex.props(s.shopBody)}>
          <h3 {...stylex.props(s.shopTitle)} data-token="text">
            Saturday box
          </h3>
          <p {...stylex.props(s.shopText, lit('quiet') && s.lit)} data-token="quiet">
            Two loaves and four buns, on your step before eight.
          </p>
          <div {...stylex.props(s.field, lit('border') && s.lit)} data-token="border">
            <span {...stylex.props(s.fieldLabel)}>Leave it</span> by the blue gate
          </div>
          <div {...stylex.props(s.shopBuy)}>
            <div {...stylex.props(s.stepper, lit('border') && s.lit)} data-token="border">
              <button type="button" aria-label="One less" disabled={boxes === 1} onClick={() => onBoxes(boxes - 1)} {...stylex.props(s.stepButton)}>
                <Icon icon={MinusIcon} size="sm" color="inherit" />
              </button>
              <span {...stylex.props(s.stepCount)}>{boxes}</span>
              <button type="button" aria-label="One more" disabled={boxes === 9} onClick={() => onBoxes(boxes + 1)} {...stylex.props(s.stepButton)}>
                <Icon icon={PlusIcon} size="sm" color="inherit" />
              </button>
            </div>
            <span {...stylex.props(s.buy, lit('accent') && s.litEdge)} data-token="accent">
              Order for £{boxes * 14}
            </span>
          </div>
        </div>
      </div>

      <div {...stylex.props(s.shopCard, s.orders, lit('card') && s.lit)} data-token="card">
        <OrderRow name="Rye and seed" when="Out for delivery" tone="good" isLit={lit('good')} />
        <OrderRow name="Birthday buns" when="Card was refused" tone="bad" isLit={lit('bad')} />
      </div>
    </article>
  );
}

function OrderRow({name, when, tone, isLit}: {name: string; when: string; tone: 'good' | 'bad'; isLit: boolean}): ReactNode {
  return (
    <div {...stylex.props(s.order)} data-token="text">
      <span {...stylex.props(s.orderName)}>{name}</span>
      <span {...stylex.props(s.orderState, tone === 'good' ? s.good : s.badNews, isLit && s.lit)} data-token={tone}>
        {when}
      </span>
    </div>
  );
}

/** The shop's picture, drawn from the theme so it repaints with it. */
function Loaves() {
  return (
    <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" {...stylex.props(s.loaves)} data-token="accent" aria-hidden>
      <rect width="360" height="150" fill="var(--t-accent)" />
      <circle cx="292" cy="40" r="22" fill="var(--t-onAccent)" opacity="0.9" />
      <path d="M0 118h360v32H0z" fill="var(--t-text)" opacity="0.18" />
      <g fill="var(--t-card)" stroke="var(--t-accent)" strokeWidth="5" strokeLinecap="round">
        <path d="M34 122c-16-38 14-68 62-68s78 30 62 68Z" stroke="none" />
        <path d="M72 78l12 22M96 72l12 24M120 76l10 20" fill="none" />
        <path d="M176 122c-8-26 8-40 32-40s40 14 32 40Z" stroke="none" />
        <path d="M194 104h28M208 92v22" fill="none" />
        <path d="M250 122c-8-26 8-40 32-40s40 14 32 40Z" stroke="none" />
        <path d="M268 104h28M282 92v22" fill="none" />
      </g>
    </svg>
  );
}

// ============= READABILITY =============

function Readability({theme, onFix}: {theme: Theme; onFix: (pair: (typeof PAIRS)[number]) => void}) {
  const paints = [paintOf(theme, 0), paintOf(theme, 1)];
  const failing = PAIRS.filter(pair => ([0, 1] as Scheme[]).some(which => ratioOf(theme, pair, which) < PASS)).length;
  return (
    <section {...stylex.props(s.read)}>
      <h2 {...stylex.props(s.h2)}>
        Can people read it? <span {...stylex.props(s.h2Note)}>{failing === 0 ? 'Yes, all of it' : \`\${failing} \${failing === 1 ? 'pair is' : 'pairs are'} too faint\`}</span>
      </h2>
      <div {...stylex.props(s.checks)}>
        {PAIRS.map(pair => {
          const ratios = ([0, 1] as Scheme[]).map(which => ratioOf(theme, pair, which));
          const isBad = ratios.some(ratio => ratio < PASS);
          return (
            <div key={pair.name} {...stylex.props(s.check)}>
              <span {...stylex.props(s.checkName)}>{pair.name}</span>
              <span {...stylex.props(s.checkPair)}>
                {ratios.map((ratio, which) => (
                  <span key={which} {...stylex.props(s.checkChip, ratio < PASS && s.checkBad)} style={{backgroundColor: paints[which][pair.back], color: paints[which][pair.front]}}>
                    {ratio.toFixed(1)}
                  </span>
                ))}
              </span>
              <span {...stylex.props(s.checkEnd)}>
                {isBad ? (
                  <Button label="Fix" size="sm" variant="secondary" icon={<Icon icon={WandSparklesIcon} size="sm" />} onClick={() => onFix(pair)} />
                ) : (
                  <span {...stylex.props(s.sub)}>{Math.min(...ratios) >= 7 ? 'Very clear' : 'Clear'}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ============= CODE PANE =============

interface CodePaneProps {
  lines: Line[];
  before: Line[];
  changed: number;
  format: string;
  onFormat: (format: string) => void;
  onRevert: (line: Line) => void;
  onReset: () => void;
}

function CodePane({lines, before, changed, format, onFormat, onRevert, onReset}: CodePaneProps) {
  const valueOf = (line: Line) => (format === 'css' ? line.css : line.json);
  return (
    <section {...stylex.props(s.codePane)}>
      <div {...stylex.props(s.codeHead)}>
        <SegmentedControl label="Format" size="sm" value={format} onChange={onFormat}>
          <SegmentedControlItem value="css" label="CSS" />
          <SegmentedControlItem value="json" label="JSON" />
        </SegmentedControl>
        <Button label="Reset all" size="sm" variant="ghost" isDisabled={changed === 0} onClick={onReset} />
      </div>
      <ul {...stylex.props(s.lines)}>
        {lines.map((line, i) => {
          const isChanged = line.css !== before[i].css;
          return (
            <li key={line.key} {...stylex.props(s.line, isChanged && s.lineOn)}>
              <span {...stylex.props(s.lineText)}>
                <span {...stylex.props(s.lineKey)}>{format === 'css' ? \`--\${line.key}\` : \`"\${line.key}"\`}</span>
                <span {...stylex.props(s.lineValue)}>{valueOf(line)}</span>
                {isChanged && <span {...stylex.props(s.lineWas)}>{valueOf(before[i])}</span>}
              </span>
              {isChanged && <IconButton label={\`Put \${line.key} back\`} size="sm" variant="ghost" icon={<Icon icon={RotateCcwIcon} size="sm" />} onClick={() => onRevert(line)} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-background-body': 'light-dark(#ECEDEF, #0F1011)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1B1D)',
  '--color-border': 'light-dark(#DFE1E4, #323438)',
  '--changed': 'light-dark(#FFF3C9, #3D3516)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 60, paddingInline: {default: 16, [PHONE]: 12}},
  mark: {width: 32, height: 32, flexShrink: 0},
  titles: {flexGrow: 1, minWidth: 0},
  h1: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  h2: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  h2Note: {fontSize: 14, fontWeight: 500, color: 'var(--color-text-secondary)', marginInlineStart: 6},
  sub: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- controls ----
  controls: {display: 'flex', flexDirection: 'column', gap: 26, padding: {default: 18, [PHONE]: 16}, paddingBlockEnd: {default: 36, [PHONE]: 24}, backgroundColor: 'var(--color-background-surface)'},
  set: {display: 'flex', flexDirection: 'column', gap: 12},
  tight: {gap: 2},
  looks: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8},
  look: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    borderRadius: 12,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  lookChip: {display: 'grid', placeItems: 'center', height: 50, boxShadow: '0 0 0 1px var(--color-border)'},
  lookOn: {boxShadow: '0 0 0 2px var(--color-text-primary)'},
  lookDot: {display: 'grid', placeItems: 'center', width: 32, height: 32, fontSize: 18, fontWeight: 700},

  token: {marginInline: -8, borderRadius: 14},
  tokenOpen: {backgroundColor: 'var(--color-background-muted)', marginBlock: 4},
  tokenButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    height: 42,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  halves: {display: 'flex', width: 38, height: 26, borderRadius: 8, overflow: 'hidden', boxShadow: '0 0 0 1px rgba(128, 128, 128, 0.4)', flexShrink: 0},
  half: {flexGrow: 1},
  tokenName: {flexGrow: 1, fontSize: 15, lineHeight: '20px', textAlign: 'start'},
  hex: {fontFamily: 'var(--font-family-code)', fontSize: 13, color: 'var(--color-text-secondary)'},
  tracks: {display: 'flex', flexDirection: 'column', gap: 10, paddingInline: 10, paddingBlockStart: 4, paddingBlockEnd: 14},
  trackRow: {display: 'grid', gridTemplateColumns: '60px minmax(0, 1fr) 62px', alignItems: 'center', gap: 10, minHeight: 26},
  trackName: {fontSize: 14, lineHeight: '20px'},
  trackRead: {fontFamily: 'var(--font-family-code)', fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'end'},
  track: {
    appearance: 'none',
    width: '100%',
    height: 18,
    margin: 0,
    borderRadius: 9,
    boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.35)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    '::-webkit-slider-thumb': {
      appearance: 'none',
      width: 12,
      height: 26,
      borderRadius: 6,
      backgroundColor: '#FFFFFF',
      boxShadow: '0 0 0 2px #16171A, 0 2px 6px rgba(0, 0, 0, 0.35)',
      cursor: 'grab',
    },
    '::-moz-range-thumb': {
      width: 12,
      height: 26,
      borderWidth: 0,
      borderRadius: 6,
      backgroundColor: '#FFFFFF',
      boxShadow: '0 0 0 2px #16171A, 0 2px 6px rgba(0, 0, 0, 0.35)',
      cursor: 'grab',
    },
  },
  fonts: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8},
  font: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingBlock: 7,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  fontOn: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)', fontWeight: 650},
  fontSample: {fontSize: 24, lineHeight: '32px', fontWeight: 600},

  // ---- main ----
  main: {display: 'flex', flexDirection: 'column', minHeight: '100%', backgroundColor: 'var(--color-background-body)'},
  phoneSwitch: {padding: 12, backgroundColor: 'var(--color-background-surface)'},
  pages: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, flexGrow: 1},

  // ---- the shop, painted only from --t-* ----
  shop: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--t-space)',
    padding: 'calc(var(--t-space) * 1.5)',
    minWidth: 0,
    backgroundColor: 'var(--t-page)',
    color: 'var(--t-text)',
    fontFamily: 'var(--t-font)',
    fontSize: 'var(--t-size)',
    lineHeight: 1.45,
    outlineOffset: -7,
  },
  lit: {outline: '2px dashed currentColor'},
  litEdge: {outline: '2px dashed var(--t-text)'},
  shopTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10},
  shopName: {fontSize: '1.4em', lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  shopLink: {color: 'var(--t-accent)', fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', borderRadius: 4, outlineOffset: 4},
  shopCard: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--t-border)',
    borderRadius: 'var(--t-radius)',
    backgroundColor: 'var(--t-card)',
    boxShadow: 'var(--t-shadow)',
    overflow: 'hidden',
    outlineOffset: 3,
  },
  loaves: {display: 'block', width: '100%', height: 176},
  shopBody: {display: 'flex', flexDirection: 'column', gap: 'calc(var(--t-space) * 0.5)', padding: 'var(--t-space)'},
  shopTitle: {margin: 0, fontSize: '1.75em', lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--t-text)', fontFamily: 'inherit'},
  shopText: {margin: 0, fontFamily: 'inherit', fontSize: '1em', lineHeight: 'inherit', color: 'var(--t-quiet)', outlineOffset: 3, textWrap: 'pretty'},
  field: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    marginBlockStart: 'calc(var(--t-space) * 0.4)',
    paddingInline: 'calc(var(--t-space) * 0.75)',
    paddingBlock: 'calc(var(--t-space) * 0.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--t-border)',
    borderRadius: 'var(--t-radius-in)',
    backgroundColor: 'var(--t-page)',
    outlineOffset: 2,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  fieldLabel: {color: 'var(--t-quiet)'},
  shopBuy: {display: 'flex', flexWrap: 'wrap', gap: 'calc(var(--t-space) * 0.6)', marginBlockStart: 'calc(var(--t-space) * 0.4)'},
  stepper: {
    display: 'flex',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--t-border)',
    borderRadius: 'var(--t-radius-in)',
    overflow: 'hidden',
    outlineOffset: 2,
  },
  stepButton: {
    display: 'grid',
    placeItems: 'center',
    width: 38,
    height: 42,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    opacity: {default: 1, ':disabled': 0.35},
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: -4,
  },
  stepCount: {minWidth: 22, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  buy: {
    display: 'grid',
    placeItems: 'center',
    flexGrow: 1,
    minHeight: 44,
    paddingInline: 'var(--t-space)',
    borderRadius: 'var(--t-radius-in)',
    backgroundColor: 'var(--t-accent)',
    color: 'var(--t-onAccent)',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outlineOffset: 3,
  },
  orders: {paddingInline: 'var(--t-space)'},
  order: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: 12,
    paddingBlock: 'calc(var(--t-space) * 0.7)',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--t-border)',
  },
  orderName: {fontWeight: 600, whiteSpace: 'nowrap'},
  orderState: {fontWeight: 600, whiteSpace: 'nowrap', outlineOffset: 3},
  good: {color: 'var(--t-good)'},
  badNews: {color: 'var(--t-bad)'},

  // ---- readability ----
  read: {display: 'flex', flexDirection: 'column', gap: 10, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20, backgroundColor: 'var(--color-background-surface)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  checks: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', '@media (max-width: 1000px)': 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 6},
  check: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto 78px', alignItems: 'center', gap: 12, minHeight: 40, maxWidth: 460},
  checkName: {fontSize: 15, lineHeight: '20px'},
  checkPair: {display: 'flex', borderRadius: 10, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  checkChip: {display: 'grid', placeItems: 'center', width: 50, height: 32, fontSize: 15, fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  checkBad: {textDecorationLine: 'line-through', textDecorationThickness: 2},
  checkEnd: {display: 'flex', justifyContent: 'flex-start'},

  // ---- code ----
  codePane: {display: 'flex', flexDirection: 'column', gap: 12, padding: {default: 18, [PHONE]: 16}, backgroundColor: 'var(--color-background-surface)'},
  codeHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  lines: {display: 'flex', flexDirection: 'column', gap: 2, margin: 0, padding: 0, listStyle: 'none', marginInline: -8},
  line: {display: 'flex', alignItems: 'flex-start', gap: 6, paddingInline: 8, paddingBlock: 6, borderRadius: 10},
  lineOn: {backgroundColor: 'var(--changed)'},
  lineText: {display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '19px', overflowWrap: 'anywhere'},
  lineKey: {fontWeight: 600},
  lineValue: {color: 'var(--color-text-secondary)'},
  lineWas: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
});
`;export{e as default};