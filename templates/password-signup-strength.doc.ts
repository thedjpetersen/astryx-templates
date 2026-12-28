import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Signup with Password Strength',
  description:
    'Signup for the fictional paint company Basecoat (copper accent) where the strength meter is a wall: every character typed is a stroke of paint, colored by lowercase, capital, number, or symbol. Parts that add nothing (your name from the email, common words, years, key runs, repeats) leave only a chalk outline, and a strong password covers the wall. The 520px form has email with a misspelled-domain fix, password with show and hide, a level with an estimated time to guess, one line of advice, and a button that writes a password for you; it checks on submit and ends on an email-sent screen. Google and GitHub are the other ways in. On narrow screens the wall is a 210px band above the form. Choose over auth-sign-in-showcase when password creation is the point, and over otp-verification-screen when the step is choosing a password rather than entering a code.',
  category: 'Startup Showcase',
  componentsUsed: ['Button', 'Icon', 'IconButton', 'TextInput'],
} satisfies AstryxBlockTemplate;

export default template;
