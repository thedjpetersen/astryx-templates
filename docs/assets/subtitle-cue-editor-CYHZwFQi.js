var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Subtitle Cue Editor: time and word captions for a one minute interview.
 *
 * Frame: LayoutHeader 52 (file, language, problems, Export) | monitor with
 * live captions and transport | cue list 500 with the open cue edited in
 * place | 212px timeline: shots 34, cues 46, waveform 72.
 *
 * Every rule is checked as you type or drag: 17 characters a second is
 * comfortable and 20 is the limit, 42 characters fit a line, two lines fit a
 * cue, and cues need 80 ms between them. Each broken rule comes with a fix.
 *
 * Keyboard: Space plays, Up and Down change cue, I and O set the start and end
 * to the playhead, S splits there, N goes to the next problem, Cmd or
 * Ctrl + Z undoes.
 *
 * Responsive contract:
 * - >=1100px: monitor beside the list, timeline full width below.
 * - 760 to 1099px: same, list 400.
 * - <760px: monitor, timeline, then the list scrolls. The timeline drops its
 *   shot row.
 *
 * Color policy: monitor and shot frames are picture and stay dark. Speaker
 * and status colors come in light and dark pairs.
 *
 * Fixture policy: fixed cues in three languages. No clocks, no network.
 */

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckCheckIcon,
  MergeIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  SearchIcon,
  SearchXIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SplitIcon,
  Trash2Icon,
  Undo2Icon,
  ZoomInIcon,
} from 'lucide-react';

// ============= FOOTAGE =============
// Two interview setups and one cutaway, drawn once as SVG symbols. Literal
// color on purpose: this is picture, not chrome.

const BULBS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

