import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'FAQ & Contact Sections',
  description:
    'Help and contact page for a home internet company ("Copperline") built around a telephone switchboard. Words in your message pick one of six desks, and that desk’s cord lifts off the shelf and plugs in; pressing a socket chooses a desk by hand. The connected desk decides who the message goes to, how long the reply takes, and which questions are listed. Below it: searchable questions in a Collapsible group with "That fixed it" and "Still need help" (which carries the question back into the form), and three shops kept in step with a drawn street map. The form checks its fields and swaps to a sent state. Choose it when support should route people to a person rather than only list answers.',
  category: 'Marketing - FAQ & Contact Sections',
  componentsUsed: [
    'Button',
    'Collapsible',
    'Icon',
    'Layout',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
