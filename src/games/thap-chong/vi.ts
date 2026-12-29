import { plural } from '../../i18n/format';

export const vi = {
  hintTouch: 'Chạm để thả khối',
  hintKeyboard: 'Nhấn phím cách hoặc chuột trái để thả khối',
  dropLabel: 'Thả khối',
  floorsSpoken: (n: number) => plural('vi', n, { one: '{n} tầng', other: '{n} tầng' }),
};
