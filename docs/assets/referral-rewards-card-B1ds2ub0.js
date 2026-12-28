var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Referral Rewards Card: a bank's invite-a-friend card where every friend who
 * joins lands on a branch, and the third and fifth bring a bonus.
 *
 * Frame: one card. The offer and the branch on a teal panel, then the link,
 * the money, and everyone invited. No app shell.
 *
 * The branch, the money, and the list read from one list of friends. Nudging
 * someone, or sending an invite, changes that list. After a nudge the friend
 * joins a moment later so the reward can be seen arriving.
 *
 * Responsive contract:
 * - >=900px: panel beside the details.
 * - <900px: panel on top, details below, card edge to edge under 480px.
 *
 * Color: the teal panel and the birds are a picture, so they stay the same in
 * both schemes. Everything else follows the scheme.
 *
 * Fixture policy: Jules Moreau's invites as of Tuesday, July 14, 2026. The only
 * timer is the short wait between a nudge and the friend joining.
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent} from 'react';

import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, CopyIcon} from 'lucide-react';

// ============= FIXTURES =============

type Status = 'joined' | 'nudged' | 'invited' | 'expired';

interface Friend {
  id: string;
  name: string;
  status: Status;
  note: string;
}

const START: Friend[] = [
  {id: 'amara', name: 'Amara Diallo', status: 'joined', note: 'Joined July 2'},
  {id: 'noah', name: 'Noah Brandt', status: 'joined', note: 'Joined July 9'},
  {id: 'priya', name: 'Priya Venkat', status: 'invited', note: 'Invited July 10'},
  {id: 'elliot', name: 'Elliot Shaw', status: 'expired', note: 'Link ran out June 28'},
];

const LINK = 'perch.example/jules30';
const PER_FRIEND = 30;
const BONUSES = [
  {at: 3, amount: 25, label: 'Third friend'},
  {at: 5, amount: 50, label: 'Fifth friend'},
];
const SPOTS = [0.13, 0.32, 0.505, 0.69, 0.87];
const FEATHERS = [
  {body: '#FF8D6E', wing: '#E46A4C', belly: '#FFC9B5'},
  {body: '#FFD062', wing: '#E9AD2B', belly: '#FFEDBB'},
  {body: '#8FCBFF', wing: '#5CA6E6', belly: '#D5ECFF'},
  {body: '#FFABC8', wing: '#E8809F', belly: '#FFDDE8'},
  {body: '#C2E67E', wing: '#98C24B', belly: '#E8F7C8'},
];

/** A point on the branch, a fixed curve in the 440 by 270 drawing. */
function branchPoint(t: number): {x: number; y: number} {
  const u = 1 - t;
  const mix = (a: number, b: number, c: number, d: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return {x: mix(-10, 130, 300, 450), y: mix(176, 150, 182, 126)};
}

function bonusFor(joined: number): number {
  return BONUSES.reduce((sum, bonus) => sum + (joined >= bonus.at ? bonus.amount : 0), 0);
}

/** Each friend keeps the color of their bird on the branch. */
function featherFor(birds: Friend[], friend: Friend): string {
  return FEATHERS[birds.indexOf(friend) % FEATHERS.length].body;
}

function firstName(name: string): string {
  return name.split(' ')[0];
}

// ============= STYLES =============

const STACK = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 480px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0A6B62, #5FD6C6)',
  '--color-text-accent': 'light-dark(#0A6B62, #74DFD0)',
  '--color-icon-accent': 'light-dark(#0A6B62, #74DFD0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04302C)',
  '--color-background-body': 'light-dark(#E6F1EE, #0C1413)',
  '--color-background-surface': 'light-dark(#FFFFFF, #17211F)',
  '--color-text-primary': 'light-dark(#0F2421, #E9F2F0)',
  '--color-text-secondary': 'light-dark(#4C625E, #A3B7B3)',
  '--color-border': 'light-dark(#D9E6E3, #2A3835)',
  '--color-neutral': 'light-dark(rgba(8, 82, 74, 0.09), rgba(200, 240, 232, 0.12))',
  '--pc-link': 'light-dark(#EDF6F4, #0F1817)',
  '--pc-shadow': 'light-dark(rgba(6, 58, 52, 0.2), rgba(0, 0, 0, 0.55))',
} as CSSProperties;

