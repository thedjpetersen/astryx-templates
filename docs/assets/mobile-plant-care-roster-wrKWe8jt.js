var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fernly, Plant Care Roster: twelve house plants on their shelves, looking the
 * way they feel.
 *
 * Frame: who is thirsty | the next seven days | four rooms, each a shelf with
 * three plants and what each one needs under it | a dock that waters all of them |
 * a sheet per plant.
 *
 * Thirst is counted from the day a plant was last watered against how often it
 * needs it. That number bends its leaves, dries their color and writes the line
 * under its pot. Picking a day ahead shows the shelves as they would be by then.
 * Watering straightens a plant up and starts its count again.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, and one water blue for everything you can do. Plants and
 * pots have their own colors, a little deeper in dark mode.
 *
 * Fixture policy: fixed on Thursday, June 18, 2026. No clock is read.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  DropletIcon,
  MinusIcon,
  PlusIcon,
  SunIcon,
  SunMediumIcon,
  CloudSunIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type Kind =
  | 'monstera'
  | 'snake'
  | 'fig'
  | 'basil'
  | 'mint'
  | 'pothos'
  | 'calathea'
  | 'fern'
  | 'lily'
  | 'cactus'
  | 'succulent'
  | 'orchid';

type Light = 'bright' | 'some' | 'low';

const LIGHTS: Record<Light, {name: string; icon: LucideIcon}> = {
  bright: {name: 'Lots of sun', icon: SunIcon},
  some: {name: 'Bright, out of the sun', icon: SunMediumIcon},
  low: {name: 'Fine in the shade', icon: CloudSunIcon},
};

interface Plant {
  id: Kind;
  name: string;
  species: string;
  room: string;
  /** Days between waterings. */
  every: number;
  /** Days since the last one, as of today. */
  since: number;
  light: Light;
  tip: string;
  pot: number;
}

const PLANTS: Plant[] = [
  {
    id: 'monstera',
    name: 'Otis',
    species: 'Monstera',
    room: 'Living room',
    every: 7,
    since: 7,
    light: 'some',
    pot: 0,
    tip: 'Wipe the leaves with a damp cloth once a month. They drink light.',
  },
  {
    id: 'snake',
    name: 'Vera',
    species: 'Snake plant',
    room: 'Living room',
    every: 14,
    since: 16,
    light: 'low',
    pot: 1,
    tip: 'Water the soil, not the leaves. It would rather be too dry than too wet.',
  },
  {
    id: 'fig',
    name: 'Figaro',
    species: 'Fiddle-leaf fig',
    room: 'Living room',
    every: 10,
    since: 4,
    light: 'bright',
    pot: 2,
    tip: 'Don’t move him. Give the pot a quarter turn each time you water.',
  },
  {
    id: 'basil',
    name: 'Basil',
    species: 'Basil',
    room: 'Kitchen',
    every: 2,
    since: 2,
    light: 'bright',
    pot: 1,
    tip: 'Pinch off the tops before they flower and it will keep growing.',
  },
  {
    id: 'pothos',
    name: 'Goldie',
    species: 'Golden pothos',
    room: 'Kitchen',
    every: 9,
    since: 3,
    light: 'low',
    pot: 3,
    tip: 'Cut a long vine below a leaf and put it in water to grow another one.',
  },
  {
    id: 'mint',
    name: 'Mint',
    species: 'Spearmint',
    room: 'Kitchen',
    every: 4,
    since: 2,
    light: 'some',
    pot: 0,
    tip: 'Keep it in its own pot. It takes over anything it shares.',
  },
  {
    id: 'calathea',
    name: 'Cleo',
    species: 'Calathea',
    room: 'Bedroom',
    every: 5,
    since: 5,
    light: 'low',
    pot: 2,
    tip: 'Tap water browns the edges. Rain water or filtered is kinder.',
  },
  {
    id: 'fern',
    name: 'Dolly',
    species: 'Boston fern',
    room: 'Bedroom',
    every: 3,
    since: 1,
    light: 'some',
    pot: 3,
    tip: 'She likes damp air. A tray of wet pebbles under the pot helps.',
  },
  {
    id: 'lily',
    name: 'Pearl',
    species: 'Peace lily',
    room: 'Bedroom',
    every: 6,
    since: 3,
    light: 'low',
    pot: 0,
    tip: 'She faints when thirsty and is back up an hour after a drink.',
  },
  {
    id: 'cactus',
    name: 'Spike',
    species: 'Column cactus',
    room: 'Study',
    every: 21,
    since: 9,
    light: 'bright',
    pot: 3,
    tip: 'Water less in winter, about every six weeks.',
  },
  {
    id: 'orchid',
    name: 'Iris',
    species: 'Moth orchid',
    room: 'Study',
    every: 8,
    since: 5,
    light: 'some',
    pot: 1,
    tip: 'Hold the pot under the tap for a minute, then let it drain.',
  },
  {
    id: 'succulent',
    name: 'Rosie',
    species: 'Echeveria',
    room: 'Study',
    every: 14,
    since: 6,
    light: 'bright',
    pot: 2,
    tip: 'Pour around the edge so no water sits in the middle.',
  },
];

