import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{n as t,t as n}from"./jsx-runtime-C3cWAN_r.js";import{t as r}from"./stylex-Dob755fY.js";import{t as i}from"./Button-DGhRcU11.js";import{t as a}from"./CommandPalette-DRb62e9L.js";import{t as o}from"./Drawer-DlhBUQAc.js";import{t as s}from"./EmptyState-BkAR2r3C.js";import{t as c}from"./Heading-gaKdUTav.js";import{t as l}from"./useHotkeys-DtXUFj7U.js";import{t as u}from"./useMediaQuery-C7ESoUVk.js";import{t as d}from"./Icon-BKpPhTuS.js";import{t as f}from"./IconButton-DnkZ2ba4.js";import{t as p}from"./Kbd-Bx08rzXq.js";import{n as m,t as h}from"./LayoutContent-D97yfvce.js";import{t as g}from"./LayoutFooter-ytlkNcTJ.js";import{t as ee}from"./LayoutHeader-9CcHB8_w.js";import{t as te}from"./LayoutPanel-C0BC9Gof.js";import{t as _}from"./TextInput-BYitCkHz.js";import{t as ne}from"./createStaticSource-WMsAjNTj.js";import{C as re,M as ie,T as ae,f as v,l as oe}from"./index-BGrf0ypQ.js";import{t as se}from"./git-branch-BDSHIO9M.js";import{t as ce}from"./panel-left-6yPdPc9U.js";var y={name:`save`,size:24,node:[[`path`,{d:`M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z`,key:`1c8476`}],[`path`,{d:`M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7`,key:`1ydtos`}],[`path`,{d:`M7 3v4a1 1 0 0 0 1 1h7`,key:`t51u73`}]]};y.node;var le=ie(y),b=e(t(),1),x=n(),S={"src/editor/Editor.tsx":`import {useDraft} from './useDraft';
import {Toolbar} from './Toolbar';
import type {Note} from '../store/notes';

export function Editor({note}: {note: Note}) {
  const draft = useDraft(note);
  return (
    <article className="editor">
      <Toolbar status={draft.status} />
      <textarea
        aria-label={note.title}
        value={draft.text}
        onChange={event => draft.edit(event.target.value)}
        onBlur={draft.flush}
      />
    </article>
  );
}
`,"src/editor/Toolbar.tsx":`import type {Status} from './useDraft';

const WORDS: Record<Status, string> = {
  saved: 'Saved',
  typing: 'Not saved yet',
  saving: 'Saving',
  failed: 'Could not save',
};

export function Toolbar({status}: {status: Status}) {
  return (
    <header className="toolbar">
      <output data-status={status}>{WORDS[status]}</output>
    </header>
  );
}
`,"src/editor/useDraft.ts":`import {useCallback, useRef, useState} from 'react';
import {saveNote, type Note} from '../store/notes';

const SAVE_AFTER_MS = 2000;

export type Status = 'saved' | 'typing' | 'saving' | 'failed';

interface Draft {
  text: string;
  status: Status;
  edit: (text: string) => void;
  flush: () => Promise<void>;
}

/** Keeps a note editable while it saves in the background. */
export function useDraft(note: Note): Draft {
  const [text, setText] = useState(note.text);
  const [status, setStatus] = useState<Status>('saved');
  const latest = useRef(note.text);
  const timer = useRef<number>(undefined);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    setStatus('saving');
    try {
      await saveNote({...note, text: latest.current});
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }, [note]);

  const edit = useCallback(
    (next: string) => {
      latest.current = next;
      setText(next);
      setStatus('typing');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_AFTER_MS);
    },
    [flush],
  );

  return {text, status, edit, flush};
}
`,"src/store/notes.ts":`export interface Note {
  id: string;
  title: string;
  text: string;
  editedAt: number;
}

const notes = new Map<string, Note>();

export function readNote(id: string): Note | undefined {
  return notes.get(id);
}

export async function saveNote(note: Note): Promise<void> {
  const response = await fetch(\`/api/notes/\${note.id}\`, {
    method: 'PUT',
    body: JSON.stringify(note),
  });
  if (!response.ok) throw new Error(response.statusText);
  notes.set(note.id, note);
}
`,"src/store/search.ts":`import {readNote, type Note} from './notes';

export function search(ids: string[], query: string): Note[] {
  const words = query.toLowerCase().split(' ');
  return ids
    .map(readNote)
    .filter(note => note !== undefined)
    .filter(note => words.every(word => note.text.toLowerCase().includes(word)));
}
`,"src/main.tsx":`import {createRoot} from 'react-dom/client';
import {Editor} from './editor/Editor';
import {readNote} from './store/notes';

const note = readNote(location.hash.slice(1));
const root = createRoot(document.getElementById('root')!);

root.render(note ? <Editor note={note} /> : <p>Pick a note</p>);
`,"package.json":`{
  "name": "lumen-notes",
  "private": true,
  "scripts": {
    "dev": "vite",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  }
}
`,"README.md":`# Lumen Notes

A small notebook that saves while you type.

Run it with pnpm dev, then open localhost:5173.
`},C={...S,"src/editor/useDraft.ts":S[`src/editor/useDraft.ts`].replace(`{useCallback, useRef, useState}`,`{useCallback, useEffect, useRef, useState}`).replace(`'../store/notes';
`,`'../store/notes';
import {debounce} from './debounce';
`).replace(`2000`,`600`).replace(`} catch {
`,`} catch (error: any) {
      console.log('save failed', error);
`).replace(`  return {text`,`  // Leaving the page should never lose the last few words.
  useEffect(() => {
    const onLeave = () => void flush();
    window.addEventListener('pagehide', onLeave);
    return () => window.removeEventListener('pagehide', onLeave);
  }, [flush]);

  return {text`),"src/store/search.ts":S[`src/store/search.ts`].replace(`.split(' ')`,`.split(/\\s+/)`).replace(`{readNote, type Note}`,`{readNote, saveNote, type Note}`),"test/useDraft.test.ts":`import {expect, it} from 'vitest';
import {useDraft} from '../src/editor/useDraft';

it('starts out saved', () => {
  const draft = renderHook(() => useDraft(NOTE));
  expect(draft.status).toBe('saved');
});
`},w=Object.keys(C).sort((e,t)=>e.localeCompare(t)),T=[`src/editor/useDraft.ts`,`src/editor/Editor.tsx`,`src/store/notes.ts`],ue={ts:`TypeScript`,tsx:`TypeScript JSX`,json:`JSON`,md:`Markdown`};function E(e){return e.slice(e.lastIndexOf(`/`)+1)}function D(e){return e.slice(e.lastIndexOf(`.`)+1)}var O=new Set(`as async await break case catch class const continue default else export extends false finally for from function if implements import in instanceof interface let new null of return satisfies static switch this throw true try type typeof undefined void while yield`.split(` `)),k=/(\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|(`(?:\\[\s\S]|[^`\\])*(?:`|$)|'(?:\\.|[^'\\\n])*'?|"(?:\\.|[^"\\\n])*"?)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([^\S\n]+)|([^\w\s'"`$]|\n)/g;function A(e){let t=[],n=``;for(let r of e.matchAll(k)){let[i,a,o,s,c]=r,l=e.slice(r.index+i.length).trimStart()[0],u=`punct`;a?u=`comment`:o?u=l===`:`&&n!==`?`?`prop`:`string`:s?u=`number`:c?u=n===`.`?l===`(`?`call`:`prop`:O.has(c)?`keyword`:l===`(`?`call`:/^[A-Z][a-z]/.test(c)||/^(string|number|boolean|unknown|never|any)$/.test(c)?`type`:l===`:`?`prop`:`plain`:i.trim()===``&&(u=`plain`),i.trim()!==``&&(n=i),t.push([u,i])}return t}function de(e,t){if(D(e)===`md`)return t.split(`
`).map(e=>e===``?[]:[[e.startsWith(`#`)?`keyword`:`plain`,e]]);let n=[[]];for(let[e,r]of A(t))r.split(`
`).forEach((t,r)=>{r>0&&n.push([]),t!==``&&n.at(-1).push([e,t])});return n}function j(e,t,n){let r=e.split(`/`).slice(0,-1);for(let e of t.split(`/`))e===`..`?r.pop():e!==`.`&&r.push(e);let i=r.join(`/`);return n.some(e=>e===i||e===`${i}.ts`||e===`${i}.tsx`)}function M(e,t){let n=e.indexOf(`
`,t);return[e.lastIndexOf(`
`,t-1)+1,n<0?e.length:n+1]}function fe(e,t){if(!/^tsx?$/.test(D(e)))return[];let n=[],r=(t,r,i,a,o)=>n.push({path:e,level:t,message:r,from:i,to:a,fix:o}),i=(e,n)=>{let[r,i]=M(t,e);return{label:n,from:r,to:i,insert:``}},a=new Map,o=[],s=0,c=!0;for(let[e,n]of A(t)){if(e!==`comment`&&e!==`string`&&(/^[\w$]/.test(n)&&a.set(n,(a.get(n)??0)+1),c&&`([{`.includes(n)&&o.push({mark:n,at:s}),c&&`)]}`.includes(n))){let e=o.pop();e&&`([{`.indexOf(e.mark)===`)]}`.indexOf(n)||(e?r(`error`,`This ${e.mark} is never closed`,e.at,e.at+1):r(`error`,`Nothing opens this ${n}`,s,s+1),c=!1,o.length=0)}s+=n.length}for(let{mark:e,at:t}of o.slice(-1))r(`error`,`This ${e} is never closed`,t,t+1);for(let n of t.matchAll(/^import (?:type )?\{([^}]*)\} from '([^']+)';/gm)){let[t,o,s]=n;if(s.startsWith(`.`)&&!j(e,s,w)){let e=n.index+t.lastIndexOf(`'${s}'`);r(`error`,`There is no file at ${s}`,e,e+s.length+2,i(n.index,`Remove import`));continue}let c=o.split(`,`).map(e=>e.trim()).filter(e=>e!==``);for(let e of c){let o=e.replace(/^type /,``);if((a.get(o)??0)>1)continue;let s=n.index+t.indexOf(o),l=c.length===1?i(n.index,`Remove import`):{label:`Remove import`,from:n.index+t.indexOf(`{`)+1,to:n.index+t.indexOf(`}`),insert:c.filter(t=>t!==e).join(`, `)};r(`warning`,`${o} is imported but not used`,s,s+o.length,l)}}for(let e of t.matchAll(/: any\b/g))r(`warning`,`any turns type checking off here`,e.index+2,e.index+5,{label:`Use unknown`,from:e.index+2,to:e.index+5,insert:`unknown`});for(let e of t.matchAll(/console\.log\(/g))r(`warning`,`A log was left behind`,e.index,e.index+11,i(e.index,`Remove line`));return n.sort((e,t)=>e.from-t.from)}function N(e,t){let n=new Map;if(e===t)return n;let r=t.split(`
`);if(e===void 0)return r.forEach((e,t)=>n.set(t,`added`)),n;let i=e.split(`
`),a=Array.from({length:i.length+1},()=>Array(r.length+1).fill(0));for(let e=i.length-1;e>=0;e--)for(let t=r.length-1;t>=0;t--)a[e][t]=i[e]===r[t]?a[e+1][t+1]+1:Math.max(a[e+1][t],a[e][t+1]);let[o,s]=[0,0];for(;o<i.length||s<r.length;){if(o<i.length&&s<r.length&&i[o]===r[s]){o++,s++;continue}let e=0,t=s;for(;(o<i.length||s<r.length)&&!(o<i.length&&s<r.length&&i[o]===r[s]);)s===r.length||o<i.length&&a[o+1][s]>=a[o][s+1]?(o++,e++):s++;t===s&&n.set(Math.min(s,r.length-1),`removed-above`);for(let r=t;r<s;r++)n.set(r,r-t<e?`edited`:`added`)}return n}function pe(e,t){return/^tsx?$/.test(D(e))?t.split(`
`).flatMap((e,t)=>{let n=/^(?:export )?(?:async )?(?:function|interface|type|const) (\w+)/.exec(e)??/^ {2}const (\w+) = useCallback/.exec(e);return n?[{name:n[1],line:t}]:[]}):[]}function P(e,t){let n=e.slice(0,t);return{line:n.split(`
`).length-1,column:t-(n.lastIndexOf(`
`)+1)}}function F(e,t){return e.split(`
`).slice(0,t).join(`
`).length+ +(t>0)}var me={"--color-accent":`light-dark(#B23E14, #FFA47A)`,"--color-text-accent":`light-dark(#B23E14, #FFA47A)`,"--color-on-accent":`light-dark(#FFFFFF, #3A1204)`,"--color-accent-muted":`light-dark(rgba(178, 62, 20, 0.09), rgba(255, 164, 122, 0.14))`,"--color-background-body":`light-dark(#FFFFFF, #17171A)`,"--color-background-surface":`light-dark(#FFFFFF, #17171A)`,"--color-text-secondary":`light-dark(#625C58, #A6A3A0)`,"--ed-side":`light-dark(#F7F5F3, #1D1D21)`,"--ed-line":`light-dark(#F7F5F3, #1F1F24)`,"--ed-guide":`light-dark(#E7E2DE, #2E2E35)`,"--ed-select":`light-dark(rgba(178, 62, 20, 0.18), rgba(255, 164, 122, 0.24))`,"--ed-error":`light-dark(#C4213C, #FF8796)`,"--ed-warning":`light-dark(#8F5B00, #F2C265)`,"--ed-added":`light-dark(#1E8A4F, #5CC98C)`,"--ed-edited":`light-dark(#2F6FD6, #7FB0FF)`,"--sx-comment":`light-dark(#706A65, #8F8C8A)`,"--sx-string":`light-dark(#1B6E3C, #93D9A6)`,"--sx-number":`light-dark(#A14408, #FFB784)`,"--sx-keyword":`light-dark(#8327A8, #D3A4FF)`,"--sx-type":`light-dark(#086A78, #76D4DE)`,"--sx-call":`light-dark(#1D55C4, #8FBAFF)`,"--sx-prop":`light-dark(#453F3B, #D0CCC8)`,"--sx-punct":`light-dark(#625C58, #A6A3A0)`},he=`@media (max-width: 899px)`,ge=`@media (max-width: 640px)`,I=21,L={kZCmMZ:`xnvo3vl`,$$css:!0},R={brandName:{kGuDYH:`x1j61zf2`,kLWn49:`x1fc57z9`,khDVqt:`xuxw1ft`,$$css:!0},node:e=>[L,{"--x-paddingInlineStart":(e=>typeof e==`number`?e+`px`:e??void 0)(12+e*16)}],nodeRow:{k1xSpc:`x78zum5`,kGNEyG:`x6s0dn4`,kOIVth:`x1j9xkj6`,kzqmXN:`xh8yej3`,kZKoxP:`x1fgtraw x3gfj0j`,kB7OPa:`x9f619`,kwRFfy:`x1pic42t`,kMzoRj:`xc342km`,kWkggS:`xjbqb8w x150ydqw xe9uy6x`,kMwMTN:`x1heor9g`,kMv6JI:`xjb2p0i`,kGuDYH:`xif65rj`,kLWn49:`x1fc57z9`,k9WMMc:`x1yc453h`,kkrTdU:`x1ypdohk`,kI3sdo:`x1a2a7pz x17nn4n9`,kInvED:`x2ssjo2`,$$css:!0},nodeOn:{kWkggS:`xgcxg3y x17hgwq3`,k63SB2:`x1s688f`,$$css:!0},clip:{kVQacm:`xb3r6kr`,kg5iWk:`xlyipyv`,khDVqt:`xuxw1ft`,k7Eaqz:`xeuugli`,$$css:!0},error:{kMwMTN:`x1bw6i13`,$$css:!0},added:{kMwMTN:`x1m0ohms`,$$css:!0},edited:{kMwMTN:`x658h7x`,$$css:!0},waveError:{kMnn75:`xujl8zx`,kmVMDM:`x1xxi7tn`,k1TLXF:`x1f2yyei`,kNySMw:`x1bak8g5`,kcSHmL:`xda060z`,kCKsQm:`x895k1t`,$$css:!0},waveWarning:{kMnn75:`xujl8zx`,kmVMDM:`x1xxi7tn`,k1TLXF:`xrp985j`,kNySMw:`x1bak8g5`,kcSHmL:`xda060z`,kCKsQm:`x895k1t`,$$css:!0},problemFix:{kGuDYH:`xif65rj`,kMwMTN:`xjse4m1`,$$css:!0}},z={comment:{kMwMTN:`x1ns95k3`,$$css:!0},string:{kMwMTN:`x14t3gkq`,$$css:!0},number:{kMwMTN:`x1exse3h`,$$css:!0},keyword:{kMwMTN:`xg7147p`,$$css:!0},type:{kMwMTN:`x1ccvzfi`,$$css:!0},call:{kMwMTN:`x1qalsi7`,$$css:!0},prop:{kMwMTN:`xbw8glx`,$$css:!0},punct:{kMwMTN:`xtmvlhs`,$$css:!0},plain:{kMwMTN:`x1tgivj0`,$$css:!0}};function _e(){return(0,x.jsxs)(`svg`,{width:`28`,height:`28`,viewBox:`0 0 28 28`,"aria-hidden":`true`,style:{flexShrink:0},children:[(0,x.jsx)(`rect`,{width:`28`,height:`28`,rx:`8`,fill:`var(--color-accent)`}),(0,x.jsxs)(`g`,{fill:`none`,stroke:`var(--color-on-accent)`,strokeWidth:`2.2`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,x.jsx)(`path`,{d:`m10 8.500-4 5.500 4 5.500`}),(0,x.jsx)(`path`,{d:`m18 8.500 4 5.500-4 5.500`}),(0,x.jsx)(`path`,{d:`M14 9v10`,opacity:`0.6`})]})]})}var B={ts:`var(--sx-call)`,tsx:`var(--sx-type)`,json:`var(--ed-warning)`,md:`var(--color-text-secondary)`};function ve({path:e}){let t=B[D(e)]??`var(--color-text-secondary)`;return(0,x.jsxs)(`svg`,{width:`14`,height:`16`,viewBox:`0 0 14 16`,"aria-hidden":`true`,style:{flexShrink:0},children:[(0,x.jsx)(`path`,{d:`M2.500 1.250h5.250l3.750 3.750v8.250a1.500 1.500 0 0 1-1.500 1.500h-7.500A1.500 1.500 0 0 1 1 13.250V2.750a1.500 1.500 0 0 1 1.500-1.500z`,fill:t,fillOpacity:`0.16`,stroke:t,strokeWidth:`1.3`,strokeLinejoin:`round`}),(0,x.jsx)(`path`,{d:`M3.750 8.500h5M3.750 11.250h3`,stroke:t,strokeWidth:`1.3`,strokeLinecap:`round`})]})}function ye({level:e}){return(0,x.jsx)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 14 14`,role:`img`,"aria-label":e===`error`?`Error`:`Warning`,style:{flexShrink:0},children:e===`error`?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`circle`,{cx:`7`,cy:`7`,r:`6.500`,fill:`var(--ed-error)`}),(0,x.jsx)(`path`,{d:`m4.800 4.800 4.400 4.400m0-4.400L4.800 9.200`,stroke:`var(--color-background-body)`,strokeWidth:`1.600`,strokeLinecap:`round`})]}):(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`path`,{d:`M7 1.500 13 12.250H1z`,fill:`var(--ed-warning)`,stroke:`var(--ed-warning)`,strokeLinejoin:`round`}),(0,x.jsx)(`path`,{d:`M7 5.500v3m0 1.900v.1`,stroke:`var(--color-background-body)`,strokeWidth:`1.500`,strokeLinecap:`round`})]})})}function be({tokens:e,waves:t}){let n=[],i=0;return e.forEach(([e,a],o)=>{let s=i;if(i+=a.length,o===0&&a.trim()===``){for(let e=0;e<a.length;e+=2)n.push((0,x.jsx)(`span`,{className:`x1673827`,children:a.slice(e,e+2)},`g${e}`));return}let c=[s,...t.flatMap(({from:e,to:t})=>[e,t]).filter(e=>e>s&&e<i),i].sort((e,t)=>e-t);for(let i=0;i<c.length-1;i++){let o=t.find(({from:e,to:t})=>c[i]>=e&&c[i]<t);n.push((0,x.jsx)(`span`,{...r(z[e],o?.level===`error`&&R.waveError,o?.level===`warning`&&R.waveWarning),children:a.slice(c[i]-s,c[i+1]-s)},c[i]))}}),n}var V=4;function H({rows:e,problems:t,view:n,onScroll:r}){let i=V/I;return(0,x.jsx)(`button`,{type:`button`,tabIndex:-1,"aria-hidden":`true`,onClick:e=>{r((e.clientY-e.currentTarget.getBoundingClientRect().top)/i-n.height/2)},className:`x1n2onr6 x2lah0s x13oubkp x1717udv xc342km xpilrb4 x1t7ytsu x1j92z86 xjbqb8w xb3r6kr x1ypdohk x1lliihq x1daaz14`,children:(0,x.jsxs)(`svg`,{width:`96`,height:e.length*V+16,className:`x10l6tqk x13vifvy x1o0tod`,children:[(0,x.jsx)(`rect`,{x:`0`,y:n.top*i,width:`96`,height:n.height*i+4,fill:`var(--color-overlay-hover)`}),t.map(({line:e,level:t},n)=>(0,x.jsx)(`rect`,{x:`0`,y:e*V+1.5,width:`96`,height:`3.500`,fill:t===`error`?`var(--ed-error)`:`var(--ed-warning)`,opacity:`0.35`},n)),e.map((e,t)=>{let n=0;return e.map(([e,r],i)=>{let a=8+n*1.1;return n+=r.length,r.trim()===``?null:(0,x.jsx)(`rect`,{x:a,y:t*V+2,width:r.length*1.1,height:`2`,fill:e===`plain`?`var(--color-text-primary)`:`var(--sx-${e})`,opacity:`0.7`},`${t}-${i}`)})})]})})}function xe({path:e,text:t,head:n,problems:r,cursor:i,isWide:a,inputRef:o,scrollRef:s,onChange:c,onCursor:l}){let[u,d]=(0,b.useState)({top:0,height:540}),f=(0,b.useMemo)(()=>de(e,t),[e,t]),p=(0,b.useMemo)(()=>N(n,t),[n,t]),m=r.map(e=>({...e,...P(t,e.from)})),h=P(t,i).line,g=e=>{e&&(e.scrollTop!==u.top||e.clientHeight!==u.height)&&d({top:e.scrollTop,height:e.clientHeight})};return(0,x.jsxs)(`div`,{className:`x78zum5 x1iyjqo2 x2lwn1j`,children:[(0,x.jsx)(`div`,{ref:e=>{s.current=e,g(e)},onScroll:e=>g(e.currentTarget),className:`x1iyjqo2 xeuugli xysyzu8 xish69e`,children:(0,x.jsxs)(`div`,{className:`x78zum5 x1us19tq xk8lq53 x9m5x89 x4z9k3i x1yr6pw4 xdod15v`,children:[(0,x.jsx)(`div`,{className:`x7wzq59 x1o0tod xhtitgo x2lah0s x1247r65 xag5ad xp59q4u x1eiddq6 xv1l7n4 x4z9k3i x87ps6o`,"aria-hidden":`true`,children:f.map((e,t)=>{let n=p.get(t),r=m.find(e=>e.line===t)?.level;return(0,x.jsxs)(`div`,{...{0:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r`},4:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r x1tgivj0 x1xlr1w8`},2:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r x1bw6i13`},6:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r x1xlr1w8 x1bw6i13`},1:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r xnwuc5a`},5:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r x1xlr1w8 xnwuc5a`},3:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r xnwuc5a`},7:{className:`x1n2onr6 x158ke7r xv54qhq xp4054r x1xlr1w8 xnwuc5a`}}[(t===h)<<2|(r===`error`)<<1|r===`warning`],children:[t+1,n&&(0,x.jsx)(`span`,{...{0:{className:`x10l6tqk xceh6e4 x13vifvy x1ey2m1c x1g8rjiy`},4:{className:`x10l6tqk xceh6e4 x13vifvy x1ey2m1c x1g8rjiy xnvfmru`},2:{className:`x10l6tqk xceh6e4 x13vifvy x1ey2m1c x1g8rjiy xsnkzac`},6:{className:`x10l6tqk xceh6e4 x13vifvy x1ey2m1c x1g8rjiy xsnkzac`},1:{className:`x10l6tqk xceh6e4 xdd4er5 x1qiirwl xqu0tyb x1xc55vz x1i72bbj`},5:{className:`x10l6tqk xceh6e4 xdd4er5 x1qiirwl xqu0tyb x1xc55vz x1i72bbj`},3:{className:`x10l6tqk xceh6e4 xdd4er5 x1qiirwl xqu0tyb x1xc55vz x1i72bbj`},7:{className:`x10l6tqk xceh6e4 xdd4er5 x1qiirwl xqu0tyb x1xc55vz x1i72bbj`}}[(n===`added`)<<2|(n===`edited`)<<1|n===`removed-above`]})]},t)})}),(0,x.jsxs)(`div`,{className:`x1n2onr6 x1iyjqo2 xp59q4u x1sdyfia xeq4nuv`,children:[(0,x.jsx)(`div`,{"aria-hidden":`true`,children:f.map((e,t)=>(0,x.jsx)(`div`,{...{0:{className:`x158ke7r xp48ta0 x18zih8k`},1:{className:`x158ke7r xp48ta0 x18zih8k x6ivd3o`}}[t===h|0],children:(0,x.jsx)(be,{tokens:e,waves:m.filter(e=>e.line===t).map(e=>({from:e.column,to:e.column+e.to-e.from,level:e.level}))})},t))}),(0,x.jsx)(`textarea`,{ref:o,"aria-label":`${E(e)}, press Escape to leave the editor`,autoCapitalize:`none`,autoComplete:`off`,autoCorrect:`off`,spellCheck:!1,value:t,onChange:e=>c(e.target.value),onSelect:e=>l(e.currentTarget.selectionStart),onKeyDown:e=>{let n=e.currentTarget;if(e.key===`Tab`&&!e.shiftKey)e.preventDefault(),document.execCommand(`insertText`,!1,`  `);else if(e.key===`Enter`&&!e.metaKey&&!e.ctrlKey){e.preventDefault();let[r]=M(t,n.selectionStart),i=t.slice(r,n.selectionStart),a=/^ */.exec(i)[0]+(/[{([]$/.test(i)?`  `:``);document.execCommand(`insertText`,!1,`\n${a}`)}else e.key===`Escape`&&n.blur()},className:`x10l6tqk x10a8y8t xh8yej3 x5yr21d x9f619 x1ghz6dp xp59q4u xnjsko4 xc342km xtt52l0 xb3r6kr xjbqb8w x19co3pv xxugrtn xjb2p0i x1qlqyl8 x15bjb6t x4gjf66 x1sdyfia xeq4nuv x1a2a7pz xi4xiry x1bhl96m`})]})]})}),a&&(0,x.jsx)(H,{rows:f,problems:m,view:u,onScroll:e=>s.current?.scrollTo({top:e})})]})}function Se({active:e,texts:t,problems:n,letterOf:i,onOpen:a}){let[o,s]=(0,b.useState)([]),[c,l]=(0,b.useState)(``),u=c.trim().toLowerCase(),f=(t,c)=>{let l=w.filter(e=>e.startsWith(t)).map(e=>e.slice(t.length)),u=[...new Set(l.filter(e=>e.includes(`/`)).map(e=>e.slice(0,e.indexOf(`/`))))],p=l.filter(e=>!e.includes(`/`));return(0,x.jsxs)(`ul`,{className:`x1ghz6dp x1717udv xe8uvvx`,children:[u.map(e=>{let n=`${t}${e}/`,i=o.includes(n);return(0,x.jsxs)(`li`,{children:[(0,x.jsxs)(`button`,{type:`button`,"aria-expanded":!i,onClick:()=>s(i?o.filter(e=>e!==n):[...o,n]),...r(R.nodeRow,R.node(c)),children:[(0,x.jsx)(`span`,{...{0:{className:`x78zum5 x11xpdln xx6bhzk x12w9bfk`},1:{className:`x78zum5 x11xpdln xx6bhzk x12w9bfk x9tu13d`}}[!!i|0],children:(0,x.jsx)(d,{icon:ae,size:`sm`,color:`secondary`})}),e]}),!i&&f(n,c+1)]},e)}),p.map(o=>{let s=`${t}${o}`,l=i(s),u=n.filter(e=>e.path===s).some(e=>e.level===`error`);return(0,x.jsx)(`li`,{children:(0,x.jsxs)(`button`,{type:`button`,"aria-current":s===e||void 0,onClick:()=>a(s),...r(R.nodeRow,R.node(c),s===e&&R.nodeOn),children:[(0,x.jsx)(ve,{path:s}),(0,x.jsx)(`span`,{...r(R.clip,u?R.error:l===`A`?R.added:l===`M`&&R.edited),children:o}),l&&(0,x.jsx)(`span`,{title:l===`A`?`New file`:`Changed since the last commit`,...{0:{className:`xvc5jky x4z9k3i x1s688f x2lah0s x658h7x`},1:{className:`xvc5jky x4z9k3i x1s688f x2lah0s x1m0ohms`}}[l===`A`|0],children:l})]})},o)})]})},p=u===``?[]:w.map(e=>({path:e,rows:t[e].split(`
`).flatMap((e,t)=>e.toLowerCase().includes(u)?[{row:e,line:t}]:[])})).filter(({rows:e})=>e.length>0);return(0,x.jsxs)(`nav`,{"aria-label":`Files`,className:`x78zum5 xdt5ytf x1us19tq x10dr8xq x9f619 x1180ioj`,children:[(0,x.jsx)(`div`,{className:`xaope02 xyorhqc`,children:(0,x.jsx)(_,{label:`Search in files`,isLabelHidden:!0,size:`sm`,placeholder:`Search in files`,startIcon:v,value:c,onChange:l,hasClear:!0})}),u===``?f(``,0):p.length===0?(0,x.jsxs)(`p`,{className:`x1ghz6dp xaope02 x10dr8xq xif65rj x1fc57z9 xv1l7n4`,children:[`No file contains “`,c.trim(),`”.`]}):p.map(({path:e,rows:t})=>(0,x.jsxs)(`section`,{"aria-label":e,children:[(0,x.jsx)(`span`,{className:`x1lliihq x14vqqas xaope02 xif65rj x1s688f x1o2sk6j`,children:E(e)}),t.map(({row:t,line:n})=>{let r=t.toLowerCase().indexOf(u),i=Math.max(t.length-t.trimStart().length,r-14);return(0,x.jsxs)(`button`,{type:`button`,onClick:()=>a(e,n),className:`x78zum5 x883omv xh8yej3 x9f619 x12ulsxz xaope02 xc342km xjbqb8w x150ydqw xe9uy6x x1heor9g x9m5x89 x4z9k3i x1fc57z9 x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,children:[(0,x.jsx)(`span`,{className:`xv1l7n4`,children:n+1}),(0,x.jsxs)(`span`,{className:`xb3r6kr xlyipyv xuxw1ft xeuugli`,children:[t.slice(i,r),(0,x.jsx)(`span`,{className:`x1dw44e2 x1cum3z5`,children:t.slice(r,r+u.length)}),t.slice(r+u.length)]})]},n)})]},e))]})}function U(){let e=u(he.replace(`@media `,``)),t=u(ge.replace(`@media `,``)),[n,r]=(0,b.useState)(C),[_,ie]=(0,b.useState)(C),[y,O]=(0,b.useState)(T),[k,A]=(0,b.useState)(T[0]),[de,j]=(0,b.useState)(()=>({[T[0]]:F(C[T[0]],17)+16})),[M,N]=(0,b.useState)(null),L=M??!t,[z,B]=(0,b.useState)(!1),[be,V]=(0,b.useState)(!1),H=(0,b.useRef)(null),U=(0,b.useRef)(null),W=(0,b.useMemo)(()=>w.flatMap(e=>fe(e,n[e])),[n]),G=W.filter(e=>e.level===`error`).length,K=W.length-G,q=w.filter(e=>n[e]!==_[e]),J=k?n[k]:``,Ce=Math.min(k&&de[k]||0,J.length),Y=P(J,Ce),X=k?pe(k,J):[],we=X.filter(e=>e.line<=Y.line).at(-1),Te=e=>S[e]===void 0?`A`:S[e]===_[e]?null:`M`,Z=(e,t)=>r(n=>({...n,[e]:t})),Q=e=>ie(t=>({...t,...Object.fromEntries(e.map(e=>[e,n[e]]))})),$=(e,t)=>{O(t=>t.includes(e)?t:[...t,e]),A(e),j(n=>({...n,[e]:t})),B(!1),requestAnimationFrame(()=>{let r=P(n[e],t).line;U.current?.scrollTo({top:Math.max(0,r*I-U.current.clientHeight/2)}),H.current?.focus({preventScroll:!0}),H.current?.setSelectionRange(t,t)})},Ee=(e,t)=>{t===void 0?(O(t=>t.includes(e)?t:[...t,e]),A(e),B(!1)):$(e,F(n[e],t))},De=e=>{let t=y.indexOf(e),n=y.filter(t=>t!==e);O(n),e===k&&A(n[Math.max(0,t-1)]??null)},Oe=({path:e,fix:t})=>{t&&Z(e,n[e].slice(0,t.from)+t.insert+n[e].slice(t.to))};l([{keys:`mod+s`,allowInInputs:!0,onPress:()=>k&&Q([k])},{keys:`mod+k`,allowInInputs:!0,onPress:()=>V(!0)}]);let ke=ne([...w.map(e=>({id:`file:${e}`,label:e})),...X.map(e=>({id:`line:${e.line}`,label:`Go to ${e.name}`})),{id:`do:save`,label:`Save all files`},{id:`do:fix`,label:`Fix every problem in this file`},{id:`do:problems`,label:L?`Hide problems`:`Show problems`},{id:`do:close`,label:`Close this file`}]),Ae=e=>{let t=e.indexOf(`:`),n=e.slice(t+1);if(V(!1),e.startsWith(`file:`)&&Ee(n),e.startsWith(`line:`)&&k&&$(k,F(J,Number(n))),n===`save`&&Q(q),n===`problems`&&N(!L),n===`close`&&k&&De(k),n===`fix`&&k){let e=W.filter(e=>e.path===k&&e.fix).reduceRight((e,{fix:t})=>e.slice(0,t.from)+t.insert+e.slice(t.to),J);Z(k,e)}},je=(0,x.jsx)(Se,{active:k,texts:n,problems:W,letterOf:Te,onOpen:Ee});return(0,x.jsxs)(`div`,{className:`xtdtrs8 xh8yej3 xb3r6kr x1eiddq6 x1tgivj0 xss6m8b`,style:me,children:[(0,x.jsx)(m,{height:`fill`,header:(0,x.jsx)(ee,{hasDivider:!0,children:(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x1v2ro7d x21xpn4`,children:[e&&(0,x.jsx)(f,{label:`Show files`,variant:`ghost`,icon:(0,x.jsx)(d,{icon:ce,size:`sm`}),onClick:()=>B(!0)}),(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x883omv x1iyjqo2 x1r8uery xeuugli`,children:[(0,x.jsx)(_e,{}),(0,x.jsx)(c,{level:1,xstyle:R.brandName,children:`lumen-notes`})]}),t?(0,x.jsx)(f,{label:`Find a file or command`,variant:`ghost`,icon:(0,x.jsx)(d,{icon:v,size:`sm`}),onClick:()=>V(!0)}):(0,x.jsxs)(`button`,{type:`button`,onClick:()=>V(!0),className:`x78zum5 x6s0dn4 x883omv x3p9ev8 x193iq5w x10w6t97 x1g0dm76 x1icxu4v xmkeg23 x1y0btm7 x14i3s5s xh6dtrn x1180ioj x1y22j1n xe9uy6x xv1l7n4 xjb2p0i xif65rj x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x1y3gkto`,children:[(0,x.jsx)(d,{icon:v,size:`sm`,color:`secondary`}),(0,x.jsx)(`span`,{className:`x1iyjqo2`,children:`Find a file or command`}),(0,x.jsx)(p,{keys:`mod+k`})]}),(0,x.jsx)(`div`,{className:`x78zum5 x6s0dn4 x13a6bvl x167g77z x1iyjqo2 x131bxtw x1r8uery x1vb7d2s`,children:(0,x.jsx)(i,{label:q.length>1?`Save ${q.length} files`:`Save`,variant:q.length>0?`primary`:`secondary`,isDisabled:q.length===0,icon:(0,x.jsx)(d,{icon:le,size:`sm`}),onClick:()=>Q(q)})})]})}),start:e?void 0:(0,x.jsx)(te,{hasDivider:!0,width:256,padding:0,label:`Files`,style:{backgroundColor:`var(--ed-side)`},children:je}),content:(0,x.jsx)(h,{padding:0,isScrollable:!1,role:`main`,label:`Editor`,children:(0,x.jsxs)(`div`,{className:`x78zum5 xdt5ytf x5yr21d x2lwn1j xeuugli`,children:[y.length>0&&(0,x.jsx)(`div`,{className:`x78zum5 x2lah0s x16wdlz0 xw2csxc x1rohswg x1180ioj x1buzmp1`,role:`tablist`,"aria-label":`Open files`,children:y.map(e=>{let t=e===k,n=q.includes(e);return(0,x.jsxs)(`div`,{role:`presentation`,...{0:{className:`x78zum5 x6s0dn4 x2lah0s x1jnr06f x1icxu4v x1lun4ml x18b5jzi x1gejf6u xv1l7n4`},1:{className:`x78zum5 x6s0dn4 x2lah0s x1jnr06f x1icxu4v x1lun4ml x18b5jzi x1gejf6u x1eiddq6 x1tgivj0 x12jdrxf`}}[!!t|0],children:[(0,x.jsxs)(`button`,{type:`button`,role:`tab`,"aria-selected":t,title:e,onClick:()=>A(e),className:`x78zum5 x6s0dn4 x1j9xkj6 x5yr21d x1onr9mi x11lfxj5 xc342km xjbqb8w x1heor9g xf2phx1 x140uwzg xjb2p0i xif65rj x1fc57z9 xuxw1ft x1ypdohk x1a2a7pz x17nn4n9 x1v57pqu`,children:[(0,x.jsx)(ve,{path:e}),E(e),n&&(0,x.jsx)(`span`,{className:`x1xc55vz xdk7pt x16rqkct x1ewilqj`,role:`img`,"aria-label":`Not saved`})]}),(0,x.jsx)(`button`,{type:`button`,"aria-label":`Close ${E(e)}`,onClick:()=>De(e),className:`x78zum5 x6s0dn4 xl56j7k xvy4d1p xxk0z11 x1717udv xc342km x1kogg8i xjbqb8w x150ydqw xe9uy6x x1heor9g x1ypdohk x1a2a7pz x17nn4n9`,children:(0,x.jsx)(d,{icon:oe,size:`xsm`,color:`inherit`})})]},e)})}),k?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 x2lah0s x17d4w8g x1gnnpzl x1hr3lfm x4z9k3i xd4r4e8 xv1l7n4 xuxw1ft xb3r6kr`,children:[k.split(`/`).map((e,t)=>(0,x.jsxs)(`span`,{className:`x3nfvp2 x6s0dn4 x17d4w8g`,children:[t>0&&(0,x.jsx)(d,{icon:re,size:`xsm`,color:`secondary`}),e]},t)),we&&(0,x.jsxs)(`span`,{className:`x3nfvp2 x6s0dn4 x17d4w8g x1tgivj0`,children:[(0,x.jsx)(d,{icon:re,size:`xsm`,color:`secondary`}),we.name]})]}),(0,x.jsx)(xe,{path:k,text:J,head:S[k],problems:W.filter(e=>e.path===k),cursor:Ce,isWide:!e,inputRef:H,scrollRef:U,onChange:e=>Z(k,e),onCursor:e=>j(t=>({...t,[k]:e}))},k)]}):(0,x.jsx)(`div`,{className:`x78zum5 x6s0dn4 xl56j7k x1iyjqo2`,children:(0,x.jsx)(s,{title:`No file is open`,description:`Pick one from the tree, or find it by name.`,actions:(0,x.jsx)(i,{label:`Find a file`,variant:`secondary`,onClick:()=>V(!0)})})}),(0,x.jsxs)(`section`,{"aria-label":`Problems`,className:`x2lah0s x178xt8z x13fuv20 x1pc3f07`,children:[(0,x.jsxs)(`button`,{type:`button`,"aria-expanded":L,onClick:()=>N(!L),className:`x78zum5 x6s0dn4 x167g77z xh8yej3 x1vqgdyp x1hr3lfm xc342km xjbqb8w x1heor9g xjb2p0i xif65rj x1s688f x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,children:[(0,x.jsx)(`span`,{...{0:{className:`x78zum5 x11xpdln xx6bhzk x12w9bfk`},1:{className:`x78zum5 x11xpdln xx6bhzk x12w9bfk x9tu13d`}}[!L|0],children:(0,x.jsx)(d,{icon:ae,size:`sm`,color:`secondary`})}),W.length===0?`No problems`:`Problems`,W.length>0&&(0,x.jsx)(`span`,{className:`xo1l8bm xv1l7n4`,children:W.length})]}),L&&W.length>0&&(0,x.jsx)(`ul`,{className:`x1ghz6dp x1717udv xwib8y2 xe8uvvx xl5ka8d x1odjw0f`,children:W.map(e=>{let r=P(n[e.path],e.from);return(0,x.jsxs)(`li`,{className:`x78zum5 x6s0dn4 x167g77z xpdmqnj xjbqb8w x150ydqw xe9uy6x`,children:[(0,x.jsxs)(`button`,{type:`button`,onClick:()=>$(e.path,e.from),className:`x78zum5 x6s0dn4 x883omv x1iyjqo2 xeuugli xu97haq xf7dkkf xc342km xjbqb8w x1heor9g xjb2p0i xif65rj x1fc57z9 x1yc453h x1ypdohk x1a2a7pz x17nn4n9 x2ssjo2`,children:[(0,x.jsx)(ye,{level:e.level}),(0,x.jsx)(`span`,{className:`xb3r6kr xlyipyv xuxw1ft xeuugli`,children:e.message}),(0,x.jsx)(`span`,{className:`x2lah0s xv1l7n4 x4z9k3i`,children:t&&e.path===k?`line ${r.line+1}`:`${E(e.path)}:${r.line+1}`})]}),e.fix&&(0,x.jsx)(i,{size:`sm`,variant:`ghost`,label:t?`Fix`:e.fix.label,xstyle:R.problemFix,onClick:()=>Oe(e)})]},`${e.path}:${e.from}:${e.message}`)})})]})]})}),footer:(0,x.jsx)(g,{hasDivider:!0,padding:2,children:(0,x.jsxs)(`div`,{className:`x78zum5 x6s0dn4 xaobbuh xdqyycr x4z9k3i xd4r4e8 xv1l7n4 xuxw1ft`,children:[(0,x.jsxs)(`span`,{className:`x3nfvp2 x6s0dn4 x17d4w8g`,children:[(0,x.jsx)(d,{icon:se,size:`xsm`,color:`secondary`}),`save-on-leave`]}),(0,x.jsxs)(`span`,{role:`status`,children:[G===0?`No errors`:G===1?`1 error`:`${G} errors`,K>0&&`, ${K===1?`1 warning`:`${K} warnings`}`]}),(0,x.jsx)(`span`,{className:`xvc5jky`}),k&&(0,x.jsxs)(x.Fragment,{children:[(0,x.jsxs)(`span`,{children:[Y.line+1,`:`,Y.column+1]}),(0,x.jsx)(`span`,{className:`x6s0dn4 x17d4w8g x3nfvp2 xkaaz9w`,children:`2 spaces`}),(0,x.jsx)(`span`,{className:`x6s0dn4 x17d4w8g x3nfvp2 xkaaz9w`,children:ue[D(k)]})]})]})})}),e&&(0,x.jsx)(o,{isOpen:z,onOpenChange:B,side:`start`,width:300,padding:0,label:`Files`,children:je}),(0,x.jsx)(a,{isOpen:be,onOpenChange:V,searchSource:ke,onValueChange:Ae,label:`Find a file or command`})]})}export{U as default};