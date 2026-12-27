import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Invite Teammates Modal',
  description:
    'Invite dialog open over the members page it belongs to. Addresses become chips by typing or pasting a list; a likely typo offers its fix, existing members are skipped, and people outside the company join as guests. The role table is the role picker: its column headers are the radio buttons, so permissions are read while choosing. The side column has a seat map that fills as addresses are added, an invite link to copy, reset or turn off, and people who have not joined yet. Sending updates all three and the page behind. Choose over doc-share-publish when people join a workspace rather than one document; choose over mail-compose when addresses carry roles and seats rather than an email.',
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Switch',
    'TextArea',
    'ToastViewport',
  ],
} satisfies AstryxBlockTemplate;

export default template;
