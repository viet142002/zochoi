import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { definition as mau } from '../games/mau/definition';
import { createBackup, importBackup, MAX_IMPORT_BYTES, shareBackup, type BackupFile } from './backup';
import { openStorage, type Storage } from './storage';
import type { GameDefinition, GameRecord, GameSave } from './types';

const nhanh: GameDefinition = { ...mau, id: 'nhanh', metric: 'timeMs', better: 'lower' };
const games = [mau, nhanh];

let n = 0;
const fresh = () => `backup-${++n}`;
const open = (name = fresh()) => openStorage({ name, languages: ['vi-VN'] });
const rec = (over: Partial<GameRecord> = {}): GameRecord => ({
  gameId: 'mau', difficulty: 'easy', best: 100, achievedAt: 1, plays: 5, wins: 1, currentStreak: 1, ...over,
});
const sv = (over: Partial<GameSave> = {}): GameSave => ({
  gameId: 'mau', difficulty: 'medium', saveVersion: 1, value: 30, state: { a: 1 }, updatedAt: 1, ...over,
});
const file = (over: object = {}) =>
  JSON.stringify({ app: 'zochoi', dataVersion: 1, exportedAt: 9, records: [], saves: [], settings: {}, ...over });
const bad = (over: object) => file({ records: [{ ...rec(), ...over }] });
const badSave = (over: object) => file({ saves: [{ ...sv(), ...over }] });
const badSettings = (settings: unknown) => file({ settings });

