import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wedding & Portrait Photographer Portfolio',
  description:
    'Portfolio and booking site for a wedding and portrait photographer ("Ines Calloway"). One photograph fills the first screen, then twelve drawn photographs hang in uneven columns with Weddings, Portraits, and Editorial filters and a full-screen viewer. The year is a film contact sheet: 52 Saturdays, dark frames are taken, pale ones are open, and choosing one circles it in red pencil or offers the nearest open dates. The chosen session, date, and favorite photograph write themselves into an inquiry letter. Choose it for photographers, filmmakers, florists, or anyone who sells dates and shows pictures.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'Dialog', 'Icon', 'IconButton', 'SegmentedControl', 'TextArea', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
