import { useContext, useLayoutEffect, useReducer } from 'preact/hooks';
import type { OfflineService } from '../core/offline';
import type { Strings } from '../i18n';
import { ServicesContext, useText } from './services';

const labels = {
  unsupported: 'offlineUnsupported', downloading: 'offlineDownloading', ready: 'offlineReady', error: 'offlineError',
} as const satisfies Record<OfflineService['status'], keyof Strings>;

/** undefined: bản dev, không có service worker. */
function useOffline(): OfflineService | undefined {
  const { offline } = useContext(ServicesContext);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    redraw(0); // trạng thái có thể đã đổi giữa lần vẽ và lúc đăng ký nghe
    return offline?.subscribe(() => redraw(0));
  }, [offline]);
  return offline;
}

export function OfflineStatus() {
  const offline = useOffline();
  const { t } = useText();
  if (!offline) return null;
  return (
    <div class="offline">
      <span role="status">{t[labels[offline.status]]}</span>
      {offline.status === 'error' && (
        <button type="button" class="btn btn-secondary" onClick={() => offline.retry()}>{t.retry}</button>
      )}
    </div>
  );
}

export function UpdatePrompt(p: { before?(): void }) {
  const offline = useOffline();
  const { t } = useText();
  if (!offline?.updateReady) return null;
  return (
    <div class="update" role="status">
      <span>{t.updateReady}</span>
      <button type="button" class="btn btn-secondary" onClick={() => {
          p.before?.();
          offline.applyUpdate();
        }}>{t.updateNow}</button>
    </div>
  );
}
