import type { HelpContent, Locale } from '../../core/types';

// Trái: khối vàng thấp, mũi tên cong qua trên. Phải: khối đỏ cao, mũi tên vòng sang làn bên.
const Illustration = () => (
  <svg viewBox="0 0 300 100" width="300" height="100" aria-hidden="true" style={{ maxWidth: '100%' }}>
    <rect width="300" height="100" rx="8" fill="#35426A" />
    <rect x="50" y="68" width="60" height="18" rx="3" fill="#FFC53D" />
    <rect x="190" y="24" width="60" height="62" rx="3" fill="#FF6B57" />
    <g fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M26 80C45 20 115 20 134 80m-12-6l12 7 5-13" />
      <path d="M220 96C155 96 155 60 164 24m-10 10l10-12 8 13" />
    </g>
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Chạy xa nhất, không đâm vật cản',
    touch: [
      { action: 'Vuốt ngang', result: 'Đổi làn' },
      { action: 'Vuốt lên', result: 'Nhảy' },
    ],
    keyboard: [
      { action: 'Mũi tên trái, phải', result: 'Đổi làn' },
      { action: 'Mũi tên lên', result: 'Nhảy' },
    ],
    tip: 'Khối vàng thấp nhảy qua được, khối đỏ phải tránh',
  },
  en: {
    illustration: Illustration,
    goal: 'Run as far as you can without hitting an obstacle',
    touch: [
      { action: 'Swipe sideways', result: 'Change lane' },
      { action: 'Swipe up', result: 'Jump' },
    ],
    keyboard: [
      { action: 'Left and right arrows', result: 'Change lane' },
      { action: 'Up arrow', result: 'Jump' },
    ],
    tip: 'Jump over low yellow blocks; steer around tall red ones',
  },
};
