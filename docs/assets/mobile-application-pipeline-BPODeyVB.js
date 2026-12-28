var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Trellin, Application Pipeline: a job search on one screen, seen by the person
 * looking.
 *
 * Frame: header with what needs doing | five stages that filter | offers side by
 * side | every application as a lane on one time axis, grouped by stage.
 *
 * A lane starts the day you applied, changes color at each stage and stops at the
 * last contact. From there a dashed tail runs to today, so silence has a length.
 * Moving an application on, or hearing back, redraws its lane, the counts and the
 * headline together, and every change can be undone.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus a ramp of one violet for progress and one green for an
 * offer. Stages are always named.
 *
 * Fixture policy: fixed on Friday, July 10. Days are counted from May 18.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, PlusIcon} from 'lucide-react';

// ============= DATA =============

type Stage = 'applied' | 'screen' | 'onsite' | 'offer' | 'closed';

const STAGES: {id: Stage; name: string}[] = [
  {id: 'applied', name: 'Applied'},
  {id: 'screen', name: 'Screen'},
  {id: 'onsite', name: 'Onsite'},
  {id: 'offer', name: 'Offer'},
  {id: 'closed', name: 'Closed'},
];
const PATH = STAGES.slice(0, 4);

/** Days since May 18. */
const TODAY = 53;
const QUIET = 9;
const TICKS: [string, number][] = [
  ['May 18', 0],
  ['June 1', 14],
  ['June 15', 28],
];

