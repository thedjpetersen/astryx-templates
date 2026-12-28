import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./stylex-Dob755fY.js";import{n as i,t as a}from"./BreadcrumbItem-92VMVDoI.js";import{t as o}from"./Button-DwUJbiOi.js";import{t as s}from"./CodeBlock-DxMtW-bp.js";import{t as ee}from"./Drawer-DyYAxUqi.js";import{t as c}from"./EmptyState-BkAR2r3C.js";import{t as l}from"./useMediaQuery-C7ESoUVk.js";import{t as u}from"./Icon-Ca8JA13o.js";import{t as d}from"./IconButton-D1DYfLj-.js";import{n as te,t as ne}from"./LayoutContent-D97yfvce.js";import{t as re}from"./LayoutHeader-9CcHB8_w.js";import{t as f}from"./LayoutPanel-C0BC9Gof.js";import{t as p}from"./Markdown-DJJJESVZ.js";import{t as ie}from"./MoreMenu-D7YD6I_O.js";import{n as ae,t as m}from"./SegmentedControlItem-Ct1UyhQw.js";import{t as oe}from"./TextInput-DWWmxbXh.js";import{t as se}from"./useToast-Bedscsxf.js";import{t as ce}from"./TreeList-CG8wAh9M.js";import{C as le,f as ue,j as h,k as g,l as _}from"./index-C9-i5Dki.js";import{t as de}from"./arrow-left--zIEC_yp.js";import{t as fe}from"./download-DCZj-igz.js";import{t as pe}from"./rotate-ccw-clock-DuoalqWB.js";import{t as v}from"./minus-CgjCfFLX.js";import{t as me}from"./pencil-C8OOqe1t.js";import{t as y}from"./plus-C5WzukDq.js";import{t as he}from"./upload-B9gipjtM.js";var b=e(t(),1),x=n(),S=`# Opening day

**Saturday, June 27.** Doors at 7:30 AM, 14 Tanner Street.

## The night before

- [x] Rye and country starters fed
- [ ] 60 kg of dough shaped and in the cold room
- [ ] Card reader charged and tested

## The morning

| Time | What | Who |
| --- | --- | --- |
| 3:30 AM | Ovens on | Tomás |
| 4:15 AM | First loaves in | Tomás, Bea |
| 6:00 AM | Pastry in | Nia |
| 7:30 AM | Doors open | Everyone |

## If something breaks

Call the old shop first. They can send 80 loaves in 25 minutes.
`,C=`# Opening day

**Saturday, June 27.** Doors at 7:30 AM, 14 Tanner Street.

## The night before

- [x] Rye and country starters fed
- [ ] 60 kg of dough shaped and in the cold room
- [ ] Card reader charged and tested
- [ ] Neighbors told about the early van

## The morning

| Time | What | Who |
| --- | --- | --- |
| 3:30 AM | Ovens on | Tomás |
| 4:15 AM | First loaves in | Tomás, Bea |
| 6:00 AM | Pastry in | Nia |
| 7:00 AM | Coffee machine warm | Sol |
| 7:30 AM | Doors open | Everyone |

## If something breaks

Call the old shop first. They can send 80 loaves in 25 minutes.
`,w=`# Opening day

**Saturday, June 27.** Doors at 8:00 AM, 14 Tanner Street.

## The night before

- [x] Rye and country starters fed
- [x] Neighbors told about the early van
- [ ] 60 kg of dough shaped and in the cold room
- [ ] Card reader charged and tested

## The morning

| Time | What | Who |
| --- | --- | --- |
| 3:30 AM | Ovens on | Tomás |
| 4:15 AM | First loaves in | Tomás, Bea |
| 6:00 AM | Pastry in | Nia |
| 7:00 AM | Coffee machine warm | Sol |
| 8:00 AM | Doors open | Everyone |

## If something breaks

Call the old shop first. They can send 80 loaves in 25 minutes. If the power goes, the ovens hold their heat for about 40 minutes.
`,T=`# Permits

The city needs four things before we can sell bread at Tanner Street.

- [x] Food business registration, sent April 30
- [x] Fire inspection, passed May 28
- [ ] Sign permit, waiting on the drawing in design/sign.svg
- [ ] Outdoor tables, decided June 18

## Who to call

Ms. Adeyemi at the permit desk answers fastest before 10 AM.
`,E=`Oven,Supplier,Loaves per bake,Price,Weeks to arrive,Warranty years
Bassanina Leo 3,Forno Supply,96,18400,3,2
Revent 724,Nordic Bake,120,24950,7,5
Miwe Condo,Hartmann,84,16200,5,3
Used Bongard 2016,Ridley Auctions,110,8900,1,0
`,D=`// How many loaves a day until Tanner Street pays for itself?

const monthly = {
  rent: 4200,
  wages: 13800,
  power: 1150,
  oven: 18400 / 36, // three years of payments
};

const price = 6.5;
const ingredients = 1.4;
const openDays = 26;

const cost = Object.values(monthly).reduce((sum, item) => sum + item, 0);

