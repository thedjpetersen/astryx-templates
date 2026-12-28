import {defineTheme} from '@astryxdesign/core/theme';
import {astryxTheme} from '../astryxTheme.js';

/** Flame orange on cool gray. */
export default defineTheme({
  name: 'habit-streak-tracker',
  extends: astryxTheme,
  tokens: {
    '--color-accent': 'light-dark(#B4430C, #FFA36B)',
    '--color-text-accent': 'light-dark(#B4430C, #FFA36B)',
    '--color-icon-accent': 'light-dark(#B4430C, #FFA36B)',
    '--color-on-accent': 'light-dark(#FFFFFF, #3A1300)',
    '--color-accent-muted': 'light-dark(rgba(180, 67, 12, 0.09), rgba(255, 163, 107, 0.13))',
    '--color-background-body': 'light-dark(#F4F5F6, #101214)',
    '--color-background-surface': 'light-dark(#FFFFFF, #171A1D)',
    '--color-background-card': 'light-dark(#FFFFFF, #171A1D)',
    '--color-background-popover': 'light-dark(#FFFFFF, #22262A)',
    '--color-text-secondary': 'light-dark(#59626B, #A5AEB7)',
    '--color-border': 'light-dark(#E2E5E8, #2C3136)',
    '--color-border-emphasized': 'light-dark(#C5CBD1, #475058)',
    '--color-neutral': 'light-dark(rgba(30, 45, 60, 0.07), rgba(230, 240, 250, 0.1))',
    '--color-overlay-hover': 'light-dark(rgba(30, 45, 60, 0.045), rgba(255, 255, 255, 0.045))',
  },
});
