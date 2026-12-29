import { DIFFICULTIES, type Difficulty, type Locale } from '../core/types';
import { strings } from '../i18n';

export function DifficultyBadge({ difficulty, locale, iconOnly }: { difficulty: Difficulty; locale: Locale; iconOnly?: boolean }) {
  const filled = DIFFICULTIES.indexOf(difficulty);
  return (
    <span class="badge">
      <svg viewBox="0 0 18 14" width="18" height="14" aria-hidden="true">
        {[6, 10, 14].map((h, i) => (
          <rect key={h} x={i * 7} y={14 - h} width="4" height={h} rx="1" fill="currentColor" opacity={i <= filled ? 1 : 0.25} />
        ))}
      </svg>
      <span class={iconOnly ? 'sr-only' : undefined}>{strings(locale)[difficulty]}</span>
    </span>
  );
}
