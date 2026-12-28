var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Crockpot Social: the table for a block party, set one dish at a time.
 *
 * Frame: one phone column. Gingham header with what is still missing | four
 * courses, five places each, every dish seen from above | one button to bring
 * something.
 *
 * An empty place is an empty plate. Tapping one asks what you're bringing,
 * draws it as you type, and says so if a neighbor already has the same thing.
 * What is missing, the course that needs you most and the diet filters are all
 * counted from the twenty places.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page. Places stay five across.
 *
 * Container policy: the dishes are the interface. No cards, no rows.
 *
 * Fixture policy: one party, Saturday, July 11, with twelve dishes spoken for.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, LeafIcon, NutOffIcon, PlusIcon} from 'lucide-react';

// ============= THE TABLE =============

type Course = 'starters' | 'mains' | 'sides' | 'desserts';
type Kind = 'eggs' | 'toast' | 'dip' | 'meat' | 'stew' | 'bake' | 'chicken' | 'salad' | 'bread' | 'corn' | 'pie' | 'cookies' | 'cake';

interface Dish {
  id: string;
  course: Course;
  name: string;
  kind: Kind;
  who: string;
  serves: number;
  vegetarian: boolean;
  nuts: boolean;
}

const COURSES: {id: Course; name: string; one: string; ideas: string[]}[] = [
  {id: 'starters', name: 'Starters', one: 'a starter', ideas: ['Seven layer dip', 'Tomato toasts', 'Stuffed eggs']},
  {id: 'mains', name: 'Mains', one: 'a main', ideas: ['Baked ziti', 'Pulled pork']},
  {id: 'sides', name: 'Sides', one: 'a side', ideas: ['Potato salad', 'Garlic bread', 'Summer slaw']},
  {id: 'desserts', name: 'Desserts', one: 'a dessert', ideas: ['Oatmeal cookies', 'Lemon cake', 'Cherry pie']},
];
const PLACES = 5;

const DISHES: Dish[] = [
  {id: 'eggs', course: 'starters', name: 'Deviled eggs', kind: 'eggs', who: 'Maya', serves: 24, vegetarian: true, nuts: false},
  {id: 'toast', course: 'starters', name: 'Bruschetta', kind: 'toast', who: 'Theo', serves: 20, vegetarian: true, nuts: false},
  {id: 'dip', course: 'starters', name: 'Spinach dip', kind: 'dip', who: 'Omar', serves: 15, vegetarian: true, nuts: false},
  {id: 'brisket', course: 'mains', name: 'Smoked brisket', kind: 'meat', who: 'Jonah', serves: 18, vegetarian: false, nuts: false},
  {id: 'stew', course: 'mains', name: 'Green chile stew', kind: 'stew', who: 'Ines', serves: 14, vegetarian: false, nuts: false},
  {id: 'lasagna', course: 'mains', name: 'Squash lasagna', kind: 'bake', who: 'Priya', serves: 12, vegetarian: true, nuts: true},
  {id: 'chicken', course: 'mains', name: 'Fried chicken', kind: 'chicken', who: 'Ruth', serves: 16, vegetarian: false, nuts: false},
  {id: 'chili', course: 'mains', name: 'Black bean chili', kind: 'stew', who: 'Kwame', serves: 20, vegetarian: true, nuts: false},
  {id: 'potato', course: 'sides', name: 'Potato salad', kind: 'salad', who: 'Lena', serves: 20, vegetarian: true, nuts: false},
  {id: 'corn', course: 'sides', name: 'Street corn', kind: 'corn', who: 'Sofia', serves: 24, vegetarian: true, nuts: false},
  {id: 'cornbread', course: 'sides', name: 'Skillet cornbread', kind: 'bread', who: 'Felix', serves: 16, vegetarian: true, nuts: false},
  {id: 'pie', course: 'desserts', name: 'Peach pie', kind: 'pie', who: 'Hana', serves: 8, vegetarian: true, nuts: true},
];

