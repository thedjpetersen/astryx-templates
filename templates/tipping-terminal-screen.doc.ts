import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Tipping Terminal Screen',
  description:
    'The card reader a cafe turns around at the counter, from the tip to the receipt, for Marlow Bakery on cream hardware with ink type. The screen asks one thing at a time: three big tip tiles (18%, 20%, 25% with the dollar amounts), an amount typed on a keypad, or no tip; how many ways to split the bill; the card, which shows each person’s share in turn; and how to get the receipt (print, email, or none). A paper receipt beside the reader is written live from the same cents, so $23.40 with a 20% tip reads $28.08 in both places, and it prints out when asked. On a phone the hardware goes away and the screen fills the display. Choose over hosted-checkout-flow when the surface is an in-person card reader, not a web payment page; choose over cart-checkout-flow when there is no cart or shipping, just a tip and a card on an order that already has a total.',
  category: 'Startup Showcase',
  componentsUsed: ['Button', 'Icon', 'IconButton', 'Spinner', 'TextInput'],
} satisfies AstryxBlockTemplate;

export default template;
