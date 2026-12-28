import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./AlertDialog-Bh3Np4TX.js";import{n as i,t as a}from"./BreadcrumbItem-0zX_6k2y.js";import{t as o}from"./Button-DGhRcU11.js";import{t as s}from"./Icon-BKpPhTuS.js";import{t as c}from"./IconButton-DnkZ2ba4.js";import{n as l,t as u}from"./LayoutContent-D97yfvce.js";import{t as d}from"./LayoutHeader-9CcHB8_w.js";import{t as f}from"./Markdown-YbYm8gw2.js";import{n as p,t as m}from"./SegmentedControlItem-C0q_VzQh.js";import{t as h}from"./Selector-BQp3LbBb.js";import{t as g}from"./Switch-zTVGX6jz.js";import{n as ee,t as _}from"./Tab-BitfMUyg.js";import{t as v}from"./Token-Gc7MKEHp.js";import{t as y}from"./useClipboard-jnyEjynT.js";import{t as b}from"./useMediaQuery-C7ESoUVk.js";import{t as x}from"./calendar-clock-BJ5iF2Ts.js";import{C as S,E as C,b as w}from"./index-BGrf0ypQ.js";import{t as T}from"./file-search-C3euQYGa.js";import{t as E}from"./globe-dbVGYcrn.js";import{t as te}from"./lock-DW4tQ2n9.js";import{t as D}from"./message-square-W-SEFHjn.js";import{t as O}from"./square-terminal-CVAB7eyX.js";import{t as k}from"./terminal-Ch5jYT60.js";var A=e(t(),1),j=n(),M=`---
name: pr-review
description: Review an open pull request against the team checklist.
---

# PR review

Use this skill when someone asks for a review of an open pull
request, or when a scheduled run finds one that has waited for
more than a day.

## Steps