const land = stylex.keyframes({
  '0%': {opacity: 0, transform: 'translate(-46px, -78px) rotate(-14deg)'},
  '70%': {opacity: 1, transform: 'translate(0, 4px) rotate(3deg)'},
  '100%': {opacity: 1, transform: 'none'},
});
const fade = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});

const s = stylex.create({
  stage: {
    minHeight: '100dvh',
    width: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: {default: 'center', [STACK]: 'flex-start'},
    justifyContent: 'center',
    paddingBlock: {default: 40, [STACK]: 24, [PHONE]: 0},
    paddingInline: {default: 32, [PHONE]: 0},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  card: {
    display: 'grid',
    width: '100%',
    maxWidth: {default: 1000, [STACK]: 520},
    gridTemplateColumns: {default: '460px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    borderRadius: {default: 32, [PHONE]: 0},
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 32px 64px -28px var(--pc-shadow)',
  },

  // ---- panel ----
  panel: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    backgroundColor: '#0B4F49',
    color: '#FFFFFF',
    overflow: 'hidden',
  },
  offer: {
    position: 'relative',
    paddingInline: {default: 36, [PHONE]: 20},
    paddingBlockStart: {default: 34, [PHONE]: 20},
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    fontSize: 18,
    lineHeight: '24px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  h1: {
    margin: 0,
    marginBlockStart: {default: 40, [STACK]: 22},
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 58, [PHONE]: 42},
    lineHeight: {default: '58px', [PHONE]: '44px'},
    fontWeight: 740,
    letterSpacing: '-0.04em',
    color: '#FFFFFF',
  },
  terms: {
    margin: 0,
    marginBlockStart: 14,
    maxWidth: 330,
    fontSize: {default: 17, [PHONE]: 15},
    lineHeight: {default: '26px', [PHONE]: '22px'},
    color: '#BFE3DD',
    textWrap: 'pretty',
  },
  tree: {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: 'auto',
    overflow: 'visible',
    marginBlockStart: {default: 28, [STACK]: 4},
  },
  birdName: {fontSize: 13, fontWeight: 650, fill: '#FFFFFF', textAnchor: 'middle'},
  birdNameQuiet: {fill: '#A9D3CC', fontWeight: 500},
  tagText: {fontSize: 14, fontWeight: 750, textAnchor: 'middle', fill: '#0B4F49'},
  tagTextOff: {fill: '#CDEBE6'},
  landing: {
    transformBox: 'fill-box',
    transformOrigin: '50% 100%',
    animationName: {default: land, [REDUCED]: 'none'},
    animationDuration: '900ms',
    animationTimingFunction: 'cubic-bezier(0.25, 0.8, 0.4, 1)',
  },
  next: {
    position: 'relative',
    margin: 0,
    paddingInline: {default: 36, [PHONE]: 20},
    paddingBlock: {default: '4px 32px', [STACK]: '0 20px'},
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    color: '#FFFFFF',
  },

  // ---- details ----
  details: {
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 30, [PHONE]: 26},
    paddingInline: {default: 40, [PHONE]: 20},
    paddingBlock: {default: 36, [PHONE]: 24},
  },
  h2: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 680, letterSpacing: '-0.01em'},
  link: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    boxSizing: 'border-box',
    marginBlockStart: 12,
    paddingInlineStart: 18,
    paddingInlineEnd: 6,
    minHeight: 52,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-accent)',
    borderRadius: 16,
    backgroundColor: 'var(--pc-link)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  linkText: {
    flexGrow: 1,
    minWidth: 0,
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 650,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  copy: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minWidth: 96,
    height: 40,
    borderRadius: 11,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 15,
    fontWeight: 650,
  },
  invite: {display: 'flex', alignItems: 'flex-start', gap: 8, marginBlockStart: 10},
  grow: {flexGrow: 1, minWidth: 0},
  tall: {height: 40},

  money: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'end',
    columnGap: 16,
  },
  label: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  amount: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 44,
    lineHeight: '48px',
    fontWeight: 720,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums',
  },
  sums: {
    gridColumn: '1 / -1',
    margin: 0,
    marginBlockStart: 14,
    paddingBlockStart: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  sum: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 16,
    paddingBlock: 3,
    fontSize: 15,
    lineHeight: '22px',
  },
  sumLabel: {color: 'var(--color-text-secondary)'},
  sumValue: {margin: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  sumLater: {fontWeight: 400, color: 'var(--color-text-secondary)'},

  friends: {margin: 0, marginBlockStart: 8, padding: 0, listStyleType: 'none'},
  friend: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    minHeight: 52,
    animationName: {default: fade, [REDUCED]: 'none'},
    animationDuration: '300ms',
  },
  face: {
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    borderRadius: '50%',
    backgroundColor: 'var(--color-neutral)',
    fontSize: 13,
    fontWeight: 700,
  },
  faceTint: (tint: string) => ({backgroundColor: tint, color: '#12302C'}),
  name: {
    display: 'block',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  note: {
    display: 'block',
    fontSize: 14,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },
  earned: {
    fontSize: 15,
    fontWeight: 650,
    color: 'var(--color-text-accent)',
    fontVariantNumeric: 'tabular-nums',
  },
  waiting: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--color-text-secondary)'},
});

