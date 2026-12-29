import {defineTheme} from '@astryxdesign/core/theme';
import {astryxTheme} from '../astryxTheme.js';

/** Sea green on cool white. */
export default defineTheme({
  name: 'trip-expense-splitter',
  extends: astryxTheme,
  tokens: {
    '--color-accent': 'light-dark(#0B6A66, #7FD6CD)',
    '--color-text-accent': 'light-dark(#0B6A66, #7FD6CD)',
    '--color-icon-accent': 'light-dark(#0B6A66, #7FD6CD)',
    '--color-on-accent': 'light-dark(#FFFFFF, #06302D)',
    '--color-accent-muted': 'light-dark(rgba(11, 106, 102, 0.09), rgba(127, 214, 205, 0.12))',
    '--color-background-body': 'light-dark(#F2F6F6, #0F1414)',
    '--color-background-surface': 'light-dark(#FFFFFF, #161C1C)',
    '--color-background-card': 'light-dark(#FFFFFF, #161C1C)',
    '--color-background-popover': 'light-dark(#FFFFFF, #1F2727)',
    '--color-text-secondary': 'light-dark(#56656A, #A2B1B3)',
    '--color-border': 'light-dark(#DFE7E8, #2A3334)',
    '--color-border-emphasized': 'light-dark(#BECBCD, #465355)',
    '--color-neutral': 'light-dark(rgba(20, 60, 65, 0.07), rgba(225, 245, 245, 0.1))',
    '--color-overlay-hover': 'light-dark(rgba(20, 60, 65, 0.045), rgba(255, 255, 255, 0.045))',
  },
});
