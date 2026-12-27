import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./camera-MOdrXy2q.js";import{b as i,o as a}from"./index-BiEvaG1F.js";import{t as o}from"./clipboard-check-ChJkcqPP.js";import{t as s}from"./flag-DPlw8qe9.js";import{t as c}from"./mail-DcJ4FbTw.js";import{t as l}from"./phone-B2XUDlH4.js";import{t as u}from"./rotate-ccw-BkjUfKOt.js";import{t as d}from"./shield-check-CLu8uuna.js";import{t as ee}from"./timer-DSQl7_5g.js";import{t as te}from"./undo-D7j7ZyPZ.js";import{t as f}from"./HStack-Bnspi2EH.js";import{n as p,t as ne}from"./LayoutContent-4DYfvdxZ.js";import{t as re}from"./LayoutHeader-DS6zIQuH.js";import{t as ie}from"./StackItem-CVY5Ztvv.js";import{t as m}from"./VStack-B_nZLQMl.js";import{t as ae}from"./Heading-X3CsN2aJ.js";import{t as h}from"./Text-C8xaQ7M3.js";import{t as g}from"./Button-CSucl-c8.js";import{t as _}from"./Icon-CfkWeGtN.js";var v=e(t(),1),y=n(),b=`tpl-waste-route-exception-board`,x=`light-dark(#556B2F, #B8C255)`,S=`light-dark(#FFFFFF, #22270D)`,C=`light-dark(rgba(85, 107, 47, 0.10), rgba(184, 194, 85, 0.14))`,w=`light-dark(#15803D, #4ADE80)`,T=`light-dark(rgba(21, 128, 61, 0.10), rgba(74, 222, 128, 0.14))`,E=`light-dark(#B45309, #FBBF24)`,D=`light-dark(rgba(180, 83, 9, 0.10), rgba(251, 191, 36, 0.14))`,O=`light-dark(#DC2626, #F87171)`,k=`light-dark(rgba(220, 38, 38, 0.09), rgba(248, 113, 113, 0.14))`,A=785,j=990,M=6,oe=4;function N(e){let t=Math.floor(e/60)%24,n=e%60;return`${String(t).padStart(2,`0`)}:${String(n).padStart(2,`0`)}`}var P={district:`Barlow Heights · Thursday residential`,date:`Thu Jul 9, 2026`,depot:`Transfer Station 3, Gate B`},F=[{id:`T-41`,route:`R-112`,area:`Kestrel Hills`,driver:`M. Duarte`,stops:82,progress:63,projFinishMin:940},{id:`T-38`,route:`R-108`,area:`Old Mill north`,driver:`J. Okonkwo`,stops:76,progress:76,projFinishMin:761},{id:`T-52`,route:`R-115`,area:`Fairground loop`,driver:`P. Lindqvist`,stops:88,progress:50,projFinishMin:985},{id:`T-19`,route:`R-103`,area:`Cannery flats`,driver:`S. Whitcomb`,stops:71,progress:59,projFinishMin:905},{id:`T-44`,route:`R-119`,area:`Hillside terraces`,driver:`A. Benally`,stops:93,progress:40,projFinishMin:1015},{id:`T-27`,route:`R-121`,area:`Riverbend court`,driver:`L. Fontaine`,stops:64,progress:55,projFinishMin:890}],I=new Map(F.map(e=>[e.id,e])),L=[{id:`E-01`,truckId:`T-41`,stop:34,type:`blocked`,address:`1418 Kestrel Wy`,narrative:`Cart enclosure blocked by a parked silver sedan; driver could not stage the arm. Two photos on file show plate and clearance.`,reportedMin:552,photos:2},{id:`E-02`,truckId:`T-41`,stop:55,type:`notout`,address:`902 Larkspur Ct`,narrative:`Cart not at curb at pass (10:44). Resident called 311 at 10:41 claiming set-out by 06:30; one drive-by photo on file shows empty curb.`,reportedMin:644,photos:1},{id:`E-03`,truckId:`T-52`,stop:12,type:`contamination`,address:`77 Fairground Rd`,narrative:`Recycling cart roughly 40% plastic film plus a garden hose wrapped around the paper load. Left unserviced per contamination policy.`,reportedMin:511,photos:2},{id:`E-04`,truckId:`T-52`,stop:29,type:`overflow`,address:`310 Midway Ave`,narrative:`Lid open past 60° with three extra bags stacked beside the cart. Third overflow at this address this cycle.`,reportedMin:598,photos:1},{id:`E-05`,truckId:`T-52`,stop:41,type:`damaged`,address:`5 Carousel Ln`,narrative:`Cracked lid hinge and a missing rear wheel — cart tips on the lift cycle. Driver skipped the tip to avoid a spill; no photo taken.`,reportedMin:637,photos:0},{id:`E-06`,truckId:`T-19`,stop:22,type:`blocked`,address:`66 Cannery Row W`,narrative:`Construction dumpster from the mill renovation is parked across the alley enclosure. GC contact posted on the fence; photo on file.`,reportedMin:675,photos:1},{id:`E-07`,truckId:`T-44`,stop:18,type:`missed`,address:`2201 Terrace View Dr, Bldg C rear alley (shared)`,narrative:`Route deviation around the Terrace View water-main dig skipped stops 16–19 on the first pass; stop 18 confirmed missed by the resident and the supervisor drive-back.`,reportedMin:740,photos:0}],R=new Map(L.map(e=>[e.id,e])),z={blocked:{label:`Blocked bin`,noticeTemplate:`Access blocked — reschedule card`},notout:{label:`Cart not out`,noticeTemplate:`Cart not out — courtesy card`},contamination:{label:`Contaminated cart`,noticeTemplate:`Contamination — education mailer`},overflow:{label:`Overflowing cart`,noticeTemplate:`Overflow — extra-bag fee notice`},damaged:{label:`Damaged cart`,noticeTemplate:`Damaged cart — replacement order`},missed:{label:`Missed pickup`,noticeTemplate:`Missed pickup — make-up day card`}},se=[{id:`N-01`,address:`445 Alder St`,template:`Cart not out — courtesy card`,filed:`08:12 · T-27`},{id:`N-02`,address:`12 Quarry Rd`,template:`Contamination — education mailer`,filed:`09:05 · T-38`}],B={photo:`Driver photo`,supervisor:`Supervisor verification`,"resident-call":`Resident call log`};function ce(e,t){let n=new Map(t.map(e=>[e.excId,e])),r=new Map;for(let t of L)t.truckId===e.id&&r.set(t.stop,t);let i=[],a=[],o=0,s=0,c=0;for(let t=1;t<=e.stops;t++){let l=r.get(t);if(l!=null){let e=n.get(l.id);e==null?(i.push(`exception`),a.push(l)):e.action===`return`?(i.push(`served`),o++,c++):(i.push(`notice`),s++)}else t<=e.progress?(i.push(`served`),o++):i.push(`pending`)}let l=o+s,u=e.projFinishMin+c*M,d=l===e.stops&&a.length===0?`complete`:u>j?`pastcutoff`:`onpace`;return{truck:e,stopStates:i,served:o,noticed:s,addressed:l,addressedPct:Math.round(l/e.stops*100),openExceptions:a,finishMin:u,pace:d}}var le={complete:{label:`Complete`,color:w,tint:T},onpace:{label:`On pace`,color:x,tint:C},pastcutoff:{label:`Past 16:30 cutoff`,color:O,tint:k}},V=`
.${b} {
  height: 100dvh;
  min-height: 0;
  display: flex;
  flex-direction: column;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
  background: var(--color-background-body);
}
.${b} .hc-vh {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.${b} button { font: inherit; color: inherit; }
.${b} :is(button, [role='button'], input):focus-visible {
  outline: 2px solid ${x};
  outline-offset: 2px;
}
/* ---- header ---------------------------------------------------------------- */
.${b} .hc-brandmark {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: ${C};
  flex-shrink: 0;
}
.${b} .hc-chiprow { display: flex; align-items: center; gap: var(--spacing-2); flex-wrap: wrap; }
.${b} .hc-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 11px;
  border: var(--border-width) solid var(--color-border);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  background: var(--color-background-body);
}
.${b} .hc-chip[data-tone='brand'] { color: ${x}; background: ${C}; border-color: transparent; }
.${b} .hc-chip[data-tone='ok'] { color: ${w}; background: ${T}; border-color: transparent; }
.${b} .hc-chip[data-tone='notice'] { color: ${E}; background: ${D}; border-color: transparent; }
.${b} .hc-chip[data-tone='exc'] { color: ${O}; background: ${k}; border-color: transparent; }
/* ---- frame: 1fr work column + 400px resolution rail ------------------------ */
.${b} .hc-frame {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 400px;
}
.${b} .hc-work {
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  border-right: var(--border-width) solid var(--color-border);
}
.${b} .hc-sectionhead {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-height: 36px;
  padding: 6px var(--spacing-4) 0;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
/* ---- route strips: 84px = truck cell 224 + band + stat cell 96 ------------- */
.${b} .hc-strip {
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr) 96px;
  gap: var(--spacing-3);
  align-items: center;
  min-height: 84px;
  padding: 8px var(--spacing-4);
  border-bottom: var(--border-width) solid var(--color-border);
}
.${b} .hc-truckcell { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.${b} .hc-truckline {
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
  overflow: hidden;
}
.${b} .hc-truckid { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
.${b} .hc-truckroute { font-size: 12px; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
.${b} .hc-truckarea {
  font-size: 12px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .hc-pacechip {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* Tick band: 36px tall; each stop is a flex:1 cell so 64–93 stops always fit. */
.${b} .hc-band {
  display: flex;
  align-items: flex-end;
  gap: 1px;
  height: 36px;
  min-width: 0;
}
.${b} .hc-tick { flex: 1 1 0; min-width: 1px; border-radius: 1px; }
.${b} .hc-tick[data-state='served'] { height: 16px; background: ${x}; opacity: 0.85; }
.${b} .hc-tick[data-state='pending'] { height: 8px; background: var(--color-border); }
.${b} .hc-tick[data-state='notice'] { height: 16px; background: ${E}; }
/* Exception diamonds: real buttons, ~10px wide — compensated by the 40px+
   cards and rail buttons (see the container-policy note in the header). */
.${b} .hc-tickbtn {
  flex: 1.6 1 0;
  min-width: 8px;
  height: 26px;
  padding: 0;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.${b} .hc-tickbtn svg { display: block; }
.${b} .hc-statcell {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  white-space: nowrap;
}
.${b} .hc-statpct { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; }
.${b} .hc-statsub { font-size: 11px; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
/* ---- exception cards: wrap grid, min 240px --------------------------------- */
.${b} .hc-cardgrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--spacing-3);
  padding: var(--spacing-3) var(--spacing-4) var(--spacing-5);
}
.${b} .hc-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  border: var(--border-width) solid var(--color-border);
  background: var(--color-background-body);
  text-align: left;
  cursor: pointer;
  min-height: 40px;
}
.${b} .hc-card[aria-pressed='true'] {
  border-color: ${x};
  background: ${C};
  box-shadow: inset 0 0 0 1px ${x};
}
.${b} .hc-cardtop { display: flex; align-items: center; gap: 8px; min-width: 0; }
.${b} .hc-cardtype { font-size: 13px; font-weight: 600; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.${b} .hc-cardstop { font-size: 11px; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.${b} .hc-cardaddress {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .hc-cardmeta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.${b} .hc-emptycards {
  padding: var(--spacing-4);
  margin: var(--spacing-3) var(--spacing-4) var(--spacing-5);
  border: var(--border-width) dashed var(--color-border);
  border-radius: 10px;
  font-size: 13px;
  color: var(--color-text-secondary);
  text-align: center;
}
/* ---- resolution rail (400px) ------------------------------------------------ */
.${b} .hc-rail {
  min-height: 0;
  overflow-y: auto;
  padding: var(--spacing-4);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-4);
}
.${b} .hc-railsection { display: flex; flex-direction: column; gap: var(--spacing-2); }
.${b} .hc-railtitle { font-size: 15px; font-weight: 600; margin: 0; }
.${b} .hc-overline {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.${b} .hc-narrative {
  padding: 8px 10px;
  border-radius: 8px;
  border: var(--border-width) solid var(--color-border);
  background: var(--color-background-muted);
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}
/* Proof picker: 40px radio rows; the resolve buttons gate on a selection. */
.${b} .hc-proof {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 10px;
  border-radius: 8px;
  border: var(--border-width) solid var(--color-border);
  cursor: pointer;
  font-size: 13px;
}
.${b} .hc-proof[data-checked='true'] {
  border-color: ${x};
  background: ${C};
  box-shadow: inset 0 0 0 1px ${x};
}
.${b} .hc-proof[data-disabled='true'] { opacity: 0.5; cursor: not-allowed; }
.${b} .hc-proof input { position: absolute; opacity: 0; pointer-events: none; }
.${b} .hc-proofmeta { margin-left: auto; font-size: 11px; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.${b} .hc-actions { display: flex; flex-wrap: wrap; gap: var(--spacing-2); }
/* Notice queue + resolution log: 44px rows. */
.${b} .hc-listrow {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-height: 44px;
  padding: 4px 8px;
  border-radius: 8px;
}
.${b} .hc-listrow + .hc-listrow { margin-top: 2px; }
.${b} .hc-listrow[data-fresh='true'] { background: ${D}; }
.${b} .hc-listbody { min-width: 0; flex: 1; }
.${b} .hc-listprimary {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .hc-listmeta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .hc-listtrail { font-size: 11px; color: var(--color-text-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
/* ---- responsive subtraction -------------------------------------------------- */
@media (max-width: 980px) {
  .${b} { height: auto; min-height: 100dvh; }
  .${b} .hc-frame { grid-template-columns: minmax(0, 1fr); }
  .${b} .hc-work { border-right: none; overflow-y: visible; }
  .${b} .hc-rail { border-top: var(--border-width) solid var(--color-border); }
}
@media (max-width: 640px) {
  .${b} .hc-strip { grid-template-columns: 120px minmax(0, 1fr) 56px; gap: var(--spacing-2); }
  .${b} .hc-truckarea, .${b} .hc-truckroute { display: none; }
  .${b} .hc-statsub { display: none; }
  .${b} .hc-band { gap: 0; }
  .${b} .hc-cardgrid { grid-template-columns: minmax(0, 1fr); }
  .${b} .hc-actions > * { width: 100%; }
}
`;function H(){return(0,y.jsxs)(`svg`,{width:20,height:20,viewBox:`0 0 20 20`,"aria-hidden":!0,focusable:`false`,children:[(0,y.jsx)(`path`,{d:`M 5 6 h 10 l -1.2 8.5 a 1.6 1.6 0 0 1 -1.6 1.4 h -4.4 a 1.6 1.6 0 0 1 -1.6 -1.4 Z`,fill:x}),(0,y.jsx)(`rect`,{x:4,y:4,width:12,height:2,rx:1,fill:x}),(0,y.jsx)(`rect`,{x:8,y:2.4,width:4,height:2,rx:1,fill:x}),(0,y.jsx)(`path`,{d:`M 7.6 10 l 1.8 1.8 l 3.2 -3.6`,fill:`none`,stroke:S,strokeWidth:1.7,strokeLinecap:`round`,strokeLinejoin:`round`})]})}function U({ghost:e=!1}){return(0,y.jsxs)(`g`,{stroke:`currentColor`,strokeWidth:1.5,fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`,strokeDasharray:e?`2.4 2.2`:void 0,children:[(0,y.jsx)(`path`,{d:`M 6 7.5 h 10 l -1 9 a 1.5 1.5 0 0 1 -1.5 1.3 h -5 a 1.5 1.5 0 0 1 -1.5 -1.3 Z`}),(0,y.jsx)(`path`,{d:`M 5 7.5 h 12`})]})}function ue({type:e}){return(0,y.jsxs)(`svg`,{width:22,height:22,viewBox:`0 0 22 22`,"aria-hidden":!0,focusable:`false`,style:{flexShrink:0},children:[e===`notout`?(0,y.jsx)(U,{ghost:!0}):(0,y.jsx)(U,{}),e===`blocked`&&(0,y.jsxs)(`g`,{fill:`currentColor`,children:[(0,y.jsx)(`path`,{d:`M 1.5 15.5 q 1.2 -2.6 2.6 -2.6 h 3.4 q 1.4 0 2.2 1.6 l 0.6 1 h -8.8 Z`,opacity:.9}),(0,y.jsx)(`rect`,{x:1,y:15.3,width:10,height:2,rx:1}),(0,y.jsx)(`circle`,{cx:4,cy:18.4,r:1.3}),(0,y.jsx)(`circle`,{cx:9,cy:18.4,r:1.3})]}),e===`notout`&&(0,y.jsx)(`path`,{d:`M 9.2 11 q 1.8 -2.6 3.6 0`,stroke:`currentColor`,strokeWidth:1.4,fill:`none`,strokeLinecap:`round`}),e===`contamination`&&(0,y.jsxs)(`g`,{children:[(0,y.jsx)(`path`,{d:`M 8 7 q 1 -3.4 3 -4.4 q 3 -1.4 3.6 1 q 0.4 1.8 -2.2 2.2`,stroke:`currentColor`,strokeWidth:1.4,fill:`none`,strokeLinecap:`round`}),(0,y.jsx)(`circle`,{cx:11,cy:12.6,r:1.1,fill:`currentColor`}),(0,y.jsx)(`rect`,{x:10.3,y:9,width:1.4,height:2.4,rx:.7,fill:`currentColor`})]}),e===`overflow`&&(0,y.jsxs)(`g`,{children:[(0,y.jsx)(`path`,{d:`M 6 7.5 l 8.6 -3.4`,stroke:`currentColor`,strokeWidth:1.6,strokeLinecap:`round`}),(0,y.jsx)(`circle`,{cx:19,cy:15,r:2.2,fill:`currentColor`,opacity:.85}),(0,y.jsx)(`circle`,{cx:18,cy:18.4,r:1.7,fill:`currentColor`,opacity:.85})]}),e===`damaged`&&(0,y.jsx)(`path`,{d:`M 9 7.5 l 1.6 3.2 l -2.4 1.8 l 2.2 3`,stroke:`currentColor`,strokeWidth:1.5,fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`}),e===`missed`&&(0,y.jsxs)(`g`,{stroke:`currentColor`,strokeWidth:1.3,fill:`none`,strokeLinecap:`round`,children:[(0,y.jsx)(`circle`,{cx:17,cy:5.4,r:3.4,fill:`var(--color-background-body)`}),(0,y.jsx)(`path`,{d:`M 17 3.6 v 1.9 l 1.4 0.9`})]})]})}function de({selected:e}){return(0,y.jsx)(`svg`,{width:14,height:14,viewBox:`0 0 14 14`,"aria-hidden":!0,focusable:`false`,children:(0,y.jsx)(`rect`,{x:3.2,y:3.2,width:7.6,height:7.6,rx:1.4,transform:`rotate(45 7 7)`,fill:O,stroke:e?`var(--color-text-primary)`:`transparent`,strokeWidth:1.4})})}function W(){let[e,t]=(0,v.useState)([]),[n,x]=(0,v.useState)(`E-01`),[S,C]=(0,v.useState)({}),[w,T]=(0,v.useState)(``),E=(0,v.useMemo)(()=>F.map(t=>ce(t,e)),[e]),D=new Map(E.map(e=>[e.truck.id,e])),k=E.reduce((e,t)=>e+t.truck.stops,0),U=E.reduce((e,t)=>e+t.addressed,0),W=Math.round(U/k*100),G=L.filter(t=>!e.some(e=>e.excId===t.id)).sort((e,t)=>e.reportedMin-t.reportedMin),fe=E.filter(e=>e.pace===`onpace`).length,pe=E.filter(e=>e.pace===`complete`).length,K=E.filter(e=>e.pace===`pastcutoff`).length,q=[...se.map(e=>({...e,fresh:!1})),...e.filter(e=>e.action===`notice`).map(e=>{let t=R.get(e.excId);return{id:`N-${e.excId}`,address:t?.address??`—`,template:t==null?`—`:z[t.type].noticeTemplate,filed:`${N(e.stamp)} · ${t?.truckId??`—`}`,fresh:!0}})],J=R.get(n),Y=e.find(e=>e.excId===n),X=J==null?void 0:D.get(J.truckId),Z=J==null?void 0:S[J.id]??(J.photos>0?`photo`:void 0),Q=e=>{x(e);let t=R.get(e);t!=null&&T(`Selected ${e} — ${z[t.type].label} at ${t.address}, ${t.truckId} stop ${t.stop}.`)},$=e=>{if(J==null||Y!=null||Z==null)return;let n=J,r=Z,i=D.get(n.truckId);t(t=>[...t,{excId:n.id,action:e,proof:r,stamp:A+oe*(t.length+1)}]);let a=G.find(e=>e.id!==n.id);if(a!=null&&x(a.id),i!=null){let t=i.addressed+1,a=Math.round(t/i.truck.stops*100);if(e===`return`){let e=i.finishMin+M;T(`${n.id} resolved — returned and served with ${B[r].toLowerCase()}. ${n.truckId} is now ${a}% addressed, projected finish ${N(e)}${e>j?` — past the 16:30 cutoff`:``}.`)}else T(`${n.id} resolved — notice queued (${z[n.type].noticeTemplate}). ${n.truckId} is now ${a}% addressed.`)}};return(0,y.jsxs)(`div`,{className:b,children:[(0,y.jsx)(`style`,{children:V}),(0,y.jsx)(`div`,{className:`hc-vh`,"aria-live":`polite`,children:w}),(0,y.jsx)(p,{height:`fill`,header:(0,y.jsx)(re,{hasDivider:!0,children:(0,y.jsxs)(f,{gap:3,vAlign:`center`,wrap:`wrap`,children:[(0,y.jsx)(`span`,{className:`hc-brandmark`,children:(0,y.jsx)(H,{})}),(0,y.jsx)(ie,{size:`fill`,children:(0,y.jsxs)(m,{gap:0,children:[(0,y.jsx)(ae,{level:1,children:`Haulcheck · Route Exception Board`}),(0,y.jsxs)(h,{type:`supporting`,size:`sm`,color:`secondary`,children:[P.district,` · `,P.date,` · `,P.depot]})]})}),(0,y.jsxs)(`div`,{className:`hc-chiprow`,children:[(0,y.jsxs)(`span`,{className:`hc-chip`,"data-tone":`brand`,children:[(0,y.jsx)(_,{icon:ee,size:`xsm`,color:`inherit`}),`Board clock `,N(A)]}),(0,y.jsxs)(`span`,{className:`hc-chip`,"data-tone":`brand`,children:[U,`/`,k,` addressed · `,W,`%`]}),(0,y.jsxs)(`span`,{className:`hc-chip`,"data-tone":G.length>0?`exc`:`ok`,children:[(0,y.jsx)(_,{icon:G.length>0?a:i,size:`xsm`,color:`inherit`}),G.length>0?`${G.length} open exception${G.length===1?``:`s`}`:`Exceptions clear`]}),(0,y.jsxs)(`span`,{className:`hc-chip`,"data-tone":`notice`,children:[(0,y.jsx)(_,{icon:c,size:`xsm`,color:`inherit`}),q.length,` notices queued`]}),(0,y.jsxs)(`span`,{className:`hc-chip`,"data-tone":K>0?`exc`:`ok`,children:[(0,y.jsx)(_,{icon:s,size:`xsm`,color:`inherit`}),fe,` on pace · `,pe,` complete · `,K,` past cutoff`]})]})]})}),content:(0,y.jsx)(ne,{padding:0,role:`main`,label:`Route exception board`,children:(0,y.jsxs)(`div`,{className:`hc-frame`,children:[(0,y.jsxs)(`div`,{className:`hc-work`,children:[(0,y.jsxs)(`div`,{className:`hc-sectionhead`,children:[`Route strips · stop ticks · cutoff `,N(j)]}),E.map(e=>{let t=le[e.pace];return(0,y.jsxs)(`div`,{className:`hc-strip`,children:[(0,y.jsxs)(`div`,{className:`hc-truckcell`,children:[(0,y.jsxs)(`span`,{className:`hc-truckline`,children:[(0,y.jsx)(`span`,{className:`hc-truckid`,children:e.truck.id}),(0,y.jsxs)(`span`,{className:`hc-truckroute`,children:[e.truck.route,` · `,e.truck.area]})]}),(0,y.jsx)(`span`,{className:`hc-truckarea`,children:e.truck.driver}),(0,y.jsxs)(`span`,{className:`hc-pacechip`,style:{color:t.color,background:t.tint},children:[t.label,e.pace!==`complete`&&` · ${N(e.finishMin)}`]})]}),(0,y.jsx)(`div`,{className:`hc-band`,role:`group`,"aria-label":`${e.truck.id} stop ticks: ${e.served} served, ${e.noticed} noticed, ${e.openExceptions.length} open exceptions, ${e.truck.stops-e.addressed-e.openExceptions.length} pending of ${e.truck.stops}`,children:e.stopStates.map((t,r)=>{let i=r+1;if(t===`exception`){let t=e.openExceptions.find(e=>e.stop===i);if(t!=null)return(0,y.jsx)(`button`,{type:`button`,className:`hc-tickbtn`,"aria-pressed":t.id===n,"aria-label":`${t.id} — ${z[t.type].label} at stop ${i}, ${t.address}`,onClick:()=>Q(t.id),children:(0,y.jsx)(de,{selected:t.id===n})},i)}return(0,y.jsx)(`span`,{className:`hc-tick`,"data-state":t,"aria-hidden":!0},i)})}),(0,y.jsxs)(`div`,{className:`hc-statcell`,children:[(0,y.jsxs)(`span`,{className:`hc-statpct`,children:[e.addressedPct,`%`]}),(0,y.jsxs)(`span`,{className:`hc-statsub`,children:[e.served,`/`,e.truck.stops,` served`]}),(0,y.jsx)(`span`,{className:`hc-statsub`,children:e.pace===`complete`?`done ${N(e.finishMin)}`:`finish ${N(e.finishMin)}`})]})]},e.truck.id)}),(0,y.jsxs)(`div`,{className:`hc-sectionhead`,children:[`Open exceptions · oldest first · `,G.length]}),G.length===0?(0,y.jsxs)(`div`,{className:`hc-emptycards`,children:[`All exceptions resolved — `,q.length,` notices queued for the Friday mail run. Undo from the resolution log to reopen one.`]}):(0,y.jsx)(`div`,{className:`hc-cardgrid`,children:G.map(e=>(0,y.jsxs)(`button`,{type:`button`,className:`hc-card`,"aria-pressed":e.id===n,onClick:()=>Q(e.id),children:[(0,y.jsxs)(`span`,{className:`hc-cardtop`,children:[(0,y.jsx)(`span`,{style:{color:O,display:`inline-flex`},children:(0,y.jsx)(ue,{type:e.type})}),(0,y.jsx)(`span`,{className:`hc-cardtype`,children:z[e.type].label}),(0,y.jsxs)(`span`,{className:`hc-cardstop`,children:[e.truckId,` · stop `,e.stop]})]}),(0,y.jsx)(`span`,{className:`hc-cardaddress`,children:e.address}),(0,y.jsxs)(`span`,{className:`hc-cardmeta`,children:[(0,y.jsx)(`span`,{children:e.id}),(0,y.jsxs)(`span`,{children:[`reported `,N(e.reportedMin)]}),(0,y.jsxs)(`span`,{style:{display:`inline-flex`,alignItems:`center`,gap:3},children:[(0,y.jsx)(_,{icon:r,size:`xsm`,color:`inherit`}),e.photos]})]})]},e.id))})]}),(0,y.jsxs)(`div`,{className:`hc-rail`,role:`complementary`,"aria-label":`Exception resolution`,children:[J==null?(0,y.jsxs)(`div`,{className:`hc-railsection`,children:[(0,y.jsx)(`h2`,{className:`hc-railtitle`,children:`No exception selected`}),(0,y.jsx)(h,{type:`supporting`,size:`sm`,color:`secondary`,children:`Pick a diamond on a route strip or an exception card to triage it.`})]}):(0,y.jsxs)(`div`,{className:`hc-railsection`,children:[(0,y.jsxs)(`span`,{className:`hc-overline`,children:[J.id,` · `,J.truckId,` `,I.get(J.truckId)?.route,` · stop `,J.stop,` `,`of `,I.get(J.truckId)?.stops]}),(0,y.jsxs)(`h2`,{className:`hc-railtitle`,children:[z[J.type].label,` — `,J.address]}),(0,y.jsx)(`div`,{className:`hc-narrative`,children:J.narrative}),(0,y.jsxs)(`div`,{className:`hc-chiprow`,children:[(0,y.jsxs)(`span`,{className:`hc-chip`,children:[`reported `,N(J.reportedMin)]}),(0,y.jsxs)(`span`,{className:`hc-chip`,children:[(0,y.jsx)(_,{icon:r,size:`xsm`,color:`inherit`}),J.photos,` photo`,J.photos===1?``:`s`,` on file`]}),X!=null&&(0,y.jsxs)(`span`,{className:`hc-chip`,"data-tone":X.pace===`pastcutoff`?`exc`:`brand`,children:[J.truckId,` finish `,N(X.finishMin)]})]}),Y==null?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`span`,{className:`hc-overline`,children:`Proof — required to resolve`}),[[`photo`,r,J.photos===0,J.photos>0?`${J.photos} on file`:`none on file`],[`supervisor`,d,!1,`radio S. Ferro`],[`resident-call`,l,!1,`311 call log`]].map(([e,t,n,r])=>(0,y.jsxs)(`label`,{className:`hc-proof`,"data-checked":Z===e,"data-disabled":n,children:[(0,y.jsx)(`input`,{type:`radio`,name:`hc-proof-${J.id}`,checked:Z===e,disabled:n,onChange:()=>C(t=>({...t,[J.id]:e}))}),(0,y.jsx)(_,{icon:t,size:`sm`,color:`secondary`}),B[e],(0,y.jsx)(`span`,{className:`hc-proofmeta`,children:r})]},e)),(0,y.jsxs)(`div`,{className:`hc-actions`,children:[(0,y.jsx)(g,{label:`Return & serve · +${M} min`,icon:(0,y.jsx)(_,{icon:u,size:`sm`}),isDisabled:Z==null,onClick:()=>$(`return`)}),(0,y.jsx)(g,{label:`Leave notice · ${z[J.type].noticeTemplate.split(` — `)[1]??`card`}`,variant:`secondary`,icon:(0,y.jsx)(_,{icon:c,size:`sm`}),isDisabled:Z==null,onClick:()=>$(`notice`)})]}),Z==null&&(0,y.jsx)(h,{type:`supporting`,size:`sm`,color:`secondary`,children:`Select a proof source to enable resolution — no photo is on file for this exception.`})]}):(0,y.jsxs)(`div`,{className:`hc-narrative`,children:[`Resolved at `,N(Y.stamp),` —`,` `,Y.action===`return`?`returned & served`:`notice queued`,` `,`with `,B[Y.proof].toLowerCase(),`. Undo from the resolution log to reopen.`]})]}),(0,y.jsxs)(`div`,{className:`hc-railsection`,children:[(0,y.jsx)(`span`,{className:`hc-overline`,children:`Resident notice queue · mails Fri Jul 10`}),q.map(e=>(0,y.jsxs)(`div`,{className:`hc-listrow`,"data-fresh":e.fresh,children:[(0,y.jsx)(_,{icon:c,size:`sm`,color:`secondary`}),(0,y.jsxs)(`div`,{className:`hc-listbody`,children:[(0,y.jsx)(`div`,{className:`hc-listprimary`,children:e.template}),(0,y.jsx)(`div`,{className:`hc-listmeta`,children:e.address})]}),(0,y.jsx)(`span`,{className:`hc-listtrail`,children:e.filed})]},e.id))]}),(0,y.jsxs)(`div`,{className:`hc-railsection`,children:[(0,y.jsx)(`span`,{className:`hc-overline`,children:`Resolution log · this session`}),e.length===0?(0,y.jsxs)(h,{type:`supporting`,size:`sm`,color:`secondary`,children:[`Nothing resolved yet. Resolutions stamp `,N(A),` + 4 min each and land here with their proof source.`]}):(0,y.jsxs)(y.Fragment,{children:[e.map(e=>{let t=R.get(e.excId);return(0,y.jsxs)(`div`,{className:`hc-listrow`,children:[(0,y.jsx)(_,{icon:o,size:`sm`,color:`secondary`}),(0,y.jsxs)(`div`,{className:`hc-listbody`,children:[(0,y.jsxs)(`div`,{className:`hc-listprimary`,children:[e.excId,` ·`,` `,e.action===`return`?`Returned & served`:`Notice queued`]}),(0,y.jsxs)(`div`,{className:`hc-listmeta`,children:[t?.address,` · proof: `,B[e.proof]]})]}),(0,y.jsx)(`span`,{className:`hc-listtrail`,children:N(e.stamp)})]},e.excId)}),(0,y.jsx)(`div`,{className:`hc-actions`,children:(0,y.jsx)(g,{label:`Undo last resolution`,variant:`ghost`,icon:(0,y.jsx)(_,{icon:te,size:`sm`}),onClick:()=>{let n=e[e.length-1];n!=null&&(t(e=>e.slice(0,-1)),x(n.excId),T(`Resolution of ${n.excId} undone — exception reopened.`))}})})]})]})]})]})})})]})}export{W as default};