const WORDS: [RegExp, Kind][] = [
  [/cookie|brownie|bar\\b|bars\\b/i, 'cookies'], [/cake/i, 'cake'], [/pie|tart|cobbler|crumble/i, 'pie'], [/corn\\b|elote/i, 'corn'],
  [/bread|roll|biscuit|focaccia/i, 'bread'], [/salad|slaw|bean/i, 'salad'], [/egg/i, 'eggs'], [/toast|bruschetta|crostini/i, 'toast'],
  [/dip|salsa|hummus|guac/i, 'dip'], [/chicken|wing/i, 'chicken'], [/stew|chili|soup|curry/i, 'stew'], [/pork|beef|rib|brisket/i, 'meat'], [/ziti|lasagna|casserole|bake/i, 'bake'],
];
const PLAIN: Record<Course, Kind> = {starters: 'dip', mains: 'bake', sides: 'salad', desserts: 'cake'};

function kindFor(name: string, course: Course): Kind {
  return WORDS.find(([w]) => w.test(name))?.[1] ?? PLAIN[course];
}

/** Two names clash when they share at least half their words. */
function clash(name: string, dishes: Dish[]): Dish | undefined {
  const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2).map(w => w.replace(/(e?s)$/, '')));
  const mine = words(name);
  if (mine.size === 0) return undefined;
  return dishes.find(d => {
    const theirs = words(d.name);
    const shared = [...mine].filter(w => theirs.has(w)).length;
    return shared / new Set([...mine, ...theirs]).size >= 0.5;
  });
}

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const TOKENS = {
  '--check': 'light-dark(#D8322A, #B32B24)',
  '--check-ground': 'light-dark(#FFFFFF, #3A1714)',
  '--fill': 'light-dark(#BE231C, #E4564C)',
  '--on-fill': 'light-dark(#FFFFFF, #230604)',
  '--tomato': 'light-dark(#B0201A, #FF9088)',
  '--tint': 'light-dark(#FDE9E7, #45211E)',
  '--label': 'light-dark(#FFFDF7, #27211F)',
  '--empty': 'light-dark(#8D969F, #7D848C)',
  '--on-basil': 'light-dark(#FFFFFF, #0C2410)',
  '--basil': 'light-dark(#2D6E37, #8FD49A)',
} as CSSProperties;

type Sheet = {kind: 'bring'; course: Course; editing?: string} | {kind: 'dish'; id: string};

// ============= SCREEN =============

