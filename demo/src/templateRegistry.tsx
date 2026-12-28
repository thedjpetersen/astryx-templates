import {CATALOG_ORDER} from './catalogOrder';
import {hasTemplate, loadTemplateSource, preloadTemplate} from './templateModules';

export type TemplateKind = 'page' | 'block';

export interface TemplateEntry {
  id: string;
  name: string;
  kind: TemplateKind;
  /** Gallery family, for example `Commerce`. */
  category: string;
  /** The doc's own category, for example `Commerce - Storefront Browse`. */
  docCategory: string;
  description: string;
  componentsUsed: string[];
  loadSource: () => Promise<string>;
  preload: () => Promise<unknown>;
}

// Every template describes itself in a same-stem `.doc.ts`, so the gallery
// reads those files instead of keeping a second copy of the text.
const docModules = import.meta.glob<Record<string, unknown>>(
  '../../templates/*.doc.ts',
  {eager: true},
);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** Accepts a default export, `export const doc`, or any other lone named export. */
function readDoc(module: Record<string, unknown>): Record<string, unknown> {
  const candidates = [module.default, module.doc, module.template, ...Object.values(module)];
  return candidates.find(isRecord) ?? {};
}

function readComponents(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const names = value.map(item => (isRecord(item) ? text(item.name) : text(item)));
  return [...new Set(names.filter(Boolean))];
}

/**
 * Phone docs open with `MOBILE` for agents reading the raw list. Here the
 * picture and the category already say so, and the sentence reads better whole.
 */
function readDescription(value: unknown): string {
  const description = text(value).replace(/^MOBILE(?: template[.:])?\s+/, '');
  return description.charAt(0).toUpperCase() + description.slice(1);
}

function titleFromId(id: string): string {
  return id.replace(/(^|-)([a-z])/g, (_, dash: string, letter: string) =>
    (dash ? ' ' : '') + letter.toUpperCase(),
  );
}

/** `Commerce - Storefront Browse` and `Education / Registrar` file under the first part. */
function familyFromDoc(docCategory: string): string {
  return docCategory.split(/\s+[-/]\s+/)[0] || 'Other';
}

function readEntry(id: string, family?: string): TemplateEntry | null {
  const module = docModules[`../../templates/${id}.doc.ts`];
  if (!module || !hasTemplate(id)) return null;
  const doc = readDoc(module);
  const docCategory = text(doc.category);
  return {
    id,
    name: text(doc.name) || titleFromId(id),
    kind: doc.type === 'block' ? 'block' : 'page',
    category: family ?? familyFromDoc(docCategory),
    docCategory,
    description: readDescription(doc.description),
    componentsUsed: readComponents(doc.componentsUsed),
    loadSource: () => loadTemplateSource(id),
    preload: () => preloadTemplate(id),
  };
}

function buildCatalog(): TemplateEntry[] {
  const families = new Map<string, TemplateEntry[]>();
  const add = (entry: TemplateEntry | null) => {
    if (!entry) return;
    const shelf = families.get(entry.category);
    if (shelf) shelf.push(entry);
    else families.set(entry.category, [entry]);
  };

  const placed = new Set<string>();
  for (const [family, ids] of CATALOG_ORDER) {
    for (const id of ids) {
      placed.add(id);
      add(readEntry(id, family));
    }
  }
  // Templates added since the order was last edited, in a stable order.
  Object.keys(docModules)
    .map(path => path.slice('../../templates/'.length, -'.doc.ts'.length))
    .filter(id => !placed.has(id))
    .sort()
    .forEach(id => add(readEntry(id)));

  return [...families.values()].flat();
}

export const templates: TemplateEntry[] = buildCatalog();

export const templatesById: ReadonlyMap<string, TemplateEntry> = new Map(
  templates.map(entry => [entry.id, entry]),
);
