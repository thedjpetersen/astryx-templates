import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./arrow-left-CXqU04ss.js";import{t as i}from"./arrow-right-PtlLYuw7.js";import{a,i as o,w as s}from"./index-BiEvaG1F.js";import{t as c}from"./circle-alert-8irGDbGl.js";import{t as l}from"./rocket-SzEBSJeZ.js";import{t as u}from"./shield-alert-BAjDMSd6.js";import{t as d}from"./user-round-x-DYe4NKOn.js";import{t as f}from"./HStack-Bnspi2EH.js";import{n as p,t as m}from"./LayoutContent-4DYfvdxZ.js";import{t as h}from"./LayoutHeader-DS6zIQuH.js";import{t as g}from"./StackItem-CVY5Ztvv.js";import{t as _}from"./VStack-B_nZLQMl.js";import{t as v}from"./Heading-X3CsN2aJ.js";import{t as y}from"./Text-C8xaQ7M3.js";import{t as b}from"./Avatar-QEA4jvLp.js";import{t as x}from"./Button-CSucl-c8.js";import{t as S}from"./Divider-Be7VdbYD.js";import{t as C}from"./Icon-CfkWeGtN.js";import{t as w}from"./Token-CExtlxSd.js";import{t as T}from"./useMediaQuery-C7ESoUVk.js";var E=e(t(),1),D=n(),O=`light-dark(#E4573D, #FF8C73)`,k=`light-dark(#B93A24, #FF9B85)`,A=`light-dark(rgba(228, 87, 61, 0.16), rgba(255, 140, 115, 0.20))`,ee=`var(--color-data-categorical-green, light-dark(#0B991F, #34C759))`,j=`var(--color-data-categorical-orange, light-dark(#B45309, #FBBF24))`,M=`light-dark(rgba(180, 83, 9, 0.10), rgba(251, 191, 36, 0.16))`,N=`light-dark(#DC2626, #F87171)`,te=`light-dark(rgba(220, 38, 38, 0.08), rgba(248, 113, 113, 0.14))`,P=`light-dark(rgba(60, 60, 67, 0.14), rgba(235, 235, 245, 0.16))`,F=12,I=`var(--font-family-code, ui-monospace, monospace)`,L=`tpl-feature-adoption-cohort`,ne=`
.${L} {
  height: 100dvh;
  width: 100%;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
}
.${L} button {
  font-family: inherit;
}
.${L} .fac-fade {
  transition: background-color 160ms ease, opacity 160ms ease, border-color 160ms ease, color 160ms ease;
}
.${L} .fac-focusable:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
.${L} .fac-row:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .${L} .fac-fade { transition: none; }
}

