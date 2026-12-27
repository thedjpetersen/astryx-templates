import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Newsletter Block Composer',
  description:
    "Block-based newsletter builder: a 236px panel of drawn block tiles (Heading, Text, Image, Article, Quote, Button, Divider, Footer) and an outline of the issue, a 600px letter on a canvas under its inbox subject line, and a 304px settings panel for the selected block or the whole issue. Tiles click or drag in; blocks drag by a handle, move, duplicate and delete from a floating toolbar, or insert between any two with a + line. Text edits in place on the letter and in the settings at once, with undo and redo. Issue settings cover subject with a phone-length meter, preview text, audience, letter color and heading face. The header previews phone width and the opposite color scheme, lists problems (missing image descriptions, dead links) that jump to their block, sends a test, and schedules once nothing is left to fix. On phones the tiles and settings open as BottomSheets. Choose over form-page/form-wizard when the center pane is a WYSIWYG artifact assembled from blocks; choose over slide-deck-viewer because the canvas is editable, not presented; choose over inbox and messaging-shell when the user is authoring one outbound issue rather than reading inbound mail; choose over table-split-pane when the center pane is a composed artifact, not a record list.",
  category: 'Mail - Newsletter Composer',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Popover',
    'SegmentedControl',
    'Selector',
    'TextArea',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
