# Refresh Online — proposal

## Summary

9 planned page(s); the homepage is built from 1 layout-library section(s). The theme changes 0 token value(s) and the body font to Manrope; token names and layout tokens are unchanged.

## Theme

None.

Fonts: body → **Manrope**, sans-serif fallback (public/fonts/manrope-cyrillic-400-normal.0h_lfkrdhxih~.woff2).

## Sitemap

```mermaid
flowchart TD
  p0["Главная<br/>/<br/><small>hero-headers-1</small>"]
  p1["Программы<br/>/onboarding/program"]
  p2["Направление<br/>/app/directions/weight-loss"]
  p3["Каталог<br/>/app/pharmacy"]
  p4["Журнал<br/>/journal"]
  p5["Контакты<br/>/app/contacts"]
  p6["Правовые страницы<br/>/legal/oferta"]
  p7["Вход<br/>/login"]
  p8["Регистрация<br/>/register"]
  p0 --> p1
  p0 --> p2
  p0 --> p3
  p0 --> p4
  p0 --> p5
  p0 --> p6
  p0 --> p7
  p0 --> p8
```

| Page | Path | Purpose |
|---|---|---|
| Главная | `/` | Пептидная терапия: направления, как работает, производство, отзывы, FAQ, журнал |
| Программы | `/onboarding/program` | Три уровня поддержки: Эконом, Стандарт, VIP |
| Направление | `/app/directions/weight-loss` | 6 направлений: результаты, до/после, что входит |
| Каталог | `/app/pharmacy` | Мини-каталог пептидов и карточки товаров |
| Журнал | `/journal` | Статьи клиники |
| Контакты | `/app/contacts` | Связаться с клиникой |
| Правовые страницы | `/legal/oferta` | Оферта, оплата, доставка, реквизиты, сертификаты |
| Вход | `/login` | Вход в кабинет |
| Регистрация | `/register` | Создание аккаунта |

## Homepage

| # | Section | Group | Why |
|---|---|---|---|
| 1 | `hero-headers-1` | Hero split text and image | Scaffold anchor: the real homepage is hand-built from src/data (library props have no image src or hrefs) |

## Images

None.

## Not covered by the library

- Every section of refresh-online needs image src and link hrefs from data files; library props carry neither, so sections are hand-built on the library tokens

## Suggested component improvements

- **hero-headers/g1** — An image src prop and button href props so a section can be fed from a data file
