import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Suite Home & App Launcher',
  description:
    'Home page of a work suite: one search field for apps, files, people and new things (Cmd+K), app tiles that open their latest items, tiles to make a document, sheet, deck, meeting or upload, recent files with drawn first pages, stars and a preview dialog, and a day rail with an hour grid, a now line and a storage bar you can free up. Picking a meeting shows its files. Choose over command-palette-launcher when the launcher is a full page rather than an overlay, over file-browser-preview when files are one part of a cross-app home, and over calendar-week-agenda when the day is a side rail, not the scheduling grid.',
  category: 'Office - Suite Home',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
