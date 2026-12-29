import type { Locale, Metric } from '../core/types';

const tags = { vi: 'vi-VN', en: 'en-US' };

const units = {
  score: { vi: { one: '{n} điểm', other: '{n} điểm' }, en: { one: '{n} point', other: '{n} points' } },
  floors: { vi: { one: '{n} tầng', other: '{n} tầng' }, en: { one: '{n} floor', other: '{n} floors' } },
  streak: {
    vi: { one: '{n} trận thắng liên tiếp', other: '{n} trận thắng liên tiếp' },
    en: { one: '{n} win in a row', other: '{n} wins in a row' },
  },
};

// Thanh đầu màn chơi hẹp: chỉ chuỗi thắng cần đơn vị ngắn.
const streakShort = { vi: { one: '{n} trận', other: '{n} trận' }, en: { one: '{n} win', other: '{n} wins' } };

export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(tags[locale]).format(n);
}

export function plural(locale: Locale, n: number, forms: { one: string; other: string }): string {
  const form = new Intl.PluralRules(tags[locale]).select(n) === 'one' ? forms.one : forms.other;
  return form.replace('{n}', formatNumber(n, locale));
}

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const ss = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function formatValue(metric: Metric, value: number, locale: Locale, style: 'plain' | 'unit' | 'short'): string {
  if (metric === 'timeMs') return formatTime(value);
  if (metric === 'distance') return `${formatNumber(value, locale)} m`; // mét luôn đi kèm, kể cả 'plain'
  if (style === 'plain') return formatNumber(value, locale);
  return plural(locale, value, style === 'short' && metric === 'streak' ? streakShort[locale] : units[metric][locale]);
}

export function formatDate(ms: number, locale: Locale): string {
  return new Intl.DateTimeFormat(tags[locale]).format(ms);
}
