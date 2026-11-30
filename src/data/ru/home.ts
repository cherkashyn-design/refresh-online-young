// Homepage content — "Young" variant. Structure and copy follow the client's Figma notes
// (Refresh-Online, node 15:107, 2026-11-27): no FAQ, catalog after production, journal = «Наш журнал».
import { directions } from '../directions';

export const hero = {
  badge: 'Под наблюдением специалистов клиники',
  /** used instead of `badge` when the full tag would wrap to two or more lines (Hero.astro) */
  badgeShort: 'Под наблюдением специалистов',
  title: 'Пептидная терапия, которая работает с причиной',
  text: 'Персональная программа пептидной терапии и превентивной медицины. Подберём протокол под ваши цели и будем рядом весь курс.',
  primary: { label: 'Подобрать программу', href: '/onboarding/program' },
  secondary: { label: 'Смотреть каталог', href: '#catalog' },
  image: { src: '/img/young/hero-desktop-y4e.webp', width: 2200, height: 1232, alt: 'Улыбающаяся девушка держит флакон пептидов Young 4EVER' },
  imageMobile: { src: '/img/young/hero-mobile-y4e.webp', width: 1000, height: 1786, alt: 'Улыбающаяся девушка держит флакон пептидов Young 4EVER' },
  stats: [
    { value: '6', label: 'направлений терапии', icon: 'layout-grid' },
    { value: '24/7', label: 'специалист на связи', icon: 'headset' },
    { value: '98%', label: 'чистота пептидов', icon: 'shield-check' },
  ],
};

/** object-position per photo so crops keep faces/heads (menu card is landscape, cards are 3:4). */
const dirFocus: Record<string, string> = { 'weight-loss': '50% 30%', beauty: '50% 22%', hair: '50% 18%', women: '50% 18%', hormones: '50% 22%', energy: '60% 30%' };

const dirImages: Record<string, string> = {
  'weight-loss': '/img/young/dir-weight-loss.webp',
  beauty: '/img/young/dir-beauty.webp',
  hair: '/img/young/dir-hair.webp',
  women: '/img/young/dir-women.webp',
  hormones: '/img/young/dir-hormones.webp',
  energy: '/img/young/dir-energy.webp',
};

export const directionsSection = {
  id: 'directions',
  eyebrow: '6 направлений',
  title: 'С чем помогают пептиды',
  text: 'Выберите задачу, а мы подберём протокол, дозировку и сопровождение под неё.',
  moreLabel: 'Подробнее',
  prev: 'Назад',
  next: 'Дальше',
  items: directions.map((d) => ({ slug: d.slug, title: d.title, text: d.subtitle, icon: d.icon, focus: dirFocus[d.slug] ?? '50% 30%', image: dirImages[d.slug] ?? d.cardImage, href: `/app/directions/${d.slug}` })),
};

export const peptides = {
  id: 'how-it-works',
  eyebrow: 'Как работают пептиды',
  title: 'Короткие белковые сигналы, которые тело уже умеет читать',
  cta: { label: 'Записаться на консультацию', href: '/app/contacts' },
  items: [
    { n: '01', title: 'Природная молекула', text: 'Пептиды это цепочки аминокислот, которые организм и так использует для восстановления, роста и баланса. Мы даём их в нужном количестве и в нужное время.', },
    { n: '02', title: 'Используют природные механизмы', text: 'Пептид находит свой рецептор на клетке и включает механизм, заложенный природой: выработку коллагена, сжигание жира или гормональный баланс.', },
    { n: '03', title: 'Не маскируют симптом, а решают проблему', text: 'Они действуют точечно и на источник: запускают собственный ресурс тела, поэтому результат ощущается глубже и держится дольше.', },
  ],
};

export const production = {
  id: 'production',
  eyebrow: 'Собственное производство',
  title: 'Производство наше, качество контролируем сами',
  text: 'Сырьё из США, производство в Дубае. Каждая партия проходит проверку чистоты, прежде чем попасть к вам.',
  facts: [
    { value: '>98%', label: 'чистота каждой партии' },
    { value: 'США', label: 'сырьё' },
    { value: 'Дубай', label: 'производство' },
  ],
  video: { webm: '/video/production.webm', mp4: '/video/production.mp4', poster: '/img/production-poster.webp' },
  play: 'Смотреть видео',
};

export const catalog = {
  id: 'catalog',
  eyebrow: 'Каталог',
  title: 'Пептиды Refresh',
  allLabel: 'Весь каталог',
  allHref: '/app/pharmacy',
  more: 'Подробнее',
  prev: 'Назад',
  next: 'Дальше',
  types: { pen: 'Ручка-инжектор', vial: 'Флакон' },
  from: 'от',
};

export const celebrities = {
  eyebrow: 'Нам доверяют',
  title: 'Наши пептиды используют звёзды',
  items: [
    { name: 'Оксана Самойлова', image: '/img/face1.webp' },
    { name: 'Алёна Водонаева', image: '/img/face2.webp' },
    { name: 'Мария Погребняк', image: '/img/face3.webp' },
    { name: 'Карина Нигай', image: '/img/face4.webp' },
    { name: 'Бьянка', image: '/img/face5.webp' },
  ],
};

export const reviews = {
  eyebrow: 'Отзывы',
  title: 'Результаты наших клиентов',
  text: 'Реальные истории тех, кто прошёл программу Refresh от подбора протокола до первых результатов.',
  items: [
    { quote: 'После 2 месяцев заметила, что кожа стала плотнее и сияющей. Никаких уколов у косметолога, всё самостоятельно по урокам.', name: 'Елена М.', plan: 'Стандарт', result: '2 месяца', avatar: '/img/young/avatar-elena.webp' },
    { quote: 'VIP-консультация помогла подобрать протокол под мой возраст и задачи. Специалист объяснил всё, что меня беспокоило.', name: 'Наталья В.', plan: 'VIP-программа', result: 'Протокол под возраст', avatar: '/img/young/avatar-natalia.webp' },
    { quote: 'Начала с эконома, чтобы разобраться. Теперь на Стандарте, и качество волос и ногтей заметно улучшилось.', name: 'Ирина Т.', plan: 'Стандарт', result: 'Волосы и ногти', avatar: '/img/young/avatar-irina.webp' },
  ],
};

export const journalTeaser = {
  eyebrow: 'Журнал',
  title: 'Наш журнал',
  allLabel: 'Все статьи',
  allHref: '/journal',
  readLabel: 'Читать',
  titles: {} as Record<string, string>,
};

export const footerCta = {
  eyebrow: 'Начните с консультации',
  title: 'Создайте аккаунт и подберите программу со специалистом',
  slotLabel: 'Ближайший слот',
  slot: 'Завтра, 11:30',
  primary: { label: 'Создать аккаунт', href: '/register' },
  secondary: { label: 'Записаться на консультацию', href: '/app/contacts' },
};
