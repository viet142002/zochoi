import { useLayoutEffect, useReducer } from 'preact/hooks';
import { currentPlatform, installPrompt } from '../core/platform';
import { Nav } from './Home';
import { useStorage, useText } from './services';
import { ExportButton } from './SettingsScreen';

export function InstallScreen() {
  const storage = useStorage();
  const { t } = useText();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => installPrompt.subscribe(() => redraw(0)), []);
  const { ios, inApp } = currentPlatform();
  // Web đã cài trên iPhone có kho dữ liệu riêng; Android dùng chung với Chrome.
  const move = ios && (storage.records().length > 0 || storage.saves().length > 0);
  return (
    <main class="page">
      <Nav current="install" />
      <h1>{t.installTitle}</h1>
      {inApp && <p class="warning">{t.inAppBrowser}</p>}
      <p>{ios ? t.installWhy : t.installWhyOther}</p>
      {!ios && installPrompt.available() && (
        <button type="button" class="btn btn-primary" onClick={() => void installPrompt.show()}>{t.installNow}</button>
      )}
      <ol class="steps">
        {move && (
          <li>
            <p>{t.installExport}</p>
            <ExportButton />
          </li>
        )}
        {ios ? <li>{t.installAdd}</li> : !installPrompt.available() && <li>{t.installMenu}</li>}
        <li>{t.installOpen}</li>
        {move && <li>{t.installImport}</li>}
      </ol>
    </main>
  );
}
