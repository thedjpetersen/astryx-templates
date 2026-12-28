import '@astryxdesign/theme-y2k/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-y2k/fonts.css').catch(() => {});

export {y2kTheme} from '@astryxdesign/theme-y2k/built';
