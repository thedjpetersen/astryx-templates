var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ripple: a two-person thread where every message moves the ones above it.
 *
 * Frame: one phone column. Contact bar | thread | composer.
 *
 * The motion, in the order you meet it:
 * - A sent message lifts out of the text field and settles into the thread.
 * - When a message lands, the last few bubbles are pushed up and fall back,
 *   each a little later and a little less than the one below it.
 * - Typing dots sit in a bubble that grows into the reply.
 * - Double-tap puts a heart on a message and throws a few small ones.
 * - Unsend folds the bubble away and leaves a line where it was.
 * The turtle button plays all of it at a quarter speed. With reduced motion on,
 * things appear in place.
 *
 * Tapping a message opens its actions, so nothing depends on a gesture.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page.
 *
 * Fixture policy: fixed messages and replies. Times come from a list.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ArrowUpIcon, ChevronLeftIcon, PhoneIcon, TurtleIcon, Undo2Icon} from 'lucide-react';

type Who = 'me' | 'nova';
type Reaction = 'heart' | 'laugh' | 'like' | 'wow' | 'party';

interface Message {
  id: string;
  from: Who;
  text: string;
  photo?: boolean;
  time: string;
  reaction?: Reaction;
  gone?: boolean;
  /** Arrived in this session, so it gets an entrance. */
  fresh?: 'sent' | 'received';
}

interface DayGroup {
  day: string;
  messages: Message[];
}

const YESTERDAY: DayGroup = {
  day: 'Thursday',
  messages: [
    {id: 'y1', from: 'nova', text: 'ok I booked the kayaks', time: '6:12 PM', reaction: 'party'},
    {id: 'y2', from: 'nova', text: 'two singles and a double, 5 to 9', time: '6:12 PM'},
    {id: 'y3', from: 'me', text: 'who’s stuck in the double with Marcus', time: '6:20 PM', reaction: 'laugh'},
    {id: 'y4', from: 'nova', text: 'we draw straws. it’s only fair', time: '6:21 PM'},
  ],
};

const TODAY: Message[] = [
  {id: 't1', from: 'nova', text: '', photo: true, time: '4:02 PM', reaction: 'heart'},
  {id: 't2', from: 'nova', text: 'this is the cove. fireworks go off right across from it', time: '4:02 PM'},
  {id: 't3', from: 'me', text: 'oh that’s perfect', time: '4:05 PM'},
  {id: 't4', from: 'me', text: 'I’ll bring the dry bags and a thermos', time: '4:05 PM'},
  {id: 't5', from: 'nova', text: 'are you still picking me up?', time: '4:31 PM'},
];

const REPLIES = [
  'perfect. I’ll be on the steps',
  'also Marcus lost. he doesn’t know yet',
  'bring a sweater, it gets cold on the water',
  'see you soon',
];
const TIMES = ['4:32 PM', '4:33 PM', '4:34 PM', '4:36 PM', '4:37 PM', '4:39 PM', '4:40 PM', '4:41 PM'];
const SUGGESTIONS = ['Yep, 4:45', 'On my way', 'Running 10 late'];
const REACTIONS: Reaction[] = ['heart', 'laugh', 'like', 'wow', 'party'];

/** Where the small hearts go, in px from the big one. */
const BURST: [number, number, number, number][] = [
  [-26, -30, -24, 0.8], [-8, -44, 8, 1], [16, -36, 22, 0.7], [30, -14, 30, 0.9], [-34, -8, -30, 0.6], [6, -24, -6, 0.55],
];

const SPRING = 'linear(0, 0.36 8%, 0.82 18%, 1.09 29%, 1.12 35%, 1.05 47%, 0.985 62%, 1 80%, 1)';

const TOKENS = {
  '--me': 'light-dark(#C23B14, #F0673C)',
  '--me-on': 'light-dark(#FFFFFF, #1E0A03)',
  '--them': 'light-dark(#EEF0F2, #26292D)',
  '--online': 'light-dark(#16803C, #4ADE80)',
} as CSSProperties;

