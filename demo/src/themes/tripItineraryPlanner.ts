import {defineTheme} from '@astryxdesign/core/theme';
import {astryxTheme} from '../astryxTheme.js';

/** Plum on white. */
export default defineTheme({
  name: 'trip-itinerary-planner',
  extends: astryxTheme,
  tokens: {
    '--color-accent': 'light-dark(#8E2A4C, #F7B3C6)',
    '--color-text-accent': 'light-dark(#8E2A4C, #F7B3C6)',
    '--color-icon-accent': 'light-dark(#8E2A4C, #F7B3C6)',
    '--color-on-accent': 'light-dark(#FFFFFF, #3A0E1C)',
    '--color-accent-muted': 'light-dark(rgba(142, 42, 76, 0.08), rgba(247, 179, 198, 0.12))',
    '--color-background-body': 'light-dark(#FFFFFF, #14171C)',
    '--color-background-surface': 'light-dark(#FFFFFF, #14171C)',
    '--color-background-card': 'light-dark(#FFFFFF, #14171C)',
    '--color-background-popover': 'light-dark(#FFFFFF, #22272F)',
    '--color-text-secondary': 'light-dark(#5A6270, #A7B0BE)',
    '--color-border': 'light-dark(#E4E7EC, #2C323B)',
    '--color-border-emphasized': 'light-dark(#C6CCD6, #4A5361)',
    '--color-neutral': 'light-dark(rgba(25, 45, 85, 0.065), rgba(225, 235, 255, 0.1))',
    '--color-overlay-hover': 'light-dark(rgba(25, 45, 85, 0.04), rgba(255, 255, 255, 0.045))',
  },
});
