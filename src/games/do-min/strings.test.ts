import { expect, test } from 'vitest';
import { en } from './en';
import { help } from './help';
import { vi } from './vi';

test('đếm mìn, số nhiều và cờ thừa', () => {
  expect(vi.minesLeft(7)).toBe('Còn 7 mìn');
  expect(vi.minesLeft(-1)).toBe('Thừa 1 cờ');
  expect(en.minesLeft(7)).toBe('7 mines left');
  expect(en.minesLeft(1)).toBe('1 mine left');
  expect(en.minesLeft(-1)).toBe('1 flag too many');
  expect(en.minesLeft(-2)).toBe('2 flags too many');
});

test('nhãn ô dùng hàng và cột bắt đầu từ 1', () => {
  expect(vi.cell(0, 3, 2)).toBe('Hàng 1, cột 4: 2 mìn xung quanh');
  expect(en.cell(0, 3, 1)).toBe('Row 1, column 4: 1 mine nearby');
  expect(vi.cell(0, 0, 0)).toBe('Hàng 1, cột 1: trống');
  expect(en.cell(0, 0, 'closed')).toBe('Row 1, column 1: closed');
});

test('câu đọc sau khi mở', () => {
  expect(vi.opened(22, 'x')).toBe('Mở 22 ô. x');
  expect(en.opened(1, 'x')).toBe('1 tile opened. x');
});

test('hai bản có cùng khóa', () => expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort()));

test('hướng dẫn đúng câu của spec', () => {
  expect(help.vi.goal).toBe('Mở hết các ô không có mìn');
  expect(help.en.goal).toBe('Open every tile that has no mine');
});
