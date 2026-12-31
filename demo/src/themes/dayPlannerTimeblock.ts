import {defineTheme} from '@astryxdesign/core/theme';
import {astryxTheme} from '../astryxTheme.js';

/** Raspberry on lilac white. */
export default defineTheme({
  name: 'day-planner-timeblock',
  extends: astryxTheme,
  tokens: {
    '--color-accent': 'light-dark(#A8285F, #FF9CC2)',
    '--color-text-accent': 'light-dark(#A8285F, #FF9CC2)',
    '--color-icon-accent': 'light-dark(#A8285F, #FF9CC2)',
    '--color-on-accent': 'light-dark(#FFFFFF, #3B0A20)',
    '--color-accent-muted': 'light-dark(rgba(168, 40, 95, 0.09), rgba(255, 156, 194, 0.14))',
    '--color-background-body': 'light-dark(#F7F6F8, #131216)',
    '--color-background-surface': 'light-dark(#FFFFFF, #1A191E)',
    '--color-background-card': 'light-dark(#FFFFFF, #1A191E)',
    '--color-background-popover': 'light-dark(#FFFFFF, #232228)',
    '--color-text-secondary': 'light-dark(#625E6A, #ADA9B6)',
    '--color-border': 'light-dark(#E8E5EB, #302E36)',
    '--color-border-emphasized': 'light-dark(#CFCAD5, #4B4854)',
    '--color-neutral': 'light-dark(rgba(60, 50, 80, 0.07), rgba(240, 235, 255, 0.1))',
    '--color-overlay-hover': 'light-dark(rgba(60, 50, 80, 0.05), rgba(255, 255, 255, 0.05))',
  },
});
