import type { Storage } from './storage';
import { DIFFICULTIES, type GameDefinition, type GameRecord, type GameSave, type Settings } from './types';

export const DATA_VERSION = 1;
export const MAX_IMPORT_BYTES = 1_000_000;

export interface BackupFile {
  app: 'zochoi';
  dataVersion: number;
  exportedAt: number;
  records: GameRecord[];
  saves: GameSave[];
  settings: Partial<Settings>;
}

export function createBackup(storage: Storage, now: number, games: readonly GameDefinition[]): BackupFile {
  const known = new Set(games.map((g) => g.id));
  return {
    app: 'zochoi',
    dataVersion: DATA_VERSION,
    exportedAt: now,
    records: storage.records().filter((r) => known.has(r.gameId)),
    // JSON bỏ trường undefined, mà bản nhập đòi đủ trường.
    saves: storage.saves().filter((s) => known.has(s.gameId)).map((s) => ({ ...s, state: s.state ?? null })),
    settings: storage.storedSettings,
  };
}

/** 'unsaved': file hợp lệ nhưng không ghi được xuống máy. */
export type ImportResult = 'ok' | 'invalid' | 'newer' | 'unsaved';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
// Ngoài khoảng của Date thì định dạng ngày ném RangeError.
const isTime = (v: unknown): v is number => isCount(v) && v <= 8.64e15;
const isDifficulty = (v: unknown): v is GameRecord['difficulty'] => (DIFFICULTIES as readonly unknown[]).includes(v);

function readRecord(v: unknown): GameRecord | undefined {
  if (!isObj(v)) return;
  const { gameId, difficulty, best, achievedAt, plays, wins, currentStreak } = v;
  if (typeof gameId !== 'string' || !isDifficulty(difficulty)) return;
  if (!(best === null || isAmount(best)) || !(achievedAt === null || isTime(achievedAt))) return;
  if (!isCount(plays) || !isCount(wins) || !isCount(currentStreak) || wins > plays) return;
  return { gameId, difficulty, best, achievedAt, plays, wins, currentStreak };
}

function readSave(v: unknown): GameSave | undefined {
  if (!isObj(v) || !Object.hasOwn(v, 'state')) return;
  const { gameId, difficulty, saveVersion, value, state, updatedAt } = v;
  if (typeof gameId !== 'string' || !isDifficulty(difficulty)) return;
  if (!isCount(saveVersion) || saveVersion < 1 || !isAmount(value) || !isTime(updatedAt)) return;
  return { gameId, difficulty, saveVersion, value, state, updatedAt };
}

const SETTING_VALUES: { [K in keyof Settings]: readonly Settings[K][] } = {
  locale: ['vi', 'en'],
  theme: ['system', 'light', 'dark'],
  sound: [true, false],
  vibration: [true, false],
  quality3d: ['auto', 'high', 'low'],
};

function readSettings(v: unknown): Partial<Settings> | undefined {
  if (!isObj(v)) return;
  const out: Obj = {};
  for (const [key, allowed] of Object.entries(SETTING_VALUES)) {
    if (!Object.hasOwn(v, key)) continue;
    if (!(allowed as readonly unknown[]).includes(v[key])) return;
    out[key] = v[key];
  }
  return out;
}

/** undefined nếu có mục hỏng hoặc trùng khóa. */
function readList<T>(v: unknown, read: (item: unknown) => T | undefined, key: (item: T) => string): T[] | undefined {
  if (!Array.isArray(v)) return;
  const out = new Map<string, T>();
  for (const raw of v) {
    const item = read(raw);
    if (!item || out.has(key(item))) return;
    out.set(key(item), item);
  }
  return [...out.values()];
}

function parse(text: string, games: readonly GameDefinition[]): BackupFile | 'invalid' | 'newer' {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) return 'invalid';
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return 'invalid';
  }
  if (!isObj(data) || data.app !== 'zochoi') return 'invalid';
  const { dataVersion, exportedAt } = data;
  if (!isCount(dataVersion) || dataVersion < 1) return 'invalid';
  if (dataVersion > DATA_VERSION) return 'newer';
  const records = readList(data.records, readRecord, (r) => `${r.gameId}/${r.difficulty}`);
  const saves = readList(data.saves, readSave, (s) => s.gameId);
  const settings = readSettings(data.settings);
  if (!isTime(exportedAt) || !records || !saves || !settings) return 'invalid';
  const versions = new Map(games.map((g) => [g.id, g.saveVersion]));
  if (records.some((r) => !versions.has(r.gameId))) return 'newer';
  if (saves.some((s) => !(s.saveVersion <= (versions.get(s.gameId) ?? 0)))) return 'newer';
  return { app: 'zochoi', dataVersion, exportedAt, records, saves, settings };
}

function mergeRecord(mine: GameRecord, theirs: GameRecord, better: GameDefinition['better']): GameRecord {
  const takeTheirs =
    theirs.best !== null &&
    (mine.best === null || (better === 'higher' ? theirs.best > mine.best : theirs.best < mine.best));
  const { best, achievedAt } = takeTheirs ? theirs : mine;
  return {
    ...mine,
    best,
    achievedAt,
    plays: Math.max(mine.plays, theirs.plays),
    wins: Math.max(mine.wins, theirs.wins),
    currentStreak: mine.plays > 0 ? mine.currentStreak : theirs.currentStreak,
  };
}

export async function importBackup(
  text: string,
  storage: Storage,
  games: readonly GameDefinition[],
): Promise<ImportResult> {
  const file = parse(text, games);
  if (typeof file === 'string') return file;
  // Tab khác có thể đã ghi: trộn với bản mới nhất, không phải bản trong bộ nhớ.
  await storage.refresh();
  // shortcut: tab khác ghi đúng giữa refresh và merge thì bị đè; nếu cần thì trộn trong transaction của merge.
  const chosen = storage.storedSettings;
  await storage.merge({
    records: file.records.map((r) =>
      mergeRecord(storage.record(r.gameId, r.difficulty), r, games.find((g) => g.id === r.gameId)!.better),
    ),
    saves: file.saves.filter((s) => !storage.save(s.gameId)),
    settings: Object.fromEntries(Object.entries(file.settings).filter(([key]) => !Object.hasOwn(chosen, key))),
  });
  return storage.available ? 'ok' : 'unsaved';
}

/** Gọi thẳng từ lượt chạm: không await gì trước navigator.share. */
export async function shareBackup(file: BackupFile): Promise<boolean> {
  const name = `zochoi-${new Date(file.exportedAt).toLocaleDateString('sv-SE')}.json`; // sv-SE: YYYY-MM-DD
  const blob = new File([JSON.stringify(file)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [blob] })) {
    try {
      await navigator.share({ files: [blob] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      // Chrome Android: canShare true nhưng share .json bị NotAllowedError. Tải bằng liên kết.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000); // Safari đọc file sau khi click trả về
  return true;
}
