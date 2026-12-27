import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Focus & Status Sheet',
  description:
    "Status and focus sheet for a team chat app, beside a live preview of what teammates see. The length of a focus block is set on a clock face: drag the end handle and the sector runs from now, with today's meetings on the same dial so overlaps show. Presets can be saved and removed, notifications can be paused with people let through, and starting a block swaps the sheet for a running view that holds messages as they arrive. A second tab sets weekly notification hours by day. Choose over notification-center when the job is setting your own availability, not reading notifications; choose over bottom-sheet-snap-explorer when the content of the sheet matters more than its drag mechanics.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
    'ToastViewport',
  ],
} satisfies AstryxBlockTemplate;

export default template;
