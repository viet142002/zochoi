import type { AudioService } from './types';

interface Sound { data?: ArrayBuffer; buffer?: AudioBuffer }

export function createAudio(isEnabled: () => boolean): AudioService & { unlock(): void } {
  let context: AudioContext | undefined;
  let sounds = new Map<string, Sound>();

  async function decode(sound: Sound): Promise<void> {
    if (!context || !sound.data) return;
    const data = sound.data;
    sound.data = undefined;
    try {
      sound.buffer = await context.decodeAudioData(data);
    } catch {
      // file hỏng: âm này im lặng
    }
  }

  return {
    async load(list) {
      const set = new Map<string, Sound>();
      sounds = set; // bộ cũ tải xong muộn chỉ ghi vào map đã bỏ
      await Promise.all(Object.entries(list).map(async ([name, url]) => {
        try {
          const response = await fetch(url);
          if (!response.ok) return;
          const sound: Sound = { data: await response.arrayBuffer() };
          set.set(name, sound);
          await decode(sound);
        } catch {
          // tải lỗi: âm này im lặng
        }
      }));
    },
    play(name) {
      const buffer = sounds.get(name)?.buffer;
      // Không xếp âm vào context đang dừng, vì nó sẽ phát trễ khi resume.
      if (!buffer || !isEnabled() || context?.state !== 'running') return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    },
    unlock() {
      try {
        context ??= new AudioContext();
      } catch {
        return; // không có âm thanh thì game vẫn chạy
      }
      // 'interrupted' là trạng thái riêng của Safari.
      if (context.state !== 'running' && context.state !== 'closed') void context.resume().catch(() => {});
      sounds.forEach((sound) => void decode(sound));
    },
  };
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

export function vibrate(ms: number, enabled: boolean): void {
  if (enabled && canVibrate) navigator.vibrate(ms);
}
