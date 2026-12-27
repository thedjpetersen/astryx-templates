// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Project Workspace Overview',
  description:
    "Single project home for the Kestrel Labs Launch readiness project. A hero shows the current health (shape-coded on track, at risk, or off track), the latest update, and a progress ring; a milestone chart draws five milestones on one day scale with week lines, a Today marker, a slipped milestone with its original date, and one segment per deliverable; a grouped deliverables list has check boxes, type glyphs, owners, and a detail drawer with a preview; a health history lists past updates. A 336px side panel holds the owner roster (one square per deliverable), risks with plans and owners, and recent decisions. Milestones and people both filter the deliverables, every count is derived from them, and Post update opens a dialog that sets the project's health. Below 1120px the side panel moves under the deliverables. Choose over team-hub-home when the subject is one project's execution rather than a team's daily front door; over workstream-status-rollup when a single project is on the page, not a weekly report across all workstreams; over decision-log-rfc when decisions are a short summary, not the register with options and sign-off; over okr-tree when progress is milestones and deliverables, not key results; over sprint-board-backlog when the altitude is milestones, not story cards and capacity.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextArea',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
