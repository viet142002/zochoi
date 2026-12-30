import type { HelpContent, Locale } from '../../core/types';

// Bàn 7×5: năm X nằm chéo là hàng thắng, bốn O.
const WIN = [1, 9, 17, 25, 33];
const O = [2, 10, 16, 24];

const Illustration = () => (
  <svg viewBox="0 0 224 160" width="224" height="160" aria-hidden="true" style={{ maxWidth: '100%' }}>
    <rect width="224" height="160" fill="var(--card)" />
    {Array.from({ length: 35 }, (_, i) => (
      <g key={i} transform={`translate(${(i % 7) * 32} ${Math.floor(i / 7) * 32})`} fill="none" stroke-width="4.5" stroke-linecap="round">
        <rect width="32" height="32" fill={WIN.includes(i) ? 'var(--danger)' : 'none'} stroke="var(--line)" stroke-width="1" />
        {WIN.includes(i) && <path d="M8 8l16 16M24 8L8 24" stroke="var(--card)" />}
        {O.includes(i) && <circle cx="16" cy="16" r="9" stroke="var(--accent)" />}
      </g>
    ))}
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Có 5 quân liên tiếp trước máy',
    touch: [
      { action: 'Chạm một ô', result: 'Ngắm' },
      { action: 'Chạm lại ô đó hoặc bấm Đặt quân', result: 'Đặt quân' },
    ],
    keyboard: [
      { action: 'Chuột trái', result: 'Ngắm, bấm lại để đặt' },
      { action: 'Mũi tên', result: 'Di chuyển' },
      { action: 'Enter', result: 'Đặt quân' },
    ],
    tip: 'Chặn ngay khi máy có 3 quân hở hai đầu',
  },
  en: {
    illustration: Illustration,
    goal: 'Get 5 in a row before the computer does',
    touch: [
      { action: 'Tap a square', result: 'Aim' },
      { action: 'Tap it again or press Place', result: 'Place your piece' },
    ],
    keyboard: [
      { action: 'Left click', result: 'Aim, click again to place' },
      { action: 'Arrow keys', result: 'Move' },
      { action: 'Enter', result: 'Place your piece' },
    ],
    tip: 'Block any open row of 3 right away',
  },
};