function Footage() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="or-hall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b1620" />
          <stop offset="0.55" stopColor="#24101a" />
          <stop offset="1" stopColor="#0d070d" />
        </linearGradient>
        <radialGradient id="or-lamp">
          <stop offset="0" stopColor="#ffe6b0" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#ffb660" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ff8a3c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="or-skinA" x1="0" y1="0" x2="1" y2="0.1">
          <stop offset="0" stopColor="#3f2218" />
          <stop offset="0.5" stopColor="#744330" />
          <stop offset="1" stopColor="#ad7350" />
        </linearGradient>
        <linearGradient id="or-skinM" x1="1" y1="0" x2="0" y2="0.1">
          <stop offset="0" stopColor="#8f5a45" />
          <stop offset="0.5" stopColor="#cf9676" />
          <stop offset="1" stopColor="#f3c7a4" />
        </linearGradient>
        <linearGradient id="or-shirt" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1c3b3c" />
          <stop offset="1" stopColor="#4d8a80" />
        </linearGradient>
        <linearGradient id="or-blouse" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#6d3a26" />
          <stop offset="1" stopColor="#d98a52" />
        </linearGradient>
        <linearGradient id="or-hair" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#1c1214" />
          <stop offset="1" stopColor="#5b3426" />
        </linearGradient>
        <linearGradient id="or-booth" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38474f" />
          <stop offset="1" stopColor="#12181d" />
        </linearGradient>
        <linearGradient id="or-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101a35" />
          <stop offset="0.7" stopColor="#3a3560" />
          <stop offset="1" stopColor="#7c4f6c" />
        </linearGradient>
        <filter id="or-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>

        <symbol id="shot-andre" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#or-hall)" />
          <g filter="url(#or-soft)">
            {[0, 1, 2, 3].map(row => (
              <g key={row}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                  <path
                    key={i}
                    d={\`M\${i * (58 + row * 12) - 30 - row * 40} \${170 + row * 44}v\${-14 - row * 5}q0-14 14-14h\${22 + row * 7}q14 0 14 14v\${60 + row * 8}h\${-50 - row * 7}z\`}
                    fill={['#5a1b27', '#6f2230', '#84293a', '#5d1c29'][row]}
                  />
                ))}
              </g>
            ))}
          </g>
          <circle cx="86" cy="76" r="120" fill="url(#or-lamp)" />
          <circle cx="250" cy="58" r="70" fill="url(#or-lamp)" opacity="0.7" />
          <circle cx="588" cy="60" r="96" fill="url(#or-lamp)" opacity="0.8" />
          <path
            d="M232 360c4-58 34-82 82-94l48-14h60l46 16c50 14 76 38 82 92z"
            fill="url(#or-shirt)"
          />
          <path d="M352 250l40 34 42-34 14 10-34 44-22-18-24 18-30-44z" fill="#6ba598" />
          <path d="M392 288v72" stroke="#16302f" strokeWidth="3" />
          <path d="M360 206h66v42c-10 18-22 26-34 26s-24-8-32-24z" fill="#5a3224" />
          <path d="M360 222c22 18 44 20 66 2v14c-22 18-44 16-66 0z" fill="#2a1410" opacity="0.6" />
          <path
            d="M328 136c-9-4-16 4-14 16s10 24 20 20zM458 136c9-4 16 4 14 16s-10 24-20 20z"
            fill="#6d3f2c"
          />
          <path
            d="M330 122c0-46 26-72 63-72s63 26 63 72c0 58-26 104-63 104s-63-46-63-104z"
            fill="url(#or-skinA)"
          />
          <path
            d="M330 122c0-46 26-72 63-72-28 24-32 62-28 98 3 34 12 62 28 78-37 0-63-46-63-104z"
            fill="#1d0d0a"
            opacity="0.4"
          />
          <path
            d="M328 118c-4-52 26-80 65-80s69 28 65 80c-5-16-9-28-18-36-30-10-64-10-94 0-9 8-13 20-18 36z"
            fill="#120b0c"
          />
          <path
            d="M338 164c4 38 26 62 55 62s51-24 55-62c-6 14-12 22-20 26-10-6-22-8-35-8s-25 2-35 8c-8-4-14-12-20-26z"
            fill="#160d0d"
            opacity="0.85"
          />
          <path d="M370 192c15-6 31-6 46 0-12 10-34 10-46 0z" fill="#7c3a33" />
          <path d="M376 193c10-3 24-3 34 0-9 4-25 4-34 0z" fill="#f2e2d4" />
          <path
            d="M393 130c-3 18-13 26-11 33 4 5 17 6 23 0"
            fill="none"
            stroke="#3a1f16"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M351 118c9-7 20-7 28-1M407 117c9-6 20-6 28 1"
            fill="none"
            stroke="#120b0c"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M354 132c7-6 17-6 24 0-8 5-17 5-24 0zM409 132c7-6 17-6 24 0-8 5-17 5-24 0z"
            fill="#efe0d0"
          />
          <circle cx="365" cy="132" r="3.8" fill="#1a0f0c" />
          <circle cx="420" cy="132" r="3.8" fill="#1a0f0c" />
          <path
            d="M340 136a24 19 0 1 0 50 0 24 19 0 1 0-50 0zM396 136a24 19 0 1 0 50 0 24 19 0 1 0-50 0zM390 132q3-3 6 0"
            fill="none"
            stroke="#c9a15a"
            strokeWidth="2.6"
          />
          <path
            d="M456 126c2 38-10 74-34 94M470 268c42 14 62 34 74 78"
            fill="none"
            stroke="#ffcf8c"
            strokeWidth="2.6"
            opacity="0.7"
            strokeLinecap="round"
          />
        </symbol>

        <symbol id="shot-mara" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#or-booth)" />
          <g filter="url(#or-soft)">
            <path d="M412 124h150v120H412z" fill="#5f737c" />
            <circle cx="450" cy="84" r="44" fill="#26343b" stroke="#8fa3aa" strokeWidth="7" />
            <circle cx="548" cy="84" r="44" fill="#26343b" stroke="#8fa3aa" strokeWidth="7" />
            <path d="M562 160h50v36h-50z" fill="#8fa3aa" />
            <path d="M470 244h36v116h-36z" fill="#3f4f57" />
            <circle cx="486" cy="184" r="26" fill="#ffcf7a" />
            <path d="M20 40h90v250H20z" fill="#2a363d" />
            {[0, 1, 2, 3, 4].map(i => (
              <circle key={i} cx={66} cy={72 + i * 46} r="18" fill="#7a8b92" />
            ))}
          </g>
          <circle cx="486" cy="184" r="150" fill="url(#or-lamp)" opacity="0.75" />
          <path
            d="M156 122c-4-62 34-92 84-92 54 0 88 32 86 96-1 50 8 84 24 116-20 22-60 26-110 26s-88-6-104-28c16-32 22-70 20-118z"
            fill="url(#or-hair)"
          />
          <path
            d="M86 360c4-54 30-80 76-92l46-14h64l46 16c46 14 70 38 74 90z"
            fill="url(#or-blouse)"
          />
          <path
            d="M206 254c10 34 58 34 70 0l10 4c-12 50-78 50-90 0z"
            fill="#f2c69a"
            opacity="0.55"
          />
          <path d="M210 200h60v46c-8 18-20 24-30 24s-24-6-30-22z" fill="#b57a5e" />
          <path d="M210 216c20 18 40 20 60 2v14c-20 18-40 16-60 0z" fill="#6b3c2c" opacity="0.6" />
          <path
            d="M184 124c0-44 22-68 56-68s56 24 56 68c0 54-24 98-56 98s-56-44-56-98z"
            fill="url(#or-skinM)"
          />
          <path
            d="M296 124c0-44-22-68-56-68 26 24 30 60 26 94-3 34-12 58-26 72 32 0 56-44 56-98z"
            fill="#5a2d22"
            opacity="0.32"
          />
          <path
            d="M180 132c-4-50 20-88 62-86 38 2 60 32 58 84-10-24-24-42-44-52-22 22-48 34-68 36-4 6-6 12-8 18z"
            fill="url(#or-hair)"
          />
          <path d="M218 188c8-6 16-6 22-3 6-3 14-3 22 3-10 13-34 13-44 0z" fill="#a8423c" />
          <path
            d="M238 128c-6 18-9 28-6 32 4 4 13 4 17 0"
            fill="none"
            stroke="#a5684c"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M200 118c8-7 18-7 26-2M254 116c8-5 18-5 26 2"
            fill="none"
            stroke="#3a2019"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M202 132c7-7 17-7 23 0-7 5-16 5-23 0zM255 132c7-7 17-7 23 0-7 5-16 5-23 0z"
            fill="#fbeee2"
          />
          <circle cx="215" cy="132" r="4" fill="#2f4a3c" />
          <circle cx="268" cy="132" r="4" fill="#2f4a3c" />
          <path
            d="M200 130c7-7 18-8 26 0M254 130c7-7 18-8 26 0"
            fill="none"
            stroke="#2a1512"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="182" cy="178" r="5" fill="#f4c86a" />
          <path
            d="M160 150c-4 40-10 72-26 96M158 268c-40 14-58 34-66 78"
            fill="none"
            stroke="#ffe0b0"
            strokeWidth="2.4"
            opacity="0.6"
            strokeLinecap="round"
          />
        </symbol>

        <symbol id="shot-marquee" viewBox="0 0 640 360">
          <rect width="640" height="360" fill="url(#or-night)" />
          <path d="M0 360V120h96v-34h70v274zM640 360V96h-70v40h-60v224z" fill="#141228" />
          <path
            d="M20 150h14v20H20zM52 150h14v20H52zM20 196h14v20H20zM110 120h12v18h-12zM584 130h14v20h-14zM612 180h14v20h-14zM584 226h14v20h-14z"
            fill="#e9b765"
            opacity="0.7"
          />
          <path d="M170 360V90h300v270z" fill="#5d2430" />
          <path d="M288 16h64v194h-64z" fill="#a3303a" />
          <path d="M288 16h64v194h-64z" fill="none" stroke="#ffd27a" strokeWidth="5" />
          <g
            fill="#fff1cc"
            fontFamily="Futura, Avenir Next, sans-serif"
            fontWeight="700"
            fontSize="23"
            textAnchor="middle">
            {'ORPHEUM'.split('').map((c, i) => (
              <text key={i} x="320" y={45 + i * 25}>
                {c}
              </text>
            ))}
          </g>
          <ellipse cx="320" cy="262" rx="330" ry="110" fill="url(#or-lamp)" opacity="0.8" />
          <path d="M120 212h400l24 60H96z" fill="#fbe9c6" />
          <path d="M96 272h448v12H96z" fill="#a3303a" />
          <path d="M120 212h400" stroke="#ffd27a" strokeWidth="7" />
          <g
            fill="#2a1420"
            fontFamily="Futura, Avenir Next, sans-serif"
            fontWeight="700"
            textAnchor="middle">
            <text x="320" y="240" fontSize="20" letterSpacing="4">
              OPENING NIGHT
            </text>
            <text x="320" y="262" fontSize="15" letterSpacing="5">
              ALL SEATS 6
            </text>
          </g>
          {BULBS.map(i => (
            <circle key={i} cx={104 + i * 24} cy="278" r="4" fill="#fff4cf" />
          ))}
          <path d="M210 284h220v76H210z" fill="#ffca7a" />
          <path d="M210 284h52v76h-52zM378 284h52v76h-52zM316 284h8v76h-8z" fill="#5d2430" />
          <path d="M0 350h640v10H0z" fill="#0c0a18" />
          <g fill="#0c0a18">
            <path d="M150 352v-34c0-8 16-8 16 0v34zM176 352v-30c0-8 14-8 14 0v30zM470 352v-36c0-8 16-8 16 0v36z" />
            <circle cx="158" cy="306" r="7" />
            <circle cx="183" cy="310" r="6.5" />
            <circle cx="478" cy="304" r="7" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}

type ShotId = 'andre' | 'mara' | 'marquee';

// ============= CUES =============

type Lang = 'en' | 'es' | 'de';
type Who = 'mara' | 'andre';

interface Cue {
  id: string;
  /** Milliseconds from the start of the file. */
  start: number;
  end: number;
  who: Who;
  text: Record<Lang, string>;
}

const PEOPLE: Record<Who, string> = {mara: 'Mara', andre: 'Andre'};
const LANGS: Array<{value: Lang; label: string}> = [
  {value: 'en', label: 'English'},
  {value: 'es', label: 'Spanish'},
  {value: 'de', label: 'German'},
];

const cue = (
  id: number,
  start: number,
  end: number,
  who: Who,
  en: string,
  es: string,
  de: string,
): Cue => ({
  id: \`c\${id}\`,
  start,
  end,
  who,
  text: {en, es, de},
});

const CUES: Cue[] = [
  cue(
    1,
    1200,
    4600,
    'mara',
    'Andre, the Orpheum sat empty\\nfor eleven years. Why you?',
    'Andre, el Orpheum llevaba once años\\nvacío. ¿Por qué tú?',
    'Andre, das Orpheum stand elf Jahre leer.\\nWarum du?',
  ),
  cue(
    2,
    4800,
    8700,
    'andre',
    'Honestly? I walked past it every day\\nand nobody else was asking.',
    '¿La verdad? Pasaba por delante cada día\\ny nadie más preguntaba.',
    'Ehrlich? Ich ging jeden Tag daran vorbei,\\nund sonst hat niemand gefragt.',
  ),
  cue(
    3,
    8900,
    11600,
    'andre',
    'So I asked who had the keys.',
    'Así que pregunté quién tenía las llaves.',
    'Also fragte ich, wer die Schlüssel hat.',
  ),
  cue(4, 12200, 14300, 'mara', 'And who had them?', '¿Y quién las tenía?', 'Und wer hatte sie?'),
  cue(
    5,
    14600,
    18900,
    'andre',
    'A retired projectionist named Walt.\\nHe kept them in a coffee tin.',
    'Un proyeccionista jubilado, Walt.\\nLas guardaba en una lata de café.',
    'Ein Filmvorführer im Ruhestand, Walt.\\nSie lagen in einer Kaffeedose.',
  ),
  cue(
    6,
    19200,
    22000,
    'mara',
    'What was it like inside,\\nthat first day?',
    '¿Cómo era por dentro,\\naquel primer día?',
    'Wie sah es drinnen aus,\\nan diesem ersten Tag?',
  ),
  cue(
    7,
    22300,
    25500,
    'andre',
    'Pigeons in the balcony. Rain on the stage.\\nAnd four hundred perfect red seats.',
    'Palomas en el palco. Lluvia en escena.\\nY cuatrocientas butacas rojas perfectas.',
    'Tauben auf dem Balkon. Regen auf der Bühne.\\nUnd vierhundert perfekte rote Sitze.',
  ),
  cue(
    8,
    27200,
    31200,
    'mara',
    'You had forty thousand dollars.\\nThat is not a lot for a cinema.',
    'Tenías cuarenta mil dólares.\\nNo es mucho para un cine.',
    'Du hattest vierzigtausend Dollar.\\nFür ein Kino ist das nicht viel.',
  ),
  cue(
    9,
    31400,
    35400,
    'andre',
    'It is nothing. So we sold the seats\\nbefore we had a single film.',
    'No es nada. Así que vendimos las butacas\\nantes de tener una sola película.',
    'Das ist nichts. Also verkauften wir die\\nSitze, bevor wir einen Film hatten.',
  ),
  cue(
    10,
    35600,
    38700,
    'andre',
    'People bought a chair with their name on it.',
    'La gente compró una butaca con su nombre.',
    'Die Leute kauften Sitze mit ihrem Namen.',
  ),
  cue(
    11,
    38300,
    40500,
    'andre',
    'My mother bought three.',
    'Mi madre compró tres.',
    'Meine Mutter kaufte drei.',
  ),
  cue(
    12,
    41000,
    44500,
    'mara',
    'And opening night, did you sell out?',
    'Y la noche del estreno, ¿se llenó?',
    'Und am Eröffnungsabend, wart ihr voll?',
  ),
  cue(
    13,
    45000,
    49200,
    'andre',
    'We had a line around the block.\\nWalt ran the projector himself.',
    'La cola daba la vuelta a la manzana.\\nWalt manejó el proyector él mismo.',
    'Die Schlange ging um den ganzen Block.\\nWalt stand selbst am Projektor.',
  ),
  cue(
    14,
    49600,
    53500,
    'andre',
    'He is eighty-one. He cried,\\nthen he fixed the focus.',
    'Tiene ochenta y un años. Lloró\\ny luego ajustó el enfoque.',
    'Er ist einundachtzig. Er hat geweint,\\ndann stellte er die Schärfe nach.',
  ),
  cue(
    15,
    54000,
    56900,
    'mara',
    'What are you showing next?',
    '¿Qué ponéis ahora?',
    'Was zeigt ihr als Nächstes?',
  ),
  cue(
    16,
    57400,
    61900,
    'andre',
    'Whatever the town votes for.\\nLast week that was a film about bees.',
    'Lo que vote el pueblo.\\nLa semana pasada, una película de abejas.',
    'Wofür die Stadt stimmt. Letzte Woche\\nwar das ein Film über Bienen.',
  ),
];

const LENGTH = 64000;
const SHOTS: Array<{at: number; shot: ShotId}> = [
  {at: 0, shot: 'mara'},
  {at: 4700, shot: 'andre'},
  {at: 11900, shot: 'mara'},
  {at: 14500, shot: 'andre'},
  {at: 19050, shot: 'mara'},
  {at: 22150, shot: 'andre'},
  {at: 27000, shot: 'mara'},
  {at: 31300, shot: 'andre'},
  {at: 40800, shot: 'mara'},
  {at: 44800, shot: 'marquee'},
  {at: 53800, shot: 'mara'},
  {at: 57200, shot: 'andre'},
];

/** Who really speaks when. The sound does not move when a cue does. */
const SPEECH = CUES.map(c => ({
  who: c.who,
  from: c.start + 60,
  to: Math.min(c.end, c.id === 'c10' ? 38150 : c.id === 'c7' ? 26600 : c.end) - 160,
}));

// ============= RULES =============

const EASY = 17;
const LIMIT = 20;
const LINE = 42;
const GAP = 80;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lettersIn = (text: string) => text.replace(/\\n/g, ' ').trim().length;
const speedOf = (text: string, c: {start: number; end: number}) =>
  lettersIn(text) / Math.max(0.05, (c.end - c.start) / 1000);

type ProblemKind = 'overlap' | 'fast' | 'long' | 'lines' | 'empty';
interface Problem {
  kind: ProblemKind;
  text: string;
  fix?: string;
}

function problemsOf(c: Cue, next: Cue | undefined, lang: Lang): Problem[] {
  const out: Problem[] = [];
  const text = c.text[lang];
  if (lettersIn(text) === 0) return [{kind: 'empty', text: 'This cue has no words'}];
  if (next != null && next.start - c.end < GAP) {
    const over = c.end - next.start;
    out.push({
      kind: 'overlap',
      text:
        over > 0
          ? \`Runs \${(over / 1000).toFixed(2)} s into the next cue\`
          : 'Too close to the next cue',
      fix: 'Trim the end',
    });
  }
  const speed = speedOf(text, c);
  if (speed > LIMIT)
    out.push({
      kind: 'fast',
      text: \`Too fast to read at \${speed.toFixed(1)} a second\`,
      fix: 'Give it more time',
    });
  const lines = text.split('\\n');
  const isTooMuch = balance(text)
    .split('\\n')
    .some(l => l.length > LINE);
  if (lines.length > 2)
    out.push({
      kind: 'lines',
      text: \`\${lines.length} lines. Two fit on screen\`,
      fix: isTooMuch ? 'Split the cue' : 'Use two lines',
    });
  else if (lines.some(l => l.length > LINE))
    out.push({
      kind: 'long',
      text: \`A line is over \${LINE} characters\`,
      fix: isTooMuch ? 'Split the cue' : 'Break the line',
    });
  return out;
}

/** Breaks text into two lines: first so both fit, then after a sentence if
 * that is close, then as evenly as the words allow. */
function balance(text: string): string {
  const flat = text.replace(/\\s+/g, ' ').trim();
  if (flat.length <= 30) return flat;
  let best = -1;
  let lowest = Infinity;
  for (let i = 1; i < flat.length; i++) {
    if (flat[i] !== ' ') continue;
    const after = flat.length - i - 1;
    const over = Math.max(0, i - LINE) + Math.max(0, after - LINE);
    const cost = over * 100 + Math.abs(i - after) - (/[.,?!]/.test(flat[i - 1]) ? 10 : 0);
    if (cost < lowest) {
      lowest = cost;
      best = i;
    }
  }
  return best < 0 ? flat : \`\${flat.slice(0, best)}\\n\${flat.slice(best + 1)}\`;
}

function repair(cues: Cue[], id: string, kind: ProblemKind, lang: Lang): Cue[] {
  const i = cues.findIndex(c => c.id === id);
  const c = cues[i];
  const next = cues[i + 1];
  const before = cues[i - 1];
  let fixed = c;
  if (kind === 'overlap') fixed = {...c, end: Math.max(c.start + 500, next.start - GAP)};
  if (kind === 'long' || kind === 'lines') {
    // Some text cannot fit in two lines however it breaks.
    if (
      balance(c.text[lang])
        .split('\\n')
        .some(l => l.length > LINE)
    )
      return splitCue(cues, id, (c.start + c.end) / 2, lang);
  }
  if (kind === 'long' || kind === 'lines')
    fixed = {...c, text: {...c.text, [lang]: balance(c.text[lang])}};
  if (kind === 'fast') {
    const need = Math.ceil((lettersIn(c.text[lang]) / (EASY - 0.2)) * 100) * 10;
    const end = Math.min(c.start + need, (next?.start ?? LENGTH) - GAP);
    const start = Math.max(end - need, Math.min(c.start, (before?.end ?? 0) + GAP));
    fixed = {...c, start: Math.min(start, c.start), end: Math.max(end, c.start + 500)};
  }
  return cues.map(x => (x.id === id ? fixed : x));
}

/** Splits words near a share of the text, after a sentence if one is close. */
function cutText(text: string, share: number): [string, string] {
  const flat = text.replace(/\\n/g, ' ');
  const target = flat.length * share;
  let best = flat.length;
  let lowest = Infinity;
  for (let i = 1; i < flat.length; i++) {
    if (flat[i] !== ' ') continue;
    const cost =
      Math.abs(i - target) - (/[.?!]/.test(flat[i - 1]) ? 14 : /,/.test(flat[i - 1]) ? 6 : 0);
    if (cost < lowest) {
      lowest = cost;
      best = i;
    }
  }
  return [balance(flat.slice(0, best)), balance(flat.slice(best))];
}

/** Cuts one cue in two. The language on screen decides how long each half stays up. */
function splitCue(cues: Cue[], id: string, near: number, lang: Lang): Cue[] {
  return cues.flatMap(c => {
    if (c.id !== id) return [c];
    const share = (near - c.start) / (c.end - c.start);
    const langs = Object.keys(c.text) as Lang[];
    const half = (side: 0 | 1) =>
      Object.fromEntries(langs.map(l => [l, cutText(c.text[l], share)[side]])) as Record<
        Lang,
        string
      >;
    const first = half(0);
    const second = half(1);
    const letters = lettersIn(first[lang]) + lettersIn(second[lang]);
    const isEven = share === 0.5 && letters > 0;
    const at = Math.round(
      isEven ? c.start + (c.end - c.start) * (lettersIn(first[lang]) / letters) : near,
    );
    return [
      {...c, end: at - GAP / 2, text: first},
      {...c, id: \`\${c.id}-\${at}\`, start: at + GAP / 2, text: second},
    ];
  });
}

// ============= TIME AND SOUND =============

const pad = (v: number, n = 2) => String(v).padStart(n, '0');
function stamp(ms: number, mark = '.'): string {
  const t = Math.max(0, Math.round(ms));
  return \`\${pad(Math.floor(t / 3600000))}:\${pad(Math.floor(t / 60000) % 60)}:\${pad(Math.floor(t / 1000) % 60)}\${mark}\${pad(t % 1000, 3)}\`;
}
const short = (ms: number) =>
  \`\${Math.floor(ms / 60000)}:\${pad(Math.floor(ms / 1000) % 60)}.\${Math.floor((ms % 1000) / 100)}\`;

/** Reads 22.3, 0:22.3 or 00:00:22.300. */
function parseTime(text: string): number | null {
  const parts = text.trim().replace(',', '.').split(':').map(Number);
  if (parts.length === 0 || parts.length > 3 || parts.some(p => !Number.isFinite(p) || p < 0))
    return null;
  return Math.round(parts.reduce((sum, p) => sum * 60 + p, 0) * 1000);
}

function noise(n: number): number {
  const v = Math.sin(n * 63.7 + 21.3) * 43758.5453;
  return v - Math.floor(v);
}
function loudness(ms: number): number {
  const said = SPEECH.find(x => ms >= x.from && ms < x.to);
  if (said == null) return 0.03 + noise(ms) * 0.03;
  const beat = (ms - said.from) / 210;
  const i = Math.floor(beat);
  if (noise(i + said.from) < 0.1) return 0.07;
  const top = said.who === 'andre' ? 0.92 : 0.7;
  return (
    top *
    (0.45 + noise(i * 3 + said.from) * 0.55) *
    Math.sin((beat - i) * Math.PI) ** 0.5 *
    (0.7 + noise(ms * 0.7) * 0.3)
  );
}

const toFile = (cues: Cue[], lang: Lang, kind: 'srt' | 'vtt') =>
  (kind === 'vtt' ? 'WEBVTT\\n\\n' : '') +
  cues
    .map((c, i) => {
      const mark = kind === 'srt' ? ',' : '.';
      const words = kind === 'vtt' ? \`<v \${PEOPLE[c.who]}>\${c.text[lang]}\` : c.text[lang];
      return \`\${i + 1}\\n\${stamp(c.start, mark)} --> \${stamp(c.end, mark)}\\n\${words}\`;
    })
    .join('\\n\\n');

// ============= STYLES =============

const BRAND = {
  '--sc-brand': 'light-dark(#8f5a00, #ffcb57)',
  '--sc-mara': 'light-dark(#b4501c, #ffa877)',
  '--sc-mara-soft': 'light-dark(#fbe4d6, #4a2716)',
  '--sc-andre': 'light-dark(#14695f, #74d6c6)',
  '--sc-andre-soft': 'light-dark(#d5efe9, #173c37)',
  '--sc-bad': 'light-dark(#c11c36, #ff8391)',
  '--sc-bad-soft': 'light-dark(#fde4e8, #4c1822)',
  '--sc-warn': 'light-dark(#9a6200, #ffc24d)',
  '--sc-good': 'light-dark(#1c7d42, #62cf8c)',
  '--sc-lane': 'light-dark(#e6ebf2, #141619)',
  '--sc-wave': 'light-dark(#8d9aa8, #5d6772)',
} as CSSProperties;

const MID = '@media (max-width: 1099px)';
const NARROW = '@media (max-width: 759px)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  // ---- header ----
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 14},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  wide: {display: {default: 'inline', [NARROW]: 'none'}},
  gap: {flex: 1},
  row: {display: 'flex', alignItems: 'center', gap: 4},

  // ---- frame ----
  frame: {
    display: 'grid',
    height: '100%',
    minHeight: 0,
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 500px',
      [MID]: 'minmax(0, 1fr) 400px',
      [NARROW]: 'minmax(0, 1fr)',
    },
    gridTemplateRows: {default: 'minmax(0, 1fr) 224px', [NARROW]: 'auto 168px minmax(0, 1fr)'},
    gridTemplateAreas: {default: '"monitor list" "time time"', [NARROW]: '"monitor" "time" "list"'},
  },

  // ---- monitor ----
  monitor: {
    gridArea: 'monitor',
    display: 'grid',
    gridTemplateRows: {default: 'minmax(0, 1fr) 56px', [NARROW]: 'auto 52px'},
    minWidth: 0,
    minHeight: 0,
    backgroundColor: 'var(--color-background-body)',
  },
  stage: {
    containerType: {default: 'size', [NARROW]: 'inline-size'},
    display: 'grid',
    placeItems: 'center',
    minHeight: 0,
    margin: {default: '14px 14px 0', [NARROW]: 0},
    borderRadius: {default: 10, [NARROW]: 0},
    overflow: 'hidden',
    backgroundColor: '#08090b',
  },
  picture: {
    position: 'relative',
    width: {default: 'min(100cqw, 177.778cqh)', [NARROW]: '100cqw'},
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    containerType: 'inline-size',
  },
  art: {display: 'block', width: '100%', height: '100%'},
  captions: {
    position: 'absolute',
    insetInline: '5%',
    insetBlockEnd: '6%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    pointerEvents: 'none',
  },
  caption: {
    maxWidth: '100%',
    paddingBlock: '0.28em',
    paddingInline: '0.6em',
    borderRadius: '0.24em',
    backgroundColor: 'rgba(6,7,9,.78)',
    color: '#ffffff',
    fontFamily: 'var(--font-family-body)',
    fontSize: 'clamp(12px, 3.5cqw, 34px)',
    lineHeight: 1.32,
    fontWeight: 500,
    textAlign: 'center',
    whiteSpace: 'pre-wrap',
  },
  captionOutline: {
    backgroundColor: 'transparent',
    fontWeight: 700,
    textShadow:
      '0 0 3px #000, 0 0 3px #000, 0 2px 3px #000, 0 -1px 2px #000, 1px 0 2px #000, -1px 0 2px #000',
  },
  transport: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    alignItems: 'center',
    paddingInline: 14,
  },
  time: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  right: {display: 'flex', justifyContent: 'flex-end'},

  // ---- list ----
  side: {
    gridArea: 'list',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    minWidth: 0,
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    borderBlockStartWidth: {default: 0, [NARROW]: 1},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  filter: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: {default: 10, [NARROW]: 8},
    flexShrink: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  search: {flex: 1, minWidth: 0},
  cues: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    margin: 0,
    padding: 0,
    listStyle: 'none',
    position: 'relative',
  },
  cue: {
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    boxShadow: 'inset 3px 0 0 transparent',
  },
  cueLive: {boxShadow: 'inset 3px 0 0 var(--sc-brand)'},
  cueOpen: {backgroundColor: 'var(--color-background-muted)'},
  cueButton: {
    display: 'grid',
    gridTemplateColumns: '26px minmax(0, 1fr) 64px',
    columnGap: 10,
    width: '100%',
    paddingBlock: 9,
    paddingInline: '12px 14px',
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  number: {
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
  },
  words: {display: 'block', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  meta: {
    display: 'flex',
    gap: 8,
    fontSize: 12,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  mara: {color: 'var(--sc-mara)', fontWeight: 600},
  andre: {color: 'var(--sc-andre)', fontWeight: 600},
  speed: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 4,
    paddingBlockStart: 2,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
  },
  speedBar: {
    position: 'relative',
    width: 56,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-border-emphasized)',
    overflow: 'hidden',
  },
  speedFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 2},
  problemLine: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 3,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--sc-bad)',
  },
  problemMark: {
    width: 7,
    height: 7,
    flexShrink: 0,
    borderRadius: 4,
    backgroundColor: 'var(--sc-bad)',
  },

  // ---- open cue ----
  editor: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    paddingInline: {default: '48px 14px', [NARROW]: 14},
    paddingBlock: '4px 14px',
  },
  editorTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: '12px 14px',
    paddingBlockStart: 10,
    paddingBlockEnd: 6,
    fontSize: 14,
  },
  fixes: {display: 'flex', flexDirection: 'column', gap: 6},
  fixRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingInline: '12px 6px',
    borderRadius: 8,
    backgroundColor: 'var(--sc-bad-soft)',
    color: 'var(--color-text-primary)',
    fontSize: 13,
    lineHeight: '18px',
  },
  lines: {display: 'flex', flexDirection: 'column', gap: 6},
  lineRow: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) 52px',
    alignItems: 'center',
    gap: 10,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  lineTrack: {
    position: 'relative',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'var(--color-border)',
  },
  lineFill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--color-text-secondary)',
  },
  lineOver: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--sc-bad)'},
  lineStop: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    backgroundColor: 'var(--color-background-surface)',
  },
  gauge: {position: 'relative', height: 30},
  gaugeTrack: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 6,
    height: 8,
    display: 'flex',
    gap: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  gaugeZone: {height: '100%', opacity: 0.4},
  gaugePin: {
    position: 'absolute',
    insetBlockStart: 1,
    width: 4,
    height: 18,
    marginInlineStart: -2,
    borderRadius: 2,
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
  gaugeText: {
    position: 'absolute',
    insetBlockStart: 17,
    transform: 'translateX(-50%)',
    fontSize: 11,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  times: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12},
  timeField: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    alignItems: 'end',
    gap: 2,
  },
  actions: {display: 'flex', flexWrap: 'wrap', gap: 4, marginInlineStart: -8},

  // ---- timeline ----
  timeline: {
    gridArea: 'time',
    display: 'grid',
    gridTemplateRows: {default: '40px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    minWidth: 0,
    minHeight: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  tools: {
    display: {default: 'flex', [NARROW]: 'none'},
    alignItems: 'center',
    gap: 8,
    paddingInline: 10,
  },
  zoom: {width: 150},
  scroller: {
    position: 'relative',
    overflowX: 'auto',
    overflowY: 'hidden',
    minHeight: 0,
    outline: 'none',
  },
  canvas: {position: 'relative', height: '100%'},
  ruler: {
    position: 'relative',
    height: 22,
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  tick: {
    position: 'absolute',
    insetBlockEnd: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  tickText: {
    position: 'absolute',
    insetBlockStart: 2,
    paddingInlineStart: 5,
    fontSize: 11,
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  shots: {position: 'relative', height: 34, display: {default: 'block', [NARROW]: 'none'}},
  shot: {
    position: 'absolute',
    insetBlock: 0,
    overflow: 'hidden',
    boxSizing: 'border-box',
    borderInlineEndWidth: 2,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-background-surface)',
    backgroundColor: '#0b0d10',
  },
  lane: {position: 'relative', height: 48, marginBlockStart: 4, backgroundColor: 'var(--sc-lane)'},
  block: {
    position: 'absolute',
    insetBlock: 3,
    boxSizing: 'border-box',
    borderRadius: 6,
    paddingBlock: 4,
    paddingInline: 12,
    overflow: 'hidden',
    fontSize: 12,
    lineHeight: '17px',
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  blockLine: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  blockMara: {
    backgroundColor: 'var(--sc-mara-soft)',
    color: 'var(--color-text-primary)',
    boxShadow: 'inset 0 0 0 1px var(--sc-mara)',
  },
  blockAndre: {
    backgroundColor: 'var(--sc-andre-soft)',
    color: 'var(--color-text-primary)',
    boxShadow: 'inset 0 0 0 1px var(--sc-andre)',
  },
  blockBad: {boxShadow: 'inset 0 0 0 1.5px var(--sc-bad), inset 0 -4px 0 var(--sc-bad)'},
  blockOpen: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)', zIndex: 2},
  edge: {
    position: 'absolute',
    insetBlock: 0,
    width: {default: 9, '@media (pointer: coarse)': 18},
    cursor: 'ew-resize',
    touchAction: 'none',
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlock: 'calc(50% - 8px)',
      insetInlineStart: 'calc(50% - 1px)',
      width: 2,
      borderRadius: 1,
      backgroundColor: 'var(--color-text-primary)',
    },
  },
  edgeStart: {insetInlineStart: 0},
  edgeEnd: {insetInlineEnd: 0},
  overlap: {
    position: 'absolute',
    insetBlock: 0,
    zIndex: 3,
    pointerEvents: 'none',
    backgroundImage: 'repeating-linear-gradient(135deg, var(--sc-bad) 0 3px, transparent 3px 7px)',
  },
  waveRow: {position: 'relative', height: {default: 64, [NARROW]: 72}, marginBlockStart: 4},
  wave: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, height: '100%'},
  playhead: {
    position: 'absolute',
    insetBlock: 0,
    zIndex: 4,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--sc-brand)',
    pointerEvents: 'none',
  },
  playheadTop: {
    position: 'absolute',
    insetBlockStart: 2,
    insetInlineStart: -6,
    width: 14,
    height: 15,
    borderRadius: '4px 4px 7px 7px',
    backgroundColor: 'var(--sc-brand)',
  },
});

const speedColor = (v: number) =>
  v > LIMIT ? 'var(--sc-bad)' : v > EASY ? 'var(--sc-warn)' : 'var(--sc-good)';

// ============= PARTS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#f2b32f" />
      <rect x="4.5" y="6.5" width="17" height="13" rx="3" fill="#2a1d04" />
      <path
        d="M7.5 12.5h6M15.5 12.5h3M7.5 16h3M12.5 16h6"
        stroke="#f9d987"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Still({shot}: {shot: ShotId}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.art)}>
      <use href={\`#shot-\${shot}\`} width="640" height="360" />
    </svg>
  );
}

/** Reading speed on a 0 to 30 scale with the comfortable and limit marks. */
function SpeedGauge({speed}: {speed: number}) {
  const at = (v: number) => \`\${(clamp(v, 0, 30) / 30) * 100}%\`;
  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 13,
          lineHeight: '18px',
        }}>
        <span>Reading speed</span>
        <span
          style={{fontWeight: 600, color: speedColor(speed), fontVariantNumeric: 'tabular-nums'}}>
          {speed.toFixed(1)} characters a second
        </span>
      </div>
      <div
        role="img"
        aria-label={\`\${speed.toFixed(1)} characters a second. \${EASY} is comfortable, \${LIMIT} is the limit.\`}
        {...stylex.props(s.gauge)}>
        <div {...stylex.props(s.gaugeTrack)}>
          <span
            {...stylex.props(s.gaugeZone)}
            style={{flex: EASY, backgroundColor: 'var(--sc-good)'}}
          />
          <span
            {...stylex.props(s.gaugeZone)}
            style={{flex: LIMIT - EASY, backgroundColor: 'var(--sc-warn)'}}
          />
          <span
            {...stylex.props(s.gaugeZone)}
            style={{flex: 30 - LIMIT, backgroundColor: 'var(--sc-bad)'}}
          />
        </div>
        <span
          {...stylex.props(s.gaugePin)}
          style={{left: at(speed), backgroundColor: speedColor(speed)}}
        />
        <span {...stylex.props(s.gaugeText)} style={{left: at(EASY)}}>
          {EASY}
        </span>
        <span {...stylex.props(s.gaugeText)} style={{left: at(LIMIT)}}>
          {LIMIT}
        </span>
      </div>
    </div>
  );
}

function LineRulers({text}: {text: string}) {
  const span = 54;
  return (
    <div {...stylex.props(s.lines)}>
      {text.split('\\n').map((line, i) => {
        const over = line.length > LINE;
        return (
          <div key={i} {...stylex.props(s.lineRow)}>
            <span>Line {i + 1}</span>
            <div {...stylex.props(s.lineTrack)}>
              <span
                {...stylex.props(s.lineFill)}
                style={{width: \`\${(Math.min(line.length, LINE) / span) * 100}%\`}}
              />
              {over && (
                <span
                  {...stylex.props(s.lineOver)}
                  style={{
                    left: \`\${(LINE / span) * 100}%\`,
                    width: \`\${((Math.min(line.length, span) - LINE) / span) * 100}%\`,
                  }}
                />
              )}
              <span {...stylex.props(s.lineStop)} style={{left: \`\${(LINE / span) * 100}%\`}} />
            </div>
            <span
              style={{
                textAlign: 'end',
                color: over ? 'var(--sc-bad)' : undefined,
                fontWeight: over ? 600 : undefined,
              }}>
              {line.length} / {LINE}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (ms: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft == null) return;
    const ms = parseTime(draft);
    if (ms != null) onChange(ms);
    setDraft(null);
  };
  return (
    <div {...stylex.props(s.timeField)}>
      <IconButton
        label={\`\${label} 100 ms earlier\`}
        tooltip="100 ms earlier"
        variant="ghost"
        icon={<Icon icon={MinusIcon} size="sm" />}
        onClick={() => onChange(value - 100)}
      />
      <TextInput
        label={label}
        value={draft ?? stamp(value).slice(3)}
        onChange={setDraft}
        onBlur={commit}
        onEnter={commit}
      />
      <IconButton
        label={\`\${label} 100 ms later\`}
        tooltip="100 ms later"
        variant="ghost"
        icon={<Icon icon={PlusIcon} size="sm" />}
        onClick={() => onChange(value + 100)}
      />
    </div>
  );
}

const Waveform = memo(function Waveform({pps, width}: {pps: number; width: number}) {
  const step = 4;
  const lines = {mara: '', andre: '', none: ''};
  for (let x = 2; x < width; x += step) {
    const ms = (x / pps) * 1000;
    const h = Math.max(1, loudness(ms) * 46);
    const said = SPEECH.find(p => ms >= p.from && ms < p.to)?.who ?? 'none';
    lines[said] += \`M\${x} \${(50 - h).toFixed(1)}V\${(50 + h).toFixed(1)}\`;
  }
  return (
    <svg
      viewBox={\`0 0 \${width} 100\`}
      width={width}
      preserveAspectRatio="none"
      aria-hidden="true"
      {...stylex.props(s.wave)}>
      <path d={lines.none} stroke="var(--sc-wave)" strokeWidth="2" />
      <path d={lines.mara} stroke="var(--sc-mara)" strokeOpacity="0.75" strokeWidth="2" />
      <path d={lines.andre} stroke="var(--sc-andre)" strokeOpacity="0.75" strokeWidth="2" />
    </svg>
  );
});

type Grab = (e: ReactPointerEvent<HTMLElement>, c: Cue, mode: 'move' | 'start' | 'end') => void;

const Track = memo(function Track({
  cues,
  lang,
  open,
  pps,
  bad,
  onGrab,
  onOpen,
}: {
  cues: Cue[];
  lang: Lang;
  open: string | null;
  pps: number;
  bad: Set<string>;
  onGrab: Grab;
  onOpen: (id: string) => void;
}) {
  const x = (ms: number) => (ms / 1000) * pps;
  return (
    <div role="group" aria-label="Cues on the timeline" {...stylex.props(s.lane)}>
      {cues.map((c, i) => {
        const isOpen = c.id === open;
        return (
          <div
            key={c.id}
            role="button"
            tabIndex={0}
            data-block={c.id}
            aria-label={\`Cue \${i + 1}, \${PEOPLE[c.who]}, \${short(c.start)} to \${short(c.end)}\`}
            aria-pressed={isOpen}
            onPointerDown={e => onGrab(e, c, 'move')}
            onKeyDown={e => {
              if (e.key === 'Enter') onOpen(c.id);
            }}
            {...stylex.props(
              s.block,
              c.who === 'mara' ? s.blockMara : s.blockAndre,
              bad.has(c.id) && s.blockBad,
              isOpen && s.blockOpen,
            )}
            style={{left: x(c.start), width: Math.max(6, x(c.end - c.start) - 1)}}>
            {c.text[lang].split('\\n').map((l, k) => (
              <span key={k} {...stylex.props(s.blockLine)}>
                {l}
              </span>
            ))}
            {isOpen && (
              <>
                <span
                  data-edge="start"
                  onPointerDown={e => {
                    e.stopPropagation();
                    onGrab(e, c, 'start');
                  }}
                  {...stylex.props(s.edge, s.edgeStart)}
                />
                <span
                  data-edge="end"
                  onPointerDown={e => {
                    e.stopPropagation();
                    onGrab(e, c, 'end');
                  }}
                  {...stylex.props(s.edge, s.edgeEnd)}
                />
              </>
            )}
          </div>
        );
      })}
      {cues.map((c, i) => {
        const next = cues[i + 1];
        if (next == null || c.end <= next.start) return null;
        return (
          <span
            key={c.id}
            {...stylex.props(s.overlap)}
            style={{
              left: x(next.start),
              width: Math.max(4, x(Math.min(c.end, next.end) - next.start)),
            }}
          />
        );
      })}
    </div>
  );
});

// ============= PAGE =============

export default function SubtitleCueEditorPage() {
  const [cues, setCues] = useState<Cue[]>(CUES);
  const [past, setPast] = useState<Cue[][]>([]);
  const [future, setFuture] = useState<Cue[][]>([]);
  const [lang, setLang] = useState<Lang>('en');
  const [open, setOpen] = useState<string | null>('c7');
  const [time, setTime] = useState(23600);
  const [isPlaying, setIsPlaying] = useState(false);
  const [show, setShow] = useState<'all' | 'problems'>('all');
  const [query, setQuery] = useState('');
  const [look, setLook] = useState('box');
  const [zoom, setZoom] = useState(30);
  const [isExporting, setIsExporting] = useState(false);
  const [file, setFile] = useState<'srt' | 'vtt'>('srt');
  const list = useRef<HTMLUListElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const isPhone = useMediaQuery('(max-width: 759px)');

  const pps = 24 * 2 ** (zoom / 25);
  const width = (LENGTH / 1000) * pps;

  const latest = useRef({cues, pps, time});
  latest.current = {cues, pps, time};
  const mark = useCallback(() => {
    const now = latest.current.cues;
    setPast(p => (p[p.length - 1] === now ? p : [...p.slice(-80), now]));
    setFuture([]);
  }, []);
  const edit = (change: (list: Cue[]) => Cue[]) => {
    mark();
    setCues(change);
  };
  const undo = () => {
    const at = past.length - (past[past.length - 1] === cues ? 2 : 1);
    if (past[at] == null) return;
    setPast(past.slice(0, at));
    setFuture([cues, ...future]);
    setCues(past[at]);
  };
  const redo = () => {
    if (future[0] == null) return;
    setFuture(future.slice(1));
    setPast([...past, cues]);
    setCues(future[0]);
  };

  const problems = useMemo(
    () => new Map(cues.map((c, i) => [c.id, problemsOf(c, cues[i + 1], lang)])),
    [cues, lang],
  );
  const bad = useMemo(
    () => new Set([...problems].filter(([, p]) => p.length > 0).map(([id]) => id)),
    [problems],
  );
  const count = [...problems.values()].reduce((n, p) => n + p.length, 0);
  const index = cues.findIndex(c => c.id === open);
  const current = cues[index];
  const active = cues.filter(c => time >= c.start && time < c.end);
  const shot = [...SHOTS].reverse().find(x => time >= x.at)?.shot ?? 'mara';

  const choose = useCallback((id: string) => {
    const c = latest.current.cues.find(x => x.id === id);
    setOpen(id);
    if (c != null && (latest.current.time < c.start || latest.current.time >= c.end)) {
      setIsPlaying(false);
      setTime(c.start + Math.min(300, (c.end - c.start) / 3));
    }
  }, []);
  const seek = (ms: number) => {
    setIsPlaying(false);
    setTime(clamp(Math.round(ms), 0, LENGTH - 1));
  };
  const setTimes = (start: number, end: number) => {
    if (current == null || end - start < 300 || start < 0 || end > LENGTH) return;
    edit(l =>
      l.map(c => (c.id === current.id ? {...c, start, end} : c)).sort((a, b) => a.start - b.start),
    );
  };
  const setWords = (text: string) => {
    if (current == null) return;
    const id = current.id;
    setCues(l => l.map(c => (c.id === id ? {...c, text: {...c.text, [lang]: text}} : c)));
  };
  const nextProblem = () => {
    const ids = cues.filter(c => bad.has(c.id)).map(c => c.id);
    if (ids.length === 0) return;
    choose(ids[(ids.indexOf(open ?? '') + 1) % ids.length]);
  };
  const fixAll = () =>
    edit(l => {
      const tried = new Set<string>();
      let out = l;
      // One repair can settle or reveal another, so read the list again each time.
      for (let round = 0; round < l.length * 3; round++) {
        const found = out
          .map((c, i) => ({
            id: c.id,
            kind: problemsOf(c, out[i + 1], lang).find(p => p.fix != null)?.kind,
          }))
          .find(x => x.kind != null && !tried.has(\`\${x.id}:\${x.kind}\`));
        if (found?.kind == null) break;
        tried.add(\`\${found.id}:\${found.kind}\`);
        out = repair(out, found.id, found.kind, lang);
      }
      return out;
    });
  const splitHere = () => {
    if (current == null) return;
    const at =
      time > current.start + 300 && time < current.end - 300
        ? time
        : (current.start + current.end) / 2;
    edit(l => splitCue(l, current.id, at, lang));
  };
  const merge = () => {
    const next = cues[index + 1];
    if (current == null || next == null) return;
    const text = Object.fromEntries(
      (Object.keys(current.text) as Lang[]).map(l => [
        l,
        balance(\`\${current.text[l]} \${next.text[l]}\`),
      ]),
    ) as Record<Lang, string>;
    edit(l =>
      l
        .filter(c => c.id !== next.id)
        .map(c => (c.id === current.id ? {...c, end: Math.max(c.end, next.end), text} : c)),
    );
  };
  const remove = () => {
    if (current == null) return;
    const after = cues[index + 1] ?? cues[index - 1];
    edit(l => l.filter(c => c.id !== current.id));
    setOpen(after?.id ?? null);
  };
  const addHere = () => {
    const id = \`n\${nextId.current++}\`;
    const next = cues.find(c => c.start > time);
    const end = Math.min(time + 2000, (next?.start ?? LENGTH) - GAP);
    if (active.length > 0 || end - time < 400) return;
    edit(l =>
      [
        ...l,
        {
          id,
          start: Math.round(time),
          end: Math.round(end),
          who: shot === 'mara' ? ('mara' as const) : ('andre' as const),
          text: {en: '', es: '', de: ''},
        },
      ].sort((a, b) => a.start - b.start),
    );
    setOpen(id);
    setShow('all');
    setQuery('');
  };

  const grab = useCallback<Grab>(
    (e, c, mode) => {
      if (e.button !== 0) return;
      const id = e.pointerId;
      const x0 = e.clientX;
      let hasMoved = false;
      const others = latest.current.cues.filter(o => o.id !== c.id);
      const edges = [
        latest.current.time,
        ...SHOTS.map(o => o.at),
        ...others.flatMap(o => [o.start - GAP, o.end + GAP]),
      ];
      const snap = (ms: number): number => {
        const near = edges.reduce((a, b) => (Math.abs(b - ms) < Math.abs(a - ms) ? b : a));
        return (Math.abs(near - ms) / 1000) * latest.current.pps < 6
          ? near
          : Math.round(ms / 10) * 10;
      };
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id || (!hasMoved && Math.abs(ev.clientX - x0) < 3)) return;
        if (!hasMoved) {
          hasMoved = true;
          setOpen(c.id);
          mark();
        }
        const d = ((ev.clientX - x0) / latest.current.pps) * 1000;
        let start = c.start;
        let end = c.end;
        if (mode === 'move') {
          start = clamp(snap(c.start + d), 0, LENGTH - (c.end - c.start));
          end = start + c.end - c.start;
        } else if (mode === 'start') start = clamp(snap(c.start + d), 0, c.end - 300);
        else end = clamp(snap(c.end + d), c.start + 300, LENGTH);
        setCues(l => l.map(x => (x.id === c.id ? {...x, start, end} : x)));
      };
      const finish = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        if (hasMoved) setCues(l => [...l].sort((a, b) => a.start - b.start));
        else choose(c.id);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [choose, mark],
  );

  // ---- playback ----
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last: number | null = null;
    let at = latest.current.time >= LENGTH - 50 ? 0 : latest.current.time;
    const tick = (now: number) => {
      at += last == null ? 0 : now - last;
      last = now;
      if (at >= LENGTH) {
        setTime(LENGTH - 1);
        setIsPlaying(false);
        return;
      }
      setTime(at);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  // The list follows the open cue.
  useLayoutEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>('[data-open="true"]');
    if (box == null || row == null) return;
    const top = row.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) {
      const above = row.previousElementSibling as HTMLElement | null;
      box.scrollTop = above?.offsetTop ?? top;
    }
  }, [open, isPhone]);

  // The timeline follows the playhead.
  const lastPps = useRef(pps);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el == null) return;
    const x = (time / 1000) * pps;
    if (lastPps.current !== pps) {
      el.scrollLeft += (time / 1000) * (pps - lastPps.current);
      lastPps.current = pps;
    }
    if (x < el.scrollLeft + 24 || x > el.scrollLeft + el.clientWidth - 48)
      el.scrollLeft = Math.max(0, x - el.clientWidth * 0.35);
  }, [time, pps]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const isTyping = el.closest('input, textarea') != null;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isTyping ||
        el.closest(
          '[role="slider"], [role="listbox"], [role="combobox"], [role="radiogroup"], dialog',
        ) != null
      )
        return;
      if (key === 'i' && current != null) setTimes(Math.round(time), current.end);
      if (key === 'o' && current != null) setTimes(current.start, Math.round(time));
      if (key === 's') splitHere();
      if (key === 'n') nextProblem();
      if (key === 'arrowdown' || key === 'arrowup') {
        const to = cues[index + (key === 'arrowdown' ? 1 : -1)];
        if (to != null) {
          e.preventDefault();
          choose(to.id);
        }
      }
      if (key === ' ' && el.closest('button, [role="button"]') == null) {
        e.preventDefault();
        setIsPlaying(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const words = query.trim().toLowerCase();
  // The open cue stays in the problem list after its fix, so it does not vanish mid-edit.
  const shown = cues.filter(
    c =>
      (show === 'all' || bad.has(c.id) || c.id === open) &&
      (words === '' || c.text[lang].toLowerCase().includes(words)),
  );
  const every = pps >= 60 ? 1 : pps >= 30 ? 2 : 5;
  const canAdd =
    active.length === 0 && (cues.find(c => c.start > time)?.start ?? LENGTH) - time > 500;

  const editor = (c: Cue, n: number) => {
    const text = c.text[lang];
    const found = problems.get(c.id) ?? [];
    return (
      <>
        <div {...stylex.props(s.editorTop)}>
          <span {...stylex.props(s.number)} style={{width: 26}}>
            {n}
          </span>
          <SegmentedControl
            label="Speaker"
            size="sm"
            value={c.who}
            onChange={v => edit(l => l.map(x => (x.id === c.id ? {...x, who: v as Who} : x)))}>
            <SegmentedControlItem value="mara" label="Mara" />
            <SegmentedControlItem value="andre" label="Andre" />
          </SegmentedControl>
          <span {...stylex.props(s.gap)} />
          <span {...stylex.props(s.quiet)} style={{fontVariantNumeric: 'tabular-nums'}}>
            {((c.end - c.start) / 1000).toFixed(2)} s on screen
          </span>
        </div>
        <div {...stylex.props(s.editor)}>
          {found.length > 0 && (
            <div {...stylex.props(s.fixes)}>
              {found.map(p => (
                <div key={p.kind} {...stylex.props(s.fixRow)}>
                  <span {...stylex.props(s.problemMark)} />
                  <span style={{flex: 1}}>{p.text}</span>
                  {p.fix != null && (
                    <Button
                      label={p.fix}
                      size="sm"
                      variant="ghost"
                      onClick={() => edit(l => repair(l, c.id, p.kind, lang))}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
          <TextArea
            label="Caption"
            isLabelHidden
            rows={Math.max(2, text.split('\\n').length)}
            value={text}
            onFocus={mark}
            onChange={setWords}
            placeholder="What is said here"
          />
          <LineRulers text={text} />
          <SpeedGauge speed={speedOf(text, c)} />
          <div {...stylex.props(s.times)}>
            <TimeField label="Starts" value={c.start} onChange={ms => setTimes(ms, c.end)} />
            <TimeField label="Ends" value={c.end} onChange={ms => setTimes(c.start, ms)} />
          </div>
          <div {...stylex.props(s.actions)}>
            <Button
              label="Split"
              size="sm"
              variant="ghost"
              icon={<Icon icon={SplitIcon} size="sm" />}
              onClick={splitHere}
            />
            <Button
              label="Merge with next"
              size="sm"
              variant="ghost"
              icon={<Icon icon={MergeIcon} size="sm" />}
              isDisabled={index >= cues.length - 1}
              onClick={merge}
            />
            <Button
              label="Delete"
              size="sm"
              variant="ghost"
              icon={<Icon icon={Trash2Icon} size="sm" />}
              onClick={remove}
            />
          </div>
        </div>
      </>
    );
  };

  return (
    <Layout
      height="fill"
      style={{...BRAND, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>
              {isPhone ? 'Orpheum' : 'The Orpheum, reopened'}
            </Heading>
            <span {...stylex.props(s.quiet, s.wide)}>{cues.length} cues</span>
            <span {...stylex.props(s.gap)} />
            {!isPhone && (
              <div {...stylex.props(s.row)}>
                <IconButton
                  label="Undo"
                  tooltip="Undo"
                  variant="ghost"
                  icon={<Icon icon={Undo2Icon} size="sm" />}
                  isDisabled={!past.some(p => p !== cues)}
                  onClick={undo}
                />
                <IconButton
                  label="Redo"
                  tooltip="Redo"
                  variant="ghost"
                  icon={<Icon icon={Redo2Icon} size="sm" />}
                  isDisabled={future.length === 0}
                  onClick={redo}
                />
              </div>
            )}
            <Selector
              label="Language"
              isLabelHidden
              variant="secondary"
              value={lang}
              options={LANGS}
              onChange={v => setLang(v as Lang)}
            />
            <Button label="Export" variant="primary" onClick={() => setIsExporting(true)} />
          </div>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <Footage />
          <div {...stylex.props(s.frame)}>
            <section aria-label="Monitor" {...stylex.props(s.monitor)}>
              <div {...stylex.props(s.stage)}>
                <div {...stylex.props(s.picture)}>
                  <Still shot={shot} />
                  <div lang={lang} {...stylex.props(s.captions)}>
                    {active.map(c => (
                      <span
                        key={c.id}
                        {...stylex.props(s.caption, look === 'outline' && s.captionOutline)}>
                        {c.text[lang]}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div {...stylex.props(s.transport)}>
                <span {...stylex.props(s.time)}>{stamp(time).slice(3)}</span>
                <div {...stylex.props(s.row)}>
                  <IconButton
                    label="Previous cue"
                    tooltip="Previous cue"
                    variant="ghost"
                    icon={<Icon icon={SkipBackIcon} size="sm" />}
                    isDisabled={index <= 0}
                    onClick={() => choose(cues[index - 1].id)}
                  />
                  <IconButton
                    label={isPlaying ? 'Pause' : 'Play'}
                    variant="secondary"
                    icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                    onClick={() => setIsPlaying(!isPlaying)}
                  />
                  <IconButton
                    label="Next cue"
                    tooltip="Next cue"
                    variant="ghost"
                    icon={<Icon icon={SkipForwardIcon} size="sm" />}
                    isDisabled={index >= cues.length - 1}
                    onClick={() => choose(cues[index + 1].id)}
                  />
                </div>
                <div {...stylex.props(s.right)}>
                  <SegmentedControl label="Caption style" size="sm" value={look} onChange={setLook}>
                    <SegmentedControlItem value="box" label="Box" />
                    <SegmentedControlItem value="outline" label="Outline" />
                  </SegmentedControl>
                </div>
              </div>
            </section>

            <section aria-label="Cue list" {...stylex.props(s.side)}>
              <div {...stylex.props(s.filter)}>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Find words"
                    isLabelHidden
                    placeholder="Find words"
                    size="sm"
                    value={query}
                    onChange={setQuery}
                    hasClear
                    startIcon={<Icon icon={SearchIcon} size="sm" />}
                  />
                </div>
                <SegmentedControl
                  label="Show"
                  size="sm"
                  value={show}
                  onChange={v => setShow(v as 'all' | 'problems')}>
                  <SegmentedControlItem value="all" label="All" />
                  <SegmentedControlItem value="problems" label={\`To fix \${count}\`} />
                </SegmentedControl>
                {!isPhone && show === 'problems' && count > 0 && (
                  <Button label="Fix all" size="sm" onClick={fixAll} />
                )}
              </div>
              {show === 'problems' && count === 0 ? (
                <div style={{padding: 32}}>
                  <EmptyState
                    isCompact
                    icon={<Icon icon={CheckCheckIcon} size="lg" />}
                    title="Nothing to fix"
                    description="Every cue can be read in time."
                  />
                </div>
              ) : shown.length === 0 ? (
                <div style={{padding: 32}}>
                  <EmptyState
                    isCompact
                    icon={<Icon icon={SearchXIcon} size="lg" />}
                    title="No cue has those words"
                  />
                </div>
              ) : (
                <ul ref={list} {...stylex.props(s.cues)}>
                  {shown.map(c => {
                    const n = cues.indexOf(c) + 1;
                    const text = c.text[lang];
                    const isOpen = c.id === open;
                    const isLive = active.includes(c);
                    const speed = speedOf(text, c);
                    const found = problems.get(c.id) ?? [];
                    return (
                      <li
                        key={c.id}
                        data-open={isOpen}
                        {...stylex.props(s.cue, isOpen && s.cueOpen, isLive && s.cueLive)}>
                        {isOpen ? (
                          editor(c, n)
                        ) : (
                          <button
                            type="button"
                            data-cue={c.id}
                            onClick={() => choose(c.id)}
                            {...stylex.props(s.cueButton)}>
                            <span {...stylex.props(s.number)}>{n}</span>
                            <span style={{minWidth: 0}}>
                              <span {...stylex.props(s.meta)}>
                                <span {...stylex.props(c.who === 'mara' ? s.mara : s.andre)}>
                                  {PEOPLE[c.who]}
                                </span>
                                {short(c.start)} to {short(c.end)}
                              </span>
                              <span lang={lang} {...stylex.props(s.words)}>
                                {text === '' ? 'No words yet' : text}
                              </span>
                              {found.length > 0 && (
                                <span {...stylex.props(s.problemLine)}>
                                  <span {...stylex.props(s.problemMark)} />
                                  {found[0].text}
                                  {found.length > 1 && \`, and \${found.length - 1} more\`}
                                </span>
                              )}
                            </span>
                            <span title="Characters a second" {...stylex.props(s.speed)}>
                              <span
                                style={{
                                  color: speed > EASY ? speedColor(speed) : undefined,
                                  fontWeight: speed > EASY ? 600 : undefined,
                                }}>
                                {speed.toFixed(1)}
                              </span>
                              <span {...stylex.props(s.speedBar)}>
                                <span
                                  {...stylex.props(s.speedFill)}
                                  style={{
                                    width: \`\${(clamp(speed, 0, 30) / 30) * 100}%\`,
                                    backgroundColor: speedColor(speed),
                                  }}
                                />
                              </span>
                            </span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-label="Timeline" {...stylex.props(s.timeline)}>
              <div {...stylex.props(s.tools)}>
                <Button
                  label="Add cue"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  isDisabled={!canAdd}
                  tooltip={canAdd ? undefined : 'Move the playhead to a gap'}
                  onClick={addHere}
                />
                {count > 0 && (
                  <Button label="Next problem" size="sm" variant="ghost" onClick={nextProblem} />
                )}
                <span {...stylex.props(s.gap)} />
                <Icon icon={ZoomInIcon} size="sm" color="secondary" />
                <div {...stylex.props(s.zoom)}>
                  <Slider
                    label="Zoom"
                    isLabelHidden
                    value={zoom}
                    valueDisplay="none"
                    onChange={(v: number) => setZoom(v)}
                  />
                </div>
              </div>
              <div ref={scroller} {...stylex.props(s.scroller)}>
                <div {...stylex.props(s.canvas)} style={{width}}>
                  <div
                    role="slider"
                    tabIndex={0}
                    aria-label="Playhead"
                    aria-valuemin={0}
                    aria-valuemax={LENGTH / 1000}
                    aria-valuenow={Math.round(time / 100) / 10}
                    aria-valuetext={stamp(time)}
                    onPointerDown={e => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      seek(
                        ((e.clientX - e.currentTarget.getBoundingClientRect().left) / pps) * 1000,
                      );
                    }}
                    onPointerMove={e => {
                      if (e.buttons === 1)
                        seek(
                          ((e.clientX - e.currentTarget.getBoundingClientRect().left) / pps) * 1000,
                        );
                    }}
                    onKeyDown={e => {
                      if (e.key === 'ArrowLeft') seek(time - 100);
                      if (e.key === 'ArrowRight') seek(time + 100);
                    }}
                    {...stylex.props(s.ruler)}>
                    {Array.from({length: Math.floor(LENGTH / 1000) + 1}, (_, i) => (
                      <span key={i}>
                        <span
                          {...stylex.props(s.tick)}
                          style={{left: i * pps, height: i % every === 0 ? 20 : 6}}
                        />
                        {i % every === 0 && (
                          <span {...stylex.props(s.tickText)} style={{left: i * pps}}>
                            {Math.floor(i / 60)}:{pad(i % 60)}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                  <div aria-hidden="true" {...stylex.props(s.shots)}>
                    {SHOTS.map((x, i) => {
                      const w = (((SHOTS[i + 1]?.at ?? LENGTH) - x.at) / 1000) * pps;
                      return (
                        <span
                          key={x.at}
                          {...stylex.props(s.shot)}
                          style={{left: (x.at / 1000) * pps, width: w}}>
                          <svg
                            width={Math.ceil(w / 60) * 60}
                            height="34"
                            style={{display: 'block'}}>
                            {Array.from({length: Math.ceil(w / 60)}, (_, k) => (
                              <use
                                key={k}
                                href={\`#shot-\${x.shot}\`}
                                x={k * 60}
                                width="60.4"
                                height="34"
                              />
                            ))}
                          </svg>
                        </span>
                      );
                    })}
                  </div>
                  <Track
                    cues={cues}
                    lang={lang}
                    open={open}
                    pps={pps}
                    bad={bad}
                    onGrab={grab}
                    onOpen={choose}
                  />
                  <div {...stylex.props(s.waveRow)}>
                    <Waveform pps={pps} width={width} />
                  </div>
                  <span
                    aria-hidden="true"
                    {...stylex.props(s.playhead)}
                    style={{left: (time / 1000) * pps}}>
                    <span {...stylex.props(s.playheadTop)} />
                  </span>
                </div>
              </div>
            </section>
          </div>
          <Dialog isOpen={isExporting} onOpenChange={setIsExporting} width={560}>
            <Layout
              header={
                <DialogHeader
                  title={\`Export \${LANGS.find(l => l.value === lang)?.label} captions\`}
                  subtitle={
                    count === 0
                      ? 'Every cue passes the reading rules'
                      : \`\${count} \${count === 1 ? 'problem' : 'problems'} left to fix\`
                  }
                  onOpenChange={setIsExporting}
                />
              }
              content={
                <LayoutContent>
                  <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                    <SegmentedControl
                      label="File type"
                      value={file}
                      onChange={v => setFile(v as 'srt' | 'vtt')}>
                      <SegmentedControlItem value="srt" label="SubRip" />
                      <SegmentedControlItem value="vtt" label="WebVTT" />
                    </SegmentedControl>
                    <CodeBlock
                      title={\`orpheum.\${lang}.\${file}\`}
                      code={toFile(cues, lang, file)}
                      language="plaintext"
                      maxHeight={360}
                      hasCopyButton
                      size="sm"
                      width="100%"
                    />
                  </div>
                </LayoutContent>
              }
            />
          </Dialog>
        </LayoutContent>
      }
    />
  );
}
`;export{e as default};