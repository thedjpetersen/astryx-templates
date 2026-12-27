var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Corvid Robotics directory — breadcrumb-driven application shell.
 *
 * Frame: Layout height="fill" with a 56px header (mark, search, avatar) and a
 * single scrolling column (max 1080px). There is no nav rail: the Breadcrumbs
 * trail is the navigation. Each ancestor crumb goes up to that level, and the
 * current crumb opens a menu that jumps sideways to a sibling.
 *
 * Below the trail an icicle map draws the whole company, one row per level,
 * with widths proportional to headcount. It is the same trail seen from above:
 * the current path is filled, and every block is a way in.
 *
 * Interaction contract:
 *   crumb, map block, child row   move to that node
 *   Backspace                     up one level (outside text fields)
 *   search                        matches people and teams across the company
 *   selecting a person            fills the side panel
 *
 * Responsive contract:
 *   >=960px   list | 288px side panel
 *   <960px    side panel moves above the list; a selected person opens a Drawer
 *   <640px    the trail wraps (no crumb is ever hidden); the map shrinks to a
 *             non-interactive locator; list rows drop the headcount pips
 *
 * Every count is computed from the tree, so rollups cannot disagree.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarProps} from '@astryxdesign/core/Avatar';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  CornerLeftUpIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

interface Person {
  name: string;
  title: string;
  location: string;
}

interface OrgNode {
  id: string;
  name: string;
  summary: string;
  lead: string;
  location: string;
  /** Roles posted by this node itself; rollups are computed. */
  openRoles?: string[];
  children?: OrgNode[];
  people?: Person[];
}

/** 'Name|Title|Location' keeps the roster readable at this length. */
const people = (...rows: string[]): Person[] =>
  rows.map(row => {
    const [name, title, location] = row.split('|');
    return {name, title, location};
  });

