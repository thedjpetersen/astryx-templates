// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Kestrel — Mobile Chrome Gallery',
  description:
    "Phone-first reference page for a mobile app's fixed parts, with nine live specimens: collapsing title bar, search, selecting, tab bar with badges, segments, floating button, footer button, draggable sheet and an exploded view of six layers. Magenta spec lines are measured from the rendered page rather than typed in, and a switch hides them; another flips light and dark. Each specimen works and carries one plain rule for using it. Choose as a design-system or kit reference page for mobile navigation and overlays; not as a product screen.",
  category: 'Mobile',
  componentsUsed: ['Icon', 'Spinner', 'Switch'],
} satisfies AstryxPageTemplate;

export default template;
