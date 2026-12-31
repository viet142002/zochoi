import { describe, expect, test } from 'vitest';
import { PARAMS } from './difficulty';
import {
  advance, begin, CELLS, COLS, createGame, type Dir, type GameState, intervalOf, neighbor, parseState, ROWS, scoreOf, step, turn,
} from './logic';

const at = (row: number, col: number) => row * COLS + col;
const playing = (extra: Partial<GameState>): GameState => ({
  phase: 'play', snake: [at(10, 7), at(10, 6), at(10, 5)], dir: 'right', food: at(0, 0), obstacles: [], rng: 1, ...extra,
});

test('ván mới: 3 ô ở hàng 10, đầu ở cột 7, hướng phải, chưa chạy, mồi ở ô trống', () => {
  const s = createGame(PARAMS.easy, 1);
  expect(s).toMatchObject({ phase: 'ready', snake: [at(10, 7), at(10, 6), at(10, 5)], dir: 'right', obstacles: [] });
  expect(s.snake).not.toContain(s.food);
  expect(createGame(PARAMS.hard, 7)).toEqual(createGame(PARAMS.hard, 7));
});

test('begin: trái thì đổi đầu với đuôi, ba hướng kia giữ thân; gọi lần hai không có tác dụng', () => {
  const s = createGame(PARAMS.easy, 1);
  begin(s, 'left');
  expect(s).toMatchObject({ phase: 'play', dir: 'left', snake: [at(10, 5), at(10, 6), at(10, 7)] });
  begin(s, 'right');
  expect(s.dir).toBe('left');
  for (const dir of ['up', 'right', 'down'] as const) {
    const other = createGame(PARAMS.easy, 1);
    begin(other, dir);
    expect(other).toMatchObject({ phase: 'play', dir, snake: [at(10, 7), at(10, 6), at(10, 5)] });
  }
});

test('neighbor: xuyên tường bốn phía khi wrap, null khi không wrap', () => {
  const edges = [['right', at(3, 14), at(3, 0)], ['left', at(3, 0), at(3, 14)], ['up', at(0, 4), at(19, 4)], ['down', at(19, 4), at(0, 4)]] as const;
  for (const [dir, from, to] of edges) {
    expect(neighbor(from, dir, true)).toBe(to);
    expect(neighbor(from, dir, false)).toBeNull();
  }
  expect(neighbor(at(3, 3), 'down', false)).toBe(at(4, 3));
});

test('turn: bỏ hướng trùng và hướng ngược so với lần rẽ cuối trong hàng, tối đa 2 lần', () => {
  const q: Dir[] = [];
  expect(turn(q, 'right', 'right')).toBe(false);
  expect(turn(q, 'right', 'left')).toBe(false);
  expect(turn(q, 'right', 'up')).toBe(true);
  expect(turn(q, 'right', 'down')).toBe(false);
  expect(turn(q, 'right', 'left')).toBe(true); // ngược với hướng đang đi nhưng hợp lệ sau khi rẽ lên
  expect(turn(q, 'right', 'down')).toBe(false); // hàng đã đầy
  expect(q).toEqual(['up', 'left']);
});

test('hai lần rẽ nhanh trong một bước: rắn đi lên rồi sang trái, không cắn cổ', () => {
  const s = playing({});
  const q: Dir[] = ['up', 'left'];
  const r = advance(s, q, PARAMS.medium, 0.34, 0); // đúng hai bước 0,17 giây
  expect(r.events).toEqual([]);
  expect(s.snake).toEqual([at(9, 6), at(9, 7), at(10, 7)]);
  expect(q).toEqual([]);
});

test('ăn mồi: dài thêm 1, điểm tăng 1, mồi mới ở ô trống', () => {
  const s = playing({ food: at(10, 8) });
  expect(step(s, PARAMS.medium)).toBe('eat');
  expect(s.snake).toEqual([at(10, 8), at(10, 7), at(10, 6), at(10, 5)]);
  expect(scoreOf(s)).toBe(1);
  expect(s.snake).not.toContain(s.food);
});

test('đụng tường: Dễ đi xuyên sang bên kia, Trung bình và Khó thì hết ván và thân giữ nguyên', () => {
  const snake = [at(10, 14), at(10, 13), at(10, 12)];
  const easy = playing({ snake: [...snake] });
  expect(step(easy, PARAMS.easy)).toBeNull();
  expect(easy.snake[0]).toBe(at(10, 0));
  for (const p of [PARAMS.medium, PARAMS.hard]) {
    const s = playing({ snake: [...snake] });
    expect(step(s, p)).toBe('over');
    expect(s).toMatchObject({ phase: 'over', snake });
  }
});

test('đụng vật cản thì hết ván', () => {
  expect(step(playing({ obstacles: [at(10, 8)] }), PARAMS.hard)).toBe('over');
});

test('đụng thân thì hết ván, đi vào ô đuôi đang rời thì không', () => {
  const loop = [at(5, 5), at(5, 4), at(6, 4), at(6, 5)];
  expect(step(playing({ snake: [...loop, at(6, 6)], dir: 'down' }), PARAMS.medium)).toBe('over');
  const tail = playing({ snake: [...loop], dir: 'down' });
  expect(step(tail, PARAMS.medium)).toBeNull();
  expect(tail.snake).toEqual([at(6, 5), at(5, 5), at(5, 4), at(6, 4)]);
});