const COMPANY: OrgNode = {
  id: 'corvid',
  name: 'Corvid Robotics',
  summary: 'We build the robots that pick, pack and move goods in 41 warehouses.',
  lead: 'Ingrid Vasquez',
  location: 'Portland, Oregon',
  children: [
    {
      id: 'hardware',
      name: 'Hardware',
      summary: 'Everything on the robot you can touch, from sensors to grippers.',
      lead: 'Tomás Okafor',
      location: 'Portland, Oregon',
      children: [
        {
          id: 'perception',
          name: 'Perception',
          summary: 'The cameras, lidar and fusion that let a robot see a shelf.',
          lead: 'Amara Diallo',
          location: 'Portland, Oregon',
          children: [
            {
              id: 'camera',
              name: 'Camera firmware',
              summary: 'Drivers, image tuning and self-checks for the stereo rig.',
              lead: 'Kenji Morita',
              location: 'Portland, Oregon',
              openRoles: ['Firmware engineer'],
              people: people(
                'Kenji Morita|Engineering manager|Portland',
                'Lena Fischer|Staff firmware engineer|Portland',
                'Dmitri Sokolov|Senior firmware engineer|Denver, remote',
                'Aisha Bello|Firmware engineer|Portland',
                'Caleb Nguyen|Firmware engineer|Portland',
                'Rosa Delgado|Test engineer|Portland',
              ),
            },
            {
              id: 'lidar',
              name: 'Lidar',
              summary: 'Point-cloud capture and timing across the four-unit array.',
              lead: 'Hana Yusuf',
              location: 'Portland, Oregon',
              openRoles: ['Optics engineer', 'Senior systems engineer'],
              people: people(
                'Hana Yusuf|Engineering manager|Portland',
                'Petra Novak|Senior systems engineer|Portland',
                'Andre Boucher|Signal processing engineer|Montréal, remote',
                'Iris Kalogeropoulos|Firmware engineer|Portland',
                'Sam Otieno|Calibration engineer|Portland',
              ),
            },
            {
              id: 'fusion',
              name: 'Fusion',
              summary: 'One picture of the world from three kinds of sensor.',
              lead: 'Marco Bianchi',
              location: 'Seattle, Washington',
              people: people(
                'Marco Bianchi|Engineering manager|Seattle',
                'Yuki Tanaka|Staff robotics engineer|Seattle',
                'Claire Beaumont|Perception engineer|Seattle',
                'Noah Lindgren|Perception engineer|Minneapolis, remote',
              ),
            },
          ],
        },
        {
          id: 'motion',
          name: 'Motion',
          summary: 'Grippers, joints and the limits that keep people safe.',
          lead: 'Sylvia Cheng',
          location: 'Portland, Oregon',
          children: [
            {
              id: 'grippers',
              name: 'Grippers',
              summary: 'Picking anything from a sock to a car battery.',
              lead: 'Rafael Duarte',
              location: 'Portland, Oregon',
              people: people(
                'Rafael Duarte|Engineering manager|Portland',
                'Viktor Antonov|Mechanical engineer|Boise, remote',
                'Nora Whitlock|Materials engineer|Portland',
              ),
            },
            {
              id: 'power',
              name: 'Power',
              summary: 'Batteries, charge docks and keeping it all cool.',
              lead: 'Owen Park',
              location: 'Portland, Oregon',
              openRoles: ['Battery engineer'],
              people: people(
                'Owen Park|Engineering manager|Portland',
                'Farah El-Sayed|Senior power engineer|Portland',
                'Gus Whitaker|Thermal engineer|Portland',
                'Mei-Ling Zhou|Battery engineer|Austin, remote',
              ),
            },
          ],
        },
      ],
    },
    {
      id: 'software',
      name: 'Software',
      summary: 'The fleet cloud, the robot’s operating system and pick planning.',
      lead: 'Grace Lindqvist',
      location: 'Seattle, Washington',
      children: [
        {
          id: 'fleet',
          name: 'Fleet',
          summary: 'What operators use to run a warehouse full of robots.',
          lead: 'Nadia Haddad',
          location: 'Seattle, Washington',
          children: [
            {
              id: 'cloud',
              name: 'Cloud services',
              summary: 'Fleet APIs, telemetry and the operator console.',
              lead: 'Tobias Krause',
              location: 'Seattle, Washington',
              openRoles: ['Reliability engineer'],
              people: people(
                'Tobias Krause|Engineering manager|Seattle',
                'Imani Brooks|Backend engineer|Atlanta, remote',
                'Felix Arnason|Frontend engineer|Seattle',
                'Dana Whitfield|Reliability engineer|Seattle',
                'Joon Seo|Product designer|Seattle',
              ),
            },
            {
              id: 'robot-os',
              name: 'Robot OS',
              summary: 'The on-robot Linux image, updates and safety watchdog.',
              lead: 'Jonas Weber',
              location: 'Seattle, Washington',
              people: people(
                'Jonas Weber|Engineering manager|Seattle',
                'Alba Moreno|Senior kernel engineer|Madrid, remote',
                'Theo Renard|Systems engineer|Seattle',
                'Priti Deshmukh|Release engineer|Seattle',
              ),
            },
          ],
        },
        {
          id: 'learning',
          name: 'Learning',
          summary: 'Teaching robots which item to reach for, and how.',
          lead: 'Talia Rosen',
          location: 'Seattle, Washington',
          children: [
            {
              id: 'planning',
              name: 'Planning',
              summary: 'Models that choose the next pick in under 80 ms.',
              lead: 'Talia Rosen',
              location: 'Seattle, Washington',
              openRoles: ['Research engineer'],
              people: people(
                'Talia Rosen|Engineering manager|Seattle',
                'Erik Johansson|Staff ML engineer|Stockholm, remote',
                'Wei Chen|ML engineer|Seattle',
                'Olu Adeyemi|Data engineer|Seattle',
              ),
            },
          ],
        },
      ],
    },
    {
      id: 'market',
      name: 'Go-to-market',
      summary: 'Finding customers, launching sites and telling the story.',
      lead: 'Priya Nair',
      location: 'Chicago, Illinois',
      children: [
        {
          id: 'customers',
          name: 'Customers',
          summary: 'From first call to a robot on the floor.',
          lead: 'Devon Ellis',
          location: 'Chicago, Illinois',
          children: [
            {
              id: 'sales',
              name: 'Sales',
              summary: 'Pilots and contracts with warehouse operators.',
              lead: 'Devon Ellis',
              location: 'Chicago, Illinois',
              openRoles: ['Account executive'],
              people: people(
                'Devon Ellis|Head of sales|Chicago',
                'Marta Silva|Account executive|Lisbon, remote',
                'Colin Fraser|Account executive|Chicago',
                'Renee Okada|Sales engineer|Chicago',
              ),
            },
            {
              id: 'brand',
              name: 'Brand',
              summary: 'The website, the trade shows and the customer stories.',
              lead: 'Maja Kowalski',
              location: 'Chicago, Illinois',
              people: people(
                'Maja Kowalski|Head of marketing|Chicago',
                'Ben Ashworth|Product marketer|Chicago',
                'Lucia Ferrari|Events manager|New York, remote',
              ),
            },
          ],
        },
      ],
    },
  ],
};

