import type { HelpContent, Locale } from '../../core/types';
import { COLORS } from './colors';

// Rắn sắp ăn mồi, rồi rẽ lên.
const Illustration = () => (
  <svg viewBox="0 0 300 100" width="300" height="100" aria-hidden="true" style={{ maxWidth: '100%' }}>
    <rect width="300" height="100" rx="8" fill={COLORS.field} />
    <path d="M40 76h60V52h68" fill="none" stroke={COLORS.body} stroke-width="18" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="160" y="42" width="22" height="20" rx="6" fill={COLORS.head} />
    <circle cx="175" cy="47" r="2.5" fill={COLORS.eye} />
    <circle cx="175" cy="57" r="2.5" fill={COLORS.eye} />
    <circle cx="212" cy="52" r="9" fill={COLORS.food} />
    <path d="M232 52h20V22m-9 9l9-9 9 9" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Ăn càng nhiều mồi càng tốt mà không đụng thân, tường hay vật cản',
    touch: [
      { action: 'Vuốt', result: 'Đổi hướng' },
      { action: 'Kéo tiếp không nhấc tay', result: 'Rẽ liên tiếp' },
    ],
    keyboard: [{ action: 'Phím mũi tên', result: 'Đổi hướng' }],
    tip: 'Viền nét đứt đi xuyên được, viền nét liền thì không',
  },
  en: {
    illustration: Illustration,
    goal: 'Eat as much as you can without hitting yourself, a wall or an obstacle',
    touch: [
      { action: 'Swipe', result: 'Turn' },
      { action: 'Keep dragging', result: 'Turn again' },
    ],
    keyboard: [{ action: 'Arrow keys', result: 'Turn' }],
    tip: 'You can pass a dashed border, but not a solid one',
  },
};
