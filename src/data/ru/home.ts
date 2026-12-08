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
    // client copy, 2026-12-07
    { n: '01', title: 'Язык самого организма', text: 'Пептиды — это короткие цепочки аминокислот. Инсулин, окситоцин и гормон роста тоже пептиды. Терапия восполняет то, чего организму не хватает, в точной дозировке и в подходящий момент.', },
    { n: '02', title: 'Ключ к рецептору', text: 'Каждый пептид подходит к своему рецептору, как ключ к замку. Он соединяется с рецептором и даёт клетке команду: синтезировать коллаген, расщеплять жир или выравнивать гормональный фон.', },
    { n: '03', title: 'Работают с причиной', text: 'Пептиды не приглушают симптомы, а запускают собственные процессы восстановления. Поэтому эффект нарастает постепенно и сохраняется надолго.', },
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

/**
 * v2 iteration (/v2/ guest, /v2/member/ signed in; client feedback 2026-12-03, references ro.co and forhers.com).
 * Guest: one action in the hero (the catalogue). Member: the Ro / Hers cover with several actions in cards.
 * The AI assistant lives in the «100% онлайн» block (and the member cover); the trust cards are about the product.
 */
export const v2 = {
  /** /v2/ simple hero: one action, the catalogue (no plans since 2026-12-06) */
  hero: { stats: hero.stats.map((x, i) => (i === 0 ? { ...x, label: 'курсов по задачам' } : x)), text: 'Пептиды, курсы по задачам с готовым протоколом и личный кабинет с AI-ассистентом и лекциями.', primary: { label: 'Перейти в каталог', href: '/app/pharmacy' } },
  memberCover: {
    /** demo account until the page reads the signed-in user */
    title: 'С возвращением, Анна',
    // the member's current course (was «Ваш план» — plans are gone, 2026-12-06)
    plan: { label: 'Ваш курс', name: 'Снижение веса', price: 'Неделя 5', period: 'из 12', nextLabel: 'Следующая доставка по протоколу', next: '15 декабря', nextNote: 'Пептиды на месяц, доставка курьером', cta: 'Открыть курс', href: '/app' },
    ai: { title: 'AI-ассистент', text: 'Ответит на вопросы о курсе 24/7', cta: 'Открыть ассистента', href: '/app', ask: 'Когда следующая инъекция?', answer: 'Завтра в 9:00. Напомню за час.' },
    dirsTitle: 'Ваши курсы',
    status: { active: 'В процессе', done: 'Завершено', none: 'Не начато' },
    week: (n: number, t: number) => `Неделя ${n} из ${t}`,
    doneText: (t: number) => `Курс пройден · ${t} недель`,
    noneText: 'Подберём протокол под вашу цель',
    open: 'Открыть',
    start: 'Начать',
    /** demo progress per direction: active (week of total), done (course length), none */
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
    eyebrow: 'Каталог',
    title: 'Пептиды Refresh',
    start: 'Начать',
    more: 'Подробнее',
    order: 'Заказать',
    allLabel: 'Весь каталог',
    allHref: '/app/pharmacy',
    prev: 'Назад',
    next: 'Дальше',
    types: { pen: 'Ручка-инжектор', vial: 'Флакон', water: 'Растворитель' },
    from: 'от',   // several doses, one listed price: «от 35 000 ₽» (client, 2026-12-07)
    /** what each peptide is and the task it serves (by catalogue name) */
    info: {
      TIRZ: { what: 'тирзепатид', tag: 'Снижение веса', tone: 'weight' },
      RETATA: { what: 'ретатрутид', tag: 'Снижение веса', tone: 'weight' },
      Cagrilintide: { what: 'кагрилинтид', tag: 'Снижение веса', tone: 'weight' },
      'MOTS-c': { what: 'митохондриальный пептид', tag: 'Энергия и метаболизм', tone: 'energy' },
      '5-Amino-1MQ': { what: 'ингибитор NNMT', tag: 'Метаболизм', tone: 'energy' },
      'AOD-9604': { what: 'фрагмент гормона роста', tag: 'Сжигание жира', tone: 'fat' },
      'IGF-1 LR3': { what: 'фактор роста', tag: 'Восстановление', tone: 'recovery' },
    } as Record<string, { what: string; tag: string; tone: 'weight' | 'energy' | 'fat' | 'recovery' }>,
  },
  /** signed-in member's catalogue (/v2/member/): selections instead of one rail; demo data until the account is read */
  memberShop: {
    recent: {
      id: 'recent', icon: 'history', eyebrow: 'Ваши заказы', title: 'Недавно купленные', bought: 'Куплено', again: 'Повторить',
      items: [{ slug: 'tirz-pen', date: '18 ноября' }, { slug: 'bacterostatic-water', date: '18 ноября' }, { slug: 'vial-retata', date: '2 октября' }, { slug: 'mots-c-pen', date: '2 октября' }],
    },
    popular: {
      id: 'popular', icon: 'flame', eyebrow: 'Выбор клиентов', title: 'Наиболее популярные',
      items: [{ slug: 'tirz-pen' }, { slug: 'retata-pen' }, { slug: 'vial-tirz' }, { slug: 'mots-c-pen' }, { slug: 'vial-cagri' }, { slug: '5-amino-1mq-pen' }],
    },
    categories: {
      id: 'categories', icon: 'layout-grid', eyebrow: 'Каталог', title: 'Категории',
      count: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'товар' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'товара' : 'товаров'}`,
      items: [
        { tone: 'weight', name: 'Снижение веса' },
        { tone: 'energy', name: 'Энергия и метаболизм' },
        { tone: 'fat', name: 'Сжигание жира' },
        { tone: 'recovery', name: 'Восстановление' },
        { tone: 'extra', name: 'Растворители' },
      ],
    },
  },
  online: {
    eyebrow: 'Онлайн-сервис',
    title: '100% онлайн, 100% удобно',
    prev: 'Назад',
    next: 'Дальше',
    chat: { title: 'Пишите специалисту 24/7', image: '/img/v2/online-chat.webp', from: 'Специалист Refresh', text: 'Анна, получила ваше сообщение. Как самочувствие на новой дозировке?' },
    ai: { title: 'AI-ассистент в личном кабинете', ask: 'Можно пропустить инъекцию в выходные?', answer: 'Лучше не пропускать: сдвиньте её на утро понедельника. Я напомню.' },
    track: { title: 'Отслеживайте результат каждый день', label: 'Самочувствие', week: 'нед.' },
    delivery: { title: 'Доставка пептидов до двери', image: '/img/v2/delivery-box.webp', status: 'Заказ в пути', eta: 'Завтра' },
  },
  /** guest page: the personal account block (client, 2026-12-03, Hers «All-new app» → «такой блок нужен про личный
   *  кабинет»); there is no app yet, so the phone shows the web account */
  cabinet: {
    eyebrow: 'Личный кабинет',
    title: 'Ваша терапия под контролем',   // client copy, 2026-12-07
    text: 'Протокол, график инъекций и прогресс по неделям в одном кабинете. AI-ассистент на связи в любое время.',
    cta: 'Создать аккаунт',
    href: '/register',
    alt: 'Личный кабинет Refresh на экране телефона',
  },
  /** the courses section on v2 (user, 2026-12-06): it lists the courses, so it asks to pick one */
  directions: { eyebrow: 'С чего начать?', title: 'Выберите свой курс', text: '' },
  /** the final band above the footer: to the catalogue (client structure, 2026-12-06; was the plan choice) */
  footerCta: {
    title: 'Всё, что нужно для результата, — в нашем каталоге', // no «протокол»: not an everyday word (user, 2026-12-06)
    primary: { label: 'Перейти в каталог', href: '/app/pharmacy' },
  },
  /** /v2/ro/ — the guest homepage with Ro-style cards instead of the hero (user, 2026-12-04) */
  ro: {
    title: 'Здоровее с Refresh',
    points: [
      { icon: 'badge-check', text: 'Под наблюдением специалистов клиники' },
      { icon: 'flask-conical', text: 'Чистота ≥98%, сертификат на каждую партию' },
      { icon: 'factory', text: 'Собственное производство: сырьё из США, Дубай' },
      { icon: 'monitor-smartphone', text: '100% онлайн: от подбора до доставки' },
    ],
    // hero entries (client, 2026-12-06): the catalogue, courses, the AI assistant, the franchise. The catalogue needs no
    // account — the cart is built without a registration wall; its card shows popular products, nothing moving (user)
    catalog: { title: 'Каталог пептидов', text: 'Соберите корзину без регистрации' },
    start: 'В каталог',
    href: '/app/pharmacy',
    shelf: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'товар' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'товара' : 'товаров'} в каталоге`,
    // the courses (one per task) turn on a wheel round the card's bottom-left corner, each with its preview — a face
    // and the course's key products (src/data/ro-courses.ts); «Все курсы» leads to the courses section (user, 2026-12-06)
    protocol: { title: 'Курсы по задачам с готовым протоколом', badge: 'новинка', courses: directions.map((d) => ({ slug: d.slug, name: d.title, text: d.subtitle })), cta: 'Все курсы', href: '#directions' },
    ai: { title: 'AI-ассистент и лекции в кабинете', image: '/img/v2/cabinet-ru-mobile.webp', href: '/app', go: 'Открыть кабинет' },
    b2b: { title: 'Станьте частью франшизы Refresh', image: '/img/v2/ro/float-vial.webp', href: 'https://franchise.refresh-online.com/?utm_source=retail&utm_medium=refresh-online.com', go: 'Франшиза Refresh' },
  },
  trust: {
    eyebrow: 'Почему нам доверяют',
    title: 'Мы сами производим наши пептиды', // was «Качество, которое можно проверить» (user, 2026-12-06)
    text: 'Сырьё из США, производство в Дубае. Каждую партию проверяет независимая лаборатория.',
    items: [
      { icon: 'flask-conical', title: 'Чистота ≥98%', text: 'Независимое тестирование чистоты методом HPLC с оформлением Certificate of Analysis (COA).', link: { label: 'Посмотреть сертификаты', href: 'https://refresh-online.com/legal/certificates' } },
      { icon: 'factory', title: 'Собственное производство', text: 'Сырьё из США, производство в Дубае. Контролируем каждый этап, от сырья до доставки.' },
      { icon: 'stethoscope', title: 'Экспертная поддержка врачей', text: 'Онлайн-консультации, индивидуальные рекомендации и профессиональное медицинское сопровождение.' },
    ],
  },
  videos: {
    eyebrow: 'Видеоотзывы',
    title: 'Истории наших клиентов',
    text: 'Реальные люди о своём курсе Refresh.',
    soon: 'Видео скоро',
    /** quotes changing beside the moving videos, like ro.co (user, 2026-12-06); placeholders until real reviews */
    quotes: [
      { text: 'За три месяца минус 9 кг, и вес держится. Всё онлайн, без очередей и походов по врачам.', name: 'Анна', topic: 'Снижение веса' },
      { text: 'Кожа стала плотнее и сияет — подруги спрашивают, что я делаю.', name: 'Мария', topic: 'Красота и anti-age' },
      { text: 'Специалист на связи в любое время, а ассистент напоминает об уколах. Очень удобно.', name: 'Ольга', topic: 'Женское здоровье' },
      { text: 'Энергии хватает на весь день, и сплю лучше, чем за последние годы.', name: 'Ирина', topic: 'Энергия и восстановление' },
    ],
    /** placeholders until the client sends the videos; the tag is the product line the person took */
    items: [
      { tag: 'GLP', topic: 'Снижение веса' },
      { tag: 'GLOW', topic: 'Кожа и сияние' },
      { tag: 'NAD', topic: 'Энергия' },
      { tag: 'GLP', topic: 'Снижение веса' },
      { tag: 'NAD', topic: 'Энергия' },
      { tag: 'GLOW', topic: 'Кожа и сияние' },
    ],
  },
};
