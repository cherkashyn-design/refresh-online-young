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
    { n: '01', title: "The body's own language", text: 'Peptides are short chains of amino acids. Insulin, oxytocin and growth hormone are peptides too. Therapy restores what your body lacks, in a precise dose and at the right moment.' },
    { n: '02', title: 'A key to the receptor', text: 'Each peptide fits its receptor like a key fits a lock. It binds to the receptor and gives the cell a command: build collagen, break down fat or even out hormones.' },
    { n: '03', title: 'They work on the cause', text: "Peptides don't mute symptoms, they start the body's own recovery. So the effect builds gradually and lasts." },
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

/** v2 iteration (/en/v2/ guest, /en/v2/member/ signed in) — see src/data/ru/home.ts. */
export const v2 = {
  hero: { stats: hero.stats.map((x, i) => (i === 0 ? { ...x, label: 'courses for your goal' } : x)), text: 'Peptides, courses for your goal with a ready protocol, and an account with an AI assistant and lectures.', primary: { label: 'Go to the catalogue', href: '/app/pharmacy' } },
  memberCover: {
    title: 'Welcome back, Anna',
    plan: { label: 'Your course', name: 'Weight loss', price: 'Week 5', period: 'of 12', nextLabel: 'Next delivery on your protocol', next: 'December 15', nextNote: 'A month of peptides, courier delivery', cta: 'Open the course', href: '/app' },
    ai: { title: 'AI assistant', text: 'Answers about your course 24/7', cta: 'Open the assistant', href: '/app', ask: 'When is my next injection?', answer: 'Tomorrow at 9:00. I’ll remind you an hour before.' },
    dirsTitle: 'Your courses',
    status: { active: 'In progress', done: 'Completed', none: 'Not started' },
    week: (n: number, t: number) => `Week ${n} of ${t}`,
    doneText: (t: number) => `Course completed · ${t} weeks`,
    noneText: 'We’ll match a protocol to your goal',
    open: 'Open',
    start: 'Start',
    progress: {
      'weight-loss': { state: 'active', week: 5, total: 12 },
      hair: { state: 'active', week: 2, total: 8 },
      beauty: { state: 'done', total: 12 },
      women: { state: 'none' },
      hormones: { state: 'none' },
      energy: { state: 'none' },
    } as Record<string, { state: 'active' | 'done' | 'none'; week?: number; total?: number }>,
  },
  products: {
    eyebrow: 'Catalog',
    title: 'Refresh peptides',
    start: 'Start',
    more: 'Learn more',
    order: 'Order',
    allLabel: 'Full catalog',
    allHref: '/app/pharmacy',
    prev: 'Back',
    next: 'Next',
    types: { pen: 'Injector pen', vial: 'Vial', water: 'Diluent' },
    from: 'from',   // several doses, one listed price: «от 35 000 ₽» (client, 2026-12-07)
    info: {
      TIRZ: { what: 'tirzepatide', tag: 'Weight loss', tone: 'weight' },
      RETATA: { what: 'retatrutide', tag: 'Weight loss', tone: 'weight' },
      Cagrilintide: { what: 'cagrilintide', tag: 'Weight loss', tone: 'weight' },
      'MOTS-c': { what: 'mitochondrial peptide', tag: 'Energy & metabolism', tone: 'energy' },
      '5-Amino-1MQ': { what: 'NNMT inhibitor', tag: 'Metabolism', tone: 'energy' },
      'AOD-9604': { what: 'growth hormone fragment', tag: 'Fat burning', tone: 'fat' },
      'IGF-1 LR3': { what: 'growth factor', tag: 'Recovery', tone: 'recovery' },
    } as Record<string, { what: string; tag: string; tone: 'weight' | 'energy' | 'fat' | 'recovery' }>,
  },
  memberShop: {
    recent: {
      id: 'recent', icon: 'history', eyebrow: 'Your orders', title: 'Recently bought', bought: 'Bought', again: 'Reorder',
      items: [{ slug: 'tirz-pen', date: 'November 18' }, { slug: 'bacterostatic-water', date: 'November 18' }, { slug: 'vial-retata', date: 'October 2' }, { slug: 'mots-c-pen', date: 'October 2' }],
    },
    popular: {
      id: 'popular', icon: 'flame', eyebrow: 'Clients’ choice', title: 'Most popular',
      items: [{ slug: 'tirz-pen' }, { slug: 'retata-pen' }, { slug: 'vial-tirz' }, { slug: 'mots-c-pen' }, { slug: 'vial-cagri' }, { slug: '5-amino-1mq-pen' }],
    },
    categories: {
      id: 'categories', icon: 'layout-grid', eyebrow: 'Catalog', title: 'Categories',
      count: (n: number) => `${n} ${n === 1 ? 'product' : 'products'}`,
      items: [
        { tone: 'weight', name: 'Weight loss' },
        { tone: 'energy', name: 'Energy & metabolism' },
        { tone: 'fat', name: 'Fat burning' },
        { tone: 'recovery', name: 'Recovery' },
        { tone: 'extra', name: 'Diluents' },
      ],
    },
  },
  online: {
    eyebrow: 'Online care',
    title: '100% online, 100% convenient',
    prev: 'Back',
    next: 'Next',
    chat: { title: 'Message your specialist 24/7', image: '/img/v2/online-chat.webp', from: 'Refresh specialist', text: 'Anna, got your message. How are you feeling on the new dose?' },
    ai: { title: 'An AI assistant in your account', ask: 'Can I skip an injection at the weekend?', answer: 'Better not to: move it to Monday morning. I’ll remind you.' },
    track: { title: 'Track your progress every day', label: 'Wellbeing', week: 'wk' },
    delivery: { title: 'Peptides delivered to your door', image: '/img/v2/delivery-box.webp', status: 'Order on its way', eta: 'Tomorrow' },
  },
  cabinet: {
    eyebrow: 'Personal account',
    title: 'Your therapy under control',
    text: 'Your protocol, injection schedule and week-by-week progress in one account. An AI assistant on hand at any time.',
    cta: 'Create an account',
    href: '/register',
    alt: 'The Refresh account on a phone screen',
  },
  directions: { eyebrow: 'Where to start?', title: 'Choose your course', text: '' },
  footerCta: {
    title: 'Everything you need for results is in our catalogue',
    primary: { label: 'Go to the catalogue', href: '/app/pharmacy' },
  },
  ro: {
    title: 'Healthier with Refresh',
    points: [
      { icon: 'badge-check', text: 'Supervised by clinic specialists' },
      { icon: 'flask-conical', text: 'Purity ≥98%, a certificate for every batch' },
      { icon: 'factory', text: 'Our own production: US raw materials, Dubai' },
      { icon: 'monitor-smartphone', text: '100% online, from matching to delivery' },
    ],
    catalog: { title: 'Peptide catalogue', text: 'Fill your cart without signing up' },
    start: 'To the catalogue',
    href: '/app/pharmacy',
    shelf: (n: number) => `${n} products in the catalogue`,
    protocol: { title: 'Courses for your goal, with a ready protocol', badge: 'new', courses: Object.entries(dirText).map(([slug, d]) => ({ slug, name: d.title, text: d.text })), cta: 'All courses', href: '#directions' },
    ai: { title: 'An AI assistant and lectures in your account', image: '/img/v2/cabinet-en-mobile.webp', href: '/app', go: 'Open my account' },
    b2b: { title: 'Become part of the Refresh franchise', image: '/img/v2/ro/float-vial.webp', href: 'https://franchise.refresh-online.com/?utm_source=retail&utm_medium=refresh-online.com', go: 'Refresh franchise' },
  },
  trust: {
    eyebrow: 'Why people trust us',
    title: 'We make our peptides ourselves',
    text: 'Raw materials from the USA, made in Dubai. An independent lab tests every batch.',
    items: [
      { icon: 'flask-conical', title: 'Purity ≥98%', text: 'Independent HPLC purity testing with a Certificate of Analysis (COA) for every batch.', link: { label: 'See the certificates', href: 'https://refresh-online.com/legal/certificates' } },
      { icon: 'factory', title: 'Our own production', text: 'Raw materials from the USA, made in Dubai. We control every step, from raw material to delivery.' },
      { icon: 'stethoscope', title: 'Expert medical support', text: 'Online consultations, personal recommendations and professional medical guidance.' },
    ],
  },
  videos: {
    eyebrow: 'Video reviews',
    title: 'Stories from our clients',
    text: 'Real people on their Refresh course.',
    soon: 'Video coming soon',
    quotes: [
      { text: 'Minus 9 kg in three months, and the weight stays off. All online, no queues and no clinic visits.', name: 'Anna', topic: 'Weight loss' },
      { text: 'My skin is firmer and glowing — my friends keep asking what I do.', name: 'Maria', topic: 'Beauty and anti-aging' },
      { text: 'A specialist is always there, and the assistant reminds me about my injections. So convenient.', name: 'Olga', topic: "Women's health" },
      { text: 'I have energy for the whole day and sleep better than in years.', name: 'Irina', topic: 'Energy and recovery' },
    ],
    items: [
      { tag: 'GLP', topic: 'Weight loss' },
      { tag: 'GLOW', topic: 'Skin & glow' },
      { tag: 'NAD', topic: 'Energy' },
      { tag: 'GLP', topic: 'Weight loss' },
      { tag: 'NAD', topic: 'Energy' },
      { tag: 'GLOW', topic: 'Skin & glow' },
    ],
  },
};
