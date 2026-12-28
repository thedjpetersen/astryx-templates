import {collections} from '../collections';
import {browseHref, templateHref} from '../routes';
import {templates} from '../templateRegistry';
import type {SchemePref} from '../scheme';
import {Code, DocHeading, Note} from './parts';
import {WidthSimulator} from './WidthSimulator';

const SECTION = 'responsive';

const STAGE = `const styles = stylex.create({
  // Fills a phone. From 480px up it is a 430px column in the middle.
  stage: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    backgroundColor: 'var(--color-background-body)',
  },
  phone: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': 'var(--shadow-high)',
    },
  },
});`;

const SHEET = `<BottomSheet
  label="Swaps"
  isOpen={isSwapping}
  onOpenChange={setSwapping}
  height="hug"
  // Without this the sheet is as wide as a desktop window.
  style={{maxWidth: 430}}>
  {/* … */}
</BottomSheet>`;

const EMBED = `# Any template, alone on the page
http://127.0.0.1:5173/?embed=1#storefront-browse

# Force a theme
http://127.0.0.1:5173/?embed=1&scheme=dark#storefront-browse`;

export function ResponsiveDoc({scheme}: {scheme: SchemePref}) {
  const mobile = collections.find(c => c.slug === 'mobile')?.entries.length ?? 0;

  return (
    <>
      <DocHeading section={SECTION} id="try" />
      <p>Drag the grip on the window’s edge, or use the slider. The template inside is live.</p>
      <WidthSimulator scheme={scheme} />

      <DocHeading section={SECTION} id="two-kinds" />
      <div className="doc-pair">
        <section>
          <h3>{templates.length - mobile} responsive templates</h3>
          <p>
            Designed at 1440px and checked at 390px. As the window narrows, side panels become
            drawers, tables drop their less useful columns, and toolbars wrap. The page never
            scrolls sideways.
          </p>
          <a href={templateHref('invoice-builder')}>Open Invoice Builder</a>
        </section>
        <section>
          <h3>{mobile} phone apps</h3>
          <p>
            Designed at 390px, edge to edge, for one thumb. On a desktop they keep their shape: a
            430px column centered on the page, not a stretched layout.
          </p>
          <a href={templateHref('mobile-store-aisle-finder')}>Open Aisle Finder</a>
        </section>
      </div>
      <p>
        The comment at the top of each source file says what hides, wraps, scrolls or keeps its
        width at each breakpoint. Read it before you change a layout.
      </p>

      <DocHeading section={SECTION} id="phone-stage" />
      <p>
        Phone templates share a frame: a header, a middle that scrolls, and a dock at the bottom
        within reach. Only the middle scrolls. On a wide window the same column is centered.
      </p>
      <Code title="Phone stage" code={STAGE} />

      <DocHeading section={SECTION} id="touch" />
      <ul>
        <li>
          Anything you tap is at least 44px in both directions. The icon can be smaller; the target
          can’t.
        </li>
        <li>
          Main actions sit in the bottom dock. The top is for reading.
        </li>
        <li>
          Text fields use 16px type, or iOS zooms the page when one gets focus.
        </li>
        <li>
          Drags and swipes always have a tap or keyboard way to do the same thing, and motion stops
          under <code>prefers-reduced-motion</code>.
        </li>
      </ul>
      <p>
        Details and choices open in a <code>BottomSheet</code>. Cap its width so it lines up with
        the column on a desktop.
      </p>
      <Code title="BottomSheet" code={SHEET} />
      <p>
        <a href={browseHref({component: 'BottomSheet'})}>
          See the templates that use BottomSheet
        </a>
      </p>

      <DocHeading section={SECTION} id="embed" />
      <p>
        Media queries and units like <code>100dvh</code> answer to the window, so a template in a
        narrow box on a wide page still thinks it’s on a desktop. Every preview on this site is an
        iframe for that reason. The Mobile button gives the template a real 390px window.
      </p>
      <Code title="Embed URLs" language="shell" code={EMBED} />
      <Note>
        Open an embed URL on your phone, or in your browser’s device mode, to test a template with
        nothing around it.
      </Note>
    </>
  );
}
