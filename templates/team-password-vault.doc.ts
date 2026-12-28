import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Team Password Vault',
  description:
    "A company's logins, and one place that says which passwords to change and changes them, for a vault app called Keyline in deep green. A dark 224px rail lists three vaults and Security; next to it a 340px searchable list with a drawn logo for each site, then the login itself: username, password with show and copy (numbers in blue, symbols in orange), a one-time code with a live 30-second ring, who can use it, and its history. Security gives a score out of 100 worked out from the passwords themselves, grouped by found in a breach, used more than once, and easy to guess. Changing one opens a password maker in a Dialog with length, words you can say out loud, numbers, and symbols; saving it clears the problem and raises the score. New logins can be added and the vault can be locked. On a phone it is one pane at a time with a bar at the bottom. Choose over settings-secrets-env when the surface is a team's password app organized by vaults and people, not a settings page of environment variables.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'EmptyState',
    'Icon',
    'IconButton',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