1. Run \`scripts/fetch-diff.sh <number>\` to get the diff and the
   description. Stop if the pull request is a draft.
2. Read \`checks.yaml\`. Apply every check whose \`paths\` match.
3. Post one inline comment per finding. Quote the line, say what
   breaks, and suggest a change.
4. Finish with a summary of at most five sentences.

## What not to do

- Do not approve or merge. A person does that.
- Do not repeat what the linter already says.
- Do not comment on code the pull request did not touch.
`,N=`---
name: pr-review
description: Review an open pull request against the team checklist.
---

# PR review

Use this skill when someone asks for a review of an open pull
request.

## Steps

1. Run \`scripts/fetch-diff.sh <number>\` to get the diff and the
   description.
2. Read \`checks.yaml\`. Apply every check whose \`paths\` match.
3. Post one inline comment per finding. Quote the line, say what
   breaks, and suggest a change.
4. Finish with a summary.

## What not to do

- Do not approve or merge. A person does that.
- Do not repeat what the linter already says.
`,P=`---
name: pr-review
description: Review an open pull request against the team checklist.
---

# PR review

Use this skill when someone asks for a review of an open pull
request.

## Steps

1. Run \`scripts/fetch-diff.sh <number>\` to get the diff and the
   description.
2. Work through the checklist below.
3. Post one inline comment per finding.
4. Finish with a summary.

## Checklist

- Correctness: does the change do what the title says?
- Tests: new behavior needs new coverage.
- Naming: no abbreviations in exported names.
`,F=`#!/usr/bin/env bash
# Prints the description and diff of one pull request.
set -euo pipefail

pr="\${1:?usage: fetch-diff.sh <number>}"
max_files="$(jq -r .maxFiles config.json)"

if [[ "$(gh pr view "$pr" --json isDraft -q .isDraft)" == "true" ]]; then
  echo "pull request $pr is a draft, skipping" >&2
  exit 3
fi

files="$(gh pr view "$pr" --json files -q '.files | length')"
if (( files > max_files )); then
  echo "$files files is over the limit of $max_files" >&2
  exit 4
fi

gh pr view "$pr" --json title,body
gh pr diff "$pr"
`,I=`#!/usr/bin/env bash
# Prints the description and diff of one pull request.
set -euo pipefail

pr="$1"

gh pr view "$pr" --json title,body
gh pr diff "$pr"
`,L=`# A check runs when a changed file matches one of its paths.
checks:
  - id: correctness
    paths: ["**/*"]
    ask: Does the change do what the title says?

  - id: tests
    paths: ["src/**"]
    ask: Is every new branch covered by a test?

  - id: migrations
    paths: ["db/migrate/**"]
    ask: Can this run while the old version still serves traffic?
    severity: blocking

  - id: public-api
    paths: ["src/api/**"]
    ask: Would an existing client keep working?
    severity: blocking
`,R=`# A check runs when a changed file matches one of its paths.
checks:
  - id: correctness
    paths: ["**/*"]
    ask: Does the change do what the title says?

  - id: tests
    paths: ["src/**"]
    ask: Is every new branch covered by a test?

  - id: migrations
    paths: ["db/**"]
    ask: Is there a way back?
`,z=`{
  "maxFiles": 60,
  "maxComments": 12,
  "skipDrafts": true
}
`,B=`{
  "maxFiles": 40
}
`,V=[{id:`3.2.0`,date:`26 June 2026`,author:`Jane Park`,note:`Skips drafts, stops at large pull requests, and checks migrations for safe rollout.`,files:[{path:`SKILL.md`,text:M},{path:`scripts/fetch-diff.sh`,isExecutable:!0,text:F},{path:`checks.yaml`,text:L},{path:`config.json`,text:z}]},{id:`3.1.0`,date:`2 June 2026`,author:`Omar Said`,note:`Moves the checklist into checks.yaml, so each team can have its own.`,files:[{path:`SKILL.md`,text:N},{path:`scripts/fetch-diff.sh`,isExecutable:!0,text:I},{path:`checks.yaml`,text:R},{path:`config.json`,text:B}]},{id:`3.0.0`,date:`11 May 2026`,author:`Jane Park`,note:`First version that comments inline instead of in one long message.`,files:[{path:`SKILL.md`,text:P},{path:`scripts/fetch-diff.sh`,isExecutable:!0,text:I},{path:`config.json`,text:B}]}],H=e=>e?e.replace(/\n$/,``).split(`
`):[];function ne(e,t){let n=H(e),r=H(t),i=Array.from({length:n.length+1},()=>Array(r.length+1).fill(0));for(let e=n.length-1;e>=0;e--)for(let t=r.length-1;t>=0;t--)i[e][t]=n[e]===r[t]?i[e+1][t+1]+1:Math.max(i[e+1][t],i[e][t+1]);let a=[],o=0,s=0;for(;o<n.length||s<r.length;)o<n.length&&s<r.length&&n[o]===r[s]?a.push({kind:`same`,text:n[o],oldNo:++o,newNo:++s}):o<n.length&&(s>=r.length||i[o+1][s]>=i[o][s+1])?a.push({kind:`del`,text:n[o],oldNo:++o}):a.push({kind:`add`,text:r[s],newNo:++s});let c=a.map((e,t)=>a.slice(Math.max(0,t-3),t+4).some(e=>e.kind!==`same`)),l=[],u=0;return a.forEach((e,t)=>{c[t]?(u>0&&l.push({kind:`skip`,text:`${u} unchanged ${u===1?`line`:`lines`}`}),u=0,l.push(e)):u++}),u>0&&l.push({kind:`skip`,text:`${u} unchanged ${u===1?`line`:`lines`}`}),l}function re(e,t){return[...new Set([...t.files,...e?.files??[]].map(e=>e.path))].flatMap(n=>{let r=e?.files.find(e=>e.path===n),i=t.files.find(e=>e.path===n);if(r?.text===i?.text)return[];let a=ne(r?.text??``,i?.text??``);return[{path:n,letter:r?i?`M`:`D`:`A`,added:a.filter(e=>e.kind===`add`).length,removed:a.filter(e=>e.kind===`del`).length,lines:a}]})}var ie=Object.fromEntries(V.map((e,t)=>[e.id,re(V[t+1],e)])),ae={md:[[`heading`,/^#{1,3} .+/],[`key`,/^(name|description)(?=:)/],[`comment`,/^---$/],[`string`,/`[^`]+`/],[`variable`,/^\s*(\d+\.|-)(?= )/]],sh:[[`comment`,/^#.*/],[`string`,/"[^"]*"|'[^']*'/],[`key`,/\b(if|then|fi|exit|set|echo)\b/],[`variable`,/\$\{?[\w:?]+\}?/],[`number`,/\b\d+\b/]],yaml:[[`comment`,/^#.*/],[`string`,/"[^"]*"/],[`key`,/\b[\w-]+(?=:)/],[`variable`,/\bblocking\b/]],json:[[`key`,/"[^"]+"(?=:)/],[`number`,/\b\d+\b/],[`variable`,/\b(true|false)\b/]]},U=e=>e.split(`.`).pop();function W(e,t){let n=[],r=e,i=!0;for(;r;){let e=null;for(let[n,a]of ae[t]){if(!i&&a.source.startsWith(`^`))continue;let t=a.exec(r);t&&t[0]&&(!e||t.index<e.at)&&(e={at:t.index,text:t[0],ink:n})}if(!e){n.push({text:r});break}e.at>0&&n.push({text:r.slice(0,e.at)}),n.push({text:e.text,ink:e.ink}),r=r.slice(e.at+e.text.length),i=!1}return n}var G={"--color-accent":`light-dark(#51650B, #C6DC62)`,"--color-on-accent":`light-dark(#FFFFFF, #1A2100)`,"--color-text-accent":`light-dark(#51650B, #C6DC62)`,"--sk-soft":`light-dark(rgba(81, 101, 11, 0.09), rgba(198, 220, 98, 0.12))`,"--sk-line":`light-dark(#EEF3D6, #33381F)`,"--sk-panel":`light-dark(#F6F8F9, #18191A)`,"--sk-add":`light-dark(#E2F5E6, #17321F)`,"--sk-del":`light-dark(#FCE8E9, #3B1D21)`,"--sk-add-ink":`light-dark(#13743A, #74D391)`,"--sk-del-ink":`light-dark(#B4232F, #FF98A0)`,"--sk-mod-ink":`light-dark(#8A5A00, #F0C05A)`,"--sk-key":`light-dark(#7A3AB0, #CDA2F5)`,"--sk-string":`light-dark(#0B6B57, #7FD6BE)`,"--sk-comment":`light-dark(#64737F, #8C949D)`,"--sk-variable":`light-dark(#A8480B, #F5A86C)`,"--sk-number":`light-dark(#1A5BB8, #8DBBFF)`,"--sk-heading":`light-dark(#51650B, #C6DC62)`},K={chevronOn:{k3aq6I:`x1iffjtl`,$$css:!0}};function q(){return(0,j.jsxs)(`svg`,{viewBox:`0 0 28 28`,"aria-hidden":!0,className:`xgd8bvy x1fgtraw`,children:[(0,j.jsx)(`rect`,{width:`28`,height:`28`,rx:`8`,fill:`var(--color-accent)`}),(0,j.jsx)(`path`,{d:`M7 9.500 14 6l7 3.500v9L14 22l-7-3.500Z M7 9.500l7 3.500 7-3.500M14 13v9`,fill:`none`,stroke:`var(--color-on-accent)`,strokeWidth:`1.800`,strokeLinejoin:`round`})]})}function oe(){return(0,j.jsxs)(`svg`,{viewBox:`0 0 72 72`,"aria-hidden":!0,className:`x1lliihq xh8yej3 xt7dq6l`,children:[(0,j.jsx)(`rect`,{width:`72`,height:`72`,rx:`18`,fill:`#2A3208`}),(0,j.jsxs)(`g`,{fill:`none`,stroke:`#C6DC62`,strokeWidth:`4`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,j.jsx)(`circle`,{cx:`24`,cy:`20`,r:`5`}),(0,j.jsx)(`circle`,{cx:`24`,cy:`52`,r:`5`}),(0,j.jsx)(`path`,{d:`M24 25v22M48 41V30c0-5-3-9-9-9h-4M39 16l-5 5 5 5`}),(0,j.jsx)(`path`,{d:`M41 51l5 5 10-11`,stroke:`#F4F8DC`})]})]})}var se={md:{text:`M`,tone:`blue`},sh:{text:`$`,tone:`green`},yaml:{text:`Y`,tone:`pink`},json:{text:`{}`,tone:`orange`}};function ce({path:e}){let{text:t,tone:n}=se[U(e)];return(0,j.jsx)(`span`,{"aria-hidden":!0,className:`xwz0xwf x1ku5rj1 x1xp8n7a xmix8c7 x12oqio5 x9m5x89 x1k6wstc x1xlr1w8 x2lah0s`,style:{backgroundColor:`var(--color-background-${n})`,color:`var(--color-text-${n})`},children:t})}function J({line:e,lang:t}){return e?W(e,t).map((e,t)=>e.ink?(0,j.jsx)(`span`,{style:{color:`var(--sk-${e.ink})`,fontWeight:e.ink===`heading`?700:void 0},children:e.text},t):e.text):`​`}function Y({text:e,label:t}){let{copy:n,isCopied:r}=y({announce:`Copied`});return(0,j.jsx)(c,{variant:`ghost`,label:r?`Copied`:t,tooltip:r?`Copied`:t,icon:(0,j.jsx)(s,{icon:r?C:w,size:`sm`,color:r?`accent`:`primary`}),onClick:()=>void n(e)})}function le({version:e}){let[t,n]=(0,A.useState)(`SKILL.md`),[r,i]=(0,A.useState)(`code`),[a,o]=(0,A.useState)(null),s=e.files.find(e=>e.path===t)??e.files[0],c=U(s.path),l=H(s.text),u=c===`md`&&r===`read`,[d,h]=a?[Math.min(...a),Math.max(...a)]:[0,0],g=(e,t)=>{e.shiftKey&&a?o([a[0],t]):o(a&&d===t&&h===t?null:[t,t])};return(0,j.jsxs)(`div`,{className:`xmkeg23 x1y0btm7 x14i3s5s x1hviunn xb3r6kr`,children:[(0,j.jsx)(`div`,{role:`tablist`,"aria-label":`Files`,className:`x78zum5 xw2csxc x1rohswg x1bcisfv xso031l x1q0q8m5 xw8gpjh`,children:e.files.map(e=>(0,j.jsxs)(`button`,{type:`button`,role:`tab`,"aria-selected":e.path===s.path,onClick:()=>{n(e.path),o(null)},...{0:{className:`x1n2onr6 x3nfvp2 x6s0dn4 x1j9xkj6 x2lah0s x5kalc8 x1pzlopt xc342km x1lun4ml x18b5jzi x1gejf6u xjbqb8w x1uwx2nv xv1l7n4 x9m5x89 x4z9k3i xuxw1ft x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`},1:{className:`x1n2onr6 x3nfvp2 x6s0dn4 x1j9xkj6 x2lah0s x5kalc8 x1pzlopt xc342km x1lun4ml x18b5jzi x1gejf6u x9m5x89 x4z9k3i xuxw1ft x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2 x10xzikg x1tgivj0 x12jdrxf`}}[e.path===s.path|0],children:[(0,j.jsx)(ce,{path:e.path}),e.path]},e.path))}),(0,j.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x1txdalj x1wxaq2x x1rey3nv x1djylfy xso031l x1q0q8m5 xw8gpjh x4z9k3i xv1l7n4 xss6m8b`,children:[a?(0,j.jsx)(`span`,{children:d===h?`Line ${d}`:`Lines ${d} to ${h}`}):(0,j.jsxs)(`span`,{children:[l.length,` lines`,s.isExecutable?`, executable`:``]}),(0,j.jsx)(`span`,{className:`xvc5jky`}),c===`md`&&(0,j.jsxs)(p,{size:`sm`,label:`Show as`,value:r,onChange:e=>i(e),children:[(0,j.jsx)(m,{value:`code`,label:`Code`}),(0,j.jsx)(m,{value:`read`,label:`Preview`})]}),(0,j.jsx)(Y,{text:a?l.slice(d-1,h).join(`
`):s.text,label:a?`Copy selected lines`:`Copy file`})]}),u?(0,j.jsx)(`div`,{className:`x1home7a xm7rs69 x1x34wea`,children:(0,j.jsx)(f,{children:s.text.replace(/^---[\s\S]*?---\n+/,``)})}):(0,j.jsx)(`pre`,{className:`x1ghz6dp x8o8v82 xw2csxc x9m5x89 x4z9k3i x19v9tvf`,children:(0,j.jsx)(`code`,{className:`x1lliihq xezivpi xgqtt45`,children:l.map((e,t)=>{let n=t+1,r=n>=d&&n<=h;return(0,j.jsxs)(`span`,{...{0:{className:`x78zum5 x1sdyfia`},1:{className:`x78zum5 x1sdyfia x11y4c71`}}[!!r|0],children:[(0,j.jsx)(`button`,{type:`button`,tabIndex:n===(a?d:1)?0:-1,"aria-label":`Line ${n}`,"aria-pressed":r,onClick:e=>g(e,n),...{0:{className:`x7wzq59 x1o0tod x2lah0s x15yg21f xbs3o3s xt970qd x1c1uobl x1x5flf6 xi5fsk xc342km x10xzikg x3suv9f xlkmqk x9m5x89 xfifm61 x19v9tvf xp4054r x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`},1:{className:`x7wzq59 x1o0tod x2lah0s x15yg21f xbs3o3s xt970qd x1c1uobl x1x5flf6 xi5fsk xc342km x9m5x89 xfifm61 x19v9tvf xp4054r x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2 x11y4c71 x1tgivj0`}}[!!r|0],children:n}),(0,j.jsx)(`span`,{className:`xdbrk9v`,children:(0,j.jsx)(J,{line:e,lang:c})})]},n)})})})]})}var ue={A:{label:`Added`,color:`var(--sk-add-ink)`},M:{label:`Changed`,color:`var(--sk-mod-ink)`},D:{label:`Removed`,color:`var(--sk-del-ink)`}};function de({diff:e,isFirst:t}){let[n,r]=(0,A.useState)(t),i=U(e.path),a=ue[e.letter];return(0,j.jsxs)(`div`,{className:`x178xt8z x1g31smg x13fuv20 x1pc3f07 xeuugli`,children:[(0,j.jsxs)(`button`,{type:`button`,"aria-expanded":n,onClick:()=>r(!n),className:`xrvj5dj x18pgwb4 x6s0dn4 x1txdalj xh8yej3 x1ba4aug xo9x600 xrrkdod xc342km x1bcisfv xfdr4ho xe9uy6x x1heor9g x9m5x89 x4z9k3i x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,children:[(0,j.jsx)(S,{size:15,...{0:{className:`x11xpdln xbb3pvg x12w9bfk xv1l7n4`},1:{className:`x11xpdln xbb3pvg x12w9bfk xv1l7n4 x1iffjtl`}}[!!n|0]}),(0,j.jsx)(`span`,{title:a.label,"aria-label":a.label,className:`x1xlr1w8`,style:{color:a.color},children:e.letter}),(0,j.jsx)(`span`,{className:`xb3r6kr xlyipyv xuxw1ft`,children:e.path}),(0,j.jsxs)(`span`,{className:`x3nfvp2 x1txdalj xss6m8b`,children:[e.added>0&&(0,j.jsxs)(`span`,{className:`x1suk29k`,children:[`+`,e.added]}),e.removed>0&&(0,j.jsxs)(`span`,{className:`x1ju0cjx`,children:[`−`,e.removed]})]})]}),n&&(0,j.jsx)(`pre`,{tabIndex:0,"aria-label":`Changes to ${e.path}`,className:`x1ghz6dp x178xt8z x13fuv20 x1pc3f07 xw2csxc x9m5x89 x1ct8sxb xdod15v`,children:(0,j.jsx)(`code`,{className:`x1lliihq xezivpi xgqtt45`,children:e.lines.map((e,t)=>e.kind===`skip`?(0,j.jsx)(`span`,{className:`x1lliihq xf4egzd x43kxl0 x1dx7hnm x1bcisfv x3suv9f x9ynric xfifm61`,children:e.text},t):(0,j.jsxs)(`span`,{...{0:{className:`x78zum5 x1sdyfia`},2:{className:`x78zum5 x1sdyfia x1dgvzto`},1:{className:`x78zum5 x1sdyfia x16nbzlb`},3:{className:`x78zum5 x1sdyfia x16nbzlb`}}[(e.kind===`add`)<<1|e.kind===`del`],children:[(0,j.jsx)(`span`,{className:`x2lah0s x100vrsf x1hijbe6 x2vl965 x9f619 xp4054r xfifm61 x3suv9f x87ps6o x1lliihq x1tqnigt`,children:e.oldNo}),(0,j.jsx)(`span`,{className:`x2lah0s x100vrsf x1hijbe6 x2vl965 x9f619 xp4054r xfifm61 x3suv9f x87ps6o`,children:e.newNo}),(0,j.jsx)(`span`,{...{0:{className:`x2lah0s x1xp8n7a x87ps6o`},2:{className:`x2lah0s x1xp8n7a x87ps6o x1suk29k`},1:{className:`x2lah0s x1xp8n7a x87ps6o x1ju0cjx`},3:{className:`x2lah0s x1xp8n7a x87ps6o x1ju0cjx`}}[(e.kind===`add`)<<1|e.kind===`del`],children:e.kind===`add`?`+`:e.kind===`del`?`−`:``}),(0,j.jsx)(`span`,{className:`xdbrk9v`,children:(0,j.jsx)(J,{line:e.text,lang:i})})]},t))})})]})}var X=[212,240,226,251,268,260,244,281,302,296,318,341,330,352,377,361,390,402,388,431,446,470,462,495,528,561];function Z(){let[e,t]=(0,A.useState)(null),n=(0,A.useRef)(null),r=e??X.length-1,i=e=>e/(X.length-1)*100,a=e=>100-(e-150)/430*100,o=X.map((e,t)=>`${t?`L`:`M`}${i(t).toFixed(2)} ${a(e).toFixed(2)}`).join(``),s=e=>{let r=n.current.getBoundingClientRect(),i=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));t(Math.round(i*(X.length-1)))},c=X.length-1-r;return(0,j.jsxs)(`section`,{children:[(0,j.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x1jvydc1 x19v9tvf x1s688f`,children:`Installs`}),(0,j.jsx)(`span`,{className:`x1lliihq x1pvqxga xklk4pu x19s9jnd xjat59b xss6m8b`,children:X[r]}),(0,j.jsx)(`span`,{className:`xv1l7n4 xss6m8b`,children:c===0?`this week`:c===1?`last week`:`${c} weeks ago`}),(0,j.jsxs)(`svg`,{ref:n,viewBox:`0 0 100 100`,preserveAspectRatio:`none`,role:`img`,"aria-label":`Weekly installs grew from 212 to 561 in six months`,onPointerMove:s,onPointerLeave:()=>t(null),className:`x1lliihq xh8yej3 x1peatla xtbrsbv x1rea2x4 xx69xxh`,children:[(0,j.jsx)(`path`,{d:`${o}L100 100L0 100Z`,fill:`var(--sk-soft)`}),(0,j.jsx)(`path`,{d:o,fill:`none`,stroke:`var(--color-accent)`,strokeWidth:`2`,strokeLinejoin:`round`,vectorEffect:`non-scaling-stroke`}),(0,j.jsx)(`path`,{d:`M${i(r)} ${a(X[r])}h0.001`,stroke:`var(--color-accent)`,strokeWidth:`9`,strokeLinecap:`round`,vectorEffect:`non-scaling-stroke`})]})]})}var Q=`corestack/pr-review`,$=[`npm`,`pnpm`,`bun`,`curl`],fe={npm:e=>`npx skillyard add ${Q}@${e}`,pnpm:e=>`pnpm dlx skillyard add ${Q}@${e}`,bun:e=>`bunx skillyard add ${Q}@${e}`,curl:e=>`curl -fsSL skillyard.example/${Q}/${e} | sh`},pe=[{id:`command`,icon:O,title:`/pr-review`,detail:`In any chat`},{id:`schedule`,icon:x,title:`Weekdays at 9:00`,detail:`For reviews older than a day`}],me=[{icon:T,text:`Read files in the repository`},{icon:k,text:`Run gh and jq`},{icon:D,text:`Comment on pull requests`}];function he(){let e=b(`(max-width: 639px)`),t=V[0].id,[n,c]=(0,A.useState)(t),[f,y]=(0,A.useState)(t),[x,C]=(0,A.useState)(`files`),[w,T]=(0,A.useState)(`npm`),[D,O]=(0,A.useState)(!0),[k,M]=(0,A.useState)([`command`]),[N,P]=(0,A.useState)(!1),[F,I]=(0,A.useState)(!1),[L,R]=(0,A.useState)([t]),z=V.find(e=>e.id===n),B=fe[w](n),H=(0,A.useMemo)(()=>(z.files.reduce((e,t)=>e+t.text.length,0)/1024).toFixed(1),[z]);return(0,j.jsx)(`div`,{style:G,className:`xtdtrs8 xb3r6kr x9ynric xif65rj x1fc57z9 x1tgivj0`,children:(0,j.jsx)(l,{height:`fill`,header:(0,j.jsx)(d,{hasDivider:!0,padding:3,children:(0,j.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x9mgr7n x21xpn4`,children:[(0,j.jsxs)(`span`,{className:`x78zum5 x6s0dn4 x1txdalj x19d36u7 x1s688f`,children:[(0,j.jsx)(q,{}),!e&&`Skillyard`]}),(0,j.jsxs)(i,{label:`Path`,children:[(0,j.jsx)(a,{href:`#skill-package-detail`,children:`Skills`}),(0,j.jsx)(a,{href:`#skill-package-detail`,children:`corestack`}),(0,j.jsx)(a,{isCurrent:!0,children:`pr-review`})]})]})}),content:(0,j.jsxs)(u,{padding:0,isScrollable:!1,role:`main`,children:[(0,j.jsx)(`div`,{className:`x5yr21d x1odjw0f x10xzikg`,children:(0,j.jsxs)(`div`,{className:`xeo09yj xvueqy4 xoxd1wu x1l2smbw x1jpa06g x6xnjw4 x1x34wea`,children:[(0,j.jsxs)(`header`,{className:`xrvj5dj x1h0et87 x2hhzbv x1eqhezk x90jqes xtx9w7w x6s0dn4`,children:[(0,j.jsx)(oe,{}),(0,j.jsxs)(`div`,{children:[(0,j.jsxs)(`div`,{className:`x78zum5 x1a02dak x6s0dn4 xewh9hi x1ngg2t4`,children:[(0,j.jsx)(`h1`,{className:`x1ghz6dp x1g81bgm xneq65o x1fp720r x1slxwg x19s9jnd x1lg07ej`,children:`pr-review`}),(0,j.jsx)(v,{size:`sm`,color:N?`green`:`default`,label:N?`Public`:`Private`,icon:(0,j.jsx)(s,{icon:N?E:te,size:`xsm`,color:`inherit`})})]}),!e&&(0,j.jsx)(`p`,{className:`x1ghz6dp xr9ek0c xm5moh1 x1btow8b x1j61zf2 x1vv6a4c x1o2sk6j xv1l7n4 x1fzhlzt`,children:`Reviews an open pull request against your team’s checklist and comments inline.`}),e&&(0,j.jsx)(`span`,{className:`xv1l7n4 xss6m8b`,children:`by corestack`})]}),e&&(0,j.jsx)(`p`,{className:`x1ghz6dp xr9ek0c xm5moh1 x1btow8b x1j61zf2 x1vv6a4c x1o2sk6j xv1l7n4 x1fzhlzt`,children:`Reviews an open pull request against your team’s checklist and comments inline.`}),(0,j.jsx)(`div`,{className:`xm5moh1 x1btow8b`,children:(0,j.jsx)(g,{label:D?`Enabled`:`Disabled`,labelPosition:e?`end`:`start`,value:D,onChange:O})})]}),(0,j.jsxs)(`div`,{...{0:{className:`xrvj5dj xx9t13c x6s0dn4 x13rv44w x1wiwyrm xf314gf x1hviunn x1bcisfv`},1:{className:`xrvj5dj x6s0dn4 x13rv44w x1wiwyrm xf314gf x1hviunn x1bcisfv xju1xpo x1ngg2t4 xce4md1`}}[!!e|0],children:[e?(0,j.jsx)(h,{label:`Runner`,isLabelHidden:!0,size:`sm`,width:96,value:w,onChange:e=>T(e),options:[...$]}):(0,j.jsx)(p,{label:`Runner`,value:w,onChange:e=>T(e),children:$.map(e=>(0,j.jsx)(m,{value:e,label:e},e))}),e&&(0,j.jsx)(Y,{text:B,label:`Copy command`}),(0,j.jsxs)(`code`,{...{0:{className:`x1pzlopt x9m5x89 xif65rj x1o2sk6j xuxw1ft xw2csxc x1rohswg`},1:{className:`x9m5x89 x1o2sk6j xuxw1ft xw2csxc x1rohswg x1osaytk xf314gf xfifm61`}}[!!e|0],children:[!e&&(0,j.jsx)(`span`,{"aria-hidden":!0,className:`x1sa5p1d x3suv9f x87ps6o`,children:`$`}),B]}),!e&&(0,j.jsx)(Y,{text:B,label:`Copy command`})]}),(0,j.jsxs)(`div`,{className:`xrvj5dj x12217go x1ft213z x1p37tyl xgx0vcf x7a106z xqifx2i`,children:[(0,j.jsxs)(`div`,{children:[(0,j.jsxs)(ee,{value:x,onChange:e=>C(e),hasDivider:!0,"aria-label":`Package`,children:[(0,j.jsx)(_,{value:`files`,label:`Files`,endContent:(0,j.jsx)(v,{size:`sm`,label:String(z.files.length)})}),(0,j.jsx)(_,{value:`versions`,label:`Versions`,endContent:(0,j.jsx)(v,{size:`sm`,label:String(V.length)})})]}),(0,j.jsx)(`div`,{className:`x1oa1p4a`,children:x===`files`?(0,j.jsx)(le,{version:z}):(0,j.jsx)(`ol`,{className:`xe8uvvx x1ghz6dp x1717udv`,children:V.map((e,t)=>{let n=ie[e.id],r=L.includes(e.id),i=n.reduce((e,t)=>e+t.added,0),a=n.reduce((e,t)=>e+t.removed,0);return(0,j.jsxs)(`li`,{className:`x1n2onr6 xrvj5dj xkc898h xewh9hi xjpqqx5`,children:[t<V.length-1&&(0,j.jsx)(`span`,{className:`x10l6tqk x5tdj20 xd402qu x1ey2m1c xfo62xy x1m4xfpy`}),(0,j.jsx)(`span`,{...{0:{className:`xsmyaan x1kpxq89 x1xmf6yo xdzw4kq x9f619 x1kogg8i xdh2fpr x1y0btm7 xvy26l8 x10xzikg`},1:{className:`xsmyaan x1kpxq89 x1xmf6yo xdzw4kq x9f619 x1kogg8i xdh2fpr x1y0btm7 xad5do x1ewilqj`}}[e.id===f|0]}),(0,j.jsxs)(`div`,{children:[(0,j.jsxs)(`div`,{className:`x78zum5 x1a02dak x6s0dn4 x1txdalj xe0p6wg`,children:[(0,j.jsx)(`h3`,{className:`x1ghz6dp x19d36u7 xgif2c7 x19s9jnd xss6m8b`,children:e.id}),e.id===f&&(0,j.jsx)(v,{size:`sm`,label:`In use`}),(0,j.jsxs)(`span`,{className:`xv1l7n4 xss6m8b`,children:[e.date,` by `,e.author]})]}),(0,j.jsx)(`p`,{className:`x1ghz6dp xr9ek0c xrlsmeg x1jvydc1 x1qoy3rc x1fzhlzt`,children:e.note}),(0,j.jsxs)(`div`,{className:`x78zum5 x1a02dak x6s0dn4 x1txdalj xe0p6wg`,style:{marginBlockStart:8,marginInlineStart:-8},children:[(0,j.jsx)(o,{size:`sm`,variant:`ghost`,label:r?`Hide changes`:`Show changes`,icon:(0,j.jsx)(s,{icon:S,size:`sm`,xstyle:r?K.chevronOn:void 0}),endContent:(0,j.jsxs)(`span`,{className:`x3nfvp2 x1txdalj xss6m8b`,children:[(0,j.jsxs)(`span`,{className:`x1suk29k`,children:[`+`,i]}),a>0&&(0,j.jsxs)(`span`,{className:`x1ju0cjx`,children:[`−`,a]})]}),onClick:()=>R(t=>r?t.filter(t=>t!==e.id):[...t,e.id])}),(0,j.jsx)(o,{size:`sm`,variant:`ghost`,label:`View files`,onClick:()=>{c(e.id),C(`files`)}}),e.id!==f&&(0,j.jsx)(o,{size:`sm`,variant:`ghost`,label:`Use this version`,onClick:()=>{y(e.id),c(e.id)}})]}),r&&(0,j.jsx)(`div`,{className:`xrvj5dj xj6sv8s xmkeg23 x1y0btm7 x14i3s5s x1hviunn xb3r6kr`,children:n.map((e,t)=>(0,j.jsx)(de,{diff:e,isFirst:t===0},e.path))})]})]},e.id)})})})]}),(0,j.jsxs)(`aside`,{className:`xrvj5dj x1kd9goq`,children:[(0,j.jsxs)(`section`,{children:[(0,j.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x1jvydc1 x19v9tvf x1s688f`,children:`Version`}),(0,j.jsx)(h,{label:`Version`,isLabelHidden:!0,width:`100%`,value:n,onChange:c,options:V.map(e=>({value:e.id,label:e.id===t?`${e.id} (latest)`:e.id,description:e.date}))}),n===f?f!==t&&(0,j.jsxs)(`p`,{className:`x1ghz6dp xep27e5 x1fzhlzt xv1l7n4`,style:{marginBlock:`8px 0`},children:[`Your workspace uses this version. `,t,` is available.`]}):(0,j.jsxs)(`p`,{className:`x1ghz6dp xep27e5 x1fzhlzt xv1l7n4`,style:{marginBlock:`8px 0`},children:[`You are browsing `,n,`. Your workspace uses `,f,`.`]})]}),(0,j.jsx)(Z,{}),(0,j.jsxs)(`section`,{children:[(0,j.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x1jvydc1 x19v9tvf x1s688f`,children:`Runs when`}),pe.map(e=>(0,j.jsxs)(`div`,{className:`xrvj5dj x1f6jiog x6s0dn4 xjcht0a x1wiwyrm`,children:[(0,j.jsx)(s,{icon:e.icon,size:`sm`,color:`secondary`}),(0,j.jsxs)(`span`,{children:[e.title,(0,j.jsx)(`span`,{className:`x1lliihq x4z9k3i xv1l7n4`,children:e.detail})]}),(0,j.jsx)(g,{label:e.title,isLabelHidden:!0,size:`sm`,isDisabled:!D,value:D&&k.includes(e.id),onChange:t=>M(n=>t?[...n,e.id]:n.filter(t=>t!==e.id))})]},e.id))]}),(0,j.jsxs)(`section`,{children:[(0,j.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x1jvydc1 x19v9tvf x1s688f`,children:`Allowed to`}),me.map(e=>(0,j.jsxs)(`div`,{className:`x78zum5 x6s0dn4 xjcht0a x1rz828m`,children:[(0,j.jsx)(s,{icon:e.icon,size:`sm`,color:`secondary`}),e.text]},e.text))]}),(0,j.jsxs)(`section`,{children:[(0,j.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x1jvydc1 x19v9tvf x1s688f`,children:`Details`}),(0,j.jsxs)(`dl`,{className:`xrvj5dj x1cmcxw8 x1x7z4sm x1ghz6dp`,children:[(0,j.jsx)(`dt`,{className:`x1ghz6dp xv1l7n4`,children:`Published`}),(0,j.jsx)(`dd`,{className:`x1ghz6dp xss6m8b`,children:z.date}),(0,j.jsx)(`dt`,{className:`x1ghz6dp xv1l7n4`,children:`Size`}),(0,j.jsxs)(`dd`,{className:`x1ghz6dp xss6m8b`,children:[H,` KB in `,z.files.length,` files`]}),(0,j.jsx)(`dt`,{className:`x1ghz6dp xv1l7n4`,children:`License`}),(0,j.jsx)(`dd`,{className:`x1ghz6dp xss6m8b`,children:`MIT`})]})]}),(0,j.jsxs)(`section`,{children:[(0,j.jsx)(`h2`,{className:`x1ghz6dp x1p37lm5 x1jvydc1 x19v9tvf x1s688f`,children:`Visibility`}),(0,j.jsx)(`p`,{className:`x1ghz6dp xep27e5 x1fzhlzt xv1l7n4`,children:N?`Anyone can find and install this skill.`:`Only people at corestack can find and install this skill.`}),!N&&(0,j.jsx)(o,{variant:`secondary`,label:`Make public`,icon:(0,j.jsx)(s,{icon:E,size:`sm`}),onClick:()=>I(!0)})]})]})]})]})}),(0,j.jsx)(r,{isOpen:F,onOpenChange:I,title:`Make pr-review public?`,description:`Anyone will be able to read all three versions and install them. You can stop new installs later, but copies people already have stay with them.`,actionLabel:`Make public`,actionVariant:`primary`,onAction:()=>{P(!0),I(!1)}})]})})})}export{he as default};