test('lấp kín lưới: full, 297 điểm, không còn mồi, advance dừng ngay', () => {
  const path = Array.from({ length: CELLS }, (_, i) => {
    const row = Math.floor(i / COLS);
    return at(row, row % 2 ? COLS - 1 - (i % COLS) : i % COLS);
  });
  const s = playing({ snake: path.slice(0, 299).reverse(), dir: 'left', food: path[299]! });
  // Hàng 19 (lẻ) đi từ phải sang trái nên ô cuối là cột 0.
  expect(advance(s, [], PARAMS.medium, 1, 0).events).toEqual(['full']);
  expect(s).toMatchObject({ phase: 'over', food: null });
  expect(scoreOf(s)).toBe(297);
});

test('intervalOf giảm dần tới mức nhanh nhất', () => {
  expect(intervalOf(PARAMS.easy, 0)).toBeCloseTo(0.22);
  expect(intervalOf(PARAMS.easy, 10)).toBeCloseTo(0.2);
  for (const [p, score, min] of [[PARAMS.easy, 45, 0.13], [PARAMS.medium, 38, 0.095], [PARAMS.hard, 30, 0.08]] as const) {
    expect(intervalOf(p, score)).toBeCloseTo(min);
    expect(intervalOf(p, 290)).toBeCloseTo(min);
  }
});

test('khung 1/30, 1/60 hay 1/144 giây cho cùng một ván sau 20 giây', () => {
  const run = (fps: number) => {
    const s = playing({ snake: [at(0, 7), at(0, 6), at(0, 5)], food: at(0, 9) });
    let carry = 0;
    for (let i = 0; i < 20 * fps; i++) carry = advance(s, [], PARAMS.easy, 1 / fps, carry).carry;
    return s;
  };
  expect(run(60)).toEqual(run(30));
  expect(run(144)).toEqual(run(30));
});

test('advance ở ready hoặc over không làm gì', () => {
  for (const phase of ['ready', 'over'] as const) {
    const s = playing({ phase });
    const before = structuredClone(s);
    expect(advance(s, ['up'], PARAMS.easy, 1, 0)).toEqual({ carry: 0, events: [] });
    expect(s).toEqual(before);
  }
});

test('Khó, 500 hạt giống: 12 vật cản đúng chỗ, vùng trống liền nhau, mỗi ô trống có ít nhất 2 lối', () => {
  const dirs = ['up', 'down', 'left', 'right'] as const;
  for (let seed = 0; seed < 500; seed++) {
    const s = createGame(PARAMS.hard, seed);
    const rocks = new Set(s.obstacles);
    expect(rocks.size).toBe(12);
    const spots = s.obstacles.map((c) => [Math.floor(c / COLS), c % COLS] as const);
    for (const [row, col] of spots) {
      expect(row >= 1 && row <= ROWS - 2 && col >= 1 && col <= COLS - 2 && row !== 10).toBe(true);
    }
    spots.forEach(([r, c], i) => spots.slice(i + 1).forEach(([r2, c2]) => {
      expect(Math.max(Math.abs(r - r2), Math.abs(c - c2))).toBeGreaterThanOrEqual(2);
    }));
    const free = (c: number) => dirs.map((d) => neighbor(c, d, false)).filter((n): n is number => n !== null && !rocks.has(n));
    const seen = new Set([s.snake[0]!]);
    for (const c of seen) for (const n of free(c)) seen.add(n); // Set duyệt cả phần tử thêm sau
    expect(seen.size).toBe(CELLS - 12);
    for (const c of seen) expect(free(c).length).toBeGreaterThanOrEqual(2);
    expect(rocks.has(s.food!) || s.snake.includes(s.food!)).toBe(false);
  }
});

describe('parseState', () => {
  const ok = playing({ snake: [at(10, 7), at(10, 6), at(10, 5), at(10, 4)], obstacles: [at(3, 3)] });

  test('ván hợp lệ đi qua JSON không đổi, và là bản sao', () => {
    const parsed = parseState(JSON.parse(JSON.stringify(ok)), PARAMS.hard);
    expect(parsed).toEqual(ok);
    expect(parsed.snake).not.toBe(ok.snake);
    expect(parseState(ok, PARAMS.hard).snake).not.toBe(ok.snake);
  });
  test('thân vắt qua mép: Dễ nhận, Trung bình từ chối', () => {
    const wrapped = { ...ok, obstacles: [], snake: [at(10, 0), at(10, 14), at(10, 13)] };
    expect(() => parseState(wrapped, PARAMS.easy)).not.toThrow();
    expect(() => parseState(wrapped, PARAMS.medium)).toThrow();
  });
  test.each([
    null, 1, {}, { ...ok, phase: 'ready' }, { ...ok, phase: 'over' }, { ...ok, dir: 'x' },
    { ...ok, dir: 'left' }, // chỉ thẳng vào đốt thứ hai
    { ...ok, snake: [at(10, 7), at(10, 6)] }, { ...ok, snake: [at(10, 7), at(10, 6), at(10, 3)] },
    { ...ok, snake: [at(10, 7), at(10, 6), at(10, 7)] }, { ...ok, snake: [300, 299, 298] },
    { ...ok, food: null }, { ...ok, food: at(10, 6) }, { ...ok, food: at(3, 3) }, { ...ok, food: 1.5 },
    { ...ok, obstacles: 'x' }, { ...ok, obstacles: [at(10, 5)] }, { ...ok, obstacles: [-1] }, { ...ok, rng: -1 },
  ])('ván hỏng %# thì ném', (bad) => expect(() => parseState(bad, PARAMS.hard)).toThrow('ran-san-moi'));
});
