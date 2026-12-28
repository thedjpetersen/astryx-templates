import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Interior Design & Architecture Studio Website',
  description:
    'Website for a two-person interior design and architecture studio ("Halden Rowe"). The lookbook is one finished house: a floor plan is the navigation, four large drawn rooms are the pages, and a tray of paint, cloth, timber, and stone samples repaints whichever room is open. Below it are three measured details, a job-size switch that redraws the four phases with weeks and fee, and a month calendar for a first call that carries the chosen samples along. In dark mode the lamps come on. Choose it for interior designers, architects, builders, or makers whose work is shown room by room.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
