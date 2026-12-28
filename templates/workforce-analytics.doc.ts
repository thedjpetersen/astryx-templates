import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Workforce Analytics Dashboard',
  description:
    'Executive people report for a 140-person company where every dot is a person: a staircase chart climbs one dot per hire and drops one per exit across twelve months, then runs dashed to the December plan. A department rail with small trend lines filters the whole page, including the written headline, headcount, yearly attrition, share of women and monthly pay. Below sit attrition by department against the company average (or the named exits with reasons once a department is chosen), women and men by level as facing rows of dots, and pay against the market as a gap from the middle. A 6 or 12 month switch rescopes the charts, hovering a month names who left, and Download saves a CSV. Every total is summed from one department table. Choose it for looking back across headcount, attrition, diversity and pay; choose hr-headcount-planning for planning future seats.',
  category: 'Workforce Platform',
  componentsUsed: ['Button', 'Heading', 'Icon', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem', 'Selector'],
} satisfies AstryxPageTemplate;

export default template;
