import {
  ArrowRightIcon,
  BookOpenIcon,
  ComponentIcon,
  ContrastIcon,
  LayoutTemplateIcon,
  MessageSquareIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  type LucideIcon,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

import {componentIndex, searchTemplates} from './catalog';
import {collections} from './collections';
import {DOC_SECTIONS} from './docsSections';
import {browseHref, docsHref, templateHref} from './routes';
import {SCHEMES} from './scheme';
import type {SchemePref} from './scheme';
import {templates, templatesById} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';

// ------------------------------------------------------------------ theme

const SCHEME_ICONS: Record<SchemePref, LucideIcon> = {
  system: ContrastIcon,
  light: SunIcon,
  dark: MoonIcon,
};

interface SchemeToggleProps {
  value: SchemePref;
  onChange: (next: SchemePref) => void;
}

/** Three icons on a desktop; one button that steps through them on a phone. */
export function SchemeToggle({value, onChange}: SchemeToggleProps) {
  const next = SCHEMES[(SCHEMES.indexOf(value) + 1) % SCHEMES.length];
  const Current = SCHEME_ICONS[value];
  return (
    <>
      <div className="site-segmented scheme-toggle" role="group" aria-label="Theme">
        {SCHEMES.map(option => {
          const Glyph = SCHEME_ICONS[option];
          return (
            <button
              key={option}
              type="button"
              aria-pressed={value === option}
              aria-label={`${option} theme`}
              title={`${option[0].toUpperCase()}${option.slice(1)} theme`}
              onClick={() => onChange(option)}>
              <Glyph size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="site-icon-button scheme-cycle"
        aria-label={`Theme: ${value}. Switch to ${next}.`}
        onClick={() => onChange(next)}>
        <Current size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </>
  );
}

// --------------------------------------------------------------- feedback

const feedback = (action: 'open' | 'show' | 'hide') =>
  window.dispatchEvent(new CustomEvent(`stitch-feedback:${action}`));

/**
 * The feedback widget brings its own launcher, pinned to a corner over the
 * page. Keep that launcher hidden; the command menu opens the form instead.
 */
export function useHiddenFeedbackLauncher(routeKey: string) {
  useEffect(() => {
    const hide = () => feedback('hide');
    hide();
    // The widget script is async and may not be listening yet.
    window.addEventListener('load', hide);
    const late = setTimeout(hide, 2500);
    return () => {
      window.removeEventListener('load', hide);
      clearTimeout(late);
    };
  }, [routeKey]);
}

// ----------------------------------------------------------- command menu

interface Command {
  id: string;
  label: string;
  description: string;
  meta: string;
  icon: LucideIcon;
  run: () => void;
  template?: TemplateEntry;
}

const go = (href: string) => () => {
  window.location.hash = href;
};

function templateCommand(template: TemplateEntry): Command {
  return {
    id: `template-${template.id}`,
    label: template.name,
    description: template.description,
    meta: template.category,
    icon: LayoutTemplateIcon,
    run: go(templateHref(template.id)),
    template,
  };
}

const NAVIGATION: Array<Command & {keywords: string}> = [
  {
    id: 'browse',
    label: 'Browse all templates',
    description: 'Open the full catalog',
    meta: 'Go to',
    keywords: 'catalog all pages blocks',
    icon: ArrowRightIcon,
    run: go(browseHref()),
  },
  ...collections.map(collection => ({
    id: `collection-${collection.slug}`,
    label: collection.title,
    description: collection.description,
    meta: `${collection.entries.length} templates`,
    keywords: `collection ${collection.label}`,
    icon: collection.icon,
    run: go(browseHref({collection: collection.slug})),
  })),
  ...DOC_SECTIONS.map(section => ({
    id: `docs-${section.id}`,
    label: section.title,
    description: section.summary,
    meta: 'Docs',
    keywords: 'docs documentation guide help',
    icon: BookOpenIcon,
    run: go(docsHref(section.id)),
  })),
  {
    id: 'home',
    label: 'Go home',
    description: 'Back to the landing page',
    meta: 'Go to',
    keywords: 'landing start',
    icon: ArrowRightIcon,
    run: go('#'),
  },
  {
    id: 'feedback',
    label: 'Send feedback',
    description: 'Report a problem or suggest a template',
    meta: 'Action',
    keywords: 'report issue bug idea stitchdash',
    icon: MessageSquareIcon,
    run: () => {
      feedback('show');
      feedback('open');
    },
  },
];

const isApple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);

interface CommandMenuProps {
  recentIds: string[];
  onSchemeChange: (scheme: SchemePref) => void;
  onBeforeOpen?: () => void;
  disabled?: boolean;
  /** Icon only, for the crowded detail bar. */
  compact?: boolean;
}

export function CommandMenu({
  recentIds,
  onSchemeChange,
  onBeforeOpen,
  disabled = false,
  compact = false,
}: CommandMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const open = () => {
    if (disabled) return;
    onBeforeOpen?.();
    setQuery('');
    setActiveIndex(0);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);

  const results = useMemo<Command[]>(() => {
    const wanted = query.trim().toLowerCase();
    if (wanted === '') {
      const recent = recentIds
        .map(id => templatesById.get(id))
        .filter(template => template !== undefined)
        .slice(0, 4)
        .map(templateCommand);
      return [...recent, ...NAVIGATION];
    }

    const themes = SCHEMES.filter(scheme => `${scheme} theme`.includes(wanted)).map(
      (scheme): Command => ({
        id: `theme-${scheme}`,
        label: `Use the ${scheme} theme`,
        description: 'Applies to the site and every preview',
        meta: 'Theme',
        icon: SCHEME_ICONS[scheme],
        run: () => onSchemeChange(scheme),
      }),
    );
    const pages = NAVIGATION.filter(command =>
      `${command.label} ${command.keywords}`.toLowerCase().includes(wanted),
    );
    const components = componentIndex
      .filter(usage => usage.name.toLowerCase().includes(wanted))
      .slice(0, 3)
      .map(
        (usage): Command => ({
          id: `component-${usage.name}`,
          label: usage.name,
          description: 'Browse the templates that use this component',
          meta: `${usage.count} ${usage.count === 1 ? 'template' : 'templates'}`,
          icon: ComponentIcon,
          run: go(browseHref({component: usage.name})),
        }),
      );
    const found = searchTemplates(templates, wanted);
    return [
      ...themes,
      ...pages.slice(0, 4),
      ...components,
      ...found.slice(0, 12).map(templateCommand),
    ];
  }, [onSchemeChange, query, recentIds]);

  useEffect(() => setActiveIndex(0), [query]);

  useEffect(() => {
    if (disabled) setIsOpen(false);
  }, [disabled]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (disabled || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (isOpen) close();
      else open();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // While the menu is up the page behind it is inert and cannot scroll.
  useEffect(() => {
    if (!isOpen) return;
    const root = document.getElementById('root');
    const returnTo = document.activeElement;
    const overflow = document.body.style.overflow;
    if (root) root.inert = true;
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();
    return () => {
      if (root) root.inert = false;
      document.body.style.overflow = overflow;
      if (returnTo instanceof HTMLElement && returnTo !== document.body) returnTo.focus();
      else triggerRef.current?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({block: 'nearest'});
  }, [activeIndex, results]);

  const run = (command: Command) => {
    close();
    command.run();
  };

  const onDialogKeyDown = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (step !== 0 && results.length > 0) {
      event.preventDefault();
      setActiveIndex(index => (index + step + results.length) % results.length);
    } else if (event.key === 'Enter' && event.target === inputRef.current) {
      event.preventDefault();
      if (results[activeIndex]) run(results[activeIndex]);
    } else if (event.key === 'Tab') {
      // The options are reached with the arrow keys, so only the field and the
      // close button take focus.
      const stops = dialogRef.current?.querySelectorAll<HTMLElement>('input, .command-close');
      if (!stops) return;
      event.preventDefault();
      (document.activeElement === stops[0] ? stops[1] : stops[0]).focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={compact ? 'site-icon-button command-trigger' : 'command-trigger'}
        aria-label="Search templates and docs"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-keyshortcuts="Meta+K Control+K"
        title={compact ? `Search (${isApple ? '⌘K' : 'Ctrl K'})` : undefined}
        onClick={open}>
        <SearchIcon size={compact ? 16 : 15} strokeWidth={1.75} aria-hidden="true" />
        {compact ? null : <span className="command-trigger-label">Search</span>}
        <kbd>{isApple ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      {isOpen
        ? createPortal(
            <div
              className="command-backdrop"
              onMouseDown={event => {
                if (event.target === event.currentTarget) close();
              }}>
              <div
                ref={dialogRef}
                className="command-dialog"
                role="dialog"
                aria-modal="true"
                aria-label="Search templates and docs"
                onKeyDown={onDialogKeyDown}>
                <div className="command-search">
                  <SearchIcon size={18} strokeWidth={1.75} aria-hidden="true" />
                  <input
                    ref={inputRef}
                    type="search"
                    role="combobox"
                    aria-label="Search templates, components and docs"
                    aria-expanded="true"
                    aria-controls="command-results"
                    aria-autocomplete="list"
                    aria-activedescendant={
                      results[activeIndex] ? `command-${results[activeIndex].id}` : undefined
                    }
                    value={query}
                    placeholder="Search templates, components and docs"
                    onChange={event => setQuery(event.target.value)}
                  />
                  <button type="button" className="command-close" onClick={close}>
                    <span className="command-close-key">Esc</span>
                    <span className="command-close-word">Close</span>
                  </button>
                </div>
                <div
                  ref={listRef}
                  id="command-results"
                  className="command-results"
                  role="listbox"
                  aria-label="Results">
                  {results.length === 0 ? (
                    <p className="command-empty">Nothing matches “{query.trim()}”.</p>
                  ) : (
                    results.map((result, index) => {
                      const Glyph = result.icon;
                      return (
                        <button
                          key={result.id}
                          id={`command-${result.id}`}
                          type="button"
                          role="option"
                          tabIndex={-1}
                          aria-selected={index === activeIndex}
                          className="command-result"
                          onPointerMove={() => {
                            if (index === activeIndex) return;
                            setActiveIndex(index);
                            void result.template?.preload().catch(() => {});
                          }}
                          onClick={() => run(result)}>
                          <Glyph size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span className="command-result-copy">
                            <strong>{result.label}</strong>
                            <small>{result.description}</small>
                          </span>
                          <span className="command-result-meta">{result.meta}</span>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="command-footer" aria-hidden="true">
                  <span><kbd>↑</kbd><kbd>↓</kbd> Move</span>
                  <span><kbd>↵</kbd> Open</span>
                  <span><kbd>Esc</kbd> Close</span>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
