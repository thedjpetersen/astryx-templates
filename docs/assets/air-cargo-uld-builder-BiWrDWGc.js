import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{A as r,b as i,o as a,v as o}from"./index-BiEvaG1F.js";import{t as s}from"./list-checks-diNapmrw.js";import{t as ee}from"./lock-Bye_Fp6a.js";import{t as te}from"./package-BemKttUa.js";import{t as ne}from"./scale-C0mKyYli.js";import{t as re}from"./send-CLZs26s8.js";import{t as c}from"./HStack-Bnspi2EH.js";import{n as ie,t as ae}from"./LayoutContent-4DYfvdxZ.js";import{t as oe}from"./LayoutHeader-DS6zIQuH.js";import{t as l}from"./StackItem-CVY5Ztvv.js";import{t as u}from"./Badge-2gi5ibPC.js";import{t as se}from"./Button-CSucl-c8.js";import{t as ce}from"./Heading-X3CsN2aJ.js";import{t as d}from"./Text-C8xaQ7M3.js";import{t as f}from"./Icon-CfkWeGtN.js";var p={name:`plane-takeoff`,size:24,node:[[`path`,{d:`M2 22h20`,key:`272qi7`}],[`path`,{d:`M6.36 17.4 4 17l-2-4 1.1-.55a2 2 0 0 1 1.8 0l.17.1a2 2 0 0 0 1.8 0L8 12 5 6l.9-.45a2 2 0 0 1 2.09.2l4.02 3a2 2 0 0 0 2.1.2l4.19-2.06a2.41 2.41 0 0 1 1.73-.17L21 7a1.4 1.4 0 0 1 .87 1.99l-.38.76c-.23.46-.6.84-1.07 1.08L7.58 17.2a2 2 0 0 1-1.22.18Z`,key:`fkigj9`}]]};p.node;var le=r(p),m=e(t(),1),h=n(),g=`tpl-air-cargo-uld-builder`,_=`light-dark(#1D4ED8, #7CA9FF)`,v=`light-dark(#FFFFFF, #0B1B3A)`,y=`light-dark(rgba(29, 78, 216, 0.10), rgba(124, 169, 255, 0.16))`,b=`light-dark(#B91C1C, #F87171)`,x=`light-dark(rgba(185, 28, 28, 0.10), rgba(248, 113, 113, 0.14))`,S=`light-dark(#B45309, #FBBF24)`,C=`light-dark(#15803D, #4ADE80)`,ue=`light-dark(rgba(21, 128, 61, 0.10), rgba(74, 222, 128, 0.14))`,w=`var(--font-family-code, ui-monospace, monospace)`,T=86e3,E=24.22,D=22.6,O=6,de=14e4,fe=54e3,k=50;function A(e){let t=Math.min(1,Math.max(0,(e-T)/54e3));return{fwdPct:11+3*t,aftPct:32-4*t}}var j=(e,t,n)=>({id:e,deck:`main`,armM:t,limitKg:n,hold:`Main deck`}),M=(e,t,n)=>({id:e,deck:`lower`,armM:t,limitKg:1588,hold:n}),N=[j(`P1`,7,4500),j(`P2`,11,7200),j(`P3`,15,7200),j(`P4`,19,7200),j(`P5`,23,7200),j(`P6`,27,7200),j(`P7`,31,7200),j(`P8`,35,7200),j(`P9`,39,7200),j(`P10`,43,4500),M(`L1`,10,`Fwd hold`),M(`L2`,13,`Fwd hold`),M(`L3`,16,`Fwd hold`),M(`L4`,33,`Aft hold`),M(`L5`,36,`Aft hold`),M(`L6`,39,`Aft hold`)],P=Object.fromEntries(N.map(e=>[e.id,e])),F=[[`P1`,`P2`],[`P2`,`P3`],[`P3`,`P4`],[`P4`,`P5`],[`P5`,`P6`],[`P6`,`P7`],[`P7`,`P8`],[`P8`,`P9`],[`P9`,`P10`],[`L1`,`L2`],[`L2`,`L3`],[`L4`,`L5`],[`L5`,`L6`]],I=[{id:`s-stampings`,awb:`618-4027 1013`,commodity:`Automotive stampings, returnable racks`,weightKg:4860,uld:`PMC`,hazClass:null,hazLabel:null,priority:`General`},{id:`s-salmon`,awb:`618-4027 1155`,commodity:`Salmon, fresh chilled — keep cool`,weightKg:3240,uld:`PMC`,hazClass:null,hazLabel:null,priority:`Express`},{id:`s-drill`,awb:`618-4030 2211`,commodity:`Oil-field drill collars, steel`,weightKg:5410,uld:`PMC`,hazClass:null,hazLabel:null,priority:`General`},{id:`s-ecomm`,awb:`618-4031 0088`,commodity:`E-commerce mixed parcels`,weightKg:1420,uld:`AKE`,hazClass:null,hazLabel:null,priority:`Express`},{id:`s-tires`,awb:`618-4029 7754`,commodity:`Mining truck tires, 63-inch`,weightKg:4150,uld:`PMC`,hazClass:null,hazLabel:null,priority:`General`},{id:`s-lithium`,awb:`618-4032 4406`,commodity:`Lithium-ion battery modules`,weightKg:2640,uld:`PMC`,hazClass:`9`,hazLabel:`UN 3480 · Lithium ion batteries`,priority:`General`},{id:`s-paint`,awb:`618-4032 4590`,commodity:`Paint & lacquer drums`,weightKg:1980,uld:`PMC`,hazClass:`3`,hazLabel:`UN 1263 · Paint, flammable`,priority:`General`},{id:`s-peroxide`,awb:`618-4033 0127`,commodity:`Hydrogen peroxide 50%, drums`,weightKg:1420,uld:`PMC`,hazClass:`5.1`,hazLabel:`UN 2014 · Oxidizing liquid`,priority:`General`},{id:`s-isotopes`,awb:`618-4033 0312`,commodity:`Medical isotopes, time-critical`,weightKg:310,uld:`AKE`,hazClass:`7`,hazLabel:`UN 2915 · Radioactive, Type A`,priority:`Express`},{id:`s-machine`,awb:`618-4034 6621`,commodity:`Machine tools, crated lathe bed`,weightKg:6850,uld:`PMC`,hazClass:null,hazLabel:null,priority:`General`},{id:`s-apparel`,awb:`618-4034 6702`,commodity:`Apparel cartons, hanging garments`,weightKg:1180,uld:`AKE`,hazClass:null,hazLabel:null,priority:`General`},{id:`s-aog`,awb:`618-4035 1198`,commodity:`Aerospace AOG — IGT combustor spares for Meridian Line MRO, tail N417MC recovery`,weightKg:940,uld:`AKE`,hazClass:null,hazLabel:null,priority:`AOG`}],L=Object.fromEntries(I.map(e=>[e.id,e])),pe={P4:`s-stampings`,P5:`s-drill`,P6:`s-salmon`,P7:`s-tires`,L2:`s-ecomm`},me=[`13:11 · Placed 618-4029 7754 → P7 (4,150 kg) · CG 25.3 %MAC`,`13:08 · Placed 618-4031 0088 → L2 (1,420 kg) · CG 25.0 %MAC`,`13:05 · Placed 618-4027 1155 → P6 (3,240 kg) · CG 25.2 %MAC`,`13:03 · Placed 618-4030 2211 → P5 (5,410 kg) · CG 24.7 %MAC`,`13:02 · Placed 618-4027 1013 → P4 (4,860 kg) · CG 25.0 %MAC`],he=794,R=[{a:`3`,b:`5.1`,code:`IATA 9.3.A`,text:`Flammable liquids (3) may not load adjacent to oxidizers (5.1)`},{a:`9`,b:`3`,code:`MC-DG-12`,text:`Lithium batteries (9) not adjacent to flammable liquids (3)`}];function z(e){let t=0,n=T*E;for(let[r,i]of Object.entries(e)){let e=P[r],a=L[i];t+=a.weightKg,n+=a.weightKg*e.armM}let r=T+t,i=n/r,a=(i-D)/O*100,{fwdPct:o,aftPct:s}=A(r);return{payloadKg:t,zfwKg:r,armM:i,macPct:a,fwdPct:o,aftPct:s,verdict:a<o?`fwd`:a>s?`aft`:`ok`}}function ge(e){let t=[];for(let[n,r]of F){let i=e[n],a=e[r];if(i==null||a==null)continue;let o=L[i],s=L[a];if(o.hazClass!=null&&s.hazClass!=null)for(let e of R)(o.hazClass===e.a&&s.hazClass===e.b||o.hazClass===e.b&&s.hazClass===e.a)&&t.push({posA:n,posB:r,shipA:o,shipB:s,rule:e})}return t}var B=e=>e.toLocaleString(`en-US`),V=e=>`${e.toFixed(1)} %MAC`,_e=e=>{let t=Math.floor(e/60)%24,n=e%60;return`${String(t).padStart(2,`0`)}:${String(n).padStart(2,`0`)}`},ve=e=>e/k*100,ye=`
.${g} {
  height: 100dvh;
  width: 100%;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
}
.${g} .acu-btn {
  font: inherit;
  color: inherit;
  background: none;
  border: none;
  padding: 0;
  margin: 0;
  text-align: inherit;
  cursor: pointer;
}
.${g} .acu-btn:disabled { cursor: not-allowed; }
.${g} button:focus-visible {
  outline: 2px solid ${_};
  outline-offset: 2px;
}
.${g} .acu-num { font-variant-numeric: tabular-nums; }
.${g} .acu-mono { font-family: ${w}; }

/* Body: hand-rolled grid instead of LayoutPanel — the 320px queue column
   must drop BELOW the map at phone widths, which a fixed DS rail cannot do.
   Default (stage ~1045px) needs no media query: 1fr + 320. */
.${g} .acu-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  height: 100%;
  min-height: 0;
}
.${g} .acu-main {
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding: var(--spacing-3);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
}
.${g} .acu-queue {
  min-height: 0;
  border-inline-start: var(--border-width) solid var(--color-border);
  display: flex;
  flex-direction: column;
  background: var(--color-background-card);
}

/* ----- header bits (LayoutHeader owns the 56px band) ----- */
.${g} .acu-cutoff {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-1);
  height: 28px;
  padding-inline: var(--spacing-2);
  border: var(--border-width) solid var(--color-border);
  border-radius: 999px;
  color: ${S};
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

/* ----- stat strip: five 72px tiles ----- */
.${g} .acu-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--spacing-2);
}
.${g} .acu-stat {
  height: 72px;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  background: var(--color-background-card);
  padding: var(--spacing-2) var(--spacing-3);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
}
.${g} .acu-stat-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${g} .acu-stat-value {
  font-size: 18px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.${g} .acu-stat-sub {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${g} .acu-stat.is-danger .acu-stat-value { color: ${b}; }
.${g} .acu-stat.is-ok .acu-stat-value { color: ${C}; }

/* ----- section bars: 34px label rows over each region ----- */
.${g} .acu-section {
  height: 34px;
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
}
.${g} .acu-section h2 {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  margin: 0;
}
.${g} .acu-section .acu-section-meta {
  font-size: 12px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

/* ----- deck canvas: fixed 250px stage; slots are absolute buttons whose
   x-centers derive from physical arms (arm / 50 m → %), so the map stays
   registered with the stretched fuselage SVG at every width. ----- */
.${g} .acu-deck-wrap {
  position: relative;
  height: 250px;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  background: var(--color-background-muted);
  overflow: hidden;
}
.${g} .acu-deck-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.${g} .acu-slot {
  position: absolute;
  transform: translateX(-50%);
  border: var(--border-width) solid var(--color-border);
  border-radius: 4px;
  background: var(--color-background-card);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0;
  font: inherit;
  padding: 0;
  cursor: pointer;
  line-height: 1.2;
}
/* main-deck slots 48 tall / lower-deck slots 36 tall */
.${g} .acu-slot--main { top: 74px; height: 48px; width: 7.2%; }
.${g} .acu-slot--lower { top: 150px; height: 36px; width: 5.4%; }
.${g} .acu-slot-id {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--color-text-secondary);
}
.${g} .acu-slot-wt {
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-primary);
  max-width: 92%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${g} .acu-slot.is-occupied {
  background: light-dark(rgba(29, 78, 216, 0.06), rgba(124, 169, 255, 0.10));
  border-color: light-dark(#93A8E8, #4A5E8F);
}
.${g} .acu-slot.is-eligible {
  border: 2px dashed ${_};
  background: ${y};
}
.${g} .acu-slot.is-eligible .acu-slot-id { color: ${_}; }
.${g} .acu-slot.is-inspected {
  border-color: ${_};
  box-shadow: inset 0 0 0 1px ${_};
}
.${g} .acu-slot.is-violation {
  border-color: ${b};
  box-shadow: inset 0 0 0 1px ${b};
  background: ${x};
}
.${g} .acu-slot:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.${g} .acu-slot-flag {
  position: absolute;
  top: -7px;
  right: -6px;
  color: ${b};
  display: inline-flex;
}
/* hazmat diamond glyph — rotated square, class number set upright */
.${g} .acu-haz {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex: none;
}
.${g} .acu-deck-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-3);
  font-size: 11px;
  color: var(--color-text-secondary);
  align-items: center;
}
.${g} .acu-legend-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  margin-inline-end: 4px;
  vertical-align: -2px;
}

/* ----- inspect strip: 56px, appears under the map for an occupied slot ----- */
.${g} .acu-inspect {
  min-height: 56px;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  background: var(--color-background-card);
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  padding-inline: var(--spacing-3);
  padding-block: var(--spacing-2);
}
.${g} .acu-inspect-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.${g} .acu-inspect-title {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${g} .acu-inspect-sub {
  font-size: 12px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ----- envelope band: 340px chart + readiness panel ----- */
.${g} .acu-band {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: var(--spacing-3);
  align-items: stretch;
}
.${g} .acu-envelope,
.${g} .acu-readiness {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  background: var(--color-background-card);
  padding: var(--spacing-3);
  min-width: 0;
}
.${g} .acu-envelope svg { display: block; width: 100%; height: auto; }
.${g} .acu-chart-grid { stroke: var(--color-border); stroke-width: 1; }
.${g} .acu-chart-label {
  fill: var(--color-text-secondary);
  font-size: 9px;
  font-family: ${w};
}
.${g} .acu-chart-env {
  fill: ${y};
  stroke: ${_};
  stroke-width: 1.5;
}
.${g} .acu-verdict {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-1);
  height: 24px;
  padding-inline: var(--spacing-2);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.${g} .acu-verdict.is-ok { color: ${C}; background: ${ue}; }
.${g} .acu-verdict.is-bad { color: ${b}; background: ${x}; }

/* readiness rows + violations + build log */
.${g} .acu-check-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-height: 32px;
  font-size: 13px;
}
.${g} .acu-check-row .acu-check-detail {
  color: var(--color-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  margin-inline-start: auto;
  text-align: end;
}
.${g} .acu-viol {
  border: var(--border-width) solid ${b};
  background: ${x};
  border-radius: 6px;
  padding: var(--spacing-2);
  font-size: 12px;
  display: flex;
  gap: var(--spacing-2);
  align-items: flex-start;
}
.${g} .acu-viol strong { font-variant-numeric: tabular-nums; }
.${g} .acu-log {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-family: ${w};
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.${g} .acu-log li {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ----- queue panel: 320px, 64px rows ----- */
.${g} .acu-queue-head {
  height: 34px;
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  padding-inline: var(--spacing-3);
  border-bottom: var(--border-width) solid var(--color-border);
  flex: none;
}
.${g} .acu-queue-list {
  overflow-y: auto;
  min-height: 0;
  flex: 1;
}
.${g} .acu-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  width: 100%;
  min-height: 64px;
  padding-inline: var(--spacing-3);
  padding-block: var(--spacing-2);
  border-bottom: var(--border-width) solid var(--color-border);
  cursor: pointer;
}
@media (hover: hover) {
  .${g} .acu-row:hover:not(:disabled) {
    background: var(--color-background-muted);
  }
}
.${g} .acu-row.is-selected {
  box-shadow: inset 3px 0 0 ${_};
  background: ${y};
}
.${g} .acu-row:disabled { opacity: 0.55; cursor: not-allowed; }
.${g} .acu-row-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.${g} .acu-row-awb {
  font-family: ${w};
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  display: flex;
  align-items: center;
  gap: var(--spacing-1);
  white-space: nowrap;
}
.${g} .acu-row-desc {
  font-size: 12px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${g} .acu-row-wt {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.${g} .acu-uld-chip {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  border: var(--border-width) solid var(--color-border);
  border-radius: 4px;
  padding: 1px 4px;
  color: var(--color-text-secondary);
  flex: none;
}
.${g} .acu-queue-hint {
  padding: var(--spacing-3);
  font-size: 12px;
  color: var(--color-text-secondary);
  border-bottom: var(--border-width) solid var(--color-border);
}
.${g} .acu-queue-empty {
  padding: var(--spacing-5) var(--spacing-3);
  text-align: center;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.${g} .acu-aog {
  color: ${b};
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

/* panel titles inside envelope/readiness panels */
.${g} .acu-panel-title {
  margin: 0 0 var(--spacing-2) 0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.${g} .acu-deck-label {
  position: absolute;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
  pointer-events: none;
}

/* live status line under the map */
.${g} .acu-status {
  font-size: 12px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  min-height: 18px;
}

/* ----- responsive: subtraction, not squeeze ----- */
@media (max-width: 880px) {
  .${g} { height: auto; min-height: 100dvh; }
  .${g} .acu-body { grid-template-columns: minmax(0, 1fr); height: auto; }
  .${g} .acu-main { overflow-y: visible; }
  .${g} .acu-queue {
    border-inline-start: none;
    border-top: var(--border-width) solid var(--color-border);
  }
  .${g} .acu-queue-list { max-height: 380px; }
  .${g} .acu-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 480px) {
  .${g} .acu-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .${g} .acu-band { grid-template-columns: minmax(0, 1fr); }
  /* subtraction: slots keep only their id at phone widths */
  .${g} .acu-slot-wt { display: none; }
  .${g} .acu-leg-readout { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .${g} .acu-slot { transition: background-color 150ms ease, border-color 150ms ease; }
  .${g} .acu-cg-marker { transition: cx 220ms ease, cy 220ms ease; }
}
`;function be(){return(0,h.jsxs)(`svg`,{width:22,height:22,viewBox:`0 0 22 22`,"aria-hidden":!0,focusable:`false`,children:[(0,h.jsx)(`rect`,{x:1,y:1,width:20,height:20,rx:5,fill:_}),(0,h.jsx)(`rect`,{x:4.5,y:6,width:13,height:4,rx:1,fill:v,opacity:.92}),(0,h.jsx)(`rect`,{x:4.5,y:12.5,width:8,height:3,rx:1,fill:v,opacity:.6}),(0,h.jsx)(`circle`,{cx:16,cy:14,r:2.1,fill:v})]})}function H({cls:e}){return(0,h.jsx)(`span`,{className:`acu-haz`,title:`DG class ${e}`,children:(0,h.jsxs)(`svg`,{width:14,height:14,viewBox:`0 0 14 14`,"aria-hidden":!0,focusable:`false`,children:[(0,h.jsx)(`rect`,{x:2.4,y:2.4,width:9.2,height:9.2,rx:1.2,transform:`rotate(45 7 7)`,fill:`none`,stroke:S,strokeWidth:1.5}),(0,h.jsx)(`text`,{x:7,y:9.1,textAnchor:`middle`,fontSize:e.length>1?4.6:6,fontWeight:700,fill:S,fontFamily:`var(--font-family-sans)`,children:e})]})})}function xe(){return(0,h.jsxs)(`svg`,{className:`acu-deck-svg`,viewBox:`0 0 1000 250`,preserveAspectRatio:`none`,"aria-hidden":!0,focusable:`false`,children:[(0,h.jsx)(`path`,{d:`M 14 130
           C 22 84 60 58 116 54
           L 852 54
           C 916 58 962 84 990 118
           L 990 126
           C 946 168 892 194 820 200
           L 100 200
           C 48 194 20 166 14 138
           Z`,fill:`var(--color-background-card)`,stroke:`var(--color-border)`,strokeWidth:1.5,vectorEffect:`non-scaling-stroke`}),(0,h.jsx)(`path`,{d:`M 872 56 L 948 8 L 972 8 L 934 62 Z`,fill:`var(--color-background-muted)`,stroke:`var(--color-border)`,strokeWidth:1.5,vectorEffect:`non-scaling-stroke`}),(0,h.jsx)(`path`,{d:`M 44 92 L 86 78 L 96 92 L 52 104 Z`,fill:`var(--color-border)`,opacity:.7}),(0,h.jsx)(`line`,{x1:30,y1:140,x2:968,y2:140,stroke:`var(--color-border)`,strokeDasharray:`5 4`,strokeWidth:1,vectorEffect:`non-scaling-stroke`}),(0,h.jsx)(`path`,{d:`M 400 140 L 620 140 L 592 200 L 428 200 Z`,fill:`var(--color-background-muted)`,stroke:`var(--color-border)`,strokeWidth:1,vectorEffect:`non-scaling-stroke`}),(0,h.jsx)(`circle`,{cx:520,cy:216,r:9,fill:`none`,stroke:`var(--color-border)`,strokeWidth:1.5,vectorEffect:`non-scaling-stroke`}),(0,h.jsx)(`circle`,{cx:548,cy:216,r:9,fill:`none`,stroke:`var(--color-border)`,strokeWidth:1.5,vectorEffect:`non-scaling-stroke`}),(0,h.jsx)(`circle`,{cx:92,cy:216,r:7,fill:`none`,stroke:`var(--color-border)`,strokeWidth:1.5,vectorEffect:`non-scaling-stroke`})]})}var U=e=>46+(e-8)*(284/28),W=e=>230-(e-8e4)*216/65e3;function Se({balance:e}){let t=[[11,86e3],[14,14e4],[28,14e4],[32,86e3]].map(([e,t])=>`${U(e).toFixed(1)},${W(t).toFixed(1)}`).join(` `),n=U(e.macPct),r=W(e.zfwKg),i=U(27),a=W(T),o=e.verdict!==`ok`,s=o?b:_;return(0,h.jsxs)(`svg`,{viewBox:`0 0 340 260`,role:`img`,"aria-label":`Weight and balance envelope: zero-fuel weight ${B(e.zfwKg)} kilograms at ${e.macPct.toFixed(1)} percent MAC, ${o?`outside`:`inside`} limits`,children:[[9e4,1e5,11e4,12e4,13e4,14e4].map(e=>(0,h.jsxs)(`g`,{children:[(0,h.jsx)(`line`,{className:`acu-chart-grid`,x1:46,y1:W(e),x2:330,y2:W(e),opacity:e===14e4?.9:.45}),(0,h.jsxs)(`text`,{className:`acu-chart-label`,x:40,y:W(e)+3,textAnchor:`end`,children:[e/1e3,`t`]})]},e)),[10,15,20,25,30,35].map(e=>(0,h.jsxs)(`g`,{children:[(0,h.jsx)(`line`,{className:`acu-chart-grid`,x1:U(e),y1:230,x2:U(e),y2:234}),(0,h.jsxs)(`text`,{className:`acu-chart-label`,x:U(e),y:245,textAnchor:`middle`,children:[e,`%`]})]},e)),(0,h.jsx)(`text`,{className:`acu-chart-label`,x:188,y:257,textAnchor:`middle`,children:`CG · %MAC`}),(0,h.jsx)(`polygon`,{className:`acu-chart-env`,points:t}),(0,h.jsx)(`text`,{className:`acu-chart-label`,x:330,y:W(14e4)-4,textAnchor:`end`,children:`MZFW 140t`}),(0,h.jsx)(`line`,{x1:i,y1:a,x2:n,y2:r,stroke:s,strokeWidth:1,strokeDasharray:`3 3`,opacity:.7}),(0,h.jsx)(`rect`,{x:i-3.5,y:a-3.5,width:7,height:7,fill:`var(--color-background-card)`,stroke:`var(--color-text-secondary)`,strokeWidth:1.2}),(0,h.jsx)(`text`,{className:`acu-chart-label`,x:i+8,y:a+3,children:`OEW`}),(0,h.jsx)(`circle`,{className:`acu-cg-marker`,cx:n,cy:r,r:5.5,fill:s,stroke:`var(--color-background-card)`,strokeWidth:1.5})]})}function Ce({shipment:e,isSelected:t,isDisabled:n,onSelect:r}){return(0,h.jsxs)(`button`,{type:`button`,className:`acu-btn acu-row${t?` is-selected`:``}`,"aria-pressed":t,disabled:n,"aria-label":`${e.awb}, ${e.commodity}, ${B(e.weightKg)} kilograms, ${e.uld} unit${e.hazClass==null?``:`, dangerous goods class ${e.hazClass}`}`,onClick:()=>r(e.id),children:[(0,h.jsxs)(`div`,{className:`acu-row-main`,children:[(0,h.jsxs)(`span`,{className:`acu-row-awb`,children:[e.awb,e.hazClass!=null&&(0,h.jsx)(H,{cls:e.hazClass}),e.priority===`AOG`&&(0,h.jsx)(`span`,{className:`acu-aog`,children:`AOG`})]}),(0,h.jsx)(`span`,{className:`acu-row-desc`,children:e.commodity}),e.hazLabel!=null&&(0,h.jsx)(`span`,{className:`acu-row-desc`,children:e.hazLabel})]}),(0,h.jsx)(`span`,{className:`acu-uld-chip`,children:e.uld}),(0,h.jsxs)(`span`,{className:`acu-row-wt acu-num`,children:[B(e.weightKg),` kg`]})]})}function G(){let[e,t]=(0,m.useState)(pe),[n,r]=(0,m.useState)(`s-lithium`),[p,v]=(0,m.useState)(null),[S,ue]=(0,m.useState)(!1),[w,D]=(0,m.useState)(me),O=(0,m.useMemo)(()=>z(e),[e]),k=(0,m.useMemo)(()=>ge(e),[e]),A=(0,m.useMemo)(()=>new Set(Object.values(e)),[e]),j=(0,m.useMemo)(()=>I.filter(e=>!A.has(e.id)),[A]),M=j.reduce((e,t)=>e+t.weightKg,0),F=Object.keys(e).length,R=Object.keys(e).filter(e=>P[e].deck===`main`).length,U=n==null?null:L[n],W=(0,m.useMemo)(()=>{let e=new Set;for(let t of k)e.add(t.posA),e.add(t.posB);return e},[k]),G=j.length===0,K=O.verdict===`ok`,q=k.length===0,we=G&&K&&q&&!S,J=()=>_e(he+(w.length-me.length)),Y=e=>D(t=>[e,...t]),X=t=>S||U==null||e[t.id]!=null?!1:(U.uld===`PMC`&&t.deck===`main`||U.uld===`AKE`&&t.deck===`lower`)&&U.weightKg<=t.limitKg,Te=n=>{if(e[n.id]!=null){v(e=>e===n.id?null:n.id);return}if(S||U==null||!X(n))return;let i={...e,[n.id]:U.id},a=z(i);t(i),r(null),v(n.id),Y(`${J()} · Placed ${U.awb} → ${n.id} (${B(U.weightKg)} kg) · CG ${a.macPct.toFixed(1)} %MAC`)},Ee=n=>{let r=e[n];if(r==null||S)return;let i=L[r],a={...e};delete a[n];let o=z(a);t(a),v(null),Y(`${J()} · Removed ${i.awb} ← ${n} · back to queue · CG ${o.macPct.toFixed(1)} %MAC`)},De=()=>{we&&(ue(!0),r(null),Y(`${J()} · Loadsheet finalized — ${B(O.payloadKg)} kg / CG ${O.macPct.toFixed(1)} %MAC sent to MC 482 crew`))},Z=p==null?null:P[p],Q=Z!=null&&e[Z.id]!=null?L[e[Z.id]]:null,Oe=t=>{let n=e[t.id];if(n!=null){let e=L[n],r=W.has(t.id)?`, segregation violation`:``;return`Position ${t.id}, ${t.hold}, arm ${t.armM} meters, loaded with ${e.awb}, ${B(e.weightKg)} kilograms${r}. Activate to inspect.`}return X(t)?`Position ${t.id}, ${t.hold}, empty, limit ${B(t.limitKg)} kilograms. Activate to place ${U?.awb??``}.`:`Position ${t.id}, ${t.hold}, empty, limit ${B(t.limitKg)} kilograms.`},ke=O.verdict===`ok`?`IN LIMITS`:O.verdict===`fwd`?`FWD LIMIT EXCEEDED`:`AFT LIMIT EXCEEDED`,Ae=(0,h.jsx)(oe,{hasDivider:!0,children:(0,h.jsxs)(c,{gap:2,vAlign:`center`,children:[(0,h.jsx)(be,{}),(0,h.jsx)(ce,{level:1,children:`Deckload`}),(0,h.jsx)(u,{label:`ULD build`,variant:`neutral`}),(0,h.jsx)(`span`,{className:`acu-leg-readout`,children:(0,h.jsx)(d,{type:`supporting`,color:`secondary`,hasTabularNumbers:!0,children:`MC 482 · ORD → ANC · B767-300F · N417MC`})}),(0,h.jsx)(l,{size:`fill`,children:(0,h.jsx)(`span`,{})}),(0,h.jsxs)(`span`,{className:`acu-cutoff acu-num`,children:[(0,h.jsx)(f,{icon:le,size:`sm`,color:`inherit`}),`Cutoff 14:45L`]}),S?(0,h.jsx)(u,{label:`Loadsheet sent`,variant:`success`}):(0,h.jsx)(se,{label:`Finalize loadsheet`,variant:`primary`,size:`sm`,isDisabled:!we,onClick:De})]})}),je=(0,h.jsxs)(`div`,{className:`acu-stats`,children:[(0,h.jsxs)(`div`,{className:`acu-stat`,children:[(0,h.jsx)(`span`,{className:`acu-stat-label`,children:`Payload`}),(0,h.jsxs)(`span`,{className:`acu-stat-value`,children:[B(O.payloadKg),` kg`]}),(0,h.jsxs)(`span`,{className:`acu-stat-sub`,children:[`of `,B(fe),` kg max`]})]}),(0,h.jsxs)(`div`,{className:`acu-stat`,children:[(0,h.jsx)(`span`,{className:`acu-stat-label`,children:`Zero-fuel weight`}),(0,h.jsxs)(`span`,{className:`acu-stat-value`,children:[B(O.zfwKg),` kg`]}),(0,h.jsxs)(`span`,{className:`acu-stat-sub`,children:[`MZFW `,B(de),` kg`]})]}),(0,h.jsxs)(`div`,{className:`acu-stat ${K?`is-ok`:`is-danger`}`,children:[(0,h.jsx)(`span`,{className:`acu-stat-label`,children:`CG`}),(0,h.jsx)(`span`,{className:`acu-stat-value`,children:V(O.macPct)}),(0,h.jsxs)(`span`,{className:`acu-stat-sub`,children:[`limits `,O.fwdPct.toFixed(1),`–`,O.aftPct.toFixed(1)]})]}),(0,h.jsxs)(`div`,{className:`acu-stat`,children:[(0,h.jsx)(`span`,{className:`acu-stat-label`,children:`Positions`}),(0,h.jsxs)(`span`,{className:`acu-stat-value`,children:[F,` / 16`]}),(0,h.jsxs)(`span`,{className:`acu-stat-sub`,children:[`main `,R,`/10 · lower `,F-R,`/6`]})]}),(0,h.jsxs)(`div`,{className:`acu-stat${q?``:` is-danger`}`,children:[(0,h.jsx)(`span`,{className:`acu-stat-label`,children:`Queue`}),(0,h.jsxs)(`span`,{className:`acu-stat-value`,children:[j.length,` AWB`]}),(0,h.jsx)(`span`,{className:`acu-stat-sub`,children:q?`${B(M)} kg to build`:`${k.length} DG conflict${k.length>1?`s`:``}`})]})]}),Me=(0,h.jsxs)(`div`,{className:`acu-deck-wrap`,children:[(0,h.jsx)(xe,{}),(0,h.jsx)(`span`,{className:`acu-deck-label`,style:{top:58,left:`3%`},children:`MAIN DECK · PMC`}),(0,h.jsx)(`span`,{className:`acu-deck-label`,style:{top:190,left:`3%`},children:`LOWER HOLDS · AKE`}),N.map(t=>{let n=e[t.id],r=n==null?null:L[n],i=X(t),o=W.has(t.id),s=r==null&&!i,ee=[`acu-btn`,`acu-slot`,t.deck===`main`?`acu-slot--main`:`acu-slot--lower`,r==null?``:`is-occupied`,i?`is-eligible`:``,o?`is-violation`:``,p===t.id?`is-inspected`:``].filter(Boolean).join(` `);return(0,h.jsxs)(`button`,{type:`button`,className:ee,style:{left:`${ve(t.armM)}%`},"aria-label":Oe(t),"aria-pressed":p===t.id,disabled:s&&U!=null,title:s&&U!=null?U.uld===(t.deck===`main`?`PMC`:`AKE`)?`Over station limit ${B(t.limitKg)} kg`:`${U.uld} units load ${U.uld===`PMC`?`main deck`:`lower holds`} only`:void 0,onClick:()=>Te(t),children:[(0,h.jsx)(`span`,{className:`acu-slot-id`,children:t.id}),(0,h.jsx)(`span`,{className:`acu-slot-wt`,children:r==null?`≤${B(t.limitKg)}`:`${B(r.weightKg)}`}),r?.hazClass!=null&&(0,h.jsx)(H,{cls:r.hazClass}),o&&(0,h.jsx)(`span`,{className:`acu-slot-flag`,"aria-hidden":!0,children:(0,h.jsx)(f,{icon:a,size:`sm`,color:`inherit`})})]},t.id)})]}),Ne=(0,h.jsxs)(`div`,{className:`acu-deck-legend`,children:[(0,h.jsxs)(`span`,{children:[(0,h.jsx)(`span`,{className:`acu-legend-swatch`,style:{background:`light-dark(rgba(29,78,216,0.06), rgba(124,169,255,0.10))`,border:`1px solid light-dark(#93A8E8, #4A5E8F)`}}),`Loaded`]}),(0,h.jsxs)(`span`,{children:[(0,h.jsx)(`span`,{className:`acu-legend-swatch`,style:{background:y,border:`2px dashed ${_}`}}),`Takes armed AWB`]}),(0,h.jsxs)(`span`,{children:[(0,h.jsx)(`span`,{className:`acu-legend-swatch`,style:{background:x,border:`1px solid ${b}`}}),`DG segregation conflict`]}),(0,h.jsxs)(`span`,{children:[(0,h.jsx)(H,{cls:`9`}),` DG class aboard`]}),(0,h.jsx)(`span`,{className:`acu-num`,children:`P1/P10 taper limit 4,500 kg · AKE max 1,588 kg`})]}),$=(e,t,n,r)=>(0,h.jsxs)(`div`,{className:`acu-check-row`,children:[(0,h.jsx)(`span`,{style:{color:e?C:b,display:`inline-flex`},children:(0,h.jsx)(f,{icon:e?i:o,size:`sm`,color:`inherit`})}),(0,h.jsx)(`span`,{children:t}),(0,h.jsx)(`span`,{className:`acu-check-detail`,children:n})]},r),Pe=(0,h.jsxs)(`div`,{className:`acu-readiness`,children:[(0,h.jsxs)(`h3`,{className:`acu-panel-title`,children:[(0,h.jsx)(f,{icon:s,size:`sm`,color:`inherit`}),` Cutoff readiness`]}),$(G,`Queue built out`,G?`all 12 AWBs loaded`:`${j.length} AWB remaining`,`gate-queue`),$(K,`CG within ZFW envelope`,`${V(O.macPct)} · ${O.fwdPct.toFixed(1)}–${O.aftPct.toFixed(1)} legal`,`gate-cg`),$(q,`DG segregation clear`,q?`no adjacency conflicts`:`${k.length} conflict${k.length>1?`s`:``}`,`gate-dg`),k.map(e=>(0,h.jsxs)(`div`,{className:`acu-viol`,children:[(0,h.jsx)(`span`,{style:{color:b,display:`inline-flex`},children:(0,h.jsx)(f,{icon:a,size:`sm`,color:`inherit`})}),(0,h.jsxs)(`span`,{children:[(0,h.jsxs)(`strong`,{children:[e.posA,` ↔ `,e.posB]}),` `,`· `,e.rule.text,` `,(0,h.jsxs)(`em`,{children:[`(`,e.rule.code,`)`]}),` — move `,e.shipB.awb,` or`,` `,e.shipA.awb,`.`]})]},`${e.posA}-${e.posB}-${e.rule.code}`)),(0,h.jsx)(d,{type:`supporting`,color:`secondary`,children:`Class 7 (radioactive) is NOTOC-notified; no adjacency rule applies on this leg.`}),(0,h.jsx)(`h3`,{className:`acu-panel-title`,style:{marginTop:`var(--spacing-3)`},children:`Build log`}),(0,h.jsx)(`ul`,{className:`acu-log`,children:w.slice(0,6).map(e=>(0,h.jsx)(`li`,{children:e},e))})]}),Fe=(0,h.jsxs)(`aside`,{className:`acu-queue`,"aria-label":`Shipment queue`,children:[(0,h.jsxs)(`div`,{className:`acu-queue-head`,children:[(0,h.jsx)(f,{icon:te,size:`sm`,color:`secondary`}),(0,h.jsx)(d,{type:`body`,weight:`semibold`,children:`Shipment queue`}),(0,h.jsx)(l,{size:`fill`,children:(0,h.jsx)(`span`,{})}),(0,h.jsxs)(d,{type:`supporting`,color:`secondary`,hasTabularNumbers:!0,children:[j.length,` AWB · `,B(M),` kg`]})]}),(0,h.jsx)(`div`,{className:`acu-queue-hint`,children:S?(0,h.jsxs)(h.Fragment,{children:[(0,h.jsx)(f,{icon:ee,size:`sm`,color:`secondary`}),` Build frozen — loadsheet sent at `,w[0]?.slice(0,5),`.`]}):`Select an AWB, then tap a cobalt-dashed position on the map. PMC pallets load the main deck; AKE cans load the lower holds.`}),(0,h.jsxs)(`div`,{className:`acu-queue-list`,children:[j.map(e=>(0,h.jsx)(Ce,{shipment:e,isSelected:n===e.id,isDisabled:S,onSelect:e=>r(t=>t===e?null:e)},e.id)),j.length===0&&(0,h.jsxs)(`div`,{className:`acu-queue-empty`,children:[`Queue clear — all 12 shipments assigned.`,!S&&` Review the map, then finalize the loadsheet.`]})]})]});return(0,h.jsxs)(`div`,{className:g,children:[(0,h.jsx)(`style`,{children:ye}),(0,h.jsx)(ie,{height:`fill`,header:Ae,content:(0,h.jsx)(ae,{padding:0,children:(0,h.jsxs)(`div`,{className:`acu-body`,children:[(0,h.jsxs)(`div`,{className:`acu-main`,children:[je,(0,h.jsxs)(`div`,{className:`acu-section`,children:[(0,h.jsx)(f,{icon:ne,size:`sm`,color:`secondary`}),(0,h.jsx)(`h2`,{children:`Deck plan — MC 482`}),(0,h.jsx)(`span`,{className:`acu-section-meta`,children:`slot x-centers derive from station arms (0–50 m)`})]}),Me,Ne,(0,h.jsx)(`div`,{className:`acu-status`,role:`status`,"aria-live":`polite`,children:w[0]}),Z!=null&&Q!=null&&(0,h.jsxs)(`div`,{className:`acu-inspect`,children:[(0,h.jsx)(u,{label:Z.id,variant:`neutral`}),(0,h.jsxs)(`div`,{className:`acu-inspect-main`,children:[(0,h.jsxs)(`span`,{className:`acu-inspect-title acu-mono`,children:[Q.awb,` · `,Q.commodity]}),(0,h.jsxs)(`span`,{className:`acu-inspect-sub`,children:[Z.hold,` · arm `,Z.armM.toFixed(1),` m ·`,` `,B(Q.weightKg),` kg of`,` `,B(Z.limitKg),` kg limit`,Q.hazLabel!=null&&` · ${Q.hazLabel}`]})]}),(0,h.jsx)(se,{label:`Return to queue`,variant:`secondary`,size:`sm`,isDisabled:S,onClick:()=>Ee(Z.id)})]}),(0,h.jsxs)(`div`,{className:`acu-section`,children:[(0,h.jsx)(f,{icon:re,size:`sm`,color:`secondary`}),(0,h.jsx)(`h2`,{children:`Weight & balance`}),(0,h.jsxs)(`span`,{className:`acu-section-meta`,children:[`OEW `,B(T),` kg @ `,E.toFixed(2),` m`]})]}),(0,h.jsxs)(`div`,{className:`acu-band`,children:[(0,h.jsxs)(`div`,{className:`acu-envelope`,children:[(0,h.jsxs)(c,{gap:2,vAlign:`center`,children:[(0,h.jsx)(`h3`,{className:`acu-panel-title`,style:{margin:0},children:`ZFW envelope`}),(0,h.jsx)(l,{size:`fill`,children:(0,h.jsx)(`span`,{})}),(0,h.jsx)(`span`,{className:`acu-verdict ${K?`is-ok`:`is-bad`}`,children:ke})]}),(0,h.jsx)(Se,{balance:O}),(0,h.jsxs)(d,{type:`supporting`,color:`secondary`,hasTabularNumbers:!0,children:[`CG `,V(O.macPct),` · arm`,` `,O.armM.toFixed(2),` m · ZFW`,` `,B(O.zfwKg),` kg`]})]}),Pe]})]}),Fe]})})})]})}export{G as default};