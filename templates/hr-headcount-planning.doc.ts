import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Headcount Planning',
  description:
    'Hiring plan workbench where dates and dollars are one lever: a large money-left figure beside a cumulative spending curve that marks the day the budget runs out, a nine-month hiring timeline grouped by department with draggable start dates (hiring, on payroll and requested segments), and an end panel of role requests that says whether each still fits. A request that does not fit offers the earliest start date that does. Approving, declining, undoing, shifting a role by a week or a month, filtering by department and sending a new request all recompute the curve and headcounts. Below 1140px a chosen role opens in a bottom sheet. Choose over org-chart-explorer when the job is future seats and cost, not reporting lines; over budget-tracker when the money is payroll by start date; over hr-recruiting-pipeline when planning roles rather than moving candidates.',
  category: 'Workforce HR',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Dialog',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
