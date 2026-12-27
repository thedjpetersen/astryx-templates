import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{b as r,i,o as a,s as o,v as s}from"./index-BiEvaG1F.js";import{t as c}from"./badge-check-BwfMY03R.js";import{t as l}from"./database-BQOhyYOK.js";import{t as u}from"./file-text-DhaZOWF8.js";import{t as d}from"./paperclip-BaXNAR5C.js";import{t as f}from"./send-CLZs26s8.js";import{t as p}from"./HStack-Bnspi2EH.js";import{n as ee,t as te}from"./LayoutContent-4DYfvdxZ.js";import{t as ne}from"./LayoutHeader-DS6zIQuH.js";import{t as m}from"./StackItem-CVY5Ztvv.js";import{t as re}from"./VStack-B_nZLQMl.js";import{t as ie}from"./Heading-X3CsN2aJ.js";import{t as ae}from"./Text-C8xaQ7M3.js";import{t as oe}from"./Badge-2gi5ibPC.js";import{t as h}from"./Button-CSucl-c8.js";import{t as g}from"./Icon-CfkWeGtN.js";import{t as _}from"./Tooltip-Ca2Gd6kX.js";var v=e(t(),1),y=n(),b=`tpl-radiology-prior-auth-workbench`,x=`light-dark(#0E7490, #4DD4EC)`,S=`light-dark(rgba(14, 116, 144, 0.10), rgba(77, 212, 236, 0.14))`,C=`light-dark(#15803D, #4ADE80)`,w=`light-dark(rgba(21, 128, 61, 0.10), rgba(74, 222, 128, 0.14))`,T=`light-dark(#B45309, #F5B458)`,E=`light-dark(rgba(180, 83, 9, 0.12), rgba(245, 180, 88, 0.16))`,D=`light-dark(#DC2626, #F87171)`,O=`light-dark(rgba(220, 38, 38, 0.10), rgba(248, 113, 113, 0.14))`,k=[{id:`A-24187`,patient:`Elena Vasquez`,demo:`54F · MRN 004-1187`,cpt:`72148`,study:`MRI lumbar spine without contrast`,studyShort:`MRI lumbar`,modality:`MRI`,icd:`M54.16 · M51.26`,payer:`Meridian Health PPO`,payerShort:`Meridian PPO`,policyRef:`MER-RAD-014`,orderedBy:`N. Oyelaran, MD · PM&R`,due:`Due Jul 9 · 14:00`,dueTone:`normal`,status:`review`,base:12,rules:[{id:`c1`,code:`C1`,text:`≥ 6 weeks of documented conservative therapy (PT, chiropractic, or home program)`,weight:14,initial:{sourceId:`d-pt`,verified:!0}},{id:`c2`,code:`C2`,text:`Progressive neurologic deficit or radiculopathy on exam`,weight:16},{id:`c3`,code:`C3`,text:`Plain radiographs of the lumbar spine within 90 days`,weight:18},{id:`c4`,code:`C4`,text:`No lumbar MRI within the prior 12 months`,weight:12,initial:{sourceId:`s-claims`,verified:!0}},{id:`c5`,code:`C5`,text:`Documented failure of an adequate NSAID trial`,weight:14,initial:{sourceId:`p-nsaid`,verified:!1}}],sources:[{id:`p-radic`,kind:`passage`,label:`H&P — exam findings`,meta:`Clinical note · Jul 6 2026`,ruleIds:[`c2`]},{id:`p-pt`,kind:`passage`,label:`H&P — conservative course`,meta:`Clinical note · Jul 6 2026`,ruleIds:[`c1`]},{id:`p-nsaid`,kind:`passage`,label:`H&P — medication trial`,meta:`Clinical note · Jul 6 2026`,ruleIds:[`c5`]},{id:`p-xray`,kind:`passage`,label:`H&P — imaging summary`,meta:`Clinical note · Jul 6 2026`,ruleIds:[`c3`]},{id:`d-pt`,kind:`document`,label:`PT discharge summary — Meridian Rehab`,meta:`PDF · 16 visits · Jun 12 2026`,ruleIds:[`c1`]},{id:`d-xray`,kind:`document`,label:`Lumbar spine X-ray report — Meridian Imaging`,meta:`Report · acc MI-77410 · May 22 2026`,ruleIds:[`c3`]},{id:`d-meds`,kind:`document`,label:`Pharmacy fill history`,meta:`CSV · naproxen, meloxicam · Jul 1 2026`,ruleIds:[`c5`]},{id:`s-claims`,kind:`system`,label:`Claims history check — no lumbar MRI since Jul 2025`,meta:`Auto-verified · payer clearinghouse`,ruleIds:[`c4`]}],note:[{heading:`History of present illness`,segments:[`54-year-old female with 9 weeks of axial low back pain radiating below the left knee into the dorsal foot after a lifting injury on 2026-05-04. `,{p:`p-radic`,text:`Interval exam shows new left ankle dorsiflexion weakness (4/5) and a positive straight-leg raise at 40 degrees.`},` Denies bowel or bladder change; no saddle anesthesia.`]},{heading:`Conservative management`,segments:[{p:`p-pt`,text:`Completed 8 weeks of directed physical therapy at Meridian Rehab (16 visits, discharged 2026-06-12) without durable relief.`},` `,{p:`p-nsaid`,text:`Trialed naproxen 500 mg BID for 6 weeks, stopped for epigastric pain; then meloxicam 15 mg daily for 3 weeks without benefit.`}]},{heading:`Imaging & plan`,segments:[{p:`p-xray`,text:`Weight-bearing lumbar radiographs 2026-05-22 show grade 1 L4–L5 spondylolisthesis without acute fracture.`},` No advanced lumbar imaging in the prior 12 months. Requesting MRI lumbar spine without contrast (CPT 72148) for progressive left L5 radiculopathy.`]}]},{id:`A-24186`,patient:`Marcus Webb`,demo:`61M · MRN 002-8834`,cpt:`71260`,study:`CT chest with contrast`,studyShort:`CT chest`,modality:`CT`,icd:`R91.1`,payer:`Lakeshore Medicare Advantage`,payerShort:`Lakeshore MA`,policyRef:`LKS-RAD-201`,orderedBy:`A. Reyes, MD · Pulmonology`,due:`Due Jul 9 · 11:30`,dueTone:`normal`,status:`review`,base:15,rules:[{id:`w1`,code:`W1`,text:`Prior imaging identifying the nodule under surveillance`,weight:16,initial:{sourceId:`d-prior-ct`,verified:!0}},{id:`w2`,code:`W2`,text:`Follow-up interval consistent with Fleischner Society guidance`,weight:14},{id:`w3`,code:`W3`,text:`Ordered by pulmonology or with documented specialty referral`,weight:10,initial:{sourceId:`s-referral`,verified:!0}}],sources:[{id:`p-nodule`,kind:`passage`,label:`Note — index finding`,meta:`Clinical note · Jul 2 2026`,ruleIds:[`w1`]},{id:`p-fleisch`,kind:`passage`,label:`Note — surveillance rationale`,meta:`Clinical note · Jul 2 2026`,ruleIds:[`w2`]},{id:`d-prior-ct`,kind:`document`,label:`CT chest report — index study`,meta:`Report · acc MI-88213 · Jan 9 2026`,ruleIds:[`w1`]},{id:`s-referral`,kind:`system`,label:`Referral check — Lakeshore Pulmonology on file`,meta:`Auto-verified · referral #LP-2091`,ruleIds:[`w3`]}],note:[{heading:`Indication`,segments:[`61-year-old male, 30 pack-year former smoker (quit 2019). `,{p:`p-nodule`,text:`CT chest 2026-01-09 identified an 8 mm solid right-upper-lobe nodule (accession MI-88213).`}]},{heading:`Surveillance rationale`,segments:[{p:`p-fleisch`,text:`Per Fleischner Society guidance for a single solid 8 mm nodule in a high-risk patient, follow-up CT at 6–12 months is indicated; this order falls at month 6.`},` Referred from Lakeshore Pulmonology, Dr. A. Reyes.`]}]},{id:`A-24185`,patient:`Priya Raghavan`,demo:`38F · MRN 006-2251`,cpt:`70553`,study:`MRI brain with and without contrast`,studyShort:`MRI brain`,modality:`MRI`,icd:`G50.0`,payer:`Meridian Health PPO`,payerShort:`Meridian PPO`,policyRef:`MER-RAD-032`,orderedBy:`T. Nakagawa, MD · Neurology`,due:`Due Jul 10 · 09:00`,dueTone:`normal`,status:`review`,base:10,rules:[{id:`r1`,code:`R1`,text:`Symptoms consistent with a cranial neuropathy`,weight:12,initial:{sourceId:`p-tn`,verified:!0}},{id:`r2`,code:`R2`,text:`No MRI brain within the prior 6 months`,weight:10,initial:{sourceId:`s-claims-b`,verified:!0}},{id:`r3`,code:`R3`,text:`Neurology consult on file`,weight:12,initial:{sourceId:`d-neuro`,verified:!0}}],sources:[{id:`p-tn`,kind:`passage`,label:`Note — presentation`,meta:`Clinical note · Jul 5 2026`,ruleIds:[`r1`]},{id:`d-neuro`,kind:`document`,label:`Neurology consult — T. Nakagawa, MD`,meta:`PDF · Jul 3 2026`,ruleIds:[`r3`]},{id:`s-claims-b`,kind:`system`,label:`Claims history check — no MRI brain since 2024`,meta:`Auto-verified · payer clearinghouse`,ruleIds:[`r2`]}],note:[{heading:`Indication`,segments:[{p:`p-tn`,text:`New-onset right V2 lancinating facial pain, seconds-long, triggered by chewing — clinically trigeminal neuralgia.`},` MRI brain with and without contrast requested to exclude a compressive lesion. All MER-RAD-032 criteria verified at intake by K. Ellison, RN.`]}]},{id:`A-24183`,patient:`Dale Kowalczyk-Brennan`,demo:`72M · MRN 001-0492`,cpt:`74178`,study:`CT abdomen and pelvis with contrast`,studyShort:`CT abd/pelvis`,modality:`CT`,icd:`R10.84`,payer:`Beacon State Medicaid`,payerShort:`Beacon Medicaid`,policyRef:`BSM-RAD-118`,orderedBy:`External — Ridgeline Family Medicine`,due:`Due today · 17:30`,dueTone:`urgent`,status:`review`,base:16,rules:[{id:`k1`,code:`K1`,text:`Documented red-flag symptoms or acute abdomen findings`,weight:18},{id:`k2`,code:`K2`,text:`Prior ultrasound or plain film where clinically applicable`,weight:15},{id:`k3`,code:`K3`,text:`Renal function documented within 30 days (contrast study)`,weight:12,initial:{sourceId:`d-renal`,verified:!1}},{id:`k4`,code:`K4`,text:`No duplicate CT abdomen/pelvis within 30 days`,weight:10,initial:{sourceId:`s-dup`,verified:!0}}],sources:[{id:`d-renal`,kind:`document`,label:`Outside lab fax — eGFR 54`,meta:`Scan · legibility poor · Jun 30 2026`,ruleIds:[`k3`]},{id:`s-dup`,kind:`system`,label:`Duplicate-study check — none in 30 days`,meta:`Auto-verified · payer clearinghouse`,ruleIds:[`k4`]}],note:[{heading:`External progress note (scanned)`,segments:[`72-year-old male with two weeks of vague abdominal discomfort. Exam benign; vitals stable. Outside labs pending; no imaging on file at Meridian. Referral packet did not include red-flag documentation or prior imaging.`]}]},{id:`A-24181`,patient:`Janet Okafor`,demo:`45F · MRN 003-7719`,cpt:`73221`,study:`MRI shoulder without contrast, right`,studyShort:`MRI shoulder`,modality:`MRI`,icd:`M75.101`,payer:`Meridian Health PPO`,payerShort:`Meridian PPO`,policyRef:`MER-RAD-021`,orderedBy:`S. Marsh, DO · Orthopedics`,due:`Submitted Jul 7 · 16:12`,dueTone:`normal`,status:`submitted`,base:11,rules:[{id:`o1`,code:`O1`,text:`≥ 4 weeks conservative therapy for rotator cuff pathology`,weight:14,initial:{sourceId:`d-ortho`,verified:!0}},{id:`o2`,code:`O2`,text:`Weakness or positive impingement signs on exam`,weight:12,initial:{sourceId:`d-ortho`,verified:!0}}],sources:[{id:`d-ortho`,kind:`document`,label:`Ortho clinic note — S. Marsh, DO`,meta:`PDF · Jul 1 2026`,ruleIds:[`o1`,`o2`]}],note:[{heading:`Packet summary`,segments:[`Submitted to Meridian Health PPO on Jul 7 at 16:12 with the ortho clinic note attached. Awaiting payer determination — turnaround SLA 72 h.`]}]},{id:`A-24180`,patient:`Sam Delgado`,demo:`29M · MRN 007-5580`,cpt:`70486`,study:`CT maxillofacial (sinus) without contrast`,studyShort:`CT sinus`,modality:`CT`,icd:`J32.4`,payer:`Lakeshore Medicare Advantage`,payerShort:`Lakeshore MA`,policyRef:`LKS-RAD-090`,orderedBy:`External — Harborview ENT`,due:`Denied Jul 7 · appeal window 30d`,dueTone:`urgent`,status:`denied`,base:20,denialReason:`Medical-necessity criterion D1 not met — maximal medical therapy not documented before imaging.`,rules:[{id:`d1`,code:`D1`,text:`≥ 4 weeks maximal medical therapy for chronic sinusitis`,weight:17},{id:`d2`,code:`D2`,text:`Symptoms persisting beyond 12 weeks`,weight:12,initial:{sourceId:`d-ent`,verified:!0}}],sources:[{id:`d-ent`,kind:`document`,label:`ENT note — symptom timeline`,meta:`PDF · Jun 24 2026`,ruleIds:[`d2`]}],note:[{heading:`Denial summary`,segments:[`Payer peer reviewer found no documentation of an adequate antibiotic + intranasal steroid course. Peer-to-peer scheduled Jul 10 · 08:30 with Dr. Feld (Lakeshore medical director).`]}]}],se=new Map(k.map(e=>[e.id,e]));function ce(){let e={};for(let t of k)for(let n of t.rules)n.initial!==void 0&&(e[`${t.id}.${n.id}`]={...n.initial});return e}function A(e,t){return e.sources.filter(e=>e.ruleIds.includes(t))}function j(e,t,n){let r=n[`${e.id}.${t.id}`];return r===void 0?A(e,t.id).length>0?`available`:`missing`:r.verified?`satisfied`:`unverified`}function M(e,t){return e===`satisfied`?0:e===`unverified`?Math.ceil(t/2):t}function N(e,t){return e.rules.reduce((n,r)=>n+M(j(e,r,t),r.weight),e.base)}function P(e){return e<25?`low`:e<50?`moderate`:`high`}function F(e,t){return e.rules.every(n=>j(e,n,t)===`satisfied`)}var I={low:`low`,moderate:`moderate`,high:`high`},le=`
.${b} {
  font-family: var(--font-family-sans);
}
.${b} button {
  font: inherit;
  color: inherit;
}
.${b} .rpa-focusable:focus-visible {
  outline: 2px solid ${x};
  outline-offset: 2px;
}
.${b} .rpa-header-row {
  padding: var(--spacing-2) var(--spacing-4);
  min-height: 56px;
  box-sizing: border-box;
}
.${b} .rpa-mark {
  display: inline-flex;
  flex-shrink: 0;
  color: ${x};
}
.${b} .rpa-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: 999px;
  border: var(--border-width) solid var(--color-border);
  background: var(--color-background-surface);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${b} .rpa-chip strong { color: var(--color-text-primary); font-weight: 700; }
.${b} .rpa-chip--ok { color: ${C}; border-color: ${C}; background: ${w}; }
.${b} .rpa-chip--ok strong { color: ${C}; }
.${b} .rpa-chip--risk { color: ${D}; border-color: ${D}; background: ${O}; }
.${b} .rpa-chip--risk strong { color: ${D}; }
/* --- frame ---------------------------------------------------------------- */
.${b} .rpa-frame {
  height: 100%;
  min-height: 0;
  display: flex;
  position: relative;
}
/* --- queue: 300px, 76px rows ----------------------------------------------- */
.${b} .rpa-queue {
  flex: 0 0 300px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-right: var(--border-width) solid var(--color-border);
  background: var(--color-background-surface);
}
.${b} .rpa-queue-head {
  flex-shrink: 0;
  padding: var(--spacing-2) var(--spacing-3);
  border-bottom: var(--border-width) solid var(--color-border);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.${b} .rpa-queue-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.${b} .rpa-qrow {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  width: 100%;
  min-height: 76px;
  box-sizing: border-box;
  padding: var(--spacing-2) var(--spacing-3);
  border: none;
  border-bottom: var(--border-width) solid var(--color-border);
  background: transparent;
  text-align: start;
  cursor: pointer;
}
.${b} .rpa-qrow[aria-pressed='true'] {
  background: ${S};
  box-shadow: inset 3px 0 0 ${x};
}
.${b} .rpa-qrow-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.${b} .rpa-qrow-name {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  flex: 1;
}
/* 22px live risk pip */
.${b} .rpa-pip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 22px;
  box-sizing: border-box;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  border: var(--border-width) solid var(--color-border);
  color: var(--color-text-secondary);
}
.${b} .rpa-pip--low { color: ${C}; border-color: ${C}; background: ${w}; }
.${b} .rpa-pip--moderate { color: ${T}; border-color: ${T}; background: ${E}; }
.${b} .rpa-pip--high { color: ${D}; border-color: ${D}; background: ${O}; }
.${b} .rpa-qrow-line {
  font-size: 11.5px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .rpa-due--urgent { color: ${D}; font-weight: 600; }
/* --- work column ------------------------------------------------------------ */
.${b} .rpa-work {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
/* verdict banner: 44px */
.${b} .rpa-verdict {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  box-sizing: border-box;
  padding: var(--spacing-1) var(--spacing-4);
  font-size: 13px;
  font-weight: 600;
  border-bottom: var(--border-width) solid var(--color-border);
}
.${b} .rpa-verdict strong { font-variant-numeric: tabular-nums; }
.${b} .rpa-verdict--ready { color: ${C}; background: ${w}; }
.${b} .rpa-verdict--blocked-moderate { color: ${T}; background: ${E}; }
.${b} .rpa-verdict--blocked-high { color: ${D}; background: ${O}; }
.${b} .rpa-verdict--submitted { color: var(--color-text-secondary); background: var(--color-background-muted); }
.${b} .rpa-verdict--denied { color: ${D}; background: ${O}; }
/* patient banner: min 84px, gauge on the trailing edge */
.${b} .rpa-patient {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-2) var(--spacing-5);
  min-height: 84px;
  box-sizing: border-box;
  padding: var(--spacing-2) var(--spacing-4);
  border-bottom: var(--border-width) solid var(--color-border);
}
.${b} .rpa-patient-main {
  flex: 1 1 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.${b} .rpa-patient-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 14px;
  font-weight: 700;
}
.${b} .rpa-patient-title .rpa-demo {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.${b} .rpa-patient-line {
  font-size: 12px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
.${b} .rpa-gauge {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.${b} .rpa-gauge-num {
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.${b} .rpa-gauge-cap {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
/* --- panes: rules + evidence -------------------------------------------------- */
.${b} .rpa-panes {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(320px, 1fr) 384px;
}
.${b} .rpa-pane {
  min-height: 0;
  overflow-y: auto;
  padding: var(--spacing-3) var(--spacing-4);
}
.${b} .rpa-pane--evidence {
  border-left: var(--border-width) solid var(--color-border);
  background: var(--color-background-surface);
}
.${b} .rpa-pane-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: var(--spacing-2);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.${b} .rpa-pane-head .rpa-pane-meta {
  margin-inline-start: auto;
  font-weight: 600;
  letter-spacing: normal;
  text-transform: none;
  font-variant-numeric: tabular-nums;
}
/* criterion rows: min 64px */
.${b} .rpa-rule {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 64px;
  box-sizing: border-box;
  padding: var(--spacing-2) 0;
  border-bottom: var(--border-width) solid var(--color-border);
}
.${b} .rpa-rule-top {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.${b} .rpa-rule-code {
  flex-shrink: 0;
  width: 26px;
  font-size: 12px;
  font-weight: 700;
  color: ${x};
  font-variant-numeric: tabular-nums;
}
.${b} .rpa-rule--active .rpa-rule-code { text-decoration: underline; }
.${b} .rpa-rule-text {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 1.35;
}
.${b} .rpa-rule-weight {
  flex-shrink: 0;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
}
.${b} .rpa-rule-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  border: var(--border-width) solid var(--color-border);
  color: var(--color-text-secondary);
}
.${b} .rpa-rule-status--satisfied { color: ${C}; border-color: ${C}; background: ${w}; }
.${b} .rpa-rule-status--unverified { color: ${T}; border-color: ${T}; background: ${E}; }
.${b} .rpa-rule-status--missing { color: ${D}; border-color: ${D}; background: ${O}; }
.${b} .rpa-rule-linked {
  font-size: 11.5px;
  color: var(--color-text-secondary);
}
.${b} .rpa-rule-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-2);
}
/* Density-grid contract: criterion + submit actions keep a 40px hit box
   even though the DS small button renders shorter. */
.${b} .rpa-rule-actions button,
.${b} .rpa-submit button {
  min-height: 40px;
}
/* --- evidence pane ------------------------------------------------------------ */
.${b} .rpa-note-section { margin-bottom: var(--spacing-3); }
.${b} .rpa-note-heading {
  font-size: 12px;
  font-weight: 700;
  margin: 0 0 4px;
  color: var(--color-text-primary);
}
.${b} .rpa-note-body {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--color-text-primary);
}
.${b} .rpa-passage {
  border-radius: 3px;
  padding: 0 1px;
}
.${b} .rpa-passage--attached {
  background: ${S};
  box-shadow: inset 0 -2px 0 ${x};
}
.${b} .rpa-passage--candidate {
  background: ${E};
  box-shadow: inset 0 -2px 0 ${T};
}
.${b} .rpa-passage-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-inline-start: 4px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  vertical-align: 1px;
  border: var(--border-width) solid ${x};
  color: ${x};
  background: var(--color-background-surface);
  white-space: nowrap;
}
.${b} .rpa-passage-tag--unverified { border-color: ${T}; color: ${T}; }
.${b} .rpa-attach-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-inline-start: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  border: var(--border-width) solid ${x};
  background: var(--color-background-surface);
  color: ${x};
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
/* document tray rows: 48px */
.${b} .rpa-doc {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  box-sizing: border-box;
  padding: var(--spacing-1) 0;
  border-bottom: var(--border-width) solid var(--color-border);
}
.${b} .rpa-doc--candidate {
  background: ${E};
  border-radius: var(--radius-container, 8px);
  padding-inline: var(--spacing-2);
}
.${b} .rpa-doc-glyph {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--color-text-secondary);
}
.${b} .rpa-doc-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.${b} .rpa-doc-label {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .rpa-doc-meta {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${b} .rpa-callout {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: var(--spacing-2) var(--spacing-3);
  border-radius: var(--radius-container, 8px);
  border: var(--border-width) solid ${D};
  background: ${O};
  color: ${D};
  font-size: 12px;
  font-weight: 600;
  margin-bottom: var(--spacing-3);
}
.${b} .rpa-locating {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: var(--spacing-1) var(--spacing-3);
  border-radius: 999px;
  border: var(--border-width) solid ${T};
  background: ${E};
  color: ${T};
  font-size: 12px;
  font-weight: 600;
  margin-bottom: var(--spacing-3);
}
/* --- submit bar: 56px --------------------------------------------------------- */
.${b} .rpa-submit {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  min-height: 56px;
  box-sizing: border-box;
  padding: var(--spacing-2) var(--spacing-4);
  border-top: var(--border-width) solid var(--color-border);
  background: var(--color-background-surface);
}
.${b} .rpa-submit-note {
  font-size: 12px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  min-width: 0;
}
.${b} .rpa-vh {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* --- responsive subtraction ----------------------------------------------------- */
@media (max-width: 920px) {
  .${b} .rpa-panes {
    display: block;
    overflow-y: auto;
  }
  .${b} .rpa-pane { overflow-y: visible; }
  .${b} .rpa-pane--evidence {
    border-left: none;
    border-top: var(--border-width) solid var(--color-border);
  }
}
@media (max-width: 640px) {
  .${b} .rpa-frame { flex-direction: column; }
  .${b} .rpa-queue {
    flex: 0 0 auto;
    border-right: none;
    border-bottom: var(--border-width) solid var(--color-border);
  }
  .${b} .rpa-queue-scroll {
    display: flex;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .${b} .rpa-qrow {
    flex: 0 0 200px;
    min-height: 64px;
    border-bottom: none;
    border-right: var(--border-width) solid var(--color-border);
  }
  .${b} .rpa-qrow-line--payer { display: none; }
}
`;function ue({size:e=22}){return(0,y.jsx)(`span`,{className:`rpa-mark`,"aria-hidden":`true`,children:(0,y.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 22 22`,fill:`none`,children:[(0,y.jsx)(`circle`,{cx:`11`,cy:`11`,r:`9.2`,stroke:`currentColor`,strokeWidth:`1.6`}),(0,y.jsx)(`path`,{d:`M11 3.4 L14.8 9.9 H7.2 Z`,fill:`currentColor`,opacity:`0.9`}),(0,y.jsx)(`path`,{d:`M11 3.4 L14.8 9.9 H7.2 Z`,fill:`currentColor`,opacity:`0.65`,transform:`rotate(120 11 11)`}),(0,y.jsx)(`path`,{d:`M11 3.4 L14.8 9.9 H7.2 Z`,fill:`currentColor`,opacity:`0.4`,transform:`rotate(240 11 11)`})]})})}function L(e,t,n,r){let i=(r-90)*Math.PI/180;return{x:e+n*Math.cos(i),y:t+n*Math.sin(i)}}function R(e,t,n,r,i){let a=L(e,t,n,r),o=L(e,t,n,i),s=+(i-r>180);return`M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${n} ${n} 0 ${s} 1 ${o.x.toFixed(2)} ${o.y.toFixed(2)}`}var z={low:C,moderate:T,high:D};function de({score:e,tier:t}){let n=Math.min(e,100),r=-120+240*n/100;return(0,y.jsxs)(`div`,{className:`rpa-gauge`,children:[(0,y.jsxs)(`svg`,{width:72,height:48,viewBox:`0 0 72 48`,"aria-hidden":`true`,children:[(0,y.jsx)(`path`,{d:R(36,40,28,-120,120),fill:`none`,stroke:`var(--color-border)`,strokeWidth:6,strokeLinecap:`round`}),n>0&&(0,y.jsx)(`path`,{d:R(36,40,28,-120,r),fill:`none`,stroke:z[t],strokeWidth:6,strokeLinecap:`round`})]}),(0,y.jsxs)(`div`,{role:`status`,"aria-label":`Denial risk ${e}, ${I[t]}`,children:[(0,y.jsx)(`div`,{className:`rpa-gauge-num`,style:{color:z[t]},children:e}),(0,y.jsxs)(`div`,{className:`rpa-gauge-cap`,children:[`denial risk · `,I[t]]})]})]})}var fe={satisfied:{label:`Satisfied`,cls:`rpa-rule-status--satisfied`,icon:r},unverified:{label:`Attached · unverified`,cls:`rpa-rule-status--unverified`,icon:d},available:{label:`Not documented · evidence in chart`,cls:`rpa-rule-status--missing`,icon:a},missing:{label:`Not documented · no chart evidence`,cls:`rpa-rule-status--missing`,icon:a}};function B(){let[e,t]=(0,v.useState)(ce),[n,x]=(0,v.useState)(()=>new Set),[S,C]=(0,v.useState)(()=>new Set),[w,T]=(0,v.useState)(`A-24187`),[E,D]=(0,v.useState)(`c2`),[O,L]=(0,v.useState)(``),R=se.get(w)??k[0],z=e=>n.has(e.id)?`submitted`:e.status,B=z(R)!==`review`,V=(0,v.useMemo)(()=>{let t=0,r=0,i=0;for(let a of k)(n.has(a.id)?`submitted`:a.status)===`review`&&(t+=1,F(a,e)&&(r+=1),P(N(a,e))===`high`&&(i+=1));return{inReview:t,ready:r,high:i}},[e,n]),H=N(R,e),U=P(H),W=F(R,e),G=R.rules.map(t=>({rule:t,status:j(R,t,e)})),K=G.filter(e=>e.status===`satisfied`).length,q=G.filter(e=>e.status===`unverified`).length,J=R.rules.length-K-q,Y=E===null?void 0:R.rules.find(e=>e.id===E),X=Y===void 0?[]:A(R,Y.id),Z=(e,t,n)=>{let r=N(e,n),i=P(r),a=F(e,n);L(`${t} ${e.id} denial risk ${r}, ${I[i]}.`+(a?` All criteria satisfied — ready to submit.`:``))},pe=(n,r)=>{let i=R.rules.find(e=>e.id===n);if(i===void 0||B)return;let a={...e,[`${R.id}.${n}`]:{sourceId:r.id,verified:!1}};t(a),D(null),Z(R,`${i.code} evidence attached from ${r.label} — pending verification.`,a)},me=n=>{let r=`${R.id}.${n}`,i=e[r],a=R.rules.find(e=>e.id===n);if(i===void 0||a===void 0||B)return;let o={...e,[r]:{...i,verified:!0}};t(o),Z(R,`${a.code} verified.`,o)},he=n=>{let r=`${R.id}.${n}`,i=R.rules.find(e=>e.id===n);if(e[r]===void 0||i===void 0||B)return;let a={...e};delete a[r],t(a),Z(R,`${i.code} evidence detached.`,a)},ge=e=>{let t=R.rules.find(t=>t.id===e);t===void 0||B||(C(t=>new Set(t).add(`${R.id}.${e}`)),L(`Outside records requested for ${t.code}. The criterion stays unmet until documents arrive — denial risk unchanged at ${H}.`))},_e=()=>{W&&!B&&(x(e=>new Set(e).add(R.id)),D(null),L(`${R.id} submitted to ${R.payer} with ${R.rules.length} of ${R.rules.length} criteria satisfied — denial risk ${H}, ${I[U]}.`))},ve=e=>{T(e),D(null)},ye=e=>{D(t=>t===e?null:e)},be=(0,y.jsx)(ne,{children:(0,y.jsx)(`div`,{className:`rpa-header-row`,children:(0,y.jsxs)(p,{gap:3,vAlign:`center`,wrap:`wrap`,children:[(0,y.jsx)(ue,{}),(0,y.jsx)(m,{size:`fill`,style:{minWidth:0},children:(0,y.jsxs)(re,{gap:0,children:[(0,y.jsxs)(p,{gap:2,vAlign:`center`,wrap:`wrap`,children:[(0,y.jsx)(ie,{level:2,children:`Aperia · Prior-Auth Workbench`}),(0,y.jsx)(oe,{label:`Radiology`,variant:`neutral`})]}),(0,y.jsx)(ae,{type:`supporting`,color:`secondary`,children:`Meridian Imaging Partners · Wed Jul 8, 2026 · pre-cert desk K. Ellison, RN`})]})}),(0,y.jsxs)(`span`,{className:`rpa-chip`,children:[`In review `,(0,y.jsx)(`strong`,{children:V.inReview})]}),(0,y.jsxs)(`span`,{className:`rpa-chip ${V.ready>0?`rpa-chip--ok`:``}`,children:[(0,y.jsx)(g,{icon:r,size:`xsm`,color:`inherit`}),`Ready `,(0,y.jsx)(`strong`,{children:V.ready})]}),(0,y.jsxs)(`span`,{className:`rpa-chip ${V.high>0?`rpa-chip--risk`:`rpa-chip--ok`}`,children:[(0,y.jsx)(g,{icon:a,size:`xsm`,color:`inherit`}),`High risk `,(0,y.jsx)(`strong`,{children:V.high})]})]})})}),xe=(0,y.jsxs)(`aside`,{className:`rpa-queue`,"aria-label":`Authorization queue`,children:[(0,y.jsxs)(`div`,{className:`rpa-queue-head`,children:[`Auth queue · `,k.length]}),(0,y.jsx)(`div`,{className:`rpa-queue-scroll`,children:k.map(t=>{let n=N(t,e),r=P(n),i=z(t),a=i===`review`&&F(t,e),o=i===`submitted`?`Submitted`:i===`denied`?`Denied`:a?`Ready`:`In review`;return(0,y.jsxs)(`button`,{type:`button`,className:`rpa-qrow rpa-focusable`,"aria-pressed":t.id===w,onClick:()=>ve(t.id),children:[(0,y.jsxs)(`span`,{className:`rpa-qrow-top`,children:[(0,y.jsx)(`span`,{className:`rpa-qrow-name`,children:t.patient}),(0,y.jsx)(`span`,{className:`rpa-pip rpa-pip--${r}`,"aria-label":`Denial risk ${n}, ${I[r]}`,children:n})]}),(0,y.jsxs)(`span`,{className:`rpa-qrow-line`,children:[t.id,` · CPT `,t.cpt,` · `,t.studyShort,` · `,o]}),(0,y.jsxs)(`span`,{className:`rpa-qrow-line rpa-qrow-line--payer`,children:[t.payerShort,` ·`,` `,(0,y.jsx)(`span`,{className:t.dueTone===`urgent`?`rpa-due--urgent`:void 0,children:t.due})]})]},t.id)})})]}),Q=z(R),Se;Se=Q===`submitted`?(0,y.jsxs)(`div`,{className:`rpa-verdict rpa-verdict--submitted`,children:[(0,y.jsx)(g,{icon:f,size:`sm`,color:`inherit`}),`Submitted to `,R.payer,` — awaiting determination (SLA 72 h).`]}):Q===`denied`?(0,y.jsxs)(`div`,{className:`rpa-verdict rpa-verdict--denied`,children:[(0,y.jsx)(g,{icon:s,size:`sm`,color:`inherit`}),`Denied — `,R.denialReason??`see payer letter.`]}):W?(0,y.jsxs)(`div`,{className:`rpa-verdict rpa-verdict--ready`,children:[(0,y.jsx)(g,{icon:r,size:`sm`,color:`inherit`}),`Ready to submit — all `,R.rules.length,` criteria satisfied · denial risk`,` `,(0,y.jsx)(`strong`,{children:H}),` (`,I[U],`).`]}):(0,y.jsxs)(`div`,{className:`rpa-verdict ${U===`high`?`rpa-verdict--blocked-high`:`rpa-verdict--blocked-moderate`}`,children:[(0,y.jsx)(g,{icon:a,size:`sm`,color:`inherit`}),`Submission blocked — `,J,` not documented · `,q,` unverified · denial risk `,(0,y.jsx)(`strong`,{children:H}),` (`,I[U],`).`]});let Ce=(0,y.jsxs)(`section`,{className:`rpa-pane`,"aria-label":`Payer criteria checklist`,children:[(0,y.jsxs)(`div`,{className:`rpa-pane-head`,children:[`Payer criteria — `,R.policyRef,` · `,R.payerShort,(0,y.jsxs)(`span`,{className:`rpa-pane-meta`,children:[K,`/`,R.rules.length,` satisfied`]})]}),G.map(({rule:t,status:n})=>{let r=e[`${R.id}.${t.id}`],a=r===void 0?void 0:R.sources.find(e=>e.id===r.sourceId),s=fe[n],l=M(n,t.weight),u=E===t.id,d=S.has(`${R.id}.${t.id}`);return(0,y.jsxs)(`div`,{className:`rpa-rule${u?` rpa-rule--active`:``}`,children:[(0,y.jsxs)(`div`,{className:`rpa-rule-top`,children:[(0,y.jsx)(`span`,{className:`rpa-rule-code`,children:t.code}),(0,y.jsx)(`span`,{className:`rpa-rule-text`,children:t.text}),(0,y.jsx)(_,{content:`Weight ${t.weight} — adds ${l} to the score right now (unmet ${t.weight}, unverified ${Math.ceil(t.weight/2)}, satisfied 0)`,children:(0,y.jsxs)(`span`,{className:`rpa-rule-weight`,children:[`+`,l,`/`,t.weight]})})]}),(0,y.jsxs)(p,{gap:2,vAlign:`center`,wrap:`wrap`,children:[(0,y.jsxs)(`span`,{className:`rpa-rule-status ${s.cls}`,children:[(0,y.jsx)(g,{icon:s.icon,size:`xsm`,color:`inherit`}),s.label]}),a!==void 0&&(0,y.jsxs)(`span`,{className:`rpa-rule-linked`,children:[r!==void 0&&r.verified?`Verified from`:`Attached from`,` `,a.label]}),d&&n===`missing`&&(0,y.jsx)(`span`,{className:`rpa-rule-linked`,children:`Outside records requested Jul 8`})]}),!B&&(0,y.jsxs)(`div`,{className:`rpa-rule-actions`,children:[(n===`available`||n===`missing`)&&(0,y.jsx)(h,{label:u?`Stop locating`:`Locate evidence`,variant:`secondary`,size:`sm`,icon:(0,y.jsx)(g,{icon:o,size:`sm`,color:`inherit`}),onClick:()=>ye(t.id)}),n===`unverified`&&(0,y.jsx)(h,{label:`Verify`,variant:`primary`,size:`sm`,icon:(0,y.jsx)(g,{icon:c,size:`sm`,color:`inherit`}),onClick:()=>me(t.id)}),r!==void 0&&(0,y.jsx)(h,{label:`Detach`,variant:`ghost`,size:`sm`,icon:(0,y.jsx)(g,{icon:i,size:`sm`,color:`inherit`}),onClick:()=>he(t.id)}),n===`missing`&&!d&&(0,y.jsx)(h,{label:`Request outside records`,variant:`ghost`,size:`sm`,onClick:()=>ge(t.id)})]})]},t.id)})]}),$=R.sources.filter(e=>e.kind!==`passage`),we=(0,y.jsxs)(`section`,{className:`rpa-pane rpa-pane--evidence`,"aria-label":`Clinical evidence`,children:[(0,y.jsxs)(`div`,{className:`rpa-pane-head`,children:[`Clinical evidence`,(0,y.jsxs)(`span`,{className:`rpa-pane-meta`,children:[R.sources.length,` sources · `,$.length,` in tray`]})]}),Y!==void 0&&X.length>0&&(0,y.jsxs)(`div`,{className:`rpa-locating`,role:`status`,children:[(0,y.jsx)(g,{icon:o,size:`xsm`,color:`inherit`}),`Locating for `,Y.code,` — `,X.length,` candidate`,X.length===1?``:`s`,` highlighted below.`]}),Y!==void 0&&X.length===0&&(0,y.jsxs)(`div`,{className:`rpa-callout`,role:`status`,children:[(0,y.jsx)(g,{icon:a,size:`sm`,color:`inherit`}),(0,y.jsxs)(`span`,{children:[`No matching passage or document in the chart for `,Y.code,`. The referral packet is the gap — request outside records from the ordering practice.`]})]}),R.note.map(t=>(0,y.jsxs)(`div`,{className:`rpa-note-section`,children:[(0,y.jsx)(`h3`,{className:`rpa-note-heading`,children:t.heading}),(0,y.jsx)(`p`,{className:`rpa-note-body`,children:t.segments.map((t,n)=>{if(typeof t==`string`)return(0,y.jsx)(`span`,{children:t},n);let r=R.sources.find(e=>e.id===t.p),i=R.rules.find(n=>e[`${R.id}.${n.id}`]?.sourceId===t.p),a=i===void 0?void 0:e[`${R.id}.${i.id}`],o=Y!==void 0&&r!==void 0&&r.ruleIds.includes(Y.id)&&i===void 0;return(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`span`,{className:`rpa-passage${i===void 0?o?` rpa-passage--candidate`:``:` rpa-passage--attached`}`,children:t.text}),i!==void 0&&a!==void 0&&(0,y.jsxs)(`span`,{className:`rpa-passage-tag${a.verified?``:` rpa-passage-tag--unverified`}`,children:[i.code,a.verified?(0,y.jsx)(g,{icon:c,size:`xsm`,color:`inherit`}):` · unverified`]}),o&&Y!==void 0&&r!==void 0&&!B&&(0,y.jsxs)(`button`,{type:`button`,className:`rpa-attach-btn rpa-focusable`,onClick:()=>pe(Y.id,r),children:[(0,y.jsx)(g,{icon:d,size:`xsm`,color:`inherit`}),`Attach to `,Y.code]})]},n)})})]},t.heading)),(0,y.jsx)(`div`,{className:`rpa-pane-head`,style:{marginTop:`var(--spacing-3)`},children:`Chart documents & system checks`}),$.map(t=>{let n=R.rules.find(n=>e[`${R.id}.${n.id}`]?.sourceId===t.id),r=n===void 0?void 0:e[`${R.id}.${n.id}`],i=Y!==void 0&&t.ruleIds.includes(Y.id)&&n===void 0;return(0,y.jsxs)(`div`,{className:`rpa-doc${i?` rpa-doc--candidate`:``}`,children:[(0,y.jsx)(`span`,{className:`rpa-doc-glyph`,children:(0,y.jsx)(g,{icon:t.kind===`system`?l:u,size:`sm`,color:`inherit`})}),(0,y.jsxs)(`span`,{className:`rpa-doc-text`,children:[(0,y.jsx)(`span`,{className:`rpa-doc-label`,children:t.label}),(0,y.jsx)(`span`,{className:`rpa-doc-meta`,children:t.meta})]}),n!==void 0&&r!==void 0&&(0,y.jsxs)(`span`,{className:`rpa-passage-tag${r.verified?``:` rpa-passage-tag--unverified`}`,children:[n.code,r.verified?(0,y.jsx)(g,{icon:c,size:`xsm`,color:`inherit`}):` · unverified`]}),i&&Y!==void 0&&!B&&(0,y.jsxs)(`button`,{type:`button`,className:`rpa-attach-btn rpa-focusable`,onClick:()=>pe(Y.id,t),children:[(0,y.jsx)(g,{icon:d,size:`xsm`,color:`inherit`}),`Attach to `,Y.code]})]},t.id)})]}),Te=(0,y.jsxs)(`div`,{className:`rpa-submit`,children:[(0,y.jsx)(`span`,{className:`rpa-submit-note`,children:Q===`review`?`${K}/${R.rules.length} criteria satisfied · denial risk ${H} (${I[U]}) · ${R.due}`:Q===`submitted`?`Packet locked — submitted with denial risk ${H} (${I[U]}).`:`Packet locked — denied. Prepare the appeal from the payer letter.`}),(0,y.jsx)(m,{size:`fill`}),Q===`review`&&(W?(0,y.jsx)(h,{label:`Submit to ${R.payerShort}`,variant:`primary`,size:`sm`,icon:(0,y.jsx)(g,{icon:f,size:`sm`,color:`inherit`}),onClick:_e}):(0,y.jsx)(_,{content:`Blocked — ${J+q} criteria still open`,children:(0,y.jsx)(`span`,{children:(0,y.jsx)(h,{label:`Submit to ${R.payerShort}`,variant:`primary`,size:`sm`,isDisabled:!0,icon:(0,y.jsx)(g,{icon:f,size:`sm`,color:`inherit`})})})}))]});return(0,y.jsxs)(`div`,{className:b,style:{height:`100dvh`,width:`100%`},children:[(0,y.jsx)(`style`,{children:le}),(0,y.jsx)(ee,{height:`fill`,header:be,content:(0,y.jsx)(te,{padding:0,children:(0,y.jsxs)(`div`,{className:`rpa-frame`,children:[(0,y.jsx)(`div`,{"aria-live":`polite`,className:`rpa-vh`,children:O}),xe,(0,y.jsxs)(`div`,{className:`rpa-work`,children:[Se,(0,y.jsxs)(`div`,{className:`rpa-patient`,children:[(0,y.jsxs)(`div`,{className:`rpa-patient-main`,children:[(0,y.jsxs)(`span`,{className:`rpa-patient-title`,children:[R.patient,(0,y.jsx)(`span`,{className:`rpa-demo`,children:R.demo})]}),(0,y.jsxs)(`span`,{className:`rpa-patient-line`,children:[R.study,` · CPT `,R.cpt,` · ICD-10 `,R.icd]}),(0,y.jsxs)(`span`,{className:`rpa-patient-line`,children:[R.payer,` · policy `,R.policyRef,` · ordered by `,R.orderedBy]})]}),(0,y.jsx)(de,{score:H,tier:U})]}),(0,y.jsxs)(`div`,{className:`rpa-panes`,children:[Ce,we]}),Te]})]})})})]})}export{B as default};