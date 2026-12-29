import type { Locale } from '../core/types';
import { en } from './en';
import { vi } from './vi';

export * from './format';

export type Messages<T> = { [K in keyof T]: T[K] extends string ? string : T[K] };
export type Strings = Messages<typeof vi>;

export function strings(locale: Locale): Strings {
  return locale === 'vi' ? vi : en;
}

export function detectLocale(languages: readonly string[]): Locale {
  return languages[0]?.split('-')[0]?.toLowerCase() === 'vi' ? 'vi' : 'en';
}
