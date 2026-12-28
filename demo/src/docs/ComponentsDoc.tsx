import {ArrowRightIcon, SearchIcon} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {RefObject} from 'react';

import {componentIndex} from '../catalog';
import type {ComponentUsage} from '../catalog';
import {browseHref, templateHref} from '../routes';
import {templates} from '../templateRegistry';
import type {TemplateEntry} from '../templateRegistry';

type Sort = 'usage' | 'name';

const EXAMPLES = 3;

/**
 * A few templates from different categories. They're taken from evenly along the
 * catalog, or common components would all show the same first three.
 */
function examplesOf({name, entries}: ComponentUsage): TemplateEntry[] {
  const seen = new Set<string>();
  const varied = entries.filter(entry => {
    if (seen.has(entry.category)) return false;
    seen.add(entry.category);
    return true;
  });
  const from = varied.length >= EXAMPLES ? varied : entries;
  if (from.length <= EXAMPLES) return from;
  const step = from.length / EXAMPLES;
  const seed = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  const start = seed % Math.floor(step);
  return Array.from({length: EXAMPLES}, (_, i) => from[start + Math.floor(i * step)]);
}

export function ComponentsDoc({
  searchInputRef,
}: {
  searchInputRef: RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('usage');
  const most = componentIndex[0]?.count ?? 1;

  const rows = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    const found = componentIndex.filter(usage => usage.name.toLowerCase().includes(wanted));
    return sort === 'name' ? found.sort((a, b) => a.name.localeCompare(b.name)) : found;
  }, [query, sort]);

  return (
    <>
      <p>
        {componentIndex.length} components from <code>@astryxdesign/core</code>, counted from the{' '}
        <code>componentsUsed</code> list in all {templates.length} template docs. The bar shows how
        common each one is next to {componentIndex[0]?.name}, the most used.
      </p>

      <div className="component-tools">
        <div className="component-search">
          <SearchIcon size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            aria-label="Find a component"
            placeholder="Find a component"
            onChange={event => setQuery(event.target.value)}
          />
        </div>
        <div className="site-segmented" role="group" aria-label="Sort by">
          <button type="button" aria-pressed={sort === 'usage'} onClick={() => setSort('usage')}>
            Most used
          </button>
          <button type="button" aria-pressed={sort === 'name'} onClick={() => setSort('name')}>
            A–Z
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="component-none" role="status">
          No template uses a component called “{query.trim()}”.{' '}
          <button type="button" onClick={() => setQuery('')}>
            Show all
          </button>
        </p>
      ) : (
        <ul className="component-rows">
          {rows.map(usage => (
            <li key={usage.name} id={`component-${usage.name}`}>
              <div className="component-row-head">
                <h2>{usage.name}</h2>
                <a
                  href={browseHref({component: usage.name})}
                  aria-label={
                    usage.count === 1
                      ? `See the template that uses ${usage.name}`
                      : `Browse all ${usage.count} templates that use ${usage.name}`
                  }>
                  {usage.count === 1 ? 'See the template' : `Browse all ${usage.count} templates`}
                  <ArrowRightIcon size={14} strokeWidth={2} aria-hidden="true" />
                </a>
              </div>
              <div className="component-bar" aria-hidden="true">
                <i style={{width: `${Math.max(0.6, (usage.count / most) * 100)}%`}} />
              </div>
              <p>
                {examplesOf(usage).map(entry => (
                  <a key={entry.id} href={templateHref(entry.id)}>
                    {entry.name}
                  </a>
                ))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
