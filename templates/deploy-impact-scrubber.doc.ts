import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Deploy Impact Timeline Scrubber',
  description:
    'Deploy forensics on one shared time axis: drag a line across six hours of latency, failed requests, CPU, and traffic, and every lane compares the mean before it with the mean after it. The line snaps to deploy flags but works at any minute, the comparison window resizes from either end of its track, and a bottom curve runs the same comparison at every minute so its peaks show where the service really changed. The docked panel holds the deploy under the line (author, summary, files, before and after table, mark as the cause) and every deploy of the day with its largest effect. The line and both window ends are keyboard sliders; on phones the flags become dots and the panel stacks below. Choose over browser-session-replay when the scrubber drives shared-axis charts, not screenshot frames, and over incident-console when the story is what a deploy changed, not a triage queue.',
  category: 'Explorables - Deploy Impact Timeline Scrubber',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
