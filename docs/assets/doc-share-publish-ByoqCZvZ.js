var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sharing and publishing for one document, with the result on screen.
 *
 * Frame: Layout height="fill". A header with the document, the Share and
 * Publish tabs and the main action. Below it: controls (fluid, 620px measure)
 * | live preview stage (fluid) in a browser window.
 *
 * The idea: a sharing setting is only as good as your picture of what it does.
 * On Share, the stage opens the link as a teammate, a guest or a stranger and
 * shows what they get: the text, a password page or a closed door. On Publish
 * it shows the page as it will look at its address.
 *
 * Interaction contract:
 *   who can open  drives the stage, including the password, which really opens
 *   people        roles, invites, requests and removal all change one table
 *   address       the domain and page name write into the address bar
 *   publish       compares the draft with the live version and says what moves
 *   take offline  asks first, then the status and the main action say so
 *
 * Responsive contract:
 *   >=1080px  controls | stage
 *   <1080px   one column; the stage becomes a third tab, Preview
 *   <640px    people drop their last-opened note under the name, controls
 *             take the full width
 *
 * Container policy: settings are rows with hairlines, not cards. The published
 * page keeps its own colours in both schemes, because it is not ours to flip.
 * Fixture policy: fixed people and dates, "today" is Thursday 2 July 2026.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  Building2Icon,
  CheckIcon,
  CopyIcon,
  GlobeIcon,
  LinkIcon,
  LockIcon,
  RefreshCwIcon,
  UsersRoundIcon,
  XIcon,
} from 'lucide-react';

// ============= PEOPLE AND ACCESS =============

type Role = 'view' | 'comment' | 'edit';
type Reach = 'added' | 'company' | 'anyone';
type Tone = 'blue' | 'purple' | 'green' | 'orange' | 'teal' | 'pink' | 'cyan';

const ROLE_LABEL: Record<Role, string> = {view: 'Can view', comment: 'Can comment', edit: 'Can edit'};
const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as Role[]).map(value => ({value, label: ROLE_LABEL[value]}));

interface Member {
  id: string;
  name: string;
  email: string;
  tone: Tone;
  role: Role | 'owner';
  seen: string;
  isHere?: boolean;
  isGuest?: boolean;
  isInvited?: boolean;
  size?: number;
}

const MEMBERS: Member[] = [
  {id: 'priya', name: 'Priya Raman', email: 'priya@kestrellabs.com', tone: 'purple', role: 'owner', seen: 'You', isHere: true},
  {id: 'marcus', name: 'Marcus Webb', email: 'marcus@kestrellabs.com', tone: 'teal', role: 'edit', seen: 'Reading now', isHere: true},
  {id: 'sofia', name: 'Sofia Ortiz', email: 'sofia@kestrellabs.com', tone: 'pink', role: 'comment', seen: 'Opened at 11:47'},
  {id: 'ops', name: 'Field operations', email: 'Everyone in the team', tone: 'green', role: 'view', seen: '31 of 42 opened it', size: 42},
  {id: 'dana', name: 'Dana Okoye', email: 'dana@nordmark.no', tone: 'orange', role: 'comment', seen: 'Opened 28 June', isGuest: true},
  {id: 'sam', name: 'Sam Reyes', email: 'sam@kestrellabs.com', tone: 'cyan', role: 'view', seen: 'Invited 30 June', isInvited: true},
];

interface Ask {
  id: string;
  name: string;
  email: string;
  tone: Tone;
  role: Role;
  why: string;
  isGuest?: boolean;
}

const ASKS: Ask[] = [
  {id: 'hanna', name: 'Hanna Lund', email: 'hanna@nordmark.no', tone: 'blue', role: 'view', why: 'Dana said the crew dates are in here.', isGuest: true},
];

const REACHES: Record<Reach, {title: string; note: string; icon: IconType}> = {
  added: {title: 'Only people you add', note: 'Everyone else can ask you for access', icon: LockIcon},
  company: {title: 'Kestrel Labs', note: 'All 212 people', icon: Building2Icon},
  anyone: {title: 'Anyone with the link', note: 'No account needed', icon: GlobeIcon},
};
const REACH_ORDER = Object.keys(REACHES) as Reach[];

const EXPIRIES = [
  {value: 'never', label: 'Never'},
  {value: '9 July', label: 'In a week, 9 July'},
  {value: '1 August', label: 'In a month, 1 August'},
  {value: '8 September', label: 'On launch day, 8 September'},
];

type Viewer = 'teammate' | 'guest' | 'stranger';
const VIEWERS: Record<Viewer, {tab: string; title: string}> = {
  teammate: {tab: 'Teammate', title: 'Someone at Kestrel Labs who was not added'},
  guest: {tab: 'Guest', title: 'Dana Okoye, a guest you added'},
  stranger: {tab: 'Anyone', title: 'Someone outside who got the link'},
};

const SHARE_URL = 'docs.kestrel.app/d/atlas-launch';

// ============= PUBLISHING =============

type ThemeId = 'paper' | 'forest' | 'night';
type Domain = 'kestrel' | 'atlas' | 'custom';

interface Look {
  label: string;
  page: string;
  ink: string;
  soft: string;
  accent: string;
  line: string;
}

/** The published page belongs to its readers, so these never follow the scheme. */
const LOOKS: Record<ThemeId, Look> = {
  paper: {label: 'Paper', page: '#FBF8F1', ink: '#1E1B14', soft: '#6A6353', accent: '#A4431C', line: '#DDD5C3'},
  forest: {label: 'Forest', page: '#143D2C', ink: '#F3F1E4', soft: '#B4C9B8', accent: '#F2C464', line: '#2C5A45'},
  night: {label: 'Night', page: '#14171C', ink: '#EBEEF2', soft: '#9AA4B0', accent: '#8FC7F2', line: '#2C323B'},
};

interface Site {
  domain: Domain;
  slug: string;
  look: ThemeId;
  hasOutline: boolean;
  isListed: boolean;
}

const LIVE: Site = {domain: 'atlas', slug: 'launch', look: 'paper', hasOutline: true, isListed: false};

const DOMAINS: Record<Domain, {host: string; note: string}> = {
  kestrel: {host: 'kestrel.site', note: 'Included with your workspace'},
  atlas: {host: 'atlas.kestrellabs.com', note: 'Your domain, secured'},
  custom: {host: 'fieldmaps.no', note: 'Waiting for one DNS record'},
};
const DOMAIN_ORDER = Object.keys(DOMAINS) as Domain[];

