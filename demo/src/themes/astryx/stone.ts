import '@astryxdesign/theme-stone/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-stone/fonts.css').catch(() => {});

export {stoneTheme} from '@astryxdesign/theme-stone/built';
