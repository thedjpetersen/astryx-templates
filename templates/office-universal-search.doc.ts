import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Suite Universal Search',
  description:
    'Search across every app in a work suite: a working query with quoted phrases and from: and newer: operators, tabs with counts for docs, sheets, slides, meetings, mail and people, ranked results with highlighted snippets, and a live preview that renders each kind of file with match-by-match navigation and a full-width reading view. Suggests a fix for a misspelled word and says which filter to loosen when nothing matches. Choose over office-home-launcher when the surface is the results of a search, over mail-search-builder when search covers every app, and over command-palette-launcher when results need a page and a preview rather than an overlay.',
  category: 'Office - Universal Search',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'IconButton',
    'Kbd',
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
