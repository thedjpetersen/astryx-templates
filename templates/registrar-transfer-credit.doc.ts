import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Transfer Credit Articulation',
  description:
    'One transfer student’s courses joined by lines to what the degree needs, under a credit ring that shows credits counted and waiting. A comparison panel sets the two courses side by side by credits, hours, grade and topics taught, with past decisions. Choosing another open requirement redraws the line; counting a course fills the requirement, its group and the ring; posting needs a decision on every course.',
  category: 'Education - Transfer Credit Articulation',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'Selector', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
