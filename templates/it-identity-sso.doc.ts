import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Identity & SSO Administration',
  description:
    'SSO console for a company that signs people in to eight apps with SAML and OIDC. The app list is sorted by which certificate ends first. The open connection plays a real test sign-in as a person you choose, drawn as person, identity provider, and app with each hop lighting up; it stops where it breaks, says why, and offers the fix (let their group in, or use the address the app expects). Below, a countdown dial and a no-outage certificate change where old and new work side by side before the switch, and group-sync rules that map each directory group to a role in the app. Choose over cert-key-inventory when expiring certificates belong to sign-in connections rather than a fleet-wide TLS inventory; choose over auth-sign-in-showcase when the surface is the admin console, not the end-user sign-in screen.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
