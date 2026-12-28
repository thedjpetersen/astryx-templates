import {categories, componentIndex} from '../catalog';
import {collections} from '../collections';
import {browseHref, docsHref, REPO_URL} from '../routes';
import {templates} from '../templateRegistry';
import {CliBuilder} from './CliBuilder';
import {Code, DocHeading, Note} from './parts';

const SECTION = 'getting-started';

const INSTALL = `# The CLI and the design system
npm install @astryxdesign/core @stylexjs/stylex lucide-react
npm install --save-dev @astryxdesign/cli

# The templates, straight from GitHub (they are not on npm)
npm install --save-dev github:thedjpetersen/astryx-templates`;

const CONFIG = `/** @type {import('@astryxdesign/cli/config').AstryxConfig} */
const config = {
  integrations: ['astryx-templates'],
};

export default config;`;

const LIST = `npx astryx template --list --package astryx-templates`;

const COPY = `# A folder: a page is written to ./src/pages/page.tsx
npx astryx template storefront-browse ./src/pages

# A file name: written exactly there
npx astryx template storefront-browse ./src/pages/Storefront.tsx`;

const PRINT = `# Print the source without writing anything
npx astryx template storefront-browse

# Print only the layout, with its spacing notes
npx astryx template storefront-browse --skeleton`;

const LOCAL = `git clone https://github.com/thedjpetersen/astryx-templates.git
cd astryx-templates
pnpm install

pnpm demo          # this site, with hot reload
pnpm check         # doc and source pairs, then types
pnpm build:demo    # production build into dist/`;

export function GettingStartedDoc() {
  const pages = templates.filter(t => t.kind === 'page').length;
  const mobile = collections.find(c => c.slug === 'mobile')?.entries.length ?? 0;

  return (
    <>
      <DocHeading section={SECTION} id="whats-inside" />
      <p>
        The catalog has {templates.length} templates in {categories.length} categories: {pages}{' '}
        full pages and {templates.length - pages} blocks. {mobile} of them are phone apps. Two older
        blocks also live in <code>blocks/</code>, in the format earlier CLI releases read.
      </p>
      <p>
        Each template is one <code>.tsx</code> file that renders with no props. It is built from{' '}
        <code>@astryxdesign/core</code> 0.7.5, StyleX for anything custom, and{' '}
        <code>lucide-react</code> icons. The data is fixed and written in the file, so it looks the
        same on every load.
      </p>
      <p>
        <a href={browseHref({collection: 'ecommerce'})}>Ecommerce</a>,{' '}
        <a href={browseHref({collection: 'small-business'})}>small business</a> and{' '}
        <a href={browseHref({collection: 'mobile'})}>mobile</a> are good places to start, or look
        up the parts you already use in the{' '}
        <a href={docsHref('components')}>index of {componentIndex.length} components</a>.
      </p>

      <DocHeading section={SECTION} id="cli" />
      <p>Pick a template and where it goes. The command updates as you type.</p>
      <CliBuilder />
      <p>The first time, install the CLI and the templates next to your app.</p>
      <Code title="Install" language="shell" code={INSTALL} />
      <p>Tell the CLI where the templates come from.</p>
      <Code title="astryx.config.mjs" code={CONFIG} />
      <p>Then list what’s available and copy one in. It’s your file from then on.</p>
      <Code title="List templates" language="shell" code={LIST} />
      <Code title="Copy a template" language="shell" code={COPY} />
      <p>
        The CLI won’t replace a file that already exists unless you add <code>--overwrite</code>.
        You can also read a template before you copy it.
      </p>
      <Code title="Read first" language="shell" code={PRINT} />
      <Note>
        Templates use StyleX, so your build needs its compiler plugin. Run{' '}
        <code>npx astryx docs styling-overview</code> for the setup steps for your bundler.
      </Note>

      <DocHeading section={SECTION} id="by-hand" />
      <p>You don’t need the CLI. Every template stands on its own, so copying the file is enough.</p>
      <ol>
        <li>
          <a href={browseHref()}>Find a template</a> and open its <strong>Source</strong> tab.
        </li>
        <li>
          Press <strong>Copy</strong>, and paste it into a new <code>.tsx</code> file in your app.
        </li>
        <li>Import its default export and render it. There are no required props.</li>
        <li>Replace the fixture data near the top of the file with your own.</li>
      </ol>

      <DocHeading section={SECTION} id="local-gallery" />
      <p>
        The site you’re reading is part of <a href={REPO_URL}>the repository</a>. It uses pnpm.
      </p>
      <Code title="Run it locally" language="shell" code={LOCAL} />
    </>
  );
}
