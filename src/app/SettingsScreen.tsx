import { useRef, useState } from 'preact/hooks';
import { canVibrate } from '../core/audio';
import { createBackup, importBackup, MAX_IMPORT_BYTES, shareBackup, type ImportResult } from '../core/backup';
import { currentPlatform } from '../core/platform';
import { applyTheme } from '../core/theme';
import type { Settings } from '../core/types';
import { GAMES } from '../games';
import { formatDate } from '../i18n';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Nav } from './Home';
import { InstallHint } from './InstallHint';
import { useStorage, useText } from './services';

export function SettingsScreen() {
  const storage = useStorage();
  const { t, locale } = useText();
  const [asking, setAsking] = useState(false);
  const [cleared, setCleared] = useState<boolean | null>(null);
  const { lastBackupAt } = storage.meta;

  async function clear() {
    setAsking(false);
    await storage.clearRecords();
    // Ghi hỏng thì kỷ lục trở lại sau khi tải lại.
    setCleared(storage.available);
  }

  return (
    <main class="page settings">
      <Nav current="settings" />
      <h1>{t.navSettings}</h1>
      <section class="panel">
        <Switch setting="sound" label={t.setSound} />
        {canVibrate && <Switch setting="vibration" label={t.setVibration} />}
        <Choice
          setting="theme"
          label={t.setTheme}
          options={[['system', t.themeSystem], ['light', t.themeLight], ['dark', t.themeDark]]}
        />
        <Choice setting="locale" label={t.setLanguage} options={[['vi', 'Tiếng Việt'], ['en', 'English']]} />
        {GAMES.some((g) => g.kind === '3d') && (
          <Choice
            setting="quality3d"
            label={t.setQuality}
            options={[['auto', t.qualityAuto], ['high', t.qualityHigh], ['low', t.qualityLow]]}
          />
        )}
      </section>
      {!currentPlatform().standalone && <InstallHint />}
      <h2>{t.dataTitle}</h2>
      <section class="panel">
        <ExportButton note={t.exportNote} />
        {lastBackupAt !== null && <p class="note">{t.lastBackup(formatDate(lastBackupAt, locale))}</p>}
        <ImportButton label={t.importData} />
        <p class="note">{t.importNote}</p>
        <button type="button" class="btn clear" onClick={() => (setCleared(null), setAsking(true))}>
          {t.clearRecords}
        </button>
        {cleared !== null && (
          <p class={cleared ? 'note' : 'warning'} role="status">{cleared ? t.cleared : t.clearFailed}</p>
        )}
      </section>
      {asking && (
        <ConfirmDialog
          title={t.clearTitle}
          body={t.clearBody}
          confirm={t.clearConfirm}
          danger
          onConfirm={() => void clear()}
          onCancel={() => setAsking(false)}
        >
          <ExportButton />
        </ConfirmDialog>
      )}
    </main>
  );
}

function Switch({ setting, label }: { setting: 'sound' | 'vibration'; label: string }) {
  const storage = useStorage();
  return (
    <label class="switch">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={storage.settings[setting]}
        onChange={(e) => void storage.setSetting(setting, e.currentTarget.checked)}
      />
    </label>
  );
}

function Choice<K extends 'theme' | 'locale' | 'quality3d'>(p: { setting: K; label: string; options: [Settings[K], string][] }) {
  const storage = useStorage();
  return (
    <fieldset class="choice">
      <legend>{p.label}</legend>
      <div>
        {p.options.map(([value, text]) => (
          <label key={value}>
            <input
              type="radio"
              name={p.setting}
              checked={storage.settings[p.setting] === value}
              onChange={() => {
                void storage.setSetting(p.setting, value);
                if (p.setting === 'theme') applyTheme(value as Settings['theme']);
              }}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ExportButton({ note }: { note?: string }) {
  const storage = useStorage();
  const { t } = useText();
  const [busy, setBusy] = useState(false);

  async function run() {
    const file = createBackup(storage, Date.now(), GAMES);
    setBusy(true);
    // Không await gì trước shareBackup: navigator.share cần lượt chạm.
    const done = await shareBackup(file).finally(() => setBusy(false));
    if (done) await storage.setMeta({ lastBackupAt: file.exportedAt });
  }

  return (
    <>
      <button type="button" class="btn btn-secondary" disabled={busy} onClick={() => void run()}>{t.exportData}</button>
      {note && <p class="note">{note}</p>}
    </>
  );
}

const IMPORT_MESSAGES = {
  ok: 'importDone',
  invalid: 'importInvalid',
  newer: 'importNewer',
  unsaved: 'importUnsaved',
} as const;

export function ImportButton(p: { label: string; onDone?(): void }) {
  const storage = useStorage();
  const { t } = useText();
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult | 'busy' | null>(null);

  async function run(file: File) {
    setResult('busy');
    let next: ImportResult;
    try {
      next = file.size > MAX_IMPORT_BYTES ? 'invalid' : await importBackup(await file.text(), storage, GAMES);
    } catch {
      next = 'invalid'; // không đọc được file
    }
    applyTheme(storage.settings.theme);
    setResult(next);
    if (next === 'ok') p.onDone?.();
  }

  return (
    <>
      <button type="button" class="btn btn-secondary" disabled={result === 'busy'} onClick={() => input.current!.click()}>
        {p.label}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // Xóa để lần sau chọn lại đúng file đó vẫn phát change.
          e.currentTarget.value = '';
          if (file) void run(file);
        }}
      />
      {result && result !== 'busy' && (
        <p class={result === 'ok' ? 'note' : 'warning'} role="status">{t[IMPORT_MESSAGES[result]]}</p>
      )}
    </>
  );
}
