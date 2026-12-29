import type { HelpContent, Locale } from '../../core/types';

// Khối đang chạy lệch phải so với khối dưới; phần thừa tô đỏ, nét đứt ở mép cắt.
const Illustration = () => (
  <svg viewBox="0 0 300 100" width="300" height="100" aria-hidden="true" style={{ maxWidth: '100%' }}>
    <rect x="60" y="62" width="150" height="30" rx="4" fill="#8FD3FF" />
    <rect x="100" y="22" width="110" height="30" rx="4" fill="#B9A7FF" />
    <rect x="210" y="22" width="40" height="30" rx="4" fill="#FF6B57" />
    <path d="M210 10v86" stroke="currentColor" stroke-width="3" stroke-dasharray="6 5" />
    <path d="M20 37h58m-12-10l12 10-12 10" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Xếp tháp cao nhất, khối lệch hẳn ra ngoài là thua',
    touch: [{ action: 'Chạm màn hình', result: 'Thả khối' }],
    keyboard: [{ action: 'Phím cách hoặc chuột trái', result: 'Thả khối' }],
    tip: 'Nhìn mép khối bên dưới thay vì nhìn khối đang chạy',
  },
  en: {
    illustration: Illustration,
    goal: 'Stack the tallest tower; a block that misses completely ends the game',
    touch: [{ action: 'Tap the screen', result: 'Drop the block' }],
    keyboard: [{ action: 'Space or left click', result: 'Drop the block' }],
    tip: 'Watch the edge of the block below, not the moving one',
  },
};
