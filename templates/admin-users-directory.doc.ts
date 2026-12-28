import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'User Admin Directory',
  description:
    'Who holds a seat on an agent platform called Keel, how each person signs in, and who will run out of tokens before the month resets. The heading says it in words ("3 people will run out of tokens before August 1") beside a map of all 20 seats. Saved views with live counts, search, and a role filter sit over 56px rows: person, role, sign-in strength as a key, phone, or open padlock, a token bar with a tick for today, a 14-day chart, and last seen. Selecting rows brings up bulk role changes and suspend. A 368px end panel (a Drawer below 1360px) holds the monthly limit Slider, access, removable groups, and an activity log that every change writes to. Suspend asks first; acting as someone needs a reason and leaves a banner up until you stop. On phones each row is a person over their token bar. Choose over agent-device-registry when you manage people and their limits, not machines.',
  category: 'AI Chat - Admin',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Selector',
    'Slider',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
