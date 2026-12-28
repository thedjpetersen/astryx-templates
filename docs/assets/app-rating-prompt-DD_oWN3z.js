var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * In-App Rating Prompt: the moment a journaling app asks how it is doing, right
 * after someone finishes an entry.
 *
 * Frame: the finished journal page fills the screen; the prompt is a Dialog
 * over it, centered on desktop and docked to the bottom edge on a phone.
 *
 * The stars answer to a tap, a slide, or the arrow keys, and the ink bottle
 * reacts to each one. The rating picks the next question: 1 or 2 asks what went
 * wrong, 3 or 4 asks what is missing, 5 helps write a store review from the
 * things you tap. Changing the stars changes the question in place.
 *
 * Responsive contract:
 * - >680px: 440px prompt over a 640px page column.
 * - <=680px: the prompt spans the bottom edge; stars stay 52px wide.
 *
 * Fixture policy: one journal entry from July 9, 2026. No clocks or randomness.
 */

import {useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ArrowUpRightIcon, CheckIcon, StarIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const RATING_WORDS = ['', 'Not for me', 'Could be better', 'It’s okay', 'Really good', 'I love it'];

type Branch = 'wrong' | 'missing' | 'review';
const branchFor = (stars: number): Branch =>
  stars <= 2 ? 'wrong' : stars <= 4 ? 'missing' : 'review';

interface Option {
  id: string;
  label: string;
  /** Shown right away when we can already help. */
  help?: string;
  /** Sentence this choice adds to a review draft. */
  line?: string;
}
const QUESTIONS: Record<Branch, {title: string; options: Option[]; placeholder: string}> = {
  wrong: {
    title: 'What went wrong?',
    placeholder: 'What were you trying to do?',
    options: [
      {
        id: 'lost',
        label: 'I lost an entry',
        help: 'Deleted entries stay in Recently deleted for 30 days, so it may still be there.',
      },
      {id: 'crash', label: 'It crashed'},
      {id: 'slow', label: 'It’s slow'},
      {
        id: 'sync',
        label: 'It didn’t sync',
        help: 'Sync pauses in low power mode. Your writing is safe on this phone until then.',
      },
      {id: 'price', label: 'It costs too much'},
    ],
  },
  missing: {
    title: 'What would make it a five?',
    placeholder: 'Anything else you wish it did?',
    options: [
      {id: 'photos', label: 'Photos in entries'},
      {id: 'hand', label: 'Handwriting'},
      {id: 'search', label: 'Better search'},
      {id: 'themes', label: 'More paper styles'},
      {id: 'share', label: 'Shared journals'},
    ],
  },
  review: {
    title: 'Would you tell other people?',
    placeholder: 'Tap what you like, or write your own',
    options: [
      {id: 'quiet', label: 'It’s quiet', line: 'Nothing beeps at me. It is just a page and my words.'},
      {id: 'habit', label: 'I write daily', line: 'I have written every day since I got it.'},
      {id: 'look', label: 'How it looks', line: 'The pages look like a real notebook.'},
      {id: 'private', label: 'It’s private', line: 'My entries are locked, and I trust that.'},
    ],
  },
};

const ENTRY = [
  'Took the coast road instead of the highway. It added forty minutes and I would do it again. The fog sat right on the water and the hills came up out of it like something still being drawn.',
  'Stopped at the farm stand in Pescadero. The woman there remembered me from last summer, or was kind enough to say so. Bought too many strawberries. Ate most of them before Half Moon Bay.',
  'I keep thinking about what Theo said, that you can tell how a week went by how you drive home from it. This was a coast road week.',
];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 680px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#8E1F6B, #F3A3D6)',
  '--color-text-accent': 'light-dark(#8E1F6B, #F3A3D6)',
  '--color-icon-accent': 'light-dark(#8E1F6B, #F3A3D6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0A2B)',
  '--color-accent-muted': 'light-dark(#F8E3F0, #46213A)',
  '--color-background-body': 'light-dark(#FFFFFF, #171418)',
  '--color-background-surface': 'light-dark(#FFFFFF, #221E24)',
  '--color-background-popover': 'light-dark(#FFFFFF, #221E24)',
  '--color-text-secondary': 'light-dark(#665D65, #B5ABB4)',
  '--color-border': 'light-dark(#E8E2E7, #3A343D)',
  '--color-border-emphasized': 'light-dark(#CFC5CD, #574F5A)',
  '--color-neutral': 'light-dark(#F3EEF2, #322C35)',
  '--fi-star-off': 'light-dark(#E9E1E7, #3D3640)',
  '--fi-star-line': 'light-dark(#A694A2, #857A88)',
  '--color-overlay': 'light-dark(rgba(58, 28, 50, 0.44), rgba(8, 5, 8, 0.66))',
  '--fi-star': 'light-dark(#F0A818, #FFC24A)',
  '--fi-star-edge': 'light-dark(#C98205, #FFC24A)',
  '--fi-ink': 'light-dark(#8E1F6B, #C94E9F)',
  '--fi-ink-deep': 'light-dark(#6B1250, #A23580)',
  '--fi-glass': 'light-dark(#F3D9EA, #5B2D4B)',
  '--fi-hill-1': 'light-dark(#E9CFE0, #4B2D42)',
  '--fi-hill-2': 'light-dark(#CF9CBD, #6E3E5F)',
  '--fi-hill-3': 'light-dark(#8E1F6B, #C2719F)',
  '--fi-sky': 'light-dark(#FBF1F7, #251D26)',
} as CSSProperties;

