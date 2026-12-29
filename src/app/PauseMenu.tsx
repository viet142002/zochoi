import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Difficulty, GameDefinition } from '../core/types';
import { formatValue } from '../i18n';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { abandonBody } from './GameSetup';
import { HelpView } from './HelpView';
import { useText } from './services';

/** Hộp thoại modal của màn chơi. Không có onDismiss thì Escape không đóng được. */
export function Sheet(p: { class: string; describedBy?: string; onDismiss?(): void; children: ComponentChildren }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    if (el.hasAttribute('tabindex')) el.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      class={`sheet ${p.class}`}
      aria-labelledby="sheet-title"
      aria-describedby={p.describedBy}
      tabIndex={p.describedBy ? -1 : undefined}
      onCancel={(e) => {
        e.preventDefault();
        p.onDismiss?.();
      }}
      // Chrome có thể đóng thẳng dialog khi Escape lặp lại, bỏ qua preventDefault.
      onClose={() => {
        const el = dialog.current;
        if (!el?.isConnected || el.open) return;
        if (p.onDismiss) p.onDismiss();
        else el.showModal();
      }}
    >
      {p.children}
    </dialog>
  );
}

export function PauseMenu(p: {
  def: GameDefinition; level: Difficulty; value: number; saved: boolean;
  hasProgress(): boolean; onResume(): void; onRestart(): void; onHome(): void;
}) {
  const { t, locale } = useText();
  const [dialog, setDialog] = useState<'help' | 'restart' | null>(null);
  return (
    <>
      <Sheet class="pause" onDismiss={p.onResume}>
        <h2 id="sheet-title">{t.paused}</h2>
        {p.saved && <p>{t.savedNote}</p>}
        <button type="button" class="btn btn-primary" onClick={p.onResume}>{t.resume}</button>
        <button type="button" class="btn btn-secondary" onClick={() => setDialog('help')}>
          <Icon name="help" />
          {t.howToPlay}
        </button>
        <button type="button" class="btn btn-secondary" onClick={() => (p.hasProgress() ? setDialog('restart') : p.onRestart())}>
          {t.restart}
        </button>
        <button type="button" class="btn btn-secondary" onClick={p.onHome}>{t.home}</button>
      </Sheet>
      {dialog === 'help' && <HelpView def={p.def} onClose={() => setDialog(null)} />}
      {dialog === 'restart' && (
        <ConfirmDialog
          title={t.abandonTitle}
          body={abandonBody(p.def, t, p.level, formatValue(p.def.metric, p.value, locale, 'unit'))}
          confirm={t.abandonConfirm}
          danger
          onConfirm={p.onRestart}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}
