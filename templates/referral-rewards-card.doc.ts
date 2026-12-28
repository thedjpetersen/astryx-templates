import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Referral & Rewards Card',
  description:
    "A bank's invite-a-friend card, for a teal consumer bank called Perch. On the panel, 'Give $30, get $30' sits over a drawn branch with five spots: friends who joined are colored birds, friends still invited are dashed outlines, and the +$25 and +$50 bonuses hang from the third and fifth spots. Beside it: the link with one large copy button, an email invite that checks the address, the money ready to move with the sum that makes it (2 at $30 is $60, then $115 with the third friend), and everyone invited. Nudging a friend brings them to the branch a moment later, which updates the money and the bonus; a link that ran out can be sent again. Choose over wallet-card-fan when the deliverable is one referral card, not a fan of payment cards with a ledger; choose over payout-statements when the reward math is a short sum inside a card, not an archive of statements.",
  category: 'Startup Showcase',
  componentsUsed: ['Button', 'Icon', 'Spinner', 'TextInput'],
} satisfies AstryxBlockTemplate;

export default template;
