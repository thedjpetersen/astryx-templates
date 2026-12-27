// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Legal Request Intake & Triage',
  description:
    'Front door for an in-house legal team: colleagues ask in plain words, and a triage lead routes each request before its deadline. A deadline line across the top places every open request by due time with a separate late zone, a 376px queue lists them in deadline order, and the request itself shows the original message, three possible routes (send a template, give it to a lawyer, send to outside counsel), each lawyer’s free hours, what stands out in the attached document, and the type, priority, and matter it was filed under. Changing priority recalculates the deadline; assigning work fills that lawyer’s week; the new request form files the text as it is typed. Choose over expense-approval-queue when the decision is who should do legal work, not whether money is within policy; choose over shared-team-inbox when requests have promised response times and routes instead of threads; choose over matter-workspace for the intake before a matter exists.',
  category: 'Legal AI',
  componentsUsed: [
    'Avatar',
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
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
