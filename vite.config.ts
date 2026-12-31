import stylex from '@stylexjs/unplugin';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const compat = (file: string) =>
  fileURLToPath(new URL(`./demo/src/compat/${file}`, import.meta.url));

export default defineConfig({
  build: {
    // The theme's scheme toggle depends on native light-dark(): the default
    // css target lets Lightning CSS downlevel it to a prefers-color-scheme
    // polyfill that only follows the OS, silently breaking the in-page
    // System/Light/Dark toggle in production builds.
    cssTarget: ['chrome124', 'safari18', 'firefox125', 'edge124'],
  },
  // Without its own prefix, a template's class can have the same name as one of
  // Astryx's, and then restyles Astryx's components too.
  plugins: [stylex.vite({classNamePrefix: 'app-'}), react()],
  resolve: {
    alias: {
      '@astryxdesign/core/Stat': compat('Stat.tsx'),
      '@astryxdesign/lab': compat('lab.tsx'),
    },
  },
});
