import {useContext, useEffect, useRef, useState} from 'react';

import {CopyButton} from '../CopyButton';
import {SchemeContext} from '../Thumb';
import {Code, DocHeading, Note} from './parts';
import {TokenStage} from './TokenStage';

const SECTION = 'tokens';

type Token = [name: string, use: string];

const COLOR_GROUPS: Array<{title: string; tokens: Token[]}> = [
  {
    title: 'Surfaces',
    tokens: [
      ['--color-background-body', 'The page itself'],
      ['--color-background-surface', 'Panels and app chrome'],
      ['--color-background-card', 'Cards on the page'],
      ['--color-background-popover', 'Menus, dialogs, sheets'],
      ['--color-background-muted', 'Quiet fills and wells'],
      ['--color-background-inverted', 'Opposite of the page'],
    ],
  },
  {
    title: 'Text',
    tokens: [
      ['--color-text-primary', 'Titles and body'],
      ['--color-text-secondary', 'Captions and labels'],
      ['--color-text-disabled', 'Unavailable controls'],
      ['--color-text-accent', 'Links and active items'],
    ],
  },
  {
    title: 'Lines, accent and brand',
    tokens: [
      ['--color-border', 'Hairlines and cards'],
      ['--color-border-emphasized', 'Inputs, stronger edges'],
      ['--color-accent', 'Primary actions, focus'],
      ['--color-accent-muted', 'Selected rows'],
      ['--color-on-accent', 'Text on accent'],
      ['--color-brand', 'This site’s logo only'],
    ],
  },
];

const STATUSES = ['success', 'warning', 'error', 'info'] as const;

const STATUS_COPY: Record<(typeof STATUSES)[number], string> = {
  success: 'Payment received',
  warning: 'Card expires soon',
  error: 'Payment declined',
  info: 'Payout on Friday',
};

const DATA_HUES = [
  'blue',
  'indigo',
  'purple',
  'pink',
  'red',
  'orange',
  'brown',
  'green',
  'teal',
  'cyan',
];

const SPACING = ['0-5', '1', '1-5', '2', '3', '4', '5', '6', '8', '10', '12'];
const RADII: Token[] = [
  ['--radius-inner', 'Inside a control'],
  ['--radius-element', 'Inputs, tiles'],
  ['--radius-container', 'Cards, dialogs'],
  ['--radius-page', 'Large panels'],
  ['--radius-full', 'Pills, avatars'],
];
const SHADOWS: Token[] = [
  ['--shadow-low', 'Resting cards'],
  ['--shadow-med', 'Menus, popovers'],
  ['--shadow-high', 'Dialogs, sheets'],
];

/** `rgb(255, 0, 0)` to `#FF0000`, with an alpha percentage when there is one. */
function toHex(color: string): string {
  const parts = color.match(/[\d.]+/g)?.map(Number);
  if (!parts || !color.startsWith('rgb')) return color;
  const hex = parts
    .slice(0, 3)
    .map(value => Math.round(value).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const alpha = parts[3];
  return alpha === undefined || alpha === 1 ? `#${hex}` : `#${hex} · ${Math.round(alpha * 100)}%`;
}

type Resolve = (style: CSSStyleDeclaration) => string;

/**
 * Reads what the browser made of a token, and again when the scheme changes.
 * `light-dark()` only becomes a color on a real element, so this measures one.
 */
function useResolved(schemeKey: string, read: Resolve) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (ref.current) setValue(read(getComputedStyle(ref.current)));
  }, [schemeKey, read]);
  return [ref, value] as const;
}

const readBackground: Resolve = style => toHex(style.backgroundColor);
const readWidth: Resolve = style => style.width;
const readRadius: Resolve = style =>
  parseFloat(style.borderTopLeftRadius) > 999 ? 'full' : style.borderTopLeftRadius;

interface SwatchProps {
  token: Token;
  schemeKey: string;
  isPinned: boolean;
  onPeek: (name: string | null) => void;
  onPin: (name: string) => void;
}

function Swatch({token: [name, use], schemeKey, isPinned, onPeek, onPin}: SwatchProps) {
  const [ref, value] = useResolved(schemeKey, readBackground);
  return (
    <li
      className="swatch"
      data-pinned={isPinned || undefined}
      onPointerEnter={() => onPeek(name)}
      onPointerLeave={() => onPeek(null)}>
      <button
        type="button"
        className="swatch-pick"
        aria-pressed={isPinned}
        aria-label={`Show where ${name} is used`}
        onFocus={() => onPeek(name)}
        onBlur={() => onPeek(null)}
        onClick={() => onPin(name)}
      />
      <span ref={ref} className="swatch-color" style={{backgroundColor: `var(${name})`}} />
      <div>
        <strong>{use}</strong>
        <code>{name}</code>
        <span>{value}</span>
      </div>
      <CopyButton text={`var(${name})`} ariaLabel={`Copy var(${name})`} className="swatch-copy" />
    </li>
  );
}

const COLOR_TOKENS = COLOR_GROUPS.flatMap(group => group.tokens);