const pop = stylex.keyframes({
  '0%': {transform: 'scale(0.72)'},
  '55%': {transform: 'scale(1.16)'},
  '100%': {transform: 'scale(1)'},
});
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(8px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- journal ----
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingBlock: 14,
    paddingInline: {default: 24, [PHONE]: 16},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {
    flexGrow: 1,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
  },
  sheet: {
    maxWidth: 640,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 20},
    paddingBlockStart: {default: 28, [PHONE]: 8},
    paddingBlockEnd: 80,
  },
  art: {display: 'block', width: '100%', height: 'auto', borderRadius: 14},
  date: {
    margin: 0,
    marginBlockStart: 28,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  entryTitle: {
    margin: 0,
    marginBlockStart: 2,
    marginBlockEnd: 18,
    fontFamily: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
    fontSize: {default: 38, [PHONE]: 32},
    lineHeight: {default: '46px', [PHONE]: '40px'},
    fontWeight: 600,
    letterSpacing: '-0.01em',
  },
  prose: {
    margin: 0,
    marginBlockEnd: 18,
    fontFamily: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
    fontSize: 19,
    lineHeight: '32px',
    textWrap: 'pretty',
  },

  // ---- prompt ----
  dialog: {
    animationDuration: '200ms',borderRadius: 26, maxWidth: 'calc(100vw - 16px)'},
  prompt: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingInline: {default: 28, [PHONE]: 20},
    paddingBlockStart: 28,
    paddingBlockEnd: 24,
    textAlign: 'center',
  },
  close: {position: 'absolute', insetBlockStart: 12, insetInlineEnd: 12},
  bottle: {display: 'block', width: 112, height: 112, overflow: 'visible'},
  bottleSmall: {width: 72, height: 72},
  title: {
    margin: 0,
    marginBlockStart: 14,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 24,
    lineHeight: '31px',
    fontWeight: 680,
    letterSpacing: '-0.015em',
    textWrap: 'balance',
    outline: 'none',
  },
  sub: {
    margin: 0,
    marginBlockStart: 4,
    maxWidth: 320,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'balance',
  },
  stars: {
    display: 'flex',
    justifyContent: 'center',
    marginBlockStart: 18,
    borderRadius: 14,
    touchAction: 'none',
    userSelect: 'none',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  star: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 56,
  },
  starSmall: {width: 44, height: 44},
  starSvg: {
    display: 'block',
    width: 46,
    height: 46,
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  starSvgSmall: {width: 32, height: 32},
  starNear: {transform: 'scale(1.1)'},
  starPop: {
    animationName: {default: pop, [REDUCED]: 'none'},
    animationDuration: '320ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
  },
  word: {
    minHeight: 24,
    marginBlockStart: 4,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
  },
  wordHint: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  later: {marginBlockStart: 10},

  // ---- follow-up ----
  follow: {
    width: '100%',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '240ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  chips: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBlockStart: 16,
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingInline: 15,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-neutral)',
      ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-accent-muted)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.96)'},
    transitionProperty: 'transform, background-color',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  chipOn: {
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontWeight: 600,
  },
  help: {
    margin: 0,
    marginBlockStart: 14,
    paddingBlock: 12,
    paddingInline: 16,
    borderRadius: 14,
    backgroundColor: 'var(--color-accent-muted)',
    fontSize: 15,
    lineHeight: '22px',
    textAlign: 'start',
    textWrap: 'pretty',
  },
  note: {marginBlockStart: 16, textAlign: 'start'},
  reply: {marginBlockStart: 12, textAlign: 'start'},
  main: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    minHeight: 50,
    marginBlockStart: 18,
    paddingInline: 20,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 650,
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.4},
    filter: {default: 'none', ':hover:not(:disabled)': 'brightness(1.08)'},
    transform: {default: 'none', ':active:not(:disabled)': 'scale(0.985)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M14 5.5c3.6 4.4 6 7.2 6 10.4a6 6 0 0 1-12 0c0-3.2 2.4-6 6-10.4Z"
        fill="var(--color-on-accent)"
      />
      <path
        d="M11 16.4a3 3 0 0 0 2.6 2.7"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Mouth for each rating. 0 is the face before anyone has answered. */
const MOUTHS = [
  'M49 77 Q56 82 63 77',
  'M47 82 Q56 71 65 82',
  'M48 80 Q56 75 64 80',
  'M49 78 L63 78',
  'M46 75 Q56 86 66 75',
  'M44 73 L68 73 Q67 88 56 88 Q45 88 44 73 Z',
];

/** The ink bottle. Its level, brows, and mouth follow the stars. */
function Bottle({mood, isSmall}: {mood: number; isSmall?: boolean}) {
  const level = mood === 0 ? 48 : 64 - mood * 5;
  const isSad = mood > 0 && mood <= 2;
  const isGlad = mood === 5;
  return (
    <svg
      viewBox="0 0 112 112"
      aria-hidden="true"
      {...stylex.props(s.bottle, isSmall && s.bottleSmall)}>
      <defs>
        <clipPath id="fable-bottle">
          <path d="M42 26h28v8c0 4 3 6 8 9 9 5 14 12 14 23v20c0 10-6 16-16 16H36c-10 0-16-6-16-16V66c0-11 5-18 14-23 5-3 8-5 8-9Z" />
        </clipPath>
      </defs>
      <ellipse cx="56" cy="105" rx="34" ry="4" fill="var(--color-neutral)" />
      <g clipPath="url(#fable-bottle)">
        <rect width="112" height="112" fill="var(--fi-glass)" />
        <path
          d={\`M0 \${level} Q28 \${level - 6} 56 \${level} T112 \${level} V112 H0 Z\`}
          fill="var(--fi-ink)"
        />
        <path
          d="M85 66v18"
          fill="none"
          stroke="#fff"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.3"
        />
      </g>
      <rect x="38" y="10" width="36" height="17" rx="5" fill="var(--fi-ink-deep)" />
      <g fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        {isGlad ? (
          <>
            <path d="M37 66 Q42 59 47 66" />
            <path d="M65 66 Q70 59 75 66" />
          </>
        ) : (
          <>
            <circle cx="42" cy="66" r="3.6" fill="#fff" stroke="none" />
            <circle cx="70" cy="66" r="3.6" fill="#fff" stroke="none" />
          </>
        )}
        {isSad && (
          <>
            <path d="M36 59 L46 55.5" strokeWidth="2.8" />
            <path d="M76 59 L66 55.5" strokeWidth="2.8" />
          </>
        )}
        <path d={MOUTHS[mood]} fill={isGlad ? '#fff' : 'none'} />
      </g>
      {isGlad && (
        <g fill="var(--fi-star)">
          <path d="M8 34l2.4 5.6L16 42l-5.6 2.4L8 50l-2.4-5.6L0 42l5.600-2.4Z" />
          <path d="M102 16l2 4.700 4.700 2-4.700 2-2 4.700-2-4.700-4.700-2 4.700-2Z" />
        </g>
      )}
    </svg>
  );
}

const STAR =
  'M24 4.600c1 0 1.900.6 2.300 1.500l4.700 10 10.900 1.500c2.100.3 2.900 2.800 1.400 4.300l-7.900 7.700 1.900 10.900c.4 2.100-1.800 3.600-3.600 2.600L24 37.900l-9.700 5.200c-1.800 1-4-.5-3.600-2.600l1.900-10.900-7.900-7.700c-1.500-1.500-.7-4 1.400-4.300L17 16.100l4.700-10c.4-.9 1.300-1.500 2.300-1.500Z';

interface StarsProps {
  value: number;
  preview: number;
  isSmall: boolean;
  onPreview: (stars: number) => void;
  onChange: (stars: number) => void;
}

/** Five stars as one control: tap one, or slide across and let go. */
function Stars({value, preview, isSmall, onPreview, onChange}: StarsProps) {
  const shown = preview || value;
  const starAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.min(5, Math.max(1, Math.ceil(((event.clientX - box.left) / box.width) * 5)));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowUp'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
          ? -1
          : 0;
    if (step !== 0) {
      event.preventDefault();
      onChange(Math.min(5, Math.max(1, value + step)));
    } else if (/^[1-5]$/.test(event.key)) onChange(Number(event.key));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Rating"
      aria-valuemin={1}
      aria-valuemax={5}
      aria-valuenow={value || undefined}
      aria-valuetext={value ? \`\${value} of 5, \${RATING_WORDS[value]}\` : 'Not rated yet'}
      {...stylex.props(s.stars)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onPreview(starAt(event));
      }}
      onPointerMove={event => onPreview(starAt(event))}
      onPointerLeave={() => onPreview(0)}
      onPointerUp={event => {
        onChange(starAt(event));
        onPreview(0);
      }}>
      {[1, 2, 3, 4, 5].map(star => {
        const isOn = star <= shown;
        const isNear = preview === star;
        return (
          <span key={star} {...stylex.props(s.star, isSmall && s.starSmall)}>
            <svg
              key={isOn ? 'on' : 'off'}
              viewBox="0 0 48 48"
              aria-hidden="true"
              {...stylex.props(
                s.starSvg,
                isSmall && s.starSvgSmall,
                isNear && s.starNear,
                isOn && s.starPop,
              )}
              style={{animationDelay: \`\${(star - 1) * 28}ms\`}}>
              <path
                d={STAR}
                fill={isOn ? 'var(--fi-star)' : 'var(--fi-star-off)'}
                stroke={isOn ? 'var(--fi-star-edge)' : 'var(--fi-star-line)'}
                strokeWidth="1.5"
              />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

function CoastArt() {
  return (
    <svg viewBox="0 0 640 220" aria-hidden="true" {...stylex.props(s.art)}>
      <rect width="640" height="220" fill="var(--fi-sky)" />
      <circle cx="492" cy="70" r="30" fill="var(--fi-star)" opacity="0.85" />
      <path d="M0 126c90-44 150-30 226-8s140 12 210-14 140-22 204 6v110H0Z" fill="var(--fi-hill-1)" />
      <path d="M0 164c70-40 160-44 236-18s150 26 226 2 124-18 178 0v72H0Z" fill="var(--fi-hill-2)" />
      <path d="M0 204c120-44 214-42 300-18s190 18 340-12v46H0Z" fill="var(--fi-hill-3)" />
      <path
        d="M212 220c30-14 74-16 92-24s-4-16-36-20-44-12-20-20 60-8 84-14"
        fill="none"
        stroke="var(--fi-sky)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill="none" stroke="var(--fi-hill-3)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M118 58q9-9 17 0q9-9 17 0" />
        <path d="M168 80q7-7 13 0q7-7 13 0" />
      </g>
    </svg>
  );
}

// ============= BLOCK =============

type Step = 'ask' | 'follow' | 'thanks';

export default function AppRatingPromptTemplate() {
  const isPhone = useMediaQuery('(max-width: 680px)');
  const [isOpen, setIsOpen] = useState(true);
  const [step, setStep] = useState<Step>('ask');
  const [stars, setStars] = useState(0);
  const [preview, setPreview] = useState(0);
  const [picked, setPicked] = useState<Record<Branch, string[]>>({
    wrong: [],
    missing: [],
    review: [],
  });
  const [notes, setNotes] = useState<Record<Branch, string>>({wrong: '', missing: '', review: ''});
  const [wantsReply, setWantsReply] = useState(true);
  const [wasRated, setWasRated] = useState(false);

  const branch = branchFor(stars || 5);
  const question = QUESTIONS[branch];
  const chosen = picked[branch];
  const note = notes[branch];
  const help = question.options.find(option => option.help && chosen.includes(option.id))?.help;
  const canSend = chosen.length > 0 || note.trim() !== '';

  const rate = (next: number) => {
    setStars(next);
    setStep('follow');
  };
  const pick = (option: Option) => {
    const next = chosen.includes(option.id)
      ? chosen.filter(id => id !== option.id)
      : [...chosen, option.id];
    setPicked(prev => ({...prev, [branch]: next}));
    if (option.line) {
      // Tapping a reason adds its sentence, and keeps anything typed by hand.
      const line = option.line;
      const without = note.replace(line, '').replace(/ {2,}/g, ' ').trim();
      const text = next.includes(option.id) ? \`\${without} \${line}\`.trim() : without;
      setNotes(prev => ({...prev, review: text}));
    }
  };
  const open = () => {
    setStep('ask');
    setStars(0);
    setIsOpen(true);
  };
  const finish = () => {
    setWasRated(true);
    setStep('thanks');
  };

  const mood = step === 'thanks' ? 5 : preview || stars;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <header {...stylex.props(s.bar)}>
        <Mark />
        <span {...stylex.props(s.brand)}>Fable Ink</span>
        {!isOpen && !wasRated && (
          <Button
            label="Rate this app"
            variant="secondary"
            icon={<Icon icon={StarIcon} size="sm" />}
            onClick={open}
          />
        )}
        {!isOpen && wasRated && (
          <Button label="Change my rating" variant="ghost" onClick={open} />
        )}
      </header>
      <main {...stylex.props(s.sheet)}>
        <CoastArt />
        <p {...stylex.props(s.date)}>Thursday, July 9</p>
        <h1 {...stylex.props(s.entryTitle)}>The long way home</h1>
        {ENTRY.map(text => (
          <p key={text} {...stylex.props(s.prose)}>
            {text}
          </p>
        ))}
      </main>

      <Dialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        width={isPhone ? 'calc(100vw - 16px)' : 440}
        maxHeight="calc(100dvh - 16px)"
        position={isPhone ? {bottom: 8, start: 8, end: 8} : undefined}
        padding={0}
        aria-label="Rate Fable Ink"
        xstyle={s.dialog}>
        <div {...stylex.props(s.prompt)}>
          <div {...stylex.props(s.close)}>
            <IconButton
              label="Close"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() => setIsOpen(false)}
            />
          </div>
          <Bottle mood={mood} isSmall={step === 'follow'} />

          {step === 'ask' && (
            <>
              <h2 {...stylex.props(s.title)}>How is Fable Ink so far?</h2>
              <p {...stylex.props(s.sub)}>That was your 30th entry.</p>
            </>
          )}

          {step !== 'thanks' && (
            <>
              <Stars
                value={stars}
                preview={preview}
                isSmall={step === 'follow'}
                onPreview={setPreview}
                onChange={rate}
              />
              <span
                aria-live="polite"
                {...stylex.props(s.word, (preview || stars) === 0 && s.wordHint)}>
                {RATING_WORDS[preview || stars] || 'Tap or slide'}
              </span>
            </>
          )}

          {step === 'ask' && (
            <div {...stylex.props(s.later)}>
              <Button label="Not now" variant="ghost" onClick={() => setIsOpen(false)} />
            </div>
          )}

          {step === 'follow' && (
            <div key={branch} {...stylex.props(s.follow)}>
              <h2 {...stylex.props(s.title)}>{question.title}</h2>
              <div role="group" aria-label={question.title} {...stylex.props(s.chips)}>
                {question.options.map(option => {
                  const isOn = chosen.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isOn}
                      {...stylex.props(s.chip, isOn && s.chipOn)}
                      onClick={() => pick(option)}>
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {help && <p {...stylex.props(s.help)}>{help}</p>}
              <div {...stylex.props(s.note)}>
                <TextArea
                  label={branch === 'review' ? 'Your review' : 'Tell us more'}
                  isLabelHidden
                  width="100%"
                  rows={branch === 'review' ? 4 : 3}
                  placeholder={question.placeholder}
                  value={note}
                  onChange={value => setNotes(prev => ({...prev, [branch]: value}))}
                />
              </div>
              {branch === 'wrong' && (
                <div {...stylex.props(s.reply)}>
                  <CheckboxInput
                    label="Write back to me"
                    value={wantsReply}
                    onChange={setWantsReply}
                  />
                </div>
              )}
              <button
                type="button"
                disabled={!canSend}
                {...stylex.props(s.main)}
                onClick={finish}>
                {branch === 'review' ? 'Continue to the App Store' : 'Send'}
                {branch === 'review' && <Icon icon={ArrowUpRightIcon} size="sm" color="inherit" />}
              </button>
            </div>
          )}

          {step === 'thanks' && (
            <div {...stylex.props(s.follow)}>
              <h2 {...stylex.props(s.title)}>
                {branch === 'review' ? 'Thank you, really' : 'Thank you for telling us'}
              </h2>
              <p {...stylex.props(s.sub)} style={{marginInline: 'auto'}}>
                {branch === 'review'
                  ? 'Your review is copied. Paste it in the App Store when it opens.'
                  : branch === 'wrong' && wantsReply
                    ? 'Mina on our team will write back within two days.'
                    : 'There are four of us, and we read every one.'}
              </p>
              <button type="button" {...stylex.props(s.main)} onClick={() => setIsOpen(false)}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
                Back to my journal
              </button>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};