import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Media Asset Pipeline',
  description:
    'Media library and encoding console for a film crew. A folder rail with storage use sits beside an asset list whose rows show live upload, encoding, failed and ready states, under a strip of six encoders working through a shared queue. The details panel has a skimmable preview, a grid of versions (size by codec, shaded by bitrate) where you add, retry or remove a version, and a branching pipeline. Bulk retry, archive and delete have undo. Choose it over table-bulk-actions when rows carry live pipeline states, and over file-browser-preview when the story is encoding rather than browsing.',
  category: 'Media - Asset & Transcode Manager',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'IconButton',
    'MetadataList',
    'MetadataListItem',
    'MoreMenu',
    'Tab',
    'TabList',
    'TextInput',
    'ToastViewport',
    'TreeList',
  ],
} satisfies AstryxPageTemplate;

export default template;
