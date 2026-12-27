import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./archive-BF9FkfC8.js";import{A as i,o as a,w as o}from"./index-BiEvaG1F.js";import{t as s}from"./clipboard-check-ChJkcqPP.js";import{t as c}from"./droplets-CUe2VVFw.js";import{t as l}from"./lock-Bye_Fp6a.js";import{t as u}from"./lock-open-CLWhA9l6.js";import{t as d}from"./truck-VAsCQNhJ.js";import{n as ee,t as te}from"./LayoutContent-4DYfvdxZ.js";import{t as ne}from"./LayoutHeader-DS6zIQuH.js";import{t as re}from"./Avatar-QEA4jvLp.js";import{t as f}from"./Button-CSucl-c8.js";import{t as p}from"./Heading-X3CsN2aJ.js";import{t as m}from"./Text-C8xaQ7M3.js";import{t as h}from"./Icon-CfkWeGtN.js";import{t as g}from"./TextInput-BDutI1rW.js";import{t as ie}from"./Tooltip-Ca2Gd6kX.js";var _={name:`brush`,size:24,node:[[`path`,{d:`m11 10 3 3`,key:`fzmg1i`}],[`path`,{d:`M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z`,key:`p4q2r7`}],[`path`,{d:`M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031`,key:`wy6l02`}]]};_.node;var v=i(_),y=e(t(),1),b=n(),x=`tpl-museum-exhibit-condition-log`,S=`light-dark(#7C2437, #E58BA0)`,C=`light-dark(rgba(124, 36, 55, 0.08), rgba(229, 139, 160, 0.14))`,w=`light-dark(#15803D, #4ADE80)`,T=`light-dark(rgba(21, 128, 61, 0.10), rgba(74, 222, 128, 0.14))`,E=`light-dark(#1D4ED8, #93C5FD)`,D=`light-dark(rgba(29, 78, 216, 0.09), rgba(147, 197, 253, 0.14))`,O=`light-dark(#B45309, #FBBF24)`,k=`light-dark(rgba(180, 83, 9, 0.10), rgba(251, 191, 36, 0.14))`,A=`light-dark(#B91C1C, #F87171)`,j=`light-dark(rgba(185, 28, 28, 0.10), rgba(248, 113, 113, 0.14))`,M=`light-dark(#0E7490, #22D3EE)`,N=`light-dark(rgba(14, 116, 144, 0.10), rgba(34, 211, 238, 0.14))`,ae=`light-dark(rgba(185, 28, 28, 0.22), rgba(248, 113, 113, 0.26))`,oe=`light-dark(rgba(60, 60, 67, 0.16), rgba(235, 235, 245, 0.18))`,se=`light-dark(rgba(21, 128, 61, 0.07), rgba(74, 222, 128, 0.09))`,P=`var(--font-family-code, ui-monospace, monospace)`,ce=`
.${x} {
  height: 100dvh;
  width: 100%;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
}
.${x} .mel-vh {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.${x} .mel-mono {
  font-family: ${P};
  font-variant-numeric: tabular-nums;
}
.${x} button:focus-visible {
  outline: 2px solid ${S};
  outline-offset: 1px;
}
.${x} .mel-fade {
  transition: background-color 160ms ease, border-color 160ms ease,
    color 160ms ease, opacity 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .${x} .mel-fade { transition: none; }
}

/* ---- Header bar 48px ---- */
.${x} .mel-headRow {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  width: 100%;
  min-height: 48px;
  min-width: 0;
}
.${x} .mel-brandCol { display: flex; flex-direction: column; min-width: 0; }
.${x} .mel-brandLine {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.${x} .mel-brandName { font-size: 14px; font-weight: 650; letter-spacing: 0.01em; }
.${x} .mel-brandGallery {
  font-size: 12px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${x} .mel-brandSub {
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.${x} .mel-spring { flex: 1; }
.${x} .mel-headChip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding-inline: 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  border: var(--border-width) solid transparent;
}
.${x} .mel-headChip.is-locked { color: var(--color-text-secondary); border-color: var(--color-border); }
.${x} .mel-headChip.is-ready { color: ${w}; background: ${T}; }
.${x} .mel-headChip.is-requested { color: ${S}; background: ${C}; }
.${x} .mel-headChip.is-hold { color: ${A}; background: ${j}; }
.${x} .mel-rhChip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding-inline: 10px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: ${M};
  white-space: nowrap;
}

/* ---- Frame: main column + 376px rail. Hand-rolled grid so the <=980px
   restack is a real media query, not a squeezed flex row. ---- */
.${x} .mel-frame {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 376px;
  height: 100%;
  min-height: 0;
}
.${x} .mel-main {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
}
.${x} .mel-mainScroll {
  min-height: 0;
  overflow-y: auto;
  padding: var(--spacing-3);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-4);
}
.${x} .mel-rail {
  min-height: 0;
  border-left: var(--border-width) solid var(--color-border);
  background: var(--color-background-card);
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
}

/* ---- Object wall ---- */
.${x} .mel-caseSection { display: flex; flex-direction: column; gap: var(--spacing-2); }
.${x} .mel-caseHead {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  height: 30px;
  min-width: 0;
}
.${x} .mel-caseName {
  font-size: 11px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${x} .mel-caseRule { flex: 1; height: 1px; background: var(--color-border); }
.${x} .mel-caseMeta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.${x} .mel-caseMeta.is-exc { color: ${M}; }
.${x} .mel-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: var(--spacing-3);
}
.${x} .mel-tile {
  font: inherit;
  color: inherit;
  text-align: left;
  margin: 0;
  cursor: pointer;
  height: 128px;
  padding: 9px 10px;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  background: var(--color-background-card);
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  position: relative;
}
.${x} .mel-tile.is-overdue { border-style: dashed; border-color: ${O}; }
.${x} .mel-tile.is-selected {
  border-color: ${S};
  border-style: solid;
  box-shadow: inset 0 0 0 1px ${S};
  background: ${C};
}
@media (hover: hover) {
  .${x} .mel-tile:hover { background: var(--color-background-muted); }
  .${x} .mel-tile.is-selected:hover { background: ${C}; }
}
.${x} .mel-tileTop {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.${x} .mel-tileAcc {
  font-family: ${P};
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  flex: 1;
}
.${x} .mel-tileMid {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  flex: 1;
  min-height: 0;
  min-width: 0;
}
.${x} .mel-tileGlyph { flex-shrink: 0; color: var(--color-text-secondary); }
.${x} .mel-tile.is-selected .mel-tileGlyph { color: ${S}; }
.${x} .mel-tileTitle {
  font-size: 12px;
  line-height: 15px;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-width: 0;
}
.${x} .mel-tileFoot {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 20px;
  min-width: 0;
}
.${x} .mel-tileDate {
  font-size: 10px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  flex: 1;
}
.${x} .mel-dueChip {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding-inline: 5px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: ${O};
  background: ${k};
  white-space: nowrap;
  flex-shrink: 0;
}
.${x} .mel-dropBadge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  color: ${M};
  background: ${N};
  flex-shrink: 0;
}

/* ---- Grade badge (20px, letter is the shape channel) ---- */
.${x} .mel-grade {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}
.${x} .mel-grade.is-a { color: ${w}; background: ${T}; }
.${x} .mel-grade.is-b { color: ${E}; background: ${D}; }
.${x} .mel-grade.is-c { color: ${O}; background: ${k}; }
.${x} .mel-grade.is-d { color: ${A}; background: ${j}; }

/* ---- Environment section ---- */
.${x} .mel-envCard {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  background: var(--color-background-card);
  padding: var(--spacing-3);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-2);
}
.${x} .mel-envHead {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-width: 0;
  flex-wrap: wrap;
}
.${x} .mel-envTitle { font-size: 12px; font-weight: 650; white-space: nowrap; }
.${x} .mel-envLegend {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  margin-left: auto;
  flex-wrap: wrap;
}
.${x} .mel-legendKey {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${x} .mel-chartScroll { overflow-x: auto; }
.${x} .mel-chartWrap { position: relative; min-width: 0; }
.${x} .mel-chartSvg { display: block; width: 100%; height: auto; }
.${x} .mel-winBtn {
  position: absolute;
  top: 0;
  bottom: 0;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}
.${x} .mel-winBtn[aria-pressed='true'] {
  outline: 2px solid ${S};
  outline-offset: -2px;
  border-radius: 3px;
}
.${x} .mel-excRow {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  min-height: 64px;
  padding: var(--spacing-2) var(--spacing-2);
  border-top: var(--border-width) solid var(--color-border);
  flex-wrap: wrap;
}
.${x} .mel-excIcon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  flex-shrink: 0;
}
.${x} .mel-excIcon.is-open { color: ${A}; background: ${j}; }
.${x} .mel-excIcon.is-acked { color: var(--color-text-secondary); background: var(--color-background-muted); }
.${x} .mel-excBody { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 2px; }
.${x} .mel-excTitle { font-size: 12px; font-weight: 650; }
.${x} .mel-excMeta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.${x} .mel-excAck {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: ${w};
  white-space: nowrap;
}

