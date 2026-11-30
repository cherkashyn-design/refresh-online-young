// Catalogue helpers: product slugs, links, the 3D spec and English copy (src/data/en/products.json).
import products from './generated/products.json';
import en from './en/products.json';

export type Product = (typeof products)[number];
type EnCopy = { name: string; doses: string[]; sections: { title: string; lines: string[] }[]; disclaimer: string };

/** Stable slug from the product image (vial-tirz, tirz-pen …): names repeat across pen / vial. */
export const productSlug = (p: Pick<Product, 'image'>) => p.image.replace(/^.*\//, '').replace(/\.\w+$/, '');
export const productHref = (p: Pick<Product, 'image'>, en = false) => `${en ? '/en' : ''}/catalog/${productSlug(p)}/`;
export const isPen = (p: Pick<Product, 'image'>) => p.image.includes('pen');

/** What src/scripts/products3d.ts builds for this product. */
export const product3d = (p: Pick<Product, 'image' | 'name'>) => ({
  slug: productSlug(p),
  kind: isPen(p) ? 'pen' : 'vial',
  name: p.name,
  clear: p.image.includes('bacterostatic'),
});

/** The product in the page's language (EN copy falls back to RU where missing). */
export function localized(p: Product, locale: string | undefined) {
  const t = locale === 'en' ? (en as Record<string, EnCopy>)[p.id] : undefined;
  return { ...p, name: t?.name ?? p.name, doses: t?.doses ?? p.doses, sections: t?.sections ?? p.sections, disclaimer: t?.disclaimer ?? p.disclaimer };
}

/** Pens first (the hero products), then vials, then accessories — the catalogue order. */
const rank = (p: Product) => (isPen(p) ? 0 : p.image.includes('vial') ? 1 : 2);
export const catalogue = [...products].sort((a, b) => rank(a) - rank(b));

export const pageCopy = {
  ru: {
    back: 'Каталог',
    pen: 'Ручка-инжектор',
    vial: 'Флакон',
    water: 'Растворитель',
    dose: 'Дозировка',
    price: 'Цена',
    primary: { label: 'Подобрать программу', href: '/onboarding/program' },
    secondary: { label: 'Консультация специалиста', href: '/app/contacts' },
    drag: 'Потяните, чтобы повернуть',
    more: 'Другие пептиды',
    note: 'Отпускается после консультации со специалистом клиники.',
  },
  en: {
    back: 'Catalog',
    pen: 'Injector pen',
    vial: 'Vial',
    water: 'Diluent',
    dose: 'Dose',
    price: 'Price',
    primary: { label: 'Find my program', href: '/onboarding/program' },
    secondary: { label: 'Talk to a specialist', href: '/app/contacts' },
    drag: 'Drag to turn',
    more: 'More peptides',
    note: 'Dispensed after a consultation with a clinic specialist.',
  },
};
