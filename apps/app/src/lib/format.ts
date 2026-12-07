import type { TFunction } from 'i18next';

export function formatMinutes(min: number, t: TFunction): string {
  if (min < 60) return t('units.minutes', { count: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${t('units.hours', { count: h })} ${t('units.minutes', { count: m })}` : t('units.hours', { count: h });
}

export function formatNumber(n: number, lang: 'en' | 'fi', digits = 0): string {
  return new Intl.NumberFormat(lang === 'fi' ? 'fi-FI' : 'en-GB', { maximumFractionDigits: digits, useGrouping: false }).format(n);
}

export function formatDateTime(iso: string, lang: 'en' | 'fi'): string {
  return new Intl.DateTimeFormat(lang === 'fi' ? 'fi-FI' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}
