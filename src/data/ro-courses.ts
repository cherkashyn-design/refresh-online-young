/**
 * /v2/ro/ courses card (user, 2026-12-06): a preview per course — a face and the course's key products. Products are
 * a stand-in pairing until the real protocols are set (the catalogue has no hair or skin peptides yet).
 * focus: object-position of the face; products: the course's products, rendered as one leaning group peeking out of
 * the card's corner (tool/mocks/hero.py COURSES → public/img/v2/ro/renders/course-<slug>.png; keep the two in step).
 */
export const courseLook: Record<string, { image: string; focus: string; products: string[] }> = {
  'weight-loss': { image: '/img/v2/ro/course-weight-loss.webp', focus: '50% 45%', products: ['tirz-pen', 'vial-retata'] },
  beauty: { image: '/img/v2/ro/course-beauty.webp', focus: '60% 35%', products: ['igf-1-lr3', 'vial-mots-c'] },
  hair: { image: '/img/v2/ro/course-hair.webp', focus: '55% 30%', products: ['igf-1-lr3', 'aod-9604'] },
  women: { image: '/img/v2/ro/course-women.webp', focus: '45% 25%', products: ['5-amino-1mq-pen', 'vial-mots-c'] },
  hormones: { image: '/img/v2/ro/course-hormones.webp', focus: '70% 35%', products: ['cagri-pen', 'aod-9604'] },
  energy: { image: '/img/v2/ro/course-energy.webp', focus: '40% 25%', products: ['mots-c-pen', 'vial-mots-c'] },
};
/** the courses' icons (Lucide), the same as on the course cards of the «Выберите свой курс» section */
export const courseIcons: Record<string, string> = { 'weight-loss': 'scale', beauty: 'sparkles', hair: 'feather', women: 'flower-2', hormones: 'activity', energy: 'zap' };
/** the catalogue card: popular products peeking out (the same pick as the member's «Наиболее популярные») */
export const popular = ['vial-tirz', 'tirz-pen', 'vial-retata', 'mots-c-pen', 'vial-cagri', 'retata-pen', 'vial-mots-c'];
