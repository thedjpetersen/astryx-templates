var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Conflict Check Card. Before a firm opens a matter it checks every party
 * against its own records. This card shows each possible conflict as a path
 * from the new matter to an old one, and asks for one decision per match.
 *
 * Frame: one card, 1120 wide at most, centered on the page. Header | match
 * list 312 beside the detail (graph, comparison, decision) | outcome bar.
 *
 * The match score is worked out from the four compared details, so the number
 * always agrees with the rows under it. Clearing a match needs a reason. The
 * matter opens only when every match is cleared; one that goes to ethics holds
 * it.
 *
 * Responsive contract:
 * - >=960px: list and detail side by side.
 * - <960px: the list sits above the detail.
 * - <640px: the graph becomes a single path from top to bottom, and the card
 *   runs edge to edge.
 *
 * Fixture policy: fictional parties and matters, fixed text only.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowUpRightIcon, CheckIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

type Match = 'same' | 'close' | 'different';

interface Detail {
  name: string;
  here: string;
  record: string;
  match: Match;
}

interface Hit {
  id: string;
  /** Ids of the graph nodes this match runs through, in order. */
  path: string[];
  name: string;
  relation: string;
  finding: string;
  details: Detail[];
  /** Reasons that could clear it, the likeliest first. */
  reasons: string[];
}

/** What each compared detail adds to the score when it is the same. */
const WEIGHT: Record<string, number> = {Name: 40, 'Company number': 25, Managers: 20, Address: 15};
const SHARE: Record<Match, number> = {same: 1, close: 0.5, different: 0};
const scoreOf = (hit: Hit) => hit.details.reduce((sum, detail) => sum + WEIGHT[detail.name] * SHARE[detail.match], 0);

const HITS: Hit[] = [
  {
    id: 'fund',
    path: ['meridian', 'capital', 'fund'],
    name: 'Meridian Growth Fund II',
    relation: 'Client now',
    finding: 'We act for this fund in a tax audit. The same people run it and the investor across the table from Kestrel.',
    details: [
      {name: 'Name', here: 'Meridian Growth Partners LP', record: 'Meridian Growth Fund II LP', match: 'close'},
      {name: 'Company number', here: '5512 0847', record: '6120 3391', match: 'different'},
      {name: 'Managers', here: 'A. Brandt, L. Osei', record: 'A. Brandt, L. Osei', match: 'same'},
      {name: 'Address', here: '40 Pier Street, Boston', record: '40 Pier Street, Boston', match: 'same'},
    ],
    reasons: ['Client gave consent', 'Separate businesses'],
  },
  {
    id: 'tandem',
    path: ['meridian', 'tandem'],
    name: 'Meridian Growth Partners',
    relation: 'We sued them in 2019',
    finding: 'Julian Voss acted for Tandem Reach against Meridian. The case closed in November 2019 and had nothing to do with Kestrel.',
    details: [
      {name: 'Name', here: 'Meridian Growth Partners LP', record: 'Meridian Growth Partners LP', match: 'same'},
      {name: 'Company number', here: '5512 0847', record: '5512 0847', match: 'same'},
      {name: 'Managers', here: 'A. Brandt, L. Osei', record: 'A. Brandt, P. Lund', match: 'close'},
      {name: 'Address', here: '40 Pier Street, Boston', record: '9 Canal Road, Boston', match: 'different'},
    ],
    reasons: ['Closed and unrelated', 'Client gave consent'],
  },
  {
    id: 'skylark',
    path: ['skylark', 'vendor'],
    name: 'Skylark Cloud',
    relation: 'Across the table now',
    finding: 'We are negotiating a cloud contract against Skylark. We do it for Kestrel, so both matters are on the same side.',
    details: [
      {name: 'Name', here: 'Skylark Cloud, Inc.', record: 'Skylark Cloud, Inc.', match: 'same'},
      {name: 'Company number', here: '4408 1126', record: '4408 1126', match: 'same'},
      {name: 'Managers', here: 'R. Imai', record: 'R. Imai', match: 'same'},
      {name: 'Address', here: '200 Mission Street, San Francisco', record: '200 Mission Street, San Francisco', match: 'same'},
    ],
    reasons: ['Same side in both', 'Closed and unrelated'],
  },
  {
    id: 'kestral',
    path: ['kestrel', 'kestral'],
    name: 'Kestral Laboratories',
    relation: 'Asked about us in 2021',
    finding: 'A German testing lab with a similar name. It asked for a quote and never became a client.',
    details: [
      {name: 'Name', here: 'Kestrel Labs, Inc.', record: 'Kestral Laboratories GmbH', match: 'close'},
      {name: 'Company number', here: '7731 0052', record: 'HRB 20418', match: 'different'},
      {name: 'Managers', here: 'D. Whitlock', record: 'J. Kestral', match: 'different'},
      {name: 'Address', here: '18 Foundry Row, Austin', record: 'Hafenweg 3, Bremen', match: 'different'},
    ],
    reasons: ['Different company'],
  },
];

