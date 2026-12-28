import {isScheme} from './scheme';
import type {SchemePref} from './scheme';

// The gallery and its preview iframes share an origin and talk over
// postMessage: the frame says when its template is on screen, and the gallery
// passes theme changes down so a preview keeps its state when you switch.

const READY = 'astryx-templates:ready';
const SCHEME = 'astryx-templates:scheme';

export function announceReady() {
  if (window.parent !== window) {
    window.parent.postMessage({type: READY}, window.location.origin);
  }
}

export function sendScheme(frame: HTMLIFrameElement, scheme: SchemePref) {
  frame.contentWindow?.postMessage({type: SCHEME, scheme}, window.location.origin);
}

export function onFrameReady(frame: HTMLIFrameElement, callback: () => void) {
  const listener = (event: MessageEvent) => {
    if (event.source === frame.contentWindow && event.data?.type === READY) callback();
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}

export function onSchemeMessage(callback: (scheme: SchemePref) => void) {
  const listener = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.data?.type !== SCHEME) return;
    if (isScheme(event.data.scheme)) callback(event.data.scheme);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
