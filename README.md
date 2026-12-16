# bloodOS

A static Astro desktop for jblood.dev. Astro renders each app at build time. The window manager, launcher and theme editor use TypeScript and native DOM events.

## Local development

- `npm ci` installs dependencies.
- `npm run dev -- --background` starts Astro. Use `npm run dev -- status`, `npm run dev -- logs` or `npm run dev -- stop` to manage it.
- `npm run check` checks Astro and TypeScript.
- `npm run build` generates `dist/` without calling GitHub.

## Content

Run `npm run sync:oss` to refresh `src/content/repositories.json` from the public jyoungblood and vergekit repositories. Review the diff and commit the snapshot with the site. The sources and exclusions mirror jy.gh. The five featured picks and their short labels live in `src/components/Repositories.astro`.

Copy selected records from jy.c into `src/content/projects.json` as an array with unique slugs. Every record in this file appears in Projects. Dev Log reads Markdown from `src/content/microblog/` using the jy.c frontmatter schema. Only published posts appear. Copy any referenced local assets into `public/` at the matching paths. Astro warns about empty collections until the first entries are added.

## Desktop

Register an app in `src/apps.ts`, add a Window to `src/pages/index.astro` and set its default dimensions in `src/styles/global.css`. The registry supplies the menu, tray, and launcher. Add a `data-name` attribute to a link or focusable article to include it in search.

Use Appearance to edit the palette locally. Copy CSS exports the five color variables. Update `src/scripts/palettes.ts` to change the shipped presets.
