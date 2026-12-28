var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vettra, Pet Vet Timeline: a pet’s health history hung on the line of its weight.
 *
 * Frame: the pet (portrait, age, switch to the other one) | today’s medicine and
 * the last two weeks of it | the timeline, with what is coming at the top, today
 * in the middle and past visits below.
 *
 * The line down the timeline is the weight chart, turned on its side: heavier is
 * further right, and a dashed line marks what the vet asked for. Every visit sits
 * on it. Giving today’s dose uses up a tablet, and when few are left the refill
 * appears among what is coming. Booking a late shot clears its warning.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, plus one color per pet that also colors its page.
 *
 * Fixture policy: fixed on Saturday, July 4, 2026.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {
  CheckIcon,
  FileTextIcon,
  PillIcon,
  StethoscopeIcon,
  SyringeIcon,
  ThermometerIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type PetId = 'biscuit' | 'mochi';
type Kind = 'checkup' | 'shot' | 'sick' | 'medicine';

const KINDS: Record<Kind, {name: string; icon: LucideIcon}> = {
  checkup: {name: 'Checkups', icon: StethoscopeIcon},
  shot: {name: 'Shots', icon: SyringeIcon},
  sick: {name: 'Sick visits', icon: ThermometerIcon},
  medicine: {name: 'Medicine', icon: PillIcon},
};

interface Visit {
  id: string;
  kind: Kind;
  title: string;
  date: string;
  pounds: number;
  vet: string;
  notes: string;
  file?: string;
}

interface Coming {
  id: string;
  kind: Kind;
  title: string;
  when: string;
  isLate?: boolean;
  about: string;
}

interface Pet {
  id: PetId;
  name: string;
  about: string;
  /** What the vet asked for, and which side of it is the worry. */
  goal: {pounds: number; label: string};
  range: [number, number];
  trend: string;
  dose: {name: string; how: string; unit: string; left: number; refill: string; missed: number};
  coming: Coming[];
  visits: Visit[];
}

const PETS: Record<PetId, Pet> = {
  biscuit: {
    id: 'biscuit',
    name: 'Biscuit',
    about: 'Beagle mix, 3 years old',
    goal: {pounds: 28, label: 'Goal, 28 lb'},
    range: [23.4, 30.8],
    trend: 'Up 6.1 lb in two years',
    dose: {
      name: 'Apoquel',
      how: 'One tablet with breakfast',
      unit: 'tablet',
      left: 6,
      refill: 'Before Thursday, July 9',
      missed: 7,
    },
    coming: [
      {
        id: 'cough',
        kind: 'shot',
        title: 'Kennel cough shot',
        when: 'Was due March 18',
        isLate: true,
        about: 'Most kennels and groomers ask for this one. It takes about ten minutes.',
      },
      {
        id: 'rabies',
        kind: 'shot',
        title: 'Rabies shot',
        when: 'Due July 25',
        about: 'Required by law. This one lasts three years.',
      },
    ],
    visits: [
      {
        id: 'b8',
        kind: 'checkup',
        title: 'Yearly checkup',
        date: 'May 8, 2026',
        pounds: 30.2,
        vet: 'Dr. Osei',
        notes:
          'Heart and lungs sound good. Teeth are clean after last year’s dental. He’s two pounds over where we’d like him, so cut the evening kibble by a quarter and swap training treats for carrots. Come back for a weigh-in in the fall.',
        file: 'Blood work, May 8',
      },
      {
        id: 'b7',
        kind: 'sick',
        title: 'Itchy skin',
        date: 'March 2, 2026',
        pounds: 29.4,
        vet: 'Dr. Osei',
        notes:
          'Red paws and belly, likely grass. Started Apoquel, one tablet a day through the summer.',
      },
      {
        id: 'b6',
        kind: 'checkup',
        title: 'Teeth cleaning',
        date: 'November 14, 2025',
        pounds: 28.6,
        vet: 'Dr. Lindgren',
        notes: 'Cleaned under anesthesia. No teeth pulled. Soft food for two days.',
        file: 'Dental X-rays',
      },
      {
        id: 'b5',
        kind: 'shot',
        title: 'Lyme shot',
        date: 'July 25, 2025',
        pounds: 27.9,
        vet: 'Dr. Osei',
        notes: 'Second of two. A little sleepy that evening, fine the next day.',
      },
      {
        id: 'b4',
        kind: 'shot',
        title: 'Kennel cough shot',
        date: 'March 18, 2025',
        pounds: 27.1,
        vet: 'Dr. Osei',
        notes: 'Given by nose. Good for one year.',
      },
      {
        id: 'b3',
        kind: 'sick',
        title: 'Ear infection',
        date: 'October 3, 2024',
        pounds: 26,
        vet: 'Dr. Lindgren',
        notes: 'Left ear. Drops twice a day for ten days, then dry his ears after swimming.',
      },
      {
        id: 'b2',
        kind: 'checkup',
        title: 'First checkup',
        date: 'April 20, 2024',
        pounds: 24.1,
        vet: 'Dr. Osei',
        notes: 'Adopted at about a year old. Healthy and very friendly. Microchip works.',
        file: 'Adoption papers',
      },
    ],
  },
  mochi: {
    id: 'mochi',
    name: 'Mochi',
    about: 'Short-haired cat, 11 years old',
    goal: {pounds: 9.5, label: 'Goal, 9.5 lb'},
    range: [8.85, 10],
    trend: 'Down 0.7 lb in two years',
    dose: {
      name: 'Methimazole',
      how: 'Half a tablet in the evening',
      unit: 'tablet',
      left: 14,
      refill: 'Before July 18',
      missed: 3,
    },
    coming: [
      {
        id: 'thyroid',
        kind: 'checkup',
        title: 'Thyroid blood test',
        when: 'Due July 18',
        about: 'Shows whether the new dose is right. No food after midnight the night before.',
      },
    ],
    visits: [
      {
        id: 'm5',
        kind: 'sick',
        title: 'Losing weight',
        date: 'June 20, 2026',
        pounds: 9.1,
        vet: 'Dr. Lindgren',
        notes:
          'Eating more but getting thinner. Blood test shows an overactive thyroid. Started Methimazole and we’ll test again in four weeks.',
        file: 'Blood work, June 20',
      },
      {
        id: 'm4',
        kind: 'checkup',
        title: 'Yearly checkup',
        date: 'January 9, 2026',
        pounds: 9.3,
        vet: 'Dr. Osei',
        notes: 'A little lighter. Keep an eye on how much she eats and drinks.',
      },
      {
        id: 'm3',
        kind: 'shot',
        title: 'Rabies shot',
        date: 'August 2, 2025',
        pounds: 9.5,
        vet: 'Dr. Osei',
        notes: 'Good for three years.',
      },
      {
        id: 'm2',
        kind: 'checkup',
        title: 'Teeth cleaning',
        date: 'February 11, 2025',
        pounds: 9.7,
        vet: 'Dr. Lindgren',
        notes: 'One small tooth pulled at the back. She was eating again by the evening.',
      },
      {
        id: 'm1',
        kind: 'checkup',
        title: 'Yearly checkup',
        date: 'September 5, 2024',
        pounds: 9.8,
        vet: 'Dr. Osei',
        notes: 'In great shape for nine.',
      },
    ],
  },
};

const SLOTS = ['Monday at 9:20', 'Tuesday at 4:40', 'Thursday at 8:00'];
const DAYS = 14;
const LOW = 5;

// ============= PORTRAITS =============

function Biscuit() {
  return (
    <g>
      <path d="M24 120C24 92 40 84 60 84C80 84 96 92 96 120Z" fill="#D98B3A" />
      <path d="M48 120C48 100 52 92 60 92C68 92 72 100 72 120Z" fill="#FFF6E9" />
      <path d="M34 90H86L82 99H38Z" fill="#2F7F86" />
      <circle cx="60" cy="101" r="5.500" fill="#FFD25E" />
      <path
        d="M60 18C39 18 29 34 30 54C31 78 43 92 60 92C77 92 89 78 90 54C91 34 81 18 60 18Z"
        fill="#E39A49"
      />
      <path
        d="M60 18C54 30 53 44 48 56C42 66 45 90 60 92C75 90 78 66 72 56C67 44 66 30 60 18Z"
        fill="#FFF6E9"
      />
      <path
        d="M37 23C22 22 12 38 13 58C14 74 22 82 29 76C35 70 34 58 34 48C34 38 38 32 43 27Z"
        fill="#8F5320"
      />
      <path
        d="M83 23C98 22 108 38 107 58C106 74 98 82 91 76C85 70 86 58 86 48C86 38 82 32 77 27Z"
        fill="#8F5320"
      />
      <circle cx="45" cy="49" r="5.200" fill="#2B1B10" />
      <circle cx="75" cy="49" r="5.200" fill="#2B1B10" />
      <circle cx="47" cy="47" r="1.700" fill="#FFFFFF" />
      <circle cx="77" cy="47" r="1.700" fill="#FFFFFF" />
      <path d="M50 62C50 56 70 56 70 62C70 68 64 71 60 71C56 71 50 68 50 62Z" fill="#2B1B10" />
      <path d="M54 78H66V86C66 95 54 95 54 86Z" fill="#F0798A" />
      <path
        d="M60 71V77M60 77C56 82 49 81 47 77M60 77C64 82 71 81 73 77"
        fill="none"
        stroke="#2B1B10"
        strokeWidth="2.600"
        strokeLinecap="round"
      />
    </g>
  );
}

function Mochi() {
  return (
    <g>
      <path d="M22 120C24 94 40 86 60 86C80 86 96 94 98 120Z" fill="#6B6A86" />
      <path d="M46 120C47 102 52 95 60 95C68 95 73 102 74 120Z" fill="#F5F2FB" />
      <path d="M26 58L24 16Q25 11 30 14L52 30H68L90 14Q95 11 96 16L94 58Z" fill="#7C7B99" />
      <path d="M31 38L30 22L44 32ZM89 38L90 22L76 32Z" fill="#F0AFC0" />
      <path
        d="M60 26C38 26 24 40 25 60C26 80 41 92 60 92C79 92 94 80 95 60C96 40 82 26 60 26Z"
        fill="#7C7B99"
      />
      <path
        d="M60 58C48 58 40 68 42 78C45 88 53 92 60 92C67 92 75 88 78 78C80 68 72 58 60 58Z"
        fill="#F5F2FB"
      />
      <path
        d="M52 28L54 40M60 26V41M68 28L66 40"
        stroke="#56556F"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <ellipse cx="43" cy="56" rx="8" ry="8.500" fill="#D8E86A" />
      <ellipse cx="77" cy="56" rx="8" ry="8.500" fill="#D8E86A" />
      <ellipse cx="43.500" cy="56" rx="3.200" ry="7" fill="#1F1D2B" />
      <ellipse cx="76.500" cy="56" rx="3.200" ry="7" fill="#1F1D2B" />
      <circle cx="45.500" cy="53" r="1.700" fill="#FFFFFF" />
      <circle cx="78.500" cy="53" r="1.700" fill="#FFFFFF" />
      <path
        d="M55 68H65L60 74Z"
        fill="#E88CA3"
        stroke="#E88CA3"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M60 74V77M60 77C57 82 51 81 50 78M60 77C63 82 69 81 70 78"
        fill="none"
        stroke="#3B3A4F"
        strokeWidth="2.400"
        strokeLinecap="round"
      />
      <path
        d="M38 74L16 70M38 79L17 82M82 74L104 70M82 79L103 82"
        stroke="#D5D2E4"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}

function Portrait({pet}: {pet: PetId}) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" {...stylex.props(s.portraitArt)}>
      <rect width="120" height="120" fill={\`var(--\${pet}-back)\`} />
      {pet === 'biscuit' ? <Biscuit /> : <Mochi />}
    </svg>
  );
}

// ============= WEIGHT LINE =============

const ROW = 82;
const LANE = 124;

function laneX(pounds: number, [min, max]: [number, number]): number {
  return 24 + ((pounds - min) / (max - min)) * (LANE - 48);
}

function WeightLine({pet, visits, ahead}: {pet: Pet; visits: Visit[]; ahead: number}) {
  const height = (visits.length + ahead) * ROW;
  const goal = laneX(pet.goal.pounds, pet.range);
  const points = visits.map(
    (visit, i) => [laneX(visit.pounds, pet.range), (ahead + i + 0.5) * ROW] as const,
  );
  const line = points.reduce((path, [x, y], i) => {
    if (i === 0) return \`M\${x} \${y}\`;
    const [px, py] = points[i - 1];
    const mid = (py + y) / 2;
    return \`\${path}C\${px} \${mid} \${x} \${mid} \${x} \${y}\`;
  }, '');
  const now = points[0];
  return (
    <svg
      width={LANE}
      height={height}
      viewBox={\`0 0 \${LANE} \${height}\`}
      aria-hidden="true"
      {...stylex.props(s.lane)}>
      <path
        d={\`M\${goal} 6V\${height - 6}\`}
        stroke="var(--color-border-emphasized)"
        strokeWidth="2"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      {now && ahead > 0 && (
        <path
          d={\`M\${now[0]} \${ROW * 0.5}V\${now[1]}\`}
          stroke="var(--color-accent)"
          strokeWidth="3"
          strokeDasharray="3 8"
          strokeLinecap="round"
        />
      )}
      <path
        d={line}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #141315)',
  '--color-background-body': 'light-dark(#ECEBEE, #0A0A0B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #212023)',
  '--toast-text': 'light-dark(#FFFFFF, #171618)',
  '--biscuit-back': 'light-dark(#FFD894, #6D4614)',
  '--mochi-back': 'light-dark(#D9CEF8, #453868)',
  '--late': 'light-dark(#C4322B, #FF8A80)',
} as CSSProperties;

const THEMES: Record<PetId, CSSProperties> = {
  biscuit: {
    '--color-accent': 'light-dark(#EE8425, #FFB259)',
    '--color-text-accent': 'light-dark(#8F4705, #FFC67A)',
    '--color-on-accent': 'light-dark(#2B1300, #331A00)',
    '--color-accent-muted': 'light-dark(#FFF1DB, #3A2A15)',
  } as CSSProperties,
  mochi: {
    '--color-accent': 'light-dark(#6545BD, #C3AEFF)',
    '--color-text-accent': 'light-dark(#583AAB, #CBB8FF)',
    '--color-on-accent': 'light-dark(#FFFFFF, #20104F)',
    '--color-accent-muted': 'light-dark(#F0EBFD, #2E2647)',
  } as CSSProperties,
};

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
  scroll: {
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  body: {margin: 0, fontSize: '15px', lineHeight: '22px', textWrap: 'pretty'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

// ============= TOAST =============

const toastStyles = stylex.create({
  dock: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 5,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '52px',
    maxWidth: '100%',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--toast-text)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    pointerEvents: 'auto',
    animationName: stylex.keyframes({from: {transform: 'translateY(16px)', opacity: 0}}),
    animationDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  text: {paddingBlock: '8px', paddingInlineEnd: '10px'},
  action: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    outlineColor: 'var(--toast-text)',
  },
});

interface ToastMessage {
  id: number;
  text: string;
  undo?: () => void;
}

function Toast({
  message,
  bottom,
  onClose,
}: {
  message: ToastMessage | null;
  bottom: number;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
    // One timer per message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message?.id]);
  return (
    <div role="status" {...stylex.props(toastStyles.dock)} style={{insetBlockEnd: bottom}}>
      {message && (
        <div key={message.id} {...stylex.props(toastStyles.toast)}>
          <span {...stylex.props(toastStyles.text)}>{message.text}</span>
          {message.undo && (
            <button
              type="button"
              onClick={() => {
                message.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, toastStyles.action)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const s = stylex.create({
  top: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    paddingBlockStart: '20px',
    paddingBlockEnd: '18px',
  },
  portrait: {
    width: '104px',
    height: '104px',
    borderRadius: '34px',
    overflow: 'hidden',
    flexShrink: 0,
  },
  portraitArt: {display: 'block', width: '100%', height: '100%'},
  other: {
    width: '52px',
    height: '52px',
    borderRadius: '18px',
    overflow: 'hidden',
    flexShrink: 0,
    alignSelf: 'flex-start',
    marginBlockStart: '4px',
  },
  dose: {
    padding: '18px',
    borderRadius: '26px',
    backgroundColor: 'var(--color-accent-muted)',
  },
  pips: {
    display: 'grid',
    gridTemplateColumns: \`repeat(\${DAYS}, 1fr)\`,
    gap: '4px',
    marginBlock: '16px 6px',
  },
  pip: {
    display: 'grid',
    placeItems: 'center',
    height: '30px',
    borderRadius: '8px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
  },
  pipMissed: {
    backgroundColor: 'transparent',
    boxShadow: 'inset 0 0 0 2px var(--late)',
  },
  pipToday: {
    backgroundColor: 'transparent',
    boxShadow: 'inset 0 0 0 2px var(--color-accent)',
  },
  pipText: {display: 'flex', justifyContent: 'space-between', marginBlockEnd: '14px'},
  section: {marginBlockStart: '30px'},
  filters: {
    display: 'flex',
    gap: '8px',
    marginInline: '-20px',
    paddingInline: '20px',
    marginBlockStart: '12px',
    paddingBlock: '4px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  filter: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-accent-muted)',
    fontSize: '15px',
    fontWeight: 600,
  },
  filterOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  goal: {
    position: 'relative',
    height: '24px',
    marginBlockStart: '14px',
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  goalText: {position: 'absolute', whiteSpace: 'nowrap', transform: 'translateX(-50%)'},
  line: {position: 'relative', margin: 0, padding: 0, listStyleType: 'none'},
  lane: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0},
  entry: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    height: \`\${ROW}px\`,
    paddingInlineStart: '134px',
    borderRadius: '18px',
  },
  node: {
    position: 'absolute',
    insetBlockStart: '21px',
    display: 'grid',
    placeItems: 'center',
    width: '40px',
    height: '40px',
    marginInlineStart: '-20px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    boxShadow: '0 0 0 4px var(--canvas)',
  },
  nodeAhead: {
    backgroundColor: 'var(--canvas)',
    color: 'var(--color-text-accent)',
    boxShadow: 'inset 0 0 0 2.5px var(--color-accent), 0 0 0 4px var(--canvas)',
  },
  nodeLate: {
    backgroundColor: 'var(--late)',
    color: 'var(--canvas)',
    boxShadow: '0 0 0 4px var(--canvas)',
  },
  late: {color: 'var(--late)', fontWeight: 600},
  weight: {
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  file: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '56px',
    paddingInline: '16px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-accent-muted)',
  },
  slots: {display: 'flex', flexDirection: 'column', gap: '10px'},
  slot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: '54px',
    paddingInline: '18px',
    borderRadius: '18px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    fontSize: '16px',
    fontWeight: 600,
  },
  slotOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
});

// ============= PAGE =============

export default function MobilePetVetTimeline() {
  const [petId, setPetId] = useState<PetId>('biscuit');
  const [given, setGiven] = useState<PetId[]>([]);
  const [refilled, setRefilled] = useState<PetId[]>([]);
  const [booked, setBooked] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Kind | 'all'>('all');
  const [openId, setOpenId] = useState('b8');
  const [isOpen, setIsOpen] = useState(false);
  const [slot, setSlot] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const pet = PETS[petId];
  const otherId: PetId = petId === 'biscuit' ? 'mochi' : 'biscuit';
  const isGiven = given.includes(petId);
  const isRefilled = refilled.includes(petId);
  const left = pet.dose.left - (isGiven ? 1 : 0) + (isRefilled ? 30 : 0);
  const all: Coming[] =
    left <= LOW
      ? [
          {
            id: 'refill',
            kind: 'medicine',
            title: \`\${pet.dose.name} refill\`,
            when: pet.dose.refill,
            about: \`There are \${left} tablets left, enough until then. We can have 30 more sent to you.\`,
          },
          ...pet.coming,
        ]
      : pet.coming;
  const coming = all.filter(each => filter === 'all' || each.kind === filter);
  const visits = pet.visits.filter(each => filter === 'all' || each.kind === filter);
  const openVisit = pet.visits.find(each => each.id === openId);
  const openComing = all.find(each => each.id === openId);
  const kinds = [...new Set([...pet.coming, ...pet.visits].map(each => each.kind))];
  const nowX = laneX((visits[0] ?? pet.visits[0]).pounds, pet.range);

  const say = (text: string, undo?: () => void) =>
    setToast(now => ({id: (now?.id ?? 0) + 1, text, undo}));
  const open = (id: string) => {
    setOpenId(id);
    setSlot(0);
    setIsOpen(true);
  };
  const give = () => {
    setGiven([...given, petId]);
    say(\`\${pet.name} had today’s \${pet.dose.name}\`, () => setGiven(given));
  };

  return (
    <div {...stylex.props(shell.page)} style={{...PALETTE, ...THEMES[petId]}}>
      <div {...stylex.props(shell.phone)}>
        {/* A new key per pet starts each one at the top. */}
        <main key={petId} {...stylex.props(shell.scroll)}>
          <header {...stylex.props(s.top)}>
            <span {...stylex.props(s.portrait)}>
              <Portrait pet={petId} />
            </span>
            <div {...stylex.props(shell.grow)}>
              <Heading level={1} xstyle={shell.h1}>
                {pet.name}
              </Heading>
              <p {...stylex.props(shell.note)}>{pet.about}</p>
            </div>
            <button
              type="button"
              aria-label={\`Switch to \${PETS[otherId].name}\`}
              onClick={() => {
                setPetId(otherId);
                setFilter('all');
                setToast(null);
              }}
              {...stylex.props(shell.tap, s.other)}>
              <Portrait pet={otherId} />
            </button>
          </header>

          <section {...stylex.props(s.dose)}>
            <Heading level={2} xstyle={shell.h2}>
              {pet.dose.name}
            </Heading>
            <p {...stylex.props(shell.body)}>
              {pet.dose.how}, {left} left
            </p>
            <div
              role="img"
              aria-label={\`Last two weeks: one missed\${isGiven ? '' : ', today still to give'}\`}
              {...stylex.props(s.pips)}>
              {Array.from({length: DAYS}, (_, i) => {
                const isToday = i === DAYS - 1;
                const isMissed = i === pet.dose.missed - 1;
                const isDone = !isMissed && (!isToday || isGiven);
                return (
                  <span
                    key={i}
                    {...stylex.props(
                      s.pip,
                      isMissed && s.pipMissed,
                      isToday && !isGiven && s.pipToday,
                    )}>
                    {isDone && <Icon icon={CheckIcon} size="xsm" />}
                  </span>
                );
              })}
            </div>
            <div {...stylex.props(s.pipText)}>
              <span {...stylex.props(shell.note)}>June 21</span>
              <span {...stylex.props(shell.note)}>Today</span>
            </div>
            <Button
              label={isGiven ? 'Given today' : 'Give today’s dose'}
              variant="primary"
              width="100%"
              isDisabled={isGiven}
              icon={isGiven ? <Icon icon={CheckIcon} size="sm" /> : undefined}
              xstyle={shell.cta}
              onClick={give}
            />
          </section>

          <section {...stylex.props(s.section)}>
            <Heading level={2} xstyle={shell.h2}>
              Visits and weight
            </Heading>
            <p {...stylex.props(shell.note)}>{pet.trend}</p>
            <div role="group" aria-label="Show" {...stylex.props(s.filters)}>
              {(['all', ...kinds] as (Kind | 'all')[]).map(kind => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={filter === kind}
                  onClick={() => setFilter(kind)}
                  {...stylex.props(shell.tap, s.filter, filter === kind && s.filterOn)}>
                  {kind === 'all' ? 'All' : KINDS[kind].name}
                </button>
              ))}
            </div>
            <div {...stylex.props(s.goal)}>
              <span
                {...stylex.props(s.goalText)}
                style={{left: Math.max(44, laneX(pet.goal.pounds, pet.range))}}>
                {pet.goal.label}
              </span>
            </div>
            <ol {...stylex.props(s.line)}>
              <li aria-hidden="true">
                <WeightLine pet={pet} visits={visits} ahead={coming.length} />
              </li>
              {coming.map(each => {
                const time = booked[each.id];
                const isLate = each.isLate && !time;
                return (
                  <li key={each.id}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => open(each.id)}
                      {...stylex.props(shell.tap, s.entry)}>
                      <span
                        {...stylex.props(s.node, s.nodeAhead, isLate && s.nodeLate)}
                        style={{left: nowX}}>
                        <Icon icon={KINDS[each.kind].icon} size="md" />
                      </span>
                      <span {...stylex.props(shell.grow)}>
                        <span {...stylex.props(shell.strong, shell.clip)}>{each.title}</span>
                        <span {...stylex.props(shell.note, shell.clip, isLate && s.late)}>
                          {time ? \`Booked, \${time}\` : each.when}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {visits.map(visit => (
                <li key={visit.id}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => open(visit.id)}
                    {...stylex.props(shell.tap, s.entry)}>
                    <span {...stylex.props(s.node)} style={{left: laneX(visit.pounds, pet.range)}}>
                      <Icon icon={KINDS[visit.kind].icon} size="md" />
                    </span>
                    <span {...stylex.props(shell.grow)}>
                      <span {...stylex.props(shell.strong, shell.clip)}>{visit.title}</span>
                      <span {...stylex.props(shell.note, shell.clip)}>{visit.date}</span>
                    </span>
                    <span {...stylex.props(s.weight)}>{visit.pounds.toFixed(1)} lb</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </main>
        <Toast message={toast} bottom={20} onClose={() => setToast(null)} />
      </div>

      <BottomSheet
        isOpen={isOpen && openVisit !== undefined}
        onOpenChange={setIsOpen}
        label={openVisit?.title ?? 'Visit'}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {openVisit && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.h2}>
                {openVisit.title}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {openVisit.date}, with {openVisit.vet}. {pet.name} weighed{' '}
                {openVisit.pounds.toFixed(1)} lb.
              </p>
            </div>
            <p {...stylex.props(shell.body)} style={{fontSize: 17, lineHeight: '26px'}}>
              {openVisit.notes}
            </p>
            {openVisit.file && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  say(\`\${openVisit.file} saved to your phone\`);
                }}
                {...stylex.props(shell.tap, s.file)}>
                <Icon icon={FileTextIcon} size="md" color="accent" />
                <span {...stylex.props(shell.strong, shell.grow)}>{openVisit.file}</span>
                <span {...stylex.props(shell.note)}>Save</span>
              </button>
            )}
            <Button
              label="Done"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsOpen(false)}
            />
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        isOpen={isOpen && openVisit === undefined && openComing !== undefined}
        onOpenChange={setIsOpen}
        label={openComing?.title ?? 'Coming up'}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {openComing && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.h2}>
                {openComing.title}
              </Heading>
              <p {...stylex.props(shell.body)}>{openComing.about}</p>
            </div>
            {openComing.kind !== 'medicine' && (
              <div role="radiogroup" aria-label="Pick a time" {...stylex.props(s.slots)}>
                {SLOTS.map((each, i) => (
                  <button
                    key={each}
                    type="button"
                    role="radio"
                    aria-checked={slot === i}
                    onClick={() => setSlot(i)}
                    {...stylex.props(shell.tap, s.slot, slot === i && s.slotOn)}>
                    {each}
                    {slot === i && <Icon icon={CheckIcon} size="md" />}
                  </button>
                ))}
              </div>
            )}
            <Button
              label={
                openComing.kind === 'medicine'
                  ? 'Order 30 tablets'
                  : booked[openComing.id]
                    ? 'Move the booking'
                    : 'Book it'
              }
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setIsOpen(false);
                if (openComing.kind === 'medicine') {
                  setRefilled([...refilled, petId]);
                  say(\`30 \${pet.dose.name} tablets on the way\`, () => setRefilled(refilled));
                  return;
                }
                const before = booked;
                setBooked({...booked, [openComing.id]: SLOTS[slot]});
                say(\`\${openComing.title} booked\`, () => setBooked(before));
              }}
            />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};