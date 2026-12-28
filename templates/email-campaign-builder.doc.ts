import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Email Campaign Builder',
  description:
    'Who gets a campaign, what it says, and when it goes, with the real email in the middle the whole time. The start panel has tabs for audience, message, and timing: rules that filter 12,400 generated contacts with a dot chart of the share reached, subject and body fields with a subject test, and a day and hour picker over an open-rate chart. The middle shows the email in its inbox at desktop or phone width, in light or dark, with pictures on or off, and as different readers see it; clicking any part of it edits that part. The end panel scores delivery from the words in the message, gives each problem a button that fixes it, and forecasts how many people it reaches. Below 1200px the panes switch with a SegmentedControl. Choose over newsletter-composer when the job is running a whole send (audience, subject test, timing, delivery), not building the email body from blocks.',
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'Switch',
    'Tab',
    'TabList',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
