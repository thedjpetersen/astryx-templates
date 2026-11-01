import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{A as r,b as i,o as a}from"./index-tgJwRZU6.js";import{t as o}from"./clock-3-C9g6AF3a.js";import{t as s}from"./flag-B98E-IGR.js";import{t as c}from"./fuel-DfVXFwji.js";import{t as l}from"./luggage-yfc2dxr0.js";import{t as u}from"./rotate-ccw-Ca3zldRY.js";import{t as d}from"./sparkles-FpUJ9h36.js";import{t as f}from"./timer-BCjhjFno.js";import{t as p}from"./utensils-B_Q6W3aQ.js";import{t as m}from"./HStack-Bnspi2EH.js";import{n as h,t as g}from"./LayoutContent-4DYfvdxZ.js";import{t as _}from"./LayoutHeader-DS6zIQuH.js";import{t as v}from"./StackItem-CVY5Ztvv.js";import{t as y}from"./VStack-B_nZLQMl.js";import{t as b}from"./Heading-CKSkzXzf.js";import{t as x}from"./Text-Dke3CygZ.js";import{t as S}from"./Badge-2gi5ibPC.js";import{t as C}from"./Button-Dr23zJeb.js";import{t as w}from"./Icon-_cNeXi8j.js";import{t as T}from"./Tooltip-C55i7x3p.js";var E={name:`plane-landing`,size:24,node:[[`path`,{d:`M2 22h20`,key:`272qi7`}],[`path`,{d:`M3.77 10.77 2 9l2-4.5 1.1.55c.55.28.9.84.9 1.45s.35 1.17.9 1.45L8 8.5l3-6 1.05.53a2 2 0 0 1 1.09 1.52l.72 5.4a2 2 0 0 0 1.09 1.52l4.4 2.2c.42.22.78.55 1.01.96l.6 1.03c.49.88-.06 1.98-1.06 2.1l-1.18.15c-.47.06-.95-.02-1.37-.24L4.29 11.15a2 2 0 0 1-.52-.38Z`,key:`1ma21e`}]]};E.node;var D=r(E),O=e(t(),1),k=n(),A=`tpl-aviation-turnaround-board`,j=`light-dark(#B45309, #F5A623)`,M=`light-dark(#FFFFFF, #231A08)`,N=`light-dark(rgba(180, 83, 9, 0.12), rgba(245, 166, 35, 0.16))`,P=`light-dark(#15803D, #4ADE80)`,F=`light-dark(rgba(21, 128, 61, 0.10), rgba(74, 222, 128, 0.14))`,I=`light-dark(#DC2626, #F87171)`,L=`light-dark(rgba(220, 38, 38, 0.10), rgba(248, 113, 113, 0.14))`,R=0,z=6,B=840,V=72,H=4;function U(e){let t=16+Math.floor(e/60),n=e%60;return`${t}:${n<10?`0`:``}${n}`}function W(e){return e===0?`0m`:e>0?`+${e}m`:`−${Math.abs(e)}m`}var G=[`fuel`,`bags`,`catering`,`cabin`],K={fuel:{label:`Fuel uplift`,icon:c,lane:0},bags:{label:`Bags unload + load`,icon:l,lane:1},catering:{label:`Catering exchange`,icon:p,lane:2},cabin:{label:`Cabin service`,icon:d,lane:3}},q=[{kind:`departed`,id:`b2`,stand:`B2`,inbound:`NG 145 · PDX`,outbound:`NG 208 · SAN`,route:`San Diego Intl`,tail:`N481NG`,type:`A320neo`,body:`narrow`,onBlocks:4,sobt:55,offBlock:52,tasks:[{id:`fuel`,sched:12,dur:18,progress:{kind:`done`,start:12,end:30},note:`AvGold truck 4 · 11,900 lb uplift complete.`},{id:`bags`,sched:8,dur:30,progress:{kind:`done`,start:8,end:38},note:`96 bags off / 88 on · belt 2 crew of 4.`},{id:`catering`,sched:10,dur:16,progress:{kind:`done`,start:10,end:26},note:`SkyGalley cart swap, fwd + aft galleys.`},{id:`cabin`,sched:14,dur:20,progress:{kind:`done`,start:14,end:34},note:`Turn clean, 5-crew sweep.`}]},{kind:`active`,id:`b3`,stand:`B3`,inbound:`NG 517 · SEA`,outbound:`NG 214 · AUS`,route:`Austin–Bergstrom Intl`,tail:`N8703J`,type:`B737-8`,body:`narrow`,onBlocks:38,sobt:95,tasks:[{id:`fuel`,sched:50,dur:24,progress:{kind:`active`,started:62},note:`AvGold truck 7 held at B5 heavy — started 12 min late. 14,600 lb planned.`},{id:`bags`,sched:42,dur:40,progress:{kind:`active`,started:42},note:`124 bags off / 131 on · transfer cart for AUS bank staged.`},{id:`catering`,sched:46,dur:20,progress:{kind:`done`,start:46,end:66},note:`SkyGalley done 17:06 — aft galley sealed.`},{id:`cabin`,sched:66,dur:18,deps:[`catering`],progress:{kind:`active`,started:66},note:`Crew of 4 aboard; waits on catering carts clearing the aft door.`}]},{kind:`active`,id:`b4`,stand:`B4`,inbound:`CQ 3305 · BOI`,outbound:`CQ 3412 · OKC`,route:`Will Rogers World`,tail:`N612CQ`,type:`E175`,body:`narrow`,onBlocks:58,sobt:90,tasks:[{id:`fuel`,sched:64,dur:14,progress:{kind:`active`,started:64},note:`AvGold truck 2 · 7,100 lb — short uplift, tabs only.`},{id:`bags`,sched:62,dur:22,progress:{kind:`active`,started:62},note:`58 bags off / 61 on · single belt, crew of 3.`},{id:`cabin`,sched:66,dur:12,progress:{kind:`active`,started:66},note:`Quick-turn tidy — seat pockets and lavs only.`}]},{kind:`active`,id:`b5`,stand:`B5`,inbound:`NG 770 · HNL`,outbound:`NG 771 · HNL`,route:`Honolulu — Daniel K. Inouye International`,tail:`N771NG`,type:`B767-300`,body:`wide`,onBlocks:10,sobt:110,tasks:[{id:`fuel`,sched:30,dur:45,progress:{kind:`active`,started:30},note:`AvGold truck 7 · 84,300 lb transpac uplift, dual-point.`},{id:`bags`,sched:16,dur:58,progress:{kind:`active`,started:16},note:`212 bags + 9 AKE cans · two belts, crew of 6.`},{id:`catering`,sched:20,dur:50,progress:{kind:`done`,start:20,end:68},note:`Double cart exchange finished 17:08, 2 min early.`},{id:`cabin`,sched:70,dur:24,deps:[`catering`],progress:{kind:`pending`},note:`Deep-clean crew of 8 staged at the jet bridge.`}]},{kind:`active`,id:`b6`,stand:`B6`,inbound:`NG 433 · ORD (arr +22)`,outbound:`NG 590 · MSY`,route:`Louis Armstrong New Orleans Intl`,tail:`N321NG`,type:`A321`,body:`narrow`,onBlocks:62,sobt:100,tasks:[{id:`fuel`,sched:70,dur:22,progress:{kind:`active`,started:70},note:`AvGold truck 5 · 16,900 lb — normal pace.`},{id:`bags`,sched:66,dur:34,progress:{kind:`active`,started:66},note:`141 bags off / 138 on · compressed after the late arrival.`},{id:`catering`,sched:68,dur:18,progress:{kind:`active`,started:68},note:`SkyGalley single exchange — aft door blocked until carts clear.`},{id:`cabin`,sched:84,dur:16,deps:[`catering`],progress:{kind:`pending`},note:`Crew of 5 waiting on the aft galley — the recoverable link in the chain.`}]},{kind:`inbound`,id:`b7`,stand:`B7`,inbound:`CQ 3286 · GEG`,outbound:`CQ 3287 · TUS`,route:`Tucson Intl`,tail:`N644CQ`,type:`E175`,body:`narrow`,onBlocks:85,sobt:122,tasks:[{id:`fuel`,sched:91,dur:13,progress:{kind:`pending`},note:`AvGold truck 2 rolls from B4 after the CQ 3412 push.`},{id:`bags`,sched:89,dur:20,progress:{kind:`pending`},note:`49 bags expected off / 55 on.`},{id:`catering`,sched:90,dur:12,progress:{kind:`pending`},note:`Snack-cart top-up only.`},{id:`cabin`,sched:93,dur:12,progress:{kind:`pending`},note:`Quick-turn tidy.`}]},{kind:`open`,id:`b8`,stand:`B8`,note:`Open · next arrival NG 902 · SLC at 18:40 (outside this window)`}];function J(e){return e>0?`late`:-e<5?`tight`:`ontime`}function Y(e,t){if(e.kind===`open`)return{turn:e,tasks:[],offBlock:0,delta:0,risk:`ontime`};if(e.kind===`departed`){let t=e.tasks.map(e=>({task:e,start:e.progress.kind===`done`?e.progress.start:e.sched,end:e.progress.kind===`done`?e.progress.end:e.sched+e.dur,status:`done`,slip:0,isCritical:!1,isOverrun:!1})),n=e.offBlock-e.sobt;return{turn:e,tasks:t,offBlock:e.offBlock,delta:n,risk:J(n)}}let n=new Map,r=e.tasks.map(r=>{let i=t[`${e.id}.${r.id}`]??{slip:0},a,o,s,c=!1;if(r.progress.kind===`done`)a=r.progress.start,o=r.progress.end,s=`done`;else if(r.progress.kind===`active`)a=r.progress.started,i.completedAt===void 0?(o=Math.max(a+r.dur+i.slip,V),s=`active`,c=o>a+r.dur):(o=i.completedAt,s=`done`);else{let t=(r.deps??[]).reduce((e,t)=>Math.max(e,n.get(t)??0),0);a=Math.max(r.sched,t,V),e.kind===`inbound`&&(a=Math.max(a,r.sched)),o=a+r.dur+i.slip,s=`pending`}return n.set(r.id,o),{task:r,start:a,end:o,status:s,slip:i.slip,isCritical:!1,isOverrun:c}}),i=r.reduce((e,t)=>Math.max(e,t.end),0);for(let e of r)if(e.end===i){e.isCritical=!0;break}let a=i+H,o=a-e.sobt;return{turn:e,tasks:r,offBlock:a,delta:o,risk:J(o)}}function X(e){let t=0,n=0,r=0,i=0,a=0;for(let o of e)o.turn.kind!==`open`&&(t+=1,o.delta<=0?(n+=1,o.risk===`tight`&&o.turn.kind!==`departed`&&(i+=1)):(r+=1,a+=o.delta));return{turns:t,onTime:n,late:r,tight:i,lateMinutes:a}}var Z=`
.${A} {
  font-family: var(--font-family-sans);
}
.${A} button {
  font: inherit;
  color: inherit;
}
.${A} .atb-focusable:focus-visible {
  outline: 2px solid ${j};
  outline-offset: 2px;
}
.${A} .atb-header-row {
  padding: var(--spacing-2) var(--spacing-4);
  min-height: 56px;
  box-sizing: border-box;
}
.${A} .atb-mark {
  display: inline-flex;
  flex-shrink: 0;
  color: ${j};
}
.${A} .atb-content {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
/* --- stat strip: 44px of derived chips ---------------------------------- */
.${A} .atb-stats {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-height: 44px;
  box-sizing: border-box;
  padding: var(--spacing-1) var(--spacing-4);
  border-bottom: var(--border-width) solid var(--color-border);
  overflow-x: auto;
}
.${A} .atb-stat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  background: var(--color-background-surface);
  white-space: nowrap;
}
.${A} .atb-stat strong {
  color: var(--color-text-primary);
  font-weight: 700;
}
.${A} .atb-stat--late {
  border-color: ${I};
  color: ${I};
  background: ${L};
}
.${A} .atb-stat--late strong { color: ${I}; }
.${A} .atb-stat--tight {
  border-color: ${j};
  color: ${j};
  background: ${N};
}
.${A} .atb-stat--tight strong { color: ${j}; }
.${A} .atb-stat--ok {
  border-color: ${P};
  color: ${P};
  background: ${F};
}
.${A} .atb-stat--ok strong { color: ${P}; }
/* --- board scroller ------------------------------------------------------ */
.${A} .atb-board {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
}
.${A} .atb-grid {
  display: grid;
  grid-template-columns: 232px ${B}px;
  width: max-content;
}
/* Axis row: 32px, sticky top. Corner cell sticky both axes. */
.${A} .atb-corner {
  position: sticky;
  top: 0;
  left: 0;
  z-index: 6;
  height: 32px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  padding: 0 var(--spacing-3);
  background: var(--color-background-surface);
  border-bottom: var(--border-width) solid var(--color-border);
  border-right: var(--border-width) solid var(--color-border);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${A} .atb-axis {
  position: sticky;
  top: 0;
  z-index: 5;
  height: 32px;
  box-sizing: border-box;
  background: var(--color-background-surface);
  border-bottom: var(--border-width) solid var(--color-border);
  position: sticky;
}
.${A} .atb-axis-inner {
  position: relative;
  width: ${B}px;
  height: 100%;
}
.${A} .atb-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  transform: translateX(-50%);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${A} .atb-now-chip {
  position: absolute;
  top: 4px;
  transform: translateX(-50%);
  padding: 1px 8px;
  border-radius: 999px;
  background: ${j};
  color: ${M};
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  white-space: nowrap;
  z-index: 1;
}
/* Stand column cells: sticky left, 116px rows. */
.${A} .atb-stand {
  position: sticky;
  left: 0;
  z-index: 4;
  height: 116px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  padding: 8px var(--spacing-3);
  background: var(--color-background-surface);
  border-bottom: var(--border-width) solid var(--color-border);
  border-right: var(--border-width) solid var(--color-border);
  overflow: hidden;
}
.${A} .atb-stand-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.${A} .atb-stand-code {
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.${A} .atb-plane {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--color-text-secondary);
}
.${A} .atb-flightline {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
}
.${A} .atb-flightline .atb-route {
  font-weight: 400;
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.${A} .atb-tailline {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 22px risk chip — text keeps its own ≥4.5:1 pair on the wash. */
.${A} .atb-risk {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  height: 22px;
  box-sizing: border-box;
  padding: 0 8px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: var(--color-text-secondary);
  background: var(--color-background-body);
}
.${A} .atb-risk--ontime { color: ${P}; border-color: ${P}; background: ${F}; }
.${A} .atb-risk--tight { color: ${j}; border-color: ${j}; background: ${N}; }
.${A} .atb-risk--late { color: ${I}; border-color: ${I}; background: ${L}; }
/* Timeline cells */
.${A} .atb-lanecell {
  position: relative;
  height: 116px;
  box-sizing: border-box;
  border-bottom: var(--border-width) solid var(--color-border);
  background:
    repeating-linear-gradient(
      to right,
      var(--color-border) 0,
      var(--color-border) 1px,
      transparent 1px,
      transparent 120px
    );
  background-color: var(--color-background-body);
}
.${A} .atb-lanecell--departed { opacity: 0.55; }
.${A} .atb-stand--departed > :not(.atb-risk) { opacity: 0.55; }
.${A} .atb-nowline {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  transform: translateX(-1px);
  background: ${j};
  opacity: 0.85;
  pointer-events: none;
}
.${A} .atb-openrow {
  display: flex;
  align-items: center;
  height: 100%;
  padding: 0 var(--spacing-4);
  font-size: 12px;
  color: var(--color-text-secondary);
}
/* Segments: 22px-tall real buttons on 26px lane pitch (8px row padding). */
.${A} .atb-seg {
  position: absolute;
  height: 22px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 6px;
  border-radius: 5px;
  border: var(--border-width) solid var(--color-border);
  background: var(--color-background-surface);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  cursor: pointer;
  transition: opacity 120ms ease, color 120ms ease;
}
.${A} .atb-seg--done {
  border-color: ${P};
  color: ${P};
  background: ${F};
}
.${A} .atb-seg--active {
  border-color: ${j};
  color: ${j};
  /* elapsed portion painted via --atb-pct set inline per segment */
  background: linear-gradient(
    to right,
    ${N} var(--atb-pct, 0%),
    var(--color-background-surface) var(--atb-pct, 0%)
  );
}
.${A} .atb-seg--pending {
  border-style: dashed;
  color: var(--color-text-secondary);
  background: var(--color-background-body);
}
.${A} .atb-seg--overrun,
.${A} .atb-seg--latecrit {
  border-color: ${I};
  color: ${I};
}
.${A} .atb-seg--selected {
  box-shadow: 0 0 0 2px var(--color-accent);
}
.${A} .atb-seg-label {
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.${A} .atb-seg-flag {
  display: inline-flex;
  flex-shrink: 0;
}
.${A} .atb-lane-empty {
  position: absolute;
  height: 22px;
  display: flex;
  align-items: center;
  font-size: 10.5px;
  color: var(--color-text-secondary);
  opacity: 0.8;
  white-space: nowrap;
}
/* --- detail bar ----------------------------------------------------------- */
.${A} .atb-detail {
  flex-shrink: 0;
  min-height: 108px;
  box-sizing: border-box;
  border-top: var(--border-width) solid var(--color-border);
  background: var(--color-background-surface);
  padding: var(--spacing-2) var(--spacing-4);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-2) var(--spacing-5);
}
.${A} .atb-detail-main {
  min-width: 260px;
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.${A} .atb-detail-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 700;
  min-width: 0;
}
.${A} .atb-detail-title .atb-detail-flight {
  font-weight: 600;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.${A} .atb-detail-note {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.${A} .atb-detail-times {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
}
.${A} .atb-detail-times strong {
  color: var(--color-text-primary);
  font-weight: 600;
}
.${A} .atb-detail-driver { color: ${I}; font-weight: 600; }
.${A} .atb-detail-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-2);
}
/* Density-grid contract: the detail bar's mutation buttons are the 40px
   touch path that compensates for the 22px segments. */
.${A} .atb-detail-actions button {
  min-height: 40px;
}
.${A} .atb-detail-hint {
  font-size: 12.5px;
  color: var(--color-text-secondary);
}
.${A} .atb-vh {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* --- responsive subtraction ------------------------------------------------ */
@media (max-width: 900px) {
  .${A} .atb-grid { grid-template-columns: 148px ${B}px; }
  .${A} .atb-flightline .atb-route { display: none; }
  .${A} .atb-tailline { display: none; }
}
@media (max-width: 600px) {
  .${A} .atb-grid { grid-template-columns: 116px ${B}px; }
  .${A} .atb-flightline { display: none; }
  .${A} .atb-plane { display: none; }
  .${A} .atb-detail { padding-bottom: var(--spacing-3); }
}
@media (prefers-reduced-motion: reduce) {
  .${A} .atb-seg { transition: none; }
}
`;function Q({size:e=22}){return(0,k.jsx)(`span`,{className:`atb-mark`,"aria-hidden":`true`,children:(0,k.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 22 22`,fill:`none`,children:[(0,k.jsx)(`rect`,{x:`2`,y:`4`,width:`18`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`2`,y:`8.4`,width:`18`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`2`,y:`13`,width:`4.4`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`8.8`,y:`13`,width:`4.4`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`15.6`,y:`13`,width:`4.4`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`2`,y:`17.4`,width:`4.4`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`8.8`,y:`17.4`,width:`4.4`,height:`2.6`,rx:`1.3`,fill:`currentColor`}),(0,k.jsx)(`rect`,{x:`15.6`,y:`17.4`,width:`4.4`,height:`2.6`,rx:`1.3`,fill:`currentColor`})]})})}function $({body:e}){let t=e===`wide`?21:18;return(0,k.jsx)(`span`,{className:`atb-plane`,"aria-hidden":`true`,children:(0,k.jsx)(`svg`,{width:t,height:t,viewBox:`0 0 20 20`,fill:`currentColor`,children:(0,k.jsx)(`path`,{d:`M9.2 1.6c.3-.9 1.3-.9 1.6 0l.7 2.2c.1.4.2.9.2 1.3v2.6l6.7 3.6c.4.2.6.6.6 1v1.1c0 .3-.3.5-.6.4l-6.7-1.9v3.4l1.9 1.5c.2.2.4.5.4.8v.9c0 .3-.3.5-.6.4l-3.4-.9-3.4.9c-.3.1-.6-.1-.6-.4v-.9c0-.3.1-.6.4-.8l1.9-1.5v-3.4l-6.7 1.9c-.3.1-.6-.1-.6-.4v-1.1c0-.4.2-.8.6-1l6.7-3.6V5.1c0-.4.1-.9.2-1.3l.7-2.2Z`})})})}var ee=[0,20,40,60,80,100,120,140];function te(){let[e,t]=(0,O.useState)({}),[n,r]=(0,O.useState)({turnId:`b3`,taskId:`fuel`}),[s,c]=(0,O.useState)(``),l=(0,O.useMemo)(()=>q.map(t=>Y(t,e)),[e]),d=(0,O.useMemo)(()=>X(l),[l]),p=d.turns===0?0:Math.round(d.onTime/d.turns*100),E=n===null?void 0:l.find(e=>e.turn.id===n.turnId),j=E!==void 0&&n!==null?E.tasks.find(e=>e.task.id===n.taskId):void 0,M=(e,n,r)=>{t(r);let i=q.find(t=>t.id===e);if(i===void 0||i.kind===`open`||i.kind===`departed`)return;let a=Y(i,r),o=X(q.map(e=>Y(e,r))),s=Math.round(o.onTime/o.turns*100),l=a.delta>0?`${a.delta} min late`:a.risk===`tight`?`tight, ${-a.delta}-min margin`:`on time, ${-a.delta}-min margin`;c(`${n} ${i.outbound} now projects off-block ${U(a.offBlock)} — ${l}. OTP ${o.onTime} of ${o.turns} (${s}%).`)},N=(t,n)=>{let r=`${t}.${n}`,i={...e,[r]:{...e[r]??{slip:0},completedAt:V}};M(t,`${K[n].label} completed at ${U(V)}.`,i)},P=(t,n,r)=>{let i=`${t}.${n}`,a=e[i]??{slip:0},o={...e,[i]:{...a,slip:a.slip+r}};M(t,`${K[n].label} slipped +${r} min.`,o)},F=(t,n)=>{let r=`${t}.${n}`,i={...e};delete i[r],M(t,`${K[n].label} reset to plan.`,i)},I=(0,k.jsx)(_,{children:(0,k.jsx)(`div`,{className:`atb-header-row`,children:(0,k.jsxs)(m,{gap:3,vAlign:`center`,wrap:`wrap`,children:[(0,k.jsx)(Q,{}),(0,k.jsx)(v,{size:`fill`,style:{minWidth:0},children:(0,k.jsxs)(y,{gap:0,children:[(0,k.jsxs)(m,{gap:2,vAlign:`center`,wrap:`wrap`,children:[(0,k.jsx)(b,{level:2,children:`Tarmac · Turnaround Board`}),(0,k.jsx)(S,{label:`Concourse B`,variant:`neutral`})]}),(0,k.jsx)(x,{type:`supporting`,color:`secondary`,children:`Meridian International · Wed Jul 8, 2026 · ops window 16:00–18:20 · ramp controller D. Ibarra`})]})}),(0,k.jsxs)(`span`,{className:`atb-stat ${d.late>0?`atb-stat--late`:`atb-stat--ok`}`,role:`status`,"aria-label":`On-time performance ${d.onTime} of ${d.turns} turns, ${p} percent`,children:[(0,k.jsx)(w,{icon:o,size:`xsm`,color:`inherit`}),`OTP `,(0,k.jsxs)(`strong`,{children:[d.onTime,`/`,d.turns]}),` · `,p,`%`]})]})})}),L=(0,k.jsxs)(`div`,{className:`atb-stats`,role:`group`,"aria-label":`Derived window statistics`,children:[(0,k.jsxs)(`span`,{className:`atb-stat`,children:[`Turns in window `,(0,k.jsx)(`strong`,{children:d.turns})]}),(0,k.jsxs)(`span`,{className:`atb-stat ${d.late>0?`atb-stat--late`:`atb-stat--ok`}`,children:[d.late>0?(0,k.jsx)(w,{icon:a,size:`xsm`,color:`inherit`}):(0,k.jsx)(w,{icon:i,size:`xsm`,color:`inherit`}),(0,k.jsx)(`strong`,{children:d.late}),` late`]}),(0,k.jsxs)(`span`,{className:`atb-stat ${d.tight>0?`atb-stat--tight`:``}`,children:[(0,k.jsx)(w,{icon:f,size:`xsm`,color:`inherit`}),(0,k.jsx)(`strong`,{children:d.tight}),` tight (<5m margin)`]}),(0,k.jsxs)(`span`,{className:`atb-stat ${d.lateMinutes>0?`atb-stat--late`:`atb-stat--ok`}`,children:[`Projected late minutes `,(0,k.jsx)(`strong`,{children:d.lateMinutes})]}),(0,k.jsxs)(`span`,{className:`atb-stat`,children:[(0,k.jsx)(w,{icon:D,size:`xsm`,color:`inherit`}),`Now `,(0,k.jsx)(`strong`,{children:U(V)})]})]}),B=(0,k.jsx)(`div`,{className:`atb-board`,role:`group`,"aria-label":`Turnaround Gantt, stands B2 to B8`,children:(0,k.jsxs)(`div`,{className:`atb-grid`,children:[(0,k.jsx)(`div`,{className:`atb-corner`,children:`Stand / Turn`}),(0,k.jsx)(`div`,{className:`atb-axis`,"aria-hidden":`true`,children:(0,k.jsxs)(`div`,{className:`atb-axis-inner`,children:[ee.map(e=>(0,k.jsx)(`span`,{className:`atb-tick`,style:{left:(e-R)*z},children:U(e)},e)),(0,k.jsxs)(`span`,{className:`atb-now-chip`,style:{left:432},children:[`NOW `,U(V)]})]})}),l.map(e=>{let{turn:t}=e;if(t.kind===`open`)return(0,k.jsx)(ne,{stand:t.stand,note:t.note},t.id);let i=t.kind===`departed`?e.delta<=0?`Departed ${U(t.offBlock)} · on time`:`Departed ${U(t.offBlock)} · ${W(e.delta)}`:e.delta>0?`${W(e.delta)} late · proj ${U(e.offBlock)}`:e.risk===`tight`?`Tight · ${-e.delta}m margin`:`On time · ${-e.delta}m margin`;return(0,k.jsx)(re,{derived:e,riskLabel:i,selection:n,onSelect:e=>r({turnId:t.id,taskId:e})},t.id)})]})}),H;if(E===void 0||j===void 0||E.turn.kind===`open`)H=(0,k.jsx)(`div`,{className:`atb-detail`,children:(0,k.jsx)(`span`,{className:`atb-detail-hint`,children:`Select a task segment on the board to see its schedule, dependency note, and the Complete / Slip controls.`})});else{let t=E.turn,n=K[j.task.id],r=t.kind===`departed`,a=t.kind===`inbound`,o=!r&&j.status===`active`,s=!r&&j.status!==`done`,c=e[`${t.id}.${j.task.id}`]!==void 0,l=E.tasks.find(e=>e.isCritical);H=(0,k.jsxs)(`div`,{className:`atb-detail`,children:[(0,k.jsxs)(`div`,{className:`atb-detail-main`,children:[(0,k.jsxs)(`span`,{className:`atb-detail-title`,children:[(0,k.jsx)(w,{icon:n.icon,size:`sm`,color:`inherit`}),n.label,(0,k.jsxs)(`span`,{className:`atb-detail-flight`,children:[t.outbound,` · stand `,t.stand,` · `,t.tail]})]}),(0,k.jsx)(`span`,{className:`atb-detail-note`,children:j.task.note}),(0,k.jsxs)(`div`,{className:`atb-detail-times`,children:[(0,k.jsxs)(`span`,{children:[`Sched `,(0,k.jsxs)(`strong`,{children:[U(j.task.sched),`–`,U(j.task.sched+j.task.dur)]})]}),(0,k.jsxs)(`span`,{children:[j.status===`done`?`Actual`:`Projected`,` `,(0,k.jsxs)(`strong`,{children:[U(j.start),`–`,U(j.end)]}),j.slip>0?` (slip +${j.slip}m)`:``]}),(0,k.jsxs)(`span`,{children:[`SOBT `,(0,k.jsx)(`strong`,{children:U(t.sobt)}),` · proj off-block`,` `,(0,k.jsx)(`strong`,{children:U(E.offBlock)}),` `,E.delta>0?(0,k.jsxs)(`span`,{className:`atb-detail-driver`,children:[W(E.delta),` late`]}):`(${-E.delta}m margin)`]}),l!==void 0&&(0,k.jsxs)(`span`,{children:[`Driver:`,` `,(0,k.jsxs)(`strong`,{children:[K[l.task.id].label,` ends `,U(l.end)]}),` `,`→ off-block `,U(E.offBlock)]})]})]}),(0,k.jsx)(`div`,{className:`atb-detail-actions`,children:r?(0,k.jsxs)(x,{type:`supporting`,color:`secondary`,children:[`Turn closed — departed `,U(t.offBlock),`.`]}):(0,k.jsxs)(k.Fragment,{children:[o?(0,k.jsx)(C,{label:`Complete now (${U(V)})`,variant:`primary`,size:`sm`,icon:(0,k.jsx)(w,{icon:i,size:`sm`,color:`inherit`}),onClick:()=>N(t.id,j.task.id)}):(0,k.jsx)(T,{content:j.status===`done`?`Already complete`:a?`Aircraft not on stand — ETA ${U(t.onBlocks)}`:`Not started — begins ${U(j.start)}`,children:(0,k.jsx)(`span`,{children:(0,k.jsx)(C,{label:`Complete now (${U(V)})`,variant:`primary`,size:`sm`,isDisabled:!0,icon:(0,k.jsx)(w,{icon:i,size:`sm`,color:`inherit`})})})}),(0,k.jsx)(C,{label:`Slip +5m`,variant:`secondary`,size:`sm`,isDisabled:!s,onClick:()=>P(t.id,j.task.id,5)}),(0,k.jsx)(C,{label:`Slip +15m`,variant:`secondary`,size:`sm`,isDisabled:!s,onClick:()=>P(t.id,j.task.id,15)}),(0,k.jsx)(C,{label:`Reset to plan`,variant:`ghost`,size:`sm`,isDisabled:!c,icon:(0,k.jsx)(w,{icon:u,size:`sm`,color:`inherit`}),onClick:()=>F(t.id,j.task.id)})]})})]})}return(0,k.jsxs)(`div`,{className:A,style:{height:`100dvh`,width:`100%`},children:[(0,k.jsx)(`style`,{children:Z}),(0,k.jsx)(h,{height:`fill`,header:I,content:(0,k.jsx)(g,{padding:0,children:(0,k.jsxs)(`div`,{className:`atb-content`,children:[(0,k.jsx)(`div`,{"aria-live":`polite`,className:`atb-vh`,children:s}),L,B,H]})})})]})}function ne({stand:e,note:t}){return(0,k.jsxs)(k.Fragment,{children:[(0,k.jsxs)(`div`,{className:`atb-stand`,children:[(0,k.jsx)(`div`,{className:`atb-stand-top`,children:(0,k.jsx)(`span`,{className:`atb-stand-code`,children:e})}),(0,k.jsx)(`span`,{className:`atb-risk`,children:`Open`})]}),(0,k.jsxs)(`div`,{className:`atb-lanecell`,children:[(0,k.jsx)(`div`,{className:`atb-nowline`,style:{left:432}}),(0,k.jsx)(`div`,{className:`atb-openrow`,children:t})]})]})}function re({derived:e,riskLabel:t,selection:n,onSelect:r}){let o=e.turn;if(o.kind===`open`)return null;let s=o.kind===`departed`,c=new Set(e.tasks.map(e=>e.task.id));return(0,k.jsxs)(k.Fragment,{children:[(0,k.jsxs)(`div`,{className:`atb-stand${s?` atb-stand--departed`:``}`,children:[(0,k.jsxs)(`div`,{className:`atb-stand-top`,children:[(0,k.jsx)(`span`,{className:`atb-stand-code`,children:o.stand}),(0,k.jsx)($,{body:o.body}),(0,k.jsxs)(`span`,{className:`atb-flightline`,children:[o.outbound,(0,k.jsx)(`span`,{className:`atb-route`,children:o.route})]})]}),(0,k.jsxs)(`span`,{className:`atb-tailline`,children:[o.tail,` · `,o.type,` · in `,o.inbound,` ·`,` `,o.kind===`inbound`?`ETA ${U(o.onBlocks)}`:`on blocks ${U(o.onBlocks)}`,` `,`· SOBT `,U(o.sobt)]}),(0,k.jsxs)(`span`,{className:`atb-risk atb-risk--${e.risk===`late`?`late`:s||e.risk===`ontime`?`ontime`:`tight`}`,children:[e.risk===`late`?(0,k.jsx)(w,{icon:a,size:`xsm`,color:`inherit`}):(0,k.jsx)(w,{icon:i,size:`xsm`,color:`inherit`}),t]})]}),(0,k.jsxs)(`div`,{className:`atb-lanecell${s?` atb-lanecell--departed`:``}`,children:[(0,k.jsx)(`div`,{className:`atb-nowline`,style:{left:432}}),e.tasks.map(t=>(0,k.jsx)(ie,{turnId:o.id,flight:o.outbound,derivedTask:t,isSelected:n!==null&&n.turnId===o.id&&n.taskId===t.task.id,isTurnLate:e.delta>0,onSelect:r},t.task.id)),G.filter(e=>!c.has(e)).map(e=>(0,k.jsxs)(`span`,{className:`atb-lane-empty`,style:{top:8+K[e].lane*26,left:442},children:[`No `,e,` this turn — quick-turn profile`]},e))]})]})}function ie({turnId:e,flight:t,derivedTask:n,isSelected:r,isTurnLate:i,onSelect:a}){let{task:o,start:c,end:l,status:u,isCritical:d,isOverrun:f}=n,p=K[o.id],m=(c-R)*z,h=Math.max((l-c)*z,16),g=u===`active`?Math.round(Math.min(Math.max((V-c)/(l-c),0),1)*100):0,_=h>=96;return(0,k.jsxs)(`button`,{type:`button`,className:`atb-seg atb-focusable ${u===`done`?`atb-seg--done`:u===`active`?`atb-seg--active`:`atb-seg--pending`}${f?` atb-seg--overrun`:d&&i?` atb-seg--latecrit`:``}${r?` atb-seg--selected`:``}`,style:{left:m,width:h,top:8+p.lane*26,"--atb-pct":`${g}%`},"aria-pressed":r,"aria-label":`${p.label}, ${t}: ${u}, ${U(c)} to ${U(l)}${d?`, pushback driver`:``}`,onClick:()=>a(o.id),children:[(0,k.jsx)(w,{icon:p.icon,size:`xsm`,color:`inherit`}),_&&(0,k.jsxs)(`span`,{className:`atb-seg-label`,children:[p.label,` `,U(c),`–`,U(l)]}),d&&(0,k.jsx)(T,{content:`Pushback driver — this task's end sets the off-block time`,children:(0,k.jsx)(`span`,{className:`atb-seg-flag`,children:(0,k.jsx)(w,{icon:s,size:`xsm`,color:`inherit`})})})]})}export{te as default};