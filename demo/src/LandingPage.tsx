import './landing.css';

import {ArrowRightIcon, SearchIcon, XIcon} from 'lucide-react';
import {useContext, useEffect, useId, useMemo, useState} from 'react';
import type {RefObject} from 'react';

import {categories, cliCommand, componentIndex, searchTemplates} from './catalog';
import {collections} from './collections';
import {CommandLine} from './CopyButton';
import {browseHref, docsHref, templateHref} from './routes';
import type {SchemePref} from './scheme';
import {LivePreview} from './TemplateFrame';
import {templates, templatesById} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';
import {SchemeContext, Thumb, ThumbCollage, ThumbImage, thumbUrl} from './Thumb';
import {useIsPhone} from './useMediaQuery';

const FEATURED_IDS = [
  'smb-plant-flower-shop',
  'smb-omnichannel-business-hub',
  'storefront-browse',
  'smb-home-renovation-contractor',
  'invoice-builder',
  'venue-seat-picker',
];

/** A desktop screen and a phone screen, each with the name of the product on it. */
type Screen = [id: string, product: string];

const HERO_PAIRS: Array<{label: string; desktop: Screen; phone: Screen}> = [
  {
    label: 'SMB Websites',
    desktop: ['smb-plant-flower-shop', 'fern & sill'],
    phone: ['mobile-store-aisle-finder', 'Weeknight Run'],
  },
  {
    label: 'Ecommerce',
    desktop: ['product-detail-gallery', 'Tarn Fieldwatch'],
    phone: ['mobile-resale-listing-composer', 'Resale Composer'],
  },
  {
    label: 'Small Business',
    desktop: ['smb-omnichannel-business-hub', "Paloma's Cakes"],
    phone: ['mobile-tip-pool-split', 'Splitshift'],
  },
  {
    label: 'Dashboards',
    desktop: ['dashboard-executive-summary', 'Executive Summary'],
    phone: ['mobile-subscription-audit', 'Prune'],
  },
  {
    label: 'Interactive',
    desktop: ['venue-seat-picker', 'Venue Seat Map'],
    phone: ['mobile-parking-spot-memory', 'Pinbay'],
  },
];

const SUGGESTION_COUNT = 6;

/** Categories shown with a picture; the rest are a plain list. */
const PICTURED_CATEGORIES = 8;

const LANDING_COLLECTIONS = collections
  .filter(c => c.slug !== 'marketing')
  .slice(0, 6);

const isTemplate = (entry: TemplateEntry | undefined): entry is TemplateEntry =>
  entry !== undefined;

