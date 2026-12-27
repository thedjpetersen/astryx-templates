import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Memory Relation Explorer',
  description:
    'Knowledge-memory explorer for an AI assistant: 248px filter rail (memory kinds, relation kinds, subjects, and a minimum-strength Slider under a histogram), an SVG node graph whose shapes and line styles encode kind, a sortable relations table with strength bars, and a 360px detail panel with connections, strongest-route tracing between two memories, and forget with undo. Choose over table-index-detail when the relationships matter as much as the records.',
  category: 'Tools - Memory Explorer',
  componentsUsed: [
    'Banner',
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'Selector',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
