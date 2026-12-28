import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'I-9 & Work Authorization',
  description:
    'Federal I-9 and E-Verify console for a People team (Kestrel Labs, fixed Jul 29 2026): a 328px list of people who need attention and people who are finished; a record with a four-stop deadline track that counts the three business days after a first day of work; a drawn document (passport, resident card, work permit, license, school ID, Social Security card, birth certificate) beside the fields it must match, where focusing a field highlights its place on the document and a differing value says so; a List A or List B plus List C chooser; attestation checkboxes; and one pinned next step that signs Section 2 and opens the E-Verify case. Separate records cover a Social Security name mismatch, a live-video check for a remote hire, an audit correction, and a work permit renewal. Choose over hr-onboarding-flow when the job is examining work-authorization documents against a legal deadline rather than running a hire’s first month; choose over hr-compliance-training when compliance means employment eligibility, not course completion.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Spinner',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
