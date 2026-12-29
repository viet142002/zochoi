import { DIFFICULTIES } from '../core/types';
import { GAMES } from '../games';
import { formatValue } from '../i18n';
import { DifficultyBadge } from '../ui/DifficultyBadge';
import { Cover, Nav } from './Home';
import { useStorage, useText } from './services';

export function RecordsScreen() {
  const storage = useStorage();
  const { t, locale } = useText();
  const played = new Set(storage.records().map((r) => r.gameId));
  const games = GAMES.filter((g) => played.has(g.id));
  return (
    <main class="page">
      <Nav current="records" />
      <h1>{t.navRecords}</h1>
      {games.length === 0 && <p>{t.noRecords}</p>}
      <ul class="records">
        {games.map((def) => (
          <li key={def.id} class="panel">
            <div class="record-head">
              <Cover def={def} />
              <h2>{def.name[locale]}</h2>
            </div>
            <dl>
              {DIFFICULTIES.map((d) => {
                const best = storage.record(def.id, d).best;
                return (
                  <div key={d}>
                    <dt><DifficultyBadge difficulty={d} locale={locale} iconOnly /></dt>
                    <dd>{best === null ? '–' : formatValue(def.metric, best, locale, 'unit')}</dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>
    </main>
  );
}
