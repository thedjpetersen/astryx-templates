import './docs.css';

import {ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon} from 'lucide-react';
import {useEffect} from 'react';
import type {ReactNode, RefObject} from 'react';

import {DOC_SECTIONS} from './docsSections';
import type {DocSectionId} from './docsSections';
import {AuthoringDoc} from './docs/AuthoringDoc';
import {ComponentsDoc} from './docs/ComponentsDoc';
import {GettingStartedDoc} from './docs/GettingStartedDoc';
import {ResponsiveDoc} from './docs/ResponsiveDoc';
import {TokensDoc} from './docs/TokensDoc';
import {docsHref} from './routes';
import type {SchemePref} from './scheme';

export interface DocsViewProps {
  section: DocSectionId;
  anchor?: string;
  scheme: SchemePref;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

export function DocsView({section, anchor, scheme, searchInputRef}: DocsViewProps) {
  const index = DOC_SECTIONS.findIndex(s => s.id === section);
  const current = DOC_SECTIONS[index];
  const previous = DOC_SECTIONS[index - 1];
  const next = DOC_SECTIONS[index + 1];

  useEffect(() => {
    const target = anchor ? document.getElementById(`doc-${anchor}`) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [section, anchor]);

  const bodies: Record<DocSectionId, ReactNode> = {
    'getting-started': <GettingStartedDoc />,
    components: <ComponentsDoc searchInputRef={searchInputRef} />,
    tokens: <TokensDoc />,
    responsive: <ResponsiveDoc scheme={scheme} />,
    authoring: <AuthoringDoc />,
  };

  return (
    // With no headings to list, the page takes the menu's room too.
    <div className="docs" data-wide={current.headings.length === 0 || undefined}>
      <nav className="docs-nav" aria-label="Docs">
        {DOC_SECTIONS.map(s => (
          <a
            key={s.id}
            href={docsHref(s.id)}
            aria-current={s.id === section ? 'page' : undefined}>
            {s.title}
          </a>
        ))}
      </nav>
      <label className="docs-select">
        <span className="visually-hidden">Docs section</span>
        <select
          value={section}
          onChange={event => {
            window.location.hash = docsHref(event.target.value as DocSectionId);
          }}>
          {DOC_SECTIONS.map(s => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <ChevronDownIcon size={16} strokeWidth={1.75} aria-hidden="true" />
      </label>

      <main className="docs-main" key={section}>
        <header className="docs-heading">
          <h1>{current.title}</h1>
          <p>{current.summary}</p>
        </header>
        {bodies[section]}
        <nav className="docs-pager" aria-label="Previous and next section">
          {previous ? (
            <a href={docsHref(previous.id)}>
              <ArrowLeftIcon size={15} strokeWidth={1.75} aria-hidden="true" />
              {previous.title}
            </a>
          ) : null}
          {next ? (
            <a href={docsHref(next.id)} className="docs-pager-next">
              {next.title}
              <ArrowRightIcon size={15} strokeWidth={1.75} aria-hidden="true" />
            </a>
          ) : null}
        </nav>
      </main>

      {current.headings.length > 0 ? (
        <nav className="docs-toc" aria-label="On this page">
          <h2>On this page</h2>
          {current.headings.map(heading => (
            <a key={heading.id} href={docsHref(section, heading.id)}>
              {heading.title}
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

export default DocsView;
