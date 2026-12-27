import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Executive Summary Dashboard',
  description:
    'Quarterly executive brief that opens with the result as a sentence, then backs it up: an eight-quarter revenue-against-plan bar chart, a rail of four company metrics with trend lines, and a regional table with plan-attainment bullets that opens the story behind each region. The quarter picker or the chart bars swap the whole brief.',
  category: 'Dashboard - Executive Summary',
  componentsUsed: [
    'Avatar',
    'Button',
    'Card',
    'Heading',
    'HStack',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Table',
    'Text',
    'VStack',
  ],
} satisfies AstryxPageTemplate;

export default template;
