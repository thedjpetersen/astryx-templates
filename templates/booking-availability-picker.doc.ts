import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Booking Picker',
  description:
    "Cal.com-style public booking page: one centered sheet with a host rail (who, what, length pills, video or phone, searchable timezone), a month calendar whose open days carry a three-step openness meter, and a scrolling column of times grouped by part of day. Picking a time splits it into the time and Next, which leads to a short validated form and a confirmation with a calendar leaf, add-to-calendar menu, reschedule and cancel. Slots are absolute moments computed from the host calendar, so changing timezone relabels them and moves them across days; a Compare switch flags times that clash with the visitor's own events. Collapses to one column with two-up times on phones. Choose over form-wizard when the surface is picking a time from availability rather than a multi-step data-entry form; choose over scheduled-send-outbox when the axis is booking a future meeting with a host; choose over team-scheduler when one visitor books one host instead of balancing several calendars.",
  category: 'Calendar - Booking Picker',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'TextArea',
    'TextInput',
    'ToastViewport',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
