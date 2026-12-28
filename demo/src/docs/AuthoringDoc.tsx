import {REPO_URL} from '../routes';
import {Code, DocHeading, Note} from './parts';

const SECTION = 'authoring';

const DOC = `import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page', // or 'block'
  name: 'Return Desk',
  description:
    'Counter view for returns: type an order number and see its items. ' +
    'Choose over returns-exchange-flow when staff, not shoppers, look it up.',
  category: 'Commerce - Return Desk',
  componentsUsed: ['EmptyState', 'Heading', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;`;

const SOURCE = `'use client';

/**
 * Return Desk: staff type an order number and see what can come back.
 *
 * Frame: a header with the order field, then the items in the order.
 * Responsive contract: one centered column, 720px at most. Nothing hides.
 * Fixture policy: two fixed orders. No clock, no randomness, no network.
 */

import {useState} from 'react';

import * as stylex from '@stylexjs/stylex';

import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {TextInput} from '@astryxdesign/core/TextInput';

const styles = stylex.create({
  page: {
    display: 'grid',
    gap: 'var(--spacing-4)',
    maxWidth: '720px',
    marginInline: 'auto',
    padding: 'var(--spacing-6)',
  },
});

const ORDERS: Record<string, string[]> = {
  '1042': ['Linen shirt, M', 'Canvas tote'],
  '1043': ['Stoneware mug'],
};

export default function ReturnDesk() {
  const [order, setOrder] = useState('');
  const items = ORDERS[order.trim()];

  return (
    <main {...stylex.props(styles.page)}>
      <Heading level={1}>Returns</Heading>
      <TextInput label="Order number" value={order} onChange={setOrder} />
      {items ? (
        <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
      ) : (
        <EmptyState title="Scan an order" description="Try 1042 or 1043." />
      )}
    </main>
  );
}`;

const CHECKS = `pnpm validate      # every .tsx has a .doc.ts, and the reverse
pnpm typecheck     # tsc over templates, blocks and this site
pnpm check         # both

# See it alone, then in the gallery
pnpm demo`;

export function AuthoringDoc() {
  return (
    <>
      <DocHeading section={SECTION} id="pair" />
      <p>
        A template is two files in <code>templates/</code> with the same name. The name is its id
        in the CLI, in the URL and in this gallery.
      </p>
      <dl className="doc-files">
        <div>
          <dt>
            <code>return-desk.tsx</code>
          </dt>
          <dd>The whole template. Default-exports a component that needs no props.</dd>
        </div>
        <div>
          <dt>
            <code>return-desk.doc.ts</code>
          </dt>
          <dd>Its name, description, category and components.</dd>
        </div>
      </dl>
      <p>
        This site reads the <code>.doc.ts</code> files directly. Save one and the card, the search,
        the component index and the Info tab all follow. There’s no second list to update.
      </p>
      <Code title="templates/return-desk.doc.ts" code={DOC} />
      <Note>
        People and agents choose a template by its description. Say what the screen does, then when
        to pick it over its nearest neighbor. Ids you mention become links on the Info tab.
      </Note>

      <DocHeading section={SECTION} id="rules" />
      <ul>
        <li>
          <strong>One file.</strong> Import React, <code>@astryxdesign/core</code>, StyleX and{' '}
          <code>lucide-react</code>. Never import another template.
        </li>
        <li>
          <strong>Nothing from the network.</strong> Draw pictures, avatars and maps as inline SVG.
        </li>
        <li>
          <strong>Same every time.</strong> Fixed dates and data. No <code>Date.now()</code>, no{' '}
          <code>Math.random()</code>.
        </li>
        <li>
          <strong>Controls work.</strong> Filters filter, forms validate, and empty results say what
          to do next.
        </li>
        <li>
          <strong>Astryx first.</strong> Use its components for controls and overlays. Write StyleX
          for what’s particular to the product, such as a seat map or a groovebox.
        </li>
      </ul>

      <DocHeading section={SECTION} id="skeleton" />
      <p>A small template that follows the rules.</p>
      <Code title="templates/return-desk.tsx" code={SOURCE} />

      <DocHeading section={SECTION} id="checks" />
      <Code title="Before you send it" language="shell" code={CHECKS} />
      <p>
        Then look at it: 1440px and 390px wide, light and dark. The longer guide is{' '}
        <a href={`${REPO_URL}/blob/main/TEMPLATE_GUIDE.md`}>TEMPLATE_GUIDE.md</a>.
      </p>
    </>
  );
}
