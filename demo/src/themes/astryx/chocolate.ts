import '@astryxdesign/theme-chocolate/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-chocolate/fonts.css').catch(() => {});

export {chocolateTheme} from '@astryxdesign/theme-chocolate/built';
