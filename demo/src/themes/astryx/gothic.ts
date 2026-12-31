import '@astryxdesign/theme-gothic/theme.css';

// On its own, so the theme still loads where Google Fonts is blocked.
void import('@astryxdesign/theme-gothic/fonts.css').catch(() => {});

export {gothicTheme} from '@astryxdesign/theme-gothic/built';
