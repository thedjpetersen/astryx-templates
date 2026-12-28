import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Open Source Project Page',
  description:
    'Project page for an open-source React state library ("tessera"). The hero is a mosaic fish of 1,566 tiles: press one and count what had to redraw, with the library or with plain context. Then an install strip that switches between npm, pnpm, yarn, and bun; the same component in three libraries beside measured timings for three tests; a release strip that opens each version\'s notes; a wall with one tile per contributor, filtered by kind of work, with one left empty for you; and a tiled footer. Choose it over saas-landing-page when the product is a library sold to developers.',
  category: 'Marketing - Open Source Project Page',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'TabList',
  ],
} satisfies AstryxPageTemplate;

export default template;
