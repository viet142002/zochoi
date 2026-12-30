import { plural } from '../../i18n';

export const vi = {
  board: 'Bàn Sudoku',
  pad: 'Bàn phím số',
  hint: 'Chạm ô, rồi chạm số',
  remaining: (n: number) => plural('vi', n, { one: 'Còn {n} ô trống', other: 'Còn {n} ô trống' }),
  fullWithDuplicates: 'Bàn đã đầy nhưng còn số trùng',
  notes: 'Nháp',
  notesOn: 'bật',
  notesOff: 'tắt',
  erase: 'Xóa',
  undo: 'Hoàn tác',
  position: (row: number, col: number) => `Hàng ${row}, cột ${col}`,
  empty: 'trống',
  given: 'đề cho',
  duplicate: 'bị trùng',
  number: (d: number) => `số ${d}`,
  noteList: (list: string) => `nháp ${list}`,
};
