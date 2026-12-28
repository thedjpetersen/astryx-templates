import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Notification Permission Primer',
  description:
    'The screen an app shows before the phone asks for access, for a social app called Chirp in sunny yellow. Three permissions (notifications, contacts, photos) sit in a list beside a drawn phone that shows what each one changes: replies on the lock screen, friends instead of popular accounts, your pictures in a new post. A SegmentedControl under the phone compares with and without. The one yellow button opens the system prompt on the phone, and the answer given there (allow, don’t allow, or a few chosen photos) updates both the list and the phone, then the button moves to the next one. On a phone the top of the preview sits above the list so the prompt stays in view. Choose over notification-center when the deliverable is the ask itself, not a feed of notifications already received; choose over onboarding-guided-install when you need one focused permission moment, not a setup wizard.',
  category: 'Startup Showcase',
  componentsUsed: ['Button', 'Icon', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxBlockTemplate;

export default template;
