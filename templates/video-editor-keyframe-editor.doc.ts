import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Keyframe Curve Editor',
  description:
    'Property animation editor for one layer, a boat crossing an illustrated sea chart. The dark SVG stage shows the layer, its dotted motion path (tight dots are slow) and key markers, and dragging the boat writes position keys. Five lanes (Position X and Y, Scale, Rotation, Opacity) share one time scale with a value or speed curve below, where keys and Bezier handles drag directly, snap to seconds, the playhead and other keys, and stay in line on smooth keys. Adding a key splits the curve without changing its shape. A key panel carries frame and value fields, nine ease presets drawn as small curves including overshoot and hold, and a draggable ease box with its four numbers. Playback, undo, redo and full keyboard control are live. On phones one property is edited at a time with a tall curve. Choose over video-clip-timeline when the user animates properties of a single layer, and over bezier-easing-studio when curves map real property values over time.',
  category: 'Media - Keyframe Curve Editor',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'NumberInput',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
