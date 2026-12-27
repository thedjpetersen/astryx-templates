import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sign-in & Registration Showcase',
  description:
    'Split-panel authentication showcase: a form column beside a brand panel of geometric route art. Sign-in offers four methods as tabs (passkey with a remembered account, password, email link with a six-digit code, single sign-on by company domain), plus registration with a live password-strength meter, password reset, and a signed-in state. Each path has a working failure case and a Demo row that fills in its fixture. Choose over form-page when the surface is authentication rather than settings, and over cli-pairing-console when the code is typed by the user, not displayed.',
  category: 'Form - Sign-in & Registration Showcase',
  componentsUsed: [
    'Avatar',
    'Banner',
    'Button',
    'CheckboxInput',
    'FormLayout',
    'Heading',
    'Icon',
    'IconButton',
    'Text',
    'TextInput',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
