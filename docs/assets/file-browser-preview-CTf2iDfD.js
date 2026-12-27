import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{a as r}from"./mergeProps-BxnM60Kq.js";import{t as i}from"./Avatar-DjUNUe8c.js";import{n as a,t as o}from"./BreadcrumbItem-Gv7cunek.js";import{t as s}from"./Button-CFLotChB.js";import{t as c}from"./EmptyState-Bt2zJ7kc.js";import{t as l}from"./Icon-DItEJnrS.js";import{t as u}from"./IconButton-BdyM8uGt.js";import{t as d}from"./Kbd-Csc3QXAA.js";import{n as ee,t as te}from"./LayoutContent-4DYfvdxZ.js";import{t as ne}from"./LayoutHeader-DS6zIQuH.js";import{t as re}from"./LayoutPanel-wAuDvjKy.js";import{t as f}from"./Markdown-kg32-MZ-.js";import{n as ie,t as p}from"./SegmentedControlItem-tfyMwLdn.js";import{t as ae}from"./Heading-DhUzuujs.js";import{t as oe}from"./TextInput-Bt4ZVFZY.js";import{t as se}from"./ToggleButton-CPhkRR1n.js";import{t as m}from"./useMediaQuery-C7ESoUVk.js";import{t as ce}from"./arrow-left-BtmJn-Ti.js";import{A as h,h as le,i as g,s as ue,w as de,x as _}from"./index-Y8oyqvuS.js";import{t as fe}from"./download-Da6TRFMy.js";import{t as v}from"./folder-7kdl8Gqr.js";import{t as y}from"./folder-open-CV-INw2c.js";import{t as pe}from"./git-branch-DwRoZ0hj.js";import{t as me}from"./link-C0LffnL_.js";import{t as b}from"./rotate-ccw-DlcUPL_f.js";var x={name:`file`,size:24,node:[[`path`,{d:`M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z`,key:`1oefj6`}],[`path`,{d:`M14 2v5a1 1 0 0 0 1 1h5`,key:`wfsgrz`}]]};x.node;var he=h(x),S=e(t(),1),C=n(),ge=[{path:`src/components/TrendChart.tsx`,language:`tsx`,content:`import {useMemo, useState} from 'react';

import {formatCompact} from '../lib/format';
import {linearScale} from '../lib/scales';

interface TrendChartProps {
  label: string;
  points: number[];
  width?: number;
  height?: number;
}

/** A single-series trend line for the overview cards. */
export function TrendChart({
  label,
  points,
  width = 320,
  height = 96,
}: TrendChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  const {path, x, y} = useMemo(() => {
    const max = Math.max(...points, 1);
    const x = linearScale([0, points.length - 1], [4, width - 4]);
    const y = linearScale([0, max], [height - 4, 4]);
    const path = points
      .map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i)} \${y(value)}\`)
      .join('');
    return {path, x, y};
  }, [points, width, height]);

  const shown = hovered ?? points.length - 1;

  return (
    <figure>
      <figcaption>
        {label}: {formatCompact(points[shown])}
      </figcaption>
      <svg
        viewBox={\`0 0 \${width} \${height}\`}
        role="img"
        aria-label={\`\${label}, latest \${formatCompact(points.at(-1) ?? 0)}\`}
        onPointerMove={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left) / box.width;
          setHovered(Math.round(ratio * (points.length - 1)));
        }}
        onPointerLeave={() => setHovered(null)}>
        <path d={path} fill="none" stroke="currentColor" strokeWidth={2} />
        <circle cx={x(shown)} cy={y(points[shown])} r={4} />
      </svg>
    </figure>
  );
}
`,changes:[{id:`c4f19a2`,message:`Read the value under the pointer`,author:`Priya Nair`,date:`2026-06-24`,undo:[[`import {useMemo, useState} from 'react';`,`import {useMemo} from 'react';`],[`  const [hovered, setHovered] = useState<number | null>(null);

`,``],[`  const shown = hovered ?? points.length - 1;

`,``],[`{formatCompact(points[shown])}`,`{formatCompact(points.at(-1) ?? 0)}`],[`
        onPointerMove={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left) / box.width;
          setHovered(Math.round(ratio * (points.length - 1)));
        }}
        onPointerLeave={() => setHovered(null)}>`,`>`],[`        <circle cx={x(shown)} cy={y(points[shown])} r={4} />
`,``],[`const {path, x, y} = useMemo`,`const path = useMemo`],[`    const path = points
`,`    return points
`],[`.join('');
    return {path, x, y};`,`.join('');`]]},{id:`8be0d17`,message:`Describe the chart to screen readers`,author:`Mei Santos`,date:`2026-05-13`,undo:[['\n        role="img"\n        aria-label={`${label}, latest ${formatCompact(points.at(-1) ?? 0)}`}',``],[`    <figure>
      <figcaption>
`,`    <div>
      <p>
`],[`      </figcaption>
`,`      </p>
`],[`    </figure>
`,`    </div>
`]]},{id:`51aa6c0`,message:`Move scale maths into lib/scales`,author:`Tom Alder`,date:`2026-03-30`,undo:[[`import {linearScale} from '../lib/scales';
`,``],[`const x = linearScale([0, points.length - 1], [4, width - 4]);`,`const x = (i: number) => 4 + (i * (width - 8)) / (points.length - 1);`],[`const y = linearScale([0, max], [height - 4, 4]);`,`const y = (v: number) => height - 4 - (v * (height - 8)) / max;`]]},{id:`0d72e3b`,message:`Add TrendChart`,author:`Tom Alder`,date:`2026-02-11`,undo:[]}]},{path:`src/components/FilterBar.tsx`,language:`tsx`,content:`const RANGES = ['24h', '7d', '30d', '90d'] as const;
export type Range = (typeof RANGES)[number];

interface FilterBarProps {
  value: Range;
  onChange: (range: Range) => void;
}

/** Time range shared by every dashboard page. */
export function FilterBar({value, onChange}: FilterBarProps) {
  return (
    <div role="radiogroup" aria-label="Time range">
      {RANGES.map(range => (
        <button
          key={range}
          type="button"
          role="radio"
          aria-checked={range === value}
          onClick={() => onChange(range)}>
          {range}
        </button>
      ))}
    </div>
  );
}
`,changes:[{id:`e90b4c8`,message:`Let the page own the range`,author:`Jonas Weil`,date:`2026-06-09`,undo:[[`const RANGES`,`import {useState} from 'react';

const RANGES`],[`  value: Range;
`,``],[`{value, onChange}: FilterBarProps) {
`,`{onChange}: FilterBarProps) {
  const [value, setValue] = useState<Range>('7d');
`],[`onClick={() => onChange(range)}>`,`onClick={() => {
            setValue(range);
            onChange(range);
          }}>`]]},{id:`7c31f02`,message:`Add FilterBar`,author:`Priya Nair`,date:`2026-02-18`,undo:[]}]},{path:`src/lib/scales.ts`,language:`ts`,content:`type Range = [from: number, to: number];

/** Maps a number from one range onto another. */
export function linearScale(domain: Range, range: Range) {
  const span = domain[1] - domain[0] || 1;
  return (value: number) =>
    range[0] + ((value - domain[0]) / span) * (range[1] - range[0]);
}

/** Round axis ticks that cover 0 to max. */
export function ticks(max: number, count = 4): number[] {
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map(n => n * power).find(n => n >= rough);
  return Array.from({length: count + 1}, (_, i) => i * (step ?? rough));
}
`,changes:[{id:`a7d5512`,message:`Handle a flat series without dividing by zero`,author:`Mei Santos`,date:`2026-04-21`,undo:[[`const span = domain[1] - domain[0] || 1;`,`const span = domain[1] - domain[0];`]]},{id:`51aa6c0`,message:`Move scale maths into lib/scales`,author:`Tom Alder`,date:`2026-03-30`,undo:[]}]},{path:`src/lib/format.ts`,language:`ts`,content:`const compact = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** 12840 becomes 12.8K. */
export const formatCompact = (value: number) => compact.format(value);
`,changes:[{id:`0d72e3b`,message:`Add TrendChart`,author:`Tom Alder`,date:`2026-02-11`,undo:[]}]},{path:`src/App.tsx`,language:`tsx`,content:`import {useState} from 'react';

import {FilterBar, type Range} from './components/FilterBar';
import {TrendChart} from './components/TrendChart';
import {useMetrics} from './useMetrics';

export function App() {
  const [range, setRange] = useState<Range>('7d');
  const metrics = useMetrics(range);

  return (
    <main>
      <FilterBar value={range} onChange={setRange} />
      {metrics.map(metric => (
        <TrendChart key={metric.id} {...metric} />
      ))}
    </main>
  );
}
`,changes:[{id:`e90b4c8`,message:`Let the page own the range`,author:`Jonas Weil`,date:`2026-06-09`,undo:[[`<FilterBar value={range} onChange={setRange} />`,`<FilterBar onChange={setRange} />`]]},{id:`7c31f02`,message:`Add FilterBar`,author:`Priya Nair`,date:`2026-02-18`,undo:[]}]},{path:`docs/deploying.md`,language:`md`,content:`# Deploying

Merging to \`main\` deploys to staging. Production is a manual step.

## Ship to production

1. Open the latest green build on \`main\`.
2. Check the staging dashboard for five minutes.
3. Run \`pnpm release\` and approve the prompt.

## Roll back

Run \`pnpm release --to <version>\`. A rollback takes about 40 seconds
and does not touch stored data.
`,changes:[{id:`2f6e9d4`,message:`Document how to roll back`,author:`Jonas Weil`,date:`2026-05-28`,undo:[[`
## Roll back

Run \`pnpm release --to <version>\`. A rollback takes about 40 seconds
and does not touch stored data.
`,``]]},{id:`b18c7e5`,message:`Add a deploy guide`,author:`Tom Alder`,date:`2026-04-02`,undo:[]}]},{path:`data/plans.csv`,language:`csv`,content:`plan,seats,retention_days,price_usd
Starter,5,30,0
Team,25,90,49
Business,100,365,249
Enterprise,1000,730,1200
`,changes:[{id:`d3407fa`,message:`Double Team retention`,author:`Mei Santos`,date:`2026-06-17`,undo:[[`Team,25,90,49`,`Team,25,45,49`]]},{id:`19ce8b6`,message:`Add plan data`,author:`Mei Santos`,date:`2026-01-22`,undo:[]}]},{path:`public/logo.svg`,language:`svg`,content:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <rect width="96" height="96" rx="24" fill="#2F7D4F" />
  <path
    d="M16 52h16l8-24 14 42 9-18h17"
    fill="none"
    stroke="#FFFFFF"
    stroke-width="7"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>
`,changes:[{id:`6a2d0b9`,message:`Soften the logo corners`,author:`Priya Nair`,date:`2026-04-08`,undo:[[`rx="24"`,`rx="8"`],[`
    stroke-linecap="round"
    stroke-linejoin="round"`,``]]},{id:`19ce8b6`,message:`Add the logo`,author:`Priya Nair`,date:`2026-01-22`,undo:[]}]},{path:`.github/workflows/ci.yml`,language:`yml`,content:`name: CI
on: [push, pull_request]

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm check
      - run: pnpm build
`,changes:[{id:`f05b1c3`,message:`Stop hung builds after ten minutes`,author:`Jonas Weil`,date:`2026-03-19`,undo:[[`    timeout-minutes: 10
`,``]]},{id:`19ce8b6`,message:`Set up CI`,author:`Jonas Weil`,date:`2026-01-22`,undo:[]}]},{path:`pulse.config.json`,language:`json`,content:`{
  "apiBaseUrl": "https://api.pulse.example/v2",
  "refreshSeconds": 30,
  "features": {
    "hoverReadout": true,
    "denseTables": false,
    "csvExport": true
  },
  "retention": {
    "rawEventsDays": 30,
    "rollupsDays": 365
  }
}
`,changes:[{id:`c4f19a2`,message:`Turn on the hover readout`,author:`Priya Nair`,date:`2026-06-24`,undo:[[`    "hoverReadout": true,
`,``]]},{id:`3e8f7a1`,message:`Refresh twice as often`,author:`Tom Alder`,date:`2026-04-16`,undo:[[`"refreshSeconds": 30`,`"refreshSeconds": 60`]]},{id:`19ce8b6`,message:`Add runtime config`,author:`Tom Alder`,date:`2026-01-22`,undo:[]}]},{path:`README.md`,language:`md`,content:`# pulse-web

The dashboard for Pulse, our product analytics service.

## Run it

1. Install dependencies with \`pnpm install\`.
2. Start the app with \`pnpm dev\`.
3. Open http://localhost:3000.

You need Node 22 or later.

## Find your way around

- **src/components**: charts and controls
- **src/lib**: scales and number formatting
- **pulse.config.json**: API address and feature switches
- **docs/deploying.md**: how a change reaches production
`,changes:[{id:`2f6e9d4`,message:`Point to the deploy guide`,author:`Jonas Weil`,date:`2026-05-28`,undo:[[`- **docs/deploying.md**: how a change reaches production
`,``],[`Node 22`,`Node 20`]]},{id:`19ce8b6`,message:`First commit`,author:`Tom Alder`,date:`2026-01-22`,undo:[]}]}],w=`src/components/TrendChart.tsx`,T=e=>e===``?[]:e.replace(/\n$/,``).split(`
`);function E(e,t){let n=Array.from({length:e.length+1},()=>Array(t.length+1).fill(0));for(let r=e.length-1;r>=0;r--)for(let i=t.length-1;i>=0;i--)n[r][i]=e[r]===t[i]?n[r+1][i+1]+1:Math.max(n[r+1][i],n[r][i+1]);let r=[],i=0,a=0;for(;i<e.length||a<t.length;)i<e.length&&a<t.length&&e[i]===t[a]?r.push({kind:`same`,text:e[i],before:++i,after:++a}):i<e.length&&(a===t.length||n[i+1][a]>=n[i][a+1])?r.push({kind:`removed`,text:e[i],before:++i,after:null}):r.push({kind:`added`,text:t[a],before:null,after:++a});return r}function _e(e){let t=e.content;return e.changes.map(e=>{let n=t,r=e.undo.reduce((e,[t,n])=>e.replace(t,()=>n),n);t=r;let i=E(e.undo.length>0?T(r):[],T(n));return{...e,content:n,diff:i,added:i.filter(e=>e.kind===`added`).length,removed:i.filter(e=>e.kind===`removed`).length}})}function ve(e){let t=[];for(let n of[...e].reverse())t=n.diff.filter(e=>e.kind!==`removed`).map(e=>e.kind===`same`&&e.before?t[e.before-1]:n);return t}var D=[`Jan`,`Feb`,`Mar`,`Apr`,`May`,`Jun`,`Jul`,`Aug`,`Sep`,`Oct`,`Nov`,`Dec`],O=e=>{let[,t,n]=e.split(`-`).map(Number);return`${D[t-1]} ${n}`},k=e=>e.slice(e.lastIndexOf(`/`)+1),ye=(e,t)=>`${e} ${t}${e===1?``:`s`}`,A={tsx:[[`comment`,/\/\*[\s\S]*?\*\/|\/\/[^\n]*/],[`string`,/'(?:[^'\\\n]|\\.)*'|"[^"\n]*"|`(?:[^`\\]|\\.)*`/],[`keyword`,RegExp(`\\b(?:import|from|export|const|type|interface|function|return|as|typeof|null|true|false|if|else|new|default)\\b`)],[`type`,/(?<!\w)<\/?[A-Za-z]\w*(?=[\s>/])|\b[A-Z]\w*\b/],[`call`,/\b\w+(?=\()/],[`key`,/\b[\w-]+(?==["{])/],[`number`,/\b\d+(?:\.\d+)?\b/]],ts:[],json:[[`key`,/"[^"]*"(?=\s*:)/],[`string`,/"[^"]*"/],[`keyword`,/\b(?:true|false|null)\b/],[`number`,/\b\d+(?:\.\d+)?\b/]],yml:[[`comment`,/#[^\n]*/],[`key`,/[\w-]+(?=:(?:\s|$))/],[`number`,/\b\d+\b/]],md:[[`keyword`,/^#{1,6} [^\n]*/m],[`string`,/`[^`\n]*`/],[`type`,/\*\*[^*\n]*\*\*/],[`number`,/^(?:\d+\.|-)(?= )/m]],svg:[[`keyword`,/<\/?[a-z]+|\/?>/],[`string`,/"[^"]*"/],[`key`,/[\w-]+(?==)/]],csv:[[`key`,/^plan,[^\n]*/],[`number`,/\b\d+\b/]]};A.ts=A.tsx;function j(e,t){let n=A[t],r=n.some(([,e])=>e.multiline)?`gm`:`g`,i=new RegExp(n.map(([,e])=>`(${e.source})`).join(`|`),r),a=[[]],o=(e,t)=>{t.split(`
`).forEach((t,n)=>{n>0&&a.push([]),t!==``&&a[a.length-1].push({kind:e,text:t})})},s=0;for(let t of e.matchAll(i))o(`plain`,e.slice(s,t.index)),o(n[t.slice(1).findIndex(e=>e!==void 0)][0],t[0]),s=t.index+t[0].length;return o(`plain`,e.slice(s)),a}function be(e){let t=e.language===`md`?/^#{1,3} (.+)$/:e.language===`json`?/^ {2}"(\w+)"/:e.language===`yml`?/^ {0,2}([\w-]+):/:/^(?:export )?(?:const|function|interface|type) (\w+)/;return T(e.content).flatMap((e,n)=>{let r=t.exec(e);return r?[{name:r[1],line:n+1}]:[]})}function M(e,t){let n=[],r=(i,a)=>{let o=e.filter(e=>e.path.startsWith(i)),s=[...new Set(o.map(e=>e.path.slice(i.length)).filter(e=>e.includes(`/`)).map(e=>e.slice(0,e.indexOf(`/`))))].sort();for(let e of s){let o=`${i}${e}`;n.push({path:o,name:e,depth:a,file:null}),t.has(o)&&r(`${o}/`,a+1)}o.filter(e=>!e.path.slice(i.length).includes(`/`)).sort((e,t)=>e.path.localeCompare(t.path)).forEach(e=>n.push({path:e.path,name:k(e.path),depth:a,file:e}))};return r(``,0),n}var N=e=>e.split(`/`).slice(0,-1).map((e,t,n)=>n.slice(0,t+1).join(`/`));function P(e,t){let n=e.toLowerCase(),r=t.toLowerCase().replace(/\s/g,``),i=n.lastIndexOf(`/`)+1;for(let e of[i,0]){let t=n.indexOf(r,e);if(t>=0)return{score:t-(e===i?1e3:0),at:[...r].map((e,n)=>t+n)}}for(let e of[i,0]){let t=[],a=e;for(let e of r){let r=n.indexOf(e,a);if(r<0)break;t.push(r),a=r+1}if(t.length===r.length)return{score:t[t.length-1]-t[0]+(e===i?0:500),at:t}}return null}var xe={"--fb-brand":`light-dark(#2F7D4F, #6CCB8F)`,"--fb-brand-wash":`light-dark(rgba(47, 125, 79, 0.1), rgba(108, 203, 143, 0.13))`,"--fb-line":`light-dark(#FFF4CF, #302B16)`,"--fb-mark":`light-dark(#BFE8CD, #235A38)`,"--fb-hairline":`light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.07))`,"--fb-guide":`light-dark(rgba(5, 54, 89, 0.13), rgba(242, 244, 246, 0.13))`,"--fb-added":`light-dark(#E3F6E8, #14301E)`,"--fb-added-edge":`light-dark(#2F9E54, #3FB56A)`,"--fb-removed":`light-dark(#FDE9EA, #3A181C)`,"--fb-removed-edge":`light-dark(#D5404E, #E8606C)`,"--fb-keyword":`light-dark(#A1326B, #F090BD)`,"--fb-type":`light-dark(#1A5FB4, #86B7F5)`,"--fb-string":`light-dark(#8A4B08, #F0B775)`,"--fb-number":`light-dark(#5A2CC9, #BBA6FF)`,"--fb-call":`light-dark(#0F6B57, #6FD6BC)`,"--fb-age-0":`light-dark(#1F7A45, #6CCB8F)`,"--fb-age-1":`light-dark(#6DB487, #438A5F)`,"--fb-age-2":`light-dark(#AFD5BD, #2E5A40)`,"--fb-age-3":`light-dark(#DCE9E0, #28362D)`,"--fb-priya":`light-dark(#B4552D, #EE9A72)`,"--fb-tom":`light-dark(#2C6CB8, #7FB2F0)`,"--fb-mei":`light-dark(#8A3FA8, #CE93E8)`,"--fb-jonas":`light-dark(#8A6D1B, #D9B64C)`,"--fb-you":`light-dark(#1F7A45, #6CCB8F)`},F={"Priya Nair":`var(--fb-priya)`,"Tom Alder":`var(--fb-tom)`,"Mei Santos":`var(--fb-mei)`,"Jonas Weil":`var(--fb-jonas)`,You:`var(--fb-you)`},I={tsx:`var(--fb-type)`,ts:`var(--fb-type)`,json:`var(--fb-jonas)`,md:`var(--color-text-secondary)`,csv:`var(--fb-call)`,svg:`var(--fb-priya)`,yml:`var(--fb-mei)`},L={tComment:{kMwMTN:`xv1l7n4`,kKX8nH:`x1k4tb9n`,$$css:!0},tString:{kMwMTN:`xzgs8rp`,$$css:!0},tNumber:{kMwMTN:`x1hwx5h3`,$$css:!0},tKeyword:{kMwMTN:`xain2kh`,$$css:!0},tType:{kMwMTN:`x142qmh4`,$$css:!0},tCall:{kMwMTN:`xxmjydb`,$$css:!0},tKey:{kMwMTN:`x142qmh4`,$$css:!0}};function Se(){return(0,C.jsxs)(`svg`,{viewBox:`0 0 26 26`,"aria-hidden":!0,className:`x23j0i4 xd7y6wv x2lah0s`,children:[(0,C.jsx)(`rect`,{width:`26`,height:`26`,rx:`7`,style:{fill:`var(--fb-brand)`}}),(0,C.jsx)(`path`,{d:`M4.5 14h4.2L11 7.5l3.8 11.5 2.4-5h4.3`,fill:`none`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,style:{stroke:`var(--color-background-surface)`}})]})}function R({language:e}){return(0,C.jsxs)(`svg`,{width:14,height:16,viewBox:`0 0 14 16`,"aria-hidden":!0,style:{color:I[e],flexShrink:0},children:[(0,C.jsx)(`path`,{d:`M3 1h5l4 4v8.5A1.5 1.5 0 0 1 10.5 15h-7A1.5 1.5 0 0 1 2 13.5V2a1 1 0 0 1 1-1Z`,fill:`currentColor`,opacity:.18}),(0,C.jsx)(`path`,{d:`M8 1H3.500A1.500 1.500 0 0 0 2 2.500v11A1.500 1.500 0 0 0 3.500 15h7a1.500 1.500 0 0 0 1.500-1.500V5L8 1Zm0 0v4h4`,fill:`none`,stroke:`currentColor`,strokeWidth:1.2,strokeLinejoin:`round`})]})}function z({tokens:e}){return(0,C.jsx)(`span`,{className:`x1sdyfia x12gdq22 xdbrk9v x1tgivj0`,children:e.map((e,t)=>(0,C.jsx)(`span`,{...r(e.kind===`comment`&&L.tComment,e.kind===`string`&&L.tString,e.kind===`number`&&L.tNumber,e.kind===`keyword`&&L.tKeyword,e.kind===`type`&&L.tType,e.kind===`call`&&L.tCall,e.kind===`key`&&L.tKey),children:e.text},t))})}function Ce({files:e,open:t,selected:n,onToggle:r,onOpen:i}){let a=M(e,t),[o,s]=(0,S.useState)(n),c=(0,S.useRef)(null),u=a.some(e=>e.path===o)?o:a[0]?.path,d=e=>{e&&(s(e),c.current?.querySelector(`[data-path="${e}"]`)?.focus())},ee=(e,n,i)=>{let o=t.has(n.path),s={ArrowDown:()=>d(a[i+1]?.path),ArrowUp:()=>d(a[i-1]?.path),Home:()=>d(a[0]?.path),End:()=>d(a[a.length-1]?.path),ArrowRight:()=>n.file?void 0:o?d(a[i+1]?.path):r(n.path),ArrowLeft:()=>!n.file&&o?r(n.path):d(N(n.path).at(-1))};s[e.key]&&(e.preventDefault(),s[e.key]())};return(0,C.jsx)(`div`,{ref:c,role:`tree`,"aria-label":`Files`,className:`x1iyjqo2 x2lwn1j x1odjw0f xf314gf x1awphl8`,children:a.map((e,a)=>{let o=t.has(e.path),c=e.path===n;return(0,C.jsxs)(`button`,{type:`button`,role:`treeitem`,"data-path":e.path,"aria-level":e.depth+1,"aria-expanded":e.file?void 0:o,"aria-selected":c,tabIndex:e.path===u?0:-1,onFocus:()=>s(e.path),onKeyDown:t=>ee(t,e,a),onClick:()=>e.file?i(e.path):r(e.path),style:{paddingInlineStart:6+e.depth*16},...{0:{className:`x1n2onr6 x78zum5 x6s0dn4 x17d4w8g xh8yej3 x1gnnpzl xzxy44x xt970qd x1djylfy xc342km xx3sua9 xjbqb8w x1uwx2nv x1tgivj0 xjb2p0i x4z9k3i x1xlicne x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`},1:{className:`x1n2onr6 x78zum5 x6s0dn4 x17d4w8g xh8yej3 x1gnnpzl xzxy44x xt970qd x1djylfy xc342km xx3sua9 x1tgivj0 xjb2p0i x4z9k3i x1xlicne x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2 xu485l7 x1s688f`}}[!!c|0],children:[Array.from({length:e.depth},(e,t)=>(0,C.jsx)(`span`,{style:{insetInlineStart:12+t*16},className:`x10l6tqk x10no89f x1i1rx1s x1nnbw5h`},t)),(0,C.jsx)(`span`,{...{0:{className:`x3nfvp2 xsmyaan x2lah0s`},1:{className:`x3nfvp2 xsmyaan x2lah0s x1iffjtl`}}[!!o|0],children:!e.file&&(0,C.jsx)(l,{icon:_,size:`xsm`,color:`secondary`})}),e.file?(0,C.jsx)(R,{language:e.file.language}):(0,C.jsx)(l,{icon:o?y:v,size:`sm`,color:`secondary`}),(0,C.jsx)(`span`,{className:`x1iyjqo2 xeuugli xb3r6kr xlyipyv xuxw1ft`,children:e.name}),e.file&&(0,C.jsx)(`span`,{className:`x2lah0s xfifm61 xo1l8bm xss6m8b xv1l7n4`,children:O(e.file.changes[0].date)})]},e.path)})})}function B({text:e,offset:t,at:n}){return(0,C.jsx)(C.Fragment,{children:[...e].map((e,r)=>n.includes(r+t)?(0,C.jsx)(`mark`,{className:`xpjqyqe x1heor9g x1cum3z5`,children:e},r):e)})}function we({files:e,query:t,onOpen:n}){let r=e.flatMap(e=>{let n=P(e.path,t);return n?[{file:e,...n}]:[]}).sort((e,t)=>e.score-t.score);return r.length===0?(0,C.jsx)(`div`,{className:`x1iyjqo2 x2lwn1j x1odjw0f xf314gf x1awphl8`,children:(0,C.jsx)(c,{isCompact:!0,title:`No matching files`,description:`Try part of a file or folder name.`})}):(0,C.jsx)(`div`,{className:`x1iyjqo2 x2lwn1j x1odjw0f xf314gf x1awphl8`,children:r.map(({file:e,at:t})=>{let r=k(e.path),i=e.path.length-r.length;return(0,C.jsxs)(`button`,{type:`button`,onClick:()=>n(e.path),style:{paddingInlineStart:8},className:`x1n2onr6 x78zum5 x17d4w8g xh8yej3 xt970qd x1djylfy xc342km xx3sua9 xjbqb8w x1uwx2nv x1tgivj0 xjb2p0i x4z9k3i x1xlicne x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2 xwvwv9b x6s0dn4`,children:[(0,C.jsx)(R,{language:e.language}),(0,C.jsxs)(`span`,{className:`x78zum5 xdt5ytf xeuugli x1iyjqo2`,children:[(0,C.jsx)(`span`,{className:`x1iyjqo2 xeuugli xb3r6kr xlyipyv xuxw1ft`,children:(0,C.jsx)(B,{text:r,offset:i,at:t})}),i>0&&(0,C.jsx)(`span`,{className:`x1iyjqo2 xeuugli xb3r6kr xlyipyv xuxw1ft xfifm61 xo1l8bm xv1l7n4`,children:(0,C.jsx)(B,{text:e.path.slice(0,i-1),offset:0,at:t})})]})]},e.path)})})}function V({versions:e,selectedId:t,onPick:n}){return(0,C.jsx)(`ol`,{className:`xe8uvvx x1ghz6dp x1ho7dyk x1717udv`,children:e.map(e=>(0,C.jsx)(`li`,{children:(0,C.jsxs)(`button`,{type:`button`,"aria-current":e.id===t?`true`:void 0,onClick:()=>n(e.id),...{0:{className:`xrvj5dj xkc898h xak3so xh8yej3 xlsj2fj xc342km xx3sua9 xjbqb8w x1uwx2nv xjb2p0i x4z9k3i xd4r4e8 x1yc453h x1tgivj0 x1ypdohk x1a2a7pz x17nn4n9`},1:{className:`xrvj5dj xkc898h xak3so xh8yej3 xlsj2fj xc342km xx3sua9 xjb2p0i x4z9k3i xd4r4e8 x1yc453h x1tgivj0 x1ypdohk x1a2a7pz x17nn4n9 xu485l7`}}[e.id===t|0],children:[(0,C.jsx)(i,{name:e.author,size:20}),(0,C.jsxs)(`span`,{children:[e.message,(0,C.jsxs)(`span`,{className:`x78zum5 x6s0dn4 x1txdalj xr9ek0c xfifm61 xss6m8b xv1l7n4`,children:[O(e.date),(0,C.jsxs)(`span`,{className:`x1caiuuo`,children:[`+`,e.added]}),e.removed>0&&(0,C.jsxs)(`span`,{className:`x1wj83wy`,children:[`−`,e.removed]})]})]})]})},e.id))})}var H=3;function Te({version:e,language:t,isLatest:n,onRestore:r}){let a=e.diff.map((t,n)=>e.diff.slice(Math.max(0,n-H),n+H+1).some(e=>e.kind!==`same`)),o=j(e.content,t),c=j(e.diff.filter(e=>e.kind!==`added`).map(e=>e.text).join(`
`),t),u=[];for(let t=0;t<e.diff.length;t++){if(!a[t]){let n=a.indexOf(!0,t),r=n<0?e.diff.length:n;u.push((0,C.jsx)(`div`,{className:`xu0wf1k x4ubdv0 xofb7p1 x9ynric xfifm61 xv1l7n4 xwmxj5m`,children:ye(r-t,`unchanged line`)},`gap${t}`)),t=r-1;continue}let n=e.diff[t];u.push((0,C.jsxs)(`div`,{...{0:{className:`x78zum5 x1g3eff4 x3mmwyc`},2:{className:`x78zum5 x1g3eff4 x3mmwyc x1a912dl xataawt`},1:{className:`x78zum5 x1g3eff4 x3mmwyc x10yajv x1tgfofx`},3:{className:`x78zum5 x1g3eff4 x3mmwyc x10yajv x1tgfofx`}}[(n.kind===`added`)<<1|n.kind===`removed`],children:[(0,C.jsx)(`span`,{className:`x187nhsf x1tcozr x2lah0s x1djylfy xfifm61 xp4054r xv1l7n4 x87ps6o`,children:n.before}),(0,C.jsx)(`span`,{className:`x187nhsf x1tcozr x2lah0s x1djylfy xfifm61 xp4054r xv1l7n4 x87ps6o`,children:n.after}),(0,C.jsx)(`span`,{className:`xw4jnvo x2lah0s x2b8uid xv1l7n4 x87ps6o`,children:n.kind===`added`?`+`:n.kind===`removed`?`−`:``}),(0,C.jsx)(z,{tokens:(n.after?o[n.after-1]:c[(n.before??1)-1])??[]})]},t))}return(0,C.jsxs)(C.Fragment,{children:[(0,C.jsxs)(`div`,{className:`x7wzq59 x1o0tod x78zum5 x1a02dak x6s0dn4 xjcht0a x1na6nto x1pzlopt`,children:[(0,C.jsx)(i,{name:e.author,size:`sm`}),(0,C.jsxs)(`div`,{className:`x1iyjqo2 xxednrl xeuugli`,children:[(0,C.jsx)(`h2`,{className:`x1ghz6dp x1j61zf2 x1o2sk6j x1s688f x1tgivj0`,children:e.message}),(0,C.jsxs)(`div`,{className:`x78zum5 x1a02dak x6s0dn4 xak3so x4z9k3i xv1l7n4 xss6m8b`,children:[(0,C.jsxs)(`span`,{children:[e.author,`, `,O(e.date)]}),(0,C.jsx)(`span`,{className:`x9m5x89 xfifm61`,children:e.id}),(0,C.jsxs)(`span`,{className:`x1caiuuo`,children:[`+`,e.added]}),e.removed>0&&(0,C.jsxs)(`span`,{className:`x1wj83wy`,children:[`−`,e.removed]})]})]}),!n&&(0,C.jsx)(s,{size:`sm`,variant:`secondary`,label:`Restore this version`,icon:(0,C.jsx)(l,{icon:b,size:`sm`}),onClick:r})]}),(0,C.jsx)(`div`,{className:`xezivpi xgqtt45 xce4md1 x1j3kn9t x9m5x89 x4z9k3i xdod15v xeq4nuv`,children:u})]})}function U({value:e}){return(0,C.jsx)(`dl`,{className:`x1ghz6dp xrvj5dj x16lqc3j x3qlgwd`,children:Object.entries(e).map(([e,t])=>typeof t==`object`&&t?(0,C.jsxs)(`div`,{style:{display:`contents`},children:[(0,C.jsx)(`dt`,{className:`x1osaytk x1s1qpeq xy143xn x1s688f xso031l x1q0q8m5 xw8gpjh`,children:e}),Object.entries(t).map(([e,t])=>(0,C.jsxs)(`div`,{style:{display:`contents`},children:[(0,C.jsx)(`dt`,{className:`xce4md1 xv1l7n4`,children:e}),(0,C.jsx)(`dd`,{className:`x1ghz6dp xce4md1 x9m5x89 x4z9k3i xj0a0fe`,children:String(t)})]},e))]},e):(0,C.jsxs)(`div`,{style:{display:`contents`},children:[(0,C.jsx)(`dt`,{className:`xce4md1 xv1l7n4`,children:e}),(0,C.jsx)(`dd`,{className:`x1ghz6dp xce4md1 x9m5x89 x4z9k3i xj0a0fe`,children:String(t)})]},e))})}var W=e=>[`md`,`json`,`csv`,`svg`].includes(e.language);function Ee({file:e}){if(e.language===`svg`)return(0,C.jsx)(`div`,{className:`xrvj5dj x1ku5rj1 x5yr21d x712feu xdm1ep4 xeutlqa`,children:(0,C.jsx)(`img`,{src:`data:image/svg+xml,${encodeURIComponent(e.content)}`,alt:k(e.path),width:192,height:192})});if(e.language===`csv`){let[t,...n]=T(e.content).map(e=>e.split(`,`));return(0,C.jsx)(`div`,{className:`xapjn7j xq6koh6 x6xnjw4 x1i3alwk`,children:(0,C.jsxs)(`table`,{className:`x1mwwwfo xif65rj xss6m8b`,children:[(0,C.jsx)(`thead`,{children:(0,C.jsx)(`tr`,{children:t.map((e,t)=>(0,C.jsx)(`th`,{scope:`col`,...{0:{className:`xce4md1 x1q91b2g x1d8mr2a xso031l x1q0q8m5 xw8gpjh x1yc453h xuxw1ft xk50ysn x4z9k3i xv1l7n4`},1:{className:`xce4md1 x1q91b2g x1d8mr2a xso031l x1q0q8m5 xw8gpjh xuxw1ft xk50ysn x4z9k3i xv1l7n4 xp4054r`}}[t>0|0],children:e},e))})}),(0,C.jsx)(`tbody`,{children:n.map(e=>(0,C.jsx)(`tr`,{children:e.map((e,t)=>(0,C.jsx)(`td`,{...{0:{className:`xce4md1 x1q91b2g x1d8mr2a xso031l x1q0q8m5 xw8gpjh x1yc453h xuxw1ft`},1:{className:`xce4md1 x1q91b2g x1d8mr2a xso031l x1q0q8m5 xw8gpjh xuxw1ft xp4054r`}}[t>0|0],children:t>0?Number(e).toLocaleString(`en-US`):e},t))},e[0]))})]})})}return(0,C.jsx)(`div`,{className:`xapjn7j xq6koh6 x6xnjw4 x1i3alwk`,children:e.language===`json`?(0,C.jsx)(U,{value:JSON.parse(e.content)}):(0,C.jsx)(f,{headingLevelStart:2,children:e.content})})}function G(e){let t=(Date.UTC(2026,5,30)-Date.parse(`${e}T00:00:00Z`))/864e5;return`var(--fb-age-${t<31?0:t<92?1:t<130?2:3})`}function De({file:e,blame:t,selection:n,onSelect:r,onOpenVersion:i}){let a=(0,S.useMemo)(()=>j(e.content.replace(/\n$/,``),e.language),[e]);return(0,C.jsx)(`div`,{className:`xezivpi xgqtt45 xce4md1 x1j3kn9t x9m5x89 x4z9k3i xdod15v xeq4nuv`,children:a.map((e,a)=>{let o=a+1,s=n!==null&&o>=n[0]&&o<=n[1],c=t?.[a],l=c!==void 0&&t?.[a-1]?.id!==c.id;return(0,C.jsxs)(`div`,{"data-line":o,...{0:{className:`x78zum5 x1g3eff4 x3mmwyc`},2:{className:`x78zum5 x1g3eff4 x3mmwyc x1gczaym`},1:{className:`x78zum5 x1g3eff4 x3mmwyc x191pcyn`},3:{className:`x78zum5 x1g3eff4 x3mmwyc x1gczaym x191pcyn`}}[!!(l&&a>0)<<1|!!s],children:[c&&(0,C.jsxs)(C.Fragment,{children:[l?(0,C.jsxs)(`button`,{type:`button`,title:`${c.message} (${c.id})`,onClick:()=>i(c.id),className:`x78zum5 x1txdalj xnf1dy1 x2lah0s x126nfab x1t818jl xc342km xjbqb8w x9ynric xfifm61 xdod15v x1yc453h xv1l7n4 xlkmqk x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,children:[(0,C.jsx)(`span`,{className:`x1iyjqo2 xeuugli xb3r6kr xlyipyv xuxw1ft`,children:c.message}),(0,C.jsx)(`span`,{className:`xss6m8b xuxw1ft`,children:O(c.date)})]}):(0,C.jsx)(`span`,{className:`x78zum5 x1txdalj xnf1dy1 x2lah0s x126nfab x1t818jl xc342km xjbqb8w x9ynric xfifm61 xdod15v x1yc453h xv1l7n4 xlkmqk x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,"aria-hidden":!0}),(0,C.jsx)(`span`,{style:{backgroundColor:G(c.date)},className:`x1g8rjiy x2lah0s`})]}),(0,C.jsx)(`button`,{type:`button`,"aria-label":`Line ${o}`,"aria-pressed":s,onClick:e=>r(o,e.shiftKey),className:`xvni27 xtfmehy x2lah0s xt970qd x1c1uobl x1t818jl xc342km xjbqb8w xjb2p0i xfifm61 xdod15v xss6m8b xp4054r xv1l7n4 xlkmqk x1ypdohk x87ps6o x1a2a7pz x17nn4n9 x2ssjo2`,children:o}),(0,C.jsx)(z,{tokens:e})]},o)})})}function K(){let e=m(`(max-width: 767px)`),t=m(`(min-width: 1200px)`),[n,r]=(0,S.useState)(ge),[i,f]=(0,S.useState)(w),[h,_]=(0,S.useState)([w,`pulse.config.json`,`README.md`]),[v,y]=(0,S.useState)(()=>new Set([`src`,`src/components`,`src/lib`,`docs`,`public`])),[b,x]=(0,S.useState)(``),[E,D]=(0,S.useState)(`code`),[ye,A]=(0,S.useState)(null),[j,M]=(0,S.useState)(!0),[I,L]=(0,S.useState)(null),[z,B]=(0,S.useState)(null),[H,U]=(0,S.useState)(!1),G=(0,S.useRef)(null),K=(0,S.useRef)(null),q=n.find(e=>e.path===i),J=(0,S.useMemo)(()=>q?_e(q):[],[q]),Oe=(0,S.useMemo)(()=>ve(J),[J]),Y=J.find(e=>e.id===ye)??J[0],X=E===`rendered`&&q&&!W(q)?`code`:E,Z=e=>{f(e),_(t=>t.includes(e)?t:[...t,e]),y(t=>new Set([...t,...N(e)])),L(null),A(null),x(``),U(!0),K.current?.scrollTo({top:0,left:0})},ke=e=>{let t=h.filter(t=>t!==e);_(t),e===i&&(f(t[Math.min(h.indexOf(e),t.length-1)]??``),L(null),A(null))},Q=e=>{A(e),D(`history`),K.current?.scrollTo({top:0,left:0})},Ae=e=>{D(`code`),L([e,e]),requestAnimationFrame(()=>K.current?.querySelector(`[data-line="${e}"]`)?.scrollIntoView({block:`nearest`}))},je=e=>{if(!q)return;let t=`9b${q.changes.length}e4d1`;r(n=>n.map(n=>n.path===q.path?{...n,content:e.content,changes:[{id:t,message:`Restore the ${O(e.date)} version`,author:`You`,date:`2026-06-30`,undo:[[e.content,n.content]]},...n.changes]}:n)),A(t),L(null)},Me=(e,t)=>{navigator.clipboard?.writeText(t).catch(()=>{}),B(e)};(0,S.useEffect)(()=>{if(!z)return;let e=window.setTimeout(()=>B(null),1600);return()=>window.clearTimeout(e)},[z]);let Ne=()=>{if(!q)return;let e=document.createElement(`a`);e.href=`data:text/plain;charset=utf-8,${encodeURIComponent(q.content)}`,e.download=k(q.path),e.click()};(0,S.useEffect)(()=>{let e=e=>{let t=e.target;e.key!==`t`||e.metaKey||e.ctrlKey||t.matches(`input, textarea`)||(e.preventDefault(),G.current?.focus())};return window.addEventListener(`keydown`,e),()=>window.removeEventListener(`keydown`,e)},[]);let Pe=(0,C.jsxs)(`div`,{className:`x78zum5 xdt5ytf x5yr21d x2lwn1j`,children:[(0,C.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x1txdalj x1b2ylru`,children:[(0,C.jsx)(`div`,{className:`x1iyjqo2 xeuugli`,children:(0,C.jsx)(oe,{ref:G,label:`Go to file`,isLabelHidden:!0,size:e?`lg`:`md`,width:`100%`,placeholder:`Go to file`,startIcon:ue,hasClear:!0,value:b,onChange:x,onKeyDown:e=>{if(e.key===`Enter`&&b){let e=n.flatMap(e=>{let t=P(e.path,b);return t?[{path:e.path,score:t.score}]:[]}).sort((e,t)=>e.score-t.score)[0];e&&Z(e.path)}else e.key===`Escape`&&x(``)}})}),!e&&b===``&&(0,C.jsx)(d,{keys:`t`})]}),b.trim()?(0,C.jsx)(we,{files:n,query:b,onOpen:Z}):(0,C.jsx)(Ce,{files:n,open:v,selected:i,onOpen:Z,onToggle:e=>y(t=>{let n=new Set(t);return n.delete(e)||n.add(e),n})})]}),Fe=q?T(q.content).length:0,Ie=Object.keys(F).map(e=>({author:e,lines:Oe.filter(t=>t.author===e).length})).filter(e=>e.lines>0).sort((e,t)=>t.lines-e.lines),Le=q?be(q):[],Re=q&&(0,C.jsxs)(`div`,{className:`x78zum5 xdt5ytf x1qh66ti`,children:[(0,C.jsxs)(`section`,{children:[(0,C.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x4z9k3i x1fc57z9 x1s688f x1tgivj0`,children:`History`}),(0,C.jsx)(V,{versions:J,selectedId:X===`history`?Y.id:null,onPick:Q})]}),(0,C.jsxs)(`section`,{children:[(0,C.jsxs)(`h2`,{className:`x1ghz6dp x1p37lm5 x4z9k3i x1fc57z9 x1s688f x1tgivj0`,children:[`Who wrote these `,Fe,` lines`]}),(0,C.jsx)(`div`,{"aria-hidden":!0,className:`x78zum5 x195vfkc xdk7pt x1p37lm5 x12oqio5 xb3r6kr`,children:Ie.map(({author:e,lines:t})=>(0,C.jsx)(`span`,{style:{flexGrow:t,backgroundColor:F[e]}},e))}),Ie.map(({author:e,lines:t})=>(0,C.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x1txdalj xj9xw9b x4z9k3i x1tgivj0`,children:[(0,C.jsx)(`span`,{style:{backgroundColor:F[e]},className:`x1xc55vz xdk7pt x1cum3z5 x2lah0s`}),e,(0,C.jsx)(`span`,{className:`xvc5jky xss6m8b xv1l7n4`,children:t})]},e))]}),Le.length>0&&(0,C.jsxs)(`section`,{children:[(0,C.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x4z9k3i x1fc57z9 x1s688f x1tgivj0`,children:`In this file`}),Le.map(({name:e,line:t})=>(0,C.jsxs)(`button`,{type:`button`,onClick:()=>Ae(t),className:`x78zum5 x1qughib x1txdalj x10yta4z x1fgtraw x1ho7dyk xf314gf x6s0dn4 xc342km xx3sua9 xjbqb8w x1uwx2nv xjb2p0i x4z9k3i x1tgivj0 x1ypdohk x1a2a7pz x17nn4n9`,children:[(0,C.jsx)(`span`,{...{0:{className:`xb3r6kr xlyipyv xuxw1ft`},1:{className:`xb3r6kr xlyipyv xuxw1ft x9m5x89 xfifm61`}}[q.language!==`md`|0],children:e}),(0,C.jsx)(`span`,{className:`x2lah0s xfifm61 xo1l8bm xss6m8b xv1l7n4`,children:t})]},t))]})]}),$=i.split(`/`),ze=(0,C.jsxs)(`div`,{className:`x78zum5 xdt5ytf x5yr21d x2lwn1j x10xzikg`,children:[h.length>0&&(0,C.jsx)(`div`,{role:`group`,"aria-label":`Open files`,className:`x78zum5 x137v6ai x2lah0s xw2csxc x1rohswg x1eiddq6 x1buzmp1`,children:h.map(e=>{let t=n.find(t=>t.path===e);return(0,C.jsxs)(`div`,{...{0:{className:`x1n2onr6 x78zum5 x6s0dn4 x2lah0s xc9qbxq x11lfxj5 x1lun4ml x18b5jzi x1gejf6u xv1l7n4`},1:{className:`x1n2onr6 x78zum5 x6s0dn4 x2lah0s xc9qbxq x11lfxj5 x1lun4ml x18b5jzi x1gejf6u x10xzikg x1tgivj0 x1qxmx7u`}}[e===i|0],children:[(0,C.jsxs)(`button`,{type:`button`,"aria-current":e===i?`true`:void 0,onClick:()=>Z(e),className:`x78zum5 x6s0dn4 x17d4w8g x5yr21d x126nfab x11lfxj5 xc342km xjbqb8w x1heor9g xjb2p0i x4z9k3i x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,children:[t&&(0,C.jsx)(R,{language:t.language}),k(e)]}),(0,C.jsx)(`button`,{type:`button`,"aria-label":`Close ${k(e)}`,onClick:()=>ke(e),className:`x3nfvp2 x6s0dn4 xl56j7k xvy4d1p xxk0z11 x1717udv xc342km xx3sua9 xjbqb8w x1uwx2nv x1heor9g x1ypdohk x1a2a7pz x17nn4n9`,children:(0,C.jsx)(l,{icon:g,size:`xsm`,color:`inherit`})})]},e)})}),q?(0,C.jsxs)(C.Fragment,{children:[(0,C.jsxs)(`div`,{className:`x78zum5 x2lah0s x1a02dak x6s0dn4 x1txdalj x1wxaq2x xce4md1 x1pzlopt xso031l x1q0q8m5 xw8gpjh`,children:[e&&(0,C.jsx)(u,{size:`sm`,variant:`ghost`,label:`Back to files`,icon:(0,C.jsx)(l,{icon:ce,size:`sm`}),onClick:()=>U(!1)}),(0,C.jsx)(`div`,{className:`xeuugli x11t971q xdl72j9 xud06zg`,children:(0,C.jsx)(a,{children:$.map((e,t)=>(0,C.jsx)(o,{isCurrent:t===$.length-1,onClick:t<$.length-1?()=>{let e=$.slice(0,t+1).join(`/`);y(t=>new Set([...t,e])),x(``),U(!1)}:void 0,children:e},e))})}),X===`code`&&!e&&(0,C.jsx)(se,{size:`sm`,label:`Blame`,isPressed:j,onPressedChange:()=>M(!j)}),(0,C.jsxs)(ie,{size:`sm`,label:`View`,style:{fontSize:13},value:X,onChange:e=>{D(e),K.current?.scrollTo({top:0,left:0})},children:[(0,C.jsx)(p,{value:`code`,label:`Code`}),W(q)?(0,C.jsx)(p,{value:`rendered`,label:`Rendered`}):null,(0,C.jsx)(p,{value:`history`,label:`History`})]}),(0,C.jsx)(u,{size:`sm`,variant:`ghost`,label:z===`file`?`Copied`:`Copy file`,tooltip:z===`file`?`Copied`:`Copy file`,icon:(0,C.jsx)(l,{icon:z===`file`?de:le,size:`sm`}),onClick:()=>Me(`file`,q.content)}),(0,C.jsx)(u,{size:`sm`,variant:`ghost`,label:`Download file`,tooltip:`Download file`,icon:(0,C.jsx)(l,{icon:fe,size:`sm`}),onClick:Ne})]}),(0,C.jsxs)(`div`,{className:`x1n2onr6 x1iyjqo2 x2lwn1j x78zum5 xdt5ytf`,children:[(0,C.jsx)(`div`,{ref:K,tabIndex:0,role:`region`,"aria-label":k(i),className:`x1n2onr6 x1iyjqo2 x2lwn1j xysyzu8 x1a2a7pz`,children:X===`code`?(0,C.jsx)(De,{file:q,blame:j&&!e?Oe:null,selection:I,onOpenVersion:Q,onSelect:(e,t)=>L(n=>t&&n?[Math.min(n[0],e),Math.max(n[1],e)]:n?.[0]===e&&n[1]===e?null:[e,e])}):X===`rendered`?(0,C.jsx)(Ee,{file:q}):(0,C.jsxs)(C.Fragment,{children:[!t&&(0,C.jsx)(`div`,{className:`x1pzlopt xce4md1 xso031l x1q0q8m5 xw8gpjh`,children:(0,C.jsx)(V,{versions:J,selectedId:Y.id,onPick:Q})}),(0,C.jsx)(Te,{version:Y,language:q.language,isLatest:Y===J[0],onRestore:()=>je(Y)})]})}),X===`code`&&I&&(0,C.jsx)(`div`,{className:`x10l6tqk x17y0mx6 x1iyc8f4 x78zum5 xl56j7k x47corl`,children:(0,C.jsxs)(`div`,{className:`x78zum5 x6s0dn4 xzye2dw x1t0vds8 x1rey3nv x1icxu4v xjspbzw x1prclbq x1kcpxr7 x4z9k3i xss6m8b xuxw1ft x67bb7w`,children:[I[0]===I[1]?`Line ${I[0]}`:`Lines ${I[0]} to ${I[1]}`,(0,C.jsx)(s,{size:`sm`,variant:`ghost`,label:z===`link`?`Copied`:`Copy link`,icon:(0,C.jsx)(l,{icon:z===`link`?de:me,size:`sm`}),onClick:()=>Me(`link`,`https://git.pulse.example/pulse-web/${i}#L${I[0]}-L${I[1]}`)}),(0,C.jsx)(u,{size:`sm`,variant:`ghost`,label:`Clear selection`,icon:(0,C.jsx)(l,{icon:g,size:`sm`}),onClick:()=>L(null)})]})})]})]}):(0,C.jsx)(`div`,{className:`xrvj5dj x1ku5rj1 x5yr21d x712feu`,children:(0,C.jsx)(c,{icon:(0,C.jsx)(l,{icon:he,size:`lg`,color:`secondary`}),title:`No file open`,description:`Pick one from the tree, or press t to search.`})})]});return(0,C.jsx)(`div`,{style:xe,className:`xtdtrs8 xh8yej3 xb3r6kr xif65rj`,children:(0,C.jsx)(ee,{height:`fill`,header:(0,C.jsx)(ne,{hasDivider:!0,padding:3,children:(0,C.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x1txdalj xe0p6wg xeuugli`,children:[(0,C.jsx)(Se,{}),(0,C.jsx)(`span`,{className:`xif65rj xv1l7n4`,children:`pulse /`}),(0,C.jsx)(ae,{level:1,style:{fontSize:16,lineHeight:`24px`},children:`pulse-web`}),(0,C.jsxs)(`span`,{className:`x3nfvp2 x6s0dn4 x17d4w8g xvc5jky x4z9k3i xv1l7n4 xuxw1ft`,children:[(0,C.jsx)(l,{icon:pe,size:`sm`,color:`secondary`}),`main`]})]})}),start:e?void 0:(0,C.jsx)(re,{hasDivider:!0,width:272,padding:0,isScrollable:!1,role:`navigation`,label:`Files`,children:Pe}),content:(0,C.jsx)(te,{padding:0,isScrollable:!1,role:`main`,children:e&&!H?Pe:ze}),end:t&&q?(0,C.jsx)(re,{hasDivider:!0,width:288,padding:4,role:`complementary`,label:`About this file`,children:Re}):void 0})})}export{K as default};