var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Compliance Training: who has not finished required courses, and who hears
 * about it next.
 *
 * Frame: LayoutHeader 56 (search, audit file) | LayoutContent, one column
 * (course rings, people for the chosen course, departments) | LayoutPanel end
 * 388 (the chosen person: escalation steps, next message, certificates).
 *
 * Every overdue person climbs the same three steps: a reminder, their manager,
 * then HR. The row button always does the next step, and the panel shows the
 * exact message before it goes. Recording a completion closes the ring, moves
 * the person to Done and issues a certificate.
 *
 * Responsive contract:
 * - >=1240px: list with the person panel.
 * - <1240px: picking a person opens the same panel as a drawer.
 * - <820px: courses sit two by two.
 * - <720px: rows drop the step track.
 *
 * Color policy: the certificate is a printed object, so its paper and inks stay
 * the same in both schemes.
 *
 * Fixture policy: today is fixed at July 20, 2026. No clocks, randomness or network.
 */

import {useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {BellIcon, Building2Icon, CheckIcon, DownloadIcon, SearchIcon, SendIcon, UserIcon} from 'lucide-react';

// ============= COURSES =============

type CourseId = 'privacy' | 'security' | 'respect' | 'conduct';
type DeptId = 'Engineering' | 'Design' | 'Sales' | 'Operations' | 'Finance' | 'People';

const DEPTS: DeptId[] = ['Engineering', 'Sales', 'Design', 'Operations', 'People', 'Finance'];
const EVERYONE: Record<DeptId, number> = {Engineering: 52, Sales: 34, Design: 18, Operations: 16, People: 12, Finance: 8};
const CALIFORNIA: Record<DeptId, number> = {Engineering: 18, Sales: 16, Design: 8, Operations: 9, People: 4, Finance: 3};

interface Course {id: CourseId; name: string; due: string; ink: string; hours: string; assigned: Record<DeptId, number>}

const COURSES: Course[] = [
  {id: 'privacy', name: 'Data Privacy', due: 'Was due July 6', ink: '#0b6472', hours: '45 minutes', assigned: EVERYONE},
  {id: 'respect', name: 'Respect at Work, California', due: 'Due on hire dates', ink: '#7a3b86', hours: '2 hours', assigned: CALIFORNIA},
  {id: 'security', name: 'Security Awareness', due: 'Due July 31', ink: '#23509c', hours: '30 minutes', assigned: EVERYONE},
  {id: 'conduct', name: 'Code of Conduct', due: 'Finished June 12', ink: '#8a5a13', hours: '20 minutes', assigned: EVERYONE},
];

// ============= PEOPLE =============

const MANAGER: Record<DeptId, string> = {
  Engineering: 'Priya Raman', Design: 'Sofia Ortiz', Sales: 'Jonah Fields', Operations: 'Omar Haddad', Finance: 'Elena Voss', People: 'Dana Whitfield',
};
const HR = 'Dana Whitfield';

/** 0 nobody told, 1 reminded, 2 manager told, 3 HR told. */
type Step = 0 | 1 | 2 | 3;

interface Open {id: string; name: string; role: string; dept: DeptId; course: CourseId; late: number; progress: number; step: Step; dates: string[]}
interface Done {name: string; role: string; dept: DeptId; course: CourseId; date: string; score: number}

const open = (name: string, role: string, dept: DeptId, course: CourseId, late: number, progress: number, dates: string[]): Open => ({
  id: \`\${course}-\${name}\`, name, role, dept, course, late, progress, step: dates.length as Step, dates,
});

const OPEN: Open[] = [
  open('Caleb Nguyen', 'Backend engineer', 'Engineering', 'privacy', 14, 40, ['Jul 7', 'Jul 14']),
  open('Ingrid Solberg', 'Data engineer', 'Engineering', 'privacy', 14, 0, ['Jul 7', 'Jul 14']),
  open('Tessa Bright', 'Account executive', 'Sales', 'privacy', 14, 85, ['Jul 7']),
  open('Marcus Webb', 'Platform lead', 'Engineering', 'privacy', 12, 10, ['Jul 9']),
  open('Diego Fuentes', 'Sales engineer', 'Sales', 'privacy', 9, 0, []),
  open('Hannah Kim', 'Lifecycle marketing', 'Sales', 'privacy', 8, 60, ['Jul 13']),
  open('Victor Adeyemi', 'Workplace operations', 'Operations', 'privacy', 8, 0, ['Jul 13']),
  open('Ravi Patel', 'Sales development', 'Sales', 'privacy', 5, 25, []),
  open('Lucie Marchand', 'Product designer', 'Design', 'privacy', 2, 0, []),
  open('Noah Alvarez', 'Frontend engineer', 'Engineering', 'respect', 10, 50, ['Jul 11', 'Jul 17']),
  open('Britt Sanders', 'Field marketing', 'Sales', 'respect', 6, 0, []),
  open('Tessa Bright', 'Account executive', 'Sales', 'respect', 3, 15, ['Jul 18']),
  open('Yuki Mori', 'ML engineer', 'Engineering', 'security', -11, 70, []),
  open('Ben Adler', 'Mobile engineer', 'Engineering', 'security', -11, 0, []),
  open('Diego Fuentes', 'Sales engineer', 'Sales', 'security', -11, 0, ['Jul 15']),
  open('Marta Silva', 'Customer success', 'Sales', 'security', -11, 30, []),
  open('Iris Cole', 'Brand designer', 'Design', 'security', -11, 0, []),
  open('Ruth Bennett', 'Recruiter', 'People', 'security', -11, 95, []),
];

const DONE: Done[] = [
  {name: 'Caleb Nguyen', role: 'Backend engineer', dept: 'Engineering', course: 'security', date: 'July 9, 2026', score: 92},
  {name: 'Ingrid Solberg', role: 'Data engineer', dept: 'Engineering', course: 'security', date: 'July 3, 2026', score: 100},
  {name: 'Tessa Bright', role: 'Account executive', dept: 'Sales', course: 'security', date: 'July 8, 2026', score: 88},
  {name: 'Marcus Webb', role: 'Platform lead', dept: 'Engineering', course: 'security', date: 'July 2, 2026', score: 96},
  {name: 'Marcus Webb', role: 'Platform lead', dept: 'Engineering', course: 'respect', date: 'March 14, 2026', score: 100},
  {name: 'Priya Raman', role: 'VP Engineering', dept: 'Engineering', course: 'privacy', date: 'June 22, 2026', score: 98},
  {name: 'Sofia Ortiz', role: 'Design lead', dept: 'Design', course: 'privacy', date: 'June 24, 2026', score: 94},
  {name: 'Elena Voss', role: 'Finance lead', dept: 'Finance', course: 'privacy', date: 'June 24, 2026', score: 100},
  {name: 'Omar Haddad', role: 'Operations lead', dept: 'Operations', course: 'privacy', date: 'July 1, 2026', score: 90},
  {name: 'Grace Liu', role: 'Product engineer', dept: 'Engineering', course: 'privacy', date: 'July 5, 2026', score: 86},
  {name: 'Priya Raman', role: 'VP Engineering', dept: 'Engineering', course: 'respect', date: 'May 2, 2026', score: 100},
  {name: 'Sofia Ortiz', role: 'Design lead', dept: 'Design', course: 'respect', date: 'April 18, 2026', score: 96},
  ...['Caleb Nguyen|Backend engineer|Engineering', 'Ingrid Solberg|Data engineer|Engineering', 'Diego Fuentes|Sales engineer|Sales', 'Hannah Kim|Lifecycle marketing|Sales', 'Victor Adeyemi|Workplace operations|Operations', 'Ravi Patel|Sales development|Sales', 'Lucie Marchand|Product designer|Design', 'Noah Alvarez|Frontend engineer|Engineering', 'Britt Sanders|Field marketing|Sales', 'Yuki Mori|ML engineer|Engineering', 'Ben Adler|Mobile engineer|Engineering', 'Marta Silva|Customer success|Sales', 'Iris Cole|Brand designer|Design', 'Ruth Bennett|Recruiter|People', 'Elena Voss|Finance lead|Finance', 'Omar Haddad|Operations lead|Operations', 'Grace Liu|Product engineer|Engineering'].map((row, i): Done => {
    const [name, role, dept] = row.split('|');
    return {name, role, dept: dept as DeptId, course: 'conduct', date: \`June \${2 + (i % 11)}, 2026\`, score: 90 + (i % 3) * 5};
  }),
];

const total = (c: Course) => DEPTS.reduce((n, d) => n + c.assigned[d], 0);
const first = (name: string) => name.split(' ')[0];
const managerOf = (p: {name: string; dept: DeptId}) => (MANAGER[p.dept] === p.name ? 'Camille Duarte' : MANAGER[p.dept]);

function nextStep(p: Open): {label: string; to: string} | null {
  if (p.step === 0) return {label: 'Remind', to: p.name};
  if (p.late <= 0) return null;
  if (p.step === 1) return {label: \`Tell \${first(managerOf(p))}\`, to: managerOf(p)};
  return p.step === 2 ? {label: 'Tell HR', to: HR} : null;
}

function messageFor(p: Open, course: Course): string {
  const days = \`\${p.late} \${p.late === 1 ? 'day' : 'days'}\`;
  const left = p.progress === 0 ? \`It takes about \${course.hours}.\` : \`\${first(p.name)} is \${p.progress}% of the way through.\`;
  if (p.step === 0) return p.late > 0 ? \`Hi \${first(p.name)}, \${course.name} was due \${days} ago. It takes about \${course.hours}, and you can pick up where you left off.\` : \`Hi \${first(p.name)}, \${course.name} is due in \${-p.late} days. It takes about \${course.hours}.\`;
  if (p.step === 1) return \`Hi \${first(managerOf(p))}, \${p.name} is \${days} late on \${course.name}. \${left} Could you make time for it this week?\`;
  return \`Hi \${first(HR)}, \${p.name} is \${days} late on \${course.name}. A reminder went out \${p.dates[0]} and \${first(managerOf(p))} heard on \${p.dates[1]}. \${left}\`;
}

// ============= STYLES =============

const TWO_UP = '@media (max-width: 819px)';
const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, height: 56, paddingInline: {default: 24, [NARROW]: 16}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  mark: {width: 26, height: 26, flexShrink: 0},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  late: {color: 'var(--ct-late-text)', fontWeight: 600},

  page: {
    display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1040, marginInline: 'auto', boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '26px 48px', [NARROW]: '18px 40px'},
  },
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 30, [NARROW]: 26}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},

  // ---- courses ----
  courses: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [TWO_UP]: 'repeat(2, minmax(0, 1fr))'}, gap: 10},
  course: {
    display: 'flex', flexDirection: 'column', gap: 12, padding: 16, border: 'none', borderRadius: 16, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'inset 0 0 0 1px var(--color-border)', [HOVER]: {default: 'inset 0 0 0 1px var(--color-border)', ':hover': 'inset 0 0 0 1px var(--color-border-emphasized)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2,
  },
  courseOn: {boxShadow: 'inset 0 0 0 2px var(--ct-brand)'},
  courseTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  ring: {width: {default: 80, [NARROW]: 72}, height: {default: 80, [NARROW]: 72}, flexShrink: 0, marginInlineStart: -4},
  arc: {transition: {default: 'stroke-dasharray .5s cubic-bezier(.2,.7,.2,1), stroke-dashoffset .5s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  courseName: {fontSize: 15, lineHeight: '20px', fontWeight: 600, minHeight: {default: 0, [TWO_UP]: 40}, display: 'flex', alignItems: 'flex-end', textWrap: 'balance'},
  courseCount: {whiteSpace: 'nowrap', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'end', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- people ----
  bar: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBlockEnd: 12},
  list: {margin: 0, padding: 0, listStyle: 'none', borderRadius: 16, overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  item: {
    display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 92px 148px 128px', [NARROW]: 'minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 14, minHeight: 60, paddingInlineEnd: 14,
    borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  itemOn: {backgroundColor: {default: 'var(--ct-tint)', [HOVER]: {default: 'var(--ct-tint)', ':hover': 'var(--ct-tint)'}}},
  who: {
    display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, alignSelf: 'stretch', padding: 0, paddingInlineStart: 14, border: 'none', background: 'none', font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -3, borderRadius: 10,
  },
  whoText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  whoName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  onlyWide: {display: {default: 'flex', [NARROW]: 'none'}},
  onlyNarrow: {display: {default: 'none', [NARROW]: 'block'}},
  act: {display: 'flex', justifyContent: 'flex-end'},
  steps: {alignItems: 'center', gap: 0},
  stepDot: {width: 18, height: 18, borderRadius: 9, display: 'grid', placeItems: 'center', flexShrink: 0, boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)', color: 'transparent'},
  stepIcon: {width: 24, height: 24, borderRadius: 12, color: 'var(--color-text-secondary)'},
  stepDotOn: {backgroundColor: 'var(--ct-brand)', color: 'var(--ct-on)', boxShadow: 'none'},
  stepLine: {width: 14, height: 2, backgroundColor: 'var(--color-border-emphasized)'},
  stepLineOn: {backgroundColor: 'var(--ct-brand)'},
  more: {padding: 14, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- departments ----
  depts: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 14, marginBlockStart: 12},
  dept: {display: 'grid', gridTemplateColumns: '96px minmax(0, 1fr) 64px', alignItems: 'center', gap: 12, fontSize: 14, lineHeight: '20px'},
  deptBar: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--color-overlay-pressed)'},
  deptPart: {height: '100%', transition: {default: 'width .4s', [CALM]: 'none'}},
  deptCount: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', fontSize: 13},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 24, padding: 24},
  drawerHead: {marginInline: -16, marginBlockStart: -8},
  panelInline: {padding: 0, paddingBlockStart: 12},
  personTop: {display: 'flex', alignItems: 'center', gap: 12},
  personName: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 600},
  ladder: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column'},
  rung: {position: 'relative', display: 'flex', gap: 12, paddingBlockEnd: {default: 14, ':last-child': 0}, fontSize: 14, lineHeight: '20px'},
  rungLine: {position: 'absolute', insetInlineStart: 10, insetBlockStart: 22, insetBlockEnd: 0, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  rungDot: {width: 22, height: 22, borderRadius: 11},
  rungText: {flex: 1, display: 'flex', justifyContent: 'space-between', gap: 8},
  rungNext: {fontWeight: 600},
  waiting: {color: 'var(--color-text-secondary)'},
  letter: {borderRadius: 16, padding: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', display: 'flex', flexDirection: 'column', gap: 12},
  letterText: {margin: 0, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  certButton: {display: 'block', width: '100%', padding: 0, border: 'none', background: 'none', font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'zoom-in', borderRadius: 8, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 4},
  cert: {display: 'block', width: '100%', height: 'auto', borderRadius: 6, boxShadow: 'var(--shadow-med)'},
  certs: {display: 'flex', flexDirection: 'column', gap: 16},
  certList: {display: 'flex', flexDirection: 'column', gap: 10},
  zoom: {padding: 20, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-end'},
});

const ROOT = {
  '--ct-brand': 'light-dark(#0b7285, #4fc4d6)',
  '--ct-on': 'light-dark(#ffffff, #04252c)',
  '--ct-tint': 'light-dark(#d9eff3, #173840)',
  '--ct-late': 'light-dark(#d9480f, #ff9364)',
  '--ct-late-text': 'light-dark(#a83508, #ffab85)',
  '--ct-track': 'light-dark(#dbe2e9, #3a3d43)',
  height: '100dvh',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7.5" fill="var(--ct-brand)" />
      <path d="M4.5 11 13 7l8.5 4L13 15Z" fill="var(--ct-on)" />
      <path d="M8 14v3.2c2.8 2.4 7.2 2.4 10 0V14l-5 2.4Z" fill="var(--ct-on)" opacity=".75" />
      <path d="M21.5 11v5" stroke="var(--ct-on)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function Ring({done, late, of}: {done: number; late: number; of: number}) {
  const r = 34;
  const around = 2 * Math.PI * r;
  const isFull = done === of;
  const doneLen = (done / of) * around;
  const lateLen = Math.max(0, (late / of) * around);
  return (
    <svg viewBox="0 0 84 84" role="img" aria-label={\`\${Math.floor((done / of) * 100)}% complete\`} {...stylex.props(s.ring)}>
      <g fill="none" strokeWidth="9" transform="rotate(-90 42 42)">
        <circle cx="42" cy="42" r={r} stroke="var(--ct-track)" />
        <circle cx="42" cy="42" r={r} stroke="var(--ct-brand)" strokeDasharray={\`\${doneLen} \${around}\`} {...stylex.props(s.arc)} />
        {late > 0 && <circle cx="42" cy="42" r={r} stroke="var(--ct-late)" strokeDasharray={\`\${lateLen} \${around}\`} strokeDashoffset={-doneLen} {...stylex.props(s.arc)} />}
      </g>
      {isFull ? (
        <path d="m31 43 8 8 15-17" fill="none" stroke="var(--ct-brand)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <text x="42" y="48" textAnchor="middle" fontSize="19" fontWeight="600" letterSpacing="-.5" fill="var(--color-text-primary)" fontFamily="var(--font-family-heading)">{Math.floor((done / of) * 100)}%</text>
      )}
    </svg>
  );
}

/** The person, their manager, HR. */
const STEP_ICONS = [BellIcon, UserIcon, Building2Icon];

function StepTrack({step}: {step: Step}) {
  return (
    <span role="img" aria-label={['Nobody told yet', 'Reminded', 'Manager told', 'HR told'][step]} {...stylex.props(s.onlyWide, s.steps)}>
      {STEP_ICONS.map((icon, at) => {
        const i = at + 1;
        const isOn = step > at;
        return (
          <span key={i} style={{display: 'flex', alignItems: 'center'}}>
            {i > 1 && <span {...stylex.props(s.stepLine, isOn && s.stepLineOn)} />}
            <span {...stylex.props(s.stepDot, s.stepIcon, isOn && s.stepDotOn)}><Icon icon={icon} size="xsm" color="inherit" /></span>
          </span>
        );
      })}
    </span>
  );
}

/** Woven border: two sine waves out of phase, one closed path per strand. */
function strand(phase: number, inset: number): string {
  const w = 480 - inset * 2;
  const h = 320 - inset * 2;
  const pts: string[] = [];
  const side = (n: number, fx: (t: number, o: number) => [number, number], waves: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const [x, y] = fx(t, Math.sin(t * Math.PI * 2 * waves + phase) * 4.5);
      pts.push(\`\${(x + inset).toFixed(1)} \${(y + inset).toFixed(1)}\`);
    }
  };
  side(180, (t, o) => [t * w, o], 30);
  side(120, (t, o) => [w - o, t * h], 20);
  side(180, (t, o) => [w - t * w, h - o], 30);
  side(120, (t, o) => [o, h - t * h], 20);
  return \`M\${pts.join('L')}Z\`;
}
const STRANDS = [0, 1.05, 2.1, 3.14, 4.19, 5.24].map(p => strand(p, 18));

function sealPath(): string {
  const pts: string[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 === 0 ? 31 : 27;
    pts.push(\`\${(Math.cos(a) * r).toFixed(1)} \${(Math.sin(a) * r).toFixed(1)}\`);
  }
  return \`M\${pts.join('L')}Z\`;
}
const SEAL = sealPath();

function Certificate({cert, svgRef}: {cert: Done; svgRef?: React.Ref<SVGSVGElement>}) {
  const course = COURSES.find(c => c.id === cert.course) ?? COURSES[0];
  const serif = 'Georgia, "Times New Roman", serif';
  const sans = 'Helvetica, Arial, sans-serif';
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" role="img" aria-label={\`Certificate: \${cert.name} completed \${course.name} on \${cert.date}\`} {...stylex.props(s.cert)}>
      <rect width="480" height="320" fill="#fdfaf2" />
      <g fill="none" stroke={course.ink} strokeWidth=".8" opacity=".7">{STRANDS.map(d => <path key={d.slice(0, 24)} d={d} />)}</g>
      <rect x="28" y="28" width="424" height="264" fill="none" stroke={course.ink} strokeWidth="1" />
      <g textAnchor="middle" fill="#2b2a27">
        <text x="240" y="70" fontFamily={sans} fontSize="13" fill="#6a665c">Kestrel Labs certifies that</text>
        <text x="240" y="114" fontFamily={serif} fontSize="36">{cert.name}</text>
        <path d="M130 130h220" stroke="#cfc7b2" />
        <text x="240" y="156" fontFamily={sans} fontSize="13" fill="#6a665c">finished the required course</text>
        <text x="240" y="186" fontFamily={serif} fontSize="22" fill={course.ink}>{course.name}</text>
      </g>
      <g fontFamily={sans} fontSize="12" fill="#2b2a27">
        <text x="58" y="246">{cert.date}</text>
        <text x="58" y="263" fill="#6a665c">Scored {cert.score}%</text>
        <path d="M330 243c8-14 13-15 12-4s7 4 11-3 6 8 13 1 8-10 11-2 11-2 24-3" fill="none" stroke="#2b2a27" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M326 251h96" stroke="#cfc7b2" />
        <text x="326" y="267" fill="#6a665c">Dana Whitfield</text>
      </g>
      <g transform="translate(240 246)">
        <path d="m-14 20-8 30 12-6 6 10 6-28ZM14 20l8 30-12-6-6 10-6-28Z" fill={course.ink} opacity=".75" />
        <path d={SEAL} fill={course.ink} />
        <circle r="21.5" fill="none" stroke="#fdfaf2" strokeWidth="1" />
        <path d="m-9 0 6.5 6.5L10-6.5" fill="none" stroke="#fdfaf2" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

interface PersonProps {
  name: string;
  item: Open | undefined;
  certs: Done[];
  onSend: (p: Open) => void;
  onZoom: (c: Done) => void;
  isInline?: boolean;
}

function PersonPanel({name, item, certs, onSend, onZoom, isInline}: PersonProps) {
  const who = item ?? certs[0];
  if (who == null) return null;
  const course = item == null ? undefined : COURSES.find(c => c.id === item.course);
  const next = item == null ? null : nextStep(item);
  const rungs = item == null ? [] : [
    {label: \`Reminder to \${first(item.name)}\`},
    {label: \`Message to \${managerOf(item)}\`},
    {label: 'HR case'},
  ].slice(0, item.late > 0 ? 3 : 1);
  const [lead, ...rest] = certs;
  return (
    <div {...stylex.props(s.panel, isInline && s.panelInline)}>
      <div {...stylex.props(s.personTop)}>
        <Avatar name={name} size={48} />
        <div>
          <h2 {...stylex.props(s.personName)}>{name}</h2>
          <div {...stylex.props(s.quiet)}>{who.role}, {who.dept}</div>
        </div>
      </div>
      {item != null && course != null && (
        <>
          <div>
            <div {...stylex.props(s.whoName)}>{course.name}</div>
            <div {...stylex.props(s.quiet)}>
              {item.late > 0 ? <span {...stylex.props(s.late)}>{item.late} days late</span> : \`Due in \${-item.late} days\`}, {item.progress === 0 ? 'not started' : \`\${item.progress}% done\`}
            </div>
          </div>
          <ol {...stylex.props(s.ladder)}>
            {rungs.map((r, i) => {
              const isDone = item.step > i;
              const isNext = item.step === i;
              const isWaiting = item.step < i;
              return (
                <li key={r.label} {...stylex.props(s.rung)}>
                  {i < rungs.length - 1 && <span {...stylex.props(s.rungLine, isDone && s.stepLineOn)} />}
                  <span {...stylex.props(s.stepDot, s.rungDot, isDone && s.stepDotOn)}><Icon icon={CheckIcon} size="xsm" color="inherit" /></span>
                  <span {...stylex.props(s.rungText, isNext && s.rungNext, isWaiting && s.waiting)}>
                    <span>{r.label}</span>
                    <span {...stylex.props(s.quiet)}>{isDone ? item.dates[i] : isNext ? 'Next' : ''}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          {next != null && (
            <div {...stylex.props(s.letter)}>
              <p {...stylex.props(s.letterText)}>{messageFor(item, course)}</p>
              <Button label={\`Send to \${next.to}\`} variant="primary" size="lg" width="100%" icon={<Icon icon={SendIcon} size="sm" color="inherit" />} onClick={() => onSend(item)} />
            </div>
          )}
        </>
      )}
      {lead != null && (
        <section {...stylex.props(s.certs)} aria-label="Certificates">
          <h3 {...stylex.props(s.h2)} style={{fontSize: 15}}>{certs.length === 1 ? 'Certificate' : 'Certificates'}</h3>
          <div>
            <button type="button" aria-label="Open certificate" onClick={() => onZoom(lead)} {...stylex.props(s.certButton)}><Certificate cert={lead} /></button>
          </div>
          {rest.length > 0 && (
            <div {...stylex.props(s.certList)}>
              {rest.map(c => (
                <div key={c.course} {...stylex.props(s.rungText)} style={{alignItems: 'center'}}>
                  <span><span {...stylex.props(s.whoName)} style={{fontSize: 14}}>{COURSES.find(x => x.id === c.course)?.name}</span><br /><span {...stylex.props(s.quiet)}>{c.date}</span></span>
                  <Button label="View" size="sm" variant="secondary" onClick={() => onZoom(c)} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// ============= PAGE =============

type Tab = 'open' | 'done';

export default function ComplianceTraining() {
  const hasPanel = useMediaQuery('(min-width: 1240px)');
  const certRef = useRef<SVGSVGElement>(null);
  const [openItems, setOpenItems] = useState(OPEN);
  const [done, setDone] = useState(DONE);
  const [courseId, setCourseId] = useState<CourseId>('privacy');
  const [tab, setTab] = useState<Tab>('open');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('Caleb Nguyen');
  const [isDrawer, setIsDrawer] = useState(false);
  const [zoom, setZoom] = useState<Done | null>(null);

  const course = COURSES.find(c => c.id === courseId) ?? COURSES[0];
  const lateAll = new Set(openItems.filter(p => p.late > 0).map(p => p.name)).size;
  const here = openItems.filter(p => p.course === courseId);
  const matches = (n: string, d: string) => \`\${n} \${d}\`.toLowerCase().includes(query.trim().toLowerCase());
  const rows = here.filter(p => matches(p.name, p.dept)).sort((a, b) => b.late - a.late || b.step - a.step);
  const doneRows = done.filter(d => d.course === courseId && matches(d.name, d.dept));
  const doneCount = total(course) - here.length;
  const untold = here.filter(p => p.step === 0);
  const isDoneTab = tab === 'done' || here.length === 0;

  const pick = (n: string) => {
    setName(n);
    setIsDrawer(true);
  };
  const send = (p: Open) => {
    const next = nextStep(p);
    if (next == null) return;
    setOpenItems(prev => prev.map(x => (x.id === p.id ? {...x, step: (x.step + 1) as Step, dates: [...x.dates, 'Today']} : x)));
  };
  const remindAll = () => {
    setOpenItems(prev => prev.map(x => (x.course === courseId && x.step === 0 ? {...x, step: 1, dates: ['Today']} : x)));
  };
  const record = (p: Open) => {
    setOpenItems(prev => prev.filter(x => x.id !== p.id));
    setDone(prev => [{name: p.name, role: p.role, dept: p.dept, course: p.course, date: 'July 20, 2026', score: 100}, ...prev]);
    setName(p.name);
  };
  const save = (body: string, type: string, file: string) => {
    const url = URL.createObjectURL(new Blob([body], {type}));
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    a.click();
    URL.revokeObjectURL(url);
  };
  const exportAudit = () => {
    const lines = openItems.map(p => [p.name, p.dept, COURSES.find(c => c.id === p.course)?.name, p.late > 0 ? \`\${p.late} days late\` : 'On time', p.dates.join(' ')].map(v => \`"\${v}"\`).join(','));
    save(['Name,Department,Course,Status,Messages', ...lines].join('\\n'), 'text/csv', 'training-audit-2026-07-20.csv');
  };

  const panel = (
    <PersonPanel
      name={name}
      item={openItems.find(p => p.name === name && p.course === courseId) ?? openItems.find(p => p.name === name)}
      certs={done.filter(d => d.name === name)}
      onSend={send}
      onZoom={setZoom}
      isInline={!hasPanel}
    />
  );

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <span {...stylex.props(s.brand)}><Mark />Required training</span>
              <span {...stylex.props(s.gap)} />
              <Button label="Audit file" variant="secondary" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} onClick={exportAudit} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <h1 {...stylex.props(s.title)}>{lateAll === 0 ? 'Nobody is overdue' : \`\${lateAll} \${lateAll === 1 ? 'person is' : 'people are'} overdue\`}</h1>

              <div {...stylex.props(s.courses)} role="radiogroup" aria-label="Course">
                {COURSES.map(c => {
                  const items = openItems.filter(p => p.course === c.id);
                  const late = items.filter(p => p.late > 0).length;
                  const isOn = c.id === courseId;
                  const isLate = late > 0;
                  const left = items.length;
                  return (
                    <button key={c.id} type="button" role="radio" aria-checked={isOn} onClick={() => { setCourseId(c.id); setTab('open'); }} {...stylex.props(s.course, isOn && s.courseOn)}>
                      <span {...stylex.props(s.courseTop)}>
                        <Ring done={total(c) - left} late={late} of={total(c)} />
                        <span {...stylex.props(s.courseCount)}>
                          <span {...stylex.props(isLate && s.late)}>{isLate ? \`\${late} late\` : left > 0 ? \`\${left} to go\` : 'Everyone'}</span>
                          <span>{total(c) - left} of {total(c)}</span>
                        </span>
                      </span>
                      <span>
                        <span {...stylex.props(s.courseName)}>{c.name}</span>
                        <span {...stylex.props(s.quiet)}>{c.due}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <section aria-label={\`People, \${course.name}\`}>
                <div {...stylex.props(s.bar)}>
                  <SegmentedControl label="Show" value={isDoneTab ? 'done' : 'open'} onChange={v => setTab(v as Tab)}>
                    <SegmentedControlItem value="open" label={\`Not done, \${here.length}\`} isDisabled={here.length === 0} />
                    <SegmentedControlItem value="done" label={\`Done, \${doneCount}\`} />
                  </SegmentedControl>
                  <TextInput label="Find a person" isLabelHidden width={200} value={query} onChange={setQuery} placeholder="Name or department" startIcon={SearchIcon} hasClear />
                  <span {...stylex.props(s.gap)} />
                  {!isDoneTab && untold.length > 0 && <Button label={\`Remind \${untold.length} not told yet\`} variant="secondary" onClick={remindAll} />}
                </div>
                {(isDoneTab ? doneRows.length : rows.length) === 0 ? (
                  <EmptyState title={\`Nobody matches “\${query}”\`} description="Try a first name or a department." actions={<Button label="Clear search" onClick={() => setQuery('')} />} />
                ) : (
                  <ul {...stylex.props(s.list)}>
                    {!isDoneTab && rows.map(p => {
                      const isOn = hasPanel && p.name === name;
                      const next = nextStep(p);
                      const isLate = p.late > 0;
                      return (
                        <li key={p.id} {...stylex.props(s.item, isOn && s.itemOn)}>
                          <button type="button" aria-pressed={isOn} onClick={() => pick(p.name)} {...stylex.props(s.who)}>
                            <Avatar name={p.name} size={36} />
                            <span {...stylex.props(s.whoText)}>
                              <span {...stylex.props(s.whoName)}>{p.name}</span>
                              <span {...stylex.props(s.quiet, s.onlyWide)}>{p.dept}, {p.progress === 0 ? 'not started' : \`\${p.progress}% done\`}</span>
                              <span {...stylex.props(s.quiet, s.onlyNarrow, isLate && s.late)}>{isLate ? \`\${p.late} days late\` : \`Due in \${-p.late} days\`}</span>
                            </span>
                          </button>
                          <span {...stylex.props(s.quiet, s.num, s.onlyWide, isLate && s.late)}>{isLate ? \`\${p.late} days late\` : \`\${-p.late} days left\`}</span>
                          <span {...stylex.props(s.onlyWide)} style={{alignItems: 'center', justifyContent: 'space-between'}}>{isLate ? <StepTrack step={p.step} /> : <span />}<MoreMenu label={\`More for \${p.name}\`} size="sm" items={[{label: 'Record as done', onClick: () => record(p)}]} /></span>
                          <span {...stylex.props(s.act)}>
                            {next == null ? <span {...stylex.props(s.quiet)}>{p.step === 3 ? 'With HR' : \`Reminded \${p.dates[0]}\`}</span> : <Button label={next.label} variant="secondary" onClick={() => send(p)} />}
                          </span>
                        </li>
                      );
                    })}
                    {isDoneTab && doneRows.map(d => {
                      const isOn = hasPanel && d.name === name;
                      return (
                        <li key={d.name} {...stylex.props(s.item, isOn && s.itemOn)}>
                          <button type="button" aria-pressed={isOn} onClick={() => pick(d.name)} {...stylex.props(s.who)}>
                            <Avatar name={d.name} size={36} />
                            <span {...stylex.props(s.whoText)}><span {...stylex.props(s.whoName)}>{d.name}</span><span {...stylex.props(s.quiet)}>{d.dept}</span></span>
                          </button>
                          <span {...stylex.props(s.quiet, s.num, s.onlyWide)}>{d.score}%</span>
                          <span {...stylex.props(s.quiet, s.onlyWide)}>{d.date.replace(', 2026', '')}</span>
                          <span {...stylex.props(s.act)}><Button label="Certificate" variant="secondary" onClick={() => setZoom(d)} /></span>
                        </li>
                      );
                    })}
                    {isDoneTab && query === '' && doneCount > doneRows.length && <li {...stylex.props(s.more)}>and {doneCount - doneRows.length} more, all in the audit file</li>}
                  </ul>
                )}
              </section>

              <section aria-label="Departments">
                <h2 {...stylex.props(s.h2)}>{course.name} by department</h2>
                <div {...stylex.props(s.depts)}>
                  {DEPTS.map(d => {
                    const of = course.assigned[d];
                    const mine = here.filter(p => p.dept === d);
                    const late = mine.filter(p => p.late > 0).length;
                    return (
                      <div key={d} {...stylex.props(s.dept)}>
                        <span>{d}</span>
                        <span {...stylex.props(s.deptBar)}>
                          <span {...stylex.props(s.deptPart)} style={{width: \`\${((of - mine.length) / of) * 100}%\`, backgroundColor: 'var(--ct-brand)'}} />
                          <span {...stylex.props(s.deptPart)} style={{width: \`\${(late / of) * 100}%\`, backgroundColor: 'var(--ct-late)'}} />
                        </span>
                        <span {...stylex.props(s.deptCount)}>{of - mine.length} of {of}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <Drawer label={name} isOpen={isDrawer && !hasPanel} onOpenChange={setIsDrawer} width={400} experimental={{isFullWidthOnMobile: true}}>
              <div {...stylex.props(s.drawerHead)}><DrawerHeader title="Training record" onOpenChange={setIsDrawer} /></div>
              {panel}
            </Drawer>
            <Dialog isOpen={zoom != null} onOpenChange={() => setZoom(null)} width={680}>
              <DialogHeader title={zoom == null ? '' : \`\${first(zoom.name)}’s certificate\`} onOpenChange={() => setZoom(null)} />
              {zoom != null && (
                <div {...stylex.props(s.zoom)}>
                  <Certificate cert={zoom} svgRef={certRef} />
                  <Button label="Download" variant="primary" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} onClick={() => {
                    if (certRef.current != null) save(new XMLSerializer().serializeToString(certRef.current), 'image/svg+xml', \`\${zoom.name.toLowerCase().replace(' ', '-')}-\${zoom.course}.svg\`);
                  }} />
                </div>
              )}
            </Dialog>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel width={388} padding={0} hasDivider label="Training record">{panel}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};