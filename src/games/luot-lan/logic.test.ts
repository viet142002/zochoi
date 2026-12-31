import { describe, expect, test } from 'vitest';
import { DIFFICULTIES } from '../../core/types';
import { type Params, PARAMS } from './difficulty';
import {
  type Action, act, type Cells, feetY, fillRows, isFair, laneX, newRun, parseRun, PATTERNS, type RunState, speedAt, STEP,
  step, VIEW_M,
} from './logic';

const show = (s: RunState) => s.rows.map((r) => `${r.z}:${r.cells.map((c) => '.LT'[c]).join('')}`);

describe('bộ sinh hàng', () => {
  test('tốc độ tăng đều trong 1.500 m đầu rồi giữ nguyên', () => {
    expect([0, 750, 1500, 9000].map((d) => speedAt(d, PARAMS.easy))).toEqual([10, 15, 20, 20]);
    expect([0, 750, 1500].map((d) => speedAt(d, PARAMS.hard))).toEqual([18, 27, 36]);
  });

  test('có 25 mẫu, không có hàng trống và hàng ba khối đỏ', () => {
    expect(PATTERNS).toHaveLength(25);
    expect(PATTERNS).not.toContainEqual([0, 0, 0]);
    expect(PATTERNS).not.toContainEqual([2, 2, 2]);
  });

  test('isFair xét mọi làn đứng được ở hàng trước', () => {
    expect(isFair([0, 0, 0], [2, 0, 2])).toBe(true);
    expect(isFair([0, 0, 0], [0, 2, 2])).toBe(false); // từ làn phải phải đổi hai làn
    expect(isFair([0, 0, 2], [0, 2, 2])).toBe(true); // không ai đứng được ở làn phải
    expect(isFair([0, 0, 0], [1, 2, 0])).toBe(true);
    expect(isFair([0, 0, 0], [2, 1, 0])).toBe(false); // từ làn trái phải vừa đổi làn vừa nhảy
  });

  test('mẫu nào cũng có ít nhất 15 mẫu kế tiếp', () => {
    for (const q of PATTERNS) expect(PATTERNS.filter((p) => isFair(q, p)).length).toBeGreaterThanOrEqual(15);
  });

  test('hạt giống 8 cho dãy hàng cố định', () => {
    expect(show(newRun(8, PARAMS.easy))).toEqual(['48:.L.', '72:LL.', '96:.T.', '120:LT.']);
    expect(show(newRun(8, PARAMS.hard))).toEqual(['40:.L.', '60:LL.', '80:.T.', '100:LT.', '120:LL.']);
  });

  test('fillRows sinh đủ 110 m phía trước, bỏ hàng đã qua hơn 10 m, mọi cặp liền kề đều công bằng', () => {
    const wrong: string[] = [];
    for (const d of DIFFICULTIES) {
      for (let seed = 1; seed <= 20; seed++) {
        const s = newRun(seed, PARAMS[d]);
        while (s.distance < 6000) {
          s.distance += 5;
          fillRows(s, PARAMS[d]);
          const ok = s.rows.at(-1)!.z >= s.distance + VIEW_M
            && (s.rows.length === 1 || s.rows[0]!.z >= s.distance - 10)
            && s.rows.every((r, i) => i === 0 || isFair(s.rows[i - 1]!.cells, r.cells));
          if (!ok) wrong.push(`${d} ${seed} ${s.distance}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

/** Chạy đến khi đâm; `at` gọi `act` một lần khi `distance` đạt mức đó. */
function runUntilCrash(s: RunState, p: Params, at?: { distance: number; action: Action }): number {
  let done = false;
  for (let i = 0; i < 100_000; i++) {
    if (at && !done && s.distance >= at.distance) {
      done = true;
      act(s, at.action);
    }
    if (step(s, p) === 'crash') return Math.floor(s.distance);
  }
  throw new Error('không đâm');
}
const crashAt = (seed: number, at?: { distance: number; action: Action }) =>
  runUntilCrash(newRun(seed, PARAMS.easy), PARAMS.easy, at);

/** Một hàng ở rất xa để fillRows không sinh gì thêm. */
const world = (rows: [number, Cells][], o: Partial<RunState> = {}): RunState => {
  const s: RunState = { distance: 0, lane: 1, x: 0, jump: null, buffer: 0, rows: [], rng: 1, ...o };
  s.rows = [...rows, [rows.at(-1)![0] + 500, [0, 0, 0]] as [number, Cells]].map(([z, cells]) => ({ z, cells }));
  return s;
};
const steps = (s: RunState, n: number) => Array.from({ length: n }, () => step(s, PARAMS.easy));

describe('chuyển động', () => {
  const open = () => world([[500, [0, 0, 0]]]);

  test('đổi một làn mất 22 bước, khoảng 0,18 giây', () => {
    const s = open();
    expect(act(s, 'right')).toBe('lane');
    steps(s, 21);
    expect(s.x).toBeLessThan(laneX(2));
    steps(s, 1);
    expect(s.x).toBe(laneX(2));
  });

  test('vuốt ra ngoài làn mép bị bỏ qua', () => {
    const s = open();
    s.lane = 2;
    expect(act(s, 'right')).toBeNull();
    expect(s.lane).toBe(2);
    s.lane = 0;
    expect(act(s, 'left')).toBeNull();
    expect(s.lane).toBe(0);
  });

  test('hai lần left liền nhau đi từ làn phải sang làn trái', () => {
    const s = open();
    Object.assign(s, { lane: 2, x: laneX(2) });
    act(s, 'left');
    act(s, 'left');
    steps(s, 44);
    expect([s.lane, s.x]).toEqual([0, laneX(0)]);
  });

  test('cú nhảy dài 60 bước, cao nhất 1,6 m ở bước 30', () => {
    expect(feetY(30)).toBe(1.6);
    expect(feetY(null)).toBe(0);
    const s = open();
    expect(act(s, 'jump')).toBe('jump');
    steps(s, 59);
    expect(s.jump).toBe(59);
    steps(s, 1);
    expect(s.jump).toBeNull();
  });

  test('lệnh nhảy ở bước 43 trở đi bật lại ngay khi chạm đất', () => {
    const s = open();
    act(s, 'jump');
    steps(s, 43);
    expect(act(s, 'jump')).toBeNull();
    const r = steps(s, 17);
    expect(r.slice(0, -1)).toEqual(Array(16).fill(null));
    expect(r.at(-1)).toBe('jump');
    expect(s.jump).toBe(0);
  });

  test('lệnh nhảy ở bước 42 trở về trước bị quên', () => {
    const s = open();
    act(s, 'jump');
    steps(s, 42);
    act(s, 'jump');
    expect(steps(s, 18)).not.toContain('jump');
    expect(s.jump).toBeNull();
  });
});

describe('va chạm', () => {
  test('hạt giống 8, mức Dễ: mỗi thao tác cho một quãng đường cố định', () => {
    expect(crashAt(8)).toBe(47); // đứng yên, đâm khối vàng ở 48 m
    expect(crashAt(8, { distance: 0, action: 'left' })).toBe(71);
    expect(crashAt(8, { distance: 0, action: 'right' })).toBe(239);
    expect(crashAt(8, { distance: 45, action: 'jump' })).toBe(71); // qua khối ở 48 m
  });

  test('nhảy không qua được khối đỏ', () => {
    const s = world([[10, [0, 2, 0]]]);
    expect(runUntilCrash(s, PARAMS.easy, { distance: 7, action: 'jump' })).toBe(9);
  });

  test('đứng giữa làn, hai làn bên là khối đỏ thì không va chạm', () => {
    const s = world([[10, [2, 0, 2]]]);
    expect(steps(s, 300)).not.toContain('crash');
  });
});

describe('luôn qua được với một lần bấm', () => {
  const clone = (s: RunState): RunState => ({ ...s, rows: s.rows.slice() });

  /** Chạy từ `s`, bấm `action` ở bước `at`; true nếu chạy qua mốc `until` mà không đâm. */
  function survives(s: RunState, p: Params, until: number, presses: [number, Action][]): boolean {
    const run = clone(s);
    for (let i = 0; run.distance < until; i++) {
      for (const [at, action] of presses) if (at === i) act(run, action);
      if (step(run, p) === 'crash') return false;
    }
    return true;
  }

  test.each(DIFFICULTIES)('%s: mọi cặp hàng công bằng đều qua được, khoảng bấm ít nhất 200 ms', (d) => {
    const p = PARAMS[d];
    let cases = 0;
    let minWindowSteps = Infinity;
    for (const q of PATTERNS) {
      for (const next of PATTERNS.filter((c) => isFair(q, c))) {
        for (const lane of [0, 1, 2] as const) {
          if (q[lane] === 2) continue;
          cases++;
          for (const base of [100_000, 0]) {
            const zq = base + speedAt(base, p) * 0.6;
            const zp = zq + p.spacing;
            const s = world([[zq, q], [zp, next]], { distance: base, lane, x: laneX(lane) });
            const until = zp + 0.7;
            // Số bước tới lúc qua hẳn hàng q và hàng p.
            let passQ = 0;
            let total = 0;
            for (let z = base; z < until; z += speedAt(z, p) * STEP) {
              total++;
              if (z < zq + 0.7) passQ = total;
            }
            let before: [number, Action][][] = [[]];
            if (q[lane] === 1) {
              const jumps = Array.from({ length: passQ }, (_, k) => k)
                .filter((k) => survives(s, p, zq + 0.7, [[k, 'jump']]));
              before = [[[jumps[0]!, 'jump']], [[jumps.at(-1)!, 'jump']]];
            }
            for (const first of before) {
              if (next[lane] === 0) {
                expect(survives(s, p, until, first)).toBe(true);
                continue;
              }
              // Đổi làn chỉ tính từ khi đã qua hàng q; lệnh nhảy tính cả lúc còn bay (bộ nhớ lệnh).
              const from = next[lane] === 1 ? (first[0]?.[0] ?? -1) + 1 : passQ;
              const actions: Action[] = next[lane] === 1 ? ['jump'] : ['left', 'right'];
              const window = Math.max(...actions.map((a) => {
                let n = 0;
                for (let j = from; j < total; j++) if (survives(s, p, until, [...first, [j, a]])) n++;
                return n;
              }));
              minWindowSteps = Math.min(minWindowSteps, window);
            }
          }
        }
      }
    }
    expect(cases).toBe(855);
    expect(minWindowSteps).toBeGreaterThanOrEqual(24); // 24 bước = 200 ms
  }, 60_000);

  test('bot chạy 6.000 m không đâm, ba mức × 20 hạt giống', () => {
    const crashed: string[] = [];
    for (const d of DIFFICULTIES) {
      const p = PARAMS[d];
      for (let seed = 1; seed <= 20; seed++) {
        const s = newRun(seed, p);
        let handled = 0; // z của hàng đã ra lệnh
        while (s.distance < 6000) {
          const row = s.rows.find((r) => r.z + 0.7 > s.distance)!;
          if (row.z > handled) {
            const cell = row.cells[s.lane];
            if (cell === 2) {
              act(s, row.cells[s.lane - 1] === 0 ? 'left' : 'right');
              handled = row.z;
            } else if (cell === 0) handled = row.z;
            else if (row.z - s.distance <= 0.25 * speedAt(s.distance, p)) {
              act(s, 'jump');
              handled = row.z;
            }
          }
          if (step(s, p) === 'crash') {
            crashed.push(`${d} ${seed} ${Math.floor(s.distance)}`);
            break;
          }
        }
      }
    }
    expect(crashed).toEqual([]);
  }, 60_000);
});

describe('ván dở', () => {
  test('lưu giữa cú nhảy và giữa hai làn rồi chạy tiếp cho cùng kết quả', () => {
    const a = newRun(8, PARAMS.easy);
    steps(a, 100);
    act(a, 'jump');
    act(a, 'right');
    steps(a, 10);
    expect(a.jump).not.toBeNull();
    expect([0, 1, 2].map(laneX)).not.toContain(a.x);
    const b = parseRun(JSON.parse(JSON.stringify(a)));
    for (let i = 0; i < 600; i++) {
      const [ra, rb] = [step(a, PARAMS.easy), step(b, PARAMS.easy)];
      expect(rb).toBe(ra);
      if (ra === 'crash') break;
    }
    expect(b).toEqual(a);
  });

  const ok = newRun(8, PARAMS.easy);
  test('nhận ván tốt', () => expect(parseRun(ok)).toEqual(ok));
  test.each([null, 1, {}, { ...ok, distance: -1 }, { ...ok, distance: null }, { ...ok, lane: 3 }, { ...ok, x: 9 },
    { ...ok, jump: 60 }, { ...ok, buffer: 19 }, { ...ok, rows: [] }, { ...ok, rows: [{ z: 5, cells: [2, 2, 2] }] },
    { ...ok, rows: [{ z: 9, cells: [0, 0, 1] }, { z: 5, cells: [0, 0, 1] }] }, { ...ok, rng: 0.5 },
    { ...ok, distance: 1e300 }, { ...ok, distance: 9000 }])(
    'parseRun từ chối dữ liệu hỏng %#', (raw) => {
      expect(() => parseRun(raw)).toThrow();
    });
});
