// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Vouchly — Reference Request Manager',
  description:
    "Phone-first tracker for job references. Speech bubbles stand for the places a job asks for, by managers, peers and reports, and fill with a face as people answer. Below are what people said, who hasn't replied with nudges that rest a few days between, and who could be asked next. A sheet writes the request, with a memory to mention and a warm or short tone, and another sends the finished references on. Choose when progress depends on other people replying; not for a contacts list or applicant tracking.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
