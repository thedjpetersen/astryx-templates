import './cards.css';

import {startTransition, useEffect, useRef, useState} from 'react';

import {BrowseView} from './BrowseView';
import type {BrowseScope, KindFilter} from './catalog';
import {DetailView} from './DetailView';
import {DocsView} from './DocsView';
import {DOC_SECTIONS} from './docsSections';
import {LandingPage} from './LandingPage';
import {parseRoute} from './routes';
import type {Route} from './routes';
import {applyScheme, readScheme, saveScheme} from './scheme';
import type {SchemePref} from './scheme';
import {CommandMenu, SchemeToggle, useHiddenFeedbackLauncher} from './SiteControls';
import {SiteFooter, SiteHeader} from './SiteHeader';
import {templates, templatesById} from './templateRegistry';
import {SchemeContext, useResolvedScheme} from './Thumb';

const RECENT_KEY = 'astryx-templates:recent';

function readRecentIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function titleFor(route: Route): string {
  const site = 'Astryx Templates';
  if (route.view === 'detail') return `${templatesById.get(route.templateId)?.name} · ${site}`;
  if (route.view === 'browse') return `Browse · ${site}`;
  if (route.view === 'docs') {
    return `${DOC_SECTIONS.find(s => s.id === route.section)?.title} · ${site} docs`;
  }
  return site;
}

export function GalleryApp() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const [query, setQuery] = useState(
    () => new URLSearchParams(window.location.search).get('q') ?? '',
  );
  const [kind, setKind] = useState<KindFilter>('all');
  // The last grid you looked at. The detail page pages through it and its back
  // link returns to it.
  const [scope, setScope] = useState<BrowseScope | null>(() =>
    route.view === 'browse' ? route : null,
  );
  const [scheme, setScheme] = useState<SchemePref>(readScheme);
  const resolvedScheme = useResolvedScheme(scheme);
  const [recentIds, setRecentIds] = useState(readRecentIds);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // A transition keeps the current page up while the next one renders.
    const onHashChange = () => {
      const next = parseRoute(window.location.hash);
      startTransition(() => {
        setRoute(next);
        if (next.view === 'browse') setScope(next);
      });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    document.title = titleFor(route);
  }, [route]);

  // An unknown id shows the first template; make the address bar agree.
  // replaceState fires no hashchange, so this cannot loop.
  useEffect(() => {
    if (route.view === 'detail' && route.requestedId !== undefined) {
      history.replaceState(null, '', `#${route.templateId}`);
    }
  }, [route]);

  const detailId = route.view === 'detail' ? route.templateId : null;
  useEffect(() => {
    if (detailId === null) return;
    setRecentIds(previous => {
      if (previous[0] === detailId) return previous;
      const next = [detailId, ...previous.filter(id => id !== detailId)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Recents still work for this visit.
      }
      return next;
    });
  }, [detailId]);

  // '/' goes to the search field on the page you are on.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.closest('input, textarea, select, [contenteditable="true"]');
      if (event.key !== '/' || isTyping || event.metaKey || event.ctrlKey) return;
      if (!searchRef.current) return;
      event.preventDefault();
      searchRef.current.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useHiddenFeedbackLauncher(route.view);

  const changeScheme = (next: SchemePref) => {
    setScheme(next);
    applyScheme(next);
    saveScheme(next);
  };

  if (route.view === 'detail') {
    return (
      <SchemeContext value={resolvedScheme}>
        <DetailView
          template={templatesById.get(route.templateId) ?? templates[0]}
          requestedId={route.requestedId}
          scope={scope}
          query={query}
          onQueryChange={setQuery}
          kind={kind}
          recentIds={recentIds}
          scheme={scheme}
          onSchemeChange={changeScheme}
          searchInputRef={searchRef}
        />
      </SchemeContext>
    );
  }

  return (
    <SchemeContext value={resolvedScheme}>
      <div className="site">
        <SiteHeader active={route.view === 'landing' ? 'home' : route.view}>
          <CommandMenu recentIds={recentIds} onSchemeChange={changeScheme} />
          <SchemeToggle value={scheme} onChange={changeScheme} />
        </SiteHeader>
        {route.view === 'landing' ? (
          <LandingPage
            query={query}
            onQueryChange={setQuery}
            searchInputRef={searchRef}
            recentIds={recentIds}
            scheme={scheme}
          />
        ) : route.view === 'browse' ? (
          <BrowseView
            scope={route}
            query={query}
            onQueryChange={setQuery}
            kind={kind}
            onKindChange={setKind}
            searchInputRef={searchRef}
          />
        ) : (
          <DocsView
            section={route.section}
            anchor={route.anchor}
            scheme={scheme}
            searchInputRef={searchRef}
          />
        )}
        <SiteFooter total={templates.length} />
      </div>
    </SchemeContext>
  );
}
