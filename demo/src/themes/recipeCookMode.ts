import {defineTheme} from '@astryxdesign/core/theme';
import {astryxTheme} from '../astryxTheme.js';

/** Kitchen greens on warm white. */
export default defineTheme({
  name: 'recipe-cook-mode',
  extends: astryxTheme,
  tokens: {
    '--color-accent': 'light-dark(#35692C, #A5D893)',
    '--color-text-accent': 'light-dark(#35692C, #A5D893)',
    '--color-icon-accent': 'light-dark(#35692C, #A5D893)',
    '--color-on-accent': 'light-dark(#FFFFFF, #11260C)',
    '--color-accent-muted': 'light-dark(rgba(53, 105, 44, 0.1), rgba(165, 216, 147, 0.13))',
    '--color-background-body': 'light-dark(#F3F5F1, #111310)',
    '--color-background-surface': 'light-dark(#FFFFFF, #181B17)',
    '--color-background-card': 'light-dark(#FFFFFF, #181B17)',
    '--color-background-popover': 'light-dark(#FFFFFF, #20241F)',
    '--color-text-secondary': 'light-dark(#5A6256, #A8B1A3)',
    '--color-border': 'light-dark(#E1E6DD, #2D322A)',
    '--color-border-emphasized': 'light-dark(#C3CBBD, #495043)',
    '--color-neutral': 'light-dark(rgba(40, 60, 35, 0.075), rgba(235, 245, 230, 0.1))',
    '--color-overlay-hover': 'light-dark(rgba(40, 60, 35, 0.05), rgba(255, 255, 255, 0.05))',
  },
});
