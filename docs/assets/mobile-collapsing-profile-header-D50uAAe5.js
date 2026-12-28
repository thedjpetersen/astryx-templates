var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Marquee: a cut-paper artist's profile whose header folds up as you scroll.
 *
 * Frame: one phone column. Everything scrolls under a 52px bar.
 *
 * What happens on the way up, all driven by scroll position:
 * - The cover is five sheets of paper. Near sheets leave faster than far ones.
 * - The portrait shrinks along with the scroll and lands in the bar.
 * - Once the name is off screen, the bar shows it. Once Follow is off screen,
 *   a small one appears in the bar.
 * - The tabs stop under the bar and stay there.
 * The scroll handler only writes one number to the page; nothing re-renders
 * until a line is crossed. With reduced motion the sheets move as one.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page. Pieces open in a bottom sheet.
 *
 * Container policy: art sits edge to edge in two columns. No cards.
 *
 * Fixture policy: one artist, ten pieces, all drawn in SVG. No clocks.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronLeftIcon, HeartIcon, ShareIcon} from 'lucide-react';

// ============= THE ARTIST =============

type Piece = 'heron' | 'moon' | 'fish' | 'house' | 'fox' | 'fern' | 'boat' | 'whale' | 'lamp' | 'owl';

interface Work {
  id: Piece;
  title: string;
  made: string;
  sheets: number;
  hours: number;
  likes: number;
  tall: boolean;
  about: string;
}

const WORKS: Work[] = [
  {id: 'heron', title: 'Heron, waiting', made: 'June 2026', sheets: 14, hours: 22, likes: 1840, tall: true, about: 'The legs are one piece. I cut them last, with the door locked.'},
  {id: 'moon', title: 'Low moon', made: 'June 2026', sheets: 6, hours: 5, likes: 962, tall: false, about: 'Made in one evening to use up a sheet of yellow I’d been saving.'},
  {id: 'fish', title: 'Four sardines', made: 'May 2026', sheets: 9, hours: 11, likes: 2304, tall: false, about: 'Each scale is a hole punch and a bit of patience.'},
  {id: 'fox', title: 'Fox in the leeks', made: 'May 2026', sheets: 11, hours: 16, likes: 3120, tall: true, about: 'He was real. The leeks were mine.'},
  {id: 'house', title: 'My grandmother’s street', made: 'April 2026', sheets: 18, hours: 30, likes: 2671, tall: true, about: 'Hers is the blue one with the light on.'},
  {id: 'whale', title: 'Whale, passing', made: 'April 2026', sheets: 7, hours: 9, likes: 1498, tall: false, about: 'The water is tracing paper, four layers deep.'},
  {id: 'fern', title: 'Fern study', made: 'March 2026', sheets: 5, hours: 14, likes: 740, tall: false, about: 'Folded once, cut once, opened very slowly.'},
  {id: 'boat', title: 'Two boats', made: 'March 2026', sheets: 8, hours: 7, likes: 1105, tall: true, about: 'Cut on the ferry. You can see where it hit a wave.'},
  {id: 'owl', title: 'Barn owl', made: 'February 2026', sheets: 13, hours: 19, likes: 2210, tall: true, about: 'Forty-one feathers. I counted because someone asked.'},
  {id: 'lamp', title: 'Night light', made: 'January 2026', sheets: 10, hours: 12, likes: 890, tall: true, about: 'Made to be lit from behind. It hangs in my hall.'},
];

const FOLLOWERS = 12438;

const TABS = [
  {id: 'work', name: 'Work'},
  {id: 'shows', name: 'Shows'},
  {id: 'about', name: 'About'},
] as const;
type Tab = (typeof TABS)[number]['id'];

const SHOWS = [
  {day: '18', month: 'Jul', name: 'Night Paper', place: 'Alder Hall, Portland', note: 'Opens at 6, free'},
  {day: '02', month: 'Aug', name: 'Cutting workshop', place: 'Alder Hall, Portland', note: '3 of 12 places left'},
  {day: '14', month: 'Sep', name: 'Small Works', place: 'Room 9, Seattle', note: 'With five others'},
];

// ============= LAYOUT NUMBERS =============

const COVER = 232;
const BAR = 52;
const FACE = 92;
const SMALL = 34;
/** Where the portrait starts, and where it comes to rest. */
const FACE_FROM = {x: 20, y: COVER - 50};
const FACE_TO = {x: 50, y: 9};
const TRAVEL = FACE_FROM.y - FACE_TO.y;

