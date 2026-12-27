import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Email Compose Window',
  description:
    "Email composer floating over a live mailbox. A 640px compose window sits bottom end above a working inbox (folder rail, day-grouped list, labels, search) and can minimize to a title bar, expand over a scrim, or take the whole screen on a phone. The window has custom recipient chips with a combobox (people, expandable groups, external senders, and invalid addresses with a one-click repair), Cc and Bcc rows, a subject line, a rich-text letter with a formatting bar (bold, italic, lists, quote, link), attachment tiles with a live upload bar, and a split Send button whose Send later picker offers presets or a Calendar and TimeInput. Send and schedule move the message between Drafts, Scheduled and Sent with Undo in a Toast, and discarding asks first in an AlertDialog. Choose over inbox or table-split-pane when the surface is the outgoing-message editor rather than a reading frame; choose over messaging-shell when the draft is a discrete email with recipients, subject and attachments; choose over form-modal when the form is a docked composer with rich text, not a centered dialog.",
  category: 'Mail - Compose',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'Calendar',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutPanel',
    'Popover',
    'TextInput',
    'TimeInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
