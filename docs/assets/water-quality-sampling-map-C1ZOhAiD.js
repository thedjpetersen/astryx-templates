import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{b as r,o as i}from"./index-Y8oyqvuS.js";import{t as a}from"./clipboard-check-B3G1VFTb.js";import{t as o}from"./droplets-DzIj1XI6.js";import{t as s}from"./flask-conical-DZMeSPmG.js";import{t as c}from"./map-pin-nyw9qvy6.js";import{t as l}from"./snowflake-i-fcssXK.js";import{t as u}from"./timer-h1CTSvRn.js";import{t as d}from"./truck-D0Nmyx5W.js";import{t as f}from"./undo-CLVfktG-.js";import{t as p}from"./HStack-Bnspi2EH.js";import{n as m,t as ee}from"./LayoutContent-4DYfvdxZ.js";import{t as te}from"./LayoutHeader-DS6zIQuH.js";import{t as ne}from"./StackItem-CVY5Ztvv.js";import{t as h}from"./VStack-B_nZLQMl.js";import{t as g}from"./Heading-DhUzuujs.js";import{t as _}from"./Text-CMJchII6.js";import{t as v}from"./Button-CFLotChB.js";import{t as y}from"./Icon-DItEJnrS.js";var b=e(t(),1),x=n(),S=`tpl-water-quality-sampling-map`,C=`light-dark(#0E7490, #53DDF2)`,w=`light-dark(#FFFFFF, #06272C)`,T=`light-dark(rgba(14, 116, 144, 0.10), rgba(83, 221, 242, 0.14))`,E=`light-dark(#15803D, #4ADE80)`,D=`light-dark(rgba(21, 128, 61, 0.10), rgba(74, 222, 128, 0.14))`,O=`light-dark(#B45309, #FBBF24)`,k=`light-dark(rgba(180, 83, 9, 0.10), rgba(251, 191, 36, 0.14))`,A=`light-dark(#DC2626, #F87171)`,j=`light-dark(rgba(220, 38, 38, 0.09), rgba(248, 113, 113, 0.14))`,M=`light-dark(rgba(14, 116, 144, 0.10), rgba(83, 221, 242, 0.08))`,N=582,P=810,F=835,I=12;function L(e){let t=Math.floor(e/60)%24,n=e%60;return`${String(t).padStart(2,`0`)}:${String(n).padStart(2,`0`)}`}function R(e){let t=Math.abs(e),n=Math.floor(t/60),r=t%60;return n===0?`${e<0?`−`:``}${r}m`:`${e<0?`−`:``}${n}h ${String(r).padStart(2,`0`)}m`}var z={BAC:{id:`BAC`,label:`E. coli (Colilert)`,method:`SM 9223B`,container:`250 mL sterile poly`,preservative:`Na₂S₂O₃ · ≤10 °C`,holdMin:360,holdLabel:`6 h`},NUT:{id:`NUT`,label:`Nitrate + nitrite`,method:`EPA 353.2`,container:`500 mL poly`,preservative:`H₂SO₄ to pH <2 · ≤6 °C`,holdMin:2880,holdLabel:`48 h`},TP:{id:`TP`,label:`Total phosphorus`,method:`SM 4500-P E`,container:`125 mL poly`,preservative:`H₂SO₄ to pH <2`,holdMin:40320,holdLabel:`28 d`},TSS:{id:`TSS`,label:`Total suspended solids`,method:`SM 2540 D`,container:`1 L poly`,preservative:`≤6 °C`,holdMin:10080,holdLabel:`7 d`},ME:{id:`ME`,label:`Dissolved metals (Cu, Zn, Pb)`,method:`EPA 200.8`,container:`500 mL poly · field-filtered 0.45 µm`,preservative:`HNO₃ to pH <2`,holdMin:259200,holdLabel:`6 mo`}},B={id:`WQ-2026-081`,title:`Alder Creek watershed · Thu Jul 9, 2026`,crew:`Crew 2 — R. Okafor · D. Whitfield`,cooler:`Cooler C2 · wet ice · 3.8 °C at 09:30 check`,lab:`Cascade Analytical, Fairhaven`},V=[{id:`S-01`,order:1,name:`Alder Creek at River Rd bridge`,kind:`mainstem`,x:100,y:452,panel:[`BAC`,`NUT`,`TP`],seedCollectedMin:425},{id:`S-02`,order:2,name:`Alder Creek below Barlow weir`,kind:`mainstem`,x:215,y:388,panel:[`BAC`,`NUT`,`TSS`],seedCollectedMin:484},{id:`S-03`,order:3,name:`Millrace Slough confluence`,kind:`confluence`,x:330,y:300,panel:[`BAC`,`NUT`,`TP`,`ME`],seedCollectedMin:511},{id:`S-04`,order:4,name:`Millrace Slough at Quarry Rd culvert`,kind:`tributary`,x:228,y:208,panel:[`BAC`,`TSS`],seedCollectedMin:538},{id:`S-05`,order:5,name:`Alder Creek at Fairhaven gauge (USGS 14211814)`,kind:`mainstem`,x:432,y:243,panel:[`BAC`,`NUT`,`TP`]},{id:`S-06`,order:6,name:`Cold Spring Branch at Larkin Meadow`,kind:`tributary`,x:565,y:272,panel:[`BAC`,`NUT`,`ME`],note:`Access gate locked — call ranger dispatch before entry.`},{id:`S-07`,order:7,name:`Cold Spring Branch headwater spring box`,kind:`tributary`,x:698,y:312,panel:[`BAC`,`BACFD`,`NUT`,`TP`],note:`QA plan requires a field duplicate for E. coli at this site.`},{id:`S-08`,order:8,name:`Unnamed trib below Fairhaven WWTP Outfall 002 (right bank)`,kind:`outfall`,x:512,y:168,panel:[`BAC`,`NUT`,`TP`,`TSS`,`ME`],note:`Expanded panel — permit compliance point downstream of Outfall 002.`},{id:`S-09`,order:9,name:`Alder Creek headwaters at Forest Rd 23`,kind:`mainstem`,x:662,y:78,panel:[`BAC`,`NUT`]}],H=new Map(V.map(e=>[e.id,e])),re={mainstem:`Mainstem`,tributary:`Tributary`,confluence:`Confluence`,outfall:`Outfall reach`};function ie(e,t){let n=t.find(t=>t.siteId===e.id);return n==null?e.seedCollectedMin==null?{state:`pending`}:{state:`collected`,stamp:e.seedCollectedMin,viaEvent:!1}:{state:n.kind,stamp:n.stamp,viaEvent:!0}}function U(e,t){return e.panel.map(n=>{let r=n===`BACFD`,i=z[r?`BAC`:n],a=`WQ-081-${e.id.replace(`-`,``)}-${r?`BAC-FD`:i.id}`;if(t.state===`dry`)return{bottleId:a,siteId:e.id,analyte:i,isFieldDup:r,hold:`nosample`};if(t.state===`pending`)return{bottleId:a,siteId:e.id,analyte:i,isFieldDup:r,hold:`awaiting`};let o=t.stamp+i.holdMin,s=o-F,c=s<0?`expiring`:s<45?`tight`:`ok`;return{bottleId:a,siteId:e.id,analyte:i,isFieldDup:r,hold:c,expiresMin:o,labMarginMin:s,collectedMin:t.stamp}})}var W={awaiting:{label:`Awaiting collection`,color:`var(--color-text-secondary)`,tint:`transparent`},ok:{label:`On ice · OK`,color:E,tint:D},tight:{label:`Tight hold`,color:O,tint:k},expiring:{label:`Expires pre-receipt`,color:A,tint:j},nosample:{label:`No sample — site dry`,color:A,tint:j}},ae=`
.${S} {
  height: 100dvh;
  min-height: 0;
  display: flex;
  flex-direction: column;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
  background: var(--color-background-body);
}
.${S} .wqs-vh {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.${S} button {
  font: inherit;
  color: inherit;
}
.${S} :is(button, [role='button']):focus-visible {
  outline: 2px solid ${C};
  outline-offset: 2px;
}
/* ---- header chips (22px) ------------------------------------------------ */
.${S} .wqs-brandmark {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: ${T};
  flex-shrink: 0;
}
.${S} .wqs-chiprow {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  flex-wrap: wrap;
}
.${S} .wqs-chip {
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
.${S} .wqs-chip[data-tone='brand'] { color: ${C}; background: ${T}; border-color: transparent; }
.${S} .wqs-chip[data-tone='ok'] { color: ${E}; background: ${D}; border-color: transparent; }
.${S} .wqs-chip[data-tone='tight'] { color: ${O}; background: ${k}; border-color: transparent; }
.${S} .wqs-chip[data-tone='expire'] { color: ${A}; background: ${j}; border-color: transparent; }
/* ---- frame: 1fr work column + 380px custody rail ------------------------ */
.${S} .wqs-frame {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
}
.${S} .wqs-work {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-right: var(--border-width) solid var(--color-border);
}
/* ---- map stage (330px) --------------------------------------------------- */
.${S} .wqs-mapstage {
  position: relative;
  height: 330px;
  flex-shrink: 0;
  border-bottom: var(--border-width) solid var(--color-border);
  background: var(--color-background-muted);
  overflow: hidden;
}
.${S} .wqs-mapsvg {
  display: block;
  width: 100%;
  height: 100%;
}
.${S} .wqs-pin {
  cursor: pointer;
}
.${S} .wqs-pin circle,
.${S} .wqs-pin path,
.${S} .wqs-pin polygon {
  transition: transform 150ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .${S} .wqs-pin circle,
  .${S} .wqs-pin path,
  .${S} .wqs-pin polygon,
  .${S} .wqs-runleg { transition: none; }
}
.${S} .wqs-maplegend {
  position: absolute;
  bottom: 10px;
  left: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 8px;
  border: var(--border-width) solid var(--color-border);
  background: color-mix(in srgb, var(--color-background-body) 90%, transparent);
  pointer-events: none;
}
.${S} .wqs-legendrow {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
/* ---- manifest table ------------------------------------------------------ */
.${S} .wqs-manifest {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.${S} .wqs-manifesthead {
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr) minmax(0, 1fr) 168px;
  gap: var(--spacing-2);
  align-items: center;
  height: 32px;
  padding: 0 var(--spacing-4);
  border-bottom: var(--border-width) solid var(--color-border);
  background: var(--color-background-body);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
/* Site group header: a full-row 32px button; aria-pressed = selected site. */
.${S} .wqs-grouprow {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  width: 100%;
  min-height: 32px;
  padding: 2px var(--spacing-4);
  border: none;
  border-bottom: var(--border-width) solid var(--color-border);
  background: var(--color-background-muted);
  text-align: left;
  cursor: pointer;
}
.${S} .wqs-grouprow[aria-pressed='true'] {
  background: ${T};
  box-shadow: inset 2px 0 0 0 ${C};
}
.${S} .wqs-groupcode {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: ${C};
  flex-shrink: 0;
  width: 34px;
}
.${S} .wqs-groupname {
  min-width: 0;
  flex: 1;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${S} .wqs-groupmeta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
}
/* Bottle rows: 40px, four columns matching the sticky head. */
.${S} .wqs-bottlerow {
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr) minmax(0, 1fr) 168px;
  gap: var(--spacing-2);
  align-items: center;
  min-height: 40px;
  padding: 0 var(--spacing-4);
  border-bottom: var(--border-width) solid var(--color-border);
}
.${S} .wqs-bottlerow[data-selected='true'] {
  background: color-mix(in srgb, var(--color-background-muted) 60%, transparent);
}
.${S} .wqs-bottleid {
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${S} .wqs-analyte {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.${S} .wqs-analyte .wqs-primary {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${S} .wqs-analyte .wqs-secondary,
.${S} .wqs-container {
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${S} .wqs-holdcell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}
.${S} .wqs-holdchip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 11px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.${S} .wqs-holdsub {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* ---- custody rail (380px) ------------------------------------------------ */
.${S} .wqs-rail {
  min-height: 0;
  overflow-y: auto;
  padding: var(--spacing-4);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-4);
}
.${S} .wqs-railsection {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-2);
}
.${S} .wqs-railtitle {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
}
.${S} .wqs-overline {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.${S} .wqs-notebox {
  padding: 8px 10px;
  border-radius: 8px;
  border: var(--border-width) solid var(--color-border);
  background: var(--color-background-muted);
  font-size: 12px;
  line-height: 1.45;
  color: var(--color-text-secondary);
}
.${S} .wqs-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-2);
}
/* Custody spine: 52px events with a rail dot + connector. */
.${S} .wqs-spine {
  display: flex;
  flex-direction: column;
}
.${S} .wqs-event {
  position: relative;
  display: flex;
  gap: var(--spacing-3);
  min-height: 52px;
  padding-left: 2px;
}
.${S} .wqs-eventdot {
  position: relative;
  width: 12px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
}
.${S} .wqs-eventdot::before {
  content: '';
  position: absolute;
  top: 16px;
  bottom: -4px;
  width: 2px;
  background: var(--color-border);
}
.${S} .wqs-event:last-child .wqs-eventdot::before { display: none; }
.${S} .wqs-eventdot::after {
  content: '';
  position: absolute;
  top: 4px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid var(--color-border);
  background: var(--color-background-body);
}
.${S} .wqs-event[data-done='true'] .wqs-eventdot::after {
  border-color: ${C};
  background: ${C};
}
.${S} .wqs-event[data-alert='true'] .wqs-eventdot::after {
  border-color: ${A};
  background: ${A};
}
.${S} .wqs-eventbody {
  min-width: 0;
  padding-bottom: var(--spacing-2);
}
.${S} .wqs-eventtitle { font-size: 13px; font-weight: 500; }
.${S} .wqs-event[data-done='false'] .wqs-eventtitle { color: var(--color-text-secondary); font-weight: 400; }
.${S} .wqs-eventmeta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
/* Deadline board: 44px rows sorted by lab margin. */
.${S} .wqs-deadline {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-height: 44px;
  padding: 4px 8px;
  border-radius: 8px;
}
.${S} .wqs-deadline + .wqs-deadline { margin-top: 4px; }
.${S} .wqs-deadlinebody { min-width: 0; flex: 1; }
.${S} .wqs-deadlineid {
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${S} .wqs-deadlinemeta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${S} .wqs-margin {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* ---- responsive subtraction ---------------------------------------------- */
@media (max-width: 980px) {
  .${S} { height: auto; min-height: 100dvh; }
  .${S} .wqs-frame { grid-template-columns: minmax(0, 1fr); }
  .${S} .wqs-work { border-right: none; }
  .${S} .wqs-manifest { flex: none; max-height: 480px; }
  .${S} .wqs-rail { border-top: var(--border-width) solid var(--color-border); }
}
@media (max-width: 640px) {
  .${S} .wqs-manifesthead,
  .${S} .wqs-bottlerow { grid-template-columns: minmax(0, 1fr) 148px; }
  .${S} .wqs-bottleid, .${S} .wqs-container,
  .${S} .wqs-manifesthead > :nth-child(1),
  .${S} .wqs-manifesthead > :nth-child(3) { display: none; }
  .${S} .wqs-groupmeta { display: none; }
  .${S} .wqs-actions > * { width: 100%; }
  .${S} .wqs-mapstage { height: 300px; }
}
`;function oe(){return(0,x.jsxs)(`svg`,{width:20,height:20,viewBox:`0 0 20 20`,"aria-hidden":!0,focusable:`false`,children:[(0,x.jsx)(`path`,{d:`M3 3 C 5 8, 7 10, 10 11.5`,fill:`none`,stroke:C,strokeWidth:2,strokeLinecap:`round`}),(0,x.jsx)(`path`,{d:`M17 3 C 15 8, 13 10, 10 11.5`,fill:`none`,stroke:C,strokeWidth:2,strokeLinecap:`round`}),(0,x.jsx)(`path`,{d:`M10 5.5 V 11.5`,fill:`none`,stroke:C,strokeWidth:2,strokeLinecap:`round`}),(0,x.jsx)(`path`,{d:`M10 11.5 C 10 14.5, 10 16, 10 17.5`,fill:`none`,stroke:C,strokeWidth:2.6,strokeLinecap:`round`})]})}var G=[{id:`mainstem`,label:`Alder Creek`,d:`M 690 50 C 620 120 560 170 470 220 C 380 270 300 330 230 380 C 170 424 120 450 60 480`,width:9},{id:`millrace`,label:`Millrace Slough`,d:`M 150 110 C 200 180 260 240 330 300`,width:5.5},{id:`coldspring`,label:`Cold Spring Branch`,d:`M 720 316 C 640 300 555 280 462 236`,width:5.5},{id:`unnamed`,label:``,d:`M 545 118 C 530 142 512 172 480 210`,width:3.5}],K=[{x:520,y:196,angle:208},{x:292,y:336,angle:216},{x:128,y:446,angle:222}];function se({statuses:e,selectedId:t,onSelect:n}){let r=[...V].sort((e,t)=>e.order-t.order);return(0,x.jsxs)(`svg`,{className:`wqs-mapsvg`,viewBox:`0 0 760 520`,preserveAspectRatio:`xMidYMid meet`,role:`group`,"aria-label":`Schematic map of the Alder Creek watershed with nine sampling sites`,children:[(0,x.jsx)(`path`,{d:`M 690 50 C 620 120 560 170 470 220 C 380 270 300 330 230 380 C 170 424 120 450 60 480 L 60 520 L 760 520 L 760 50 Z`,fill:M,opacity:.35}),G.map(e=>(0,x.jsx)(`path`,{d:e.d,fill:`none`,stroke:C,strokeOpacity:.55,strokeWidth:e.width,strokeLinecap:`round`},e.id)),(0,x.jsx)(`text`,{x:352,y:452,fontSize:12,fontStyle:`italic`,fill:`var(--color-text-secondary)`,children:`Alder Creek`}),(0,x.jsx)(`text`,{x:132,y:158,fontSize:11,fontStyle:`italic`,fill:`var(--color-text-secondary)`,children:`Millrace Slough`}),(0,x.jsx)(`text`,{x:556,y:320,fontSize:11,fontStyle:`italic`,fill:`var(--color-text-secondary)`,children:`Cold Spring Branch`}),K.map(e=>(0,x.jsx)(`g`,{transform:`translate(${e.x} ${e.y}) rotate(${e.angle})`,"aria-hidden":!0,children:(0,x.jsx)(`polyline`,{points:`-5,-4 3,0 -5,4`,fill:`none`,stroke:C,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,opacity:.8})},`${e.x}-${e.y}`)),(0,x.jsxs)(`g`,{"aria-hidden":!0,children:[(0,x.jsx)(`rect`,{x:536,y:92,width:18,height:18,rx:3,fill:`var(--color-background-body)`,stroke:`var(--color-text-secondary)`,strokeWidth:1.5}),(0,x.jsx)(`path`,{d:`M 540 106 v -6 h 3 v 6 m 2 0 v -8 h 3 v 8`,fill:`none`,stroke:`var(--color-text-secondary)`,strokeWidth:1.4}),(0,x.jsx)(`text`,{x:560,y:100,fontSize:10,fill:`var(--color-text-secondary)`,children:`WWTP Outfall 002`})]}),r.slice(0,-1).map((t,n)=>{let i=r[n+1],a=e.get(i.id),o=a!=null&&a.state!==`pending`;return(0,x.jsx)(`line`,{className:`wqs-runleg`,x1:t.x,y1:t.y,x2:i.x,y2:i.y,stroke:o?C:`var(--color-text-secondary)`,strokeOpacity:o?.9:.35,strokeWidth:o?2.5:1.5,strokeDasharray:o?void 0:`4 5`},`leg-${t.id}`)}),r.map(r=>{let i=e.get(r.id)??{state:`pending`},a={state:i.state,selected:r.id===t},o=i.state===`collected`?`collected at ${L(i.stamp)}`:i.state===`dry`?`marked dry at ${L(i.stamp)}`:`pending collection`;return(0,x.jsxs)(`g`,{className:`wqs-pin`,role:`button`,tabIndex:0,"aria-pressed":a.selected,"aria-label":`${r.id} — ${r.name}, ${o}`,onClick:()=>n(r.id),onKeyDown:e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),n(r.id))},children:[(0,x.jsx)(`circle`,{cx:r.x,cy:r.y,r:16,fill:`transparent`}),a.selected&&(0,x.jsx)(`circle`,{cx:r.x,cy:r.y,r:13.5,fill:`none`,stroke:C,strokeWidth:2}),a.state===`dry`?(0,x.jsxs)(`g`,{children:[(0,x.jsx)(`polygon`,{points:`${r.x},${r.y-10} ${r.x+10},${r.y+8} ${r.x-10},${r.y+8}`,fill:j,stroke:A,strokeWidth:2,strokeLinejoin:`round`}),(0,x.jsx)(`line`,{x1:r.x,y1:r.y-4,x2:r.x,y2:r.y+2,stroke:A,strokeWidth:2,strokeLinecap:`round`}),(0,x.jsx)(`circle`,{cx:r.x,cy:r.y+5.4,r:1.2,fill:A})]}):a.state===`collected`?(0,x.jsxs)(`g`,{children:[(0,x.jsx)(`circle`,{cx:r.x,cy:r.y,r:9,fill:C}),(0,x.jsx)(`path`,{d:`M ${r.x-4} ${r.y} l 3 3 l 5.5 -6`,fill:`none`,stroke:w,strokeWidth:2.2,strokeLinecap:`round`,strokeLinejoin:`round`})]}):(0,x.jsx)(`circle`,{cx:r.x,cy:r.y,r:9,fill:`var(--color-background-body)`,stroke:`var(--color-text-secondary)`,strokeWidth:2.4,strokeDasharray:`3 3`}),(0,x.jsx)(`text`,{x:r.x,y:r.y-16,textAnchor:`middle`,fontSize:11,fontWeight:600,fill:`var(--color-text-primary)`,stroke:`var(--color-background-muted)`,strokeWidth:3,paintOrder:`stroke`,pointerEvents:`none`,children:r.id})]},r.id)})]})}function ce({row:e}){let t=W[e.hold];return(0,x.jsxs)(`div`,{className:`wqs-holdcell`,children:[(0,x.jsxs)(`span`,{className:`wqs-holdchip`,style:{color:t.color,background:t.tint},children:[e.hold===`expiring`||e.hold===`nosample`?(0,x.jsx)(y,{icon:i,size:`xsm`,color:`inherit`}):e.hold===`ok`?(0,x.jsx)(y,{icon:l,size:`xsm`,color:`inherit`}):e.hold===`tight`?(0,x.jsx)(y,{icon:u,size:`xsm`,color:`inherit`}):null,t.label]}),e.expiresMin!=null&&e.labMarginMin!=null?(0,x.jsxs)(`span`,{className:`wqs-holdsub`,children:[`expires `,L(e.expiresMin),` ·`,` `,e.labMarginMin<0?`${R(e.labMarginMin)} vs 13:55 receipt`:`${R(e.labMarginMin)} margin`]}):(0,x.jsx)(`span`,{className:`wqs-holdsub`,children:e.hold===`awaiting`?`hold ${e.analyte.holdLabel} once drawn`:`run exception logged`})]})}function q(){let[e,t]=(0,b.useState)([]),[n,T]=(0,b.useState)(`S-05`),[E,D]=(0,b.useState)(``),O=(0,b.useMemo)(()=>{let t=new Map;for(let n of V)t.set(n.id,ie(n,e));return t},[e]),k=(0,b.useMemo)(()=>[...V].sort((e,t)=>e.order-t.order).map(e=>({site:e,status:O.get(e.id)??{state:`pending`},bottles:U(e,O.get(e.id)??{state:`pending`})})),[O]),M=k.filter(e=>e.status.state===`collected`).length,z=k.filter(e=>e.status.state===`dry`).length,G=k.flatMap(e=>e.bottles),K=G.filter(e=>e.hold===`ok`||e.hold===`tight`||e.hold===`expiring`).length,q=G.filter(e=>e.hold===`expiring`).length,J=G.filter(e=>e.hold===`tight`).length,Y=G.filter(e=>e.labMarginMin!=null).sort((e,t)=>(e.labMarginMin??0)-(t.labMarginMin??0)).slice(0,6),X=H.get(n)??V[0],Z=O.get(X.id)??{state:`pending`},le=U(X,Z),Q=N+I*e.length,ue=()=>{Z.state===`pending`&&(t(e=>{let t=N+I*e.length;return[...e,{siteId:X.id,kind:`collected`,stamp:t}]}),D(`${X.id} collected at ${L(Q)} — ${X.panel.length} bottles on ice, custody event appended, hold clocks started.`))},de=()=>{Z.state===`pending`&&(t(e=>{let t=N+I*e.length;return[...e,{siteId:X.id,kind:`dry`,stamp:t}]}),D(`${X.id} marked dry at ${L(Q)} — ${X.panel.length} bottles canceled, run exception logged.`))},fe=()=>{`viaEvent`in Z&&Z.viaEvent&&(t(e=>e.filter(e=>e.siteId!==X.id)),D(`Field log for ${X.id} undone — site is pending again.`))},$=e=>{T(e);let t=H.get(e);t!=null&&D(`Selected ${e} — ${t.name}.`)},pe=Z.state===`dry`?[{title:`Bottle set prepared`,meta:`05:40 · staging, Cooler C2`,done:!0},{title:`Site dry — no flow, no sample`,meta:`${L(Z.stamp)} · ${B.crew}`,done:!0,alert:!0},{title:`On ice — Cooler C2`,meta:`Not applicable — no sample`,done:!1},{title:`Courier pickup`,meta:`Not applicable — no sample`,done:!1},{title:`Lab receipt — ${B.lab}`,meta:`Not applicable — no sample`,done:!1}]:[{title:`Bottle set prepared`,meta:`05:40 · staging, Cooler C2`,done:!0},{title:`Sample collected`,meta:Z.state===`collected`?`${L(Z.stamp)} · ${B.crew}`:`Pending · next crew stamp ${L(Q)}`,done:Z.state===`collected`},{title:`On ice — Cooler C2`,meta:Z.state===`collected`?`${L(Z.stamp)} · with collection · wet ice`:`Follows collection`,done:Z.state===`collected`},{title:`Courier pickup`,meta:`${L(P)} · staging`,done:!1},{title:`Lab receipt — ${B.lab}`,meta:`${L(F)} · scheduled`,done:!1}];return(0,x.jsxs)(`div`,{className:S,children:[(0,x.jsx)(`style`,{children:ae}),(0,x.jsx)(`div`,{className:`wqs-vh`,"aria-live":`polite`,children:E}),(0,x.jsx)(m,{height:`fill`,header:(0,x.jsx)(te,{hasDivider:!0,children:(0,x.jsxs)(p,{gap:3,vAlign:`center`,wrap:`wrap`,children:[(0,x.jsx)(`span`,{className:`wqs-brandmark`,children:(0,x.jsx)(oe,{})}),(0,x.jsx)(ne,{size:`fill`,children:(0,x.jsxs)(h,{gap:0,children:[(0,x.jsxs)(g,{level:1,children:[`Tributary · Run `,B.id]}),(0,x.jsxs)(_,{type:`supporting`,size:`sm`,color:`secondary`,children:[B.title,` · `,B.crew]})]})}),(0,x.jsxs)(`div`,{className:`wqs-chiprow`,children:[(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`brand`,children:[(0,x.jsx)(y,{icon:u,size:`xsm`,color:`inherit`}),`Field clock `,L(N)]}),(0,x.jsxs)(`span`,{className:`wqs-chip`,children:[(0,x.jsx)(y,{icon:c,size:`xsm`,color:`inherit`}),M,`/`,V.length,` sites collected`]}),(0,x.jsxs)(`span`,{className:`wqs-chip`,children:[(0,x.jsx)(y,{icon:l,size:`xsm`,color:`inherit`}),K,` bottles on ice`]}),q>0&&(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`expire`,children:[(0,x.jsx)(y,{icon:i,size:`xsm`,color:`inherit`}),q,` expiring`]}),J>0&&(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`tight`,children:[(0,x.jsx)(y,{icon:u,size:`xsm`,color:`inherit`}),J,` tight`]}),q===0&&J===0&&(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`ok`,children:[(0,x.jsx)(y,{icon:r,size:`xsm`,color:`inherit`}),`Holds clear`]}),z>0&&(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`expire`,children:[z,` site`,z===1?``:`s`,` dry`]}),(0,x.jsxs)(`span`,{className:`wqs-chip`,children:[(0,x.jsx)(y,{icon:d,size:`xsm`,color:`inherit`}),`Courier `,L(P),` → lab `,L(F)]})]})]})}),content:(0,x.jsx)(ee,{padding:0,role:`main`,label:`Sampling run`,children:(0,x.jsxs)(`div`,{className:`wqs-frame`,children:[(0,x.jsxs)(`div`,{className:`wqs-work`,children:[(0,x.jsxs)(`div`,{className:`wqs-mapstage`,children:[(0,x.jsx)(se,{statuses:O,selectedId:n,onSelect:$}),(0,x.jsxs)(`div`,{className:`wqs-maplegend`,"aria-hidden":!0,children:[(0,x.jsxs)(`span`,{className:`wqs-legendrow`,children:[(0,x.jsxs)(`svg`,{width:14,height:14,viewBox:`0 0 14 14`,children:[(0,x.jsx)(`circle`,{cx:7,cy:7,r:5.5,fill:C}),(0,x.jsx)(`path`,{d:`M 4.4 7 l 1.8 1.8 l 3.4 -3.8`,fill:`none`,stroke:w,strokeWidth:1.6,strokeLinecap:`round`})]}),`Collected`]}),(0,x.jsxs)(`span`,{className:`wqs-legendrow`,children:[(0,x.jsx)(`svg`,{width:14,height:14,viewBox:`0 0 14 14`,children:(0,x.jsx)(`circle`,{cx:7,cy:7,r:5,fill:`none`,stroke:`var(--color-text-secondary)`,strokeWidth:1.8,strokeDasharray:`2.4 2.4`})}),`Pending`]}),(0,x.jsxs)(`span`,{className:`wqs-legendrow`,children:[(0,x.jsx)(`svg`,{width:14,height:14,viewBox:`0 0 14 14`,children:(0,x.jsx)(`polygon`,{points:`7,1.5 13,12.5 1,12.5`,fill:j,stroke:A,strokeWidth:1.4,strokeLinejoin:`round`})}),`Dry / exception`]})]})]}),(0,x.jsxs)(`div`,{className:`wqs-manifest`,role:`region`,"aria-label":`Bottle manifest`,children:[(0,x.jsxs)(`div`,{className:`wqs-manifesthead`,"aria-hidden":!0,children:[(0,x.jsx)(`span`,{children:`Bottle`}),(0,x.jsx)(`span`,{children:`Analyte · method`}),(0,x.jsx)(`span`,{children:`Container · preservative`}),(0,x.jsx)(`span`,{children:`Hold status`})]}),k.map(e=>(0,x.jsxs)(`div`,{children:[(0,x.jsxs)(`button`,{type:`button`,className:`wqs-grouprow`,"aria-pressed":e.site.id===n,onClick:()=>$(e.site.id),children:[(0,x.jsx)(`span`,{className:`wqs-groupcode`,children:e.site.id}),(0,x.jsx)(`span`,{className:`wqs-groupname`,children:e.site.name}),(0,x.jsxs)(`span`,{className:`wqs-groupmeta`,children:[e.status.state===`collected`?`collected ${L(e.status.stamp)}`:e.status.state===`dry`?`dry ${L(e.status.stamp)}`:`stop ${e.site.order} · pending`,` · `,e.bottles.length,` bottle`,e.bottles.length===1?``:`s`]})]}),e.bottles.map(t=>(0,x.jsxs)(`div`,{className:`wqs-bottlerow`,"data-selected":e.site.id===n,children:[(0,x.jsx)(`span`,{className:`wqs-bottleid`,children:t.bottleId}),(0,x.jsxs)(`span`,{className:`wqs-analyte`,children:[(0,x.jsxs)(`span`,{className:`wqs-primary`,children:[t.analyte.label,t.isFieldDup?` — field duplicate`:``]}),(0,x.jsxs)(`span`,{className:`wqs-secondary`,children:[t.analyte.method,` · hold `,t.analyte.holdLabel]})]}),(0,x.jsxs)(`span`,{className:`wqs-container`,children:[t.analyte.container,` · `,t.analyte.preservative]}),(0,x.jsx)(ce,{row:t})]},t.bottleId))]},e.site.id))]})]}),(0,x.jsxs)(`div`,{className:`wqs-rail`,role:`complementary`,"aria-label":`Site custody`,children:[(0,x.jsxs)(`div`,{className:`wqs-railsection`,children:[(0,x.jsxs)(`span`,{className:`wqs-overline`,children:[`Stop `,X.order,` of `,V.length,` · `,re[X.kind]]}),(0,x.jsxs)(`h2`,{className:`wqs-railtitle`,children:[X.id,` — `,X.name]}),X.note!=null&&(0,x.jsx)(`div`,{className:`wqs-notebox`,children:X.note}),(0,x.jsx)(`div`,{className:`wqs-chiprow`,children:Z.state===`collected`?(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`ok`,children:[(0,x.jsx)(y,{icon:r,size:`xsm`,color:`inherit`}),`Collected `,L(Z.stamp)]}):Z.state===`dry`?(0,x.jsxs)(`span`,{className:`wqs-chip`,"data-tone":`expire`,children:[(0,x.jsx)(y,{icon:i,size:`xsm`,color:`inherit`}),`Dry `,L(Z.stamp)]}):(0,x.jsxs)(`span`,{className:`wqs-chip`,children:[(0,x.jsx)(y,{icon:o,size:`xsm`,color:`inherit`}),`Pending · `,le.length,` bottles staged`]})}),(0,x.jsxs)(`div`,{className:`wqs-actions`,children:[Z.state===`pending`&&(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(v,{label:`Log collection · ${L(Q)}`,icon:(0,x.jsx)(y,{icon:a,size:`sm`}),onClick:ue}),(0,x.jsx)(v,{label:`Mark site dry`,variant:`secondary`,icon:(0,x.jsx)(y,{icon:i,size:`sm`}),onClick:de})]}),`viaEvent`in Z&&Z.viaEvent&&(0,x.jsx)(v,{label:`Undo field log`,variant:`ghost`,icon:(0,x.jsx)(y,{icon:f,size:`sm`}),onClick:fe}),Z.state===`collected`&&!(`viaEvent`in Z&&Z.viaEvent)&&(0,x.jsx)(_,{type:`supporting`,size:`sm`,color:`secondary`,children:`Logged before this session — custody locked.`})]})]}),(0,x.jsxs)(`div`,{className:`wqs-railsection`,children:[(0,x.jsx)(`span`,{className:`wqs-overline`,children:`Chain of custody`}),(0,x.jsx)(`div`,{className:`wqs-spine`,children:pe.map(e=>(0,x.jsxs)(`div`,{className:`wqs-event`,"data-done":e.done,"data-alert":e.alert===!0,children:[(0,x.jsx)(`span`,{className:`wqs-eventdot`,"aria-hidden":!0}),(0,x.jsxs)(`div`,{className:`wqs-eventbody`,children:[(0,x.jsx)(`div`,{className:`wqs-eventtitle`,children:e.title}),(0,x.jsx)(`div`,{className:`wqs-eventmeta`,children:e.meta})]})]},e.title))}),(0,x.jsx)(_,{type:`supporting`,size:`sm`,color:`secondary`,children:B.cooler})]}),(0,x.jsxs)(`div`,{className:`wqs-railsection`,children:[(0,x.jsxs)(`span`,{className:`wqs-overline`,children:[`Tightest holds · vs `,L(F),` lab receipt`]}),Y.map(e=>{let t=W[e.hold];return(0,x.jsxs)(`div`,{className:`wqs-deadline`,style:{background:t.tint},children:[(0,x.jsx)(y,{icon:s,size:`sm`,color:`secondary`}),(0,x.jsxs)(`div`,{className:`wqs-deadlinebody`,children:[(0,x.jsx)(`div`,{className:`wqs-deadlineid`,children:e.bottleId}),(0,x.jsxs)(`div`,{className:`wqs-deadlinemeta`,children:[e.analyte.label,` · collected`,` `,e.collectedMin==null?`—`:L(e.collectedMin),` · expires `,e.expiresMin==null?`—`:L(e.expiresMin)]})]}),(0,x.jsx)(`span`,{className:`wqs-margin`,style:{color:t.color},children:e.labMarginMin==null?`—`:R(e.labMarginMin)})]},e.bottleId)}),Y.some(e=>e.hold===`expiring`)&&(0,x.jsxs)(`div`,{className:`wqs-notebox`,children:[`A bottle expires before the `,L(F),` receipt — radio the courier for an early walk-in at `,B.lab,`, or the result is reported with a hold-time qualifier.`]})]})]})]})})})]})}export{q as default};