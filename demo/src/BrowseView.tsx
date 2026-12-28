import './browse.css';

import {
  CheckIcon,
  ChevronDownIcon,
  ComponentIcon,
  LayoutGridIcon,
  Rows3Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from 'lucide-react';
import {useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, ReactNode, RefObject} from 'react';

import {
  categories,
  componentIndex,
  filterTemplates,
  findCategory,
  groupByCategory,
  scopeTemplates,
  scopeWithoutCategory,
} from './catalog';
import type {BrowseScope, CategoryGroup, KindFilter} from './catalog';
import {collections, findCollection} from './collections';
import {browseHref} from './routes';
import {TemplateCard} from './TemplateCard';
import type {CardView} from './TemplateCard';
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

const VIEWS = [
  {value: 'visual', label: 'Visual', icon: LayoutGridIcon},
  {value: 'compact', label: 'Compact', icon: Rows3Icon},
] as const;

const VIEW_KEY = 'astryx-templates:browse-view';

function readView(): CardView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'compact' ? 'compact' : 'visual';
  } catch {
    return 'visual';
  }
}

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

/** How many templates use each component, in the collection and category you are in. */
function useComponentCounts(scope: BrowseScope): Map<string, number> {
  return useMemo(() => {
    const map = new Map<string, number>();
    const pool = scopeTemplates(templates, {...scope, component: undefined});
    for (const template of pool) {
      for (const name of template.componentsUsed) map.set(name, (map.get(name) ?? 0) + 1);
    }
    return map;
  }, [scope]);
}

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

  const counts = useComponentCounts(scope);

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
        <span>Component</span>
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

// ------------------------------------------------------------ small pieces

