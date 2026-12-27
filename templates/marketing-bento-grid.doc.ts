import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Bento Grid Showcase',
  description:
    'Bento feature mosaic for a browser music studio ("Loopyard") where every tile is a working part of the product and all of them share one loop. Eight tiles on a 12-column grid: a 16-step beat grid, a tempo dial you drag, four chords drawn as the figures their notes make, a pad that bends the sound, four drum kits, a collaborator who adds beats to your grid once you let him in, a length and waveform tile, and a record with your beat pressed onto it. Sound is made in the browser and starts on Play only. Drops to six columns below 1000px and one column below 640px, where each row of the beat splits in two so pads stay big enough to tap. Choose it over marketing-hero-showcase when the section sells with a mosaic of features rather than one message; choose it over dashboard-widget-grid when tiles demonstrate a product rather than report data.',
  category: 'Marketing - Bento Grid Showcase',
  componentsUsed: [
    'Button',
    'Icon',
    'Layout',
    'SegmentedControl',
  ],
} satisfies AstryxPageTemplate;

export default template;