/* ---- Movement gate bar 56px, pinned under the main scroller ---- */
.${x} .mel-gateBar {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  min-height: 56px;
  padding: var(--spacing-2) var(--spacing-3);
  border-top: var(--border-width) solid var(--color-border);
  background: var(--color-background-card);
  flex-wrap: wrap;
}
.${x} .mel-gateTitle { display: flex; flex-direction: column; min-width: 0; }
.${x} .mel-gateName { font-size: 12px; font-weight: 650; white-space: nowrap; }
.${x} .mel-gateSub {
  font-size: 10px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.${x} .mel-req {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding-inline: 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  border: var(--border-width) solid var(--color-border);
  color: var(--color-text-secondary);
}
.${x} .mel-req.is-pass { color: ${w}; background: ${T}; border-color: transparent; }
.${x} .mel-req.is-fail { color: ${O}; background: ${k}; border-color: transparent; }
.${x} .mel-req.is-block { color: ${A}; background: ${j}; border-color: transparent; }
.${x} .mel-gateAction { margin-left: auto; display: flex; align-items: center; gap: var(--spacing-2); }

/* ---- Rail: identity, composer, ledger ---- */
.${x} .mel-idBlock {
  padding: var(--spacing-3);
  border-bottom: var(--border-width) solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.${x} .mel-idTop { display: flex; align-items: center; gap: 7px; min-width: 0; }
.${x} .mel-idAcc {
  font-family: ${P};
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.${x} .mel-idFacts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 10px;
  font-size: 11px;
}
.${x} .mel-idFactLabel {
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-size: 10px;
  align-self: baseline;
  white-space: nowrap;
}
.${x} .mel-idFactValue { font-variant-numeric: tabular-nums; min-width: 0; }
.${x} .mel-emptyRail {
  padding: var(--spacing-4) var(--spacing-3);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  border-bottom: var(--border-width) solid var(--color-border);
}

/* ---- Composer ---- */
.${x} .mel-composer {
  padding: var(--spacing-3);
  border-bottom: var(--border-width) solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-2);
}
.${x} .mel-overline {
  font-size: 11px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
}
.${x} .mel-gradeRow { display: flex; gap: 6px; }
.${x} .mel-gradeBlock {
  font: inherit;
  margin: 0;
  cursor: pointer;
  width: 44px;
  height: 40px;
  border-radius: var(--radius-container, 8px);
  border: var(--border-width) solid var(--color-border);
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-secondary);
}
.${x} .mel-gradeBlock[aria-checked='true'].is-a { color: ${w}; background: ${T}; border-color: ${w}; }
.${x} .mel-gradeBlock[aria-checked='true'].is-b { color: ${E}; background: ${D}; border-color: ${E}; }
.${x} .mel-gradeBlock[aria-checked='true'].is-c { color: ${O}; background: ${k}; border-color: ${O}; }
.${x} .mel-gradeBlock[aria-checked='true'].is-d { color: ${A}; background: ${j}; border-color: ${A}; }
.${x} .mel-gradeDesc {
  min-height: 30px;
  font-size: 11px;
  line-height: 15px;
  color: var(--color-text-secondary);
}
.${x} .mel-tagRow { display: flex; flex-wrap: wrap; gap: 6px; }
.${x} .mel-tagChip {
  font: inherit;
  margin: 0;
  cursor: pointer;
  height: 26px;
  padding-inline: 9px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  background: transparent;
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${x} .mel-tagChip[aria-pressed='true'] {
  color: ${S};
  background: ${C};
  border-color: ${S};
}
.${x} .mel-composeActions {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  justify-content: flex-end;
}

/* ---- Ledger ---- */
.${x} .mel-ledger {
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
}
.${x} .mel-ledgerHead {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  min-height: 36px;
  padding: 0 var(--spacing-3);
  border-bottom: var(--border-width) solid var(--color-border);
}
.${x} .mel-ledgerScope {
  font: inherit;
  margin: 0;
  cursor: pointer;
  height: 24px;
  padding-inline: 8px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  background: transparent;
  font-size: 10px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  margin-left: auto;
}
.${x} .mel-ledgerScope[aria-pressed='true'] {
  color: ${S};
  border-color: ${S};
  background: ${C};
}
.${x} .mel-ledgerList {
  min-height: 0;
  overflow-y: auto;
  list-style: none;
  margin: 0;
  padding: 0 0 var(--spacing-3);
}
.${x} .mel-ledgerRow {
  display: flex;
  gap: 9px;
  min-height: 64px;
  padding: 9px var(--spacing-3);
  border-bottom: var(--border-width) solid var(--color-border);
}
.${x} .mel-ledgerRow.is-new { background: ${C}; }
.${x} .mel-ledgerGlyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: var(--color-background-muted);
  color: var(--color-text-secondary);
  flex-shrink: 0;
  margin-top: 1px;
}
.${x} .mel-ledgerBody { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.${x} .mel-ledgerTopLine {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.${x} .mel-ledgerObj {
  font-family: ${P};
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${x} .mel-ledgerKind { font-size: 11px; font-weight: 650; white-space: nowrap; }
.${x} .mel-ledgerDate {
  font-size: 10px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  margin-left: auto;
}
.${x} .mel-ledgerNote {
  font-size: 11px;
  line-height: 15px;
  color: var(--color-text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.${x} .mel-ledgerTags { display: flex; flex-wrap: wrap; gap: 4px; }
.${x} .mel-ledgerTag {
  font-size: 10px;
  color: var(--color-text-secondary);
  border: var(--border-width) solid var(--color-border);
  border-radius: 999px;
  padding: 0 6px;
  line-height: 15px;
  white-space: nowrap;
}

/* ---- <=980px: rail restacks under the main column ---- */
@media (max-width: 980px) {
  .${x} .mel-frame { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto; }
  .${x} .mel-rail { border-left: none; border-top: var(--border-width) solid var(--color-border); }
  .${x} .mel-ledgerList { max-height: 384px; }
}

/* ---- <=640px (390px embed): subtraction, not squeeze ---- */
@media (max-width: 640px) {
  .${x} .mel-wall { grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); }
  .${x} .mel-chartWrap { min-width: 560px; }
  .${x} .mel-brandSub { display: none; }
  .${x} .mel-brandGallery { display: none; }
  .${x} .mel-gateAction { margin-left: 0; width: 100%; justify-content: flex-start; }
}
`,le=`Fri 12 Jun 2026`,F=`12 Jun 2026`,I=30,L={id:`LN-2026-031`,borrower:`Corning Museum of Glass`,deinstall:`26 Jun 2026`},R=`Mara Ellison`,z=`Tomás Reyes`,B={A:{cls:`is-a`,label:`Grade A`,desc:`Excellent — stable; no change since the previous report.`},B:{cls:`is-b`,label:`Grade B`,desc:`Good — minor, stable wear or old repairs noted.`},C:{cls:`is-c`,label:`Grade C`,desc:`Fair — active or newly observed deterioration; monitor closely.`},D:{cls:`is-d`,label:`Grade D`,desc:`Poor — unstable; movement blocked pending registrar review.`}},ue=[`A`,`B`,`C`,`D`],V=[`No change`,`New chip / loss`,`Crizzling active`,`Gilding flaking`,`Old repair stable`,`Surface dust`,`Mount contact abrasion`],de=[{id:`C1`,label:`Case C1 — Cristallo`},{id:`C2`,label:`Case C2 — Filigrana`},{id:`C3`,label:`Case C3 — Lattimo & Enamel`},{id:`W1`,label:`Wall W1 — Mirrors`}],H=[{id:`1952.7.14`,title:`Goblet with serpent stem`,maker:`Venice`,dated:`ca. 1600`,material:`Cristallo glass`,glyph:`goblet`,caseId:`C1`,grade:`A`,lastChecked:`28 May 2026`,daysSinceCheck:15},{id:`1952.7.19`,title:`Covered goblet with diamond-point engraved arms of the Contarini family`,maker:`Venice`,dated:`ca. 1620`,material:`Cristallo glass, diamond-point engraving`,glyph:`goblet`,caseId:`C1`,grade:`B`,lastChecked:`21 May 2026`,daysSinceCheck:22},{id:`1961.3.8`,title:`Wineglass with ladder stem`,maker:`Venice or façon de Venise`,dated:`ca. 1660`,material:`Colorless glass`,glyph:`wineglass`,caseId:`C1`,grade:`A`,lastChecked:`30 May 2026`,daysSinceCheck:13},{id:`1948.11.2`,title:`Tazza with millefiori canes`,maker:`Venice`,dated:`ca. 1550`,material:`Millefiori glass`,glyph:`tazza`,caseId:`C1`,grade:`B`,lastChecked:`26 May 2026`,daysSinceCheck:17},{id:`1978.4.61`,title:`Ewer, vetro a fili`,maker:`Venice`,dated:`ca. 1575`,material:`Filigrana glass, gilt handle terminal`,glyph:`ewer`,caseId:`C2`,grade:`C`,lastChecked:`4 May 2026`,daysSinceCheck:39},{id:`1978.4.66`,title:`Flask, vetro a retorti`,maker:`Venice`,dated:`ca. 1580`,material:`Filigrana glass`,glyph:`flask`,caseId:`C2`,grade:`B`,lastChecked:`6 May 2026`,daysSinceCheck:37},{id:`1955.2.31`,title:`Bowl, vetro a reticello`,maker:`Venice`,dated:`ca. 1560`,material:`Filigrana glass`,glyph:`bowl`,caseId:`C2`,grade:`B`,lastChecked:`29 May 2026`,daysSinceCheck:14},{id:`1949.9.5`,title:`Dish with folded rim, vetro a fili`,maker:`Venice`,dated:`ca. 1570`,material:`Filigrana glass`,glyph:`dish`,caseId:`C2`,grade:`A`,lastChecked:`31 May 2026`,daysSinceCheck:12},{id:`1960.6.22`,title:`Lattimo beaker with enameled portrait`,maker:`Venice`,dated:`ca. 1500`,material:`Opaque white glass, enamel`,glyph:`beaker`,caseId:`C3`,grade:`B`,lastChecked:`27 May 2026`,daysSinceCheck:16},{id:`1946.1.77`,title:`Pilgrim flask with gilt enamel`,maker:`Venice`,dated:`ca. 1510`,material:`Blue glass, enamel, gilding`,glyph:`flask`,caseId:`C3`,grade:`B`,lastChecked:`25 May 2026`,daysSinceCheck:18},{id:`1972.8.3`,title:`Armorial plate with enamel decoration`,maker:`Venice`,dated:`ca. 1520`,material:`Colorless glass, enamel, gilding`,glyph:`dish`,caseId:`C3`,grade:`A`,lastChecked:`1 Jun 2026`,daysSinceCheck:11},{id:`2003.5.1`,title:`Mirror in carved and gilt frame`,maker:`Venice`,dated:`ca. 1680`,material:`Mirror plate, carved giltwood`,glyph:`mirror`,caseId:`W1`,grade:`B`,lastChecked:`30 Apr 2026`,daysSinceCheck:43}],U=[50.1,49.8,50.4,50,49.6,49.2,50.3,50.6,49.9,48.7,47.9,46.8,44.1,41.9,41.2,43.6,46.4,47.8,48.9,49.4,49.8,50.2,50.7,50.3,50,49.5,49.1,49.7,50.4,50.9,51.3,50.8,50.2,49.8,50.5,51.1,53.9,58.6,63.4,56.2,52.8,51.6,50.9,50.4,50.1,49.7,50.2,50.6,50.9,51.2,50.8,50.5,50.7,51,50.8,50.6],fe=[{idx:0,label:`30 May`},{idx:8,label:`1 Jun`},{idx:16,label:`3 Jun`},{idx:24,label:`5 Jun`},{idx:32,label:`7 Jun`},{idx:40,label:`9 Jun`},{idx:48,label:`11 Jun`}],W=45,G=55,pe=[{id:`E-201`,kind:`low`,startIdx:12,endIdx:15,dateLabel:`2 Jun 2026`,peakLabel:`trough 41.2% RH`,durationLabel:`11h below 45%`,cause:`HVAC economizer fault; work order WO-8841 closed 3 Jun.`,caseIds:[`C1`,`C3`],state:`acknowledged`,ackLine:`Acknowledged by M. Ellison — 3 Jun 2026`},{id:`E-207`,kind:`high`,startIdx:36,endIdx:39,dateLabel:`8 Jun 2026`,peakLabel:`peak 63.4% RH`,durationLabel:`9h above 55%`,cause:`Case C2 opened during gallery deep-clean; reseated gasket suspected.`,caseIds:[`C2`],state:`open`}],K=[{id:`LE-230`,kind:`accession`,objectId:`2003.5.1`,date:`12 Mar 2026`,author:`${z} (Registrar)`,note:`Baseline condition report for loan LN-2026-031 packing list: carved giltwood frame stable; scattered foxing to mirror plate; two age cracks in the lower member, unchanged since the 2019 survey.`},{id:`LE-231`,kind:`treatment`,objectId:`1978.4.61`,date:`22 May 2026`,author:R,note:`Consolidated flaking gilding at the handle terminal with 2% Paraloid B-72 in acetone; 24h re-check clean. Grade held at C pending a stability window.`},{id:`LE-232`,kind:`check`,objectId:`1955.2.31`,date:`29 May 2026`,author:R,grade:`B`,tags:[`Old repair stable`],note:`Historic rim repair unchanged since the March report; adhesive line stable under UV.`},{id:`LE-233`,kind:`check`,objectId:`1961.3.8`,date:`30 May 2026`,author:R,grade:`A`,tags:[`No change`,`Surface dust`],note:`Light dust on the foot; removed with soft brush. No new condition issues.`},{id:`LE-234`,kind:`check`,objectId:`1949.9.5`,date:`31 May 2026`,author:R,grade:`A`,tags:[`No change`],note:`Fili canes crisp, rim fold intact.`},{id:`LE-235`,kind:`check`,objectId:`1972.8.3`,date:`1 Jun 2026`,author:R,grade:`A`,tags:[`No change`],note:`Enamel and gilding stable under raking light; no new losses.`},{id:`LE-236`,kind:`excursion`,objectId:null,date:`3 Jun 2026`,author:R,note:`E-201 acknowledged: overnight RH trough 41.2% (11h below 45%) from an HVAC economizer fault. Cases C1 and C3 spot-checked — no crizzling response observed. WO-8841 closed.`},{id:`LE-237`,kind:`excursion`,objectId:null,date:`8 Jun 2026`,author:`Vitrine environment monitor`,note:`E-207 detected: RH above 55% in Case C2 for 9h (peak 63.4%) during the gallery deep-clean. Acknowledgement with a case spot-check is required before movement approval.`}],me=238;function he(){return(0,b.jsxs)(`svg`,{width:22,height:22,viewBox:`0 0 22 22`,"aria-hidden":!0,style:{flexShrink:0},children:[(0,b.jsx)(`rect`,{x:4.5,y:2.5,width:13,height:12,rx:1.5,fill:`none`,stroke:S,strokeWidth:1.8}),(0,b.jsx)(`circle`,{cx:11,cy:9.5,r:2.2,fill:S}),(0,b.jsx)(`path`,{d:`M3 17.5h16M8 17.5v2.5M14 17.5v2.5`,fill:`none`,stroke:S,strokeWidth:1.8,strokeLinecap:`round`})]})}var ge={goblet:`M8 3h8c0 4.5-1.6 7.5-4 7.5S8 7.5 8 3ZM12 10.5V18M8.5 20.5h7M12 18c0 1.4-1.2 2.5-3.5 2.5M12 18c0 1.4 1.2 2.5 3.5 2.5`,wineglass:`M9 3h6c0 5-1.2 8-3 8s-3-3-3-8ZM12 11v8M9 20.5h6`,tazza:`M5.5 6h13c-1 3.2-3.4 5-6.5 5S6.5 9.2 5.5 6ZM12 11v6.5M8.5 20.5h7M12 17.5c0 1.5-1.3 3-3.5 3M12 17.5c0 1.5 1.3 3 3.5 3`,ewer:`M10 3.5h4l1 3c1.8 1.2 3 3.2 3 5.5 0 3.5-2.7 6.5-6 6.5s-6-3-6-6.5c0-2.3 1.2-4.3 3-5.5l1-3ZM8.5 20.5h7M15 7l3.5-2v4`,flask:`M10.5 3h3v4.5c2.6 1 4.5 3.4 4.5 6.3 0 3.7-2.7 6.7-6 6.7s-6-3-6-6.7c0-2.9 1.9-5.3 4.5-6.3V3Z`,bowl:`M4.5 9.5h15a7.5 7.5 0 0 1-15 0ZM9 20.5h6M12 17v3.5`,dish:`M3.5 11.5h17M5.5 11.5c0 2.5 2.9 4.5 6.5 4.5s6.5-2 6.5-4.5M8 20.5h8M12 16v4.5`,beaker:`M8.5 3.5h7l-1 17h-5l-1-17ZM8.8 8h6.4`,mirror:`M6.5 2.5h9a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 5 18V4a1.5 1.5 0 0 1 1.5-1.5ZM8 5.5h6v11H8ZM9.5 8l3 3`};function _e({kind:e}){return(0,b.jsx)(`svg`,{className:`mel-tileGlyph`,width:24,height:24,viewBox:`0 0 24 24`,"aria-hidden":!0,fill:`none`,stroke:`currentColor`,strokeWidth:1.4,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,b.jsx)(`path`,{d:ge[e]})})}function q({grade:e}){return(0,b.jsx)(`span`,{className:`mel-grade ${B[e].cls}`,"aria-hidden":!0,children:e})}function ve({object:e,isSelected:t,inOpenExcursion:n,onSelect:r}){let i=e.daysSinceCheck>I,a=[e.id,e.title,`grade ${e.grade}`,`last checked ${e.lastChecked}`];return i&&a.push(`check overdue by ${e.daysSinceCheck-I} days`),n&&a.push(`inside an open humidity excursion`),(0,b.jsxs)(`button`,{type:`button`,className:`mel-tile mel-fade${i?` is-overdue`:``}${t?` is-selected`:``}`,"aria-pressed":t,"aria-label":a.join(`, `),onClick:r,children:[(0,b.jsxs)(`span`,{className:`mel-tileTop`,children:[(0,b.jsx)(`span`,{className:`mel-tileAcc`,children:e.id}),n?(0,b.jsx)(ie,{content:`Case inside an open humidity excursion`,children:(0,b.jsx)(`span`,{className:`mel-dropBadge`,children:(0,b.jsx)(c,{size:11,"aria-hidden":!0})})}):null,(0,b.jsx)(q,{grade:e.grade})]}),(0,b.jsxs)(`span`,{className:`mel-tileMid`,children:[(0,b.jsx)(_e,{kind:e.glyph}),(0,b.jsx)(`span`,{className:`mel-tileTitle`,children:e.title})]}),(0,b.jsxs)(`span`,{className:`mel-tileFoot`,children:[(0,b.jsxs)(`span`,{className:`mel-tileDate`,children:[`Checked `,e.lastChecked]}),i?(0,b.jsxs)(`span`,{className:`mel-dueChip`,children:[e.daysSinceCheck,`d`]}):null]})]})}var J=672,ye=152,Y=34,X=664,be=12,Z=130,xe=70;function Q(e){return Y+e*630/(U.length-1)}function $(e){return be+(xe-e)*118/35}var Se=U.map((e,t)=>`${Q(t).toFixed(1)},${$(e).toFixed(1)}`).join(` `);function Ce({excursions:e,selectedExcursionId:t,onSelectExcursion:n}){return(0,b.jsx)(`div`,{className:`mel-chartScroll`,children:(0,b.jsxs)(`div`,{className:`mel-chartWrap`,children:[(0,b.jsxs)(`svg`,{className:`mel-chartSvg`,viewBox:`0 0 ${J} ${ye}`,role:`img`,"aria-label":`Relative humidity, 30 May to 12 June, 6-hourly. Safe band 45 to 55 percent. `+e.map(e=>`Excursion ${e.id} on ${e.dateLabel}, ${e.peakLabel}, ${e.state}.`).join(` `),children:[(0,b.jsx)(`rect`,{x:Y,y:$(G),width:630,height:$(W)-$(G),fill:se}),(0,b.jsx)(`line`,{x1:Y,x2:X,y1:$(G),y2:$(G),stroke:`var(--color-border)`,strokeDasharray:`3 3`}),(0,b.jsx)(`line`,{x1:Y,x2:X,y1:$(W),y2:$(W),stroke:`var(--color-border)`,strokeDasharray:`3 3`}),[70,55,45,35].map(e=>(0,b.jsx)(`text`,{x:28,y:$(e)+3.5,textAnchor:`end`,fontSize:9,fill:`var(--color-text-secondary)`,style:{fontVariantNumeric:`tabular-nums`},children:e},e)),e.map(e=>{let t=Q(e.startIdx),n=Q(e.endIdx),r=e.state===`open`;return(0,b.jsxs)(`g`,{children:[(0,b.jsx)(`rect`,{x:t,y:be,width:n-t,height:118,fill:r?`url(#mel-hatch-open)`:`none`,stroke:r?A:`var(--color-text-secondary)`,strokeDasharray:r?void 0:`3 3`}),(0,b.jsx)(`text`,{x:(t+n)/2,y:9,textAnchor:`middle`,fontSize:9,fontWeight:650,fill:r?A:`var(--color-text-secondary)`,style:{fontVariantNumeric:`tabular-nums`},children:e.id}),r?null:(0,b.jsx)(`path`,{d:`M${n-10} 21 l3 3 l5 -6`,fill:`none`,stroke:w,strokeWidth:1.8,strokeLinecap:`round`,strokeLinejoin:`round`})]},e.id)}),(0,b.jsxs)(`defs`,{children:[(0,b.jsxs)(`pattern`,{id:`mel-hatch-open`,width:6,height:6,patternTransform:`rotate(45)`,patternUnits:`userSpaceOnUse`,children:[(0,b.jsx)(`rect`,{width:6,height:6,fill:`transparent`}),(0,b.jsx)(`rect`,{width:2,height:6,fill:ae})]}),(0,b.jsxs)(`pattern`,{id:`mel-hatch-grey`,width:6,height:6,patternTransform:`rotate(45)`,patternUnits:`userSpaceOnUse`,children:[(0,b.jsx)(`rect`,{width:6,height:6,fill:`transparent`}),(0,b.jsx)(`rect`,{width:2,height:6,fill:oe})]})]}),(0,b.jsx)(`polyline`,{points:Se,fill:`none`,stroke:M,strokeWidth:1.6,strokeLinejoin:`round`}),fe.map(e=>(0,b.jsxs)(`g`,{children:[(0,b.jsx)(`line`,{x1:Q(e.idx),x2:Q(e.idx),y1:Z,y2:134,stroke:`var(--color-border)`}),(0,b.jsx)(`text`,{x:Q(e.idx),y:145,textAnchor:`middle`,fontSize:9,fill:`var(--color-text-secondary)`,style:{fontVariantNumeric:`tabular-nums`},children:e.label})]},e.idx)),(0,b.jsx)(`line`,{x1:Y,x2:X,y1:Z,y2:Z,stroke:`var(--color-border)`})]}),e.map(e=>{let r=Q(Math.max(e.startIdx-.5,0)),i=Q(Math.min(e.endIdx+.5,U.length-1));return(0,b.jsx)(`button`,{type:`button`,className:`mel-winBtn`,style:{left:`${r/J*100}%`,width:`${(i-r)/J*100}%`},"aria-pressed":t===e.id,"aria-label":`Excursion ${e.id}, ${e.dateLabel}, ${e.peakLabel}, ${e.state===`open`?`open — acknowledgement required`:`acknowledged`}`,onClick:()=>n(e.id)},e.id)})]})})}var we={accession:{label:`Condition report`,icon:r},check:{label:`Condition check`,icon:s},treatment:{label:`Treatment`,icon:v},excursion:{label:`Environment`,icon:c},movement:{label:`Movement`,icon:d}};function Te({event:e,isNew:t}){let n=we[e.kind],r=n.icon;return(0,b.jsxs)(`li`,{className:`mel-ledgerRow mel-fade${t?` is-new`:``}`,children:[(0,b.jsx)(`span`,{className:`mel-ledgerGlyph`,"aria-hidden":!0,children:(0,b.jsx)(r,{size:13})}),(0,b.jsxs)(`div`,{className:`mel-ledgerBody`,children:[(0,b.jsxs)(`div`,{className:`mel-ledgerTopLine`,children:[(0,b.jsx)(`span`,{className:`mel-ledgerObj`,children:e.objectId??`Gallery 4`}),(0,b.jsx)(`span`,{className:`mel-ledgerKind`,children:n.label}),e.grade==null?null:(0,b.jsx)(q,{grade:e.grade}),(0,b.jsxs)(`span`,{className:`mel-ledgerDate`,children:[e.date,` · `,e.author]})]}),e.tags!=null&&e.tags.length>0?(0,b.jsx)(`div`,{className:`mel-ledgerTags`,children:e.tags.map(e=>(0,b.jsx)(`span`,{className:`mel-ledgerTag`,children:e},e))}):null,(0,b.jsx)(`p`,{className:`mel-ledgerNote`,style:{margin:0},children:e.note})]})]})}function Ee({object:e,onLogCheck:t}){let[n,r]=(0,y.useState)(e.grade),[i,a]=(0,y.useState)([]),[o,c]=(0,y.useState)(``),l=e=>{a(t=>t.includes(e)?t.filter(t=>t!==e):[...t,e])},u=()=>{t(n,i,o.trim()),a([]),c(``)};return(0,b.jsxs)(`div`,{className:`mel-composer`,children:[(0,b.jsxs)(`span`,{className:`mel-overline`,children:[`Log condition check — `,F]}),(0,b.jsx)(`div`,{className:`mel-gradeRow`,role:`radiogroup`,"aria-label":`Condition grade`,children:ue.map(e=>(0,b.jsx)(`button`,{type:`button`,role:`radio`,"aria-checked":n===e,"aria-label":`${B[e].label}: ${B[e].desc}`,className:`mel-gradeBlock mel-fade ${B[e].cls}`,onClick:()=>r(e),children:e},e))}),(0,b.jsx)(`div`,{className:`mel-gradeDesc`,children:`${B[n].label} — ${B[n].desc}`}),(0,b.jsx)(`div`,{className:`mel-tagRow`,role:`group`,"aria-label":`Observations`,children:V.map(e=>(0,b.jsx)(`button`,{type:`button`,className:`mel-tagChip mel-fade`,"aria-pressed":i.includes(e),onClick:()=>l(e),children:e},e))}),(0,b.jsx)(g,{label:`Check note`,isLabelHidden:!0,size:`sm`,placeholder:`Note (optional) — e.g. raking-light result`,value:o,onChange:c,onEnter:u}),(0,b.jsxs)(`div`,{className:`mel-composeActions`,children:[n===`D`?(0,b.jsx)(m,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Grade D blocks the movement gate`}):null,(0,b.jsx)(f,{label:`Log check for ${e.id}`,variant:`primary`,size:`sm`,icon:(0,b.jsx)(h,{icon:s,size:`sm`}),onClick:u,children:`Log check`})]})]})}var De={objects:H,excursions:pe,ledger:K,approvalRequested:!1,nextEventNum:me};function Oe(){let[e,t]=(0,y.useState)(De),[n,r]=(0,y.useState)(null),[i,g]=(0,y.useState)(null),[_,v]=(0,y.useState)(!1),[S,C]=(0,y.useState)(``),{objects:w,excursions:T,ledger:E,approvalRequested:D}=e,O=w.filter(e=>e.daysSinceCheck<=I).length,k=T.filter(e=>e.state===`open`),j=new Set(k.flatMap(e=>e.caseIds)),M=w.filter(e=>e.grade===`D`),N=O===w.length&&k.length===0&&M.length===0,oe=+(O===w.length)+ +(k.length===0)+ +(M.length===0),P=D?N?`requested`:`hold`:N?`ready`:`locked`,ue=U[U.length-1],V=w.find(e=>e.id===n)??null,H=T.find(e=>e.id===i)??k[0]??null,fe=(n,r,i,a)=>{let o=`LE-${e.nextEventNum}`,s=e.objects.map(e=>e.id===n?{...e,grade:r,lastChecked:F,daysSinceCheck:0}:e),c={id:o,kind:`check`,objectId:n,date:F,author:R,grade:r,tags:i.length>0?i:void 0,note:a.length>0?a:`Routine pre-movement check ahead of ${L.id}; graded ${r}.`};t(e=>({...e,objects:s,ledger:[...e.ledger,c],nextEventNum:e.nextEventNum+1}));let l=s.filter(e=>e.daysSinceCheck<=I).length;C(`Check logged for ${n}, grade ${r}. Checks current ${l} of ${s.length}.`+(r===`D`?` Grade D blocks the movement gate pending registrar review.`:``))},W=n=>{let r=e.excursions.find(e=>e.id===n);if(r==null||r.state!==`open`)return;let i={id:`LE-${e.nextEventNum}`,kind:`excursion`,objectId:null,date:F,author:R,note:`${r.id} acknowledged: ${r.peakLabel}, ${r.durationLabel} on ${r.dateLabel} (cases ${r.caseIds.join(`, `)}). ${r.cause} Case spot-check clean — no condition response observed.`};t(e=>({...e,excursions:e.excursions.map(e=>e.id===n?{...e,state:`acknowledged`,ackLine:`Acknowledged by M. Ellison — ${F}`}:e),ledger:[...e.ledger,i],nextEventNum:e.nextEventNum+1}));let a=e.excursions.filter(e=>e.state===`open`&&e.id!==n).length;C(`Excursion ${n} acknowledged. ${a} open excursion${a===1?``:`s`} remaining.`)},G=()=>{if(!N||e.approvalRequested)return;let n={id:`LE-${e.nextEventNum}`,kind:`movement`,objectId:null,date:F,author:R,note:`Movement approval requested for ${L.id} (${e.objects.length} objects, deinstall ${L.deinstall}) — sent to ${z} for registrar countersign.`};t(e=>({...e,approvalRequested:!0,ledger:[...e.ledger,n],nextEventNum:e.nextEventNum+1})),C(`Movement approval requested for loan ${L.id}.`)},pe=V!=null&&!_,K=[...E].reverse().filter(e=>!pe||e.objectId===V.id),ge=e=>Number(e.slice(3))>=me,_e=e=>{r(t=>t===e?null:e),v(!1)},J=P===`locked`?(0,b.jsxs)(`span`,{className:`mel-headChip is-locked mel-fade`,children:[(0,b.jsx)(l,{size:12,"aria-hidden":!0}),`Gate `,oe,`/3`]}):P===`ready`?(0,b.jsxs)(`span`,{className:`mel-headChip is-ready mel-fade`,children:[(0,b.jsx)(u,{size:12,"aria-hidden":!0}),`Ready to request`]}):P===`requested`?(0,b.jsxs)(`span`,{className:`mel-headChip is-requested mel-fade`,children:[(0,b.jsx)(o,{size:12,"aria-hidden":!0}),`Approval requested`]}):(0,b.jsxs)(`span`,{className:`mel-headChip is-hold mel-fade`,children:[(0,b.jsx)(a,{size:12,"aria-hidden":!0}),`Approval on hold`]});return(0,b.jsxs)(`div`,{className:x,children:[(0,b.jsx)(`style`,{children:ce}),(0,b.jsx)(`div`,{className:`mel-vh`,"aria-live":`polite`,children:S}),(0,b.jsx)(ee,{height:`fill`,header:(0,b.jsx)(ne,{hasDivider:!0,children:(0,b.jsxs)(`div`,{className:`mel-headRow`,children:[(0,b.jsx)(he,{}),(0,b.jsxs)(`div`,{className:`mel-brandCol`,children:[(0,b.jsxs)(`div`,{className:`mel-brandLine`,children:[(0,b.jsx)(`span`,{className:`mel-brandName`,children:`Vitrine`}),(0,b.jsx)(`span`,{className:`mel-brandGallery`,children:`Halloran Museum · Gallery 4 — Fire & Sand: Venetian Glass 1500–1700`})]}),(0,b.jsxs)(`span`,{className:`mel-brandSub`,children:[`Loan `,L.id,` → `,L.borrower,` · deinstall `,L.deinstall,` · today `,le]})]}),(0,b.jsx)(`div`,{className:`mel-spring`}),J,(0,b.jsx)(ie,{content:`Gallery 4 relative humidity — latest 6-hour sample`,children:(0,b.jsxs)(`span`,{className:`mel-rhChip`,children:[(0,b.jsx)(c,{size:12,"aria-hidden":!0}),ue.toFixed(1),`% RH`]})}),(0,b.jsx)(re,{name:R,size:`md`})]})}),content:(0,b.jsx)(te,{padding:0,children:(0,b.jsxs)(`div`,{className:`mel-frame`,children:[(0,b.jsxs)(`main`,{className:`mel-main`,children:[(0,b.jsxs)(`div`,{className:`mel-mainScroll`,children:[de.map(e=>{let t=w.filter(t=>t.caseId===e.id),r=t.filter(e=>e.daysSinceCheck<=I).length,i=k.find(t=>t.caseIds.includes(e.id));return(0,b.jsxs)(`section`,{className:`mel-caseSection`,"aria-label":e.label,children:[(0,b.jsxs)(`div`,{className:`mel-caseHead`,children:[(0,b.jsx)(`h2`,{className:`mel-caseName`,style:{margin:0},children:e.label}),(0,b.jsx)(`span`,{className:`mel-caseRule`,"aria-hidden":!0}),i==null?null:(0,b.jsxs)(`span`,{className:`mel-caseMeta is-exc`,children:[(0,b.jsx)(c,{size:11,"aria-hidden":!0}),i.id,` open`]}),(0,b.jsxs)(`span`,{className:`mel-caseMeta`,children:[r,`/`,t.length,` checks current`]})]}),(0,b.jsx)(`div`,{className:`mel-wall`,children:t.map(e=>(0,b.jsx)(ve,{object:e,isSelected:n===e.id,inOpenExcursion:j.has(e.caseId),onSelect:()=>_e(e.id)},e.id))})]},e.id)}),(0,b.jsxs)(`section`,{className:`mel-envCard`,"aria-label":`Gallery 4 environment`,children:[(0,b.jsxs)(`div`,{className:`mel-envHead`,children:[(0,b.jsx)(c,{size:14,"aria-hidden":!0,style:{flexShrink:0}}),(0,b.jsx)(`span`,{className:`mel-envTitle`,children:`Relative humidity — 14 days, 6-hourly`}),(0,b.jsxs)(`div`,{className:`mel-envLegend`,"aria-hidden":!0,children:[(0,b.jsxs)(`span`,{className:`mel-legendKey`,children:[(0,b.jsx)(`span`,{style:{width:14,height:8,background:se,border:`var(--border-width) solid var(--color-border)`}}),`45–55% safe band`]}),(0,b.jsxs)(`span`,{className:`mel-legendKey`,children:[(0,b.jsx)(`span`,{style:{width:14,height:8,border:`1px solid ${A}`,backgroundImage:`repeating-linear-gradient(45deg, ${ae} 0 2px, transparent 2px 5px)`}}),`Open excursion`]}),(0,b.jsxs)(`span`,{className:`mel-legendKey`,children:[(0,b.jsx)(`span`,{style:{width:14,height:8,border:`1px dashed var(--color-text-secondary)`}}),`Acknowledged`]})]})]}),(0,b.jsx)(Ce,{excursions:T,selectedExcursionId:H?.id??null,onSelectExcursion:e=>g(t=>t===e?null:e)}),H==null?null:(0,b.jsxs)(`div`,{className:`mel-excRow`,children:[(0,b.jsx)(`span`,{className:`mel-excIcon ${H.state===`open`?`is-open`:`is-acked`}`,"aria-hidden":!0,children:H.state===`open`?(0,b.jsx)(a,{size:15}):(0,b.jsx)(o,{size:15})}),(0,b.jsxs)(`div`,{className:`mel-excBody`,children:[(0,b.jsxs)(`span`,{className:`mel-excTitle`,children:[H.id,` —`,` `,H.kind===`high`?`High RH`:`Low RH`,` ·`,` `,H.dateLabel]}),(0,b.jsxs)(`span`,{className:`mel-excMeta`,children:[H.peakLabel,` · `,H.durationLabel,` · Cases`,` `,H.caseIds.join(`, `)]}),(0,b.jsx)(`span`,{className:`mel-excMeta`,children:H.cause})]}),H.state===`open`?(0,b.jsx)(f,{label:`Acknowledge excursion ${H.id}`,variant:`secondary`,size:`sm`,icon:(0,b.jsx)(h,{icon:o,size:`sm`}),onClick:()=>W(H.id),children:`Acknowledge`}):(0,b.jsxs)(`span`,{className:`mel-excAck`,children:[(0,b.jsx)(o,{size:12,"aria-hidden":!0}),H.ackLine]})]})]})]}),(0,b.jsxs)(`div`,{className:`mel-gateBar`,children:[P===`requested`?(0,b.jsx)(u,{size:16,"aria-hidden":!0,style:{flexShrink:0}}):(0,b.jsx)(l,{size:16,"aria-hidden":!0,style:{flexShrink:0}}),(0,b.jsxs)(`div`,{className:`mel-gateTitle`,children:[(0,b.jsxs)(`span`,{className:`mel-gateName`,children:[`Movement gate — `,L.id]}),(0,b.jsxs)(`span`,{className:`mel-gateSub`,children:[`Deinstall `,L.deinstall,` · `,L.borrower]})]}),(0,b.jsxs)(`span`,{className:`mel-req mel-fade ${O===w.length?`is-pass`:`is-fail`}`,children:[O===w.length?(0,b.jsx)(o,{size:11,"aria-hidden":!0}):(0,b.jsx)(s,{size:11,"aria-hidden":!0}),`Checks ≤`,I,`d · `,O,`/`,w.length]}),(0,b.jsxs)(`span`,{className:`mel-req mel-fade ${k.length===0?`is-pass`:`is-fail`}`,children:[k.length===0?(0,b.jsx)(o,{size:11,"aria-hidden":!0}):(0,b.jsx)(c,{size:11,"aria-hidden":!0}),`Open excursions · `,k.length]}),(0,b.jsxs)(`span`,{className:`mel-req mel-fade ${M.length===0?`is-pass`:`is-block`}`,children:[M.length===0?(0,b.jsx)(o,{size:11,"aria-hidden":!0}):(0,b.jsx)(a,{size:11,"aria-hidden":!0}),`Grade D · `,M.length,M.length>0?` (${M.map(e=>e.id).join(`, `)})`:``]}),(0,b.jsx)(`div`,{className:`mel-gateAction`,children:P===`requested`?(0,b.jsxs)(m,{type:`supporting`,size:`xsm`,color:`secondary`,hasTabularNumbers:!0,children:[`Requested `,F,` · awaiting registrar countersign (`,z,`)`]}):P===`hold`?(0,b.jsx)(m,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Request on hold — clear the failed requirement to resume`}):(0,b.jsx)(f,{label:`Request movement approval`,variant:`primary`,size:`sm`,icon:(0,b.jsx)(h,{icon:d,size:`sm`}),isDisabled:!N,onClick:G})})]})]}),(0,b.jsxs)(`aside`,{className:`mel-rail`,"aria-label":`Selected object and conservation ledger`,children:[V==null?(0,b.jsxs)(`div`,{className:`mel-emptyRail`,children:[(0,b.jsx)(p,{level:2,children:`No object selected`}),(0,b.jsxs)(m,{type:`supporting`,size:`sm`,color:`secondary`,children:[`Select a tile on the object wall to review its ledger and log a condition check. `,w.length-O,` of `,w.length,` `,`loan-listed objects still need a check inside the `,I,`-day window.`]})]}):(0,b.jsxs)(`div`,{className:`mel-idBlock`,children:[(0,b.jsxs)(`div`,{className:`mel-idTop`,children:[(0,b.jsx)(`span`,{className:`mel-idAcc`,children:V.id}),(0,b.jsx)(q,{grade:V.grade}),V.daysSinceCheck>I?(0,b.jsxs)(`span`,{className:`mel-dueChip`,children:[`check overdue · `,V.daysSinceCheck,`d`]}):null]}),(0,b.jsx)(p,{level:2,maxLines:2,children:V.title}),(0,b.jsxs)(`div`,{className:`mel-idFacts`,children:[(0,b.jsx)(`span`,{className:`mel-idFactLabel`,children:`Maker`}),(0,b.jsxs)(`span`,{className:`mel-idFactValue`,children:[V.maker,`, `,V.dated]}),(0,b.jsx)(`span`,{className:`mel-idFactLabel`,children:`Material`}),(0,b.jsx)(`span`,{className:`mel-idFactValue`,children:V.material}),(0,b.jsx)(`span`,{className:`mel-idFactLabel`,children:`Location`}),(0,b.jsx)(`span`,{className:`mel-idFactValue`,children:de.find(e=>e.id===V.caseId)?.label??V.caseId}),(0,b.jsx)(`span`,{className:`mel-idFactLabel`,children:`Last check`}),(0,b.jsxs)(`span`,{className:`mel-idFactValue`,children:[V.lastChecked,` · `,V.daysSinceCheck,`d ago ·`,` `,B[V.grade].label]})]})]}),V==null?(0,b.jsx)(`div`,{}):(0,b.jsx)(Ee,{object:V,onLogCheck:(e,t,n)=>fe(V.id,e,t,n)},V.id),(0,b.jsxs)(`div`,{className:`mel-ledger`,children:[(0,b.jsxs)(`div`,{className:`mel-ledgerHead`,children:[(0,b.jsx)(`span`,{className:`mel-overline`,children:`Conservation ledger`}),(0,b.jsx)(`span`,{className:`mel-caseMeta`,children:K.length}),V==null?null:(0,b.jsx)(`button`,{type:`button`,className:`mel-ledgerScope mel-fade`,"aria-pressed":_,onClick:()=>v(e=>!e),children:_?`All gallery`:`Only ${V.id}`})]}),(0,b.jsx)(`ul`,{className:`mel-ledgerList`,"aria-label":`Conservation events, newest first`,children:K.length===0?(0,b.jsx)(`li`,{className:`mel-ledgerRow`,children:(0,b.jsxs)(`div`,{className:`mel-ledgerBody`,children:[(0,b.jsx)(`span`,{className:`mel-ledgerKind`,children:`No events yet`}),(0,b.jsx)(`p`,{className:`mel-ledgerNote`,style:{margin:0},children:V==null?`No ledger events.`:`No ledger events for ${V.id}. Log the first condition check above.`})]})}):K.map(e=>(0,b.jsx)(Te,{event:e,isNew:ge(e.id)},e.id))})]})]})]})})})]})}export{Oe as default};