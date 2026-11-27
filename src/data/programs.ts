// /onboarding/program (three tiers) and /program/[tier] (direction picker).
import { directions } from './directions';

export const programsPage = {
  eyebrow: 'Выберите свою программу',
  title: 'Три уровня',
  titleAccent: 'поддержки',
  text: 'От самостоятельного обучения до персонального ведения со специалистом.',
  skip: { label: 'Продолжить без покупки', href: '/' },
  footnote: ['Можно перейти между уровнями в любой момент', 'отмена в 1 клик'],
  defaultTier: 'standard',
};

export const tiers = [
  {
    slug: 'economy', tab: 'Эконом', badge: '01 · Самообучение', name: 'Эконом', text: 'Для самостоятельных — учитесь и применяйте сами.',
    price: '20 000 ₽', period: '/ единоразово', tone: 'light',
    features: ['Видеоуроки: как применять пептиды', 'Базовая самостоятельная программа', 'Доступ к библиотеке уроков', 'Участие в сообществе (Q&A)'],
  },
  {
    slug: 'standard', tab: 'Стандарт', badge: '★ Популярный', meta: '02 · Стандарт', name: 'Стандарт', text: 'Пептиды включены + расширенные гайды + ежемесячные чек-ины.',
    price: '70 000 ₽', period: '/ месяц', tone: 'accent', popular: true,
    features: ['Все видеоуроки', 'Пептиды включены с доставкой', 'Расширенный контент и гайды', 'Инструменты отслеживания прогресса'],
  },
  {
    slug: 'vip', tab: 'VIP', badge: '03 · VIP-программа', meta: 'Доктор · 1-на-1', name: 'VIP', text: 'Персональное ведение — для серьёзных задач.',
    price: '250 000 ₽', period: '/ месяц', tone: 'dark',
    features: ['Все видеоуроки', 'Пептиды с доставкой', 'Консультация со специалистом', 'Премиальное персональное сопровождение', 'Приоритетная обратная связь'],
  },
].map((t) => ({ ...t, buy: { label: 'Купить', href: '/register' }, more: { label: 'Узнать подробнее', href: `/program/${t.slug}` } }));

export const programDetail = {
  eyebrow: 'Выберите направление',
  title: 'Программа',
  stepEyebrow: 'Направление · шаг 1',
  stepTitle: 'Сначала выберите направление',
  stepText: 'Цена и состав программы зависят от направления.',
  directions: directions.map((d) => ({ slug: d.slug, label: d.programLabel })),
  summaryPlaceholder: '...',
  start: { label: 'Начать программу', href: '/register' },
  startNote: 'Отмена в 1 клик · безопасная оплата',
};
