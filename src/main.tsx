import { render } from 'preact';
import { App } from './app/App';
import { createAudio } from './core/audio';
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
  const storage = await openStorage();
  applyTheme(storage.settings.theme);
  const audio = createAudio(() => storage.settings.sound);
  // Trên màn cảm ứng, iOS và Chrome chỉ coi pointerup, không coi pointerdown, là thao tác được phép bật tiếng.
  for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, () => audio.unlock(), true);
  render(<App storage={storage} audio={audio} />, document.getElementById('app')!);
}

if (!window.__tooOld) void start();
