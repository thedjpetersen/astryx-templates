import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'SaaS App Catalog & Provisioning',
  description:
    'SaaS seat console led by one number, what the company pays each month for seats no one uses. A 30, 60, or 90 day control decides when a seat counts as unused and re-counts every app, the spend bar, and the savings. App rows compare used, unused, and empty seats on one scale; the 400px app panel draws every seat as a small chair, lists the people who stopped using it, takes their seats back with undo, and sets which teams get a seat on day one, including how many must be bought for this month’s new hires. Choose over settings-extension-catalog when the job is administering paid seats and license spend rather than installing extensions; choose over it-onboarding-provisioning when the surface is per-app seats, not one hire’s setup.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