const LEVEL_NAMES = ['Company', 'Division', 'Group', 'Team'];

const membersOf = (node: OrgNode): Person[] => node.people ?? (node.children ?? []).flatMap(membersOf);
const rolesOf = (node: OrgNode): string[] => [
  ...(node.openRoles ?? []),
  ...(node.children ?? []).flatMap(rolesOf),
];

/** Every node with the path that leads to it. */
interface Placed {
  node: OrgNode;
  path: string[];
}
const flatten = (node: OrgNode, parents: string[] = []): Placed[] => {
  const path = [...parents, node.id];
  return [{node, path}, ...(node.children ?? []).flatMap(child => flatten(child, path))];
};
const PLACES = flatten(COMPANY);
const placeOf = (id: string) => PLACES.find(place => place.node.id === id) ?? PLACES[0];
const nameOf = (id: string) => placeOf(id).node.name;
const teamOf = (person: string) =>
  PLACES.find(place => place.node.people?.some(p => p.name === person)) ?? PLACES[0];
const emailOf = (name: string) =>
  \`\${name.toLowerCase().normalize('NFD').replace(/[^a-z -]/g, '').replace(/ /g, '.')}@corvid.example\`;
const count = (n: number, one: string, many = \`\${one}s\`) => \`\${n} \${n === 1 ? one : many}\`;

// ============= STYLES =============

/**
 * Scheme-aware brand values. They are inline custom properties because the
 * StyleX build downlevels light-dark() literals into an undefined polyfill.
 */
const BRAND_VARS = {
  '--corvid-brand': 'light-dark(#1D4FD0, #86B0FF)',
  '--corvid-on-brand': 'light-dark(#FFFFFF, #0A1B45)',
  '--corvid-path': 'light-dark(#C5D6FB, #2A3F72)',
  '--corvid-block': 'light-dark(#EDF1F8, #2A2B30)',
  '--corvid-block-hover': 'light-dark(#DFE7F5, #36383F)',
} as CSSProperties;

const BRAND = 'var(--corvid-brand)';
const PHONE = '@media (max-width: 639px)';
const STACK = '@media (max-width: 959px)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {display: 'contents', fontSize: '0.875rem', lineHeight: '20px'},
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 56,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: '1rem',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 4,
    borderRadius: 'var(--radius-inner)',
  },
  brandWord: {display: {default: 'inline', [PHONE]: 'none'}},
  mark: {width: 28, height: 28, display: 'block'},
  searchSlot: {
    flexGrow: 1,
    display: 'flex',
    justifyContent: {default: 'flex-end', [PHONE]: 'stretch'},
  },
  searchBox: {width: {default: 320, [PHONE]: '100%'}},

  page: {
    maxWidth: 1080,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingTop: {default: 28, [PHONE]: 20},
    paddingBottom: 64,
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 28, [PHONE]: 24},
  },
  crumb: {fontSize: {default: '1rem', [PHONE]: '0.875rem'}},
  crumbHere: {fontSize: {default: '1rem', [PHONE]: '0.875rem'}, fontWeight: 600},
  trailRow: {display: 'flex', alignItems: 'flex-start', gap: 12},
  grow: {flexGrow: 1, minWidth: 0},
  upButton: {display: {default: 'inline-flex', [PHONE]: 'none'}, flexShrink: 0},
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },

  // ---- icicle map ----
  map: {display: 'flex', flexDirection: 'column', gap: 3},
  level: {position: 'relative', height: 32},
  miniLevel: {position: 'relative', height: 8},
  miniBlock: {position: 'absolute', top: 0, bottom: 0, borderRadius: 3, backgroundColor: 'var(--corvid-block-hover)'},
  block: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    paddingBlock: 0,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {
      default: 'var(--corvid-block)',
      ':hover': 'var(--corvid-block-hover)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    textAlign: 'start',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 1,
    transitionProperty: 'background-color, color',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    containerType: 'inline-size',
  },
  blockAt: (start: string, width: string) => ({insetInlineStart: start, width}),
  blockPath: {
    backgroundColor: {default: 'var(--corvid-path)', ':hover': 'var(--corvid-path)'},
    color: 'var(--color-text-primary)',
  },
  blockCurrent: {
    backgroundColor: {default: BRAND, ':hover': BRAND},
    color: 'var(--corvid-on-brand)',
    fontWeight: 600,
  },
  blockLabel: {
    display: {default: 'block', '@container (max-width: 48px)': 'none'},
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  // ---- node header + columns ----
  title: {
    fontSize: {default: '2rem', [PHONE]: '1.625rem'},
    lineHeight: 1.15,
    letterSpacing: '-0.025em',
  },
  summary: {
    margin: 0,
    marginTop: 6,
    maxWidth: 560,
    fontSize: '1rem',
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 288px', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 56,
    rowGap: 24,
    alignItems: 'start',
  },
  side: {
    order: {default: 0, [STACK]: -1},
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  listHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 36,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rows: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 14,
    width: 'calc(100% + 24px)',
    marginInline: -12,
    minHeight: 60,
    paddingInline: 12,
    paddingBlock: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--corvid-block)', ':hover': 'var(--corvid-block-hover)'}},
  teamCols: {
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 132px 76px 16px',
      [PHONE]: 'minmax(0, 1fr) auto 16px',
    },
  },
  personCols: {
    gridTemplateColumns: {
      default: '36px minmax(0, 1fr) 160px',
      [PHONE]: '36px minmax(0, 1fr)',
    },
  },
  resultCols: {gridTemplateColumns: '36px minmax(0, 1fr) 16px'},
  name: {display: 'block', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  sub: {
    display: 'block',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  hidePhone: {display: {default: 'block', [PHONE]: 'none'}},
  gauge: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 8, fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  gaugeCount: {width: 18, textAlign: 'end'},
  pips: {display: 'flex', flexWrap: 'wrap', gap: 2, width: 100},
  pip: {width: 6, height: 6, borderRadius: 'var(--radius-full)', backgroundColor: BRAND, opacity: 0.75},
  open: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', textAlign: 'end'},
  openSome: {color: BRAND, fontWeight: 500},
  chevron: {color: 'var(--color-text-secondary)', display: 'inline-flex'},
  teamGlyph: {
    width: 36,
    height: 36,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--corvid-path)',
    color: BRAND,
  },

  // ---- side panel ----
  panelPerson: {display: 'flex', alignItems: 'center', gap: 12},
  facts: {display: 'grid', gridTemplateColumns: '80px minmax(0, 1fr)', rowGap: 10, margin: 0, fontSize: '0.8125rem', lineHeight: '18px'},
  factKey: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0},
  roles: {listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.8125rem'},
  role: {display: 'flex', alignItems: 'center', gap: 8},
  roleDot: {width: 8, height: 8, boxSizing: 'border-box', borderRadius: 'var(--radius-full)', borderWidth: 1.5, borderStyle: 'dashed', borderColor: BRAND},
  panelHead: {display: 'flex', alignItems: 'flex-start', gap: 8},
  email: {display: 'flex', alignItems: 'center', gap: 4},
  emailText: {fontSize: '0.8125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  peers: {display: 'flex', flexWrap: 'wrap', gap: 6},
  peer: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInlineStart: 4,
    paddingInlineEnd: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    cursor: 'pointer',
    outline: FOCUS,
  },
  drawerBody: {paddingBlock: 4},
  empty: {paddingBlock: 64},
});

// ============= PIECES =============

/** A corvid's head: beak right, single eye. */
function CorvidMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" style={{fill: BRAND}} />
      <path d="M6.5 21.5V13a6.5 6.5 0 0 1 12.4-2.7l4 3.2-4.4 1.2c-.6 3.6-3 5-5.2 6.8z" style={{fill: 'var(--corvid-on-brand)'}} />
      <circle cx="14.2" cy="11.8" r="1.5" style={{fill: BRAND}} />
    </svg>
  );
}

const TONES = ['blue', 'teal', 'purple', 'orange', 'pink', 'green'] as const;

/** Avatar with a stable tint per person, drawn from the categorical tokens. */
function Face({name, ...props}: AvatarProps & {name: string}) {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  const tone = TONES[sum % TONES.length];
  return (
    <Avatar
      name={name}
      {...props}
      style={
        {
          '--color-neutral': \`var(--color-background-\${tone})\`,
          '--color-text-secondary': \`var(--color-text-\${tone})\`,
        } as CSSProperties
      }
    />
  );
}

/** One row per level; a block's width is its share of the company's people. */
function CompanyMap({path, isMini, onOpen}: {path: string[]; isMini: boolean; onOpen: (path: string[]) => void}) {
  const total = membersOf(COMPANY).length;
  const levels: Array<Array<Placed & {start: number; size: number}>> = [[], [], [], []];
  const place = (node: OrgNode, parents: string[], start: number) => {
    const own = [...parents, node.id];
    levels[parents.length].push({node, path: own, start, size: membersOf(node).length});
    let offset = start;
    for (const child of node.children ?? []) {
      place(child, own, offset);
      offset += membersOf(child).length;
    }
  };
  place(COMPANY, [], 0);
  const current = path[path.length - 1];
  const at = (start: number, size: number) =>
    s.blockAt(\`\${(start / total) * 100}%\`, \`calc(\${(size / total) * 100}% - 3px)\`);

  // Blocks are too narrow to label or tap on a phone, so the map becomes a
  // silent "you are here" and the crumbs and rows do the navigating.
  if (isMini) {
    return (
      <div aria-hidden="true" {...stylex.props(s.map)}>
        {levels.map((blocks, depth) => (
          <div key={LEVEL_NAMES[depth]} {...stylex.props(s.miniLevel)}>
            {blocks.map(({node, start, size}) => (
              <span
                key={node.id}
                {...stylex.props(s.miniBlock, at(start, size), path.includes(node.id) && s.blockPath, node.id === current && s.blockCurrent)}
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <nav aria-label="Company map" {...stylex.props(s.map)}>
      {levels.map((blocks, depth) => (
        <div key={LEVEL_NAMES[depth]} {...stylex.props(s.level)}>
          {blocks.map(({node, path: own, start, size}) => (
            <button
              key={node.id}
              type="button"
              title={\`\${node.name}, \${count(size, 'person', 'people')}\`}
              aria-label={\`\${node.name}, \${count(size, 'person', 'people')}\`}
              aria-current={node.id === current ? 'location' : undefined}
              onClick={() => onOpen(own)}
              {...stylex.props(
                s.block,
                at(start, size),
                path.includes(node.id) && s.blockPath,
                node.id === current && s.blockCurrent,
              )}>
              <span {...stylex.props(s.blockLabel)}>{node.name}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

function TeamRow({node, onOpen}: {node: OrgNode; onOpen: () => void}) {
  const size = membersOf(node).length;
  const roles = rolesOf(node).length;
  return (
    <button type="button" onClick={onOpen} {...stylex.props(s.row, s.teamCols)}>
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.name)}>{node.name}</span>
        <span {...stylex.props(s.sub)}>{node.summary}</span>
      </span>
      <span {...stylex.props(s.gauge)}>
        <span {...stylex.props(s.gaugeCount)}>{size}</span>
        <span aria-hidden="true" {...stylex.props(s.pips)}>
          {Array.from({length: size}, (_, i) => <span key={i} {...stylex.props(s.pip)} />)}
        </span>
      </span>
      <span {...stylex.props(s.open, roles > 0 && s.openSome)}>{roles > 0 ? \`\${roles} open\` : ''}</span>
      <span {...stylex.props(s.chevron)}><Icon icon={ChevronRightIcon} size="sm" color="inherit" /></span>
    </button>
  );
}

function PersonRow({person, isSelected, detail, onSelect}: {person: Person; isSelected: boolean; detail: string; onSelect: () => void}) {
  return (
    <button type="button" aria-pressed={isSelected} onClick={onSelect} {...stylex.props(s.row, s.personCols, isSelected && s.rowOn)}>
      <Face name={person.name} size={36} alt="" />
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.name)}>{person.name}</span>
        <span {...stylex.props(s.sub)}>{person.title}</span>
      </span>
      <span {...stylex.props(s.sub, s.hidePhone)}>{detail}</span>
    </button>
  );
}

function PersonDetails({name, onPick}: {name: string; onPick: (name: string) => void}) {
  const [copied, setCopied] = useState<string | null>(null);
  const team = teamOf(name);
  const person = team.node.people?.find(p => p.name === name);
  if (!person) return null;
  const email = emailOf(name);
  const manager = team.node.lead === name ? placeOf(team.path[team.path.length - 2]).node.lead : team.node.lead;
  const peers = (team.node.people ?? []).filter(p => p.name !== name).slice(0, 4);
  return (
    <>
      <dl {...stylex.props(s.facts)}>
        <dt {...stylex.props(s.factKey)}>Team</dt>
        <dd {...stylex.props(s.factValue)}>{team.node.name}</dd>
        <dt {...stylex.props(s.factKey)}>Reports to</dt>
        <dd {...stylex.props(s.factValue)}>{manager}</dd>
        <dt {...stylex.props(s.factKey)}>Based in</dt>
        <dd {...stylex.props(s.factValue)}>{person.location}</dd>
      </dl>
      <div {...stylex.props(s.email)}>
        <span {...stylex.props(s.emailText)}>{email}</span>
        <IconButton
          label={copied === email ? 'Copied' : 'Copy email'}
          tooltip={copied === email ? 'Copied' : 'Copy email'}
          variant="ghost"
          size="sm"
          icon={<Icon icon={copied === email ? CheckIcon : CopyIcon} size="sm" />}
          onClick={() => {
            void navigator.clipboard?.writeText(email).catch(() => undefined);
            setCopied(email);
          }}
        />
      </div>
      {peers.length > 0 && (
        <div>
          <Text type="supporting" display="block" style={{marginBottom: 8}}>Works with</Text>
          <div {...stylex.props(s.peers)}>
            {peers.map(peer => (
              <button key={peer.name} type="button" onClick={() => onPick(peer.name)} {...stylex.props(s.peer)}>
                <Face name={peer.name} size={20} alt="" />
                {peer.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

// ============= PAGE =============

export default function ShellBreadcrumbTemplate() {
  const [path, setPath] = useState(['corvid', 'hardware', 'perception', 'camera']);
  const [mode, setMode] = useState('teams');
  const [query, setQuery] = useState('');
  const [personName, setPersonName] = useState<string | null>(null);
  const isPhone = useMediaQuery('(max-width: 639px)');
  const isStacked = useMediaQuery('(max-width: 959px)');

  const node = placeOf(path[path.length - 1]).node;
  const parentId = path.length > 1 ? path[path.length - 2] : null;
  const members = membersOf(node);
  const roles = rolesOf(node);
  const isTeam = Boolean(node.people);
  const showPeople = isTeam || mode === 'people';
  const needle = query.trim().toLowerCase();

  const open = (next: string[], person: string | null = null) => {
    setPath(next);
    setPersonName(person);
    setQuery('');
    setMode('teams');
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== 'Backspace' || target?.closest('input, textarea, dialog')) return;
      if (path.length > 1) {
        event.preventDefault();
        open(path.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const teamHits = needle ? PLACES.filter(place => place.node.name.toLowerCase().includes(needle)) : [];
  const personHits = needle
    ? membersOf(COMPANY).filter(p => \`\${p.name} \${p.title} \${p.location}\`.toLowerCase().includes(needle))
    : [];
  const person = personName ? teamOf(personName).node.people?.find(p => p.name === personName) : undefined;

  const list: ReactNode = showPeople
    ? members.map(member => (
        <li key={member.name}>
          <PersonRow
            person={member}
            isSelected={member.name === personName}
            detail={isTeam ? member.location : teamOf(member.name).node.name}
            onSelect={() => setPersonName(member.name === personName ? null : member.name)}
          />
        </li>
      ))
    : (node.children ?? []).map(child => (
        <li key={child.id}>
          <TeamRow node={child} onOpen={() => open([...path, child.id])} />
        </li>
      ));

  return (
    <div {...stylex.props(s.root)} style={BRAND_VARS}>
      <Layout
        height="fill"
        style={{height: '100dvh', backgroundColor: 'var(--color-background-surface)'}}
        header={
          <LayoutHeader padding={0} hasDivider role="banner">
            <div {...stylex.props(s.bar)}>
              <button type="button" aria-label="Corvid Robotics, top of the directory" onClick={() => open(['corvid'])} {...stylex.props(s.brand)}>
                <CorvidMark />
                <span {...stylex.props(s.brandWord)}>People</span>
              </button>
              <div {...stylex.props(s.searchSlot)}>
                <div {...stylex.props(s.searchBox)}>
                  <TextInput
                    label="Search people and teams"
                    isLabelHidden
                    hasClear
                    startIcon={SearchIcon}
                    placeholder="Name, title, team or city"
                    value={query}
                    onChange={setQuery}
                  />
                </div>
              </div>
              <Face name="Dana Whitfield" size={32} tooltip />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <span aria-live="polite" {...stylex.props(s.srOnly)}>
                {needle
                  ? \`\${teamHits.length + personHits.length} results\`
                  : \`Viewing \${node.name}, \${count(members.length, 'person', 'people')}\`}
              </span>

              {needle ? (
                <section aria-label="Search results">
                  <div {...stylex.props(s.listHead)}>
                    <div {...stylex.props(s.grow)}>
                      <Heading level={1} style={{fontSize: '1.125rem'}}>
                        {count(teamHits.length + personHits.length, 'result')} for “{query.trim()}”
                      </Heading>
                    </div>
                    <Button label="Clear" variant="ghost" size="sm" onClick={() => setQuery('')} />
                  </div>
                  {teamHits.length + personHits.length === 0 && (
                    <div {...stylex.props(s.empty)}>
                      <EmptyState title="Nobody by that name" description="Search covers names, titles, teams and cities." />
                    </div>
                  )}
                  <ul {...stylex.props(s.rows)}>
                    {teamHits.map(hit => (
                      <li key={hit.node.id}>
                        <button type="button" onClick={() => open(hit.path)} {...stylex.props(s.row, s.resultCols)}>
                          <span {...stylex.props(s.teamGlyph)}>
                            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                              <path d="M2 3.5h14M2 8h8M12 8h4M2 12.5h4M8 12.5h3M13 12.5h3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                            </svg>
                          </span>
                          <span {...stylex.props(s.grow)}>
                            <span {...stylex.props(s.name)}>{hit.node.name}</span>
                            <span {...stylex.props(s.sub)}>
                              {hit.path.length > 1 ? hit.path.slice(0, -1).map(nameOf).join(' / ') : 'The whole company'}
                            </span>
                          </span>
                          <span {...stylex.props(s.chevron)}><Icon icon={ChevronRightIcon} size="sm" color="inherit" /></span>
                        </button>
                      </li>
                    ))}
                    {personHits.map(hit => {
                      const team = teamOf(hit.name);
                      return (
                        <li key={hit.name}>
                          <button type="button" onClick={() => open(team.path, hit.name)} {...stylex.props(s.row, s.resultCols)}>
                            <Face name={hit.name} size={36} alt="" />
                            <span {...stylex.props(s.grow)}>
                              <span {...stylex.props(s.name)}>{hit.name}</span>
                              <span {...stylex.props(s.sub)}>{hit.title}, {team.node.name}</span>
                            </span>
                            <span {...stylex.props(s.chevron)}><Icon icon={ChevronRightIcon} size="sm" color="inherit" /></span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : (
                <>
                  <div {...stylex.props(s.trailRow)}>
                    <div {...stylex.props(s.grow)}>
                      <Breadcrumbs label="Your place in the company">
                        {path.map((id, depth) => {
                          const siblings = depth === 0 ? [] : (placeOf(path[depth - 1]).node.children ?? []);
                          const isCurrent = depth === path.length - 1;
                          return (
                            <BreadcrumbItem
                              key={id}
                              isCurrent={isCurrent}
                              xstyle={isCurrent ? s.crumbHere : s.crumb}
                              href={isCurrent ? undefined : \`#\${id}\`}
                              onClick={
                                isCurrent
                                  ? undefined
                                  : event => {
                                      event.preventDefault();
                                      open(path.slice(0, depth + 1));
                                    }
                              }
                              menu={
                                isCurrent && siblings.length > 1
                                  ? siblings.map(sibling => ({
                                      label: sibling.name,
                                      description: count(membersOf(sibling).length, 'person', 'people'),
                                      endContent: sibling.id === id ? <Icon icon={CheckIcon} size="sm" /> : undefined,
                                      onClick: () => open([...path.slice(0, depth), sibling.id]),
                                    }))
                                  : undefined
                              }>
                              {nameOf(id)}
                            </BreadcrumbItem>
                          );
                        })}
                      </Breadcrumbs>
                    </div>
                    {parentId && (
                      <span {...stylex.props(s.upButton)}>
                        <Button
                          label={\`Up to \${nameOf(parentId)}\`}
                          variant="ghost"
                          size="sm"
                          icon={<Icon icon={CornerLeftUpIcon} size="sm" />}
                          endContent={<Kbd keys="backspace" />}
                          onClick={() => open(path.slice(0, -1))}
                        />
                      </span>
                    )}
                  </div>

                  <CompanyMap path={path} isMini={isPhone} onOpen={next => open(next)} />

                  <header>
                    <Heading level={1} xstyle={s.title}>{node.name}</Heading>
                    <p {...stylex.props(s.summary)}>{node.summary}</p>
                  </header>

                  <div {...stylex.props(s.columns)}>
                    <section aria-label={showPeople ? 'People' : 'Teams'}>
                      <div {...stylex.props(s.listHead)}>
                        <div {...stylex.props(s.grow)}>
                          <Heading level={2}>
                            {showPeople
                              ? count(members.length, 'person', 'people')
                              : count(node.children?.length ?? 0, LEVEL_NAMES[path.length]?.toLowerCase() ?? 'team')}
                          </Heading>
                        </div>
                        {!isTeam && (
                          <SegmentedControl label="Show" size="sm" value={mode} onChange={value => { setMode(value); setPersonName(null); }}>
                            <SegmentedControlItem value="teams" label={\`\${LEVEL_NAMES[path.length] ?? 'Team'}s\`} />
                            <SegmentedControlItem value="people" label="Everyone" />
                          </SegmentedControl>
                        )}
                      </div>
                      <ul {...stylex.props(s.rows)}>{list}</ul>
                    </section>

                    <aside aria-label="Details" {...stylex.props(s.side)}>
                      {person && !isStacked ? (
                        <>
                          <div {...stylex.props(s.panelHead)}>
                            <div {...stylex.props(s.panelPerson, s.grow)}>
                              <Face name={person.name} size={48} alt="" />
                              <span {...stylex.props(s.grow)}>
                                <Heading level={3}>{person.name}</Heading>
                                <Text color="secondary">{person.title}</Text>
                              </span>
                            </div>
                            <IconButton label="Close" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setPersonName(null)} />
                          </div>
                          <PersonDetails name={person.name} onPick={setPersonName} />
                        </>
                      ) : (
                        <>
                          <div {...stylex.props(s.panelPerson)}>
                            <Face name={node.lead} size={48} alt="" />
                            <span {...stylex.props(s.grow)}>
                              <Text weight="semibold" display="block">{node.lead}</Text>
                              <Text color="secondary" display="block">Leads {node.name}</Text>
                            </span>
                          </div>
                          <dl {...stylex.props(s.facts)}>
                            <dt {...stylex.props(s.factKey)}>Based in</dt>
                            <dd {...stylex.props(s.factValue)}>{node.location}</dd>
                            <dt {...stylex.props(s.factKey)}>People</dt>
                            <dd {...stylex.props(s.factValue)}>{members.length}, {members.filter(p => p.location.includes('remote')).length} remote</dd>
                          </dl>
                          {roles.length > 0 && !(isStacked && path.length < 4) && (
                            <div>
                              <Text weight="medium" display="block" style={{marginBottom: 8}}>Hiring for</Text>
                              <ul {...stylex.props(s.roles)}>
                                {roles.map((role, i) => (
                                  <li key={\`\${role}-\${i}\`} {...stylex.props(s.role)}>
                                    <span aria-hidden="true" {...stylex.props(s.roleDot)} />
                                    {role}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </>
                      )}
                    </aside>
                  </div>
                </>
              )}
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={isStacked && person !== undefined} onOpenChange={isOpen => !isOpen && setPersonName(null)} label={person?.name ?? 'Person'} width={340}>
        {person && (
          <Layout
            header={<DrawerHeader title={person.name} subtitle={person.title} onOpenChange={() => setPersonName(null)} hasDivider />}
            content={
              <LayoutContent>
            <div {...stylex.props(s.drawerBody, s.side)}>
              <PersonDetails name={person.name} onPick={setPersonName} />
            </div>
              </LayoutContent>
            }
          />
        )}
      </Drawer>
    </div>
  );
}
`;export{e as default};