import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Device Detail & Remote Actions',
  description:
    'One employee’s laptop with remote actions. A large drawn MacBook or ThinkPad is the status display: locking it puts your message on its screen, restarting it goes dark with a progress bar, erasing it ends at the setup screen, and a sleeping laptop queues the order instead. The 460px details column lists six health checks (disk encryption, system version, security agent, management check-in, screen lock, firewall) with an Update button on the failing one, then storage, warranty left, hardware facts, and a history that grows as you act. Erase asks for the asset tag. Choose over fleet-node-status when the unit is a single managed laptop, not a server fleet; choose over it-device-inventory when the job is working on one device rather than finding it.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
