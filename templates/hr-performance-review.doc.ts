import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Performance Review Authoring',
  description:
    'Performance review workbench for one manager and six reports (Kestrel Labs mid-year cycle, fixed Jul 3 2026): a 256px list with progress on each review; five skills on one shared scale where peers are a band, the report’s own rating is a ring, and the manager places a solid mark; a note on where the two disagree; written feedback with peer quotes that can be added in one click; a pinned submit bar that names what is missing; and a 340px calibration curve that places all 48 engineers over the expected spread and moves a report as ratings change. Choose over review-cycle-calibration when the job is one manager writing reviews and checking where they land, not placing a whole organization on a nine-box grid.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
