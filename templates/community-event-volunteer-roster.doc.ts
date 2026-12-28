import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Volunteer Roster',
  description:
    'Festival-day roster as stations down and hours across, with every seat drawn as a face: here, on the way, late or open. A half-hour chart shows seats filled against seats needed. A shift panel checks people in, texts whoever is late, marks no-shows and lists trained people who are free to fill in; a yes takes the open seat and updates the station, the chart and the header.',
  category: 'Civic - Volunteer Roster',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
