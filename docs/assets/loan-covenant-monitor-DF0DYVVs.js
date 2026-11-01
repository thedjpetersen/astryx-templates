import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{C as r,i}from"./index-tgJwRZU6.js";import{t as a}from"./chevron-up-C-AiCjzJ.js";import{t as o}from"./file-check-corner-pACIAPoo.js";import{t as s}from"./file-clock-ciuPcMAi.js";import{t as c}from"./gauge-DCg_GvDy.js";import{t as l}from"./plus-DXu2vfEC.js";import{t as u}from"./rotate-ccw-Ca3zldRY.js";import{t as d}from"./scale-DqKALVfQ.js";import{t as f}from"./send-DeuEcjcq.js";import{t as p}from"./shield-alert-DNnplbud.js";import{n as m,t as h}from"./LayoutContent-4DYfvdxZ.js";import{t as g}from"./LayoutHeader-DS6zIQuH.js";import{t as _}from"./Text-Dke3CygZ.js";import{t as v}from"./Avatar-EAHSL5SL.js";import{t as y}from"./Button-Dr23zJeb.js";import{t as b}from"./Divider-Be7VdbYD.js";import{t as x}from"./Icon-_cNeXi8j.js";import{t as S}from"./Slider-Dktx2W3O.js";import{t as C}from"./Token-BysfYbn5.js";import{t as ee}from"./useMediaQuery-C7ESoUVk.js";var w=e(t(),1),T=n(),E=`light-dark(#BE123C, #FB7185)`,D=`light-dark(rgba(190, 18, 60, 0.08), rgba(251, 113, 133, 0.14))`,O=`var(--color-data-categorical-green, light-dark(#0B991F, #34C759))`,te=`var(--color-data-categorical-orange, light-dark(#B45309, #FBBF24))`,k=`light-dark(rgba(180, 83, 9, 0.10), rgba(251, 191, 36, 0.16))`,A=`light-dark(#DC2626, #F87171)`,j=`light-dark(rgba(220, 38, 38, 0.09), rgba(248, 113, 113, 0.15))`,M=12,N=`var(--font-family-code, ui-monospace, monospace)`,ne=`
.tpl-loan-covenant-monitor {
  height: 100dvh;
  width: 100%;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
}
.tpl-loan-covenant-monitor .lcm-header-bar {
  display: flex;
  align-items: center;
  gap: ${M}px;
  height: 48px;
  padding: 0 ${M}px;
  min-width: 0;
}
.tpl-loan-covenant-monitor .lcm-borrower-line {
  display: flex;
  align-items: baseline;
  gap: ${M/2}px;
  min-width: 0;
  overflow: hidden;
}
.tpl-loan-covenant-monitor .lcm-mono {
  font-family: ${N};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tpl-loan-covenant-monitor .lcm-section-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.tpl-loan-covenant-monitor .lcm-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  background: transparent;
  font-size: 12px;
  white-space: nowrap;
  color: var(--color-text-secondary);
}
.tpl-loan-covenant-monitor .lcm-view-root {
  display: flex;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  position: relative;
}
.tpl-loan-covenant-monitor .lcm-main-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
/* Forecast bench — min 88px, wraps rather than squeezing the sliders. */
.tpl-loan-covenant-monitor .lcm-bench {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: ${M}px 24px;
  min-height: 88px;
  padding: ${M/2}px ${M}px ${M}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
}
.tpl-loan-covenant-monitor .lcm-bench-readout {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 148px;
}
.tpl-loan-covenant-monitor .lcm-scenario-row {
  display: flex;
  align-items: center;
  gap: ${M/2}px;
  flex-wrap: wrap;
}
.tpl-loan-covenant-monitor .lcm-scenario-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  color: var(--color-text-secondary);
  cursor: pointer;
}
.tpl-loan-covenant-monitor .lcm-scenario-btn[aria-pressed='true'] {
  border-color: ${E};
  background: ${D};
  color: var(--color-text-primary);
  font-weight: 600;
}
/* Gauge wall — width-driven auto-fill grid; columns subtract, panels never
   squeeze (dial box and sparkbar strip are fixed-size). */
.tpl-loan-covenant-monitor .lcm-wall-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${M}px;
}
.tpl-loan-covenant-monitor .lcm-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: ${M}px;
}
.tpl-loan-covenant-monitor .lcm-panel {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container);
  background: var(--color-background);
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tpl-loan-covenant-monitor .lcm-panel-head {
  display: flex;
  align-items: center;
  gap: ${M/2}px;
  height: 40px;
  padding: 0 ${M}px;
  border-bottom: var(--border-width) solid var(--color-border);
  min-width: 0;
}
.tpl-loan-covenant-monitor .lcm-panel-name {
  font-size: 13px;
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tpl-loan-covenant-monitor .lcm-panel-body {
  display: flex;
  align-items: center;
  gap: ${M}px;
  padding: ${M}px;
  flex-wrap: wrap;
}
.tpl-loan-covenant-monitor .lcm-panel-foot {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0 ${M}px ${M/2}px;
  margin-top: auto;
}
.tpl-loan-covenant-monitor .lcm-foot-row {
  display: flex;
  align-items: center;
  gap: ${M/2}px;
  min-height: 32px;
}
.tpl-loan-covenant-monitor .lcm-status-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.tpl-loan-covenant-monitor .lcm-def-toggle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  color: var(--color-text-secondary);
  cursor: pointer;
}
.tpl-loan-covenant-monitor .lcm-def-body {
  padding: 0 0 ${M/2}px;
}
/* Sparkbars — 36px bars + 16px axis = 56px strip. */
.tpl-loan-covenant-monitor .lcm-sparks {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 36px;
}
.tpl-loan-covenant-monitor .lcm-spark-axis {
  display: flex;
  gap: 4px;
  height: 16px;
  align-items: center;
}
/* Waiver desk drawer. */
.tpl-loan-covenant-monitor .lcm-drawer {
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: var(--border-width) solid var(--color-border);
  background: var(--color-background);
}
.tpl-loan-covenant-monitor .lcm-drawer-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  box-shadow: var(--shadow-overlay, 0 8px 24px rgba(0, 0, 0, 0.18));
}
.tpl-loan-covenant-monitor .lcm-drawer-head {
  display: flex;
  align-items: center;
  gap: ${M/2}px;
  height: 40px;
  padding: 0 ${M}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
}
.tpl-loan-covenant-monitor .lcm-drawer-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${M}px;
}
.tpl-loan-covenant-monitor .lcm-rank-row {
  display: flex;
  align-items: center;
  gap: ${M/2}px;
  min-height: 48px;
  padding: 0 ${M/2}px;
  border-bottom: var(--border-width) solid var(--color-border);
  min-width: 0;
}
.tpl-loan-covenant-monitor .lcm-rank-num {
  width: 18px;
  flex-shrink: 0;
  font-family: ${N};
  font-size: 12px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.tpl-loan-covenant-monitor .lcm-pkg-row {
  display: flex;
  align-items: center;
  gap: ${M/2}px;
  min-height: 40px;
}
.tpl-loan-covenant-monitor .lcm-drawer-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${M/2}px;
  height: 48px;
  padding: 0 ${M}px;
  border-top: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
}
/* Legend strip — bottom-left corner owner, 32px. */
.tpl-loan-covenant-monitor .lcm-legend {
  display: flex;
  align-items: center;
  gap: ${M}px;
  height: 32px;
  padding: 0 ${M}px;
  border-top: var(--border-width) solid var(--color-border);
  overflow: hidden;
  flex-shrink: 0;
}
.tpl-loan-covenant-monitor .lcm-legend-key {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
/* Shared interactive plumbing. */
.tpl-loan-covenant-monitor button:focus-visible,
.tpl-loan-covenant-monitor .lcm-focusable:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
.tpl-loan-covenant-monitor .lcm-fade {
  transition: color 160ms ease, background-color 160ms ease,
    border-color 160ms ease, opacity 160ms ease;
}
.tpl-loan-covenant-monitor .lcm-marker-move {
  transition: transform 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .tpl-loan-covenant-monitor .lcm-fade,
  .tpl-loan-covenant-monitor .lcm-marker-move {
    transition: none;
  }
}
.tpl-loan-covenant-monitor .lcm-vh {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
/* 390px embed / full-screen phone: bench stacks, borrower line drops.
   These queries are real in the embed iframe; the inline demo band is
   handled by the container-width bands instead. */
@media (max-width: 640px) {
  .tpl-loan-covenant-monitor .lcm-borrower-line {
    display: none;
  }
  .tpl-loan-covenant-monitor .lcm-bench {
    align-items: stretch;
    flex-direction: column;
  }
  .tpl-loan-covenant-monitor .lcm-bench-readout {
    min-width: 0;
  }
  .tpl-loan-covenant-monitor .lcm-legend {
    gap: ${M/2}px;
  }
}
`,re=`Harlan Fabrication Holdings, LLC`,ie=`TLB $85.0M + RCF $20.0M · Agent Stonebriar Bank, N.A.`,ae=`Q2-2026`,oe=`Certificate due 14 Aug 2026`,se={name:`Maya Lindqvist`,initials:`ML`},P=105,F=12.5,I=F/1e4*P*1e6,L={ebitda:38.4,totalDebt:151.2,seniorDebt:88.9,cash:11.5,cashInterest:13.1,schedAmort:4.3,capex:9.8,cashTaxes:3.2,revolverAvail:12.8},R=.0925;function ce(e,t,n){return{...e,ebitda:e.ebitda*(1+t/100),totalDebt:e.totalDebt+n,seniorDebt:e.seniorDebt+n,cashInterest:e.cashInterest+R*n}}var z=`C-LEV`,B=`C-INT`,V=`C-FCC`,le=`C-SSL`,ue=`C-CAP`,de=`C-LIQ`,H=[`Q3-24`,`Q4-24`,`Q1-25`,`Q2-25`,`Q3-25`,`Q4-25`,`Q1-26`,`Q2-26`];function U(e,t,n){return H.map((r,i)=>({q:r,value:e[i],limit:t[i],waivedRef:n?.[i]}))}var W=e=>H.map(()=>e),G=[{id:z,clause:`§7.11(a)`,name:`Maximum Total Net Leverage Ratio`,shortName:`Total net leverage`,kind:`max`,unit:`x`,limit:4,domainMin:2.5,domainMax:5.5,forecastSensitive:!0,compute:e=>(e.totalDebt-e.cash)/e.ebitda,definition:`Consolidated Total Net Debt to Consolidated EBITDA for the four-quarter period then ended. Stepped down 4.25x -> 4.00x at the 31 Mar 2026 test. Netting is capped at $25.0M of unrestricted cash. Equity-cure rights: up to two cures in any four-quarter period, no consecutive quarters (§8.04). Q1-25 breach (4.31x vs 4.25x) was waived under W-2025-04.`,history:U([4.42,4.36,4.31,4.12,3.98,3.83,3.72,3.64],[4.5,4.5,4.25,4.25,4.25,4.25,4,4],{2:`W-2025-04`})},{id:B,clause:`§7.11(b)`,name:`Minimum Interest Coverage Ratio`,shortName:`Interest coverage`,kind:`min`,unit:`x`,limit:2.5,domainMin:1.5,domainMax:4,forecastSensitive:!0,compute:e=>e.ebitda/e.cashInterest,definition:`Consolidated EBITDA to Consolidated Cash Interest Expense for the four-quarter period then ended. Cash interest excludes PIK on the Harlan sub notes but includes commitment fees on the undrawn revolver. No cure rights attach to this covenant.`,history:U([2.61,2.66,2.58,2.71,2.78,2.84,2.9,2.93],W(2.5))},{id:V,clause:`§7.11(c)`,name:`Minimum Consolidated Fixed Charge Coverage Ratio (excl. Permitted Ridgeway Capex)`,shortName:`Fixed charge coverage`,kind:`min`,unit:`x`,limit:1.2,domainMin:.8,domainMax:2,forecastSensitive:!0,compute:e=>(e.ebitda-e.capex-e.cashTaxes)/(e.cashInterest+e.schedAmort),definition:`(Consolidated EBITDA − Unfinanced Capex − Cash Taxes) to Fixed Charges (cash interest + scheduled amortization). Permitted Ridgeway Capex (as defined in §1.01) is excluded from the numerator deduction up to $4.0M per fiscal year while the Ridgeway facility remains under construction.`,history:U([1.28,1.31,1.25,1.33,1.38,1.41,1.44,1.46],W(1.2))},{id:le,clause:`§7.11(d)`,name:`Maximum Senior Secured Net Leverage`,shortName:`Senior secured leverage`,kind:`max`,unit:`x`,limit:3,domainMin:1,domainMax:4,forecastSensitive:!0,compute:e=>(e.seniorDebt-e.cash)/e.ebitda,definition:`Senior Secured Net Debt (TLB outstanding plus revolver drawings, net of unrestricted cash) to Consolidated EBITDA. Springing test — tested only while revolver utilization exceeds 35% of commitments; utilization at 30 Jun 2026 was 36.0% including LCs, so the covenant is live this quarter.`,history:U([2.55,2.48,2.41,2.33,2.24,2.15,2.08,2.02],W(3))},{id:ue,clause:`§7.12`,name:`Maximum Capital Expenditures (TTM)`,shortName:`Capex cap`,kind:`max`,unit:`$M`,limit:12,domainMin:6,domainMax:14,forecastSensitive:!1,compute:e=>e.capex,definition:`Trailing-twelve-month capital expenditures, tested quarterly against a $12.0M cap with a 50% carry-forward of unused basket (max carry $3.0M). The bench sliders do not touch capex, so this covenant is not forecast-sensitive on this surface.`,history:U([11.2,10.9,11.6,10.4,10.1,9.9,9.7,9.8],W(12))},{id:de,clause:`§7.13`,name:`Minimum Liquidity`,shortName:`Minimum liquidity`,kind:`min`,unit:`$M`,limit:10,domainMin:0,domainMax:30,forecastSensitive:!1,compute:e=>e.cash+e.revolverAvail,definition:`Unrestricted cash plus undrawn revolver availability ($20.0M commitments − $6.0M drawn − $1.2M LCs = $12.8M available), tested monthly. Add-on proceeds fund Ridgeway day-one and paydowns come from escrowed asset-sale proceeds, so the bench sliders leave both cash and availability unchanged — not forecast-sensitive here.`,history:U([15.2,16.8,14.1,18.9,20.4,21.7,23,24.3],W(10))}],fe=new Map(G.map(e=>[e.id,e])),pe=[{id:`base`,label:`Base`,ebitdaPct:0,debtDelta:0},{id:`ridgeway`,label:`Ridgeway add-on +$24M`,ebitdaPct:0,debtDelta:24},{id:`soft`,label:`Soft landing −12%`,ebitdaPct:-12,debtDelta:0},{id:`stress`,label:`Stress −22% / +$24M`,ebitdaPct:-22,debtDelta:24}];function K(e,t){return e.kind===`max`?(e.limit-t)/e.limit:(t-e.limit)/e.limit}var me=.1;function q(e,t){let n=K(e,t);return n<0?`breach`:n<me?`watch`:`compliant`}var J={compliant:O,watch:te,breach:A},he={compliant:`light-dark(rgba(11, 153, 31, 0.10), rgba(52, 199, 89, 0.16))`,watch:k,breach:j},ge={compliant:`Compliant`,watch:`Watch`,breach:`Projected breach`};function Y(e,t){return e.unit===`x`?`${t.toFixed(2)}x`:`$${t.toFixed(1)}M`}function X(e){return`${e.kind===`max`?`≤`:`≥`} ${Y(e,e.limit)}`}function _e(e){let t=e*100;return`${t>=0?`+`:`−`}${Math.abs(t).toFixed(0)}%`}function ve(e){return`$${Math.round(e).toLocaleString(`en-US`)}`}function ye(e,t){let n=ce(L,e,t);return G.map(e=>{let t=e.compute(L),r=e.forecastSensitive?e.compute(n):t;return{covenant:e,actual:t,forecast:r,actualStatus:q(e,t),forecastStatus:q(e,r),forecastHeadroom:K(e,r)}})}function be(e){let[t,n]=(0,w.useState)(0);return(0,w.useEffect)(()=>{let t=e.current;if(t==null)return;let r=new ResizeObserver(e=>{let t=e[0]?.contentRect;t!=null&&n(t.width)});return r.observe(t),()=>r.disconnect()},[e]),t}function xe(){return(0,T.jsxs)(`svg`,{width:24,height:24,viewBox:`0 0 24 24`,"aria-hidden":!0,style:{flexShrink:0},children:[(0,T.jsx)(`path`,{d:`M 4 16 A 8.5 8.5 0 1 1 20 16`,fill:`none`,stroke:E,strokeWidth:2.4,strokeLinecap:`round`}),(0,T.jsx)(`line`,{x1:12,y1:14,x2:17,y2:7.5,stroke:E,strokeWidth:2,strokeLinecap:`round`}),(0,T.jsx)(`circle`,{cx:12,cy:14,r:2,fill:E})]})}var Se=168,Ce=100,we=84,Te=88,Z=64;function Q(e,t){let n=Math.PI*(1-e);return{x:we+t*Math.cos(n),y:Te-t*Math.sin(n)}}function $(e,t,n){let r=Q(e,n),i=Q(t,n);return`M ${r.x.toFixed(2)} ${r.y.toFixed(2)} A ${n} ${n} 0 0 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function Ee({covenant:e,actual:t,forecast:n,forecastStatus:r,actualStatus:i,showForecast:a}){let{domainMin:o,domainMax:s,limit:c,kind:l}=e,u=s-o,d=e=>Math.min(Math.max((e-o)/u,0),1),f=d(t),p=d(n),m=d(c),h=Q(m,55),g=Q(m,73),_=Q(f,51),v=Q(p,Z),y=l===`max`?$(m,1,Z):$(0,m,Z);return(0,T.jsxs)(`svg`,{width:Se,height:Ce,viewBox:`0 0 ${Se} ${Ce}`,role:`img`,"aria-label":`${e.shortName}: actual ${Y(e,t)} against limit ${X(e)}${a?`, forecast ${Y(e,n)} (${ge[r].toLowerCase()})`:``}`,style:{flexShrink:0},children:[(0,T.jsx)(`path`,{d:$(0,1,Z),fill:`none`,stroke:`var(--color-border)`,strokeWidth:10}),(0,T.jsx)(`path`,{d:y,fill:`none`,stroke:j,strokeWidth:10}),(0,T.jsx)(`path`,{d:l===`max`?$(0,f,Z):$(f,1,Z),fill:`none`,stroke:J[i],strokeWidth:4,opacity:.85}),(0,T.jsx)(`line`,{x1:h.x,y1:h.y,x2:g.x,y2:g.y,stroke:A,strokeWidth:2}),(0,T.jsx)(`line`,{x1:we,y1:Te,x2:_.x,y2:_.y,stroke:`var(--color-text-primary)`,strokeWidth:2,strokeLinecap:`round`}),(0,T.jsx)(`circle`,{cx:we,cy:Te,r:3.5,fill:`var(--color-text-primary)`}),a?(0,T.jsx)(`circle`,{className:`lcm-marker-move`,cx:v.x,cy:v.y,r:5,fill:`var(--color-background)`,stroke:E,strokeWidth:2.5}):null,(0,T.jsx)(`text`,{x:20,y:99,textAnchor:`middle`,fontSize:9,fontFamily:`var(--font-family-code, ui-monospace, monospace)`,fill:`var(--color-text-secondary)`,children:e.unit===`x`?o.toFixed(1):o.toFixed(0)}),(0,T.jsx)(`text`,{x:148,y:99,textAnchor:`middle`,fontSize:9,fontFamily:`var(--font-family-code, ui-monospace, monospace)`,fill:`var(--color-text-secondary)`,children:e.unit===`x`?s.toFixed(1):s.toFixed(0)})]})}var De=36,Oe=13;function ke({covenant:e}){let{domainMin:t,domainMax:n}=e,r=n-t,i=e=>Math.min(Math.max((e-t)/r,.04),1)*De,a=e.history.map(t=>`${t.q} ${Y(e,t.value)} vs ${Y(e,t.limit)}${t.waivedRef==null?``:` (breached, waived ${t.waivedRef})`}`).join(`; `);return(0,T.jsxs)(`div`,{style:{minWidth:0},children:[(0,T.jsx)(`div`,{className:`lcm-sparks`,"aria-hidden":!0,children:e.history.map((t,n)=>{let r=q({...e,limit:t.limit},t.value)===`breach`,a=n===e.history.length-1,o=i(t.value),s=i(t.limit);return(0,T.jsxs)(`span`,{title:`${t.q}: ${Y(e,t.value)} vs ${e.kind===`max`?`≤`:`≥`} ${Y(e,t.limit)}${t.waivedRef==null?``:` — waived ${t.waivedRef}`}`,style:{position:`relative`,width:Oe,height:De,flexShrink:0},children:[(0,T.jsx)(`span`,{className:`lcm-fade`,style:{position:`absolute`,bottom:0,left:0,width:`100%`,height:o,borderRadius:2,backgroundColor:r?A:a?J[q(e,t.value)]:`var(--color-border)`}}),(0,T.jsx)(`span`,{style:{position:`absolute`,bottom:s-1,left:-1,width:15,height:2,backgroundColor:`var(--color-text-secondary)`}})]},t.q)})}),(0,T.jsx)(`div`,{className:`lcm-spark-axis`,"aria-hidden":!0,children:e.history.map((e,t)=>(0,T.jsx)(`span`,{style:{width:Oe,flexShrink:0,fontSize:8,fontFamily:N,color:`var(--color-text-secondary)`,textAlign:`center`,overflow:`hidden`},children:t%2==1?e.q.slice(0,2):``},e.q))}),(0,T.jsx)(`span`,{className:`lcm-vh`,children:`Eight-quarter history for ${e.shortName}: ${a}.`})]})}function Ae({derived:e,benchActive:t,inPackage:n,packageLocked:i,defOpen:s,onToggleDef:c,onAddToPackage:u}){let{covenant:d,actual:f,forecast:m,actualStatus:h,forecastStatus:g,forecastHeadroom:v}=e,b=t&&d.forecastSensitive,S=b?g:h,C=`${_e(K(d,f))} headroom`;return(0,T.jsxs)(`section`,{className:`lcm-panel`,"aria-label":`${d.shortName} covenant`,children:[(0,T.jsxs)(`div`,{className:`lcm-panel-head`,children:[(0,T.jsx)(`span`,{className:`lcm-mono`,style:{color:`var(--color-text-secondary)`},children:d.clause}),(0,T.jsx)(`h3`,{className:`lcm-panel-name`,title:d.name,children:d.name}),(0,T.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,T.jsxs)(`span`,{className:`lcm-status-chip lcm-fade`,style:{backgroundColor:he[S],color:J[S]},children:[S===`breach`?(0,T.jsx)(p,{size:11,strokeWidth:2.5,"aria-hidden":!0}):null,ge[S]]})]}),(0,T.jsxs)(`div`,{className:`lcm-panel-body`,children:[(0,T.jsxs)(`div`,{style:{display:`flex`,flexDirection:`column`,alignItems:`center`,gap:2},children:[(0,T.jsx)(Ee,{covenant:d,actual:f,forecast:m,forecastStatus:g,actualStatus:h,showForecast:b}),(0,T.jsxs)(`span`,{className:`lcm-mono`,style:{fontSize:15,fontWeight:600},children:[Y(d,f),(0,T.jsx)(`span`,{style:{color:`var(--color-text-secondary)`,fontWeight:400},children:` ${X(d)}`})]})]}),(0,T.jsx)(ke,{covenant:d})]}),(0,T.jsxs)(`div`,{className:`lcm-panel-foot`,children:[(0,T.jsx)(`div`,{className:`lcm-foot-row`,children:(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,hasTabularNumbers:!0,maxLines:1,children:d.forecastSensitive?b?`Forecast ${Y(d,m)} (${_e(v)} headroom) · actual ${C}`:`${C} · forecast tracks the bench`:`${C} · not forecast-sensitive`})}),(0,T.jsxs)(`div`,{className:`lcm-foot-row`,children:[(0,T.jsxs)(`button`,{type:`button`,className:`lcm-def-toggle lcm-fade`,"aria-expanded":s,onClick:c,children:[s?(0,T.jsx)(a,{size:13,"aria-hidden":!0}):(0,T.jsx)(r,{size:13,"aria-hidden":!0}),`Definition ${d.clause}`]}),(0,T.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),n?(0,T.jsxs)(`span`,{className:`lcm-status-chip`,style:{backgroundColor:D,color:E},children:[(0,T.jsx)(o,{size:11,strokeWidth:2.5,"aria-hidden":!0}),`In waiver pkg`]}):b&&g===`breach`?(0,T.jsx)(y,{label:`Add to waiver package`,variant:`secondary`,size:`sm`,isDisabled:i,icon:(0,T.jsx)(x,{icon:l,size:`sm`}),onClick:u}):null]}),s?(0,T.jsx)(`div`,{className:`lcm-def-body`,children:(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:d.definition})}):null]})]})}function je({ebitdaPct:e,debtDelta:t,benchActive:n,adjusted:r,onEbitdaPct:i,onDebtDelta:a,onReset:o}){let s=pe.find(n=>n.ebitdaPct===e&&n.debtDelta===t);return(0,T.jsxs)(`div`,{className:`lcm-bench`,role:`group`,"aria-label":`Forecast bench`,children:[(0,T.jsx)(`div`,{style:{display:`flex`,flexDirection:`column`,gap:2,minWidth:200,flex:`0 1 240px`},children:(0,T.jsx)(S,{label:`EBITDA Δ (%)`,value:e,min:-25,max:15,step:1,valueDisplay:`text`,formatValue:e=>`${e>=0?`+`:`−`}${Math.abs(e)}% -> $${(L.ebitda*(1+e/100)).toFixed(1)}M TTM`,onChange:i})}),(0,T.jsx)(`div`,{style:{display:`flex`,flexDirection:`column`,gap:2,minWidth:200,flex:`0 1 240px`},children:(0,T.jsx)(S,{label:`Incremental debt ($M)`,value:t,min:-20,max:30,step:1,valueDisplay:`text`,formatValue:e=>`${e>=0?`+`:`−`}$${Math.abs(e)}M -> $${(L.totalDebt+e).toFixed(1)}M total`,onChange:a})}),(0,T.jsxs)(`div`,{className:`lcm-bench-readout`,children:[(0,T.jsx)(`span`,{className:`lcm-section-label`,children:`Adjusted inputs`}),(0,T.jsx)(`span`,{className:`lcm-mono`,style:{color:`var(--color-text-secondary)`},children:`EBITDA $${r.ebitda.toFixed(1)}M · Net debt $${(r.totalDebt-r.cash).toFixed(1)}M`}),(0,T.jsx)(`span`,{className:`lcm-mono`,style:{color:`var(--color-text-secondary)`},children:`Cash interest $${r.cashInterest.toFixed(1)}M @ SOFR+450 on Δ`})]}),(0,T.jsxs)(`div`,{className:`lcm-scenario-row`,role:`group`,"aria-label":`Scenario presets`,children:[pe.map(e=>(0,T.jsx)(`button`,{type:`button`,className:`lcm-scenario-btn lcm-fade`,"aria-pressed":s?.id===e.id,onClick:()=>{i(e.ebitdaPct),a(e.debtDelta)},children:e.label},e.id)),n?(0,T.jsx)(y,{label:`Reset`,variant:`ghost`,size:`sm`,icon:(0,T.jsx)(x,{icon:u,size:`sm`}),onClick:o}):null]})]})}function Me({width:e,isOverlay:t,derivedList:n,benchActive:r,packageIds:a,packageSent:c,debtDelta:u,onClose:p,onAdd:m,onRemove:h,onSend:g,onReopen:v}){let S=a.length*I;return(0,T.jsxs)(`aside`,{className:`lcm-drawer${t?` lcm-drawer-overlay`:``}`,style:{width:e},"aria-label":`Waiver desk`,children:[(0,T.jsxs)(`div`,{className:`lcm-drawer-head`,children:[(0,T.jsx)(x,{icon:d,size:`sm`,color:`secondary`}),(0,T.jsx)(`h2`,{className:`lcm-vh`,children:`Waiver desk`}),(0,T.jsx)(_,{type:`label`,size:`sm`,children:`Waiver desk`}),(0,T.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),c?(0,T.jsx)(C,{size:`sm`,color:`green`,label:`Sent to counsel`}):(0,T.jsx)(C,{size:`sm`,color:`default`,label:`Draft`}),t?(0,T.jsx)(y,{label:`Close waiver desk`,isIconOnly:!0,variant:`ghost`,size:`sm`,icon:(0,T.jsx)(x,{icon:i,size:`sm`}),onClick:p}):null]}),(0,T.jsxs)(`div`,{className:`lcm-drawer-scroll`,children:[(0,T.jsx)(`span`,{className:`lcm-section-label`,children:`Forecast ranking`}),r?null:(0,T.jsx)(`div`,{style:{padding:`${M/2}px 0 ${M}px`},children:(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Bench idle — projections match Q2-26 actuals. Drag a forecast slider to stress the book; covenants re-rank by projected headroom as you drag.`})}),(0,T.jsx)(`div`,{role:`list`,"aria-label":`Covenants ranked by forecast headroom`,children:n.map((e,t)=>{let{covenant:n,forecast:r,forecastStatus:i,forecastHeadroom:s}=e,u=a.includes(n.id);return(0,T.jsxs)(`div`,{role:`listitem`,className:`lcm-rank-row`,children:[(0,T.jsx)(`span`,{className:`lcm-rank-num`,children:t+1}),(0,T.jsxs)(`div`,{style:{minWidth:0,flex:1,display:`flex`,flexDirection:`column`},children:[(0,T.jsx)(`span`,{style:{fontSize:12,fontWeight:600,overflow:`hidden`,textOverflow:`ellipsis`,whiteSpace:`nowrap`},children:n.shortName}),(0,T.jsx)(`span`,{className:`lcm-mono`,style:{fontSize:11,color:`var(--color-text-secondary)`},children:`${n.clause} · fcst ${Y(n,r)} vs ${X(n)}`})]}),(0,T.jsx)(`span`,{className:`lcm-status-chip lcm-fade`,style:{backgroundColor:he[i],color:J[i],fontVariantNumeric:`tabular-nums`},children:_e(s)}),i===`breach`&&!u?(0,T.jsx)(y,{label:`Add ${n.shortName} to waiver package`,isIconOnly:!0,variant:`secondary`,size:`sm`,isDisabled:c,icon:(0,T.jsx)(x,{icon:l,size:`sm`}),onClick:()=>m(n.id)}):u?(0,T.jsx)(o,{size:14,color:E,"aria-label":`In package`}):null]},n.id)})}),(0,T.jsx)(`div`,{style:{height:M},"aria-hidden":!0}),(0,T.jsx)(b,{}),(0,T.jsx)(`div`,{style:{height:M},"aria-hidden":!0}),(0,T.jsx)(`span`,{className:`lcm-section-label`,children:`Waiver package · ${a.length} covenant${a.length===1?``:`s`}`}),a.length===0?(0,T.jsx)(`div`,{style:{padding:`${M/2}px 0`},children:(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Empty. Add projected-breach covenants from the ranking above or from a gauge panel — both write to the same package.`})}):(0,T.jsx)(`div`,{role:`list`,"aria-label":`Covenants in waiver package`,children:a.map(e=>{let t=fe.get(e);return t==null?null:(0,T.jsxs)(`div`,{role:`listitem`,className:`lcm-pkg-row`,children:[(0,T.jsx)(s,{size:14,color:E,"aria-hidden":!0}),(0,T.jsxs)(`div`,{style:{minWidth:0,flex:1,display:`flex`,flexDirection:`column`},children:[(0,T.jsx)(`span`,{style:{fontSize:12,fontWeight:600},children:t.shortName}),(0,T.jsx)(`span`,{className:`lcm-mono`,style:{fontSize:11,color:`var(--color-text-secondary)`},children:`${t.clause} · fee ${ve(I)}`})]}),(0,T.jsx)(y,{label:`Remove ${t.shortName} from package`,isIconOnly:!0,variant:`ghost`,size:`sm`,isDisabled:c,icon:(0,T.jsx)(x,{icon:i,size:`sm`}),onClick:()=>h(e)})]},e)})}),a.length>0?(0,T.jsxs)(`div`,{style:{paddingTop:M/2,display:`flex`,flexDirection:`column`,gap:2},children:[(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,hasTabularNumbers:!0,children:`Fee basis: ${F} bps × $${P.toFixed(1)}M commitments = ${ve(I)} per covenant.`}),u>0?(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,hasTabularNumbers:!0,children:`Includes incremental-facility consent for the +$${u}M add-on (§2.14 most-favored-nation check applies).`}):null,c?(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Sent to Ashworth & Crane LLP, 8 Jul 2026 16:40 — package locked pending counsel mark-up. Reopen to edit.`}):null]}):null]}),(0,T.jsxs)(`div`,{className:`lcm-drawer-foot`,children:[(0,T.jsx)(`span`,{className:`lcm-mono`,style:{fontWeight:600},children:a.length>0?`Fees ${ve(S)}`:`No fees accrued`}),c?(0,T.jsx)(y,{label:`Reopen draft`,variant:`secondary`,size:`sm`,onClick:v}):(0,T.jsx)(y,{label:`Send to counsel`,variant:`primary`,size:`sm`,isDisabled:a.length===0,icon:(0,T.jsx)(x,{icon:f,size:`sm`}),onClick:g})]})]})}function Ne(){return(0,T.jsxs)(`div`,{className:`lcm-legend`,"aria-label":`Dial encoding legend`,children:[(0,T.jsxs)(`span`,{className:`lcm-legend-key`,children:[(0,T.jsx)(`span`,{"aria-hidden":!0,style:{width:12,height:2,backgroundColor:`var(--color-text-primary)`}}),(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Actual (Q2-26)`})]}),(0,T.jsxs)(`span`,{className:`lcm-legend-key`,children:[(0,T.jsx)(`span`,{"aria-hidden":!0,style:{width:9,height:9,borderRadius:999,border:`2.5px solid ${E}`,backgroundColor:`var(--color-background)`}}),(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Forecast`})]}),(0,T.jsxs)(`span`,{className:`lcm-legend-key`,children:[(0,T.jsx)(`span`,{"aria-hidden":!0,style:{width:2,height:12,backgroundColor:A}}),(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Covenant limit`})]}),(0,T.jsxs)(`span`,{className:`lcm-legend-key`,children:[(0,T.jsx)(`span`,{"aria-hidden":!0,style:{width:8,height:12,borderRadius:2,backgroundColor:A}}),(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Breached quarter (waived)`})]}),(0,T.jsxs)(`span`,{className:`lcm-legend-key`,children:[(0,T.jsx)(`span`,{"aria-hidden":!0,style:{width:12,height:2,backgroundColor:`var(--color-text-secondary)`}}),(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Per-quarter limit notch`})]})]})}function Pe(e){return e instanceof HTMLElement&&(e.tagName===`INPUT`||e.tagName===`TEXTAREA`||e.isContentEditable)}function Fe(){let e=(0,w.useRef)(null),t=be(e),n=ee(`(max-width: 1279px)`),r=ee(`(max-width: 1023px)`),i=t>0?t<1180:n,a=t>0?t<980:r,o=a?320:i?300:340,[l,u]=(0,w.useState)(0),[f,p]=(0,w.useState)(0),[y,b]=(0,w.useState)([]),[x,S]=(0,w.useState)(!1),[C,E]=(0,w.useState)(()=>new Set),[D,O]=(0,w.useState)(!1),[te,k]=(0,w.useState)(``),M=(0,w.useRef)(null),N=l!==0||f!==0,P=(0,w.useMemo)(()=>ce(L,l,f),[l,f]),F=(0,w.useMemo)(()=>ye(l,f),[l,f]),I=(0,w.useMemo)(()=>[...F].sort((e,t)=>e.forecastHeadroom-t.forecastHeadroom),[F]),R=F.filter(e=>(N?e.forecastStatus:e.actualStatus)===`breach`),z=R.length,B=(0,w.useRef)(0);(0,w.useEffect)(()=>{z!==B.current&&(k(z===0?`Forecast: no covenants projected in breach.`:`Forecast: ${z} covenant${z===1?``:`s`} projected in breach — ${R.map(e=>e.covenant.shortName).join(`, `)}.`),B.current=z)},[z,R]);let V=(0,w.useCallback)(e=>{b(t=>t.includes(e)?t:[...t,e])},[]),le=(0,w.useCallback)(e=>{b(t=>t.filter(t=>t!==e))},[]),ue=(0,w.useCallback)(e=>{E(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},[]),de=(0,w.useCallback)(()=>{u(0),p(0)},[]),H=(0,w.useCallback)(()=>{S(!0),k(`Waiver package sent to counsel and locked.`)},[]),U=(0,w.useCallback)(()=>{S(!1),k(`Waiver package reopened for editing.`)},[]),W=(0,w.useCallback)(()=>{O(!1),M.current?.focus()},[]),G=e=>{e.key!==`Escape`||Pe(e.target)||(a&&D?W():C.size>0&&E(new Set))},fe=!a||D;return(0,T.jsxs)(`div`,{className:`tpl-loan-covenant-monitor`,onKeyDown:G,children:[(0,T.jsx)(`style`,{children:ne}),(0,T.jsx)(`span`,{"aria-live":`polite`,role:`status`,className:`lcm-vh`,children:te}),(0,T.jsx)(m,{height:`fill`,header:(0,T.jsx)(g,{padding:0,hasDivider:!0,children:(0,T.jsxs)(`div`,{className:`lcm-header-bar`,children:[(0,T.jsx)(xe,{}),(0,T.jsx)(_,{type:`label`,size:`sm`,children:`Covena`}),(0,T.jsx)(`h1`,{className:`lcm-vh`,children:`Covena loan covenant monitor — ${re}`}),(0,T.jsxs)(`div`,{className:`lcm-borrower-line`,children:[(0,T.jsx)(_,{type:`label`,size:`sm`,maxLines:1,children:re}),(0,T.jsx)(_,{type:`supporting`,size:`xsm`,color:`secondary`,maxLines:1,children:ie})]}),(0,T.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,T.jsxs)(`span`,{className:`lcm-chip`,children:[(0,T.jsx)(s,{size:12,"aria-hidden":!0}),i?`Cert due 14 Aug`:`${ae} · ${oe}`]}),(0,T.jsxs)(`span`,{className:`lcm-chip lcm-fade`,role:`status`,style:z>0?{borderColor:A,backgroundColor:j,color:A}:void 0,children:[(0,T.jsx)(c,{size:12,"aria-hidden":!0}),(0,T.jsx)(`span`,{className:`lcm-mono`,style:{color:`inherit`},children:z}),N?`projected breaches`:`breaches`]}),a?(0,T.jsxs)(`button`,{type:`button`,ref:M,className:`lcm-scenario-btn lcm-fade`,"aria-expanded":D,onClick:()=>O(e=>!e),children:[(0,T.jsx)(d,{size:13,"aria-hidden":!0}),`Waiver desk · ${y.length}`]}):null,(0,T.jsx)(v,{name:se.name,size:`md`})]})}),content:(0,T.jsx)(h,{padding:0,children:(0,T.jsxs)(`div`,{ref:e,className:`lcm-view-root`,children:[(0,T.jsxs)(`div`,{className:`lcm-main-col`,children:[(0,T.jsx)(je,{ebitdaPct:l,debtDelta:f,benchActive:N,adjusted:P,onEbitdaPct:u,onDebtDelta:p,onReset:de}),(0,T.jsx)(`div`,{className:`lcm-wall-scroll`,children:(0,T.jsx)(`div`,{className:`lcm-wall`,children:F.map(e=>(0,T.jsx)(Ae,{derived:e,benchActive:N,inPackage:y.includes(e.covenant.id),packageLocked:x,defOpen:C.has(e.covenant.id),onToggleDef:()=>ue(e.covenant.id),onAddToPackage:()=>V(e.covenant.id)},e.covenant.id))})}),(0,T.jsx)(Ne,{})]}),fe?(0,T.jsx)(Me,{width:o,isOverlay:a,derivedList:I,benchActive:N,packageIds:y,packageSent:x,debtDelta:f,onClose:W,onAdd:V,onRemove:le,onSend:H,onReopen:U}):null]})})})]})}export{Fe as default};