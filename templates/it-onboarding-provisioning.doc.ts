import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Day-1 Provisioning Status',
  description:
    'Zero-touch setup for new hires. People are listed by start date with a progress ring and a one-line verdict; the open person gets a day-by-day timeline that lines up laptop, accounts, and apps against today and the first day. Bars show done, running, planned, late, and stuck steps. The page opens on the step that needs someone, a laptop arriving a day late, an app with no free seat, a laptop still to pick, with the action that fixes it, and the timeline and verdict move once it goes through. On phones the timeline becomes a dated step list. Choose over hr-onboarding-flow when the audience is IT watching automatic steps, not a cross-team checklist; choose over workflow-studio-canvas when the job is live runs per person rather than designing a workflow; choose over it-app-provisioning when work is organized by hire, not by app.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Icon',
    'Layout',
  ],
} satisfies AstryxPageTemplate;

export default template;
