import { render } from 'preact';
import { App } from './app/App';
import { isPlaying, onPlayingChange } from './app/services';
import { createAudio } from './core/audio';
import { startOffline, whenIdle } from './core/offline';
import { currentPlatform, requestPersist } from './core/platform';
import { openStorage } from './core/storage';
import { applyTheme } from './core/theme';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './ui/ui.css';
import './app/app.css';

declare global {
  interface Window {
    __tooOld?: boolean;
  }
}

async function start(): Promise<void> {
  const playing = { isPlaying, onPlayingChange };
  const reload = () => location.reload();
  // Đăng ký trước mọi await: bản lỗi lúc khởi động vẫn nhận được bản sửa.
  const offline = import.meta.env.PROD ? startOffline({ ...playing, reload }) : undefined;
  const storage = await openStorage({ onVersionChange: () => whenIdle(playing, reload) });
  applyTheme(storage.settings.theme);
  // Tab khác có thể đã ghi trong lúc tab này ẩn.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !isPlaying()) void storage.refresh();
  });
  requestPersist(currentPlatform(), 'start');
  const audio = createAudio(() => storage.settings.sound);
  // Trên màn cảm ứng, iOS và Chrome chỉ coi pointerup, không coi pointerdown, là thao tác được phép bật tiếng.
  for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, () => audio.unlock(), true);
  render(<App storage={storage} audio={audio} offline={offline} />, document.getElementById('app')!);
}

if (!window.__tooOld) void start();
