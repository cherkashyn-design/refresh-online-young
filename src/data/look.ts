/**
 * Three looks of the same site:
 *  · «lines» — the original: sections split by hairline dividers (/ and /en/);
 *  · «cards» — no dividers, line-built blocks become cards (/cards/, /en/cards/);
 *  · «gradients» — the cards look with soft pastel gradients on its surfaces (/gradients/, /en/gradients/).
 * On <html> (Base.astro): data-look is 'lines' or 'cards' (gradients is a cards look too, so every component's
 * cards styles apply), and data-tone="grad" marks the gradients look (src/styles/gradients.css).
 */
export type Look = 'lines' | 'cards' | 'gradients';

const segment = (url: URL) => url.pathname.match(/^\/(?:en\/)?(cards|gradients)(?:\/|$)/)?.[1] as Look | undefined;

/** Which look a page is in, from its URL. */
export const lookOf = (url: URL): Look => segment(url) ?? 'lines';

/** True on a page built as cards (the cards and the gradients looks). */
export const isCards = (url: URL) => lookOf(url) !== 'lines';

/** Keeps the visitor in their look: home links and home anchors ('/', '/#catalog', '/en/', '/en/#…') gain `cards/`
 *  or `gradients/` on pages of those looks. */
export const lookHref = (href: string, url: URL) => {
  const s = segment(url);
  return s ? href.replace(/^\/(en\/)?(?=#|$)/, (m) => `${m}${s}/`) : href;
};
