// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Ebbline — Tide Window',
  description:
    'MOBILE surf planner in one seascape. The surface of the water is the tide from dawn to dark, and two buoys on it set when you paddle out and come in. The score in the sky, the sun, the tide, swell and wind, and a ranked list of five breaks all follow the buoys, so the list reorders as you drag. Best time finds the top three hours for the chosen break, and a sheet asks friends along. One 430px column at every width. Choose it for picking a window of time against changing conditions, not for a plain forecast.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
