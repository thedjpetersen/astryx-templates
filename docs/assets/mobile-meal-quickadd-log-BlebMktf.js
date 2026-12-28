var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Forkful, Meal Quick-Add Log: one tap puts a food on today's plate.
 *
 * Frame: a yellow table with what is left for the day, the plate, and the three
 * macros | meal picker | four big food tiles | everything eaten so far | dock
 * with a search over the whole kitchen.
 *
 * The log is the only state. Every calorie is four a gram for protein and carbs
 * and nine for fat, so the plate, the bars, the meal totals, and the words at the
 * top can never disagree.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus a butter-yellow table and one color per macro. Each
 * macro is also named and counted. Food art keeps its own colors in both schemes.
 *
 * Fixture policy: sixteen fixed foods and a fixed morning. No clock is read.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MinusIcon, PlusIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type Meal = 'breakfast' | 'lunch' | 'snack' | 'dinner';
type Art =
  | 'yogurt' | 'oats' | 'eggs' | 'toast'
  | 'chicken' | 'wrap' | 'soup' | 'tofu'
  | 'almonds' | 'apple' | 'shake' | 'chocolate'
  | 'salmon' | 'beans' | 'skillet' | 'roots';

interface Food {
  id: Art;
  name: string;
  meal: Meal;
  protein: number;
  carbs: number;
  fat: number;
}

const FOODS: Food[] = [
  {id: 'yogurt', name: 'Greek yogurt', meal: 'breakfast', protein: 17, carbs: 9, fat: 4},
  {id: 'oats', name: 'Berry oats', meal: 'breakfast', protein: 8, carbs: 42, fat: 5},
  {id: 'eggs', name: 'Fried eggs', meal: 'breakfast', protein: 13, carbs: 1, fat: 11},
  {id: 'toast', name: 'Avocado toast', meal: 'breakfast', protein: 6, carbs: 24, fat: 12},
  {id: 'chicken', name: 'Chicken bowl', meal: 'lunch', protein: 38, carbs: 30, fat: 9},
  {id: 'wrap', name: 'Turkey wrap', meal: 'lunch', protein: 24, carbs: 33, fat: 10},
  {id: 'soup', name: 'Lentil soup', meal: 'lunch', protein: 12, carbs: 27, fat: 3},
  {id: 'tofu', name: 'Miso tofu', meal: 'lunch', protein: 18, carbs: 45, fat: 9},
  {id: 'almonds', name: 'Almonds', meal: 'snack', protein: 6, carbs: 5, fat: 14},
  {id: 'apple', name: 'Apple', meal: 'snack', protein: 1, carbs: 24, fat: 0},
  {id: 'shake', name: 'Protein shake', meal: 'snack', protein: 30, carbs: 6, fat: 3},
  {id: 'chocolate', name: 'Dark chocolate', meal: 'snack', protein: 1, carbs: 7, fat: 4},
  {id: 'salmon', name: 'Salmon and rice', meal: 'dinner', protein: 34, carbs: 41, fat: 13},
  {id: 'beans', name: 'Black bean bowl', meal: 'dinner', protein: 15, carbs: 58, fat: 12},
  {id: 'skillet', name: 'Fajita skillet', meal: 'dinner', protein: 36, carbs: 22, fat: 14},
  {id: 'roots', name: 'Roast vegetables', meal: 'dinner', protein: 7, carbs: 28, fat: 6},
];

const MEALS: {id: Meal; name: string}[] = [
  {id: 'breakfast', name: 'Breakfast'},
  {id: 'lunch', name: 'Lunch'},
  {id: 'snack', name: 'Snack'},
  {id: 'dinner', name: 'Dinner'},
];

const MACROS = [
  {id: 'protein', name: 'Protein', goal: 140},
  {id: 'carbs', name: 'Carbs', goal: 230},
  {id: 'fat', name: 'Fat', goal: 70},
] as const;

const GOAL = 140 * 4 + 230 * 4 + 70 * 9;

interface Eaten {
  key: number;
  food: Food;
  meal: Meal;
  servings: number;
}