const VISITS = [18, 22, 19, 31, 28, 12, 9, 34, 41, 38, 44, 52, 17, 14, 61, 72, 58, 66, 71, 24, 19, 83, 96, 88, 91, 104, 38, 47];

const SECTIONS = [
  {id: 'ship', title: 'What we are shipping', text: 'A crew downloads a work area once, keeps working underground or off grid, and Atlas merges the edits when the tablet reconnects.'},
  {id: 'roll', title: 'Rollout', text: 'Forty crews in Oslo and Bergen start on 13 July. Six hundred Nordic crews follow on 10 August, and everyone else on 8 September.'},
  {id: 'risk', title: 'Risks', text: 'A full work area takes 1.8 GB, and one in nine tablets has less than 4 GB free.'},
];
const DOC_TITLE = 'Launching Atlas to every field crew by September';
const DOC_INTRO =
  'Atlas lets field crews open, edit and share survey maps where there is no signal. This plan covers the three rollout stages and what has to be true before each one.';

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#1E6B45, #93DAB2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2618)',
  '--color-text-accent': 'light-dark(#1E6B45, #93DAB2)',
  '--color-icon-accent': 'light-dark(#1E6B45, #93DAB2)',
  '--sp-soft': 'light-dark(rgba(30, 107, 69, 0.08), rgba(147, 218, 178, 0.12))',
  '--sp-line': 'light-dark(rgba(30, 107, 69, 0.4), rgba(147, 218, 178, 0.45))',
  '--sp-stage': 'light-dark(#E3EBE6, #131715)',
  '--sp-stage-line': 'light-dark(#CEDBD3, #212824)',
  '--sp-window': 'light-dark(#FFFFFF, #1F1F22)',
  '--sp-chrome': 'light-dark(#F4F6F5, #2A2B2E)',
  '--sp-dot': 'light-dark(#C9D2CD, #484C4F)',
  '--sp-guest': 'light-dark(#8A4B00, #F6BE74)',
  '--sp-guest-bg': 'light-dark(#FFEFD6, #3B2A14)',
  '--sp-live': 'light-dark(#1F8A55, #57CB8C)',
} as CSSProperties;