/* ---- header bar 48px ---------------------------------------------------- */
.${L} .fac-header-bar {
  display: flex;
  align-items: center;
  gap: ${F}px;
  height: 48px;
  padding: 0 ${F}px;
}
.${L} .fac-mono {
  font-family: ${I};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.${L} .fac-section-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${L} .fac-header-stat {
  font-family: ${I};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

/* ---- view root + main column -------------------------------------------- */
.${L} .fac-view-root {
  display: flex;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  position: relative;
}
.${L} .fac-main-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ---- funnel band 184px = 44 headers + 128 svg + 12 pad ------------------- */
.${L} .fac-funnel-band {
  /* Content-sized to exactly 44 + 128 + 12 = 184px; the hairline border
     sits outside the sum so the SVG never loses its last row of pixels. */
  flex-shrink: 0;
  padding: 0 ${F}px ${F}px;
  border-bottom: var(--border-width) solid var(--color-border);
  display: flex;
  flex-direction: column;
}
.${L} .fac-funnel-headers {
  display: flex;
  height: 44px;
  flex-shrink: 0;
}
.${L} .fac-stage-head {
  appearance: none;
  border: none;
  background: transparent;
  flex: 1;
  min-width: 0;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  color: var(--color-text-primary);
  border-radius: var(--radius-container, 8px);
}
.${L} .fac-stage-head[aria-pressed='true'] {
  background-color: var(--color-background-muted);
}
.${L} .fac-stage-count {
  font-family: ${I};
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.${L} .fac-stage-share {
  font-family: ${I};
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
}
.${L} .fac-stage-label {
  font-size: 12px;
  white-space: nowrap;
}
.${L} .fac-funnel-svg-wrap {
  height: 128px;
  flex-shrink: 0;
}

/* ---- toolbar 40px --------------------------------------------------------- */
.${L} .fac-toolbar {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  height: 40px;
  padding: 0 ${F}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  overflow: hidden;
}
.${L} .fac-chip {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  background: var(--color-background);
  font-size: 11px;
  font-family: ${I};
  font-variant-numeric: tabular-nums;
  color: var(--color-text-primary);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.${L} .fac-chip[aria-pressed='true'] {
  border-color: ${k};
  background-color: ${A};
}
.${L} .fac-chip-blocked[aria-pressed='true'] {
  border-color: ${j};
  background-color: ${M};
}

/* ---- account table -------------------------------------------------------- */
.${L} .fac-table-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.${L} .fac-thead {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 ${F}px;
  background-color: var(--color-background);
  border-bottom: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
}
.${L} .fac-row {
  appearance: none;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  width: 100%;
  height: 44px;
  padding: 0 ${F}px 0 0;
  cursor: pointer;
  text-align: left;
  color: var(--color-text-primary);
  border-bottom: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
}
.${L} .fac-row[aria-pressed='true'] {
  background-color: var(--color-background-muted);
}
.${L} .fac-row-accent {
  width: 3px;
  align-self: stretch;
  flex-shrink: 0;
  margin-right: 9px;
}
.${L} .fac-cell-account {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  flex: 1;
  min-width: 140px;
}
.${L} .fac-account-name {
  font-size: 13px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.${L} .fac-cell {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 5px;
}
.${L} .fac-cell-num {
  justify-content: flex-end;
  font-family: ${I};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.${L} .fac-blocker-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  border: var(--border-width) solid ${j};
  background-color: ${M};
  color: ${j};
  font-size: 11px;
  white-space: nowrap;
  max-width: 148px;
  overflow: hidden;
}
.${L} .fac-blocker-chip > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.${L} .fac-blocker-pip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: var(--border-width) solid ${j};
  background-color: ${M};
  color: ${j};
  font-family: ${I};
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

/* ---- footer strip 32px ----------------------------------------------------- */
.${L} .fac-footer-strip {
  display: flex;
  align-items: center;
  gap: ${F}px;
  height: 32px;
  padding: 0 ${F}px;
  border-top: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  overflow: hidden;
}
.${L} .fac-legend-key {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  color: var(--color-text-secondary);
  font-size: 11px;
}

/* ---- aside ------------------------------------------------------------------ */
.${L} .fac-aside {
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: var(--border-width) solid var(--color-border);
  background-color: var(--color-background);
  box-sizing: border-box;
}
.${L} .fac-aside-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 340px;
  z-index: 5;
  box-shadow: var(--shadow-overlay, 0 8px 24px rgba(0, 0, 0, 0.18));
}
.${L} .fac-aside-identity {
  display: flex;
  align-items: center;
  gap: ${F}px;
  height: 64px;
  padding: 0 ${F}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  box-sizing: border-box;
}
.${L} .fac-aside-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${F}px;
}
.${L} .fac-aside-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${F/2}px;
  height: 48px;
  padding: 0 ${F}px;
  border-top: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  box-sizing: border-box;
}
.${L} .fac-metric-row {
  display: flex;
  align-items: center;
  gap: ${F}px;
  min-height: 44px;
  padding: 0 ${F/2}px;
  box-sizing: border-box;
}
.${L} .fac-metric-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  width: 96px;
  flex-shrink: 0;
}
.${L} .fac-stage-path {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 ${F/2}px;
}
.${L} .fac-stage-path-seg {
  flex: 1;
  height: 3px;
  border-radius: 999px;
  background-color: var(--color-border);
}
.${L} .fac-util-track {
  position: relative;
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background-color: ${P};
  overflow: hidden;
}
.${L} .fac-util-fill {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  border-radius: 999px;
}
.${L} .fac-action-panel {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-container, 8px);
  padding: ${F}px;
  display: flex;
  flex-direction: column;
  gap: ${F/2}px;
}
.${L} .fac-refusal {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: ${F/2}px;
  border-radius: var(--radius-container, 8px);
  background-color: ${te};
  color: ${N};
  font-size: 12px;
}
.${L} .fac-blocker-row {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  min-height: 40px;
  padding: 0 ${F/2}px;
}
.${L} .fac-log-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 0;
}
.${L} .fac-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${F/2}px;
  padding: 24px;
  text-align: center;
}
.${L} .fac-visually-hidden {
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

/* ---- 390px embed iframe (viewport queries DO fire there) ------------------- */
@media (max-width: 720px) {
  .${L} .fac-cell-arr { display: none; }
  .${L} .fac-stage-share { display: none; }
  .${L} .fac-stage-label { font-size: 10px; }
  .${L} .fac-aside-overlay { width: min(340px, 100vw); }
  .${L} .fac-header-stat { display: none; }
}
`,R=[{id:`invited`,label:`Invited`,short:`INV`,definition:`Beta access granted, nothing published yet`},{id:`activated`,label:`Activated`,short:`ACT`,definition:`First automation published and run`},{id:`habitual`,label:`Habitual`,short:`HAB`,definition:`4+ runs per week for 4 consecutive weeks`},{id:`expanded`,label:`Expanded`,short:`EXP`,definition:`Add-on seats purchased on an expansion order`}],z={invited:0,activated:1,habitual:2,expanded:3},B=4,V=4,H=.8,U={mara:{name:`Mara Ellison`,role:`Growth PM`,initials:`ME`},jonah:{name:`Jonah Reyes`,role:`CSM`},priya:{name:`Priya Natarajan`,role:`CSM`},sam:{name:`Sam Whitcomb`,role:`CSM`}},re=`9 Jul 2026 · 15:04`,W={"BLK-11":{id:`BLK-11`,kind:`technical`,label:`SSO SAML misconfig`,detail:`SAML assertion rejects the Automation Studio audience URI; their IdP admin has the corrected metadata but has not redeployed.`},"BLK-14":{id:`BLK-14`,kind:`security`,label:`Security review pending`,detail:`Legal ops will not enable outbound webhooks until the vendor security questionnaire clears their review board (meets Tuesdays).`},"BLK-17":{id:`BLK-17`,kind:`champion`,label:`Champion departed`,detail:`Admin owner left the company 26 Jun; no replacement admin has accepted the workspace-owner invite yet.`}},ie=[{id:`ACC-1401`,name:`Northwind Logistics`,tier:`Growth`,stage:`invited`,arrDisplay:`$96K`,arrK:96,seatsUsed:18,seatsLicensed:40,automationsPublished:1,weeklyRuns:[0,0,0,1,0,2,1,0],lastActivity:`6 Jul 2026`,csm:U.jonah.name,champion:`Dee Halvorsen`,blockers:[W[`BLK-11`]],activity:[{stamp:`22 Jun 2026 · 10:12`,actor:U.jonah.name,text:`Beta access granted; kickoff call booked.`},{stamp:`30 Jun 2026 · 16:40`,actor:U.jonah.name,text:`First automation published, but SSO blocks the run scheduler for non-admin users. Raised BLK-11.`},{stamp:`6 Jul 2026 · 09:05`,actor:`Cohora`,text:`Usage ping: 1 manual run this week, scheduler still gated.`}]},{id:`ACC-1379`,name:`Halcyon Credit Union`,tier:`Enterprise`,stage:`invited`,arrDisplay:`$132K`,arrK:132,seatsUsed:44,seatsLicensed:120,automationsPublished:0,weeklyRuns:[0,0,1,0,0,0,1,1],lastActivity:`3 Jul 2026`,csm:U.priya.name,champion:`Marcus Oyelaran`,blockers:[],activity:[{stamp:`15 Jun 2026 · 11:00`,actor:U.priya.name,text:`Invited to the Q3 cohort; champion wants a sandbox walkthrough before publishing anything.`},{stamp:`3 Jul 2026 · 14:22`,actor:U.priya.name,text:`Walkthrough done. Drafting a loan-doc routing automation, not yet published.`}]},{id:`ACC-1412`,name:`Bluepeak Manufacturing Cooperative of Saskatchewan`,tier:`Growth`,stage:`invited`,arrDisplay:`$84K`,arrK:84,seatsUsed:9,seatsLicensed:35,automationsPublished:0,weeklyRuns:[0,0,0,0,0,0,0,0],lastActivity:`18 Jun 2026`,csm:U.sam.name,champion:`Renate Kowalczyk`,blockers:[],activity:[{stamp:`18 Jun 2026 · 13:30`,actor:U.sam.name,text:`Access granted at renewal. No logins since the kickoff email; flagged for a re-engagement sequence.`}]},{id:`ACC-1355`,name:`Veritable Insurance Group`,tier:`Enterprise`,stage:`invited`,arrDisplay:`$210K`,arrK:210,seatsUsed:82,seatsLicensed:150,automationsPublished:1,weeklyRuns:[0,0,0,0,1,2,2,3],lastActivity:`8 Jul 2026`,csm:U.priya.name,champion:`Ines Fabbri`,blockers:[],activity:[{stamp:`11 Jun 2026 · 09:15`,actor:U.priya.name,text:`Invited; claims-intake team is the target squad.`},{stamp:`2 Jul 2026 · 15:48`,actor:`Cohora`,text:`First automation published: "FNOL intake triage". 3 runs last week.`},{stamp:`8 Jul 2026 · 10:02`,actor:U.priya.name,text:`Champion confirms the triage flow is in daily use — ready for activation verification.`}]},{id:`ACC-1420`,name:`Orbital Freight`,tier:`Growth`,stage:`invited`,arrDisplay:`$58K`,arrK:58,seatsUsed:12,seatsLicensed:20,automationsPublished:0,weeklyRuns:[0,1,0,0,1,0,0,1],lastActivity:`30 Jun 2026`,csm:U.jonah.name,champion:`Theo Brandt`,blockers:[],activity:[{stamp:`30 Jun 2026 · 11:55`,actor:U.jonah.name,text:`Champion exploring templates; wants the carrier-update recipe we shipped in June.`}]},{id:`ACC-1288`,name:`Helix Biosystems`,tier:`Enterprise`,stage:`activated`,arrDisplay:`$176K`,arrK:176,seatsUsed:61,seatsLicensed:80,automationsPublished:4,weeklyRuns:[0,2,4,5,6,5,7,6],lastActivity:`8 Jul 2026`,csm:U.priya.name,champion:`Dr. Lena Okafor`,blockers:[],activity:[{stamp:`26 May 2026 · 10:30`,actor:`Cohora`,text:`Activation: "Sample-batch QC alerts" published and run.`},{stamp:`23 Jun 2026 · 09:12`,actor:U.priya.name,text:`Lab ops added three more automations; runs holding above threshold four weeks straight.`},{stamp:`8 Jul 2026 · 08:44`,actor:`Cohora`,text:`Habit signal: 6 runs last week, 4-week streak intact.`}]},{id:`ACC-1307`,name:`Cinder Analytics`,tier:`Growth`,stage:`activated`,arrDisplay:`$64K`,arrK:64,seatsUsed:14,seatsLicensed:25,automationsPublished:2,weeklyRuns:[0,1,2,3,5,2,4,3],lastActivity:`7 Jul 2026`,csm:U.sam.name,champion:`Beatriz Lunde`,blockers:[],activity:[{stamp:`9 Jun 2026 · 14:20`,actor:`Cohora`,text:`Activation: "Weekly churn digest" published.`},{stamp:`7 Jul 2026 · 17:01`,actor:U.sam.name,text:`Usage is spiky — runs dip whenever their data-refresh job slips. Not habit-eligible yet.`}]},{id:`ACC-1264`,name:`Marlowe & Voss LLP`,tier:`Growth`,stage:`activated`,arrDisplay:`$88K`,arrK:88,seatsUsed:22,seatsLicensed:30,automationsPublished:3,weeklyRuns:[1,2,3,4,4,3,5,4],lastActivity:`6 Jul 2026`,csm:U.jonah.name,champion:`Gideon Marlowe`,blockers:[W[`BLK-14`]],activity:[{stamp:`2 Jun 2026 · 09:40`,actor:`Cohora`,text:`Activation: "Matter-intake conflict check" published.`},{stamp:`24 Jun 2026 · 12:15`,actor:U.jonah.name,text:`Webhook automations blocked pending the security review board — raised BLK-14.`}]},{id:`ACC-1332`,name:`Copperline Energy`,tier:`Enterprise`,stage:`activated`,arrDisplay:`$142K`,arrK:142,seatsUsed:47,seatsLicensed:90,automationsPublished:5,weeklyRuns:[1,3,4,4,5,6,4,5],lastActivity:`9 Jul 2026`,csm:U.priya.name,champion:`Anya Petrenko`,blockers:[],activity:[{stamp:`19 May 2026 · 15:00`,actor:`Cohora`,text:`Activation: "Outage-ticket escalation" published.`},{stamp:`9 Jul 2026 · 07:58`,actor:`Cohora`,text:`Habit signal: 4-week streak at or above 4 runs/week.`}]},{id:`ACC-1298`,name:`Atlas Parcel`,tier:`Growth`,stage:`activated`,arrDisplay:`$120K`,arrK:120,seatsUsed:33,seatsLicensed:50,automationsPublished:3,weeklyRuns:[0,1,3,4,4,5,5,4],lastActivity:`8 Jul 2026`,csm:U.sam.name,champion:`Kofi Mensah`,blockers:[],activity:[{stamp:`3 Jun 2026 · 10:05`,actor:`Cohora`,text:`Activation: "Failed-delivery rebook" published.`},{stamp:`8 Jul 2026 · 16:30`,actor:U.sam.name,text:`Depot leads asking for run quotas — good habit signal, watch seat counts.`}]},{id:`ACC-1341`,name:`Fernbrook Health`,tier:`Enterprise`,stage:`activated`,arrDisplay:`$154K`,arrK:154,seatsUsed:58,seatsLicensed:110,automationsPublished:2,weeklyRuns:[0,2,3,3,4,5,6,5],lastActivity:`7 Jul 2026`,csm:U.jonah.name,champion:`Sana Qureshi`,blockers:[],activity:[{stamp:`10 Jun 2026 · 13:45`,actor:`Cohora`,text:`Activation: "Referral fax-to-task" published.`},{stamp:`7 Jul 2026 · 11:20`,actor:U.jonah.name,text:`Clinic ops runs it every intake shift now; four straight weeks above threshold.`}]},{id:`ACC-1150`,name:`Quill Commerce`,tier:`Growth`,stage:`habitual`,arrDisplay:`$98K`,arrK:98,seatsUsed:31,seatsLicensed:60,automationsPublished:7,weeklyRuns:[4,5,5,6,5,7,6,6],lastActivity:`9 Jul 2026`,csm:U.sam.name,champion:`Yuki Tanaka`,blockers:[],activity:[{stamp:`28 Apr 2026 · 09:00`,actor:`Cohora`,text:`Promoted to Habitual — 4-week streak confirmed.`},{stamp:`9 Jul 2026 · 08:15`,actor:U.sam.name,text:`Utilization at 52% — not enough seat pressure to log expansion yet.`}]},{id:`ACC-1177`,name:`Trellis HR`,tier:`Growth`,stage:`habitual`,arrDisplay:`$112K`,arrK:112,seatsUsed:39,seatsLicensed:45,automationsPublished:6,weeklyRuns:[5,6,4,5,6,5,4,4],lastActivity:`2 Jul 2026`,csm:U.jonah.name,blockers:[W[`BLK-17`]],activity:[{stamp:`12 May 2026 · 10:10`,actor:`Cohora`,text:`Promoted to Habitual — onboarding-packet automations run daily.`},{stamp:`26 Jun 2026 · 17:55`,actor:U.jonah.name,text:`Champion resigned. Workspace-owner invite pending with the HRIS lead — raised BLK-17.`}]},{id:`ACC-1189`,name:`Saltbox Media`,tier:`Growth`,stage:`habitual`,arrDisplay:`$76K`,arrK:76,seatsUsed:24,seatsLicensed:25,automationsPublished:9,weeklyRuns:[4,4,6,7,8,7,9,8],lastActivity:`9 Jul 2026`,csm:U.priya.name,champion:`Callum Reid`,blockers:[],activity:[{stamp:`5 May 2026 · 12:00`,actor:`Cohora`,text:`Promoted to Habitual — ad-trafficking flows run before every campaign.`},{stamp:`9 Jul 2026 · 09:40`,actor:U.priya.name,text:`24 of 25 seats in use; champion asked for add-on pricing. Expansion-ready.`}]},{id:`ACC-1203`,name:`Ironvale Robotics`,tier:`Enterprise`,stage:`habitual`,arrDisplay:`$187K`,arrK:187,seatsUsed:46,seatsLicensed:48,automationsPublished:11,weeklyRuns:[5,5,6,6,7,8,7,9],lastActivity:`8 Jul 2026`,csm:U.priya.name,champion:`Hannele Virtanen`,blockers:[],activity:[{stamp:`21 Apr 2026 · 14:30`,actor:`Cohora`,text:`Promoted to Habitual — factory-floor exception routing.`},{stamp:`8 Jul 2026 · 13:05`,actor:U.priya.name,text:`Procurement pre-approved a 24-seat add-on; waiting on our order log.`}]},{id:`ACC-1042`,name:`Summit Ledger`,tier:`Enterprise`,stage:`expanded`,arrDisplay:`$205K`,arrK:205,seatsUsed:128,seatsLicensed:140,automationsPublished:14,weeklyRuns:[6,7,7,8,8,9,8,9],lastActivity:`9 Jul 2026`,csm:U.jonah.name,champion:`Rosa Delgado`,blockers:[],expansionOrderId:`EXP-3012`,activity:[{stamp:`17 Mar 2026 · 09:30`,actor:`Cohora`,text:`Expansion order EXP-3012 logged: +40 seats at renewal.`},{stamp:`9 Jul 2026 · 07:12`,actor:`Cohora`,text:`Close-books automations ran 9 times last week — cohort high.`}]},{id:`ACC-1018`,name:`Pacifica Rail`,tier:`Enterprise`,stage:`expanded`,arrDisplay:`$240K`,arrK:240,seatsUsed:190,seatsLicensed:220,automationsPublished:17,weeklyRuns:[7,7,8,7,9,8,9,8],lastActivity:`8 Jul 2026`,csm:U.priya.name,champion:`Owen Nakagawa`,blockers:[],expansionOrderId:`EXP-3027`,activity:[{stamp:`2 Apr 2026 · 11:45`,actor:`Cohora`,text:`Expansion order EXP-3027 logged: +80 seats for the dispatch division.`},{stamp:`8 Jul 2026 · 15:20`,actor:U.priya.name,text:`Reference call recorded for the Q3 cohort webinar.`}]},{id:`ACC-1096`,name:`Davenport Retail Group`,tier:`Growth`,stage:`expanded`,arrDisplay:`$158K`,arrK:158,seatsUsed:71,seatsLicensed:85,automationsPublished:12,weeklyRuns:[5,6,6,7,7,8,7,8],lastActivity:`7 Jul 2026`,csm:U.sam.name,champion:`Imani Walker`,blockers:[],expansionOrderId:`EXP-3033`,activity:[{stamp:`19 May 2026 · 16:10`,actor:`Cohora`,text:`Expansion order EXP-3033 logged: +25 seats across store ops.`},{stamp:`7 Jul 2026 · 10:38`,actor:U.sam.name,text:`Planogram-reset automation now templated for all regions.`}]}],ae=3041,oe={invited:{label:`Verify activation`,toStage:`activated`},activated:{label:`Promote to Habitual`,toStage:`habitual`},habitual:{label:`Log expansion order`,toStage:`expanded`},expanded:null};function G(e){return e.weeklyRuns.slice(-4).filter(e=>e<B).length}function K(e){return e.seatsLicensed===0?0:e.seatsUsed/e.seatsLicensed}function se(e){if(e.blockers.length>0){let t=e.blockers[0];return`Open blocker ${t.id} — ${t.label}. Resolve it before advancing.`}switch(e.stage){case`invited`:return e.automationsPublished>=1?null:`No automation published yet — activation requires at least one published automation.`;case`activated`:{let t=G(e);return t===0?null:`${t} of the last ${V} weeks fell below the ${B}-run habit threshold.`}case`habitual`:{let t=K(e);return t>=H?null:`Seat utilization ${Math.round(t*100)}% is under the ${Math.round(H*100)}% expansion signal.`}case`expanded`:return`Already at the final stage.`}}function ce(e){let[t,n]=(0,E.useState)(0);return(0,E.useEffect)(()=>{let t=e.current;if(t==null)return;let r=new ResizeObserver(e=>{let t=e[0]?.contentRect;t!=null&&n(t.width)});return r.observe(t),()=>r.disconnect()},[e]),t}function le(){return(0,D.jsxs)(`svg`,{width:24,height:24,viewBox:`0 0 24 24`,"aria-hidden":!0,style:{flexShrink:0},children:[(0,D.jsx)(`path`,{d:`M3 5h18l-4 5H7L3 5z`,fill:O,opacity:.45}),(0,D.jsx)(`path`,{d:`M7 11h10l-3 4h-4l-3-4z`,fill:O,opacity:.75}),(0,D.jsx)(`circle`,{cx:12,cy:19,r:2.2,fill:O})]})}function q({stage:e,size:t=14}){let n=`currentColor`,r=t/2,i=t*.28;return(0,D.jsxs)(`svg`,{width:t,height:t,viewBox:`0 0 ${t} ${t}`,"aria-hidden":!0,style:{flexShrink:0},children:[e===`invited`?(0,D.jsx)(`circle`,{cx:r,cy:r,r:i,fill:`none`,stroke:n,strokeWidth:1.5}):null,e===`activated`?(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(`circle`,{cx:r,cy:r,r:i,fill:`none`,stroke:n,strokeWidth:1.5}),(0,D.jsx)(`path`,{d:`M ${r} ${r-i} A ${i} ${i} 0 0 1 ${r} ${r+i} Z`,fill:n})]}):null,e===`habitual`?(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(`circle`,{cx:r,cy:r,r:i,fill:n}),(0,D.jsx)(`circle`,{cx:r,cy:r,r:i+2.5,fill:`none`,stroke:n,strokeWidth:1})]}):null,e===`expanded`?(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(`circle`,{cx:r,cy:r,r:i,fill:n}),[0,90,180,270].map(e=>(0,D.jsx)(`line`,{x1:r,y1:r-i-1.5,x2:r,y2:r-i-3.5,stroke:n,strokeWidth:1.5,transform:`rotate(${e} ${r} ${r})`},e))]}):null]})}var ue=10;function J({runs:e,width:t,ariaLabel:n}){let r=t/(e.length-1),i=e=>18-e/ue*16,a=e.map((e,t)=>`${(t*r).toFixed(1)},${i(e).toFixed(1)}`).join(` `),o=e.every(e=>e===0),s=i(B);return(0,D.jsxs)(`svg`,{width:t,height:20,viewBox:`0 0 ${t} 20`,role:`img`,"aria-label":n,children:[(0,D.jsx)(`line`,{x1:0,y1:s,x2:t,y2:s,stroke:P,strokeWidth:1,strokeDasharray:`3 3`}),o?(0,D.jsx)(`line`,{x1:0,y1:18,x2:t,y2:18,stroke:`var(--color-border)`,strokeWidth:1.5}):(0,D.jsx)(`polyline`,{points:a,fill:`none`,stroke:O,strokeWidth:1.5,strokeLinejoin:`round`})]})}var Y=128,X=6,Z=6;function de({counts:e,total:t,width:n,activeStages:r,onToggleStage:i}){let a=R.map((t,n)=>R.slice(n).reduce((t,n)=>t+e[n.id],0)),o=n/R.length,s=Y/2,c=r.size>0;return(0,D.jsxs)(`div`,{className:`fac-funnel-band`,children:[(0,D.jsx)(`div`,{className:`fac-funnel-headers`,role:`group`,"aria-label":`Adoption stages — click to filter the table`,children:R.map(n=>{let a=r.has(n.id),o=t===0?0:Math.round(e[n.id]/t*100);return(0,D.jsxs)(`button`,{type:`button`,className:`fac-stage-head fac-focusable fac-fade`,"aria-pressed":a,"aria-label":`${n.label}: ${e[n.id]} accounts, ${o}% of cohort. ${a?`Filtering table — press to clear.`:`Press to filter the table to this stage.`}`,onClick:()=>i(n.id),children:[(0,D.jsx)(`span`,{style:{color:k,display:`inline-flex`},children:(0,D.jsx)(q,{stage:n.id})}),(0,D.jsx)(`span`,{className:`fac-stage-label`,children:n.label}),(0,D.jsx)(`span`,{className:`fac-stage-count`,children:e[n.id]}),(0,D.jsxs)(`span`,{className:`fac-stage-share`,children:[o,`%`]})]},n.id)})}),(0,D.jsx)(`div`,{className:`fac-funnel-svg-wrap`,children:n>0?(0,D.jsxs)(`svg`,{width:n,height:Y,viewBox:`0 0 ${n} ${Y}`,"aria-hidden":!0,children:[R.slice(0,-1).map((e,t)=>{let n=o*t+o/2+Z/2,i=o*(t+1)+o/2-Z/2,l=a[t]*X,u=a[t+1]*X,d=(n+i)/2,f=`M ${n} ${s-l/2} C ${d} ${s-l/2}, ${d} ${s-u/2}, ${i} ${s-u/2}`,p=`L ${i} ${s+u/2} C ${d} ${s+u/2}, ${d} ${s+l/2}, ${n} ${s+l/2} Z`,m=a[t]-a[t+1],h=c&&!r.has(e.id)&&!r.has(R[t+1].id);return(0,D.jsxs)(`g`,{className:`fac-fade`,opacity:h?.3:1,children:[(0,D.jsx)(`path`,{d:`${f} ${p}`,fill:A}),m>0?(0,D.jsx)(`text`,{x:d,y:s+l/2+14,textAnchor:`middle`,fontSize:10,fontFamily:`var(--font-family-code, ui-monospace, monospace)`,fill:`var(--color-text-secondary)`,children:`−${m} held at ${e.label.toLowerCase()}`}):null]},e.id)}),R.map((e,t)=>{let n=o*t+o/2-Z/2,i=Math.max(a[t]*X,4),l=c&&!r.has(e.id);return(0,D.jsxs)(`g`,{className:`fac-fade`,opacity:l?.3:1,children:[(0,D.jsx)(`rect`,{x:n,y:s-i/2,width:Z,height:i,rx:2,fill:O}),(0,D.jsx)(`text`,{x:n+Z/2,y:s-i/2-5,textAnchor:`middle`,fontSize:10,fontFamily:`var(--font-family-code, ui-monospace, monospace)`,fill:`var(--color-text-secondary)`,children:`≥${e.short} ${a[t]}`})]},e.id)})]}):null})]})}var fe={technical:a,security:u,champion:d};function Q({account:e,isSelected:t,geometry:n,onSelect:r,rowRef:i}){let a=R[z[e.stage]],o=K(e);return(0,D.jsxs)(`button`,{type:`button`,ref:i,className:`fac-row fac-fade`,"aria-pressed":t,"aria-label":`${e.name}, ${a.label}, ${e.arrDisplay} ARR${e.blockers.length>0?`, ${e.blockers.length} open blocker${e.blockers.length>1?`s`:``}`:``}`,onClick:r,children:[(0,D.jsx)(`span`,{className:`fac-row-accent`,style:{backgroundColor:t?O:`transparent`},"aria-hidden":!0}),(0,D.jsxs)(`span`,{className:`fac-cell-account`,children:[(0,D.jsx)(`span`,{className:`fac-mono`,style:{color:`var(--color-text-secondary)`},children:e.id}),(0,D.jsx)(`span`,{className:`fac-account-name`,children:e.name}),(0,D.jsx)(`span`,{style:{flexShrink:0},children:(0,D.jsx)(w,{size:`sm`,color:`default`,label:e.tier})})]}),(0,D.jsx)(`span`,{className:`fac-cell fac-cell-num fac-cell-arr`,style:{width:64},children:e.arrDisplay}),n.showSeats?(0,D.jsxs)(`span`,{className:`fac-cell fac-cell-num`,style:{width:84,color:o>=H?void 0:`var(--color-text-secondary)`},children:[e.seatsUsed,`/`,e.seatsLicensed]}):null,n.showSpark?(0,D.jsx)(`span`,{className:`fac-cell`,style:{width:n.sparkW+F},children:(0,D.jsx)(J,{runs:e.weeklyRuns,width:n.sparkW,ariaLabel:`Weekly runs, last 8 weeks: ${e.weeklyRuns.join(`, `)}`})}):null,(0,D.jsxs)(`span`,{className:`fac-cell`,style:{width:104,color:k},children:[(0,D.jsx)(q,{stage:e.stage}),(0,D.jsx)(`span`,{style:{fontSize:12,color:`var(--color-text-primary)`},children:a.label})]}),(0,D.jsx)(`span`,{className:`fac-cell`,style:{width:n.compactBlockers?28:160},children:e.blockers.length===0?(0,D.jsx)(`span`,{style:{fontSize:11,color:`var(--color-text-secondary)`},"aria-hidden":!0,children:`—`}):n.compactBlockers?(0,D.jsx)(`span`,{className:`fac-blocker-pip`,"aria-label":`${e.blockers.length} open blockers`,children:e.blockers.length}):(0,D.jsxs)(`span`,{className:`fac-blocker-chip`,children:[(0,D.jsx)(C,{icon:fe[e.blockers[0].kind],size:`xsm`,color:`inherit`}),(0,D.jsx)(`span`,{children:e.blockers[0].label})]})}),n.showLastActivity?(0,D.jsx)(`span`,{className:`fac-cell fac-cell-num`,style:{width:82,color:`var(--color-text-secondary)`},children:e.lastActivity}):null]})}function pe({accounts:e,selectedId:t,geometry:n,onSelect:r,rowRefs:i,emptyReason:a}){let o=e=>t=>{let n=i.current;n!=null&&(t==null?n.delete(e):n.set(e,t))};return(0,D.jsxs)(`div`,{className:`fac-table-scroll`,children:[(0,D.jsxs)(`div`,{className:`fac-thead`,"aria-hidden":!0,children:[(0,D.jsx)(`span`,{className:`fac-section-label`,style:{flex:1,paddingLeft:F},children:`Account`}),(0,D.jsx)(`span`,{className:`fac-section-label fac-cell-arr`,style:{width:64,textAlign:`right`},children:`ARR`}),n.showSeats?(0,D.jsx)(`span`,{className:`fac-section-label`,style:{width:84,textAlign:`right`},children:`Seats`}):null,n.showSpark?(0,D.jsx)(`span`,{className:`fac-section-label`,style:{width:n.sparkW+F},children:`Runs · 8w`}):null,(0,D.jsx)(`span`,{className:`fac-section-label`,style:{width:104},children:`Stage`}),(0,D.jsx)(`span`,{className:`fac-section-label`,style:{width:n.compactBlockers?28:160},children:n.compactBlockers?`Blk`:`Blockers`}),n.showLastActivity?(0,D.jsx)(`span`,{className:`fac-section-label`,style:{width:82},children:`Last seen`}):null]}),e.length===0&&a!=null?(0,D.jsxs)(`div`,{className:`fac-empty`,children:[(0,D.jsx)(C,{icon:c,size:`lg`,color:`secondary`}),(0,D.jsx)(v,{level:2,children:`No accounts match`}),(0,D.jsx)(y,{type:`supporting`,size:`sm`,color:`secondary`,children:a})]}):e.map(e=>(0,D.jsx)(Q,{account:e,isSelected:t===e.id,geometry:n,onSelect:()=>r(e.id),rowRef:o(e.id)},e.id))]})}function me({accounts:e}){let t=e.reduce((e,t)=>e+t.arrK,0),n=e.filter(e=>e.stage===`expanded`).reduce((e,t)=>e+t.arrK,0);return(0,D.jsxs)(`div`,{className:`fac-footer-strip`,children:[R.map(e=>(0,D.jsxs)(`span`,{className:`fac-legend-key`,children:[(0,D.jsx)(`span`,{style:{color:k,display:`inline-flex`},children:(0,D.jsx)(q,{stage:e.id,size:12})}),e.label]},e.id)),(0,D.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,D.jsx)(`span`,{className:`fac-mono`,style:{color:`var(--color-text-secondary)`},children:`Cohort ARR $${(t/1e3).toFixed(2)}M · Expanded $${n}K`})]})}function $({label:e,children:t}){return(0,D.jsxs)(`div`,{className:`fac-metric-row`,children:[(0,D.jsx)(`span`,{className:`fac-metric-label`,children:e}),(0,D.jsx)(g,{size:`fill`,children:t})]})}function he({account:e,isOverlay:t,refusalNote:n,sparkW:a,onClose:u,onAdvance:d,onRegress:p,onResolveBlocker:m}){if(e==null)return(0,D.jsxs)(`div`,{className:`fac-empty`,children:[(0,D.jsx)(C,{icon:l,size:`lg`,color:`secondary`}),(0,D.jsx)(v,{level:2,children:`No account selected`}),(0,D.jsx)(y,{type:`supporting`,size:`sm`,color:`secondary`,children:`Select a table row to review its lifecycle`})]});let h=z[e.stage],b=oe[e.stage],T=se(e),E=K(e),M=Math.round(E*100),N=G(e);return(0,D.jsxs)(D.Fragment,{children:[(0,D.jsxs)(`div`,{className:`fac-aside-identity`,children:[(0,D.jsx)(g,{size:`fill`,children:(0,D.jsxs)(_,{gap:0,children:[(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(`span`,{className:`fac-mono`,style:{color:`var(--color-text-secondary)`},children:e.id}),(0,D.jsx)(`span`,{style:{flexShrink:0},children:(0,D.jsx)(w,{size:`sm`,color:`default`,label:e.tier})}),e.expansionOrderId==null?null:(0,D.jsx)(`span`,{style:{flexShrink:0},children:(0,D.jsx)(w,{size:`sm`,color:`green`,label:e.expansionOrderId})})]}),(0,D.jsx)(v,{level:2,maxLines:1,children:e.name})]})}),t?(0,D.jsx)(x,{label:`Close account panel`,isIconOnly:!0,variant:`ghost`,size:`sm`,icon:(0,D.jsx)(C,{icon:o,size:`sm`}),onClick:u}):null]}),(0,D.jsx)(`div`,{className:`fac-aside-scroll`,children:(0,D.jsxs)(_,{gap:3,children:[(0,D.jsxs)(_,{gap:1,children:[(0,D.jsx)(`span`,{className:`fac-section-label`,children:`Adoption stage`}),(0,D.jsx)(`div`,{className:`fac-stage-path`,"aria-label":`Stage ${h+1} of ${R.length}: ${R[h].label}`,children:R.map((e,t)=>(0,D.jsxs)(_,{gap:1,style:{flex:1},children:[(0,D.jsx)(`span`,{className:`fac-stage-path-seg fac-fade`,style:t<=h?{backgroundColor:O}:void 0}),(0,D.jsx)(y,{type:`supporting`,size:`xsm`,color:t===h?`primary`:`secondary`,children:e.short})]},e.id))}),(0,D.jsx)(y,{type:`supporting`,size:`xsm`,color:`secondary`,children:R[h].definition})]}),(0,D.jsx)(S,{}),(0,D.jsxs)(_,{gap:0,children:[(0,D.jsx)($,{label:`ARR`,children:(0,D.jsxs)(y,{type:`body`,size:`sm`,hasTabularNumbers:!0,children:[e.arrDisplay,` · CSM `,e.csm]})}),(0,D.jsx)($,{label:`Seats`,children:(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(`span`,{className:`fac-mono`,children:`${e.seatsUsed}/${e.seatsLicensed}`}),(0,D.jsx)(`span`,{className:`fac-util-track`,"aria-label":`Seat utilization ${M}%`,children:(0,D.jsx)(`span`,{className:`fac-util-fill fac-fade`,style:{width:`${Math.min(M,100)}%`,backgroundColor:E>=H?ee:O}})}),(0,D.jsxs)(`span`,{className:`fac-mono`,style:{color:`var(--color-text-secondary)`},children:[M,`%`]})]})}),(0,D.jsx)($,{label:`Automations`,children:(0,D.jsxs)(y,{type:`body`,size:`sm`,hasTabularNumbers:!0,children:[e.automationsPublished,` published`]})}),(0,D.jsx)($,{label:`Runs · 8w`,children:(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(J,{runs:e.weeklyRuns,width:a,ariaLabel:`Weekly runs, last 8 weeks: ${e.weeklyRuns.join(`, `)}`}),(0,D.jsx)(y,{type:`supporting`,size:`xsm`,color:`secondary`,hasTabularNumbers:!0,children:N===0?`habit streak ${V}w`:`${N}/${V}w below ${B}`})]})}),(0,D.jsx)($,{label:`Champion`,children:e.champion==null?(0,D.jsx)(y,{type:`supporting`,size:`sm`,color:`secondary`,children:`None — workspace-owner invite pending`}):(0,D.jsx)(y,{type:`body`,size:`sm`,children:e.champion})})]}),(0,D.jsx)(S,{}),e.blockers.length>0?(0,D.jsxs)(_,{gap:1,children:[(0,D.jsx)(`span`,{className:`fac-section-label`,children:`Open blockers`}),e.blockers.map(t=>(0,D.jsxs)(`div`,{className:`fac-blocker-row`,children:[(0,D.jsx)(`span`,{style:{color:j,display:`inline-flex`,flexShrink:0},children:(0,D.jsx)(C,{icon:fe[t.kind],size:`sm`,color:`inherit`})}),(0,D.jsx)(g,{size:`fill`,children:(0,D.jsxs)(_,{gap:0,children:[(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(`span`,{className:`fac-mono`,children:t.id}),(0,D.jsx)(y,{type:`label`,size:`xsm`,children:t.label})]}),(0,D.jsx)(y,{type:`supporting`,size:`xsm`,color:`secondary`,children:t.detail})]})}),(0,D.jsx)(x,{label:`Resolve`,variant:`secondary`,size:`sm`,onClick:()=>m(e.id,t.id)})]},t.id)),(0,D.jsx)(S,{})]}):null,(0,D.jsxs)(`div`,{className:`fac-action-panel`,style:T==null&&b!=null?{borderColor:k,backgroundColor:A}:void 0,children:[(0,D.jsx)(`span`,{className:`fac-section-label`,children:`Lifecycle action`}),b==null?(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(C,{icon:s,size:`sm`,color:`secondary`}),(0,D.jsxs)(y,{type:`supporting`,size:`sm`,color:`secondary`,children:[`Final stage — expansion order `,e.expansionOrderId??`—`,` on file.`]})]}):(0,D.jsxs)(D.Fragment,{children:[(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(x,{label:b.label,variant:`primary`,size:`sm`,icon:(0,D.jsx)(C,{icon:i,size:`sm`}),isDisabled:T!=null,onClick:()=>d(e.id)}),(0,D.jsxs)(y,{type:`supporting`,size:`xsm`,color:`secondary`,children:[`→ `,R[z[b.toStage]].label]})]}),T==null?(0,D.jsxs)(y,{type:`supporting`,size:`xsm`,color:`secondary`,children:[`Eligible — all gates for `,R[z[b.toStage]].label.toLowerCase(),` pass.`]}):(0,D.jsxs)(`div`,{className:`fac-refusal`,role:`note`,children:[(0,D.jsx)(C,{icon:c,size:`xsm`,color:`inherit`}),(0,D.jsx)(`span`,{children:T})]})]}),n==null?null:(0,D.jsxs)(`div`,{className:`fac-refusal`,role:`alert`,children:[(0,D.jsx)(C,{icon:c,size:`xsm`,color:`inherit`}),(0,D.jsx)(`span`,{children:n})]}),h>0?(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(x,{label:`Regress one stage`,variant:`ghost`,size:`sm`,icon:(0,D.jsx)(C,{icon:r,size:`sm`}),onClick:()=>p(e.id)}),(0,D.jsx)(y,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Correction — logs to the account.`})]}):null]}),(0,D.jsxs)(_,{gap:1,children:[(0,D.jsx)(`span`,{className:`fac-section-label`,children:`Activity`}),(0,D.jsx)(`div`,{role:`log`,"aria-label":`${e.name} activity`,children:[...e.activity].reverse().map((e,t)=>(0,D.jsxs)(`div`,{className:`fac-log-row`,children:[(0,D.jsxs)(f,{gap:2,vAlign:`center`,children:[(0,D.jsx)(y,{type:`label`,size:`xsm`,children:e.actor}),(0,D.jsx)(`span`,{className:`fac-mono`,style:{fontSize:11,color:`var(--color-text-secondary)`},children:e.stamp})]}),(0,D.jsx)(y,{type:`body`,size:`sm`,children:e.text})]},`${e.stamp}-${t}`))})]})]})}),(0,D.jsx)(`div`,{className:`fac-aside-footer`,children:(0,D.jsxs)(y,{type:`supporting`,size:`xsm`,color:`secondary`,children:[`Q3 cohort · `,U.mara.name]})})]})}function ge(e){return e instanceof HTMLElement&&(e.tagName===`INPUT`||e.tagName===`TEXTAREA`||e.isContentEditable)}function _e(e){let t={invited:0,activated:0,habitual:0,expanded:0};for(let n of e)t[n.stage]+=1;return t}function ve(){let e=(0,E.useRef)(null),t=ce(e),n=T(`(max-width: 1279px)`),r=T(`(max-width: 1023px)`),i=t>0?t<1200:n,a=t>0?t<1e3:r,s=a?340:i?320:360,l=a?{showSeats:!1,showSpark:!1,showLastActivity:!1,sparkW:56,compactBlockers:!0}:i?{showSeats:!1,showSpark:!0,showLastActivity:!0,sparkW:56,compactBlockers:!0}:{showSeats:!0,showSpark:!0,showLastActivity:!0,sparkW:72,compactBlockers:!1},u=Math.max(0,(a?t:t-s)-24-1),[d,f]=(0,E.useState)(ie),[g,_]=(0,E.useState)(null),[v,x]=(0,E.useState)(()=>new Set),[S,O]=(0,E.useState)(!1),[k,A]=(0,E.useState)(!1),[ee,j]=(0,E.useState)(null),[M,N]=(0,E.useState)(``),[te,P]=(0,E.useState)(ae),F=(0,E.useRef)(new Map),I=(0,E.useCallback)(e=>{_(e),j(null),A(!0)},[]),H=(0,E.useCallback)(()=>{A(!1),g!=null&&F.current.get(g)?.focus()},[g]),W=e=>{e.key!==`Escape`||ge(e.target)||(a&&k?H():g!=null&&_(null))},G=(0,E.useCallback)(e=>{let t=d.find(t=>t.id===e);if(t==null)return;let n=oe[t.stage];if(n==null)return;let r=se(t);if(r!=null){j(r),N(`${t.name} not moved: ${r}`);return}let i=t.stage===`habitual`?`EXP-${te}`:void 0;i!=null&&P(e=>e+1),f(t=>t.map(t=>{if(t.id!==e)return t;let r=t.stage===`invited`?`Activation verified — moved to Activated.`:t.stage===`activated`?`Habit threshold confirmed (${V}w at ≥${B} runs) — moved to Habitual.`:`Expansion order ${i} logged — moved to Expanded.`;return{...t,stage:n.toStage,expansionOrderId:i??t.expansionOrderId,lastActivity:`9 Jul 2026`,activity:[...t.activity,{stamp:re,actor:U.mara.name,text:r}]}})),j(null);let a=_e(d.map(t=>t.id===e?{...t,stage:n.toStage}:t));N(`${t.name} moved to ${R[z[n.toStage]].label}. `+R.map(e=>`${e.label} ${a[e.id]}`).join(`, `)+`.`)},[d,te]),K=(0,E.useCallback)(e=>{let t=d.find(t=>t.id===e);if(t==null)return;let n=z[t.stage];if(n===0)return;let r=R[n-1].id,i=t.stage===`expanded`?t.expansionOrderId:void 0;f(t=>t.map(t=>t.id===e?{...t,stage:r,expansionOrderId:i==null?t.expansionOrderId:void 0,activity:[...t.activity,{stamp:re,actor:U.mara.name,text:i==null?`Correction: regressed to ${R[n-1].label}.`:`Correction: regressed to ${R[n-1].label}; expansion order ${i} voided.`}]}:t)),j(null);let a=_e(d.map(t=>t.id===e?{...t,stage:r}:t));N(`${t.name} regressed to ${R[n-1].label}. `+R.map(e=>`${e.label} ${a[e.id]}`).join(`, `)+`.`)},[d]),q=(0,E.useCallback)((e,t)=>{f(n=>n.map(n=>{if(n.id!==e)return n;let r=n.blockers.find(e=>e.id===t);return r==null?n:{...n,blockers:n.blockers.filter(e=>e.id!==t),lastActivity:`9 Jul 2026`,activity:[...n.activity,{stamp:re,actor:U.mara.name,text:`Blocker ${r.id} (${r.label}) resolved.`}]}})),j(null),N(`Blocker ${t} resolved.`)},[]),ue=_e(d),J=d.length,Y=J-ue.invited,X=`Activation ${(Y/Math.max(J,1)*100).toFixed(1)}% · ${Y}/${J} past Invited`,Z=d.filter(e=>e.blockers.length>0).length,fe=(0,E.useCallback)(e=>{x(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},[]),Q=[...d].filter(e=>(v.size===0||v.has(e.stage))&&(!S||e.blockers.length>0)).sort((e,t)=>{let n=z[e.stage]-z[t.stage];return n===0?t.arrK-e.arrK:n}),$=Q.length===0?S?`No blocked accounts in the selected stages — clear a filter to see rows.`:`No accounts in the selected stages.`:null,ve=g==null?null:d.find(e=>e.id===g)??null,ye=!a||k;return(0,D.jsxs)(`div`,{className:L,onKeyDown:W,children:[(0,D.jsx)(`style`,{children:ne}),(0,D.jsx)(`span`,{"aria-live":`polite`,role:`status`,className:`fac-visually-hidden`,children:M}),(0,D.jsx)(p,{height:`fill`,header:(0,D.jsx)(h,{padding:0,hasDivider:!0,children:(0,D.jsxs)(`div`,{className:`fac-header-bar`,children:[(0,D.jsx)(le,{}),(0,D.jsx)(y,{type:`label`,size:`sm`,children:`Cohora`}),(0,D.jsx)(y,{type:`supporting`,size:`xsm`,color:`secondary`,maxLines:1,children:`Automation Studio · Q3 enterprise cohort · Lumen Suite`}),(0,D.jsx)(`span`,{style:{flexShrink:0},children:(0,D.jsx)(w,{size:`sm`,color:`green`,label:`Live`})}),(0,D.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,D.jsx)(`span`,{className:`fac-header-stat`,children:X}),(0,D.jsx)(b,{name:U.mara.name,size:`md`})]})}),content:(0,D.jsx)(m,{padding:0,children:(0,D.jsxs)(`div`,{ref:e,className:`fac-view-root`,children:[(0,D.jsxs)(`div`,{className:`fac-main-col`,children:[(0,D.jsx)(de,{counts:ue,total:J,width:u,activeStages:v,onToggleStage:fe}),(0,D.jsxs)(`div`,{className:`fac-toolbar`,children:[(0,D.jsx)(`span`,{className:`fac-section-label`,children:`Accounts`}),(0,D.jsxs)(`button`,{type:`button`,className:`fac-chip fac-chip-blocked fac-focusable fac-fade`,"aria-pressed":S,onClick:()=>O(e=>!e),children:[(0,D.jsx)(C,{icon:c,size:`xsm`,color:`inherit`}),`Blocked · ${Z}`]}),v.size>0||S?(0,D.jsxs)(`button`,{type:`button`,className:`fac-chip fac-focusable fac-fade`,onClick:()=>{x(new Set),O(!1)},children:[(0,D.jsx)(C,{icon:o,size:`xsm`,color:`inherit`}),`Clear filters`]}):null,(0,D.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,D.jsx)(`span`,{className:`fac-mono`,style:{color:`var(--color-text-secondary)`},children:`${Q.length} of ${J} accounts`})]}),(0,D.jsx)(pe,{accounts:Q,selectedId:g,geometry:l,onSelect:I,rowRefs:F,emptyReason:$}),(0,D.jsx)(me,{accounts:d})]}),ye?(0,D.jsx)(`aside`,{"aria-label":`Account lifecycle detail`,className:`fac-aside${a?` fac-aside-overlay`:``}`,style:a?void 0:{width:s},children:(0,D.jsx)(he,{account:ve,isOverlay:a,refusalNote:ee,sparkW:120,onClose:H,onAdvance:G,onRegress:K,onResolveBlocker:q})}):null]})})})]})}export{ve as default};