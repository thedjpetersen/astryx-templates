import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Compensation Bands',
  description:
    'Pay-range explorer for a comp admin: five levels drawn as range bars on one shared salary axis with market medians above them and every person as a dot, red below range and amber above. A headline counts who is underpaid and offers to bring them all to the minimum for a stated cost. The end panel holds one person: salary, percent of midpoint and market, a raise slider that moves their dot on the chart live, and a scrubbable stepped equity-vesting chart. Proposals queue under a budget meter; approving one changes the salary, the dot and the money left. Job family and location switch the ranges and the people. Choose over hr-employee-profile when the job is comparing many people against pay policy, not reading one record; over hr-headcount-planning when the money is raises rather than new seats; over budget-tracker when the budget is spent on named people.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
