import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'AI Assistant Landing',
  description:
    'Landing page for a work assistant ("Murmur") whose hero is a flock of starlings in front of a low sun. Choose one of four requests and thousands of birds gather into the thing asked for (a letter, a page, a week, a chart), then the finished work appears as a card you can send. The flock parts around the pointer, holds still under reduced motion, and spells the wordmark in the footer. Below it: source switches that remove lines from a sample briefing as you turn them off, one working day as large type, and a time-saved and price estimate with three sliders. Choose it when an AI product should show results from a request instead of a chat transcript.',
  category: 'Marketing - AI Assistant Landing',
  componentsUsed: [
    'Button',
    'Collapsible',
    'DropdownMenu',
    'Icon',
    'Layout',
    'Slider',
    'Spinner',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
