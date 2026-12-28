var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * UI Elements Gallery: every small Astryx part on one sheet, with a loupe that
 * enlarges and measures whichever one you click.
 *
 * Frame: LayoutHeader (name, jump tabs) | LayoutContent: the sheet, five rows
 * with a 148 name column, and a 392 loupe that stays put while the sheet
 * scrolls.
 *
 * The loupe holds one \`spec\`: the kind of part and its props. Pieces on the
 * sheet are specs too, so the ring on the sheet is simply the piece whose spec
 * matches. Change a button from small to large in the loupe and the ring walks
 * across the sheet to the large one. Words typed in the loupe go to every
 * button, badge or tag on the sheet.
 *
 * Responsive contract:
 * - >=1100px: sheet | loupe.
 * - <1100px: the loupe docks along the bottom, and its settings open in a
 *   BottomSheet.
 * - <=640px: row names sit above their pieces; the button table scrolls
 *   sideways inside its own row.
 *
 * Container policy: hairline rows, no cards. The loupe is the only surface.
 *
 * Color policy: tokens for chrome. One violet, used only for the ring and the
 * measurements.
 *
 * Fixture policy: fixed people and labels, faces drawn as inline SVG.
 */

import {useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar, AvatarStatusDot, type AvatarShape, type AvatarSize} from '@astryxdesign/core/Avatar';
import {AvatarGroup, AvatarGroupOverflow} from '@astryxdesign/core/AvatarGroup';
import {Badge, type BadgeVariant} from '@astryxdesign/core/Badge';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button, type ButtonSize, type ButtonVariant} from '@astryxdesign/core/Button';
import {ButtonGroup} from '@astryxdesign/core/ButtonGroup';
import {DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuGroup} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {StatusDot, type StatusDotVariant} from '@astryxdesign/core/StatusDot';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {Token, type TokenColor} from '@astryxdesign/core/Token';
import {
  ArchiveIcon,
  BoldIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  ItalicIcon,
  LayoutGridIcon,
  ListIcon,
  MinusIcon,
  PencilIcon,
  PlusIcon,
  RowsIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  UnderlineIcon,
  UploadIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Presence = 'none' | 'success' | 'neutral' | 'error';

/** One part and the props it is drawn with. */
type Spec =
  | {kind: 'button'; label: string; variant: ButtonVariant; size: ButtonSize; hasIcon: boolean; isLoading: boolean; isDisabled: boolean}
  | {kind: 'avatar'; name: string; size: AvatarSize; shape: AvatarShape; presence: Presence}
  | {kind: 'badge'; label: string; variant: BadgeVariant; hasIcon: boolean}
  | {kind: 'dot'; variant: StatusDotVariant; isPulsing: boolean}
  | {kind: 'token'; label: string; color: TokenColor; isRemovable: boolean};

type SpecOf<K extends Spec['kind']> = Extract<Spec, {kind: K}>;

interface Face {
  back: string;
  skin: string;
  hair: string;
  shirt: string;
  cut: 'long' | 'short' | 'bun' | 'curly';
}

const FACES: Record<string, Face> = {
  'Amara Osei': {back: '#F6C453', skin: '#7A4B2F', hair: '#22160F', shirt: '#0F5E56', cut: 'curly'},
  'Theo Brandt': {back: '#9CC9E8', skin: '#EBC09C', hair: '#8A4B22', shirt: '#24405E', cut: 'short'},
  'Mei Tanaka': {back: '#F2A5A0', skin: '#F0CBA8', hair: '#1D1A1F', shirt: '#FFFFFF', cut: 'long'},
  'Lucia Marin': {back: '#BFD8A8', skin: '#D59F75', hair: '#3A2318', shirt: '#C2502E', cut: 'bun'},
};

const HAIR: Record<Face['cut'], string> = {
  short: '<path d="M30 45c-2-22 11-29 21-29 13 0 22 8 19 29-3-7-6-12-10-14-9 3-19 2-24 1-3 3-5 7-6 13Z"/>',
  long: '<path d="M27 72c-4-40 4-57 23-57s27 17 23 57l-9 3V42c-6-2-11-5-14-9-3 4-8 7-14 9v33Z"/>',
  bun: '<circle cx="50" cy="13" r="9"/><path d="M29 47c-2-20 8-29 21-29s23 9 21 29c-3-8-9-13-21-13s-18 5-21 13Z"/>',
  curly: '<circle cx="34" cy="32" r="11"/><circle cx="50" cy="24" r="13"/><circle cx="66" cy="32" r="11"/><circle cx="29" cy="44" r="8"/><circle cx="71" cy="44" r="8"/>',
};

function faceSrc(name: string): string | undefined {
  const face = FACES[name];
  if (!face) return undefined;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="\${face.back}"/>\${
    face.cut === 'long' || face.cut === 'curly' ? \`<g fill="\${face.hair}">\${HAIR[face.cut]}</g>\` : ''
  }<path d="M14 104c2-22 16-30 36-30s34 8 36 30Z" fill="\${face.shirt}"/><path d="M42 62h16v14c-4 6-12 6-16 0Z" fill="\${face.skin}"/><ellipse cx="50" cy="48" rx="18" ry="21" fill="\${face.skin}"/><g fill="\${face.hair}">\${
    face.cut === 'long' ? '<path d="M31 46c1-16 9-22 19-22s18 6 19 22c-8-2-15-6-19-12-4 6-11 10-19 12Z"/>' : face.cut === 'curly' ? '<path d="M32 42c2-12 9-17 18-17s16 5 18 17c-5-5-11-7-18-7s-13 2-18 7Z"/>' : HAIR[face.cut]
  }</g><circle cx="43" cy="50" r="2" fill="#1C1512"/><circle cx="57" cy="50" r="2" fill="#1C1512"/><path d="M44 59c3 3 9 3 12 0" stroke="#1C1512" stroke-width="2" stroke-linecap="round" fill="none"/></svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

const TEAM = ['Amara Osei', 'Theo Brandt', 'Mei Tanaka', 'Lucia Marin', 'Jonas Weber', 'Farah Aziz', 'Sam Whitlock', 'Noor Haddad'];

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'destructive'];
const VARIANT_NAMES: Record<ButtonVariant, string> = {primary: 'Primary', secondary: 'Secondary', ghost: 'Ghost', destructive: 'Destructive'};
const SIZES: ButtonSize[] = ['sm', 'md', 'lg'];
const SIZE_LETTERS: Record<ButtonSize, string> = {sm: 'S', md: 'M', lg: 'L'};
const AVATAR_SIZES = [20, 24, 32, 40, 48, 64, 96] as const;
const BADGE_MEANINGS: {variant: BadgeVariant; label: string}[] = [
  {variant: 'success', label: 'Paid'},
  {variant: 'info', label: 'New'},
  {variant: 'warning', label: 'Due today'},
  {variant: 'error', label: 'Overdue'},
  {variant: 'neutral', label: 'Draft'},
];
const BADGE_COLORS: BadgeVariant[] = ['blue', 'cyan', 'teal', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'];
const DOTS: {variant: StatusDotVariant; label: string}[] = [
  {variant: 'success', label: 'Working'},
  {variant: 'warning', label: 'Slow'},
  {variant: 'error', label: 'Down'},
  {variant: 'accent', label: 'Starting'},
  {variant: 'neutral', label: 'Off'},
];
const START_TAGS: {label: string; color: TokenColor}[] = [
  {label: 'Invoices', color: 'default'},
  {label: 'Brand', color: 'purple'},
  {label: 'Print', color: 'orange'},
  {label: 'Berlin office', color: 'teal'},
  {label: 'Q3', color: 'blue'},
];
const PRESENCE_NAMES: Record<Presence, string> = {none: 'None', success: 'Online', neutral: 'Away', error: 'Busy'};

const SECTIONS = ['Buttons', 'Groups', 'Avatars', 'Badges', 'Menus'] as const;
type SectionName = (typeof SECTIONS)[number];

const plainButton = (label: string, variant: ButtonVariant, patch: Partial<SpecOf<'button'>> = {}): Spec => ({
  kind: 'button',
  label,
  variant,
  size: 'md',
  hasIcon: false,
  isLoading: false,
  isDisabled: false,
  ...patch,
});
const plainAvatar = (name: string, size: AvatarSize, presence: Presence = 'none', shape: AvatarShape = 'circle'): Spec => ({kind: 'avatar', name, size, shape, presence});
const same = (a: Spec, b: Spec) => {
  const left = a as unknown as Record<string, unknown>;
  const right = b as unknown as Record<string, unknown>;
  return Object.keys(left).length === Object.keys(right).length && Object.keys(left).every(key => left[key] === right[key]);
};

/** The JSX for a spec, leaving out anything at its default. */
function codeOf(spec: Spec): string {
  switch (spec.kind) {
    case 'button':
      return \`<Button label="\${spec.label}" variant="\${spec.variant}"\${spec.size === 'md' ? '' : \` size="\${spec.size}"\`}\${spec.hasIcon ? ' icon={upload}' : ''}\${spec.isLoading ? ' isLoading' : ''}\${spec.isDisabled ? ' isDisabled' : ''} />\`;
    case 'avatar':
      return \`<Avatar name="\${spec.name}" size={\${String(spec.size)}}\${spec.shape === 'circle' ? '' : \` shape="\${spec.shape}"\`}\${spec.presence === 'none' ? '' : \` status={<AvatarStatusDot variant="\${spec.presence}" />}\`} />\`;
    case 'badge':
      return \`<Badge label="\${spec.label}" variant="\${spec.variant}"\${spec.hasIcon ? ' icon={check}' : ''} />\`;
    case 'dot':
      return \`<StatusDot variant="\${spec.variant}"\${spec.isPulsing ? ' isPulsing' : ''} />\`;
    case 'token':
      return \`<Token label="\${spec.label}"\${spec.color === 'default' ? '' : \` color="\${spec.color}"\`}\${spec.isRemovable ? ' onRemove={remove}' : ''} />\`;
  }
}

// ============= STYLES =============

const PALETTE = {
  '--ue-mark': 'light-dark(#5A35F0, #B0A1FF)',
  '--ue-mark-soft': 'light-dark(rgba(90, 53, 240, 0.16), rgba(176, 161, 255, 0.26))',
  '--ue-loupe': 'light-dark(#F3F2FA, #1A1922)',
  '--ue-grid': 'light-dark(rgba(60, 48, 130, 0.07), rgba(200, 190, 255, 0.06))',
  '--color-background-body': 'light-dark(#FFFFFF, #0F0F12)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F0F12)',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const DOCKED = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, rowGap: 10, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11},
  titleText: {fontSize: 16, lineHeight: '22px'},
  jumps: {display: 'flex', gap: 2, maxWidth: '100%', overflowX: 'auto', marginInline: {default: 0, [PHONE]: -8}},
  jump: {
    height: 32,
    paddingInline: 11,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },

  frame: {display: 'grid', height: '100%', gridTemplateColumns: {default: 'minmax(0, 1fr) 392px', [DOCKED]: 'minmax(0, 1fr)'}, gridTemplateRows: {default: 'minmax(0, 1fr)', [DOCKED]: 'minmax(0, 1fr) auto'}},
  sheet: {position: 'relative', height: '100%', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockEnd: 48, scrollBehavior: {default: 'smooth', '@media (prefers-reduced-motion: reduce)': 'auto'}},

  // ---- rows ----
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '148px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    rowGap: 16,
    paddingBlock: {default: 34, [PHONE]: 26},
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  rowLast: {borderBlockEndWidth: '0px'},
  rowName: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  stack: {display: 'grid', rowGap: 28, minWidth: 0},
  line: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 14},
  tight: {columnGap: 8, rowGap: 8},
  baseline: {alignItems: 'flex-end'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  between: {justifyContent: 'space-between'},

  // ---- button table ----
  table: {display: 'grid', gridTemplateColumns: 'repeat(6, max-content)', columnGap: 'clamp(14px, 2vw, 30px)', rowGap: 14, alignItems: 'center', justifyItems: 'start', overflowX: 'auto', paddingBlock: 6, paddingInline: 6, marginInline: -6},
  tableHead: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', paddingBlockEnd: 2},

  // ---- a piece on the sheet ----
  piece: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    padding: 0,
    margin: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  inert: {pointerEvents: 'none', display: 'inline-flex'},
  ring: {position: 'absolute', inset: -6, width: 'calc(100% + 12px)', height: 'calc(100% + 12px)', pointerEvents: 'none', color: 'var(--ue-mark)', overflow: 'visible'},
  phoneHidden: {display: {default: 'flex', [PHONE]: 'none'}},
  under: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10},
  named: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '20px'},

  // ---- groups ----
  demo: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 36, rowGap: 28},
  demoItem: {display: 'grid', rowGap: 14, alignContent: 'start', justifyItems: 'start', minWidth: 0},
  files: {display: 'grid', width: '100%', gap: 2},
  filesGrid: {gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10},
  file: {display: 'flex', alignItems: 'center', gap: 10, height: 32, fontSize: 14, lineHeight: '20px', minWidth: 0},
  fileTile: {flexDirection: 'column', alignItems: 'stretch', height: 'auto', gap: 6},
  fileArt: {width: 22, height: 22, flexShrink: 0, borderRadius: 5},
  fileArtTile: {width: '100%', height: 46, borderRadius: 8},
  fileColor: (backgroundColor: string) => ({backgroundColor}),
  fileName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexGrow: 1},
  sample: {margin: 0, fontSize: 18, lineHeight: '27px'},
  bold: {fontWeight: 700},
  italic: {fontStyle: 'italic'},
  underline: {textDecorationLine: 'underline', textUnderlineOffset: '3px'},
  // The pill theme squares off grouped buttons, so the outer corners are set here.
  splitStart: {borderStartStartRadius: 999, borderEndStartRadius: 999},
  splitEnd: {borderStartEndRadius: 999, borderEndEndRadius: 999, boxShadow: 'inset 1px 0 0 var(--color-border-emphasized)'},
  joined: {display: 'inline-flex', gap: 2},

  // ---- roster ----
  roster: {display: 'grid', gap: 10, margin: 0, padding: 0, listStyle: 'none'},
  rosterRow: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, lineHeight: '20px'},

  count: {display: 'inline-flex', alignItems: 'center', gap: 4},
  said: {display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 20, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- loupe ----
  side: {
    height: '100%',
    overflowY: 'auto',
    boxSizing: 'border-box',
    padding: 24,
    borderInlineStartWidth: '1px',
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  loupe: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 272,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'var(--ue-loupe)',
    backgroundImage: 'linear-gradient(var(--ue-grid) 1px, transparent 1px), linear-gradient(90deg, var(--ue-grid) 1px, transparent 1px)',
    backgroundSize: '24px 24px',
    backgroundPosition: 'center',
  },
  loupeDock: {height: 144, borderRadius: 14, flexGrow: 1, minWidth: 0},
  lensBox: {display: 'inline-flex', flexShrink: 0, transformOrigin: 'center'},
  lensScale: (scale: number) => ({transform: \`scale(\${scale})\`}),
  marks: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', color: 'var(--ue-mark)', overflow: 'visible'},
  markText: {fill: 'var(--ue-mark)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  zoom: {position: 'absolute', insetBlockStart: 12, insetInlineEnd: 14, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  loupeName: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBlockStart: 18, marginBlockEnd: 14},
  loupeTitle: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  settings: {display: 'grid', rowGap: 16},
  setting: {display: 'grid', rowGap: 7},
  settingName: {fontSize: 14, lineHeight: '20px', fontWeight: 500, color: 'var(--color-text-secondary)'},
  swatches: {display: 'flex', flexWrap: 'wrap', gap: 8},
  swatch: {
    width: 28,
    height: 28,
    padding: 0,
    borderRadius: 999,
    borderWidth: '3px',
    borderStyle: 'solid',
    borderColor: 'var(--color-background-surface)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    boxShadow: '0 0 0 1px var(--color-border-emphasized)',
  },
  swatchOn: {boxShadow: '0 0 0 2px var(--color-text-primary)'},
  swatchFill: (backgroundColor: string) => ({backgroundColor}),
  code: {
    marginBlockStart: 20,
    paddingBlockStart: 18,
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '20px',
    overflowWrap: 'anywhere',
  },

  dock: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  dockEnd: {display: 'grid', justifyItems: 'start', gap: 8},
  dockSheet: {paddingBlockEnd: 24},
});

// ============= DRAWING ONE PART =============

function Part({spec, onPress, onRemove}: {spec: Spec; onPress?: () => void; onRemove?: () => void}) {
  switch (spec.kind) {
    case 'button':
      return (
        <Button
          label={spec.label || 'Button'}
          variant={spec.variant}
          size={spec.size}
          icon={spec.hasIcon ? <Icon icon={UploadIcon} size="sm" color="inherit" /> : undefined}
          isLoading={spec.isLoading}
          isDisabled={spec.isDisabled}
          onClick={onPress}
        />
      );
    case 'avatar':
      return (
        <Avatar
          name={spec.name}
          src={faceSrc(spec.name)}
          size={spec.size}
          shape={spec.shape}
          status={spec.presence === 'none' ? undefined : <AvatarStatusDot variant={spec.presence} label={PRESENCE_NAMES[spec.presence]} />}
        />
      );
    case 'badge':
      return <Badge label={spec.label || 'Badge'} variant={spec.variant} icon={spec.hasIcon ? <Icon icon={CheckIcon} size="xsm" color="inherit" /> : undefined} />;
    case 'dot':
      return <StatusDot variant={spec.variant} label={spec.variant} isPulsing={spec.isPulsing} />;
    case 'token':
      return <Token label={spec.label || 'Tag'} color={spec.color} onRemove={spec.isRemovable ? (onRemove ?? noop) : undefined} />;
  }
}

function noop() {}

/** Four corner marks around the piece that is under the loupe. */
function Ring() {
  return (
    <svg aria-hidden="true" {...stylex.props(s.ring)}>
      <rect x="0.75" y="0.75" width="calc(100% - 1.5px)" height="calc(100% - 1.5px)" rx="9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
    </svg>
  );
}

interface PieceProps {
  spec: Spec;
  current: Spec;
  onPick: (spec: Spec) => void;
  onRemove?: () => void;
  name?: string;
}

/**
 * A part on the sheet. Working buttons and tags keep their own behaviour and
 * the click also reaches this wrapper; everything else becomes one button.
 */
function Piece({spec, current, onPick, onRemove, name}: PieceProps) {
  const isCurrent = same(spec, current);
  const isLive = (spec.kind === 'button' && !spec.isDisabled && !spec.isLoading) || spec.kind === 'token';
  if (isLive) {
    return (
      <span {...stylex.props(s.piece)} onClick={() => onPick(spec)}>
        <Part spec={spec} onRemove={onRemove} />
        {isCurrent && <Ring />}
      </span>
    );
  }
  const label = name ?? ('label' in spec ? spec.label : spec.kind === 'avatar' ? \`\${spec.name}, \${String(spec.size)}\` : spec.variant);
  return (
    // Not a <button>: a disabled Button inside it would be a button in a button.
    <span
      role="button"
      tabIndex={0}
      aria-label={\`Look closer: \${label}\`}
      aria-pressed={isCurrent}
      onClick={() => onPick(spec)}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onPick(spec);
      }}
      {...stylex.props(s.piece)}>
      <span aria-hidden="true" {...stylex.props(s.inert)} inert>
        <Part spec={spec} />
      </span>
      {isCurrent && <Ring />}
    </span>
  );
}

// ============= THE LOUPE =============

interface Lens {
  w: number;
  h: number;
  pad: number;
  stageW: number;
  stageH: number;
}

/** Enlarges a part as far as it fits and draws its real size around it. */
function Loupe({spec, isDocked}: {spec: Spec; isDocked: boolean}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const [lens, setLens] = useState<Lens | null>(null);

  const read = useCallback(() => {
    const stage = stageRef.current;
    const box = boxRef.current;
    const part = box?.firstElementChild;
    if (!stage || !box || !part) return;
    const pad = parseFloat(getComputedStyle(part).paddingInlineStart) || 0;
    // offsetWidth ignores the zoom, so this is the size at 1x.
    const next = {w: box.offsetWidth, h: box.offsetHeight, pad, stageW: stage.clientWidth, stageH: stage.clientHeight};
    setLens(current => (current && Object.entries(next).every(([key, value]) => current[key as keyof Lens] === value) ? current : next));
  }, []);

  useLayoutEffect(read, [read, spec]);
  useLayoutEffect(() => {
    if (!stageRef.current || !boxRef.current) return;
    const observer = new ResizeObserver(read);
    observer.observe(stageRef.current);
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [read]);

  const sideRoom = isDocked ? 86 : 104;
  const topRoom = isDocked ? 78 : 110;
  const raw = lens ? Math.min(6, (lens.stageW - sideRoom) / lens.w, (lens.stageH - topRoom) / lens.h) : 1;
  const scale = Math.max(1, Math.floor(raw * 4) / 4);
  const marks = lens && {
    left: (lens.stageW - lens.w * scale) / 2,
    top: (lens.stageH - lens.h * scale) / 2,
    right: (lens.stageW + lens.w * scale) / 2,
    bottom: (lens.stageH + lens.h * scale) / 2,
    pad: lens.pad * scale,
  };

  return (
    <div ref={stageRef} {...stylex.props(s.loupe, isDocked && s.loupeDock)}>
      <span ref={boxRef} inert {...stylex.props(s.lensBox, s.lensScale(scale))}>
        <Part spec={spec} />
      </span>
      {lens && marks && (
        <svg aria-hidden="true" {...stylex.props(s.marks)}>
          {marks.pad > 0 && (
            <g fill="var(--ue-mark-soft)">
              <rect x={marks.left} y={marks.top} width={marks.pad} height={marks.bottom - marks.top} />
              <rect x={marks.right - marks.pad} y={marks.top} width={marks.pad} height={marks.bottom - marks.top} />
            </g>
          )}
          <g stroke="currentColor" strokeWidth="1" fill="none" shapeRendering="crispEdges">
            <path d={\`M\${marks.left - 16} \${marks.top}V\${marks.bottom}M\${marks.left - 21} \${marks.top}h10M\${marks.left - 21} \${marks.bottom}h10\`} />
            <path d={\`M\${marks.left} \${marks.bottom + 14}H\${marks.right}M\${marks.left} \${marks.bottom + 9}v10M\${marks.right} \${marks.bottom + 9}v10\`} />
          </g>
          <text x={marks.left - 24} y={(marks.top + marks.bottom) / 2 + 5} textAnchor="end" {...stylex.props(s.markText)}>
            {lens.h}
          </text>
          <text x={(marks.left + marks.right) / 2} y={marks.bottom + 32} textAnchor="middle" {...stylex.props(s.markText)}>
            {lens.w}
          </text>
          {marks.pad > 0 && !isDocked && (
            <text x={marks.left + marks.pad / 2} y={marks.top - 8} textAnchor="middle" {...stylex.props(s.markText)}>
              {Math.round(lens.pad)}
            </text>
          )}
        </svg>
      )}
      <span {...stylex.props(s.zoom)}>{scale}×</span>
    </div>
  );
}

// ============= LOUPE SETTINGS =============

const KIND_NAMES: Record<Spec['kind'], string> = {button: 'Button', avatar: 'Avatar', badge: 'Badge', dot: 'StatusDot', token: 'Token'};

/** Solid color for each named tint, so the swatches can be told apart. */
const TINT: Record<string, string> = {
  neutral: 'var(--color-border-gray)',
  default: 'var(--color-border-gray)',
  gray: 'var(--color-data-gray-4)',
  info: 'var(--color-info)',
  accent: 'var(--color-accent)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',
  blue: 'var(--color-border-blue)',
  cyan: 'var(--color-border-cyan)',
  teal: 'var(--color-border-teal)',
  green: 'var(--color-border-green)',
  yellow: 'var(--color-border-yellow)',
  orange: 'var(--color-border-orange)',
  red: 'var(--color-border-red)',
  pink: 'var(--color-border-pink)',
  purple: 'var(--color-border-purple)',
};

function Swatches({label, value, options, onChange}: {label: string; value: string; options: string[]; onChange: (value: string) => void}) {
  return (
    <div {...stylex.props(s.setting)}>
      <span {...stylex.props(s.settingName)}>{label}</span>
      <div role="group" aria-label={label} {...stylex.props(s.swatches)}>
        {options.map(option => (
          <button key={option} type="button" aria-label={option} title={option} aria-pressed={option === value} onClick={() => onChange(option)} {...stylex.props(s.swatch, s.swatchFill(TINT[option]), option === value && s.swatchOn)} />
        ))}
      </div>
    </div>
  );
}

function Segments({label, value, options, onChange}: {label: string; value: string; options: {value: string; label: string}[]; onChange: (value: string) => void}) {
  return (
    <div {...stylex.props(s.setting)}>
      <span {...stylex.props(s.settingName)}>{label}</span>
      <SegmentedControl label={label} layout="fill" value={value} onChange={onChange}>
        {options.map(option => (
          <SegmentedControlItem key={option.value} value={option.value} label={option.label} />
        ))}
      </SegmentedControl>
    </div>
  );
}

const TOKEN_COLORS: TokenColor[] = ['default', 'blue', 'cyan', 'teal', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'];

function LoupeSettings({spec, onSpec}: {spec: Spec; onSpec: (spec: Spec) => void}) {
  switch (spec.kind) {
    case 'button':
      return (
        <div {...stylex.props(s.settings)}>
          <TextInput label="Label" width="100%" value={spec.label} onChange={label => onSpec({...spec, label})} />
          <Selector label="Variant" width="100%" value={spec.variant} onChange={value => onSpec({...spec, variant: value as ButtonVariant})} options={VARIANTS.map(value => ({value, label: VARIANT_NAMES[value]}))} />
          <Segments label="Size" value={spec.size} onChange={value => onSpec({...spec, size: value as ButtonSize})} options={SIZES.map(value => ({value, label: SIZE_LETTERS[value]}))} />
          <Switch label="Icon" size="sm" labelPosition="start" labelSpacing="spread" width="100%" value={spec.hasIcon} onChange={hasIcon => onSpec({...spec, hasIcon})} />
          <Switch label="Loading" size="sm" labelPosition="start" labelSpacing="spread" width="100%" value={spec.isLoading} onChange={isLoading => onSpec({...spec, isLoading})} />
          <Switch label="Disabled" size="sm" labelPosition="start" labelSpacing="spread" width="100%" value={spec.isDisabled} onChange={isDisabled => onSpec({...spec, isDisabled})} />
        </div>
      );
    case 'avatar':
      return (
        <div {...stylex.props(s.settings)}>
          <TextInput label="Name" width="100%" value={spec.name} onChange={name => onSpec({...spec, name})} description="No photo for a name? It shows initials." />
          <Selector label="Size" width="100%" value={String(spec.size)} onChange={value => onSpec({...spec, size: Number(value) as AvatarSize})} options={AVATAR_SIZES.map(value => ({value: String(value), label: \`\${value}px\`}))} />
          <Segments
            label="Shape"
            value={spec.shape}
            onChange={value => onSpec({...spec, shape: value as AvatarShape})}
            options={[
              {value: 'circle', label: 'Circle'},
              {value: 'rounded', label: 'Rounded'},
              {value: 'square', label: 'Square'},
            ]}
          />
          <Selector label="Status" width="100%" value={spec.presence} onChange={value => onSpec({...spec, presence: value as Presence})} options={(Object.keys(PRESENCE_NAMES) as Presence[]).map(value => ({value, label: PRESENCE_NAMES[value]}))} />
        </div>
      );
    case 'badge':
      return (
        <div {...stylex.props(s.settings)}>
          <TextInput label="Label" width="100%" value={spec.label} onChange={label => onSpec({...spec, label})} />
          <Swatches label="Meaning" value={spec.variant} options={BADGE_MEANINGS.map(entry => entry.variant)} onChange={value => onSpec({...spec, variant: value as BadgeVariant})} />
          <Swatches label="Color" value={spec.variant} options={BADGE_COLORS} onChange={value => onSpec({...spec, variant: value as BadgeVariant})} />
          <Switch label="Icon" size="sm" labelPosition="start" labelSpacing="spread" width="100%" value={spec.hasIcon} onChange={hasIcon => onSpec({...spec, hasIcon})} />
        </div>
      );
    case 'dot':
      return (
        <div {...stylex.props(s.settings)}>
          <Swatches label="Meaning" value={spec.variant} options={DOTS.map(entry => entry.variant)} onChange={value => onSpec({...spec, variant: value as StatusDotVariant})} />
          <Switch label="Pulse" size="sm" labelPosition="start" labelSpacing="spread" width="100%" value={spec.isPulsing} onChange={isPulsing => onSpec({...spec, isPulsing})} />
        </div>
      );
    case 'token':
      return (
        <div {...stylex.props(s.settings)}>
          <TextInput label="Label" width="100%" value={spec.label} onChange={label => onSpec({...spec, label})} />
          <Swatches label="Color" value={spec.color} options={TOKEN_COLORS} onChange={value => onSpec({...spec, color: value as TokenColor})} />
          <Switch label="Can be removed" size="sm" labelPosition="start" labelSpacing="spread" width="100%" value={spec.isRemovable} onChange={isRemovable => onSpec({...spec, isRemovable})} />
        </div>
      );
  }
}

function LoupeDetails({spec, onSpec}: {spec: Spec; onSpec: (spec: Spec) => void}) {
  const [copied, setCopied] = useState<string | null>(null);
  const code = codeOf(spec);
  return (
    <>
      <div {...stylex.props(s.loupeName)}>
        <Heading level={2} xstyle={s.loupeTitle}>
          {KIND_NAMES[spec.kind]}
        </Heading>
        <Button
          label={copied === code ? 'Copied' : 'Copy code'}
          size="sm"
          variant="secondary"
          icon={<Icon icon={copied === code ? CheckIcon : CopyIcon} size="sm" color="inherit" />}
          onClick={() => {
            void navigator.clipboard?.writeText(code).catch(noop);
            setCopied(code);
          }}
        />
      </div>
      <LoupeSettings spec={spec} onSpec={onSpec} />
      <div {...stylex.props(s.code)}>{code}</div>
    </>
  );
}

// ============= SHEET ROWS =============

interface RowProps {
  name: SectionName;
  isLast?: boolean;
  children: ReactNode;
}

function Row({name, isLast, children}: RowProps) {
  return (
    <section id={\`ue-\${name}\`} aria-labelledby={\`ue-\${name}-name\`} {...stylex.props(s.row, isLast && s.rowLast)}>
      <Heading level={2} id={\`ue-\${name}-name\`} xstyle={s.rowName}>
        {name}
      </Heading>
      <div {...stylex.props(s.stack)}>{children}</div>
    </section>
  );
}

interface PickProps {
  current: Spec;
  onPick: (spec: Spec) => void;
}

const BUTTON_COLUMNS: {name: string; patch: Partial<SpecOf<'button'>>}[] = [
  {name: 'Small', patch: {size: 'sm'}},
  {name: 'Medium', patch: {}},
  {name: 'Large', patch: {size: 'lg'}},
  {name: 'Icon', patch: {hasIcon: true}},
  {name: 'Loading', patch: {isLoading: true}},
  {name: 'Disabled', patch: {isDisabled: true}},
];

function ButtonRow({label, current, onPick}: PickProps & {label: string}) {
  return (
    <Row name="Buttons">
      <div {...stylex.props(s.table)}>
        {BUTTON_COLUMNS.map(column => (
          <span key={column.name} {...stylex.props(s.tableHead)}>
            {column.name}
          </span>
        ))}
        {VARIANTS.map(variant => BUTTON_COLUMNS.map(column => <Piece key={\`\${variant}-\${column.name}\`} spec={plainButton(label, variant, column.patch)} current={current} onPick={onPick} name={\`\${VARIANT_NAMES[variant]}, \${column.name}\`} />))}
      </div>
    </Row>
  );
}

const FILES = [
  {name: 'Cover', color: '#E4572E', when: 'Today'},
  {name: 'Contents', color: '#2E86AB', when: 'Mon'},
  {name: 'Back page', color: '#F2B134', when: 'Mar 2'},
];

function GroupRow() {
  const [view, setView] = useState('list');
  const [marks, setMarks] = useState<string[]>(['bold']);
  const [saved, setSaved] = useState('Nothing saved yet');
  const isGrid = view === 'grid';
  const flip = (mark: string) => setMarks(current => (current.includes(mark) ? current.filter(entry => entry !== mark) : [...current, mark]));
  return (
    <Row name="Groups">
      <div {...stylex.props(s.demo)}>
        <div {...stylex.props(s.demoItem)}>
          <SegmentedControl label="View" value={view} onChange={setView}>
            <SegmentedControlItem value="list" label="List" icon={<Icon icon={ListIcon} size="sm" color="inherit" />} />
            <SegmentedControlItem value="grid" label="Grid" icon={<Icon icon={LayoutGridIcon} size="sm" color="inherit" />} />
          </SegmentedControl>
          <div {...stylex.props(s.files, isGrid && s.filesGrid)}>
            {FILES.map(file => (
              <div key={file.name} {...stylex.props(s.file, isGrid && s.fileTile)}>
                <span {...stylex.props(s.fileArt, isGrid && s.fileArtTile, s.fileColor(file.color))} />
                <span {...stylex.props(s.fileName)}>{file.name}</span>
                {!isGrid && <span {...stylex.props(s.small)}>{file.when}</span>}
              </div>
            ))}
          </div>
        </div>
        <div {...stylex.props(s.demoItem)}>
          <div role="group" aria-label="Text style" {...stylex.props(s.joined)}>
            <ToggleButton label="Bold" isIconOnly icon={<Icon icon={BoldIcon} size="sm" color="inherit" />} isPressed={marks.includes('bold')} onPressedChange={() => flip('bold')} />
            <ToggleButton label="Italic" isIconOnly icon={<Icon icon={ItalicIcon} size="sm" color="inherit" />} isPressed={marks.includes('italic')} onPressedChange={() => flip('italic')} />
            <ToggleButton label="Underline" isIconOnly icon={<Icon icon={UnderlineIcon} size="sm" color="inherit" />} isPressed={marks.includes('underline')} onPressedChange={() => flip('underline')} />
          </div>
          <p {...stylex.props(s.sample, marks.includes('bold') && s.bold, marks.includes('italic') && s.italic, marks.includes('underline') && s.underline)}>The spring issue goes to print on Friday.</p>
          <div {...stylex.props(s.line)}>
            <ButtonGroup label="Save">
              <Button label="Save" xstyle={s.splitStart} onClick={() => setSaved('Saved')} />
              <DropdownMenu
                hasChevron={false}
                button={{label: 'More ways to save', isIconOnly: true, xstyle: s.splitEnd, icon: <Icon icon={ChevronDownIcon} size="sm" />}}
                alignment="end"
                items={[
                  {label: 'Save as a copy', onClick: () => setSaved('Saved as a copy')},
                  {label: 'Save and close', onClick: () => setSaved('Saved and closed')},
                ]}
              />
            </ButtonGroup>
            <span role="status" {...stylex.props(s.said)}>
              {saved}
            </span>
          </div>
        </div>
      </div>
    </Row>
  );
}

function AvatarRow({person, current, onPick}: PickProps & {person: string}) {
  return (
    <Row name="Avatars">
      <div {...stylex.props(s.line, s.baseline)}>
        {AVATAR_SIZES.map(size => (
          <div key={size} {...stylex.props(s.under, (size === 24 || size === 40) && s.phoneHidden)}>
            <Piece spec={plainAvatar(person, size)} current={current} onPick={onPick} />
            <span {...stylex.props(s.small)}>{size}</span>
          </div>
        ))}
      </div>
      <div {...stylex.props(s.line, s.between)}>
        <div {...stylex.props(s.line)}>
          <Piece spec={plainAvatar('Theo Brandt', 48, 'success')} current={current} onPick={onPick} />
          <Piece spec={plainAvatar('Mei Tanaka', 48, 'neutral')} current={current} onPick={onPick} />
          <Piece spec={plainAvatar('Lucia Marin', 48, 'error')} current={current} onPick={onPick} />
          <Piece spec={plainAvatar('Jonas Weber', 48, 'none', 'rounded')} current={current} onPick={onPick} />
          <Piece spec={plainAvatar('Farah Aziz', 48, 'none', 'square')} current={current} onPick={onPick} />
        </div>
        <Popover
          label="Everyone"
          alignment="end"
          width={248}
          content={
            <ul {...stylex.props(s.roster)}>
              {TEAM.map(name => (
                <li key={name} {...stylex.props(s.rosterRow)}>
                  <Avatar name={name} src={faceSrc(name)} size={24} />
                  {name}
                </li>
              ))}
            </ul>
          }>
          {trigger => (
            <AvatarGroup size={40} aria-label="Team">
              {TEAM.slice(0, 4).map(name => (
                <Avatar key={name} name={name} src={faceSrc(name)} />
              ))}
              <AvatarGroupOverflow ref={trigger.ref} count={TEAM.length - 4} onClick={() => trigger.onClick()} aria-haspopup="dialog" aria-expanded={trigger['aria-expanded']} />
            </AvatarGroup>
          )}
        </Popover>
      </div>
    </Row>
  );
}

interface BadgeRowProps extends PickProps {
  word: string | null;
  tags: {label: string; color: TokenColor}[];
  onTags: (tags: {label: string; color: TokenColor}[]) => void;
}

function BadgeRow({word, tags, onTags, current, onPick}: BadgeRowProps) {
  const [unread, setUnread] = useState(7);
  return (
    <Row name="Badges">
      <div {...stylex.props(s.line)}>
        {BADGE_MEANINGS.map(entry => (
          <Piece key={entry.variant} spec={{kind: 'badge', variant: entry.variant, label: word ?? entry.label, hasIcon: false}} current={current} onPick={onPick} />
        ))}
        <span {...stylex.props(s.count)}>
          <IconButton label="One fewer" size="sm" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={unread === 0} onClick={() => setUnread(value => value - 1)} />
          <Badge variant={unread > 0 ? 'info' : 'neutral'} label={unread > 9 ? '9+' : unread} aria-label={\`\${unread} unread\`} />
          <IconButton label="One more" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setUnread(value => value + 1)} />
        </span>
      </div>
      <div {...stylex.props(s.line)}>
        {BADGE_COLORS.map(variant => (
          <Piece key={variant} spec={{kind: 'badge', variant, label: word ?? variant[0].toUpperCase() + variant.slice(1), hasIcon: false}} current={current} onPick={onPick} />
        ))}
      </div>
      <div {...stylex.props(s.line)}>
        {DOTS.map(dot => (
          <span key={dot.variant} {...stylex.props(s.named)}>
            <Piece spec={{kind: 'dot', variant: dot.variant, isPulsing: false}} current={current} onPick={onPick} name={dot.label} />
            {dot.label}
          </span>
        ))}
      </div>
      <div {...stylex.props(s.line)}>
        {tags.map(tag => (
          <Piece key={tag.label} spec={{kind: 'token', label: tag.label, color: tag.color, isRemovable: true}} current={current} onPick={onPick} onRemove={() => onTags(tags.filter(entry => entry !== tag))} />
        ))}
        {tags.length < START_TAGS.length && <Button label="Put them back" size="sm" variant="ghost" onClick={() => onTags(START_TAGS)} />}
      </div>
    </Row>
  );
}

function MenuRow() {
  const [said, setSaid] = useState('Pick something');
  const [columns, setColumns] = useState<string[]>(['Owner', 'Updated']);
  const flip = (column: string, isOn: boolean) => setColumns(current => (isOn ? [...current, column] : current.filter(entry => entry !== column)));
  return (
    <Row name="Menus" isLast>
      <div {...stylex.props(s.demo)}>
        <div {...stylex.props(s.demoItem)}>
          <DropdownMenu
            button={{label: 'Actions'}}
            menuWidth={232}
            items={[
              {label: 'Rename', icon: PencilIcon, endContent: <Kbd keys="r" />, onClick: () => setSaid('Renamed')},
              {label: 'Duplicate', icon: CopyIcon, endContent: <Kbd keys="mod+d" />, onClick: () => setSaid('Duplicated')},
              {label: 'Archive', icon: ArchiveIcon, endContent: <Kbd keys="e" />, onClick: () => setSaid('Archived')},
              {type: 'divider'},
              {label: 'Delete', icon: Trash2Icon, variant: 'destructive', onClick: () => setSaid('Deleted')},
            ]}
          />
          <span role="status" {...stylex.props(s.said)}>
            {said}
          </span>
        </div>
        <div {...stylex.props(s.demoItem)}>
          <DropdownMenu button={{label: 'Columns', icon: <Icon icon={RowsIcon} size="sm" color="inherit" />}} menuWidth={220}>
            <DropdownMenuGroup title="Show">
              {['Owner', 'Updated', 'Size', 'Status'].map(column => (
                <DropdownMenuCheckboxItem key={column} label={column} value={columns.includes(column)} onChange={isOn => flip(column, isOn)} />
              ))}
            </DropdownMenuGroup>
          </DropdownMenu>
          <span role="status" {...stylex.props(s.said)}>
            {columns.length ? ['Name', ...columns].join(', ') : 'Name only'}
          </span>
        </div>
      </div>
    </Row>
  );
}

// ============= PAGE =============

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill="var(--color-accent)" />
      <circle cx="15" cy="15" r="6.5" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" />
      <path d="m20 20 5.5 5.5" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function UiElementsGallery() {
  const [spec, setSpec] = useState<Spec>(plainButton('Publish', 'primary'));
  const [buttonWord, setButtonWord] = useState('Publish');
  const [badgeWord, setBadgeWord] = useState<string | null>(null);
  const [person, setPerson] = useState('Amara Osei');
  const [tags, setTags] = useState(START_TAGS);
  const [isEditing, setIsEditing] = useState(false);
  const isDocked = useMediaQuery('(max-width: 1099px)');

  /** An edit in the loupe. Words also go to the matching pieces on the sheet. */
  const edit = (next: Spec) => {
    if (next.kind === 'button' && spec.kind === 'button' && next.label !== spec.label) setButtonWord(next.label);
    if (next.kind === 'badge' && spec.kind === 'badge' && next.label !== spec.label) setBadgeWord(next.label);
    if (next.kind === 'avatar' && spec.kind === 'avatar' && next.name !== spec.name && spec.name === person) setPerson(next.name);
    if (next.kind === 'token' && spec.kind === 'token') setTags(current => current.map(tag => (tag.label === spec.label ? {label: next.label, color: next.color} : tag)));
    setSpec(next);
  };

  const jump = (name: SectionName) => document.getElementById(\`ue-\${name}\`)?.scrollIntoView({block: 'start'});

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <Mark />
                <Heading level={1} xstyle={s.titleText}>
                  UI elements
                </Heading>
              </div>
              <nav aria-label="Jump to" {...stylex.props(s.jumps)}>
                {SECTIONS.map(name => (
                  <button key={name} type="button" onClick={() => jump(name)} {...stylex.props(s.jump)}>
                    {name}
                  </button>
                ))}
              </nav>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.sheet)}>
                <ButtonRow label={buttonWord} current={spec} onPick={setSpec} />
                <GroupRow />
                <AvatarRow person={person} current={spec} onPick={setSpec} />
                <BadgeRow word={badgeWord} tags={tags} onTags={setTags} current={spec} onPick={setSpec} />
                <MenuRow />
              </div>
              {isDocked ? (
                <div {...stylex.props(s.dock)}>
                  <Loupe spec={spec} isDocked />
                  <div {...stylex.props(s.dockEnd)}>
                    <strong>{KIND_NAMES[spec.kind]}</strong>
                    <Button label="Change" icon={<Icon icon={SlidersHorizontalIcon} size="sm" color="inherit" />} onClick={() => setIsEditing(true)} />
                  </div>
                  <BottomSheet label={KIND_NAMES[spec.kind]} isOpen={isEditing} onOpenChange={setIsEditing}>
                    <div {...stylex.props(s.dockSheet)}>
                      <Loupe spec={spec} isDocked />
                      <LoupeDetails spec={spec} onSpec={edit} />
                    </div>
                  </BottomSheet>
                </div>
              ) : (
                <aside aria-label="Loupe" {...stylex.props(s.side)}>
                  <Loupe spec={spec} isDocked={false} />
                  <LoupeDetails spec={spec} onSpec={edit} />
                </aside>
              )}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};