const filled = async (name = fresh()) => {
  const s = await open(name);
  await s.merge({
    records: [rec(), rec({ gameId: 'nhanh', difficulty: 'hard', best: 500 })],
    saves: [sv()],
    settings: { theme: 'dark', sound: false },
  });
  return s;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('xuất rồi nhập vào máy trống thì dữ liệu giống hệt', async () => {
  const before = createBackup(await filled(), 7, games);
  expect(before).toMatchObject({ app: 'zochoi', dataVersion: 1, exportedAt: 7 });
  const name = fresh();
  expect(await importBackup(JSON.stringify(before), await open(name), games)).toBe('ok');
  expect(createBackup(await open(name), 7, games)).toEqual(before);
});

test('ván dở không có state vẫn xuất ra file nhập lại được', async () => {
  const s = await open();
  await s.putSave(sv({ state: undefined }));
  expect(await importBackup(JSON.stringify(createBackup(s, 0, games)), await open(), games)).toBe('ok');
});

test('nhập hai lần cho kết quả như nhập một lần', async () => {
  const text = JSON.stringify(createBackup(await filled(), 0, games));
  const s = await open();
  await s.merge({ records: [rec({ best: 50, plays: 8 })], saves: [], settings: {} });
  await importBackup(text, s, games);
  const once = createBackup(s, 0, games);
  expect(await importBackup(text, s, games)).toBe('ok');
  expect(createBackup(s, 0, games)).toEqual(once);
});

test('giữ kỷ lục tốt hơn kèm ngày đạt của nó; plays và wins lấy số lớn hơn', async () => {
  const s = await open();
  await s.merge({ records: [rec({ currentStreak: 4 })], saves: [], settings: {} });
  await importBackup(file({ records: [rec({ best: 200, achievedAt: 2, plays: 3, wins: 2 })] }), s, games);
  expect(s.record('mau', 'easy')).toMatchObject({ best: 200, achievedAt: 2, plays: 5, wins: 2, currentStreak: 4 });
  // file kém hơn hoặc bằng: ngày đạt của máy giữ nguyên
  await importBackup(file({ records: [rec({ best: 200, achievedAt: 3 })] }), s, games);
  await importBackup(file({ records: [rec({ best: 10, achievedAt: 4 })] }), s, games);
  expect(s.record('mau', 'easy')).toMatchObject({ best: 200, achievedAt: 2 });
});

test('better lower thì số nhỏ hơn thắng; best null luôn thua', async () => {
  const s = await open();
  const load = (best: number | null, achievedAt: number | null) =>
    importBackup(file({ records: [rec({ gameId: 'nhanh', best, achievedAt })] }), s, games);
  const best = () => s.record('nhanh', 'easy');
  await load(null, null);
  await load(900, 1);
  expect(best()).toMatchObject({ best: 900, achievedAt: 1 });
  await load(400, 2);
  await load(800, 3);
  await load(null, null);
  expect(best()).toMatchObject({ best: 400, achievedAt: 2 });
});

test('chuỗi hiện tại, ván dở và cài đặt trên máy không bị file ghi đè', async () => {
  const s = await filled();
  const text = file({
    records: [rec({ currentStreak: 9, plays: 20 })],
    saves: [sv({ value: 999, updatedAt: 999 })],
    settings: { theme: 'light', sound: true },
  });
  expect(await importBackup(text, s, games)).toBe('ok');
  expect(s.record('mau', 'easy').currentStreak).toBe(1);
  expect(s.save('mau')).toEqual(sv());
  expect(s.storedSettings).toEqual({ theme: 'dark', sound: false });
});

test('cài đặt người chơi chưa từng chọn thì lấy từ file', async () => {
  const s = await open();
  await s.setSetting('theme', 'dark');
  await importBackup(badSettings({ theme: 'light', locale: 'en', vibration: false, la: 1 }), s, games);
  expect(s.storedSettings).toEqual({ theme: 'dark', locale: 'en', vibration: false });
});

test('chỉ chép trường đã biết từ file', async () => {
  const s = await open();
  await importBackup(file({ records: [{ ...rec(), x: 1 }], saves: [{ ...sv(), x: 1 }] }), s, games);
  expect(s.record('mau', 'easy')).toEqual(rec());
  expect(s.save('mau')).toEqual(sv());
});

test.each([
  ['không phải JSON', '{'], ['mảng', '[]'], ['null', 'null'], ['app khác', '{"app":"x"}'],
  ['dataVersion lạ', file({ dataVersion: 0 })], ['exportedAt sai', file({ exportedAt: 'x' })],
  ['records không phải mảng', file({ records: {} })], ['record null', file({ records: [null] })],
  ['gameId không phải chuỗi', bad({ gameId: 1 })],
  ['số ván âm', bad({ plays: -1 })], ['số lẻ', bad({ plays: 1.5 })], ['wins lớn hơn plays', bad({ plays: 1, wins: 2 })],
  ['best là chuỗi', bad({ best: '9' })], ['best vô hạn', bad({ best: 1 }).replace('"best":1,', '"best":1e999,')],
  ['mức lạ', bad({ difficulty: 'extreme' })],
  ['trùng khóa', file({ records: [rec(), rec()] })], ['trùng ván dở', file({ saves: [sv(), sv()] })],
  ['thiếu trường', bad({ currentStreak: undefined })], ['ván dở thiếu state', badSave({ state: undefined })],
  ['saveVersion lẻ', badSave({ saveVersion: 1.5 })], ['value âm', badSave({ value: -1 })],
  ['achievedAt ngoài khoảng ngày', bad({ achievedAt: 1e300 })], ['achievedAt lẻ', bad({ achievedAt: 1.5 })],
  ['updatedAt ngoài khoảng ngày', badSave({ updatedAt: 8.64e15 + 2 })], ['exportedAt ngoài khoảng ngày', file({ exportedAt: 1e300 })],
  ['theme lạ', badSettings({ theme: 'pink' })], ['sound không phải boolean', badSettings({ sound: 1 })],
  ['settings là mảng', badSettings([])],
  ['một mục hỏng giữa các mục tốt', file({ records: [rec({ best: 999 }), rec({ difficulty: 'hard', plays: -1 })] })],
])('từ chối %s và không đổi gì', async (_, text) => {
  const s = await filled();
  const before = createBackup(s, 0, games);
  expect(await importBackup(text, s, games)).toBe('invalid');
  expect(createBackup(s, 0, games)).toEqual(before);
});

test('kỷ lục và ván dở của game không còn trong games không được xuất, nên file nhập lại được', async () => {
  const s = await filled();
  const out = createBackup(s, 0, [nhanh]);
  expect(out.records.map((r) => r.gameId)).toEqual(['nhanh']);
  expect(out.saves).toEqual([]);
  expect(await importBackup(JSON.stringify(out), await open(), [nhanh])).toBe('ok');
});

test.each([
  ['dataVersion lớn hơn', file({ dataVersion: 2, records: 'dạng mới' })],
  ['game lạ trong kỷ lục', bad({ gameId: 'la' })],
  ['game lạ trong ván dở', badSave({ gameId: 'la' })],
  ['saveVersion lớn hơn của game', badSave({ saveVersion: 2 })],
])('%s thì trả newer và không đổi gì', async (_, text) => {
  const s = await filled();
  const before = createBackup(s, 0, games);
  expect(await importBackup(text, s, games)).toBe('newer');
  expect(createBackup(s, 0, games)).toEqual(before);
});

test('file quá 1.000.000 byte bị từ chối', async () => {
  const s = await open();
  const pad = (bytes: number) => file() + ' '.repeat(bytes - file().length);
  expect(await importBackup(pad(MAX_IMPORT_BYTES), s, games)).toBe('ok');
  expect(await importBackup(pad(MAX_IMPORT_BYTES + 1), s, games)).toBe('invalid');
  // tính theo byte, không theo ký tự
  expect(await importBackup(file({ pad: 'ế'.repeat(400_000) }), s, games)).toBe('invalid');
});

test('dữ liệu tab khác vừa ghi không bị file đè xuống', async () => {
  const name = fresh();
  const stale = await open(name);
  const other = await open(name);
  await other.merge({ records: [rec({ best: 900, achievedAt: 3 })], saves: [sv({ value: 77 })], settings: { theme: 'dark' } });
  await importBackup(file({ records: [rec()], saves: [sv()], settings: { theme: 'light' } }), stale, games);
  const after = await open(name);
  expect(after.record('mau', 'easy').best).toBe(900);
  expect(after.save('mau')?.value).toBe(77);
  expect(after.storedSettings.theme).toBe('dark');
});

test.each<[string, () => Promise<Storage>]>([
  ['không mở được database', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('no');
    });
    return open();
  }],
  ['ghi lỗi', async () => {
    const s = await open();
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    return s;
  }],
])('%s thì không báo nhập thành công', async (_, make) => {
  expect(await importBackup(file({ records: [rec()] }), await make(), games)).toBe('unsaved');
});

