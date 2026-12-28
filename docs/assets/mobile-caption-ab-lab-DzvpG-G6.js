var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Twofold: write two captions for one post, see which words differ, then let
 * followers decide.
 *
 * Frame: one phone column. Title bar | the post as it looks in the feed |
 * comparison and test | tab bar.
 *
 * The feed cuts a caption off after 90 characters. That cut is the center of
 * the app: words before it are dark, words behind "more" are pale, and the
 * checks below read only the part people see. Switching between A and B keeps
 * shared words on screen and slides them to their new places.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page. The caption editor is a bottom sheet.
 *
 * Container policy: the post is the only framed object. The rest is rows.
 *
 * Fixture policy: four fixed drafts and three finished tests. The running test
 * moves forward one hour per tap, not by a clock.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextArea} from '@astryxdesign/core/TextArea';
import {
  BookmarkIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlaskConicalIcon,
  HeartIcon,
  MessageCircleIcon,
  PencilIcon,
  SendIcon,
} from 'lucide-react';

// ============= DRAFTS =============

type Side = 'a' | 'b';
type Art = 'bread' | 'glaze' | 'bike' | 'garden';

interface Draft {
  id: string;
  title: string;
  art: Art;
  a: string;
  b: string;
  /** Hours the test has run, or null before it starts. */
  hours: number | null;
  /** Saves per 100 people who saw it, for each side, once the test settles. */
  rates: [number, number];
  scheduled: Side | null;
}

/** Characters shown in the feed before the caption is cut. */
const FOLD = 90;
const TEST_HOURS = 6;

const DRAFTS: Draft[] = [
  {
    id: 'bread',
    title: 'Overnight loaf',
    art: 'bread',
    a: 'This is the easiest bread I make. Four ingredients, one bowl, no kneading. Mix it before bed and bake it in the morning. Recipe in the comments.',
    b: 'You don’t need to knead bread. Four ingredients, one bowl, and the night does the work. Bake it in the morning. Save this for Sunday.',
    hours: null,
    rates: [4.1, 6.3],
    scheduled: null,
  },
  {
    id: 'glaze',
    title: 'Kiln opening',
    art: 'glaze',
    a: 'Opened the kiln this morning and the new blue finally worked. Six test tiles, three weeks, one keeper.',
    b: 'Three weeks and six test tiles to get this blue. Opened the kiln this morning and there it was. Shop opens Friday.',
    hours: 2,
    rates: [5.2, 4.4],
    scheduled: null,
  },
  {
    id: 'bike',
    title: 'Commute bike',
    art: 'bike',
    a: 'I sold my car in March. Here is what one year of riding to work costs, down to the inner tubes.',
    b: 'A year of riding to work cost me $412. Here is where it went, down to the inner tubes.',
    hours: 6,
    rates: [3.6, 7.9],
    scheduled: null,
  },
  {
    id: 'garden',
    title: 'Balcony tomatoes',
    art: 'garden',
    a: 'Tomatoes on a north-facing balcony. Everyone said no. Four plants, two pots, forty tomatoes so far.',
    b: 'Forty tomatoes from two pots on a north-facing balcony. Everyone said no. Here is what I did.',
    hours: null,
    rates: [4.8, 5.1],
    scheduled: null,
  },
];

const FINISHED = [
  {title: 'Rye starter, day 9', won: 'Asked a question in the first line', a: 3.1, b: 5.8, winner: 'b' as Side},
  {title: 'Studio tour', won: 'Named the price up front', a: 6.4, b: 4.9, winner: 'a' as Side},
  {title: 'Soda bread', won: 'Too close to call', a: 4.4, b: 4.6, winner: null},
];

// ============= WORDS =============

interface Word {
  text: string;
  /** Same key on both sides means the same word, so it can slide across. */
  key: string;
  shared: boolean;
  folded: boolean;
}

function plain(word: string) {
  return word.toLowerCase().replace(/[^\\p{L}\\p{N}$’-]/gu, '');
}

