import '@astryxdesign/theme-neutral/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-neutral/fonts.css').catch(() => {});

export {neutralTheme} from '@astryxdesign/theme-neutral/built';
