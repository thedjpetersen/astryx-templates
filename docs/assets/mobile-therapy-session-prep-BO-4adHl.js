var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tether: getting ready for a therapy session. A week of moments sits on one
 * thread; you pull a few of them into the fifty minutes you have.
 *
 * Frame: header with the appointment | the week as a thread, a bead per moment |
 * the moment you are on | the fifty minutes, drawn to scale | dock.
 *
 * The session is the budget. Topics are as tall as they are long, and they start
 * at real times, so it is obvious when there is no room for one more. Adding a
 * topic to a full session borrows ten minutes from the longest one.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one hue per feeling, the same on the thread and
 * in the session.
 *
 * Fixture policy: one fixed week, June 30 to July 6. No clock is read.
 */

import {useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowUpIcon, CheckIcon, MinusIcon, PlusIcon, Trash2Icon} from 'lucide-react';

// ============= DATA =============

type Feeling = 'anxious' | 'calm' | 'drained' | 'frustrated' | 'proud';
type Moment = {id: string; day: number; hour: number; feeling: Feeling; mood: number; title: string; note: string};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const MOMENTS: Moment[] = [
  {id: 'a1', day: 0, hour: 8.2, feeling: 'calm', mood: 1, title: 'Slept through', note: 'Seven hours. First time since May.'},
  {id: 'a2', day: 0, hour: 13.5, feeling: 'anxious', mood: -1, title: 'Invite with no title', note: 'Spent an hour guessing what the meeting was about. It was the offsite.'},
  {id: 'a3', day: 0, hour: 21, feeling: 'drained', mood: -1.4, title: 'Too tired to cook', note: 'Cereal over the sink. Did not call Sam back.'},
  {id: 'b1', day: 1, hour: 10, feeling: 'proud', mood: 2, title: 'Said no to the extra shift', note: 'No long excuse this time. Just no, and thanks for asking.'},
  {id: 'b2', day: 1, hour: 18.7, feeling: 'calm', mood: 1.2, title: 'Walk by the river', note: 'Left the phone at home.'},
  {id: 'c1', day: 2, hour: 7.8, feeling: 'anxious', mood: -0.8, title: 'Woke up at four', note: 'Running through the whole day before it started.'},
  {id: 'c2', day: 2, hour: 11.3, feeling: 'frustrated', mood: -1.8, title: 'Talked over in standup', note: 'I had the answer. I went quiet, and I was angry at myself all afternoon.'},
  {id: 'c3', day: 2, hour: 15, feeling: 'drained', mood: -1.2, title: 'Hid in the stairwell', note: 'Ten minutes with nobody asking me anything.'},
  {id: 'c4', day: 2, hour: 20.5, feeling: 'calm', mood: 0.3, title: 'Bath, no podcast', note: 'Quiet was fine, for once.'},
  {id: 'd1', day: 3, hour: 9.3, feeling: 'calm', mood: 1, title: 'Good first coffee', note: 'Sat outside and did not rush it.'},
  {id: 'e1', day: 4, hour: 8.7, feeling: 'anxious', mood: -0.9, title: 'Checked email in bed', note: 'Told myself I would not.'},
  {id: 'e2', day: 4, hour: 14.2, feeling: 'frustrated', mood: -1.3, title: 'Redid the slides again', note: 'Third time. Nobody asked for it.'},
  {id: 'e3', day: 4, hour: 19.5, feeling: 'calm', mood: 1.1, title: 'Dinner with Sam', note: 'Told them about the standup thing. They got it.'},
  {id: 'f1', day: 5, hour: 11, feeling: 'proud', mood: 1.9, title: 'Cooked for six', note: 'Burned the rice. Laughed about it.'},
  {id: 'f2', day: 5, hour: 16.8, feeling: 'anxious', mood: -2, title: 'The call with Mom', note: 'She asked when I am moving back. I said soon, which is not true, and my chest was tight until midnight.'},
  {id: 'g1', day: 6, hour: 10.5, feeling: 'drained', mood: -1, title: 'Cancelled on Priya', note: 'Said I had a cold.'},
  {id: 'g2', day: 6, hour: 21, feeling: 'anxious', mood: -1.5, title: 'Sunday night again', note: 'Laid out clothes, packed lunch, still could not settle.'},
];