// ============= THE BRANCH =============

interface PerchedBirdProps {
  index: number;
  friend: Friend | undefined;
  isNew: boolean;
}

function PerchedBird({index, friend, isNew}: PerchedBirdProps) {
  const {x, y} = branchPoint(SPOTS[index]);
  if (!friend) {
    return (
      <g transform={\`translate(\${x} \${y - 4})\`}>
        <path d="M0 0C-2-12 4-20 14-23 15-11 10-3 0 0Z" fill="#2E8A78" />
        <path d="M0 0C-9-3-14-9-14-17-6-15-1-9 0 0Z" fill="#23786A" />
      </g>
    );
  }
  const isHere = friend.status === 'joined';
  const color = FEATHERS[index];
  return (
    <g transform={\`translate(\${x} \${y - 5})\`}>
      <g {...stylex.props(isNew && s.landing)}>
        {isHere ? (
          <>
            <path d="M-3-5v9M6-5v9" stroke="#F4B860" strokeWidth="2.4" strokeLinecap="round" />
            <path
              d="M-22-20c0-20 12-32 27-32 14 0 23 10 23 23C28-13 15-4 0-4c-8 0-13-1-17-4L-37 4l5-18c4-1 8-3 10-6Z"
              fill={color.body}
            />
            <path d="M27-29C27-13 15-4 1-4c14-4 16-15 12-25 4-4 10-4 14 0Z" fill={color.belly} />
            <path d="M-19-20c9-13 25-9 28 3-9 8-22 8-28-3Z" fill={color.wing} />
            <path d="m27-39 12 5-12 4Z" fill="#F4B860" />
            <circle cx="16" cy="-38" r="2.8" fill="#12302C" />
          </>
        ) : (
          <path
            d="M-22-20c0-20 12-32 27-32 14 0 23 10 23 23C28-13 15-4 0-4c-8 0-13-1-17-4L-37 4l5-18c4-1 8-3 10-6Z"
            fill="rgba(255, 255, 255, 0.07)"
            stroke="#8CC6BC"
            strokeWidth="1.8"
            strokeDasharray="4.5 4.5"
            strokeLinejoin="round"
          />
        )}
      </g>
      <text y="-62" x="2" {...stylex.props(s.birdName, !isHere && s.birdNameQuiet)}>
        {firstName(friend.name)}
      </text>
    </g>
  );
}

interface BranchProps {
  joined: number;
  birds: Friend[];
  newest: string | null;
}

function Branch({joined, birds, newest}: BranchProps) {
  return (
    <svg
      viewBox="0 0 440 252"
      role="img"
      aria-label={\`\${joined} of 5 friends have joined\`}
      {...stylex.props(s.tree)}>
      <circle cx="352" cy="62" r="96" fill="#115C55" />
      <circle cx="352" cy="62" r="62" fill="#176A62" />
      <path d="M0 214c86-30 150-8 222-2 82 6 144-24 218-20v260H0Z" fill="#0A4640" />
      <path d="M-10 176C130 150 300 182 450 126" stroke="#8A5B3C" strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d="M-10 173C130 147 300 179 450 123" stroke="#A9744F" strokeWidth="3.5" fill="none" />
      <path d="M352 153c14 10 24 24 28 42" stroke="#8A5B3C" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M380 194c-10-2-17-8-19-18 11 1 18 8 19 18Z" fill="#2E8A78" />
      {BONUSES.map(bonus => {
        const {x, y} = branchPoint(SPOTS[bonus.at - 1]);
        const isWon = joined >= bonus.at;
        return (
          <g key={bonus.at} transform={\`translate(\${x} \${y})\`}>
            <path d="M0 4v22" stroke={isWon ? '#FFD062' : '#8CC6BC'} strokeWidth="1.8" />
            <rect
              x="-27"
              y="26"
              width="54"
              height="28"
              rx="9"
              fill={isWon ? '#FFD062' : '#0F5C55'}
              stroke={isWon ? '#FFD062' : '#8CC6BC'}
              strokeWidth="1.5"
            />
            <text y="45" {...stylex.props(s.tagText, !isWon && s.tagTextOff)}>
              +\${bonus.amount}
            </text>
          </g>
        );
      })}
      {SPOTS.map((spot, index) => (
        <PerchedBird
          key={spot}
          index={index}
          friend={birds[index]}
          isNew={birds[index]?.id === newest && newest !== null}
        />
      ))}
    </svg>
  );
}

// ============= CARD =============

export default function ReferralRewardsCard() {
  const [friends, setFriends] = useState(START);
  const [newest, setNewest] = useState<string | null>(null);
  const [moved, setMoved] = useState(0);
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(timer => window.clearTimeout(timer));
  }, []);

  const joined = friends.filter(friend => friend.status === 'joined').length;
  const birds = [
    ...friends.filter(friend => friend.status === 'joined'),
    ...friends.filter(friend => friend.status === 'invited' || friend.status === 'nudged'),
  ];
  const fromFriends = joined * PER_FRIEND;
  const ready = fromFriends + bonusFor(joined) - moved;
  const nextBonus = BONUSES.find(bonus => joined < bonus.at);

  let nextLine = 'You have both bonuses. New friends still pay $30.';
  if (nextBonus) {
    const left = nextBonus.at - joined;
    const who = ['One more friend', 'Two more friends', 'Three more friends'][left - 1];
    nextLine = \`\${who} and you get $\${nextBonus.amount} extra.\`;
  }

  const setStatus = (id: string, status: Status, note: string) =>
    setFriends(list => list.map(friend => (friend.id === id ? {...friend, status, note} : friend)));

  const nudge = (friend: Friend) => {
    setStatus(friend.id, 'nudged', 'Nudged just now');
    timers.current.push(
      window.setTimeout(() => {
        setStatus(friend.id, 'joined', 'Joined today');
        setNewest(friend.id);
      }, 1600),
    );
  };

  const copy = () => {
    void navigator.clipboard?.writeText(\`https://\${LINK}\`).catch(() => undefined);
    setIsCopied(true);
    timers.current.push(window.setTimeout(() => setIsCopied(false), 2000));
  };

  const invite = (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(address)) {
      setProblem('Enter a full email address.');
      return;
    }
    if (friends.some(friend => friend.id === address)) {
      setProblem('You already invited this person.');
      return;
    }
    const handle = address.split('@')[0].split(/[._+-]/)[0];
    const name = handle.charAt(0).toUpperCase() + handle.slice(1);
    setFriends(list => [...list, {id: address, name, status: 'invited', note: 'Invited just now'}]);
    setEmail('');
    setProblem('');
  };

  return (
    <main style={brandVars} {...stylex.props(s.stage)}>
      <article aria-label="Invite friends to Perch" {...stylex.props(s.card)}>
        <section {...stylex.props(s.panel)}>
          <div {...stylex.props(s.offer)}>
            <div {...stylex.props(s.brand)}>
              <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
                <rect width="28" height="28" rx="8" fill="#FFD062" />
                <path d="M7 14.5c0-4.4 3-7.2 6.8-7.2 3 0 5 1.6 5.8 3.8l3 1.2-2.8 1.3c-.4 3.6-3 5.6-6.4 5.6H7.6l2-2C8 16.7 7 16 7 14.5Z" fill="#0B4F49" />
                <path d="M4 22.3h20" stroke="#0B4F49" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              Perch
            </div>
            <h1 {...stylex.props(s.h1)}>
              Give $30,
              <br />
              get $30
            </h1>
            <p {...stylex.props(s.terms)}>
              When a friend opens a Perch account with your link, you both get paid.
            </p>
          </div>
          <Branch joined={joined} birds={birds} newest={newest} />
          <p role="status" {...stylex.props(s.next)}>
            {nextLine}
          </p>
        </section>

        <div {...stylex.props(s.details)}>
          <section aria-label="Your link">
            <h2 {...stylex.props(s.h2)}>Your link</h2>
            <button type="button" onClick={copy} aria-label="Copy your link" {...stylex.props(s.link)}>
              <span {...stylex.props(s.linkText)}>{LINK}</span>
              <span {...stylex.props(s.copy)}>
                <Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />
                {isCopied ? 'Copied' : 'Copy'}
              </span>
            </button>
            <form noValidate onSubmit={invite} {...stylex.props(s.invite)}>
              <div {...stylex.props(s.grow)}>
                <TextInput
                  label="Friend’s email"
                  isLabelHidden
                  type="email"
                  size="lg"
                  placeholder="Or type a friend’s email"
                  value={email}
                  onChange={value => {
                    setEmail(value);
                    setProblem('');
                  }}
                  status={problem ? {type: 'error', message: problem} : undefined}
                  controlStyle={{height: 40}}
                />
              </div>
              <Button label="Invite" type="submit" variant="secondary" size="lg" xstyle={s.tall} />
            </form>
          </section>

          <section aria-label="Your rewards" {...stylex.props(s.money)}>
            <div>
              <div {...stylex.props(s.label)}>Ready to use</div>
              <div {...stylex.props(s.amount)}>\${ready}</div>
            </div>
            <Button
              label={ready > 0 ? 'Move to checking' : 'All moved'}
              variant="primary"
              size="lg"
              xstyle={s.tall}
              isDisabled={ready === 0}
              onClick={() => setMoved(moved + ready)}
            />
            <dl {...stylex.props(s.sums)}>
              <div {...stylex.props(s.sum)}>
                <dt {...stylex.props(s.sumLabel)}>{joined} friends at $30</dt>
                <dd {...stylex.props(s.sumValue)}>\${fromFriends}</dd>
              </div>
              {BONUSES.map(bonus => {
                const isWon = joined >= bonus.at;
                return (
                  <div key={bonus.at} {...stylex.props(s.sum)}>
                    <dt {...stylex.props(s.sumLabel)}>{bonus.label}</dt>
                    <dd {...stylex.props(s.sumValue, !isWon && s.sumLater)}>
                      {isWon ? \`$\${bonus.amount}\` : \`$\${bonus.amount} when they join\`}
                    </dd>
                  </div>
                );
              })}
              {moved > 0 && (
                <div {...stylex.props(s.sum)}>
                  <dt {...stylex.props(s.sumLabel)}>Moved to checking</dt>
                  <dd {...stylex.props(s.sumValue)}>−\${moved}</dd>
                </div>
              )}
            </dl>
          </section>

          <section aria-label="Friends you invited">
            <h2 {...stylex.props(s.h2)}>Friends you invited</h2>
            <ul {...stylex.props(s.friends)}>
              {friends.map(friend => (
                <li key={friend.id} {...stylex.props(s.friend)}>
                  <span
                    aria-hidden="true"
                    {...stylex.props(
                      s.face,
                      friend.status === 'joined' && s.faceTint(featherFor(birds, friend)),
                    )}>
                    {friend.name
                      .split(' ')
                      .map(part => part[0])
                      .join('')}
                  </span>
                  <span {...stylex.props(s.grow)}>
                    <span {...stylex.props(s.name)}>{friend.name}</span>
                    <span {...stylex.props(s.note)}>{friend.note}</span>
                  </span>
                  {friend.status === 'joined' && <span {...stylex.props(s.earned)}>+$30</span>}
                  {friend.status === 'nudged' && (
                    <span {...stylex.props(s.waiting)}>
                      <Spinner size="sm" aria-label="Waiting for them to join" />
                    </span>
                  )}
                  {friend.status === 'invited' && (
                    <Button
                      label={\`Nudge \${firstName(friend.name)}\`}
                      variant="secondary"
                      onClick={() => nudge(friend)}
                    />
                  )}
                  {friend.status === 'expired' && (
                    <Button
                      label="Send again"
                      variant="secondary"
                      onClick={() => setStatus(friend.id, 'invited', 'Invited just now')}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </main>
  );
}
`;export{e as default};