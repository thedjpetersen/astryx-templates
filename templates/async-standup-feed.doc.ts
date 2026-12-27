// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Async Standup Feed',
  description:
    "Written daily standup for a team across five cities. A dawn-to-noon sky header plots each check-in on a sun arc at the hour it was posted, with dashed outlines for people still to post and the sun at the current time; a composer pre-fills yesterday's plan as check boxes, moves unfinished items to today, and takes a weather mood and an optional blocker; check-in rows set Yesterday and Today side by side with done, moved, and planned glyphs, a blocker card with helpers and Mark unblocked, and a reply thread. A 316px side panel shows the week as a weather grid by person and day, plus who is still to come with reminders. Posting updates the arc, the count, and the week. Below 1080px the side panel moves under the feed. Choose over shared-team-inbox when teammates report to each other on a daily rhythm, with no customers or assignment; over messaging-shell when posts are structured check-ins, not live chat; over sprint-board-backlog when the content is prose status and blockers, not story cards on columns; over timeline when entries are authored posts with a composer, not system events.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
