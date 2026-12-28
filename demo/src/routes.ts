import {canonicalComponent, findCategory} from './catalog';
import type {BrowseScope} from './catalog';
import {findCollection} from './collections';
import {DOC_SECTIONS} from './docsSections';
import type {DocSectionId} from './docsSections';
import {templates, templatesById} from './templateRegistry';

export type Route =
  | {view: 'landing'}
  | ({view: 'browse'} & BrowseScope)
  | {view: 'docs'; section: DocSectionId; anchor?: string}
  | {view: 'detail'; templateId: string; requestedId?: string};

const decode = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value; // a stray % in a hand-typed URL
  }
};

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  if (raw === '') return {view: 'landing'};

  if (raw.startsWith('/')) {
    const [path, search = ''] = raw.split('?');
    const [, view, segment, rest] = path.split('/').map(decode);
    const params = new URLSearchParams(search);
    if (view === 'browse' || view === 'collection') {
      const collection =
        view === 'collection' ? segment : (params.get('collection') ?? undefined);
      const component = params.get('component');
      return {
        view: 'browse',
        // Unknown slugs fall back to the whole catalog, not an empty page.
        categorySlug: view === 'browse' ? findCategory(segment)?.slug : undefined,
        collection: findCollection(collection)?.slug,
        component: component ? canonicalComponent(component) : undefined,
      };
    }
    if (view === 'docs') {
      const section = DOC_SECTIONS.find(s => s.id === segment) ?? DOC_SECTIONS[0];
      return {view: 'docs', section: section.id, anchor: rest || undefined};
    }
    return {view: 'landing'};
  }

  const id = decode(raw);
  // Unknown ids show the first template, and carry the id that was asked for
  // so the page can say so.
  return templatesById.has(id)
    ? {view: 'detail', templateId: id}
    : {view: 'detail', templateId: templates[0].id, requestedId: id};
}

export function browseHref({categorySlug, collection, component}: BrowseScope = {}): string {
  const params = new URLSearchParams();
  if (collection) params.set('collection', collection);
  if (component) params.set('component', component);
  const search = params.toString();
  return `#/browse${categorySlug ? `/${categorySlug}` : ''}${search ? `?${search}` : ''}`;
}

export const docsHref = (section?: DocSectionId, anchor?: string) =>
  `#/docs${section ? `/${section}` : ''}${section && anchor ? `/${anchor}` : ''}`;

export const templateHref = (id: string) => `#${id}`;

export const embedPath = (id: string) => `${import.meta.env.BASE_URL}?embed=1#${id}`;

export const REPO_URL = 'https://github.com/thedjpetersen/astryx-templates';
