import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Water Quality Sampling Map',
  description:
    'River sampling map with nine sites, colored from source to sea by E. coli, nitrate, oxygen, cloudiness or pH against the legal limit. Below it, the same measure is plotted by miles downstream, then a lab log. The site panel has a gauge for each measure, results since April and a warning sign to post. Entering the one result the lab still owes recolors the river, plot, gauges and log. Eight sampling days can be stepped through, and on a phone the river runs down the screen.',
  category: 'Sustainability - Water Quality Sampling Map',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
