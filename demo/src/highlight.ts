// Shiki loads the first time code is shown. Fine-grained imports (one grammar,
// two themes, the JS regex engine) keep it to a few chunks, and its
// light-dark() colors follow the theme switch like everything else.
const cache = new Map<string, string>();

let highlighter: Promise<import('shiki/core').HighlighterCore> | null = null;

export function warmHighlighter() {
  highlighter ??= (async () => {
    const [core, engine, light, dark, tsx] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('shiki/dist/themes/github-light.mjs'),
      import('shiki/dist/themes/github-dark.mjs'),
      import('shiki/dist/langs/tsx.mjs'),
    ]);
    return core.createHighlighterCore({
      themes: [light.default, dark.default],
      langs: [tsx.default],
      engine: engine.createJavaScriptRegexEngine({forgiving: true}),
    });
  })();
  return highlighter;
}

/** Keyed by the code itself, so a stale template can never show the wrong markup. */
export const cachedHighlight = (code: string): string | null => cache.get(code) ?? null;

export async function highlight(code: string): Promise<string> {
  const cached = cache.get(code);
  if (cached !== undefined) return cached;
  const html = (await warmHighlighter()).codeToHtml(code, {
    lang: 'tsx',
    themes: {light: 'github-light', dark: 'github-dark'},
    defaultColor: 'light-dark()',
  });
  cache.set(code, html);
  return html;
}
