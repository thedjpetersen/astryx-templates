import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cart & Checkout',
  description:
    'One-page checkout split in two: the live cart on a brand-colored half, and the payment form on the other. Quantities, removal, a suggested extra and a promo code (FIRSTPOUR, SHIPFREE) stay editable until you pay, and every total follows. The form has express pay, joined address cells with address suggestions, delivery speeds whose prices depend on the cart, and card, bank or installment payment. The card cell formats digits, recognizes the brand and checks the number; submitting focuses the first field that needs a look. After paying, the form becomes a receipt and the cart locks. On phones the cart folds into a bar with the total. Choose over form-wizard when the form is a purchase with money math that must stay in view.',
  category: 'Commerce - Cart & Checkout',
  componentsUsed: ['Button', 'EmptyState', 'Icon', 'IconButton', 'Switch', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