describe('shareBackup', () => {
  const data: BackupFile = {
    app: 'zochoi', dataVersion: 1, exportedAt: new Date(2026, 0, 5, 12).getTime(), records: [], saves: [], settings: {},
  };

  test('chia sẻ được thì gọi share ngay trong lượt chạm', async () => {
    const share = vi.fn<(d: { files: File[] }) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal('navigator', { canShare: () => true, share });
    const done = shareBackup(data);
    expect(share).toHaveBeenCalledOnce();
    expect(await done).toBe(true);
    const sent = share.mock.calls[0]![0].files[0]!;
    expect([sent.name, sent.type]).toEqual(['zochoi-2026-01-05.json', 'application/json']);
    expect(JSON.parse(await sent.text())).toEqual(data);
  });

  test('người chơi hủy thì trả false và không tải file', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('', 'AbortError'));
    vi.stubGlobal('navigator', { canShare: () => true, share });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareBackup(data)).toBe(false);
    expect(click).not.toHaveBeenCalled();
  });

  test('share bị từ chối (Chrome Android với .json) thì tải bằng liên kết', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError'));
    vi.stubGlobal('navigator', { canShare: () => true, share });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareBackup(data)).toBe(true);
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('zochoi-2026-01-05.json');
  });

  test('không chia sẻ được thì tải bằng liên kết', async () => {
    vi.stubGlobal('navigator', {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareBackup(data)).toBe(true);
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe('zochoi-2026-01-05.json');
    expect(link.href).toMatch(/^blob:/);
  });
});
