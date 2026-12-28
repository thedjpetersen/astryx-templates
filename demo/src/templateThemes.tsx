import {lazy} from 'react';
import type {ComponentType, ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import type {DefinedTheme} from '@astryxdesign/core/theme';

import type {SchemePref} from './scheme';

/**
 * The theme the gallery shows a template in. A template not listed here is shown
 * in the gallery's own theme. This is only for the demo: a template sets none of
 * these colors itself, so in an app it takes the look of the app's theme.
 */
const TEMPLATE_THEMES: Record<string, () => Promise<{default: DefinedTheme}>> = {
  'habit-streak-tracker': () => import('./themes/habitStreakTracker'),
  'recipe-cook-mode': () => import('./themes/recipeCookMode'),
};

type Themed = ComponentType<{mode: SchemePref; children: ReactNode}>;

const themed = new Map<string, Themed>();

/** The same lazy component every time, so React never remounts what is in it. */
export function templateTheme(id: string): Themed | null {
  const load = Object.hasOwn(TEMPLATE_THEMES, id) ? TEMPLATE_THEMES[id] : null;
  if (!load) return null;
  let component = themed.get(id);
  if (!component) {
    component = lazy(async () => {
      const {default: theme} = await load();
      return {default: ({mode, children}) => <Theme theme={theme} mode={mode}>{children}</Theme>};
    });
    themed.set(id, component);
  }
  return component;
}
