import {ArrowRightIcon, ChevronRightIcon, SearchIcon} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {RefObject} from 'react';

import {componentIndex} from '../catalog';
import type {ComponentUsage} from '../catalog';
import {browseHref, templateHref} from '../routes';
import {templates} from '../templateRegistry';
import type {TemplateEntry} from '../templateRegistry';
import {Thumb} from '../Thumb';

type Sort = 'usage' | 'name';

const EXAMPLES = 3;

/** Rows at the top of the list that start open. */
const OPEN_ROWS = 5;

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
  // Only the rows you have opened or closed yourself; the rest follow OPEN_ROWS.
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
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
        <code>componentsUsed</code> list in all {templates.length} template docs. Open a row to see
        three templates that use it.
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
          {rows.map((usage, index) => {
            const isOpen = toggled.get(usage.name) ?? index < OPEN_ROWS;
            const panelId = `examples-${usage.name}`;
            return (
              <li key={usage.name} id={`component-${usage.name}`}>
                <div className="component-row-head">
                  <h2>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setToggled(new Map(toggled).set(usage.name, !isOpen))}>
                      <ChevronRightIcon size={15} strokeWidth={2} aria-hidden="true" />
                      {usage.name}
                    </button>
                  </h2>
                  <div className="component-bar" aria-hidden="true">
                    <i style={{width: `${Math.max(1, (usage.count / most) * 100)}%`}} />
                  </div>
                  <a
                    href={browseHref({component: usage.name})}
                    aria-label={
                      usage.count === 1
                        ? `See the template that uses ${usage.name}`
                        : `Browse all ${usage.count} templates that use ${usage.name}`
                    }>
                    {usage.count === 1 ? '1 template' : `${usage.count} templates`}
                    <ArrowRightIcon size={14} strokeWidth={2} aria-hidden="true" />
                  </a>
                </div>
                <div id={panelId} hidden={!isOpen}>
                  {isOpen ? (
                    <ul className="component-examples">
                      {examplesOf(usage).map(entry => (
                        <li key={entry.id}>
                          <a className="component-example" href={templateHref(entry.id)}>
                            <Thumb template={entry} />
                            <span>{entry.name}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
