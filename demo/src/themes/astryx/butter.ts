import '@astryxdesign/theme-butter/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-butter/fonts.css').catch(() => {});

export {butterTheme} from '@astryxdesign/theme-butter/built';