const TOKENS = {
  '--ink': 'light-dark(#17313B, #F2E6D2)',
  '--ink-on': 'light-dark(#FFFFFF, #14242B)',
  '--coral': 'light-dark(#C73E1D, #FF8A66)',
} as CSSProperties;

export default function MobileCollapsingProfileHeader() {
  const [tab, setTab] = useState<Tab>('work');
  const [from, setFrom] = useState(1);
  const [following, setFollowing] = useState(false);
  const [liked, setLiked] = useState<Piece[]>(['whale']);
  const [openId, setOpenId] = useState<Piece | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [marks, setMarks] = useState({solid: false, name: false, follow: false, docked: false});

  const phone = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const followRef = useRef<HTMLButtonElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    const root = phone.current;
    if (!el || !root) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const y = el.scrollTop;
      root.style.setProperty('--y', String(y));
      root.style.setProperty('--p', String(Math.max(0, Math.min(1, y / TRAVEL))));
      const top = root.getBoundingClientRect().top + BAR;
      const next = {
        solid: y >= COVER - BAR,
        name: (nameRef.current?.getBoundingClientRect().bottom ?? 999) < top + 6,
        follow: (followRef.current?.getBoundingClientRect().bottom ?? 999) < top + 6,
        docked: (tabsRef.current?.getBoundingClientRect().top ?? 999) <= top + 1,
      };
      setMarks(old => (old.solid === next.solid && old.name === next.name && old.follow === next.follow && old.docked === next.docked ? old : next));
    };
    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(read);
    };
    read();
    el.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const go = (next: Tab) => {
    const order = TABS.map(t => t.id);
    setFrom(order.indexOf(next) >= order.indexOf(tab) ? 1 : -1);
    setTab(next);
    // Keep the header folded, but start the new list at its top.
    const el = scroller.current;
    const bar = tabsRef.current;
    if (el && bar && marks.docked) el.scrollTop = (bar.parentElement?.offsetTop ?? 0) - BAR;
  };

  const open = WORKS.find(w => w.id === openId);
  const at = TABS.findIndex(t => t.id === tab);
  const isLiked = (id: Piece) => liked.includes(id);

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main ref={phone} {...stylex.props(styles.phone)}>
        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <Cover />

          <section aria-label="Profile" {...stylex.props(styles.hero)}>
            <div {...stylex.props(styles.heroTop)}>
              <button ref={followRef} type="button" aria-pressed={following} {...stylex.props(styles.follow, following && styles.followOn)} onClick={() => setFollowing(!following)}>
                <Tick on={following} />{following ? 'Following' : 'Follow'}
              </button>
            </div>
            <h1 ref={nameRef} {...stylex.props(styles.name)}>Ines Okafor</h1>
            <p {...stylex.props(styles.bio)}>I cut paper into animals and other people’s houses. No glue on Sundays.</p>
            <dl {...stylex.props(styles.stats)}>
              <div {...stylex.props(styles.stat)}><dd {...stylex.props(styles.statNumber)}>{(FOLLOWERS + (following ? 1 : 0)).toLocaleString('en-US')}</dd><dt {...stylex.props(styles.statName)}>followers</dt></div>
              <div {...stylex.props(styles.stat)}><dd {...stylex.props(styles.statNumber)}>248</dd><dt {...stylex.props(styles.statName)}>pieces</dt></div>
              <div {...stylex.props(styles.stat)}><dd {...stylex.props(styles.statNumber)}>31</dd><dt {...stylex.props(styles.statName)}>shows</dt></div>
            </dl>
          </section>

          <div {...stylex.props(styles.body)}>
            <div ref={tabsRef} role="tablist" aria-label="Profile sections" {...stylex.props(styles.tabs, marks.docked && styles.tabsDocked)}>
              {TABS.map(t => (
                <button key={t.id} type="button" role="tab" id={\`tab-\${t.id}\`} aria-selected={t.id === tab} aria-controls="panel" {...stylex.props(styles.tab, t.id === tab && styles.tabOn)} onClick={() => go(t.id)}>{t.name}</button>
              ))}
              <span aria-hidden="true" {...stylex.props(styles.underline)} style={{transform: \`translateX(\${at * 100}%)\`}} />
            </div>

            <div key={tab} id="panel" role="tabpanel" aria-labelledby={\`tab-\${tab}\`} {...stylex.props(styles.panel, from > 0 ? styles.fromRight : styles.fromLeft)}>
              {tab === 'work' ? (
                <div {...stylex.props(styles.wall)}>
                  {[0, 1].map(col => (
                    <div key={col} {...stylex.props(styles.column)}>
                      {WORKS.filter((_, i) => i % 2 === col).map(w => (
                        <button key={w.id} type="button" aria-label={w.title} {...stylex.props(styles.piece, w.tall && styles.pieceTall)} onClick={() => setOpenId(w.id)}>
                          <Art piece={w.id} />
                          {isLiked(w.id) ? <span {...stylex.props(styles.pieceHeart)}><Icon icon={HeartIcon} size="sm" fill="currentColor" /></span> : null}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ) : null}
              {tab === 'shows' ? (
                <ul {...stylex.props(styles.shows)}>
                  {SHOWS.map(s => (
                    <li key={s.name} {...stylex.props(styles.show)}>
                      <span {...stylex.props(styles.date)}><b {...stylex.props(styles.dateDay)}>{s.day}</b>{s.month}</span>
                      <span {...stylex.props(styles.showText)}><span {...stylex.props(styles.showName)}>{s.name}</span><span>{s.place}</span><span>{s.note}</span></span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {tab === 'about' ? (
                <div {...stylex.props(styles.about)}>
                  <p {...stylex.props(styles.aboutText)}>I started with the backs of cereal boxes. Now it’s mostly 160 gram card, a scalpel, and a lamp I should have replaced years ago.</p>
                  <p {...stylex.props(styles.aboutText)}>Every piece is cut by hand and stacked with foam between the sheets, so the shadows are real.</p>
                  <p {...stylex.props(styles.aboutText)}>I take four commissions a season. Autumn is full. Winter opens October 1.</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <header {...stylex.props(styles.bar, marks.solid && styles.barSolid)}>
          <button type="button" aria-label="Back" {...stylex.props(styles.round, marks.solid && styles.roundPlain)} onClick={() => scroller.current?.scrollTo({top: 0, behavior: 'smooth'})}><Icon icon={ChevronLeftIcon} /></button>
          <span aria-hidden="true" {...stylex.props(styles.barName, marks.name && styles.barNameOn)}>Ines Okafor</span>
          {marks.follow ? <button type="button" aria-pressed={following} {...stylex.props(styles.barFollow, following && styles.barFollowOn)} onClick={() => setFollowing(!following)}>{following ? 'Following' : 'Follow'}</button> : null}
          <button type="button" aria-label="Share profile" {...stylex.props(styles.round, marks.solid && styles.roundPlain)} onClick={() => setToast('Link copied')}><Icon icon={ShareIcon} /></button>
        </header>
        <span {...stylex.props(styles.face)}><Portrait /></span>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>{toast ? <span {...stylex.props(styles.toast)}>{toast}</span> : null}</div>
      </main>

      <BottomSheet label={open?.title ?? 'Piece'} isOpen={open !== undefined} padding={0} height="tall" onOpenChange={o => { if (!o) setOpenId(null); }}>
        {open ? (
          <div style={TOKENS} {...stylex.props(styles.open)}>
            <div {...stylex.props(styles.openArt)}><Art piece={open.id} /></div>
            <div {...stylex.props(styles.openText)}>
              <div {...stylex.props(styles.openTop)}>
                <Heading level={2}>{open.title}</Heading>
                <button type="button" aria-pressed={isLiked(open.id)} aria-label={\`Like, \${open.likes + (isLiked(open.id) ? 1 : 0)}\`} {...stylex.props(styles.like, isLiked(open.id) && styles.likeOn)} onClick={() => setLiked(now => (now.includes(open.id) ? now.filter(x => x !== open.id) : [...now, open.id]))}>
                  <Icon icon={HeartIcon} fill={isLiked(open.id) ? 'currentColor' : 'none'} />{(open.likes + (isLiked(open.id) ? 1 : 0)).toLocaleString('en-US')}
                </button>
              </div>
              <p {...stylex.props(styles.aboutText)}>{open.about}</p>
              <p {...stylex.props(styles.openMade)}>{open.sheets} sheets, {open.hours} hours. {open.made}.</p>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

// ============= PAPER =============

function Cover() {
  return (
    <div {...stylex.props(styles.cover)} aria-hidden="true">
      <span {...stylex.props(styles.sheet)} style={{'--k': 0.62} as CSSProperties}>
        <svg viewBox="0 0 430 280" preserveAspectRatio="xMidYMid slice" {...stylex.props(styles.fill)}><rect width="430" height="280" fill="#F3C57B" /><circle cx="306" cy="92" r="48" fill="#FBF0D8" /><circle cx="306" cy="92" r="72" fill="#FBF0D8" opacity=".3" /></svg>
      </span>
      <CoverSheet k={0.5} color="#E58E5A" d="M0 118Q52 84 98 112T196 96 292 120 430 92V280H0z" />
      <CoverSheet k={0.36} color="#C9593B" d="M0 158L40 132 78 154 128 116 176 152 226 124 268 156 330 118 384 150 430 130V280H0z" />
      <CoverSheet k={0.2} color="#2F6B73" d="M0 186Q34 160 72 176T146 170Q176 150 214 172T300 176Q340 154 376 172T430 166V280H0z">
        <g fill="#2F6B73">{[[26, 170, 1], [58, 176, 0.7], [250, 172, 1.1], [398, 168, 1.2], [362, 174, 0.8]].map(([x, y, k]) => <path key={x} transform={\`translate(\${x} \${y}) scale(\${k})\`} d="M0 6L-12 6 -5 -8 -10 -8 -3 -22 -7 -22 0 -38 7 -22 3 -22 10 -8 5 -8 12 6z" />)}</g>
      </CoverSheet>
      <CoverSheet k={0} color="#17313B" d="M0 214Q60 196 120 210T250 206 350 212 430 200V280H0z">
        <g fill="#17313B"><path d="M330 208v-46q0-7 4-15l5-10 4 10q3 8 3 15v46zM336 138l-22 4 24-10zM344 208h-3v26h3zM332 208h3v26h-3z" /><path d="M200 210q2-30 -6-46M200 210q8-22 18-34M196 210q-8-20-20-28" fill="none" stroke="#17313B" strokeWidth="3" strokeLinecap="round" /></g>
      </CoverSheet>
    </div>
  );
}

function CoverSheet({k, color, d, children}: {k: number; color: string; d: string; children?: ReactNode}) {
  return (
    <span {...stylex.props(styles.sheet, styles.lift)} style={{'--k': k} as CSSProperties}>
      <svg viewBox="0 0 430 280" preserveAspectRatio="xMidYMid slice" {...stylex.props(styles.fill)}><path d={d} fill={color} />{children}</svg>
    </span>
  );
}

function Portrait() {
  return (
    <svg viewBox="0 0 92 92" {...stylex.props(styles.fill)} role="img" aria-label="Ines Okafor">
      <rect width="92" height="92" fill="#2F6B73" />
      <circle cx="46" cy="36" r="27" fill="#1C1210" /><circle cx="25" cy="44" r="13" fill="#1C1210" /><circle cx="67" cy="44" r="13" fill="#1C1210" />
      <path d="M10 96q4-28 36-28t36 28z" fill="#F0B24A" /><path d="M36 70q10 14 20 0l-3-6H39z" fill="#6E3F28" />
      <rect x="38" y="56" width="16" height="16" rx="6" fill="#6E3F28" /><ellipse cx="46" cy="45" rx="17" ry="20" fill="#85502F" />
      <path d="M28 42q1-19 18-19t18 19q-8-1-14-9-9 9-22 9z" fill="#1C1210" />
      <circle cx="39" cy="46" r="2.200" fill="#1C1210" /><circle cx="53" cy="46" r="2.200" fill="#1C1210" />
      <path d="M39 54q7 6 14 0" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" fill="none" />
      <circle cx="28" cy="54" r="3.500" fill="#E4572E" /><circle cx="64" cy="54" r="3.500" fill="#E4572E" />
    </svg>
  );
}

/** One sheet of card, with the shadow it throws on the sheet below. */
function L({children}: {children: ReactNode}) {
  return <g {...stylex.props(styles.lift)}>{children}</g>;
}

/** Each piece is a few flat shapes with a soft shadow between them, like stacked card. */
function Art({piece}: {piece: Piece}) {
  let art: ReactNode;
  let ground = '#F6E8D0';
  switch (piece) {
    case 'heron':
      ground = '#9CC5C9';
      art = (<><L><path d="M0 170Q50 156 100 168T200 160V260H0z" fill="#5E9AA3" /></L><L><path d="M0 204Q60 190 120 204T200 198V260H0z" fill="#2F6B73" /></L><L><path d="M96 150v78M108 150v78" stroke="#17313B" strokeWidth="4" strokeLinecap="round" /><path d="M58 128Q74 96 110 104q32 8 30 34-20 18-46 16-30-4-36-26z" fill="#F4F1EA" /><path d="M58 128q20-8 46 2t36 8q-20 18-46 16-30-4-36-26z" fill="#8296A5" /></L><L><path d="M126 112Q148 92 136 66q-8-18 4-30l14 6q-12 12-4 28 14 32-14 52z" fill="#F4F1EA" /><path d="M150 36l38 10-36 4z" fill="#F0B24A" /><path d="M144 34q-16-2-24 4 12 2 22 4z" fill="#17313B" /><circle cx="147" cy="40" r="2" fill="#17313B" /></L><L><path d="M20 260Q22 200 34 172M34 260Q36 210 26 186M176 260q-4-40 6-66" stroke="#17313B" strokeWidth="4" fill="none" strokeLinecap="round" /></L></>);
      break;
    case 'moon':
      ground = '#17313B';
      art = (<><L><circle cx="104" cy="118" r="54" fill="#F4C95D" /></L><L><path d="M0 170L40 142 74 164 118 132 156 160 200 136V260H0z" fill="#2F6B73" /></L><L><path d="M0 210Q50 186 104 204T200 194V260H0z" fill="#0E1F26" /></L><g fill="#F6E8D0"><circle cx="30" cy="54" r="2.500" /><circle cx="168" cy="44" r="3" /><circle cx="60" cy="30" r="2" /><circle cx="150" cy="84" r="2" /></g></>);
      break;
    case 'fish':
      ground = '#F0B24A';
      art = <>{[[64, '#2F6B73'], [112, '#17313B'], [160, '#5E9AA3'], [208, '#C9593B']].map(([y, c], i) => <L key={String(y)}><g transform={\`translate(\${i % 2 ? 6 : -6} \${Number(y) - 20})\`}><path d="M24 20Q66-6 130 14l30-14-6 20 6 20-30-14Q66 46 24 20z" fill={String(c)} /><path d="M56 11q6 9 0 18M72 8q7 12 0 24M88 8q7 12 0 24M104 9q6 11 0 22" stroke="#F6E8D0" strokeWidth="2.500" fill="none" strokeLinecap="round" /><circle cx="42" cy="17" r="3" fill="#F6E8D0" /></g></L>)}</>;
      break;
    case 'fox':
      ground = '#DDE3C4';
      art = (<><L><path d="M0 178Q60 164 120 178T200 172V260H0z" fill="#8AA86B" /></L><L><path d="M52 214q-6-52 30-72l36 2q34 22 28 70z" fill="#D65A2B" /><path d="M146 214q34 4 40-30 4-22-12-32 4 26-16 34-16 6-12 28z" fill="#D65A2B" /><path d="M186 184q4-22-12-32 0 14-6 22z" fill="#F6E8D0" /></L><L><path d="M62 84L68 54 90 74h22l22-20 6 30q0 34-38 58-40-24-40-58z" fill="#D65A2B" /><path d="M62 90q18 2 26 20 6 14 14 20 8-6 14-20 8-18 24-20 0 30-38 52-40-22-40-52z" fill="#F6E8D0" /><path d="M95 128h14l-7 9z" fill="#17313B" /><circle cx="84" cy="98" r="3.500" fill="#17313B" /><circle cx="120" cy="98" r="3.500" fill="#17313B" /></L><L><g stroke="#3F6B45" strokeWidth="7" strokeLinecap="round" fill="none"><path d="M20 262V204M20 208L6 178M20 208L34 172M64 262V214M64 218L50 190M64 218L80 188M150 262V212M150 216L136 188M150 216L166 186" /></g></L></>);
      break;
    case 'house':
      ground = '#F4B183';
      art = (<><L><path d="M0 120h40V88l22-20 22 20v32h34V70l20-22 20 22v50h42v140H0z" fill="#D9764F" /></L><L><path d="M6 132L34 106 62 132V260H6z" fill="#F6E8D0" /><path d="M138 128L168 98 198 128V260H138z" fill="#F0B24A" /><path d="M66 112L102 78 138 112V260H66z" fill="#2F6B73" /></L><L><g fill="#17313B"><rect x="16" y="146" width="14" height="20" /><rect x="40" y="146" width="14" height="20" /><rect x="150" y="142" width="14" height="22" /><rect x="174" y="142" width="14" height="22" /><rect x="112" y="128" width="16" height="22" /><rect x="24" y="196" width="20" height="64" /><rect x="158" y="196" width="20" height="64" /></g><rect x="76" y="128" width="16" height="22" fill="#FBE08A" /><rect x="90" y="192" width="24" height="68" fill="#F6E8D0" /></L><L><path d="M0 246h200v20H0z" fill="#17313B" /></L></>);
      break;
    case 'whale':
      ground = '#CFE3E2';
      art = (<><L><path d="M0 96Q25 84 50 96T100 96 150 96 200 96V260H0z" fill="#93BFC4" /></L><L><path d="M22 140Q50 98 108 106q44 6 60 34l22-20 2 34-20 8q-16 34-70 34Q40 194 22 140z" fill="#17313B" /><path d="M24 148q34 26 86 20 34-2 56-6-18 34-64 34Q42 194 24 148z" fill="#F6E8D0" /><circle cx="52" cy="142" r="3" fill="#F6E8D0" /></L><L><path d="M0 196Q25 182 50 196T100 196 150 196 200 196V260H0z" fill="#5E9AA3" /></L><L><path d="M0 224Q25 212 50 224T100 224 150 224 200 224V260H0z" fill="#2F6B73" /></L></>);
      break;
    case 'fern':
      ground = '#C9593B';
      art = (<><L><path d="M100 240Q96 130 110 36" stroke="#F6E8D0" strokeWidth="5" fill="none" strokeLinecap="round" /></L><L><g fill="#F6E8D0">{Array.from({length: 9}, (_, i) => { const y = 214 - i * 20; const w = 74 - i * 7; const x = 98 + i * 1.2; return <g key={i}><path d={\`M\${x} \${y}q\${w * 0.5} -26 \${w} -24q-\${w * 0.2} 22 -\${w} 24z\`} /><path d={\`M\${x} \${y}q-\${w * 0.5} -26 -\${w} -24q\${w * 0.2} 22 \${w} 24z\`} /></g>; })}</g></L></>);
      break;
    case 'boat':
      ground = '#F3C57B';
      art = (<><L><circle cx="50" cy="60" r="24" fill="#FBF0D8" /></L><L><path d="M0 158Q40 148 90 158T200 154V260H0z" fill="#5E9AA3" /></L><L><path d="M118 156V74l-44 76zM122 156V88l30 62z" fill="#F6E8D0" /><path d="M66 158h96q-8 24-28 24H92q-20 0-26-24z" fill="#C9593B" /></L><L><path d="M0 196Q50 184 100 196T200 192V260H0z" fill="#2F6B73" /></L><L><path d="M58 204V150l-28 48zM61 204v-44l20 40z" fill="#FBF0D8" /><path d="M24 206h66q-6 18-20 18H42q-14 0-18-18z" fill="#17313B" /></L></>);
      break;
    case 'owl':
      ground = '#2F6B73';
      art = (<><L><path d="M40 260V110q0-66 60-66t60 66v150z" fill="#C98B4A" /></L><L><path d="M60 260q-6-90 40-110 46 20 40 110z" fill="#F6E8D0" /><g fill="#C98B4A">{[[84, 190], [104, 190], [122, 196], [78, 212], [96, 212], [114, 214], [88, 234], [108, 236]].map(([x, y]) => <path key={\`\${x}\${y}\`} d={\`M\${x} \${y}q4 8 8 0z\`} />)}</g></L><L><path d="M100 146Q46 138 54 88q8-26 46-8 38-18 46 8 8 50-46 58z" fill="#FBF0D8" /><circle cx="80" cy="104" r="9" fill="#17313B" /><circle cx="120" cy="104" r="9" fill="#17313B" /><path d="M95 112h10l-5 18z" fill="#E58E5A" /></L><L><path d="M0 236q60-10 200 0v24H0z" fill="#17313B" /><path d="M82 230v14M92 230v14M108 230v14M118 230v14" stroke="#F0B24A" strokeWidth="5" strokeLinecap="round" /></L></>);
      break;
    default:
      ground = '#17313B';
      art = (<><circle cx="100" cy="130" r="86" fill="#F4C95D" opacity=".16" /><circle cx="100" cy="130" r="60" fill="#F4C95D" opacity=".22" /><L><path d="M64 96h72l18 78H46z" fill="#F4C95D" /></L><L><path d="M46 174h108v10H46zM92 184h16v52H92zM66 236h68v10H66z" fill="#C9593B" /></L><L><path d="M84 150q16-34 32 0l-6 24H90z" fill="#C9593B" opacity=".85" /><path d="M96 126l4-12 4 12z" fill="#C9593B" /></L></>);
  }
  return (
    <svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(styles.fill)}>
      <rect width="200" height="260" fill={ground} />
      {art}
    </svg>
  );
}

function Tick({on}: {on: boolean}) {
  return (
    <svg width={18} height="18" viewBox="0 0 18 18" aria-hidden="true" {...stylex.props(styles.tick, on && styles.tickOn)}>
      <path d="M3.500 9.500l3.800 3.800 7.200-8" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={on ? 0 : 1} {...stylex.props(styles.tickPath)} />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const calm = '@media (prefers-reduced-motion: reduce)';
const slideRight = stylex.keyframes({from: {opacity: 0, transform: 'translateX(28px)'}, to: {opacity: 1, transform: 'none'}});
const slideLeft = stylex.keyframes({from: {opacity: 0, transform: 'translateX(-28px)'}, to: {opacity: 1, transform: 'none'}});
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {position: 'relative', height: '100%', overflowY: 'auto', overflowX: 'hidden'},
  fill: {display: 'block', width: '100%', height: '100%'},
  lift: {filter: 'drop-shadow(0 -1px 2.500px rgba(20, 12, 4, .38))'},
  cover: {position: 'relative', height: \`\${COVER}px\`, overflow: 'hidden', backgroundColor: '#17313B', transformOrigin: 'center bottom', transform: 'scale(calc(1 + max(0, var(--y, 0) * -1) / 232))'},
  sheet: {position: 'absolute', insetInline: 0, top: 0, height: '280px', transform: {default: 'translateY(calc(var(--y, 0) * var(--k) * 1px))', [calm]: 'none'}},
  bar: {position: 'absolute', top: 0, insetInline: 0, zIndex: 3, display: 'flex', alignItems: 'center', gap: '4px', height: \`\${BAR}px\`, boxSizing: 'border-box', paddingInline: '4px', backgroundColor: 'transparent', transitionProperty: 'background-color', transitionDuration: '140ms'},
  barSolid: {backgroundColor: 'var(--color-background-surface)'},
  round: {position: 'relative', display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', color: '#17313B', cursor: 'pointer', transitionProperty: 'color', transitionDuration: '140ms', ...focus},
  roundPlain: {color: 'var(--color-text-primary)'},
  barName: {flex: 1, minWidth: 0, paddingInlineStart: '44px', fontSize: '17px', fontWeight: 650, opacity: 0, transform: 'translateY(8px)', transitionProperty: 'opacity, transform', transitionDuration: {default: '200ms', [calm]: '1ms'}, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  barNameOn: {opacity: 1, transform: 'none'},
  barFollow: {height: '44px', paddingInline: '12px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'transparent', color: 'var(--coral)', fontSize: '16px', fontWeight: 700, cursor: 'pointer', animationName: rise, animationDuration: '180ms', ...focus},
  barFollowOn: {color: 'var(--color-text-secondary)', fontWeight: 550},
  face: {
    position: 'absolute', top: 0, left: 0, zIndex: 4, width: \`\${FACE}px\`, height: \`\${FACE}px\`, borderRadius: '50%', overflow: 'hidden', pointerEvents: 'none', transformOrigin: 'left top',
    boxShadow: '0 0 0 4px var(--color-background-surface)',
    transform: \`translate(calc((\${FACE_FROM.x} + \${FACE_TO.x - FACE_FROM.x} * var(--p, 0)) * 1px), calc(max(\${FACE_TO.y}, \${FACE_FROM.y} - var(--y, 0)) * 1px)) scale(calc(1 - \${1 - SMALL / FACE} * var(--p, 0)))\`,
  },
  hero: {paddingInline: '20px', paddingBottom: '14px'},
  heroTop: {display: 'flex', justifyContent: 'flex-end', paddingTop: '12px'},
  follow: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '112px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--ink)', color: 'var(--ink-on)', fontSize: '16px', fontWeight: 650, cursor: 'pointer', transitionProperty: 'width, background-color, color', transitionDuration: {default: '260ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)', ...focus},
  followOn: {width: '142px', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-primary)'},
  tick: {width: 0, transitionProperty: 'width, margin', transitionDuration: {default: '260ms', [calm]: '1ms'}},
  tickOn: {width: '18px', marginInlineEnd: '6px'},
  tickPath: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '320ms', [calm]: '1ms'}, transitionDelay: '100ms'},
  name: {margin: 0, paddingTop: '2px', fontSize: '30px', lineHeight: '37px', fontWeight: 750, letterSpacing: '-0.02em'},
  bio: {margin: 0, paddingTop: '4px', fontSize: '16px', lineHeight: '23px', maxWidth: '330px'},
  stats: {display: 'flex', gap: '24px', margin: 0, paddingTop: '14px'},
  stat: {display: 'flex', alignItems: 'baseline', gap: '5px'},
  statNumber: {margin: 0, fontSize: '17px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  statName: {fontSize: '15px', color: 'var(--color-text-secondary)'},
  body: {minHeight: \`calc(100dvh - \${BAR}px)\`},
  tabs: {position: 'sticky', top: \`\${BAR}px\`, zIndex: 2, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', height: '48px', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 1px 0 var(--color-border)', transitionProperty: 'box-shadow', transitionDuration: '160ms'},
  tabsDocked: {boxShadow: '0 1px 0 var(--color-border), 0 6px 14px -6px rgba(0, 0, 0, .22)'},
  tab: {borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--color-text-primary)'},
  underline: {position: 'absolute', bottom: 0, left: 0, width: 'calc(100% / 3)', height: '3px', backgroundColor: 'var(--coral)', transitionProperty: 'transform', transitionDuration: {default: '260ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  panel: {animationDuration: {default: '260ms', [calm]: '1ms'}, animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  fromRight: {animationName: slideRight},
  fromLeft: {animationName: slideLeft},
  wall: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px', paddingTop: '3px'},
  column: {display: 'flex', flexDirection: 'column', gap: '3px'},
  piece: {position: 'relative', display: 'block', width: '100%', aspectRatio: '1', padding: 0, borderWidth: 0, overflow: 'hidden', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'}, outlineOffset: '-3px'},
  pieceTall: {aspectRatio: '10 / 13'},
  pieceHeart: {position: 'absolute', right: '10px', bottom: '10px', display: 'flex', color: '#fff', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.6))'},
  shows: {margin: 0, padding: 0, listStyleType: 'none'},
  show: {display: 'flex', gap: '18px', paddingInline: '20px', paddingBlock: '18px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  date: {display: 'flex', flexDirection: 'column', alignItems: 'center', width: '44px', fontSize: '14px', color: 'var(--color-text-secondary)'},
  dateDay: {fontSize: '28px', lineHeight: '32px', fontWeight: 750, letterSpacing: '-0.02em', color: 'var(--coral)', fontVariantNumeric: 'tabular-nums'},
  showText: {display: 'flex', flexDirection: 'column', fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  showName: {fontSize: '18px', lineHeight: '25px', fontWeight: 650, color: 'var(--color-text-primary)'},
  about: {display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px'},
  aboutText: {margin: 0, fontSize: '17px', lineHeight: '26px'},
  open: {display: 'flex', flexDirection: 'column'},
  openArt: {height: '400px', overflow: 'hidden'},
  openText: {display: 'flex', flexDirection: 'column', gap: '8px', paddingInline: '20px', paddingTop: '14px', paddingBottom: '28px'},
  openTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px'},
  openMade: {margin: 0, fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  like: {display: 'flex', alignItems: 'center', gap: '8px', height: '44px', paddingInline: '14px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', cursor: 'pointer', ...focus},
  likeOn: {color: 'var(--coral)'},
  toastDock: {position: 'absolute', bottom: '24px', insetInline: 0, display: 'flex', justifyContent: 'center', zIndex: 5, pointerEvents: 'none'},
  toast: {paddingBlock: '12px', paddingInline: '20px', borderRadius: '22px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', fontSize: '15px', fontWeight: 600, boxShadow: 'var(--shadow-high)', animationName: rise, animationDuration: '200ms'},
});
`;export{e as default};