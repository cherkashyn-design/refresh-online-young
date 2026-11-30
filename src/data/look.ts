/**
 * Three looks of the same site:
 *  · «lines» — the original: sections split by hairline dividers (/ and /en/);
 *  · «cards» — no dividers, line-built blocks become cards (/cards/, /en/cards/);
 *  · «gradients» — the cards look with soft pastel gradients on its surfaces (/gradients/, /en/gradients/);
 *  · «renders» — the cards look where every product spot is a themed Blender render (/renders/, /en/renders/):
 *    images in public/img/renders/, the scene of each render follows the product's or direction's meaning.
 * On <html> (Base.astro): data-look is 'lines' or 'cards' (gradients is a cards look too, so every component's
 * cards styles apply), and data-tone="grad" marks the gradients look (src/styles/gradients.css).
 */
export type Look = 'lines' | 'cards' | 'gradients' | 'renders';

const segment = (url: URL) => url.pathname.match(/^\/(?:en\/)?(cards|gradients|renders)(?:\/|$)/)?.[1] as Look | undefined;

/** Which look a page is in, from its URL. */
export const lookOf = (url: URL): Look => segment(url) ?? 'lines';

/** True on a page built as cards (the cards and the gradients looks). */
export const isCards = (url: URL) => lookOf(url) !== 'lines';

/** True on the «renders» look: product photos and live 3D give way to themed renders. */
export const isRenders = (url: URL) => lookOf(url) === 'renders';

/** Render path for a product image (/products/x.webp → /img/renders/x.webp) or a named render. */
export const renderSrc = (nameOrPath: string) => `/img/renders/${nameOrPath.split("/").pop()!.replace(/[.][a-z0-9]+$/i, "")}.webp`;

/** Keeps the visitor in their look: home links and home anchors ('/', '/#catalog', '/en/', '/en/#…') gain `cards/`
 *  or `gradients/` on pages of those looks. */
export const lookHref = (href: string, url: URL) => {
  const s = segment(url);
  return s ? href.replace(/^\/(en\/)?(?=#|$)/, (m) => `${m}${s}/`) : href;
};
