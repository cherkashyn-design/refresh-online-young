// @ts-check
import { defineConfig } from "astro/config";

// Scaffolded by website-toolkit-builder apply.
export default defineConfig({
  site: 'https://refresh-young.donotpress.studio',
  devToolbar: { enabled: false },
  // RU at /, EN at /en/ — components read Astro.currentLocale (src/data/i18n.ts).
  i18n: { defaultLocale: 'ru', locales: ['ru', 'en'], routing: { prefixDefaultLocale: false } },
});
