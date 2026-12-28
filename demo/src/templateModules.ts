import {lazy} from 'react';
import type {ComponentType, LazyExoticComponent} from 'react';

type TemplateModule = {default: ComponentType};

// Both tables are built once and shared by the gallery and the bare embed.
// import.meta.glob keeps one chunk per template; nothing is fetched until a
// template is opened.
const modules = import.meta.glob<TemplateModule>('../../templates/*.tsx');
const sources = import.meta.glob<string>('../../templates/*.tsx', {
  query: '?raw',
  import: 'default',
});

const pathFor = (id: string) => `../../templates/${id}.tsx`;

const components = new Map<string, LazyExoticComponent<ComponentType>>();

export function hasTemplate(id: string): boolean {
  return pathFor(id) in modules;
}

/** The same lazy component every time, so React never remounts it by accident. */
export function templateComponent(id: string): LazyExoticComponent<ComponentType> {
  let component = components.get(id);
  if (!component) {
    component = lazy(modules[pathFor(id)]);
    components.set(id, component);
  }
  return component;
}

export function preloadTemplate(id: string): Promise<unknown> {
  return modules[pathFor(id)]?.() ?? Promise.resolve();
}

export function loadTemplateSource(id: string): Promise<string> {
  return sources[pathFor(id)]?.() ?? Promise.reject(new Error(`No source for "${id}"`));
}
