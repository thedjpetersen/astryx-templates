import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./VStack-B_nZLQMl.js";import{t as i}from"./HStack-Bnspi2EH.js";import{t as a}from"./StackItem-CVY5Ztvv.js";import{n as ee,t as te}from"./LayoutContent-4DYfvdxZ.js";import{t as ne}from"./LayoutHeader-DS6zIQuH.js";import{t as o}from"./LayoutPanel-wAuDvjKy.js";import{t as s}from"./Text-Dke3CygZ.js";import{t as c}from"./Heading-CKSkzXzf.js";import{t as l}from"./Badge-2gi5ibPC.js";import{n as re,t as ie}from"./BreadcrumbItem-D0oWrXrv.js";import{t as u}from"./Button-Dr23zJeb.js";import{t as ae}from"./CodeBlock-ObYmFr67.js";import{t as d}from"./Divider-Be7VdbYD.js";import{t as f}from"./EmptyState-Bt2zJ7kc.js";import{t as p}from"./Icon-_cNeXi8j.js";import{t as m}from"./IconButton-ZezeP7wC.js";import{n as h,t as g}from"./ListItem-DzMuvS36.js";import{t as oe}from"./Markdown-G9ZP6hKJ.js";import{n as se,t as _}from"./SegmentedControlItem-enHZeC_a.js";import{t as v}from"./Skeleton-aQxXorpG.js";import{n as ce,t as y}from"./Tab-rQ8zbfZ3.js";import{t as b}from"./TextInput-BPnIsEu8.js";import{t as x}from"./Timestamp-EURc58jO.js";import{t as S}from"./TreeList-D3hKOPM4.js";import{t as C}from"./useMediaQuery-C7ESoUVk.js";import{t as le}from"./download-_EjdNsjC.js";import{t as w}from"./file-code-DbneFC2K.js";import{t as T}from"./file-braces-CUGvCNfI.js";import{t as E}from"./file-text-DnwaGlQf.js";import{t as D}from"./folder-CVfa0kR4.js";import{t as ue}from"./rotate-ccw-clock-DGjHAa0_.js";import{t as de}from"./inbox-fnLhvOjG.js";import{t as fe}from"./rotate-ccw-Ca3zldRY.js";import{i as pe,s as O}from"./index-tgJwRZU6.js";import{t as me}from"./share-2-BFI6gywP.js";import{t as he}from"./upload-CIlVke56.js";var k=e(t(),1),A=n(),j={pane:{display:`flex`,flexDirection:`column`,height:`100%`,minHeight:0},paneSearch:{padding:`var(--spacing-3) var(--spacing-3) var(--spacing-2)`},paneScroll:{flex:1,minHeight:0,overflowY:`auto`,padding:`0 var(--spacing-2) var(--spacing-3)`},paneFootnote:{padding:`var(--spacing-2) var(--spacing-3)`},previewHeader:{alignItems:`center`,padding:`var(--spacing-2) var(--spacing-4)`,flexWrap:`wrap`},breadcrumbTrail:{minWidth:0,overflow:`hidden`},previewBody:{flex:1,minHeight:0,overflowY:`auto`,padding:`var(--spacing-4)`},emptyStateFill:{height:`100%`,display:`flex`,alignItems:`center`,justifyContent:`center`},historyPane:{display:`flex`,flexDirection:`column`,height:`100%`,minHeight:0},historyHeader:{alignItems:`center`,padding:`var(--spacing-3) var(--spacing-3) var(--spacing-2)`},historyScroll:{flex:1,minHeight:0,overflowY:`auto`,padding:`0 var(--spacing-2) var(--spacing-3)`},visuallyHidden:{position:`absolute`,width:`1px`,height:`1px`,margin:`-1px`,padding:0,overflow:`hidden`,clipPath:`inset(50%)`,whiteSpace:`nowrap`}},M={"file-chart":{id:`file-chart`,path:`src/components/chart.tsx`,kind:`code`,language:`tsx`,modified:`2026-06-28T14:32:00`,content:`import {useMemo} from 'react';

import {scaleLinear} from '../lib/scales';
import type {Series} from '../types';

interface TrendChartProps {
  series: Series;
  width: number;
  height: number;
}

