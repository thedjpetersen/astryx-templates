var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Relay Rooms: a poll inside a group chat, sealed until you vote.
 *
 * Frame: one phone column. Room header | the thread, newest at the bottom |
 * the message field.
 *
 * Before you vote, a poll says how many people have answered and nothing about
 * how. Voting opens it: bars grow, faces arrive, the crown lands. Every count,
 * share, face and crown is read from one record of who chose what.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page.
 *
 * Container policy: polls are the only cards. Messages are bubbles.
 *
 * Fixture policy: fourteen fixed people and one fixed conversation.
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowUpIcon, CheckIcon, LockIcon} from 'lucide-react';

// ============= THE ROOM =============

const PEOPLE = {
  you: {name: 'You', look: {back: '#C9C2FF', skin: '#D9A27C', hair: '#2B1B17', cut: 'short', top: '#4C3BCF'}},
  maya: {name: 'Maya', look: {back: '#FFD6C2', skin: '#8D5A3B', hair: '#20140F', cut: 'curly', top: '#E4572E'}},
  theo: {name: 'Theo', look: {back: '#CDE7D8', skin: '#F0C3A0', hair: '#B5582A', cut: 'short', top: '#1F6B4C', beard: true}},
  priya: {name: 'Priya', look: {back: '#FFE3A6', skin: '#B97A4F', hair: '#1C1413', cut: 'long', top: '#A32B5E'}},
  omar: {name: 'Omar', look: {back: '#C5DDF5', skin: '#A86B43', hair: '#17110F', cut: 'short', top: '#1F4E8C', beard: true, glasses: true}},
  lena: {name: 'Lena', look: {back: '#F4C9DA', skin: '#F4CDB0', hair: '#E0B252', cut: 'bob', top: '#8A2F5A'}},
  jonah: {name: 'Jonah', look: {back: '#D9D4C7', skin: '#5F3B27', hair: '#17110F', cut: 'bald', top: '#3E5C3A', beard: true}},
  sofia: {name: 'Sofia', look: {back: '#BFE6E6', skin: '#E2AF88', hair: '#4A2A1B', cut: 'bun', top: '#0C6C74'}},
  kwame: {name: 'Kwame', look: {back: '#FFD0A1', skin: '#6B4129', hair: '#130D0B', cut: 'short', top: '#7A3E00', glasses: true}},
  ines: {name: 'Ines', look: {back: '#E0D3F2', skin: '#D59B72', hair: '#5A2A83', cut: 'wrap', top: '#5A2A83'}},
  felix: {name: 'Felix', look: {back: '#DDE8B9', skin: '#F2C8A8', hair: '#6E4A2A', cut: 'curly', top: '#5A6E16'}},
  hana: {name: 'Hana', look: {back: '#FAD1CE', skin: '#EFC39A', hair: '#15100F', cut: 'bob', top: '#C23B3B', glasses: true}},
  diego: {name: 'Diego', look: {back: '#C7E0EE', skin: '#C68B5E', hair: '#2A1A14', cut: 'short', top: '#20607F'}},
  ruth: {name: 'Ruth', look: {back: '#E6E0D2', skin: '#E9BD9A', hair: '#A8A8A8', cut: 'bun', top: '#5E5546', glasses: true}},
} satisfies Record<string, {name: string; look: Look}>;

type PersonId = keyof typeof PEOPLE;
type Food = 'taco' | 'ramen' | 'pizza' | 'bowl';

interface Option {
  id: string;
  name: string;
  note?: string;
  food?: Food;
  votes: PersonId[];
}

interface Poll {
  id: string;
  asker: PersonId;
  question: string;
  open: boolean;
  options: Option[];
}

