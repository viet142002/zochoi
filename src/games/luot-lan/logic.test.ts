import { describe, expect, test } from 'vitest';
import { DIFFICULTIES } from '../../core/types';
import { PARAMS } from './difficulty';
import { fillRows, isFair, newRun, PATTERNS, type RunState, speedAt, VIEW_M } from './logic';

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
