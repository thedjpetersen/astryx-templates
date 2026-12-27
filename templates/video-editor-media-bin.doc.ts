import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Media Bin',
  description:
    'Source media browser for an NLE documentary project: a bin rail with live counts and smart bins (Not in the edit, Needs a proxy), a drive meter, and a grid of illustrated clips, waveforms and graphics that scrub as the pointer crosses them, frame, timecode and playhead together. Color label filters, search, sort, thumbnail size and a dense list view all act on the same set. The preview panel plays the selected clip from its own filmstrip, sets its label, adds it to the reel with undo, lists where it is used and its camera details, and renders a proxy with progress. An Import dialog picks clips off a camera card into a new bin. On phones clips sit two across and the preview opens as a bottom sheet. Choose over video-clip-timeline when the user organizes and inspects source media rather than arranging clips, and over media-asset-pipeline when assets are browsed rather than tracked through encode jobs.',
  category: 'Media - Asset Browser',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
