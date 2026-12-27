import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Feature Section Showcase',
  description:
    'Feature sections for stage lighting software ("Limelight") where every preview is one lit theater stage: six lamps, each with a gel, a level, and an aim. A cue list in the hero fades the stage to the next look over the cue’s own time. Below it: four features beside one shared preview, each with a control that changes the light (gel swatches for each lamp, a fade time Slider, an actor you drag while two lamps follow, and a phone remote with a Go button); a lighting plan whose lamps switch the stage on beside it; three plain price rows; and a closing line that a spotlight follows. Stages stay dark in both color schemes and everything around them follows the theme. Choose it over marketing-hero-showcase when the page explains several features by letting people try them; choose it over marketing-cta-banners when sections explain rather than ask for one action.',
  category: 'Marketing - Feature Section Showcase',
  componentsUsed: [
    'Button',
    'Icon',
    'Layout',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