export const loavesPerDay = Math.ceil(cost / (price - ingredients) / openDays);
// 149
`,O=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#EFE6D2"/>
  <rect x="70" y="16" width="8" height="52" fill="#23302A"/>
  <rect x="562" y="16" width="8" height="52" fill="#23302A"/>
  <rect x="40" y="60" width="560" height="240" rx="14" fill="#1F4D3A"/>
  <rect x="52" y="72" width="536" height="216" rx="8" fill="none" stroke="#F2C96D" stroke-width="3"/>
  <g fill="#F2C96D">
    <path d="M92 214c0-46 34-74 76-74s76 28 76 74c0 10-8 16-18 16H110c-10 0-18-6-18-16z"/>
    <g stroke="#1F4D3A" stroke-width="7" stroke-linecap="round">
      <path d="M132 166l14 34"/><path d="M162 156l14 40"/><path d="M194 162l12 34"/>
    </g>
  </g>
  <text x="276" y="186" fill="#F7EFDD" font-family="Georgia, 'Noto Serif', serif" font-size="64" font-weight="700" textLength="232" lengthAdjust="spacingAndGlyphs">Second</text>
  <text x="276" y="246" fill="#F7EFDD" font-family="Georgia, 'Noto Serif', serif" font-size="64" font-weight="700" textLength="136" lengthAdjust="spacingAndGlyphs">Rise</text>
  <text x="428" y="246" fill="#F2C96D" font-family="Georgia, 'Noto Serif', serif" font-size="26" textLength="80" lengthAdjust="spacingAndGlyphs">bakery</text>
</svg>
`,ge=[{path:`plan/opening-day.md`,versions:[{id:`o3`,by:`Crumb`,when:`Today, 9:12 AM`,what:`Moved doors to 8:00 after the call with Sol`,body:w},{id:`o2`,by:`Nia`,when:`Tue, 4:40 PM`,what:`Added coffee and the neighbors`,body:C},{id:`o1`,by:`Crumb`,when:`June 4`,what:`First plan, from Monday’s meeting`,body:S}]},{path:`plan/permits.md`,versions:[{id:`p2`,by:`Crumb`,when:`Yesterday`,what:`Marked the fire inspection as passed`,body:T},{id:`p1`,by:`Tomás`,when:`May 12`,what:`Started the list`,body:T.replace(`- [x] Fire inspection, passed May 28`,`- [ ] Fire inspection, May 28`)}]},{path:`money/oven-quotes.csv`,versions:[{id:`q2`,by:`Crumb`,when:`Today, 8:55 AM`,what:`Added the auction oven`,body:E},{id:`q1`,by:`Tomás`,when:`June 2`,what:`Three quotes by phone`,body:E.replace(`Used Bongard 2016,Ridley Auctions,110,8900,1,0
`,``)}]},{path:`money/break-even.ts`,versions:[{id:`b1`,by:`Crumb`,when:`June 8`,what:`Worked out when we break even`,body:D}]},{path:`design/sign.svg`,versions:[{id:`s2`,by:`Nia`,when:`Mon, 6:20 PM`,what:`Made the green darker`,body:O},{id:`s1`,by:`Crumb`,when:`June 1`,what:`First drawing`,body:O.replaceAll(`#1F4D3A`,`#3E8E6B`)}]},{path:`design/floor-plan.svg`,versions:[{id:`f1`,by:`Tomás`,when:`May 20`,what:`Traced from the lease`,body:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" font-family="Helvetica, Arial, sans-serif" font-size="15">
  <rect width="640" height="400" fill="#F4F6F2"/>
  <g fill="none" stroke="#23302A" stroke-width="6">
    <path d="M40 40H600V360H420M340 360H40V40"/>
    <path d="M330 40V200M330 260V360" stroke-width="4"/>
  </g>
  <path d="M340 360a80 80 0 0 1 80-80v80" fill="none" stroke="#7E8F86" stroke-width="2"/>
  <g fill="#CFE0D5" stroke="#1F6B4B" stroke-width="2">
    <rect x="60" y="60" width="120" height="70"/><rect x="60" y="150" width="70" height="120"/>
    <rect x="170" y="190" width="120" height="60"/><rect x="200" y="60" width="100" height="50"/>
  </g>
  <rect x="380" y="170" width="190" height="34" fill="#F2DDA6" stroke="#A9781C" stroke-width="2"/>
  <g fill="#FFFFFF" stroke="#7E8F86" stroke-width="2">
    <circle cx="470" cy="300" r="20"/><circle cx="550" cy="300" r="20"/><circle cx="550" cy="90" r="20"/>
  </g>
  <g fill="#23302A" text-anchor="middle">
    <text x="120" y="100">Oven</text><text x="95" y="215">Cold</text><text x="230" y="225">Bench</text>
    <text x="250" y="90">Sinks</text><text x="475" y="192">Counter</text>
    <text x="180" y="330" fill="#5B6B62">Kitchen, 38 m²</text><text x="440" y="110" fill="#5B6B62">Shop, 31 m²</text>
  </g>
</svg>
`}]},{path:`design/colors.json`,versions:[{id:`c1`,by:`Nia`,when:`May 18`,what:`Picked from the old shop`,body:`{
  "Bottle green": "#1F4D3A",
  "Butter": "#F2C96D",
  "Flour": "#F7EFDD",
  "Crust": "#A65E2E",
  "Rye": "#4A3527",
  "Morning": "#BFD9E6"
}
`}]},{path:`start-here.md`,versions:[{id:`n1`,by:`Nia`,when:`May 11`,what:`Wrote it`,body:`# Start here

We are opening a second bakery at 14 Tanner Street on Saturday, June 27.

- **plan** is what has to happen and when
- **money** is what it costs
- **design** is how it looks

Crumb keeps these files up to date after each conversation. If it changes something, the history says why.
`}]}],_e=[`plan`,`money`,`design`],ve=[`md`,`txt`,`csv`,`ts`,`js`,`json`,`svg`,`css`,`html`,`py`,`yml`],k=e=>e.slice(e.lastIndexOf(`/`)+1),A=e=>e.includes(`/`)?e.slice(0,e.lastIndexOf(`/`)):``,j=e=>e.slice(e.lastIndexOf(`.`)+1).toLowerCase(),M=e=>e.replace(/^(Today|Yesterday|Just)/,e=>e.toLowerCase());function N(e){try{let t=Object.entries(JSON.parse(e)),n=t.every(([,e])=>typeof e==`string`&&/^#[0-9a-f]{6}$/i.test(e));return t.length>0&&n?t:null}catch{return null}}function P(e){let t=j(e.path);return e.url!==void 0||t===`svg`?`picture`:e.bytes===void 0?t===`md`?`page`:t===`csv`?`table`:t===`json`?N(e.versions[0].body)?`colors`:`code`:t===`txt`?`text`:`code`:`other`}function ye(e){let t=e.bytes??new TextEncoder().encode(e.versions[0].body).length;return t<1e3?`${t} bytes`:t<1e6?`${(t/1e3).toFixed(1)} KB`:`${(t/1e6).toFixed(1)} MB`}function F(e,t){let n=e.split(`
`),r=t.split(`
`),i=Array.from({length:n.length+1},()=>Array(r.length+1).fill(0));for(let e=n.length-1;e>=0;e--)for(let t=r.length-1;t>=0;t--)i[e][t]=n[e]===r[t]?i[e+1][t+1]+1:Math.max(i[e+1][t],i[e][t+1]);let a=[],o=0,s=0;for(;o<n.length||s<r.length;)o<n.length&&s<r.length&&n[o]===r[s]?(a.push({kind:`same`,text:n[o]}),o++,s++):s>=r.length||o<n.length&&i[o+1][s]>=i[o][s+1]?(a.push({kind:`cut`,text:n[o]}),o++):(a.push({kind:`add`,text:r[s]}),s++);return a}function be(e,t){let n=t.trim().toLowerCase();return n===``?[]:e.flatMap(e=>{let t=P(e)===`picture`||e.bytes!==void 0?void 0:e.versions[0].body.split(`
`).find(e=>e.toLowerCase().includes(n));return t===void 0&&!e.path.toLowerCase().includes(n)?[]:[{path:e.path,line:(t??``).replace(/^[#\-\s|[\]x*]+/,``).replaceAll(`**`,``)}]})}var xe={"--color-accent":`light-dark(#1F6B4B, #8FD3AE)`,"--color-text-accent":`light-dark(#1F6B4B, #8FD3AE)`,"--color-icon-accent":`light-dark(#1F6B4B, #8FD3AE)`,"--color-on-accent":`light-dark(#FFFFFF, #0B2A1C)`,"--color-accent-muted":`light-dark(#1F6B4B1A, #8FD3AE22)`,"--color-background-body":`light-dark(#F3F6F2, #101412)`,"--color-background-surface":`light-dark(#FFFFFF, #181D1A)`,"--color-background-card":`light-dark(#FFFFFF, #181D1A)`,"--color-text-secondary":`light-dark(#55635B, #A6B3AB)`,"--color-border":`light-dark(#E0E7E1, #2B332E)`,"--color-border-emphasized":`light-dark(#C5D1C8, #47534C)`,"--wf-page":`light-dark(#2F7D5B, #7FCBA3)`,"--wf-table":`light-dark(#A9781C, #EBC163)`,"--wf-picture":`light-dark(#B4532A, #F0A27B)`,"--wf-code":`light-dark(#3E63B8, #9DB8F5)`,"--wf-add":`light-dark(#DDF2E4, #17382A)`,"--wf-cut":`light-dark(#FBE3DC, #43231A)`,"--wf-add-ink":`light-dark(#14532F, #A9E6C3)`,"--wf-cut-ink":`light-dark(#8C2F14, #F7B8A2)`,"--wf-mat":`light-dark(#E8EDE8, #0C0F0D)`,"--wf-mark":`light-dark(#FBE7B2, #5A4513)`},I={k1xSpc:`x1lliihq`,kzqmXN:`x5lhr3w`,ks0D6T:`xf68679`,kZKoxP:`xt7dq6l`,kogj98:`x1bpp3o7`,kmuXW:`x2lah0s`,$$css:!0},L={kZKoxP:`x1nbnut7`,kaIpWk:`xixl9f9`,kGVxlE:`xv8mg5e`,$$css:!0},R={tree:{k1xSpc:`x1lliihq xm89ayo`,kWkggS:`x1eiddq6`,$$css:!0},treeHiddenOnPhone:{k1xSpc:`x1lliihq xy0uqqd`,$$css:!0},viewerHiddenOnPhone:{k1xSpc:`x78zum5 xy0uqqd`,$$css:!0},picture:e=>[I,{"--x-width":(e=>typeof e==`number`?e+`px`:e??void 0)(`${e}%`),"--x-maxWidth":(e=>typeof e==`number`?e+`px`:e??void 0)(`${e*8.6}px`)}],chip:e=>[L,{kWkggS:e==null?e:`xl8spv7`,$$css:!0},{"--x-backgroundColor":e??void 0}]};function Se(){return(0,x.jsxs)(`svg`,{width:`30`,height:`30`,viewBox:`0 0 30 30`,"aria-hidden":`true`,children:[(0,x.jsx)(`rect`,{width:`30`,height:`30`,rx:`8`,fill:`#1F4D3A`}),(0,x.jsx)(`path`,{d:`M5.5 18.2c0-5.3 4.2-8.7 9.5-8.7s9.5 3.4 9.5 8.7c0 1.5-1 2.3-2.4 2.3H7.9c-1.4 0-2.4-.8-2.4-2.3z`,fill:`#F2C96D`}),(0,x.jsx)(`path`,{d:`M10.6 12.8l1.7 4M14.4 11.8l1.7 4.4M18.3 12.4l1.5 3.8`,stroke:`#1F4D3A`,strokeWidth:`1.4`,strokeLinecap:`round`})]})}var z={page:{color:`var(--wf-page)`,art:(0,x.jsx)(`path`,{d:`M6.5 9.5h7M6.5 12h7M6.5 14.5h4`})},text:{color:`var(--wf-page)`,art:(0,x.jsx)(`path`,{d:`M6.5 9.5h7M6.5 12h7M6.5 14.5h4`})},table:{color:`var(--wf-table)`,art:(0,x.jsx)(`path`,{d:`M6 9.2h8v6H6zM6 12.2h8M9.2 9.2v6`})},picture:{color:`var(--wf-picture)`,art:(0,x.jsx)(`path`,{d:`M5.8 15.4l2.8-3.6 2 2.2 1.4-1.5 2.2 2.9M12.6 9.4h.01`})},colors:{color:`var(--wf-picture)`,art:(0,x.jsx)(`path`,{d:`M7 10h.01M10 9h.01M13 10h.01M7.4 14h5.2`,strokeWidth:`2.2`})},code:{color:`var(--wf-code)`,art:(0,x.jsx)(`path`,{d:`M8.2 9.6L6 12l2.2 2.4M11.8 9.6L14 12l-2.2 2.4`})},other:{color:`var(--color-text-secondary)`,art:(0,x.jsx)(`path`,{d:`M7 12h6`})}};function B({kind:e}){let{color:t,art:n}=z[e];return(0,x.jsxs)(`svg`,{width:`20`,height:`20`,viewBox:`0 0 20 20`,fill:`none`,stroke:t,strokeWidth:`1.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":`true`,children:[(0,x.jsx)(`path`,{d:`M4.2 1.8h7.6l4 4v11.4a1 1 0 0 1-1 1H4.2a1 1 0 0 1-1-1V2.8a1 1 0 0 1 1-1z`}),(0,x.jsx)(`path`,{d:`M11.6 2v4.1h4`}),n]})}function Ce(){return(0,x.jsx)(`svg`,{width:`20`,height:`20`,viewBox:`0 0 20 20`,"aria-hidden":`true`,children:(0,x.jsx)(`path`,{d:`M2 5.2c0-.8.6-1.4 1.4-1.4h3.9l1.8 2h7.5c.8 0 1.4.6 1.4 1.4v7.6c0 .8-.6 1.4-1.4 1.4H3.4c-.8 0-1.4-.6-1.4-1.4z`,style:{fill:`var(--color-accent-muted)`,stroke:`var(--color-accent)`},strokeWidth:`1.3`,strokeLinejoin:`round`})})}function V({by:e}){return(0,x.jsx)(`span`,{"aria-hidden":`true`,className:`xrvj5dj x1ku5rj1 xvy4d1p xxk0z11 x1827h1i xgcxg3y xjse4m1 xfifm61 x19s9jnd`,children:e===`Crumb`?(0,x.jsx)(`svg`,{width:`17`,height:`17`,viewBox:`0 0.6 14 14`,children:(0,x.jsx)(`path`,{d:`M1 9.6C1 6 3.7 3.6 7 3.6S13 6 13 9.6c0 1-.6 1.4-1.5 1.4h-9C1.6 11 1 10.6 1 9.6z`,fill:`currentColor`})}):e[0]})}function H({text:e,query:t}){let n=e.toLowerCase().indexOf(t.trim().toLowerCase());if(n<0||t.trim()===``)return(0,x.jsx)(x.Fragment,{children:e});let r=Math.max(0,n-24),i=n+t.trim().length;return(0,x.jsxs)(x.Fragment,{children:[r>0&&`…`,e.slice(r,n),(0,x.jsx)(`mark`,{className:`x1qzcb6q x1heor9g x18zih8k`,children:e.slice(n,i)}),e.slice(i)]})}function U({body:e}){let[t,n]=(0,b.useState)(null),[r,...i]=e.trim().split(`
`).map(e=>e.split(`,`)),a=r.map((e,t)=>i.every(e=>e[t]!==``&&!Number.isNaN(Number(e[t])))),o=t?[...i].sort((e,n)=>{let[r,i]=[e[t.column]??``,n[t.column]??``],o=a[t.column]?Number(r)-Number(i):r.localeCompare(i);return t.isDown?-o:o}):i;return(0,x.jsx)(`div`,{className:`x9f619 x1pbfunf xtmktzm xr9q8rw xt5l5a5`,children:(0,x.jsx)(`div`,{className:`xw2csxc`,children:(0,x.jsxs)(`table`,{className:`xh8yej3 x1mwwwfo xss6m8b`,children:[(0,x.jsx)(`thead`,{children:(0,x.jsx)(`tr`,{children:r.map((e,r)=>{let i=t?.column===r;return(0,x.jsx)(`th`,{scope:`col`,"aria-sort":i?t.isDown?`descending`:`ascending`:`none`,className:`x1717udv x1yc453h xso031l x1q0q8m5 xib2hle x1s688f`,children:(0,x.jsxs)(`button`,{type:`button`,onClick:()=>n({column:r,isDown:i?!t.isDown:!1}),...{0:{className:`x78zum5 x6s0dn4 x1jnr06f xh8yej3 x1ba4aug xaope02 xc342km xjbqb8w xe9uy6x x1heor9g xjb2p0i xif65rj x1s688f xuxw1ft x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`},1:{className:`x78zum5 x6s0dn4 x1jnr06f xh8yej3 x1ba4aug xaope02 xc342km xjbqb8w xe9uy6x x1heor9g xjb2p0i xif65rj x1s688f xuxw1ft x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2 x13a6bvl`}}[!!a[r]|0],children:[e,i&&(0,x.jsx)(u,{icon:t.isDown?h:g,size:`xsm`,color:`accent`})]})},e)})})}),(0,x.jsx)(`tbody`,{children:o.map(e=>(0,x.jsx)(`tr`,{children:e.map((e,t)=>(0,x.jsx)(`td`,{...{0:{className:`xaope02 x10dr8xq xso031l x1q0q8m5 xw8gpjh xuxw1ft`},2:{className:`xaope02 x10dr8xq xso031l x1q0q8m5 xw8gpjh xuxw1ft xp4054r`},1:{className:`xaope02 x10dr8xq xso031l x1q0q8m5 xw8gpjh xuxw1ft x1s688f`},3:{className:`xaope02 x10dr8xq xso031l x1q0q8m5 xw8gpjh xuxw1ft xp4054r x1s688f`}}[!!a[t]<<1|t===0],children:a[t]?Number(e).toLocaleString(`en-US`):e},t))},e.join()))})]})})})}function W({file:e,body:t}){let[n,i]=(0,b.useState)(100),a=e.url??`data:image/svg+xml;utf8,${encodeURIComponent(t)}`;return(0,x.jsxs)(`div`,{className:`x1n2onr6 x98rzlu x2lwn1j`,children:[(0,x.jsx)(`div`,{className:`x1n2onr6 x5yr21d x9f619 x78zum5 xysyzu8 x1gkjlqi x1pbobep xhqz192`,children:(0,x.jsx)(`img`,{src:a,alt:k(e.path),...r(R.picture(n))})}),(0,x.jsxs)(`div`,{className:`x10l6tqk xjnlgov xbudbmw xuuh30 x78zum5 x6s0dn4 x1jnr06f xfawy5m x4pepcl x1prclbq x14hfi27 xss6m8b`,children:[(0,x.jsx)(d,{label:`Zoom out`,size:`sm`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:v,size:`sm`}),isDisabled:n<=50,onClick:()=>i(n-25)}),(0,x.jsxs)(`span`,{"aria-live":`polite`,className:`x900493 x2b8uid`,children:[n,`%`]}),(0,x.jsx)(d,{label:`Zoom in`,size:`sm`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:y,size:`sm`}),isDisabled:n>=200,onClick:()=>i(n+25)})]})]})}function G({body:e}){return(0,x.jsx)(`div`,{className:`x9f619 xh8yej3 xapjn7j x1pbfunf xtmktzm x1e9difb xfn15z5 xvueqy4`,children:(0,x.jsx)(`ul`,{className:`xrvj5dj x185a7wo xqzx9j9 x1hogr7c xzi8ykn x1ghz6dp x1717udv xe8uvvx`,children:(N(e)??[]).map(([e,t])=>(0,x.jsxs)(`li`,{children:[(0,x.jsx)(`div`,{...r(R.chip(t))}),(0,x.jsx)(`div`,{className:`x1xmf6yo x1s688f`,children:e}),(0,x.jsx)(`div`,{className:`xv1l7n4 x9m5x89 x4z9k3i`,children:t})]},e))})})}var K={ts:`typescript`,js:`javascript`,json:`json`,md:`markdown`,svg:`html`,html:`html`,css:`css`,py:`python`,yml:`yaml`};function q({path:e,body:t}){return(0,x.jsx)(`div`,{className:`x98rzlu x2lwn1j x1odjw0f`,children:(0,x.jsx)(`div`,{className:`x9f619 x1pbfunf xtmktzm xr9q8rw xt5l5a5`,children:(0,x.jsx)(s,{code:t.trimEnd(),language:K[j(e)]??`plaintext`,hasLineNumbers:!0,isWrapped:!0,width:`100%`})})})}function we({file:e,body:t,isSource:n}){let r=P(e);return r===`other`?(0,x.jsx)(`div`,{className:`x98rzlu x2lwn1j x1odjw0f`,children:(0,x.jsx)(c,{title:`No preview for this kind of file`,description:`You can still download it.`,icon:(0,x.jsx)(B,{kind:`other`})})}):n||r===`code`?(0,x.jsx)(q,{path:e.path,body:t}):r===`picture`?(0,x.jsx)(W,{file:e,body:t},e.path):(0,x.jsxs)(`div`,{className:`x98rzlu x2lwn1j x1odjw0f`,children:[r===`table`&&(0,x.jsx)(U,{body:t},e.path),r===`colors`&&(0,x.jsx)(G,{body:t}),(r===`page`||r===`text`)&&(0,x.jsx)(`div`,{className:`x9f619 xh8yej3 xapjn7j x1pbfunf xtmktzm x1e9difb xfn15z5 xvueqy4`,children:(0,x.jsx)(p,{children:t})})]})}function Te({before:e,after:t}){return(0,x.jsx)(`div`,{className:`x98rzlu x2lwn1j x1odjw0f`,children:(0,x.jsx)(`div`,{className:`x1ghz6dp x1xn8qrt x9m5x89 x4z9k3i x19v9tvf`,children:F(e,t).map((e,t)=>(0,x.jsxs)(`div`,{...{0:{className:`xrvj5dj x15qpbca x1pbfunf xtmktzm xe0957l x126k92a xj0a0fe`},2:{className:`xrvj5dj x15qpbca x1pbfunf xtmktzm xe0957l x126k92a xj0a0fe x192uxot xwnayx4`},1:{className:`xrvj5dj x15qpbca x1pbfunf xtmktzm xe0957l x126k92a xj0a0fe xv91ici x151enfp`},3:{className:`xrvj5dj x15qpbca x1pbfunf xtmktzm xe0957l x126k92a xj0a0fe xv91ici x151enfp`}}[(e.kind===`add`)<<1|e.kind===`cut`],children:[(0,x.jsx)(`span`,{"aria-label":e.kind===`add`?`Added`:e.kind===`cut`?`Removed`:void 0,children:e.kind===`add`?`+`:e.kind===`cut`?`−`:``}),(0,x.jsx)(`span`,{children:e.text})]},t))})})}function Ee({file:e,openVersion:t,onOpen:n}){return(0,x.jsxs)(`div`,{className:`xaope02 xhyosrm`,children:[(0,x.jsx)(`h2`,{className:`x1ghz6dp x1awh872 x1jvydc1 x1fc57z9 x19s9jnd`,children:`History`}),(0,x.jsx)(`ol`,{className:`x1ghz6dp x1xmf6yo x1717udv xe8uvvx`,children:e.versions.map(e=>{let r=e.id===t;return(0,x.jsx)(`li`,{children:(0,x.jsxs)(`button`,{type:`button`,"aria-pressed":r,onClick:()=>n(r?null:e.id),...{0:{className:`x1n2onr6 xrvj5dj xkc898h x1amjocr xh8yej3 x9f619 x1awh872 xp59q4u xc342km x1q4ynmn xjbqb8w xe9uy6x x1heor9g xjb2p0i xif65rj x1fc57z9 x1yc453h x1ypdohk x1a2a7pz x17nn4n9`},1:{className:`x1n2onr6 xrvj5dj xkc898h x1amjocr xh8yej3 x9f619 x1awh872 xp59q4u xc342km x1q4ynmn x1heor9g xjb2p0i xif65rj x1fc57z9 x1yc453h x1ypdohk x1a2a7pz x17nn4n9 xgcxg3y`}}[!!r|0],children:[(0,x.jsx)(V,{by:e.by}),(0,x.jsxs)(`span`,{children:[(0,x.jsx)(`span`,{className:`x1lliihq x1fzhlzt`,children:e.what}),(0,x.jsxs)(`span`,{className:`x1lliihq xv1l7n4 x4z9k3i xd4r4e8 xr9ek0c`,children:[e.by,`, `,M(e.when)]})]})]})},e.id)})})]})}function J(){let e=se(),t=l(`(max-width: 760px)`),n=l(`(max-width: 1180px)`),[r,s]=(0,b.useState)(ge),[c,p]=(0,b.useState)(`plan/opening-day.md`),[h,g]=(0,b.useState)(!0),[v,y]=(0,b.useState)([`money/oven-quotes.csv`,`plan/permits.md`]),[S,C]=(0,b.useState)(``),[w,T]=(0,b.useState)(!1),[E,D]=(0,b.useState)(null),[O,N]=(0,b.useState)(null),[F,I]=(0,b.useState)(!1),[L,z]=(0,b.useState)(!1),V=(0,b.useRef)(null),U=r.find(e=>e.path===c),W=U?A(U.path):c.replace(/\/$/,``),G=U?P(U):null,K=(0,b.useMemo)(()=>be(r,S),[r,S]);function q(e){p(e),g(!1),T(!1),D(null),N(null),y(t=>t.filter(t=>t!==e))}function J(e,t,n){s(r=>r.map(r=>r.path===e?{...r,versions:[{id:`v${r.versions.length+1}-${e}`,by:`You`,when:`Just now`,what:n,body:t},...r.versions]}:r))}function De(t){let n=r.indexOf(t);s(e=>e.filter(e=>e!==t)),q(`${A(t.path)}/`);let i=e({body:`Deleted ${k(t.path)}`,endContent:(0,x.jsx)(o,{label:`Undo`,size:`sm`,variant:`ghost`,onClick:()=>{s(e=>[...e.slice(0,n),t,...e.slice(n)]),q(t.path),i()}})})}function Oe(e){let t=e.path.lastIndexOf(`.`),n=`${e.path.slice(0,t)}-copy${e.path.slice(t)}`;for(;r.some(e=>e.path===n);)n=n.replace(`-copy`,`-copy-copy`);let i={...e.versions[0],id:`copy-${n}`,by:`You`,when:`Just now`,what:`Copied from ${k(e.path)}`};s(t=>[...t,{...e,path:n,versions:[i]}]),q(n)}function ke(e){let t=e.url??URL.createObjectURL(new Blob([e.versions[0].body],{type:`text/plain`})),n=document.createElement(`a`);n.href=t,n.download=k(e.path),n.click(),e.url===void 0&&setTimeout(()=>URL.revokeObjectURL(t),1e3)}async function Y(t){if(!t||t.length===0)return;let n=await Promise.all([...t].map(async e=>{let t=W===``?e.name:`${W}/${e.name}`,n=ve.includes(j(e.name));return{path:t,url:!n&&e.type.startsWith(`image/`)?URL.createObjectURL(e):void 0,bytes:n?void 0:e.size,versions:[{id:`up-${t}-${r.length}`,by:`You`,when:`Just now`,what:`Uploaded`,body:n?await e.text():``}]}})),i=r.filter(e=>n.some(t=>t.path===e.path));s(e=>[...e.map(e=>{let t=n.find(t=>t.path===e.path);return t?{...t,versions:[{...t.versions[0],id:`${t.versions[0].id}-${e.versions.length}`},...e.versions]}:e}),...n.filter(t=>!e.some(e=>e.path===t.path))]),q(n[0].path),e({body:n.length>1?`Added ${n.length} files to ${W||`the workspace`}`:i.length>0?`${k(n[0].path)} has a new version`:`Added ${k(n[0].path)}`})}function Ae(e){e.preventDefault(),z(!1),Y(e.dataTransfer.files)}function X(e){return{id:e.path,label:(0,x.jsx)(`span`,{className:`x1lliihq xeuugli xb3r6kr xlyipyv xuxw1ft xif65rj`,children:k(e.path)}),startContent:(0,x.jsx)(B,{kind:P(e)}),endContent:v.includes(e.path)?(0,x.jsx)(`span`,{role:`img`,"aria-label":`Changed since you looked`,className:`x1xc55vz xdk7pt x1827h1i x1ewilqj x2lah0s`}):void 0,isSelected:e.path===c,onClick:()=>q(e.path)}}let je=[..._e.map(e=>({id:`${e}/`,label:(0,x.jsx)(`span`,{className:`x1lliihq xeuugli xb3r6kr xlyipyv xuxw1ft xif65rj`,children:e}),startContent:(0,x.jsx)(Ce,{}),isExpanded:!0,isSelected:c===`${e}/`,onClick:()=>q(`${e}/`),children:r.filter(t=>A(t.path)===e).map(X)})),...r.filter(e=>A(e.path)===``).map(X)],Z=U?U.versions.findIndex(e=>e.id===O):-1,Q=U&&Z>=0?U.versions[Z]:null,$=U!==void 0&&U.url===void 0&&U.bytes===void 0,Me=r.filter(e=>A(e.path)===W),Ne=U&&(0,x.jsx)(Ee,{file:U,openVersion:O,onOpen:e=>{N(e),D(null),I(!1)}});return(0,x.jsxs)(`div`,{style:xe,onDragOver:e=>{e.dataTransfer.types.includes(`Files`)&&(e.preventDefault(),z(!0))},onDragLeave:e=>{e.relatedTarget===null&&z(!1)},onDrop:Ae,className:`x1n2onr6 xtdtrs8 xb3r6kr x1eiddq6 x1tgivj0 x9ynric xif65rj x1fc57z9`,children:[(0,x.jsx)(te,{height:`fill`,header:(0,x.jsx)(re,{hasDivider:!0,padding:3,children:(0,x.jsxs)(`div`,{className:`xrvj5dj x3t0xze xbap459 x6s0dn4 x40hh3e xu0aao5`,children:[(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x883omv xeuugli`,children:[(0,x.jsx)(Se,{}),(0,x.jsx)(`h1`,{className:`x1ghz6dp x1jvydc1 x1fc57z9 x19s9jnd xuxw1ft x1lliihq xy0uqqd`,children:`Second Rise`})]}),(0,x.jsx)(oe,{label:`Search files`,isLabelHidden:!0,size:`lg`,width:`100%`,placeholder:t?`Search`:`Search names and contents`,startIcon:ue,hasClear:!0,value:S,onChange:e=>{C(e),g(!0)},onEnter:()=>K[0]&&q(K[0].path)}),(0,x.jsxs)(`div`,{className:`x1qab1bc`,children:[(0,x.jsx)(o,{label:`Upload`,size:`lg`,variant:`primary`,icon:(0,x.jsx)(u,{icon:he,size:`sm`,color:`inherit`}),onClick:()=>V.current?.click()}),(0,x.jsx)(`input`,{ref:V,type:`file`,multiple:!0,tabIndex:-1,"aria-label":`Choose files to upload`,className:`x10l6tqk x1i1rx1s xjm9jq1 xb3r6kr x1hyvwdk`,onChange:e=>{Y(e.target.files).then(()=>{V.current&&(V.current.value=``)})}})]})]})}),start:(0,x.jsx)(f,{label:`Files`,width:t?`100%`:288,padding:0,hasDivider:!t,isScrollable:!0,xstyle:[R.tree,!h&&R.treeHiddenOnPhone],children:(0,x.jsx)(`div`,{className:`x1awh872 x10dr8xq`,children:S.trim()===``?(0,x.jsx)(ce,{items:je,density:`balanced`,"aria-label":`Files`}):K.length===0?(0,x.jsxs)(`p`,{className:`x1ghz6dp x1awh872 x1vvogim xv1l7n4`,children:[`Nothing mentions “`,S.trim(),`”.`]}):(0,x.jsx)(`ul`,{className:`x1ghz6dp x1717udv xe8uvvx`,children:K.map(e=>{let t=r.find(t=>t.path===e.path);return(0,x.jsx)(`li`,{children:(0,x.jsxs)(`button`,{type:`button`,onClick:()=>q(e.path),...{0:{className:`xrvj5dj x1x1ga72 x1amjocr xh8yej3 x9f619 x1awh872 x1m7iz9m xc342km xur7f20 xjbqb8w xe9uy6x x1heor9g xjb2p0i xif65rj x1fc57z9 x1yc453h x1ypdohk x1a2a7pz x17nn4n9`},1:{className:`xrvj5dj x1x1ga72 x1amjocr xh8yej3 x9f619 x1awh872 x1m7iz9m xc342km xur7f20 x1heor9g xjb2p0i xif65rj x1fc57z9 x1yc453h x1ypdohk x1a2a7pz x17nn4n9 xgcxg3y`}}[e.path===c|0],children:[t&&(0,x.jsx)(B,{kind:P(t)}),(0,x.jsx)(`span`,{className:`x1lliihq xeuugli xb3r6kr xlyipyv xuxw1ft xif65rj`,children:(0,x.jsx)(H,{text:k(e.path),query:S})}),e.line!==``&&(0,x.jsx)(`span`,{className:`x1npkx4u xv1l7n4 x4z9k3i xd4r4e8 xb3r6kr x104kibb x1h7i4cw x1ua5tub`,children:(0,x.jsx)(H,{text:e.line,query:S})})]})},e.path)})})})}),content:(0,x.jsx)(ne,{padding:0,isScrollable:!1,xstyle:h?R.viewerHiddenOnPhone:void 0,children:(0,x.jsxs)(`section`,{"aria-label":U?k(U.path):W,className:`x78zum5 xdt5ytf xh8yej3 x1iyjqo2 x5yr21d xeuugli x10xzikg`,children:[(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x167g77z x2lah0s xbktkl8 x9f619 x110972j x1bog177 xv54qhq x1s3ojmw xso031l x1q0q8m5 xw8gpjh`,children:[(0,x.jsx)(`span`,{className:`x1s85apg xm89ayo`,children:(0,x.jsx)(d,{label:`All files`,size:`lg`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:de,size:`sm`}),onClick:()=>g(!0)})}),(0,x.jsx)(`div`,{className:`x1iyjqo2 xeuugli xb3r6kr xuxw1ft`,children:(0,x.jsxs)(i,{children:[U&&W!==``&&(0,x.jsx)(a,{onClick:()=>q(`${W}/`),children:W}),(0,x.jsx)(a,{isCurrent:!0,children:U?k(U.path):W})]})}),U&&E===null&&!Q&&(0,x.jsxs)(x.Fragment,{children:[$&&G!==`code`&&G!==`text`&&(0,x.jsx)(`span`,{className:`x1lliihq xy0uqqd`,children:(0,x.jsxs)(ae,{label:`View`,size:`sm`,value:w?`source`:`preview`,onChange:e=>T(e===`source`),children:[(0,x.jsx)(m,{value:`preview`,label:`Preview`}),(0,x.jsx)(m,{value:`source`,label:`Source`})]})}),$&&(0,x.jsx)(o,{label:`Edit`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:me,size:`sm`}),onClick:()=>D(U.versions[0].body)}),n&&(0,x.jsx)(d,{label:`History`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:pe,size:`sm`}),onClick:()=>I(!0)}),(0,x.jsx)(ie,{label:`More`,variant:`ghost`,items:[{label:`Download`,icon:(0,x.jsx)(u,{icon:fe,size:`sm`}),onClick:()=>ke(U)},{label:w?`Show preview`:`Show source`,isDisabled:!$||G===`code`||G===`text`,onClick:()=>T(!w)},{label:`Make a copy`,onClick:()=>Oe(U)},{type:`divider`},{label:`Delete`,variant:`destructive`,onClick:()=>De(U)}]})]}),U&&E!==null&&(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(o,{label:`Cancel`,variant:`ghost`,onClick:()=>D(null)}),(0,x.jsx)(o,{label:`Save`,variant:`primary`,isDisabled:E===U.versions[0].body,onClick:()=>{J(U.path,E,`Edited by hand`),D(null)}})]}),Q&&(0,x.jsx)(d,{label:`Close version`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:_,size:`sm`}),onClick:()=>N(null)})]}),U&&Q&&(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x1a02dak xa4kvg7 x2lah0s x1pbfunf xtmktzm xp59q4u xgcxg3y`,children:[(0,x.jsxs)(`span`,{className:`x1iyjqo2 xjpgo6f xeuugli`,children:[`What `,Q.by,` changed, `,M(Q.when)]}),Z>0&&(0,x.jsx)(o,{label:`Bring this version back`,variant:`primary`,size:`sm`,onClick:()=>{J(U.path,Q.body,`Brought back ${Q.by}’s version`),N(null)}})]}),U&&(Q?(0,x.jsx)(Te,{before:U.versions[Z+1]?.body??``,after:Q.body}):E===null?(0,x.jsx)(we,{file:U,body:U.versions[0].body,isSource:w}):(0,x.jsx)(`textarea`,{"aria-label":`Edit ${k(U.path)}`,autoFocus:!0,spellCheck:!1,value:E,onChange:e=>D(e.target.value),className:`x1lliihq x98rzlu xh8yej3 x9f619 x2lwn1j x10xs6qf x1pbobep xc342km x1a2a7pz xtt52l0 xjbqb8w x1tgivj0 x9m5x89 xif65rj x6od9kd x1dbl2gt`})),!U&&(0,x.jsx)(`div`,{className:`x98rzlu x2lwn1j x1odjw0f`,children:(0,x.jsx)(`div`,{className:`x9f619 x1pbfunf xtmktzm xr9q8rw xt5l5a5`,children:Me.length===0?(0,x.jsx)(`p`,{className:`x1ghz6dp x1awh872 x1vvogim xv1l7n4`,children:`This folder is empty. Drop files here to add them.`}):(0,x.jsx)(`ul`,{className:`x1ghz6dp x1717udv xe8uvvx`,children:Me.map(e=>(0,x.jsx)(`li`,{children:(0,x.jsxs)(`button`,{type:`button`,onClick:()=>q(e.path),className:`xrvj5dj xu2b9za x1odhkk5 x6s0dn4 xtqikln xh8yej3 x1wiwyrm x9f619 x1awh872 xc342km x1q4ynmn xjbqb8w xe9uy6x x1heor9g xjb2p0i xif65rj x1yc453h x1ypdohk x1a2a7pz x17nn4n9`,children:[(0,x.jsx)(B,{kind:P(e)}),(0,x.jsx)(`span`,{className:`xh88oxj xb3r6kr xlyipyv xuxw1ft`,children:k(e.path)}),(0,x.jsxs)(`span`,{className:`x1lliihq xy0uqqd xv1l7n4 xuxw1ft`,children:[e.versions[0].by,`, `,M(e.versions[0].when)]}),(0,x.jsx)(`span`,{className:`x1lliihq xy0uqqd xv1l7n4 xuxw1ft xp4054r`,children:ye(e)}),(0,x.jsx)(u,{icon:le,size:`sm`,color:`secondary`})]})},e.path))})})})]})}),end:!n&&U?(0,x.jsx)(f,{label:`History`,width:288,padding:0,hasDivider:!0,isScrollable:!0,xstyle:R.tree,children:Ne}):void 0}),(0,x.jsxs)(ee,{label:`History`,isOpen:n&&F,onOpenChange:I,width:340,padding:0,children:[(0,x.jsx)(`div`,{className:`x78zum5 x13a6bvl x1j94k5z`,children:(0,x.jsx)(d,{label:`Close`,variant:`ghost`,icon:(0,x.jsx)(u,{icon:_,size:`sm`}),onClick:()=>I(!1)})}),Ne]}),L&&(0,x.jsxs)(`div`,{className:`x10l6tqk x1wgs4x8 x1u8a7rm xrvj5dj x1ku5rj1 xdh2fpr xbsl7fq xad5do xugzpu4 x1prclbq xwsyq91 x19s9jnd x47corl`,children:[`Drop to add to `,W||`the workspace`]})]})}export{J as default};