import { plural } from '../../i18n/format';

export const vi = {
  lives: (n: number) => plural('vi', n, { one: '{n} mạng', other: '{n} mạng' }),
  board: (n: number) => plural('vi', n, { one: 'Bàn {n}', other: 'Bàn {n}' }),
  launchHint: 'Chạm hoặc bấm phím cách để thả bóng',
  lost: (n: number) => plural('vi', n, { one: 'Mất bóng. Còn {n} mạng.', other: 'Mất bóng. Còn {n} mạng.' }),
  nextBoard: (n: number) => plural('vi', n, { one: 'Sang bàn {n}.', other: 'Sang bàn {n}.' }),
  field: 'Sân Phá Gạch. Dùng mũi tên trái, phải để di chuyển thanh đỡ, phím cách để thả bóng.',
};
