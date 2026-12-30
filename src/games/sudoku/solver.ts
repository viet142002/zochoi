// Chỉ dùng `import type`: scripts/sudoku.mjs chạy thẳng file này bằng Node.
import type { Rng } from '../../core/rng';

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ALL = 0x1ff;
const rowOf = (c: number) => Math.floor(c / 9);
const colOf = (c: number) => c % 9;
const boxOf = (c: number) => Math.floor(c / 27) * 3 + Math.floor((c % 9) / 3);

/** 0-8 hàng, 9-17 cột, 18-26 khối. */
export const UNITS: readonly (readonly number[])[] = [
  ...NINE.map((r) => NINE.map((i) => r * 9 + i)),
  ...NINE.map((c) => NINE.map((i) => i * 9 + c)),
  ...NINE.map((b) => NINE.map((i) => Math.floor(b / 3) * 27 + (b % 3) * 3 + Math.floor(i / 3) * 9 + (i % 3))),
];
/** 20 ô cùng hàng, cột, khối với mỗi ô. */
export const PEERS: readonly (readonly number[])[] = Array.from({ length: 81 }, (_, c) => [
  ...new Set([...UNITS[rowOf(c)]!, ...UNITS[9 + colOf(c)]!, ...UNITS[18 + boxOf(c)]!].filter((p) => p !== c)),
]);

export type Grade = 1 | 2 | 3 | 4 | 5;

const count = (mask: number) => {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
};
const digitsOf = (mask: number) => NINE.map((i) => i + 1).filter((d) => mask & (1 << (d - 1)));

function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Các lời giải, dừng khi đủ `max`. Có `rng` thì thử số theo thứ tự ngẫu nhiên. */
export function solutions(puzzle: string, max: number, rng?: Rng): string[] {
  const g = Array.from(puzzle, Number);
  const used = new Array<number>(27).fill(0);
  const units = (c: number) => [rowOf(c), 9 + colOf(c), 18 + boxOf(c)] as const;
  const taken = (c: number) => units(c).reduce((m, u) => m | used[u]!, 0);
  const toggle = (c: number, d: number) => {
    for (const u of units(c)) used[u]! ^= 1 << (d - 1);
  };
  for (let c = 0; c < 81; c++) {
    if (!g[c]) continue;
    if (taken(c) & (1 << (g[c]! - 1))) return [];
    toggle(c, g[c]!);
  }
  const found: string[] = [];
  const search = () => {
    let cell = -1;
    let free = 0;
    let best = 10;
    for (let c = 0; c < 81 && best > 1; c++) {
      if (g[c]) continue;
      const mask = ALL & ~taken(c);
      const n = count(mask);
      if (n < best) [cell, free, best] = [c, mask, n];
    }
    if (cell < 0) return void found.push(g.join(''));
    const digits = digitsOf(free);
    for (const d of rng ? shuffle(digits, rng) : digits) {
      g[cell] = d;
      toggle(cell, d);
      search();
      toggle(cell, d);
      g[cell] = 0;
      if (found.length >= max) return;
    }
  };
  search();
  return found;
}

function combos<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  return items.flatMap((item, i) => combos(items.slice(i + 1), k - 1).map((rest) => [item, ...rest]));
}

