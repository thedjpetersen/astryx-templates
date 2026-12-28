var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Shoebill: receipts read for you, with only the unclear part left to answer.
 *
 * Frame: one phone column. How much of the card statement is accounted for |
 * the receipt on a desk, the next ones under it | one question at a time.
 *
 * The part of the receipt a question is about is marked on the paper. When
 * nothing is unclear the receipt can be filed, by button or by pushing it off
 * the top. Filing adds it to the statement total and brings up the next one.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page. The desk takes what the
 * header and question leave.
 *
 * Container policy: the paper is the object and stays paper colored in both
 * schemes. The question sits in a panel in thumb reach.
 *
 * Fixture policy: four receipts against June's statement of $2,184.62.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowUpIcon, FolderIcon, PencilIcon} from 'lucide-react';

// ============= RECEIPTS =============

type Field = 'store' | 'date' | 'total' | 'category';

interface Question {
  field: Field;
  ask: string;
  because: string;
  choices: string[];
}

interface Receipt {
  id: string;
  store: string;
  place: string;
  date: string;
  category: string;
  items: [string, number][];
  tax: number;
  questions: Question[];
}

const RECEIPTS: Receipt[] = [
  {
    id: 'trellis', store: 'TRELLIS MARKET', place: '418 Grand Ave, Oakland', date: 'June 27', category: 'Groceries',
    items: [['OLIVE OIL 1L', 12.99], ['COFFEE BEANS', 8.49], ['SALMON FILLET', 22.47], ['PEACHES 2 LB', 16.98]], tax: 6.2,
    questions: [
      {field: 'total', ask: 'What’s the total?', because: 'There’s a coffee ring on it. The items and tax add up to $67.13.', choices: ['$67.13', '$87.13']},
      {field: 'category', ask: 'What was this for?', because: 'You’ve filed this store both ways.', choices: ['Groceries', 'Work lunch']},
    ],
  },
  {
    id: 'fuel', store: 'CORNER FUEL', place: 'Highway 1, Pacifica', date: 'June 28', category: 'Car',
    items: [['UNLEADED 10.4 GAL', 48.4], ['CAR WASH', 4]], tax: 0,
    questions: [{field: 'date', ask: 'Which day was this?', because: 'The last digit is faded. Your card was charged on June 29.', choices: ['June 28', 'June 23']}],
  },
  {
    id: 'nori', store: 'NORI HOUSE', place: '22 Kearny St, San Francisco', date: 'June 29', category: 'Meals',
    items: [['UDON x2', 34], ['TUNA ROLL', 18.5], ['TEA x2', 9], ['TIP', 16]], tax: 7.1,
    questions: [{field: 'category', ask: 'Who’s paying for this one?', because: 'It was a Monday lunch near the office.', choices: ['Me', 'Work']}],
  },
  {
    id: 'bolt', store: 'BOLT & BOARD', place: '901 Bryant St, San Francisco', date: 'June 30', category: 'Home',
    items: [['SHELF BRACKET x4', 31.6], ['PINE BOARD 6 FT', 28.5], ['WOOD SCREWS', 9.75], ['SANDPAPER', 8.6]], tax: 7.46,
    questions: [{field: 'store', ask: 'Is this Bolt & Board?', because: 'The top of the receipt is creased.', choices: ['Yes', 'Bold & Board']}],
  },
];

const STATEMENT = 2184.62;
const BEFORE = 1017.24;
const EARLIER: [string, string, number][] = [['Rent share', 'Home', 640], ['Pacific Power', 'Bills', 112.38], ['Fernwood Dental', 'Health', 95], ['Trellis Market', 'Groceries', 74.16], ['City Transit', 'Car', 60], ['Second Shelf', 'Books', 35.7]];

function waitingOf(filed: string[]) {
  return RECEIPTS.filter(r => !filed.includes(r.id));
}

/** The part of the top receipt still in question, or 'none' once it can be filed. */
function unclearField(filed: string[], answers: Record<string, string[]>): Field | 'none' {
  const top = waitingOf(filed)[0];
  return top?.questions[answers[top.id]?.length ?? 0]?.field ?? 'none';
}

function totalOf(r: Receipt) {
  return r.items.reduce((n, [, p]) => n + p, 0) + r.tax;
}

function money(n: number) {
  return \`$\${n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`;
}

function titled(s: string) {
  return s.toLowerCase().replace(/(^|\\s)\\w/g, c => c.toUpperCase());
}

