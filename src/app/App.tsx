import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { createAudio } from '../core/audio';
import type { Storage } from '../core/storage';
import { findGame } from '../games';
import { strings } from '../i18n';
import { GameSetup } from './GameSetup';
import { Home, Nav } from './Home';
import { PlayScreen } from './PlayScreen';
import { toHash, useRoute, type Route } from './router';
import { ServicesContext, useText, type Services } from './services';

export function App({ storage, audio }: { storage: Storage; audio: ReturnType<typeof createAudio> }) {
  const live = useRef<HTMLDivElement>(null);
  const services = useMemo<Services>(
    () => ({ storage, audio, announce: (text) => void (live.current && (live.current.textContent = text)) }),
    [storage, audio],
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
  return <Placeholder route={route} />;
}

/** Kỷ lục, Cài đặt (Task 10) và Cài web (Task 12) chưa vẽ. */
function Placeholder({ route }: { route: Exclude<Route, { name: 'home' | 'setup' | 'play' }> }) {
  const { locale } = useText();
  const t = strings(locale);
  const title =
    route.name === 'records' ? t.navRecords
    : route.name === 'install' ? t.installTitle
    : t.navSettings;
  return (
    <main class="page">
      <Nav current={route.name} />
      <h1>{title}</h1>
    </main>
  );
}
