import type { HelpContent, Locale } from '../../core/types';

// Bóng vừa chạm mép phải thanh đỡ và bay chéo lên bên phải.
const Illustration = () => (
  <svg viewBox="0 0 300 100" width="300" height="100" aria-hidden="true" style={{ maxWidth: '100%' }}>
    <rect width="300" height="100" rx="8" fill="#16203A" />
    {['#FF6B57', '#FFC53D', '#19A974', '#FF6B57', '#FFC53D'].map((fill, i) => (
      <rect key={i} x={20 + i * 54} y="10" width="44" height="14" rx="3" fill={fill} />
    ))}
    <rect x="80" y="80" width="90" height="10" rx="5" fill="#8FD3FF" />
    <circle cx="170" cy="73" r="7" fill="#FFFFFF" />
    <path d="M184 64l42-27m-15 0h15l-4 14" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Phá hết gạch, không để rơi bóng',
    touch: [
      { action: 'Kéo ngang', result: 'Di chuyển thanh đỡ' },
      { action: 'Chạm', result: 'Thả bóng' },
    ],
    keyboard: [
      { action: 'Mũi tên trái, phải hoặc chuột', result: 'Di chuyển thanh đỡ' },
      { action: 'Phím cách hoặc nhấp chuột', result: 'Thả bóng' },
    ],
    tip: 'Đỡ bóng bằng mép thanh để đổi góc bay',
  },
  en: {
    illustration: Illustration,
    goal: 'Clear every brick without dropping the ball',
    touch: [
      { action: 'Drag sideways', result: 'Move the paddle' },
      { action: 'Tap', result: 'Launch the ball' },
    ],
    keyboard: [
      { action: 'Left and right arrows, or mouse', result: 'Move the paddle' },
      { action: 'Space or click', result: 'Launch the ball' },
    ],
    tip: 'Hit the ball with the paddle’s edge to change its angle',
  },
};
