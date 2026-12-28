import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'OTP Verification Screen',
  description:
    'Six-digit email code screen for the fictional bank Northbeam (steel-blue accent), set over an SVG sea with a lighthouse whose beam points at the digit being typed. One real input sits under six boxes, so paste, one-time-code autofill, and arrow keys work. All states are reachable by typing: entering, checking while the light sweeps, wrong with tries left, locked after three, and signed in as the sky fills with light. It includes a 24-second resend countdown that voids the old code, a fill-in chip, and changing the email address in place. Works from 390px up with nothing removed. Choose over auth-sign-in-showcase when you need the code step itself in full, not a set of sign-in variants.',
  category: 'Startup Showcase',
  componentsUsed: ['Button', 'TextInput'],
} satisfies AstryxBlockTemplate;

export default template;