const POLLS: Record<string, Poll> = {
  room: {
    id: 'room',
    asker: 'maya',
    question: 'What do we call the small meeting room?',
    open: false,
    options: [
      {id: 'fish', name: 'The Fishbowl', votes: ['maya', 'priya', 'sofia', 'ruth', 'you', 'diego', 'hana']},
      {id: '404', name: 'Room 404', votes: ['theo', 'omar', 'felix', 'kwame', 'jonah']},
      {id: 'pluto', name: 'Pluto', votes: ['ines', 'lena']},
    ],
  },
  lunch: {
    id: 'lunch',
    asker: 'priya',
    question: 'Where are we eating Thursday?',
    open: true,
    options: [
      {id: 'taco', name: 'La Paloma', note: 'Tacos, 4 min walk', food: 'taco', votes: ['maya', 'jonah', 'diego', 'ruth']},
      {id: 'ramen', name: 'Kuro', note: 'Ramen, 9 min walk', food: 'ramen', votes: ['priya', 'hana', 'felix', 'sofia']},
      {id: 'pizza', name: 'Sal’s', note: 'Pizza, 6 min walk', food: 'pizza', votes: ['theo', 'kwame']},
      {id: 'bowl', name: 'Greenhouse', note: 'Grain bowls, downstairs', food: 'bowl', votes: ['lena']},
    ],
  },
};

type Entry = {id: string; from: PersonId; text: string} | {id: string; poll: string};

const THREAD: Entry[] = [
  {id: 'p1', poll: 'room'},
  {id: 'm1', from: 'theo', text: 'Room 404 was robbed'},
  {id: 'm2', from: 'you', text: 'We can use it for the printer closet'},
  {id: 'p2', poll: 'lunch'},
  {id: 'm3', from: 'omar', text: 'Kuro seats 10 at most, just so you know'},
];

const TOKENS = {
  '--violet': 'light-dark(#4C3BCF, #B4A9FF)',
  '--fill': 'light-dark(#4C3BCF, #6A59E8)',
  '--on-fill': '#FFFFFF',
  '--lead': 'light-dark(#D5CFFF, #463C94)',
  '--rest': 'light-dark(#EDEBF7, #34333F)',
  '--crown': 'light-dark(#B57300, #FFC94D)',
  '--ring': 'light-dark(#8A93A0, #7E858F)',
  '--bubble': 'light-dark(#EEF0F4, #323338)',
} as CSSProperties;

// ============= SCREEN =============

