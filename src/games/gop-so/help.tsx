import type { HelpContent, Locale } from '../../core/types';

const Tile = ({ x, value, fill }: { x: number; value: number; fill: string }) => (
  <>
    <rect x={x} y="8" width="64" height="64" rx="10" fill={fill} />
    <text x={x + 32} y="50" font-size="28" font-weight="700" text-anchor="middle" fill="#16203A">{value}</text>
  </>
);

const Illustration = () => (
  <svg viewBox="0 0 300 80" width="300" height="80" aria-hidden="true" style={{ maxWidth: '100%', fontFamily: 'var(--font-title)' }}>
    <Tile x={4} value={8} fill="#FFC53D" />
    <Tile x={76} value={8} fill="#FFC53D" />
    <path d="M154 40h58m-14-14l14 14-14 14" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    <Tile x={228} value={16} fill="#FF9F78" />
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Gộp các ô cùng số để được số lớn nhất có thể',
    touch: [
      { action: 'Vuốt 4 hướng', result: 'Đẩy mọi ô, hai ô cùng số gộp làm một' },
      { action: 'Nút Hoàn tác', result: 'Lùi một nước, 3 lần mỗi ván' },
    ],
    keyboard: [
      { action: 'Phím mũi tên', result: 'Đẩy mọi ô theo hướng đó' },
      { action: 'Kéo chuột', result: 'Giống như vuốt' },
    ],
    tip: 'Giữ ô lớn nhất ở một góc',
  },
  en: {
    illustration: Illustration,
    goal: 'Merge matching tiles to make the biggest number you can',
    touch: [
      { action: 'Swipe in 4 directions', result: 'Slides every tile; matching tiles merge' },
      { action: 'Undo button', result: 'Goes back one move, 3 times per game' },
    ],
    keyboard: [
      { action: 'Arrow keys', result: 'Slide every tile that way' },
      { action: 'Mouse drag', result: 'Same as a swipe' },
    ],
    tip: 'Keep your biggest tile in a corner',
  },
};
