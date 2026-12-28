import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Partner Onboarding Portal',
  description:
    'Integration portal that takes a partner app from signed agreement to live: a six-step milestone rail where every step is a real screen, an eight-test sandbox console that draws each test as messages between the two companies and points at the arrow that failed (with the one-line fix and a rerun), sandbox credentials with reveal, copy and replace, a co-marketing kit with a live banner editor, logo lockups and SVG download, and a launch step that opens the live keys. A store listing beside the work fills in as milestones finish. Choose it for partner or developer onboarding gated on conformance tests; choose onboarding-guided-install for a single product setup wizard.',
  category: 'SaaS - Partner Onboarding Portal',
  componentsUsed: ['Button', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem', 'TextInput', 'Toast'],
} satisfies AstryxPageTemplate;

export default template;