/** The swatches, under a small app that shows where the one you point at is used. */
function ColorLab({schemeKey}: {schemeKey: string}) {
  const [pinned, setPinned] = useState('--color-accent');
  const [peeked, setPeeked] = useState<string | null>(null);
  const token = peeked ?? pinned;
  const use = COLOR_TOKENS.find(([name]) => name === token)?.[1] ?? '';
  const probeRef = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (probeRef.current) setValue(readBackground(getComputedStyle(probeRef.current)));
  }, [token, schemeKey]);

  return (
    <div className="color-lab">
      <span ref={probeRef} hidden style={{backgroundColor: `var(${token})`}} />
      <TokenStage token={token} value={value} use={use} />
      {COLOR_GROUPS.map(group => (
        <section key={group.title}>
          <h3>{group.title}</h3>
          <ul className="swatch-grid">
            {group.tokens.map(entry => (
              <Swatch
                key={entry[0]}
                token={entry}
                schemeKey={schemeKey}
                isPinned={entry[0] === pinned}
                onPeek={setPeeked}
                onPin={setPinned}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function SpacingRow({step, schemeKey}: {step: string; schemeKey: string}) {
  const [ref, value] = useResolved(schemeKey, readWidth);
  const name = `--spacing-${step}`;
  return (
    <li>
      <code>{name}</code>
      <span ref={ref} className="spacing-bar" style={{width: `var(${name})`}} />
      <span>{value}</span>
    </li>
  );
}

function RadiusTile({token: [name, use], schemeKey}: {token: Token; schemeKey: string}) {
  const [ref, value] = useResolved(schemeKey, readRadius);
  return (
    <li>
      <span ref={ref} className="radius-shape" style={{borderRadius: `var(${name})`}} />
      <strong>{use}</strong>
      <code>{name}</code>
      <span>{value}</span>
    </li>
  );
}

const BRAND = `import * as stylex from '@stylexjs/stylex';
import type {CSSProperties} from 'react';

// Colors that Astryx doesn't have go on the root, as CSS variables.
const THEME = {
  '--color-accent': 'light-dark(#17653A, #7BD69B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06240F)',
  '--floor': 'light-dark(#EDF1E4, #1A211B)',
} as CSSProperties;

const styles = stylex.create({
  map: {
    backgroundColor: 'var(--floor)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
  },
});

export default function StoreMap() {
  return (
    <div style={THEME}>
      <div {...stylex.props(styles.map)} />
    </div>
  );
}`;

export function TokensDoc() {
  const shown = useContext(SchemeContext);

  return (
    <>
      <p>
        Templates take their surfaces, text and lines from the CSS variables below. Each variable
        holds a light and a dark value in one <code>light-dark()</code>. You’re looking at the{' '}
        <strong>{shown}</strong> values. Switch the theme in the top bar and they change here too.
      </p>

      <DocHeading section={SECTION} id="color" />
      <p>Point at a swatch to see what it paints. Click one to keep it lit.</p>
      <ColorLab schemeKey={shown} />
      <Note>
        Accent is near-black here because this site sets its own theme. In Astryx’s default theme
        it’s blue. A template that wants its own accent sets <code>--color-accent</code> on its
        root.
      </Note>

      <DocHeading section={SECTION} id="status" />
      <p>
        Each status has a solid color, a muted fill and a text color that stays readable on that
        fill. Pair the last two for banners and badges.
      </p>
      <ul className="status-grid">
        {STATUSES.map(status => (
          <li key={status}>
            <span
              className="status-sample"
              style={{
                backgroundColor: `var(--color-${status}-muted)`,
                color: `var(--color-text-${status})`,
              }}>
              <i style={{backgroundColor: `var(--color-${status})`}} />
              {STATUS_COPY[status]}
            </span>
            <code>--color-{status}</code>
            <code>--color-{status}-muted</code>
            <code>--color-text-{status}</code>
          </li>
        ))}
      </ul>

      <DocHeading section={SECTION} id="data" />
      <p>
        Chart series draw from these ten. They’re the same in both themes, so a series keeps its
        color when the theme changes.
      </p>
      <ul className="data-strip">
        {DATA_HUES.map(hue => (
          <li key={hue}>
            <span style={{backgroundColor: `var(--color-data-categorical-${hue})`}} />
            {hue}
          </li>
        ))}
      </ul>
      <p className="doc-caption">
        <code>--color-data-categorical-*</code>
      </p>

      <DocHeading section={SECTION} id="spacing" />
      <ul className="spacing-list">
        {SPACING.map(step => (
          <SpacingRow key={step} step={step} schemeKey={shown} />
        ))}
      </ul>

      <DocHeading section={SECTION} id="radius" />
      <ul className="radius-grid">
        {RADII.map(token => (
          <RadiusTile key={token[0]} token={token} schemeKey={shown} />
        ))}
      </ul>

      <DocHeading section={SECTION} id="elevation" />
      <ul className="shadow-grid">
        {SHADOWS.map(([name, use]) => (
          <li key={name} style={{boxShadow: `var(${name})`}}>
            <strong>{use}</strong>
            <code>{name}</code>
          </li>
        ))}
      </ul>

      <DocHeading section={SECTION} id="rules" />
      <ul>
        <li>
          Put your own <code>light-dark()</code> colors in CSS variables on the root’s inline{' '}
          <code>style</code>. Inside <code>stylex.create</code> the compiler rewrites them and they
          come out black.
        </li>
        <li>
          Write borders as width, style and color. StyleX drops the <code>border</code> shorthand.
        </li>
        <li>
          Set text and its background as a pair, such as <code>--color-on-accent</code> on{' '}
          <code>--color-accent</code>, so both themes stay readable.
        </li>
        <li>
          Check the name exists. There is no <code>--color-text-muted</code> or{' '}
          <code>--color-border-subtle</code>; use <code>--color-text-secondary</code> and{' '}
          <code>--color-border</code>.
        </li>
      </ul>
      <Code title="StoreMap.tsx" code={BRAND} />
    </>
  );
}