export default function MobilePollRevealTemplate() {
  const [thread, setThread] = useState(THREAD);
  const [mine, setMine] = useState<string | null>(null);
  const [percent, setPercent] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.length]);

  /** The poll with your own vote folded in. */
  const withMine = (p: Poll): Poll =>
    p.open && mine !== null ? {...p, options: p.options.map(o => (o.id === mine ? {...o, votes: ['you', ...o.votes]} : o))} : p;

  const vote = (id: string) => {
    if (id === mine) return;
    const before = mine;
    setMine(id);
    if (before !== null) setToast({text: \`Moved your vote to \${POLLS.lunch.options.find(o => o.id === id)?.name}\`, undo: () => setMine(before)});
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (text === '') return;
    setThread(t => [...t, {id: \`new-\${t.length}\`, from: 'you', text}]);
    setDraft('');
  };

  const shown = who ? withMine(POLLS[who]) : null;

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.head)}>
          <Mark />
          <div {...stylex.props(styles.headText)}>
            <h1 {...stylex.props(styles.title)}>Third floor</h1>
            <p {...stylex.props(styles.sub)}>14 people</p>
          </div>
          <span {...stylex.props(styles.stack)}>
            {(['maya', 'theo', 'priya', 'omar'] as PersonId[]).map(p => <span key={p} {...stylex.props(styles.stacked)}><Face look={PEOPLE[p].look} size={32} /></span>)}
          </span>
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.thread)}>
            {thread.map(entry => {
              if ('poll' in entry) {
                return (
                  <PollCard
                    key={entry.id}
                    poll={withMine(POLLS[entry.poll])}
                    mine={POLLS[entry.poll].open ? mine : 'fish'}
                    percent={percent}
                    onVote={vote}
                    onPercent={() => setPercent(p => !p)}
                    onWho={() => setWho(entry.poll)}
                  />
                );
              }
              const own = entry.from === 'you';
              return (
                <div key={entry.id} {...stylex.props(styles.message, own && styles.messageOwn)}>
                  {own ? null : <Face look={PEOPLE[entry.from].look} size={32} />}
                  <div {...stylex.props(styles.bubble, own && styles.bubbleOwn)}>
                    {own ? null : <span {...stylex.props(styles.from)}>{PEOPLE[entry.from].name}</span>}
                    {entry.text}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        <form {...stylex.props(styles.composer)} onSubmit={send}>
          <input value={draft} onChange={e => setDraft(e.target.value)} aria-label="Message the room" placeholder="Message the room" {...stylex.props(styles.input)} />
          <button type="submit" aria-label="Send" disabled={draft.trim() === ''} {...stylex.props(styles.iconButton, styles.send)}><Icon icon={ArrowUpIcon} size="md" /></button>
        </form>
      </main>

      <BottomSheet height="hug" label="Who voted for what" isOpen={who !== null} onOpenChange={o => { if (!o) setWho(null); }}>
        {shown ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <Heading level={2}>{shown.question}</Heading>
            {[...shown.options].sort((a, b) => b.votes.length - a.votes.length).map(o => (
              <section key={o.id} {...stylex.props(styles.whoGroup)}>
                <h3 {...stylex.props(styles.whoHead)}>{o.name}<span {...stylex.props(styles.sub)}>{o.votes.length}</span></h3>
                <ul {...stylex.props(styles.whoList)}>
                  {o.votes.map(v => <li key={v} {...stylex.props(styles.whoPerson)}><Face look={PEOPLE[v].look} size={44} />{PEOPLE[v].name}</li>)}
                </ul>
              </section>
            ))}
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

function PollCard({poll, mine, percent, onVote, onPercent, onWho}: {poll: Poll; mine: string | null; percent: boolean; onVote: (id: string) => void; onPercent: () => void; onWho: () => void}) {
  const total = poll.options.reduce((n, o) => n + o.votes.length, 0);
  const top = Math.max(...poll.options.map(o => o.votes.length));
  const tied = poll.options.filter(o => o.votes.length === top).length > 1;
  const revealed = !poll.open || mine !== null;
  return (
    <section aria-label={poll.question} {...stylex.props(styles.poll)}>
      <div {...stylex.props(styles.pollHead)}>
        <Face look={PEOPLE[poll.asker].look} size={32} />
        <h2 {...stylex.props(styles.question)}>{poll.question}</h2>
      </div>
      <div {...stylex.props(styles.options)} role={poll.open ? 'radiogroup' : 'list'} aria-label={poll.question}>
        {poll.options.map((o, i) => {
          const leads = revealed && o.votes.length === top;
          return (
            <OptionRow
              key={o.id}
              option={o}
              index={i}
              total={total}
              state={{open: poll.open, revealed, percent, leads, crowned: leads && !tied, mine: o.id === mine}}
              onVote={() => onVote(o.id)}
            />
          );
        })}
      </div>
      <footer {...stylex.props(styles.pollFoot)}>
        {revealed ? (
          <>
            <button type="button" {...stylex.props(styles.link)} onClick={onWho}>{poll.open ? \`\${total} of 14 voted\` : \`Closed, \${total} votes\`}</button>
            <button type="button" aria-pressed={percent} {...stylex.props(styles.link)} onClick={onPercent}>{percent ? 'Show votes' : 'Show percent'}</button>
          </>
        ) : (
          <span {...stylex.props(styles.sealed)}><Icon icon={LockIcon} size="sm" />{total} voted. Pick one to see the results.</span>
        )}
      </footer>
    </section>
  );
}

interface RowState {
  open: boolean;
  revealed: boolean;
  percent: boolean;
  leads: boolean;
  crowned: boolean;
  mine: boolean;
}

function OptionRow({option: o, index, total, state, onVote}: {option: Option; index: number; total: number; state: RowState; onVote: () => void}) {
  const {open, revealed, percent, leads, crowned, mine} = state;
  const share = total === 0 ? 0 : o.votes.length / total;
  const target = percent ? Math.round(share * 100) : o.votes.length;
  const count = useCountUp(target, revealed, index * 70);
  const delay = \`\${index * 70}ms\`;
  const body = (
    <>
      <span aria-hidden="true" {...stylex.props(styles.fill, leads && styles.fillLead)} style={{transform: \`scaleX(\${revealed ? share : 0})\`, transitionDelay: delay}} />
      {o.food ? <span {...stylex.props(styles.food)}><FoodArt food={o.food} /></span> : null}
      <span {...stylex.props(styles.optionText)}>
        <span {...stylex.props(styles.optionName)}>
          {o.name}
          {crowned ? <Crown delay={index * 70 + 420} /> : null}
        </span>
        {revealed ? (
          <span {...stylex.props(styles.voters)}>
            {o.votes.slice(0, 7).map((v, i) => (
              <span key={v} {...stylex.props(styles.voter)} style={{animationDelay: open ? \`\${index * 70 + 240 + i * 45}ms\` : '0ms'}}><Face look={PEOPLE[v].look} size={22} /></span>
            ))}
          </span>
        ) : (
          <span {...stylex.props(styles.note)}>{o.note}</span>
        )}
      </span>
      {revealed ? <span {...stylex.props(styles.count)}>{count}{percent ? '%' : ''}</span> : null}
      {open ? <span {...stylex.props(styles.ring, mine && styles.ringOn)}>{mine ? <Icon icon={CheckIcon} size="xsm" /> : null}</span> : null}
    </>
  );
  const label = \`\${o.name}\${revealed ? \`, \${o.votes.length} votes, \${Math.round(share * 100)} percent\` : ''}\${crowned ? ', leading' : ''}\`;
  if (!open) return <div role="listitem" aria-label={label} {...stylex.props(styles.option)}>{body}</div>;
  return <button type="button" role="radio" aria-checked={mine} aria-label={label} {...stylex.props(styles.option, styles.optionOpen, mine && styles.optionMine)} onClick={onVote}>{body}</button>;
}

/** Counts from what was showing to the new number while the bar grows. */
function useCountUp(target: number, revealed: boolean, wait: number) {
  const [value, setValue] = useState(revealed ? target : 0);
  const from = useRef(value);
  useEffect(() => {
    if (!revealed) {
      from.current = 0;
      return;
    }
    const start = from.current;
    from.current = target;
    const still = start === target || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let step = 0;
    const t = window.setInterval(() => {
      step += 1;
      const p = still ? 1 : Math.min(1, Math.max(0, (step * 30 - wait) / 520));
      setValue(Math.round(start + (target - start) * (1 - (1 - p) ** 3)));
      if (p === 1) window.clearInterval(t);
    }, 30);
    return () => window.clearInterval(t);
  }, [target, revealed, wait]);
  return value;
}

function Crown({delay}: {delay: number}) {
  return (
    <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true" {...stylex.props(styles.crown)} style={{animationDelay: \`\${delay}ms\`}}>
      <path d="M2 5l4.500 4L11 1.500 15.500 9 20 5l-1.800 10H3.800z" fill="var(--crown)" stroke="var(--crown)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Two speech bubbles passing a message on. */
function Mark() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" role="img" aria-label="Relay Rooms">
      <path d="M12 4h12a9 9 0 0 1 0 18H13l-7 5v-7.500A9 9 0 0 1 12 4z" fill="var(--fill)" />
      <path d="M28 17a8.500 8.500 0 0 1 6 14.500V37l-6-3.500h-9A8.500 8.500 0 0 1 11.500 26H24q4-1 4-9z" fill="var(--crown)" />
    </svg>
  );
}

function FoodArt({food}: {food: Food}) {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" {...stylex.props(styles.block)}>
      {food === 'taco' ? (
        <>
          <path d="M5 31q2-20 19-20 14 0 16 20z" fill="#C8862B" />
          <g fill="#4E9A3B"><circle cx="11" cy="22" r="5" /><circle cx="18" cy="15" r="5" /><circle cx="27" cy="14" r="5" /><circle cx="35" cy="20" r="5" /></g>
          <g fill="#D8412F"><circle cx="15" cy="19" r="3.500" /><circle cx="23" cy="14" r="3.500" /><circle cx="32" cy="18" r="3.500" /></g>
          <path d="M3 33q1-18 18-18t18 18q0 2-2 2H5q-2 0-2-2z" fill="#F4BE55" /><g fill="#DB9A33"><circle cx="13" cy="27" r="1.600" /><circle cx="21" cy="22" r="1.600" /><circle cx="28" cy="29" r="1.600" /><circle cx="19" cy="31" r="1.300" /></g>
        </>
      ) : null}
      {food === 'ramen' ? (
        <>
          <path d="M30 3 25 22M36 5 28 22" stroke="#8A5A33" strokeWidth="2.200" strokeLinecap="round" />
          <ellipse cx="22" cy="21" rx="18" ry="7" fill="#E9A23B" />
          <path d="M8 21q4-4 7 0t7 0 7 0 7 0" stroke="#FFE7A8" strokeWidth="2.500" fill="none" />
          <ellipse cx="14" cy="19" rx="5" ry="3.500" fill="#fff" /><ellipse cx="14" cy="19" rx="2.400" ry="1.700" fill="#F28C1B" /><path d="M29 14l6 1-2 8-6-1z" fill="#1E3B2C" />
          <path d="M3 21h38q-1 13-11 17H14Q4 34 3 21z" fill="#B8322A" /><path d="M5 27q17 6 34 0" stroke="#fff" strokeWidth="2" fill="none" />
        </>
      ) : null}
      {food === 'pizza' ? (
        <>
          <path d="M22 41 5 12q17-9 34 0z" fill="#FFCF5C" /><path d="M4 12q18-11 36 0l-2.500 5Q22 8.500 6.500 17z" fill="#C97B2C" />
          <g fill="#D13B2E"><circle cx="17" cy="19" r="3.600" /><circle cx="27" cy="21" r="3.600" /><circle cx="21" cy="29" r="3.200" /></g><path d="M22 16q3-2 4 1M14 25q3-1 3 2" stroke="#3E8A41" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      ) : null}
      {food === 'bowl' ? (
        <>
          <ellipse cx="22" cy="19" rx="18" ry="9" fill="#E8D7AE" />
          <path d="M5 19q3-9 14-9l3 9z" fill="#4F9A47" /><path d="M22 19l-2-9q14-1 19 7z" fill="#F08A3C" /><path d="M22 19l17-1q0 7-13 10z" fill="#B14679" /><circle cx="14" cy="22" r="3" fill="#D8412F" /><circle cx="20" cy="24" r="3" fill="#D8412F" />
          <path d="M3 20q19 14 38 0-1 13-11 18H14Q4 33 3 20z" fill="#3A6A8C" />
        </>
      ) : null}
    </svg>
  );
}

interface Look {
  back: string;
  skin: string;
  hair: string;
  cut: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'bob' | 'wrap';
  top: string;
  glasses?: boolean;
  beard?: boolean;
}

function Face({look, size}: {look: Look; size: number}) {
  const {back, skin, hair, cut, top, glasses, beard} = look;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(styles.face)}>
      <rect width="40" height="40" fill={back} />
      {cut === 'long' ? <path d="M9 34V18a11 11 0 0 1 22 0v16z" fill={hair} /> : null}
      {cut === 'bob' ? <path d="M9.500 26v-8a10.500 10.500 0 0 1 21 0v8z" fill={hair} /> : null}
      {cut === 'bun' ? <circle cx="20" cy="6.500" r="4.500" fill={hair} /> : null}
      {cut === 'curly' ? <g fill={hair}><circle cx="12" cy="15" r="5.500" /><circle cx="28" cy="15" r="5.500" /><circle cx="16" cy="10" r="5.500" /><circle cx="24" cy="10" r="5.500" /><circle cx="11" cy="21" r="4" /><circle cx="29" cy="21" r="4" /></g> : null}
      {cut === 'wrap' ? <path d="M8.500 40V19a11.500 11.500 0 0 1 23 0v21z" fill={hair} /> : null}
      <path d="M5 42q1-11 11-11.500h8Q34 31 35 42z" fill={top} />
      <path d="M16.500 25h7v6.500q-3.500 3.500-7 0z" fill={skin} /><path d="M16.500 27.500q3.500 2 7 0v2q-3.500 2-7 0z" fill="#000" opacity=".14" />
      <ellipse cx="20" cy="19.500" rx="7.800" ry="9" fill={skin} />
      {beard ? <path d="M12.300 20q.6 9.500 7.700 9.500t7.700-9.500q-2 3.500-7.700 3.500T12.300 20z" fill={hair} /> : null}
      {cut === 'short' ? <path d="M11.800 19q-1.500-10.500 8.200-10.500T28.200 19q-1.200-4.500-3-5.500-5 1.500-10-.5-2.200 1.500-3.400 6z" fill={hair} /> : null}
      {cut === 'long' || cut === 'bob' || cut === 'bun' ? <path d="M11.800 18.500Q11.500 9 20 9t8.200 9.500Q25 16.500 21.500 12.500q-3 5-9.700 6z" fill={hair} /> : null}
      {cut === 'curly' ? <path d="M12.500 16q2-5.500 7.500-5.500t7.500 5.500q-7.500-3-15 0z" fill={hair} /> : null}
      {cut === 'wrap' ? <path d="M11.500 20Q11 10 20 10t8.500 10q-2-6.500-8.500-6.500T11.500 20z" fill={hair} /> : null}
      <g fill="#1D1614"><circle cx="16.800" cy="19.500" r="1.100" /><circle cx="23.200" cy="19.500" r="1.100" /></g>
      {glasses ? <g fill="none" stroke="#1D1614" strokeWidth="1.100"><circle cx="16.700" cy="19.500" r="2.900" /><circle cx="23.300" cy="19.500" r="2.900" /><path d="M19.600 19.500h.8" /></g> : null}
      <path d="M17.300 24.200q2.700 2 5.400 0" fill="none" stroke={beard ? '#fff' : '#1D1614'} strokeWidth="1.200" strokeLinecap="round" />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const drop = stylex.keyframes({'0%': {opacity: 0, transform: 'translateY(-14px) rotate(-14deg)'}, '60%': {opacity: 1, transform: 'translateY(2px) rotate(4deg)'}, '100%': {opacity: 1, transform: 'none'}});
const pop = stylex.keyframes({from: {opacity: 0, transform: 'translateX(-6px) scale(0.6)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  face: {display: 'block', flexShrink: 0, borderRadius: '50%'},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  head: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, height: '64px', paddingInline: '16px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  headText: {flex: 1, minWidth: 0},
  title: {margin: 0, fontSize: '19px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  stack: {display: 'flex', paddingInlineStart: '10px'},
  stacked: {marginInlineStart: '-10px', borderRadius: '50%', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  thread: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: '12px', minHeight: '100%', boxSizing: 'border-box', paddingInline: '12px', paddingBlock: '16px'},
  message: {display: 'flex', alignItems: 'flex-end', gap: '8px'},
  messageOwn: {justifyContent: 'flex-end'},
  bubble: {maxWidth: '270px', paddingInline: '14px', paddingBlock: '9px', borderRadius: '20px', borderEndStartRadius: '6px', backgroundColor: 'var(--bubble)', fontSize: '16px', lineHeight: '22px', overflowWrap: 'anywhere', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '240ms'},
  bubbleOwn: {borderEndStartRadius: '20px', borderEndEndRadius: '6px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  from: {display: 'block', fontSize: '14px', lineHeight: '18px', fontWeight: 650, color: 'var(--violet)'},
  poll: {borderRadius: '24px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', paddingInline: '10px', paddingTop: '14px', paddingBottom: '2px'},
  pollHead: {display: 'flex', alignItems: 'center', gap: '10px', paddingInline: '6px', paddingBottom: '12px'},
  question: {flex: 1, margin: 0, fontSize: '18px', lineHeight: '23px', fontWeight: 700, letterSpacing: '-0.01em'},
  options: {display: 'flex', flexDirection: 'column', gap: '6px'},
  option: {position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '62px', boxSizing: 'border-box', paddingInline: '12px', paddingBlock: 0, borderWidth: 0, borderRadius: '16px', overflow: 'hidden', backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', isolation: 'isolate'},
  optionOpen: {minHeight: '66px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.985)'}, ...focus},
  optionMine: {borderColor: 'var(--violet)', boxShadow: 'inset 0 0 0 1px var(--violet)'},
  fill: {position: 'absolute', inset: 0, zIndex: -1, backgroundColor: 'var(--rest)', transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: {default: '620ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)'},
  fillLead: {backgroundColor: 'var(--lead)'},
  food: {flexShrink: 0},
  optionText: {display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0},
  optionName: {display: 'flex', alignItems: 'center', gap: '7px', fontSize: '17px', lineHeight: '22px', fontWeight: 650},
  note: {fontSize: '15px', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  voters: {display: 'flex', height: '22px', paddingInlineStart: '4px'},
  voter: {marginInlineStart: '-4px', borderRadius: '50%', boxShadow: '0 0 0 1.5px var(--color-background-surface)', animationName: {default: pop, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '260ms', animationFillMode: 'backwards', animationTimingFunction: 'cubic-bezier(.34,1.56,.64,1)'},
  crown: {display: 'block', animationName: {default: drop, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '420ms', animationFillMode: 'backwards'},
  count: {fontSize: '22px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em'},
  ring: {display: 'grid', placeItems: 'center', width: '24px', height: '24px', boxSizing: 'border-box', flexShrink: 0, borderRadius: '50%', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--ring)'},
  ringOn: {borderColor: 'var(--fill)', backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  pollFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '48px', paddingInline: '2px'},
  link: {height: '44px', paddingInline: '8px', borderWidth: 0, borderRadius: '10px', backgroundColor: 'transparent', color: 'var(--violet)', fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', cursor: 'pointer', ...focus},
  sealed: {display: 'flex', alignItems: 'center', gap: '8px', paddingInline: '6px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  composer: {display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, paddingInline: '12px', paddingTop: '8px', paddingBottom: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  input: {flex: 1, minWidth: 0, height: '46px', boxSizing: 'border-box', paddingInline: '18px', borderWidth: 0, borderRadius: '23px', backgroundColor: 'var(--bubble)', color: 'inherit', fontFamily: 'inherit', fontSize: '16px', outline: {default: 'none', ':focus-visible': '2px solid var(--violet)'}},
  send: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)', opacity: {default: 1, ':disabled': 0.4}},
  whoGroup: {paddingTop: '10px'},
  whoHead: {display: 'flex', justifyContent: 'space-between', margin: 0, paddingBottom: '10px', fontSize: '17px', fontWeight: 650},
  whoList: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', rowGap: '12px', margin: 0, padding: 0, listStyleType: 'none'},
  whoPerson: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', fontSize: '14px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '82px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};