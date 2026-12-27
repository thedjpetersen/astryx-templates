import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Titles Designer',
  description:
    'Motion titles and lower thirds designer over an illustrated interview frame. Layers drag on a dark 16:9 stage, catch on the safe areas and center lines, and are called out when text leaves the title safe area. A style shelf redraws seven lower-third styles with the current words over the current shot, and custom styles can be saved to it. The inspector sets words, font, weight, alignment, size, tracking, color, plate, outline and shadow, and a placement grid moves the whole title inside the safe area. A timing strip draws how the title arrives, holds and leaves, with draggable ends, a playhead and six motions that play on the stage. Four test shots show how it reads over dark and bright footage. On phones the tools become Styles, Edit and Layers tabs. Choose over video-clip-timeline when the user designs on-screen text, and over subtitle-cue-editor when styling display titles rather than timed dialogue.',
  category: 'Media - Titles & Graphics Designer',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
    'Toast',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