function dateOf(day: number): string {
  if (day === TODAY) return 'Today';
  if (day >= 44) return \`July \${day - 43}\`;
  return day >= 14 ? \`June \${day - 13}\` : \`May \${day + 18}\`;
}

interface Application {
  id: number;
  company: string;
  role: string;
  place: string;
  /** Each stage and the day it began, in order. */
  steps: [Stage, number][];
  /** The last day either side got in touch. */
  heard: number;
  pay?: string;
  replyBy?: string;
}

function application(
  id: number,
  company: string,
  role: string,
  place: string,
  steps: [Stage, number][],
  heard: number,
  more: Partial<Application> = {},
): Application {
  return {id, company, role, place, steps, heard, ...more};
}

const START: Application[] = [
  application(
    1,
    'Northwind',
    'Staff product designer',
    'Remote',
    [
      ['applied', 4],
      ['screen', 11],
      ['onsite', 27],
      ['offer', 49],
    ],
    51,
    {pay: '$156,000', replyBy: 'Tuesday'},
  ),
  application(
    2,
    'Halyard',
    'Design lead',
    'Oakland',
    [
      ['applied', 9],
      ['screen', 19],
      ['onsite', 34],
      ['offer', 52],
    ],
    52,
    {pay: '$148,000', replyBy: 'July 17'},
  ),
  application(
    3,
    'Copperline',
    'Senior designer, growth',
    'New York',
    [
      ['applied', 13],
      ['screen', 24],
      ['onsite', 43],
    ],
    50,
  ),
  application(
    4,
    'Fable Works',
    'Product designer',
    'Remote',
    [
      ['applied', 2],
      ['screen', 15],
      ['onsite', 31],
    ],
    38,
  ),
  application(
    5,
    'Tidewater',
    'Design systems lead',
    'Portland',
    [
      ['applied', 20],
      ['screen', 33],
      ['onsite', 47],
    ],
    52,
  ),
  application(
    6,
    'Pinnacle Health',
    'Senior product designer',
    'Remote',
    [
      ['applied', 17],
      ['screen', 40],
    ],
    48,
  ),
  application(
    7,
    'Meridian & Blackwood',
    'Principal designer',
    'Chicago',
    [
      ['applied', 6],
      ['screen', 22],
    ],
    32,
  ),
  application(
    8,
    'Osprey',
    'Product designer',
    'Seattle',
    [
      ['applied', 30],
      ['screen', 45],
    ],
    51,
  ),
  application(9, 'Kestrel Maps', 'Senior designer', 'Remote', [['applied', 28]], 41),
  application(10, 'Juniper Bank', 'Design manager', 'Denver', [['applied', 36]], 47),
  application(11, 'Lantern', 'Founding designer', 'Remote', [['applied', 44]], 44),
  application(12, 'Saltbox', 'Product designer', 'Boston', [['applied', 50]], 50),
  application(
    13,
    'Verge & Vale',
    'Senior designer',
    'Austin',
    [
      ['applied', 3],
      ['screen', 14],
      ['closed', 26],
    ],
    26,
  ),
  application(
    14,
    'Quarry',
    'Design lead',
    'Remote',
    [
      ['applied', 8],
      ['closed', 29],
    ],
    29,
  ),
];

function stageOf(item: Application): Stage {
  return item.steps[item.steps.length - 1][0];
}

function silence(item: Application): string {
  const days = TODAY - item.heard;
  if (days === 0) return 'Today';
  return days === 1 ? 'Yesterday' : \`\${days} days ago\`;
}

// ============= MARKS =============

const SHAPES = [
  'M6 18V6l12 12V6',
  'M12 5l7 13H5z',
  'M5 9h14M5 15h14M9 5v14',
  'M6 6h9a3 3 0 010 6H6zM6 12h7',
  'M5 13c3-6 5 6 8 0s5-3 6-1',
  'M12 5v14M5 12h14',
  'M5 19V7l7 6 7-6v12',
];

/** A small drawn logo, so each company can be found without reading. */
function Logo({item, size = 40}: {item: Application; size?: number}) {
  const hue = (item.id * 67 + 210) % 360;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      style={{
        flexShrink: 0,
        borderRadius: size * 0.28,
        backgroundColor: \`light-dark(oklch(0.52 0.12 \${hue}), oklch(0.8 0.1 \${hue}))\`,
      }}>
      <path
        d={SHAPES[item.id % SHAPES.length]}
        fill="none"
        stroke="var(--logo-ink)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(4.2 4.2) scale(0.65)"
      />
    </svg>
  );
}

function across(day: number): string {
  return \`\${(day / TODAY) * 100}%\`;
}

function Lane({item}: {item: Application}) {
  const isOver = stageOf(item) === 'closed';
  const isQuiet = !isOver && TODAY - item.heard >= QUIET;
  return (
    <span aria-hidden="true" {...stylex.props(s.lane)}>
      {item.steps.map(([stage, from], i) => {
        const to = i + 1 < item.steps.length ? item.steps[i + 1][1] : item.heard;
        if (stage === 'closed') return null;
        return (
          <span
            key={stage}
            {...stylex.props(s.run, i === 0 && s.runFirst)}
            style={{
              left: across(from),
              width: \`calc(\${across(Math.max(to - from, 0))} + \${i + 1 === item.steps.length ? 0 : 1}px)\`,
              backgroundColor: isOver ? 'var(--stage-closed)' : \`var(--stage-\${stage})\`,
            }}
          />
        );
      })}
      {!isOver && item.heard < TODAY && (
        <span
          {...stylex.props(s.tail, isQuiet && s.tailQuiet)}
          style={{left: across(item.heard), right: 0}}
        />
      )}
      <span
        {...stylex.props(s.dot)}
        style={{
          left: across(item.heard),
          backgroundColor: isOver
            ? 'var(--stage-closed)'
            : isQuiet
              ? 'var(--quiet)'
              : \`var(--stage-\${stageOf(item)})\`,
        }}
      />
    </span>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #121118)',
  '--color-background-body': 'light-dark(#F0EFF6, #0A090E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1B26)',
  '--color-accent': 'light-dark(#4B3BB8, #B4A8FF)',
  '--color-text-accent': 'light-dark(#4B3BB8, #B4A8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17122F)',
  '--color-accent-muted': 'light-dark(#ECE9FB, #2D2750)',
  '--stage-applied': 'light-dark(#CBC5EE, #453E70)',
  '--stage-screen': 'light-dark(#9A8DE2, #7466C4)',
  '--stage-onsite': 'light-dark(#5F4DCB, #A89BFA)',
  '--stage-offer': 'light-dark(#12875A, #4FD49B)',
  '--stage-closed': 'light-dark(#C6C6CF, #4A4957)',
  '--offer-soft': 'light-dark(#E4F4EC, #16322A)',
  '--offer-text': 'light-dark(#0A6341, #7CE3B6)',
  '--quiet': 'light-dark(#C4570C, #FF9B57)',
  '--quiet-text': 'light-dark(#A14404, #FFAC74)',
  '--logo-ink': 'light-dark(#FFFFFF, #14131A)',
} as CSSProperties;

/** Sheets are as wide as the column, on a desktop too. */
const SHEET: CSSProperties = {maxWidth: 430};

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(6px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '28px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  undo: {
    position: 'absolute',
    insetInline: '16px',
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '26px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
  },
  undoButton: {
    minHeight: '44px',
    paddingInline: '14px',
    fontSize: '15px',
    fontWeight: 700,
  },
});

const s = stylex.create({
  stages: {display: 'flex', gap: '4px', marginBlockStart: '18px'},
  stage: {
    display: 'grid',
    alignContent: 'start',
    gap: '6px',
    minWidth: '50px',
    flexBasis: '0px',
    minHeight: '56px',
    borderRadius: '8px',
    transitionProperty: 'flex-grow, opacity',
    transitionDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  stageFade: {opacity: 0.38},
  bar: {height: '12px', borderRadius: '6px'},
  count: {display: 'flex', flexDirection: 'column', fontSize: '13px', lineHeight: '17px'},
  countNumber: {
    fontSize: '19px',
    lineHeight: '23px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  offers: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
    marginBlockStart: '20px',
  },
  offer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    padding: '14px',
    borderRadius: '18px',
    backgroundColor: 'var(--offer-soft)',
  },
  pay: {
    display: 'block',
    fontSize: '23px',
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  offerNote: {fontSize: '14px', lineHeight: '19px', color: 'var(--offer-text)'},
  axis: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    height: '30px',
    marginBlockStart: '22px',
    marginInline: '-20px',
    paddingInline: '20px',
    backgroundColor: 'var(--canvas)',
    fontSize: '13px',
    lineHeight: '30px',
    color: 'var(--color-text-secondary)',
  },
  axisInner: {position: 'relative', height: '100%'},
  month: {position: 'absolute', top: 0},
  now: {
    position: 'absolute',
    right: 0,
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--canvas)',
    paddingInlineStart: '8px',
  },
  group: {marginBlockStart: '14px', marginBlockEnd: '22px'},
  item: {
    display: 'block',
    width: '100%',
    paddingBlock: '11px 13px',
    borderRadius: '12px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    boxShadow: {default: 'none', ':hover': '0 0 0 8px var(--color-overlay-hover)'},
  },
  line: {display: 'flex', alignItems: 'baseline', gap: '10px'},
  quiet: {color: 'var(--quiet-text)', fontWeight: 600},
  lane: {
    position: 'relative',
    display: 'block',
    height: '12px',
    marginBlockStart: '9px',
  },
  run: {position: 'absolute', top: '3px', height: '6px'},
  runFirst: {borderStartStartRadius: '3px', borderEndStartRadius: '3px'},
  tail: {
    position: 'absolute',
    top: '5px',
    height: '0px',
    borderBlockStartWidth: '2px',
    borderBlockStartStyle: 'dotted',
    borderBlockStartColor: 'var(--color-border-emphasized)',
  },
  tailQuiet: {borderBlockStartColor: 'var(--quiet)'},
  dot: {
    position: 'absolute',
    top: 0,
    width: '12px',
    height: '12px',
    marginInlineStart: '-6px',
    borderRadius: '6px',
    boxShadow: '0 0 0 2px var(--canvas)',
  },
  empty: {paddingBlock: '40px', textAlign: 'center'},
  path: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px'},
  step: {
    display: 'grid',
    justifyItems: 'center',
    gap: '6px',
    minHeight: '64px',
    paddingBlock: '8px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 600,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  stepMark: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  stepOn: {backgroundColor: 'var(--color-accent-muted)'},
  history: {display: 'grid', gridTemplateColumns: '72px 1fr', rowGap: '8px', margin: 0},
  pairButtons: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
});

// ============= PAGE =============

/** What just happened, with one way back. Leaves by itself after six seconds. */
function UndoBar({
  notice,
  bottom,
  onUndo,
  onDone,
}: {
  notice: {id: number; text: string} | null;
  bottom: number;
  onUndo: () => void;
  onDone: () => void;
}) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => done.current(), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <div role="status">
      {notice && (
        <div {...stylex.props(shell.undo)} style={{bottom}}>
          <span {...stylex.props(shell.grow)}>{notice.text}</span>
          <button type="button" onClick={onUndo} {...stylex.props(shell.tap, shell.undoButton)}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

export default function MobileApplicationPipeline() {
  const [items, setItems] = useState(START);
  const [filter, setFilter] = useState<Stage | null>(null);
  const [openId, setOpenId] = useState(1);
  const [sheet, setSheet] = useState<'item' | 'add' | null>(null);
  const [draft, setDraft] = useState({company: '', role: ''});
  const [hasTried, setHasTried] = useState(false);
  const [notice, setNotice] = useState<{id: number; text: string; back: Application[]} | null>(
    null,
  );

  const change = (next: Application[], text: string) => {
    setNotice(before => ({id: (before?.id ?? 0) + 1, text, back: items}));
    setItems(next);
  };
  const patch = (item: Application, more: Partial<Application>, text: string) =>
    change(
      items.map(each => (each.id === item.id ? {...each, ...more} : each)),
      text,
    );
  const moveTo = (item: Application, stage: Stage) => {
    const kept = item.steps.filter(
      ([each]) =>
        each !== stage &&
        (stage === 'closed' ||
          STAGES.findIndex(one => one.id === each) < STAGES.findIndex(one => one.id === stage)),
    );
    patch(
      item,
      {steps: [...kept, [stage, TODAY]], heard: TODAY},
      stage === 'closed'
        ? \`\${item.company} closed\`
        : \`\${item.company} moved to \${STAGES.find(each => each.id === stage)!.name.toLowerCase()}\`,
    );
  };
  const open = (id: number) => {
    setOpenId(id);
    setSheet('item');
  };

  const counts = STAGES.map(stage => items.filter(item => stageOf(item) === stage.id).length);
  const offers = items.filter(item => stageOf(item) === 'offer');
  const quiet = items.filter(item => stageOf(item) !== 'closed' && TODAY - item.heard >= QUIET);
  const active = items.length - counts[4];
  const item = items.find(each => each.id === openId)!;
  const itemStage = stageOf(item);
  const nextStage = PATH[PATH.findIndex(each => each.id === itemStage) + 1];

  const words = ['One offer', 'Two offers', 'Three offers', 'Four offers'];
  const title =
    offers.length > 0
      ? \`\${words[offers.length - 1] ?? \`\${offers.length} offers\`} to answer\`
      : \`\${active} still going\`;

  const groups = [...STAGES.slice(0, 4).reverse(), STAGES[4]].filter(
    stage => (filter === null || filter === stage.id) && counts[STAGES.indexOf(stage)] > 0,
  );

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <header {...stylex.props(shell.header)} style={{paddingInline: 0, paddingBlockStart: 14}}>
            <div {...stylex.props(shell.grow)}>
              <Heading level={1} xstyle={shell.title}>
                {title}
              </Heading>
              <p aria-live="polite" {...stylex.props(shell.note)}>
                {quiet.length === 0
                  ? 'Everyone has been in touch lately.'
                  : \`\${quiet.length} of \${active} have gone quiet.\`}
              </p>
            </div>
            <IconButton
              label="Add an application"
              variant="primary"
              icon={<Icon icon={PlusIcon} size="md" />}
              onClick={() => {
                setHasTried(false);
                setDraft({company: '', role: ''});
                setSheet('add');
              }}
              xstyle={shell.round}
            />
          </header>

          <div role="group" aria-label="Show a stage" {...stylex.props(s.stages)}>
            {STAGES.map((stage, i) => (
              <button
                key={stage.id}
                type="button"
                aria-pressed={filter === stage.id}
                onClick={() => setFilter(filter === stage.id ? null : stage.id)}
                {...stylex.props(
                  shell.tap,
                  s.stage,
                  filter !== null && filter !== stage.id && s.stageFade,
                )}
                style={{flexGrow: counts[i]}}>
                <span
                  {...stylex.props(s.bar)}
                  style={{backgroundColor: \`var(--stage-\${stage.id})\`}}
                />
                <span {...stylex.props(s.count)}>
                  <span {...stylex.props(s.countNumber)}>{counts[i]}</span>
                  {stage.name}
                </span>
              </button>
            ))}
          </div>

          {offers.length > 0 && (filter === null || filter === 'offer') && (
            <div {...stylex.props(s.offers)}>
              {offers.map(offer => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => open(offer.id)}
                  {...stylex.props(shell.tap, s.offer)}>
                  <span {...stylex.props(shell.row)} style={{gap: 9}}>
                    <Logo item={offer} size={28} />
                    <span {...stylex.props(shell.strong, shell.clip)}>{offer.company}</span>
                  </span>
                  <span>
                    <span {...stylex.props(s.pay)}>{offer.pay ?? 'Ask for pay'}</span>
                    <span {...stylex.props(s.offerNote)}>
                      {offer.replyBy ? \`Reply by \${offer.replyBy}\` : 'No reply date yet'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div aria-hidden="true" {...stylex.props(s.axis)}>
            <div {...stylex.props(s.axisInner)}>
              {TICKS.map(([name, day]) => (
                <span key={name} {...stylex.props(s.month)} style={{left: across(day)}}>
                  {name}
                </span>
              ))}
              <span {...stylex.props(s.now)}>Today</span>
            </div>
          </div>

          {groups.length === 0 && (
            <div {...stylex.props(s.empty)}>
              <p {...stylex.props(shell.note)}>
                Nothing in {STAGES.find(stage => stage.id === filter)?.name.toLowerCase()} right
                now.
              </p>
              <Button
                label="Show everything"
                variant="ghost"
                xstyle={shell.cta}
                onClick={() => setFilter(null)}
              />
            </div>
          )}
          {groups.map(stage => (
            <section key={stage.id} {...stylex.props(s.group)}>
              <Heading level={2} xstyle={shell.h2}>
                {stage.name}
              </Heading>
              <ul {...stylex.props(shell.list)}>
                {items
                  .filter(each => stageOf(each) === stage.id)
                  .map(each => {
                    const isQuiet = stage.id !== 'closed' && TODAY - each.heard >= QUIET;
                    return (
                      <li key={each.id}>
                        <button
                          type="button"
                          onClick={() => open(each.id)}
                          {...stylex.props(shell.tap, s.item)}>
                          <span {...stylex.props(s.line)}>
                            <span {...stylex.props(shell.strong, shell.clip, shell.grow)}>
                              {each.company}
                            </span>
                            <span
                              {...stylex.props(shell.note, isQuiet && s.quiet)}
                              style={{whiteSpace: 'nowrap'}}>
                              {silence(each)}
                            </span>
                          </span>
                          <span {...stylex.props(shell.note, shell.clip)}>{each.role}</span>
                          <Lane item={each} />
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </main>

        <UndoBar
          notice={notice}
          bottom={20}
          onUndo={() => {
            if (notice) setItems(notice.back);
            setNotice(null);
          }}
          onDone={() => setNotice(null)}
        />
      </div>

      <BottomSheet
        isOpen={sheet === 'item'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label={item.company}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(shell.row)}>
            <Logo item={item} size={48} />
            <div {...stylex.props(shell.grow)}>
              <Heading level={2} xstyle={shell.h2}>
                {item.company}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {item.role}, {item.place.toLowerCase() === 'remote' ? 'remote' : item.place}
              </p>
            </div>
          </div>
          <div role="group" aria-label="Stage" {...stylex.props(s.path)}>
            {PATH.map(stage => {
              const step = item.steps.find(([each]) => each === stage.id);
              const isNow = itemStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  aria-pressed={isNow}
                  onClick={() => !isNow && moveTo(item, stage.id)}
                  {...stylex.props(shell.tap, s.step, isNow && s.stepOn)}>
                  <span
                    {...stylex.props(s.stepMark)}
                    style={
                      step && {
                        borderColor: \`var(--stage-\${stage.id})\`,
                        backgroundColor: \`var(--stage-\${stage.id})\`,
                        color: stage.id === 'applied' ? 'inherit' : 'var(--logo-ink)',
                      }
                    }>
                    {step && <Icon icon={CheckIcon} size="xsm" />}
                  </span>
                  {stage.name}
                </button>
              );
            })}
          </div>
          <dl {...stylex.props(s.history)}>
            {[...item.steps].reverse().map(([stage, day]) => (
              <div key={stage} style={{display: 'contents'}}>
                <dt {...stylex.props(shell.note)}>{dateOf(day)}</dt>
                <dd {...stylex.props(shell.body)}>
                  {
                    {
                      applied: 'You applied',
                      screen: 'First call',
                      onsite: 'Invited onsite',
                      offer: item.pay ? \`Offered \${item.pay}\` : 'Made an offer',
                      closed: 'Closed',
                    }[stage]
                  }
                </dd>
              </div>
            ))}
          </dl>
          <p {...stylex.props(shell.body)}>
            {itemStage === 'closed'
              ? 'This one is over. Pick a stage to open it again.'
              : TODAY - item.heard >= QUIET
                ? \`No word for \${TODAY - item.heard} days. A short note is fair now.\`
                : item.replyBy && itemStage === 'offer'
                  ? \`They want an answer by \${item.replyBy}.\`
                  : \`Last contact: \${silence(item).toLowerCase()}.\`}
          </p>
          {itemStage !== 'closed' && (
            <>
              <Button
                label={
                  item.heard === TODAY && nextStage
                    ? \`Move to \${nextStage.name.toLowerCase()}\`
                    : 'We were in touch today'
                }
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                isDisabled={item.heard === TODAY && !nextStage}
                onClick={() => {
                  if (item.heard === TODAY && nextStage) moveTo(item, nextStage.id);
                  else patch(item, {heard: TODAY}, \`\${item.company} is up to date\`);
                  setSheet(null);
                }}
              />
              <Button
                label="Close this application"
                variant="ghost"
                width="100%"
                xstyle={shell.cta}
                onClick={() => {
                  moveTo(item, 'closed');
                  setSheet(null);
                }}
              />
            </>
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'add'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Add an application"
        height="hug"
        padding={5}
        style={SHEET}>
        <form
          {...stylex.props(shell.sheetBody)}
          onSubmit={event => {
            event.preventDefault();
            setHasTried(true);
            if (!draft.company.trim() || !draft.role.trim()) return;
            const id = Math.max(...items.map(each => each.id)) + 1;
            change(
              [
                application(
                  id,
                  draft.company.trim(),
                  draft.role.trim(),
                  'Remote',
                  [['applied', TODAY]],
                  TODAY,
                ),
                ...items,
              ],
              \`\${draft.company.trim()} added\`,
            );
            setFilter(null);
            setSheet(null);
          }}>
          <Heading level={2} xstyle={shell.h2}>
            Where did you apply?
          </Heading>
          <TextInput
            label="Company"
            size="lg"
            value={draft.company}
            onChange={company => setDraft(all => ({...all, company}))}
            status={
              hasTried && !draft.company.trim()
                ? {type: 'error', message: 'Add the company name'}
                : undefined
            }
          />
          <TextInput
            label="Role"
            size="lg"
            value={draft.role}
            onChange={role => setDraft(all => ({...all, role}))}
            status={
              hasTried && !draft.role.trim() ? {type: 'error', message: 'Add the role'} : undefined
            }
          />
          <Button label="Add it" type="submit" variant="primary" width="100%" xstyle={shell.cta} />
        </form>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};