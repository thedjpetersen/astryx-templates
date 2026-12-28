import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Privacy DSAR Intake',
  description:
    'Desk for GDPR and CCPA data requests. The 344px start panel orders open requests by days left, each with an SVG ring that empties toward its legal deadline and fills red when late; the page states what the person wants, checks who they are, and lists eight systems to search or ask an owner about. Every system answered adds a file to what the person will get, or a row to what will be deleted with tax records locked, and pages that mention somebody else are quoted so a name can be blacked out by pressing it. The send button stays off and names what is missing until nothing is; sent requests move to Answered and can be reopened, a deadline can be extended once, and New request validates in a Dialog. Below 1000px a request opens in a Drawer. Choose over support-inbox templates when a legal clock and an export are the job.',
  category: 'Security - Privacy DSAR Intake',
  componentsUsed: [
    'Button',
    'Dialog',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
