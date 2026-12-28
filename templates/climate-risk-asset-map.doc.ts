import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Climate Risk Asset Map',
  description:
    'Full-bleed coastal map of twelve buildings with flood, heat and wildfire extents that grow with a year slider from 2025 to 2060 and an emissions path. Each pin has a ring showing its loss by hazard. The side panel gives expected loss a year, its path to 2060 with and without fast emission cuts, and every building ranked by loss. Opening one shows feet of water, hot days and fire chance, with a protection to switch on, its cost and its payback.',
  category: 'Sustainability - Climate Risk Asset Map',
  componentsUsed: [
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
