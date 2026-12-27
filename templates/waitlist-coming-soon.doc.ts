import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Waitlist Coming Soon',
  description:
    'Pre-launch page for a neighborhood lending app ("Stoop") where the waitlist is the picture: 47 illustrated neighbors stand in a line that winds up to a blue front door with the days left on it. Joining with a valid email puts you at the end with a "You" flag; each neighbor you invite moves you up five places and you see yourself pass people. Hovering anyone says what they have to lend. Below it: a shelf of things to borrow that adds up what you would save, a count of how many more people each street needs before it opens, questions, and a live countdown in the header. Choose it over saas-landing-page when the product has not opened yet and the page exists to collect one email.',
  category: 'Marketing - Waitlist Coming Soon',
  componentsUsed: [
    'Button',
    'Collapsible',
    'Icon',
    'Layout',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
