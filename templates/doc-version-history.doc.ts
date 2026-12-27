import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Doc Version History',
  description:
    'Version history for one document with a diff that is computed, not hand-marked. The selected version fills the page as a word-level redline under a toolbar with its authors, an inline rename, what it is compared with (the version before it, or today) and the view (inline, side by side, clean). Up and down step through the changes and ticks on the right edge show where they are. A 344px timeline groups versions by day on a rail: named versions stand out, autosaves are labelled with the sections they touched, and each row carries words added and removed with a small meter; above it a length chart of the document also picks versions. Restore adds a version on top and can be undone, and when compared with today a single paragraph can be brought back alone. Below 1080px the timeline opens in a BottomSheet and Restore docks to the bottom. Choose over doc-suggestion-review when the job is browsing and restoring saved snapshots of a document, not accepting or rejecting live suggestions one at a time.',
  category: 'Office - Doc Version History',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
