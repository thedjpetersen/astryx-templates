export type DocSectionId =
  | 'getting-started'
  | 'components'
  | 'tokens'
  | 'responsive'
  | 'authoring';

export interface DocSection {
  id: DocSectionId;
  title: string;
  summary: string;
  /** Headings inside the section, in order. Each one is a deep link. */
  headings: ReadonlyArray<{id: string; title: string}>;
}

export const DOC_SECTIONS: readonly DocSection[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    summary: 'Install the package, copy a template with the CLI, or copy one file by hand.',
    headings: [
      {id: 'whats-inside', title: 'What’s inside'},
      {id: 'cli', title: 'Copy with the CLI'},
      {id: 'by-hand', title: 'Copy one file'},
      {id: 'local-gallery', title: 'Run the gallery'},
    ],
  },
  {
    id: 'components',
    title: 'Component index',
    summary: 'Every Astryx component the templates use, with counts and examples.',
    headings: [],
  },
  {
    id: 'tokens',
    title: 'Tokens & dark mode',
    summary: 'The CSS variables every template is painted with, resolved live in both schemes.',
    headings: [
      {id: 'color', title: 'Color'},
      {id: 'status', title: 'Status'},
      {id: 'data', title: 'Charts'},
      {id: 'spacing', title: 'Spacing'},
      {id: 'radius', title: 'Radius'},
      {id: 'elevation', title: 'Elevation'},
      {id: 'rules', title: 'Authoring rules'},
    ],
  },
  {
    id: 'responsive',
    title: 'Responsive & mobile',
    summary: 'What desktop and phone templates promise at each width, and how to test it.',
    headings: [
      {id: 'try', title: 'Try every width'},
      {id: 'two-kinds', title: 'Two kinds of template'},
      {id: 'phone-stage', title: 'The phone stage'},
      {id: 'touch', title: 'Touch and sheets'},
      {id: 'embed', title: 'Testing with ?embed=1'},
    ],
  },
  {
    id: 'authoring',
    title: 'Writing a template',
    summary: 'The two-file contract, what a template may import, and the checks it must pass.',
    headings: [
      {id: 'pair', title: 'The pair'},
      {id: 'rules', title: 'House rules'},
      {id: 'skeleton', title: 'A starting point'},
      {id: 'checks', title: 'Checks'},
    ],
  },
];
