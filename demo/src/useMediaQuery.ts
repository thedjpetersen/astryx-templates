import {useCallback, useSyncExternalStore} from 'react';

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** The gallery's one breakpoint; keep in step with the CSS files. */
export const useIsPhone = () => useMediaQuery('(max-width: 860px)');
