var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Larkspur Rx: choose what to collect, know when to go, show one code.
 *
 * Frame: one phone column. When it's all ready | the prescriptions, each drawn
 * as the pill you'd find in the bottle | total and the pickup code.
 *
 * The ready time is the latest among the ones you picked, so leaving out the
 * slow one can mean going now. The total, the barcode and the warning about
 * two medicines that don't mix are read from the same picks.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page.
 *
 * Container policy: rows for prescriptions. The pickup code is a card, and it
 * stays black on white in both schemes so a scanner can read it.
 *
 * Fixture policy: six prescriptions, and it is always 1:45 PM.
 */

import {Fragment, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, QrCodeIcon, TriangleAlertIcon} from 'lucide-react';

// ============= PRESCRIPTIONS =============

type PillShape = 'oval' | 'round' | 'capsule' | 'caplet';

interface Rx {
  id: string;
  name: string;
  strength: string;
  count: string;
  pill: {shape: PillShape; color: string; second?: string; stamp: string};
  insured: number;
  cash: number;
  refills: number;
  /** Minutes after midnight. */
  ready: number;
}

const NOW = 13 * 60 + 45;

const RXS: Rx[] = [
  {id: 'sertraline', name: 'Sertraline', strength: '50 mg', count: '30 tablets', pill: {shape: 'oval', color: '#8FB4E8', stamp: '50'}, insured: 12, cash: 9.4, refills: 2, ready: 700},
  {id: 'hydroxychloroquine', name: 'Hydroxychloroquine', strength: '200 mg', count: '60 tablets', pill: {shape: 'caplet', color: '#FFFFFF', stamp: 'HC 2'}, insured: 0, cash: 148.72, refills: 4, ready: 700},
  {id: 'warfarin', name: 'Warfarin', strength: '5 mg', count: '30 tablets', pill: {shape: 'round', color: '#F6B98A', stamp: '5'}, insured: 4.5, cash: 11.2, refills: 1, ready: 760},
  {id: 'azithromycin', name: 'Azithromycin', strength: '250 mg', count: '6 tablets', pill: {shape: 'caplet', color: '#F08FA3', stamp: 'AZ'}, insured: 8, cash: 14.85, refills: 0, ready: 870},
  {id: 'metformin', name: 'Metformin', strength: '500 mg', count: '90 tablets', pill: {shape: 'round', color: '#F2EFE4', stamp: '500'}, insured: 10, cash: 6.8, refills: 3, ready: 700},
  {id: 'omeprazole', name: 'Omeprazole', strength: '20 mg', count: '30 capsules', pill: {shape: 'capsule', color: '#8C5BC4', second: '#F2A33C', stamp: '20'}, insured: 15, cash: 18.2, refills: 0, ready: 700},
];

