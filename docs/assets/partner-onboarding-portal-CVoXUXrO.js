import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{C as r,a as i,f as a,h as o,i as s,w as c,x as l}from"./index-tgJwRZU6.js";import{t as u}from"./circle-alert-oSGvCEC9.js";import{t as d}from"./eye-D4mRV3nk.js";import{t as f}from"./key-round-Dbiw5pb8.js";import{t as p}from"./lock-CM4JEm6r.js";import{t as m}from"./play-CUn9tXhA.js";import{t as h}from"./shield-check-C2shO_ju.js";import{t as g}from"./trash-ChSrYpmv.js";import{t as _}from"./HStack-Bnspi2EH.js";import{n as v,t as ee}from"./LayoutContent-4DYfvdxZ.js";import{t as te}from"./LayoutHeader-DS6zIQuH.js";import{t as y}from"./StackItem-CVY5Ztvv.js";import{t as b}from"./VStack-B_nZLQMl.js";import{t as x}from"./Heading-CKSkzXzf.js";import{t as S}from"./Text-Dke3CygZ.js";import{t as ne}from"./Avatar-EAHSL5SL.js";import{t as C}from"./Button-Dr23zJeb.js";import{t as w}from"./Divider-Be7VdbYD.js";import{t as T}from"./Icon-_cNeXi8j.js";import{t as E}from"./Token-BysfYbn5.js";import{t as re}from"./useMediaQuery-C7ESoUVk.js";var D=e(t(),1),O=n(),k=`light-dark(#0C8F6C, #34D9A8)`,A=`light-dark(#047857, #6EE7C7)`,j=`light-dark(rgba(12, 143, 108, 0.12), rgba(52, 217, 168, 0.16))`,M=`var(--color-data-categorical-green, light-dark(#0B991F, #34C759))`,N=`light-dark(#DC2626, #F87171)`,ie=`light-dark(rgba(220, 38, 38, 0.08), rgba(248, 113, 113, 0.14))`,P=`var(--color-data-categorical-orange, light-dark(#B45309, #FBBF24))`,F=12,I=`var(--font-family-code, ui-monospace, monospace)`,L=`tpl-partner-onboarding-portal`,ae=`
.${L} {
  height: 100dvh;
  width: 100%;
  font-family: var(--font-family-sans);
  color: var(--color-text-primary);
}
.${L} button {
  font-family: inherit;
}
.${L} .pop-fade {
  transition: background-color 160ms ease, opacity 160ms ease, border-color 160ms ease, color 160ms ease;
}
.${L} .pop-focusable:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
.${L} .pop-test-row:focus-visible,
.${L} .pop-milestone-row:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .${L} .pop-fade { transition: none; }
}

/* ---- header bar 48px ---------------------------------------------------- */
.${L} .pop-header-bar {
  display: flex;
  align-items: center;
  gap: ${F}px;
  height: 48px;
  padding: 0 ${F}px;
}
.${L} .pop-mono {
  font-family: ${I};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.${L} .pop-section-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.${L} .pop-header-stat {
  font-family: ${I};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

/* ---- view root ------------------------------------------------------------ */
.${L} .pop-view-root {
  display: flex;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  position: relative;
}
.${L} .pop-main-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ---- milestone rail: 56px rows + 32px footer ------------------------------ */
.${L} .pop-rail {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
}
.${L} .pop-rail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.${L} .pop-milestone-row {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  width: 100%;
  min-height: 56px;
  padding: 0 ${F}px;
  border-bottom: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
  text-align: left;
}
.${L} .pop-milestone-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.${L} .pop-milestone-label {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.${L} .pop-milestone-sub {
  font-family: ${I};
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.${L} .pop-rail-footer {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 ${F}px;
  border-top: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  box-sizing: border-box;
  overflow: hidden;
}

/* ---- toolbar 40px ----------------------------------------------------------- */
.${L} .pop-toolbar {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  height: 40px;
  padding: 0 ${F}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  overflow: hidden;
}
.${L} .pop-chip {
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
  white-space: nowrap;
  flex-shrink: 0;
}

/* ---- test list: 40px rows + 88px remediation drawer ------------------------- */
.${L} .pop-test-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.${L} .pop-test-row {
  appearance: none;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  width: 100%;
  height: 40px;
  padding: 0 ${F}px 0 0;
  cursor: pointer;
  text-align: left;
  color: var(--color-text-primary);
  border-bottom: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
}
.${L} .pop-test-row[aria-expanded='true'] {
  background-color: var(--color-background-muted);
}
.${L} .pop-test-accent {
  width: 3px;
  align-self: stretch;
  flex-shrink: 0;
  margin-right: 9px;
}
.${L} .pop-test-name {
  font-size: 13px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.${L} .pop-endpoint {
  font-family: ${I};
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${L} .pop-drawer {
  display: flex;
  align-items: flex-start;
  gap: ${F}px;
  min-height: 88px;
  padding: ${F}px ${F}px ${F}px 24px;
  border-bottom: var(--border-width) solid var(--color-border);
  background-color: var(--color-background-muted);
  box-sizing: border-box;
}

/* ---- console pane 240px, 32px header, 18px lines ----------------------------- */
.${L} .pop-console {
  flex-shrink: 0;
  height: 240px;
  display: flex;
  flex-direction: column;
  border-top: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
}
.${L} .pop-console-head {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  height: 32px;
  padding: 0 ${F}px;
  border-bottom: var(--border-width) solid var(--color-border);
  flex-shrink: 0;
  box-sizing: border-box;
}
.${L} .pop-console-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${F/2}px ${F}px;
  background-color: var(--color-background-muted);
}
.${L} .pop-console-line {
  display: flex;
  gap: ${F/2}px;
  font-family: ${I};
  font-size: 11px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  white-space: pre-wrap;
  word-break: break-word;
}
.${L} .pop-console-stamp {
  color: var(--color-text-secondary);
  flex-shrink: 0;
}

/* ---- vault panel -------------------------------------------------------------- */
.${L} .pop-vault {
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: var(--border-width) solid var(--color-border);
  background-color: var(--color-background);
  box-sizing: border-box;
}
.${L} .pop-vault-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 340px;
  z-index: 5;
  box-shadow: var(--shadow-overlay, 0 8px 24px rgba(0, 0, 0, 0.18));
}
.${L} .pop-vault-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${F}px;
}
.${L} .pop-vault-section-head {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  height: 32px;
}
.${L} .pop-key-row {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  min-height: 44px;
  padding: 0 ${F/2}px;
  box-sizing: border-box;
}
.${L} .pop-key-value {
  font-family: ${I};
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.${L} .pop-gate-row {
  display: flex;
  align-items: center;
  gap: ${F/2}px;
  height: 32px;
  padding: 0 ${F/2}px;
  box-sizing: border-box;
}
.${L} .pop-gate-locked {
  display: flex;
  flex-direction: column;
  gap: ${F/2}px;
  padding: ${F}px;
  border: var(--border-width) dashed var(--color-border);
  border-radius: var(--radius-container, 8px);
  color: var(--color-text-secondary);
}
.${L} .pop-gate-open {
  display: flex;
  flex-direction: column;
  gap: ${F/2}px;
  padding: ${F}px;
  border: var(--border-width) solid ${A};
  border-radius: var(--radius-container, 8px);
  background-color: ${j};
}
.${L} .pop-visually-hidden {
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

/* ---- 390px embed iframe (viewport queries DO fire there) --------------------- */
@media (max-width: 720px) {
  .${L} .pop-rail { width: 56px !important; }
  .${L} .pop-milestone-copy { display: none; }
  .${L} .pop-rail-footer { display: none; }
  .${L} .pop-milestone-row { justify-content: center; padding: 0; }
  .${L} .pop-console { height: 200px; }
  .${L} .pop-endpoint { display: none; }
  .${L} .pop-vault-overlay { width: min(340px, 100vw); }
  .${L} .pop-header-stat { display: none; }
}
`,R={noor:{name:`Noor Siddiqui`,role:`Partner engineer`,initials:`NS`},elliot:{name:`Elliot Vance`,role:`Partnerly partner manager`}},z={partner:`Brightpath Systems`,appName:`Brightpath Sync`,appId:`bp_sync_7741`,apiVersion:`v2026-06`},B=[`15:04:12`,`15:06:47`,`15:09:03`,`15:11:28`,`15:14:55`,`15:18:31`],V=`9 Jul 2026`,H=`8 Jul 2026 · 17:41`,U=`whsec_bp_s4nd_0617`,W=`whsec_bp_s4nd_0630`,oe=[{id:`CT-01`,name:`OAuth client-credentials grant`,method:`POST`,path:`/v2026-06/oauth/token`,msDisplay:`96 ms`,status:`pass`,lastRun:H,needsFix:!1,fixApplied:!1,passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-01 OAuth client-credentials grant`},{at:`+12ms`,kind:`info`,text:`POST /v2026-06/oauth/token → 200 (84 ms)`},{at:`+96ms`,kind:`info`,text:`assert token_type=Bearer ✓ · expires_in=3600 ✓ · scope=orders:write refunds:write ✓`},{at:`+96ms`,kind:`pass`,text:`✔ CT-01 passed (96 ms)`}]},{id:`CT-02`,name:`Account link handshake`,method:`POST`,path:`/v2026-06/partner/links`,msDisplay:`143 ms`,status:`pass`,lastRun:H,needsFix:!1,fixApplied:!1,passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-02 Account link handshake`},{at:`+21ms`,kind:`info`,text:`POST /v2026-06/partner/links {app_id: ${z.appId}} → 201 plink_4Krm2N`},{at:`+108ms`,kind:`info`,text:`GET /v2026-06/partner/links/plink_4Krm2N → status=active ✓`},{at:`+143ms`,kind:`pass`,text:`✔ CT-02 passed (143 ms)`}]},{id:`CT-03`,name:`Order create + capture`,method:`POST`,path:`/v2026-06/orders`,msDisplay:`182 ms`,status:`pass`,lastRun:H,needsFix:!1,fixApplied:!1,passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-03 Order create + capture`},{at:`+15ms`,kind:`info`,text:`POST /v2026-06/orders amount=2450 currency=USD → 201 ord_8XcW3p`},{at:`+121ms`,kind:`info`,text:`POST /v2026-06/orders/ord_8XcW3p/capture → 200 captured=2450 ✓`},{at:`+182ms`,kind:`pass`,text:`✔ CT-03 passed (182 ms)`}]},{id:`CT-04`,name:`Webhook signature round-trip`,method:`POST`,path:`https://sandbox.brightpath.dev/hooks/partnerly`,msDisplay:`210 ms`,status:`fail`,lastRun:H,needsFix:!0,fixApplied:!1,remediation:{title:`Connector signs with the retired webhook secret`,detail:`Your endpoint verifies X-Partnerly-Signature with ${U}, but the sandbox secret was rotated on 30 Jun. Update PARTNERLY_WEBHOOK_SECRET to the current value from the vault, then re-run.`,actionLabel:`Apply rotated secret`,logText:`⚙ config: PARTNERLY_WEBHOOK_SECRET updated ${U} → ${W}`},failLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-04 Webhook signature round-trip`},{at:`+18ms`,kind:`info`,text:`emit partner.order.updated → https://sandbox.brightpath.dev/hooks/partnerly`},{at:`+142ms`,kind:`info`,text:`endpoint replied 200 in 124 ms`},{at:`+188ms`,kind:`info`,text:`verify X-Partnerly-Signature v1=9f41c2… against ${W}`},{at:`+210ms`,kind:`fail`,text:`✘ signature mismatch — payload signed with retired ${U} (rotated 30 Jun)`},{at:`+210ms`,kind:`fail`,text:`✘ CT-04 failed (210 ms) — see remediation in the test drawer`}],passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-04 Webhook signature round-trip`},{at:`+18ms`,kind:`info`,text:`emit partner.order.updated → https://sandbox.brightpath.dev/hooks/partnerly`},{at:`+139ms`,kind:`info`,text:`endpoint replied 200 in 121 ms`},{at:`+186ms`,kind:`info`,text:`verify X-Partnerly-Signature v1=6c0d88… ✓ · timestamp skew 41 ms ✓`},{at:`+204ms`,kind:`pass`,text:`✔ CT-04 passed (204 ms)`}]},{id:`CT-05`,name:`Refund full + partial`,method:`POST`,path:`/v2026-06/refunds`,msDisplay:`164 ms`,status:`pass`,lastRun:H,needsFix:!1,fixApplied:!1,passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-05 Refund full + partial`},{at:`+19ms`,kind:`info`,text:`POST /v2026-06/refunds order=ord_8XcW3p amount=2450 → 201 ref_2LqV8d ✓`},{at:`+98ms`,kind:`info`,text:`POST /v2026-06/refunds order=ord_5TnB1k amount=900 of 2100 → 201 partial ✓`},{at:`+164ms`,kind:`pass`,text:`✔ CT-05 passed (164 ms)`}]},{id:`CT-06`,name:`Pagination cursor stability`,method:`GET`,path:`/v2026-06/orders?limit=25`,msDisplay:`88 ms`,status:`not-run`,needsFix:!1,fixApplied:!1,passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-06 Pagination cursor stability`},{at:`+11ms`,kind:`info`,text:`GET /v2026-06/orders?limit=25 → 200, 25 rows, cursor=eyJvZmZzZXQiOjI1fQ`},{at:`+54ms`,kind:`info`,text:`GET page 2 via cursor → 200, 25 rows, no overlap with page 1 ✓`},{at:`+88ms`,kind:`pass`,text:`✔ CT-06 passed (88 ms)`}]},{id:`CT-07`,name:`Idempotency key replay`,method:`POST`,path:`/v2026-06/orders`,msDisplay:`121 ms`,status:`fail`,lastRun:H,needsFix:!0,fixApplied:!1,remediation:{title:`Idempotency store disabled in the connector config`,detail:`Replaying an Idempotency-Key must return the ORIGINAL object. Your connector has idempotency_store: off, so the replay created a second order. Enable the store (24 h retention) and re-run.`,actionLabel:`Enable idempotency store`,logText:`⚙ config: idempotency_store off → on (retention 24 h)`},failLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-07 Idempotency key replay`},{at:`+9ms`,kind:`info`,text:`POST /v2026-06/orders Idempotency-Key: bp-7f2e-0709 → 201 ord_9Q9wKm`},{at:`+67ms`,kind:`info`,text:`replay same Idempotency-Key → 201 ord_9RaTx4`},{at:`+121ms`,kind:`fail`,text:`✘ replay returned a NEW object (expected ord_9Q9wKm) — duplicate order created`},{at:`+121ms`,kind:`fail`,text:`✘ CT-07 failed (121 ms) — see remediation in the test drawer`}],passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-07 Idempotency key replay`},{at:`+9ms`,kind:`info`,text:`POST /v2026-06/orders Idempotency-Key: bp-7f2e-0709 → 201 ord_9Q9wKm`},{at:`+61ms`,kind:`info`,text:`replay same Idempotency-Key → 200 ord_9Q9wKm (replayed=true) ✓`},{at:`+118ms`,kind:`pass`,text:`✔ CT-07 passed (118 ms)`}]},{id:`CT-08`,name:`Error taxonomy mapping`,method:`POST`,path:`/v2026-06/orders`,msDisplay:`74 ms`,status:`not-run`,needsFix:!1,fixApplied:!1,passLines:[{at:`+0ms`,kind:`cmd`,text:`▶ CT-08 Error taxonomy mapping`},{at:`+8ms`,kind:`info`,text:`POST /v2026-06/orders amount=-5 → 422 error.code=amount_invalid ✓`},{at:`+41ms`,kind:`info`,text:`POST with expired token → 401 error.code=token_expired ✓ · retriable=false ✓`},{at:`+74ms`,kind:`pass`,text:`✔ CT-08 passed (74 ms)`}]}],se=[{id:1,stamp:`17:41:22`,kind:`header`,text:`── conformance run · ${H} · 6 of 8 executed ──`},{id:2,stamp:``,kind:`pass`,text:`✔ CT-01 OAuth client-credentials grant (96 ms)`},{id:3,stamp:``,kind:`pass`,text:`✔ CT-02 Account link handshake (143 ms)`},{id:4,stamp:``,kind:`pass`,text:`✔ CT-03 Order create + capture (182 ms)`},{id:5,stamp:``,kind:`fail`,text:`✘ CT-04 Webhook signature round-trip — signature mismatch`},{id:6,stamp:``,kind:`pass`,text:`✔ CT-05 Refund full + partial (164 ms)`},{id:7,stamp:``,kind:`fail`,text:`✘ CT-07 Idempotency key replay — duplicate object on replay`},{id:8,stamp:``,kind:`info`,text:`CT-06, CT-08 skipped (not yet run) · summary: 4 pass / 2 fail`}],G=[{id:`sb-pk`,label:`Publishable key`,value:`pk_test_bp_51PLYQd8m2XKa93VtqEw7Hn4`,masked:`pk_test_bp_51PL••••••••••••••••7Hn4`,secret:!1},{id:`sb-sk`,label:`Secret key`,value:`sk_test_bp_9mA2Rf6TzXqLd07wJcVe5Bp1`,masked:`sk_test_bp_9mA2••••••••••••••••5Bp1`,secret:!0},{id:`sb-wh`,label:`Webhook secret`,value:W,masked:`whsec_bp_s4nd_••••`,secret:!0}],ce=[{id:`pr-pk`,label:`Publishable key`,value:`pk_live_bp_72MZR4nJc6TQd18SueYw3Bk9`,masked:`pk_live_bp_72MZ••••••••••••••••3Bk9`,secret:!1},{id:`pr-sk`,label:`Secret key`,value:`sk_live_bp_4Xw8Qn1KvRt6Ma20pZgY7Jd5`,masked:`sk_live_bp_4Xw8••••••••••••••••7Jd5`,secret:!0},{id:`pr-wh`,label:`Webhook secret`,value:`whsec_bp_l1ve_0709`,masked:`whsec_bp_l1ve_••••`,secret:!0}];function le(e,t,n){let r=e===8;return[{id:`agreement`,index:1,label:`Agreement signed`,sub:`Countersigned 12 Jun 2026`,state:`done`},{id:`app`,index:2,label:`App registered`,sub:`app_id ${z.appId} · 18 Jun 2026`,state:`done`},{id:`webhook`,index:3,label:`Webhook endpoint verified`,sub:`Echo challenge OK · 30 Jun 2026`,state:`done`},{id:`conformance`,index:4,label:`Sandbox conformance`,sub:`${e}/8 tests green`,state:r?`done`:`active`,arcFraction:r?void 0:e/8},{id:`credentials`,index:5,label:`Production credentials`,sub:n?`Issued ${V}`:t?`Gate open — ready to issue`:`Gated on conformance 8/8`,state:n?`done`:t?`active`:`gated`},{id:`launch`,index:6,label:`Launch review`,sub:n?`Book with ${R.elliot.name}`:`Opens after credentials`,state:n?`active`:`locked`}]}function ue(e){let[t,n]=(0,D.useState)(0);return(0,D.useEffect)(()=>{let t=e.current;if(t==null)return;let r=new ResizeObserver(e=>{let t=e[0]?.contentRect;t!=null&&n(t.width)});return r.observe(t),()=>r.disconnect()},[e]),t}function de(){return(0,O.jsxs)(`svg`,{width:24,height:24,viewBox:`0 0 24 24`,"aria-hidden":!0,style:{flexShrink:0},children:[(0,O.jsx)(`rect`,{x:3,y:7,width:12,height:10,rx:5,fill:`none`,stroke:k,strokeWidth:2.4}),(0,O.jsx)(`rect`,{x:9,y:7,width:12,height:10,rx:5,fill:`none`,stroke:k,strokeWidth:2.4,opacity:.55})]})}function K({status:e}){return e===`not-run`?(0,O.jsx)(`svg`,{width:16,height:16,viewBox:`0 0 16 16`,"aria-hidden":!0,style:{flexShrink:0},children:(0,O.jsx)(`circle`,{cx:8,cy:8,r:5.5,fill:`none`,stroke:`var(--color-text-secondary)`,strokeWidth:1.5,strokeDasharray:`2.5 2.5`})}):(0,O.jsxs)(`svg`,{width:16,height:16,viewBox:`0 0 16 16`,"aria-hidden":!0,style:{flexShrink:0},children:[(0,O.jsx)(`circle`,{cx:8,cy:8,r:6.5,fill:e===`pass`?M:N}),e===`pass`?(0,O.jsx)(`path`,{d:`M5 8.2 7.2 10.4 11 5.8`,fill:`none`,stroke:`var(--color-background)`,strokeWidth:1.8,strokeLinecap:`round`,strokeLinejoin:`round`}):(0,O.jsx)(`path`,{d:`M5.6 5.6 10.4 10.4 M10.4 5.6 5.6 10.4`,fill:`none`,stroke:`var(--color-background)`,strokeWidth:1.8,strokeLinecap:`round`})]})}function fe(e,t,n,r){let i=Math.max(0,Math.min(r,.9999)),a=-Math.PI/2+i*Math.PI*2,o=e+n*Math.cos(a),s=t+n*Math.sin(a),c=+(i>.5);return`M ${e} ${t-n} A ${n} ${n} 0 ${c} 1 ${o.toFixed(3)} ${s.toFixed(3)}`}function q({state:e,arcFraction:t}){return(0,O.jsxs)(`svg`,{width:24,height:24,viewBox:`0 0 24 24`,"aria-hidden":!0,style:{flexShrink:0},children:[e===`done`?(0,O.jsxs)(O.Fragment,{children:[(0,O.jsx)(`circle`,{cx:12,cy:12,r:9,fill:k}),(0,O.jsx)(`path`,{d:`M8 12.4 10.8 15.2 16 8.8`,fill:`none`,stroke:`var(--color-background)`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`})]}):null,e===`active`?(0,O.jsxs)(O.Fragment,{children:[(0,O.jsx)(`circle`,{cx:12,cy:12,r:9,fill:`none`,stroke:`var(--color-border)`,strokeWidth:2.5}),t!=null&&t>0?(0,O.jsx)(`path`,{d:fe(12,12,9,t),fill:`none`,stroke:k,strokeWidth:2.5,strokeLinecap:`round`}):null,(0,O.jsx)(`circle`,{cx:12,cy:12,r:3,fill:k})]}):null,e===`gated`?(0,O.jsxs)(O.Fragment,{children:[(0,O.jsx)(`circle`,{cx:12,cy:12,r:9,fill:`none`,stroke:`var(--color-text-secondary)`,strokeWidth:1.5}),(0,O.jsx)(`path`,{d:`M9.5 12v-1.8a2.5 2.5 0 0 1 5 0V12 M8.8 12h6.4v4.2H8.8z`,fill:`none`,stroke:`var(--color-text-secondary)`,strokeWidth:1.4,strokeLinejoin:`round`})]}):null,e===`locked`?(0,O.jsx)(`circle`,{cx:12,cy:12,r:9,fill:`none`,stroke:`var(--color-border)`,strokeWidth:2,strokeDasharray:`3.5 3.5`}):null]})}function pe({milestones:e,railW:t,onOpenConformance:n,onOpenVault:r}){return(0,O.jsxs)(`nav`,{className:`pop-rail`,style:{width:t},"aria-label":`Onboarding milestones`,children:[(0,O.jsx)(`div`,{className:`pop-rail-scroll`,children:e.map(e=>{let t=e.id===`conformance`?n:e.id===`credentials`?r:null,i=(0,O.jsxs)(O.Fragment,{children:[(0,O.jsx)(q,{state:e.state,arcFraction:e.arcFraction}),(0,O.jsxs)(`span`,{className:`pop-milestone-copy`,children:[(0,O.jsxs)(`span`,{className:`pop-milestone-label`,style:e.state===`locked`?{color:`var(--color-text-secondary)`}:void 0,children:[e.index,`. `,e.label]}),(0,O.jsx)(`span`,{className:`pop-milestone-sub`,children:e.sub})]}),t==null?null:(0,O.jsx)(`span`,{style:{marginLeft:`auto`,display:`inline-flex`,flexShrink:0},children:(0,O.jsx)(T,{icon:l,size:`xsm`,color:`secondary`})})]});return t==null?(0,O.jsx)(`div`,{className:`pop-milestone-row`,children:i},e.id):(0,O.jsx)(`button`,{type:`button`,className:`pop-milestone-row pop-fade`,style:{appearance:`none`,border:`none`,background:`transparent`,cursor:`pointer`,color:`inherit`,borderBottom:`var(--border-width) solid var(--color-border)`},"aria-label":`${e.label}: ${e.sub}`,onClick:t,children:i},e.id)})}),(0,O.jsx)(`div`,{className:`pop-rail-footer`,children:(0,O.jsxs)(S,{type:`supporting`,size:`xsm`,color:`secondary`,maxLines:1,children:[`Partner manager · `,R.elliot.name]})})]})}var J={pass:`passing`,fail:`failing`,"not-run":`not yet run`};function me({test:e,expanded:t,geometry:n,onToggleExpand:a,onRun:o,onApplyFix:s,rowRef:c}){let u=!e.needsFix||e.fixApplied;return(0,O.jsxs)(O.Fragment,{children:[(0,O.jsxs)(`div`,{style:{display:`flex`,alignItems:`stretch`},children:[(0,O.jsxs)(`button`,{type:`button`,ref:c,className:`pop-test-row pop-fade`,style:{flex:1,minWidth:0,borderBottom:t?`none`:void 0},"aria-expanded":t,"aria-label":`${e.id} ${e.name}, ${J[e.status]}${e.lastRun==null?``:`, last run ${e.lastRun}`}. ${t?`Collapse`:`Expand`} details.`,onClick:a,children:[(0,O.jsx)(`span`,{className:`pop-test-accent`,style:{backgroundColor:t?k:`transparent`},"aria-hidden":!0}),(0,O.jsx)(T,{icon:t?r:l,size:`xsm`,color:`secondary`}),(0,O.jsx)(K,{status:e.status}),(0,O.jsx)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`,width:44,flexShrink:0},children:e.id}),(0,O.jsx)(`span`,{className:`pop-test-name`,children:e.name}),n.showEndpoint?(0,O.jsxs)(`span`,{className:`pop-endpoint`,style:{marginLeft:`auto`,maxWidth:220},children:[e.method,` `,e.path]}):(0,O.jsx)(`span`,{style:{marginLeft:`auto`},"aria-hidden":!0}),n.showDuration?(0,O.jsx)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`,width:52,textAlign:`right`,flexShrink:0},children:e.status===`not-run`?`—`:e.msDisplay}):null]}),(0,O.jsx)(`span`,{style:{display:`flex`,alignItems:`center`,padding:`0 ${F}px 0 ${F/2}px`,borderBottom:t?`none`:`var(--border-width) solid var(--color-border)`,flexShrink:0},children:(0,O.jsx)(C,{label:`Run ${e.id}`,variant:`secondary`,size:`sm`,icon:(0,O.jsx)(T,{icon:m,size:`sm`}),isIconOnly:!0,onClick:o})})]}),t?(0,O.jsxs)(`div`,{className:`pop-drawer`,children:[(0,O.jsx)(`span`,{style:{color:u?A:P,display:`inline-flex`,flexShrink:0,paddingTop:2},children:(0,O.jsx)(T,{icon:u?h:i,size:`sm`,color:`inherit`})}),(0,O.jsx)(y,{size:`fill`,children:(0,O.jsxs)(b,{gap:1,children:[(0,O.jsxs)(_,{gap:2,vAlign:`center`,children:[(0,O.jsx)(`span`,{className:`pop-mono`,children:e.method}),(0,O.jsx)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`},children:e.path}),(0,O.jsxs)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`},children:[`· `,e.msDisplay]}),e.lastRun==null?(0,O.jsx)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`},children:`· never run`}):(0,O.jsxs)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`},children:[`· last run `,e.lastRun]})]}),e.remediation!=null&&!e.fixApplied?(0,O.jsxs)(O.Fragment,{children:[(0,O.jsx)(S,{type:`label`,size:`sm`,children:e.remediation.title}),(0,O.jsx)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:e.remediation.detail}),(0,O.jsxs)(_,{gap:2,vAlign:`center`,children:[(0,O.jsx)(C,{label:e.remediation.actionLabel,variant:`primary`,size:`sm`,icon:(0,O.jsx)(T,{icon:i,size:`sm`}),onClick:s}),(0,O.jsxs)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:[`Logs to the console, then re-run `,e.id,`.`]})]})]}):e.remediation!=null&&e.fixApplied&&e.status!==`pass`?(0,O.jsxs)(_,{gap:2,vAlign:`center`,children:[(0,O.jsx)(`span`,{style:{flexShrink:0},children:(0,O.jsx)(E,{size:`sm`,color:`orange`,label:`Fix applied`})}),(0,O.jsxs)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:[`Configuration updated — re-run `,e.id,` to verify.`]})]}):(0,O.jsx)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:e.status===`pass`?`All assertions green in the last run — transcript is in the console.`:`Ready to run — the scripted assertions and transcript will append to the console.`})]})})]}):null]})}var Y={header:`var(--color-text-secondary)`,cmd:void 0,info:`var(--color-text-secondary)`,pass:M,fail:N};function he({lines:e,onClear:t}){let n=(0,D.useRef)(null);return(0,D.useEffect)(()=>{let e=n.current;e!=null&&(e.scrollTop=e.scrollHeight)},[e.length]),(0,O.jsxs)(`section`,{className:`pop-console`,"aria-label":`Sandbox console`,children:[(0,O.jsxs)(`div`,{className:`pop-console-head`,children:[(0,O.jsx)(`span`,{className:`pop-section-label`,children:`Sandbox console`}),(0,O.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,O.jsxs)(`span`,{className:`pop-mono`,style:{color:`var(--color-text-secondary)`},children:[e.length,` lines`]}),(0,O.jsx)(C,{label:`Clear console`,variant:`ghost`,size:`sm`,isIconOnly:!0,icon:(0,O.jsx)(T,{icon:g,size:`sm`}),onClick:t})]}),(0,O.jsx)(`div`,{ref:n,className:`pop-console-scroll`,role:`log`,"aria-live":`polite`,children:e.length===0?(0,O.jsx)(`span`,{className:`pop-console-line`,style:{color:`var(--color-text-secondary)`},children:`Console cleared — run a conformance test to append its transcript.`}):e.map(e=>(0,O.jsxs)(`span`,{className:`pop-console-line`,style:{color:Y[e.kind],fontWeight:e.kind===`cmd`||e.kind===`header`?600:void 0,marginTop:e.kind===`header`?6:void 0},children:[e.stamp===``?null:(0,O.jsx)(`span`,{className:`pop-console-stamp`,children:e.stamp}),(0,O.jsx)(`span`,{children:e.text})]},e.id))})]})}function X({credential:e,revealed:t,copied:n,onToggleReveal:r,onCopy:i}){let s=e.secret&&!t?e.masked:e.value;return(0,O.jsxs)(`div`,{className:`pop-key-row`,children:[(0,O.jsx)(`span`,{style:{color:`var(--color-text-secondary)`,display:`inline-flex`,flexShrink:0},children:(0,O.jsx)(T,{icon:f,size:`sm`,color:`inherit`})}),(0,O.jsx)(y,{size:`fill`,children:(0,O.jsxs)(b,{gap:0,children:[(0,O.jsx)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:e.label}),(0,O.jsx)(`span`,{className:`pop-key-value`,children:s})]})}),e.secret?(0,O.jsx)(C,{label:t?`Hide ${e.label}`:`Reveal ${e.label}`,variant:`ghost`,size:`sm`,isIconOnly:!0,icon:(0,O.jsx)(T,{icon:t?a:d,size:`sm`}),onClick:r}):null,(0,O.jsx)(C,{label:n?`${e.label} copied`:`Copy ${e.label}`,variant:`ghost`,size:`sm`,isIconOnly:!0,icon:(0,O.jsx)(T,{icon:n?c:o,size:`sm`}),onClick:i})]})}function ge({isOverlay:e,width:t,gateItems:n,gateOpen:r,prodIssued:i,greenCount:a,revealedKeys:o,copiedKeyId:l,onToggleReveal:d,onCopy:m,onIssue:g,onClose:v}){return(0,O.jsx)(`aside`,{className:`pop-vault${e?` pop-vault-overlay`:``}`,style:e?void 0:{width:t},"aria-label":`Credential vault`,children:(0,O.jsx)(`div`,{className:`pop-vault-scroll`,children:(0,O.jsxs)(b,{gap:2,children:[(0,O.jsxs)(`div`,{className:`pop-vault-section-head`,children:[(0,O.jsx)(x,{level:2,children:`Credential vault`}),(0,O.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),e?(0,O.jsx)(C,{label:`Close vault`,isIconOnly:!0,variant:`ghost`,size:`sm`,icon:(0,O.jsx)(T,{icon:s,size:`sm`}),onClick:v}):null]}),(0,O.jsxs)(`div`,{className:`pop-vault-section-head`,children:[(0,O.jsx)(`span`,{className:`pop-section-label`,children:`Sandbox`}),(0,O.jsx)(`span`,{style:{flexShrink:0},children:(0,O.jsx)(E,{size:`sm`,color:`orange`,label:`Test mode`})})]}),(0,O.jsx)(b,{gap:0,children:G.map(e=>(0,O.jsx)(X,{credential:e,revealed:o.has(e.id),copied:l===e.id,onToggleReveal:()=>d(e.id),onCopy:()=>m(e)},e.id))}),(0,O.jsx)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Webhook secret rotated 30 Jun 2026 — connectors signing with the retired value will fail CT-04.`}),(0,O.jsx)(w,{}),(0,O.jsxs)(`div`,{className:`pop-vault-section-head`,children:[(0,O.jsx)(`span`,{className:`pop-section-label`,children:`Production gate`}),(0,O.jsx)(`span`,{style:{flexShrink:0},children:i?(0,O.jsx)(E,{size:`sm`,color:`green`,label:`Issued`}):r?(0,O.jsx)(E,{size:`sm`,color:`green`,label:`Open`}):(0,O.jsx)(E,{size:`sm`,color:`default`,label:`Locked`})})]}),(0,O.jsx)(b,{gap:0,role:`list`,"aria-label":`Production gate checklist`,children:n.map(e=>(0,O.jsxs)(`div`,{className:`pop-gate-row`,role:`listitem`,children:[e.satisfied?(0,O.jsx)(`span`,{style:{color:M,display:`inline-flex`,flexShrink:0},children:(0,O.jsx)(T,{icon:c,size:`xsm`,color:`inherit`})}):(0,O.jsx)(`span`,{style:{color:P,display:`inline-flex`,flexShrink:0},children:(0,O.jsx)(T,{icon:u,size:`xsm`,color:`inherit`})}),(0,O.jsx)(S,{type:`body`,size:`sm`,color:e.satisfied?`primary`:`secondary`,children:e.label}),e.sub==null?null:(0,O.jsx)(`span`,{className:`pop-mono`,style:{marginLeft:`auto`,color:`var(--color-text-secondary)`},children:e.sub})]},e.id))}),i?(0,O.jsxs)(O.Fragment,{children:[(0,O.jsx)(b,{gap:0,children:ce.map(e=>(0,O.jsx)(X,{credential:e,revealed:o.has(e.id),copied:l===e.id,onToggleReveal:()=>d(e.id),onCopy:()=>m(e)},e.id))}),(0,O.jsxs)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:[`Issued `,V,` by `,R.noor.name,`. Live keys inherit the sandbox webhook route until launch review.`]})]}):r?(0,O.jsxs)(`div`,{className:`pop-gate-open`,children:[(0,O.jsxs)(_,{gap:2,vAlign:`center`,children:[(0,O.jsx)(`span`,{style:{color:A,display:`inline-flex`},children:(0,O.jsx)(T,{icon:h,size:`sm`,color:`inherit`})}),(0,O.jsx)(S,{type:`label`,size:`sm`,children:`All checks green — gate open`})]}),(0,O.jsx)(S,{type:`supporting`,size:`xsm`,color:`secondary`,children:`Issuing creates the live key pair and ticks milestone 5. This is logged to the console.`}),(0,O.jsx)(_,{gap:2,children:(0,O.jsx)(C,{label:`Issue production credentials`,variant:`primary`,size:`sm`,icon:(0,O.jsx)(T,{icon:f,size:`sm`}),onClick:g})})]}):(0,O.jsxs)(`div`,{className:`pop-gate-locked`,children:[(0,O.jsxs)(_,{gap:2,vAlign:`center`,children:[(0,O.jsx)(T,{icon:p,size:`sm`,color:`secondary`}),(0,O.jsx)(S,{type:`label`,size:`sm`,color:`secondary`,children:`Production keys locked`})]}),(0,O.jsxs)(S,{type:`supporting`,size:`xsm`,color:`secondary`,hasTabularNumbers:!0,children:[`Unlocks when all 8 conformance tests are green — currently `,a,`/8. Fix and re-run the failing tests in the sandbox console.`]})]})]})})})}function _e(e){return e instanceof HTMLElement&&(e.tagName===`INPUT`||e.tagName===`TEXTAREA`||e.isContentEditable)}function ve(e){return!e.needsFix||e.fixApplied?{status:`pass`,lines:e.passLines}:{status:`fail`,lines:e.failLines??e.passLines}}function Z(){let e=(0,D.useRef)(null),t=ue(e),n=re(`(max-width: 1279px)`),r=re(`(max-width: 1023px)`),i=t>0?t<1200:n,a=t>0?t<1e3:r,o=a?200:i?240:280,l=i?300:340,u={showEndpoint:!a,showDuration:!i&&!a},[d,p]=(0,D.useState)(oe),[h,g]=(0,D.useState)(se),[_,y]=(0,D.useState)(100),[b,x]=(0,D.useState)(0),[w,k]=(0,D.useState)(`CT-04`),[P,F]=(0,D.useState)(!1),[I,H]=(0,D.useState)(()=>new Set),[U,W]=(0,D.useState)(null),[G,K]=(0,D.useState)(!1),[fe,q]=(0,D.useState)(``),J=(0,D.useRef)(new Map),Y=(0,D.useRef)(null),X=d.filter(e=>e.status===`pass`).length,Z=d.filter(e=>e.status===`fail`).length,ye=d.filter(e=>e.status===`not-run`).length,be=[{id:`conformance`,label:`All conformance tests green`,satisfied:X===8,sub:`${X}/8`},{id:`webhook`,label:`Webhook endpoint verified`,satisfied:!0,sub:`30 Jun`},{id:`mtls`,label:`Mutual TLS client cert uploaded`,satisfied:!0,sub:`18 Jun`}],Q=be.every(e=>e.satisfied),$=le(X,Q,P),xe=$.filter(e=>e.state===`done`).length,Se=`Readiness ${Math.round(xe/$.length*100)}% · ${xe}/${$.length} milestones`,Ce=(0,D.useCallback)(e=>{let t=B[b%B.length],n=b+1;x(e=>e+1);let r=d.filter(t=>e.includes(t.id));if(r.length===0)return;let i=[],a=_;i.push({id:a++,stamp:t,kind:`header`,text:`── run #${n} · ${V} ${t} · ${r.length===1?r[0].id:`${r.length} tests`} ──`});let o=new Map;for(let e of r){let t=ve(e);o.set(e.id,t.status);for(let e of t.lines)i.push({id:a++,stamp:e.at,kind:e.kind,text:e.text})}y(a),g(e=>[...e,...i]),p(e=>e.map(e=>o.has(e.id)?{...e,status:o.get(e.id),lastRun:`${V} · ${t.slice(0,5)}`}:e));let s=d.filter(e=>o.has(e.id)?o.get(e.id)===`pass`:e.status===`pass`).length,c=r.map(e=>`${e.id} ${o.get(e.id)===`pass`?`passed`:`failed`}`).join(`, `);s===8&&X<8?(q(`${c}. All 8 conformance tests green — sandbox conformance milestone complete, production credential gate open.`),K(!0)):q(`${c}. ${s} of 8 tests green.`)},[d,b,_,X]),we=(0,D.useCallback)(e=>{let t=d.find(t=>t.id===e);t?.remediation==null||t.fixApplied||(p(t=>t.map(t=>t.id===e?{...t,fixApplied:!0}:t)),g(e=>[...e,{id:_,stamp:``,kind:`info`,text:t.remediation.logText}]),y(e=>e+1),q(`${t.remediation.title} — fix applied. Re-run ${e} to verify.`))},[d,_]),Te=(0,D.useCallback)(()=>{Q&&!P&&(F(!0),g(e=>[...e,{id:_,stamp:``,kind:`pass`,text:`✔ credentials: production key pair issued (…${ce[0].value.slice(-4)}) · milestone 5 complete`}]),y(e=>e+1),q(`Production credentials issued. Milestone 5 complete — launch review is now available.`))},[Q,P,_]),Ee=(0,D.useCallback)(()=>{g([]),q(`Console cleared.`)},[]),De=(0,D.useCallback)(e=>{H(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},[]),Oe=(0,D.useCallback)(e=>{try{navigator.clipboard?.writeText(e.value).catch(()=>void 0)}catch{}W(e.id),q(`${e.label} copied.`)},[]),ke=(0,D.useCallback)(()=>{K(!0)},[]),Ae=(0,D.useCallback)(()=>{K(!1),Y.current?.focus()},[]),je=(0,D.useCallback)(()=>{let e=d.find(e=>e.status!==`pass`)??d[0];k(e.id),J.current.get(e.id)?.focus()},[d]),Me=e=>{e.key!==`Escape`||_e(e.target)||(a&&G?Ae():w!=null&&k(null))},Ne=e=>t=>{let n=J.current;t==null?n.delete(e):n.set(e,t)},Pe=!a||G;return(0,O.jsxs)(`div`,{className:L,onKeyDown:Me,children:[(0,O.jsx)(`style`,{children:ae}),(0,O.jsx)(`span`,{"aria-live":`polite`,role:`status`,className:`pop-visually-hidden`,children:fe}),(0,O.jsx)(v,{height:`fill`,header:(0,O.jsx)(te,{padding:0,hasDivider:!0,children:(0,O.jsxs)(`div`,{className:`pop-header-bar`,children:[(0,O.jsx)(de,{}),(0,O.jsx)(S,{type:`label`,size:`sm`,children:`Partnerly`}),(0,O.jsxs)(S,{type:`supporting`,size:`xsm`,color:`secondary`,maxLines:1,children:[`Partner Portal · `,z.partner,` · `,z.appName,` · `,z.apiVersion]}),(0,O.jsx)(`span`,{style:{flexShrink:0},children:(0,O.jsx)(E,{size:`sm`,color:`orange`,label:`SANDBOX`})}),(0,O.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),(0,O.jsx)(`span`,{className:`pop-header-stat`,children:Se}),(0,O.jsx)(ne,{name:R.noor.name,size:`md`})]})}),content:(0,O.jsx)(ee,{padding:0,children:(0,O.jsxs)(`div`,{ref:e,className:`pop-view-root`,children:[(0,O.jsx)(pe,{milestones:$,railW:o,onOpenConformance:je,onOpenVault:a?ke:()=>Y.current?.focus()}),(0,O.jsxs)(`div`,{className:`pop-main-col`,children:[(0,O.jsxs)(`div`,{className:`pop-toolbar`,children:[(0,O.jsx)(`span`,{className:`pop-section-label`,children:`Conformance suite`}),(0,O.jsx)(C,{label:`Run all`,variant:`primary`,size:`sm`,icon:(0,O.jsx)(T,{icon:m,size:`sm`}),onClick:()=>Ce(d.map(e=>e.id))}),(0,O.jsxs)(`span`,{className:`pop-chip`,style:{color:M,borderColor:M},children:[(0,O.jsx)(T,{icon:c,size:`xsm`,color:`inherit`}),`${X} pass`]}),(0,O.jsxs)(`span`,{className:`pop-chip`,style:Z>0?{color:N,borderColor:N,backgroundColor:ie}:void 0,children:[(0,O.jsx)(T,{icon:s,size:`xsm`,color:`inherit`}),`${Z} fail`]}),(0,O.jsx)(`span`,{className:`pop-chip`,style:{color:`var(--color-text-secondary)`},children:`${ye} not run`}),(0,O.jsx)(`span`,{style:{flex:1},"aria-hidden":!0}),a?(0,O.jsxs)(`button`,{type:`button`,ref:Y,className:`pop-chip pop-focusable pop-fade`,style:{cursor:`pointer`,...Q&&!P?{borderColor:A,backgroundColor:j}:{}},"aria-expanded":G,onClick:ke,children:[(0,O.jsx)(T,{icon:f,size:`xsm`,color:`inherit`}),`Vault`]}):null]}),(0,O.jsx)(`div`,{className:`pop-test-scroll`,children:d.map(e=>(0,O.jsx)(me,{test:e,expanded:w===e.id,geometry:u,onToggleExpand:()=>k(t=>t===e.id?null:e.id),onRun:()=>Ce([e.id]),onApplyFix:()=>we(e.id),rowRef:Ne(e.id)},e.id))}),(0,O.jsx)(he,{lines:h,onClear:Ee})]}),Pe?(0,O.jsx)(ge,{isOverlay:a,width:l,gateItems:be,gateOpen:Q,prodIssued:P,greenCount:X,revealedKeys:I,copiedKeyId:U,onToggleReveal:De,onCopy:Oe,onIssue:Te,onClose:Ae}):null]})})})]})}export{Z as default};