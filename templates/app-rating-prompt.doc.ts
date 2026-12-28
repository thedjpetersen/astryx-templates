import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'In-App Rating Flow',
  description:
    "The moment a journaling app, Fable Ink, asks how it is doing, right after someone finishes an entry. The finished journal page fills the screen and the prompt sits over it as a Dialog, centered on desktop and docked to the bottom edge on a phone. Five stars answer to a tap, a slide, or the arrow keys, and an ink bottle character reacts to each one. The rating picks the next question in place: one or two stars asks what went wrong and offers help right away, three or four asks what is missing, five drafts a store review from the things you tap. Choose over product-features-reviews when the surface is the app asking for a rating, not a product page's review section; over status-feedback-gallery when you want one branded rating flow, not a catalog of alerts and empty states; over hr-engagement-survey when a customer is rating an app in the moment, not an employee filling in a survey.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'Icon',
    'IconButton',
    'TextArea',
  ],
} satisfies AstryxBlockTemplate;

export default template;