type Topic = {id: string; feeling: Feeling | 'last'; title: string; minutes: number; want: string};

const WANTS = ['Just say it out loud', 'Work out why', 'Leave with a plan'];

const TOPICS: Topic[] = [
  {id: 'f2', feeling: 'anxious', title: 'The call with Mom', minutes: 20, want: WANTS[1]},
  {id: 'c2', feeling: 'frustrated', title: 'Talked over in standup', minutes: 10, want: WANTS[2]},
  {id: 'last', feeling: 'last', title: 'Sleep routine, from last time', minutes: 10, want: WANTS[2]},
];

const SESSION = 50;
const START = 16 * 60 + 30;

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function when(moment: Moment): string {
  const minutes = Math.round((moment.hour * 60) / 5) * 5;
  return \`\${DAYS[moment.day]}, \${clock(minutes)} \${moment.hour < 12 ? 'AM' : 'PM'}\`;
}

// ============= THREAD =============

const CHART = {width: 390, height: 206, left: 20, right: 20, mid: 104, unit: 40};

function pointOf(moment: Moment): [number, number] {
  const share = (moment.day + (moment.hour - 6) / 18) / 7;
  return [CHART.left + share * (CHART.width - CHART.left - CHART.right), CHART.mid - moment.mood * CHART.unit];
}

/** A smooth line through every bead. */
function threadPath(): string {
  const points: [number, number][] = [[-10, 110], ...MOMENTS.map(pointOf), [400, 96]];
  let path = \`M\${points[0][0]} \${points[0][1]}\`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nextX, nextY] = points[i + 1];
    const mid = (x + nextX) / 2;
    path += \`C\${mid} \${y} \${mid} \${nextY} \${nextX} \${nextY}\`;
  }
  return path;
}

const THREAD = threadPath();

function Thread({picked, inSession, onPick}: {picked: Moment; inSession: string[]; onPick: (id: string) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width) * CHART.width;
    const nearest = MOMENTS.reduce((best, each) =>
      Math.abs(pointOf(each)[0] - x) < Math.abs(pointOf(best)[0] - x) ? each : best,
    );
    onPick(nearest.id);
  };
  const index = MOMENTS.indexOf(picked);
  const [pickedX, pickedY] = pointOf(picked);
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Moments this week"
      aria-valuemin={1}
      aria-valuemax={MOMENTS.length}
      aria-valuenow={index + 1}
      aria-valuetext={\`\${when(picked)}, \${picked.title}, \${picked.feeling}\`}
      onKeyDown={event => {
        const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key];
        if (by == null) return;
        event.preventDefault();
        onPick(MOMENTS[Math.min(MOMENTS.length - 1, Math.max(0, index + by))].id);
      }}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
      }}
      {...stylex.props(shell.tap, s.week)}>
      <svg viewBox={\`0 0 \${CHART.width} \${CHART.height}\`} aria-hidden="true" {...stylex.props(s.weekArt)}>
        {DAYS.map((day, i) =>
          i % 2 === 0 ? null : <rect key={day} x={20 + i * 50} width="50" height={CHART.height} fill="var(--stripe)" />,
        )}
        <path d={\`M0 \${CHART.mid}H390\`} stroke="var(--color-border-emphasized)" strokeWidth="1" strokeDasharray="2 5" />
        <path d={THREAD} fill="none" stroke="var(--thread)" strokeWidth="3" />
        <path d={\`M\${pickedX} \${pickedY}V\${CHART.height}\`} stroke="var(--color-text-primary)" strokeWidth="2" />
        {MOMENTS.map(moment => {
          const [x, y] = pointOf(moment);
          const isPicked = moment.id === picked.id;
          const isIn = inSession.includes(moment.id);
          return (
            <g key={moment.id}>
              {isPicked && <circle cx={x} cy={y} r="17" fill="var(--canvas)" stroke="var(--color-text-primary)" strokeWidth="2" />}
              <circle cx={x} cy={y} r={isPicked ? 12 : 8.5} fill={\`var(--\${moment.feeling})\`} stroke="var(--canvas)" strokeWidth={isPicked ? 0 : 2.5} />
              {isIn && (
                <path
                  d={\`M\${x - 3.6} \${y}L\${x - 0.8} \${y + 3}L\${x + 4} \${y - 3}\`}
                  fill="none"
                  stroke="var(--canvas)"
                  strokeWidth="2.400"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        })}
      </svg>
      <div aria-hidden="true" {...stylex.props(s.days)}>
        {DAYS.map((day, i) => (
          <span key={day} {...stylex.props(s.day, i === picked.day && s.dayOn)}>
            {day.slice(0, 3)}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0F1514)',
  '--color-background-body': 'light-dark(#E4EDEA, #070A0A)',
  '--color-background-muted': 'light-dark(rgba(10,60,50,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(10,60,50,.09), rgba(255,255,255,.14))',
  '--color-accent': 'light-dark(#125E52, #83D6C3)',
  '--color-text-accent': 'light-dark(#125E52, #83D6C3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #05241E)',
  '--color-accent-muted': 'light-dark(#DDF0EB, #1A3832)',
  '--sky': 'light-dark(#EAF4F1, #15201E)',
  '--stripe': 'light-dark(#DDEDE8, #1B2927)',
  '--thread': 'light-dark(#5F9F91, #5D9286)',
  '--anxious': 'light-dark(#7A52D1, #AE92F7)',
  '--calm': 'light-dark(#1C8C78, #52C9B1)',
  '--drained': 'light-dark(#5C7186, #97ABBF)',
  '--frustrated': 'light-dark(#D2482D, #FF8A6B)',
  '--proud': 'light-dark(#B97900, #F2BD45)',
  '--last': 'light-dark(#2F6FB5, #7FB6F2)',
} as unknown as CSSProperties;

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
    gap: '10px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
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
});

const TALL = 5.4;

const s = stylex.create({
  week: {touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none', backgroundColor: 'var(--sky)', outlineOffset: '-3px'},
  weekArt: {display: 'block', width: '100%', height: 'auto'},
  days: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    paddingInline: '5.13%',
    paddingBlock: '6px',
    backgroundColor: 'var(--canvas)',
  },
  day: {textAlign: 'center', fontSize: '14px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  dayOn: {fontWeight: 700, color: 'var(--color-text-primary)'},
  moment: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    minHeight: '178px',
    paddingInline: '20px',
    paddingBlockStart: '10px',
  },
  feeling: {fontWeight: 700, textTransform: 'capitalize'},
  noteText: {flexGrow: 1, paddingBlockStart: '6px', paddingBlockEnd: '12px'},
  bring: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    height: '44px',
    paddingInlineStart: '14px',
    paddingInlineEnd: '18px',
    borderRadius: '22px',
    fontSize: '16px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    backgroundColor: 'var(--color-accent-muted)',
  },
  session: {paddingInline: '20px', paddingBlockStart: '26px', paddingBlockEnd: '26px'},
  sessionTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockEnd: '10px'},
  slot: {position: 'relative', paddingInlineStart: '52px'},
  time: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: '-1px',
    fontSize: '15px',
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  block: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    boxSizing: 'border-box',
    height: 'calc(100% - 4px)',
    paddingInlineEnd: '5px',
    borderRadius: '14px',
    color: 'var(--canvas)',
    overflow: 'hidden',
    transitionProperty: 'height',
    transitionDuration: '220ms',
  },
  open: {
    display: 'flex',
    flexGrow: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    minWidth: 0,
    height: '100%',
    paddingInlineStart: '14px',
    paddingInlineEnd: '4px',
    outlineOffset: '-4px',
  },
  blockTitle: {fontSize: '16px', lineHeight: '20px', fontWeight: 700},
  blockWant: {fontSize: '14px', lineHeight: '18px'},
  blockStep: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(127,127,127,.25)'},
    opacity: {default: 1, ':disabled': 0.35},
  },
  minutes: {width: '24px', textAlign: 'center', fontSize: '18px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  spare: {
    display: 'flex',
    alignItems: 'center',
    boxSizing: 'border-box',
    height: 'calc(100% - 4px)',
    paddingInline: '14px',
    borderWidth: '1.5px',
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: '14px',
    fontSize: '15px',
    color: 'var(--color-text-secondary)',
  },
  end: {position: 'relative', height: '18px'},
  options: {display: 'flex', flexDirection: 'column'},
  option: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: '50px',
    marginInline: '-10px',
    paddingInline: '10px',
    borderRadius: '14px',
    fontSize: '16px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  optionOn: {fontWeight: 600, color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)'},
  pair: {display: 'flex', gap: '10px'},
  letter: {display: 'flex', flexDirection: 'column', gap: '16px', margin: 0, padding: 0, listStyleType: 'none'},
  letterRow: {display: 'grid', gridTemplateColumns: '46px 1fr', columnGap: '10px'},
  bar: {width: '46px', fontSize: '16px', lineHeight: '23px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
});

// ============= PAGE =============

export default function MobileTherapySessionPrep() {
  const [topics, setTopics] = useState(TOPICS);
  const [pickedId, setPickedId] = useState('g2');
  const [topicId, setTopicId] = useState<string>();
  const [isTopicOpen, setIsTopicOpen] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const picked = MOMENTS.find(moment => moment.id === pickedId) ?? MOMENTS[0];
  const used = topics.reduce((all, topic) => all + topic.minutes, 0);
  const free = SESSION - used;
  const longest = topics.reduce((most, topic) => Math.max(most, topic.minutes), 0);
  const isIn = topics.some(topic => topic.id === picked.id);
  const canAdd = free >= 10 || longest >= 20;
  const topic = topics.find(each => each.id === topicId);

  const change = (list: Topic[]) => {
    setTopics(list);
    setIsSent(false);
  };
  const patch = (id: string, part: Partial<Topic>) =>
    change(topics.map(each => (each.id === id ? {...each, ...part} : each)));
  const bring = () => {
    if (isIn) {
      change(topics.filter(each => each.id !== picked.id));
      return;
    }
    let owed = free >= 10 ? 0 : 10 - free;
    const made = topics.map(each => {
      if (owed === 0 || each.minutes !== longest) return each;
      const less = {...each, minutes: each.minutes - owed};
      owed = 0;
      return less;
    });
    change([...made, {id: picked.id, feeling: picked.feeling, title: picked.title, minutes: 10, want: WANTS[0]}]);
  };

  let running = START;
  const slots = topics.map(each => {
    const start = running;
    running += each.minutes;
    return {...each, start};
  });

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true">
            <path d="M2 20C10 20 8 6 15 6S20 20 28 20" fill="none" stroke="var(--color-accent)" strokeWidth="3.500" strokeLinecap="round" />
            <circle cx="15" cy="6" r="5" fill="var(--color-accent)" />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Thursday, 4:30 PM
          </Heading>
          <span {...stylex.props(shell.note)} style={{paddingInlineEnd: 10}}>
            Dr. Ruiz
          </span>
        </header>

        <main {...stylex.props(shell.scroll)}>
          <Thread picked={picked} inSession={topics.map(each => each.id)} onPick={setPickedId} />

          <section aria-live="polite" {...stylex.props(s.moment)}>
            <Heading level={2} xstyle={shell.section}>
              {picked.title}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {when(picked)}.{' '}
              <span {...stylex.props(s.feeling)} style={{color: \`var(--\${picked.feeling})\`}}>
                {picked.feeling}
              </span>
            </p>
            <p {...stylex.props(shell.body, s.noteText)}>{picked.note}</p>
            <button
              type="button"
              disabled={!isIn && !canAdd}
              onClick={bring}
              {...stylex.props(shell.tap, s.bring)}>
              <Icon icon={isIn ? CheckIcon : PlusIcon} size="sm" />
              {isIn ? 'In your session' : canAdd ? 'Bring this up' : 'Session is full'}
            </button>
          </section>

          <section {...stylex.props(s.session)}>
            <div {...stylex.props(s.sessionTop)}>
              <Heading level={2} xstyle={shell.section}>
                Your fifty minutes
              </Heading>
              <span {...stylex.props(shell.body, shell.num)}>{free === 0 ? 'Full' : \`\${free} open\`}</span>
            </div>
            {slots.map(slot => (
              <div key={slot.id} {...stylex.props(s.slot)} style={{height: slot.minutes * TALL}}>
                <span {...stylex.props(s.time)}>{clock(slot.start)}</span>
                <div {...stylex.props(s.block)} style={{backgroundColor: \`var(--\${slot.feeling})\`}}>
                  <button
                    type="button"
                    aria-label={\`\${slot.title}, \${slot.minutes} minutes. Edit\`}
                    onClick={() => {
                      setTopicId(slot.id);
                      setIsTopicOpen(true);
                    }}
                    {...stylex.props(shell.tap, s.open)}>
                    <span {...stylex.props(s.blockTitle)}>{slot.title}</span>
                    {slot.minutes >= 15 && <span {...stylex.props(s.blockWant)}>{slot.want}</span>}
                  </button>
                  <button
                    type="button"
                    aria-label={\`Less time for \${slot.title}\`}
                    disabled={slot.minutes <= 10}
                    onClick={() => patch(slot.id, {minutes: slot.minutes - 5})}
                    {...stylex.props(shell.tap, s.blockStep)}>
                    <Icon icon={MinusIcon} size="sm" color="inherit" />
                  </button>
                  <span {...stylex.props(s.minutes)}>{slot.minutes}</span>
                  <button
                    type="button"
                    aria-label={\`More time for \${slot.title}\`}
                    disabled={free < 5}
                    onClick={() => patch(slot.id, {minutes: slot.minutes + 5})}
                    {...stylex.props(shell.tap, s.blockStep)}>
                    <Icon icon={PlusIcon} size="sm" color="inherit" />
                  </button>
                </div>
              </div>
            ))}
            {free > 0 && (
              <div {...stylex.props(s.slot)} style={{height: free * TALL}}>
                <span {...stylex.props(s.time)}>{clock(running)}</span>
                <div {...stylex.props(s.spare)}>{free >= 10 ? 'Room for whatever comes up' : ''}</div>
              </div>
            )}
            <div {...stylex.props(s.end)}>
              <span {...stylex.props(s.time)}>{clock(START + SESSION)}</span>
            </div>
          </section>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Button
            label={isSent ? 'Dr. Ruiz has this' : 'Read it back'}
            variant={isSent ? 'secondary' : 'primary'}
            width="100%"
            isDisabled={topics.length === 0}
            xstyle={shell.cta}
            onClick={() => setIsReading(true)}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isTopicOpen && topic != null}
        onOpenChange={setIsTopicOpen}
        label={topic?.title ?? 'Topic'}
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        {topic && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.title}>
                {topic.title}
              </Heading>
              <p {...stylex.props(shell.note)}>What would make these {topic.minutes} minutes worth it?</p>
            </div>
            <div role="radiogroup" aria-label="What you want from this" {...stylex.props(s.options)}>
              {WANTS.map(want => {
                const isOn = want === topic.want;
                return (
                  <button
                    key={want}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => patch(topic.id, {want})}
                    {...stylex.props(shell.tap, s.option, isOn && s.optionOn)}>
                    {want}
                    {isOn && <Icon icon={CheckIcon} size="sm" />}
                  </button>
                );
              })}
            </div>
            <div {...stylex.props(s.pair)}>
              <Button
                label="Leave it out"
                variant="secondary"
                width="100%"
                icon={<Icon icon={Trash2Icon} size="sm" color="inherit" />}
                xstyle={shell.cta}
                onClick={() => {
                  setIsTopicOpen(false);
                  change(topics.filter(each => each.id !== topic.id));
                }}
              />
              <Button
                label="Say it first"
                variant="secondary"
                width="100%"
                isDisabled={topics[0].id === topic.id}
                icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />}
                xstyle={shell.cta}
                onClick={() => {
                  setIsTopicOpen(false);
                  change([topic, ...topics.filter(each => each.id !== topic.id)]);
                }}
              />
            </div>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        isOpen={isReading}
        onOpenChange={setIsReading}
        label="What you will bring"
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            For Thursday
          </Heading>
          <ol {...stylex.props(s.letter)}>
            {slots.map(slot => (
              <li key={slot.id} {...stylex.props(s.letterRow)}>
                <span {...stylex.props(s.bar)} style={{color: \`var(--\${slot.feeling})\`}}>
                  {clock(slot.start)}
                </span>
                <span>
                  <span {...stylex.props(shell.strong)}>{slot.title}</span>
                  <br />
                  <span {...stylex.props(shell.note)}>
                    {slot.minutes} minutes. {slot.want}.
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <Button
            label={isSent ? 'Sent' : 'Send to Dr. Ruiz'}
            variant="primary"
            width="100%"
            isDisabled={isSent}
            xstyle={shell.cta}
            onClick={() => {
              setIsSent(true);
              setIsReading(false);
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};