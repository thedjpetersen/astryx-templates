import {defineTheme} from '@astryxdesign/core/theme';
import {astryxTheme} from '../astryxTheme.js';

/** Black on gray, like gym rubber. */
export default defineTheme({
  name: 'workout-session-logger',
  extends: astryxTheme,
  tokens: {
    '--color-accent': 'light-dark(#17181B, #F4F4F5)',
    '--color-text-accent': 'light-dark(#17181B, #F4F4F5)',
    '--color-icon-accent': 'light-dark(#17181B, #F4F4F5)',
    '--color-on-accent': 'light-dark(#FFFFFF, #17181B)',
    '--color-accent-muted': 'light-dark(rgba(20, 22, 26, 0.07), rgba(244, 244, 245, 0.11))',
    '--color-background-body': 'light-dark(#F3F3F4, #0C0D0E)',
    '--color-background-surface': 'light-dark(#FFFFFF, #17181A)',
    '--color-background-card': 'light-dark(#FFFFFF, #17181A)',
    '--color-background-popover': 'light-dark(#FFFFFF, #212326)',
    '--color-text-secondary': 'light-dark(#5E6167, #A6A9B0)',
    '--color-border': 'light-dark(#E2E3E5, #2C2E32)',
    '--color-border-emphasized': 'light-dark(#C6C8CC, #4A4D53)',
    '--color-neutral': 'light-dark(rgba(20, 22, 26, 0.065), rgba(244, 244, 245, 0.1))',
    '--color-overlay-hover': 'light-dark(rgba(20, 22, 26, 0.04), rgba(255, 255, 255, 0.045))',
  },
});
