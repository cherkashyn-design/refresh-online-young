// Six directions: homepage cards + /app/directions/[slug] pages.

const included = (specialist: string, standardPrice: string) => [
  { icon: 'inc-flask', title: '3 программы', meta: `Эконом 20 000 ₽ · Стандарт ${standardPrice} · VIP 250 000 ₽` },
  { icon: 'inc-sparkle', title: specialist, meta: 'Подбор протокола · 24/7', badge: 'AI', highlight: true },
  { icon: 'inc-endo', title: 'Консультация эндокринолога', meta: 'Только на VIP' },
  { icon: 'inc-book', title: '3 урока и гайды', meta: 'От механики до техники инъекций' },
  { icon: 'inc-heart', title: 'Трекинг результата', meta: 'Ежедневное отслеживание состояния' },
];

export const directionPage = {
  choose: { label: 'Выбрать программу →', href: '/onboarding/program' },
  eyebrow: 'Пептидная терапия',
  beforeAfterLabel: 'Фото до / после',
  includedEyebrow: 'Внутри направления',
  includedTitle: 'Что вы получаете',
  buy: { label: 'Купить программу', href: '/onboarding/program' },
  register: { label: 'Создать аккаунт', href: '/register' },
};

export const directions = [
  {
    slug: 'weight-loss', icon: 'dir-weight-loss', title: 'Снижение веса', subtitle: 'Здоровое снижение веса и улучшение метаболизма',
    cardImage: '/img/body.webp', programLabel: 'Снижение веса',
    intro: { title: 'Метаболизм', titleAccent: 'изнутри', text: 'Пептиды метаболизма — биологические сигналы, которые запускают липолиз, регулируют инсулин и улучшают чувствительность тканей на клеточном уровне.' },
    stats: [{ value: '−8%', label: 'Жировая масса · за курс' }, { value: '+22%', label: 'Скорость метаболизма' }, { value: '89%', label: 'Довольных клиенток' }],
    beforeAfter: ['/img/snizhenie_vesa_v1_pair.webp', '/img/snizhenie_vesa_v2_pair.webp', '/img/snizhenie_vesa_v3_pair.webp'],
    included: included('AI Weight Specialist', '39 000 ₽'),
  },
  {
    slug: 'beauty', icon: 'dir-beauty', title: 'Красота и anti-age', subtitle: 'Молодость кожи, упругость и естественное сияние',
    cardImage: '/img/krasota.webp', programLabel: 'Красота & омоложение',
    intro: { title: 'Молодость', titleAccent: 'изнутри', text: 'Пептиды красоты — биологические сигналы, которые запускают коллаген, эластин и гиалуроновую кислоту на клеточном уровне.' },
    stats: [{ value: '+40%', label: 'Плотность кожи · за курс' }, { value: '−5л.', label: 'Визуально · за курс' }, { value: '92%', label: 'Довольных клиенток' }],
    beforeAfter: ['/img/krasota_anti_v1b_pair.webp', '/img/krasota_anti_v2b_pair.webp', '/img/krasota_anti_v3_pair.webp'],
    included: included('AI Peptide Specialist', '59 000 ₽'),
  },
  {
    slug: 'hair', icon: 'dir-hair', title: 'Здоровье волос', subtitle: 'Рост, густота и укрепление волос изнутри',
    cardImage: '/img/hair.webp', programLabel: 'Здоровье волос',
    intro: { title: 'Сила', titleAccent: 'волоса', text: 'Пептиды для волос стимулируют луковицы, питают кератиновую структуру и замедляют сезонное выпадение на клеточном уровне.' },
    stats: [{ value: '+35%', label: 'Густота · за курс' }, { value: '−60%', label: 'Выпадение · за курс' }, { value: '87%', label: 'Довольных клиенток' }],
    beforeAfter: ['/img/zdorovie_volos_v1_pair.webp', '/img/zdorovie_volos_v2_pair.webp', '/img/zdorovie_volos_v3_pair.webp'],
    included: included('AI Hair Specialist', '49 000 ₽'),
  },
  {
    slug: 'women', icon: 'dir-women', title: 'Женское здоровье', subtitle: 'Энергия, либидо и уверенность в себе',
    cardImage: '/img/life.webp', programLabel: 'Женское здоровье',
    intro: { title: 'Женское', titleAccent: 'здоровье', text: 'Пептиды женского здоровья нормализуют гормональный фон, снижают симптомы ПМС и поддерживают репродуктивную систему.' },
    stats: [{ value: '−70%', label: 'Симптомы ПМС · за курс' }, { value: '+45%', label: 'Гормональный баланс' }, { value: '91%', label: 'Довольных клиенток' }],
    beforeAfter: ['/img/zhenskoe_zdorovie_v1_pair.webp', '/img/zhenskoe_zdorovie_v2_pair.webp'],
    included: included('AI Women Specialist', '58 000 ₽'),
  },
  {
    slug: 'hormones', icon: 'dir-hormones', title: 'Гормональный баланс', subtitle: 'Гармония гормонов и общее благополучие',
    cardImage: '/img/balance.webp', programLabel: 'Гормональный баланс',
    intro: { title: 'Гормональный', titleAccent: 'баланс', text: 'Пептиды эндокринной системы восстанавливают гормональный фон, улучшают работу щитовидной железы и надпочечников.' },
    stats: [{ value: '+38%', label: 'Уровень энергии · за курс' }, { value: '−50%', label: 'Симптомы усталости' }, { value: '88%', label: 'Довольных клиенток' }],
    beforeAfter: ['/img/gormonalny_balans_v1_pair.webp', '/img/gormonalny_balans_v2_pair.webp', '/img/gormonalny_balans_v3_pair.webp'],
    included: included('AI Hormone Specialist', '54 000 ₽'),
  },
  {
    slug: 'energy', icon: 'dir-energy', title: 'Энергия и восстановление', subtitle: 'Больше энергии, лучше сон и высокая работоспособность',
    cardImage: '/img/energy.webp', programLabel: 'Энергия и восстановление',
    intro: { title: 'Энергия', titleAccent: 'и жизнь', text: 'Пептиды долголетия активируют митохондрии, замедляют клеточное старение и повышают уровень жизненной энергии.' },
    stats: [{ value: '+55%', label: 'Уровень энергии · за курс' }, { value: '−40%', label: 'Оксидативный стресс' }, { value: '94%', label: 'Довольных клиенток' }],
    beforeAfter: ['/img/energiya_vosstanovlenie_v1_pair.webp', '/img/energiya_vosstanovlenie_v2_pair.webp', '/img/energiya_vosstanovlenie_v3_pair.webp'],
    included: included('AI Longevity Specialist', '54 000 ₽'),
  },
];

export type Direction = (typeof directions)[number];
