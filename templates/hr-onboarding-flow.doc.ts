import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'New-Hire Onboarding Flow',
  description:
    'New-hire onboarding hub for a People team and manager (Kestrel Labs, fixed Jul 29 2026): tabs for three new hires; a thirty-day trail drawn as a ridge with five stops (day 1, 5, 10, 20, 30), flags that fill as work finishes, and the hire’s avatar at today; a checklist for the selected stop with owners, late items that can be nudged, and an add-a-task field; a drawn desk where arrived equipment is solid and missing equipment is dashed; and a buddy introduction with bookable first-coffee times. Choose over hr-i9-compliance when the job is a good first month rather than work-authorization paperwork, and over esignature-envelope-flow when signing is only one step among many.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
