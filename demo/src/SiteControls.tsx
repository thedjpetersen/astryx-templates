import {
  BookOpenIcon,
  ComponentIcon,
  ContrastIcon,
  HouseIcon,
  LayoutGridIcon,
  LayoutTemplateIcon,
  MessageSquareIcon,
  MoonIcon,
  PaletteIcon,
  SearchIcon,
  SunIcon,
  type LucideIcon,
} from 'lucide-react';
import {Fragment, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

import {componentIndex, searchTemplates} from './catalog';
import {collections} from './collections';
import {CommandInspector} from './CommandInspector';
import type {Command} from './CommandInspector';
import {DOC_SECTIONS} from './docsSections';
import {browseHref, docsHref, templateHref} from './routes';
import {SCHEMES} from './scheme';
import type {SchemePref} from './scheme';
import {templates, templatesById} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';
import {isThemeId, THEMES} from './templateThemes';
import type {ThemeId} from './templateThemes';
import {ThumbImage} from './Thumb';
import {useMediaQuery} from './useMediaQuery';

// ------------------------------------------------------------------ theme

const SCHEME_ICONS: Record<SchemePref, LucideIcon> = {
  system: ContrastIcon,
  light: SunIcon,
  dark: MoonIcon,
};

interface SchemeToggleProps {
  value: SchemePref;
  onChange: (next: SchemePref) => void;
  /** One button at every size, for the crowded detail bar. */
  compact?: boolean;
}

/** Three icons on a desktop; one button that steps through them on a phone. */
export function SchemeToggle({value, onChange, compact = false}: SchemeToggleProps) {
  const next = SCHEMES[(SCHEMES.indexOf(value) + 1) % SCHEMES.length];
  const Current = SCHEME_ICONS[value];
  const label = `Theme: ${value}. Switch to ${next}.`;
  return (
    <>
      {compact ? null : (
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
      )}
      <button
        type="button"
        className={compact ? 'site-icon-button' : 'site-icon-button scheme-cycle'}
        aria-label={label}
        title={label}
        onClick={() => onChange(next)}>
        <Current size={compact ? 16 : 18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </>
  );
}

interface ThemePickerProps {
  value: ThemeId;
  onChange: (next: ThemeId) => void;
}

/** Which Astryx theme the preview wears. A native select under an icon, so a phone gets its own picker. */
export function ThemePicker({value, onChange}: ThemePickerProps) {
  const label = THEMES.find(theme => theme.id === value)?.label;
  return (
    <span
      className="site-icon-button theme-picker"
      data-active={value !== 'own'}
      title={`Preview theme: ${label}`}>
      <PaletteIcon size={16} strokeWidth={1.75} aria-hidden="true" />
      <select
        aria-label="Preview theme"
        value={value}
        onChange={event => {
          if (isThemeId(event.target.value)) onChange(event.target.value);
        }}>
        {THEMES.map(theme => (
          <option key={theme.id} value={theme.id}>
            {theme.label}
          </option>
        ))}
      </select>
    </span>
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

const go = (href: string) => () => {
  window.location.hash = href;
};

const templateCommand = (group: string) => (template: TemplateEntry): Command => {
  return {
    id: `template-${template.id}`,
    group,
    label: template.name,
    description: template.description,
    meta: template.category,
    icon: LayoutTemplateIcon,
    run: go(templateHref(template.id)),
    template,
  };
};

const schemeCommand = (scheme: SchemePref, onChange: (scheme: SchemePref) => void): Command => ({
  id: `theme-${scheme}`,
  group: 'Theme',
  label: `Use the ${scheme} theme`,
  description:
    scheme === 'system'
      ? 'Follows your device, and changes when it does.'
      : `Shows this site, every picture and every live preview in ${scheme}.`,
  meta: 'Theme',
  icon: SCHEME_ICONS[scheme],
  run: () => onChange(scheme),
  scheme,
});

/** Shown before you type, until you have opened a few templates. */
const SUGGESTED = [
  'storefront-browse',
  'dashboard-executive-summary',
  'mobile-store-aisle-finder',
  'venue-seat-picker',
];

const NAVIGATION: Array<Command & {keywords: string}> = [
  {
    id: 'browse',
    group: 'Browse',
    label: 'Browse all templates',
    description: 'The full catalog, by category, with search and component filters.',
    meta: `${templates.length} templates`,
    keywords: 'catalog all pages blocks',
    icon: LayoutGridIcon,
    run: go(browseHref()),
    samples: ['storefront-browse', 'venue-seat-picker', 'ai-chat-artifact']
      .map(id => templatesById.get(id))
      .filter(template => template !== undefined),
  },
  ...collections.map(collection => ({
    id: `collection-${collection.slug}`,
    group: 'Browse',
    label: collection.title,
    description: collection.description,
    meta: `${collection.entries.length} templates`,
    keywords: `collection ${collection.label}`,
    icon: collection.icon,
    run: go(browseHref({collection: collection.slug})),
    samples: collection.entries,
  })),
  ...DOC_SECTIONS.map(section => ({
    id: `docs-${section.id}`,
    group: 'Docs',
    label: section.title,
    description: section.summary,
    meta: 'Docs',
    keywords: 'docs documentation guide help',
    icon: BookOpenIcon,
    run: go(docsHref(section.id)),
    contents: section.headings.map(heading => heading.title),
  })),
  {
    id: 'home',
    group: 'More',
    label: 'Go home',
    description: 'Back to the landing page.',
    meta: 'Go to',
    keywords: 'landing start',
    icon: HouseIcon,
    run: go('#'),
  },
  {
    id: 'feedback',
    group: 'More',
    label: 'Send feedback',
    description: 'Report a problem or suggest a template.',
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
  const isSplit = useMediaQuery('(min-width: 760px)');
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
        .map(templateCommand('Recent'));
      const suggested = SUGGESTED.map(id => templatesById.get(id))
        .filter(template => template !== undefined)
        .filter(template => !recentIds.slice(0, 4).includes(template.id))
        .slice(0, 4 - recent.length)
        .map(templateCommand('Suggested'));
      return [
        ...recent,
        ...suggested,
        ...NAVIGATION.filter(command => command.group !== 'More'),
        ...SCHEMES.map(scheme => schemeCommand(scheme, onSchemeChange)),
        ...NAVIGATION.filter(command => command.group === 'More'),
      ];
    }

    const themes = SCHEMES.filter(scheme =>
      `use the ${scheme} theme mode`.includes(wanted),
    ).map(scheme => schemeCommand(scheme, onSchemeChange));
    const pages = NAVIGATION.filter(command =>
      `${command.label} ${command.keywords}`.toLowerCase().includes(wanted),
    );
    const components = componentIndex
      .filter(usage => usage.name.toLowerCase().includes(wanted))
      .slice(0, 3)
      .map(
        (usage): Command => ({
          id: `component-${usage.name}`,
          group: 'Components',
          label: usage.name,
          description: `Browse the templates that use ${usage.name}.`,
          meta: `${usage.count} ${usage.count === 1 ? 'template' : 'templates'}`,
          icon: ComponentIcon,
          run: go(browseHref({component: usage.name})),
          samples: usage.entries,
        }),
      );
    const found = searchTemplates(templates, wanted);
    return [
      ...themes,
      ...pages.slice(0, 4),
      ...components,
      ...found.slice(0, 20).map(templateCommand('Templates')),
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
      // buttons outside the list take focus.
      const stops = [
        ...(dialogRef.current?.querySelectorAll<HTMLElement>(
          'input, .command-close, .command-inspector button',
        ) ?? []),
      ];
      const at = stops.findIndex(stop => stop === document.activeElement);
      event.preventDefault();
      stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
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
        {compact ? null : <kbd>{isApple ? '⌘K' : 'Ctrl K'}</kbd>}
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
                <div className="command-body">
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
                          <Fragment key={result.id}>
                            {result.group === results[index - 1]?.group ? null : (
                              <div className="command-group" role="presentation">
                                {result.group}
                              </div>
                            )}
                            <button
                              id={`command-${result.id}`}
                              type="button"
                              role="option"
                              tabIndex={-1}
                              aria-selected={index === activeIndex}
                              className="command-result"
                              data-kind={result.template ? 'template' : 'action'}
                              onPointerMove={() => {
                                if (index === activeIndex) return;
                                setActiveIndex(index);
                                void result.template?.preload().catch(() => {});
                              }}
                              onClick={() => run(result)}>
                              <span className="command-result-icon">
                                {result.template ? (
                                  <ThumbImage template={result.template} />
                                ) : (
                                  <Glyph size={16} strokeWidth={1.75} aria-hidden="true" />
                                )}
                              </span>
                              <span className="command-result-text">
                                <span className="command-result-label">{result.label}</span>
                                <span className="command-result-meta">{result.meta}</span>
                              </span>
                            </button>
                          </Fragment>
                        );
                      })
                    )}
                  </div>
                  {isSplit && results[activeIndex] ? (
                    <CommandInspector command={results[activeIndex]} />
                  ) : null}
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
