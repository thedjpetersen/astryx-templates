import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Grant Reporting Calendar',
  description:
    'Five funders’ reports in one place: a row per grant with money used against time gone and its deadlines to December, over a month calendar where each report is a bar from first draft to due day. A report panel holds the checklist and any claim amount. Sending needs every item, marks the bar and the deadline, and adds a claim to the grant’s bar as money on the way. Becomes a dated list on phones.',
  category: 'Civic - Grant Reporting Calendar',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'IconButton', 'CheckboxInput', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
