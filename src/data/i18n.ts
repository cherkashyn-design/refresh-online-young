// Locale switch for data: components call useContent(Astro.currentLocale).
// RU lives at /, EN at /en/ (astro.config.mjs → i18n).
import * as ruSite from './ru/site';
import * as ruHome from './ru/home';
import * as enSite from './en/site';
import * as enHome from './en/home';

export type Locale = 'ru' | 'en';
const content = {
  ru: { site: ruSite, home: ruHome },
  en: { site: enSite as unknown as typeof ruSite, home: enHome as unknown as typeof ruHome },
};

export function useContent(locale: string | undefined) {
  return content[(locale === 'en' ? 'en' : 'ru') as Locale];
}
