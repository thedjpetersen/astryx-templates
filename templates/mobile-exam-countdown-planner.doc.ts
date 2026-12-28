// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Zerohour — Exam Countdown Planner',
  description:
    "MOBILE exam planner for Zerohour, fixed at Monday, May 11, 2026. Three exams count down side by side (3, 7 and 11 days) over a runway chart with one column per day up to the last exam: study blocks stacked by subject, a dotted line for the daily limit, and a flag on each exam day. Drag across the runway to pick a day and see its sessions, which can be checked off, edited, added or deleted. Skipping a session deals its minutes out, 15 at a time, to the emptiest days left before that exam; the chart shows the hatched result and a dock names any day that goes over before you agree to move it or drop it. Daily limits are sliders that redraw the plan. Every change can be undone. One 430px column at every width. Choose over mobile-first-90-days-plan when missed work must be fitted into limited days rather than carried forward, and over mobile-family-day-lanes when one person's workload is the subject.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
