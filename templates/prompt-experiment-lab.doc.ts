import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Prompt Experiment Lab',
  description:
    'Change one line of a prompt, run it again, and see what it does to every answer. Three prompts sit side by side as lists of lines that switch on and off, with lines added or missing marked against the one that is live. Their scores stay pinned under them with the change in score, tokens, and wait, while five test cases scroll below: the source report on the left and each prompt\'s answer beside it, scored on true, useful, short, and easy, with made-up sentences underlined where they happen. Opening an answer shows the judge\'s reasons and lets a person overrule a score, which moves the totals. Order the cases by biggest gap, and make another prompt live to redraw every comparison. On phones it shows one prompt at a time. Choose over model-evaluation-scoreboard when the prompt changes and the model does not.',
  category: 'AI - Prompt Experiment Lab',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Drawer',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
