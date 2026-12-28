import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'System Status Page',
  description:
    'The public answer to “is it you or is it me?” The answer comes first in a sentence, then the open incident with its updates, then ninety days of bars for each service where any day opens to say what happened, then response time and past incidents. A dialog signs people up for email by service. Choose over error-events-monitor when the story is the public rollup, not per-issue triage.',
  category: 'AI Chat - Observability',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'Icon',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
