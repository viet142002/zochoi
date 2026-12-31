import { describe, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { PARAMS } from './difficulty';
import {
  advance, BALL_R, brickRect, createGame, type GameState, isFresh, launch, makeBricks, movePaddle, parseState, speedFor,
  STEP, step, W,
} from './logic';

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
  test('thanh đỡ sát mép trong file sửa tay được đưa lại vào sân, bóng chờ đi theo', () => {
    expect(parseState({ ...good, paddleX: 0 }, p).paddleX).toBe(48);
    expect(parseState({ ...createGame(p, 1), paddleX: 360 }, p)).toMatchObject({ paddleX: 312, ball: { x: 312 } });
  });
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

describe('vật lý', () => {
  const p = PARAMS.medium;                                    // tốc độ 280
  const put = (bricks: number[], ball: GameState['ball'], extra: Partial<GameState> = {}): GameState =>
    ({ ...createGame(p, 1), phase: 'play', bricks: Array.from({ length: 48 }, (_, i) => +bricks.includes(i)), ball, ...extra });

  test('chạm đáy gạch: vy đổi dấu, gạch mất, cộng 10 điểm nhân số bàn', () => {
    const s = put([0, 47], { x: 22.5, y: 71, vx: 0, vy: -280 }, { board: 3 });
    expect(step(s, p)).toEqual([{ brick: 0 }]);
    expect(s.ball).toMatchObject({ y: 70, vy: 280 });
    expect(s.score).toBe(30);
    expect(s.bricks[0]).toBe(0);
  });
  test('chạm cạnh bên: chỉ vx đổi dấu', () => {
    const s = put([9, 47], { x: 95, y: 76, vx: -242.487, vy: -140 });
    step(s, p);
    expect(s.ball).toMatchObject({ x: 94, vx: 242.487, vy: -140 });
  });
  test('trúng khe giữa hai viên: chỉ phá một viên và đổi hướng một lần', () => {
    const s = put([0, 1, 47], { x: 45, y: 71, vx: 0, vy: -280 });
    step(s, p);
    expect(s.bricks[0]! + s.bricks[1]!).toBe(1);
    expect(s.ball.vy).toBe(280);
  });
  test('sượt góc khi đang rời theo trục x: đổi vy, giữ vx', () => {
    const s = put([0, 47], { x: 46.833, y: 68.021, vx: 140, vy: -242.487 });
    step(s, p);
    expect(s.ball).toMatchObject({ vx: 140, vy: 242.487 });
  });
  test.each([
    ['trái', { x: 7, y: 300, vx: -242.487, vy: 140 }, { x: 6, vx: 242.487 }],
    ['phải', { x: 353, y: 300, vx: 242.487, vy: 140 }, { x: 354, vx: -242.487 }],
    ['trên', { x: 100, y: 7, vx: 0, vy: -280 }, { y: 6, vy: 280 }],
  ] as const)('tường %s', (_n, ball, want) => {
    const s = put([47], { ...ball });
    expect(step(s, p)).toEqual(['wall']);
    expect(s.ball).toMatchObject(want);
  });
  test.each([[0, 0], [38, 60], [-38, -60], [19, 30]])('chạm thanh đỡ lệch %d cho góc %d độ', (dx, deg) => {
    const s = put([47], { x: 180 + dx, y: 433, vx: 0, vy: 280 });
    expect(step(s, p)).toEqual(['paddle']);
    expect(s.ball.vx).toBeCloseTo(280 * Math.sin((deg * Math.PI) / 180));
    expect(s.ball.vy).toBeCloseTo(-280 * Math.cos((deg * Math.PI) / 180));
  });
  test('bóng đã thấp hơn giữa thanh đỡ thì không cứu được', () => {
    const s = put([47], { x: 180, y: 445, vx: 0, vy: 280 });
    expect(step(s, p)).toEqual([]);
    expect(s.ball.vy).toBe(280);
  });
  test('mất bóng: trừ một mạng, bóng về thanh đỡ, gạch và điểm giữ nguyên', () => {
    const s = put([5, 47], { x: 20, y: 485, vx: 0, vy: 280 }, { score: 70, paddleX: 200 });
    expect(step(s, p)).toEqual(['lost']);
    expect(s).toMatchObject({ phase: 'serve', lives: 2, score: 70, ball: { x: 200, y: 434, vx: 0, vy: 0 } });
    expect(s.bricks[5]).toBe(1);
  });
  test('mất mạng cuối thì hết ván và không chạy tiếp', () => {
    const s = put([47], { x: 20, y: 485, vx: 0, vy: 280 }, { lives: 1 });
    expect(step(s, p)).toEqual(['over']);
    expect(s).toMatchObject({ phase: 'over', lives: 0 });
    expect(step(s, p)).toEqual([]);
  });
  test('phá viên cuối thì sang bàn mới, giữ mạng, lần thả sau nhanh hơn 5%', () => {
    const s = put([0], { x: 22.5, y: 71, vx: 0, vy: -280 });
    expect(step(s, p)).toEqual([{ brick: 0 }, 'board']);
    expect(s).toMatchObject({ board: 2, score: 10, lives: 3, phase: 'serve' });
    expect(s.bricks.some(Boolean)).toBe(true);
    launch(s, p);
    expect(Math.hypot(s.ball.vx, s.ball.vy)).toBeCloseTo(294);
  });
  test('thanh đỡ bị chặn trong sân và kéo bóng theo khi chưa thả', () => {
    const s = createGame(p, 1);
    movePaddle(s, p, -50); expect([s.paddleX, s.ball.x]).toEqual([38, 38]);
    movePaddle(s, p, 999); expect([s.paddleX, s.ball.x]).toEqual([322, 322]);
  });
  test('thả bóng lệch tối đa 30 độ; thả lần nữa không có tác dụng', () => {
    const s = createGame(PARAMS.easy, 1);
    launch(s, PARAMS.easy);
    expect(s.ball.vx).toBeCloseTo(6.32247);
    expect(s.ball.vy).toBeCloseTo(-219.90913);
    const before = structuredClone(s);
    launch(s, PARAMS.easy);
    expect(s).toEqual(before);
  });

  // advance
  const run = (fps: number) => {
    const s = createGame(PARAMS.hard, 1); launch(s, PARAMS.hard);
    let carry = 0;
    for (let i = 0; i < fps; i++) carry = advance(s, PARAMS.hard, 1 / fps, carry).carry;
    return s;
  };
  test('30, 60 và 120 khung/giây cho cùng kết quả sau một giây', () => {
    expect(run(60)).toEqual(run(120));
    expect(run(30)).toEqual(run(120));
  });
  test('144 khung/giây lệch không quá một bước', () => {
    expect(Math.abs(run(144).ball.y - run(120).ball.y)).toBeLessThan(340 * STEP + 0.01);
  });
  test('khung không đủ một bước: prev lùi một bước để nội suy không giật ở màn nhanh', () => {
    const s = put([47], { x: 100, y: 300, vx: 0, vy: 240 });
    const r = advance(s, p, STEP / 2, 0);
    expect(r).toMatchObject({ events: [], prev: { x: 100, y: 298 } });
    expect(s.ball.y).toBe(300);
  });
  test('mất bóng giữa khung thì bỏ thời gian dư', () => {
    const s = put([47], { x: 20, y: 485, vx: 0, vy: 280 });
    expect(advance(s, p, 0.1, 0)).toMatchObject({ carry: 0, events: ['lost'], prev: { x: 180, y: 434 } });
  });
  test('chạy dài: bot luôn đứng dưới bóng thì không mất bóng, bóng không kẹt và không bay ngang', () => {
    let bad = 0, lost = 0, longest = 0;                         // đếm rồi mới expect, vì có 864.000 bước
    for (const params of Object.values(PARAMS)) for (let seed = 1; seed <= 20; seed++) {
      const s = createGame(params, seed), aim = createRng(seed);
      let off = 0, sinceTouch = 0;
      for (let i = 0; i < 120 * 120; i++) {                     // 120 giây
        launch(s, params);
        movePaddle(s, params, s.ball.x + (off * params.paddleW) / 2);
        const events = step(s, params);
        if (events.includes('paddle')) off = aim.next() * 1.8 - 0.9;
        if (events.includes('lost')) lost++;
        sinceTouch = events.includes('paddle') || events.includes('board') ? 0 : sinceTouch + 1;
        longest = Math.max(longest, sinceTouch);
        if (s.phase !== 'play') continue;
        const v = Math.hypot(s.ball.vx, s.ball.vy);
        if (Math.abs(v - speedFor(params, s.board)) > 1e-6 || Math.abs(s.ball.vy) < v * 0.499
          || s.ball.x < BALL_R || s.ball.x > W - BALL_R || s.ball.y < BALL_R) bad++;
      }
    }
    expect({ bad, lost }).toEqual({ bad: 0, lost: 0 });
    expect(longest).toBeLessThan(30 * 120);                     // bóng luôn trở về trong 30 giây
  }, 30_000); // CI Linux chậm hơn máy phát triển
  test('một khung 0,1 giây chạy đúng 12 bước, không nhảy cóc', () => {
    const a = createGame(p, 1), b = createGame(p, 1);
    launch(a, p); launch(b, p);
    advance(a, p, 0.1 + 1e-9, 0);
    for (let i = 0; i < 12; i++) step(b, p);
    expect(a).toEqual(b);
  });
});
