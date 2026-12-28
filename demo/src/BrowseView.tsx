import './browse.css';

import {CheckIcon, ChevronDownIcon, ComponentIcon, SearchIcon, XIcon} from 'lucide-react';
import {useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, RefObject} from 'react';

import {
  categories,
  componentIndex,
  filterTemplates,
  findCategory,
  groupByCategory,
  scopeTemplates,
  scopeWithoutCategory,
} from './catalog';
import type {BrowseScope, KindFilter} from './catalog';
import {collections, findCollection} from './collections';
import {browseHref} from './routes';
import {TemplateCard} from './TemplateCard';
import {templates} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';
import {useIsPhone} from './useMediaQuery';

export interface BrowseViewProps {
  scope: BrowseScope;
  query: string;
  onQueryChange: (query: string) => void;
  kind: KindFilter;
  onKindChange: (kind: KindFilter) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

const KINDS: ReadonlyArray<{value: KindFilter; label: string}> = [
  {value: 'all', label: 'All'},
  {value: 'page', label: 'Pages'},
  {value: 'block', label: 'Blocks'},
];

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

// ------------------------------------------------------- scroll restoration

const RETURN_KEY = 'astryx-templates:browse-return';

interface ReturnPoint {
  hash: string;
  y: number;
  /** The card that was opened, and where it sat in the window. */
  id: string;
  top: number;
}

function saveReturnPoint(template: TemplateEntry, card: HTMLElement) {
  const point: ReturnPoint = {
    hash: window.location.hash,
    y: window.scrollY,
    id: template.id,
    top: card.getBoundingClientRect().top,
  };
  try {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify(point));
  } catch {
    // Coming back will start at the top.
  }
}

function takeReturnPoint(): ReturnPoint | null {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    const point = raw === null ? null : (JSON.parse(raw) as ReturnPoint);
    return point?.hash === window.location.hash ? point : null;
  } catch {
    return null;
  }
}

/**
 * Puts the card you opened back where it was. The browser cannot: it restores
 * while the detail page, which does not scroll, is still up. Sections off
 * screen only have an estimated height, so a plain pixel offset would miss;
 * lining up the card does not.
 */
function useReturnScroll(scopeKey: string) {
  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    if (lastKey.current === scopeKey) return; // StrictMode's second run
    const isFirst = lastKey.current === null;
    lastKey.current = scopeKey;
    const point = isFirst ? takeReturnPoint() : null;
    if (!point) {
      window.scrollTo(0, 0);
      return;
    }
    const settle = () => {
      const card = document.querySelector(`[data-id="${CSS.escape(point.id)}"]`);
      const y = card
        ? window.scrollY + card.getBoundingClientRect().top - point.top
        : point.y;
      window.scrollTo(0, y);
    };
    settle();
    // Once more, after the sections around it have their real heights.
    requestAnimationFrame(settle);
  }, [scopeKey]);
}

// --------------------------------------------------------- component filter

