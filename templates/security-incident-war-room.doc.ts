import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Security Incident War Room',
  description:
    'War room for one break-in. The page opens with how many systems the attacker can still reach, above an SVG attack graph from the attacker through a VPN and a backup account to customer data; paths still open run red and paths that are cut are crossed out. Six Switch rows name what each block does to everyone else, and turning one on cuts its paths, recalculates reach, rewrites the headline and logs the action. The 400px end panel assigns the lead, network, evidence and updates roles, and sends updates to the team, leadership or customers, with a draft written from the current state. Closing while something is in reach asks first. Below 1100px everything shares one column and on phones the graph is redrawn upright. Choose over incident-console when containment of an attacker is the job, not service recovery.',
  category: 'Security - Security Incident War Room',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Switch',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
