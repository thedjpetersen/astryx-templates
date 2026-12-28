export type SchemePref = 'system' | 'light' | 'dark';

export const SCHEMES = ['system', 'light', 'dark'] as const;

const THEME_KEY = 'astryx-templates:theme';

export const isScheme = (value: unknown): value is SchemePref =>
  value === 'system' || value === 'light' || value === 'dark';

/** `?scheme=` wins for this visit; otherwise the saved choice; otherwise the OS. */
export function readScheme(): SchemePref {
  const requested = new URLSearchParams(window.location.search).get('scheme');
  if (isScheme(requested)) return requested;
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (isScheme(stored)) return stored;
  } catch {
    // localStorage can be blocked in private windows.
  }
  return 'system';
}

export function saveScheme(scheme: SchemePref) {
  try {
    localStorage.setItem(THEME_KEY, scheme);
  } catch {
    // The choice still applies until the page is closed.
  }
}

/**
 * Sets the scheme on <html>, the Astryx theme scope root. `color-scheme` drives
 * light-dark() tokens and `data-astryx-media` drives the theme's own overrides.
 * 'system' removes both so the OS decides.
 */
export function applyScheme(scheme: SchemePref) {
  const root = document.documentElement;
  if (scheme === 'system') {
    root.style.removeProperty('color-scheme');
    root.removeAttribute('data-astryx-media');
  } else {
    root.style.setProperty('color-scheme', scheme);
    root.setAttribute('data-astryx-media', scheme);
  }
}
