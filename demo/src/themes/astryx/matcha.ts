import '@astryxdesign/theme-matcha/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-matcha/fonts.css').catch(() => {});

export {matchaTheme} from '@astryxdesign/theme-matcha/built';
