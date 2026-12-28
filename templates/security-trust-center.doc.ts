import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Trust Center',
  description:
    'Trust center for a data platform ("Vantage"). The hero is a wall of safe deposit boxes with yours open: write a note in it, then look at it as an employee, a thief with the disk (the note really is encrypted in the browser), or the customer next door. Then ninety days of uptime where any day opens its log; four audits with engraved seals, some to download and some behind a validating request Dialog; the other companies involved, with what each one sees, where, and a Switch to turn off the optional ones; twelve questionnaire answers with search and copy; and a bug bounty with prices. Choose it over saas-landing-page when the readers are security reviewers rather than buyers.',
  category: 'Marketing - Trust Center',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Collapsible',
    'Dialog',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
