import { useContext, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { vibrate } from '../core/audio';
import { createHost, type GameHost } from '../core/host';
import { currentPlatform, requestPersist } from '../core/platform';
import type { Difficulty, GameDefinition, Metric } from '../core/types';
import { formatValue } from '../i18n';
import { Icon } from '../ui/Icon';
import { HelpView } from './HelpView';
import { PauseMenu, Sheet } from './PauseMenu';
import { ResultSheet } from './ResultSheet';
import { navigate, setBackGuard } from './router';
import { ServicesContext, setPlaying, useReload, useStorage, useText } from './services';
import './play.css';

const LANDSCAPE = '(orientation: landscape) and (max-height: 500px) and (pointer: coarse)';
const labels: Record<Metric, 'score' | 'time' | 'distance' | 'streak' | 'floors'> = {
  score: 'score', timeMs: 'time', distance: 'distance', streak: 'streak', floors: 'floors',
};

export function PlayScreen({ def }: { def: GameDefinition }) {
  const storage = useStorage();
  const { t, locale } = useText();
  const { audio, announce } = useContext(ServicesContext);
  const reload = useReload();
  const stage = useRef<HTMLDivElement>(null);
  const hostRef = useRef<GameHost>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [level, setLevel] = useState<Difficulty>(
    () => storage.save(def.id)?.difficulty ?? storage.meta.lastDifficulty[def.id] ?? 'easy',
  );
  const [reducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [rotated, setRotated] = useState(() => matchMedia(LANDSCAPE).matches);
  const [showResult, setShowResult] = useState(false);
  const [noticeClosed, setNoticeClosed] = useState(false);
  const seen = !!storage.meta.helpSeen[def.id];
  const state = hostRef.current?.state;
  const phase = state?.phase ?? 'loading';

  useLayoutEffect(() => {
    const host = createHost({
      def, difficulty: level, el: stage.current!, storage, audio, announce, reducedMotion,
      vibrate: (ms) => vibrate(ms, storage.settings.vibration),
    });
    hostRef.current = host;
    setPlaying(true);
    const landscape = matchMedia(LANDSCAPE);
    const hidden = () => document.visibilityState === 'hidden';
    const active = () => host.state.phase === 'running' || host.state.phase === 'countdown';
    const pause = () => host.pause();
    const unsubscribe = host.subscribe(() => {
      redraw(0);
      // Vào ván khi trang đang ẩn hoặc máy đang nằm ngang. Hoãn lại vì host gọi resume() sau khi báo.
      if (active() && (hidden() || landscape.matches)) queueMicrotask(pause);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !active()) return;
      e.preventDefault(); // không để Escape này đóng luôn menu vừa mở
      pause();
    };
    const onVisibility = () => {
      if (hidden()) pause();
    };
    const onRotate = () => {
      setRotated(landscape.matches);
      if (landscape.matches) pause();
    };
    addEventListener('keydown', onKey);
    addEventListener('pagehide', pause);
    document.addEventListener('visibilitychange', onVisibility);
    landscape.addEventListener('change', onRotate);
    setBackGuard(() => {
      if (!active()) return false;
      pause();
      return true;
    });
    return () => {
      setBackGuard(null);
      removeEventListener('keydown', onKey);
      removeEventListener('pagehide', pause);
      document.removeEventListener('visibilitychange', onVisibility);
      landscape.removeEventListener('change', onRotate);
      unsubscribe();
      void host.destroy();
      setPlaying(false);
    };
  }, []);

  useLayoutEffect(() => {
    if (!seen) return;
    const host = hostRef.current!;
    // Tab khác có thể đã ghi ván mới hơn. Rời màn trước khi đọc xong thì host đã hủy, start() không làm gì.
    void storage.refresh().then(() => {
      const saved = storage.save(def.id);
      if (saved) setLevel(saved.difficulty);
      void host.start();
      // Vào ván lúc máy nằm ngang thì đứng yên chờ, kể cả khi đã xoay lại trong lúc đọc.
      if (rotated) host.pause();
    });
  }, [seen]);

  useLayoutEffect(() => {
    if (phase === 'running') {
      const el = stage.current!;
      // WebKit bỏ qua focus() lên phần tử game vừa thêm cho đến khi layout được tính lại.
      void el.offsetHeight;
      (el.querySelector<HTMLElement>('[data-autofocus]') ?? el).focus();
    }
    if (phase !== 'ended') return;
    if (state!.summary!.isNewBest) requestPersist(currentPlatform(), 'first-record');
    const timer = setTimeout(() => setShowResult(true), reducedMotion ? 0 : 800);
    return () => {
      clearTimeout(timer);
      setShowResult(false);
    };
  }, [phase]);

  const value = state?.value ?? 0;
  const best = storage.record(def.id, level).best;
  const plain = formatValue(def.metric, value, locale, 'plain');
  const center = def.scoreDisplay === 'center';
  const leave = (name: 'home' | 'setup') =>
    navigate(name === 'home' ? { name } : { name, gameId: def.id }, { replace: true });

  return (
    <main class={def.kind === '3d' ? 'play play-3d' : 'play'}>
      {seen && (
        // Chạm vào thanh không được kéo focus ra khỏi vùng chơi.
        <header class="hud" onMouseDown={(e) => e.preventDefault()}>
          <button
            type="button" class="round" aria-label={t.back}
            onClick={() => (phase === 'running' || phase === 'countdown' ? hostRef.current!.pause() : leave('home'))}
          >
            <Icon name="back" />
          </button>
          {!center && (
            <div class="hud-item">
              <span>{t[labels[def.metric]]}</span>
              <strong data-testid="hud-value">{plain}</strong>
            </div>
          )}
          <div class="hud-item">
            <span>{t.best}</span>
            <strong data-testid="hud-best">{best === null ? t.notPlayed : formatValue(def.metric, best, locale, 'short')}</strong>
          </div>
          <button
            type="button" class="round" aria-label={t.pause} data-testid="hud-pause"
            disabled={phase !== 'running' && phase !== 'countdown'}
            onClick={() => hostRef.current!.pause()}
          >
            <Icon name="pause" />
          </button>
        </header>
      )}
      {seen && center && <p class="hud-center" data-testid="hud-value">{plain}</p>}
      {state?.oldSaveDropped && !noticeClosed && (
        <p class="notice" role="status">
          <span>{t.oldSaveDropped}</span>
          <button type="button" class="round" aria-label={t.close} onClick={() => setNoticeClosed(true)}><Icon name="close" /></button>
        </p>
      )}
      <div class="play-area">
        <div
          ref={stage} class="stage" data-testid="stage" role="group" aria-label={def.name[locale]}
          tabIndex={-1} onContextMenu={(e) => e.preventDefault()}
        />
        {phase === 'countdown' && <p class="countdown" role="status">{state!.countdown}</p>}
        {phase === 'error' && (
          <div class="play-error" role="alert">
            {state!.error === 'load' ? (
              <>
                <p>{t.loadFailed}</p>
                <button type="button" class="btn btn-primary" onClick={reload}>{t.reload}</button>
              </>
            ) : (
              <>
                <p>{t.gameFailed}</p>
                <button type="button" class="btn btn-primary" onClick={() => void hostRef.current!.retry()}>{t.retry}</button>
                <button type="button" class="btn btn-secondary" onClick={() => void hostRef.current!.dropAndRestart()}>{t.dropGame}</button>
              </>
            )}
          </div>
        )}
      </div>
      {rotated ? (
        <Sheet class="rotate">
          <h2 id="sheet-title">{t.rotate}</h2>
        </Sheet>
      ) : !seen ? (
        <HelpView def={def} onClose={() => void storage.setMeta({ helpSeen: { ...storage.meta.helpSeen, [def.id]: true } })} />
      ) : phase === 'paused' ? (
        <PauseMenu
          def={def} level={level} value={value}
          saved={storage.available && storage.save(def.id) !== undefined}
          hasProgress={() => hostRef.current!.hasProgress()}
          onResume={() => hostRef.current!.resume()}
          onRestart={() => void hostRef.current!.restart()}
          onHome={() => leave('home')}
        />
      ) : phase === 'ended' && showResult ? (
        <ResultSheet
          def={def} level={level} summary={state!.summary!}
          onAgain={() => void hostRef.current!.restart()}
          onChangeLevel={() => leave('setup')}
          onHome={() => leave('home')}
        />
      ) : null}
    </main>
  );
}
