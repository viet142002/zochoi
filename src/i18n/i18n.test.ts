import { expect, test } from 'vitest';
import { en } from './en';
import { detectLocale, formatNumber, plural, strings } from './index';
import { vi } from './vi';

test('tiếng Việt chỉ khi ngôn ngữ đầu tiên của máy là tiếng Việt', () => {
  expect(detectLocale(['vi-VN', 'en'])).toBe('vi');
  expect(detectLocale(['en-US', 'vi'])).toBe('en');
  expect(detectLocale([])).toBe('en');
});

test('hai bản có cùng khóa và không có chuỗi rỗng', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort());
  for (const s of [vi, en]) for (const v of Object.values(s)) if (typeof v === 'string') expect(v.trim()).not.toBe('');
});

test('strings trả đúng bản theo ngôn ngữ', () => {
  expect(strings('vi')).toBe(vi);
  expect(strings('en')).toBe(en);
});

test('game import được hàm định dạng từ src/i18n', () => {
  expect(formatNumber(1200, 'vi')).toBe('1.200');
  expect(plural('en', 2, { one: '{n} game', other: '{n} games' })).toBe('2 games');
});