/** Longest run of words the two captions have in common, in order. */
function compare(a: string, b: string): {a: Word[]; b: Word[]; shared: number} {
  const left = a.split(/\\s+/).filter(Boolean);
  const right = b.split(/\\s+/).filter(Boolean);
  const best = Array.from({length: left.length + 1}, () => new Array<number>(right.length + 1).fill(0));
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      best[i][j] = plain(left[i]) === plain(right[j]) ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (plain(left[i]) === plain(right[j])) pairs.push([i++, j++]);
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  const build = (words: string[], side: 0 | 1): Word[] => {
    let used = 0;
    return words.map((text, n) => {
      const pair = pairs.findIndex(p => p[side] === n);
      used += text.length + (n === 0 ? 0 : 1);
      return {text, key: pair >= 0 ? \`s\${pair}\` : \`\${side}-\${n}\`, shared: pair >= 0, folded: used > FOLD};
    });
  };
  return {a: build(left, 0), b: build(right, 1), shared: pairs.length};
}

/** What someone scrolling past can learn before the cut. */
function readOpening(text: string) {
  const seen = text.length <= FOLD ? text : text.slice(0, text.lastIndexOf(' ', FOLD));
  const first = text.split(/(?<=[.?!])\\s/)[0] ?? '';
  return {
    first: first.split(/\\s+/).filter(Boolean).length,
    number: /\\d|\\b(one|two|three|four|five|six|seven|eight|nine|ten|forty)\\b/i.test(seen),
    you: /\\byou(r|’re)?\\b|\\?/i.test(seen),
    whole: Math.round((seen.length / Math.max(1, text.length)) * 100),
  };
}

function results(draft: Draft) {
  const hours = draft.hours ?? 0;
  const people = hours * 214;
  const settle = hours / TEST_HOURS;
  const middle = (draft.rates[0] + draft.rates[1]) / 2;
  const rate = draft.rates.map(r => middle + (r - middle) * (0.45 + 0.55 * settle));
  const saves = rate.map(r => Math.round((people * r) / 100));
  const p = people === 0 ? 0 : (saves[0] + saves[1]) / (2 * people);
  const error = people === 0 ? 1 : Math.sqrt((2 * p * (1 - p)) / people);
  const gap = people === 0 ? 0 : (saves[1] - saves[0]) / people;
  const sure = Math.abs(gap) > 1.96 * error;
  return {people, saves, rate, leader: gap > 0 ? ('b' as Side) : ('a' as Side), sure};
}

// ============= DRAWN PHOTOS =============

function Photo({art}: {art: Art}) {
  if (art === 'bread') {
    return (
      <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(styles.photo)}>
        <rect width="200" height="160" fill="#36525C" />
        <path d="M0 0h200v46L0 84z" fill="#40606B" />
        <path d="M22 118 q-6 -54 78 -58 q84 -2 80 54 q-2 26 -78 28 t-80 -24z" fill="#E9E4DA" />
        <path d="M22 118 q6 22 80 24 t78 -28 q-14 14 -78 16 t-80 -12z" fill="#CFC8BA" />
        <path d="M46 98 q0 -44 56 -46 q56 2 54 42 q-2 24 -54 24 t-56 -20z" fill="#A9622B" />
        <path d="M50 92 q2 -36 52 -38 q50 2 50 36 q-6 18 -50 18 t-52 -16z" fill="#C97F3D" />
        <g fill="none" stroke="#F3DDB4" strokeLinecap="round"><path d="M70 98 q4 -30 26 -38" strokeWidth="7" /><path d="M92 102 q2 -32 22 -42" strokeWidth="7" /><path d="M116 101 q0 -28 16 -36" strokeWidth="7" /></g>
        <g fill="#F8EBCF" opacity=".75"><circle cx="64" cy="82" r="1.600" /><circle cx="84" cy="72" r="1.300" /><circle cx="110" cy="66" r="1.600" /><circle cx="138" cy="84" r="1.500" /><circle cx="130" cy="98" r="1.200" /></g>
        <path d="M150 20 q22 8 40 34" stroke="#C9A45B" strokeWidth="2" fill="none" /><g fill="#DDBB72">{[0, 1, 2, 3, 4].map(i => <ellipse key={i} cx={156 + i * 7} cy={22 + i * 6} rx="5" ry="2.400" transform={\`rotate(\${20 + i * 6} \${156 + i * 7} \${22 + i * 6})\`} />)}</g>
      </svg>
    );
  }
  if (art === 'glaze') {
    return (
      <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(styles.photo)}>
        <rect width="200" height="160" fill="#D8D3CB" /><rect y="112" width="200" height="48" fill="#9A7F68" />
        <path d="M58 48 h64 q-2 14 6 30 q10 40 -38 42 q-48 -2 -38 -42 q8 -16 6 -30z" fill="#205E9E" />
        <path d="M58 48 h64 q-1 10 2 20 q-10 14 -20 4 q-8 14 -20 2 q-10 12 -26 -6 q1 -10 0 -20z" fill="#79B7DE" />
        <ellipse cx="90" cy="48" rx="32" ry="7" fill="#143E6B" /><path d="M70 82 q-6 18 2 28" stroke="#fff" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" fill="none" />
        <g><rect x="140" y="92" width="18" height="24" fill="#2F7FB8" /><rect x="162" y="96" width="18" height="20" fill="#3E9BA5" /></g>
      </svg>
    );
  }
  if (art === 'bike') {
    return (
      <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(styles.photo)}>
        <rect width="200" height="160" fill="#E8B04B" /><rect y="118" width="200" height="42" fill="#5B5F66" /><path d="M0 118h200" stroke="#fff" strokeWidth="3" opacity=".6" />
        <g fill="none" stroke="#1E2A33" strokeWidth="5"><circle cx="62" cy="100" r="27" /><circle cx="142" cy="100" r="27" /></g>
        <path d="M62 100 L84 62 H128 L98 100z M84 62 L98 100 M128 62 L142 100" fill="none" stroke="#C6382F" strokeWidth="6" strokeLinejoin="round" />
        <path d="M80 54 h-14 M80 54 l4 8 M128 62 l-5 -14 h14 q6 0 6 6" stroke="#1E2A33" strokeWidth="5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(styles.photo)}>
      <rect width="200" height="160" fill="#A8CBD4" /><path d="M0 120h200v40H0z" fill="#6E7B80" /><path d="M10 40v80M50 40v80M90 40v80M130 40v80M170 40v80M0 52h200" stroke="#5B6A70" strokeWidth="4" />
      <path d="M52 96h60l-8 48H60z" fill="#C2643B" /><path d="M48 90h68v10H48z" fill="#D9794C" />
      <path d="M82 92 q-4 -40 6 -74 M82 70 q-22 -4 -34 -20 M84 56 q24 -4 34 -22 M83 80 q26 2 38 -10" stroke="#3E7A3C" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g fill="#4F9448"><ellipse cx="50" cy="44" rx="15" ry="9" /><ellipse cx="120" cy="30" rx="15" ry="9" /><ellipse cx="90" cy="18" rx="13" ry="10" /><ellipse cx="124" cy="66" rx="14" ry="8" /></g>
      <g fill="#DB3A2B"><circle cx="64" cy="62" r="8" /><circle cx="104" cy="50" r="9" /><circle cx="72" cy="78" r="7" /><circle cx="108" cy="80" r="8" /><circle cx="92" cy="66" r="7" /></g>
    </svg>
  );
}

// ============= SCREEN =============

type Tab = 'lab' | 'drafts' | 'results';

const TOKENS = {
  '--a': 'light-dark(#A34A00, #FFB25C)',
  '--a-tint': 'light-dark(#FFEBD6, #3D2A14)',
  '--b': 'light-dark(#00687D, #5FD3EA)',
  '--b-tint': 'light-dark(#D8F2F7, #103640)',
  '--on-side': 'light-dark(#FFFFFF, #10181B)',
} as CSSProperties;

function sideName(side: Side) {
  return side === 'a' ? 'A' : 'B';
}

export default function MobileCaptionAbLab() {
  const [tab, setTab] = useState<Tab>('lab');
  const [drafts, setDrafts] = useState(DRAFTS);
  const [openId, setOpenId] = useState('bread');
  const [side, setSide] = useState<Side>('a');
  const [unfolded, setUnfolded] = useState(false);
  const [editing, setEditing] = useState<Side | null>(null);
  const [text, setText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const draft = drafts.find(d => d.id === openId) ?? drafts[0];
  const words = compare(draft.a, draft.b);
  const shown = words[side];
  const cut = shown.some(w => w.folded);
  const openA = readOpening(draft.a);
  const openB = readOpening(draft.b);
  const test = results(draft);
  const done = draft.hours !== null && draft.hours >= TEST_HOURS;

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const patch = (change: Partial<Draft>) => setDrafts(now => now.map(d => (d.id === draft.id ? {...d, ...change} : d)));

  const edit = (which: Side) => {
    setText(draft[which]);
    setEditing(which);
  };

  const save = () => {
    if (editing === null || text.trim() === '') return;
    patch(editing === 'a' ? {a: text.trim(), hours: null, scheduled: null} : {b: text.trim(), hours: null, scheduled: null});
    setSide(editing);
    setEditing(null);
    setToast(draft.hours === null ? 'Caption saved' : 'Caption saved. The test will start over.');
  };

  const preview = text.trim();
  const previewCut = preview.length > FOLD ? preview.lastIndexOf(' ', FOLD) : preview.length;

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.bar)}>
          {tab === 'lab' ? (
            <IconButton label="All drafts" variant="ghost" icon={<Icon icon={ChevronLeftIcon} />} style={TOUCH} onClick={() => setTab('drafts')} />
          ) : (
            <FoldMark />
          )}
          <h1 {...stylex.props(styles.barTitle)}>{tab === 'lab' ? draft.title : tab === 'drafts' ? 'Drafts' : 'What worked'}</h1>
          <span {...stylex.props(styles.barEnd)} />
        </header>

        <div {...stylex.props(styles.scroll)} key={tab}>
          {tab === 'lab' ? (
            <>
              <article {...stylex.props(styles.post)} aria-label={\`Post with caption \${sideName(side)}\`}>
                <div {...stylex.props(styles.author)}>
                  <span {...stylex.props(styles.face)} aria-hidden="true">
                    <svg viewBox="0 0 32 32" width="32" height="32"><rect width="32" height="32" fill="#F0C9A0" /><path d="M4 32q0-10 12-10t12 10z" fill="#2F6B62" /><path d="M7 15q-1-11 9-11t9 11q1 6-2 8V13q-5 1-8-3-2 4-6 4v9q-3-2-2-8z" fill="#5A2E1B" /><ellipse cx="16" cy="15.500" rx="6" ry="7" fill="#D99A6C" /><path d="M9.500 13q4 0 6.500-4 3 4 6.500 4-1-7-6.500-7t-6.500 7z" fill="#5A2E1B" /></svg>
                  </span>
                  <span {...stylex.props(styles.handle)}>nell.bakes</span>
                </div>
                <div {...stylex.props(styles.postArt)}><Photo art={draft.art} /></div>
                <div {...stylex.props(styles.postIcons)} aria-hidden="true">
                  <Icon icon={HeartIcon} size="lg" /><Icon icon={MessageCircleIcon} size="lg" /><Icon icon={SendIcon} size="lg" />
                  <span {...stylex.props(styles.postSave)}><Icon icon={BookmarkIcon} size="lg" /></span>
                </div>
                <Caption words={shown} side={side} unfolded={unfolded} />
                {cut ? (
                  <button type="button" {...stylex.props(styles.more)} onClick={() => setUnfolded(!unfolded)}>
                    {unfolded ? 'Show what the feed shows' : 'Show the rest'}
                  </button>
                ) : null}
              </article>

              <div role="radiogroup" aria-label="Caption" {...stylex.props(styles.switch)}>
                <span {...stylex.props(styles.thumb, side === 'b' && styles.thumbB)} aria-hidden="true" />
                {(['a', 'b'] as Side[]).map(s => (
                  <button key={s} type="button" role="radio" aria-checked={side === s} {...stylex.props(styles.switchItem, side === s && styles.switchOn)} onClick={() => setSide(s)}>
                    Caption {sideName(s)}
                  </button>
                ))}
              </div>

              <div {...stylex.props(styles.compareHead)}>
                <h2 {...stylex.props(styles.h2)}>Before the cut</h2>
                <button type="button" {...stylex.props(styles.quiet)} onClick={() => edit(side)}><Icon icon={PencilIcon} size="sm" />Edit {sideName(side)}</button>
              </div>
              <table {...stylex.props(styles.table)}>
                <thead>
                  <tr>
                    <th scope="col" {...stylex.props(styles.th, styles.left)}><span {...stylex.props(styles.hidden)}>Check</span></th>
                    <th scope="col" {...stylex.props(styles.th)}><span {...stylex.props(styles.dot, styles.dotA)}>A</span></th>
                    <th scope="col" {...stylex.props(styles.th)}><span {...stylex.props(styles.dot, styles.dotB)}>B</span></th>
                  </tr>
                </thead>
                <tbody>
                  <Check name="Words in the first sentence" a={String(openA.first)} b={String(openB.first)} good={openA.first === openB.first ? null : openA.first < openB.first ? 'a' : 'b'} />
                  <Check name="Has a number" a={openA.number ? 'Yes' : 'No'} b={openB.number ? 'Yes' : 'No'} good={openA.number === openB.number ? null : openA.number ? 'a' : 'b'} />
                  <Check name="Speaks to the reader" a={openA.you ? 'Yes' : 'No'} b={openB.you ? 'Yes' : 'No'} good={openA.you === openB.you ? null : openA.you ? 'a' : 'b'} />
                  <Check name="Caption that shows" a={\`\${openA.whole}%\`} b={\`\${openB.whole}%\`} good={openA.whole === openB.whole ? null : openA.whole > openB.whole ? 'a' : 'b'} />
                </tbody>
              </table>
              <p {...stylex.props(styles.note)}>{words.shared} words are the same in both. Colored words are only in {sideName(side)}.</p>

              <section aria-label="Test" {...stylex.props(styles.test)}>
                {draft.hours === null ? (
                  <>
                    <h2 {...stylex.props(styles.h2)}>Let followers pick</h2>
                    <p {...stylex.props(styles.testText)}>Half see A and half see B for six hours. The one saved more often stays up.</p>
                    <button type="button" {...stylex.props(styles.primary)} onClick={() => patch({hours: 1})}><Icon icon={FlaskConicalIcon} size="sm" />Start the test</button>
                  </>
                ) : (
                  <>
                    <div {...stylex.props(styles.testHead)}>
                      <h2 {...stylex.props(styles.h2)}>{done ? (test.sure ? \`\${sideName(test.leader)} won\` : 'Too close to call') : \`Hour \${draft.hours} of \${TEST_HOURS}\`}</h2>
                      <span {...stylex.props(styles.hours)} aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6].map(h => <span key={h} {...stylex.props(styles.hour, h <= (draft.hours ?? 0) && styles.hourOn)} />)}
                      </span>
                    </div>
                    <Rate side="a" rate={test.rate[0]} saves={test.saves[0]} people={test.people} lead={test.leader === 'a'} />
                    <Rate side="b" rate={test.rate[1]} saves={test.saves[1]} people={test.people} lead={test.leader === 'b'} />
                    <p {...stylex.props(styles.testText)}>
                      {test.sure ? \`\${sideName(test.leader)} is ahead by more than chance would explain.\` : 'The gap is still small enough to be luck.'}
                    </p>
                    {done ? (
                      <button type="button" disabled={draft.scheduled !== null} {...stylex.props(styles.primary, draft.scheduled !== null && styles.primaryDone)} onClick={() => {
                        const pick = test.sure ? test.leader : side;
                        patch({scheduled: pick});
                        setToast(\`Caption \${sideName(pick)} is on the post\`);
                      }}>
                        {draft.scheduled !== null ? <><Icon icon={CheckIcon} size="sm" />Caption {sideName(draft.scheduled)} is up</> : \`Keep caption \${sideName(test.sure ? test.leader : side)}\`}
                      </button>
                    ) : (
                      <div {...stylex.props(styles.testButtons)}>
                        <Button label="Stop" size="lg" style={{height: 48, paddingInline: 22}} onClick={() => patch({hours: null})} />
                        <button type="button" {...stylex.props(styles.primary, styles.grow)} onClick={() => patch({hours: (draft.hours ?? 0) + 1})}>Skip to the next hour</button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </>
          ) : null}

          {tab === 'drafts' ? (
            <ul {...stylex.props(styles.list)}>
              {drafts.map(d => {
                const r = results(d);
                const status = d.scheduled ? \`Caption \${sideName(d.scheduled)} is up\` : d.hours === null ? 'Not tested yet' : d.hours >= TEST_HOURS ? (r.sure ? \`\${sideName(r.leader)} won. Ready to post.\` : 'Finished, too close to call') : \`Testing, hour \${d.hours} of \${TEST_HOURS}\`;
                return (
                  <li key={d.id}>
                    <button type="button" {...stylex.props(styles.row)} onClick={() => { setOpenId(d.id); setSide('a'); setUnfolded(false); setTab('lab'); }}>
                      <span {...stylex.props(styles.rowArt)}><Photo art={d.art} /></span>
                      <span {...stylex.props(styles.rowText)}>
                        <span {...stylex.props(styles.rowTitle)}>{d.title}</span>
                        <span {...stylex.props(styles.rowLine)}><b {...stylex.props(styles.inkA)}>A</b> {d.a}</span>
                        <span {...stylex.props(styles.rowLine)}><b {...stylex.props(styles.inkB)}>B</b> {d.b}</span>
                        <span {...stylex.props(styles.rowStatus)}>{status}</span>
                      </span>
                      <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {tab === 'results' ? (
            <>
              <p {...stylex.props(styles.lede)}>Saves per 100 people. The gap decides it.</p>
              <ul {...stylex.props(styles.list)}>
                {[
                  ...drafts.filter(d => d.hours !== null && d.hours >= TEST_HOURS).map(d => {
                    const r = results(d);
                    return {title: d.title, won: r.sure ? \`\${sideName(r.leader)} was saved more often\` : 'Too close to call', a: r.rate[0], b: r.rate[1], winner: r.sure ? r.leader : null};
                  }),
                  ...FINISHED,
                ].map(f => (
                  <li key={f.title} {...stylex.props(styles.finished)}>
                    <span {...stylex.props(styles.rowTitle)}>{f.title}</span>
                    <span {...stylex.props(styles.rowStatus)}>{f.won}</span>
                    <Gap a={f.a} b={f.b} winner={f.winner} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>{toast ? <div {...stylex.props(styles.toast)}>{toast}</div> : null}</div>

        <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
          {([['drafts', 'Drafts'], ['lab', 'Compare'], ['results', 'Results']] as [Tab, string][]).map(([id, name]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} {...stylex.props(styles.tab, tab === id && styles.tabOn)} onClick={() => { setTab(id); setToast(null); }}>
              <TabGlyph id={id} on={tab === id} />
              {name}
            </button>
          ))}
        </nav>
      </main>

      <BottomSheet label={\`Edit caption \${editing ? sideName(editing) : ''}\`} purpose="form" isOpen={editing !== null} onOpenChange={open => { if (!open) setEditing(null); }}>
        <div style={TOKENS} {...stylex.props(styles.editor)}>
          <Heading level={2}>Caption {editing ? sideName(editing) : ''}</Heading>
          <TextArea label="Caption" isLabelHidden value={text} onChange={setText} rows={5} width="100%" />
          <div {...stylex.props(styles.meter)} role="img" aria-label={\`\${previewCut} of \${preview.length} characters show in the feed\`}>
            <span {...stylex.props(styles.meterSeen)} style={{width: \`\${Math.min(100, (Math.min(preview.length, FOLD) / 220) * 100)}%\`}} />
            <span {...stylex.props(styles.meterRest)} style={{width: \`\${Math.min(60, (Math.max(0, preview.length - FOLD) / 220) * 100)}%\`}} />
            <span {...stylex.props(styles.meterCut)} style={{left: \`\${(FOLD / 220) * 100}%\`}} />
          </div>
          <p {...stylex.props(styles.editorNote)}>
            {preview.length === 0 ? 'Write something first.' : preview.length <= FOLD ? \`All of it shows. \${FOLD - preview.length} characters to spare.\` : \`The feed stops at “\${preview.slice(0, previewCut).split(' ').slice(-3).join(' ')}”\`}
          </p>
          <div {...stylex.props(styles.testButtons)}>
            <Button label="Cancel" size="lg" style={{height: 48, paddingInline: 22}} onClick={() => setEditing(null)} />
            <button type="button" disabled={preview === ''} {...stylex.props(styles.primary, styles.grow, preview === '' && styles.primaryOff)} onClick={save}>Save</button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

/** Shared words slide from where they were to where they are; new ones fade in. */
function Caption({words, side, unfolded}: {words: Word[]; side: Side; unfolded: boolean}) {
  const box = useRef<HTMLParagraphElement>(null);
  const spots = useRef<Map<string, {x: number; y: number}>>(new Map());

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map<string, {x: number; y: number}>();
    for (const word of el.querySelectorAll<HTMLElement>('[data-word]')) {
      const key = word.dataset.word ?? '';
      next.set(key, {x: word.offsetLeft, y: word.offsetTop});
      const from = spots.current.get(key);
      if (calm || spots.current.size === 0) continue;
      if (from) {
        const dx = from.x - word.offsetLeft;
        const dy = from.y - word.offsetTop;
        if (dx !== 0 || dy !== 0) word.animate([{transform: \`translate(\${dx}px, \${dy}px)\`}, {transform: 'none'}], {duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)'});
      } else {
        word.animate([{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}], {duration: 260, delay: 140, fill: 'backwards', easing: 'ease-out'});
      }
    }
    spots.current = next;
  }, [words, side, unfolded]);

  const visible = unfolded ? words : words.filter(w => !w.folded);
  const cut = !unfolded && visible.length < words.length;
  return (
    <p ref={box} {...stylex.props(styles.caption)}>
      <b>nell.bakes</b>{' '}
      {visible.map(w => (
        <span key={w.key}>
          <span data-word={w.key} {...stylex.props(styles.word, !w.shared && (side === 'a' ? styles.onlyA : styles.onlyB), w.folded && styles.wordFolded)}>{w.text}</span>{' '}
        </span>
      ))}
      {cut ? <span {...stylex.props(styles.ellipsis)}>… more</span> : null}
    </p>
  );
}

function Check({name, a, b, good}: {name: string; a: string; b: string; good: Side | null}) {
  return (
    <tr>
      <th scope="row" {...stylex.props(styles.td, styles.left)}>{name}</th>
      <td {...stylex.props(styles.td, good === 'a' && styles.goodA)}>{a}</td>
      <td {...stylex.props(styles.td, good === 'b' && styles.goodB)}>{b}</td>
    </tr>
  );
}

function Rate({side, rate, saves, people, lead}: {side: Side; rate: number; saves: number; people: number; lead: boolean}) {
  return (
    <div {...stylex.props(styles.rate)}>
      <span {...stylex.props(styles.dot, side === 'a' ? styles.dotA : styles.dotB)}>{sideName(side)}</span>
      <span {...stylex.props(styles.rateTrack)}><span {...stylex.props(styles.rateFill, side === 'a' ? styles.fillA : styles.fillB)} style={{width: \`\${Math.min(100, rate * 10)}%\`}} /></span>
      <span {...stylex.props(styles.rateNumber, lead && styles.rateLead)}>{saves}<span {...stylex.props(styles.rateOf)}> of {people}</span></span>
    </div>
  );
}

/** Both rates on one line, with the distance between them filled in. */
function Gap({a, b, winner}: {a: number; b: number; winner: Side | null}) {
  const x = (v: number) => 14 + v * 32;
  // The labels lean in under their dots, but never far enough to touch.
  const middle = (x(a) + x(b)) / 2;
  const before = Math.min(x(Math.min(a, b)) + 6, middle - 5);
  const after = Math.max(x(Math.max(a, b)) - 6, middle + 5);
  return (
    <svg viewBox="0 0 340 44" width="100%" role="img" aria-label={\`A \${a.toFixed(1)}, B \${b.toFixed(1)} saves per 100\`} {...stylex.props(styles.gap)}>
      <path d="M14 14H334" stroke="var(--color-border-emphasized)" strokeWidth="2" strokeLinecap="round" />
      <path d={\`M\${x(a)} 14H\${x(b)}\`} stroke={winner === 'a' ? 'var(--a)' : winner === 'b' ? 'var(--b)' : 'var(--color-text-disabled)'} strokeWidth="6" strokeLinecap="round" />
      <circle cx={x(a)} cy="14" r="8" fill="var(--a)" stroke="var(--color-background-surface)" strokeWidth="2" />
      <circle cx={x(b)} cy="14" r="8" fill="var(--b)" stroke="var(--color-background-surface)" strokeWidth="2" />
      <text x={a <= b ? before : after} y="40" textAnchor={a <= b ? 'end' : 'start'} fill="var(--a)" fontSize="14" fontWeight="650">A {a.toFixed(1)}</text>
      <text x={a <= b ? after : before} y="40" textAnchor={a <= b ? 'start' : 'end'} fill="var(--b)" fontSize="14" fontWeight="650">B {b.toFixed(1)}</text>
    </svg>
  );
}

function FoldMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" role="img" aria-label="Twofold" {...stylex.props(styles.mark)}>
      <path d="M3 5h10v18H3z" fill="var(--a)" /><path d="M15 5l10 4v18l-10-4z" fill="var(--b)" />
    </svg>
  );
}

function TabGlyph({id, on}: {id: Tab; on: boolean}) {
  const w = on ? 2.2 : 1.8;
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {id === 'drafts' ? <><rect x="4" y="3.500" width="16" height="17" rx="3" /><path d="M8 9h8M8 13h8M8 17h4" /></> : null}
      {id === 'lab' ? <><path d="M4 5h7v14H4zM13 7l7 -2v14l-7 2z" /></> : null}
      {id === 'results' ? <><path d="M3 8h18M3 16h18" /><circle cx="8" cy="8" r="2.600" fill="var(--color-background-surface)" /><circle cx="16" cy="16" r="2.600" fill="var(--color-background-surface)" /></> : null}
    </svg>
  );
}

const TOUCH: CSSProperties = {width: 44, height: 44};
const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '52px', flexShrink: 0, paddingInline: '4px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  barTitle: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  barEnd: {width: '44px'},
  mark: {marginInline: '8px'},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', paddingBottom: '88px'},
  post: {paddingBottom: '4px'},
  author: {display: 'flex', alignItems: 'center', gap: '10px', height: '52px', paddingInline: '16px'},
  face: {display: 'flex', borderRadius: '50%', overflow: 'hidden'},
  handle: {fontSize: '15px', fontWeight: 600},
  postArt: {height: '222px', overflow: 'hidden'},
  photo: {display: 'block', width: '100%', height: '100%'},
  postIcons: {display: 'flex', alignItems: 'center', gap: '16px', height: '46px', paddingInline: '16px'},
  postSave: {marginInlineStart: 'auto', display: 'flex'},
  caption: {position: 'relative', margin: 0, paddingInline: '16px', minHeight: '69px', fontSize: '16px', lineHeight: '23px'},
  word: {display: 'inline-block', borderRadius: '4px'},
  wordFolded: {opacity: 0.55},
  onlyA: {color: 'var(--a)', backgroundColor: 'var(--a-tint)', boxShadow: '0 0 0 2px var(--a-tint)', fontWeight: 550},
  onlyB: {color: 'var(--b)', backgroundColor: 'var(--b-tint)', boxShadow: '0 0 0 2px var(--b-tint)', fontWeight: 550},
  ellipsis: {whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},
  more: {height: '44px', marginInlineStart: '8px', paddingInline: '8px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '14px', fontWeight: 550, cursor: 'pointer', borderRadius: 'var(--radius-element)', ...focus},
  switch: {position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr', height: '50px', marginInline: '16px', marginTop: '4px', borderRadius: '14px', backgroundColor: 'var(--color-background-muted)'},
  thumb: {position: 'absolute', top: '3px', bottom: '3px', left: '3px', width: 'calc(50% - 3px)', borderRadius: '11px', backgroundColor: 'var(--a)', transitionProperty: 'transform, background-color', transitionDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  thumbB: {transform: 'translateX(100%)', backgroundColor: 'var(--b)'},
  switchItem: {position: 'relative', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', borderRadius: '12px', ...focus},
  switchOn: {color: 'var(--on-side)'},
  compareHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '16px 6px', paddingTop: '20px'},
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em'},
  quiet: {display: 'inline-flex', alignItems: 'center', gap: '6px', height: '44px', paddingInline: '10px', borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 600, cursor: 'pointer', borderRadius: 'var(--radius-element)', ...focus},
  table: {width: 'calc(100% - 32px)', marginInline: '16px', borderCollapse: 'collapse', fontSize: '15px', fontVariantNumeric: 'tabular-nums'},
  th: {width: '64px', paddingBlock: '4px', textAlign: 'center'},
  left: {width: 'auto', textAlign: 'start', fontWeight: 400},
  td: {height: '44px', padding: 0, textAlign: 'center', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},
  goodA: {color: 'var(--a)', fontWeight: 700},
  goodB: {color: 'var(--b)', fontWeight: 700},
  dot: {display: 'inline-grid', placeItems: 'center', width: '24px', height: '24px', borderRadius: '7px', color: 'var(--on-side)', fontSize: '13px', fontWeight: 700, flexShrink: 0},
  dotA: {backgroundColor: 'var(--a)'},
  dotB: {backgroundColor: 'var(--b)'},
  hidden: {position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)'},
  note: {margin: 0, paddingInline: '16px', paddingTop: '10px', fontSize: '13px', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  test: {display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '24px', paddingInline: '16px', paddingTop: '20px', borderTopWidth: '8px', borderTopStyle: 'solid', borderTopColor: 'var(--color-background-muted)'},
  testHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  testText: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  testButtons: {display: 'flex', gap: '10px', marginTop: '4px'},
  hours: {display: 'flex', gap: '4px'},
  hour: {width: '16px', height: '6px', borderRadius: '3px', backgroundColor: 'var(--color-border-emphasized)'},
  hourOn: {backgroundColor: 'var(--color-text-primary)'},
  rate: {display: 'flex', alignItems: 'center', gap: '12px', height: '36px', fontVariantNumeric: 'tabular-nums'},
  rateTrack: {flex: 1, height: '16px', borderRadius: '5px', backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  rateFill: {display: 'block', height: '100%', borderRadius: '5px', transitionProperty: 'width', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  fillA: {backgroundColor: 'var(--a)'},
  fillB: {backgroundColor: 'var(--b)'},
  rateNumber: {width: '92px', textAlign: 'end', fontSize: '16px', whiteSpace: 'nowrap'},
  rateLead: {fontWeight: 700},
  rateOf: {fontSize: '13px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  primary: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', height: '48px', paddingInline: '22px', borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)', fontSize: '16px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, transitionProperty: 'transform', transitionDuration: '120ms', ...focus},
  primaryDone: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-primary)', cursor: 'default'},
  primaryOff: {opacity: 0.4, cursor: 'default'},
  grow: {flex: 1},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  row: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', paddingInline: '16px 12px', paddingBlock: '14px', borderWidth: 0, borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  rowArt: {width: '76px', height: '96px', flexShrink: 0, borderRadius: '10px', overflow: 'hidden'},
  rowText: {flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px'},
  rowTitle: {fontSize: '17px', lineHeight: '22px', fontWeight: 650},
  rowLine: {fontSize: '14px', lineHeight: '20px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  inkA: {color: 'var(--a)'},
  inkB: {color: 'var(--b)'},
  rowStatus: {fontSize: '14px', lineHeight: '20px', color: 'var(--color-text-primary)'},
  lede: {margin: 0, paddingInline: '16px', paddingTop: '16px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  finished: {display: 'flex', flexDirection: 'column', gap: '2px', paddingInline: '16px', paddingTop: '18px', paddingBottom: '10px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  gap: {display: 'block', marginTop: '10px', fontVariantNumeric: 'tabular-nums'},
  toastDock: {position: 'relative', height: 0, zIndex: 3},
  toast: {position: 'absolute', bottom: '10px', insetInline: '16px', paddingBlock: '14px', paddingInline: '16px', borderRadius: '14px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', fontSize: '15px', fontWeight: 550, boxShadow: 'var(--shadow-high)', animationName: rise, animationDuration: '220ms'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '66px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--color-text-primary)', fontWeight: 700},
  editor: {display: 'flex', flexDirection: 'column', gap: '14px'},
  meter: {position: 'relative', display: 'flex', height: '10px', borderRadius: '5px', backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  meterSeen: {backgroundColor: 'var(--color-text-primary)'},
  meterRest: {backgroundColor: 'var(--color-text-disabled)'},
  meterCut: {position: 'absolute', top: 0, bottom: 0, width: '3px', marginInlineStart: '-1px', backgroundColor: 'var(--color-background-surface)'},
  editorNote: {margin: 0, marginTop: '-4px', fontSize: '14px', color: 'var(--color-text-secondary)'},
});
`;export{e as default};