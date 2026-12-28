import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hosted Checkout & Payment Element',
  description:
    "The page a shop hands you to when it is time to pay: the order on the left in the shop's own green, paying on the right. Shop is Fern & Flint, payments by Larchpay. The order has drawn product pictures, a quantity stepper, an item to add, a discount code, and a total worked out from the cart, code, delivery choice, and the state tax for the address. Paying offers a one-tap wallet, then email, delivery, and a joined list of methods: card, bank account, or four payments with dates. Card fields are joined, format as you type, recognize three made-up networks, move to the next field when complete, and check the number, date, and code for real. Three test cards lead to a payment that works, one where the bank asks for a code in a Dialog, and one that is turned down, and a finished payment becomes a receipt. Below 960px the order folds into a bar at the top. Choose over cart-checkout-flow when the surface is the payment provider's own page, not a shop's cart, shipping, and review steps.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Icon',
    'Spinner',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
