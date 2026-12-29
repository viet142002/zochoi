import { currentPlatform } from '../core/platform';
import { navigate } from './router';
import { useText } from './services';

/** Có onSkip: gợi ý trong bảng kết quả. Không có: thẻ trong Cài đặt. */
export function InstallHint({ onSkip }: { onSkip?(): void }) {
  const { t } = useText();
  return (
    <section class={onSkip ? 'install-hint' : 'panel'}>
      <h2>{t.installTitle}</h2>
      <p class="note">{currentPlatform().ios ? t.installWhy : t.installWhyOther}</p>
      <a
        class="btn btn-secondary"
        href="#/cai-web"
        onClick={(e) => {
          if (!onSkip) return;
          // Rời bảng kết quả thì thay màn chơi: quay lại không vào ván mới.
          e.preventDefault();
          navigate({ name: 'install' }, { replace: true });
        }}
      >
        {t.installShow}
      </a>
      {onSkip && <button type="button" class="btn skip" onClick={onSkip}>{t.installSkip}</button>}
    </section>
  );
}
