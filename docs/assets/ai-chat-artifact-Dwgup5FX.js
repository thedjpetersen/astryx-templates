import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{n as r,t as i}from"./LayoutContent-4DYfvdxZ.js";import{t as a}from"./LayoutHeader-DS6zIQuH.js";import{t as o}from"./LayoutPanel-wAuDvjKy.js";import{t as s}from"./Stack-Cij4UI2C.js";import{t as c}from"./StackItem-CVY5Ztvv.js";import{t as l}from"./HStack-Bnspi2EH.js";import{t as u}from"./Text-Dke3CygZ.js";import{t as d}from"./Heading-CKSkzXzf.js";import{t as f}from"./ChatComposer-BgzbUGlA.js";import{t as p}from"./ChatLayout-B02b3Esm.js";import{i as m,n as h,r as g,t as _}from"./ChatSystemMessage-C7sztUFc.js";import{t as v}from"./ChatMessageMetadata-Zq2pEdJo.js";import{a as y,n as b,t as x}from"./mergeProps-BxnM60Kq.js";import{t as S}from"./getKey-D1BTilm0.js";import{t as C}from"./Badge-2gi5ibPC.js";import{t as w}from"./Icon-_cNeXi8j.js";import{i as T,r as E}from"./InputGroupContext-DU1O5jaA.js";import{a as D}from"./SizeContext-ClfxGL11.js";import{t as O}from"./useTranslator-BqajpRNU.js";import{t as k}from"./Avatar-EAHSL5SL.js";import{t as A}from"./Button-Dr23zJeb.js";import{t as j}from"./CodeBlock-ObYmFr67.js";import{t as M}from"./Divider-Be7VdbYD.js";import{t as N}from"./IconButton-ZezeP7wC.js";import{n as P,t as F}from"./SegmentedControlItem-enHZeC_a.js";import{t as ee}from"./Selector-D6z_6khO.js";import{t as te}from"./StatusDot-WKccGC_T.js";import{t as I}from"./Timestamp-EURc58jO.js";import{t as L}from"./useMediaQuery-C7ESoUVk.js";import{t as R}from"./refresh-cw-D3bcCBDC.js";import{t as z}from"./plus-DXu2vfEC.js";var B=e(t(),1),V=n(),H={root:{k1xSpc:`x78zum5`,kXwgrk:`xdt5ytf`,keoZOQ:`xtbrsbv`,$$css:!0},chevronTransition:{kmkexE:`x1ob6yzd x9kvfbb`,$$css:!0},chevronExpanded:{k3aq6I:`x19jd1h0`,$$css:!0},callRow:{k1xSpc:`x78zum5`,kGNEyG:`x6s0dn4`,kOIVth:`x1s4dlld`,kAzted:`xjwf9q1`,k8WAf4:`x13f7esw`,$$css:!0},callRowFocusInset:{kInvED:`x1nw7mhf`,$$css:!0},callRowClickable:{kkrTdU:`x1ypdohk x16khyan`,kaIpWk:`xh6dtrn`,kg3NbH:`x7a5moj`,kUOVxO:`xtedp8i`,k9dgf8:`xoevpu5`,$$css:!0},callRowToggle:{kkrTdU:`x1ypdohk x16khyan`,$$css:!0},statusIcon:{kVAEAm:`x1n2onr6`,k1xSpc:`x3nfvp2`,kGNEyG:`x6s0dn4`,kjj79g:`xl56j7k`,kmuXW:`x2lah0s`,kzqmXN:`x1kky2od`,kZKoxP:`xlup9mm`,kaIpWk:`xjspbzw`,$$css:!0},nodePill:{kmuXW:`x2lah0s`,$$css:!0},colorPending:{kMwMTN:`xnbbluu`,$$css:!0},colorRunning:{kMwMTN:`xqwr325`,$$css:!0},colorComplete:{kMwMTN:`x1vau044`,$$css:!0},colorError:{kMwMTN:`xskb5cx`,$$css:!0}},U={pending:`clock`,running:null,complete:`success`,error:`error`},W={pending:H.colorPending,running:H.colorRunning,complete:H.colorComplete,error:H.colorError};function G(e,t,n){if(t===`error`&&n!=null)return e(`@astryx.chatToolCalls.error`,{message:n});switch(t){case`pending`:return e(`@astryx.chatToolCalls.status.pending`);case`running`:return e(`@astryx.chatToolCalls.status.running`);case`complete`:return e(`@astryx.chatToolCalls.status.complete`);case`error`:return e(`@astryx.chatToolCalls.status.error`)}}function K(e){return S(e.key,()=>[e.name,e.status??`complete`,e.target??``,e.node??``,e.duration??``,e.additions?.toString()??``,e.deletions?.toString()??``,e.errorMessage??``].join(``))}function q({call:e,hasClippedFocusRing:t=!1}){let n=O(),r=e.status??`complete`,i=e.resultDetail!=null,[a,o]=(0,B.useState)(!1),s=(0,B.useId)(),c=G(n,r,e.errorMessage),l=i?()=>o(e=>!e):void 0,u=(0,V.jsxs)(`div`,{role:i?`button`:void 0,tabIndex:i?0:void 0,"aria-expanded":i?a:void 0,"aria-controls":i&&a?s:void 0,onClick:l,onKeyDown:i?e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),l?.())}:void 0,...D.focusVisible(H.callRow,i&&H.callRowClickable,i&&t&&H.callRowFocusInset),children:[(0,V.jsxs)(`span`,{title:r===`error`?e.errorMessage:void 0,...y(H.statusIcon,W[r]),children:[r===`running`||r===`pending`?(0,V.jsx)(T,{size:`sm`,shade:`subtle`,"aria-hidden":`true`}):(0,V.jsx)(w,{icon:U[r]??`success`,size:`xsm`,color:`inherit`}),(0,V.jsx)(E,{children:c})]}),(0,V.jsx)(`span`,{className:`x141an7d x1ltkj2j x9m5x89 x1e4wzip xv1l7n4 xuxw1ft xb3r6kr xlyipyv xs83m0k x13n9wmd`,children:e.name}),e.node!=null&&(0,V.jsx)(C,{label:e.node,variant:`neutral`,xstyle:H.nodePill}),e.target!=null&&(0,V.jsx)(`span`,{className:`x141an7d x1ltkj2j x9ynric xv1l7n4 xuxw1ft xb3r6kr xlyipyv x1g3ib7 xeuugli`,children:e.target}),(e.additions!=null||e.deletions!=null||e.stats!=null)&&(0,V.jsxs)(`span`,{className:`x78zum5 x6s0dn4 xzye2dw x141an7d x1ltkj2j x9ynric xv1l7n4 x2lah0s`,children:[e.additions!=null&&(0,V.jsxs)(`span`,{className:`x1caiuuo`,children:[`+`,e.additions]}),e.deletions!=null&&(0,V.jsxs)(`span`,{className:`x1wj83wy`,children:[`-`,e.deletions]}),e.stats]}),e.duration!=null&&r===`complete`&&(0,V.jsx)(`span`,{className:`x141an7d x1ltkj2j x9ynric xv1l7n4 xuxw1ft x2lah0s`,children:e.duration}),i&&(0,V.jsx)(`span`,{className:`x3nfvp2 x6s0dn4 xl56j7k x2lah0s x6jxa94 x1v9usgg xv1l7n4 xvc5jky`,children:(0,V.jsx)(w,{icon:`chevronDown`,size:`xsm`,color:`inherit`,xstyle:[H.chevronTransition,a&&H.chevronExpanded]})})]});return i?(0,V.jsxs)(`div`,{children:[u,a&&(0,V.jsx)(`div`,{id:s,className:`x1f43n9v x1wesfrj`,children:e.resultDetail})]}):u}function J(e){let t=O(),{calls:n,label:r,isExpanded:i,defaultIsExpanded:a,onExpandedChange:o,xstyle:s,className:c,style:l,ref:u,...d}=e,[f,p]=(0,B.useState)(a??!1),m=(0,B.useId)(),h=i!==void 0,g=h?i:f,_=(0,B.useCallback)(()=>{let e=!g;h||p(e),o?.(e)},[g,h,o]);if(n.length===0)return null;if(n.length===1)return(0,V.jsx)(`div`,{ref:u,...x(b(`chat-tool-calls`),y(H.root,s),c,l),...d,children:(0,V.jsx)(q,{call:n[0]})});let v=n[n.length-1],S=v.status??`complete`,C=G(t,S,v.errorMessage);return(0,V.jsxs)(`div`,{ref:u,...x(b(`chat-tool-calls`),y(H.root,s),c,l),...d,children:[(0,V.jsxs)(`div`,{role:`button`,tabIndex:0,"aria-expanded":g,"aria-controls":m,onClick:_,onKeyDown:e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),_())},...D.focusVisible(H.callRow,H.callRowToggle),children:[g?(0,V.jsxs)(V.Fragment,{children:[(0,V.jsx)(`span`,{className:`x3nfvp2 x6s0dn4 xl56j7k x2lah0s x1kky2od xlup9mm xv1l7n4`,children:(0,V.jsx)(w,{icon:`wrench`,size:`sm`,color:`inherit`})}),(0,V.jsx)(`span`,{className:`x141an7d x1ltkj2j x9ynric x1e4wzip xv1l7n4`,children:r??t(`@astryx.chatToolCalls.groupLabel`,{count:n.length})})]}):(0,V.jsxs)(V.Fragment,{children:[(0,V.jsxs)(`span`,{...y(H.statusIcon,W[S]),children:[S===`running`||S===`pending`?(0,V.jsx)(T,{size:`sm`,shade:`subtle`,"aria-hidden":`true`}):(0,V.jsx)(w,{icon:U[S]??`success`,size:`xsm`,color:`inherit`}),(0,V.jsx)(E,{children:C})]}),(0,V.jsx)(`span`,{className:`x141an7d x1ltkj2j x9m5x89 x1e4wzip xv1l7n4 xuxw1ft xb3r6kr xlyipyv xs83m0k x13n9wmd`,children:v.name}),v.target!=null&&(0,V.jsx)(`span`,{className:`x141an7d x1ltkj2j x9ynric xv1l7n4 xuxw1ft xb3r6kr xlyipyv x1g3ib7 xeuugli`,children:v.target})]}),(0,V.jsx)(`span`,{className:`x3nfvp2 x6s0dn4 x1lsbc85 x141an7d x1ltkj2j x9ynric xv1l7n4 x2lah0s`,children:!g&&(0,V.jsxs)(V.Fragment,{children:[(0,V.jsx)(w,{icon:`wrench`,size:`xsm`,color:`inherit`}),n.length]})}),(0,V.jsx)(`span`,{className:`x3nfvp2 x6s0dn4 xl56j7k x2lah0s x6jxa94 x1v9usgg xv1l7n4`,children:(0,V.jsx)(w,{icon:`chevronDown`,size:`xsm`,color:`inherit`,xstyle:[H.chevronTransition,g&&H.chevronExpanded]})})]}),(0,V.jsx)(`div`,{id:m,inert:!g||void 0,...{0:{className:`xrvj5dj xihq33y xb0j27v x9kvfbb`},1:{className:`xrvj5dj xb0j27v x9kvfbb x1tu4anv`}}[!!g|0],children:(0,V.jsx)(`div`,{className:`xb3r6kr x2lwn1j x7a5moj xtedp8i`,children:(0,V.jsx)(`div`,{className:`x78zum5 xdt5ytf x7a5moj xtedp8i`,children:n.map(e=>(0,V.jsx)(q,{call:e,hasClippedFocusRing:!0},K(e)))})})})]})}J.displayName=`ChatToolCalls`;var Y={chatColumn:{height:`100%`,minHeight:0},chatFill:{flex:1,minHeight:0},artifactColumn:{height:`100%`,minHeight:0},artifactHeader:{alignItems:`center`,paddingInline:`var(--spacing-4)`,paddingBlock:`var(--spacing-3)`,flexWrap:`wrap`},artifactTitle:{minWidth:0},artifactBody:{minHeight:0,overflowY:`auto`,padding:`var(--spacing-4)`},artifactFooter:{alignItems:`center`,paddingInline:`var(--spacing-4)`,paddingBlock:`var(--spacing-2)`},versionChipRow:{paddingTop:`var(--spacing-1)`},headerTitle:{minWidth:0},buttonTapTarget:{height:40},iconTapTarget:{width:40,height:40},segmentedTapTarget:{"--size-element-sm":`40px`}},ne=`Churn risk scoring query`,X=`atlas-swe-2`,Z=`churn_risk_scores.sql`,Q={you:{name:`Dana Whitfield`},assistant:{name:`Forge Assist`}},$=[{id:`v1`,label:`v1 · Baseline 30-day score`,savedAt:`2026-07-01T14:02:00`,code:`-- churn_risk_scores.sql
-- v1: baseline churn-risk score from 30-day product activity.
WITH activity AS (
  SELECT
    account_id,
    COUNT(*) AS events_30d,
    COUNT(DISTINCT user_id) AS active_seats
  FROM product_events
  WHERE event_at >= DATE '2026-06-01'
  GROUP BY account_id
)
SELECT
  a.account_id,
  acc.plan_tier,
  a.events_30d,
  a.active_seats,
  ROUND(1.0 - LEAST(a.events_30d / 500.0, 1.0), 3) AS churn_risk
FROM activity a
JOIN accounts acc
  ON acc.id = a.account_id
ORDER BY churn_risk DESC;`},{id:`v2`,label:`v2 · 90-day window with decay`,savedAt:`2026-07-01T14:09:00`,code:`-- churn_risk_scores.sql
-- v2: 90-day trailing window; recent weeks weigh more (0.85 decay).
WITH weekly AS (
  SELECT
    account_id,
    DATE_TRUNC('week', event_at) AS week_start,
    COUNT(*) AS events,
    COUNT(DISTINCT user_id) AS active_seats
  FROM product_events
  WHERE event_at >= DATE '2026-04-02'
  GROUP BY account_id, DATE_TRUNC('week', event_at)
),
decayed AS (
  SELECT
    account_id,
    SUM(events * POWER(0.85,
      DATE_DIFF('week', week_start, DATE '2026-07-01'))) AS weighted_events,
    MAX(active_seats) AS peak_seats
  FROM weekly
  GROUP BY account_id
)
SELECT
  d.account_id,
  acc.plan_tier,
  ROUND(d.weighted_events, 1) AS weighted_events,
  d.peak_seats,
  ROUND(1.0 - LEAST(d.weighted_events / 1200.0, 1.0), 3) AS churn_risk
FROM decayed d
JOIN accounts acc
  ON acc.id = d.account_id
ORDER BY churn_risk DESC;`},{id:`v3`,label:`v3 · Plan-tier weights + tickets`,savedAt:`2026-07-01T14:17:00`,code:`-- churn_risk_scores.sql
-- v3: adds plan-tier weighting and an open-ticket pressure signal.
WITH weekly AS (
  SELECT
    account_id,
    DATE_TRUNC('week', event_at) AS week_start,
    COUNT(*) AS events,
    COUNT(DISTINCT user_id) AS active_seats
  FROM product_events
  WHERE event_at >= DATE '2026-04-02'
  GROUP BY account_id, DATE_TRUNC('week', event_at)
),
decayed AS (
  SELECT
    account_id,
    SUM(events * POWER(0.85,
      DATE_DIFF('week', week_start, DATE '2026-07-01'))) AS weighted_events,
    MAX(active_seats) AS peak_seats
  FROM weekly
  GROUP BY account_id
),
tickets AS (
  SELECT
    account_id,
    COUNT(*) FILTER (WHERE status = 'open') AS open_tickets
  FROM support_tickets
  WHERE opened_at >= DATE '2026-04-02'
  GROUP BY account_id
)
SELECT
  d.account_id,
  acc.plan_tier,
  ROUND(d.weighted_events, 1) AS weighted_events,
  COALESCE(t.open_tickets, 0) AS open_tickets,
  ROUND(
    (1.0 - LEAST(d.weighted_events / 1200.0, 1.0))
      * CASE acc.plan_tier
          WHEN 'enterprise' THEN 1.25
          WHEN 'growth' THEN 1.0
          ELSE 0.8
        END
      + LEAST(COALESCE(t.open_tickets, 0) * 0.03, 0.15),
    3) AS churn_risk
FROM decayed d
JOIN accounts acc
  ON acc.id = d.account_id
LEFT JOIN tickets t
  ON t.account_id = d.account_id
ORDER BY churn_risk DESC;`}],re=$[$.length-1].id,ie=[{id:`m1`,sender:`user`,time:`2026-07-01T14:01:00`,text:`Write a SQL query that scores every account for churn risk using product activity. We are on Trino; the events live in product_events.`},{id:`m2`,sender:`assistant`,time:`2026-07-01T14:02:00`,text:`Created churn_risk_scores.sql. v1 scores each account on 30-day event volume normalized against a 500-events/month healthy baseline, joined to accounts for plan tier. Accounts sort riskiest first.`,toolCall:{name:`create_artifact`,duration:`1.8s`,additions:21,deletions:0},versionId:`v1`},{id:`m3`,sender:`user`,time:`2026-07-01T14:07:00`,text:`30 days is too twitchy — accounts look churned after one quiet sprint. Can we look at a 90-day window but still favor recent behavior?`},{id:`m4`,sender:`assistant`,time:`2026-07-01T14:09:00`,text:`Updated to v2: activity is bucketed by week over a 90-day trailing window, then exponentially decayed at 0.85 per week — a quiet fortnight now dents the score instead of zeroing it. The healthy baseline moves to 1,200 weighted events.`,toolCall:{name:`update_artifact`,duration:`2.4s`,additions:19,deletions:8},versionId:`v2`},{id:`m5`,sender:`user`,time:`2026-07-01T14:14:00`,text:`Nice. Last thing: enterprise accounts deserve extra caution, and open support tickets should push risk up a bit.`},{id:`m6`,sender:`assistant`,time:`2026-07-01T14:17:00`,text:`Done in v3. Enterprise scores are amplified 1.25x (starter dampened to 0.8x), and each open ticket adds 0.03 risk, capped at +0.15 so tickets nudge rather than dominate. Ready to run against the warehouse.`,toolCall:{name:`update_artifact`,duration:`2.1s`,additions:24,deletions:3},versionId:`v3`}];function ae({message:e,isCompact:t,onOpenVersion:n}){let r=e.sender===`user`;return(0,V.jsxs)(g,{sender:e.sender,avatar:r?void 0:(0,V.jsx)(k,{name:Q.assistant.name,size:`md`}),children:[(0,V.jsx)(h,{name:r?void 0:Q.assistant.name,metadata:(0,V.jsx)(v,{timestamp:(0,V.jsx)(I,{value:e.time,format:`time`})}),children:e.text}),e.toolCall!=null&&(0,V.jsx)(J,{calls:[{key:`${e.id}-tool`,name:e.toolCall.name,target:Z,status:`complete`,duration:e.toolCall.duration,additions:e.toolCall.additions,deletions:e.toolCall.deletions}]}),e.versionId!=null&&(0,V.jsx)(`div`,{style:Y.versionChipRow,children:(0,V.jsx)(A,{label:`Open ${Z} · ${e.versionId}`,variant:`secondary`,size:`sm`,style:t?Y.buttonTapTarget:void 0,onClick:()=>n(e.versionId)})})]})}function oe(){let[e,t]=(0,B.useState)(re),[n,h]=(0,B.useState)(!1),[g,v]=(0,B.useState)(``),[y,b]=(0,B.useState)(`artifact`),x=L(`(max-width: 768px)`),S=L(`(max-width: 1200px)`),T=x?Y.buttonTapTarget:void 0,E=$.find(t=>t.id===e)??$[$.length-1],D=E.code.split(`
`).length,O=e=>{t(e),h(!1)},k=e=>{O(e),x&&b(`artifact`)},H=()=>{typeof navigator<`u`&&navigator.clipboard!=null&&navigator.clipboard.writeText(E.code),h(!0)},U=(0,V.jsx)(s,{direction:`vertical`,style:Y.chatColumn,children:(0,V.jsx)(c,{size:`fill`,style:Y.chatFill,children:(0,V.jsx)(p,{composer:(0,V.jsx)(f,{placeholder:`Ask Forge Assist to refine the query...`,value:g,onChange:v,onSubmit:()=>v(``)}),children:(0,V.jsxs)(m,{density:`balanced`,children:[(0,V.jsx)(_,{variant:`divider`,children:`Wednesday, July 1`}),(0,V.jsx)(_,{children:`Forge Assist can create and edit workspace files.`}),ie.map(e=>(0,V.jsx)(ae,{message:e,isCompact:x,onOpenVersion:k},e.id))]})})})}),W=(0,V.jsxs)(s,{direction:`vertical`,style:Y.artifactColumn,children:[(0,V.jsxs)(l,{gap:2,style:Y.artifactHeader,children:[(0,V.jsx)(c,{size:`fill`,style:Y.artifactTitle,children:(0,V.jsxs)(l,{gap:2,vAlign:`center`,children:[(0,V.jsx)(d,{level:3,maxLines:1,children:Z}),(0,V.jsx)(C,{label:`SQL`,variant:`neutral`})]})}),(0,V.jsx)(ee,{label:`Version`,isLabelHidden:!0,size:`sm`,options:$.map(e=>({value:e.id,label:e.label})),value:E.id,onChange:O,controlStyle:T}),(0,V.jsx)(A,{label:n?`Copied`:`Copy`,variant:`secondary`,size:`sm`,style:T,onClick:H}),(0,V.jsx)(A,{label:`Open in editor`,size:`sm`,style:T,onClick:()=>{}})]}),(0,V.jsx)(M,{}),(0,V.jsx)(c,{size:`fill`,style:Y.artifactBody,children:(0,V.jsx)(j,{code:E.code,language:`sql`,width:`100%`,hasLineNumbers:!0})}),(0,V.jsx)(M,{}),(0,V.jsxs)(l,{gap:2,style:Y.artifactFooter,children:[(0,V.jsx)(c,{size:`fill`,children:(0,V.jsxs)(u,{type:`supporting`,color:`secondary`,maxLines:1,children:[D,` lines · generated by `,X]})}),(0,V.jsxs)(u,{type:`supporting`,color:`secondary`,children:[`Saved `,(0,V.jsx)(I,{value:E.savedAt,format:`time`})]})]})]});return(0,V.jsx)(r,{height:`fill`,header:(0,V.jsx)(a,{hasDivider:!0,children:(0,V.jsxs)(l,{gap:3,vAlign:`center`,children:[(0,V.jsx)(c,{size:`fill`,style:Y.headerTitle,children:(0,V.jsxs)(l,{gap:2,vAlign:`center`,children:[(0,V.jsx)(d,{level:1,maxLines:1,children:ne}),!x&&(0,V.jsx)(C,{label:X,variant:`neutral`}),!x&&(0,V.jsx)(te,{variant:`success`,label:`All changes saved`})]})}),x&&(0,V.jsxs)(P,{label:`Workspace view`,value:y,onChange:b,size:`sm`,style:Y.segmentedTapTarget,children:[(0,V.jsx)(F,{label:`Chat`,value:`chat`}),(0,V.jsx)(F,{label:`Artifact`,value:`artifact`})]}),(0,V.jsx)(N,{label:`Regenerate response`,tooltip:`Regenerate response`,icon:(0,V.jsx)(w,{icon:R,size:`sm`,color:`inherit`}),variant:`ghost`,style:x?Y.iconTapTarget:void 0,onClick:()=>{}}),x?(0,V.jsx)(N,{label:`New session`,tooltip:`New session`,icon:(0,V.jsx)(w,{icon:z,size:`sm`,color:`inherit`}),variant:`ghost`,style:Y.iconTapTarget,onClick:()=>{}}):(0,V.jsx)(A,{label:`New session`,variant:`secondary`,icon:(0,V.jsx)(w,{icon:z,size:`sm`}),onClick:()=>{}})]})}),start:x?void 0:(0,V.jsx)(o,{hasDivider:!0,width:S?340:400,padding:0,label:`Conversation`,children:U}),content:(0,V.jsx)(i,{padding:0,children:x&&y===`chat`?U:W})})}export{oe as default};