interface HeroSearchProps {
  query: string;
  onQueryChange: (query: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

/** Type to see the best six; Enter opens the highlighted one, or every match in Browse. */
function HeroSearch({query, onQueryChange, inputRef}: HeroSearchProps) {
  const listId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const trimmed = query.trim();
  const matches = useMemo(
    () => (trimmed ? searchTemplates(templates, trimmed) : []),
    [trimmed],
  );
  const shown = matches.slice(0, SUGGESTION_COUNT);
  const isOpen = isFocused && trimmed !== '';

  const change = (next: string) => {
    onQueryChange(next);
    setActive(-1);
  };

  return (
    <div
      className="hero-search"
      role="search"
      onFocus={() => setIsFocused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsFocused(false);
      }}>
      <SearchIcon className="hero-search-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        value={query}
        aria-label="Search templates"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        placeholder="Try checkout or BottomSheet"
        onChange={event => change(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' && shown.length > 0) {
            event.preventDefault();
            setActive(index => (index + 1) % shown.length);
          } else if (event.key === 'ArrowUp' && shown.length > 0) {
            event.preventDefault();
            setActive(index => (index <= 0 ? shown.length : index) - 1);
          } else if (event.key === 'Escape') {
            if (trimmed) change('');
            else event.currentTarget.blur();
          } else if (event.key === 'Enter') {
            const picked = shown[active];
            window.location.hash = picked ? templateHref(picked.id) : browseHref();
          }
        }}
      />
      {query === '' ? (
        <kbd aria-hidden="true">/</kbd>
      ) : (
        <button
          type="button"
          className="hero-search-clear"
          aria-label="Clear search"
          onClick={() => {
            change('');
            inputRef.current?.focus();
          }}>
          <XIcon size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
      {isOpen ? (
        <div className="hero-suggestions">
          {shown.length === 0 ? (
            <p className="hero-suggestions-empty">Nothing matches “{trimmed}”.</p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Best matches">
              {shown.map((template, index) => (
                <li
                  key={template.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}>
                  <a
                    href={templateHref(template.id)}
                    tabIndex={-1}
                    onPointerEnter={() => void template.preload().catch(() => {})}>
                    <strong>{template.name}</strong>
                    <span>{template.description}</span>
                    <em>{template.category}</em>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {matches.length > shown.length ? (
            <a className="hero-suggestions-all" href={browseHref()}>
              See all {matches.length} matches
              <ArrowRightIcon size={14} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------- hero

interface HeroScreenProps {
  screen: Screen;
  device: 'desktop' | 'phone';
  scheme: SchemePref;
  isLive: boolean;
}

function HeroScreen({screen: [id, product], device, scheme, isLive}: HeroScreenProps) {
  const template = templatesById.get(id);
  if (!template) return null;
  const [width, height] = device === 'phone' ? [390, 700] : [1280, 800];
  return (
    <a className={`hero-device hero-${device}`} href={templateHref(id)}>
      <LivePreview
        key={id}
        template={template}
        scheme={scheme}
        width={width}
        height={height}
        isLive={isLive}
      />
      <span className="hero-open">
        Open {product}
        <ArrowRightIcon size={14} strokeWidth={2} aria-hidden="true" />
      </span>
    </a>
  );
}

/** Real screens in a browser and a phone, with a switch between five pairs of them. */
function HeroShowcase({scheme}: {scheme: SchemePref}) {
  const isPhone = useIsPhone();
  const shownScheme = useContext(SchemeContext);
  const [active, setActive] = useState(0);
  const pair = HERO_PAIRS[active];

  // Fetch the other pairs' pictures once the page is up, so a switch is instant.
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const {desktop, phone} of HERO_PAIRS) {
        new Image().src = thumbUrl(desktop[0], shownScheme);
        new Image().src = thumbUrl(phone[0], shownScheme);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [shownScheme]);

  return (
    <div className="hero-art">
      <div className="hero-stage">
        <HeroScreen screen={pair.desktop} device="desktop" scheme={scheme} isLive={!isPhone} />
        <HeroScreen screen={pair.phone} device="phone" scheme={scheme} isLive={!isPhone} />
      </div>
      <div className="hero-switch" role="group" aria-label="Example screens">
        {HERO_PAIRS.map(({label}, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={index === active}
            onClick={() => setActive(index)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------- page

export interface LandingPageProps {
  query: string;
  onQueryChange: (query: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  recentIds: string[];
  scheme: SchemePref;
}

export function LandingPage({
  query,
  onQueryChange,
  searchInputRef,
  recentIds,
  scheme,
}: LandingPageProps) {
  const isPhone = useIsPhone();
  const total = templates.length;

  const featured = FEATURED_IDS.map(id => templatesById.get(id)).filter(isTemplate);
  const recent = recentIds.map(id => templatesById.get(id)).filter(isTemplate).slice(0, 5);
  const byCount = useMemo(
    () => [...categories].sort((a, b) => b.entries.length - a.entries.length),
    [],
  );

  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-eyebrow">Rebuilt with Opus on Astryx 0.7.5</p>
          <h1>
            <span>{total} React templates. </span>
            <span>{categories.length} categories. </span>
            <span>One design system.</span>
          </h1>
          <p className="hero-lede">
            Finished screens with working state, in light and dark, on desktop and phone. Try one
            live, then copy a single file into your app.
          </p>
          <HeroSearch query={query} onQueryChange={onQueryChange} inputRef={searchInputRef} />
          <div className="hero-actions">
            <a className="site-button site-button-primary" href={browseHref()}>
              Browse all {total} templates
            </a>
            <a className="site-button hero-docs" href={docsHref()}>
              Read the docs
              <ArrowRightIcon size={15} strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
        </div>
        <HeroShowcase scheme={scheme} />
      </section>

      {recent.length > 0 ? (
        <section className="landing-recent" aria-label="Recently viewed">
          <h2>Pick up where you left off</h2>
          <div>
            {recent.map(template => (
              <a key={template.id} href={templateHref(template.id)}>
                {template.name}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <section className="landing-section" aria-labelledby="collections-title">
        <header>
          <h2 id="collections-title">Start from what you’re building</h2>
          <p>Hand-picked sets, with the strongest first.</p>
        </header>
        <div className="collection-grid">
          {LANDING_COLLECTIONS.map(collection => {
            const Glyph = collection.icon;
            return (
              <article key={collection.slug} className="collection-card">
                <ThumbCollage templates={collection.entries} />
                <div className="collection-card-body">
                  <Glyph size={18} strokeWidth={1.75} aria-hidden="true" />
                  <h3>
                    <a href={browseHref({collection: collection.slug})}>{collection.title}</a>
                  </h3>
                  <span className="collection-count">
                    {collection.entries.length}
                    <span className="visually-hidden"> templates</span>
                  </span>
                  <p>{collection.description}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="landing-section" aria-labelledby="featured-title">
        <header>
          <h2 id="featured-title">Six to open first</h2>
          <p>Six different kinds of screen, each with working controls.</p>
        </header>
        <div className="featured-grid">
          {featured.map((template, index) => (
            <article key={template.id} className="featured-card">
              <div className="featured-frame">
                <div className="featured-frame-bar" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <code>{template.id}</code>
                </div>
                {/* The first is large enough to need the running template. */}
                {index === 0 && !isPhone ? (
                  <LivePreview
                    template={template}
                    scheme={scheme}
                    width={1280}
                    height={800}
                  />
                ) : (
                  <Thumb template={template} />
                )}
              </div>
              <div className="featured-meta">
                <h3>
                  <a href={templateHref(template.id)}>{template.name}</a>
                </h3>
                <span>{template.category}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" aria-labelledby="directory-title">
        <header>
          <h2 id="directory-title">Every category</h2>
          <p>{categories.length} categories, largest first.</p>
        </header>
        <ul className="directory-top">
          {byCount.slice(0, PICTURED_CATEGORIES).map(category => (
            <li key={category.slug}>
              <a href={browseHref({categorySlug: category.slug})}>
                <span className="directory-thumb">
                  <ThumbImage template={category.entries[0]} />
                </span>
                <strong>{category.label}</strong>
                <span>{category.entries.length}</span>
              </a>
            </li>
          ))}
        </ul>
        <ul className="directory">
          {byCount.slice(PICTURED_CATEGORIES).map(category => (
            <li key={category.slug}>
              <a href={browseHref({categorySlug: category.slug})}>
                {category.label}
                <span>{category.entries.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="quickstart" aria-labelledby="quickstart-title">
        <div>
          <h2 id="quickstart-title">Copy one with the CLI</h2>
          <p>
            Register the package once, then any template is a single command. It writes one file you
            own and can change.
          </p>
          <p className="quickstart-links">
            <a href={docsHref('getting-started')}>Set up the CLI</a>
            <a href={docsHref('components')}>See all {componentIndex.length} components in use</a>
          </p>
        </div>
        <div className="quickstart-commands">
          <CommandLine command="npx astryx template --list" name="the list command" />
          <CommandLine command={cliCommand('storefront-browse')} name="the copy command" />
        </div>
      </section>
    </main>
  );
}

export default LandingPage;
