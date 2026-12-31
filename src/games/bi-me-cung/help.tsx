import type { HelpContent, Locale } from '../../core/types';
import { COLORS } from './scene-colors';

// Mê cung 5×5 nhìn từ trên: bi, hố, ô xanh có cờ.
const Illustration = () => (
  <svg viewBox="0 0 100 100" width="150" height="150" aria-hidden="true" style={{ maxWidth: '100%' }}>
    <rect width="100" height="100" fill={COLORS.floor} />
    <path
      d="M2 2h96v96H2zM21 2v38h38M40 21h40v38M2 60h38v19M60 60v38M79 79h19"
      fill="none" stroke={COLORS.wall} stroke-width="4"
    />
    <circle cx="50" cy="70" r="7" fill={COLORS.hole} />
    <rect x="82" y="82" width="14" height="14" fill={COLORS.goal} />
    <path d="M85 84h2v11h-2zm2 0l7 3-7 3z" fill={COLORS.floor} />
    <circle cx="11" cy="11" r="6" fill={COLORS.ball} />
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Lăn bi tới ô xanh, tránh các hố',
    touch: [
      { action: 'Nghiêng máy', result: 'Lăn bi' },
      { action: 'Kéo ngón tay', result: 'Lăn bi' },
      { action: 'Bật khóa xoay màn hình trước khi chơi', result: 'Màn hình không tự xoay khi bạn nghiêng máy' },
    ],
    keyboard: [{ action: 'Phím mũi tên', result: 'Lăn bi' }],
    tip: 'Nghiêng nhẹ, bi có quán tính',
  },
  en: {
    illustration: Illustration,
    goal: 'Roll the marble to the green spot, avoid the holes',
    touch: [
      { action: 'Tilt your device', result: 'Roll the marble' },
      { action: 'Drag', result: 'Roll the marble' },
      { action: 'Turn on rotation lock before you play', result: 'The screen won’t rotate while you tilt' },
    ],
    keyboard: [{ action: 'Arrow keys', result: 'Roll the marble' }],
    tip: 'Tilt gently; the marble keeps rolling',
  },
};
