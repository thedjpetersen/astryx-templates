import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./arrow-down-to-line-5iVzucjq.js";import{t as i}from"./banknote-CQ0psO-U.js";import{_ as a,i as o,w as s,x as c}from"./index-tgJwRZU6.js";import{t as l}from"./circle-alert-oSGvCEC9.js";import{t as u}from"./lock-CM4JEm6r.js";import{t as d}from"./locate-CG6MZ5b8.js";import{t as f}from"./zap-GPCxN0Ek.js";import{n as p,t as m}from"./LayoutContent-4DYfvdxZ.js";import{t as ee}from"./LayoutHeader-DS6zIQuH.js";import{t as h}from"./Text-Dke3CygZ.js";import{t as te}from"./Avatar-EAHSL5SL.js";import{t as g}from"./Button-Dr23zJeb.js";import{t as _}from"./CheckboxInput-DVE4IRhb.js";import{t as v}from"./Icon-_cNeXi8j.js";import{t as ne}from"./Token-BysfYbn5.js";import{t as y}from"./useMediaQuery-C7ESoUVk.js";var b=e(t(),1),x=n(),S=`light-dark(#1D4ED8, #60A5FA)`,C=`light-dark(rgba(29, 78, 216, 0.08), rgba(96, 165, 250, 0.14))`,w=`var(--color-data-categorical-green, light-dark(#0B991F, #34C759))`,T=`light-dark(rgba(11, 153, 31, 0.10), rgba(52, 199, 89, 0.16))`,E=`var(--color-data-categorical-orange, light-dark(#B45309, #FBBF24))`,D=`light-dark(rgba(180, 83, 9, 0.10), rgba(251, 191, 36, 0.16))`,O=`light-dark(#DC2626, #F87171)`,k=`light-dark(rgba(220, 38, 38, 0.09), rgba(248, 113, 113, 0.15))`,A=`light-dark(rgba(60, 60, 67, 0.14), rgba(235, 235, 245, 0.16))`,j=12,M=`var(--font-family-code, ui-monospace, monospace)`,re=`
.tpl-treasury-cash-position {
  height: 100dvh;
  width: 100%;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
}
.tpl-treasury-cash-position .tcp-header-bar {
  display: flex;
  align-items: center;
  gap: ${j}px;
  height: 48px;
  padding: 0 ${j}px;
  min-width: 0;
}
.tpl-treasury-cash-position .tcp-group-line {
  display: flex;
  align-items: baseline;
  gap: ${j/2}px;
  min-width: 0;
  overflow: hidden;
}
.tpl-treasury-cash-position .tcp-mono {
  font-family: ${M};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tpl-treasury-cash-position .tcp-section-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.tpl-treasury-cash-position .tcp-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  font-size: 12px;
  white-space: nowrap;
  color: var(--color-text-secondary);
  background: transparent;
}
.tpl-treasury-cash-position .tcp-view-root {
  display: flex;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  position: relative;
}
.tpl-treasury-cash-position .tcp-main-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
/* Stat band — 64px, four derived tiles. */
.tpl-treasury-cash-position .tcp-stat-band {
  display: flex;
  align-items: stretch;
  gap: ${j}px;
  height: 64px;
  padding: ${j/2}px ${j}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  overflow: hidden;
}
.tpl-treasury-cash-position .tcp-stat {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1px;
  min-width: 0;
}
.tpl-treasury-cash-position .tcp-stat-value {
  font-family: ${M};
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* Matrix scrollport — the fade hint lives on this NON-scrolling wrapper. */
.tpl-treasury-cash-position .tcp-matrix-viewport {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.tpl-treasury-cash-position .tcp-scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
}
.tpl-treasury-cash-position .tcp-scroll-hint {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 44px;
  z-index: 5;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 3px;
  background: linear-gradient(to right, transparent, var(--color-background) 72%);
}
.tpl-treasury-cash-position .tcp-grid {
  position: relative;
  width: max-content;
  min-width: 100%;
}
.tpl-treasury-cash-position .tcp-grid-row {
  display: flex;
  align-items: stretch;
}
.tpl-treasury-cash-position .tcp-rail-cell {
  position: sticky;
  left: 0;
  z-index: 3;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 ${j}px;
  background: var(--color-background);
  border-right: var(--border-width) solid var(--color-border);
  border-bottom: var(--border-width) solid var(--color-border);
  min-width: 0;
}
.tpl-treasury-cash-position .tcp-head-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 1px;
  height: 40px;
  padding: 0 ${j}px;
  flex-shrink: 0;
  border-bottom: var(--border-width) solid var(--color-border);
  background: var(--color-background);
}
.tpl-treasury-cash-position .tcp-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 0;
  height: 44px;
  padding: 0 ${j}px;
  flex-shrink: 0;
  border-bottom: var(--border-width) solid var(--color-border);
  font-family: ${M};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.tpl-treasury-cash-position button.tcp-cell {
  appearance: none;
  border-left: none;
  border-top: none;
  border-right: none;
  background: transparent;
  cursor: pointer;
  color: inherit;
}
.tpl-treasury-cash-position .tcp-cell-restricted {
  background-image: repeating-linear-gradient(
    45deg, ${A} 0px, ${A} 2px, transparent 2px, transparent 8px);
}
.tpl-treasury-cash-position .tcp-total-cell {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 36px;
  padding: 0 ${j}px;
  flex-shrink: 0;
  border-top: var(--border-width) solid var(--color-border);
  font-family: ${M};
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: var(--color-background);
}
/* Settlement strip — 6 lanes x 18px + 18px axis. */
.tpl-treasury-cash-position .tcp-settle {
  flex-shrink: 0;
  border-top: var(--border-width) solid var(--color-border);
  padding: ${j/2}px ${j}px;
}
.tpl-treasury-cash-position .tcp-lane {
  display: flex;
  align-items: center;
  gap: ${j/2}px;
  height: 18px;
}
.tpl-treasury-cash-position .tcp-lane-label {
  width: 108px;
  flex-shrink: 0;
  font-family: ${M};
  font-size: 10px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tpl-treasury-cash-position .tcp-lane-track {
  position: relative;
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: var(--color-background-muted);
  overflow: visible;
}
.tpl-treasury-cash-position .tcp-lane-status {
  width: 148px;
  flex-shrink: 0;
  font-family: ${M};
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: right;
}
/* Sweep queue rail. */
.tpl-treasury-cash-position .tcp-rail {
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: var(--border-width) solid var(--color-border);
  background: var(--color-background);
}
.tpl-treasury-cash-position .tcp-rail-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  box-shadow: var(--shadow-overlay, 0 8px 24px rgba(0, 0, 0, 0.18));
}
.tpl-treasury-cash-position .tcp-rail-head {
  display: flex;
  align-items: center;
  gap: ${j/2}px;
  height: 40px;
  padding: 0 ${j}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
}
.tpl-treasury-cash-position .tcp-rail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${j}px;
}
.tpl-treasury-cash-position .tcp-sweep-card {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container);
  padding: ${j/2}px ${j}px ${j}px;
  margin-bottom: ${j}px;
  display: flex;
  flex-direction: column;
  gap: ${j/2}px;
  min-height: 96px;
  cursor: pointer;
}
.tpl-treasury-cash-position .tcp-sweep-card[data-selected='true'] {
  border-color: ${S};
  background: ${C};
}
.tpl-treasury-cash-position .tcp-sweep-head {
  display: flex;
  align-items: center;
  gap: ${j/2}px;
  min-width: 0;
}
.tpl-treasury-cash-position .tcp-window-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tpl-treasury-cash-position .tcp-log-row {
  display: flex;
  align-items: baseline;
  gap: ${j/2}px;
  min-height: 28px;
  padding: 3px 0;
  border-bottom: var(--border-width) solid var(--color-border);
}
/* Legend strip — bottom-left corner owner, 32px. */
.tpl-treasury-cash-position .tcp-legend {
  display: flex;
  align-items: center;
  gap: ${j}px;
  height: 32px;
  padding: 0 ${j}px;
  border-top: var(--border-width) solid var(--color-border);
  overflow: hidden;
  flex-shrink: 0;
}
.tpl-treasury-cash-position .tcp-legend-key {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
/* Shared interactive plumbing. */
.tpl-treasury-cash-position button:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
.tpl-treasury-cash-position .tcp-fade {
  transition: color 160ms ease, background-color 160ms ease,
    border-color 160ms ease, opacity 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .tpl-treasury-cash-position .tcp-fade {
    transition: none;
  }
}
.tpl-treasury-cash-position .tcp-vh {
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
/* 390px embed / full-screen phone. */
@media (max-width: 640px) {
  .tpl-treasury-cash-position .tcp-group-line {
    display: none;
  }
  .tpl-treasury-cash-position .tcp-stat-band {
    height: auto;
    flex-wrap: wrap;
  }
  .tpl-treasury-cash-position .tcp-stat {
    flex: 1 1 40%;
  }
  .tpl-treasury-cash-position .tcp-lane-status {
    width: 84px;
  }
  .tpl-treasury-cash-position .tcp-lane-label {
    width: 64px;
  }
}
`,N=[`USD`,`EUR`,`GBP`,`JPY`,`BRL`,`CNY`],P={USD:1,EUR:1.1,GBP:1.3,JPY:.007,BRL:.2,CNY:.14},F=`E-NYC`,I=`E-FRA`,L=`E-AMS`,R=`E-LON`,z=`E-TYO`,B=`E-SAO`,V=`E-SHA`,H=[{id:F,name:`Northwind Treasury Center LLC (NY IHB)`,shortName:`NY IHB`,city:`New York`},{id:I,name:`Northwind Manufacturing GmbH`,shortName:`Frankfurt`,city:`Frankfurt`},{id:L,name:`Northwind Advanced Materials Coöperatief U.A.`,shortName:`Amsterdam`,city:`Amsterdam`},{id:R,name:`Northwind UK Ltd`,shortName:`London`,city:`London`},{id:z,name:`Northwind Japan KK`,shortName:`Tokyo`,city:`Tokyo`},{id:B,name:`Northwind do Brasil Ltda`,shortName:`São Paulo`,city:`São Paulo`,restricted:`BCB registration required`},{id:V,name:`Northwind (Shanghai) Trading Co., Ltd`,shortName:`Shanghai`,city:`Shanghai`,restricted:`SAFE quota applies`}],U=new Map(H.map((e,t)=>[e.id,t])),W=new Map(H.map(e=>[e.id,e])),ie={[F]:{USD:42.6},[I]:{USD:1.2,EUR:9.4},[L]:{EUR:5.8},[R]:{USD:.8,GBP:6.7},[z]:{USD:.4,JPY:980},[B]:{USD:.6,BRL:31.5},[V]:{CNY:45}},ae={[I]:{EUR:3.4},[L]:{EUR:3.3},[R]:{GBP:3.2},[z]:{JPY:580,USD:1},[B]:{BRL:13.5}},G=`11:20 ET`,oe=.4444,K=[{ccy:`USD`,system:`Fedwire`,state:`open`,openFrac:.25,cutoffFrac:1,statusLine:`cutoff 18:00 · 6h40m left`,shortStatus:`open 6h40m`},{ccy:`EUR`,system:`TARGET2`,state:`closing`,openFrac:0,cutoffFrac:.5,statusLine:`cutoff 12:00 · 0h40m left`,shortStatus:`closes 0h40m`},{ccy:`GBP`,system:`CHAPS`,state:`open`,openFrac:0,cutoffFrac:.6111,statusLine:`cutoff 13:20 · 2h00m left`,shortStatus:`open 2h00m`},{ccy:`JPY`,system:`BOJ-NET`,state:`closed`,openFrac:0,cutoffFrac:0,statusLine:`closed 03:00 · reopens 19:30`,shortStatus:`cutoff passed`},{ccy:`BRL`,system:`SPB`,state:`open`,openFrac:.1667,cutoffFrac:.9167,statusLine:`cutoff 17:00 · 5h40m left`,shortStatus:`open 5h40m`},{ccy:`CNY`,system:`CNAPS`,state:`closed`,openFrac:0,cutoffFrac:0,statusLine:`closed 04:30 · reopens 20:30`,shortStatus:`cutoff passed`}],q=new Map(K.map(e=>[e.ccy,e])),se=[{id:`SWP-2201`,srcEntityId:I,ccy:`EUR`,amount:6,usdAmount:6.6,note:`ZBA sweep to concentration target · leaves €3.40M operating floor`,status:`proposed`},{id:`SWP-2202`,srcEntityId:L,ccy:`EUR`,amount:2.5,usdAmount:2.75,note:`Weekly pool sweep · leaves €3.30M operating floor`,status:`proposed`},{id:`SWP-2203`,srcEntityId:R,ccy:`GBP`,amount:3.5,usdAmount:4.55,note:`ZBA sweep · leaves £3.20M operating floor`,status:`proposed`},{id:`SWP-2204`,srcEntityId:z,ccy:`JPY`,amount:400,usdAmount:2.8,note:`Quarterly repatriation · leaves ¥580M operating floor`,status:`proposed`},{id:`SWP-2205`,srcEntityId:B,ccy:`BRL`,amount:18,usdAmount:3.6,note:`Intercompany dividend · CADOC registration BR-2214-C`,gate:`cadoc`,status:`proposed`}],ce=[`11:21 ET`,`11:22 ET`,`11:24 ET`,`11:26 ET`,`11:29 ET`],le=[{time:`09:02 ET`,text:`SWP-2198 executed · GBP 2.20M @ 1.3000 -> $2.86M · London -> NY IHB`},{time:`07:31 ET`,text:`Rate card refreshed (5 pairs) · desk operator O. Calloway`},{time:`06:45 ET`,text:`Prior-day reconciliation complete · 0 breaks`}],ue={name:`Owen Calloway`,initials:`OC`},de=`Northwind Industrial Group · value date Wed 8 Jul 2026`;function J(e,t){return e===`JPY`?t.toFixed(0):t.toFixed(2)}function Y(e){return`$${e.toFixed(2)}M`}function X(e){return`${(e*100).toFixed(1)}%`}function Z(e,t){let n=e[t]??{};return N.reduce((e,t)=>e+(n[t]??0)*P[t],0)}function fe(e){return H.reduce((t,n)=>t+Z(e,n.id),0)}function pe(e,t){return H.reduce((n,r)=>n+(e[r.id]?.[t]??0),0)}function me(e){return H.filter(e=>e.restricted!=null).reduce((t,n)=>t+Z(e,n.id),0)}function he(e,t,n,r){let i=ae[e.id]?.[t];return i!=null&&n<i-.005?`deficit`:r?`sweep-source`:i!=null&&Math.abs(n-i)<=.005?`at-floor`:e.restricted==null?`plain`:`restricted`}function ge(e){let[t,n]=(0,b.useState)(0);return(0,b.useEffect)(()=>{let t=e.current;if(t==null)return;let r=new ResizeObserver(e=>{let t=e[0]?.contentRect;t!=null&&n(t.width)});return r.observe(t),()=>r.disconnect()},[e]),t}function _e(){return(0,x.jsxs)(`svg`,{width:24,height:24,viewBox:`0 0 24 24`,"aria-hidden":!0,style:{flexShrink:0},children:[(0,x.jsx)(`line`,{x1:4,y1:7,x2:20,y2:7,stroke:S,strokeWidth:2.2,strokeLinecap:`round`}),(0,x.jsx)(`line`,{x1:4,y1:12,x2:16,y2:12,stroke:S,strokeWidth:2.2,strokeLinecap:`round`,opacity:.65}),(0,x.jsx)(`line`,{x1:4,y1:17,x2:12,y2:17,stroke:S,strokeWidth:2.2,strokeLinecap:`round`,opacity:.4}),(0,x.jsx)(`circle`,{cx:18.5,cy:16,r:3.2,fill:`none`,stroke:S,strokeWidth:2})]})}var Q=40,$=44;function ve(e,t,n){let r=N.indexOf(n);return{x:e.entityW+r*e.ccyW+e.ccyW/2,y:Q+t*$+$/2}}function ye(e,t){let n=ve(e,U.get(t.srcEntityId)??0,t.ccy),r=ve(e,U.get(F)??0,`USD`),i=r.y+14,a=n.x,o=Math.max(n.y-70,r.y),s=r.x+40,c=i+30;return`M ${n.x} ${n.y-12} C ${a} ${o}, ${s} ${c}, ${r.x+8} ${i}`}function be({sweeps:e,geometry:t,selectedId:n,gridHeight:r,gridWidth:i}){return(0,x.jsxs)(`svg`,{"aria-hidden":!0,width:i,height:r,viewBox:`0 0 ${i} ${r}`,style:{position:`absolute`,top:0,left:0,zIndex:2,pointerEvents:`none`},children:[(0,x.jsxs)(`defs`,{children:[(0,x.jsx)(`marker`,{id:`tcp-arrowhead-brand`,viewBox:`0 0 8 8`,refX:7,refY:4,markerWidth:7,markerHeight:7,orient:`auto-start-reverse`,children:(0,x.jsx)(`path`,{d:`M 0 0 L 8 4 L 0 8 z`,fill:S})}),(0,x.jsx)(`marker`,{id:`tcp-arrowhead-danger`,viewBox:`0 0 8 8`,refX:7,refY:4,markerWidth:7,markerHeight:7,orient:`auto-start-reverse`,children:(0,x.jsx)(`path`,{d:`M 0 0 L 8 4 L 0 8 z`,fill:O})})]}),e.map(e=>{let r=q.get(e.ccy),i=e.status===`proposed`&&r?.state===`closed`,a=n===e.id,o=e.status===`executed`?w:i?O:S;return(0,x.jsx)(`path`,{className:`tcp-fade`,d:ye(t,e),fill:`none`,stroke:o,strokeWidth:a?3:1.75,strokeDasharray:e.status===`executed`?void 0:i?`3 4`:`6 5`,opacity:e.status===`executed`?a?.8:.45:a?1:.75,markerEnd:e.status===`executed`?void 0:i?`url(#tcp-arrowhead-danger)`:`url(#tcp-arrowhead-brand)`},e.id)})]})}function xe({children:e}){let t=(0,b.useRef)(null),[n,r]=(0,b.useState)(!1),i=(0,b.useCallback)(()=>{let e=t.current;e!=null&&r(e.scrollWidth-e.clientWidth-e.scrollLeft>1)},[]);return(0,b.useEffect)(()=>{let e=t.current;if(e==null)return;i();let n=new ResizeObserver(i);return n.observe(e),()=>n.disconnect()},[i]),(0,x.jsxs)(`div`,{className:`tcp-matrix-viewport`,children:[(0,x.jsx)(`div`,{ref:t,className:`tcp-scroller`,onScroll:i,children:e}),n?(0,x.jsx)(`div`,{className:`tcp-scroll-hint`,"aria-hidden":!0,children:(0,x.jsx)(v,{icon:c,size:`xsm`,color:`secondary`})}):null]})}function Se({balances:e,sweeps:t,geometry:n,selectedId:r,onSelectSweep:i}){let{entityW:a,ccyW:o,showLegalNames:s}=n,c=a+N.length*o,l=Q+H.length*$,d=new Map;for(let e of t)e.status===`proposed`&&d.set(`${e.srcEntityId}:${e.ccy}`,e);let f=t.find(e=>e.id===r)??null;return(0,x.jsxs)(`div`,{className:`tcp-grid`,role:`table`,"aria-label":`Entity by currency cash matrix, native millions`,children:[(0,x.jsx)(be,{sweeps:t,geometry:n,selectedId:r,gridWidth:c,gridHeight:l}),(0,x.jsxs)(`div`,{className:`tcp-grid-row`,role:`row`,children:[(0,x.jsx)(`div`,{className:`tcp-rail-cell`,role:`columnheader`,style:{width:a,height:Q,zIndex:4},children:(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Entity`})}),N.map(e=>{let t=q.get(e);return(0,x.jsxs)(`div`,{className:`tcp-head-cell`,role:`columnheader`,style:{width:o},children:[(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontWeight:600},children:e}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:9,color:t?.state===`closed`?O:t?.state===`closing`?E:`var(--color-text-secondary)`},children:t?.state===`closed`?`closed`:t?.shortStatus})]},e)})]}),H.map(t=>{let n=e[t.id]??{},c=f!=null&&(f.srcEntityId===t.id||t.id===F);return(0,x.jsxs)(`div`,{className:`tcp-grid-row`,role:`row`,children:[(0,x.jsxs)(`div`,{className:`tcp-rail-cell`,role:`rowheader`,style:{width:a,height:$,backgroundColor:c?`var(--color-background-muted)`:void 0},children:[t.restricted==null?null:(0,x.jsx)(`span`,{title:t.restricted,style:{display:`inline-flex`,flexShrink:0,color:`var(--color-text-secondary)`},children:(0,x.jsx)(u,{size:11,strokeWidth:2.5,"aria-label":`Restricted — ${t.restricted}`})}),(0,x.jsx)(`span`,{style:{fontSize:12,fontWeight:t.id===F?600:400,minWidth:0,overflow:`hidden`,textOverflow:`ellipsis`,whiteSpace:`nowrap`},title:t.name,children:s?t.name:t.shortName}),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:10,color:`var(--color-text-secondary)`},children:Y(Z(e,t.id))})]}),N.map(e=>{let a=n[e],s=a==null?void 0:d.get(`${t.id}:${e}`),c=a==null?`plain`:he(t,e,a,s!=null),l=f!=null&&(f.srcEntityId===t.id&&f.ccy===e||t.id===F&&e===`USD`),u=ae[t.id]?.[e],p={width:o,boxShadow:l?`inset 0 0 0 2px ${S}`:c===`deficit`?`inset 0 0 0 1px ${O}`:c===`at-floor`?`inset 0 0 0 1px ${w}`:void 0},m=a==null?(0,x.jsx)(`span`,{"aria-hidden":!0,style:{color:`var(--color-text-secondary)`,opacity:.5},children:`—`}):(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`span`,{style:{color:c===`deficit`?O:void 0},children:J(e,a)}),c===`deficit`&&u!=null?(0,x.jsx)(`span`,{style:{fontSize:9,color:O},children:`floor ${J(e,u)}`}):c===`at-floor`?(0,x.jsx)(`span`,{style:{fontSize:9,color:w},children:`at floor`}):null]});return s!=null&&a!=null?(0,x.jsxs)(`button`,{type:`button`,role:`cell`,className:`tcp-cell tcp-fade${t.restricted==null?``:` tcp-cell-restricted`}`,style:p,"aria-label":`${t.shortName} ${e} ${J(e,a)} million — proposed sweep ${s.id}, select`,"aria-pressed":r===s.id,onClick:()=>i(s.id),children:[m,(0,x.jsx)(`span`,{"aria-hidden":!0,style:{position:`absolute`,top:5,right:5,width:6,height:6,borderRadius:999,backgroundColor:S}})]},e):(0,x.jsx)(`div`,{role:`cell`,className:`tcp-cell${t.restricted==null?``:` tcp-cell-restricted`}`,style:p,"aria-label":a==null?`${t.shortName} holds no ${e}`:`${t.shortName} ${e} ${J(e,a)} million${c===`deficit`?`, below operating floor`:c===`at-floor`?`, at operating floor`:``}`,children:m},e)})]},t.id)}),(0,x.jsxs)(`div`,{className:`tcp-grid-row`,role:`row`,children:[(0,x.jsxs)(`div`,{className:`tcp-rail-cell`,role:`rowheader`,style:{width:a,height:36,borderTop:`var(--border-width) solid var(--color-border)`},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Group total`}),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontWeight:600},children:Y(fe(e))})]}),N.map(t=>(0,x.jsx)(`div`,{className:`tcp-total-cell`,role:`cell`,style:{width:o},children:J(t,pe(e,t))},t))]})]})}function Ce(){let e=K.map(e=>`${e.ccy} ${e.system} ${e.statusLine}`).join(`; `);return(0,x.jsxs)(`div`,{className:`tcp-settle`,"aria-label":`Settlement windows`,children:[(0,x.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:j/2,height:18},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Settlement windows · 06:00–18:00 ET`}),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:10,color:`var(--color-text-secondary)`},children:`now ${G}`})]}),(0,x.jsxs)(`div`,{style:{position:`relative`},"aria-hidden":!0,children:[K.map(e=>(0,x.jsxs)(`div`,{className:`tcp-lane`,children:[(0,x.jsx)(`span`,{className:`tcp-lane-label`,children:`${e.ccy} · ${e.system}`}),(0,x.jsx)(`span`,{className:`tcp-lane-track`,children:e.state===`closed`?null:(0,x.jsx)(`span`,{style:{position:`absolute`,top:0,bottom:0,left:`${e.openFrac*100}%`,width:`${(e.cutoffFrac-e.openFrac)*100}%`,borderRadius:999,backgroundColor:e.state===`closing`?E:w,opacity:.55}})}),(0,x.jsx)(`span`,{className:`tcp-lane-status`,style:e.state===`closed`?{color:O}:e.state===`closing`?{color:E}:void 0,children:e.statusLine})]},e.ccy)),(0,x.jsx)(`span`,{style:{position:`absolute`,top:0,bottom:0,left:`calc(114px + (100% - 114px - 154px) * ${oe})`,width:2,backgroundColor:`var(--color-text-primary)`,opacity:.55}})]}),(0,x.jsx)(`span`,{className:`tcp-vh`,children:`Settlement windows as of ${G}: ${e}.`})]})}function we(e){if(e==null)return null;let t=e.state===`closed`?{backgroundColor:k,color:O}:e.state===`closing`?{backgroundColor:D,color:E}:{backgroundColor:T,color:w};return(0,x.jsxs)(`span`,{className:`tcp-window-chip`,style:t,children:[(0,x.jsx)(a,{size:10,strokeWidth:2.5,"aria-hidden":!0}),e.shortStatus]})}function Te({width:e,isOverlay:t,sweeps:n,log:i,selectedId:a,cadocConfirmed:c,executableCount:u,onSelect:p,onExecute:m,onExecuteAll:ee,onCadocChange:te,onClose:y}){let b=n.filter(e=>e.status===`proposed`),S=n.filter(e=>e.status===`executed`);return(0,x.jsxs)(`aside`,{className:`tcp-rail${t?` tcp-rail-overlay`:``}`,style:{width:e},"aria-label":`Sweep queue and action log`,children:[(0,x.jsxs)(`div`,{className:`tcp-rail-head`,children:[(0,x.jsx)(v,{icon:r,size:`sm`,color:`secondary`}),(0,x.jsx)(`h2`,{className:`tcp-vh`,children:`Sweep queue`}),(0,x.jsx)(h,{type:`label`,size:`sm`,children:`Sweep queue`}),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,x.jsx)(g,{label:`Execute all (${u})`,variant:`secondary`,size:`sm`,isDisabled:u===0,icon:(0,x.jsx)(v,{icon:f,size:`sm`}),onClick:ee}),t?(0,x.jsx)(g,{label:`Close sweep queue`,isIconOnly:!0,variant:`ghost`,size:`sm`,icon:(0,x.jsx)(v,{icon:o,size:`sm`}),onClick:y}):null]}),(0,x.jsxs)(`div`,{className:`tcp-rail-scroll`,children:[b.length===0?(0,x.jsx)(`div`,{style:{padding:`${j}px 0`},children:(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Queue clear — every window-eligible sweep has settled. The JPY repatriation re-queues when BOJ-NET reopens at 19:30 ET.`})}):null,b.map(e=>{let t=W.get(e.srcEntityId),n=q.get(e.ccy),r=n?.state===`closed`,i=e.gate===`cadoc`&&!c,o=a===e.id;return(0,x.jsxs)(`div`,{className:`tcp-sweep-card tcp-fade`,"data-selected":o,onClick:()=>p(e.id),children:[(0,x.jsxs)(`div`,{className:`tcp-sweep-head`,children:[(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontWeight:600},children:e.id}),we(n),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),e.gate===`cadoc`?(0,x.jsx)(ne,{size:`sm`,color:c?`green`:`gray`,label:`CADOC`}):null,(0,x.jsx)(`span`,{onClick:e=>e.stopPropagation(),children:(0,x.jsx)(g,{label:`${o?`Deselect`:`Locate`} ${e.id} in the matrix`,isIconOnly:!0,variant:`ghost`,size:`sm`,icon:(0,x.jsx)(v,{icon:d,size:`sm`}),onClick:()=>p(e.id)})})]}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:12},children:`${t?.shortName} -> NY IHB · ${e.ccy} ${J(e.ccy,e.amount)}M @ ${P[e.ccy].toFixed(4)} -> ${Y(e.usdAmount)}`}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,maxLines:2,children:e.note}),e.gate===`cadoc`?(0,x.jsx)(`div`,{onClick:e=>e.stopPropagation(),children:(0,x.jsx)(_,{label:`CADOC BR-2214-C confirmed on file`,value:c,onChange:te})}):null,r?(0,x.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:6,color:O},children:[(0,x.jsx)(l,{size:12,strokeWidth:2.5,"aria-hidden":!0}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`inherit`,maxLines:2,children:`BOJ-NET cutoff passed 03:00 ET — resubmit after the 19:30 ET reopen.`})]}):(0,x.jsx)(`div`,{onClick:e=>e.stopPropagation(),children:(0,x.jsx)(g,{label:i?`Confirm CADOC to execute`:`Execute ${e.id}`,variant:`primary`,size:`sm`,isDisabled:i,onClick:()=>m(e.id)})})]},e.id)}),S.length>0?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Settled this session`}),S.map(e=>{let t=W.get(e.srcEntityId);return(0,x.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:6,minHeight:32},children:[(0,x.jsx)(s,{size:13,strokeWidth:3,color:w,"aria-hidden":!0}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:11,color:`var(--color-text-secondary)`},children:`${e.id} · ${t?.shortName} · ${Y(e.usdAmount)} · ${e.executedAt??``}`})]},e.id)}),(0,x.jsx)(`div`,{style:{height:j/2},"aria-hidden":!0})]}):null,(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Action log`}),(0,x.jsx)(`div`,{role:`log`,"aria-label":`Treasury action log`,children:i.map((e,t)=>(0,x.jsxs)(`div`,{className:`tcp-log-row`,children:[(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:10,color:`var(--color-text-secondary)`,flexShrink:0},children:e.time}),(0,x.jsx)(`span`,{style:{fontSize:11,minWidth:0},children:e.text})]},`${e.time}-${t}`))})]})]})}function Ee(){return(0,x.jsxs)(`div`,{className:`tcp-legend`,"aria-label":`Matrix encoding legend`,children:[(0,x.jsxs)(`span`,{className:`tcp-legend-key`,children:[(0,x.jsx)(`span`,{"aria-hidden":!0,style:{width:6,height:6,borderRadius:999,backgroundColor:S}}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Proposed sweep source`})]}),(0,x.jsxs)(`span`,{className:`tcp-legend-key`,children:[(0,x.jsx)(`svg`,{width:20,height:8,"aria-hidden":!0,children:(0,x.jsx)(`line`,{x1:0,y1:4,x2:20,y2:4,stroke:S,strokeWidth:1.75,strokeDasharray:`6 5`})}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Pending`})]}),(0,x.jsxs)(`span`,{className:`tcp-legend-key`,children:[(0,x.jsx)(`svg`,{width:20,height:8,"aria-hidden":!0,children:(0,x.jsx)(`line`,{x1:0,y1:4,x2:20,y2:4,stroke:w,strokeWidth:1.75,opacity:.6})}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Settled`})]}),(0,x.jsxs)(`span`,{className:`tcp-legend-key`,children:[(0,x.jsx)(`span`,{"aria-hidden":!0,style:{width:10,height:10,boxShadow:`inset 0 0 0 1px ${O}`}}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Below floor`})]}),(0,x.jsxs)(`span`,{className:`tcp-legend-key`,children:[(0,x.jsx)(`span`,{"aria-hidden":!0,style:{width:10,height:10,boxShadow:`inset 0 0 0 1px ${w}`}}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`At floor`})]}),(0,x.jsxs)(`span`,{className:`tcp-legend-key`,children:[(0,x.jsx)(`span`,{"aria-hidden":!0,style:{width:14,height:10,border:`var(--border-width) solid var(--color-border)`,backgroundImage:`repeating-linear-gradient(45deg, ${A} 0px, ${A} 2px, transparent 2px, transparent 5px)`}}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Restricted jurisdiction`})]})]})}var De={balances:ie,sweeps:se,log:le,execCount:0};function Oe(e,t){let n=e.sweeps.find(e=>e.id===t);if(n==null||n.status!==`proposed`)return e;let r=W.get(n.srcEntityId),i=ce[Math.min(e.execCount,ce.length-1)],a={...e.balances[n.srcEntityId]??{}},o={...e.balances[F]??{}};return a[n.ccy]=Math.round(((a[n.ccy]??0)-n.amount)*100)/100,o.USD=Math.round(((o.USD??0)+n.usdAmount)*100)/100,{balances:{...e.balances,[n.srcEntityId]:a,[F]:o},sweeps:e.sweeps.map(e=>e.id===t?{...e,status:`executed`,executedAt:i}:e),log:[{time:i,text:`${n.id} executed · ${n.ccy} ${J(n.ccy,n.amount)}M @ ${P[n.ccy].toFixed(4)} -> ${Y(n.usdAmount)} · ${r?.shortName??n.srcEntityId} -> NY IHB`},...e.log],execCount:e.execCount+1}}function ke(e){return e instanceof HTMLElement&&(e.tagName===`INPUT`||e.tagName===`TEXTAREA`||e.isContentEditable)}function Ae(){let e=(0,b.useRef)(null),t=ge(e),n=y(`(max-width: 1279px)`),o=y(`(max-width: 1023px)`),s=t>0?t<1180:n,c=t>0?t<960:o,l=s?{entityW:190,ccyW:104,showLegalNames:!1}:{entityW:210,ccyW:112,showLegalNames:!0},u=c?320:s?300:340,[d,f]=(0,b.useState)(De),[g,_]=(0,b.useState)(null),[v,ne]=(0,b.useState)(!1),[S,C]=(0,b.useState)(!1),[w,T]=(0,b.useState)(``),D=(0,b.useRef)(null),O=fe(d.balances),k=d.balances[F]?.USD??0,A=O>0?k/O:0,j=me(d.balances),M=d.sweeps.filter(e=>e.status===`proposed`),N=(0,b.useCallback)(e=>e.status===`proposed`&&q.get(e.ccy)?.state!==`closed`&&(e.gate!==`cadoc`||v),[v]),P=M.filter(N).length,I=M.filter(e=>q.get(e.ccy)?.state===`closed`).length,L=M.filter(e=>e.gate===`cadoc`&&!v&&q.get(e.ccy)?.state!==`closed`).length,R=(0,b.useCallback)(e=>{let t=d.sweeps.find(t=>t.id===e);if(t==null||!N(t))return;let n=W.get(t.srcEntityId);f(t=>Oe(t,e));let r=O>0?(k+t.usdAmount)/O:0;T(`${t.id} executed: ${t.ccy} ${J(t.ccy,t.amount)} million swept from ${n?.shortName??`source`} to the in-house bank. Concentration now ${X(r)}.`)},[d.sweeps,N,O,k]),z=(0,b.useCallback)(()=>{let e=d.sweeps.filter(N);if(e.length===0)return;f(t=>e.reduce((e,t)=>Oe(e,t.id),t));let t=e.reduce((e,t)=>e+t.usdAmount,0),n=O>0?(k+t)/O:0;T(`${e.length} sweeps executed, ${Y(t)} concentrated to the in-house bank. Concentration now ${X(n)}.`)},[d.sweeps,N,O,k]),B=(0,b.useCallback)(e=>{_(t=>t===e?null:e)},[]),V=(0,b.useCallback)(()=>{C(!1),D.current?.focus()},[]),H=e=>{e.key!==`Escape`||ke(e.target)||(c&&S?V():g!=null&&_(null))},U=!c||S;return(0,x.jsxs)(`div`,{className:`tpl-treasury-cash-position`,onKeyDown:H,children:[(0,x.jsx)(`style`,{children:re}),(0,x.jsx)(`span`,{"aria-live":`polite`,role:`status`,className:`tcp-vh`,children:w}),(0,x.jsx)(p,{height:`fill`,header:(0,x.jsx)(ee,{padding:0,hasDivider:!0,children:(0,x.jsxs)(`div`,{className:`tcp-header-bar`,children:[(0,x.jsx)(_e,{}),(0,x.jsx)(h,{type:`label`,size:`sm`,children:`Ledgerline`}),(0,x.jsx)(`h1`,{className:`tcp-vh`,children:`Ledgerline treasury cash position — Northwind Industrial Group`}),(0,x.jsxs)(`div`,{className:`tcp-group-line`,children:[(0,x.jsx)(h,{type:`label`,size:`sm`,maxLines:1,children:`Cash position`}),(0,x.jsx)(h,{type:`supporting`,size:`xsm`,color:`secondary`,maxLines:1,children:de})]}),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,x.jsxs)(`span`,{className:`tcp-chip`,children:[(0,x.jsx)(a,{size:12,"aria-hidden":!0}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{color:`inherit`},children:G})]}),(0,x.jsxs)(`span`,{className:`tcp-chip`,children:[(0,x.jsx)(i,{size:12,"aria-hidden":!0}),`Base USD`]}),c?(0,x.jsxs)(`button`,{type:`button`,ref:D,className:`tcp-chip tcp-fade`,style:{cursor:`pointer`,fontFamily:`inherit`},"aria-expanded":S,onClick:()=>C(e=>!e),children:[(0,x.jsx)(r,{size:12,"aria-hidden":!0}),`Sweeps · ${M.length}`]}):null,(0,x.jsx)(te,{name:ue.name,size:`md`})]})}),content:(0,x.jsx)(m,{padding:0,children:(0,x.jsxs)(`div`,{ref:e,className:`tcp-view-root`,children:[(0,x.jsxs)(`div`,{className:`tcp-main-col`,children:[(0,x.jsxs)(`div`,{className:`tcp-stat-band`,children:[(0,x.jsxs)(`div`,{className:`tcp-stat`,style:{minWidth:128},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Group position`}),(0,x.jsx)(`span`,{className:`tcp-stat-value`,children:Y(O)})]}),(0,x.jsxs)(`div`,{className:`tcp-stat`,style:{minWidth:148},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`IHB concentration`}),(0,x.jsxs)(`span`,{className:`tcp-stat-value tcp-fade`,children:[X(A),(0,x.jsx)(`span`,{style:{fontSize:11,fontWeight:400,color:`var(--color-text-secondary)`},children:` · ${Y(k)}`})]})]}),(0,x.jsxs)(`div`,{className:`tcp-stat`,style:{minWidth:128},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Trapped cash`}),(0,x.jsxs)(`span`,{className:`tcp-stat-value tcp-fade`,style:{color:j>10?E:void 0},children:[Y(j),(0,x.jsx)(`span`,{style:{fontSize:11,fontWeight:400,color:`var(--color-text-secondary)`},children:` · ${X(O>0?j/O:0)}`})]})]}),(0,x.jsxs)(`div`,{className:`tcp-stat`,style:{minWidth:148},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Sweeps pending`}),(0,x.jsxs)(`span`,{className:`tcp-stat-value`,children:[M.length,(0,x.jsx)(`span`,{style:{fontSize:11,fontWeight:400,color:`var(--color-text-secondary)`},children:` · ${P} ready · ${L} gated · ${I} blocked`})]})]}),(0,x.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,x.jsxs)(`div`,{className:`tcp-stat`,style:{alignItems:`flex-end`},children:[(0,x.jsx)(`span`,{className:`tcp-section-label`,children:`Rate card 07:30 ET`}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:10,color:`var(--color-text-secondary)`},children:`EUR 1.1000 · GBP 1.3000 · JPY 0.0070`}),(0,x.jsx)(`span`,{className:`tcp-mono`,style:{fontSize:10,color:`var(--color-text-secondary)`},children:`BRL 0.2000 · CNY 0.1400`})]})]}),(0,x.jsx)(xe,{children:(0,x.jsx)(Se,{balances:d.balances,sweeps:d.sweeps,geometry:l,selectedId:g,onSelectSweep:B})}),(0,x.jsx)(Ce,{}),(0,x.jsx)(Ee,{})]}),U?(0,x.jsx)(Te,{width:u,isOverlay:c,sweeps:d.sweeps,log:d.log,selectedId:g,cadocConfirmed:v,executableCount:P,onSelect:B,onExecute:R,onExecuteAll:z,onCadocChange:ne,onClose:V}):null]})})})]})}export{Ae as default};