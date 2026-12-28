var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sotto: turning topics down, shown as this morning's front page.
 *
 * Frame: header with how much is left to read | the front page, one block per topic
 * | what is being kept quiet | dock, only when there is something to undo.
 *
 * A block is as big as its share of today's stories, so the loudest topic is
 * plainly the loudest. Quieting one folds it to a strip and the page gets shorter.
 * You see what the silence costs and what it buys. Every quiet topic has an end.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, newsprint for the page, one ink color per
 * topic. In dark mode the page is printed on dark stock.
 *
 * Fixture policy: 49 fixed stories in eight topics. No clock is read.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, ChevronRightIcon, MoonIcon} from 'lucide-react';

// ============= DATA =============

type TopicId = 'nba' | 'layoffs' | 'climate' | 'local' | 'crypto' | 'markets' | 'science' | 'polls';
type Topic = {
  id: TopicId;
  name: string;
  stories: number;
  headlines: string[];
  /** A length that belongs to the story itself. */
  untilOver: string;
  art?: ReactNode;
};

const TOPICS: Record<TopicId, Topic> = {
  nba: {
    id: 'nba',
    name: 'NBA playoffs',
    stories: 14,
    headlines: ['Knicks steal game five at the buzzer', 'Is this the end of the zone defense?', 'Eleven quotes from the locker room'],
    untilOver: 'Until the finals end, June 22',
    art: (
      <svg viewBox="0 0 160 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="160" height="92" fill="var(--nba)" />
        <path d="M0 74H160V92H0Z" fill="#000" opacity="0.18" />
        <rect x="96" y="6" width="58" height="42" rx="3" fill="#FFF6E6" />
        <rect x="113" y="20" width="24" height="18" fill="none" stroke="var(--nba)" strokeWidth="3" />
        <path d="M106 48H144" stroke="#D8432B" strokeWidth="5" strokeLinecap="round" />
        <path d="M109 50L116 72H134L141 50M118 50L123 72M132 50L127 72M112 60H138" fill="none" stroke="#FFF6E6" strokeWidth="2" />
        <g transform="translate(52 40) rotate(-18)">
          <circle r="25" fill="#F08A3C" />
          <path d="M-25 0H25M0 -25V25M-18 -17Q-4 0 -18 17M18 -17Q4 0 18 17" fill="none" stroke="#5B2A10" strokeWidth="2.600" />
        </g>
      </svg>
    ),
  },
  layoffs: {
    id: 'layoffs',
    name: 'Layoffs',
    stories: 6,
    headlines: ['Two more firms trim their teams', 'What severance really covers', 'The memo everyone is sharing'],
    untilOver: 'Until earnings season ends, August 7',
  },
  climate: {
    id: 'climate',
    name: 'Climate',
    stories: 5,
    headlines: ['A wetter summer than forecast', 'The reef that came back', 'City trees, counted at last'],
    untilOver: 'Until the summit ends, July 11',
  },
  local: {
    id: 'local',
    name: 'Around town',
    stories: 8,
    headlines: ['The ferry is running again', 'Night market moves to Pine Street', 'Library adds Sunday hours'],
    untilOver: 'Until the street fair is over, June 28',
    art: (
      <svg viewBox="0 0 160 54" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="160" height="54" fill="var(--local)" />
        <circle cx="132" cy="14" r="8" fill="#FFE9A8" />
        <path d="M0 40Q10 34 20 40T40 40T60 40T80 40T100 40T120 40T140 40T160 40V54H0Z" fill="#FFF6E6" opacity="0.45" />
        <path d="M30 32H122L112 44H40Z" fill="#FFF6E6" />
        <path d="M46 20H104V32H46Z" fill="#FFF6E6" />
        <path d="M52 24H60V29H52ZM66 24H74V29H66ZM80 24H88V29H80ZM92 24H99V29H92Z" fill="var(--local)" />
        <path d="M68 20V9H78V20Z" fill="#D8432B" />
      </svg>
    ),
  },
  crypto: {
    id: 'crypto',
    name: 'Crypto',
    stories: 5,
    headlines: ['Coin falls, then rises, then falls', 'A wallet nobody can open', 'The token named after a dog'],
    untilOver: 'Until the hearing ends, July 2',
  },
  markets: {
    id: 'markets',
    name: 'Markets',
    stories: 4,
    headlines: ['Rates hold for a third month', 'Copper has a very good week', 'Your savings account, explained'],
    untilOver: 'Until the rate decision, July 15',
  },
  science: {
    id: 'science',
    name: 'Science',
    stories: 4,
    headlines: ['Octopuses may dream after all', 'New moon photos, much sharper', 'A cheaper test for iron'],
    untilOver: 'Until the launch, June 30',
  },
  polls: {
    id: 'polls',
    name: 'Election polls',
    stories: 3,
    headlines: ['Too close, again', 'Who answers pollsters now?', 'One county to watch'],
    untilOver: 'Until election day, November 3',
  },
};

