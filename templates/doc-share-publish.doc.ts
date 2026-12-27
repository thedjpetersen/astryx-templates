import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Doc Sharing & Publish Panel',
  description:
    'Full-page sharing and publishing console for one document, with the result on screen. Left: controls on a 620px measure under a Share and Publish TabList. Share has an access request to let in or decline, who can open the link (only people you add, the company, anyone) with a role Selector, password, expiry and copy settings, and a people table with presence, last opened, guest and invite states, role Selectors and email invites with validation. Publish has the live address with a visits chart, what will change on the next update, a domain picker with a DNS check, the page name, three page looks, outline and search settings, and an AlertDialog before taking the page offline. Right: a preview stage in a browser window. On Share it opens the link as a teammate, a guest or anyone and shows the document, a working password page or a closed door; on Publish it shows the page on desktop, phone or as a card in chat. Below 1080px the stage becomes a third tab. Choose over doc-suggestion-review when the job is permissions and public links rather than tracked changes; choose over form-modal when settings need a live picture of what they do.',
  category: 'Office - Doc Sharing',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
