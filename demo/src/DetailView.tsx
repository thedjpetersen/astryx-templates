import './detail.css';

import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns2Icon,
  ListIcon,
  MaximizeIcon,
  MonitorIcon,
  PanelLeftIcon,
  SearchIcon,
  SmartphoneIcon,
  SquareArrowOutUpRightIcon,
  XIcon,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {RefObject} from 'react';

import {
  categorySlug,
  filterTemplates,
  findCategory,
  groupByCategory,
  scopeTemplates,
} from './catalog';
import type {BrowseScope, KindFilter} from './catalog';
import {findCollection} from './collections';
import {CopyButton} from './CopyButton';
import {cachedHighlight, highlight, warmHighlighter} from './highlight';
import {browseHref, embedPath, REPO_URL} from './routes';
import type {SchemePref} from './scheme';
import {CommandMenu, SchemeToggle, ThemePicker} from './SiteControls';
import {AstryxMark} from './SiteHeader';
import {TemplateFrame} from './TemplateFrame';
import {TemplateInfo} from './TemplateInfo';
import {templates} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';
import type {ThemeId} from './templateThemes';
import {useIsPhone, useMediaQuery} from './useMediaQuery';

type Mode = 'preview' | 'source' | 'info';
type Viewport = 'desktop' | 'split' | 'mobile';

const MODES: ReadonlyArray<{value: Mode; label: string}> = [
  {value: 'preview', label: 'Preview'},
  {value: 'source', label: 'Source'},
  {value: 'info', label: 'Info'},
];

const VIEWPORTS = [
  {value: 'desktop', label: 'Desktop', icon: MonitorIcon},
  {value: 'split', label: 'Split', icon: Columns2Icon},
  {value: 'mobile', label: 'Mobile', icon: SmartphoneIcon},
] as const;

/** Beside a phone there is rarely room for a real desktop window, so it is scaled. */
const SPLIT_DESKTOP_WIDTH = 1280;

const SIDEBAR_KEY = 'astryx-templates:sidebar';

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('input, textarea, select, [contenteditable="true"]') !== null;

/** Where the back link goes: the grid you came from, or this template's category. */
function backTarget(template: TemplateEntry, scope: BrowseScope | null) {
  const own = {
    label: template.category,
    href: browseHref({categorySlug: categorySlug(template.category)}),
  };
  if (!scope || !scopeTemplates(templates, scope).includes(template)) return own;
  const label =
    findCollection(scope.collection)?.label ??
    findCategory(scope.categorySlug)?.label ??
    scope.component ??
    'All templates';
  return {label, href: browseHref(scope)};
}

// ----------------------------------------------------------------- source

const sourceCache = new Map<string, string>();

