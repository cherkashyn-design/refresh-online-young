// Homepage content, English — "Young" variant (mirrors ru/home.ts).
import * as ru from '../ru/home';

const dirText: Record<string, { title: string; text: string }> = {
  'weight-loss': { title: 'Weight loss', text: 'Healthy weight loss and a better metabolism' },
  beauty: { title: 'Beauty and anti-aging', text: 'Youthful, firm skin with a natural glow' },
  hair: { title: 'Hair health', text: 'Hair growth, density and strength from within' },
  women: { title: "Women's health", text: 'Energy, libido and self-confidence' },
  hormones: { title: 'Hormonal balance', text: 'Hormonal harmony and overall well-being' },
  energy: { title: 'Energy and recovery', text: 'More energy, better sleep and higher performance' },
};

export const hero = {
  ...ru.hero,
  badge: 'Under supervision of the specialists',
  badgeShort: '',
  title: 'Peptide therapy that works on the cause',
  text: 'A personal peptide therapy and preventive medicine program. We match a protocol to your goals and stay with you for the whole course.',
  primary: { label: 'Find your program', href: '/onboarding/program' },
  secondary: { label: 'View catalog', href: '#catalog' },
  image: { ...ru.hero.image, alt: 'Smiling woman holding a Young 4EVER peptide vial' },
  imageMobile: { ...ru.hero.imageMobile, alt: 'Smiling woman holding a Young 4EVER peptide vial' },
  stats: [
    { value: '6', label: 'therapy directions', icon: 'layout-grid' },
    { value: '24/7', label: 'specialist support', icon: 'headset' },
    { value: '98%', label: 'peptide purity', icon: 'shield-check' },
  ],
};

export const directionsSection = {
  ...ru.directionsSection,
  eyebrow: '6 directions',
  title: 'What peptides help with',
  text: 'Pick a goal and we match the protocol, dosage and support to it.',
  moreLabel: 'Learn more',
  prev: 'Previous',
  next: 'Next',
  items: ru.directionsSection.items.map((d) => ({ ...d, ...dirText[d.slug] })),
};

export const peptides = {
  ...ru.peptides,
  eyebrow: 'How peptides work',
  title: 'Short protein signals your body already knows how to read',
  cta: { label: 'Book a consultation', href: '/app/contacts' },
  items: [
    { n: '01', title: 'A natural molecule', text: 'Peptides are amino-acid chains your body already uses for recovery, growth and balance. We deliver them in the right amount at the right time.' },
    { n: '02', title: 'They use natural mechanisms', text: 'A peptide finds its receptor on the cell and switches on a mechanism nature built in: collagen production, fat burning or hormonal balance.' },
    { n: '03', title: "They don't mask symptoms, they solve the problem", text: "They act locally and at the source, activating your body's own resources, so results run deeper and last longer." },
  ],
};

export const production = {
  ...ru.production,
  eyebrow: 'Our own production',
  title: 'We make it ourselves and control the quality',
  text: 'Raw materials from the USA, production in Dubai. Every batch is purity-tested before it reaches you.',
  facts: [
    { value: '>98%', label: 'purity of every batch' },
    { value: 'USA', label: 'raw materials' },
    { value: 'Dubai', label: 'production' },
  ],
  play: 'Watch the video',
};

export const catalog = {
  ...ru.catalog,
  eyebrow: 'Catalog',
  title: 'Refresh peptides',
  allLabel: 'Full catalog',
  more: 'Details',
  prev: 'Previous',
  next: 'Next',
  types: { pen: 'Injector pen', vial: 'Vial' },
  from: 'from',
};

export const celebrities = {
  ...ru.celebrities,
  eyebrow: 'Trusted by',
  title: 'Stars use our peptides',
  items: [
    { name: 'Oksana Samoilova', image: '/img/face1.webp' },
    { name: 'Alena Vodonaeva', image: '/img/face2.webp' },
    { name: 'Maria Pogrebnyak', image: '/img/face3.webp' },
    { name: 'Karina Nigay', image: '/img/face4.webp' },
    { name: 'Bianka', image: '/img/face5.webp' },
  ],
};

export const reviews = {
  eyebrow: 'Reviews',
  title: 'Our clients’ results',
  text: 'Real stories from people who went through a Refresh program, from choosing a protocol to the first results.',
  items: [
    { quote: 'After 2 months I noticed my skin became firmer and radiant. No cosmetologist injections: I do everything myself following the lessons.', name: 'Elena M.', plan: 'Standard', result: '2 months', avatar: '/img/young/avatar-elena.webp' },
    { quote: 'The VIP consultation helped me choose a protocol for my age and goals. The specialist explained everything that worried me.', name: 'Natalia V.', plan: 'VIP program', result: 'Protocol for my age', avatar: '/img/young/avatar-natalia.webp' },
    { quote: "I started with the Economy plan to see how it works. Now I'm on Standard, and my hair and nails have visibly improved.", name: 'Irina T.', plan: 'Standard', result: 'Hair and nails', avatar: '/img/young/avatar-irina.webp' },
  ],
};

export const journalTeaser = {
  ...ru.journalTeaser,
  eyebrow: 'Journal',
  title: 'Our journal',
  allLabel: 'All articles',
  readLabel: 'Read',
  titles: {
    ipamorelin: 'Ipamorelin: Natural Stimulation of Growth Hormone Production',
    kisspeptin: 'Kisspeptin: Sex Drive for Men and Women',
    selank: 'Selank: Eases Anxiety and Boosts Brain Function',
  } as Record<string, string>,
};

export const footerCta = {
  eyebrow: 'Start with a consultation',
  title: 'Create an account and choose a program with a specialist',
  slotLabel: 'Next available slot',
  slot: 'Tomorrow, 11:30',
  primary: { label: 'Create account', href: '/register' },
  secondary: { label: 'Book a consultation', href: '/app/contacts' },
};
