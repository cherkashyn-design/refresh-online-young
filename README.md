# Refresh Online — "Young" variant (homepage)

Light minimal homepage built from the client's feedback: layout after getmitra.com (hairline frame and cells, light version),
look and header after the corelab reference, Young 4EVER palette (#582933, #FCF3E8, #C7DFF5) plus white and black, Inter Tight.
Structure follows the client's Figma notes (Refresh-Online, node 15:107). Copied from `sites/refresh-online`.

- Dev: `npm run dev -- --port 4478` → http://localhost:4478/ (RU), http://localhost:4478/en/ (EN)
- Check: `node scripts/check.mjs [url]` (375/768/1440, errors, overflow, text < 16px, header dropdown shot); `node scripts/water-test.mjs`
- Cursor water ripples: `src/scripts/water.ts` (WebGL height field, after fromanother.love/lab) on every `[data-water]` image
- Reveal and sliders: `src/scripts/reveal.ts`; theme: `src/styles/theme.css`; content: `src/data/{ru,en}/home.ts`
- Placeholder photos for the directions (women, hormones, energy, beauty, hair) until the client sends Midjourney images
- No FAQ on purpose (client structure). No "Made by" credit (client request).
- Logos: `src/assets/icons/logo-long.svg` (header, giant footer wordmark) and `logo-short.svg` (footer brand); `<Logo variant="long|short" />`
- Buttons: sky #C7DFF5 background + burgundy #582933 label; section dividers run full width (`.sec::before`)
- Water effect values: `WATER_DEFAULTS` in `src/scripts/water.ts` (the tuning panel was removed)
- 3D line illustrations (Как работают пептиды): `src/scripts/lines3d.ts`
- Generated photos (directions, review avatars): Figma AI generate_image (Gemini 3.1 Flash Image), originals in `materials/refresh-online/young/generated/`
- Animated icons: Lucide (lucide-static, ISC) via `src/components/site/Lu.astro`, strokes draw in on reveal (pathLength=1 + stroke-dashoffset)
- Favicon: public/favicon.svg (burgundy drop on sky), favicon-32.png, apple-touch-icon.png
- Liquid glass edge refraction: `src/scripts/liquidGlass.ts` (SVG displacement map per plate via backdrop-filter url(), Chromium only; sharp bent rim, frosted centre, RGB dispersion). Tuned in the «Стекло» panel (`GlassPanel.astro`).