function KindSwitch({
  kind,
  onChange,
}: {
  kind: KindFilter;
  onChange: (kind: KindFilter) => void;
}) {
  return (
    <div className="site-segmented browse-kind" role="group" aria-label="Template type">
      {KINDS.map(({value, label}) => (
        <button
          key={value}
          type="button"
          aria-pressed={kind === value}
          onClick={() => onChange(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function ViewSwitch({view, onChange}: {view: CardView; onChange: (view: CardView) => void}) {
  return (
    <div className="site-segmented browse-view" role="group" aria-label="View">
      {VIEWS.map(({value, label, icon: Glyph}) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          onClick={() => onChange(value)}>
          <Glyph size={14} strokeWidth={1.75} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function SectionHeading({section, scope}: {section: CategoryGroup; scope: BrowseScope}) {
  return (
    <h2 className="browse-section-heading">
      <a href={browseHref({...scope, categorySlug: section.slug})}>{section.label}</a>
      <span>{section.entries.length}</span>
    </h2>
  );
}

/** Scrolls a strip or list just enough to show its current link. scrollIntoView
 *  would move the window too. */
function revealCurrent(strip: HTMLElement | null) {
  const link = strip?.querySelector('[aria-current]');
  if (!strip || !link) return;
  const a = link.getBoundingClientRect();
  const b = strip.getBoundingClientRect();
  strip.scrollLeft += Math.max(0, a.right - b.right + 64) + Math.min(0, a.left - b.left - 24);
  strip.scrollTop += Math.max(0, a.bottom - b.bottom) + Math.min(0, a.top - b.top);
}

// ----------------------------------------------------------- phone filters

interface FilterSheetProps {
  scope: BrowseScope;
  /** Categories with their counts under the other filters, and the count for all. */
  rail: Array<{label: string; slug: string; count: number}>;
  total: number;
  activeCount: number;
  shownCount: number;
  onReset: () => void;
  children: ReactNode;
}

/** On a phone every filter but search lives in one sheet, so results start high up. */
function FilterSheet({
  scope,
  rail,
  total,
  activeCount,
  shownCount,
  onReset,
  children,
}: FilterSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const counts = useComponentCounts(scope);
  const components = [...counts].sort(([a], [b]) => a.localeCompare(b));
  const close = () => dialogRef.current?.close();
  const go = (next: BrowseScope) => {
    window.location.hash = browseHref(next);
  };

  return (
    <>
      <button
        type="button"
        className="filter-button"
        aria-haspopup="dialog"
        aria-label={activeCount > 0 ? `Filters, ${activeCount} on` : 'Filters'}
        onClick={() => dialogRef.current?.showModal()}>
        <SlidersHorizontalIcon size={16} strokeWidth={1.75} aria-hidden="true" />
        Filters
        {activeCount > 0 ? <b>{activeCount}</b> : null}
      </button>
      <dialog
        ref={dialogRef}
        className="filter-sheet"
        aria-label="Filters"
        onClick={event => {
          // A click on the backdrop lands on the dialog itself.
          if (event.target === event.currentTarget) close();
        }}>
        <div className="filter-sheet-body">
          <header>
            <h2>Filters</h2>
            <button type="button" className="site-icon-button" aria-label="Close" onClick={close}>
              <XIcon size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </header>
          <label className="filter-field">
            <span>Category</span>
            <select
              value={scope.categorySlug ?? ''}
              onChange={event => go({...scope, categorySlug: event.target.value || undefined})}>
              <option value="">All categories ({total})</option>
              {rail.map(row => (
                <option key={row.slug} value={row.slug}>
                  {row.label} ({row.count})
                </option>
              ))}
            </select>
            <ChevronDownIcon size={16} strokeWidth={1.75} aria-hidden="true" />
          </label>
          <label className="filter-field">
            <span>Component</span>
            <select
              value={scope.component ?? ''}
              onChange={event => go({...scope, component: event.target.value || undefined})}>
              <option value="">Any component</option>
              {scope.component !== undefined && !counts.has(scope.component) ? (
                <option value={scope.component}>{scope.component} (0)</option>
              ) : null}
              {components.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
            <ChevronDownIcon size={16} strokeWidth={1.75} aria-hidden="true" />
          </label>
          {children}
          <footer>
            <button
              type="button"
              className="site-button"
              disabled={activeCount === 0}
              onClick={onReset}>
              Reset
            </button>
            <button type="button" className="site-button site-button-primary" onClick={close}>
              Show {plural(shownCount, 'template')}
            </button>
          </footer>
        </div>
      </dialog>
    </>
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

  const [view, setView] = useState(readView);
  const changeView = (next: CardView) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // The choice holds until the page closes.
    }
  };

  // The field stays quick while 552 cards re-render behind it.
  const searched = useDeferredValue(query);

  // The rail counts what each category would show with the other filters on.
  const railPool = useMemo(() => scopeWithoutCategory(templates, scope), [scope]);
  const rail = useMemo(() => {
    const groups = new Map(groupByCategory(railPool).map(g => [g.slug, g.entries.length]));
    const shown = categories.filter(c => groups.has(c.slug) || c.slug === categorySlug);
    return shown.map(c => ({label: c.label, slug: c.slug, count: groups.get(c.slug) ?? 0}));
  }, [railPool, categorySlug]);
  const [railSearch, setRailSearch] = useState('');
  const railRows = rail.filter(row =>
    row.label.toLowerCase().includes(railSearch.trim().toLowerCase()),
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

  const railRef = useRef<HTMLElement>(null);
  const collectionsRef = useRef<HTMLElement>(null);
  useEffect(() => revealCurrent(railRef.current), [categorySlug]);
  useEffect(() => revealCurrent(collectionsRef.current), [collection, isPhone]);

  // Only what you can't already see: the collection is lit in the bar above,
  // and on a desktop the category and type are lit too.
  const chips = [
    isPhone && category && {
      label: category.label,
      name: 'category',
      remove: () => {
        window.location.hash = browseHref({...scope, categorySlug: undefined});
      },
    },
    component !== undefined && {
      label: component,
      name: 'component',
      remove: () => {
        window.location.hash = browseHref({...scope, component: undefined});
      },
    },
    isPhone && kind !== 'all' && {
      label: kind === 'page' ? 'Pages' : 'Blocks',
      name: 'type',
      remove: () => onKindChange('all'),
    },
    trimmed !== '' && {
      label: `“${trimmed}”`,
      name: 'search',
      remove: () => onQueryChange(''),
    },
  ].filter(chip => typeof chip === 'object');
  const isNarrowed =
    collection !== undefined ||
    category !== undefined ||
    component !== undefined ||
    trimmed !== '' ||
    kind !== 'all';
  // Back to everything in this collection.
  const reset = () => {
    onQueryChange('');
    onKindChange('all');
    window.location.hash = browseHref({collection: collection?.slug});
  };
  const showAll = () => {
    onQueryChange('');
    onKindChange('all');
    window.location.hash = browseHref();
  };

  const title = collection?.title ?? category?.label ?? 'All templates';
  // On a phone the first category's heading shares a line with the count.
  const lead = isPhone && sections[0]?.label && !category ? sections[0] : undefined;
  const count = (
    <p className="browse-count" aria-live="polite">
      {isNarrowed ? `${visible.length} of ${templates.length}` : visible.length}
      <span className={isPhone ? undefined : 'visually-hidden'}> templates</span>
    </p>
  );

  return (
    <main className="browse">
      <nav className="browse-collections" aria-label="Collections" ref={collectionsRef}>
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
        {isPhone ? null : (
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
              {railSearch.trim() === '' ? (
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
        )}

        <div className="browse-main">
          {isPhone ? null : (
            <header className="browse-heading">
              <h1>{title}</h1>
              {count}
              <ViewSwitch view={view} onChange={changeView} />
              {collection ? <p className="browse-blurb">{collection.description}</p> : null}
            </header>
          )}

          <div className="browse-toolbar">
            <div className="browse-search" role="search">
              <SearchIcon size={16} strokeWidth={1.75} aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                aria-label="Search templates"
                placeholder={
                  isPhone ? 'Search templates' : `Search ${plural(scoped.length, 'template')}`
                }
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
            {isPhone ? (
              <FilterSheet
                scope={scope}
                rail={rail}
                total={railPool.length}
                shownCount={visible.length}
                activeCount={
                  [category, component, kind !== 'all', view === 'compact'].filter(Boolean).length
                }
                onReset={() => {
                  onKindChange('all');
                  changeView('visual');
                  window.location.hash = browseHref({collection: collection?.slug});
                }}>
                <div className="filter-field">
                  <span aria-hidden="true">Type</span>
                  <KindSwitch kind={kind} onChange={onKindChange} />
                </div>
                <div className="filter-field">
                  <span aria-hidden="true">View</span>
                  <ViewSwitch view={view} onChange={changeView} />
                </div>
              </FilterSheet>
            ) : (
              <>
                <ComponentFilter scope={scope} />
                <KindSwitch kind={kind} onChange={onKindChange} />
              </>
            )}
          </div>

          {chips.length > 0 ? (
            <div className="browse-chips">
              {chips.map(chip => (
                <button
                  key={chip.name}
                  type="button"
                  className="filter-chip"
                  aria-label={`Remove ${chip.name} filter: ${chip.label}`}
                  onClick={chip.remove}>
                  <span>{chip.label}</span>
                  <XIcon size={13} strokeWidth={2} aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="browse-reset" onClick={reset}>
                Reset
              </button>
            </div>
          ) : null}

          {isPhone ? (
            <div className="browse-status">
              <h1 className={lead ? 'visually-hidden' : undefined}>{title}</h1>
              {lead ? <SectionHeading section={lead} scope={scope} /> : null}
              {count}
            </div>
          ) : null}

          {visible.length === 0 ? (
            <div className="browse-empty">
              <h2>No templates match</h2>
              <p>
                {trimmed !== '' ? `Nothing here mentions “${trimmed}”` : 'Nothing here fits'}
                {collection || category || component !== undefined || kind !== 'all'
                  ? ' with the filters you have on.'
                  : '.'}
              </p>
              <button
                type="button"
                className="site-button site-button-primary"
                onClick={showAll}>
                Show all {templates.length} templates
              </button>
            </div>
          ) : (
            sections.map(section => (
              <section
                key={section.slug}
                className="browse-section"
                data-view={view}
                // Off-screen sections are skipped; this sizes the space they hold.
                style={{'--cards': section.entries.length} as CSSProperties}>
                {section.label && !category && section !== lead ? (
                  <SectionHeading section={section} scope={scope} />
                ) : null}
                <div className="card-grid" data-view={view}>
                  {section.entries.map(template => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      query={searched}
                      component={component}
                      headingLevel={section.label && !category ? 'h3' : 'h2'}
                      view={view}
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
