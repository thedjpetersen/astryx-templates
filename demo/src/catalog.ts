import {findCollection} from './collections';
import {templates as catalog} from './templateRegistry';
import type {TemplateEntry, TemplateKind} from './templateRegistry';

export type KindFilter = TemplateKind | 'all';

export function categorySlug(category: string): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

// ---------------------------------------------------------------- search

interface SearchFields {
  name: string;
  id: string;
  category: string;
  components: string[];
  description: string;
  all: string;
}

const searchFields = new WeakMap<TemplateEntry, SearchFields>();

function fieldsOf(template: TemplateEntry): SearchFields {
  let fields = searchFields.get(template);
  if (!fields) {
    const name = template.name.toLowerCase();
    const category = `${template.category} ${template.docCategory}`.toLowerCase();
    const components = template.componentsUsed.map(c => c.toLowerCase());
    const description = template.description.toLowerCase();
    fields = {
      name,
      id: template.id,
      category,
      components,
      description,
      all: [name, template.id, category, components.join(' '), description].join('\n'),
    };
    searchFields.set(template, fields);
  }
  return fields;
}

export function queryTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/** Every term must appear somewhere: name, id, category, components or description. */
export function matchesQuery(template: TemplateEntry, query: string): boolean {
  const {all} = fieldsOf(template);
  return queryTerms(query).every(term => all.includes(term));
}

const wordStart = (haystack: string, term: string) =>
  haystack.startsWith(term) || haystack.includes(` ${term}`) || haystack.includes(`-${term}`);

/** Lower is better. A name or id hit always beats a mention in the description. */
function relevance(template: TemplateEntry, terms: string[]): number {
  const {name, id, category, components, description} = fieldsOf(template);
  const phrase = terms.join(' ');
  if (name === phrase || id === phrase) return 0;
  let score = name.startsWith(phrase) ? 1 : 2;
  for (const term of terms) {
    if (wordStart(name, term) || wordStart(id, term)) score += 1;
    else if (name.includes(term) || id.includes(term)) score += 2;
    else if (components.includes(term)) score += 3;
    else if (wordStart(category, term)) score += 4;
    else if (components.some(c => c.includes(term))) score += 6;
    else if (wordStart(description, term)) score += 8;
    else score += 10;
  }
  return score / terms.length;
}

/** Matches for a query, best first; ties keep catalog order. */
export function searchTemplates(templates: TemplateEntry[], query: string): TemplateEntry[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return templates;
  return templates
    .filter(template => matchesQuery(template, query))
    .map(template => ({template, score: relevance(template, terms)}))
    .sort((a, b) => a.score - b.score)
    .map(({template}) => template);
}

// --------------------------------------------------------------- filters

export interface BrowseScope {
  categorySlug?: string;
  collection?: string;
  component?: string;
}

/** Applies the collection and component filters, but not the category. */
export function scopeWithoutCategory(
  templates: TemplateEntry[],
  {collection, component}: BrowseScope,
): TemplateEntry[] {
  const curated = findCollection(collection);
  const base = curated ? curated.entries : templates;
  return component === undefined
    ? base
    : base.filter(template => template.componentsUsed.includes(component));
}

export function scopeTemplates(
  templates: TemplateEntry[],
  scope: BrowseScope,
): TemplateEntry[] {
  const base = scopeWithoutCategory(templates, scope);
  return scope.categorySlug === undefined
    ? base
    : base.filter(template => categorySlug(template.category) === scope.categorySlug);
}

export function filterTemplates(
  templates: TemplateEntry[],
  kind: KindFilter,
  query: string,
): TemplateEntry[] {
  const ofKind = kind === 'all' ? templates : templates.filter(t => t.kind === kind);
  return searchTemplates(ofKind, query);
}

// ------------------------------------------------------------ categories

export interface CategoryGroup {
  label: string;
  slug: string;
  entries: TemplateEntry[];
}

export function groupByCategory(templates: TemplateEntry[]): CategoryGroup[] {
  const groups = new Map<string, CategoryGroup>();
  for (const template of templates) {
    let group = groups.get(template.category);
    if (!group) {
      group = {label: template.category, slug: categorySlug(template.category), entries: []};
      groups.set(template.category, group);
    }
    group.entries.push(template);
  }
  return [...groups.values()];
}

export const categories: CategoryGroup[] = groupByCategory(catalog);

export function findCategory(slug: string | undefined): CategoryGroup | undefined {
  return slug === undefined ? undefined : categories.find(c => c.slug === slug);
}

// ------------------------------------------------------------ components

export interface ComponentUsage {
  name: string;
  count: number;
  entries: TemplateEntry[];
}

function buildComponentIndex(): ComponentUsage[] {
  const index = new Map<string, TemplateEntry[]>();
  for (const template of catalog) {
    for (const name of template.componentsUsed) {
      const users = index.get(name);
      if (users) users.push(template);
      else index.set(name, [template]);
    }
  }
  return [...index]
    .map(([name, entries]) => ({name, entries, count: entries.length}))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every component named in a template doc, most used first. */
export const componentIndex: ComponentUsage[] = buildComponentIndex();

const usageByName = new Map(componentIndex.map(usage => [usage.name, usage]));

export function componentUsage(name: string): ComponentUsage | undefined {
  return usageByName.get(name);
}

/** Resolves `bottomsheet` to `BottomSheet`; unknown names come back unchanged. */
export function canonicalComponent(name: string): string {
  const wanted = name.toLowerCase();
  return componentIndex.find(usage => usage.name.toLowerCase() === wanted)?.name ?? name;
}

/**
 * The components that set a template apart. Nearly all of them use Icon and
 * Button, so the rarest names say the most. `first` is pinned to the front.
 */
export function distinctiveComponents(template: TemplateEntry, first?: string): string[] {
  const rank = (name: string) =>
    name === first ? -1 : (usageByName.get(name)?.count ?? 0);
  return [...template.componentsUsed].sort((a, b) => rank(a) - rank(b));
}

/** The first few names that fit on one line of chips, going by their letters. */
export function chipsThatFit(names: string[], most: number, letters: number): string[] {
  const shown: string[] = [];
  let used = 0;
  for (const name of names.slice(0, most)) {
    used += name.length;
    if (shown.length > 0 && used > letters) break;
    shown.push(name);
  }
  return shown;
}

// ------------------------------------------------------------------ CLI

export const DEFAULT_FOLDER = './src/pages';

/** With no destination the CLI prints the source instead of writing it. */
export function cliCommand(id: string, destination: string = DEFAULT_FOLDER): string {
  const to = destination.trim();
  const quoted = /^[\w./@~-]*$/.test(to) ? to : `'${to.replaceAll("'", `'\\''`)}'`;
  return `npx astryx template ${id}${quoted ? ` ${quoted}` : ''}`;
}