function clock(min: number) {
  return \`\${((Math.floor(min / 60) + 11) % 12) + 1}:\${String(min % 60).padStart(2, '0')}\`;
}

function money(n: number) {
  return \`$\${n.toFixed(2)}\`;
}

/** The same picks always make the same code. */
function codeFor(ids: string[]) {
  const hash = ids.join('').split('').reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 900000, 7);
  return \`LK\${100000 + hash}\`;
}

const TOKENS = {
  '--iris': 'light-dark(#4246B8, #ABB0FF)',
  '--fill': 'light-dark(#4246B8, #8F95F5)',
  '--on-fill': 'light-dark(#FFFFFF, #0D0F33)',
  '--wash': 'light-dark(#E8E9FB, #292B4A)',
  '--petal': 'light-dark(#6A6EDB, #8A8FF0)',
  '--petal-deep': 'light-dark(#3A3EA6, #6468D2)',
  '--stem': 'light-dark(#3F7F5C, #5FA47E)',
  '--tray': 'light-dark(#EEF0F5, #30323A)',
  '--care': 'light-dark(#8A3B00, #FFBE85)',
  '--care-wash': 'light-dark(#FFF0E0, #40291A)',
  '--good': 'light-dark(#1D6B43, #82D3A5)',
  '--edge': 'light-dark(#8790A0, #7E8593)',
} as CSSProperties;

// ============= SCREEN =============

export default function MobilePrescriptionPickupTemplate() {
  const [picked, setPicked] = useState(['sertraline', 'hydroxychloroquine', 'warfarin', 'azithromycin']);
  const [collected, setCollected] = useState<string[]>([]);
  const [lower, setLower] = useState(false);
  const [consult, setConsult] = useState(false);
  const [showing, setShowing] = useState(false);

  const waiting = RXS.filter(r => !collected.includes(r.id));
  const picks = waiting.filter(r => picked.includes(r.id));
  const price = (r: Rx) => (lower ? Math.min(r.insured, r.cash) : r.insured);
  const total = picks.reduce((n, r) => n + price(r), 0);
  const saving = picks.reduce((n, r) => n + Math.max(0, r.insured - r.cash), 0);
  const cheaper = picks.filter(r => r.cash < r.insured);
  const ready = Math.max(0, ...picks.map(r => r.ready));
  const slowest = picks.filter(r => r.ready > NOW);
  const clash = picks.some(r => r.id === 'warfarin') && picks.some(r => r.id === 'azithromycin');
  const code = codeFor(picks.map(r => r.id));

  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));

  const headline = waiting.length === 0 ? 'All picked up' : picks.length === 0 ? 'What are you picking up?' : ready > NOW ? \`Ready at \${clock(ready)}\` : 'Ready now';
  const under =
    waiting.length === 0
      ? 'Nothing is waiting for you.'
      : picks.length === 0
        ? 'Choose at least one below.'
        : slowest.length === 1 && picks.length > 1
          ? \`Only the \${slowest[0].name.toLowerCase()} isn’t ready yet.\`
          : 'Alder Street, open until 7:00.';

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll, styles.pad)}>
          <header {...stylex.props(styles.head)}>
            <div {...stylex.props(styles.headText)}>
              <p {...stylex.props(styles.brand)}>Larkspur</p>
              <h1 {...stylex.props(styles.title)}>{headline}</h1>
              <p role="status" {...stylex.props(styles.under)}>{under}</p>
            </div>
            <Larkspur />
          </header>

          <ul aria-label="Prescriptions" {...stylex.props(styles.list)}>
            {waiting.map(r => {
              const on = picked.includes(r.id);
              return (
                <Fragment key={r.id}>
                  <li>
                    <button type="button" role="checkbox" aria-checked={on} aria-label={\`\${r.name} \${r.strength}, \${money(price(r))}\`} {...stylex.props(styles.row)} onClick={() => toggle(r.id)}>
                      <span {...stylex.props(styles.tray, !on && styles.trayOff)}><Pill pill={r.pill} /></span>
                      <span {...stylex.props(styles.rowText)}>
                        <span {...stylex.props(styles.name)}>{r.name}</span>
                        <span {...stylex.props(styles.sub)}>{r.strength}, {r.count}</span>
                        <span {...stylex.props(styles.sub, r.ready > NOW && styles.soon)}>{r.ready > NOW ? \`Ready at \${clock(r.ready)}\` : r.refills === 0 ? 'Last refill' : \`\${r.refills} \${r.refills === 1 ? 'refill' : 'refills'} left\`}</span>
                      </span>
                      <span {...stylex.props(styles.price, !on && styles.priceOff)}>{price(r) === 0 ? 'Free' : money(price(r))}</span>
                      <span {...stylex.props(styles.check, on && styles.checkOn)}>{on ? <Icon icon={CheckIcon} size="sm" /> : null}</span>
                    </button>
                  </li>
                  {r.id === 'azithromycin' && clash ? (
                    <li {...stylex.props(styles.care)}>
                      <p {...stylex.props(styles.careTitle)}><Icon icon={TriangleAlertIcon} size="sm" />Check before taking both</p>
                      <p {...stylex.props(styles.careText)}>Azithromycin can make warfarin stronger, which raises the risk of bleeding. The pharmacist can go over it with you.</p>
                      <button type="button" aria-pressed={consult} {...stylex.props(styles.careButton)} onClick={() => setConsult(c => !c)}>{consult ? <><Icon icon={CheckIcon} size="sm" />They’ll be ready to talk</> : 'Talk at pickup'}</button>
                    </li>
                  ) : null}
                </Fragment>
              );
            })}
          </ul>

          {collected.length > 0 ? (
            <section {...stylex.props(styles.done)} aria-label="Picked up today">
              <h2 {...stylex.props(styles.h2)}>Picked up today</h2>
              <ul {...stylex.props(styles.list)}>
                {RXS.filter(r => collected.includes(r.id)).map(r => (
                  <li key={r.id} {...stylex.props(styles.doneRow)}><Icon icon={CheckIcon} size="sm" />{r.name}, {r.strength}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {waiting.length > 0 ? (
          <footer {...stylex.props(styles.foot)}>
            {cheaper.length > 0 ? (
              <div {...stylex.props(styles.lower)}>
                <Switch
                  label={lower ? \`Saving \${money(saving)}\` : \`Save \${money(saving)}\`}
                  description={\`\${cheaper.map(r => r.name).join(' and ')} \${cheaper.length === 1 ? 'costs' : 'cost'} less without insurance\`}
                  value={lower}
                  onChange={(v: boolean) => setLower(v)}
                  labelPosition="start"
                  labelSpacing="spread"
                  width="100%"
                />
              </div>
            ) : null}
            <div {...stylex.props(styles.pay)}>
              <div {...stylex.props(styles.payText)}>
                <span aria-live="polite" {...stylex.props(styles.total)}>{money(total)}</span>
                <span {...stylex.props(styles.sub)}>{picks.length} of {waiting.length} picked</span>
              </div>
              <button type="button" disabled={picks.length === 0} {...stylex.props(styles.primary, styles.go)} onClick={() => setShowing(true)}><Icon icon={QrCodeIcon} size="sm" />Pickup code</button>
            </div>
          </footer>
        ) : null}
      </main>

      <BottomSheet height="hug" label="Pickup code" isOpen={showing} onOpenChange={setShowing}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>{ready > NOW ? \`Show this after \${clock(ready)}\` : 'Show this at the counter'}</Heading>
          <div {...stylex.props(styles.pass)}>
            <div {...stylex.props(styles.passTop)}>
              <div>
                <p {...stylex.props(styles.passName)}>Jordan Avery</p>
                <p {...stylex.props(styles.passSub)}>They’ll ask for your birthday</p>
              </div>
              <span {...stylex.props(styles.passTotal)}>{money(total)}</span>
            </div>
            <Barcode code={code} />
            <p {...stylex.props(styles.passCode)}>{code}</p>
            <div {...stylex.props(styles.passPills)}>{picks.map(r => <Pill key={r.id} pill={r.pill} small />)}</div>
          </div>
          {clash && consult ? <p {...stylex.props(styles.sub)}>The pharmacist will also go over warfarin and azithromycin.</p> : null}
          {ready > NOW ? (
            <button type="button" {...stylex.props(styles.primary)} onClick={() => setShowing(false)}>Done</button>
          ) : (
            <button type="button" {...stylex.props(styles.primary)} onClick={() => { setCollected(c => [...c, ...picks.map(r => r.id)]); setPicked([]); setConsult(false); setShowing(false); }}>I’ve got {picks.length === 1 ? 'it' : 'them'}</button>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}

function Pill({pill, small = false}: {pill: Rx['pill']; small?: boolean}) {
  const {shape, color, second, stamp} = pill;
  const box = {oval: [44, 28, 14], round: [36, 36, 18], capsule: [50, 21, 10.5], caplet: [50, 23, 10]}[shape];
  const [w, h, r] = box;
  const x = 30 - w / 2;
  const y = 30 - h / 2;
  return (
    <svg width={small ? 44 : 64} height={small ? 44 : 64} viewBox="0 0 60 60" aria-hidden="true" {...stylex.props(styles.block)}>
      <g transform={shape === 'round' ? undefined : 'rotate(-24 30 30)'}>
        <rect x={x} y={y + 3.500} width={w} height={h} rx={r} fill="#0E1230" opacity=".2" />
        <rect x={x} y={y} width={w} height={h} rx={r} fill={color} stroke="#0E1230" strokeOpacity=".16" />
        {second ? <path d={\`M30 \${y}h\${w / 2 - r}a\${r} \${r} 0 0 1 0 \${h}H30z\`} fill={second} /> : null}
        {shape === 'round' ? <path d={\`M\${x + 4} 30h\${w - 8}\`} stroke="#0E1230" strokeOpacity=".22" strokeWidth="1.500" /> : null}
        <rect x={x + r * 0.7} y={y + 2.500} width={w - r * 1.6} height={h * 0.2} rx={h * 0.1} fill="#fff" opacity=".6" />
        <text x={second ? 41 : 30} y={shape === 'round' ? 42 : 34.500} textAnchor="middle" fontSize={shape === 'round' ? 9.500 : 11} fontWeight="700" fill="#0E1230" opacity=".62">{stamp}</text>
      </g>
    </svg>
  );
}

function Barcode({code}: {code: string}) {
  const bars: {x: number; w: number}[] = [];
  let x = 0;
  for (const c of \`*\${code}*\`) {
    const n = c.charCodeAt(0) * 37;
    for (let i = 0; i < 5; i += 1) {
      const w = ((n >> (i * 2)) % 3) + 1;
      bars.push({x, w});
      x += w + ((n >> (i + 3)) % 2) + 1.2;
    }
  }
  return (
    <svg viewBox={\`0 0 \${x} 60\`} preserveAspectRatio="none" role="img" aria-label={\`Barcode \${code}\`} {...stylex.props(styles.barcode)}>
      {bars.map(b => <rect key={b.x} x={b.x} width={b.w} height="60" fill="#0B0C16" />)}
    </svg>
  );
}

/** A spike of larkspur, tallest flowers lowest. */
function Larkspur() {
  const flowers = [[62, 118, 15], [36, 104, 14], [66, 90, 13], [40, 78, 12], [62, 65, 11], [42, 54, 10], [58, 43, 8.5], [46, 34, 7.5]];
  return (
    <svg width="104" height="150" viewBox="0 0 104 150" aria-hidden="true" {...stylex.props(styles.flower)}>
      <path d="M52 150V14" stroke="var(--stem)" strokeWidth="4" strokeLinecap="round" />
      <path d="M52 140q24-2 34-18-24-2-34 18zM52 146Q28 144 18 130q24-2 34 16z" fill="var(--stem)" />
      {flowers.map(([x, y, r]) => (
        <g key={y} transform={\`translate(\${x} \${y}) rotate(\${x > 52 ? 14 : -14}) scale(\${r / 12})\`}>
          <path d={x > 52 ? 'M4-4Q18-10 21-20' : 'M-4-4Q-18-10-21-20'} stroke="var(--petal-deep)" strokeWidth="3.500" fill="none" strokeLinecap="round" />
          {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-8" rx="6" ry="8.500" fill={a % 144 === 0 ? 'var(--petal)' : 'var(--petal-deep)'} transform={\`rotate(\${a})\`} />)}
          <circle r="4" fill="#fff" /><circle r="1.600" fill="#F2B63C" />
        </g>
      ))}
      <circle cx="54" cy="22" r="5" fill="var(--petal)" /><circle cx="49" cy="14" r="4" fill="var(--petal-deep)" /><circle cx="53" cy="7" r="3" fill="var(--petal)" />
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  pad: {paddingBottom: '16px'},
  head: {display: 'flex', justifyContent: 'space-between', height: '184px', boxSizing: 'border-box', paddingInlineStart: '16px', paddingInlineEnd: '6px', marginBottom: '6px', overflow: 'hidden', backgroundColor: 'var(--wash)'},
  headText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, paddingTop: '18px', paddingBottom: '18px'},
  brand: {margin: 0, marginBottom: 'auto', fontSize: '17px', lineHeight: '22px', fontWeight: 700, color: 'var(--iris)'},
  title: {margin: 0, fontSize: '34px', lineHeight: '39px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  under: {margin: 0, paddingTop: '4px', fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-primary)'},
  flower: {display: 'block', flexShrink: 0, alignSelf: 'flex-end'},
  row: {display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '88px', paddingInline: '16px', paddingBlock: 0, borderWidth: 0, backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  tray: {flexShrink: 0, borderRadius: '18px', backgroundColor: 'var(--tray)', transitionProperty: 'opacity', transitionDuration: '160ms'},
  trayOff: {opacity: 0.5},
  rowText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  name: {fontSize: '17px', lineHeight: '22px', fontWeight: 650, letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis'},
  soon: {color: 'var(--iris)', fontWeight: 600},
  price: {fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  priceOff: {color: 'var(--color-text-secondary)', fontWeight: 400},
  check: {display: 'grid', placeItems: 'center', width: '26px', height: '26px', boxSizing: 'border-box', flexShrink: 0, borderRadius: '9px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--edge)'},
  checkOn: {borderColor: 'var(--fill)', backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  care: {marginInline: '16px', marginTop: '4px', marginBottom: '10px', paddingInline: '16px', paddingTop: '14px', paddingBottom: '14px', borderRadius: '18px', backgroundColor: 'var(--care-wash)'},
  careTitle: {display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 700, color: 'var(--care)'},
  careText: {margin: 0, paddingTop: '4px', paddingBottom: '12px', fontSize: '15px', lineHeight: '21px'},
  careButton: {display: 'flex', alignItems: 'center', gap: '8px', height: '44px', paddingInline: '16px', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--care)', borderRadius: '14px', backgroundColor: 'transparent', color: 'var(--care)', fontSize: '15px', fontWeight: 650, cursor: 'pointer', ...focus},
  done: {paddingInline: '16px', paddingTop: '20px'},
  h2: {margin: 0, paddingBottom: '6px', fontSize: '19px', lineHeight: '25px', fontWeight: 700},
  doneRow: {display: 'flex', alignItems: 'center', gap: '10px', height: '40px', fontSize: '16px', color: 'var(--good)'},
  foot: {flexShrink: 0, paddingInline: '16px', paddingTop: '10px', paddingBottom: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  lower: {paddingTop: '2px', paddingBottom: '12px'},
  pay: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px'},
  payText: {display: 'flex', flexDirection: 'column'},
  total: {fontSize: '26px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  go: {flex: 1, maxWidth: '210px'},
  pass: {paddingInline: '18px', paddingTop: '18px', paddingBottom: '12px', borderRadius: '22px', backgroundColor: '#FFFFFF', color: '#0B0C16', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)'},
  passTop: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', paddingBottom: '18px'},
  passName: {margin: 0, color: '#0B0C16', fontSize: '19px', lineHeight: '25px', fontWeight: 700},
  passSub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: '#4B5068'},
  passTotal: {fontSize: '19px', lineHeight: '25px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  barcode: {display: 'block', width: '100%', height: '92px'},
  passCode: {margin: 0, color: '#0B0C16', paddingTop: '8px', textAlign: 'center', fontFamily: 'var(--font-family-code)', fontSize: '17px', letterSpacing: '0.16em'},
  passPills: {display: 'flex', justifyContent: 'center', gap: '2px', paddingTop: '6px'},
});
`;export{e as default};