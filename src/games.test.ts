import { expect, test } from 'vitest';
import { findGame, GAMES } from './games';

test('mã game không trùng và chỉ gồm chữ thường, gạch nối', () => {
  const ids = GAMES.map((g) => g.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
});

test('mã game không trùng đường dẫn của khung', () => {
  for (const g of GAMES) expect(['ky-luc', 'cai-dat', 'cai-web']).not.toContain(g.id);
});

test('findGame trả undefined với mã lạ', () => expect(findGame('khong-co')).toBeUndefined());
