import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Day Spa & Massage Studio',
  description:
    'Website for a small bathhouse and massage studio ("Slow Water") in misty woodland greens, with hand-drawn ferns and a steaming pool. Customers build a treatment by setting a tray: length, pressure, a scent, hot stones and a foot soak each put a real object on the wood and update the price. Also includes a week-at-a-glance appointment picker with confirmation and a gift card maker with four botanical designs and a live preview. Choose it for spas, massage therapists, facial studios, float rooms and retreat houses.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'Selector', 'Slider', 'Switch', 'TextArea', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
