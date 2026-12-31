# Astryx Templates

552 React templates in 52 categories, built with [Astryx](https://astryx.atmeta.com/) 0.7.5 and StyleX. Each one is a finished screen with working state, in light and dark, on desktop and phone. Copy one file and it's yours.

**[Browse the live gallery](https://thedjpetersen.github.io/astryx-templates/)** · [Read the docs](https://thedjpetersen.github.io/astryx-templates/#/docs)

![Astryx Templates screenshot](public/screenshot.png)

The repo holds 554 template pairs: 552 under `templates/` (530 pages and 22 blocks) and 2 older blocks under `blocks/`, in the format earlier CLI releases read.

It is a sibling of [astryx-sheet](https://github.com/thedjpetersen/astryx-sheet) and [astryx-editor](https://github.com/thedjpetersen/astryx-editor). Those test the design system with one deep surface; this one tests its breadth.

## Use a template

### With the CLI

Install the CLI and the templates. The templates come from GitHub; they are not on npm.

```sh
npm install @astryxdesign/core @stylexjs/stylex lucide-react
npm install --save-dev @astryxdesign/cli github:thedjpetersen/astryx-templates
```

Register them in `astryx.config.mjs`:

```js
/** @type {import('@astryxdesign/cli/config').AstryxConfig} */
const config = {
  integrations: ['astryx-templates'],
};

export default config;
```

Then list and copy:

```sh
npx astryx template --list --package astryx-templates

# A folder: a page is written to ./src/pages/page.tsx
npx astryx template storefront-browse ./src/pages

# A file name: written exactly there
npx astryx template storefront-browse ./src/pages/Storefront.tsx
```

Templates use StyleX, so your build needs its compiler plugin. `npx astryx docs styling-overview` has the setup steps.

### By hand

Every template is one `.tsx` file with no imports from other templates. Open it in the gallery, go to **Source**, press **Copy**, and paste it into your app.

## The gallery

- **Search** covers names, ids, categories, descriptions and components. Press `/` on any page, or `⌘K` / `Ctrl K` for templates, components and docs together.
- **Collections** are hand-picked sets: Ecommerce, Small Business, Dashboards, AI & Agents, Mobile, Marketing and Interactive.
- **Component filter** shows every template that uses `BottomSheet`, `Table` or any other Astryx component. It combines with collections, categories and search.
- **Each template** has a live preview at desktop or phone width, its source, and an Info tab with the CLI command, its components and related templates.
- **Themes**: the palette button shows any template in one of Astryx's own themes, and back in its original.
- **Docs** cover setup, a component index counted from the templates, the design tokens with live values, responsive patterns, and how to write a template.

Everything has a link:

| URL | Opens |
| --- | --- |
| `#storefront-browse` | One template |
| `#/browse/commerce` | A category |
| `#/browse?collection=ecommerce` | A collection |
| `#/browse?component=BottomSheet` | Templates that use a component |
| `#/docs/tokens` | A docs section |
| `?q=invoice` | The gallery with a search filled in |
| `?embed=1#storefront-browse` | A template alone, with no gallery around it |
| `?embed=1&theme=butter#storefront-browse` | A template in one of Astryx's themes: `neutral`, `butter`, `chocolate`, `matcha`, `stone`, `gothic` or `y2k` |
| `?scheme=dark` | A forced theme: `light`, `dark` or `system`. Works with `?embed=1` too |

## Run it locally

The repo uses pnpm.

```sh
pnpm install
pnpm demo          # the gallery and docs, with hot reload
pnpm check         # doc and source pairs, then types
pnpm build:demo    # production build into dist/
pnpm deploy:pages  # rebuild docs/ for GitHub Pages
```

## Write a template

A template is two files with the same name:

```text
templates/
  return-desk.tsx      # the whole template; default export, no required props
  return-desk.doc.ts   # its name, description, category and components
```

The gallery reads the `.doc.ts` files directly, so a new pair shows up on its own, and the cards, search, component index and Info tab follow what the doc says. To choose where it sits, add its id to `demo/src/catalogOrder.ts`. To show it in colors of its own, add a theme to `demo/src/themes/` and list it in `demo/src/templateThemes.ts`.

The rules:

- **One file.** Import React, `@astryxdesign/core`, StyleX and `lucide-react`. Never import another template.
- **Nothing from the network.** Pictures, avatars and maps are inline SVG.
- **Same every time.** Fixed dates and data, with no clock and no randomness.
- **Controls work.** Filters filter, forms validate, and empty results say what to do next.
- **A stated responsive contract.** The comment at the top of the file says what hides, wraps, scrolls or keeps its width.
- **Descriptions that help people choose.** Say what the screen does, then when to pick it over its nearest neighbor. Agents choose from this text too.

The docs site has a [full example](https://thedjpetersen.github.io/astryx-templates/#/docs/authoring), and [TEMPLATE_GUIDE.md](./TEMPLATE_GUIDE.md) goes deeper.

## Project structure

```text
templates/                     552 templates, as .tsx and .doc.ts pairs
blocks/                        2 older blocks for earlier CLI releases
demo/src/templateRegistry.tsx  builds the catalog from the .doc.ts files
demo/src/catalogOrder.ts       category and template order
demo/src/templateThemes.ts     the theme each template is shown in, and the ones to try
demo/src/themes/               those themes
demo/src/collections.ts        the hand-picked sets
demo/src/catalog.ts            search, filters and the component index
demo/src/routes.ts             every URL the site understands
demo/src/LandingPage.tsx       home
demo/src/BrowseView.tsx        the catalog
demo/src/DetailView.tsx        one template: preview, source, info
demo/src/DocsView.tsx          the docs shell; sections are in demo/src/docs/
demo/src/EmbedStage.tsx        a bare template, for ?embed=1 and every preview
demo/src/compat/               stand-ins for Astryx pieces that are not released
scripts/validate-templates.mjs the pair check run by pnpm check
docs/                          the built gallery that GitHub Pages serves
```

## License

MIT
