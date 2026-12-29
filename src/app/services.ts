import { createContext } from 'preact';
import { useContext, useLayoutEffect, useReducer } from 'preact/hooks';
import type { createAudio } from '../core/audio';
import type { OfflineService } from '../core/offline';
import type { Storage } from '../core/storage';
import type { Locale } from '../core/types';
import { strings, type Strings } from '../i18n';

export interface Services { storage: Storage; audio: ReturnType<typeof createAudio>; announce(text: string): void; offline?: OfflineService }
export const ServicesContext = createContext<Services>(null!);

let playing = false;
const playingListeners = new Set<() => void>();
/** true khi đang ở màn chơi, kể cả bảng kết quả: tải lại ở đó sẽ tự vào ván mới. */
export const isPlaying = (): boolean => playing;
export function onPlayingChange(fn: () => void): () => void {
  playingListeners.add(fn);
  return () => void playingListeners.delete(fn);
}
export function setPlaying(next: boolean): void {
  if (next === playing) return;
  playing = next;
  playingListeners.forEach((fn) => fn());
}

export function useStorage(): Storage {
  const { storage } = useContext(ServicesContext);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => storage.subscribe(() => redraw(0)), [storage]);
  return storage;
}

/** Nút Tải lại: có bản mới đang chờ thì kích hoạt nó, nếu không tải lại bản cũ sẽ lỗi mãi. */
export function useReload(): () => void {
  const { offline } = useContext(ServicesContext);
  return () => (offline?.updateReady ? offline.applyUpdate() : location.reload());
}

export function useText(): { t: Strings; locale: Locale } {
  const { locale } = useStorage().settings;
  return { t: strings(locale), locale };
}
