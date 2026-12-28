import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Candidate Profile & Scorecards',
  description:
    'Hiring manager’s view of one candidate the day before a debrief: identity and a five-stage track, a skills-by-interviewers scorecard matrix where each tile opens the written evidence behind it, and a document panel with a typeset resume, an annotated system-design sketch and offer details. Picking a skill highlights the resume lines that support it; the missing interviewer can be reminded; the signed-in manager writes their own scorecard and fills a column; moving to offer warns about missing scorecards and rejecting records a reason. Below 720px the matrix becomes one block per interviewer. Choose over hr-recruiting-pipeline when the job is judging one candidate’s interview evidence rather than moving cards across stages, and over hr-employee-profile when the person is still a candidate, not an employee of record.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Breadcrumbs',
    'Button',
    'Dialog',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
