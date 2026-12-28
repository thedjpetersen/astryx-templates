// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Snagline — Site Photo Checklist',
  description:
    'Photograph an apartment before handover without missing a corner. The floor plan is the checklist: numbered camera spots sit where each picture has to be taken, turn solid once it is in, and go red when it shows a problem, while finished rooms fill with color. Pick a room or a spot and its photos appear below; the main button always opens the camera on the next one missing, with a framing guide, a shutter and a choice to keep it or flag what is wrong. The report can only be sent once every spot is covered. Choose it for required photos tied to places, not for a photo library.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
