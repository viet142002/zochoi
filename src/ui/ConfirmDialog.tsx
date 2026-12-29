import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { useText } from '../app/services';

export function ConfirmDialog(p: {
  title: string; body: string; confirm: string; danger?: boolean; onConfirm(): void; onCancel(): void; children?: ComponentChildren;
}) {
  const { t } = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    cancel.current!.focus();
    return () => el.close(); // trả focus về nút đã mở
  }, []);
  return (
    <dialog
      ref={dialog}
      class="confirm"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={(e) => {
        e.preventDefault();
        p.onCancel();
      }}
    >
      <h2 id="confirm-title">{p.title}</h2>
      <p id="confirm-body">{p.body}</p>
      {p.children}
      <button type="button" class={p.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={p.onConfirm}>{p.confirm}</button>
      <button type="button" class="btn btn-secondary" ref={cancel} onClick={p.onCancel}>{t.cancel}</button>
    </dialog>
  );
}
