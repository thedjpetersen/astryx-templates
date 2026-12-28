import type {ReactNode} from 'react';

import {cliCommand, distinctiveComponents, queryTerms} from './catalog';
import {CopyButton} from './CopyButton';
import {templateHref} from './routes';
import type {TemplateEntry} from './templateRegistry';

const CHIP_COUNT = 3;

/** Marks every search term. Splitting on a capture group puts hits at odd indexes. */
function highlightTerms(text: string, query: string): ReactNode {
  const terms = queryTerms(query);
  if (terms.length === 0) return text;
  const escaped = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text
    .split(new RegExp(`(${escaped.join('|')})`, 'ig'))
    .map((part, index) => (index % 2 === 1 ? <mark key={index}>{part}</mark> : part));
}

interface TemplateCardProps {
  template: TemplateEntry;
  query?: string;
  /** Shown first in the chips when the grid is filtered by it. */
  component?: string;
  headingLevel?: 'h2' | 'h3';
  onOpen?: (template: TemplateEntry, card: HTMLElement) => void;
}

/** The title link covers the card, so the copy button is a sibling, not a child, of a link. */
export function TemplateCard({
  template,
  query = '',
  component,
  headingLevel: Title = 'h3',
  onOpen,
}: TemplateCardProps) {
  const warm = () => void template.preload().catch(() => {});
  const components = distinctiveComponents(template, component);
  const rest = components.slice(CHIP_COUNT);

  return (
    <article className="template-card" data-id={template.id} onPointerEnter={warm}>
      <div className="template-card-top">
        <span className="template-card-category">{highlightTerms(template.category, query)}</span>
        <span className="site-badge">{template.kind === 'page' ? 'Page' : 'Block'}</span>
      </div>
      <Title className="template-card-name">
        <a
          href={templateHref(template.id)}
          onFocus={warm}
          onClick={event => {
            const card = event.currentTarget.closest<HTMLElement>('.template-card');
            if (card) onOpen?.(template, card);
          }}>
          {highlightTerms(template.name, query)}
        </a>
      </Title>
      <p className="template-card-description">{highlightTerms(template.description, query)}</p>
      {components.length > 0 ? (
        <ul className="template-card-chips" aria-label="Astryx components">
          {components.slice(0, CHIP_COUNT).map(name => (
            <li key={name}>{highlightTerms(name, query)}</li>
          ))}
          {rest.length > 0 ? (
            <li title={rest.join(', ')}>
              <span aria-hidden="true">+{rest.length}</span>
              <span className="visually-hidden">and {rest.length} more</span>
            </li>
          ) : null}
        </ul>
      ) : null}
      <div className="template-card-foot">
        <code title={template.id}>{highlightTerms(template.id, query)}</code>
        <CopyButton
          text={cliCommand(template.id)}
          label="CLI"
          ariaLabel={`Copy the CLI command for ${template.name}`}
          className="template-card-copy"
        />
      </div>
    </article>
  );
}
