// Shared site data: brand, navigation, footer, company. Texts copied from refresh-online.com (2026-11-27).

export const brand = {
  name: 'Refresh Online',
  tagline: 'Персональная пептидная терапия и превентивная медицина под наблюдением специалистов клиники.',
  description: 'Персональная программа пептидной терапии и превентивной медицины под наблюдением специалистов клиники.',
  copyright: '© 2026 Refresh Online. Все права защищены.',
};

export const franchise = {
  label: 'Для партнёров',
  labelLong: 'Для партнёров',
  href: 'https://franchise.refresh-online.com/?utm_source=retail&utm_medium=refresh-online.com',
};

export const mainNav = [
  { label: 'Направления', href: '/#directions', menu: 'directions' },
  { label: 'Каталог', href: '/#catalog' },
  { label: 'Как это работает', href: '/#how-it-works' },
  { label: 'Журнал', href: '/journal' },
  { label: 'Контакты', href: '/app/contacts' },
];

/** Dropdown under «Направления»: list of directions + a feature card (header reference, Figma 15:110). */
export const navMenu = {
  eyebrow: 'Направления',
  feature: { label: 'Подобрать программу', href: '/onboarding/program', image: '/img/young/hero-mobile-y4e.webp' },
  /** v2: no programs / plans any more (2026-12-06) — the card leads to the catalogue */
  featureV2: { label: 'Перейти в каталог', href: '/app/pharmacy' },
};

export const authNav = {
  login: { label: 'Войти', href: '/login' },
  register: { label: 'Создать аккаунт', href: '/register' },
  book: { label: 'Начать', href: '/app/contacts' },
  cabinet: { label: 'Кабинет', href: '/app' },
};

export const languages = [
  { code: "RU", locale: "ru", href: "/" },
  { code: "EN", locale: "en", href: "/en/" },
];

/** v2 (user, 2026-12-06): the directions are called courses everywhere — the header link, its menu, the bottom bar */
export const v2Nav = { courses: 'Курсы', coursesShort: 'Курсы' };

/** Mobile bottom bar (the original shows it below 1024px). */
export const bottomNav = [
  { label: 'Главная', href: '/', icon: 'house' },
  { label: 'Направ.', href: '/#directions', icon: 'layout-grid' },
  { label: 'Каталог', href: '/app/pharmacy', icon: 'shopping-bag' },
  { label: 'Кабинет', href: '/login', icon: 'user-round' },
];
export const contactFab = { label: 'Связаться', href: '/app/contacts', icon: 'phone' };

export const docs = {
  oferta: { label: 'Публичная оферта', href: '/legal/oferta' },
  privacy: { label: 'Политика конфиденциальности', href: '/docs/Политика конфиденциальности.pdf' },
  consent: { label: 'Согласие на обработку персональных данных', href: '/docs/Согласие_на_обработку_персональных_данных.pdf' },
  payment: { label: 'Оплата и возврат', href: '/legal/payment' },
  delivery: { label: 'Доставка и получение услуги', href: '/legal/delivery' },
  requisites: { label: 'Реквизиты компании', href: '/legal/requisites' },
  certificates: { label: 'Наши сертификаты', href: '/legal/certificates' },
  license: { label: 'Лицензия', href: '/docs/litsenziya-roszdravnadzor.pdf' },
};

export const company = {
  name: 'ООО «Сервис Трейд»',
  fullName: 'Общество с ограниченной ответственностью «Сервис Трейд»',
  address: '142155, Московская область, г. Подольск, ул. Красная (Львовский мкр.), д. 3А, кв. 34',
  addressShort: '142155, Московская обл., г. Подольск, ул. Красная (Львовский мкр.), д. 3А, кв. 34',
  inn: '5036142294',
  kpp: '503601001',
  ogrn: '1145074009453',
  phone: '+7 (925) 163-21-91',
  phoneHref: 'tel:+79251632191',
  email: 'info@refresh-online.com',
  emailHref: 'mailto:info@refresh-online.com',
  telegram: 'https://t.me/managerrefreshonline_bot',
  aiChat: '/chat',
};

export const footer = {
  links: [docs.oferta, docs.privacy, docs.consent, docs.payment, docs.delivery, docs.requisites, docs.certificates, docs.license],
  paymentLabel: 'Способы оплаты:',
  labels: { address: 'Адрес:', phone: 'Тел.:', email: 'Email:' },
  /** One image with МИР, СБП, Visa, Mastercard, PayKeeper stacked vertically. */
  paymentImage: { src: '/img/vertical_logos.webp', alt: 'МИР, СБП, Visa, Mastercard, PayKeeper' },
};

/** Age gate shown on /app/* pages of the original. */
export const ageGate = {
  badge: '21+',
  title: 'Вам уже исполнился 21 год?',
  text: 'Сайт содержит информацию о пептидной продукции <strong>исследовательского характера</strong>. Она не является лекарственным средством и не предназначена для диагностики, лечения или профилактики заболеваний.',
  yes: 'Да, мне есть 21 год',
  no: 'Мне нет 21 года',
  note: 'Нажимая «Да», вы подтверждаете свой возраст и осознаёте исследовательский характер продукции.',
};
