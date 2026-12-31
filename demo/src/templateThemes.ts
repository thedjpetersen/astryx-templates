import type {DefinedTheme} from '@astryxdesign/core/theme';

import {astryxTheme} from './astryxTheme.js';

/** `own` is the theme a template is made for. The others are Astryx's. */
export const THEMES = [
  {id: 'own', label: 'Original'},
  {id: 'neutral', label: 'Neutral'},
  {id: 'butter', label: 'Butter'},
  {id: 'chocolate', label: 'Chocolate'},
  {id: 'matcha', label: 'Matcha'},
  {id: 'stone', label: 'Stone'},
  {id: 'gothic', label: 'Gothic (dark only)'},
  {id: 'y2k', label: 'Y2K'},
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const isThemeId = (value: unknown): value is ThemeId =>
  THEMES.some(theme => theme.id === value);

export interface StageTheme {
  theme: DefinedTheme;
  /** Set when the theme looks the same in light and dark. */
  onlyMode?: 'light' | 'dark';
}

/**
 * The theme the gallery shows a template in. A template not listed here is shown
 * in the gallery's own theme. This is only for the demo: a template sets none of
 * these colors itself, so in an app it takes the look of the app's theme.
 */
const TEMPLATE_THEMES: Record<string, () => Promise<{default: DefinedTheme}>> = {
  'day-planner-timeblock': () => import('./themes/dayPlannerTimeblock'),
  'habit-streak-tracker': () => import('./themes/habitStreakTracker'),
  'recipe-cook-mode': () => import('./themes/recipeCookMode'),
  'trip-expense-splitter': () => import('./themes/tripExpenseSplitter'),
  'trip-itinerary-planner': () => import('./themes/tripItineraryPlanner'),
  'workout-session-logger': () => import('./themes/workoutSessionLogger'),
};

// Nothing is fetched until a theme is chosen.
const ASTRYX_THEMES: Record<Exclude<ThemeId, 'own'>, () => Promise<StageTheme>> = {
  neutral: async () => ({theme: (await import('./themes/astryx/neutral')).neutralTheme}),
  butter: async () => ({theme: (await import('./themes/astryx/butter')).butterTheme}),
  chocolate: async () => ({theme: (await import('./themes/astryx/chocolate')).chocolateTheme}),
  matcha: async () => ({theme: (await import('./themes/astryx/matcha')).matchaTheme}),
  stone: async () => ({theme: (await import('./themes/astryx/stone')).stoneTheme}),
  gothic: async () => ({
    theme: (await import('./themes/astryx/gothic')).gothicTheme,
    onlyMode: 'dark',
  }),
  y2k: async () => ({theme: (await import('./themes/astryx/y2k')).y2kTheme}),
};

export async function loadTheme(templateId: string, themeId: ThemeId): Promise<StageTheme> {
  if (themeId !== 'own') return ASTRYX_THEMES[themeId]();
  if (!Object.hasOwn(TEMPLATE_THEMES, templateId)) return {theme: astryxTheme};
  return {theme: (await TEMPLATE_THEMES[templateId]()).default};
}
