import type { HelpContent, Locale } from '../../core/types';
import cover from './cover.svg';

const Illustration = () => <img src={cover} alt="" width="300" height="200" />;

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Cộng càng nhiều điểm càng tốt.',
    touch: [{ action: 'Chạm “+1”', result: 'Thêm một điểm' }],
    keyboard: [{ action: 'Phím cách', result: 'Thêm một điểm' }],
    tip: 'Bấm “Kết thúc” để ghi kỷ lục.',
  },
  en: {
    illustration: Illustration,
    goal: 'Score as many points as you can.',
    touch: [{ action: 'Tap “+1”', result: 'Adds one point' }],
    keyboard: [{ action: 'Space', result: 'Adds one point' }],
    tip: 'Press “End game” to save your record.',
  },
};
