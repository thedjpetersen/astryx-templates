import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'REPL Playground',
  description:
    'Playground that really runs JavaScript, TypeScript and SQL: snippets on the left, an editor in the middle, and a console with tables, expandable objects, warnings, errors that lead to their line, and a prompt that shares scope with the last run. Scripts run in a Web Worker with a three second limit; SQL runs on two small tables. Shows how long the last runs took. Below 760px code and console take turns. Choose over editor-file-tabs-shell when the output matters more than the files.',
  category: 'Coding - REPL Playground',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