const COLUMNS: TopicId[][] = [
  ['nba', 'layoffs', 'climate'],
  ['local', 'crypto', 'markets', 'science', 'polls'],
];
const ALL = COLUMNS.flat();
const TOTAL = ALL.reduce((all, id) => all + TOPICS[id].stories, 0);

type Quiet = {length: string; left: string; share: number};
type Quiets = Partial<Record<TopicId, Quiet>>;

const LENGTHS = [
  {name: 'Until tonight, 9 PM', left: 'until 9 PM'},
  {name: 'For a day', left: 'for 24 hours'},
  {name: 'For a week', left: 'for 7 days'},
];

const FIRST_QUIETS: Quiets = {
  layoffs: {length: 'For a week', left: 'for 4 days', share: 0.57},
  crypto: {length: 'For a day', left: 'for 6 hours', share: 0.25},
};

// ============= FRONT PAGE =============

const TALL = 17.2;
const FOLDED = 50;

function Block({topic, quiet, onOpen}: {topic: Topic; quiet?: Quiet; onOpen: () => void}) {
  const isQuiet = quiet != null;
  const isBig = topic.art != null;
  return (
    <button
      type="button"
      aria-label={\`\${topic.name}, \${topic.stories} stories\${isQuiet ? \`, quiet \${quiet.left}\` : ''}. Change\`}
      onClick={onOpen}
      {...stylex.props(shell.tap, s.block, isQuiet && s.blockQuiet)}
      style={{height: isQuiet ? FOLDED : Math.max(FOLDED + 4, topic.stories * TALL)}}>
      {isQuiet ? (
        <>
          <Icon icon={MoonIcon} size="sm" color="inherit" />
          <span {...stylex.props(shell.grow)}>
            <span {...stylex.props(s.quietName)}>{topic.name}</span>
            <span {...stylex.props(s.quietLeft)}>{quiet.left}</span>
          </span>
        </>
      ) : (
        <>
          <span {...stylex.props(s.topicLine)} style={{color: \`var(--\${topic.id})\`}}>
            <span {...stylex.props(shell.grow)}>{topic.name}</span>
            <span {...stylex.props(shell.num)}>{topic.stories}</span>
          </span>
          {isBig && <span {...stylex.props(s.art)}>{topic.art}</span>}
          <span {...stylex.props(s.headline, topic.id === 'nba' && s.headlineBig)}>{topic.headlines[0]}</span>
        </>
      )}
    </button>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#ECE8E0, #0D0D10)',
  '--color-background-body': 'light-dark(#DAD5CA, #060608)',
  '--color-background-muted': 'light-dark(rgba(40,32,20,.08), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(40,32,20,.1), rgba(255,255,255,.14))',
  '--color-text-secondary': 'light-dark(#5E584D, #ADA9B5)',
  '--color-border': 'light-dark(rgba(40,32,20,.18), rgba(255,255,255,.16))',
  '--color-accent': 'light-dark(#4A2FA8, #B9A6FF)',
  '--color-text-accent': 'light-dark(#4A2FA8, #B9A6FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A0F45)',
  '--color-accent-muted': 'light-dark(#E6DFFA, #2E2654)',
  '--sheet': 'light-dark(#FFFDF7, #1C1B21)',
  '--rule': 'light-dark(#221D16, #5B5766)',
  '--quiet': 'light-dark(#E6E0F5, #2A2540)',
  '--quiet-ink': 'light-dark(#3E2C80, #CFC2FF)',
  '--nba': 'light-dark(#1F4E8C, #8FBBF2)',
  '--layoffs': 'light-dark(#8A3B2A, #F0A48F)',
  '--climate': 'light-dark(#2C6B45, #86D3A2)',
  '--local': 'light-dark(#0F6A78, #7CCFDD)',
  '--crypto': 'light-dark(#8A5A00, #EBC066)',
  '--markets': 'light-dark(#3B5563, #A9C3D1)',
  '--science': 'light-dark(#6B3FA0, #CBA9F5)',
  '--polls': 'light-dark(#A32A4B, #F59AB3)',
  '--toast': 'light-dark(#221D2F, #EDE8FB)',
  '--toast-ink': 'light-dark(#FFFFFF, #1A0F45)',
} as unknown as CSSProperties;

const PRINT = '"Iowan Old Style", "Charter", "Source Serif 4", Georgia, serif';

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
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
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
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  undo: {
    position: 'absolute',
    zIndex: 5,
    insetInline: '16px',
    insetBlockEnd: 'calc(100% + 12px)',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    fontSize: '15px',
    lineHeight: '20px',
    color: 'var(--toast-ink)',
    backgroundColor: 'var(--toast)',
    boxShadow: 'var(--shadow-high)',
  },
  undoTap: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontSize: '15px',
    fontWeight: 700,
  },
});

const s = stylex.create({
  count: {display: 'block', fontSize: '26px', lineHeight: '31px', fontWeight: 700, letterSpacing: '-0.02em'},
  head: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '12px',
    paddingInline: '20px',
    paddingBlockStart: 'max(14px, env(safe-area-inset-top))',
    paddingBlockEnd: '14px',
  },
  hidden: {paddingBlockEnd: '4px', textAlign: 'end'},
  page: {
    marginInline: '14px',
    paddingInline: '14px',
    paddingBlockStart: '12px',
    paddingBlockEnd: '14px',
    backgroundColor: 'var(--sheet)',
    boxShadow: 'var(--shadow-med)',
  },
  masthead: {
    textAlign: 'center',
    fontFamily: PRINT,
    fontSize: '30px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  dateline: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: '6px',
    paddingBlock: '4px',
    fontFamily: PRINT,
    fontSize: '14px',
    lineHeight: '18px',
    borderBlockStartWidth: '3px',
    borderBlockStartStyle: 'double',
    borderBlockStartColor: 'var(--rule)',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--rule)',
  },
  columns: {display: 'grid', gridTemplateColumns: '180fr 174fr', columnGap: '17px'},
  column: {position: 'relative', minWidth: 0},
  columnRule: {
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: '-9px',
      insetBlock: '10px 0',
      width: '1px',
      backgroundColor: 'var(--rule)',
      opacity: 0.45,
    },
  },
  block: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    boxSizing: 'border-box',
    width: '100%',
    paddingBlockStart: '8px',
    overflow: 'hidden',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    transitionProperty: 'height, background-color',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.7,.2,1)',
  },
  blockQuiet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: '9px',
    paddingBlockStart: '0px',
    paddingInline: '10px',
    borderBlockEndWidth: '0px',
    borderRadius: '10px',
    marginBlock: '6px',
    color: 'var(--quiet-ink)',
    backgroundColor: 'var(--quiet)',
  },
  quietName: {display: 'block', fontSize: '15px', lineHeight: '19px', fontWeight: 700, whiteSpace: 'nowrap'},
  quietLeft: {display: 'block', fontSize: '13px', lineHeight: '17px', whiteSpace: 'nowrap'},
  topicLine: {display: 'flex', flexShrink: 0, alignItems: 'baseline', gap: '6px', fontSize: '14px', lineHeight: '18px', fontWeight: 700},
  headline: {fontFamily: PRINT, fontSize: '16px', lineHeight: '19px', fontWeight: 600, textWrap: 'balance'},
  headlineBig: {fontSize: '25px', lineHeight: '27px', fontWeight: 700, letterSpacing: '-0.015em'},
  art: {display: 'flex', flexGrow: 1, flexBasis: 0, minHeight: 0, marginBlock: '3px', overflow: 'hidden', borderRadius: '3px'},
  quiets: {paddingInline: '20px', paddingBlockStart: '24px', paddingBlockEnd: '28px'},
  quietRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '68px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  quietTitle: {marginBlockEnd: '10px'},
  headlines: {margin: 0, padding: 0, listStyleType: 'none', fontFamily: PRINT, fontSize: '18px', lineHeight: '24px'},
  options: {display: 'flex', flexDirection: 'column'},
  option: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    minHeight: '50px',
    marginInline: '-10px',
    paddingInline: '10px',
    borderRadius: '14px',
    fontSize: '16px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  optionOn: {fontWeight: 600, color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)'},
  anchor: {position: 'relative', flexShrink: 0, height: 0},
});

function Moon({share}: {share: number}) {
  const around = 2 * Math.PI * 16;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill="none" stroke="var(--color-background-muted)" strokeWidth="5" />
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={\`\${share * around} \${around}\`}
        transform="rotate(-90 20 20)"
      />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileTopicMuteManager() {
  const [quiets, setQuiets] = useState(FIRST_QUIETS);
  const [openId, setOpenId] = useState<TopicId>('nba');
  const [isOpen, setIsOpen] = useState(false);
  const [undo, setUndo] = useState<{text: string; quiets: Quiets}>();

  const quietIds = ALL.filter(id => quiets[id]);
  const hidden = quietIds.reduce((all, id) => all + TOPICS[id].stories, 0);
  const left = TOTAL - hidden;
  const topic = TOPICS[openId];
  const quiet = quiets[openId];

  const open = (id: TopicId) => {
    setOpenId(id);
    setIsOpen(true);
  };
  const hush = (length: string, text: string) => {
    setUndo({text: \`Quiet on \${topic.name}\`, quiets});
    setQuiets({...quiets, [openId]: {length, left: text, share: 1}});
    setIsOpen(false);
  };
  const bringBack = () => {
    setUndo({text: \`\${topic.name}, back on the page\`, quiets});
    const next = {...quiets};
    delete next[openId];
    setQuiets(next);
    setIsOpen(false);
  };
  const lengths = [...LENGTHS, {name: topic.untilOver, left: topic.untilOver.replace(/^Until .*, (\\w+ \\d+)$/, 'until $1')}];

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <header {...stylex.props(s.head)}>
            <Heading level={1} xstyle={shell.grow} style={{margin: 0}}>
              <span aria-live="polite" {...stylex.props(s.count, shell.num)}>
                {left} stories today
              </span>
            </Heading>
            <span {...stylex.props(shell.body, s.hidden)}>{hidden === 0 ? 'All of them' : \`\${hidden} kept quiet\`}</span>
          </header>

          <section aria-label="Front page" {...stylex.props(s.page)}>
            <div {...stylex.props(s.masthead)}>The Morning Sotto</div>
            <div {...stylex.props(s.dateline)}>
              <span>Tuesday, June 9</span>
              <span>{Math.max(1, Math.round(left * 0.6))} minutes to read</span>
            </div>
            <div {...stylex.props(s.columns)}>
              {COLUMNS.map((ids, index) => (
                <div key={ids[0]} {...stylex.props(s.column, index === 1 && s.columnRule)}>
                  {ids.map(id => (
                    <Block key={id} topic={TOPICS[id]} quiet={quiets[id]} onOpen={() => open(id)} />
                  ))}
                </div>
              ))}
            </div>
          </section>

          <section {...stylex.props(s.quiets)}>
            <Heading level={2} xstyle={[shell.section, s.quietTitle]}>
              {quietIds.length === 0 ? 'Nothing is quiet' : 'Kept quiet for now'}
            </Heading>
            {quietIds.length === 0 && <p {...stylex.props(shell.body)}>Tap a topic on the page to turn it down.</p>}
            {quietIds.map(id => {
              const each = quiets[id];
              return each ? (
                <button key={id} type="button" onClick={() => open(id)} {...stylex.props(shell.tap, s.quietRow)}>
                  <Moon share={each.share} />
                  <span {...stylex.props(shell.grow)}>
                    <span {...stylex.props(shell.strong)}>{TOPICS[id].name}</span>
                    <br />
                    <span {...stylex.props(shell.note)}>
                      {TOPICS[id].stories} a day, quiet {each.left}
                    </span>
                  </span>
                  <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                </button>
              ) : null;
            })}
          </section>
        </main>

        {undo && (
          <div {...stylex.props(s.anchor)}>
            <div role="status" {...stylex.props(shell.undo)}>
              <span {...stylex.props(shell.grow)}>{undo.text}</span>
              <button
                type="button"
                onClick={() => {
                  setQuiets(undo.quiets);
                  setUndo(undefined);
                }}
                {...stylex.props(shell.tap, shell.undoTap)}>
                Undo
              </button>
            </div>
          </div>
        )}
      </div>

      <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label={topic.name} height="hug" padding={5} style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {quiet ? \`Quiet on \${topic.name}\` : \`Quiet \${topic.name}?\`}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {topic.stories} of today’s {TOTAL} stories, like these
            </p>
          </div>
          <ul {...stylex.props(s.headlines)}>
            {topic.headlines.map(line => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div role="radiogroup" aria-label="How long" {...stylex.props(s.options)}>
            {lengths.map(length => {
              const isOn = quiet?.length === length.name;
              return (
                <button
                  key={length.name}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  onClick={() => hush(length.name, length.left)}
                  {...stylex.props(shell.tap, s.option, isOn && s.optionOn)}>
                  {length.name}
                  {isOn && <Icon icon={CheckIcon} size="sm" />}
                </button>
              );
            })}
          </div>
          {quiet && <Button label="Let it back in" variant="primary" width="100%" xstyle={shell.cta} onClick={bringBack} />}
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};