import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Employee Profile',
  description:
    'Employee record hub: an identity panel with an illustrated portrait and contact facts beside three tabs. Overview shows a three-row team tree (manager, peers, reports) where choosing anyone loads their whole record, a staircase of time at the company with a dot for every raise and promotion, a day-by-day time-off strip with a pending request to approve or decline, and illustrated equipment that can be returned or assigned from the storeroom. Pay keeps every amount hidden until asked, then shows salary, bonus and equity with salary history. Documents lists signed and unsigned papers with a reminder action. Choose over org-chart-explorer when the job is reading one person’s record rather than the whole organization; over hr-candidate-profile once the person works here; over crm-contact-record when the person is a colleague, not a customer.',
  category: 'Workforce HR',
  componentsUsed: [
    'Breadcrumbs',
    'Button',
    'Dialog',
    'Icon',
    'IconButton',
    'Layout',
    'MoreMenu',
    'Selector',
    'TabList',
  ],
} satisfies AstryxPageTemplate;

export default template;