const STACKED = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  // ---- header ----
  header: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr auto 1fr', [STACKED]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
  },
  title: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', alignItems: 'center', columnGap: 'var(--spacing-3)', paddingBlock: 12},
  titleSub: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'},
  tabs: {alignSelf: 'end', marginInlineStart: {default: 0, [STACKED]: -12}, gridColumn: {default: 'auto', [STACKED]: '1 / -1'}, order: {default: 0, [STACKED]: 3}},
  action: {justifySelf: 'end'},
  // ---- split ----
  split: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACKED]: 'minmax(0, 1fr)'},
    height: '100%',
  },
  controls: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--color-background-surface)', minWidth: 0},
  measure: {
    display: 'grid',
    gap: 36,
    maxWidth: 620,
    marginInline: 'auto',
    paddingBlock: {default: 32, [PHONE]: 24},
    paddingInline: {default: 32, [PHONE]: 16},
  },
  h2: {margin: 0, marginBlockEnd: 10, fontSize: 17, lineHeight: '24px', fontWeight: 600, letterSpacing: '-0.005em'},
  h2Row: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  quiet: {fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  // ---- request ----
  ask: {
    display: 'grid',
    gridTemplateColumns: {default: '36px minmax(0, 1fr) auto', [PHONE]: '36px minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 12,
    rowGap: 12,
    padding: 14,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--sp-soft)',
  },
  askActions: {display: 'flex', gap: 6, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  // ---- reach ----
  group: {borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  option: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    minHeight: 60,
    paddingInlineStart: 12,
    paddingInlineEnd: 12,
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  optionOn: {backgroundColor: 'var(--sp-soft)'},
  optionPick: {
    display: 'grid',
    gridColumn: '1 / 3',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 12,
    minHeight: 60,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -4,
  },
  optionIcon: {display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, backgroundColor: 'var(--color-overlay-hover)', color: 'var(--color-text-secondary)'},
  optionIconOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  strong: {fontWeight: 600},
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  radio: {display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)'},
  radioOn: {borderColor: 'var(--color-accent)', borderWidth: 5.5},
  // ---- setting rows ----
  settings: {marginBlockStart: 8},
  setting: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 16,
    minHeight: 52,
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  settingField: {gridColumn: '1 / -1', paddingBlockEnd: 12},
  // ---- people ----
  invite: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 142px auto', [PHONE]: 'minmax(0, 1fr) auto'}, alignItems: 'start', gap: 8, marginBlockEnd: 8},
  inviteField: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  person: {
    display: 'grid',
    gridTemplateColumns: {default: '36px minmax(0, 1fr) 150px 142px', [PHONE]: '36px minmax(0, 1fr) 128px'},
    alignItems: 'center',
    columnGap: 12,
    minHeight: 58,
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  nameLine: {display: 'flex', alignItems: 'center', gap: 6, minWidth: 0},
  tag: {flexShrink: 0, paddingInline: 7, borderRadius: 'var(--radius-full)', fontSize: 12, lineHeight: '18px', fontWeight: 500, backgroundColor: 'var(--color-overlay-hover)', color: 'var(--color-text-secondary)'},
  tagGuest: {backgroundColor: 'var(--sp-guest-bg)', color: 'var(--sp-guest)'},
  owner: {justifySelf: 'end', color: 'var(--color-text-secondary)'},
  roleBox: {justifySelf: 'end', marginInlineEnd: -10},
  hideOnPhone: {display: {default: 'block', [PHONE]: 'none'}},
  onlyPhone: {display: {default: 'none', [PHONE]: 'block'}},
  faceBox: {position: 'relative', display: 'inline-grid', flexShrink: 0},
  face: {display: 'grid', placeItems: 'center', borderRadius: '50%', fontWeight: 600, letterSpacing: '-0.01em'},
  faceTeam: {borderRadius: 10},
  faceInvited: {backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)', color: 'var(--color-text-secondary)'},
  here: {position: 'absolute', insetInlineEnd: -1, bottom: -1, width: 11, height: 11, borderRadius: 6, backgroundColor: 'var(--sp-live)', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-background-surface)'},
  // ---- publish ----
  live: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 16},
  liveLine: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  liveDot: {width: 10, height: 10, borderRadius: 5, backgroundColor: 'var(--sp-live)', flexShrink: 0},
  liveOff: {backgroundColor: 'var(--color-border-emphasized)'},
  visits: {marginBlockStart: 20},
  visitsHead: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockEnd: 10},
  big: {fontSize: 28, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 64},
  bar: {flexGrow: 1, borderStartStartRadius: 3, borderStartEndRadius: 3, backgroundColor: 'var(--sp-line)'},
  barNew: {backgroundColor: 'var(--color-accent)'},
  axis: {display: 'flex', justifyContent: 'space-between', paddingBlockStart: 6, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontSize: 12, color: 'var(--color-text-secondary)'},
  moves: {margin: 0, marginBlockStart: 18, padding: 14, listStyle: 'none', display: 'grid', gap: 4, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--sp-soft)'},
  move: {display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', columnGap: 12},
  slugRow: {marginBlockStart: 14},
  dns: {display: 'grid', gridTemplateColumns: {default: 'auto auto minmax(0, 1fr) auto', [PHONE]: 'auto minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 16, rowGap: 4, marginBlockStart: 10, padding: 14, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--sp-guest-bg)', color: 'var(--sp-guest)'},
  dnsText: {gridColumn: '1 / -1', color: 'var(--color-text-primary)', marginBlockEnd: 6},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  looks: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12},
  look: {
    display: 'grid',
    gap: 6,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 12,
    outline: RING,
    outlineOffset: 3,
  },
  lookArt: {display: 'block', width: '100%', aspectRatio: '16 / 10', borderRadius: 12, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  lookArtOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  // ---- stage ----
  stage: {
    position: 'relative',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr)',
    gap: 16,
    height: '100%',
    minWidth: 0,
    overflow: 'hidden',
    padding: {default: 24, [STACKED]: 16},
    boxSizing: 'border-box',
    backgroundColor: 'var(--sp-stage)',
    borderInlineStartWidth: {default: 1, [STACKED]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  relief: {position: 'absolute', inset: 0, width: '100%', height: '100%', color: 'var(--sp-stage-line)', pointerEvents: 'none'},
  stageHead: {position: 'relative', display: 'grid', justifyItems: 'center', gap: 6, textAlign: 'center'},
  window: {
    position: 'relative',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr)',
    justifySelf: 'center',
    width: '100%',
    height: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'var(--sp-window)',
    boxShadow: '0 0 0 1px var(--color-border), 0 24px 48px -20px rgba(8, 28, 18, 0.35)',
    transitionProperty: 'max-width',
    transitionDuration: {default: '320ms', [CALM]: '0ms'},
  },
  windowPhone: {maxWidth: 360, borderRadius: 34},
  bar1: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr) 52px', alignItems: 'center', height: 44, paddingInline: 14, backgroundColor: 'var(--sp-chrome)'},
  barPhone: {gridTemplateColumns: 'minmax(0, 1fr)', paddingInline: 20, height: 52},
  dots: {display: 'flex', gap: 7},
  dot: {width: 11, height: 11, borderRadius: 6, backgroundColor: 'var(--sp-dot)'},
  address: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    justifySelf: 'center',
    maxWidth: '100%',
    height: 28,
    paddingInline: 14,
    borderRadius: 14,
    backgroundColor: 'var(--sp-window)',
    fontSize: 13,
    boxSizing: 'border-box',
    minWidth: 0,
  },
  addressText: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  view: {overflowY: 'auto', minHeight: 0},
  // ---- the document, as shared ----
  docBar: {display: 'flex', alignItems: 'center', gap: 8, height: 48, paddingInline: 20, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontWeight: 600},
  roleChip: {marginInlineStart: 'auto', paddingInline: 10, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--sp-soft)', color: 'var(--color-text-accent)', fontSize: 13, fontWeight: 600, lineHeight: '26px', whiteSpace: 'nowrap'},
  docBody: {maxWidth: 480, marginInline: 'auto', paddingInline: 24, paddingBlock: 36},
  docTitle: {color: 'inherit', margin: 0, marginBlockEnd: 16, fontFamily: SERIF, fontSize: 30, lineHeight: '37px', fontWeight: 700, letterSpacing: '-0.012em', textWrap: 'balance'},
  docH: {color: 'inherit', margin: 0, marginBlockStart: 24, marginBlockEnd: 4, fontFamily: SERIF, fontSize: 19, lineHeight: '26px', fontWeight: 700},
  docP: {color: 'inherit', margin: 0, fontFamily: SERIF, fontSize: 16, lineHeight: '26px', textWrap: 'pretty'},
  // ---- gates ----
  gate: {display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 10, height: '100%', minHeight: 360, padding: 24, textAlign: 'center', boxSizing: 'border-box'},
  gateTitle: {color: 'inherit', margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  gateText: {margin: 0, maxWidth: 300, color: 'var(--color-text-secondary)', textWrap: 'balance'},
  gateForm: {display: 'grid', gridTemplateColumns: '200px auto', gap: 8, marginBlockStart: 8, textAlign: 'start', alignItems: 'start'},
  door: {width: 88, height: 88, marginBlockEnd: 6},
  // ---- the published page ----
  site: {minHeight: '100%', display: 'grid', gridTemplateRows: 'auto auto 1fr', alignContent: 'start'},
  siteTop: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 28, height: 56, fontSize: 14, fontWeight: 600},
  siteTopPhone: {paddingInline: 20},
  siteWhen: {marginInlineStart: 'auto', fontWeight: 400, fontSize: 13},
  siteHero: {position: 'relative', overflow: 'hidden', paddingInline: 28, paddingBlockStart: 48, paddingBlockEnd: 40},
  siteHeroPhone: {paddingInline: 20, paddingBlockStart: 32, paddingBlockEnd: 28},
  siteArt: {position: 'absolute', insetInlineEnd: -90, top: -70, width: 440, height: 440},
  siteTitle: {color: 'inherit', position: 'relative', margin: 0, maxWidth: 440, fontFamily: SERIF, fontSize: 40, lineHeight: '46px', fontWeight: 700, letterSpacing: '-0.02em', textWrap: 'balance'},
  siteTitlePhone: {fontSize: 31, lineHeight: '37px'},
  siteCols: {display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr)', columnGap: 32, paddingInline: 28, paddingBlock: 28, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', alignItems: 'start'},
  siteSolo: {gridTemplateColumns: 'minmax(0, 1fr)', paddingInline: 28},
  siteColsPhone: {gridTemplateColumns: 'minmax(0, 1fr)', paddingInline: 20},
  siteNav: {display: 'grid', gap: 8, fontSize: 13, lineHeight: '18px'},
  // ---- link card ----
  cardStage: {display: 'grid', alignContent: 'center', gap: 14, justifyItems: 'center', height: '100%', position: 'relative'},
  bubbleRow: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 12, width: '100%', maxWidth: 440},
  bubble: {backgroundColor: 'var(--sp-window)', borderRadius: 18, borderStartStartRadius: 5, padding: 14, boxShadow: 'var(--shadow-med)'},
  ogCard: {marginBlockStart: 10, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  ogArt: {position: 'relative', overflow: 'hidden', height: 170, padding: 20, boxSizing: 'border-box', display: 'grid', alignContent: 'end'},
  ogTitle: {color: 'inherit', position: 'relative', margin: 0, maxWidth: 260, fontFamily: SERIF, fontSize: 22, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.012em'},
  ogFoot: {padding: 12},
});