export default function MobilePotluckSignupBoardTemplate() {
  const [dishes, setDishes] = useState(DISHES);
  const [vegetarian, setVegetarian] = useState(false);
  const [noNuts, setNoNuts] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [asked, setAsked] = useState<string[]>([]);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const missing = (c: Course) => PLACES - dishes.filter(d => d.course === c).length;
  const total = COURSES.reduce((n, c) => n + missing(c.id), 0);
  const neediest = [...COURSES].sort((a, b) => missing(b.id) - missing(a.id))[0];
  const fits = (d: Dish) => (!vegetarian || d.vegetarian) && (!noNuts || !d.nuts);
  const opened = sheet?.kind === 'dish' ? dishes.find(d => d.id === sheet.id) : undefined;

  const bring = (dish: Dish, replacing?: string) => {
    const before = dishes;
    setDishes(ds => (replacing ? ds.map(d => (d.id === replacing ? dish : d)) : [...ds, dish]));
    setSheet(null);
    setToast({text: replacing ? \`Changed to \${dish.name}\` : \`You’re bringing \${dish.name}\`, undo: () => setDishes(before)});
  };
  const giveUp = (dish: Dish) => {
    const before = dishes;
    setDishes(ds => ds.filter(d => d.id !== dish.id));
    setSheet(null);
    setToast({text: \`\${dish.name} is off the table\`, undo: () => setDishes(before)});
  };

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll, styles.pad)}>
          <header {...stylex.props(styles.cloth)}>
            <div {...stylex.props(styles.label)}>
              <Pot />
              <div>
                <h1 {...stylex.props(styles.title)}>{total === 0 ? 'The table is full' : \`\${COUNT[total]} \${total === 1 ? 'dish' : 'dishes'} to go\`}</h1>
                <p {...stylex.props(styles.sub)}>Maple Street party, Saturday at 4</p>
              </div>
            </div>
          </header>

          <div {...stylex.props(styles.filters)}>
            <button type="button" aria-pressed={vegetarian} {...stylex.props(styles.chip, vegetarian && styles.chipOn)} onClick={() => setVegetarian(v => !v)}><Icon icon={LeafIcon} size="sm" />Vegetarian</button>
            <button type="button" aria-pressed={noNuts} {...stylex.props(styles.chip, noNuts && styles.chipOn)} onClick={() => setNoNuts(v => !v)}><Icon icon={NutOffIcon} size="sm" />No nuts</button>
            {vegetarian || noNuts ? <span role="status" {...stylex.props(styles.sub)}>{dishes.filter(fits).length} dishes</span> : null}
          </div>

          {COURSES.map(c => (
            <section key={c.id} aria-labelledby={\`course-\${c.id}\`} {...stylex.props(styles.course)}>
              <div {...stylex.props(styles.courseHead)}>
                <h2 id={\`course-\${c.id}\`} {...stylex.props(styles.h2)}>{c.name}</h2>
                <span {...stylex.props(styles.sub, missing(c.id) > 0 && styles.need)}>{missing(c.id) === 0 ? 'All set' : \`\${missing(c.id)} open\`}</span>
              </div>
              <ul {...stylex.props(styles.places)}>
                {dishes.filter(d => d.course === c.id).map(d => (
                  <li key={d.id}>
                    <button type="button" aria-label={\`\${d.name}, \${d.who === 'You' ? 'yours' : \`from \${d.who}\`}\`} {...stylex.props(styles.place, !fits(d) && styles.dim)} onClick={() => setSheet({kind: 'dish', id: d.id})}>
                      <span {...stylex.props(styles.plate)}>
                        <DishArt kind={d.kind} size={66} />
                        {d.who === 'You' ? <span {...stylex.props(styles.mine)}>You</span> : null}
                      </span>
                      <span {...stylex.props(styles.placeName)}>{d.name}</span>
                    </button>
                  </li>
                ))}
                {Array.from({length: missing(c.id)}, (_, i) => (
                  <li key={\`open-\${i}\`}>
                    <button type="button" aria-label={\`Open place, bring \${c.one}\`} {...stylex.props(styles.place, styles.openPlace)} onClick={() => setSheet({kind: 'bring', course: c.id})}>
                      <span {...stylex.props(styles.openPlate)}><Icon icon={PlusIcon} size="md" /></span>
                      <span {...stylex.props(styles.placeName, styles.openName)}>Open</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        {total > 0 ? (
          <div {...stylex.props(styles.bar)}>
            <button type="button" {...stylex.props(styles.primary, styles.wide)} onClick={() => setSheet({kind: 'bring', course: neediest.id})}>Bring {neediest.one}</button>
          </div>
        ) : null}
      </main>

      <BottomSheet height="hug" purpose="form" label="Bring a dish" isOpen={sheet?.kind === 'bring'} onOpenChange={o => { if (!o) setSheet(null); }}>
        {sheet?.kind === 'bring' ? (
          <div style={TOKENS}>
            <BringForm key={sheet.course + (sheet.editing ?? '')} course={sheet.course} editing={dishes.find(d => d.id === sheet.editing)} dishes={dishes} onBring={bring} onCancel={() => setSheet(null)} />
          </div>
        ) : null}
      </BottomSheet>

      <BottomSheet height="hug" label={opened?.name ?? 'Dish'} isOpen={opened !== undefined} onOpenChange={o => { if (!o) setSheet(null); }}>
        {opened ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.bigDish)}><DishArt kind={opened.kind} size={168} /></div>
            <div {...stylex.props(styles.center)}>
              <Heading level={2}>{opened.name}</Heading>
              <p {...stylex.props(styles.sub)}>{opened.who === 'You' ? 'You’re bringing this' : \`\${opened.who} is bringing this\`}. Serves {opened.serves}.</p>
              <p {...stylex.props(styles.sub)}>{opened.vegetarian ? 'Vegetarian' : 'Has meat'}, {opened.nuts ? 'has nuts' : 'no nuts'}</p>
            </div>
            <div {...stylex.props(styles.actions)}>
              {opened.who === 'You' ? (
                <>
                  <button type="button" {...stylex.props(styles.secondary, styles.half)} onClick={() => giveUp(opened)}>I can’t bring it</button>
                  <button type="button" {...stylex.props(styles.primary, styles.half)} onClick={() => setSheet({kind: 'bring', course: opened.course, editing: opened.id})}>Change it</button>
                </>
              ) : (
                <button type="button" disabled={asked.includes(opened.id)} {...stylex.props(styles.secondary, styles.half)} onClick={() => setAsked(a => [...a, opened.id])}>
                  {asked.includes(opened.id) ? <><Icon icon={CheckIcon} size="sm" />Asked {opened.who} for the recipe</> : 'Ask for the recipe'}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

interface BringProps {
  course: Course;
  editing?: Dish;
  dishes: Dish[];
  onBring: (dish: Dish, replacing?: string) => void;
  onCancel: () => void;
}

function BringForm({course, editing, dishes, onBring, onCancel}: BringProps) {
  const [name, setName] = useState(editing?.name ?? '');
  const [vegetarian, setVegetarian] = useState(editing?.vegetarian ?? true);
  const [nuts, setNuts] = useState(editing?.nuts ?? false);
  const [serves, setServes] = useState(editing?.serves ?? 12);
  const info = COURSES.find(c => c.id === course) ?? COURSES[0];
  const twin = clash(name, dishes.filter(d => d.id !== editing?.id));
  const ready = name.trim().length > 2;
  return (
    <form
      {...stylex.props(styles.sheet)}
      onSubmit={e => {
        e.preventDefault();
        if (!ready) return;
        onBring({id: editing?.id ?? \`you-\${dishes.length}-\${course}\`, course, name: name.trim(), kind: kindFor(name, course), who: 'You', serves, vegetarian, nuts}, editing?.id);
      }}
    >
      <Heading level={2}>What {info.one === 'a main' ? 'main' : info.one.slice(2)} are you bringing?</Heading>
      <div {...stylex.props(styles.nameRow)}>
        <span {...stylex.props(ready ? styles.block : styles.openPlate, !ready && styles.formPlate)}>{ready ? <DishArt kind={kindFor(name, course)} size={72} /> : null}</span>
        <input value={name} onChange={e => setName(e.target.value)} aria-label="Dish name" placeholder="Dish name" {...stylex.props(styles.input)} />
      </div>
      {twin ? <p role="status" {...stylex.props(styles.twin)}>{twin.who} is already bringing {twin.name.toLowerCase()}. Two is fine, or pick something else.</p> : null}
      <div {...stylex.props(styles.ideas)}>
        {info.ideas.filter(i => i !== name).map(i => <button key={i} type="button" {...stylex.props(styles.chip)} onClick={() => setName(i)}>{i}</button>)}
      </div>
      <div {...stylex.props(styles.ideas)}>
        <button type="button" aria-pressed={vegetarian} {...stylex.props(styles.chip, vegetarian && styles.chipOn)} onClick={() => setVegetarian(v => !v)}><Icon icon={LeafIcon} size="sm" />Vegetarian</button>
        <button type="button" aria-pressed={!nuts} {...stylex.props(styles.chip, !nuts && styles.chipOn)} onClick={() => setNuts(n => !n)}><Icon icon={NutOffIcon} size="sm" />No nuts</button>
      </div>
      <div {...stylex.props(styles.serves)}>
        <span>Serves</span>
        <button type="button" aria-label="Serves fewer" {...stylex.props(styles.iconButton, styles.step)} onClick={() => setServes(s => Math.max(4, s - 2))}>−</button>
        <span aria-live="polite" {...stylex.props(styles.servesCount)}>{serves}</span>
        <button type="button" aria-label="Serves more" {...stylex.props(styles.iconButton, styles.step)} onClick={() => setServes(s => Math.min(40, s + 2))}>+</button>
      </div>
      <div {...stylex.props(styles.actions)}>
        <button type="button" {...stylex.props(styles.secondary)} onClick={onCancel}>Cancel</button>
        <button type="submit" disabled={!ready} {...stylex.props(styles.primary, styles.half)}>{editing ? 'Save' : 'Bring it'}</button>
      </div>
    </form>
  );
}

function Pot() {
  return (
    <svg width="58" height="52" viewBox="0 0 58 52" role="img" aria-label="Crockpot Social" {...stylex.props(styles.block)}>
      <path d="M2 24h8v8H6q-4 0-4-4zM56 24h-8v8h4q4 0 4-4z" fill="var(--color-text-primary)" />
      <path d="M8 22h42l-3 22q-1 6-7 6H18q-6 0-7-6z" fill="var(--fill)" /><path d="M9 28h40" stroke="var(--on-fill)" strokeWidth="2.500" opacity=".5" />
      <path d="M6 20q1-11 23-11t23 11z" fill="var(--color-text-primary)" /><circle cx="29" cy="6" r="4" fill="var(--color-text-primary)" /><circle cx="29" cy="40" r="4" fill="var(--on-fill)" />
    </svg>
  );
}

/** Every dish from straight above, on its own plate or in its own pan. */
function DishArt({kind, size}: {kind: Kind; size: number}) {
  const spin = (n: number, r: number) => Array.from({length: n}, (_, i) => ({x: 40 + r * Math.cos((i / n) * Math.PI * 2 - 1.57), y: 40 + r * Math.sin((i / n) * Math.PI * 2 - 1.57), a: (i / n) * 360}));
  const plate = kind !== 'stew' && kind !== 'bake' && kind !== 'pie' && kind !== 'bread' && kind !== 'salad' && kind !== 'dip';
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" {...stylex.props(styles.block)}>
      {kind === 'bake' ? null : <ellipse cx="40" cy="43" rx="37" ry="36" fill="#000" opacity=".13" />}
      {plate ? <><circle cx="40" cy="40" r="37" fill="#FBF8F1" /><circle cx="40" cy="40" r="36.500" fill="none" stroke="#CFC7B6" /><circle cx="40" cy="40" r="28" fill="#F0EBDF" /></> : null}
      {kind === 'eggs' ? spin(7, 20).concat([{x: 40, y: 40, a: 20}]).map((p, i) => (
        <g key={i} transform={\`translate(\${p.x} \${p.y}) rotate(\${p.a})\`}><ellipse rx="7" ry="9.500" fill="#fff" stroke="#DDD5C3" /><circle r="4.800" fill="#F5B72E" /><path d="M-2 0h4M0-2v4" stroke="#C8451F" strokeWidth="1.400" /></g>
      )) : null}
      {kind === 'toast' ? [[-13, -12, -14], [13, -13, 10], [-14, 12, 8], [13, 13, -12]].map(([x, y, a], i) => (
        <g key={i} transform={\`translate(\${40 + x} \${40 + y}) rotate(\${a})\`}><rect x="-12" y="-9" width="24" height="18" rx="8" fill="#D59A4A" /><rect x="-9.500" y="-6.500" width="19" height="13" rx="6" fill="#F3D9A4" /><g fill="#D5382B"><circle cx="-5" cy="-1" r="3" /><circle cx="2" cy="2" r="3" /><circle cx="6" cy="-2" r="2.600" /></g><path d="M-1-4q3-2 4 1" stroke="#3F8A3F" strokeWidth="2.200" fill="none" /></g>
      )) : null}
      {kind === 'dip' ? <><circle cx="40" cy="40" r="37" fill="#D7A24D" /><circle cx="40" cy="40" r="37" fill="none" stroke="#A9752A" strokeWidth="4" strokeDasharray="9 7" /><circle cx="40" cy="40" r="25" fill="#7E9A54" /><circle cx="40" cy="40" r="22" fill="#A9BF7A" /><path d="M25 40q8-12 15 0t15-2M30 51q9-6 19 0" stroke="#EDF0D6" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M36 30l5 3M48 46l-4 3M31 45l3-3" stroke="#3E6A2D" strokeWidth="2.500" strokeLinecap="round" /></> : null}
      {kind === 'meat' ? <>{[-16, -5.500, 5, 15.500].map(y => <g key={y} transform={\`translate(40 \${40 + y}) rotate(-7)\`}><rect x="-21" y="-5" width="42" height="9.500" rx="4.500" fill="#3A1A10" /><rect x="-19" y="-3" width="38" height="5.500" rx="2.700" fill="#B65342" /><path d="M-14-.5h9M2 .5h10" stroke="#E8AF98" strokeWidth="1.500" /></g>)}</> : null}
      {kind === 'stew' ? <><rect y="34" width="80" height="12" rx="6" fill="#5B6570" /><circle cx="40" cy="40" r="34" fill="#36414C" /><circle cx="40" cy="40" r="28" fill="#9C4A1D" /><circle cx="40" cy="40" r="28" fill="none" stroke="#6E300F" strokeWidth="2" /><g fill="#2F1C16"><ellipse cx="29" cy="33" rx="4.500" ry="3" /><ellipse cx="50" cy="35" rx="4.500" ry="3" transform="rotate(40 50 35)" /><ellipse cx="34" cy="52" rx="4.500" ry="3" /><ellipse cx="52" cy="50" rx="4.500" ry="3" /></g><g fill="#58983F"><circle cx="40" cy="27" r="3.500" /><circle cx="25" cy="44" r="3.500" /><circle cx="44" cy="55" r="3.500" /></g><path d="M36 41q5-7 10 0-4 5-10 0z" fill="#FFF7E4" /></> : null}
      {kind === 'bake' ? <><rect x="3" y="12" width="74" height="56" rx="12" fill="#DCE4E8" /><rect x="3.500" y="12.500" width="73" height="55" rx="11.500" fill="none" stroke="#A9B7BF" /><rect x="9" y="18" width="62" height="44" rx="7" fill="#E7A33B" /><path d="M30 18v44M50 18v44M9 40h62" stroke="#B8701B" strokeWidth="2" /><g fill="#FFE1A0"><circle cx="20" cy="29" r="5" /><circle cx="41" cy="27" r="4" /><circle cx="60" cy="31" r="5" /><circle cx="22" cy="51" r="4" /><circle cx="39" cy="52" r="5" /><circle cx="61" cy="51" r="4" /></g><path d="M27 32l4-2M54 26l4 2M44 47l4 2" stroke="#4B8437" strokeWidth="2.500" strokeLinecap="round" /></> : null}
      {kind === 'chicken' ? [[-10, -12, 30], [13, -8, 95], [-13, 10, -30], [9, 14, 150]].map(([x, y, a], i) => (
        <g key={i} transform={\`translate(\${40 + x} \${40 + y}) rotate(\${a})\`}><path d="M7-1.800h9v3.600H7z" fill="#F7EBD3" /><circle cx="17" cy="-2" r="2.400" fill="#F7EBD3" /><circle cx="17" cy="2" r="2.400" fill="#F7EBD3" /><path d="M-13 0q0-10 11-9 9 1 11 9-2 8-11 9-11 1-11-9z" fill="#C5711D" /><path d="M-8-3l3 2M-2-5l2 3M-6 4l3-1M1 3l3 1" stroke="#EBAA54" strokeWidth="2" strokeLinecap="round" /></g>
      )) : null}
      {kind === 'salad' ? <><circle cx="40" cy="40" r="37" fill="#3F7C9B" /><circle cx="40" cy="40" r="31" fill="#F6E9BE" />{spin(6, 18).concat([{x: 40, y: 40, a: 10}]).map((p, i) => <rect key={i} x={p.x - 7} y={p.y - 6} width="14" height="12" rx="4" fill={i % 2 ? '#F0D27E' : '#FFF6D8'} stroke="#D7B65B" transform={\`rotate(\${p.a} \${p.x} \${p.y})\`} />)}<g fill="#5B9A45"><circle cx="31" cy="30" r="2.400" /><circle cx="49" cy="43" r="2.400" /><circle cx="37" cy="52" r="2.400" /></g><g fill="#C6362B"><circle cx="50" cy="30" r="2.400" /><circle cx="28" cy="46" r="2.400" /></g></> : null}
      {kind === 'bread' ? <><circle cx="40" cy="40" r="36" fill="#33383E" /><circle cx="40" cy="40" r="30" fill="#E9AC3E" /><path d="M40 10v60M10 40h60M19 19l42 42M61 19 19 61" stroke="#B97A1D" strokeWidth="2" /><rect x="33" y="32" width="14" height="13" rx="3" fill="#FFF0B0" /></> : null}
      {kind === 'corn' ? [-16, 0, 16].map((y, i) => (
        <g key={y} transform={\`translate(40 \${40 + y}) rotate(\${i % 2 ? 5 : -5})\`}><path d="M-28-4q-5 4 0 8l8-1v-6z" fill="#7DA54B" /><rect x="-22" y="-6.500" width="46" height="13" rx="6.500" fill="#F6C52F" /><path d="M-15-6v12M-8-6v12M-1-6v12M6-6v12M13-6v12M-21 0h44" stroke="#D59B12" strokeWidth="1.200" /><path d="M-12-3l5 3 6-3 6 4 7-3" stroke="#FFF9E8" strokeWidth="3" fill="none" /><g fill="#C43D1E"><circle cx="-5" cy="3" r="1.300" /><circle cx="8" cy="-3" r="1.300" /><circle cx="14" cy="3" r="1.300" /></g></g>
      )) : null}
      {kind === 'pie' ? <><circle cx="40" cy="40" r="37" fill="#C4CCD2" /><circle cx="40" cy="40" r="33" fill="#D08A34" /><circle cx="40" cy="40" r="26" fill="#EF8233" /><g stroke="#EDB860" strokeWidth="5"><path d="M20 24v32M33 15v50M47 15v50M60 24v32M24 20h32M15 33h50M15 47h50M24 60h32" /></g><circle cx="40" cy="40" r="30" fill="none" stroke="#EDB860" strokeWidth="6" strokeDasharray="7 3" /></> : null}
      {kind === 'cookies' ? spin(6, 19).concat([{x: 40, y: 40, a: 0}]).map((p, i) => <g key={i} transform={\`translate(\${p.x} \${p.y}) rotate(\${p.a})\`}><circle r="9.500" fill="#CB8B45" /><circle r="9" fill="none" stroke="#A76A2A" /><g fill="#4A2413"><circle cx="-3" cy="-3" r="1.800" /><circle cx="3.500" cy="-1" r="1.800" /><circle cx="-1" cy="4" r="1.800" /></g></g>) : null}
      {kind === 'cake' ? <><circle cx="40" cy="40" r="27" fill="#FBE58A" /><circle cx="40" cy="40" r="27" fill="none" stroke="#fff" strokeWidth="6" strokeDasharray="6 4.600" strokeLinecap="round" />{spin(6, 14).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4" fill="#E0463C" />)}<circle cx="40" cy="40" r="5" fill="#fff" /><path d="M40 40 40 12M40 40 64 26" stroke="#D9B84A" strokeWidth="1.500" /></> : null}
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  secondary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '18px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  pad: {paddingBottom: '20px'},
  cloth: {
    paddingInline: '16px',
    paddingTop: '30px',
    paddingBottom: '30px',
    backgroundColor: 'var(--check-ground)',
    backgroundImage: 'linear-gradient(color-mix(in srgb, var(--check) 55%, transparent) 50%, transparent 50%), linear-gradient(90deg, color-mix(in srgb, var(--check) 55%, transparent) 50%, transparent 50%)',
    backgroundSize: '26px 26px',
  },
  label: {display: 'flex', alignItems: 'center', gap: '14px', paddingInline: '16px', paddingBlock: '16px', borderRadius: '18px', backgroundColor: 'var(--label)', boxShadow: '0 6px 18px rgba(80, 10, 6, 0.22)'},
  title: {margin: 0, fontSize: '25px', lineHeight: '31px', fontWeight: 700, letterSpacing: '-0.02em'},
  filters: {display: 'flex', alignItems: 'center', gap: '8px', paddingInline: '16px', paddingTop: '14px'},
  chip: {display: 'flex', alignItems: 'center', gap: '7px', height: '44px', paddingInline: '14px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', fontWeight: 550, cursor: 'pointer', ...focus},
  chipOn: {backgroundColor: 'var(--basil)', color: 'var(--on-basil)', fontWeight: 650},
  course: {paddingTop: '20px'},
  courseHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: '16px', paddingBottom: '8px'},
  h2: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  need: {color: 'var(--tomato)', fontWeight: 650},
  places: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', margin: 0, padding: 0, paddingInline: '8px', listStyleType: 'none'},
  place: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', width: '100%', padding: 0, paddingBlock: '4px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.96)'}, transitionProperty: 'opacity', transitionDuration: '180ms', ...focus},
  dim: {opacity: 0.22},
  plate: {position: 'relative', display: 'block'},
  placeName: {paddingInline: '2px', fontSize: '13px', lineHeight: '16px', textAlign: 'center', fontWeight: 550},
  openPlace: {color: 'var(--tomato)'},
  openPlate: {display: 'grid', placeItems: 'center', width: '62px', height: '62px', margin: '2px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--empty)'},
  openName: {fontWeight: 650},
  mine: {position: 'absolute', bottom: '-4px', left: '50%', transform: 'translateX(-50%)', paddingInline: '8px', borderRadius: '10px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '12px', lineHeight: '19px', fontWeight: 700, boxShadow: '0 0 0 2px var(--color-background-surface)'},
  bar: {flexShrink: 0, paddingInline: '16px', paddingTop: '10px', paddingBottom: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  wide: {width: '100%'},
  half: {flex: 1},
  bigDish: {display: 'flex', justifyContent: 'center'},
  center: {display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'center'},
  actions: {display: 'flex', gap: '10px', paddingTop: '10px'},
  nameRow: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '76px'},
  formPlate: {width: '68px', height: '68px', flexShrink: 0},
  input: {flex: 1, minWidth: 0, height: '54px', boxSizing: 'border-box', paddingInline: '16px', borderWidth: '1.5px', borderStyle: 'solid', borderColor: {default: 'var(--empty)', ':focus': 'var(--tomato)'}, borderRadius: '16px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '18px', outline: 'none'},
  twin: {margin: 0, paddingInline: '14px', paddingBlock: '10px', borderRadius: '14px', backgroundColor: 'var(--tint)', fontSize: '15px', lineHeight: '21px'},
  ideas: {display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px'},
  serves: {display: 'flex', alignItems: 'center', gap: '4px', paddingTop: '4px', fontSize: '16px'},
  servesCount: {minWidth: '32px', textAlign: 'center', fontSize: '18px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  step: {backgroundColor: 'var(--color-background-muted)', fontSize: '20px', marginInlineStart: {default: 0, ':first-of-type': 'auto'}},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '88px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};