function SourcePanel({template}: {template: TemplateEntry}) {
  const [source, setSource] = useState(() => sourceCache.get(template.id) ?? null);
  const [html, setHtml] = useState(() => (source === null ? null : cachedHighlight(source)));
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const file = `templates/${template.id}.tsx`;

  useEffect(() => {
    let isStale = false;
    // Warm the highlighter while the file downloads.
    void warmHighlighter().catch(() => {});
    const load = async () => {
      const text = sourceCache.get(template.id) ?? (await template.loadSource());
      sourceCache.set(template.id, text);
      if (isStale) return;
      setSource(text);
      // Plain text is already up, so a highlighter failure costs only color.
      const marked = await highlight(text).catch(() => null);
      if (!isStale) setHtml(marked);
    };
    load().catch(() => {
      if (!isStale) setHasFailed(true);
    });
    return () => {
      isStale = true;
    };
  }, [template, attempt]);

  return (
    <div className="source">
      <div className="source-bar">
        <code>{file}</code>
        <span>{source === null ? '' : `${source.trimEnd().split('\n').length} lines`}</span>
        <a href={`${REPO_URL}/blob/main/${file}`} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <CopyButton
          text={source ?? ''}
          disabled={source === null}
          ariaLabel="Copy the source file"
        />
      </div>
      {hasFailed ? (
        <div className="source-error">
          <p>The source file didn’t load.</p>
          <button
            type="button"
            className="site-button"
            onClick={() => {
              setHasFailed(false);
              setAttempt(n => n + 1);
            }}>
            Try again
          </button>
        </div>
      ) : (
        // Focusable so the arrow keys can scroll it.
        <div className="source-code" tabIndex={0} role="region" aria-label={`Source of ${file}`}>
          {html !== null ? (
            <div dangerouslySetInnerHTML={{__html: html}} />
          ) : (
            <pre>
              <code>{source ?? 'Loading…'}</code>
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- sidebar

interface TemplateListProps {
  list: TemplateEntry[];
  selected: TemplateEntry;
  isGrouped: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

function TemplateList({
  list,
  selected,
  isGrouped,
  query,
  onQueryChange,
  onSelect,
  inputRef,
}: TemplateListProps) {
  const scrollerRef = useRef<HTMLElement>(null);

  // Keep the open template in view as you page through.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const link = scroller?.querySelector('[aria-current="page"]');
    if (!scroller || !link) return;
    const a = link.getBoundingClientRect();
    const b = scroller.getBoundingClientRect();
    if (a.top < b.top + 40 || a.bottom > b.bottom - 40) {
      scroller.scrollTop += a.top - b.top - b.height / 2;
    }
  }, [selected]);

  const groups = isGrouped
    ? groupByCategory(list)
    : [{label: '', slug: 'all', entries: list}];

  return (
    <>
      <div className="list-search" role="search">
        <SearchIcon size={15} strokeWidth={1.75} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          aria-label="Search templates"
          placeholder="Search templates"
          onChange={event => onQueryChange(event.target.value)}
        />
        {query !== '' ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onQueryChange('');
              inputRef.current?.focus();
            }}>
            <XIcon size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <nav className="list-scroller" aria-label="Templates" ref={scrollerRef}>
        {list.length === 0 ? <p>Nothing matches “{query.trim()}”.</p> : null}
        {groups.map(group => (
          <section key={group.slug}>
            {group.label ? <h2>{group.label}</h2> : null}
            {group.entries.map(template => (
              <a
                key={template.id}
                href={`#${template.id}`}
                aria-current={template === selected ? 'page' : undefined}
                onPointerEnter={() => void template.preload().catch(() => {})}
                onClick={onSelect}>
                {template.name}
              </a>
            ))}
          </section>
        ))}
      </nav>
    </>
  );
}

// ------------------------------------------------------------------- page

export interface DetailViewProps {
  template: TemplateEntry;
  /** Set when the URL named a template that does not exist. */
  requestedId?: string;
  scope: BrowseScope | null;
  query: string;
  onQueryChange: (query: string) => void;
  kind: KindFilter;
  recentIds: string[];
  scheme: SchemePref;
  onSchemeChange: (scheme: SchemePref) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

export function DetailView({
  template,
  requestedId,
  scope,
  query,
  onQueryChange,
  kind,
  recentIds,
  scheme,
  onSchemeChange,
  searchInputRef,
}: DetailViewProps) {
  const isPhone = useIsPhone();
  const isWide = useMediaQuery('(min-width: 1200px)');
  const canSplit = useMediaQuery('(min-width: 1280px)');
  const [mode, setMode] = useState<Mode>('preview');
  const [wantedViewport, setViewport] = useState<Viewport>('desktop');
  const viewport = wantedViewport === 'split' && !canSplit ? 'desktop' : wantedViewport;
  // Kept as you page through, so you can see every template in one theme.
  const [theme, setTheme] = useState<ThemeId>('own');
  const [desktopScale, setDesktopScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSidebarWanted, setIsSidebarWanted] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) !== 'closed';
    } catch {
      return true;
    }
  });
  // Split needs the room, so the list steps aside until you ask for it.
  const [isSplitListOpen, setIsSplitListOpen] = useState(false);
  const [isNoticeOpen, setIsNoticeOpen] = useState(true);
  const drawerButtonRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const exitButtonRef = useRef<HTMLButtonElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);

  // Narrow windows get the list as a drawer; wide ones keep it beside the stage.
  const isSplit = viewport === 'split' && mode === 'preview' && !isFullscreen;
  const hasSidebar =
    isWide && (viewport === 'split' && mode === 'preview' ? isSplitListOpen : isSidebarWanted);
  const hasDrawer = !isWide && isDrawerOpen;

  // The list and the pager walk the same set, in the same order as the grid
  // you came from. A template from outside that grid falls back to everything.
  const pool = useMemo(() => {
    const scoped = scope ? scopeTemplates(templates, scope) : templates;
    return scoped.includes(template) ? scoped : templates;
  }, [scope, template]);
  const list = useMemo(() => filterTemplates(pool, kind, query), [pool, kind, query]);
  const isGrouped = query.trim() === '' && !(scope?.collection && pool !== templates);
  const walk = list.includes(template) ? list : pool;
  const index = walk.indexOf(template);
  const previous = walk[index - 1];
  const next = walk[index + 1];
  const back = backTarget(template, scope);

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    drawerButtonRef.current?.focus();
  };

  // Arrow keys page through templates. Keys pressed inside a preview stay in
  // its frame and never get here.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isFullscreen) setIsFullscreen(false);
        else if (hasDrawer) closeDrawer();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (event.target instanceof Element && event.target.closest('.source-code')) return;
      const to =
        event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : undefined;
      if (to) window.location.hash = to.id;
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previous, next, isFullscreen, hasDrawer]);

  // Fetch the neighbors once this template has had a head start.
  useEffect(() => {
    const timer = setTimeout(() => {
      void previous?.preload().catch(() => {});
      void next?.preload().catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [previous, next]);

  useEffect(() => {
    paneRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [template, mode]);

  useEffect(() => setIsNoticeOpen(true), [requestedId]);

  // Focus goes to the way out, and back to the button that opened it.
  const wasFullscreen = useRef(false);
  useEffect(() => {
    if (isFullscreen) exitButtonRef.current?.focus();
    else if (wasFullscreen.current) fullscreenButtonRef.current?.focus();
    wasFullscreen.current = isFullscreen;
  }, [isFullscreen]);

  useEffect(() => {
    if (hasDrawer) drawerCloseRef.current?.focus();
  }, [hasDrawer]);

  // '/' focuses the list's search field, so make sure there is one.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || isTyping(event.target) || searchInputRef.current) return;
      event.preventDefault();
      if (isSplit) setIsSplitListOpen(true);
      else if (isWide) setIsSidebarWanted(true);
      else setIsDrawerOpen(true);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWide, isSplit, searchInputRef]);

  const toggleList = () => {
    if (!isWide) {
      setIsDrawerOpen(open => !open);
      return;
    }
    if (isSplit) {
      setIsSplitListOpen(open => !open);
      return;
    }
    setIsSidebarWanted(wanted => {
      try {
        localStorage.setItem(SIDEBAR_KEY, wanted ? 'closed' : 'open');
      } catch {
        // The choice holds until the page closes.
      }
      return !wanted;
    });
  };

  const modeSwitch = (
    <div className="site-segmented" role="group" aria-label="View">
      {MODES.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={mode === option.value}
          onClick={() => setMode(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );

  const pager = (
    <div className="detail-pager" role="group" aria-label="Previous and next template">
      <a
        href={previous ? `#${previous.id}` : undefined}
        aria-disabled={!previous}
        aria-label={previous ? `Previous: ${previous.name}` : 'No previous template'}
        title={previous?.name}>
        <ChevronLeftIcon size={16} strokeWidth={1.75} aria-hidden="true" />
        {isPhone ? <span>Prev</span> : null}
      </a>
      <span aria-live="polite">
        {index + 1} / {walk.length}
        <span className="visually-hidden">, {template.name}</span>
      </span>
      <a
        href={next ? `#${next.id}` : undefined}
        aria-disabled={!next}
        aria-label={next ? `Next: ${next.name}` : 'No next template'}
        title={next?.name}>
        {isPhone ? <span>Next</span> : null}
        <ChevronRightIcon size={16} strokeWidth={1.75} aria-hidden="true" />
      </a>
    </div>
  );

  const fullscreenButton = (
    <button
      ref={fullscreenButtonRef}
      type="button"
      className="site-icon-button"
      aria-label="Full screen"
      title="Full screen"
      onClick={() => {
        setMode('preview');
        setIsFullscreen(true);
      }}>
      <MaximizeIcon size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );

  const themePicker = (
    <ThemePicker
      value={theme}
      onChange={next => {
        setTheme(next);
        setMode('preview');
      }}
    />
  );

  const templateList = (
    <TemplateList
      list={list}
      selected={template}
      isGrouped={isGrouped}
      query={query}
      onQueryChange={onQueryChange}
      onSelect={() => setIsDrawerOpen(false)}
      inputRef={searchInputRef}
    />
  );

  const listLabel = hasSidebar || hasDrawer ? 'Hide the template list' : 'Show the template list';

  return (
    <div className="detail" data-sidebar={hasSidebar}>
      <header className="detail-bar" inert={isFullscreen || hasDrawer}>
        {isPhone ? (
          <>
            <a
              className="site-icon-button"
              href={back.href}
              aria-label={`Back to ${back.label}`}>
              <ArrowLeftIcon size={20} strokeWidth={1.75} aria-hidden="true" />
            </a>
            <h1 className="detail-title">{template.name}</h1>
            {fullscreenButton}
            <button
              ref={drawerButtonRef}
              type="button"
              className="site-icon-button"
              aria-expanded={hasDrawer}
              aria-label={listLabel}
              onClick={toggleList}>
              <ListIcon size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            {themePicker}
            <SchemeToggle compact value={scheme} onChange={onSchemeChange} />
          </>
        ) : (
          <>
            <div className="detail-bar-start">
              <a className="detail-mark" href="#" aria-label="Astryx Templates home">
                <AstryxMark />
              </a>
              <button
                ref={drawerButtonRef}
                type="button"
                className="site-icon-button"
                aria-expanded={hasSidebar || hasDrawer}
                aria-label={listLabel}
                title={listLabel}
                onClick={toggleList}>
                <PanelLeftIcon size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <a className="detail-back" href={back.href}>
                <ArrowLeftIcon size={15} strokeWidth={1.75} aria-hidden="true" />
                {back.label}
              </a>
              <span className="detail-slash" aria-hidden="true">
                /
              </span>
              <h1 className="detail-title" title={template.name}>
                {template.name}
              </h1>
            </div>
            {modeSwitch}
            <div className="detail-bar-end">
              {pager}
              <div className="site-segmented" role="group" aria-label="Preview width">
                {VIEWPORTS.filter(({value}) => value !== 'split' || canSplit).map(
                  ({value, label, icon: Glyph}) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={viewport === value}
                      title={value === 'split' ? 'Desktop and mobile side by side' : label}
                      onClick={() => {
                        setViewport(value);
                        setMode('preview');
                      }}>
                      <Glyph size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span className="detail-viewport-label">{label}</span>
                    </button>
                  ),
                )}
              </div>
              <div className="detail-tools">
                <a
                  className="site-icon-button detail-embed"
                  href={embedPath(template.id, {theme})}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Embed: open this template on its own in a new tab"
                  title="Embed: open this template on its own in a new tab">
                  <SquareArrowOutUpRightIcon size={16} strokeWidth={1.75} aria-hidden="true" />
                </a>
                {fullscreenButton}
                <CommandMenu
                  compact
                  recentIds={recentIds}
                  onSchemeChange={onSchemeChange}
                  onBeforeOpen={() => setIsDrawerOpen(false)}
                  disabled={isFullscreen}
                />
                {themePicker}
                <SchemeToggle compact value={scheme} onChange={onSchemeChange} />
              </div>
            </div>
          </>
        )}
      </header>

      {isPhone ? (
        <div className="detail-subbar" inert={isFullscreen || hasDrawer}>
          {pager}
          {modeSwitch}
        </div>
      ) : null}

      {requestedId !== undefined && isNoticeOpen ? (
        <div className="detail-notice" role="status">
          <p>
            There’s no template called “{requestedId}”. This is the first one in the catalog.{' '}
            <a href={browseHref()}>Browse all</a>
          </p>
          <button type="button" aria-label="Dismiss" onClick={() => setIsNoticeOpen(false)}>
            <XIcon size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="detail-body">
        {hasSidebar ? (
          <aside className="detail-sidebar" aria-label="Template list" inert={isFullscreen}>
            {templateList}
          </aside>
        ) : null}

        <main className="detail-pane" ref={paneRef} data-mode={mode} inert={hasDrawer}>
          {/* The frame stays mounted behind Source and Info, and through full
              screen, so the template keeps whatever you did in it. */}
          <div
            className="detail-stage"
            data-viewport={isPhone || isFullscreen ? 'fill' : viewport}
            data-fullscreen={isFullscreen}
            hidden={mode !== 'preview'}
            role={isFullscreen ? 'dialog' : undefined}
            aria-modal={isFullscreen || undefined}
            aria-label={isFullscreen ? `${template.name}, full screen` : undefined}>
            {isFullscreen ? (
              <div className="fullscreen-bar">
                <span>{template.name}</span>
                <button
                  ref={exitButtonRef}
                  type="button"
                  onClick={() => setIsFullscreen(false)}>
                  Exit full screen
                  <kbd>Esc</kbd>
                </button>
              </div>
            ) : null}
            <div className="detail-device">
              {isSplit ? (
                <p>
                  <strong>Desktop</strong>
                  {SPLIT_DESKTOP_WIDTH}px
                  {desktopScale < 1 ? `, shown at ${Math.round(desktopScale * 100)}%` : ''}
                </p>
              ) : null}
              <TemplateFrame
                key={template.id}
                id={template.id}
                title={`${template.name} preview`}
                scheme={scheme}
                theme={theme}
                minWidth={isSplit ? SPLIT_DESKTOP_WIDTH : undefined}
                onScale={setDesktopScale}
              />
            </div>
            {isSplit ? (
              <div className="detail-device detail-device-phone">
                <p>
                  <strong>Mobile</strong>
                  390px
                </p>
                <TemplateFrame
                  key={template.id}
                  id={template.id}
                  title={`${template.name} on a phone`}
                  scheme={scheme}
                  theme={theme}
                />
              </div>
            ) : null}
          </div>
          {mode === 'source' ? <SourcePanel key={template.id} template={template} /> : null}
          {mode === 'info' ? <TemplateInfo template={template} /> : null}
        </main>
      </div>

      {hasDrawer ? (
        <div
          className="detail-drawer-backdrop"
          onPointerDown={event => {
            if (event.target === event.currentTarget) closeDrawer();
          }}>
          <div
            className="detail-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="All templates">
            <div className="detail-drawer-head">
              <h2>Templates</h2>
              <button
                ref={drawerCloseRef}
                type="button"
                className="site-icon-button"
                aria-label="Close"
                onClick={closeDrawer}>
                <XIcon size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            {templateList}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default DetailView;