const foodOf = (id: Art) => FOODS.find(food => food.id === id)!;

const MORNING: Eaten[] = [
  {key: 1, food: foodOf('yogurt'), meal: 'breakfast', servings: 1},
  {key: 2, food: foodOf('oats'), meal: 'breakfast', servings: 1},
  {key: 3, food: foodOf('chicken'), meal: 'lunch', servings: 1},
  {key: 4, food: foodOf('soup'), meal: 'lunch', servings: 1},
  {key: 5, food: foodOf('apple'), meal: 'snack', servings: 1},
];

const caloriesIn = (food: Food) => food.protein * 4 + food.carbs * 4 + food.fat * 9;
const calories = (list: Eaten[]) =>
  Math.round(list.reduce((sum, each) => sum + caloriesIn(each.food) * each.servings, 0));
const plain = (value: number) => value.toLocaleString('en-US');

// ============= UNDO =============

interface Note {
  text: string;
  undo?: () => void;
}

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const u = stylex.create({
  region: {
    position: 'absolute',
    insetInline: '12px',
    bottom: 'calc(100% + 10px)',
    pointerEvents: 'none',
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    pointerEvents: 'auto',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  text: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  action: {
    minWidth: '44px',
    height: '44px',
    paddingInline: '12px',
    borderWidth: 0,
    borderRadius: '14px',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
    outlineOffset: '-4px',
  },
});

/** The one place a change is announced, and the way back from it. */
function UndoNote({note, onClose}: {note: Note | null; onClose: () => void}) {
  return (
    <div role="status" {...stylex.props(u.region)}>
      {note && (
        <div key={note.text} {...stylex.props(u.note)}>
          <span {...stylex.props(u.text)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(u.action)}>
              Undo
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={onClose} {...stylex.props(u.action)}>
            <Icon icon={XIcon} size="sm" color="inherit" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============= FOOD ART =============

function Bowl({rim, fill, children}: {rim: string; fill: string; children: ReactNode}) {
  return (
    <>
      <circle cx="32" cy="32" r="28" fill={rim} />
      <circle cx="32" cy="32" r="23.5" fill="#000" opacity="0.14" />
      <circle cx="32" cy="33" r="22.5" fill={fill} />
      {children}
    </>
  );
}

const ART: Record<Art, ReactNode> = {
  yogurt: (
    <Bowl rim="#6FA3C8" fill="#FFFDF6">
      <path d="M18 34C22 22 40 20 44 30C46 40 32 44 27 38C24 33 32 29 36 32" fill="none" stroke="#EADFCB" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="41" cy="41" r="4.5" fill="#4A5AA8" />
      <circle cx="34" cy="46" r="4" fill="#5E70C4" />
      <path d="M20 42q5 -3 7 2q-5 3 -7 -2Z" fill="#5E9B4A" />
    </Bowl>
  ),
  oats: (
    <Bowl rim="#E58F6B" fill="#EBD3A3">
      <path d="M20 26l3 2M30 21l3 1M42 26l2 3M24 47l3 -1M40 48l3 -2M16 36l2 2" stroke="#C9A768" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M25 34C20 27 30 24 31 30C34 25 41 30 35 36L31 41Z" fill="#D23B4B" />
      <circle cx="42" cy="37" r="4.5" fill="#4A5AA8" />
      <circle cx="39" cy="45" r="3.8" fill="#6B3C78" />
      <circle cx="21" cy="40" r="3.8" fill="#4A5AA8" />
    </Bowl>
  ),
  eggs: (
    <>
      <path d="M10 26C9 12 26 6 36 13C46 11 58 20 53 32C60 42 48 56 36 52C26 60 8 52 12 40C6 36 8 30 10 26Z" fill="#FFFDF6" />
      <path d="M12 40C10 48 20 56 30 54.500C24 54 14 50 12 40Z" fill="#E8DFC8" />
      <circle cx="25" cy="27" r="9" fill="#F6A81C" />
      <circle cx="40" cy="39" r="9" fill="#F6A81C" />
      <path d="M20 24a6 6 0 0 1 5 -3M35 36a6 6 0 0 1 5 -3" stroke="#FFE09A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  ),
  toast: (
    <>
      <path d="M12 20C6 10 20 6 32 7S58 10 52 20V50Q52 56 46 56H18Q12 56 12 50Z" fill="#B5733A" />
      <path d="M16 21C11 13 22 10.5 32 11S53 13 48 21V48Q48 52 44 52H20Q16 52 16 48Z" fill="#9CBF5B" />
      <path d="M20 25C28 20 38 28 44 22M20 35C28 30 38 38 44 32M20 45C28 40 38 48 44 42" fill="none" stroke="#C5DE8B" strokeWidth="4" strokeLinecap="round" />
      <path d="M25 30l2 1M38 26l2 1M31 40l2 1M40 44l1 -2" stroke="#D2452F" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  chicken: (
    <Bowl rim="#4F7B8C" fill="#FAF6EA">
      <path d="M11 33A22 22 0 0 1 32 11V33Z" fill="#86B04E" />
      <path d="M32 55.500A22.5 22.5 0 0 1 9.5 33H32Z" fill="#F1C04B" />
      <g fill="#C98343">
        <rect x="30" y="17" width="7" height="25" rx="3.5" transform="rotate(14 33 30)" />
        <rect x="39" y="18" width="7" height="25" rx="3.5" transform="rotate(14 42 30)" />
      </g>
      <path d="M31 24l6 1.500M30 32l6 1.500M41 25l6 1.500M39 33l6 1.5" stroke="#8C5424" strokeWidth="2" />
      <path d="M16 26l6 -6M20 30l8 -9" stroke="#5F8A31" strokeWidth="2.5" strokeLinecap="round" />
    </Bowl>
  ),
  wrap: (
    <g transform="rotate(38 32 32)">
      <rect x="18" y="4" width="28" height="56" rx="13" fill="#E9C68C" />
      <path d="M18 34H46V47A13 13 0 0 1 18 47Z" fill="#6FA3C8" />
      <path d="M18 34l5 5l4.5 -5l4.5 5l4.5 -5l4.5 5l5 -5" fill="#6FA3C8" />
      <ellipse cx="32" cy="13" rx="11" ry="7" fill="#7FAF48" />
      <circle cx="28" cy="12" r="3.5" fill="#D2452F" />
      <circle cx="36" cy="14" r="3.5" fill="#F3D9B8" />
      <path d="M24 24l3 2M37 26l3 -1" stroke="#C99C58" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  soup: (
    <Bowl rim="#B8452E" fill="#E08A36">
      <path d="M18 32C24 26 30 38 36 32S46 30 48 34" fill="none" stroke="#FBE3B8" strokeWidth="3" strokeLinecap="round" />
      <path d="M26 44q5 -4 8 1q-5 4 -8 -1ZM38 22q5 -2 6 3q-5 2 -6 -3Z" fill="#5E8C3A" />
      <circle cx="24" cy="23" r="2.5" fill="#A8541C" />
      <circle cx="42" cy="42" r="2.5" fill="#A8541C" />
      <circle cx="20" cy="40" r="2.5" fill="#A8541C" />
    </Bowl>
  ),
  tofu: (
    <Bowl rim="#3E5F54" fill="#FAF6EA">
      <path d="M32 55.500A22.5 22.5 0 0 1 12 23L32 33Z" fill="#6E9A3F" />
      <g fill="#F4DDA8" stroke="#C68A3C" strokeWidth="2">
        <rect x="25" y="17" width="11" height="11" rx="2.5" />
        <rect x="38" y="23" width="11" height="11" rx="2.5" />
        <rect x="32" y="35" width="11" height="11" rx="2.5" />
      </g>
      <path d="M16 36q6 -4 8 2M20 44q5 -4 7 1" stroke="#B6D47C" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </Bowl>
  ),
  almonds: (
    <g fill="#B8743A" stroke="#8C5424" strokeWidth="1.5">
      {[[20, 22, -30], [40, 18, 24], [30, 36, 80], [47, 38, -14], [16, 42, 20], [36, 52, -60]].map(([x, y, turn]) => (
        <g key={\`\${x}-\${y}\`} transform={\`translate(\${x} \${y}) rotate(\${turn})\`}>
          <path d="M0 -11C7 -5 8 5 0 10C-8 5 -7 -5 0 -11Z" />
          <path d="M0 -6V6M-3.5 -2V4M3.5 -2V4" fill="none" stroke="#DDA468" strokeLinecap="round" />
        </g>
      ))}
    </g>
  ),
  apple: (
    <>
      <path d="M32 18C24 10 8 14 9 32C10 48 22 58 32 53C42 58 54 48 55 32C56 14 40 10 32 18Z" fill="#CF3A2E" />
      <path d="M17 26C17 21 20 19 23 19" stroke="#F19A86" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M32 19C31 13 32 9 35 6" stroke="#6D4A2C" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M35 12C40 4 49 6 50 8C47 14 40 16 35 12Z" fill="#6E9A3F" />
    </>
  ),
  shake: (
    <>
      <path d="M17 18H47L43.5 55Q43 59 39 59H25Q21 59 20.5 55Z" fill="#F0D9C4" />
      <path d="M18 29H46L43.5 55Q43 59 39 59H25Q21 59 20.5 55Z" fill="#A9764F" />
      <rect x="14" y="12" width="36" height="8" rx="4" fill="#5B3A63" />
      <path d="M35 12L39 2" stroke="#D2452F" strokeWidth="4" strokeLinecap="round" />
      <path d="M25 35L26.5 51" stroke="#D3A47E" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  chocolate: (
    <g transform="rotate(-14 32 32)">
      <rect x="11" y="9" width="42" height="46" rx="5" fill="#4A2A1D" />
      {[14, 34].map(x => [12, 27, 42].map(y => (
        <g key={\`\${x}-\${y}\`}>
          <rect x={x} y={y} width="16" height="11" rx="2.5" fill="#6B3F2B" />
          <path d={\`M\${x + 3} \${y + 3}h10\`} stroke="#8F5C43" strokeWidth="2" strokeLinecap="round" />
        </g>
      )))}
    </g>
  ),
  salmon: (
    <>
      <ellipse cx="32" cy="34" rx="29" ry="25" fill="#5E8BB0" />
      <ellipse cx="32" cy="34" rx="24" ry="20" fill="#7CA7C9" />
      <path d="M14 34C14 24 26 20 32 26C33 36 28 46 20 44C16 42 14 38 14 34Z" fill="#FFFDF6" />
      <path d="M26 40C30 24 44 18 50 26C54 36 42 48 30 47C26 46 25 43 26 40Z" fill="#F07C54" />
      <path d="M33 42C36 34 40 29 45 26M39 43C42 37 45 33 49 31" stroke="#FFC4A8" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M22 24l8 -5" stroke="#5E8C3A" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  beans: (
    <Bowl rim="#8A4F86" fill="#E8D7AE">
      <path d="M32 33L51 21A22.5 22.5 0 0 1 48 49Z" fill="#E8892F" />
      <path d="M32 33L48 49A22.5 22.5 0 0 1 14 46Z" fill="#7FAF48" />
      {[[20, 24], [28, 19], [17, 33], [26, 29], [36, 22]].map(([x, y]) => (
        <ellipse key={\`\${x}-\${y}\`} cx={x} cy={y} rx="4.5" ry="3" fill="#33242C" transform={\`rotate(30 \${x} \${y})\`} />
      ))}
      <path d="M40 30l5 -2M41 36l6 1M24 47l5 -5M33 50l3 -6" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
    </Bowl>
  ),
  skillet: (
    <>
      <path d="M46 46L60 60" stroke="#2C2E31" strokeWidth="8" strokeLinecap="round" />
      <circle cx="29" cy="29" r="26" fill="#2C2E31" />
      <circle cx="29" cy="29" r="21" fill="#43464A" />
      <path d="M15 24C21 18 25 26 31 20M18 38C24 32 30 40 38 34" stroke="#D2452F" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M28 14C34 16 38 14 43 21M14 31C18 30 22 33 24 30" stroke="#7FAF48" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M31 28L41 26M24 44L33 43" stroke="#E0A35E" strokeWidth="7" strokeLinecap="round" />
      <path d="M36 37C40 38 42 36 44 33" stroke="#F1C04B" strokeWidth="4.5" strokeLinecap="round" fill="none" />
    </>
  ),
  roots: (
    <>
      <ellipse cx="32" cy="34" rx="29" ry="25" fill="#C9BBD8" />
      <ellipse cx="32" cy="34" rx="24" ry="20" fill="#E2D8EC" />
      <path d="M18 30L34 24L31 33Z" fill="#E8792B" />
      <path d="M22 44L40 36L36 46Z" fill="#E8792B" />
      <circle cx="42" cy="27" r="6.5" fill="#8E2F55" />
      <path d="M38.5 27a3.5 3.5 0 0 1 7 0" stroke="#C4688C" strokeWidth="2" fill="none" />
      <path d="M16 37C12 34 15 30 18 32C18 28 24 29 23 33C27 34 25 39 21 38Z" fill="#6E9A3F" />
      <path d="M46 38C42 36 45 32 48 34C50 32 53 36 50 38Z" fill="#6E9A3F" />
    </>
  ),
};

function FoodArt({id, size}: {id: Art; size: number}) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" {...stylex.props(s.art)}>
      {ART[id]}
    </svg>
  );
}

/** One in the middle, a ring up to six, then a middle and a ring, then a spiral. */
function seat(i: number, count: number): {angle: number; far: number; size: number} {
  if (count === 1) return {angle: 0, far: 0, size: 84};
  if (count <= 6) {
    return {angle: (i / count) * Math.PI * 2 - 1.2, far: 40 + count * 1.6, size: 62 - count * 2.4};
  }
  if (count <= 8) {
    const around = (i / (count - 1)) * Math.PI * 2;
    return i === 0 ? {angle: 0, far: 0, size: 44} : {angle: around, far: 55, size: 44};
  }
  return {angle: i * 2.39996, far: 66 * Math.sqrt((i + 0.35) / count), size: count < 14 ? 40 : 32};
}

/** The day so far, set out on one plate. */
function Plate({log}: {log: Eaten[]}) {
  const count = log.length;
  return (
    <div role="img" aria-label={\`\${count} foods on today's plate\`} {...stylex.props(s.plate)}>
      {log.map((each, i) => {
        const {angle, far, size} = seat(i, count);
        const scale = 0.8 + Math.min(1.5, each.servings) * 0.2;
        return (
          <span
            key={each.key}
            {...stylex.props(s.served)}
            style={{
              left: \`calc(50% + \${(Math.cos(angle) * far).toFixed(1)}px)\`,
              top: \`calc(50% + \${(Math.sin(angle) * far).toFixed(1)}px)\`,
              transform: \`translate(-50%, -50%) scale(\${scale})\`,
            }}>
            <span {...stylex.props(s.drop)}>
              <FoodArt id={each.food.id} size={size} />
            </span>
          </span>
        );
      })}
      {count === 0 && <span {...stylex.props(s.bare)}>Nothing yet</span>}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFDF8, #16131A)',
  '--color-background-body': 'light-dark(#F3EEE2, #0C0A0F)',
  '--color-background-surface': 'light-dark(#FFFFFF, #211C27)',
  '--color-text-primary': 'light-dark(#2B1830, #F5EFF6)',
  '--color-text-secondary': 'light-dark(#6A5A6E, #B4A8B9)',
  '--color-accent': 'light-dark(#5A2A63, #DDB3E6)',
  '--color-text-accent': 'light-dark(#5A2A63, #DDB3E6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2E1235)',
  '--color-border': 'light-dark(#ECE4D8, #322B39)',
  '--color-neutral': 'light-dark(#F1EADD, #2C2533)',
  '--track': 'light-dark(#F1EADD, #0D0A10)',
  '--lift': 'light-dark(#FFFFFF, #3A3143)',
  '--table': 'light-dark(#FFDF80, #3B2E10)',
  '--table-note': 'light-dark(#5E4A14, #D9C48A)',
  '--table-rest': 'light-dark(#EFC65A, #5A4719)',
  '--plate': 'light-dark(#FFFFFF, #EFEAE2)',
  '--plate-rim': 'light-dark(#EDE6D6, #D3CCBF)',
  '--tile': 'light-dark(#F8F2E6, #211C27)',
  '--protein': 'light-dark(#B93A20, #FF8D70)',
  '--carbs': 'light-dark(#7A5200, #FFD267)',
  '--fat': 'light-dark(#3F6B22, #A5CF7E)',
} as CSSProperties;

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
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '12px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  dock: {
    position: 'relative',
    zIndex: 2,
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  section: {marginBlockStart: '28px'},
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  segs: {
    height: '50px',
    padding: '4px',
    borderRadius: '16px',
    backgroundColor: 'var(--track)',
    '--color-background-surface': 'var(--lift)',
  },
  seg: {height: '42px', minWidth: '44px', paddingInline: '4px', borderRadius: '12px', fontSize: '15px'},
  tap: {
    padding: 0,
    borderWidth: 0,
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
  },
  sheet: {maxWidth: '430px'},
  sheetBody: {
    color: 'var(--color-text-primary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const land = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-26px) scale(1.25)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  art: {display: 'block', flexShrink: 0},
  table: {
    marginInline: '-20px',
    paddingInline: '20px',
    paddingBlockEnd: '22px',
    borderEndStartRadius: '32px',
    borderEndEndRadius: '32px',
    backgroundColor: 'var(--table)',
  },
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  onTable: {color: 'var(--table-note)'},
  spread: {
    display: 'grid',
    gridTemplateColumns: '190px 1fr',
    alignItems: 'center',
    gap: '22px',
    marginBlockStart: '16px',
  },
  plate: {
    position: 'relative',
    width: '190px',
    height: '190px',
    borderRadius: '95px',
    backgroundColor: 'var(--plate)',
    boxShadow:
      'inset 0 0 0 13px var(--plate), inset 0 0 0 15px var(--plate-rim), 0 10px 22px -8px rgba(60,38,0,0.45)',
  },
  served: {
    position: 'absolute',
    transitionProperty: 'left, top, transform',
    transitionDuration: {default: '280ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
    filter: 'drop-shadow(0 2px 2px rgba(50,30,0,0.28))',
  },
  drop: {
    display: 'block',
    animationName: {default: land, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '280ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  bare: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '15px', color: '#6A5A6E'},
  macros: {display: 'grid', gap: '14px', margin: 0},
  macro: {display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'baseline', rowGap: '5px'},
  bar: {
    gridColumn: '1 / -1',
    height: '8px',
    borderRadius: '4px',
    overflow: 'hidden',
    backgroundColor: 'var(--table-rest)',
  },
  fill: {
    display: 'block',
    height: '100%',
    borderRadius: '4px',
    transitionProperty: 'width',
    transitionDuration: {default: '280ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  meals: {marginBlock: '18px 12px'},
  tiles: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  tile: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '128px',
    paddingInline: '14px',
    paddingBlock: '12px',
    borderRadius: '22px',
    backgroundColor: 'var(--tile)',
    transitionProperty: 'transform',
    transitionDuration: '120ms',
    transform: {default: 'none', ':active': 'scale(0.97)'},
  },
  plus: {
    position: 'absolute',
    top: '12px',
    insetInlineEnd: '12px',
    display: 'grid',
    placeItems: 'center',
    minWidth: '32px',
    height: '32px',
    paddingInline: '4px',
    borderRadius: '16px',
    fontSize: '15px',
    fontWeight: 700,
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-accent)',
  },
  plusOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  between: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'},
  eaten: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '62px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  find: {height: '50px', borderRadius: '16px'},
  portion: {display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center'},
  amount: {
    minWidth: '92px',
    textAlign: 'center',
    fontSize: '40px',
    lineHeight: '48px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  step: {width: '56px', height: '56px', borderRadius: '28px'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
});

const PORTIONS: Record<number, string> = {0.5: '½', 1: '1', 1.5: '1½', 2: '2', 2.5: '2½', 3: '3'};

// ============= PAGE =============

export default function MobileMealQuickaddLog() {
  const [log, setLog] = useState(MORNING);
  const [meal, setMeal] = useState<Meal>('dinner');
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState<number | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  const left = GOAL - calories(log);
  const words = query.trim().toLowerCase();
  const shown = FOODS.filter(food => (words ? food.name.toLowerCase().includes(words) : food.meal === meal));
  const open = log.find(each => each.key === openKey);

  const add = (food: Food) => {
    const key = Math.max(0, ...log.map(each => each.key)) + 1;
    setLog([...log, {key, food, meal, servings: 1}]);
    setNote(null);
  };
  const change = (key: number, part: Partial<Eaten>) =>
    setLog(log.map(each => (each.key === key ? {...each, ...part} : each)));
  const remove = (item: Eaten) => {
    const before = log;
    setLog(log.filter(each => each.key !== item.key));
    setOpenKey(null);
    setNote({text: \`\${item.food.name} is off the plate.\`, undo: () => setLog(before)});
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.table)}>
            <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
              <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
                <path d="M8 3V10C8 13 10 14.5 14 14.500S20 13 20 10V3M14 3V25" fill="none" stroke="var(--color-accent)" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
              <span {...stylex.props(shell.grow, s.brand)}>Forkful</span>
              <span {...stylex.props(shell.note, s.onTable)}>Tuesday</span>
            </div>
            <div aria-live="polite">
              <Heading level={1} xstyle={shell.title}>
                {left >= 0 ? \`\${plain(left)} calories left\` : \`\${plain(-left)} calories over\`}
              </Heading>
              <p {...stylex.props(shell.note, shell.num, s.onTable)}>
                {plain(calories(log))} eaten of {plain(GOAL)}
              </p>
            </div>
            <div {...stylex.props(s.spread)}>
              <Plate log={log} />
              <div {...stylex.props(s.macros)}>
                {MACROS.map(macro => {
                  const grams = log.reduce((sum, each) => sum + each.food[macro.id] * each.servings, 0);
                  return (
                    <div key={macro.id} {...stylex.props(s.macro)}>
                      <span {...stylex.props(shell.strong)}>{macro.name}</span>
                      <span {...stylex.props(shell.note, shell.num, s.onTable)}>
                        {grams > macro.goal
                          ? \`\${Math.round(grams - macro.goal)} g over\`
                          : \`\${Math.round(grams)}/\${macro.goal} g\`}
                      </span>
                      <span aria-hidden="true" {...stylex.props(s.bar)}>
                        <span
                          {...stylex.props(s.fill)}
                          style={{
                            width: \`\${Math.min(100, (grams / macro.goal) * 100)}%\`,
                            backgroundColor: \`var(--\${macro.id})\`,
                          }}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <SegmentedControl
            label="Meal"
            size="lg"
            layout="fill"
            value={meal}
            onChange={value => {
              setMeal(value as Meal);
              setQuery('');
            }}
            xstyle={[shell.segs, s.meals]}>
            {MEALS.map(each => (
              <SegmentedControlItem key={each.id} value={each.id} label={each.name} xstyle={shell.seg} />
            ))}
          </SegmentedControl>

          {shown.length === 0 ? (
            <p {...stylex.props(shell.note)} style={{paddingBlock: 32, textAlign: 'center'}}>
              Nothing in your kitchen matches “{query.trim()}”.
            </p>
          ) : (
            <div {...stylex.props(s.tiles)}>
              {shown.map(food => {
                const count = log.filter(each => each.food.id === food.id && each.meal === meal).length;
                return (
                  <button
                    key={food.id}
                    type="button"
                    aria-label={\`Add \${food.name}, \${caloriesIn(food)} calories\${count > 0 ? \`, \${count} added\` : ''}\`}
                    onClick={() => add(food)}
                    {...stylex.props(shell.tap, s.tile)}>
                    <FoodArt id={food.id} size={64} />
                    <span {...stylex.props(s.plus, shell.num, count > 0 && s.plusOn)}>
                      {count > 0 ? count : <Icon icon={PlusIcon} size="sm" color="inherit" />}
                    </span>
                    <span>
                      <span {...stylex.props(shell.strong, shell.clip)}>{food.name}</span>
                      <span {...stylex.props(shell.note, shell.num)}>{caloriesIn(food)} cal</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {MEALS.map(each => {
            const members = log.filter(item => item.meal === each.id);
            if (members.length === 0) return null;
            return (
              <section key={each.id} {...stylex.props(shell.section)}>
                <div {...stylex.props(s.between)}>
                  <Heading level={2} xstyle={shell.h2}>
                    {each.name}
                  </Heading>
                  <span {...stylex.props(shell.note, shell.num)}>{plain(calories(members))} cal</span>
                </div>
                <ul {...stylex.props(shell.list)}>
                  {members.map(item => (
                    <li key={item.key}>
                      <button
                        type="button"
                        aria-label={\`Change \${item.food.name}\`}
                        onClick={() => setOpenKey(item.key)}
                        {...stylex.props(shell.tap, s.eaten)}>
                        <FoodArt id={item.food.id} size={40} />
                        <span {...stylex.props(shell.grow)}>
                          <span {...stylex.props(shell.strong, shell.clip)}>{item.food.name}</span>
                          <span {...stylex.props(shell.note)}>
                            {PORTIONS[item.servings]} {item.servings > 1 ? 'servings' : 'serving'}
                          </span>
                        </span>
                        <span {...stylex.props(shell.strong, shell.num)}>{calories([item])}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </main>

        <footer {...stylex.props(shell.dock)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          <TextInput
            label="Find a food"
            isLabelHidden
            placeholder="Find a food"
            startIcon={SearchIcon}
            size="lg"
            width="100%"
            value={query}
            hasClear
            onChange={setQuery}
            controlXstyle={s.find}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={open !== undefined}
        onOpenChange={isOpen => {
          if (!isOpen) setOpenKey(null);
        }}
        label="Change the portion"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {open && (
          <div {...stylex.props(shell.sheetBody)}>
            <div {...stylex.props(shell.row)}>
              <FoodArt id={open.food.id} size={64} />
              <span {...stylex.props(shell.grow)}>
                <Heading level={2} xstyle={shell.title}>
                  {open.food.name}
                </Heading>
                <span {...stylex.props(shell.note, shell.num)}>
                  {open.food.protein * open.servings} g protein, {open.food.carbs * open.servings} g carbs,{' '}
                  {open.food.fat * open.servings} g fat
                </span>
              </span>
            </div>
            <div {...stylex.props(s.portion)}>
              <IconButton
                label="Less"
                variant="secondary"
                icon={<Icon icon={MinusIcon} size="md" />}
                xstyle={s.step}
                isDisabled={open.servings <= 0.5}
                onClick={() => change(open.key, {servings: open.servings - 0.5})}
              />
              <span aria-live="polite" {...stylex.props(s.amount, shell.num)}>
                {PORTIONS[open.servings]}
              </span>
              <span style={{justifySelf: 'end'}}>
                <IconButton
                  label="More"
                  variant="secondary"
                  icon={<Icon icon={PlusIcon} size="md" />}
                  xstyle={s.step}
                  isDisabled={open.servings >= 3}
                  onClick={() => change(open.key, {servings: open.servings + 0.5})}
                />
              </span>
            </div>
            <SegmentedControl
              label="Which meal"
              size="lg"
              layout="fill"
              value={open.meal}
              onChange={value => change(open.key, {meal: value as Meal})}
              xstyle={shell.segs}>
              {MEALS.map(each => (
                <SegmentedControlItem key={each.id} value={each.id} label={each.name} xstyle={shell.seg} />
              ))}
            </SegmentedControl>
            <div {...stylex.props(s.pair)}>
              <Button label="Take it off" variant="secondary" width="100%" xstyle={shell.cta} onClick={() => remove(open)} />
              <Button
                label={\`Keep, \${calories([open])} cal\`}
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => setOpenKey(null)}
              />
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};