import type { Rng } from '../../core/rng';
import { CELLS, SIZE } from './logic';

export interface EngineParams { depth: number; fourPlies: number; randomRate: number; timeMs: number }

/** Mọi đoạn 5 ô liền nhau trên bàn (8832 cửa sổ). */
const WINDOWS: number[][] = [];
/** Mỗi ô thuộc những cửa sổ nào. */
const WINDOWS_OF: number[][] = Array.from({ length: CELLS }, () => []);
/** Các ô khác trong hình vuông bán kính 2 quanh mỗi ô. */
const NEAR: number[][] = Array.from({ length: CELLS }, () => []);

const inside = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
for (let row = 0; row < SIZE; row++)
  for (let col = 0; col < SIZE; col++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
      if (!inside(row + 4 * dr, col + 4 * dc)) continue;
      const cells = [0, 1, 2, 3, 4].map((i) => (row + i * dr) * SIZE + col + i * dc);
      for (const c of cells) WINDOWS_OF[c]!.push(WINDOWS.length);
      WINDOWS.push(cells);
    }
    for (let r = row - 2; r <= row + 2; r++)
      for (let c = col - 2; c <= col + 2; c++)
        if (inside(r, c) && (r !== row || c !== col)) NEAR[row * SIZE + col]!.push(r * SIZE + c);
  }

const VALUE = [0, 1, 12, 150, 1500, 0];             // điểm một cửa sổ chỉ có k quân của một bên
const OWN = [1, 4, 30, 400, 100_000];               // xếp thứ tự nước: thêm vào cửa sổ của mình
const BLOCK = [1, 3, 20, 200, 10_000];              // xếp thứ tự nước: chặn cửa sổ của đối thủ
const WIN = 1e7;
const WIDTH = 14;                                   // số nước xét ở mỗi thế

export function chooseMove(moves: readonly number[], p: EngineParams, rng: Rng, now = () => performance.now()): number {
  const deadline = now() + p.timeMs;
  const board = new Uint8Array(CELLS);
  const near = new Uint8Array(CELLS);               // số quân trong bán kính 2
  const count = [new Uint8Array(WINDOWS.length), new Uint8Array(WINDOWS.length)] as const;
  const live: number[] = [];                        // cửa sổ từng có quân: quét theo số quân, không theo cỡ bàn
  const seen = new Uint8Array(WINDOWS.length);
  const fours = [0, 0];                             // số cửa sổ có 4 quân và 1 ô trống
  const score = [0, 0];
  let nodes = 0;
  let timeUp = false;

  const put = (cell: number, side: number, d: 1 | -1) => {
    board[cell] = d === 1 ? side + 1 : 0;
    for (const x of NEAR[cell]!) near[x]! += d;
    const own = count[side]!, other = count[1 - side]!;
    for (const w of WINDOWS_OF[cell]!) {
      const before = own[w]!, after = before + d, k = other[w]!;
      own[w] = after;
      if (!seen[w]) { seen[w] = 1; live.push(w); }
      if (k === 0) {
        score[side]! += VALUE[after]! - VALUE[before]!;
        if (before === 4) fours[side]!--;
        if (after === 4) fours[side]!++;
      } else if (before === 0 || after === 0) {     // cửa sổ của đối thủ vừa bị chặn hoặc vừa mở lại
        score[1 - side]! -= d * VALUE[k]!;
        if (k === 4) fours[1 - side]! -= d;
      }
    }
  };
  /** Các ô trống nằm trong cửa sổ có đúng k quân của side và không có quân đối thủ. */
  const holes = (side: number, k: number) => {
    const out = new Set<number>();
    for (const w of live)
      if (count[side]![w] === k && count[1 - side]![w] === 0) for (const c of WINDOWS[w]!) if (!board[c]) out.add(c);
    return [...out];
  };
  const ranked = (side: number, tie: () => number) => {
    const list: { cell: number; v: number; tie: number }[] = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (board[cell] || !near[cell]) continue;
      let v = 0;
      for (const w of WINDOWS_OF[cell]!) {
        const a = count[side]![w]!, b = count[1 - side]![w]!;
        if (b === 0) v += OWN[a]!; else if (a === 0) v += BLOCK[b]!;
      }
      list.push({ cell, v, tie: tie() });
    }
    return list.sort((x, y) => y.v - x.v || x.tie - y.tie).slice(0, WIDTH).map((x) => x.cell);
  };
  const search = (side: number, depth: number, ply: number, alpha: number, beta: number): number => {
    if ((++nodes & 255) === 0 && now() >= deadline) timeUp = true;
    if (timeUp) return 0;
    if (fours[side]! > 0) return WIN - ply;
    let list = fours[1 - side]! > 0 ? holes(1 - side, 4) : null;
    if (list && list.length > 1) return -(WIN - ply - 1);
    let best = -Infinity;
    if (depth <= 0 && !list) {                      // hết độ sâu: chỉ xét tiếp các nước tạo bốn
      best = score[side]! * 1.5 - score[1 - side]!;
      if (best >= beta || ply >= p.depth + p.fourPlies) return best;
      alpha = Math.max(alpha, best);
      list = holes(side, 3);
    }
    list ??= ranked(side, () => 0);
    if (list.length === 0) return best === -Infinity ? 0 : best;
    for (const cell of list) {
      put(cell, side, 1);
      const v = -search(1 - side, depth - 1, ply + 1, -beta, -alpha);
      put(cell, side, -1);
      if (timeUp) return 0;
      best = Math.max(best, v);
      alpha = Math.max(alpha, v);
      if (alpha >= beta) break;
    }
    return best;
  };

  moves.forEach((cell, i) => put(cell, i % 2, 1));
  const me = moves.length % 2;
  if (p.randomRate > 0 && rng.next() < p.randomRate) {
    const free = [...board.keys()].filter((c) => !board[c] && near[c]);
    return free[rng.int(free.length)]!;
  }
  const forced = holes(me, 4)[0] ?? holes(1 - me, 4)[0];
  if (forced !== undefined) return forced;

  let root = ranked(me, () => rng.next());
  let best = root[0]!;
  for (let depth = 1; depth <= p.depth; depth++) {
    let alpha = -Infinity;
    let found = best;
    for (const cell of root) {
      put(cell, me, 1);
      const v = -search(1 - me, depth - 1, 1, -Infinity, -alpha);
      put(cell, me, -1);
      if (timeUp) break;
      if (v > alpha) { alpha = v; found = cell; }
    }
    best = found;                                   // hết giờ giữa chừng: nước tốt nhất vòng trước luôn được xét đầu tiên
    if (timeUp || Math.abs(alpha) > WIN - 1000) break;
    root = [best, ...root.filter((c) => c !== best)];
  }
  return best;
}
