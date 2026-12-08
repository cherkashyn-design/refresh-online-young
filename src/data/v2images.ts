// v2 iteration photos (2026-12-03): generated in the client's reference style (motion blur, soft focus, film grain,
// powder blue / cream / burgundy). Used only on the v2 pages (/v2/, /v2/member/ and /en/…); /cards/ keeps its photos.
import { isV2 } from './look';

export const v2Hero = {
  desktop: { src: '/img/v2/hero-desktop.webp', width: 1456, height: 816 },
  mobile: { src: '/img/v2/hero-mobile.webp', width: 816, height: 1456 },
};

/** direction photos (3:4; Midjourney, client brief 2026-12-07: brand blue, 3 men + 3 women, 30+ — same files as the hero's course card) and the crop that keeps the subject in the card */
const dirs: Record<string, { src: string; focus: string }> = {
  'weight-loss': { src: '/img/v2/dir-weight-loss.webp', focus: '50% 45%' },
  beauty: { src: '/img/v2/dir-beauty.webp', focus: '60% 35%' },
  hair: { src: '/img/v2/dir-hair.webp', focus: '55% 30%' },
  women: { src: '/img/v2/dir-women.webp', focus: '45% 25%' },
  hormones: { src: '/img/v2/dir-hormones.webp', focus: '70% 35%' },
  energy: { src: '/img/v2/dir-energy.webp', focus: '40% 25%' },
};

/** a direction's photo and crop on this page: the v2 one on v2 pages, else the given one */
export const dirPhoto = (url: URL, slug: string, image: string, focus: string) =>
  isV2(url) && dirs[slug] ? { image: dirs[slug].src, focus: dirs[slug].focus } : { image, focus };
