import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Press & Media Kit',
  description:
    'Press page for a warehouse-robot company ("Relay"). The hero is a proofing table: pick what you are printing on, the ink, the shape, and the size, and the logo appears that way across the top of the page. A pairing that would not hold up says so and offers one that would, clear space can be shown, and SVG and PNG download as real files. Below are illustrated pictures of the robot from four sides, copyable boilerplate in 25, 50, and 100 words, facts that copy as sentences, brand colors in hex, RGB, and CMYK, four people with bios and portraits, and one press contact. Choose it over saas-landing-page when the readers are journalists and partners who need files.',
  category: 'Marketing - Press & Media Kit',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
