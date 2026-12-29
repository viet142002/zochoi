import { createContext } from 'preact';
import { useContext, useLayoutEffect, useReducer } from 'preact/hooks';
import type { createAudio } from '../core/audio';
import type { Storage } from '../core/storage';
import type { Locale } from '../core/types';
import { strings, type Strings } from '../i18n';

export interface Services { storage: Storage; audio: ReturnType<typeof createAudio>; announce(text: string): void }
export const ServicesContext = createContext<Services>(null!);

export function useStorage(): Storage {
  const { storage } = useContext(ServicesContext);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => storage.subscribe(() => redraw(0)), [storage]);
  return storage;
}

export function useText(): { t: Strings; locale: Locale } {
  const { locale } = useStorage().settings;
  return { t: strings(locale), locale };
}
