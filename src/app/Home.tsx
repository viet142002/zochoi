import { useState } from 'preact/hooks';
import { currentPlatform } from '../core/platform';
import type { Difficulty, GameDefinition, GameSave, Locale } from '../core/types';
import { GAMES, findGame } from '../games';
import { formatValue } from '../i18n';
import { DifficultyBadge } from '../ui/DifficultyBadge';
import { Icon } from '../ui/Icon';
import { OfflineStatus, UpdatePrompt } from './OfflineStatus';
import type { Route } from './router';
import { useStorage, useText } from './services';
import { ImportButton } from './SettingsScreen';

export function Nav({ current }: { current: Route['name'] }) {
  const { t } = useText();
  const items = [
    ['home', '#/', 'play', t.navPlay],
    ['records', '#/ky-luc', 'records', t.navRecords],
    ['settings', '#/cai-dat', 'settings', t.navSettings],
  ] as const;
  return (
    <nav class="nav">
      {items.map(([name, href, icon, label]) => (
        <a key={name} href={href} aria-current={current === name ? 'page' : undefined}>
          <Icon name={icon} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

export function Cover({ def, lazy }: { def: GameDefinition; lazy?: boolean }) {
  return (
    <span class="cover" style={{ background: def.coverColor }}>
      <img src={def.cover} alt="" width="300" height="200" loading={lazy ? 'lazy' : undefined} />
    </span>
  );
}

export function Home() {
  const storage = useStorage();
  const { t, locale } = useText();
  const [filter, setFilter] = useState<'all' | GameDefinition['kind']>('all');
  const save = storage.saves().find((s) => findGame(s.gameId));
  const games = GAMES.filter((g) => filter === 'all' || g.kind === filter);
  const { standalone, ios, inApp } = currentPlatform();
  // Web vừa cài trên iPhone không thấy dữ liệu đã có trong Safari.
  const offerImport = standalone && ios && !storage.records().length && !storage.saves().length;
  return (
    <main class="page home">
      <header class="top">
        <h1>{import.meta.env.VITE_APP_NAME}</h1>
        <OfflineStatus />
        <Nav current="home" />
        <div class="lang" role="group" aria-label={t.setLanguage}>
          {(['vi', 'en'] as Locale[]).map((l) => (
            <button key={l} type="button" aria-pressed={l === locale} onClick={() => void storage.setSetting('locale', l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <UpdatePrompt />
      {!storage.available && <p class="warning" role="status">{t.storageOff}</p>}
      {inApp && <p class="warning">{t.inAppBrowser}</p>}
      {offerImport && <ImportButton label={t.importFromSafari} />}
      <div class={save ? 'home-body has-save' : 'home-body'}>
        {save && <ResumeCard save={save} />}
        <div>
          {GAMES.length >= 6 && (
            <div class="filters">
              {(['all', '2d', '3d'] as const).map((f) => (
                <button key={f} type="button" aria-pressed={f === filter} onClick={() => setFilter(f)}>
                  {f === 'all' ? t.filterAll : f.toUpperCase()}
                </button>
              ))}
            </div>
          )}
          {GAMES.length === 0 && <p>{t.noGames}</p>}
          <ul class="games">
            {games.map((g) => <li key={g.id}><GameCard def={g} /></li>)}
          </ul>
        </div>
      </div>
    </main>
  );
}

function GameCard({ def }: { def: GameDefinition }) {
  const storage = useStorage();
  const { t, locale } = useText();
  const level: Difficulty | undefined = storage.meta.lastDifficulty[def.id];
  const best = level ? storage.record(def.id, level).best : null;
  return (
    <a class="card" href={`#/${def.id}`}>
      <span class="card-art">
        <Cover def={def} lazy />
        <span class="kind">{def.kind.toUpperCase()}</span>
      </span>
      <strong>{def.name[locale]}</strong>
      <span class="card-meta">
        <span>{best === null ? t.notPlayed : formatValue(def.metric, best, locale, 'unit')}</span>
        {level && <DifficultyBadge difficulty={level} locale={locale} iconOnly />}
      </span>
    </a>
  );
}

function ResumeCard({ save }: { save: GameSave }) {
  const storage = useStorage();
  const { t, locale } = useText();
  const def = findGame(save.gameId)!;
  return (
    <section class="resume">
      <Cover def={def} />
      <div>
        <p>{t.inProgress}</p>
        <h2>{def.name[locale]}</h2>
        <p>
          <DifficultyBadge difficulty={save.difficulty} locale={locale} />
          {` · ${formatValue(def.metric, save.value, locale, 'unit')}`}
        </p>
      </div>
      <a
        class="btn btn-primary"
        href={`#/${def.id}/choi`}
        onClick={() => void storage.setMeta({ lastDifficulty: { ...storage.meta.lastDifficulty, [def.id]: save.difficulty } })}
      >
        {t.resume}
      </a>
    </section>
  );
}