const ROOMS = ['Living room', 'Kitchen', 'Bedroom', 'Study'];

const WEEK = [
  {short: 'Today', long: 'today', date: 18},
  {short: 'Fri', long: 'Friday', date: 19},
  {short: 'Sat', long: 'Saturday', date: 20},
  {short: 'Sun', long: 'Sunday', date: 21},
  {short: 'Mon', long: 'Monday', date: 22},
  {short: 'Tue', long: 'Tuesday', date: 23},
  {short: 'Wed', long: 'Wednesday', date: 24},
];

/** Days until water is needed. Zero is that day, less is late. */
function dueIn(plant: Plant, day: number): number {
  return plant.every - plant.since - day;
}

function days(count: number): string {
  return \`\${count} \${count === 1 ? 'day' : 'days'}\`;
}

function when(due: number): string {
  if (due < 0) return \`\${days(-due)} late\`;
  if (due === 0) return 'Thirsty';
  return \`In \${days(due)}\`;
}

/** Zero is fresh, one is flat on the soil. */
function droop(plant: Plant, day: number): number {
  const used = (plant.since + day) / plant.every;
  return Math.min(1, Math.max(0, (used - 0.72) / 0.5));
}

// ============= PLANTS =============

function leafColor(name: string, dry: number): string {
  return \`color-mix(in oklab, var(\${name}), var(--dry) \${Math.round(dry * 62)}%)\`;
}

/** Leaves are drawn growing up from 0,0, then turned. Thirst turns them further. */
function Leaf({
  x = 0,
  y = 0,
  turn,
  size = 1,
  dry,
  bend = 46,
  children,
}: {
  x?: number;
  y?: number;
  turn: number;
  size?: number;
  dry: number;
  bend?: number;
  children: ReactNode;
}) {
  const way = turn === 0 ? 0.5 : Math.sign(turn);
  return (
    <g
      {...stylex.props(p.leaf)}
      style={{
        transform: \`translate(\${x}px, \${y}px) rotate(\${turn + way * bend * dry}deg) scale(\${size})\`,
      }}>
      {children}
    </g>
  );
}

const OVAL = 'M0 0C-19 -12 -22 -42 0 -62C22 -42 19 -12 0 0Z';
const SWORD = 'M-6 0C-11 -32 -9 -72 0 -104C9 -72 11 -32 6 0Z';
const HEART = 'M0 2C-6 -6 -24 -8 -23 -24C-22 -36 -8 -40 0 -58C8 -40 22 -36 23 -24C24 -8 6 -6 0 2Z';

function Greenery({kind, dry}: {kind: Kind; dry: number}) {
  const a = leafColor('--leaf-a', dry);
  const b = leafColor('--leaf-b', dry);
  const c = leafColor('--leaf-c', dry);
  const vein = 'var(--vein)';
  switch (kind) {
    case 'snake':
      return (
        <>
          {[
            [-15, -17, 0.82, b],
            [15, 17, 0.86, b],
            [-6, -7, 1.02, a],
            [8, 8, 0.95, a],
            [0, 1, 1.12, c],
          ].map(([x, turn, size, fill], i) => (
            <Leaf
              key={i}
              x={x as number}
              turn={turn as number}
              size={size as number}
              dry={dry}
              bend={26}>
              <path d={SWORD} fill={fill as string} />
              <path
                d="M-5 -18Q0 -23 5 -18M-6 -36Q0 -41 6 -36M-6 -54Q0 -59 6 -54M-4 -72Q0 -77 4 -72"
                stroke={vein}
                strokeWidth="2.500"
                fill="none"
              />
            </Leaf>
          ))}
        </>
      );
    case 'monstera':
      return (
        <>
          {[
            [-60, 0.7, b, 38],
            [57, 0.72, b, 40],
            [-27, 0.9, a, 52],
            [29, 0.86, c, 50],
            [2, 1, a, 68],
          ].map(([turn, size, fill, reach], i) => (
            <Leaf key={i} turn={turn as number} dry={dry} bend={42}>
              <path d={\`M0 0V-\${reach}\`} stroke={c} strokeWidth="4" strokeLinecap="round" />
              <g transform={\`translate(0 -\${(reach as number) - 10}) scale(\${size})\`}>
                <path
                  d="M0 4C-8 -2 -26 0 -28 -14L-14 -16L-29 -23C-29 -31 -26 -36 -22 -40L-10 -31L-16 -45C-11 -51 -5 -55 0 -58C5 -55 11 -51 16 -45L10 -31L22 -40C26 -36 29 -31 29 -23L14 -16L28 -14C26 0 8 -2 0 4Z"
                  fill={fill as string}
                  stroke={fill as string}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M0 2V-50" stroke={vein} strokeWidth="2" strokeLinecap="round" />
              </g>
            </Leaf>
          ))}
        </>
      );
    case 'fig':
      return (
        <>
          <path
            d="M0 0C-2 -30 3 -60 0 -92"
            stroke="var(--bark)"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
          {[
            [-1, -38, -66, 0.62, b],
            [1, -46, 62, 0.66, b],
            [0, -62, -50, 0.74, a],
            [1, -70, 48, 0.72, c],
            [0, -84, -22, 0.76, a],
            [0, -88, 26, 0.74, b],
          ].map(([x, y, turn, size, fill], i) => (
            <Leaf
              key={i}
              x={x as number}
              y={y as number}
              turn={turn as number}
              size={size as number}
              dry={dry}
              bend={56}>
              <path
                d="M0 0C-12 -10 -14 -22 -22 -34C-30 -50 -14 -64 0 -64C14 -64 30 -50 22 -34C14 -22 12 -10 0 0Z"
                fill={fill as string}
              />
              <path
                d="M0 0V-56M0 -26L-12 -36M0 -26L12 -36"
                stroke={vein}
                strokeWidth="2"
                fill="none"
              />
            </Leaf>
          ))}
        </>
      );
    case 'basil':
    case 'mint': {
      const isMint = kind === 'mint';
      return (
        <>
          {[
            [-34, 40, b],
            [34, 42, b],
            [-13, 56, a],
            [15, 58, c],
          ].map(([turn, reach, fill], i) => (
            <Leaf key={i} turn={turn as number} dry={dry} bend={50}>
              <path d={\`M0 0V-\${reach}\`} stroke={c} strokeWidth="3.500" strokeLinecap="round" />
              {[0.45, 0.72, 1].map(at => (
                <g key={at} transform={\`translate(0 -\${(reach as number) * at})\`}>
                  {[-62, 62].map(side => (
                    <path
                      key={side}
                      d={
                        isMint
                          ? 'M0 0L-7 -7L-5 -10L-9 -15L-5 -18L0 -27L5 -18L9 -15L5 -10L7 -7Z'
                          : 'M0 0C-14 -6 -13 -24 0 -30C13 -24 14 -6 0 0Z'
                      }
                      transform={\`rotate(\${side})\`}
                      fill={fill as string}
                      stroke={fill as string}
                      strokeWidth="1.500"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              ))}
              <path
                d={
                  isMint
                    ? 'M0 0L-6 -7L-7 -14L0 -26L7 -14L6 -7Z'
                    : 'M0 0C-13 -6 -12 -22 0 -28C12 -22 13 -6 0 0Z'
                }
                transform={\`translate(0 -\${reach})\`}
                fill={a}
              />
            </Leaf>
          ))}
        </>
      );
    }
    case 'pothos':
      return (
        <>
          {[
            [-40, 0.68, b],
            [38, 0.7, b],
            [-14, 0.8, a],
            [16, 0.78, c],
          ].map(([turn, size, fill], i) => (
            <Leaf key={i} turn={turn as number} size={size as number} dry={dry} bend={40}>
              <path d={HEART} fill={fill as string} transform="translate(0 -12)" />
              <path d="M0 0V-52" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
            </Leaf>
          ))}
          <path
            d="M-22 -2C-40 -2 -40 16 -36 34M20 -2C42 0 38 20 41 42"
            stroke={c}
            strokeWidth="3.500"
            fill="none"
            strokeLinecap="round"
          />
          {[
            [-39, 10, 210, 0.4],
            [-35, 24, 150, 0.4],
            [-36, 34, 184, 0.44],
            [38, 12, 150, 0.42],
            [39, 26, 212, 0.4],
            [41, 42, 176, 0.46],
          ].map(([x, y, turn, size], i) => (
            <g key={i} transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${size})\`}>
              <path d={HEART} fill={i % 2 ? a : b} />
              <path d="M0 0V-44" stroke="var(--gold)" strokeWidth="5" strokeLinecap="round" />
            </g>
          ))}
        </>
      );
    case 'calathea':
      return (
        <>
          {[
            [-58, 0.92, b],
            [56, 0.94, b],
            [-30, 1.12, a],
            [32, 1.1, a],
            [0, 1.26, c],
          ].map(([turn, size, fill], i) => (
            <Leaf key={i} turn={turn as number} size={size as number} dry={dry} bend={44}>
              <path d="M0 0V-22" stroke="var(--wine)" strokeWidth="3.500" />
              <g transform="translate(0 -14)">
                <path d={OVAL} fill={fill as string} />
                <path
                  d="M0 -4V-56M0 -16L-11 -24M0 -16L11 -24M0 -28L-13 -36M0 -28L13 -36M0 -40L-9 -47M0 -40L9 -47"
                  stroke="var(--mint)"
                  strokeWidth="2.600"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            </Leaf>
          ))}
        </>
      );
    case 'fern':
      return (
        <>
          {[-84, -58, -34, -12, 12, 34, 58, 84].map((turn, i) => {
            const bow = Math.sign(turn) * 16;
            const reach = 82 - Math.abs(turn) * 0.24;
            const curve = \`M0 0C0 -\${reach * 0.5} \${bow * 0.3} -\${reach * 0.8} \${bow} -\${reach}\`;
            return (
              <Leaf key={turn} turn={turn * 0.86} dry={dry} bend={34}>
                <path
                  d={curve}
                  stroke={i % 2 ? a : b}
                  strokeWidth="15"
                  strokeDasharray="3.600 2.600"
                  fill="none"
                />
                <path d={curve} stroke={c} strokeWidth="2.500" strokeLinecap="round" fill="none" />
              </Leaf>
            );
          })}
        </>
      );
    case 'lily':
      return (
        <>
          {[-54, 52, -28, 30, 2].map((turn, i) => (
            <Leaf key={turn} turn={turn} size={i > 1 ? 1.16 : 1} dry={dry} bend={52}>
              <path d="M0 0C-9 -16 -14 -46 0 -74C14 -46 9 -16 0 0Z" fill={[b, b, a, c, a][i]} />
              <path d="M0 -4V-62" stroke={vein} strokeWidth="2" strokeLinecap="round" />
            </Leaf>
          ))}
          {[-11, 14].map((turn, i) => (
            <Leaf key={turn} turn={turn} dry={dry} bend={60}>
              <path d={\`M0 0V-\${88 + i * 12}\`} stroke={c} strokeWidth="3" strokeLinecap="round" />
              <g transform={\`translate(0 -\${84 + i * 12})\`}>
                <path
                  d="M0 6C-17 -4 -13 -24 3 -34C15 -22 14 -4 0 6Z"
                  fill="var(--petal)"
                  stroke="var(--petal-line)"
                  strokeWidth="1.500"
                />
                <path d="M1 0V-16" stroke="var(--gold)" strokeWidth="5" strokeLinecap="round" />
              </g>
            </Leaf>
          ))}
        </>
      );
    case 'cactus':
      return (
        <Leaf turn={0} dry={dry} bend={12}>
          <path
            d="M-14 -46H-22Q-30 -46 -30 -56V-66"
            stroke={b}
            strokeWidth="15"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M14 -34H20Q29 -34 29 -46V-52"
            stroke={b}
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <rect x="-16" y="-104" width="32" height="108" rx="16" fill={a} />
          <path
            d="M-7 -92V-2M7 -92V-2M0 -98V-2"
            stroke={c}
            strokeWidth="2.500"
            strokeLinecap="round"
          />
          <path
            d="M-13 -80h.1M13 -72h.1M-13 -58h.1M13 -52h.1M-13 -26h.1M13 -18h.1M0 -84h.1M0 -62h.1M0 -40h.1M0 -20h.1M-31 -62h.1M30 -48h.1"
            stroke="var(--petal)"
            strokeWidth="3.600"
            strokeLinecap="round"
          />
          <g transform="translate(2 -106)" fill="var(--bloom)">
            <circle cx="-6" cy="0" r="5" />
            <circle cx="6" cy="0" r="5" />
            <circle cx="0" cy="-6" r="5" />
            <circle r="3" fill="var(--gold)" />
          </g>
        </Leaf>
      );
    case 'succulent':
      return (
        <g transform="translate(0 4)">
          {[
            [-78, 1, b],
            [78, 1, b],
            [-54, 1.06, a],
            [54, 1.06, a],
            [-28, 1.04, b],
            [28, 1.04, b],
            [0, 1.02, a],
            [-40, 0.74, c],
            [40, 0.74, c],
            [-14, 0.76, a],
            [14, 0.76, a],
            [0, 0.52, c],
          ].map(([turn, size, fill], i) => (
            <Leaf key={i} turn={turn as number} size={size as number} dry={dry} bend={14}>
              <path
                d="M0 0C-16 -10 -15 -34 0 -48C15 -34 16 -10 0 0Z"
                fill={fill as string}
                stroke="var(--wall)"
                strokeWidth="1.500"
              />
              <path d="M-3.500 -43L0 -48L3.500 -43Z" fill="var(--bloom)" />
            </Leaf>
          ))}
        </g>
      );
    case 'orchid':
      return (
        <>
          {[-70, 66, -38, 36].map((turn, i) => (
            <Leaf key={turn} turn={turn} size={0.78} dry={dry} bend={26}>
              <path d={OVAL} fill={i > 1 ? a : b} />
            </Leaf>
          ))}
          <Leaf turn={-4} dry={dry} bend={32}>
            <path
              d="M0 0C-4 -40 -6 -76 8 -100C18 -114 34 -114 42 -104"
              stroke={c}
              strokeWidth="3.500"
              fill="none"
              strokeLinecap="round"
            />
            {[
              [-3, -66, 0.8],
              [4, -92, 0.9],
              [22, -110, 1],
              [41, -100, 0.86],
            ].map(([x, y, size]) => (
              <g key={x} transform={\`translate(\${x} \${y}) scale(\${size})\`}>
                <g fill="var(--bloom)">
                  {[0, 72, 144, 216, 288].map(turn => (
                    <ellipse
                      key={turn}
                      cx="0"
                      cy="-8"
                      rx="6"
                      ry="8"
                      transform={\`rotate(\${turn})\`}
                    />
                  ))}
                </g>
                <circle r="4" fill="var(--wine)" />
                <circle cy="1.500" r="1.800" fill="var(--gold)" />
              </g>
            ))}
          </Leaf>
        </>
      );
  }
}

function Pot({look}: {look: number}) {
  const main = \`var(--pot-\${look})\`;
  const edge = \`var(--pot-\${look}-edge)\`;
  if (look === 0) {
    return (
      <>
        <path d="M-27 0H27L21 44Q20 50 14 50H-14Q-20 50 -21 44Z" fill={main} />
        <rect x="-31" y="-6" width="62" height="13" rx="4" fill={edge} />
      </>
    );
  }
  if (look === 1) {
    return (
      <>
        <rect x="-28" y="-5" width="56" height="55" rx="9" fill={main} />
        <path d="M-28 15H28M-28 24H28" stroke={edge} strokeWidth="4" />
      </>
    );
  }
  if (look === 2) {
    return (
      <>
        <path d="M-24 -5H24C36 8 34 50 16 50H-16C-34 50 -36 8 -24 -5Z" fill={main} />
        <path
          d="M-31 18L-20 26L-10 18L0 26L10 18L20 26L31 18"
          stroke={edge}
          strokeWidth="4"
          fill="none"
          strokeLinejoin="round"
        />
      </>
    );
  }
  return (
    <>
      <path d="M-29 -5H29V10C29 32 20 42 12 42H-12C-20 42 -29 32 -29 10Z" fill={main} />
      <path d="M-14 42L-18 50M14 42L18 50" stroke={edge} strokeWidth="5" strokeLinecap="round" />
      <path d="M-29 4H29" stroke={edge} strokeWidth="4" />
    </>
  );
}

function PlantArt({plant, dry, watered}: {plant: Plant; dry: number; watered: number}) {
  return (
    <svg viewBox="-60 -122 120 172" aria-hidden="true" {...stylex.props(p.art)}>
      <ellipse cx="0" cy="-3" rx="24" ry="5" fill={dry > 0.4 ? 'var(--soil-dry)' : 'var(--soil)'} />
      {plant.id !== 'pothos' && (
        <g transform="translate(0 -2)">
          <Greenery kind={plant.id} dry={dry} />
        </g>
      )}
      <Pot look={plant.pot} />
      {plant.id === 'pothos' && (
        <g transform="translate(0 -4)">
          <Greenery kind={plant.id} dry={dry} />
        </g>
      )}
      {watered > 0 && (
        <g key={watered} fill="var(--color-accent)">
          {[-22, -8, 6, 20].map((x, i) => (
            <path
              key={x}
              d="M0 -7C4 -2 5 1 5 3A5 5 0 0 1 -5 3C-5 1 -4 -2 0 -7Z"
              {...stylex.props(p.drop)}
              style={{'--x': \`\${x}px\`, animationDelay: \`\${i * 70}ms\`} as CSSProperties}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #101411)',
  '--color-background-body': 'light-dark(#E8EDE6, #080A08)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B211C)',
  '--color-accent': 'light-dark(#14679E, #86CBF5)',
  '--color-text-accent': 'light-dark(#14679E, #86CBF5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04263B)',
  '--color-accent-muted': 'light-dark(#E1EFF8, #17303F)',
  '--toast-text': 'light-dark(#FFFFFF, #121612)',
  '--wall': 'light-dark(#EFF3EA, #1A211B)',
  '--wood': 'light-dark(#D4A572, #7A5838)',
  '--wood-front': 'light-dark(#B98653, #5C4028)',
  '--leaf-a': 'light-dark(#3E8E4F, #4F9E5D)',
  '--leaf-b': 'light-dark(#2C7142, #3A7F4C)',
  '--leaf-c': 'light-dark(#5BA658, #69B165)',
  '--dry': 'light-dark(#C3A24A, #A98A3C)',
  '--vein': 'light-dark(#A5D08C, #A5D08C)',
  '--mint': 'light-dark(#CBE8B4, #C4E2AC)',
  '--gold': 'light-dark(#F0CB55, #E8C24B)',
  '--wine': 'light-dark(#8C2F55, #A8446B)',
  '--bloom': 'light-dark(#EE7FA6, #EA86AA)',
  '--petal': 'light-dark(#FFFFFF, #F3F5EE)',
  '--petal-line': 'light-dark(#CBD8C2, #B7C6AE)',
  '--bark': 'light-dark(#8A6544, #8F6A49)',
  '--soil': 'light-dark(#4A3527, #2E2119)',
  '--soil-dry': 'light-dark(#A98C6C, #7B634B)',
  '--pot-0': 'light-dark(#D9724B, #C2633F)',
  '--pot-0-edge': 'light-dark(#C25F39, #A95230)',
  '--pot-1': 'light-dark(#F7F5EE, #CFCDC2)',
  '--pot-1-edge': 'light-dark(#5C86B8, #4C75A6)',
  '--pot-2': 'light-dark(#3F6F87, #4C7E97)',
  '--pot-2-edge': 'light-dark(#F0CB55, #E8C24B)',
  '--pot-3': 'light-dark(#EDBE62, #D3A64E)',
  '--pot-3-edge': 'light-dark(#C48F37, #A87A2D)',
  '--late': 'light-dark(#B03A1E, #FF9E82)',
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
  dock: {
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(16px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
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
  block: {display: 'block'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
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
  round: {width: '44px', height: '44px', flexShrink: 0},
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

const p = stylex.create({
  art: {display: 'block', width: '100%', overflow: 'visible'},
  leaf: {
    transitionProperty: 'transform',
    transitionDuration: {default: '900ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)',
  },
  drop: {
    opacity: 0,
    animationName: stylex.keyframes({
      '0%': {transform: 'translate(var(--x), -120px)', opacity: 0},
      '25%': {opacity: 1},
      '80%': {opacity: 1},
      '100%': {transform: 'translate(var(--x), -8px)', opacity: 0},
    }),
    animationDuration: '620ms',
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
    display: {default: 'inline', '@media (prefers-reduced-motion: reduce)': 'none'},
  },
});

const s = stylex.create({
  top: {paddingBlockStart: '22px', minHeight: '108px'},
  week: {
    display: 'grid',
    gridTemplateColumns: '1.25fr repeat(6, 1fr)',
    gap: '4px',
    marginInline: '-6px',
  },
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    height: '64px',
    borderRadius: '18px',
    fontSize: '14px',
    lineHeight: '19px',
    fontWeight: 600,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  dayOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  drops: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    minHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-accent)',
  },
  dropsOn: {color: 'var(--color-on-accent)'},
  room: {marginBlockStart: '22px'},
  wall: {
    position: 'relative',
    marginBlockStart: '10px',
    paddingBlockStart: '14px',
    borderRadius: '24px',
    backgroundColor: 'var(--wall)',
    overflow: 'hidden',
  },
  trio: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)'},
  plank: {
    height: '16px',
    marginBlockStart: '-3px',
    backgroundColor: 'var(--wood)',
    borderBlockEndWidth: '7px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--wood-front)',
  },
  spot: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center'},
  plant: {
    display: 'block',
    width: '100%',
    paddingInline: '8px',
    borderRadius: '18px',
    outlineOffset: '-4px',
  },
  water: {
    position: 'absolute',
    insetBlockStart: '-6px',
    insetInlineEnd: '4px',
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
  },
  waterDot: {
    display: 'grid',
    placeItems: 'center',
    width: '34px',
    height: '34px',
    borderRadius: '17px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    boxShadow: '0 0 0 3px var(--wall)',
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingBlock: '10px 14px',
    textAlign: 'center',
  },
  thirsty: {color: 'var(--color-text-accent)', fontWeight: 600},
  late: {color: 'var(--late)', fontWeight: 600},
  portrait: {
    display: 'flex',
    justifyContent: 'center',
    marginInline: '-4px',
    paddingBlockStart: '14px',
    borderRadius: '24px',
    backgroundColor: 'var(--wall)',
    overflow: 'hidden',
  },
  portraitArt: {width: '150px', marginBlockEnd: '-3px'},
  fact: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '56px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  every: {minWidth: '64px', textAlign: 'center'},
});

// ============= PAGE =============

export default function MobilePlantCareRoster() {
  const [plants, setPlants] = useState(PLANTS);
  const [day, setDay] = useState(0);
  const [openId, setOpenId] = useState<Kind>('monstera');
  const [isOpen, setIsOpen] = useState(false);
  /** Counts waterings per plant, so each one plays its drops once. */
  const [poured, setPoured] = useState<Partial<Record<Kind, number>>>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const due = plants.filter(plant => dueIn(plant, day) <= 0);
  const opened = plants.find(plant => plant.id === openId)!;
  const openDue = dueIn(opened, 0);
  const next = Math.min(...plants.map(plant => dueIn(plant, 0)));
  const nextNames = plants.filter(plant => dueIn(plant, 0) === next).map(plant => plant.name);

  const water = (ids: Kind[]) => {
    const before = plants;
    setPlants(plants.map(plant => (ids.includes(plant.id) ? {...plant, since: 0} : plant)));
    setPoured(now => ({
      ...now,
      ...Object.fromEntries(ids.map(id => [id, (now[id] ?? 0) + 1])),
    }));
    const one = plants.find(plant => plant.id === ids[0])!;
    setToast(now => ({
      id: (now?.id ?? 0) + 1,
      text: ids.length === 1 ? \`\${one.name} is watered\` : \`All \${ids.length} are watered\`,
      undo: () => {
        setPlants(before);
        setPoured({});
      },
    }));
  };
  const setEvery = (every: number) =>
    setPlants(plants.map(plant => (plant.id === openId ? {...plant, every} : plant)));

  const headline =
    day === 0
      ? due.length === 0
        ? 'Everyone’s happy'
        : \`\${due.length} \${due.length === 1 ? 'plant is' : 'plants are'} thirsty\`
      : due.length === 0
        ? \`All fine until \${WEEK[day].long}\`
        : \`By \${WEEK[day].long}, \${due.length} will be thirsty\`;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <header {...stylex.props(s.top)} aria-live="polite">
            <Heading level={1} xstyle={shell.h1}>
              {headline}
            </Heading>
            <p {...stylex.props(shell.body)}>
              {day > 0
                ? 'If nobody waters them before then.'
                : due.length > 0
                  ? 'Thursday, June 18'
                  : \`Next is \${nextNames.length > 2 ? \`\${nextNames.length} plants\` : nextNames.join(' and ')}, in \${days(next)}.\`}
            </p>
          </header>

          <div role="group" aria-label="Look ahead" {...stylex.props(s.week)}>
            {WEEK.map((each, i) => {
              const fresh = plants.filter(plant =>
                i === 0 ? dueIn(plant, 0) <= 0 : dueIn(plant, i) === 0,
              ).length;
              return (
                <button
                  key={each.short}
                  type="button"
                  aria-pressed={day === i}
                  aria-label={\`\${each.long === 'today' ? 'Today' : each.long}, June \${each.date}, \${fresh} to water\`}
                  onClick={() => setDay(i)}
                  {...stylex.props(shell.tap, s.day, day === i && s.dayOn)}>
                  {each.short}
                  <span {...stylex.props(s.drops, day === i && s.dropsOn)}>
                    {fresh > 0 && (
                      <>
                        <Icon icon={DropletIcon} size="xsm" fill="currentColor" />
                        {fresh}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {ROOMS.map(room => (
            <section key={room} {...stylex.props(s.room)}>
              <Heading level={2} xstyle={shell.h2}>
                {room}
              </Heading>
              <div {...stylex.props(s.wall)}>
                <div {...stylex.props(s.trio)}>
                  {plants
                    .filter(plant => plant.room === room)
                    .map(plant => (
                      <div key={plant.id} {...stylex.props(s.spot)}>
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          aria-label={\`\${plant.name}, \${plant.species}. \${when(dueIn(plant, day))}\`}
                          onClick={() => {
                            setOpenId(plant.id);
                            setIsOpen(true);
                          }}
                          {...stylex.props(shell.tap, s.plant)}>
                          <PlantArt
                            plant={plant}
                            dry={droop(plant, day)}
                            watered={poured[plant.id] ?? 0}
                          />
                        </button>
                        {day === 0 && dueIn(plant, 0) <= 0 && (
                          <button
                            type="button"
                            aria-label={\`Water \${plant.name}\`}
                            onClick={() => water([plant.id])}
                            {...stylex.props(shell.tap, s.water)}>
                            <span {...stylex.props(s.waterDot)}>
                              <Icon icon={DropletIcon} size="sm" fill="currentColor" />
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                </div>
                <div {...stylex.props(s.plank)} />
                <div {...stylex.props(s.trio)}>
                  {plants
                    .filter(plant => plant.room === room)
                    .map(plant => {
                      const left = dueIn(plant, day);
                      return (
                        <div key={plant.id} {...stylex.props(s.label)}>
                          <span {...stylex.props(shell.strong)}>{plant.name}</span>
                          <span
                            {...stylex.props(
                              shell.note,
                              left === 0 && s.thirsty,
                              left < 0 && s.late,
                            )}>
                            {when(left)}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </section>
          ))}
        </main>

        {(day > 0 || due.length > 0) && (
          <div {...stylex.props(shell.dock)}>
            {day > 0 ? (
              <Button
                label="Back to today"
                width="100%"
                xstyle={shell.cta}
                onClick={() => setDay(0)}
              />
            ) : (
              <Button
                label={due.length === 1 ? \`Water \${due[0].name}\` : \`Water all \${due.length}\`}
                variant="primary"
                width="100%"
                icon={<Icon icon={DropletIcon} size="sm" fill="currentColor" />}
                xstyle={shell.cta}
                onClick={() => water(due.map(plant => plant.id))}
              />
            )}
          </div>
        )}
        <Toast
          message={toast}
          bottom={day > 0 || due.length > 0 ? 94 : 20}
          onClose={() => setToast(null)}
        />
      </div>

      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        label={opened.name}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)} style={{gap: 16}}>
          <div>
            <div {...stylex.props(s.portrait)}>
              <span {...stylex.props(s.portraitArt)}>
                <PlantArt plant={opened} dry={droop(opened, 0)} watered={poured[openId] ?? 0} />
              </span>
            </div>
            <div {...stylex.props(s.plank)} style={{borderRadius: '0 0 6px 6px'}} />
          </div>
          <div>
            <Heading level={2} xstyle={shell.h1}>
              {opened.name}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {opened.species}, {opened.room.toLowerCase()}
            </p>
          </div>
          <p {...stylex.props(shell.body)}>{opened.tip}</p>
          <div>
            <div {...stylex.props(s.fact)}>
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong, shell.block)}>Water every</span>
                <span {...stylex.props(shell.note, shell.block)}>
                  {opened.since === 0 ? 'Watered today' : \`Last watered \${days(opened.since)} ago\`}
                </span>
              </span>
              <IconButton
                label="More often"
                variant="ghost"
                isDisabled={opened.every <= 1}
                icon={<Icon icon={MinusIcon} size="md" />}
                onClick={() => setEvery(opened.every - 1)}
                xstyle={shell.round}
              />
              <span aria-live="polite" {...stylex.props(shell.strong, shell.tabular, s.every)}>
                {days(opened.every)}
              </span>
              <IconButton
                label="Less often"
                variant="ghost"
                isDisabled={opened.every >= 45}
                icon={<Icon icon={PlusIcon} size="md" />}
                onClick={() => setEvery(opened.every + 1)}
                xstyle={shell.round}
              />
            </div>
            <div {...stylex.props(s.fact)}>
              <span {...stylex.props(shell.strong, shell.grow)}>{LIGHTS[opened.light].name}</span>
              <Icon icon={LIGHTS[opened.light].icon} size="md" color="secondary" />
            </div>
          </div>
          <Button
            label={
              opened.since === 0
                ? 'Watered today'
                : openDue > 0
                  ? \`Water \${days(openDue)} early\`
                  : \`Water \${opened.name}\`
            }
            variant={openDue > 0 ? 'secondary' : 'primary'}
            isDisabled={opened.since === 0}
            width="100%"
            icon={<Icon icon={DropletIcon} size="sm" fill="currentColor" />}
            xstyle={shell.cta}
            onClick={() => water([openId])}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};