import {ArrowUpRightIcon} from 'lucide-react';
import type {ReactNode} from 'react';

import {categories, categorySlug, cliCommand, componentUsage} from './catalog';
import {CommandLine, CopyButton} from './CopyButton';
import {browseHref, embedPath, REPO_URL, templateHref} from './routes';
import {TemplateCard} from './TemplateCard';
import {templatesById} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';

const RELATED_COUNT = 6;

/** Docs often say "choose this over product-list". Turn those ids into links. */
function linkTemplates(text: string, self: string): ReactNode[] {
  return text.split(/\b([a-z0-9]+(?:-[a-z0-9]+)+)\b/).map((part, index) =>
    index % 2 === 1 && part !== self && templatesById.has(part) ? (
      <a key={index} href={templateHref(part)}>
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/** Splits off the closing advice on when to pick this template, if there is any. */
function splitAdvice(description: string): [summary: string, advice: string] {
  const at = description.search(/(?<=[.!?]\s)(?:Choose|Pick|Use) /);
  return at <= 0
    ? [description, '']
    : [description.slice(0, at).trim(), description.slice(at).trim()];
}

/** Neighbors on the shelf, wrapping around the end of the category. */
function relatedTo(template: TemplateEntry): TemplateEntry[] {
  const shelf = categories.find(c => c.label === template.category)?.entries ?? [];
  const at = shelf.indexOf(template);
  return [...shelf.slice(at + 1), ...shelf.slice(0, at)].slice(0, RELATED_COUNT);
}

export function TemplateInfo({template}: {template: TemplateEntry}) {
  const [summary, advice] = splitAdvice(template.description);
  const related = relatedTo(template);
  const embed = new URL(embedPath(template.id), window.location.origin).href;
  const file = `templates/${template.id}.tsx`;

  return (
    <div className="info">
      <div className="info-columns">
        <div className="info-main">
          <h2>{template.name}</h2>
          <p className="info-summary">{linkTemplates(summary, template.id)}</p>

          {advice ? (
            <section>
              <h3>When to use it</h3>
              <p>{linkTemplates(advice, template.id)}</p>
            </section>
          ) : null}

          <section>
            <h3>Copy it into your app</h3>
            <CommandLine command={cliCommand(template.id)} name="the CLI command" />
          </section>

          <section>
            <h3>Components</h3>
            <ul className="info-components">
              {template.componentsUsed.map(name => (
                <li key={name}>
                  <a
                    href={browseHref({component: name})}
                    title={`Browse all templates that use ${name}`}>
                    {name}
                    <span>{componentUsage(name)?.count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <dl className="info-facts">
          <div>
            <dt>Category</dt>
            <dd>
              <a href={browseHref({categorySlug: categorySlug(template.category)})}>
                {template.category}
              </a>
            </dd>
          </div>
          {template.docCategory && template.docCategory !== template.category ? (
            <div>
              <dt>Filed as</dt>
              <dd>{template.docCategory}</dd>
            </div>
          ) : null}
          <div>
            <dt>Type</dt>
            <dd>{template.kind === 'page' ? 'Page' : 'Block'}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>
              <a href={`${REPO_URL}/blob/main/${file}`} target="_blank" rel="noreferrer">
                <code>{file}</code>
              </a>
            </dd>
          </div>
          <div>
            <dt>On its own</dt>
            <dd>
              <a href={embed} target="_blank" rel="noreferrer">
                Open without the gallery
                <ArrowUpRightIcon size={14} strokeWidth={1.75} aria-hidden="true" />
              </a>
              <div className="info-embed">
                <code>?embed=1#{template.id}</code>
                <CopyButton text={embed} ariaLabel="Copy the full-page link" />
              </div>
            </dd>
          </div>
        </dl>
      </div>

      {related.length > 0 ? (
        <section className="info-related">
          <h3>More in {template.category}</h3>
          <div className="card-grid">
            {related.map(entry => (
              <TemplateCard key={entry.id} template={entry} headingLevel="h3" />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