interface GraphNode {
  id: string;
  title: string;
  note: string;
  /** 0 is this matter, 1 sits between, 2 is the firm's records. */
  column: 0 | 1 | 2;
  /** Center line, in pixels. */
  y: number;
  hit?: string;
}

const NODES: GraphNode[] = [
  {id: 'meridian', title: 'Meridian Growth Partners', note: 'Lead investor', column: 0, y: 62},
  {id: 'skylark', title: 'Skylark Cloud', note: 'Main supplier', column: 0, y: 158},
  {id: 'kestrel', title: 'Kestrel Labs', note: 'New client', column: 0, y: 222},
  {id: 'capital', title: 'Meridian Capital', note: 'Runs both funds', column: 1, y: 30},
  {id: 'fund', title: 'Meridian Growth Fund II', note: 'Tax audit, open', column: 2, y: 30, hit: 'fund'},
  {id: 'tandem', title: 'Tandem Reach', note: 'Lawsuit, closed 2019', column: 2, y: 94, hit: 'tandem'},
  {id: 'vendor', title: 'Kestrel cloud contract', note: 'Negotiation, open', column: 2, y: 158, hit: 'skylark'},
  {id: 'kestral', title: 'Kestral Laboratories', note: 'Enquiry, 2021', column: 2, y: 222, hit: 'kestral'},
];
const GRAPH_HEIGHT = 252;
/** Left edge and right edge of each column, in percent. */
const COLUMN: [number, number][] = [[0, 30], [37, 62], [69, 100]];
const nodeOf = (id: string) => NODES.find(node => node.id === id) ?? NODES[0];
const EDGES = HITS.flatMap(hit =>
  hit.path.slice(1).map((to, index) => ({hit: hit.id, from: nodeOf(hit.path[index]), to: nodeOf(to), isNameOnly: hit.id === 'kestral'})),
);

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-soft': 'light-dark(#E3F0F1, #1D3235)',
  '--cw-clear': 'light-dark(#0B6B3A, #83DEA8)',
  '--cw-hold': 'light-dark(#A3410B, #FFB27A)',
  '--cw-hold-bg': 'light-dark(#FDEBDD, #42291A)',
  '--cw-different': 'light-dark(#A3243B, #FFA3B0)',
} as CSSProperties;

