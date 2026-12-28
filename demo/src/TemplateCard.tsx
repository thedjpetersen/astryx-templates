import type {ReactNode} from 'react';

import {chipsThatFit, cliCommand, distinctiveComponents, queryTerms} from './catalog';
import {CopyButton} from './CopyButton';
import {templateHref} from './routes';
import type {TemplateEntry} from './templateRegistry';
import {Thumb} from './Thumb';

/** A picture with a two-line caption, or a row of text with everything on it. */
export type CardView = 'visual' | 'compact';

/** Marks every search term. Splitting on a capture group puts hits at odd indexes. */
function highlightTerms(text: string, query: string): ReactNode {
  const terms = queryTerms(query);
  if (terms.length === 0) return text;
  const escaped = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text
    .split(new RegExp(`(${escaped.join('|')})`, 'ig'))
    .map((part, index) => (index % 2 === 1 ? <mark key={index}>{part}</mark> : part));
}

function ComponentChips({
  template,
  query,
  component,
}: Pick<TemplateCardProps, 'template' | 'component'> & {query: string}) {
  const components = distinctiveComponents(template, component);
  const chips = chipsThatFit(components, 3, 32);
  const rest = components.slice(chips.length);
  return (
    <ul className="template-card-chips" aria-label="Astryx components">
      {chips.map(name => (
        <li key={name}>{highlightTerms(name, query)}</li>
      ))}
      {rest.length > 0 ? (
        <li title={rest.join(', ')}>
          <span aria-hidden="true">+{rest.length}</span>
          <span className="visually-hidden">and {rest.length} more</span>
        </li>
      ) : null}
    </ul>
  );
}

interface TemplateCardProps {
  template: TemplateEntry;
  query?: string;
  /** Shown first in the chips when the grid is filtered by it. */
  component?: string;
  headingLevel?: 'h2' | 'h3';
  view?: CardView;
  onOpen?: (template: TemplateEntry, card: HTMLElement) => void;
}

/** The title link covers the card, so the copy button is a sibling, not a child, of a link. */
export function TemplateCard({
  template,
  query = '',
  component,
  headingLevel: Title = 'h3',
  view = 'visual',
  onOpen,
}: TemplateCardProps) {
  const warm = () => void template.preload().catch(() => {});
  const count = template.componentsUsed.length;

  const title = (
    <Title className="template-card-name">
      <a
        href={templateHref(template.id)}
        title={template.name}
        onFocus={warm}
        onClick={event => {
          const card = event.currentTarget.closest<HTMLElement>('.template-card');
          if (card) onOpen?.(template, card);
        }}>
        {highlightTerms(template.name, query)}
      </a>
    </Title>
  );
  const meta = (
    <p className="template-card-meta">
      {highlightTerms(template.category, query)}
      {template.kind === 'block' ? ' · Block' : null}
      {view === 'visual' && count > 0 ? (
        <span>
          {' '}
          · {count} {count === 1 ? 'component' : 'components'}
        </span>
      ) : null}
    </p>
  );
  const copy = (
    <CopyButton
      text={cliCommand(template.id)}
      label="CLI"
      ariaLabel={`Copy the CLI command for ${template.name}`}
      className="template-card-copy"
    />
  );

  return (
    <article
      className="template-card"
      data-id={template.id}
      data-view={view}
      onPointerEnter={warm}>
      {view === 'visual' ? (
        <>
          <Thumb template={template} />
          <div className="template-card-caption">
            {title}
            {copy}
            {meta}
          </div>
        </>
      ) : (
        <>
          <div className="template-card-caption">
            {title}
            {meta}
          </div>
          <p className="template-card-description">
            {highlightTerms(template.description, query)}
          </p>
          <ComponentChips template={template} query={query} component={component} />
          {copy}
        </>
      )}
    </article>
  );
}