// ============= SMALL PIECES =============

/** Contour lines around an off-centre hill, computed so there is nothing to load. */
function contour(ring: number, cx: number, cy: number, step: number) {
  const points: string[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = step * ring * (1 + 0.17 * Math.sin(2 * a + 0.6) + 0.08 * Math.sin(3 * a + ring * 0.22) + 0.03 * Math.sin(5 * a - ring * 0.4));
    points.push(\`\${(cx + r * Math.cos(a)).toFixed(1)} \${(cy + r * 0.86 * Math.sin(a)).toFixed(1)}\`);
  }
  return \`M\${points.join('L')}Z\`;
}
const HILL = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(ring => contour(ring, 230, 210, 24));
const RELIEF = Array.from({length: 16}, (_, i) => contour(i + 1, 610, 620, 48));

function Contours({ink, accent, xstyle}: {ink: string; accent: string; xstyle?: stylex.StyleXStyles}) {
  return (
    <svg viewBox="0 0 440 440" aria-hidden {...stylex.props(xstyle)}>
      {HILL.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={ink} strokeWidth={i % 4 === 3 ? 2 : 1} opacity={0.85} />
      ))}
      <path d="M40 330C120 300 130 250 196 238S300 150 330 60" fill="none" stroke={accent} strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" />
      <circle cx="196" cy="238" r="7" fill={accent} />
    </svg>
  );
}

function DocMark() {
  return (
    <svg viewBox="0 0 28 32" width="26" height="30" aria-hidden>
      <path d="M5 1h13l8 8v18a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" fill="var(--color-accent)" />
      <circle cx="9.5" cy="19" r="3" fill="var(--color-on-accent)" />
      <circle cx="18.5" cy="14" r="2.6" fill="var(--color-on-accent)" />
      <circle cx="18.5" cy="24" r="2.6" fill="var(--color-on-accent)" />
      <path d="M9.5 19l9-5M9.5 19l9 5" stroke="var(--color-on-accent)" strokeWidth="1.8" />
    </svg>
  );
}

/** A closed door for "no access", the same door ajar for "password". */
function Door({isLocked}: {isLocked: boolean}) {
  return (
    <svg viewBox="0 0 88 88" aria-hidden {...stylex.props(s.door)}>
      <circle cx="44" cy="44" r="44" fill="var(--sp-soft)" />
      <path d="M26 70V26a18 18 0 0 1 36 0v44z" fill="var(--color-accent)" />
      <path d={isLocked ? 'M30 70V27a14 14 0 0 1 28 0v43z' : 'M30 70V27c0-9 8-14 18-10v60z'} fill="var(--sp-window)" />
      <circle cx={isLocked ? 52 : 43} cy="49" r="2.6" fill="var(--color-accent)" />
      <path d="M16 70h56" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function initials(name: string) {
  const parts = name.split(' ');
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function Face({name, tone, isTeam, isHere, isInvited}: {name: string; tone: Tone; isTeam?: boolean; isHere?: boolean; isInvited?: boolean}) {
  return (
    <span aria-hidden {...stylex.props(s.faceBox)}>
      <span
        {...stylex.props(s.face, isTeam && s.faceTeam, isInvited && s.faceInvited)}
        style={{
          width: 36,
          height: 36,
          boxSizing: 'border-box',
          fontSize: 13,
          ...(isInvited ? {} : {backgroundColor: \`var(--color-background-\${tone})\`, color: \`var(--color-text-\${tone})\`}),
        }}>
        {isTeam ? <Icon icon={UsersRoundIcon} size="sm" color="inherit" /> : initials(name)}
      </span>
      {isHere && <span {...stylex.props(s.here)} />}
    </span>
  );
}

function Setting({title, note, control, children}: {title: string; note?: string; control: ReactNode; children?: ReactNode}) {
  return (
    <div {...stylex.props(s.setting)}>
      <div>
        <div>{title}</div>
        {note && <div {...stylex.props(s.quiet)}>{note}</div>}
      </div>
      {control}
      {children && <div {...stylex.props(s.settingField)}>{children}</div>}
    </div>
  );
}

// ============= WHAT THEY SEE =============

function SharedDoc({role, canCopy}: {role: Role; canCopy: boolean}) {
  return (
    <div>
      <div {...stylex.props(s.docBar)}>
        <span {...stylex.props(s.clip)}>Atlas Q3 launch plan</span>
        <span {...stylex.props(s.roleChip)}>{ROLE_LABEL[role]}</span>
      </div>
      <div {...stylex.props(s.docBody)} style={{userSelect: canCopy ? 'auto' : 'none'}}>
        <h3 {...stylex.props(s.docTitle)}>{DOC_TITLE}</h3>
        <p {...stylex.props(s.docP)}>{DOC_INTRO}</p>
        {SECTIONS.map(section => (
          <div key={section.id}>
            <h4 {...stylex.props(s.docH)}>{section.title}</h4>
            <p {...stylex.props(s.docP)}>{section.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function PasswordGate({password, onOpen}: {password: string; onOpen: () => void}) {
  const [text, setText] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const submit = () => (text === password ? onOpen() : setIsWrong(true));
  return (
    <div {...stylex.props(s.gate)}>
      <Door isLocked={false} />
      <h3 {...stylex.props(s.gateTitle)}>This document has a password</h3>
      <p {...stylex.props(s.gateText)}>Ask the person who sent you the link.</p>
      <div {...stylex.props(s.gateForm)}>
        <TextInput
          label="Password"
          isLabelHidden
          type="password"
          placeholder="Password"
          value={text}
          onChange={value => {
            setText(value);
            setIsWrong(false);
          }}
          onEnter={submit}
          status={isWrong ? {type: 'error', message: 'That is not it'} : undefined}
        />
        <Button label="Open" variant="primary" onClick={submit} />
      </div>
    </div>
  );
}

function PublicPage({site, isPhone}: {site: Site; isPhone: boolean}) {
  const look = LOOKS[site.look];
  const hasNav = site.hasOutline && !isPhone;
  return (
    <div {...stylex.props(s.site)} style={{backgroundColor: look.page, color: look.ink}}>
      <div {...stylex.props(s.siteTop, isPhone && s.siteTopPhone)}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
          <path d="M1 16L8 4l4 7 2-3 5 8z" fill={look.accent} />
        </svg>
        Kestrel Labs
        <span {...stylex.props(s.siteWhen)} style={{color: look.soft}}>
          2 July 2026
        </span>
      </div>
      <div {...stylex.props(s.siteHero, isPhone && s.siteHeroPhone)}>
        <Contours ink={look.line} accent={look.accent} xstyle={s.siteArt} />
        <h3 {...stylex.props(s.siteTitle, isPhone && s.siteTitlePhone)}>{DOC_TITLE}</h3>
      </div>
      <div
        {...stylex.props(s.siteCols, !hasNav && s.siteSolo, isPhone && s.siteColsPhone)}
        style={{borderBlockStartColor: look.line}}>
        {hasNav && (
          <div {...stylex.props(s.siteNav)} style={{color: look.soft}}>
            <span style={{color: look.accent, fontWeight: 600}}>Summary</span>
            {SECTIONS.map(section => (
              <span key={section.id}>{section.title}</span>
            ))}
          </div>
        )}
        <div>
          <p {...stylex.props(s.docP)}>{DOC_INTRO}</p>
          {SECTIONS.map(section => (
            <div key={section.id}>
              <h4 {...stylex.props(s.docH)}>{section.title}</h4>
              <p {...stylex.props(s.docP)}>{section.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BrowserWindow({address, isSecure = true, isPhone = false, children}: {address: string; isSecure?: boolean; isPhone?: boolean; children: ReactNode}) {
  return (
    <div {...stylex.props(s.window, isPhone && s.windowPhone)}>
      <div {...stylex.props(s.bar1, isPhone && s.barPhone)}>
        {!isPhone && (
          <span aria-hidden {...stylex.props(s.dots)}>
            <span {...stylex.props(s.dot)} />
            <span {...stylex.props(s.dot)} />
            <span {...stylex.props(s.dot)} />
          </span>
        )}
        <span {...stylex.props(s.address)}>
          <Icon icon={isSecure ? LockIcon : GlobeIcon} size="xsm" color="secondary" />
          <span {...stylex.props(s.addressText)}>{address}</span>
        </span>
      </div>
      <div {...stylex.props(s.view)}>{children}</div>
    </div>
  );
}

// ============= PAGE =============

type Mode = 'share' | 'publish';
type Frame = 'desktop' | 'phone' | 'card';

export default function DocSharePublish() {
  const isSplit = useMediaQuery('(min-width: 1080px)');

  const [mode, setMode] = useState<Mode>('share');
  const [isPreview, setIsPreview] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);

  // Share
  const [reach, setReach] = useState<Reach>('company');
  const [linkRole, setLinkRole] = useState<Role>('comment');
  const [hasPassword, setHasPassword] = useState(false);
  const [password, setPassword] = useState('north-ridge-42');
  const [expiry, setExpiry] = useState('never');
  const [canCopy, setCanCopy] = useState(true);
  const [members, setMembers] = useState(MEMBERS);
  const [asks, setAsks] = useState(ASKS);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState<Role>('view');
  const [viewer, setViewer] = useState<Viewer>('teammate');
  const [isUnlocked, setIsUnlocked] = useState(false);

  // Publish
  const [site, setSite] = useState<Site>(LIVE);
  const [live, setLive] = useState<Site | null>(LIVE);
  const [textEdits, setTextEdits] = useState(3);
  const [when, setWhen] = useState('Published yesterday at 17:20');
  const [frame, setFrame] = useState<Frame>('desktop');
  const [isStopping, setIsStopping] = useState(false);
  const [isDnsReady, setIsDnsReady] = useState(false);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  // ---- share ----
  const copyLink = () => {
    void navigator.clipboard?.writeText(\`https://\${mode === 'share' ? SHARE_URL : address(site)}\`).catch(() => {});
    setHasCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setHasCopied(false), 1800);
  };
  const pickReach = (next: Reach) => {
    setReach(next);
    setIsUnlocked(false);
    setViewer(next === 'anyone' ? 'stranger' : 'teammate');
    if (next === 'anyone' && linkRole === 'edit') setLinkRole('view');
  };
  const invite = () => {
    const address_ = email.trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(address_)) return setEmailError('Enter a full email address');
    if (members.some(member => member.email === address_)) return setEmailError('Already has access');
    const local = address_.split('@')[0].replace(/[._-]+/g, ' ');
    setMembers([
      ...members,
      {
        id: address_,
        name: local.replace(/\\b\\w/g, letter => letter.toUpperCase()),
        email: address_,
        tone: 'blue',
        role: inviteRole,
        seen: 'Invited just now',
        isInvited: true,
        isGuest: !address_.endsWith('@kestrellabs.com'),
      },
    ]);
    setEmail('');
    setEmailError(null);
  };
  const answer = (ask: Ask, isYes: boolean) => {
    setAsks(asks.filter(entry => entry.id !== ask.id));
    if (isYes) {
      setMembers([...members, {id: ask.id, name: ask.name, email: ask.email, tone: ask.tone, role: ask.role, isGuest: ask.isGuest, seen: 'Added just now'}]);
    }
  };
  const setRole = (id: string, role: string) =>
    setMembers(
      role === 'remove'
        ? members.filter(member => member.id !== id)
        : members.map(member => (member.id === id ? {...member, role: role as Role} : member)),
    );

  const dana = members.find(member => member.id === 'dana');
  const theirRole: Role | null =
    viewer === 'guest' && dana
      ? (dana.role as Role)
      : reach === 'anyone' || (reach === 'company' && viewer === 'teammate')
        ? linkRole
        : null;
  const needsPassword = hasPassword && password !== '' && !(viewer === 'guest' && dana) && !isUnlocked;

  // ---- publish ----
  function address(which: Site) {
    return \`\${DOMAINS[which.domain].host}/\${which.slug.replace(/^-|-$/g, '') || 'untitled'}\`;
  }
  const isReady = site.domain !== 'custom' || isDnsReady;
  const moves: Array<[string, string]> = [];
  if (live) {
    if (textEdits > 0) moves.push(['Text', \`\${textEdits} edits since the last time\`]);
    if (address(site) !== address(live)) moves.push(['Address', address(site)]);
    if (site.look !== live.look) moves.push(['Look', LOOKS[site.look].label]);
    if (site.hasOutline !== live.hasOutline) moves.push(['Outline', site.hasOutline ? 'Shown' : 'Hidden']);
    if (site.isListed !== live.isListed) moves.push(['Search', site.isListed ? 'Can be found' : 'Hidden']);
  }
  const publish = () => {
    setLive(site);
    setTextEdits(0);
    setWhen('Published just now');
  };
  const slugError = site.slug === '' ? 'The page needs a name' : null;

  // ---- parts ----
  const shareControls = (
    <>
      {asks.map(ask => (
        <section key={ask.id} aria-label={\`Request from \${ask.name}\`} {...stylex.props(s.ask)}>
          <Face name={ask.name} tone={ask.tone} />
          <div>
            <div>
              <span {...stylex.props(s.strong)}>{ask.name}</span> asks to {ask.role}
            </div>
            <div {...stylex.props(s.quiet)}>“{ask.why}”</div>
          </div>
          <div {...stylex.props(s.askActions)}>
            <Button label="Let in" variant="primary" size="sm" onClick={() => answer(ask, true)} />
            <Button label="Decline" variant="ghost" size="sm" onClick={() => answer(ask, false)} />
          </div>
        </section>
      ))}

      <section aria-labelledby="sp-reach">
        <h2 id="sp-reach" {...stylex.props(s.h2)}>
          Who can open the link
        </h2>
        <div role="radiogroup" aria-labelledby="sp-reach" {...stylex.props(s.group)}>
          {REACH_ORDER.map(id => {
            const isOn = reach === id;
            return (
              <div key={id} {...stylex.props(s.option, isOn && s.optionOn)}>
                <button type="button" role="radio" aria-checked={isOn} onClick={() => pickReach(id)} {...stylex.props(s.optionPick)}>
                  <span {...stylex.props(s.optionIcon, isOn && s.optionIconOn)}>
                    <Icon icon={REACHES[id].icon} size="sm" color="inherit" />
                  </span>
                  <span>
                    <span {...stylex.props(isOn && s.strong)}>{REACHES[id].title}</span>
                    <span {...stylex.props(s.quiet, s.clip)}>{REACHES[id].note}</span>
                  </span>
                </button>
                {isOn && id !== 'added' ? (
                  <Selector
                    label="People with the link"
                    isLabelHidden
                    variant="ghost"
                    options={id === 'anyone' ? ROLE_OPTIONS.slice(0, 2) : ROLE_OPTIONS}
                    value={linkRole}
                    onChange={value => setLinkRole(value as Role)}
                  />
                ) : (
                  <span aria-hidden {...stylex.props(s.radio, isOn && s.radioOn)} />
                )}
              </div>
            );
          })}
        </div>
        {reach !== 'added' && (
          <div {...stylex.props(s.settings)}>
            <Setting
              title="Ask for a password"
              control={
                <Switch
                  label="Ask for a password"
                  isLabelHidden
                  value={hasPassword}
                  onChange={next => {
                    setHasPassword(next);
                    setIsUnlocked(false);
                  }}
                />
              }>
              {hasPassword && (
                <TextInput
                  label="Password"
                  isLabelHidden
                  value={password}
                  onChange={value => {
                    setPassword(value);
                    setIsUnlocked(false);
                  }}
                  status={password === '' ? {type: 'error', message: 'Type a password, or turn this off'} : undefined}
                />
              )}
            </Setting>
            <Setting
              title="Link stops working"
              control={
                <span {...stylex.props(s.roleBox)}>
                  <Selector label="Link stops working" isLabelHidden variant="ghost" options={EXPIRIES} value={expiry} onChange={setExpiry} />
                </span>
              }
            />
            <Setting
              title="Viewers can copy and download"
              control={<Switch label="Viewers can copy and download" isLabelHidden value={canCopy} onChange={setCanCopy} />}
            />
          </div>
        )}
      </section>

      <section aria-labelledby="sp-people">
        <div {...stylex.props(s.h2Row)}>
          <h2 id="sp-people" {...stylex.props(s.h2)}>
            People
          </h2>
          <span {...stylex.props(s.quiet)}>
            {members.reduce((sum, member) => sum + (member.size ?? 1), 0)} with access,{' '}
            {members.filter(member => member.isGuest).length} from outside
          </span>
        </div>
        <div {...stylex.props(s.invite)}>
          <div {...stylex.props(s.inviteField)}>
            <TextInput
              label="Invite by email"
              isLabelHidden
              type="email"
              placeholder="Add someone by email"
              value={email}
              onChange={value => {
                setEmail(value);
                setEmailError(null);
              }}
              onEnter={invite}
              status={emailError ? {type: 'error', message: emailError} : undefined}
            />
          </div>
          <Selector label="Role" isLabelHidden options={ROLE_OPTIONS} value={inviteRole} onChange={value => setInviteRole(value as Role)} />
          <Button label="Invite" variant="secondary" isDisabled={!email.trim()} onClick={invite} />
        </div>
        {members.map(member => (
          <div key={member.id} {...stylex.props(s.person)}>
            <Face name={member.name} tone={member.tone} isTeam={member.size !== undefined} isHere={member.isHere} isInvited={member.isInvited} />
            <div style={{minWidth: 0}}>
              <div {...stylex.props(s.nameLine)}>
                <span {...stylex.props(s.clip, s.strong)}>{member.name}</span>
                {member.isGuest && <span {...stylex.props(s.tag, s.tagGuest)}>Guest</span>}
                {member.size !== undefined && <span {...stylex.props(s.tag)}>{member.size}</span>}
              </div>
              <span {...stylex.props(s.quiet, s.clip)}>
                <span {...stylex.props(s.hideOnPhone)}>{member.email}</span>
                <span {...stylex.props(s.onlyPhone)}>{member.seen}</span>
              </span>
            </div>
            <span {...stylex.props(s.quiet, s.hideOnPhone)}>{member.seen}</span>
            {member.role === 'owner' ? (
              <span {...stylex.props(s.owner)}>Owner</span>
            ) : (
              <span {...stylex.props(s.roleBox)}>
                <Selector
                  label={\`Role for \${member.name}\`}
                  isLabelHidden
                  variant="ghost"
                  options={[...ROLE_OPTIONS, {type: 'divider' as const}, {value: 'remove', label: 'Remove'}]}
                  value={member.role}
                  onChange={value => setRole(member.id, value)}
                />
              </span>
            )}
          </div>
        ))}
      </section>
    </>
  );

  const top = Math.max(...VISITS);
  const publishControls = (
    <>
      <section aria-label="Status">
        <div {...stylex.props(s.live)}>
          <div style={{minWidth: 0}}>
            <div {...stylex.props(s.liveLine)}>
              <span aria-hidden {...stylex.props(s.liveDot, !live && s.liveOff)} />
              <span {...stylex.props(s.clip)}>{live ? address(live) : 'Not on the web'}</span>
            </div>
            <div {...stylex.props(s.quiet)}>{live ? when : 'Only people you shared it with can read it'}</div>
          </div>
          {live && <Button label="Take offline" variant="secondary" size="sm" onClick={() => setIsStopping(true)} />}
        </div>
        {live && (
          <div {...stylex.props(s.visits)}>
            <div {...stylex.props(s.visitsHead)}>
              <span {...stylex.props(s.big)}>{VISITS.reduce((sum, n) => sum + n, 0).toLocaleString('en-US')}</span>
              <span {...stylex.props(s.quiet)}>visits in four weeks</span>
            </div>
            <div role="img" aria-label="Visits by day, rising from about 20 to about 100 on weekdays" {...stylex.props(s.bars)}>
              {VISITS.map((n, i) => (
                <span key={i} title={\`\${n} visits\`} {...stylex.props(s.bar, i > 20 && s.barNew)} style={{height: \`\${(n / top) * 100}%\`}} />
              ))}
            </div>
            <div {...stylex.props(s.axis)}>
              <span>4 June</span>
              <span>Today</span>
            </div>
          </div>
        )}
        {live && moves.length > 0 && (
          <ul aria-label="Not published yet" {...stylex.props(s.moves)}>
            {moves.map(([what, how]) => (
              <li key={what} {...stylex.props(s.move)}>
                <span {...stylex.props(s.strong)}>{what}</span>
                <span {...stylex.props(s.clip)}>{how}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="sp-address">
        <h2 id="sp-address" {...stylex.props(s.h2)}>
          Address
        </h2>
        <div role="radiogroup" aria-labelledby="sp-address" {...stylex.props(s.group)}>
          {DOMAIN_ORDER.map(id => {
            const isOn = site.domain === id;
            const isWaiting = id === 'custom' && !isDnsReady;
            return (
              <div key={id} {...stylex.props(s.option, isOn && s.optionOn)}>
                <button type="button" role="radio" aria-checked={isOn} onClick={() => setSite({...site, domain: id})} {...stylex.props(s.optionPick)}>
                  <span {...stylex.props(s.optionIcon, isOn && s.optionIconOn)}>
                    <Icon icon={isWaiting ? RefreshCwIcon : id === 'kestrel' ? GlobeIcon : LockIcon} size="sm" color="inherit" />
                  </span>
                  <span>
                    <span {...stylex.props(isOn && s.strong)}>{DOMAINS[id].host}</span>
                    <span {...stylex.props(s.quiet, s.clip)}>
                      {id === 'custom' && isDnsReady ? 'Your domain, secured' : DOMAINS[id].note}
                    </span>
                  </span>
                </button>
                <span aria-hidden {...stylex.props(s.radio, isOn && s.radioOn)} />
              </div>
            );
          })}
        </div>
        {site.domain === 'custom' && !isDnsReady && (
          <div {...stylex.props(s.dns)}>
            <div {...stylex.props(s.dnsText)}>Add this record where you bought the domain, then check again.</div>
            <span {...stylex.props(s.mono)}>CNAME</span>
            <span {...stylex.props(s.mono, s.hideOnPhone)}>@</span>
            <span {...stylex.props(s.mono)}>pages.kestrel.app</span>
            <Button label="Check again" size="sm" variant="secondary" onClick={() => setIsDnsReady(true)} />
          </div>
        )}
        <div {...stylex.props(s.slugRow)}>
          <TextInput
            label="Page name"
            value={site.slug}
            onChange={value => setSite({...site, slug: value.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)})}
            status={slugError ? {type: 'error', message: slugError} : undefined}
          />
        </div>
      </section>

      <section aria-labelledby="sp-look">
        <h2 id="sp-look" {...stylex.props(s.h2)}>
          Look
        </h2>
        <div role="radiogroup" aria-labelledby="sp-look" {...stylex.props(s.looks)}>
          {(Object.keys(LOOKS) as ThemeId[]).map(id => {
            const look = LOOKS[id];
            const isOn = site.look === id;
            return (
              <button key={id} type="button" role="radio" aria-checked={isOn} onClick={() => setSite({...site, look: id})} {...stylex.props(s.look)}>
                <svg viewBox="0 0 160 100" aria-hidden {...stylex.props(s.lookArt, isOn && s.lookArtOn)}>
                  <rect width="160" height="100" fill={look.page} />
                  <g transform="translate(66 -46) scale(.4)">
                    {HILL.map((d, i) => (
                      <path key={i} d={d} fill="none" stroke={look.line} strokeWidth="3" />
                    ))}
                  </g>
                  <path d="M14 40h74M14 54h50" stroke={look.ink} strokeWidth="7" strokeLinecap="round" />
                  <path d="M14 74h62M14 84h48" stroke={look.soft} strokeWidth="3" strokeLinecap="round" />
                  <circle cx="17" cy="18" r="5" fill={look.accent} />
                </svg>
                <span {...stylex.props(isOn && s.strong)}>{look.label}</span>
              </button>
            );
          })}
        </div>
        <div {...stylex.props(s.settings)}>
          <Setting
            title="Outline beside the text"
            control={<Switch label="Outline beside the text" isLabelHidden value={site.hasOutline} onChange={hasOutline => setSite({...site, hasOutline})} />}
          />
          <Setting
            title="Let search engines find it"
            control={<Switch label="Let search engines find it" isLabelHidden value={site.isListed} onChange={isListed => setSite({...site, isListed})} />}
          />
        </div>
      </section>
    </>
  );

  let shared: ReactNode;
  if (!theirRole) {
    shared = (
      <div {...stylex.props(s.gate)}>
        <Door isLocked />
        <h3 {...stylex.props(s.gateTitle)}>You need access</h3>
        <p {...stylex.props(s.gateText)}>
          {viewer === 'guest' ? 'Dana was removed, so the link no longer opens.' : 'They see this page and can ask Priya Raman to let them in.'}
        </p>
      </div>
    );
  } else if (needsPassword) {
    shared = <PasswordGate key={password} password={password} onOpen={() => setIsUnlocked(true)} />;
  } else {
    shared = <SharedDoc role={theirRole} canCopy={canCopy} />;
  }

  const look = LOOKS[site.look];
  const stage = (
    <section aria-label="Preview" {...stylex.props(s.stage)}>
      <svg viewBox="0 0 720 840" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.relief)}>
        {RELIEF.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="1.2" />
        ))}
      </svg>
      <div {...stylex.props(s.stageHead)}>
        {mode === 'share' ? (
          <>
            <SegmentedControl
              label="Open the link as"
              value={viewer}
              onChange={value => {
                setViewer(value as Viewer);
                setIsUnlocked(false);
              }}>
              {(Object.keys(VIEWERS) as Viewer[]).map(id => (
                <SegmentedControlItem key={id} value={id} label={VIEWERS[id].tab} />
              ))}
            </SegmentedControl>
            <span {...stylex.props(s.quiet)}>
              {VIEWERS[viewer].title}
              {expiry !== 'never' && theirRole && viewer !== 'guest' ? \`, until \${expiry}\` : ''}
            </span>
          </>
        ) : (
          <SegmentedControl label="Preview as" value={!isSplit && frame === 'phone' ? 'desktop' : frame} onChange={value => setFrame(value as Frame)}>
            <SegmentedControlItem value="desktop" label={isSplit ? 'Desktop' : 'Page'} />
            {isSplit && <SegmentedControlItem value="phone" label="Phone" />}
            <SegmentedControlItem value="card" label="Shared in chat" />
          </SegmentedControl>
        )}
      </div>
      {mode === 'share' && <BrowserWindow address={SHARE_URL}>{shared}</BrowserWindow>}
      {mode === 'publish' && frame !== 'card' && (
        <BrowserWindow address={address(site)} isSecure={isReady} isPhone={frame === 'phone'}>
          <PublicPage site={site} isPhone={frame === 'phone' || !isSplit} />
        </BrowserWindow>
      )}
      {mode === 'publish' && frame === 'card' && (
        <div {...stylex.props(s.cardStage)}>
          <div {...stylex.props(s.bubbleRow)}>
            <Face name="Marcus Webb" tone="teal" />
            <div {...stylex.props(s.bubble)}>
              <span {...stylex.props(s.strong)}>Marcus Webb</span>
              <div>The crew dates are up, have a look.</div>
              <div {...stylex.props(s.ogCard)}>
                <div {...stylex.props(s.ogArt)} style={{backgroundColor: look.page, color: look.ink}}>
                  <Contours ink={look.line} accent={look.accent} xstyle={s.siteArt} />
                  <p {...stylex.props(s.ogTitle)}>{DOC_TITLE}</p>
                </div>
                <div {...stylex.props(s.ogFoot)}>
                  <div {...stylex.props(s.strong)}>Atlas Q3 launch plan</div>
                  <div {...stylex.props(s.quiet, s.clip)}>{address(site)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );

  const showStage = isSplit || isPreview;
  const showControls = isSplit || !isPreview;

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isSplit ? 20 : 16}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <DocMark />
                <div style={{minWidth: 0}}>
                  <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '22px'}}>
                    Atlas Q3 launch plan
                  </Heading>
                  <div {...stylex.props(s.titleSub)}>
                    {mode === 'share' ? REACHES[reach].title : live ? 'On the web' : 'Not on the web'}
                  </div>
                </div>
              </div>
              <div {...stylex.props(s.tabs)}>
                <TabList
                  aria-label="Share or publish"
                  value={!isSplit && isPreview ? 'preview' : mode}
                  onChange={value => {
                    setIsPreview(value === 'preview');
                    if (value !== 'preview') setMode(value as Mode);
                  }}>
                  <Tab value="share" label="Share" />
                  <Tab value="publish" label="Publish" />
                  {!isSplit && <Tab value="preview" label="Preview" />}
                </TabList>
              </div>
              <div {...stylex.props(s.action)}>
                {mode === 'share' ? (
                  <Button
                    label={hasCopied ? 'Copied' : 'Copy link'}
                    variant="primary"
                    icon={<Icon icon={hasCopied ? CheckIcon : LinkIcon} size="sm" color="inherit" />}
                    onClick={copyLink}
                  />
                ) : (
                  <div style={{display: 'flex', gap: 8}}>
                    {live && (
                      <IconButton
                        label={hasCopied ? 'Copied' : 'Copy address'}
                        tooltip={hasCopied ? 'Copied' : 'Copy address'}
                        variant="ghost"
                        icon={<Icon icon={hasCopied ? CheckIcon : CopyIcon} size="sm" />}
                        onClick={copyLink}
                      />
                    )}
                    <Button
                      label={!live ? 'Publish' : moves.length > 0 ? 'Update page' : 'Up to date'}
                      variant="primary"
                      isDisabled={(live !== null && moves.length === 0) || !isReady || slugError !== null}
                      onClick={publish}
                    />
                  </div>
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.split)}>
              {showControls && (
                <div key={mode} {...stylex.props(s.controls)}>
                  <div {...stylex.props(s.measure)}>{mode === 'share' ? shareControls : publishControls}</div>
                </div>
              )}
              {showStage && stage}
            </div>
          </LayoutContent>
        }
      />
      <AlertDialog
        isOpen={isStopping}
        onOpenChange={setIsStopping}
        title="Take this page offline?"
        description={\`\${live ? address(live) : ''} will stop working at once. The document and the people on it stay as they are.\`}
        actionLabel="Take offline"
        actionVariant="destructive"
        onAction={() => {
          setLive(null);
          setIsStopping(false);
        }}
      />
    </div>
  );
}
`;export{e as default};