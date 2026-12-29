import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GameDefinition, HelpContent, Locale } from '../core/types';
import { Icon } from '../ui/Icon';
import { useReload, useText } from './services';

export function HelpView({ def, onClose }: { def: GameDefinition; onClose(): void }) {
  const { t, locale } = useText();
  const reload = useReload();
  const dialog = useRef<HTMLDialogElement>(null);
  const [content, setContent] = useState<Record<Locale, HelpContent> | 'failed'>();
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    def.loadHelp().then(setContent, () => setContent('failed'));
    return () => el.close(); // close() trả focus về nút đã mở; gỡ khỏi DOM thì không
  }, [def]);

  const help = content === 'failed' ? undefined : content?.[locale];
  const tables = help && [[t.helpTouch, help.touch] as const, [t.helpKeyboard, help.keyboard] as const];
  if (tables && !matchMedia('(pointer: coarse)').matches) tables.reverse();

  return (
    <dialog
      ref={dialog}
      class="help"
      aria-labelledby="help-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2 id="help-title">{t.helpTitle(def.name[locale])}</h2>
        <button type="button" class="round" aria-label={t.close} onClick={onClose}><Icon name="close" /></button>
      </header>
      {content === 'failed' && (
        <p>
          {t.loadFailed} <button type="button" class="btn btn-secondary" onClick={reload}>{t.reload}</button>
        </p>
      )}
      {help && (
        <>
          <div class="help-art"><help.illustration /></div>
          <h3>{t.helpGoal}</h3>
          <p>{help.goal}</p>
          <h3>{t.helpControls}</h3>
          {tables!.map(([caption, rows]) => (
            <table key={caption}>
              <caption>{caption}</caption>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.action}>
                    <th scope="row">{r.action}</th>
                    <td>{r.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
          <h3>{t.helpTip}</h3>
          <p>{help.tip}</p>
        </>
      )}
      <button type="button" class="btn btn-primary" onClick={onClose}>{t.gotIt}</button>
    </dialog>
  );
}
