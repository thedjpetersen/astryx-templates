// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sayso — Speaking Drill Coach',
  description:
    'Pronunciation practice where a phrase is a road. The road rises and falls the way a native speaker’s voice does, and each syllable of the phrase stands at the height your own voice reached: on the road when you had it, off it and red when you missed. Tap the microphone and a marker travels the road while the syllables move to where the new try put them; tap Listen and they all ride the road. Tapping any syllable explains what went wrong and how to fix it, with its score. Earlier tries stay in a list, each drawn as eight small bars, and picking one puts the phrase back the way it sounded then. The better the score, the closer the word sits to the line, and a phrase over 85 unlocks the next one. Choose it for comparing a performance to a reference; for guided breathing use mobile-meditation-breath-player.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
