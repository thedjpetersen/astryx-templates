import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Subscription Paywall Sheet',
  description:
    "The upgrade sheet a sleep app raises when someone taps a locked story, for an app called Lumo in lavender. A drawn night harbor fills the screen, and a real BottomSheet rises over it with a free week laid out day by day (today, the reminder on July 8, the first charge on July 10) beside two plans: yearly at $89.99, which is $7.50 a month and saves 40%, or monthly at $12.49. The charge date, price, and fine print follow the chosen plan, and a Switch turns the reminder off. Closing the sheet returns to the locked story, starting the week unlocks that same story and plays it, restoring looks for an older purchase, and the trial can be canceled. On a phone it is one column with the button pinned to the bottom. Choose over pricing-plans when the deliverable is an in-app upgrade sheet, not a marketing page; over subscription-billing-portal when the person has not subscribed yet; over bottom-sheet-snap-explorer when the point is the offer, not sheet drag physics.",
  category: 'Startup Showcase',
  componentsUsed: ['BottomSheet', 'Button', 'Icon', 'IconButton', 'Switch'],
} satisfies AstryxBlockTemplate;

export default template;
