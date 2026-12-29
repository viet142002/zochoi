import { expect, test } from 'vitest';
import { formatDate, formatNumber, formatValue, plural } from './format';

test.each([
  ['score', 5684, 'vi', 'plain', '5.684'], ['score', 5684, 'vi', 'unit', '5.684 điểm'],
  ['score', 5684, 'en', 'unit', '5,684 points'], ['score', 1, 'en', 'unit', '1 point'],
  ['timeMs', 72999, 'vi', 'unit', '1:12'], ['timeMs', 3723000, 'en', 'plain', '1:02:03'],
  ['distance', 1240, 'vi', 'plain', '1.240 m'], ['distance', 1240, 'en', 'unit', '1,240 m'],
  ['streak', 4, 'vi', 'unit', '4 trận thắng liên tiếp'], ['streak', 4, 'en', 'unit', '4 wins in a row'],
  ['streak', 1, 'en', 'unit', '1 win in a row'], ['streak', 4, 'vi', 'plain', '4'],
  ['streak', 3, 'vi', 'short', '3 trận'], ['streak', 1, 'en', 'short', '1 win'], ['streak', 3, 'en', 'short', '3 wins'],
  ['score', 2, 'vi', 'short', '2 điểm'],
  ['floors', 1, 'en', 'unit', '1 floor'], ['floors', 31, 'vi', 'unit', '31 tầng'],
] as const)('%s %d %s %s', (m, v, l, s, out) => expect(formatValue(m, v, l, s)).toBe(out));

test('plural thay {n} bằng số đã định dạng', () => {
  expect(plural('en', 1, { one: '{n} game', other: '{n} games' })).toBe('1 game');
  expect(plural('en', 1200, { one: '{n} game', other: '{n} games' })).toBe('1,200 games');
  expect(plural('vi', 1200, { one: '{n} ván', other: '{n} ván' })).toBe('1.200 ván');
});

test('số và ngày theo vi-VN, en-US', () => {
  expect(formatNumber(1234567, 'vi')).toBe('1.234.567');
  expect(formatNumber(1234567, 'en')).toBe('1,234,567');
  const ms = new Date(2026, 11, 29, 12).getTime();
  expect(formatDate(ms, 'vi')).toBe('29/12/2026');
  expect(formatDate(ms, 'en')).toBe('12/29/2026');
});
