import { plural } from '../../i18n';
import type { CellView } from './logic';

const content = (view: CellView): string => {
  if (typeof view === 'number') return view ? plural('vi', view, { one: '{n} mìn xung quanh', other: '{n} mìn xung quanh' }) : 'trống';
  return { closed: 'chưa mở', flag: 'có cờ', 'wrong-flag': 'cờ cắm sai', mine: 'mìn', exploded: 'mìn vừa nổ' }[view];
};

export const vi = {
  board: 'Bàn Dò Mìn',
  modeLabel: 'Khi chạm vào ô',
  modeOpen: 'Mở',
  modeFlag: 'Cắm cờ',
  hintTouch: 'Chạm để mở ô, chạm giữ để cắm cờ',
  hintMouse: 'Chuột trái mở ô, chuột phải cắm cờ',
  minesLeft: (n: number) =>
    n < 0
      ? plural('vi', -n, { one: 'Thừa {n} cờ', other: 'Thừa {n} cờ' })
      : plural('vi', n, { one: 'Còn {n} mìn', other: 'Còn {n} mìn' }),
  cell: (row: number, col: number, view: CellView) => `Hàng ${row + 1}, cột ${col + 1}: ${content(view)}`,
  opened: (n: number, label: string) => `${plural('vi', n, { one: 'Mở {n} ô', other: 'Mở {n} ô' })}. ${label}`,
};