const NARROW = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  stage: {
    minHeight: '100dvh',
    display: 'grid',
    placeItems: 'center',
    padding: {default: 'var(--spacing-8)', [PHONE]: 0},
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-body)',
  },
  card: {
    width: '100%',
    maxWidth: 1120,
    minWidth: 0,
    minHeight: {default: 0, [PHONE]: '100dvh'},
    borderRadius: {default: 'var(--radius-page)', [PHONE]: 0},
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {default: 'var(--shadow-med)', [PHONE]: 'none'},
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  mark: {width: 36, height: 36, flexShrink: 0},
  heading: {margin: 0, fontSize: {default: 20, [PHONE]: 18}, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  body: {display: 'grid', gridTemplateColumns: {default: '312px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}},
  // ---- list ----
  list: {
    display: 'grid',
    alignContent: 'start',
    gap: 2,
    padding: 'var(--spacing-3)',
    borderInlineEndWidth: {default: 1, [NARROW]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    borderBlockEndWidth: {default: 0, [NARROW]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) 20px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 68,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--cw-soft)'},
  rowText: {display: 'grid', minWidth: 0},
  rowName: {fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  gauge: {width: 44, height: 44, display: 'block'},
  gaugeText: {fontSize: 14, fontWeight: 600, fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-family-body)'},
  gaugeArc: {transitionProperty: 'stroke-dasharray', transitionDuration: {default: '240ms', [CALM]: '0ms'}},
  cleared: {color: 'var(--cw-clear)'},
  held: {color: 'var(--cw-hold)'},
  // ---- detail ----
  detail: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    minWidth: 0,
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
  },
  finding: {margin: 0, fontSize: 16, lineHeight: '25px', textWrap: 'pretty', maxWidth: 620},
  graphHead: {display: 'flex', justifyContent: 'space-between', marginBlockEnd: 'var(--spacing-2)'},
  graphHeadEnd: {width: '31%'},
  graph: {position: 'relative', height: GRAPH_HEIGHT},
  wires: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  wire: {
    fill: 'none',
    stroke: 'var(--color-border-emphasized)',
    strokeWidth: 1.5,
    transitionProperty: 'stroke',
    transitionDuration: {default: '160ms', [CALM]: '0ms'},
  },
  wireOn: {stroke: 'var(--color-accent)', strokeWidth: 2.5},
  wireDashed: {strokeDasharray: '4 5'},
  node: {
    boxSizing: 'border-box',
    display: 'grid',
    alignContent: 'center',
    height: 50,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '17px',
    textAlign: 'start',
    minWidth: 0,
  },
  nodeAt: (inset: string, width: string, top: number) => ({position: 'absolute', insetInlineStart: inset, width, top}),
  nodeButton: {
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    backgroundColor: {default: 'var(--color-background-card)', '@media (hover: hover)': {default: 'var(--color-background-card)', ':hover': 'var(--cw-soft)'}},
  },
  nodeOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--cw-soft)', color: 'var(--color-text-primary)'},
  nodeTitle: {fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  nodeNote: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  chain: {display: 'grid', justifyItems: 'stretch'},
  chainLink: {width: 2, height: 16, marginInlineStart: 24, backgroundColor: 'var(--color-accent)'},
  // ---- comparison ----
  compare: {display: 'grid'},
  compareRow: {
    display: 'grid',
    gridTemplateColumns: {default: '128px minmax(0, 1fr) 24px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr) 24px minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    minHeight: 38,
    paddingBlock: {default: 0, [PHONE]: 'var(--spacing-2)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  compareHead: {borderBlockStartWidth: 0, minHeight: 28, paddingBlock: 0},
  compareName: {color: 'var(--color-text-secondary)', gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  compareNameHead: {display: {default: 'block', [PHONE]: 'none'}},
  sign: {width: 18, height: 18, display: 'block'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  // ---- decision ----
  decide: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 40},
  decideLabel: {fontWeight: 600, marginInlineEnd: 'var(--spacing-1)', width: {default: 'auto', [PHONE]: '100%'}},
  spring: {flex: {default: 1, [PHONE]: '0 0 0px'}},
  decided: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600},
  // ---- outcome ----
  outcome: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 72,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-muted)',
  },
  outcomeText: {flex: 1, minWidth: 200, fontSize: 15, lineHeight: '22px', fontWeight: 500},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M20.5 10.6A7 7 0 1 0 20.5 19.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15.6" cy="15" r="2.3" fill="var(--color-on-accent)" />
    </svg>
  );
}

function Gauge({score}: {score: number}) {
  const around = 2 * Math.PI * 19;
  return (
    <svg viewBox="0 0 44 44" role="img" aria-label={\`\${score} percent match\`} {...stylex.props(s.gauge)}>
      <circle cx="22" cy="22" r="19" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="3" opacity="0.6" />
      <circle
        cx="22"
        cy="22"
        r="19"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={\`\${(around * score) / 100} \${around}\`}
        transform="rotate(-90 22 22)"
        {...stylex.props(s.gaugeArc)}
      />
      <text x="22" y="22" dy="0.35em" textAnchor="middle" {...stylex.props(s.gaugeText)}>{score}</text>
    </svg>
  );
}

const SIGN_NAME: Record<Match, string> = {same: 'Same', close: 'Close', different: 'Different'};

/** Equals, nearly equals and not equals. */
function Sign({match}: {match: Match}) {
  const color = match === 'same' ? 'var(--cw-clear)' : match === 'close' ? 'var(--cw-hold)' : 'var(--cw-different)';
  return (
    <svg viewBox="0 0 18 18" role="img" aria-label={SIGN_NAME[match]} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" {...stylex.props(s.sign)}>
      {match === 'close' ? (
        <path d="M3 7.4c2-2.2 4-2.2 6 0s4 2.2 6 0M3 12.2c2-2.2 4-2.2 6 0s4 2.2 6 0" />
      ) : (
        <path d="M3.5 6.5h11M3.5 11.5h11" />
      )}
      {match === 'different' ? <path d="M12 2.5 6 15.5" /> : null}
    </svg>
  );
}

function NodeText({node}: {node: GraphNode}) {
  return (
    <>
      <span {...stylex.props(s.nodeTitle)}>{node.title}</span>
      <span {...stylex.props(s.nodeNote)}>{node.note}</span>
    </>
  );
}

function Graph({hit, onSelect}: {hit: Hit; onSelect: (id: string) => void}) {
  return (
    <div>
      <div {...stylex.props(s.graphHead, s.quiet)}>
        <span>This matter</span>
        <span {...stylex.props(s.graphHeadEnd)}>Our records</span>
      </div>
      <div {...stylex.props(s.graph)}>
        <svg viewBox={\`0 0 100 \${GRAPH_HEIGHT}\`} preserveAspectRatio="none" aria-hidden {...stylex.props(s.wires)}>
          {[...EDGES].sort((a, b) => Number(a.hit === hit.id) - Number(b.hit === hit.id)).map(edge => {
            const x1 = COLUMN[edge.from.column][1];
            const x2 = COLUMN[edge.to.column][0];
            const middle = (x1 + x2) / 2;
            return (
              <path
                key={\`\${edge.from.id}-\${edge.to.id}\`}
                d={\`M\${x1} \${edge.from.y}C\${middle} \${edge.from.y} \${middle} \${edge.to.y} \${x2} \${edge.to.y}\`}
                vectorEffect="non-scaling-stroke"
                {...stylex.props(s.wire, edge.hit === hit.id && s.wireOn, edge.isNameOnly && s.wireDashed)}
              />
            );
          })}
        </svg>
        {NODES.map(node => {
          const isOn = hit.path.includes(node.id);
          const [from, to] = COLUMN[node.column];
          const inset = \`\${from}%\`;
          const width = \`\${to - from}%\`;
          const top = node.y - 25;
          const target = node.hit;
          return target ? (
            <button
              key={node.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => onSelect(target)}
              {...stylex.props(s.node, s.nodeButton, isOn && s.nodeOn, s.nodeAt(inset, width, top))}>
              <NodeText node={node} />
            </button>
          ) : (
            <div key={node.id} {...stylex.props(s.node, isOn && s.nodeOn, s.nodeAt(inset, width, top))}>
              <NodeText node={node} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Chain({hit}: {hit: Hit}) {
  return (
    <div {...stylex.props(s.chain)}>
      {hit.path.map((id, index) => (
        <div key={id}>
          {index > 0 ? <div {...stylex.props(s.chainLink)} /> : null}
          <div {...stylex.props(s.node, s.nodeOn)}><NodeText node={nodeOf(id)} /></div>
        </div>
      ))}
    </div>
  );
}

// ============= CARD =============

/** A clearing reason, or null when the match goes to ethics. */
type Decisions = Record<string, string | null>;

export default function ConflictCheckCard() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [selected, setSelected] = useState('fund');
  const [decisions, setDecisions] = useState<Decisions>({kestral: 'Different company'});
  const [isFinished, setIsFinished] = useState(false);

  const hit = HITS.find(item => item.id === selected) ?? HITS[0];
  const decision = decisions[hit.id];
  const left = HITS.filter(item => decisions[item.id] === undefined).length;
  const held = HITS.filter(item => decisions[item.id] === null).length;

  function decide(reason: string | null) {
    const next = {...decisions, [hit.id]: reason};
    setDecisions(next);
    const following = HITS.find(item => next[item.id] === undefined);
    if (following) setSelected(following.id);
  }
  function undo() {
    setDecisions(({[hit.id]: _gone, ...rest}) => rest);
    setIsFinished(false);
  }

  const outcome = isFinished
    ? held > 0
      ? 'Sent to Ruth Vega. The matter stays closed until she answers.'
      : 'Matter 2417 is open. Eleanor Marlow can start work.'
    : left > 0
      ? \`\${left} left to decide\`
      : held > 0
        ? 'Ruth Vega in ethics decides before work can start'
        : 'Nothing stands in the way';

  return (
    <div style={PALETTE} {...stylex.props(s.stage)}>
      <section aria-label="Conflict check" {...stylex.props(s.card)}>
        <header {...stylex.props(s.header)}>
          <Mark />
          <div>
            <h1 {...stylex.props(s.heading)}>Conflict check for Kestrel Labs</h1>
            <div {...stylex.props(s.quiet)}>Series C financing, requested by Eleanor Marlow</div>
          </div>
        </header>

        <div {...stylex.props(s.body)}>
          <nav aria-label="Matches" {...stylex.props(s.list)}>
            {HITS.map(item => {
              const reason = decisions[item.id];
              const isOn = item.id === hit.id;
              return (
                <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setSelected(item.id)} {...stylex.props(s.row, isOn && s.rowOn)}>
                  <Gauge score={scoreOf(item)} />
                  <span {...stylex.props(s.rowText)}>
                    <span {...stylex.props(s.rowName)}>{item.name}</span>
                    <span {...stylex.props(s.quiet, reason === null && s.held, Boolean(reason) && s.cleared)}>
                      {reason === undefined ? item.relation : reason ?? 'Goes to ethics'}
                    </span>
                  </span>
                  {reason === undefined ? <span /> : (
                    <span {...stylex.props(reason === null ? s.held : s.cleared)}>
                      <Icon icon={reason === null ? ArrowUpRightIcon : CheckIcon} size="sm" color="inherit" />
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div {...stylex.props(s.detail)}>
            <p {...stylex.props(s.finding)}>{hit.finding}</p>
            {isPhone ? <Chain hit={hit} /> : <Graph hit={hit} onSelect={setSelected} />}

            <div {...stylex.props(s.compare)}>
              <div {...stylex.props(s.compareRow, s.compareHead, s.quiet)}>
                <span {...stylex.props(s.compareNameHead)}>{scoreOf(hit)}% match</span>
                <span>This matter</span>
                <span />
                <span>Our records</span>
              </div>
              {hit.details.map(detail => (
                <div key={detail.name} {...stylex.props(s.compareRow)}>
                  <span {...stylex.props(s.compareName)}>{detail.name}</span>
                  <span {...stylex.props(s.tabular)}>{detail.here}</span>
                  <Sign match={detail.match} />
                  <span {...stylex.props(s.tabular)}>{detail.record}</span>
                </div>
              ))}
            </div>

            <div {...stylex.props(s.decide)}>
              {decision === undefined ? (
                <>
                  <span {...stylex.props(s.decideLabel)}>Clear it because</span>
                  {hit.reasons.map(reason => <Button key={reason} variant="secondary" label={reason} onClick={() => decide(reason)} />)}
                  <span {...stylex.props(s.spring)} />
                  <Button variant="primary" label="Send to ethics" onClick={() => decide(null)} />
                </>
              ) : (
                <>
                  <span {...stylex.props(s.decided, decision === null ? s.held : s.cleared)}>
                    <Icon icon={decision === null ? ArrowUpRightIcon : CheckIcon} size="sm" color="inherit" />
                    {decision === null ? 'Goes to ethics' : \`Cleared: \${decision.toLowerCase()}\`}
                  </span>
                  <Button variant="ghost" label="Undo" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />
                </>
              )}
            </div>
          </div>
        </div>

        <footer {...stylex.props(s.outcome)}>
          <span role="status" {...stylex.props(s.outcomeText)}>{outcome}</span>
          {isFinished ? (
            <Button variant="secondary" label="Take back" onClick={() => setIsFinished(false)} />
          ) : (
            <Button variant="primary" size="lg" label={held > 0 ? 'Send to ethics' : 'Open matter'} isDisabled={left > 0} onClick={() => setIsFinished(true)} />
          )}
        </footer>
      </section>
    </div>
  );
}
`;export{e as default};