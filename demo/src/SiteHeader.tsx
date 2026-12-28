import type {ReactNode} from 'react';

import {browseHref, docsHref, REPO_URL} from './routes';

export function AstryxMark({className}: {className?: string}) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M11.2002 0C14.7347 0.000105757 17.6 2.8654 17.6001 6.3999V11.2002C17.6002 12.3047 18.4956 13.2002 19.6001 13.2002H20.3999C21.5044 13.2002 22.3998 12.3047 22.3999 11.2002V6.3999C22.4 2.8654 25.2653 0.000106275 28.7998 0H37.6001C38.9255 5.15369e-05 39.9999 1.07451 40 2.3999V11.2002C39.9999 14.7347 37.1346 17.6 33.6001 17.6001H28.7998C27.6953 17.6002 26.7998 18.4956 26.7998 19.6001V20.3999C26.7998 21.5044 27.6953 22.3998 28.7998 22.3999H33.6001C37.1346 22.4 39.9999 25.2653 40 28.7998V37.6001C40 38.9255 38.9255 39.9999 37.6001 40H28.7998C25.2653 39.9999 22.3999 37.1346 22.3999 33.6001V28.7998C22.3998 27.6953 21.5044 26.7998 20.3999 26.7998H19.6001C18.4956 26.7998 17.6002 27.6953 17.6001 28.7998V33.6001C17.6001 37.1346 14.7347 39.9999 11.2002 40H2.39991C1.07449 39.9999 3.97232e-05 38.9255 0 37.6001V28.7998C0.000118127 25.2653 2.86539 22.4 6.3999 22.3999H11.2002C12.3047 22.3998 13.2002 21.5044 13.2002 20.3999V19.6001C13.2002 18.4956 12.3047 17.6002 11.2002 17.6001H6.3999C2.86538 17.6 9.39063e-05 14.7347 0 11.2002V2.3999C6.46793e-05 1.07451 1.07451 5.28641e-05 2.39991 0H11.2002Z" />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

interface SiteHeaderProps {
  active: 'home' | 'browse' | 'docs';
  /** Search and theme controls. */
  children: ReactNode;
}

export function SiteHeader({active, children}: SiteHeaderProps) {
  const tabs = [
    {id: 'home', label: 'Home', href: '#'},
    {id: 'browse', label: 'Browse', href: browseHref()},
    {id: 'docs', label: 'Docs', href: docsHref()},
  ] as const;

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="site-brand" href="#" aria-label="Astryx Templates home">
          <AstryxMark />
          <span>Astryx Templates</span>
        </a>
        <nav className="site-tabs" aria-label="Main">
          {tabs.map(tab => (
            <a key={tab.id} href={tab.href} aria-current={tab.id === active ? 'page' : undefined}>
              {tab.label}
            </a>
          ))}
          <a className="site-tab-github" href={REPO_URL} target="_blank" rel="noreferrer">
            <GitHubMark />
            GitHub
          </a>
        </nav>
        <div className="site-tools">{children}</div>
      </div>
    </header>
  );
}

export function SiteFooter({total}: {total: number}) {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <p>
          <AstryxMark />
          {total} templates, MIT licensed.
        </p>
        <nav aria-label="Footer">
          <a href={browseHref()}>Browse</a>
          <a href={docsHref()}>Docs</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <button type="button" onClick={() => window.scrollTo({top: 0})}>
            Back to top
          </button>
        </nav>
      </div>
    </footer>
  );
}
