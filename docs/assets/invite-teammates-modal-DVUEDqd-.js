var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Invite teammates dialog, open over the members page it belongs to.
 *
 * Frame: a 940px Dialog with two columns. The left one is the invite: address
 * field, role table, projects, send. The right one (296px) is what already
 * exists: seats, the shared link, and people who have not joined yet.
 *
 * The role table is the role picker. Its column headers are the radio buttons,
 * so you choose a role while reading what it can do.
 *
 * Interaction contract:
 *   address field   comma, space, Enter, or paste splits addresses into chips;
 *                   Backspace in an empty field edits the last one
 *   chips           a likely typo offers its fix, members are skipped, and
 *                   people outside the company always join as guests
 *   send            moves chips to the waiting list, onto the seat map, and
 *                   onto the members page behind the dialog
 *   link            on or off, copy, and reset (which changes the address)
 *
 * Responsive contract:
 *   >=860px  two columns, dialog capped at the viewport with its own scroll
 *   <860px   the dialog fills the screen, columns stack, send stays in reach
 *   <560px   members page drops the email and activity columns
 *
 * Fixture policy: fixed roster and addresses on reserved .example domains.
 */

import {useEffect, useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, CopyIcon, MessageSquarePlusIcon, RefreshCwIcon, SendIcon, UserPlusIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const COMPANY = 'kestrel.example';
const SEATS = 24;

type RoleId = 'admin' | 'member' | 'guest';

const ROLES: {id: RoleId; name: string}[] = [
  {id: 'admin', name: 'Admin'},
  {id: 'member', name: 'Member'},
  {id: 'guest', name: 'Guest'},
];

type Access = boolean | string;

const ABILITIES: {name: string; access: Record<RoleId, Access>}[] = [
  {name: 'View maps and comment', access: {admin: true, member: true, guest: 'Shared'}},
  {name: 'Edit maps', access: {admin: true, member: true, guest: 'Shared'}},
  {name: 'Start projects', access: {admin: true, member: true, guest: false}},
  {name: 'Invite people', access: {admin: true, member: true, guest: false}},
  {name: 'Change roles and billing', access: {admin: true, member: false, guest: false}},
  {name: 'Takes a paid seat', access: {admin: true, member: true, guest: 'Free'}},
];

interface Member {
  name: string;
  email: string;
  role: RoleId;
  seen: string;
  tone: number;
}

const MEMBERS: Member[] = [
  {name: 'Priya Raman', email: 'priya.raman', role: 'admin', seen: 'Active now', tone: 1},
  {name: 'Marcus Webb', email: 'marcus.webb', role: 'admin', seen: 'Active now', tone: 2},
  {name: 'Sofia Ortiz', email: 'sofia.ortiz', role: 'member', seen: '12 min ago', tone: 0},
  {name: 'Jonah Fields', email: 'jonah.fields', role: 'member', seen: '1 h ago', tone: 3},
  {name: 'Nadia Haas', email: 'nadia.haas', role: 'member', seen: '2 h ago', tone: 4},
  {name: 'Elena Voss', email: 'elena.voss', role: 'member', seen: 'Yesterday', tone: 5},
  {name: 'Dana Whitfield', email: 'dana.whitfield', role: 'member', seen: 'Yesterday', tone: 1},
  {name: 'Ravi Menon', email: 'ravi.menon', role: 'member', seen: 'Yesterday', tone: 2},
  {name: 'Grace Park', email: 'grace.park', role: 'member', seen: 'Monday', tone: 0},
  {name: 'Noor Rahimi', email: 'noor.rahimi', role: 'member', seen: 'Monday', tone: 3},
  {name: 'Oskar Lind', email: 'oskar.lind', role: 'member', seen: 'Monday', tone: 4},
  {name: 'Mina Sato', email: 'mina.sato', role: 'member', seen: '2 July', tone: 5},
  {name: 'Theo Brandt', email: 'theo.brandt', role: 'member', seen: '30 June', tone: 1},
  {name: 'Ingrid Solheim', email: 'ingrid.solheim', role: 'member', seen: '29 June', tone: 2},
];

const TONES: [string, string][] = [
  ['light-dark(#E4DAFB, #4B3B7C)', 'light-dark(#46218C, #E2D7FF)'],
  ['light-dark(#FAD7E5, #6A2C48)', 'light-dark(#7A1745, #FFD0E2)'],
  ['light-dark(#CDECE7, #1D4F4B)', 'light-dark(#0B4A45, #B5EFE6)'],
  ['light-dark(#FBE3B5, #5C4313)', 'light-dark(#6B4400, #FFE0A3)'],
  ['light-dark(#D3E5FB, #234A78)', 'light-dark(#0D3E78, #CDE3FF)'],
  ['light-dark(#DCEBC8, #3C5320)', 'light-dark(#35520E, #D9F0B5)'],
];

interface Pending {
  email: string;
  role: RoleId;
  sent: string;
  isNew?: boolean;
}

const PENDING: Pending[] = [
  {email: \`ken.tanaka@\${COMPANY}\`, role: 'member', sent: 'Monday'},
  {email: 'pilot@northfjord.example', role: 'guest', sent: '2 July'},
];

const PROJECTS = ['Atlas pilot', 'Hazard icons', 'Field notes', 'Tile server'];
const START_CHIPS = [
  \`ava.lindqvist@\${COMPANY}\`,
  \`tom.okonkwo@\${COMPANY}\`,
  'lena.fischer@brightloop.example',
  'sam.reyes@kestrle.example',
];
const LINK_CODES = ['q7mt-4xkd', 'h2vn-9rwp', 'z5cb-1jfs'];

// ============= ADDRESS RULES =============

type ChipKind = 'ok' | 'guest' | 'member' | 'typo' | 'invalid';

/** Edits needed to turn one word into another, for spotting typed-wrong domains. */
function distance(a: string, b: string) {
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

function kindOf(email: string): ChipKind {
  if (!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(email)) return 'invalid';
  const [local, domain] = email.toLowerCase().split('@');
  if (domain === COMPANY) return MEMBERS.some(member => member.email === local) ? 'member' : 'ok';
  return distance(domain, COMPANY) <= 2 ? 'typo' : 'guest';
}

function plural(count: number, one: string, many: string) {
  return \`\${count} \${count === 1 ? one : many}\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const STACKED = '@media (max-width: 859px)';
const PHONE = '@media (max-width: 559px)';

const pop = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(0.9)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  root: {
    minHeight: '100dvh',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},

  // Members page --------------------------------------------------------------
  page: {maxWidth: 1040, marginInline: 'auto', padding: {default: '40px 32px', [PHONE]: '24px 16px'}},
  pageHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingBottom: 24},
  memberRow: {
    display: 'grid',
    gridTemplateColumns: {default: '32px minmax(0, 1.2fr) minmax(0, 1.4fr) 96px 96px', [PHONE]: '32px minmax(0, 1fr) 72px'},
    alignItems: 'center',
    gap: 12,
    height: 52,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  wideCell: {display: {default: 'block', [PHONE]: 'none'}},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  // Dialog frame --------------------------------------------------------------
  frame: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 296px', [STACKED]: 'minmax(0, 1fr)'},
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  main: {display: 'flex', flexDirection: 'column', minWidth: 0},
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: {default: '24px 28px 16px', [PHONE]: '16px 8px 12px 16px'},
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    flexGrow: 1,
    padding: {default: '0 28px 20px', [PHONE]: '0 16px 20px'},
  },

  // Address field -------------------------------------------------------------
  field: {
    display: 'flex',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: 6,
    minHeight: 92,
    padding: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 'var(--radius-element)',
    cursor: 'text',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    height: 32,
    paddingInlineStart: 10,
    paddingInlineEnd: 2,
    borderRadius: 999,
    color: 'var(--brand-text)',
    backgroundColor: 'var(--brand-wash)',
    animationName: {default: pop, [CALM]: 'none'},
    animationDuration: '140ms',
  },
  chipGuest: {color: 'var(--guest-text)', backgroundColor: 'var(--guest-wash)'},
  chipMember: {color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-overlay-pressed)'},
  chipBad: {color: 'var(--color-text-error)', backgroundColor: 'var(--color-error-muted)'},
  chipText: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    borderRadius: 4,
  },
  chipClose: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  input: {
    flexGrow: 1,
    minWidth: 180,
    height: 32,
    paddingInline: 6,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: {default: 14, [STACKED]: 16},
    color: 'inherit',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  notes: {display: 'flex', flexDirection: 'column', gap: 4, margin: '8px 0 0', padding: 0, listStyle: 'none', fontSize: 13},
  note: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 22},
  noteDot: {width: 8, height: 8, borderRadius: 999, flexShrink: 0},
  link: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 600,
    color: 'var(--brand-text)',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // Role table ----------------------------------------------------------------
  roles: {position: 'relative', fontVariantNumeric: 'tabular-nums'},
  roleShade: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineEnd: 0,
    width: {default: 92, [PHONE]: 72},
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--brand-wash)',
    outline: '1.5px solid var(--color-accent)',
    transitionProperty: 'transform',
    transitionDuration: {default: '220ms', [CALM]: '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
    pointerEvents: 'none',
  },
  shadeAdmin: {transform: 'translateX(-200%)'},
  shadeMember: {transform: 'translateX(-100%)'},
  shadeGuest: {transform: 'none'},
  roleRow: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) repeat(3, 92px)', [PHONE]: 'minmax(0, 1fr) repeat(3, 72px)'},
    alignItems: 'center',
    minHeight: 32,
  },
  roleLine: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  roleHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
  },
  roleHeadOn: {color: 'var(--brand-text)', backgroundColor: 'transparent'},
  cell: {
    display: 'grid',
    placeItems: 'center',
    alignSelf: 'stretch',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
  },
  cellOn: {color: 'var(--brand-text)', fontWeight: 500},

  projects: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10},
  project: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingInline: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 999,
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  projectOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--brand-wash)', color: 'var(--brand-text)'},
  foot: {
    position: 'sticky',
    bottom: 0,
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: {default: '14px 28px', [PHONE]: '12px 16px'},
    backgroundColor: 'var(--color-background-surface)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },

  // Side ----------------------------------------------------------------------
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
    minWidth: 0,
    padding: {default: '28px 24px', [PHONE]: '24px 16px 32px'},
    backgroundColor: 'var(--side)',
  },
  sideHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24, marginBottom: 10},
  seatMap: {display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 5, marginBottom: 10},
  seat: {
    aspectRatio: '1',
    borderRadius: 5,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    transitionProperty: 'background-color',
    transitionDuration: {default: '200ms', [CALM]: '0ms'},
  },
  seatTaken: {backgroundColor: 'var(--seat)', boxShadow: 'none'},
  seatWaiting: {backgroundColor: 'var(--brand-wash)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  seatNew: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},
  linkBox: {
    display: 'flex',
    alignItems: 'center',
    height: 40,
    paddingInlineStart: 12,
    paddingInlineEnd: 4,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    fontSize: 13,
  },
  linkText: {flexGrow: 1},
  linkOff: {color: 'var(--color-text-disabled)', textDecorationLine: 'line-through'},
  linkMeta: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28, marginTop: 4},
  waiting: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12},
  waitingRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 8},
  waitingActions: {display: 'flex', alignItems: 'center', gap: 2, marginInlineEnd: -6},
});

const rootVars = {
  '--color-accent': 'light-dark(#1D5BD0, #86B4FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #07204D)',
  '--brand-text': 'light-dark(#174AAB, #B2CFFF)',
  '--brand-wash': 'light-dark(rgba(29,91,208,0.09), rgba(134,180,255,0.15))',
  '--guest-text': 'light-dark(#7A4A00, #FFD08A)',
  '--guest': 'light-dark(#D9890F, #FFBE5C)',
  '--guest-wash': 'light-dark(rgba(217,137,15,0.16), rgba(255,190,92,0.18))',
  '--side': 'light-dark(#F5F7FB, #19191C)',
  '--seat': 'light-dark(#8FA3C4, #5C6B86)',
} as CSSProperties;

// ============= PIECES =============

function Face({name, tone}: {name: string; tone: number}) {
  const [fill, ink] = TONES[tone];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={name} size={32} style={tint} tooltip={false} />;
}

function AccessMark({access}: {access: Access}) {
  if (typeof access === 'string') return access;
  return access ? (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label="Yes">
      <path d="M3 8.5 6.4 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label="No">
      <path d="M5 8h6" stroke="var(--color-text-disabled)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function RoleTable({role, onRole}: {role: RoleId; onRole: (role: RoleId) => void}) {
  const heads = useRef<Partial<Record<RoleId, HTMLButtonElement | null>>>({});
  const onKey = (event: KeyboardEvent) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const index = ROLES.findIndex(item => item.id === role);
    const next = ROLES[(index + delta + ROLES.length) % ROLES.length].id;
    onRole(next);
    heads.current[next]?.focus();
  };
  return (
    <div {...stylex.props(styles.roles)}>
      <div
        aria-hidden
        {...stylex.props(
          styles.roleShade,
          role === 'admin' && styles.shadeAdmin,
          role === 'member' && styles.shadeMember,
          role === 'guest' && styles.shadeGuest,
        )}
      />
      <div role="radiogroup" aria-label="Role" {...stylex.props(styles.roleRow)} onKeyDown={onKey}>
        <span {...stylex.props(styles.strong)}>Role</span>
        {ROLES.map(item => (
          <button
            key={item.id}
            ref={el => {
              heads.current[item.id] = el;
            }}
            type="button"
            role="radio"
            aria-checked={item.id === role}
            tabIndex={item.id === role ? 0 : -1}
            {...stylex.props(styles.roleHead, item.id === role && styles.roleHeadOn)}
            onClick={() => onRole(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>
      {ABILITIES.map(ability => (
        <div key={ability.name} {...stylex.props(styles.roleRow, styles.roleLine)}>
          <span>{ability.name}</span>
          {ROLES.map(item => (
            <span key={item.id} {...stylex.props(styles.cell, item.id === role && styles.cellOn)} onClick={() => onRole(item.id)}>
              <AccessMark access={ability.access[item.id]} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// ============= PAGE =============

function MembersPage() {
  const toast = useToast();
  const isStacked = useMediaQuery('(max-width: 859px)');
  const [isOpen, setIsOpen] = useState(true);
  const [chips, setChips] = useState(START_CHIPS);
  const [draft, setDraft] = useState('');
  const [role, setRole] = useState<RoleId>('member');
  const [projects, setProjects] = useState(['Atlas pilot']);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(PENDING);
  const [isLinkOn, setIsLinkOn] = useState(true);
  const [linkIndex, setLinkIndex] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // The dialog focuses its first button on open. Typing should land in the field,
  // except on phones, where that would raise the keyboard over the form.
  useEffect(() => {
    if (!isOpen || isStacked) return;
    const frame = requestAnimationFrame(() => input.current?.focus({preventScroll: true}));
    return () => cancelAnimationFrame(frame);
  }, [isOpen, isStacked]);

  const kinds = chips.map(email => ({email, kind: kindOf(email)}));
  const typos = kinds.filter(chip => chip.kind === 'typo');
  const invalid = kinds.filter(chip => chip.kind === 'invalid');
  const already = kinds.filter(chip => chip.kind === 'member');
  const outside = kinds.filter(chip => chip.kind === 'guest');
  const inside = kinds.filter(chip => chip.kind === 'ok');
  const sendable = inside.length + outside.length;

  const waitingSeats = pending.filter(item => item.role !== 'guest').length;
  const newSeats = role === 'guest' ? 0 : inside.length;
  const free = SEATS - MEMBERS.length - waitingSeats - newSeats;
  const isBlocked = typos.length + invalid.length > 0;
  const needsProject = projects.length === 0 && (role === 'guest' || outside.length > 0);
  const canSend = sendable > 0 && !isBlocked && free >= 0 && !needsProject;

  const add = (text: string) => {
    const parts = text.split(/[\\s,;]+/).map(part => part.trim().replace(/^<|>$/g, '')).filter(Boolean);
    if (parts.length > 0) {
      setChips(all => [...all, ...parts.filter((part, i) => !all.includes(part) && parts.indexOf(part) === i)]);
    }
    setDraft('');
  };

  const edit = (email: string) => {
    setChips(all => all.filter(item => item !== email));
    setDraft(email);
    input.current?.focus();
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',' || event.key === ' ' || event.key === ';') {
      event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && draft === '' && chips.length > 0) {
      event.preventDefault();
      edit(chips[chips.length - 1]);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text');
    if (!/[\\s,;]/.test(text.trim())) return;
    event.preventDefault();
    add(\`\${draft}\${text}\`);
  };

  const fixTypo = (email: string) => {
    setChips(all => all.map(item => (item === email ? \`\${email.split('@')[0]}@\${COMPANY}\` : item)));
    input.current?.focus();
  };

  const send = () => {
    const sent: Pending[] = [
      ...inside.map(chip => ({email: chip.email, role, sent: 'just now', isNew: true})),
      ...outside.map(chip => ({email: chip.email, role: 'guest' as RoleId, sent: 'just now', isNew: true})),
    ];
    setPending(all => [...sent, ...all.map(item => ({...item, isNew: false}))]);
    setChips([]);
    setMessage(null);
    toast({body: \`\${plural(sent.length, 'invite', 'invites')} sent\`});
    input.current?.focus();
  };

  const copy = () => {
    void navigator.clipboard?.writeText(\`https://kestrel.example/join/\${LINK_CODES[linkIndex]}\`).catch(() => undefined);
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 1600);
  };

  return (
    <div {...stylex.props(styles.root)} style={rootVars}>
      <main {...stylex.props(styles.page)}>
        <div {...stylex.props(styles.pageHead)}>
          <Heading level={1}>Members</Heading>
          <Button label="Invite" variant="primary" icon={<Icon icon={UserPlusIcon} size="sm" />} onClick={() => setIsOpen(true)} />
        </div>
        {pending.map(item => (
          <div key={item.email} {...stylex.props(styles.memberRow)}>
            <Avatar name={item.email} size={32} tooltip={false} />
            <span {...stylex.props(styles.clip)}>{item.email}</span>
            <span {...stylex.props(styles.quiet, styles.wideCell)}>Has not joined yet</span>
            <span>{ROLES.find(entry => entry.id === item.role)?.name}</span>
            <span {...stylex.props(styles.quiet, styles.wideCell)}>{item.sent === 'just now' ? 'Just now' : item.sent}</span>
          </div>
        ))}
        {MEMBERS.map(member => (
          <div key={member.email} {...stylex.props(styles.memberRow)}>
            <Face name={member.name} tone={member.tone} />
            <span {...stylex.props(styles.strong, styles.clip)}>{member.name}</span>
            <span {...stylex.props(styles.quiet, styles.wideCell, styles.clip)}>{member.email}@{COMPANY}</span>
            <span>{ROLES.find(entry => entry.id === member.role)?.name}</span>
            <span {...stylex.props(styles.quiet, styles.wideCell)}>{member.seen}</span>
          </div>
        ))}
      </main>

      <Dialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        variant={isStacked ? 'fullscreen' : 'standard'}
        width={940}
        maxHeight="calc(100dvh - 48px)"
        padding={0}
        purpose="form"
        aria-label="Invite people to Kestrel"
      >
        <div {...stylex.props(styles.frame)}>
          <div {...stylex.props(styles.main)}>
            <header {...stylex.props(styles.head)}>
              <Heading level={2}>Invite people to Kestrel</Heading>
              {isStacked && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsOpen(false)} />}
            </header>

            <div {...stylex.props(styles.form)}>
              <div>
                <div {...stylex.props(styles.field)} onClick={() => input.current?.focus()}>
                  {kinds.map(({email, kind}) => {
                    const isBad = kind === 'typo' || kind === 'invalid';
                    return (
                      <span
                        key={email}
                        {...stylex.props(
                          styles.chip,
                          kind === 'guest' && styles.chipGuest,
                          kind === 'member' && styles.chipMember,
                          isBad && styles.chipBad,
                        )}
                      >
                        <button
                          type="button"
                          title="Edit"
                          {...stylex.props(styles.chipText)}
                          onClick={event => {
                            event.stopPropagation();
                            edit(email);
                          }}
                        >
                          {email}
                        </button>
                        <button
                          type="button"
                          aria-label={\`Remove \${email}\`}
                          {...stylex.props(styles.chipClose)}
                          onClick={event => {
                            event.stopPropagation();
                            setChips(all => all.filter(item => item !== email));
                          }}
                        >
                          <Icon icon={XIcon} size="xsm" color="inherit" />
                        </button>
                      </span>
                    );
                  })}
                  <input
                    ref={input}
                    type="text"
                    inputMode="email"
                    autoComplete="off"
                    value={draft}
                    aria-label="Email addresses"
                    placeholder={chips.length === 0 ? 'Type or paste email addresses' : 'Add another'}
                    {...stylex.props(styles.input)}
                    onChange={event => setDraft(event.target.value)}
                    onKeyDown={onKey}
                    onPaste={onPaste}
                    onBlur={() => add(draft)}
                  />
                </div>
                <ul aria-live="polite" {...stylex.props(styles.notes)}>
                  {typos.map(({email}) => (
                    <li key={email} {...stylex.props(styles.note)}>
                      <span {...stylex.props(styles.noteDot)} style={{backgroundColor: 'var(--color-error)'}} />
                      <span>
                        {email.split('@')[1]} looks misspelled.{' '}
                        <button type="button" {...stylex.props(styles.link)} onClick={() => fixTypo(email)}>Use {COMPANY}</button>
                      </span>
                    </li>
                  ))}
                  {invalid.map(({email}) => (
                    <li key={email} {...stylex.props(styles.note)}>
                      <span {...stylex.props(styles.noteDot)} style={{backgroundColor: 'var(--color-error)'}} />
                      “{email}” is not an email address.
                    </li>
                  ))}
                  {outside.length > 0 && role !== 'guest' && (
                    <li {...stylex.props(styles.note)}>
                      <span {...stylex.props(styles.noteDot)} style={{backgroundColor: 'var(--guest)'}} />
                      {outside.length === 1 ? \`\${outside[0].email.split('@')[0]} is\` : \`\${outside.length} people are\`} outside {COMPANY} and will join as {outside.length === 1 ? 'a guest' : 'guests'}.
                    </li>
                  )}
                  {already.length > 0 && (
                    <li {...stylex.props(styles.note)}>
                      <span {...stylex.props(styles.noteDot)} style={{backgroundColor: 'var(--color-text-disabled)'}} />
                      {already.length === 1 ? \`\${already[0].email.split('@')[0]} is already a member and will be skipped.\` : \`\${already.length} people are already members and will be skipped.\`}
                    </li>
                  )}
                </ul>
              </div>

              <RoleTable role={role} onRole={setRole} />

              <div role="group" aria-label="Projects">
                <span {...stylex.props(styles.strong)}>Add them to</span>
                <div {...stylex.props(styles.projects)}>
                  {PROJECTS.map(name => {
                    const isIn = projects.includes(name);
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={isIn}
                        {...stylex.props(styles.project, isIn && styles.projectOn)}
                        onClick={() => setProjects(all => (isIn ? all.filter(item => item !== name) : [...all, name]))}
                      >
                        {isIn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {message !== null && (
                <TextArea label="Personal message" value={message} onChange={setMessage} rows={2} maxLength={280} placeholder="Say why you are inviting them" hasAutoFocus />
              )}
            </div>

            <footer {...stylex.props(styles.foot)}>
              {message === null ? (
                <Button label="Add a message" variant="ghost" style={{marginInlineStart: -12}} icon={<Icon icon={MessageSquarePlusIcon} size="sm" />} onClick={() => setMessage('')} />
              ) : (
                <Button label="Remove message" variant="ghost" style={{marginInlineStart: -12}} onClick={() => setMessage(null)} />
              )}
              <Button
                label={
                  isBlocked
                    ? \`Fix \${plural(typos.length + invalid.length, 'address', 'addresses')}\`
                    : free < 0
                      ? \`\${-free} over your seats\`
                      : needsProject
                        ? 'Guests need a project'
                        : sendable === 0
                          ? 'Send invites'
                          : \`Send \${plural(sendable, 'invite', 'invites')}\`
                }
                variant="primary"
                size="lg"
                isDisabled={!canSend}
                onClick={send}
              />
            </footer>
          </div>

          <aside aria-label="Seats, link, and waiting invites" {...stylex.props(styles.side)}>
            <section>
              <div {...stylex.props(styles.sideHead)}>
                <span {...stylex.props(styles.strong)}>Seats</span>
                {!isStacked && (
                  <span style={{marginBlock: -6, marginInlineEnd: -8}}>
                    <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsOpen(false)} />
                  </span>
                )}
              </div>
              <div role="img" aria-label={\`\${MEMBERS.length} taken, \${waitingSeats} waiting, \${newSeats} in this invite, \${Math.max(0, free)} free\`} {...stylex.props(styles.seatMap)}>
                {Array.from({length: SEATS}, (_, i) => {
                  const isTaken = i < MEMBERS.length;
                  const isWaiting = !isTaken && i < MEMBERS.length + waitingSeats;
                  const isNew = !isTaken && !isWaiting && i < MEMBERS.length + waitingSeats + newSeats;
                  return <span key={i} {...stylex.props(styles.seat, isTaken && styles.seatTaken, isWaiting && styles.seatWaiting, isNew && styles.seatNew)} />;
                })}
              </div>
              <span {...stylex.props(styles.quiet)}>
                {free >= 0 ? \`\${free} of \${SEATS} free after this invite\` : \`This invite needs \${-free} more\`}
              </span>
            </section>

            <section>
              <div {...stylex.props(styles.sideHead)}>
                <span {...stylex.props(styles.strong)}>Invite link</span>
                <Switch label="Invite link" isLabelHidden size="sm" value={isLinkOn} onChange={setIsLinkOn} />
              </div>
              <div {...stylex.props(styles.linkBox)}>
                <span {...stylex.props(styles.linkText, styles.clip, !isLinkOn && styles.linkOff)}>kestrel.example/join/{LINK_CODES[linkIndex]}</span>
                <IconButton
                  label={isCopied ? 'Copied' : 'Copy link'}
                  size="sm"
                  variant="ghost"
                  isDisabled={!isLinkOn}
                  icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
                  onClick={copy}
                />
              </div>
              <div {...stylex.props(styles.linkMeta)}>
                <span {...stylex.props(styles.quiet)}>{isLinkOn ? 'Joins as member, 7 days left' : 'Nobody can join with it'}</span>
                {isLinkOn && (
                  <IconButton
                    label="Reset link"
                    tooltip="Reset link. The old one stops working."
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={RefreshCwIcon} size="sm" />}
                    onClick={() => {
                      setLinkIndex(index => (index + 1) % LINK_CODES.length);
                      toast({body: 'New link created. The old one no longer works.'});
                    }}
                  />
                )}
              </div>
            </section>

            <section>
              <div {...stylex.props(styles.sideHead)}>
                <span {...stylex.props(styles.strong)}>Waiting to join</span>
                <span {...stylex.props(styles.quiet)}>{pending.length}</span>
              </div>
              {pending.length === 0 ? (
                <span {...stylex.props(styles.quiet)}>Everyone you invited has joined.</span>
              ) : (
                <ul {...stylex.props(styles.waiting)}>
                  {pending.map(item => (
                    <li key={item.email} {...stylex.props(styles.waitingRow)}>
                      <div style={{minWidth: 0}}>
                        <div title={item.email} {...stylex.props(styles.clip)}>{item.email}</div>
                        <div {...stylex.props(styles.quiet)}>
                          {ROLES.find(entry => entry.id === item.role)?.name}, sent {item.sent}
                        </div>
                      </div>
                      <span {...stylex.props(styles.waitingActions)}>
                        {item.sent !== 'just now' && (
                          <IconButton
                            label={\`Resend invite to \${item.email}\`}
                            tooltip="Resend"
                            size="sm"
                            variant="ghost"
                            icon={<Icon icon={SendIcon} size="sm" />}
                            onClick={() => {
                              setPending(all => all.map(entry => (entry.email === item.email ? {...entry, sent: 'just now'} : entry)));
                              toast({body: \`Invite sent again to \${item.email}\`});
                            }}
                          />
                        )}
                        <IconButton
                          label={\`Cancel invite for \${item.email}\`}
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={XIcon} size="sm" />}
                          onClick={() => {
                            setPending(all => all.filter(entry => entry.email !== item.email));
                            toast({body: 'Invite cancelled'});
                          }}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </Dialog>
    </div>
  );
}

export default function InviteTeammatesModal() {
  return (
    <ToastViewport position="bottomStart">
      <MembersPage />
    </ToastViewport>
  );
}
`;export{e as default};