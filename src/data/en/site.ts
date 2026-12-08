// Shared site data, English. Texts from the EN version of refresh-online.com (2026-11-27);
// the franchise link label is untranslated on the original and translated here.
import { company as ruCompany, docs as ruDocs } from '../ru/site';

export const brand = {
  name: 'Refresh Online',
  tagline: 'Personal peptide therapy and preventive medicine under the supervision of clinic specialists.',
  description: 'Personal peptide therapy and preventive care programs supervised by medical professionals.',
  copyright: '© 2026 Refresh Online. All rights reserved.',
};

export const franchise = {
  label: 'For partners',
  labelLong: 'For partners',
  href: 'https://franchise.refresh-online.com/?utm_source=retail&utm_medium=refresh-online.com',
};

export const mainNav = [
  { label: 'Directions', href: '/en/#directions', menu: 'directions' },
  { label: 'Catalog', href: '/en/#catalog' },
  { label: 'How it works', href: '/en/#how-it-works' },
  { label: 'Journal', href: '/journal' },
  { label: 'Contacts', href: '/app/contacts' },
];

export const navMenu = {
  eyebrow: 'Directions',
  feature: { label: 'Find your program', href: '/onboarding/program', image: '/img/young/hero-mobile-y4e.webp' },
  featureV2: { label: 'Go to the catalogue', href: '/app/pharmacy' },
};

export const authNav = {
  login: { label: 'Sign in', href: '/login' },
  register: { label: 'Create account', href: '/register' },
  book: { label: 'Get started', href: '/app/contacts' },
  cabinet: { label: 'My account', href: '/app' },
};

export const languages = [
  { code: 'RU', locale: 'ru', href: '/' },
  { code: 'EN', locale: 'en', href: '/en/' },
];

export const v2Nav = { courses: 'Courses', coursesShort: 'Courses' };

export const bottomNav = [
  { label: 'Home', href: '/en/', icon: 'house' },
  { label: 'Programs', href: '/en/#directions', icon: 'layout-grid' },
  { label: 'Catalog', href: '/app/pharmacy', icon: 'shopping-bag' },
  { label: 'Account', href: '/login', icon: 'user-round' },
];
export const contactFab = { label: 'Contact us', href: '/app/contacts', icon: 'phone' };

export const docs = {
  oferta: { label: 'Public offer', href: ruDocs.oferta.href },
  privacy: { label: 'Privacy policy', href: ruDocs.privacy.href },
  consent: { label: 'Consent to personal data processing', href: ruDocs.consent.href },
  payment: { label: 'Payment and refunds', href: ruDocs.payment.href },
  delivery: { label: 'Delivery and service acceptance', href: ruDocs.delivery.href },
  requisites: { label: 'Company details', href: ruDocs.requisites.href },
  certificates: { label: 'Our certificates', href: ruDocs.certificates.href },
  license: { label: 'License', href: ruDocs.license.href },
};

export const company = {
  ...ruCompany,
  name: 'Service Trade LLC',
  addressShort: '3A, Room 34, Krasnaya St. (Lvovsky district), Podolsk, Moscow Region, 142155, Russia',
  address: '3A, Room 34, Krasnaya St. (Lvovsky district), Podolsk, Moscow Region, 142155, Russia',
};

export const footer = {
  links: [docs.oferta, docs.privacy, docs.consent, docs.payment, docs.delivery, docs.requisites, docs.certificates, docs.license],
  paymentLabel: 'Payment methods:',
  labels: { address: 'Address:', phone: 'Tel.:', email: 'Email:' },
  paymentImage: { src: '/img/vertical_logos.webp', alt: 'MIR, SBP, Visa, Mastercard, payments via PayKeeper' },
};

export const ageGate = {
  badge: '21+',
  title: 'Are you 21 or older?',
  text: 'The site contains information about peptide products of a <strong>research nature</strong>. It is not a medicinal product and is not intended to diagnose, treat, or prevent any disease.',
  yes: "Yes, I'm 21 or older",
  no: "I'm under 21",
  note: 'By clicking “Yes” you confirm your age and acknowledge the research nature of these products.',
};