/** Bậc kỹ thuật cao nhất phải dùng; 5 là không giải hết. */
export function grade(puzzle: string): Grade {
  const value = new Array<number>(81).fill(0);
  const cand = new Array<number>(81).fill(ALL);
  const place = (c: number, d: number) => {
    value[c] = d;
    cand[c] = 0;
    for (const p of PEERS[c]!) cand[p]! &= ~(1 << (d - 1));
  };
  Array.from(puzzle, Number).forEach((d, c) => d && place(c, d));

  /** Xóa các khả năng trong `mask`; true khi có gì thật sự bị xóa. */
  const remove = (cells: readonly number[], mask: number) => {
    let changed = false;
    for (const c of cells) {
      if (!(cand[c]! & mask)) continue;
      cand[c]! &= ~mask;
      changed = true;
    }
    return changed;
  };
  const places = (unit: readonly number[], bit: number) => unit.filter((c) => cand[c]! & bit);

  const nakedSingle = () => {
    const c = cand.findIndex((m) => count(m) === 1);
    if (c < 0) return false;
    place(c, digitsOf(cand[c]!)[0]!);
    return true;
  };
  const hiddenSingle = () => {
    for (const unit of UNITS)
      for (let d = 1; d <= 9; d++) {
        const at = places(unit, 1 << (d - 1));
        if (at.length === 1) {
          place(at[0]!, d);
          return true;
        }
      }
    return false;
  };
  const intersection = () =>
    UNITS.some((unit) =>
      NINE.some((i) => {
        const at = places(unit, 1 << i);
        return at.length > 0 && UNITS.some((other) =>
          other !== unit && at.every((c) => other.includes(c)) && remove(other.filter((c) => !unit.includes(c)), 1 << i));
      }));
  const nakedSubset = (k: number) => () =>
    UNITS.some((unit) => {
      const small = unit.filter((c) => count(cand[c]!) >= 2 && count(cand[c]!) <= k);
      return combos(small, k).some((set) => {
        const union = set.reduce((m, c) => m | cand[c]!, 0);
        return count(union) === k && remove(unit.filter((c) => !set.includes(c)), union);
      });
    });
  const hiddenSubset = (k: number) => () =>
    UNITS.some((unit) => {
      const rare = NINE.filter((i) => {
        const n = places(unit, 1 << i).length;
        return n >= 2 && n <= k;
      });
      return combos(rare, k).some((set) => {
        const mask = set.reduce((m, i) => m | (1 << i), 0);
        const at = places(unit, mask);
        return at.length === k && remove(at, ALL & ~mask);
      });
    });
  const xWing = () =>
    // [nhóm gốc, nhóm vuông góc]: hàng rồi cột, và ngược lại.
    [[0, 9], [9, 0]].some(([base, cross]) =>
      NINE.some((i) => {
        const lines = NINE.map((n) => {
          const unit = UNITS[base! + n]!;
          return { unit, at: NINE.filter((p) => cand[unit[p]!]! & (1 << i)) };
        }).filter((l) => l.at.length === 2);
        return combos(lines, 2).some(([a, b]) =>
          a!.at.join() === b!.at.join() &&
          a!.at.some((p) => remove(UNITS[cross! + p]!.filter((c) => !a!.unit.includes(c) && !b!.unit.includes(c)), 1 << i)));
      }));
  const xyWing = () =>
    cand.some((xy, pivot) => {
      if (count(xy) !== 2) return false;
      const wings = PEERS[pivot]!.filter((c) => count(cand[c]!) === 2 && count(cand[c]! & xy) === 1);
      return combos(wings, 2).some(([a, b]) => {
        const z = cand[a!]! & ~xy;
        if (z !== (cand[b!]! & ~xy) || (cand[a!]! & xy) === (cand[b!]! & xy)) return false;
        return remove(PEERS[a!]!.filter((c) => c !== pivot && PEERS[b!]!.includes(c)), z);
      });
    });

  const techniques: [Grade, () => boolean][] = [
    [1, nakedSingle], [2, hiddenSingle], [3, intersection], [3, nakedSubset(2)], [3, hiddenSubset(2)],
    [4, nakedSubset(3)], [4, hiddenSubset(3)], [4, xWing], [4, xyWing],
  ];
  let top: Grade = 1;
  while (value.includes(0)) {
    const used = techniques.find(([, apply]) => apply());
    if (!used) return 5;
    if (used[0] > top) top = used[0];
  }
  return top;
}

/** Đề `givens` số ở đúng bậc `want`, hoặc null khi lần thử này không ra. */
export function makePuzzle(rng: Rng, givens: number, want: Grade): string | null {
  const g = Array.from(solutions('0'.repeat(81), 1, rng)[0]!);
  let left = 81;
  for (const c of shuffle([...g.keys()], rng)) {
    if (left === givens) break;
    const digit = g[c]!;
    g[c] = '0';
    const p = g.join('');
    // Mức Dễ phải giữ bậc 1 sau từng lần xóa, nếu không hầu hết lần thử sẽ hỏng.
    const ok = want === 1 ? grade(p) === 1 : solutions(p, 2).length === 1;
    if (ok) left--;
    else g[c] = digit;
  }
  const p = g.join('');
  return left === givens && grade(p) === want ? p : null;
}
