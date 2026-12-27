import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wheel Picker Scheduler',
  description:
    "Meeting scheduler with four 3D drum wheels for day, hour, minute and AM or PM. Each drum is a real cylinder with one spring that starts from the release speed, and takes drags, taps, the mouse wheel and arrow keys; rolling the hour past 11 flips AM and PM. Beside them every attendee's day is a band of working hours, early or evening, and night in their own time zone, with one marker crossing all of them. Turning a drum slides the marker, and dragging the marker turns the drums. A plain verdict names who is busy, asleep or on a weekend, best times for the day spin the wheels there, and sending shows each person's local time and blocks that slot. Choose over booking-availability-picker when the time is composed from wheels rather than picked from a slot grid.",
  category: 'Interaction - Wheel Picker Scheduler',
  componentsUsed: [
    'Button',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