function ComponentFilter({scope}: {scope: BrowseScope}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    // On a touch screen this would throw the keyboard over the list.
    if (window.matchMedia('(hover: hover)').matches) inputRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);

  // Counts follow the collection and category you are in.
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    const pool = scopeTemplates(templates, {...scope, component: undefined});
    for (const template of pool) {
      for (const name of template.componentsUsed) map.set(name, (map.get(name) ?? 0) + 1);
    }
    return map;
  }, [scope]);

  const wanted = search.trim().toLowerCase();
  const options = componentIndex
    .filter(usage => counts.has(usage.name) && usage.name.toLowerCase().includes(wanted))
    .sort((a, b) => (counts.get(b.name) ?? 0) - (counts.get(a.name) ?? 0));

  return (
    <div
      ref={rootRef}
      className="component-filter"
      onKeyDown={event => {
        if (event.key !== 'Escape' || !isOpen) return;
        setIsOpen(false);
        buttonRef.current?.focus();
      }}>
      <button
        ref={buttonRef}
        type="button"
        className="component-filter-button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        data-active={scope.component !== undefined}
        onClick={() => {
          setSearch('');
          setIsOpen(open => !open);
        }}>
        <ComponentIcon size={15} strokeWidth={1.75} aria-hidden="true" />
        <span>{scope.component ?? 'Component'}</span>
        <ChevronDownIcon size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {isOpen ? (
        <div className="component-popover" role="dialog" aria-label="Filter by component">
          <input
            ref={inputRef}
            type="search"
            value={search}
            aria-label="Find a component"
            placeholder="Find a component"
            onChange={event => setSearch(event.target.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter' || !options[0]) return;
              window.location.hash = browseHref({...scope, component: options[0].name});
              setIsOpen(false);
            }}
          />
          {options.length === 0 ? (
            <p>No component matches “{search.trim()}”.</p>
          ) : (
            <ul>
              {options.map(({name}) => {
                const isActive = name === scope.component;
                return (
                  <li key={name}>
                    <a
                      href={browseHref({...scope, component: isActive ? undefined : name})}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => setIsOpen(false)}>
                      <CheckIcon size={14} strokeWidth={2.25} aria-hidden="true" />
                      <code>{name}</code>
                      <span>{counts.get(name)}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------- page

export function BrowseView({
  scope,
  query,
  onQueryChange,
  kind,
  onKindChange,
  searchInputRef,
}: BrowseViewProps) {
  const isPhone = useIsPhone();
  const {categorySlug, component} = scope;
  const collection = findCollection(scope.collection);
  const category = findCategory(categorySlug);
  useReturnScroll(browseHref(scope));

  // The field stays quick while 552 cards re-render behind it.
  const searched = useDeferredValue(query);

  // The rail counts what each category would show with the other filters on.
  const railPool = useMemo(() => scopeWithoutCategory(templates, scope), [scope]);
  const rail = useMemo(() => {
    const groups = new Map(groupByCategory(railPool).map(g => [g.slug, g.entries.length]));
    const shown = categories.filter(c => groups.has(c.slug) || c.slug === categorySlug);
    const rows = shown.map(c => ({label: c.label, slug: c.slug, count: groups.get(c.slug) ?? 0}));
    // On a phone this is a sideways strip, so the big ones come first.
    return isPhone ? rows.sort((a, b) => b.count - a.count) : rows;
  }, [railPool, categorySlug, isPhone]);
  const [railSearch, setRailSearch] = useState('');
  const railRows = rail.filter(row =>
    row.label.toLowerCase().includes(isPhone ? '' : railSearch.trim().toLowerCase()),
  );

  const scoped = useMemo(() => scopeTemplates(templates, scope), [scope]);
  const visible = useMemo(
    () => filterTemplates(scoped, kind, searched),
    [scoped, kind, searched],
  );
  const trimmed = searched.trim();

  // A search is ranked and a collection is curated, so both keep one list in
  // their own order. Everything else reads better by category.
  const sections = useMemo(
    () =>
      trimmed !== '' || collection
        ? [{label: '', slug: 'all', entries: visible}]
        : groupByCategory(visible),
    [visible, trimmed, collection],
  );

  // Keep the current category in view inside its own strip. scrollIntoView
  // would move the window too.
  const railRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = railRef.current;
    const link = strip?.querySelector('[aria-current="page"]');
    if (!strip || !link) return;
    const a = link.getBoundingClientRect();
    const b = strip.getBoundingClientRect();
    strip.scrollLeft += Math.max(0, a.right - b.right + 24) + Math.min(0, a.left - b.left - 24);
    strip.scrollTop += Math.max(0, a.bottom - b.bottom) + Math.min(0, a.top - b.top);
  }, [categorySlug, isPhone]);

  const filters = [
    collection && {
      label: collection.label,
      name: 'collection',
      href: browseHref({...scope, collection: undefined}),
    },
    category && {
      label: category.label,
      name: 'category',
      href: browseHref({...scope, categorySlug: undefined}),
    },
    component !== undefined && {
      label: component,
      name: 'component',
      href: browseHref({...scope, component: undefined}),
    },
  ].filter(filter => typeof filter === 'object');
  const hasFilters = filters.length > 0 || trimmed !== '' || kind !== 'all';
  const clearAll = () => {
    onQueryChange('');
    onKindChange('all');
    window.location.hash = browseHref();
  };

  const title = collection?.title ?? category?.label ?? 'All templates';
  const blurb = collection?.description;

  return (
    <main className="browse">
      <nav className="browse-collections" aria-label="Collections">
        <a
          href={browseHref({component})}
          aria-current={!collection ? 'true' : undefined}>
          All
        </a>
        {collections.map(c => (
          <a
            key={c.slug}
            href={browseHref({collection: c.slug, component})}
            aria-current={c.slug === collection?.slug ? 'true' : undefined}>
            {c.label}
          </a>
        ))}
      </nav>

      <div className="browse-body">
        <aside className="browse-rail">
          <div className="browse-rail-search">
            <input
              type="search"
              value={railSearch}
              aria-label="Find a category"
              placeholder="Find a category"
              onChange={event => setRailSearch(event.target.value)}
            />
          </div>
          <nav aria-label="Categories" ref={railRef}>
            {railSearch.trim() === '' || isPhone ? (
              <a
                href={browseHref({...scope, categorySlug: undefined})}
                aria-current={!category ? 'page' : undefined}>
                All categories <span>{railPool.length}</span>
              </a>
            ) : null}
            {railRows.map(row => (
              <a
                key={row.slug}
                href={browseHref({...scope, categorySlug: row.slug})}
                aria-current={row.slug === categorySlug ? 'page' : undefined}>
                {row.label} <span>{row.count}</span>
              </a>
            ))}
            {railRows.length === 0 ? <p>No category matches.</p> : null}
          </nav>
        </aside>

        <div className="browse-main">
          <header className="browse-heading">
            <h1>{title}</h1>
            {blurb ? <p>{blurb}</p> : null}
          </header>

          <div className="browse-toolbar">
            <div className="browse-search" role="search">
              <SearchIcon size={16} strokeWidth={1.75} aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                aria-label="Search templates"
                placeholder={`Search ${plural(scoped.length, 'template')}`}
                onChange={event => onQueryChange(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Escape') onQueryChange('');
                }}
              />
              {query === '' ? (
                <kbd aria-hidden="true">/</kbd>
              ) : (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    onQueryChange('');
                    searchInputRef.current?.focus();
                  }}>
                  <XIcon size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
            <ComponentFilter scope={scope} />
            <div className="site-segmented" role="group" aria-label="Template type">
              {KINDS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={kind === option.value}
                  onClick={() => onKindChange(option.value)}>
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="browse-status">
            <p aria-live="polite">
              {hasFilters
                ? `${visible.length} of ${plural(templates.length, 'template')}`
                : plural(visible.length, 'template')}
            </p>
            {filters.map(filter => (
              <a
                key={filter.name}
                className="filter-chip"
                href={filter.href}
                aria-label={`Remove ${filter.name} filter: ${filter.label}`}>
                {filter.label}
                <XIcon size={13} strokeWidth={2} aria-hidden="true" />
              </a>
            ))}
            {hasFilters ? (
              <button type="button" className="browse-clear" onClick={clearAll}>
                Clear all
              </button>
            ) : null}
          </div>

          {visible.length === 0 ? (
            <div className="browse-empty">
              <h2>No templates match</h2>
              <p>
                {trimmed !== '' ? `Nothing here mentions “${trimmed}”` : 'Nothing here fits'}
                {filters.length > 0 || kind !== 'all' ? ' with the filters you have on.' : '.'}
              </p>
              <button
                type="button"
                className="site-button site-button-primary"
                onClick={clearAll}>
                Show all {templates.length} templates
              </button>
            </div>
          ) : (
            sections.map(section => (
              <section
                key={section.slug}
                className="browse-section"
                // Off-screen sections are skipped; this sizes the space they hold.
                style={{'--cards': section.entries.length} as CSSProperties}>
                {section.label && !category ? (
                  <h2>
                    <a href={browseHref({...scope, categorySlug: section.slug})}>
                      {section.label}
                    </a>
                    <span>{section.entries.length}</span>
                  </h2>
                ) : null}
                <div className="card-grid">
                  {section.entries.map(template => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      query={searched}
                      component={component}
                      headingLevel={section.label && !category ? 'h3' : 'h2'}
                      onOpen={saveReturnPoint}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </main>
  );
}

export default BrowseView;
