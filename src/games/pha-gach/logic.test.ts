import { describe, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { PARAMS } from './difficulty';
import { brickRect, createGame, type GameState, isFresh, makeBricks, parseState, speedFor } from './logic';

test('thông số ba mức', () => expect(PARAMS).toEqual({
  easy: { lives: 5, speed: 220, paddleW: 96 },
  medium: { lives: 3, speed: 280, paddleW: 76 },
  hard: { lives: 2, speed: 340, paddleW: 60 },
}));
test('tốc độ tăng 5% mỗi bàn, tối đa gấp rưỡi', () => {
  expect(speedFor(PARAMS.easy, 1)).toBe(220);
  expect(speedFor(PARAMS.easy, 2)).toBeCloseTo(231);
  expect(speedFor(PARAMS.easy, 10)).toBe(330);
  expect(speedFor(PARAMS.easy, 99)).toBe(330);
});
test('vị trí gạch', () => {
  expect(brickRect(0)).toEqual({ x: 2, y: 48 });
  expect(brickRect(47)).toEqual({ x: 317, y: 148 });
});
test('mọi bàn có 16 đến 48 viên và đúng số hàng', () => {
  for (const [board, rows] of [[1, 4], [2, 5], [3, 6], [20, 6]] as const)
    for (let seed = 0; seed < 300; seed++) {
      const b = makeBricks(board, createRng(seed));
      const n = b.filter(Boolean).length;
      expect(b.length).toBe(48);
      expect(n >= 16 && n <= 48).toBe(true);
      expect(b.slice(rows * 8).some(Boolean)).toBe(false);
    }
});
test('cùng hạt giống cho cùng ván', () => {
  const s = createGame(PARAMS.easy, 1);
  expect(s.bricks.join('')).toBe('111111110111111000111100000110000000000000000000');
  expect(s).toMatchObject({ board: 1, score: 0, lives: 5, paddleX: 180, phase: 'serve',
    ball: { x: 180, y: 434, vx: 0, vy: 0 }, rng: 3663131627 });
  expect(createGame(PARAMS.easy, 1)).toEqual(s);
});
test('isFresh chỉ đúng khi chưa thả bóng lần nào', () => {
  const p = PARAMS.easy, s = createGame(p, 1);
  expect(isFresh(s, p)).toBe(true);
  expect(isFresh({ ...s, phase: 'play' }, p)).toBe(false);
  expect(isFresh({ ...s, lives: 4 }, p)).toBe(false);
  expect(isFresh({ ...s, score: 10 }, p)).toBe(false);
});
describe('parseState', () => {
  const p = PARAMS.easy;
  const good: GameState = { ...createGame(p, 1), phase: 'play', ball: { x: 100, y: 300, vx: 0, vy: 220 } };
  test('nhận trạng thái đã qua JSON', () => expect(parseState(JSON.parse(JSON.stringify(good)), p)).toEqual(good));
  test.each([
    ['null', null], ['thiếu ball', { ...good, ball: undefined }],
    ['NaN', { ...good, ball: { ...good.ball, x: NaN } }],
    ['bóng ngoài sân', { ...good, ball: { ...good.ball, x: 999 } }],
    ['bóng bay ngang', { ...good, ball: { ...good.ball, vx: 220, vy: 0 } }],
    ['bóng quá nhanh', { ...good, ball: { ...good.ball, vx: 1e9 } }],
    ['thiếu gạch', { ...good, bricks: [1] }], ['không còn viên nào', { ...good, bricks: Array(48).fill(0) }],
    ['gạch lạ', { ...good, bricks: Array(48).fill('1') }], ['hết mạng', { ...good, lives: 0 }],
    ['quá số mạng', { ...good, lives: 6 }], ['điểm âm', { ...good, score: -10 }],
    ['bàn 0', { ...good, board: 0 }], ['ván đã xong', { ...good, phase: 'over' }],
    ['rng sai', { ...good, rng: 1.5 }], ['thanh đỡ ngoài sân', { ...good, paddleX: 400 }],
  ])('từ chối: %s', (_name, x) => expect(() => parseState(x, p)).toThrow());
});
