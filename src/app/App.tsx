import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { createAudio } from '../core/audio';
import type { OfflineService } from '../core/offline';
import type { Storage } from '../core/storage';
import { findGame } from '../games';
import { GameSetup } from './GameSetup';
import { Home, Nav } from './Home';
import { PlayScreen } from './PlayScreen';
import { RecordsScreen } from './RecordsScreen';
import { toHash, useRoute } from './router';
import { ServicesContext, useText, type Services } from './services';
import { SettingsScreen } from './SettingsScreen';

export function App({ storage, audio, offline }: {
  storage: Storage; audio: ReturnType<typeof createAudio>; offline?: OfflineService;
}) {
  const live = useRef<HTMLDivElement>(null);
  const services = useMemo<Services>(
    () => ({ storage, audio, offline, announce: (text) => void (live.current && (live.current.textContent = text)) }),
    [storage, audio, offline],
  );
  return (
    <ServicesContext.Provider value={services}>
      <Screen />
      <div class="sr-only" aria-live="polite" ref={live} />
    </ServicesContext.Provider>
  );
}

function Screen() {
  const route = useRoute();
  const { locale } = useText();
  useLayoutEffect(() => void (document.documentElement.lang = locale), [locale]);
  useLayoutEffect(() => scrollTo(0, 0), [toHash(route)]);
  if (route.name === 'home') return <Home />;
  if (route.name === 'setup') return <GameSetup key={route.gameId} def={findGame(route.gameId)!} />;
  if (route.name === 'play') return <PlayScreen key={route.gameId} def={findGame(route.gameId)!} />;
  if (route.name === 'records') return <RecordsScreen />;
  if (route.name === 'settings') return <SettingsScreen />;
  return <Placeholder />;
}

/** Cài web (Task 12) chưa vẽ. */
function Placeholder() {
  const { t } = useText();
  return (
    <main class="page">
      <Nav current="install" />
      <h1>{t.installTitle}</h1>
    </main>
  );
}