/** Sparkline-style trend chart used on the overview cards. */
export function TrendChart({series, width, height}: TrendChartProps) {
  const path = useMemo(() => {
    const x = scaleLinear([0, series.points.length - 1], [0, width]);
    const y = scaleLinear(series.extent, [height, 0]);
    return series.points
      .map((point, index) => {
        const command = index === 0 ? 'M' : 'L';
        return command + x(index).toFixed(1) + ' ' + y(point).toFixed(1);
      })
      .join(' ');
  }, [series, width, height]);

  return (
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img">
      <title>{series.label}</title>
      <path d={path} fill="none" strokeWidth={1.5} />
    </svg>
  );
}
`},"file-data-table":{id:`file-data-table`,path:`src/components/data-table.tsx`,kind:`code`,language:`tsx`,modified:`2026-06-26T09:18:00`,content:`import type {Row} from '../types';

interface DataTableProps {
  rows: Row[];
  onRowClick: (id: string) => void;
}

/** Dense read-only table for the metrics drill-down view. */
export function DataTable({rows, onRowClick}: DataTableProps) {
  return (
    <table>
      <tbody>
        {rows.map(row => (
          <tr key={row.id} onClick={() => onRowClick(row.id)}>
            <td>{row.label}</td>
            <td>{row.value.toLocaleString('en-US')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
`},"file-filter-bar":{id:`file-filter-bar`,path:`src/components/filter-bar.tsx`,kind:`code`,language:`tsx`,modified:`2026-06-27T16:05:00`,content:`import {useState} from 'react';

const SEGMENTS = ['24h', '7d', '30d', '90d'] as const;

/** Time-range filter bar shared by every dashboard page. */
export function FilterBar({onChange}: {onChange: (range: string) => void}) {
  const [range, setRange] = useState<string>('7d');
  return (
    <div role="radiogroup" aria-label="Time range">
      {SEGMENTS.map(segment => (
        <button
          key={segment}
          role="radio"
          aria-checked={segment === range}
          onClick={() => {
            setRange(segment);
            onChange(segment);
          }}>
          {segment}
        </button>
      ))}
    </div>
  );
}
`},"file-readme":{id:`file-readme`,path:`README.md`,kind:`markdown`,language:`markdown`,modified:`2026-06-21T11:40:00`,content:`# pulse-web

Frontend for the Pulse analytics dashboard.

## Getting started

1. Install dependencies with pnpm install
2. Copy app.config.json.example to app.config.json
3. Run pnpm dev and open localhost:3000

## Project layout

- **src/components** — presentational building blocks (charts, tables)
- **src/hooks** — data-fetching and viewport hooks
- **app.config.json** — per-environment API endpoints and feature flags

## Conventions

Components are function-only, typed props, no default exports outside
route files. Charts read from the shared scale helpers in src/lib.
`},"file-config":{id:`file-config`,path:`app.config.json`,kind:`config`,language:`json`,modified:`2026-06-24T08:52:00`,content:`{
  "apiBaseUrl": "https://api.pulse.example.com/v2",
  "refreshIntervalSeconds": 30,
  "featureFlags": {
    "newFilterBar": true,
    "denseTableMode": false,
    "exportToCsv": true
  },
  "retention": {
    "rawEventsDays": 30,
    "rollupsDays": 365
  }
}
`},"file-notes":{id:`file-notes`,path:`notes.md`,kind:`markdown`,language:`markdown`,modified:`2026-06-29T18:10:00`,content:`# Scratch notes

- Ask design about the empty-state illustration for exports
- The p95 chart clips on 4k displays — file a bug with a screenshot
- Try the new scaleLog helper on the retention curve
`},"file-query":{id:`file-query`,path:`scratch/query.ts`,kind:`code`,language:`ts`,modified:`2026-06-25T13:27:00`,content:`/** One-off query helper — not shipped, personal scratch only. */
export async function fetchSlowQueries(limit: number) {
  const response = await fetch('/api/debug/slow-queries?limit=' + limit);
  if (!response.ok) {
    throw new Error('slow-queries failed: ' + response.status);
  }
  return response.json();
}
`}},ge={workspace:[{kind:`dir`,id:`dir-src`,label:`src`,isExpanded:!0,children:[{kind:`dir`,id:`dir-components`,label:`components`,isExpanded:!0,children:[{kind:`file`,fileId:`file-chart`},{kind:`file`,fileId:`file-data-table`},{kind:`file`,fileId:`file-filter-bar`}]},{kind:`dir`,id:`dir-hooks`,label:`hooks`,isExpanded:!0,isLoading:!0}]},{kind:`file`,fileId:`file-readme`},{kind:`file`,fileId:`file-config`}],personal:[{kind:`dir`,id:`dir-scratch`,label:`scratch`,isExpanded:!0,children:[{kind:`file`,fileId:`file-query`}]},{kind:`file`,fileId:`file-notes`}]},N={workspace:[`file-chart`,`file-data-table`,`file-filter-bar`,`file-readme`,`file-config`],personal:[`file-query`,`file-notes`]},P={"file-chart":[{id:`v14`,label:`v14 — Add accessible title to the svg`,author:`Rowan Ellis`,size:`2.4 KB`,savedAt:`2026-06-28T14:32:00`},{id:`v13`,label:`v13 — Memoize the path computation`,author:`Ines Duarte`,size:`2.3 KB`,savedAt:`2026-06-27T10:04:00`},{id:`v12`,label:`v12 — Switch to shared scale helpers`,author:`Rowan Ellis`,size:`2.1 KB`,savedAt:`2026-06-24T17:46:00`},{id:`v11`,label:`v11 — Initial sparkline extraction`,author:`Theo Malik`,size:`1.8 KB`,savedAt:`2026-06-19T09:12:00`}],"file-readme":[{id:`v3`,label:`v3 — Document the config copy step`,author:`Ines Duarte`,size:`1.1 KB`,savedAt:`2026-06-21T11:40:00`},{id:`v2`,label:`v2 — Add project layout section`,author:`Rowan Ellis`,size:`0.9 KB`,savedAt:`2026-06-15T15:22:00`}]},F={code:w,markdown:E,config:T};function I(e){let t=e.split(`/`);return t[t.length-1]}function L(e){return[112,88].map((t,n)=>({id:`${e}-loading-${n}`,label:(0,A.jsx)(v,{width:t,height:12,radius:1,index:n}),startContent:(0,A.jsx)(v,{width:16,height:16,radius:1,index:n}),isDisabled:!0}))}function R(e,t,n){return e.map(e=>{if(e.kind===`dir`)return{id:e.id,label:e.label,isExpanded:e.isExpanded,startContent:(0,A.jsx)(p,{icon:D,size:`sm`,color:`secondary`}),children:e.isLoading?L(e.id):R(e.children??[],t,n)};let r=M[e.fileId];return{id:r.id,label:I(r.path),startContent:(0,A.jsx)(p,{icon:F[r.kind],size:`sm`,color:`secondary`}),endContent:(0,A.jsx)(x,{value:r.modified,format:`date`}),isSelected:r.id===t,onClick:()=>n(r.id)}})}function _e(e,t){let n=t.trim().toLowerCase();return n===``?[]:N[e].map(e=>{let t=M[e];return{file:t,index:t.path.toLowerCase().indexOf(n)}}).filter(e=>e.index>=0).sort((e,t)=>e.index-t.index||e.file.path.length-t.file.path.length)}function ve({path:e,matchIndex:t,matchLength:n}){return(0,A.jsxs)(s,{type:`body`,color:`secondary`,display:`inline`,maxLines:1,children:[e.slice(0,t),(0,A.jsx)(s,{as:`span`,type:`inherit`,weight:`semibold`,color:`primary`,display:`inline`,children:e.slice(t,t+n)}),e.slice(t+n)]})}function z(){let[e,t]=(0,k.useState)(`workspace`),[n,v]=(0,k.useState)({workspace:`file-chart`,personal:`file-notes`}),[T,E]=(0,k.useState)(`history`),[D,L]=(0,k.useState)(``),[z,ye]=(0,k.useState)({}),[be,xe]=(0,k.useState)(``),[Se,B]=(0,k.useState)(!1),V=C(`(max-width: 768px)`),H=e===`uploads`?`workspace`:e,U=M[n[H]],Ce=N[H].length,W=e=>{v(t=>({...t,[H]:e})),B(!0)},we=(0,k.useMemo)(()=>R(ge[H],U.id,W),[H,U.id]),G=(0,k.useMemo)(()=>_e(H,D),[H,D]),Te=D.trim()!==``,K=P[U.id]??[],Ee=z[U.id]??K[0]?.id,De=e=>{ye(t=>({...t,[U.id]:e.id})),xe(`Restored ${I(U.path)} to ${e.label}`)},Oe=e=>{t(e),L(``),B(!1)},q=(0,A.jsxs)(`div`,{style:j.pane,children:[(0,A.jsx)(`div`,{style:j.paneSearch,children:(0,A.jsx)(b,{label:`Search files`,isLabelHidden:!0,size:`sm`,placeholder:`Search files...`,startIcon:O,hasClear:!0,value:D,onChange:L})}),(0,A.jsx)(`div`,{style:j.paneScroll,children:Te?G.length===0?(0,A.jsx)(f,{isCompact:!0,icon:(0,A.jsx)(p,{icon:O,size:`lg`}),title:`No matches`,description:`Nothing in ${H===`workspace`?`workspace files`:`personal files`} matches "${D.trim()}".`}):(0,A.jsx)(h,{density:`compact`,hasDividers:!1,header:(0,A.jsxs)(s,{type:`supporting`,color:`secondary`,children:[G.length,` `,G.length===1?`match`:`matches`,` — fuzzy, best path match first`]}),children:G.map(({file:e,index:t})=>(0,A.jsx)(g,{label:(0,A.jsx)(ve,{path:e.path,matchIndex:t,matchLength:D.trim().length}),startContent:(0,A.jsx)(p,{icon:F[e.kind],size:`sm`,color:`secondary`}),isSelected:e.id===U.id,onClick:()=>W(e.id)},e.id))}):(0,A.jsx)(S,{density:`compact`,items:we,header:(0,A.jsx)(s,{type:`label`,size:`sm`,color:`secondary`,children:H===`workspace`?`pulse-web · main`:`Personal`})})}),(0,A.jsx)(d,{}),(0,A.jsx)(`div`,{style:j.paneFootnote,children:(0,A.jsxs)(i,{gap:1,vAlign:`center`,children:[(0,A.jsxs)(s,{type:`supporting`,color:`secondary`,hasTabularNumbers:!0,children:[Ce,` files`]}),(0,A.jsx)(s,{type:`supporting`,color:`secondary`,children:`· synced`}),(0,A.jsx)(x,{value:`2026-06-30T07:15:00`,format:`date_time`})]})})]}),J=U.path.split(`/`),ke=(0,A.jsxs)(i,{gap:2,style:j.previewHeader,children:[V&&(0,A.jsx)(u,{label:`All files`,variant:`ghost`,size:`sm`,onClick:()=>B(!1)}),(0,A.jsx)(a,{size:`fill`,style:j.breadcrumbTrail,children:(0,A.jsx)(re,{variant:`supporting`,label:`File path`,children:J.map((e,t)=>(0,A.jsx)(ie,{isCurrent:t===J.length-1,onClick:t===J.length-1?void 0:()=>{},children:e},`${t}-${e}`))})}),(0,A.jsxs)(se,{label:`View mode`,size:`sm`,value:T,onChange:e=>E(e),children:[(0,A.jsx)(_,{value:`code`,label:`Code`}),(0,A.jsx)(_,{value:`rendered`,label:`Rendered`}),(0,A.jsx)(_,{value:`history`,label:`History`})]}),(0,A.jsx)(m,{label:`Share ${I(U.path)}`,tooltip:`Share`,icon:(0,A.jsx)(p,{icon:me,size:`sm`,color:`inherit`}),variant:`ghost`,size:`sm`,onClick:()=>{}}),(0,A.jsx)(m,{label:`Download ${I(U.path)}`,tooltip:`Download`,icon:(0,A.jsx)(p,{icon:le,size:`sm`,color:`inherit`}),variant:`ghost`,size:`sm`,onClick:()=>{}})]}),Ae=T===`rendered`?U.kind===`markdown`?(0,A.jsx)(oe,{children:U.content}):(0,A.jsx)(`div`,{style:j.emptyStateFill,children:(0,A.jsx)(f,{icon:(0,A.jsx)(p,{icon:w,size:`lg`}),title:`No rendered preview`,description:`${I(U.path)} is source code — only Markdown files render in the browser.`,actions:(0,A.jsx)(u,{label:`View code`,variant:`secondary`,onClick:()=>E(`code`)})})}):(0,A.jsx)(ae,{code:U.content,language:U.language,title:I(U.path),hasLineNumbers:!0,hasCopyButton:!0,isWrapped:!0,width:`100%`}),Y=(0,A.jsxs)(`div`,{style:j.pane,children:[ke,(0,A.jsx)(d,{}),(0,A.jsx)(`div`,{style:j.previewBody,children:Ae})]}),je=(0,A.jsxs)(`div`,{style:j.historyPane,children:[(0,A.jsxs)(i,{gap:2,style:j.historyHeader,children:[(0,A.jsx)(a,{size:`fill`,children:(0,A.jsxs)(r,{gap:0,children:[(0,A.jsx)(c,{level:5,accessibilityLevel:2,children:`Version history`}),(0,A.jsx)(s,{type:`supporting`,color:`secondary`,maxLines:1,children:I(U.path)})]})}),(0,A.jsx)(m,{label:`Close history`,tooltip:`Close history`,icon:(0,A.jsx)(p,{icon:pe,size:`sm`,color:`inherit`}),variant:`ghost`,size:`sm`,onClick:()=>E(`code`)})]}),(0,A.jsx)(d,{}),(0,A.jsx)(`div`,{style:j.historyScroll,children:K.length===0?(0,A.jsx)(f,{isCompact:!0,icon:(0,A.jsx)(p,{icon:ue,size:`lg`}),title:`No earlier versions`,description:`This file has only been saved once — edits will appear here.`}):(0,A.jsx)(h,{density:`compact`,hasDividers:!1,children:K.map(e=>(0,A.jsx)(g,{label:e.label,description:(0,A.jsxs)(i,{gap:1,vAlign:`center`,wrap:`wrap`,children:[(0,A.jsx)(x,{value:e.savedAt,format:`date_time`}),(0,A.jsxs)(s,{type:`supporting`,color:`secondary`,maxLines:1,children:[`· `,e.author]}),(0,A.jsxs)(s,{type:`supporting`,color:`secondary`,hasTabularNumbers:!0,maxLines:1,children:[`· `,e.size]})]}),endContent:e.id===Ee?(0,A.jsx)(l,{label:`Current`,variant:`neutral`}):(0,A.jsx)(u,{label:`Restore`,variant:`ghost`,size:`sm`,icon:(0,A.jsx)(p,{icon:fe,size:`sm`}),onClick:()=>De(e)})},e.id))})})]}),Me=(0,A.jsx)(`div`,{style:j.emptyStateFill,children:(0,A.jsx)(f,{icon:(0,A.jsx)(p,{icon:de,size:`lg`}),title:`No uploads yet`,description:`Files you attach to a conversation land here, ready to reference from any session.`,actions:(0,A.jsx)(u,{label:`Upload files`,variant:`primary`,icon:(0,A.jsx)(p,{icon:he,size:`sm`}),onClick:()=>{}})})}),X=e===`uploads`,Z=T===`history`&&!V&&!X,Q=(0,A.jsxs)(i,{gap:2,vAlign:`center`,children:[(0,A.jsx)(c,{level:1,children:`Files`}),(0,A.jsx)(s,{type:`supporting`,color:`secondary`,children:`Pulse Analytics`})]}),$=(0,A.jsxs)(ce,{value:e,onChange:Oe,size:`sm`,children:[(0,A.jsx)(y,{value:`workspace`,label:`Workspace files`}),(0,A.jsx)(y,{value:`personal`,label:`Personal`}),(0,A.jsx)(y,{value:`uploads`,label:`Uploads`})]}),Ne=X?Me:V?Se?Y:q:Y;return(0,A.jsx)(ee,{height:`fill`,header:(0,A.jsx)(ne,{hasDivider:!0,children:V?(0,A.jsxs)(r,{gap:2,children:[Q,$]}):(0,A.jsxs)(i,{gap:3,vAlign:`center`,children:[(0,A.jsx)(a,{size:`fill`,children:Q}),$]})}),start:!V&&!X?(0,A.jsx)(o,{width:300,padding:0,children:q}):void 0,end:Z?(0,A.jsx)(o,{width:320,padding:0,children:je}):void 0,content:(0,A.jsxs)(te,{padding:0,children:[(0,A.jsx)(`div`,{"aria-live":`polite`,style:j.visuallyHidden,children:be}),Ne]})})}export{z as default};