export interface Block { x: number; z: number; w: number; d: number } // tâm và cạnh; w theo x, d theo z
export interface TowerState { floors: number; blocks: Block[] } // blocks[0] thấp nhất, phần tử cuối là đỉnh
export interface SavedTower extends TowerState { blockMs: number } // khối đang chạy đã chạy bao lâu

export const BASE_SIZE = 3;
export const BLOCK_HEIGHT = 0.5;
export const TRAVEL = 3.5;
export const KEEP_BLOCKS = 48;
export const DROP_GUARD_MS = 150;

export const newTower = (): TowerState => ({ floors: 0, blocks: [{ x: 0, z: 0, w: BASE_SIZE, d: BASE_SIZE }] });

export const axisOf = (floors: number): 'x' | 'z' => (floors % 2 === 0 ? 'x' : 'z');

export const speedAt = (base: number, floors: number): number => base * Math.min(1.5, 1 + 0.01 * floors);

export function offsetAt(elapsedMs: number, speed: number): number {
  const path = ((speed * elapsedMs) / 1000) % (4 * TRAVEL);
  return path <= 2 * TRAVEL ? path - TRAVEL : 3 * TRAVEL - path;
}

/** Thời gian khối đã chạy đúng lúc chạm. Độ trễ ngoài 0 đến 250 ms là do đồng hồ lệch, coi là 0. */
export function tapElapsed(elapsedMs: number, nowMs: number, eventMs: number): number {
  const delay = nowMs - eventMs;
  return Math.max(0, elapsedMs - (delay >= 0 && delay <= 250 ? delay : 0));
}

export interface DropResult { kind: 'perfect' | 'cut' | 'miss'; state: TowerState; piece: Block | null }

export function drop(state: TowerState, offset: number, tolerance: number): DropResult {
  const below = state.blocks.at(-1)!;
  const axis = axisOf(state.floors);
  const side = axis === 'x' ? 'w' : 'd';
  const size = below[side];
  const off = Math.abs(offset);
  const add = (block: Block): TowerState => ({
    floors: state.floors + 1,
    blocks: [...state.blocks, block].slice(-KEEP_BLOCKS),
  });
  if (off < tolerance) return { kind: 'perfect', state: add({ ...below }), piece: null };
  if (off >= size) return { kind: 'miss', state, piece: { ...below, [axis]: below[axis] + offset } };
  return {
    kind: 'cut',
    state: add({ ...below, [side]: size - off, [axis]: below[axis] + offset / 2 }),
    piece: { ...below, [side]: off, [axis]: below[axis] + (Math.sign(offset) * size) / 2 + offset / 2 },
  };
}

export function parseSaved(raw: unknown): SavedTower {
  const bad = (): never => {
    throw new Error('Ván Tháp Chồng đã lưu bị hỏng');
  };
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : bad());
  const size = (v: unknown): number => (num(v) > 0 && num(v) <= BASE_SIZE ? num(v) : bad());
  const { floors, blocks, blockMs } = (raw ?? bad()) as Record<string, unknown>;
  if (!Number.isInteger(floors) || num(floors) < 0 || num(blockMs) < 0) bad();
  if (!Array.isArray(blocks) || blocks.length < 1 || blocks.length > KEEP_BLOCKS) return bad();
  return {
    floors: num(floors),
    blocks: blocks.map((b: Partial<Block> | null) => ({ x: num(b?.x), z: num(b?.z), w: size(b?.w), d: size(b?.d) })),
    blockMs: num(blockMs),
  };
}