export default function MobileChatMicroMotion() {
  const [today, setToday] = useState(TODAY);
  const [older, setOlder] = useState(YESTERDAY.messages);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [readUpTo, setReadUpTo] = useState('t4');
  const [open, setOpen] = useState<string | null>(null);
  const [burst, setBurst] = useState<{id: string; n: number} | null>(null);
  const [slow, setSlow] = useState(false);
  const [calm, setCalm] = useState(false);
  const [round, setRound] = useState(0);

  const scroller = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const tapTimer = useRef(0);
  const timers = useRef<number[]>([]);
  const landed = useRef(TODAY.length);
  const pace = slow ? 4 : 1;

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setCalm(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach(t => window.clearTimeout(t));
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [today.length, typing]);

  // The new bubble flies in, and the ones above it take the bump.
  useLayoutEffect(() => {
    if (today.length <= landed.current) return;
    landed.current = today.length;
    if (calm) return;
    const bubbles = [...(thread.current?.querySelectorAll<HTMLElement>('[data-bubble]') ?? [])];
    const newest = bubbles.at(-1);
    const message = today.at(-1);
    if (!newest || !message) return;
    if (message.fresh === 'sent') {
      const from = field.current?.getBoundingClientRect();
      const to = newest.getBoundingClientRect();
      if (from) {
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        newest.animate(
          [
            {transform: \`translate(\${dx}px, \${dy}px)\`, backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)'},
            {transform: \`translate(\${dx * 0.3}px, \${dy * 0.55}px)\`, backgroundColor: 'var(--me)', color: 'var(--me-on)', offset: 0.45},
            {transform: 'none'},
          ],
          {duration: 420 * pace, easing: 'cubic-bezier(.25,.8,.3,1)'},
        );
      }
    } else {
      newest.animate([{transform: 'scale(.42, .7)', opacity: 0.6}, {transform: 'none', opacity: 1}], {duration: 520 * pace, easing: SPRING});
      newest.firstElementChild?.animate([{opacity: 0}, {opacity: 1}], {duration: 180 * pace, delay: 150 * pace, fill: 'backwards'});
    }
    bubbles.slice(-7, -1).reverse().forEach((el, i) => {
      const push = 11 * 0.68 ** i;
      el.animate([{transform: 'none'}, {transform: \`translateY(\${-push}px)\`, offset: 0.32}, {transform: \`translateY(\${push * 0.18}px)\`, offset: 0.7}, {transform: 'none'}], {
        duration: 460 * pace,
        delay: (110 + i * 42) * pace,
        easing: 'ease-in-out',
      });
    });
  }, [today, calm, pace]);

  const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms * (slow ? 2 : 1)));

  const send = (text: string) => {
    const body = text.trim();
    if (body === '') return;
    const id = \`me-\${round}\`;
    const at = round * 2;
    setToday(now => [...now, {id, from: 'me', text: body, time: TIMES[at % TIMES.length], fresh: 'sent'}]);
    setDraft('');
    setOpen(null);
    setRound(round + 1);
    later(900, () => setReadUpTo(id));
    later(1300, () => setTyping(true));
    later(3300, () => {
      setTyping(false);
      setToday(now => [...now, {id: \`nova-\${round}\`, from: 'nova', text: REPLIES[round % REPLIES.length], time: TIMES[(at + 1) % TIMES.length], fresh: 'received'}]);
    });
  };

  const patch = (id: string, change: (m: Message) => Message) => {
    const run = (list: Message[]) => list.map(m => (m.id === id ? change(m) : m));
    setToday(run);
    setOlder(run);
  };

  const react = (id: string, emoji: Reaction) => {
    const current = [...older, ...today].find(m => m.id === id);
    const adding = current?.reaction !== emoji;
    patch(id, m => ({...m, reaction: adding ? emoji : undefined}));
    setOpen(null);
    if (adding && emoji === 'heart') setBurst(b => ({id, n: (b?.n ?? 0) + 1}));
  };

  const tap = (id: string, count: number) => {
    window.clearTimeout(tapTimer.current);
    if (count >= 2) react(id, 'heart');
    else tapTimer.current = window.setTimeout(() => setOpen(now => (now === id ? null : id)), count === 0 ? 0 : 230);
  };

  const unsend = (id: string) => {
    setOpen(null);
    const el = thread.current?.querySelector<HTMLElement>(\`[data-bubble="\${id}"]\`);
    const finish = () => patch(id, m => ({...m, gone: true, reaction: undefined}));
    if (!el || calm) return finish();
    const fold = el.animate([{transform: 'none', opacity: 1, filter: 'blur(0)'}, {transform: 'scale(1.04)', opacity: 1, offset: 0.25}, {transform: 'scale(.3, .1)', opacity: 0, filter: 'blur(3px)'}], {duration: 340 * pace, easing: 'ease-in', fill: 'forwards'});
    fold.onfinish = () => {
      finish();
      fold.cancel();
    };
  };

  const lastMine = today.filter(m => m.from === 'me' && !m.gone).at(-1)?.id;

  const place = (id: string) => today.findIndex(m => m.id === id);
  const seen = lastMine !== undefined && place(lastMine) <= place(readUpTo);

  const renderList = (list: Message[]) =>
    list.map((m, i) => {
      const mine = m.from === 'me';
      const next = list[i + 1];
      const tail = next === undefined || next.from !== m.from || next.gone === true;
      const stacked = i > 0 && list[i - 1].from === m.from;
      if (m.gone) {
        return <p key={m.id} {...stylex.props(styles.gone, mine && styles.goneMine)}>{mine ? 'You' : 'Nova'} unsent a message</p>;
      }
      return (
        <div key={m.id} {...stylex.props(styles.line, mine && styles.lineMine, !stacked && styles.lineFirst, m.reaction !== undefined && styles.lineReacted)}>
          <div {...stylex.props(styles.wrap)}>
            <button
              type="button"
              data-bubble={m.id}
              aria-expanded={open === m.id}
              aria-label={\`\${mine ? 'You' : 'Nova'}, \${m.time}: \${m.photo ? 'photo of the cove' : m.text}\${m.reaction ? \`, \${m.reaction}\` : ''}\`}
              {...stylex.props(styles.bubble, mine ? styles.mine : styles.theirs, tail && (mine ? styles.mineTail : styles.theirTail), m.photo && styles.photoBubble)}
              onClick={e => tap(m.id, e.detail)}>
              {m.photo ? <Cove /> : <span {...stylex.props(styles.words)}>{m.text}</span>}
            </button>
            {m.reaction ? <span key={m.reaction} aria-hidden="true" {...stylex.props(styles.reaction, mine && styles.reactionMine)}><Glyph kind={m.reaction} size={17} /></span> : null}
            {burst?.id === m.id && !calm ? <Burst key={burst.n} mine={mine} pace={pace} /> : null}
          </div>
          {open === m.id ? (
            <div {...stylex.props(styles.actions, mine && styles.actionsMine)} role="group" aria-label="Message actions">
              {REACTIONS.map((emoji, n) => (
                <button key={emoji} type="button" aria-label={\`React with \${emoji}\`} aria-pressed={m.reaction === emoji} {...stylex.props(styles.emoji, m.reaction === emoji && styles.emojiOn)} style={{animationDelay: \`\${n * 32 * pace}ms\`}} onClick={() => react(m.id, emoji)}><Glyph kind={emoji} size={26} /></button>
              ))}
              {mine ? <button type="button" {...stylex.props(styles.unsend)} onClick={() => unsend(m.id)}><Icon icon={Undo2Icon} size="sm" />Unsend</button> : null}
            </div>
          ) : null}
          {open === m.id ? <span {...stylex.props(styles.time)}>{m.time}</span> : null}
          {mine && m.id === lastMine && open !== m.id ? (
            <span {...stylex.props(styles.receipt)} aria-live="polite">
              {seen ? <><span {...stylex.props(styles.seen)}><Face size={16} /></span>Seen</> : 'Delivered'}
            </span>
          ) : null}
        </div>
      );
    });

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.bar)}>
          <IconButton label="All chats" variant="ghost" icon={<Icon icon={ChevronLeftIcon} />} style={TOUCH} />
          <span {...stylex.props(styles.face)}><Face size={36} /><span {...stylex.props(styles.online)} /></span>
          <div {...stylex.props(styles.who)}>
            <h1 {...stylex.props(styles.name)}>Nova Reyes</h1>
            <span {...stylex.props(styles.status)}>{typing ? 'typing' : 'Active now'}</span>
          </div>
          <button type="button" aria-pressed={slow} aria-label="Slow motion" {...stylex.props(styles.slow, slow && styles.slowOn)} onClick={() => setSlow(!slow)}><Icon icon={TurtleIcon} />{slow ? '¼ speed' : null}</button>
          <IconButton label="Call Nova" variant="ghost" icon={<Icon icon={PhoneIcon} />} style={TOUCH} />
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <div ref={thread} {...stylex.props(styles.thread)}>
            <p {...stylex.props(styles.day)}>{YESTERDAY.day}</p>
            {renderList(older)}
            <p {...stylex.props(styles.day)}>Today</p>
            {renderList(today)}
            {typing ? (
              <div {...stylex.props(styles.line, styles.lineFirst)}>
                <div role="status" aria-label="Nova is typing" {...stylex.props(styles.bubble, styles.theirs, styles.theirTail, styles.typing)}>
                  {[0, 1, 2].map(n => <span key={n} {...stylex.props(styles.dot)} style={{animationDelay: \`\${n * 150 * pace}ms\`, animationDuration: \`\${1100 * pace}ms\`}} />)}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <footer {...stylex.props(styles.composer)}>
          <div {...stylex.props(styles.suggestions)}>
            {SUGGESTIONS.map(s => <button key={s} type="button" {...stylex.props(styles.suggestion)} onClick={() => send(s)}>{s}</button>)}
          </div>
          <form {...stylex.props(styles.form)} onSubmit={e => { e.preventDefault(); send(draft); }}>
            <input ref={field} aria-label="Message Nova" placeholder="Message" value={draft} onChange={e => setDraft(e.target.value)} {...stylex.props(styles.field)} />
            <button type="submit" aria-label="Send" disabled={draft.trim() === ''} {...stylex.props(styles.send, draft.trim() !== '' && styles.sendOn)}><Icon icon={ArrowUpIcon} strokeWidth={2.6} /></button>
          </form>
        </footer>
      </main>
    </div>
  );
}

function Burst({mine, pace}: {mine: boolean; pace: number}) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    [...(box.current?.children ?? [])].forEach((el, i) => {
      const [dx, dy, turn, size] = BURST[i];
      el.animate(
        [
          {transform: 'translate(0, 0) scale(0)', opacity: 1},
          {transform: \`translate(\${dx}px, \${dy}px) rotate(\${turn}deg) scale(\${size})\`, opacity: 1, offset: 0.55},
          {transform: \`translate(\${dx * 1.15}px, \${dy * 0.7}px) rotate(\${turn * 1.6}deg) scale(\${size * 0.4})\`, opacity: 0},
        ],
        {duration: 720 * pace, delay: i * 26 * pace, easing: 'cubic-bezier(.15,.7,.35,1)', fill: 'both'},
      );
    });
  }, [pace]);
  return (
    <span ref={box} aria-hidden="true" {...stylex.props(styles.burst, mine && styles.burstMine)}>
      {BURST.map((_, i) => (
        <svg key={i} width="18" height="18" viewBox="0 0 24 24" {...stylex.props(styles.spark)}><path d="M12 21C5 15 2 12 2 7.800 2 4.500 4.500 2.500 7 2.500c2 0 4 1 5 3 1-2 3-3 5-3 2.500 0 5 2 5 5.300 0 4.200-3 7.200-10 13.200z" fill="#E11D48" /></svg>
      ))}
    </span>
  );
}

function Glyph({kind, size}: {kind: Reaction; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'heart' ? <path d="M12 21.500C5 15.500 2 12.300 2 8 2 4.700 4.500 2.700 7.200 2.700c2 0 3.800 1 4.800 2.800 1-1.800 2.800-2.800 4.800-2.800C19.500 2.700 22 4.700 22 8c0 4.300-3 7.500-10 13.500z" fill="#E11D48" /> : null}
      {kind === 'laugh' ? <><circle cx="12" cy="12" r="10.500" fill="#FFC93C" /><path d="M5.500 9.800q2-2.600 4 0M14.500 9.800q2-2.600 4 0" stroke="#5B3A06" strokeWidth="1.700" strokeLinecap="round" fill="none" /><path d="M5.500 12.500h13q-.7 6.700-6.500 6.700t-6.500-6.700z" fill="#5B3A06" /><path d="M8 17.500q4-2.600 8 0-1.700 1.700-4 1.700t-4-1.700z" fill="#F2647C" /><path d="M2.500 11q-2.500 3-.8 4.500t2.600-.6-.3-3.300zM21.500 11q2.500 3 .8 4.500t-2.600-.6.3-3.300z" fill="#4BA9E8" /></> : null}
      {kind === 'like' ? <><rect x="2" y="10.500" width="5" height="11" rx="1.500" fill="#3D7DD8" /><path d="M8 11l3.700-7.500q.5-1.500 1.800-1.500 2.500.3 2.200 3.500L15.300 9H20q2.200.2 2 2.500l-1.600 7.700q-.5 2.300-2.900 2.300H10q-2-.2-2-2z" fill="#FFC93C" /></> : null}
      {kind === 'wow' ? <><circle cx="12" cy="12" r="10.500" fill="#FFC93C" /><ellipse cx="8.200" cy="9.500" rx="1.500" ry="2" fill="#5B3A06" /><ellipse cx="15.800" cy="9.500" rx="1.500" ry="2" fill="#5B3A06" /><ellipse cx="12" cy="16.500" rx="2.800" ry="3.500" fill="#5B3A06" /><path d="M5.500 5.500q1.500-1.700 3.500-1.500M18.500 5.500Q17 3.800 15 4" stroke="#5B3A06" strokeWidth="1.400" strokeLinecap="round" fill="none" /></> : null}
      {kind === 'party' ? <><path d="M2 22L7.500 8.500l8 8z" fill="#FFC93C" /><path d="M4.200 16.500l3.300 3.300M6 12.300l5.700 5.700" stroke="#E2532F" strokeWidth="1.800" /><path d="M11 8q.5-4 4-5M15 12q4-.6 6 2.500M13 10.500q3.500-1 4.500-4" stroke="#3D7DD8" strokeWidth="1.800" strokeLinecap="round" fill="none" /><circle cx="8" cy="3.500" r="1.400" fill="#E11D48" /><circle cx="20.500" cy="9" r="1.400" fill="#16A34A" /><circle cx="20" cy="3.500" r="1.400" fill="#A855F7" /><circle cx="18" cy="18.500" r="1.400" fill="#E11D48" /></> : null}
    </svg>
  );
}

function Face({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(styles.faceArt)}>
      <rect width="36" height="36" fill="#6FB7C4" />
      <path d="M8 36V18Q8 6 18 6t10 12v18z" fill="#2B1B2E" />
      <path d="M4 36q1-9 14-9t14 9z" fill="#F2B632" /><path d="M15 22h6v7q-3 3-6 0z" fill="#B9774C" />
      <ellipse cx="18" cy="18" rx="6.600" ry="8" fill="#CC8A5C" /><path d="M11 17q0-9 8-9.500 6 .5 6.200 8Q18 15 16.500 10.500 14 15 11 17z" fill="#2B1B2E" />
      <path d="M15.500 21q2.500 2.200 5 0" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Cove() {
  return (
    <svg viewBox="0 0 240 168" {...stylex.props(styles.cove)} aria-hidden="true">
      <rect width="240" height="168" fill="#F6B98A" /><rect width="240" height="58" fill="#EF9A7A" /><rect width="240" height="28" fill="#D67B7C" />
      <circle cx="168" cy="62" r="15" fill="#FFF0CF" />
      <path d="M0 78 Q34 52 70 66 T150 70 T240 60 V92H0z" fill="#7B5F7E" /><path d="M0 90 Q60 74 120 86 T240 82 V100H0z" fill="#553F63" />
      <rect y="96" width="240" height="72" fill="#5F7FA0" /><path d="M140 100h56M150 108h38M156 116h28" stroke="#FFE3BE" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M0 116h60M80 130h70M190 128h50M20 146h50" stroke="#8FABC4" strokeWidth="2.500" strokeLinecap="round" />
      <path d="M0 134 Q50 122 88 148 L104 168H0z" fill="#33283F" />
      <path d="M96 140q44 12 92 0q-10 14-46 14t-46-14z" fill="#E2532F" /><path d="M118 143q22 4 48 0l-4 5q-20 3-40 0z" fill="#8E2C15" />
      <path d="M130 158L176 120" stroke="#F7E3C6" strokeWidth="3" strokeLinecap="round" /><path d="M174 116l8 6-4 5-8-6z" fill="#F7E3C6" />
      <g stroke="#33283F" strokeWidth="3" strokeLinecap="round"><path d="M12 142V96M12 112l-10-8M12 106l11-9M28 146v-34M28 122l9-7" /></g>
    </svg>
  );
}

const TOUCH: CSSProperties = {width: 44, height: 44};
const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const bounce = stylex.keyframes({'0%': {transform: 'translateY(0)', opacity: 0.45}, '30%': {transform: 'translateY(-5px)', opacity: 1}, '60%': {transform: 'translateY(0)', opacity: 0.45}, '100%': {transform: 'translateY(0)', opacity: 0.45}});
const pop = stylex.keyframes({from: {transform: 'scale(0)'}, '60%': {transform: 'scale(1.25)'}, to: {transform: 'scale(1)'}});
const riseIn = stylex.keyframes({from: {opacity: 0, transform: 'translateY(10px) scale(.6)'}, '70%': {transform: 'translateY(-3px) scale(1.08)'}, to: {opacity: 1, transform: 'none'}});
const slideIn = stylex.keyframes({from: {opacity: 0, transform: 'translateX(-18px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  bar: {display: 'flex', alignItems: 'center', height: '60px', flexShrink: 0, paddingInline: '4px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  face: {position: 'relative', display: 'flex'},
  faceArt: {display: 'block', borderRadius: '50%'},
  online: {position: 'absolute', right: '-1px', bottom: '-1px', width: '11px', height: '11px', borderRadius: '50%', backgroundColor: 'var(--online)', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  who: {flex: 1, minWidth: 0, paddingInline: '12px', display: 'flex', flexDirection: 'column'},
  name: {margin: 0, fontSize: '17px', lineHeight: '21px', fontWeight: 650},
  status: {fontSize: '13px', lineHeight: '17px', color: 'var(--color-text-secondary)'},
  slow: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', minWidth: '44px', height: '44px', paddingInline: '10px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '13px', fontWeight: 650, cursor: 'pointer', ...focus},
  slowOn: {backgroundColor: 'var(--color-background-muted)', color: 'var(--me)'},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  thread: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: '100%', boxSizing: 'border-box', paddingInline: '12px', paddingBottom: '14px'},
  day: {margin: 0, paddingTop: '20px', paddingBottom: '6px', textAlign: 'center', fontSize: '13px', fontWeight: 550, color: 'var(--color-text-secondary)'},
  line: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingTop: '3px'},
  lineMine: {alignItems: 'flex-end'},
  lineFirst: {paddingTop: '12px'},
  lineReacted: {paddingBottom: '14px'},
  wrap: {position: 'relative', maxWidth: '80%'},
  bubble: {display: 'block', minHeight: '42px', boxSizing: 'border-box', paddingBlock: '10px', paddingInline: '15px', borderWidth: 0, borderRadius: '21px', fontFamily: 'inherit', fontSize: '16px', lineHeight: '22px', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', userSelect: 'none', ...focus},
  words: {display: 'block'},
  theirs: {backgroundColor: 'var(--them)', color: 'var(--color-text-primary)', transformOrigin: 'left bottom'},
  mine: {backgroundColor: 'var(--me)', color: 'var(--me-on)', transformOrigin: 'right bottom'},
  theirTail: {borderEndStartRadius: '6px'},
  mineTail: {borderEndEndRadius: '6px'},
  photoBubble: {paddingBlock: 0, paddingInline: 0, overflow: 'hidden'},
  cove: {display: 'block', width: '252px', height: '176px'},
  typing: {display: 'flex', alignItems: 'center', gap: '5px', width: '66px', height: '42px', justifyContent: 'center', paddingBlock: 0, paddingInline: 0, cursor: 'default', animationName: riseIn, animationDuration: '260ms'},
  dot: {width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-text-secondary)', animationName: {default: bounce, '@media (prefers-reduced-motion: reduce)': 'none'}, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out'},
  reaction: {position: 'absolute', bottom: '-14px', right: '-8px', display: 'grid', placeItems: 'center', width: '28px', height: '28px', borderRadius: '50%', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-low)', fontSize: '15px', lineHeight: 1, animationName: {default: pop, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '320ms', pointerEvents: 'none'},
  reactionMine: {right: 'auto', left: '-8px'},
  burst: {position: 'absolute', right: '-2px', bottom: '-8px', width: '18px', height: '18px', pointerEvents: 'none', zIndex: 2},
  burstMine: {right: 'auto', left: '-2px'},
  spark: {position: 'absolute', inset: 0},
  actions: {display: 'flex', alignItems: 'center', height: '48px', marginTop: '8px', paddingInline: '4px', borderRadius: '24px', backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)'},
  actionsMine: {},
  emoji: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', fontSize: '23px', lineHeight: 1, cursor: 'pointer', animationName: {default: riseIn, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '300ms', animationFillMode: 'backwards', ...focus},
  emojiOn: {backgroundColor: 'var(--color-background-muted)'},
  unsend: {display: 'flex', alignItems: 'center', gap: '6px', height: '44px', paddingInline: '10px 14px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'transparent', color: 'var(--color-text-error)', fontSize: '15px', fontWeight: 600, cursor: 'pointer', ...focus},
  time: {paddingTop: '6px', paddingInline: '6px', fontSize: '12px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  receipt: {display: 'flex', alignItems: 'center', gap: '5px', height: '22px', paddingInline: '4px', fontSize: '12px', color: 'var(--color-text-secondary)'},
  seen: {display: 'flex', animationName: {default: slideIn, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '360ms'},
  gone: {margin: 0, paddingBlock: '8px', paddingInline: '4px', fontSize: '14px', fontStyle: 'italic', color: 'var(--color-text-secondary)'},
  goneMine: {textAlign: 'end'},
  composer: {flexShrink: 0, paddingTop: '4px', paddingBottom: '14px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  suggestions: {display: 'flex', gap: '2px', paddingInline: '8px'},
  suggestion: {height: '44px', paddingInline: '12px', borderWidth: 0, borderRadius: '22px', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'var(--me)', fontSize: '15px', fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', ...focus},
  form: {display: 'flex', alignItems: 'center', gap: '8px', paddingInline: '12px'},
  field: {flex: 1, minWidth: 0, height: '44px', boxSizing: 'border-box', paddingInline: '16px', borderWidth: '1px', borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', ':focus': 'var(--me)'}, borderRadius: '22px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '16px', outline: 'none'},
  send: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-disabled)', cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.9)'}, transitionProperty: 'background-color, color, transform', transitionDuration: '140ms', ...focus},
  sendOn: {backgroundColor: 'var(--me)', color: 'var(--me-on)'},
});
`;export{e as default};