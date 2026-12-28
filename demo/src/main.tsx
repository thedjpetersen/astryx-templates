import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import './astryxTheme.css';
import './demo.css';
import './lucideIcons';

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';

import {applyScheme, isScheme, readScheme} from './scheme';

const root = createRoot(document.getElementById('root') as HTMLElement);
const params = new URLSearchParams(window.location.search);

// '?embed=1' is one bare template. It loads on its own so the preview iframes
// never pay for the gallery or the catalog's docs.
async function start() {
  if (params.has('embed')) {
    const requested = params.get('scheme');
    applyScheme(isScheme(requested) ? requested : 'system');
    const {EmbedStage} = await import('./EmbedStage');
    root.render(<StrictMode><EmbedStage /></StrictMode>);
    return;
  }
  // Before the first paint, so a saved dark theme never flashes light.
  applyScheme(readScheme());
  const {GalleryApp} = await import('./App');
  root.render(<StrictMode><GalleryApp /></StrictMode>);
}

void start();