const TOKENS = {
  '--desk': 'light-dark(#CBD6E0, #262F39)',
  '--deep': 'light-dark(#33506B, #B6CCE0)',
  '--fill': 'light-dark(#2F4D69, #F2C84B)',
  '--on-fill': 'light-dark(#FFFFFF, #251C02)',
  '--track': 'light-dark(#A9BAC9, #46535F)',
  '--paper-text': '#2A2825',
  '--wrong': 'light-dark(#A5281B, #FF9C90)',
} as CSSProperties;

/** How far up a receipt has to go to leave the desk. */
const AWAY = 110;

// ============= SCREEN =============

export default function MobileReceiptInboxPage() {
  const [filed, setFiled] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [edits, setEdits] = useState<Record<string, {store: string; category: string}>>({});
  const [wrong, setWrong] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [lift, setLift] = useState(0);
  const [sheet, setSheet] = useState<'filed' | 'edit' | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const from = useRef<number | null>(null);
  const waiting = waitingOf(filed);
  const top = waiting[0];
  const given = top ? answers[top.id] ?? [] : [];
  const question = top?.questions[given.length];
  const unclear = unclearField(filed, answers);
  const clear = unclear === 'none';
  const matched = BEFORE + RECEIPTS.filter(r => filed.includes(r.id)).reduce((n, r) => n + totalOf(r), 0);

  /** What the receipt says once your answers and edits are in. */
  const read = (r: Receipt) => {
    const mine = answers[r.id] ?? [];
    const at = (f: Field) => mine[r.questions.findIndex(q => q.field === f)];
    return {
      store: edits[r.id]?.store ?? titled(at('store') && at('store') !== 'Yes' ? at('store') : r.store),
      category: edits[r.id]?.category ?? at('category') ?? r.category,
      date: at('date') ?? r.date,
    };
  };

  const answer = (choice: string) => {
    if (!top || !question) return;
    if (question.field === 'total' && choice !== money(totalOf(top))) {
      setWrong(choice);
      return;
    }
    setWrong(null);
    setAnswers(a => ({...a, [top.id]: [...given, choice]}));
  };

  const file = () => {
    if (!top || !clear || leaving) return;
    const done = top;
    setLeaving(true);
    window.setTimeout(() => {
      setFiled(f => [...f, done.id]);
      setLeaving(false);
      setLift(0);
      setToast({text: \`Filed \${read(done).store}, \${money(totalOf(done))}\`, undo: () => setFiled(f => f.filter(id => id !== done.id))});
    }, 300);
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!clear) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = e.clientY;
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (from.current === null) return;
    const d = e.clientY - from.current;
    setLift(d > 0 ? d * 0.15 : d);
  };
  const up = () => {
    if (from.current === null) return;
    from.current = null;
    if (lift < -AWAY) file();
    else setLift(0);
  };

  const now = top ? read(top) : null;

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.head)}>
          <div {...stylex.props(styles.headRow)}>
            <Bird size={48} />
            <h1 {...stylex.props(styles.title)}>{waiting.length === 0 ? 'All filed' : \`\${waiting.length} \${waiting.length === 1 ? 'receipt' : 'receipts'} left\`}</h1>
            <button type="button" aria-label={\`Filed receipts, \${EARLIER.length + filed.length}\`} {...stylex.props(styles.iconButton)} onClick={() => setSheet('filed')}><Icon icon={FolderIcon} size="md" /></button>
          </div>
          <div role="progressbar" aria-label="June statement accounted for" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((matched / STATEMENT) * 100)} {...stylex.props(styles.track)}><span {...stylex.props(styles.fill)} style={{transform: \`scaleX(\${matched / STATEMENT})\`}} /></div>
          <p {...stylex.props(styles.matched)}>{money(matched)} of June’s {money(STATEMENT)}</p>
        </header>

        <div {...stylex.props(styles.desk)}>
          {top && now ? (
            <div {...stylex.props(styles.stack)}>
              {waiting.slice(1, 3).map((r, i) => <span key={r.id} aria-hidden="true" {...stylex.props(styles.under, i === 1 && styles.underTwo)} />)}
              <div
                key={top.id}
                {...stylex.props(styles.paper, lift === 0 && styles.paperSettle, clear && styles.paperFree, leaving && styles.paperGone)}
                style={leaving ? undefined : {transform: \`translateY(\${lift}px) rotate(\${lift * 0.012}deg)\`}}
                onPointerDown={down}
                onPointerMove={drag}
                onPointerUp={up}
                onPointerCancel={() => { from.current = null; setLift(0); }}
              >
                <div {...stylex.props(styles.sheetPaper)}>
                  <p {...stylex.props(styles.shop, unclear === 'store' && styles.marked)}>{now.store.toUpperCase()}</p>
                  <p {...stylex.props(styles.place)}>{top.place}</p>
                  <p {...stylex.props(styles.line, styles.rule)}><span>DATE</span><span {...stylex.props(unclear === 'date' && styles.marked)}>{unclear === 'date' ? <>{now.date.slice(0, -1)}<span {...stylex.props(styles.faded)}>{now.date.slice(-1)}</span></> : now.date}, 2026</span></p>
                  {top.items.map(([name, price]) => <p key={name} {...stylex.props(styles.line)}><span>{name}</span><span>{price.toFixed(2)}</span></p>)}
                  <p {...stylex.props(styles.line, styles.rule)}><span>TAX</span><span>{top.tax.toFixed(2)}</span></p>
                  <p {...stylex.props(styles.line, styles.sum)}><span>TOTAL</span><span {...stylex.props(unclear === 'total' && styles.marked)}>{unclear === 'total' ? <>$<span {...stylex.props(styles.blot)}>{money(totalOf(top))[1]}</span>{money(totalOf(top)).slice(2)}</> : money(totalOf(top))}</span></p>
                  <p {...stylex.props(styles.place, styles.card)}>CARD ENDING 4471</p>
                  {top.id === 'trellis' ? <Ring faint={given.length > 0} /> : null}
                </div>
                <svg viewBox="0 0 300 10" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(styles.teeth)}><path d={\`M0 0H300V2\${Array.from({length: 30}, (_, i) => \`L\${295 - i * 10} 10L\${290 - i * 10} 2\`).join('')}z\`} fill="#FFFDF6" /></svg>
              </div>
            </div>
          ) : (
            <div {...stylex.props(styles.empty, styles.zero)}>
              <Bird size={150} />
              <Heading level={2}>{money(STATEMENT - matched)} still has no receipt</Heading>
              <p {...stylex.props(styles.emptyText)}>Everything you scanned is filed. Scan more when you find them.</p>
            </div>
          )}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        {top && now ? (
          <section aria-live="polite" aria-label={question ? 'Question' : 'Ready to file'} {...stylex.props(styles.ask)}>
            {question ? (
              <>
                <h2 {...stylex.props(styles.h2)}>{question.ask}</h2>
                <p {...stylex.props(styles.because, wrong !== null && styles.wrong)}>{wrong === null ? question.because : \`\${wrong} doesn’t match what you bought. The items and tax add up to \${money(totalOf(top))}.\`}</p>
                <div {...stylex.props(styles.choices)}>
                  {question.choices.map(c => <button key={c} type="button" {...stylex.props(styles.secondary, styles.choice)} onClick={() => answer(c)}>{c}</button>)}
                </div>
              </>
            ) : (
              <>
                <h2 {...stylex.props(styles.h2)}>{now.store}, {money(totalOf(top))}</h2>
                <p {...stylex.props(styles.because)}>{now.category}, {now.date}</p>
                <div {...stylex.props(styles.choices)}>
                  <button type="button" aria-label="Edit this receipt" {...stylex.props(styles.secondary)} onClick={() => setSheet('edit')}><Icon icon={PencilIcon} size="sm" /></button>
                  <button type="button" {...stylex.props(styles.primary, styles.choice)} onClick={file}><Icon icon={ArrowUpIcon} size="sm" />File it</button>
                </div>
              </>
            )}
          </section>
        ) : null}
      </main>

      <BottomSheet height="hug" label="Filed this month" isOpen={sheet === 'filed'} onOpenChange={o => { if (!o) setSheet(null); }}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>Filed for June</Heading>
          <ul {...stylex.props(styles.list)}>
            {[...RECEIPTS.filter(r => filed.includes(r.id)).reverse().map((r): [string, string, number] => [read(r).store, read(r).category, totalOf(r)]), ...EARLIER].map(([store, category, price]) => (
              <li key={\`\${store}\${price}\`} {...stylex.props(styles.filed)}>
                <span {...stylex.props(styles.filedText)}><span {...stylex.props(styles.filedName)}>{store}</span><span {...stylex.props(styles.sub)}>{category}</span></span>
                <span {...stylex.props(styles.filedPrice)}>{money(price)}</span>
              </li>
            ))}
          </ul>
        </div>
      </BottomSheet>

      <BottomSheet height="hug" label="Edit receipt" isOpen={sheet === 'edit' && top !== undefined} onOpenChange={o => { if (!o) setSheet(null); }}>
        {top && now ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <Heading level={2}>Edit receipt</Heading>
            <label {...stylex.props(styles.label)}>Store<input value={now.store} onChange={e => setEdits(x => ({...x, [top.id]: {store: e.target.value, category: now.category}}))} {...stylex.props(styles.input)} /></label>
            <span {...stylex.props(styles.label)}>Category</span>
            <div role="radiogroup" aria-label="Category" {...stylex.props(styles.chips)}>
              {[...new Set([now.category, 'Groceries', 'Meals', 'Work', 'Car', 'Home', 'Bills'])].map(c => <button key={c} type="button" role="radio" aria-checked={c === now.category} {...stylex.props(styles.chip, c === now.category && styles.chipOn)} onClick={() => setEdits(x => ({...x, [top.id]: {store: now.store, category: c}}))}>{c}</button>)}
            </div>
            <button type="button" {...stylex.props(styles.primary, styles.done)} onClick={() => setSheet(null)}>Done</button>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

function Ring({faint}: {faint: boolean}) {
  return (
    <svg width="118" height="118" viewBox="0 0 118 118" aria-hidden="true" {...stylex.props(styles.ring, faint && styles.ringFaint)}>
      <g fill="none" stroke="#8A5524"><circle cx="59" cy="59" r="50" strokeWidth="7" opacity=".34" strokeDasharray="250 18 30 16" /><circle cx="60" cy="58" r="46" strokeWidth="2" opacity=".5" /><circle cx="59" cy="59" r="54" strokeWidth="1.500" opacity=".45" strokeDasharray="120 40" /></g>
      <path d="M59 59m-44 0a44 44 0 1 0 88 0a44 44 0 1 0-88 0" fill="#8A5524" opacity=".07" /><circle cx="110" cy="102" r="4" fill="#8A5524" opacity=".3" />
    </svg>
  );
}

/** A shoebill, face on enough to look unimpressed. */
function Bird({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Shoebill" {...stylex.props(styles.block)}>
      <path d="M12 64q-4-22 8-30l22 6q8 10 6 24z" fill="#5E7C98" /><path d="M14 30Q8 8 30 7q20 0 21 19L38 44q-18 2-24-14z" fill="#7C99B4" />
      <path d="M17 13q-6-2-7-8 7-1 12 4M21 9q-2-6 1-9 6 3 6 8" fill="#5E7C98" />
      <path d="M34 22q16-6 27 7 4 8-2 17-3-4-8-4-14 2-21-8z" fill="#F2C84B" /><path d="M33 33q14 8 27 2" fill="none" stroke="#9C7412" strokeWidth="2.200" strokeLinecap="round" /><path d="M59 46q3-1 3-8l-4 4z" fill="#C5941E" /><path d="M44 27l5-1" stroke="#9C7412" strokeWidth="2" strokeLinecap="round" />
      <circle cx="30" cy="21" r="6" fill="#FFF7DC" /><circle cx="31.500" cy="21.500" r="3" fill="#1D2731" /><path d="M23 16.500l14 2" stroke="#3E5A75" strokeWidth="3.500" strokeLinecap="round" />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const slide = stylex.keyframes({from: {opacity: 0.4, translate: '0 14px', scale: '0.96'}, to: {opacity: 1, translate: '0 0', scale: '1'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', paddingInline: '36px', paddingTop: '56px', textAlign: 'center'},
  emptyText: {margin: 0, fontSize: '16px', lineHeight: '23px', color: 'var(--color-text-secondary)'},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  secondary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '18px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  head: {flexShrink: 0, paddingInline: '16px', paddingTop: '10px', paddingBottom: '14px', zIndex: 1, backgroundColor: 'var(--desk)'},
  headRow: {display: 'flex', alignItems: 'center', gap: '10px', marginInlineEnd: '-8px'},
  title: {flex: 1, margin: 0, fontSize: '26px', lineHeight: '32px', fontWeight: 700, letterSpacing: '-0.02em'},
  track: {height: '10px', marginTop: '10px', borderRadius: '5px', overflow: 'hidden', backgroundColor: 'var(--track)'},
  fill: {display: 'block', height: '100%', borderRadius: '5px', backgroundColor: 'var(--deep)', transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: {default: '600ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)'},
  matched: {margin: 0, paddingTop: '7px', fontSize: '15px', lineHeight: '20px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},
  desk: {position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowX: 'hidden', overflowY: 'auto', paddingBottom: '24px', backgroundColor: 'var(--desk)'},
  stack: {position: 'relative', width: '322px', margin: 'auto', paddingTop: '10px', paddingBottom: '14px'},
  under: {position: 'absolute', insetInline: '2px', top: '14px', height: 'calc(100% - 30px)', backgroundColor: '#EFEBDF', transform: 'rotate(-3deg)', boxShadow: '0 4px 14px rgba(22, 32, 44, 0.24)'},
  underTwo: {backgroundColor: '#E3DECF', transform: 'rotate(2.600deg)'},
  paper: {position: 'relative', filter: 'drop-shadow(0 8px 14px rgba(22, 32, 44, 0.3))', animationName: {default: slide, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '320ms'},
  paperSettle: {transitionProperty: 'transform', transitionDuration: '260ms', transitionTimingFunction: 'cubic-bezier(.3,1.3,.5,1)'},
  paperFree: {touchAction: 'none', cursor: 'grab'},
  paperGone: {transform: 'translateY(-130%) rotate(-5deg)', transitionProperty: 'transform', transitionDuration: '300ms', transitionTimingFunction: 'ease-in'},
  sheetPaper: {position: 'relative', overflow: 'hidden', paddingInline: '22px', paddingTop: '26px', paddingBottom: '18px', backgroundColor: '#FFFDF6', color: 'var(--paper-text)', fontFamily: 'var(--font-family-code)', fontSize: '14px', lineHeight: '29px'},
  teeth: {display: 'block', width: '100%', height: '10px'},
  shop: {fontFamily: 'var(--font-family-code)', margin: 0, width: 'fit-content', marginInline: 'auto', paddingInline: '8px', fontSize: '21px', lineHeight: '30px', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--paper-text)'},
  place: {fontFamily: 'var(--font-family-code)', margin: 0, paddingBottom: '10px', textAlign: 'center', fontSize: '13px', lineHeight: '20px', color: '#5C5850'},
  card: {paddingTop: '12px', paddingBottom: 0},
  line: {fontFamily: 'var(--font-family-code)', display: 'flex', justifyContent: 'space-between', margin: 0, color: 'var(--paper-text)'},
  rule: {marginTop: '6px', paddingTop: '6px', borderTopWidth: '1.5px', borderTopStyle: 'dashed', borderTopColor: '#B9B3A4'},
  sum: {fontSize: '19px', lineHeight: '36px', fontWeight: 700},
  marked: {marginInlineEnd: '-8px', paddingInline: '8px', borderRadius: '4px', backgroundColor: '#FFE27A'},
  faded: {color: '#D3B658'},
  blot: {color: 'transparent', backgroundImage: 'radial-gradient(ellipse at 45% 50%, #6B3E17 0 46%, rgba(107, 62, 23, 0.55) 60%, transparent 74%)'},
  ring: {position: 'absolute', right: '4px', bottom: '14px', mixBlendMode: 'multiply', transitionProperty: 'opacity', transitionDuration: '300ms'},
  ringFaint: {opacity: 0.4},
  ask: {flexShrink: 0, marginTop: '-24px', paddingInline: '16px', paddingTop: '18px', paddingBottom: '18px', zIndex: 1, borderStartStartRadius: '24px', borderStartEndRadius: '24px', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 -6px 20px rgba(22, 32, 44, 0.16)'},
  h2: {margin: 0, fontSize: '22px', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.015em'},
  because: {margin: 0, minHeight: '44px', paddingTop: '4px', fontSize: '16px', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  wrong: {color: 'var(--wrong)'},
  choices: {display: 'flex', gap: '10px', paddingTop: '14px'},
  choice: {flex: 1, minHeight: '54px', fontSize: '17px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  zero: {paddingTop: '90px'},
  filed: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '58px'},
  filedText: {display: 'flex', flexDirection: 'column'},
  filedName: {fontSize: '16px', lineHeight: '21px', fontWeight: 600},
  filedPrice: {fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  label: {display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '6px', fontSize: '15px', fontWeight: 600},
  input: {height: '52px', boxSizing: 'border-box', paddingInline: '16px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontFamily: 'inherit', fontSize: '17px', outline: {default: 'none', ':focus-visible': '2px solid var(--deep)'}},
  chips: {display: 'flex', flexWrap: 'wrap', gap: '8px'},
  chip: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', cursor: 'pointer', ...focus},
  chipOn: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontWeight: 650},
  done: {marginTop: '10px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '206px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};