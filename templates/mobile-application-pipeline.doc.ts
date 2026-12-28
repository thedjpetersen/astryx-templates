// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Trellin: Application Pipeline',
  description:
    'MOBILE job search tracker from the candidate’s side, fixed on Friday, July 10. Every application is a lane on one shared time axis: colored by stage, a dot at the last contact, then a dashed tail that grows while nobody answers, so quiet ones stand out without reading. Five stage counts across the top filter the list, two offers sit side by side with their reply dates, and the headline says what needs doing. A tap opens a BottomSheet to move the application on, note that you heard back, or close it, each with undo; adding one takes a company and a role. One 430px column at every width. Choose over desktop kanban templates when the owner is a person with a phone, and over mobile-apartment-tour-scorecard when progress over time matters more than a score.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
