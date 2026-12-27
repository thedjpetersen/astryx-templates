// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Matter Workspace',
  description:
    'Home page of one legal matter: a calendar of five workstreams running to closing with progress, goals, and days left, documents grouped by whose move it is, and a 368px panel with fees against the estimate, a forecast line, July hours by person, and time logged today. Moving a document forward changes its group and fills its workstream; choosing a workstream narrows the documents; logging time reprices the fees and forecast. Choose over legal-ai-assistant-workspace when the hub is deadlines, documents, and billing, not questions; choose over team-hub-home when the work belongs to a client and is billed; choose over timeline when dates, documents, and cost need to be read together.',
  category: 'Legal AI',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
