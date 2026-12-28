var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel mobile chrome: the working reference for a phone app's fixed parts.
 *
 * Frame: one phone column. Title bar with two switches | section links | nine
 * specimens, each a live piece of UI with its rule written under it.
 *
 * The magenta lines are measured from the page, not typed in: every element
 * marked \`data-dim\` is read after layout and drawn over with its real size in
 * px. If a height is wrong here, it is wrong in the component.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px, so every measurement reads the same at any window size.
 *
 * Container policy: one framed stage per specimen, text outside the frame.
 *
 * Fixture policy: fixed labels and messages. No clocks, randomness or network.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Switch} from '@astryxdesign/core/Switch';
import {
  ArchiveIcon,
  CheckIcon,
  ChevronLeftIcon,
  InboxIcon,
  MoonIcon,
  PencilIcon,
  SearchIcon,
  SunIcon,
  Trash2Icon,
  UserIcon,
  XIcon,
} from 'lucide-react';

const TOKENS = {
  '--red': 'light-dark(#D6006C, #FF6FB5)',
  '--red-tint': 'light-dark(rgba(214, 0, 108, 0.08), rgba(255, 111, 181, 0.14))',
  '--red-on': 'light-dark(#FFFFFF, #2B0016)',
  '--k': 'light-dark(#1F6F5C, #6FD0B6)',
  '--k-on': 'light-dark(#FFFFFF, #06201A)',
  '--stage': 'light-dark(#E9EDEC, #0B0D0D)',
  '--paper': 'light-dark(#FFFFFF, #1B1E1E)',
} as CSSProperties;

const SECTIONS = [
  {id: 'bars', name: 'Bars'},
  {id: 'controls', name: 'Controls'},
  {id: 'layers', name: 'Layers'},
];

const MAIL = [
  {from: 'Ines Halloran', text: 'Site visit moved to Tuesday'},
  {from: 'Paper Street Press', text: 'Your proofs are ready to check'},
  {from: 'Tomas Lind', text: 'Quarterly review, two questions'},
  {from: 'Library', text: 'Three books due on the 14th'},
  {from: 'Ravi Menon', text: 'Photos from the quarry walk'},
  {from: 'City Water', text: 'Quarterly statement'},
];

export default function MobileChromeGallery() {
  const [lines, setLines] = useState(true);
  const [scheme, setScheme] = useState<'light' | 'dark' | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [section, setSection] = useState('bars');
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const onScroll = () => {
      let current = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = root.querySelector<HTMLElement>(\`#\${s.id}\`);
        if (el && el.offsetTop - root.scrollTop < 160) current = s.id;
      }
      setSection(current);
    };
    root.addEventListener('scroll', onScroll, {passive: true});
    return () => root.removeEventListener('scroll', onScroll);
  }, []);

  // The page around this one may already have picked light or dark.
  useEffect(() => {
    if (scheme !== null || !scroller.current) return;
    const set = getComputedStyle(scroller.current).colorScheme;
    setIsDark(set === 'dark' || (set !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches));
  }, [scheme]);

  const flip = () => {
    setScheme(isDark ? 'light' : 'dark');
    setIsDark(!isDark);
  };

  return (
    <div style={{...TOKENS, ...(scheme ? {colorScheme: scheme} : {})}} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.bar)}>
          <svg width="30" height="30" viewBox="0 0 30 30" role="img" aria-label="Kestrel"><path d="M2 12q9-1 13 5 4-6 13-5-3 7-9 8l-4 7-4-7q-6-1-9-8z" fill="var(--k)" /><path d="M12 9.500q0-4 3.500-4 3 0 4 2.500l-3 1z" fill="var(--k)" /></svg>
          <h1 {...stylex.props(styles.barTitle)}>Mobile chrome</h1>
          <Switch label="Lines" labelPosition="start" size="sm" value={lines} onChange={setLines} />
          <button type="button" aria-label="Switch light and dark" {...stylex.props(styles.icon44)} onClick={flip}>
            <span {...stylex.props(styles.sun)}><Icon icon={isDark ? SunIcon : MoonIcon} /></span>
          </button>
        </header>
        <nav aria-label="Sections" {...stylex.props(styles.links)}>
          {SECTIONS.map(s => (
            <button key={s.id} type="button" aria-current={section === s.id ? 'true' : undefined} {...stylex.props(styles.link, section === s.id && styles.linkOn)} onClick={() => {
              const root = scroller.current;
              const el = root?.querySelector<HTMLElement>(\`#\${s.id}\`);
              if (root && el) root.scrollTo({top: el.offsetTop - 8, behavior: 'smooth'});
            }}>{s.name}</button>
          ))}
        </nav>

        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <section id="bars" aria-label="Bars" {...stylex.props(styles.section)}>
            <Specimen lines={lines} name="Title bar" rule="A large title belongs to the first screen of a tab. Scroll the list and it shrinks into the bar.">
              <TitleBar />
            </Specimen>
            <Specimen lines={lines} name="Search" rule="The field takes the whole bar and Cancel puts it back. Results change with every letter.">
              <SearchBar />
            </Specimen>
            <Specimen lines={lines} name="Selecting" rule="The title counts, the tab bar steps aside, and Delete keeps to the far left, away from the thumb.">
              <Selecting />
            </Specimen>
            <Specimen lines={lines} name="Tab bar" rule="Three to five places, never actions. A badge is a number people can clear, and stops at 99+.">
              <TabBar />
            </Specimen>
          </section>

          <section id="controls" aria-label="Controls" {...stylex.props(styles.section)}>
            <Specimen lines={lines} name="Segments" rule="Two to four views of the same list. The words stay put; only the thumb moves.">
              <Segments />
            </Specimen>
            <Specimen lines={lines} name="Floating button" rule="The one thing people come here to make. Scrolling down folds the label away, scrolling up brings it back.">
              <FloatingButton />
            </Specimen>
            <Specimen lines={lines} name="Footer button" rule="Keeps its width while it works, so nothing under a thumb moves. Tap it.">
              <FooterButton />
            </Specimen>
          </section>

          <section id="layers" aria-label="Layers" {...stylex.props(styles.section)}>
            <Specimen lines={lines} name="Sheet" rule="Rests at half and full height, and leaves when dragged below a quarter. Drag the handle or tap it.">
              <Sheet />
            </Specimen>
            <Specimen lines={false} name="What covers what" rule="Tap a layer. Anything in a higher layer hides the ones under it, and only an alert may cover a full screen.">
              <Stack />
            </Specimen>
          </section>
        </div>
      </main>
    </div>
  );
}

// ============= MEASURING =============

interface Dim {
  key: string;
  side: 'h' | 'w' | 'box';
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Reads every \`data-dim\` inside the stage. "h" draws the height just left of
 * the element, "w" the width under the element, "box" outlines a touch target.
 */
function Specimen({name, rule, lines, children}: {name: string; rule: string; lines: boolean; children: ReactNode}) {
  const stage = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<Dim[]>([]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el || !lines) return;
    const measure = () => {
      const frame = el.getBoundingClientRect();
      const next = [...el.querySelectorAll<HTMLElement>('[data-dim]')].flatMap((node, i) => {
        const r = node.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return [];
        return (node.dataset.dim ?? '').split(' ').map(side => ({
          key: \`\${i}\${side}\`,
          side: side as Dim['side'],
          x: Math.round(r.left - frame.left),
          y: Math.round(r.top - frame.top),
          w: Math.round(r.width),
          h: Math.round(r.height),
        }));
      });
      setDims(old => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    measure();
    const timer = window.setInterval(measure, 60);
    return () => window.clearInterval(timer);
  }, [lines]);

  return (
    <article {...stylex.props(styles.specimen)}>
      <h2 {...stylex.props(styles.name)}>{name}</h2>
      <div ref={stage} {...stylex.props(styles.stage)}>
        {children}
        {lines ? (
          <svg {...stylex.props(styles.redlines)} aria-hidden="true">
            {dims.map(d => <Redline key={d.key} dim={d} />)}
          </svg>
        ) : null}
      </div>
      <p {...stylex.props(styles.rule)}>{rule}</p>
    </article>
  );
}

function Redline({dim: {side, x, y, w, h}}: {dim: Dim}) {
  if (side === 'box') {
    return (
      <g>
        <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} fill="var(--red-tint)" stroke="var(--red)" strokeDasharray="3 3" />
      </g>
    );
  }
  const text = String(side === 'h' ? h : w);
  const pill = text.length * 7 + 9;
  if (side === 'h') {
    const cx = x - 16;
    return (
      <g>
        <path d={\`M\${cx} \${y + 0.5}V\${y + h - 0.5}M\${cx - 4} \${y + 0.5}h8M\${cx - 4} \${y + h - 0.5}h8\`} stroke="var(--red)" fill="none" />
        <rect x={cx - pill / 2} y={y + h / 2 - 9} width={pill} height="18" rx="4" fill="var(--red)" />
        <text x={cx} y={y + h / 2 + 4.500} textAnchor="middle" fontSize="12" fontWeight="650" fill="var(--red-on)">{text}</text>
      </g>
    );
  }
  const cy = y + h + 12;
  return (
    <g>
      <path d={\`M\${x + 0.5} \${cy}H\${x + w - 0.5}M\${x + 0.5} \${cy - 4}v8M\${x + w - 0.5} \${cy - 4}v8\`} stroke="var(--red)" fill="none" />
      <rect x={x + w / 2 - pill / 2} y={cy - 9} width={pill} height="18" rx="4" fill="var(--red)" />
      <text x={x + w / 2} y={cy + 4.500} textAnchor="middle" fontSize="12" fontWeight="650" fill="var(--red-on)">{text}</text>
    </g>
  );
}

// ============= SPECIMENS =============

function MailRows({rows, selected, onPick}: {rows: typeof MAIL; selected?: string[]; onPick?: (from: string) => void}) {
  return (
    <>
      {rows.map(m => {
        const on = selected?.includes(m.from) ?? false;
        const inner = (
          <>
            {selected ? <span {...stylex.props(styles.check, on && styles.checkOn)}>{on ? <Icon icon={CheckIcon} size="xsm" strokeWidth={3} /> : null}</span> : null}
            <span {...stylex.props(styles.mailText)}><b {...stylex.props(styles.mailFrom)}>{m.from}</b>{m.text}</span>
          </>
        );
        return onPick ? (
          <button key={m.from} type="button" role="checkbox" aria-checked={on} {...stylex.props(styles.mail, styles.mailButton)} onClick={() => onPick(m.from)}>{inner}</button>
        ) : (
          <div key={m.from} {...stylex.props(styles.mail)}>{inner}</div>
        );
      })}
    </>
  );
}

function TitleBar() {
  const [top, setTop] = useState(0);
  const small = top > 34;
  return (
    <div {...stylex.props(styles.device)} style={{height: 236}}>
      <div data-dim="h" {...stylex.props(styles.navBar, small && styles.navLine)}>
        <span {...stylex.props(styles.navSide)}>
          <span data-dim="box" {...stylex.props(styles.glyph44)}><Icon icon={ChevronLeftIcon} /></span>
        </span>
        <span {...stylex.props(styles.navTitle, small && styles.navTitleOn)}>Inbox</span>
        <span data-dim="box" {...stylex.props(styles.glyph44)}><Icon icon={PencilIcon} /></span>
      </div>
      <div tabIndex={0} role="region" aria-label="Scrolling inbox" {...stylex.props(styles.inner)} onScroll={e => setTop(e.currentTarget.scrollTop)}>
        <div data-dim={small ? undefined : 'h'} {...stylex.props(styles.large)}>Inbox</div>
        <MailRows rows={MAIL} />
      </div>
    </div>
  );
}

function SearchBar() {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState('quarterly');
  const found = MAIL.filter(m => \`\${m.from} \${m.text}\`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div {...stylex.props(styles.device)} style={{height: 208}}>
      <div {...stylex.props(styles.navBar, styles.navLine, styles.searchBar)}>
        <label data-dim="h" {...stylex.props(styles.search)}>
          <Icon icon={SearchIcon} size="sm" />
          <input aria-label="Search mail" value={query} placeholder="Search mail" onFocus={() => setOpen(true)} onChange={e => setQuery(e.target.value)} {...stylex.props(styles.searchInput)} />
          {query !== '' ? <button type="button" aria-label="Clear" {...stylex.props(styles.clear)} onClick={() => setQuery('')}><span {...stylex.props(styles.clearDot)}><Icon icon={XIcon} size="xsm" /></span></button> : null}
        </label>
        {open ? <button type="button" {...stylex.props(styles.textButton)} onClick={() => { setOpen(false); setQuery(''); }}>Cancel</button> : null}
      </div>
      <div {...stylex.props(styles.inner)}>
        {found.length === 0 ? <p {...stylex.props(styles.none)}>No mail matches “{query}”</p> : <MailRows rows={found} />}
      </div>
    </div>
  );
}

function Selecting() {
  const [on, setOn] = useState(true);
  const [picked, setPicked] = useState(['Paper Street Press', 'Library']);
  const [gone, setGone] = useState<string[]>([]);
  const rows = MAIL.filter(m => !gone.includes(m.from)).slice(0, 3);
  const clear = () => {
    setGone(now => (now.length + picked.length >= MAIL.length ? [] : [...now, ...picked]));
    setPicked([]);
  };
  return (
    <div {...stylex.props(styles.device)} style={{height: 288}}>
      <div {...stylex.props(styles.navBar, styles.navLine)}>
        <button type="button" {...stylex.props(styles.textButton)} onClick={() => setPicked(picked.length === rows.length ? [] : rows.map(r => r.from))} style={{visibility: on ? 'visible' : 'hidden'}}>{picked.length === rows.length ? 'None' : 'All'}</button>
        <span {...stylex.props(styles.navTitle, styles.navTitleOn)}>{!on ? 'Inbox' : picked.length === 0 ? 'Select mail' : \`\${picked.length} selected\`}</span>
        <button type="button" {...stylex.props(styles.textButton)} onClick={() => { setOn(!on); setPicked([]); }}>{on ? 'Done' : 'Select'}</button>
      </div>
      <div {...stylex.props(styles.inner)}>
        <MailRows rows={rows} selected={on ? picked : undefined} onPick={on ? from => setPicked(now => (now.includes(from) ? now.filter(x => x !== from) : [...now, from])) : undefined} />
      </div>
      {on ? (
        <div data-dim="h" {...stylex.props(styles.tools)}>
          <button type="button" disabled={picked.length === 0} {...stylex.props(styles.tool, styles.toolDelete, picked.length === 0 && styles.toolOff)} onClick={clear}><Icon icon={Trash2Icon} />Delete</button>
          <button type="button" disabled={picked.length === 0} {...stylex.props(styles.tool, picked.length === 0 && styles.toolOff)} onClick={clear}><Icon icon={ArchiveIcon} />Archive</button>
        </div>
      ) : (
        <Tabs value="inbox" onChange={() => undefined} badge={3} />
      )}
    </div>
  );
}

function Tabs({value, onChange, badge, measured}: {value: string; onChange: (v: string) => void; badge: number; measured?: boolean}) {
  return (
    <div data-dim={measured ? 'h' : undefined} role="tablist" aria-label="Example tabs" {...stylex.props(styles.tabs)}>
      {[{id: 'inbox', name: 'Inbox', icon: InboxIcon}, {id: 'search', name: 'Search', icon: SearchIcon}, {id: 'you', name: 'You', icon: UserIcon}].map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} {...stylex.props(styles.tab, value === t.id && styles.tabOn)} onClick={() => onChange(t.id)}>
          <span {...stylex.props(styles.tabIcon)}>
            <Icon icon={t.icon} size="lg" />
            {t.id === 'inbox' && badge > 0 ? <span {...stylex.props(styles.badge)}>{badge > 99 ? '99+' : badge}</span> : null}
          </span>
          {t.name}
        </button>
      ))}
    </div>
  );
}

function TabBar() {
  const [tab, setTab] = useState('inbox');
  const [count, setCount] = useState(3);
  return (
    <div {...stylex.props(styles.device)}>
      <div {...stylex.props(styles.badgeRow)}>
        <span>Unread</span>
        <span role="group" aria-label="Unread count" {...stylex.props(styles.badgeSet)}>
          {[0, 3, 48, 120].map(n => <button key={n} type="button" aria-pressed={count === n} {...stylex.props(styles.count, count === n && styles.countOn)} onClick={() => setCount(n)}>{n}</button>)}
        </span>
      </div>
      <Tabs value={tab} onChange={setTab} badge={count} measured />
    </div>
  );
}

function Segments() {
  const [value, setValue] = useState(0);
  const names = ['Unread', 'Starred', 'All'];
  const lists = [MAIL.slice(0, 2), MAIL.slice(2, 4), MAIL.slice(1, 3)];
  return (
    <div {...stylex.props(styles.device)} style={{height: 212}}>
      <div {...stylex.props(styles.segWrap)}>
        <div data-dim="h" role="radiogroup" aria-label="Which mail" {...stylex.props(styles.seg)}>
          <span aria-hidden="true" {...stylex.props(styles.segThumb)} style={{transform: \`translateX(\${value * 100}%)\`}} />
          {names.map((n, i) => (
            <button key={n} type="button" role="radio" aria-checked={i === value} tabIndex={i === value ? 0 : -1} {...stylex.props(styles.segItem, i === value && styles.segOn)} onClick={() => setValue(i)} onKeyDown={e => {
              const move = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (move === 0) return;
              const next = (value + move + 3) % 3;
              setValue(next);
              (e.currentTarget.parentElement?.querySelectorAll('button')[next] as HTMLButtonElement | undefined)?.focus();
            }}>{n}</button>
          ))}
        </div>
      </div>
      <div {...stylex.props(styles.inner)}><MailRows rows={lists[value]} /></div>
    </div>
  );
}

function FloatingButton() {
  const [folded, setFolded] = useState(false);
  const [made, setMade] = useState(0);
  const last = useRef(0);
  return (
    <div {...stylex.props(styles.device)} style={{height: 238}}>
      <div tabIndex={0} role="region" aria-label="Scrolling list" {...stylex.props(styles.inner)} onScroll={e => {
        const y = e.currentTarget.scrollTop;
        if (Math.abs(y - last.current) > 6) {
          setFolded(y > last.current);
          last.current = y;
        }
      }}>
        <MailRows rows={[...Array.from({length: made}, (_, i) => ({from: \`Draft \${made - i}\`, text: 'New message'})), ...MAIL]} />
      </div>
      <button type="button" data-dim="h" aria-label="New message" {...stylex.props(styles.fab)} onClick={() => setMade(made + 1)}>
        <Icon icon={PencilIcon} />
        <span {...stylex.props(styles.fabLabel, folded && styles.fabFolded)}>New message</span>
      </button>
    </div>
  );
}

function FooterButton() {
  const [state, setState] = useState<'ready' | 'busy' | 'done'>('ready');
  useEffect(() => {
    if (state === 'ready') return;
    const t = window.setTimeout(() => setState(state === 'busy' ? 'done' : 'ready'), 1600);
    return () => window.clearTimeout(t);
  }, [state]);
  return (
    <div {...stylex.props(styles.device)}>
      <div {...stylex.props(styles.total)}><span>Two tickets, row F</span><b>$1,284.00</b></div>
      <div {...stylex.props(styles.footer)}>
        <button type="button" data-dim="h" aria-busy={state === 'busy'} {...stylex.props(styles.cta)} onClick={() => state === 'ready' && setState('busy')}>
          {state === 'busy' ? <Spinner size="sm" shade="inherit" aria-label="Paying" /> : state === 'done' ? <><Icon icon={CheckIcon} />Paid</> : 'Pay $1,284.00'}
        </button>
      </div>
    </div>
  );
}

const STAGE = 320;

function Sheet() {
  const [height, setHeight] = useState(176);
  const [dragging, setDragging] = useState(false);
  const from = useRef<{y: number; h: number; moved: boolean} | null>(null);
  const stops = [176, 280];
  const settle = (h: number) => setHeight(h < STAGE / 4 ? 0 : Math.abs(h - stops[0]) < Math.abs(h - stops[1]) ? stops[0] : stops[1]);
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    from.current = {y: e.clientY, h: height, moved: false};
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const move = (e: PointerEvent) => {
    if (!from.current) return;
    const dy = from.current.y - e.clientY;
    if (Math.abs(dy) > 4) from.current.moved = true;
    if (from.current.moved) setHeight(Math.max(20, Math.min(stops[1] + 8, from.current.h + dy)));
  };
  const up = () => {
    setDragging(false);
    if (from.current?.moved) settle(height);
  };
  return (
    <div {...stylex.props(styles.device)} style={{height: STAGE}}>
      <div {...stylex.props(styles.sheetPage)}>
        <button type="button" {...stylex.props(styles.sheetOpen)} onClick={() => setHeight(stops[0])}>Sort and filter</button>
      </div>
      <span aria-hidden="true" {...stylex.props(styles.scrim)} style={{opacity: Math.min(1, height / stops[0]), pointerEvents: height > 0 ? 'auto' : 'none'}} onClick={() => setHeight(0)} />
      <div data-dim={height > 0 ? 'h' : undefined} {...stylex.props(styles.sheet, dragging && styles.sheetDrag)} style={{height}} inert={height === 0}>
        <button type="button" aria-label={height > stops[0] ? 'Make the sheet smaller' : 'Make the sheet taller'} {...stylex.props(styles.grab)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => {
          if (!from.current?.moved) setHeight(height > stops[0] ? stops[0] : stops[1]);
        }}><span {...stylex.props(styles.grabBar)} /></button>
        {['Newest first', 'Oldest first', 'Largest first', 'By person', 'With photos'].map((s, i) => <div key={s} {...stylex.props(styles.sheetRow)}>{s}{i === 0 ? <Icon icon={CheckIcon} size="sm" /> : null}</div>)}
      </div>
    </div>
  );
}

const LAYERS = [
  {name: 'Page', use: 'Everything that scrolls.'},
  {name: 'Bars', use: 'Title bar, tab bar, footer button. The page slides under them.'},
  {name: 'Toast', use: 'Sits above the bars, never over a sheet. Gone in six seconds.'},
  {name: 'Sheet', use: 'Brings a scrim that dims the page and the bars.'},
  {name: 'Full screen', use: 'Camera, photo viewer. Hides everything, including the clock.'},
  {name: 'Alert', use: 'Only when nothing else can happen first.'},
];

/** The same six layers, pulled apart. */
function Stack() {
  const [on, setOn] = useState(3);
  return (
    <div {...stylex.props(styles.stack)}>
      <svg viewBox="0 0 340 268" width="100%" role="img" aria-label={\`Layer \${on + 1} of 6: \${LAYERS[on].name}\`}>
        {LAYERS.map((l, i) => {
          const y = 222 - i * 36 - (i > on ? 14 : 0);
          const lit = i === on;
          return (
            <g key={l.name} transform={\`translate(22 \${y})\`} {...stylex.props(styles.layer)} onClick={() => setOn(i)}>
              <path d="M88 -26L176 6 88 38 0 6z" fill={lit ? 'var(--k)' : 'var(--paper)'} stroke={lit ? 'var(--k)' : 'var(--color-border-emphasized)'} strokeWidth="1.500" strokeLinejoin="round" fillOpacity={lit ? 1 : 0.94} />
              <path d={LAYER_ART[i]} fill={lit ? 'var(--k-on)' : 'var(--color-border-emphasized)'} />
              <path d="M178 6H200" stroke={lit ? 'var(--k)' : 'var(--color-border-emphasized)'} strokeWidth="1.500" />
              <text x="208" y="11" fontSize="15" fontWeight={lit ? 700 : 500} fill={lit ? 'var(--k)' : 'var(--color-text-secondary)'}>{l.name}</text>
            </g>
          );
        })}
      </svg>
      <div role="radiogroup" aria-label="Layer" {...stylex.props(styles.layerPick)}>
        {LAYERS.map((l, i) => <button key={l.name} type="button" role="radio" aria-checked={i === on} aria-label={l.name} {...stylex.props(styles.layerDot, i === on && styles.layerDotOn)} onClick={() => setOn(i)}>{i + 1}</button>)}
      </div>
      <p {...stylex.props(styles.layerUse)}><b>{LAYERS[on].name}.</b> {LAYERS[on].use}</p>
    </div>
  );
}

/** What each layer holds, drawn on the same tilted square. */
const LAYER_ART = [
  'M44 4L88 -12 96 -9 52 7zM58 9L102 -7 110 -4 66 12zM72 14L116 -2 124 1 80 17z',
  'M66 -14L88 -22 154 2 132 10zM22 2L30 -1 96 23 88 26z',
  'M44 8L58 3 110 22 96 27z',
  'M12 6L52 -8.500 128 19 88 34z',
  'M12 6L88 -21.500 164 6 88 33.500z',
  'M52 6L88 -7 124 6 88 19z',
];

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-2px'} as const;
const calm = '@media (prefers-reduced-motion: reduce)';

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  bar: {display: 'flex', alignItems: 'center', gap: '10px', height: '56px', flexShrink: 0, paddingInline: '16px 6px'},
  barTitle: {flex: 1, margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  icon44: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', color: 'inherit', cursor: 'pointer', ...focus},
  sun: {display: 'flex'},
  links: {display: 'flex', flexShrink: 0, paddingInline: '8px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  link: {position: 'relative', height: '44px', paddingInline: '12px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '15px', fontWeight: 550, cursor: 'pointer', borderRadius: '8px', ...focus},
  linkOn: {color: 'var(--color-text-primary)', fontWeight: 700, boxShadow: 'inset 0 -2px 0 var(--k)', borderRadius: 0},
  scroll: {position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: '40px'},
  section: {display: 'block'},
  specimen: {paddingInline: '16px', paddingTop: '20px'},
  name: {margin: 0, paddingBottom: '10px', fontSize: '17px', lineHeight: '22px', fontWeight: 650},
  rule: {margin: 0, paddingTop: '10px', fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  stage: {position: 'relative', paddingBlock: '14px', paddingInline: '36px 14px', borderRadius: '20px', backgroundColor: 'var(--stage)'},
  redlines: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible', fontVariantNumeric: 'tabular-nums'},
  device: {position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: '10px', backgroundColor: 'var(--paper)'},
  inner: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', ...focus},
  navBar: {position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '52px', boxSizing: 'border-box', flexShrink: 0, paddingInline: '4px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'transparent'},
  navLine: {borderBottomColor: 'var(--color-border)'},
  navSide: {display: 'flex'},
  navTitle: {position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: '17px', fontWeight: 650, whiteSpace: 'nowrap', opacity: 0, transitionProperty: 'opacity', transitionDuration: '160ms', fontVariantNumeric: 'tabular-nums'},
  navTitleOn: {opacity: 1},
  glyph44: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', color: 'var(--k)'},
  large: {boxSizing: 'border-box', height: '44px', paddingInlineStart: '16px', fontSize: '30px', lineHeight: '40px', fontWeight: 750, letterSpacing: '-0.02em'},
  mail: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '58px', boxSizing: 'border-box', paddingInline: '16px 14px', fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  mailButton: {width: '100%', borderTopWidth: 0, borderInlineWidth: 0, backgroundColor: 'transparent', textAlign: 'start', cursor: 'pointer', ...focus},
  mailText: {minWidth: 0},
  mailFrom: {display: 'block', fontSize: '15px', fontWeight: 650, color: 'var(--color-text-primary)'},
  check: {display: 'grid', placeItems: 'center', width: '22px', height: '22px', boxSizing: 'border-box', flexShrink: 0, borderRadius: '50%', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', color: 'var(--k-on)'},
  checkOn: {borderColor: 'var(--k)', backgroundColor: 'var(--k)'},
  searchBar: {gap: '2px', paddingInlineStart: '12px'},
  search: {display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0, height: '38px', paddingInlineStart: '12px', borderRadius: '12px', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  searchInput: {flex: 1, minWidth: 0, height: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: '16px', outline: 'none'},
  clear: {display: 'grid', placeItems: 'center', width: '40px', height: '40px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', cursor: 'pointer', ...focus},
  clearDot: {display: 'grid', placeItems: 'center', width: '19px', height: '19px', borderRadius: '50%', backgroundColor: 'var(--color-text-secondary)', color: 'var(--paper)'},
  textButton: {height: '44px', minWidth: '44px', paddingInline: '12px', borderWidth: 0, borderRadius: '10px', backgroundColor: 'transparent', color: 'var(--k)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  none: {margin: 0, paddingTop: '48px', textAlign: 'center', fontSize: '15px', color: 'var(--color-text-secondary)'},
  tools: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '64px', boxSizing: 'border-box', flexShrink: 0, paddingInline: '4px 4px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tool: {display: 'flex', alignItems: 'center', gap: '8px', height: '44px', paddingInline: '12px', borderWidth: 0, borderRadius: '10px', backgroundColor: 'transparent', color: 'var(--k)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  toolDelete: {color: 'var(--color-text-error)'},
  toolOff: {opacity: 0.4, cursor: 'default'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', height: '64px', boxSizing: 'border-box', flexShrink: 0, borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', ...focus},
  tabOn: {color: 'var(--k)', fontWeight: 700},
  tabIcon: {position: 'relative', display: 'flex'},
  badge: {position: 'absolute', top: '-4px', left: '14px', minWidth: '18px', height: '18px', boxSizing: 'border-box', paddingInline: '5px', borderRadius: '9px', backgroundColor: '#C4182D', color: '#fff', fontSize: '11px', lineHeight: '18px', fontWeight: 700, textAlign: 'center', boxShadow: '0 0 0 2px var(--paper)'},
  badgeRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '68px', paddingInline: '16px 8px', fontSize: '15px', color: 'var(--color-text-secondary)'},
  badgeSet: {display: 'flex'},
  count: {minWidth: '46px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', ...focus},
  countOn: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-primary)', fontWeight: 700},
  segWrap: {padding: '14px'},
  seg: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', height: '44px', boxSizing: 'border-box', padding: '3px', borderRadius: '13px', backgroundColor: 'var(--color-background-muted)'},
  segThumb: {position: 'absolute', top: '3px', bottom: '3px', left: '3px', width: 'calc((100% - 6px) / 3)', borderRadius: '10px', backgroundColor: 'var(--paper)', boxShadow: 'var(--shadow-low)', transitionProperty: 'transform', transitionDuration: {default: '220ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  segItem: {position: 'relative', borderWidth: 0, borderRadius: '10px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '15px', fontWeight: 600, cursor: 'pointer', ...focus},
  segOn: {color: 'var(--color-text-primary)'},
  fab: {position: 'absolute', right: '14px', bottom: '14px', display: 'flex', alignItems: 'center', height: '56px', paddingInline: '18px', borderWidth: 0, borderRadius: '18px', backgroundColor: 'var(--k)', color: 'var(--k-on)', fontSize: '16px', fontWeight: 650, cursor: 'pointer', boxShadow: 'var(--shadow-med)', transform: {default: 'none', ':active': 'scale(.95)'}, transitionProperty: 'transform', transitionDuration: '120ms', ...focus},
  fabLabel: {maxWidth: '130px', paddingInlineStart: '10px', boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap', transitionProperty: 'max-width, padding, opacity', transitionDuration: {default: '240ms', [calm]: '1ms'}},
  fabFolded: {maxWidth: 0, paddingInlineStart: 0, opacity: 0},
  total: {display: 'flex', justifyContent: 'space-between', paddingInline: '16px', paddingBlock: '18px', fontSize: '15px', fontVariantNumeric: 'tabular-nums'},
  footer: {padding: '10px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  cta: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', height: '52px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--k)', color: 'var(--k-on)', fontSize: '17px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', cursor: 'pointer', ...focus},
  sheetPage: {display: 'grid', placeItems: 'start center', paddingTop: '16px'},
  sheetOpen: {height: '44px', paddingInline: '18px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', fontWeight: 600, cursor: 'pointer', ...focus},
  scrim: {position: 'absolute', inset: 0, backgroundColor: 'rgba(0, 0, 0, .38)'},
  sheet: {position: 'absolute', insetInline: 0, bottom: 0, overflow: 'hidden', borderRadius: '20px 20px 0 0', backgroundColor: 'var(--color-background-popover)', transitionProperty: 'height', transitionDuration: {default: '320ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.9,.25,1)'},
  sheetDrag: {transitionDuration: '0ms'},
  grab: {display: 'grid', placeItems: 'center', width: '100%', height: '44px', padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'grab', touchAction: 'none', ...focus},
  grabBar: {width: '38px', height: '5px', borderRadius: '3px', backgroundColor: 'var(--color-border-emphasized)'},
  sheetRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '46px', paddingInline: '18px', fontSize: '16px'},
  stack: {display: 'flex', flexDirection: 'column', alignItems: 'center'},
  layer: {cursor: 'pointer', transitionProperty: 'transform', transitionDuration: {default: '280ms', [calm]: '1ms'}},
  layerPick: {display: 'flex', gap: '2px'},
  layerDot: {width: '44px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  layerDotOn: {backgroundColor: 'var(--k)', color: 'var(--k-on)'},
  layerUse: {margin: 0, minHeight: '42px', alignSelf: 'stretch', paddingInline: '8px', paddingTop: '10px', fontSize: '15px', lineHeight: '21px'},
});
`;export{e as default};