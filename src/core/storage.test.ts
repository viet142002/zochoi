import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { afterEach, expect, test, vi } from 'vitest';
import { definition as mau } from '../games/mau/definition';
import { openStorage, type Storage } from './storage';
import type { AbandonPolicy, GameDefinition, GameSave } from './types';

let n = 0;
const fresh = () => `test-${++n}`;
const open = (name = fresh()) => openStorage({ name, languages: ['vi-VN'] });
const save = (over: Partial<GameSave> = {}): GameSave => ({
  gameId: 'mau', difficulty: 'medium', saveVersion: 1, value: 30, state: { a: 1 }, updatedAt: 1, ...over,
});
const end = (s: Storage, value: number, def: GameDefinition = mau) =>
  s.endGame(def, 'easy', { value, outcome: 'ended' });
const quota = () =>
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });

afterEach(() => {
  vi.restoreAllMocks();
});

test('mở lại vẫn còn kỷ lục, ván dở, cài đặt', async () => {
  const name = fresh();
  const a = await open(name);
  await end(a, 50);
  await a.putSave(save());
  await a.setSetting('theme', 'dark');
  await a.setMeta({ lastBackupAt: 5 });
  const b = await open(name);
  expect(b.available).toBe(true);
  expect(b.record('mau', 'easy')).toMatchObject({ plays: 1, best: 50 });
  expect(b.save('mau')).toEqual(save());
  expect(b.storedSettings).toEqual({ theme: 'dark' });
  expect(b.meta).toEqual({ helpSeen: {}, lastDifficulty: {}, gameData: {}, lastBackupAt: 5, installHintDismissed: false });
  const raw = await openDB(name);
  expect(await raw.get('meta', 'schemaVersion')).toBe(1);
  raw.close();
});

test('putSave ghi ngay trong lượt chạy đồng bộ', async () => {
  const s = await open();
  const put = vi.spyOn(IDBObjectStore.prototype, 'put');
  const done = s.putSave(save());
  expect(put).toHaveBeenCalledTimes(1);
  await done;
});

test('saves mới nhất trước, subscribe được báo', async () => {
  const s = await open();
  const fn = vi.fn();
  const off = s.subscribe(fn);
  await s.putSave(save({ gameId: 'cu', updatedAt: 1 }));
  await s.putSave(save({ gameId: 'moi', updatedAt: 2 }));
  expect(s.saves().map((x) => x.gameId)).toEqual(['moi', 'cu']);
  expect(fn).toHaveBeenCalled();
  off();
  fn.mockClear();
  await s.setSetting('sound', false);
  expect(fn).not.toHaveBeenCalled();
});

test('endGame ghi kỷ lục và xóa ván dở', async () => {
  const name = fresh();
  const s = await open(name);
  await s.putSave(save());
  await end(s, 50);
  expect(s.save('mau')).toBeUndefined();
  expect(s.record('mau', 'easy').plays).toBe(1);
  expect((await open(name)).save('mau')).toBeUndefined();
});

test('hai storage cùng kết thúc ván: đếm đủ hai ván và giữ kỷ lục tốt hơn', async () => {
  const name = fresh();
  const a = await open(name);
  const b = await open(name);
  await end(a, 50);
  await end(b, 20);
  expect(b.record('mau', 'easy')).toMatchObject({ plays: 2, best: 50 });
});

test.each<[AbandonPolicy, 'user' | 'broken', object]>([
  ['record', 'user', { plays: 1, best: 30 }],
  ['discard', 'user', { plays: 0, best: null }],
  ['loss', 'user', { plays: 1, currentStreak: 0 }],
  ['loss', 'broken', { plays: 0 }],
  ['record', 'broken', { plays: 1, best: 30 }],
])('abandonSave %s %s', async (onAbandon, reason, expected) => {
  const s = await open();
  await s.putSave(save());
  await s.abandonSave({ ...mau, onAbandon }, reason);
  expect(s.record('mau', 'medium')).toMatchObject(expected);
  expect(s.save('mau')).toBeUndefined();
});

test('bỏ ván ghi vào mức của ván bị bỏ, không phải mức đang chọn', async () => {
  const s = await open();
  await s.setMeta({ lastDifficulty: { mau: 'hard' } });
  await s.putSave(save());
  await s.abandonSave(mau, 'user');
  expect(s.record('mau', 'medium').plays).toBe(1);
  expect(s.record('mau', 'hard').plays).toBe(0);
});

test('abandonSave khi không có ván dở thì không làm gì', async () => {
  const s = await open();
  await s.abandonSave(mau, 'user');
  expect(s.records()).toEqual([]);
});

test('clearRecords chỉ xóa kỷ lục', async () => {
  const name = fresh();
  const s = await open(name);
  await end(s, 50);
  await s.putSave(save());
  await s.clearRecords();
  const b = await open(name);
  expect(b.records()).toEqual([]);
  expect(b.save('mau')).toBeDefined();
});

test('merge ghi đè theo khóa, refresh đọc lại dữ liệu tab khác ghi', async () => {
  const name = fresh();
  const a = await open(name);
  const b = await open(name);
  await end(a, 50);
  const record = { ...a.record('mau', 'easy'), best: 99 };
  await a.merge({ records: [record], saves: [save()], settings: { locale: 'en' } });
  await b.refresh();
  expect(b.records()).toEqual([record]);
  expect(b.save('mau')).toEqual(save());
  expect(b.settings.locale).toBe('en');
});

test('merge lỗi giữa chừng thì database không nhận phần nào', async () => {
  const name = fresh();
  const a = await open(name);
  await end(a, 50);
  const record = { ...a.record('mau', 'easy'), best: 99 };
  await a.merge({ records: [record], saves: [save({ state: () => {} })], settings: {} });
  expect(a.available).toBe(false);
  expect((await open(name)).record('mau', 'easy').best).toBe(50);
});

test('indexedDB.open ném lỗi thì vẫn chơi được trong bộ nhớ', async () => {
  vi.spyOn(indexedDB, 'open').mockImplementation(() => {
    throw new Error('no');
  });
  const s = await open();
  expect(s.available).toBe(false);
  await end(s, 50);
  expect(s.record('mau', 'easy').plays).toBe(1);
  await s.putSave(save());
  await s.abandonSave(mau, 'user');
  expect(s.record('mau', 'medium').plays).toBe(1);
  await s.refresh();
  expect(s.record('mau', 'easy').plays).toBe(1);
});

test('indexedDB.open treo thì sau timeoutMs vẫn trả về', async () => {
  vi.spyOn(indexedDB, 'open').mockImplementation(() => new EventTarget() as IDBOpenDBRequest);
  const s = await openStorage({ name: fresh(), timeoutMs: 20 });
  expect(s.available).toBe(false);
});

test('ghi lỗi QuotaExceededError thì available thành false và dữ liệu trong bộ nhớ vẫn đúng', async () => {
  const name = fresh();
  const s = await open(name);
  await end(s, 50);
  const spy = quota();
  await end(s, 70);
  expect(s.available).toBe(false);
  expect(s.record('mau', 'easy')).toMatchObject({ plays: 2, best: 70 });
  spy.mockRestore();
  // sau lỗi, không đọc bản cũ trong database đè lên bộ nhớ
  await end(s, 10);
  await s.refresh();
  expect(s.record('mau', 'easy')).toMatchObject({ plays: 3, best: 70 });
  expect((await open(name)).record('mau', 'easy')).toMatchObject({ plays: 1, best: 50 });
});

test('bản mới nâng database: tab cũ đóng kết nối và gọi onVersionChange', async () => {
  const name = fresh();
  const onVersionChange = vi.fn();
  const s = await openStorage({ name, onVersionChange });
  const newer = await openDB(name, 2);
  expect(onVersionChange).toHaveBeenCalledOnce();
  expect(s.available).toBe(false);
  newer.close();
});

test('settings mặc định theo ngôn ngữ máy và không bị coi là đã chọn', async () => {
  const s = await open();
  expect(s.settings).toEqual({ locale: 'vi', theme: 'system', sound: true, vibration: true, quality3d: 'auto' });
  expect(s.storedSettings).toEqual({});
});

test('refresh không đè thay đổi mới hơn bằng bản đọc cũ', async () => {
  const s = await open();
  await s.putSave(save({ value: 1 }));
  await s.setMeta({ lastBackupAt: 1 });
  await Promise.all([
    s.refresh(),
    s.putSave(save({ value: 2 })),
    s.setMeta({ lastBackupAt: 2 }),
    s.setSetting('theme', 'dark'),
  ]);
  expect(s.save('mau')?.value).toBe(2);
  expect(s.meta.lastBackupAt).toBe(2);
  expect(s.storedSettings).toEqual({ theme: 'dark' });
});

test('ghi lỗi trong lúc refresh thì giữ bộ nhớ, không nạp bản cũ từ đĩa', async () => {
  const s = await open();
  const reading = s.refresh();
  quota();
  await Promise.all([reading, s.putSave(save())]);
  expect(s.available).toBe(false);
  expect(s.save('mau')).toEqual(save());
});

const lostOnce = () =>
  vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(() => {
    throw new DOMException('closed', 'InvalidStateError');
  });

test('mất kết nối một lần thì mở lại và ván vẫn xuống đĩa', async () => {
  const name = fresh();
  const s = await open(name);
  lostOnce();
  await end(s, 50);
  await end(s, 20);
  expect(s.available).toBe(true);
  expect((await open(name)).record('mau', 'easy')).toMatchObject({ plays: 2, best: 50 });
});

test('refresh gặp kết nối đã mất thì mở lại rồi đọc', async () => {
  const name = fresh();
  const a = await open(name);
  const b = await open(name);
  await end(b, 50);
  lostOnce();
  await a.refresh();
  expect(a.available).toBe(true);
  expect(a.record('mau', 'easy').best).toBe(50);
});

test('kết nối đứt giữa lúc đang ghi: mở lại và ghi đúng một lần', async () => {
  const name = fresh();
  const s = await open(name);
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (this: IDBObjectStore) {
    this.transaction.db.close();
    this.transaction.abort();
    throw new DOMException('gone', 'UnknownError');
  });
  await end(s, 50);
  expect(s.available).toBe(true);
  expect((await open(name)).record('mau', 'easy')).toMatchObject({ plays: 1, best: 50 });
});

test('mở lại không được thì chuyển sang bộ nhớ', async () => {
  const s = await open();
  lostOnce();
  vi.spyOn(indexedDB, 'open').mockImplementation(() => {
    throw new Error('no');
  });
  await end(s, 50);
  expect(s.available).toBe(false);
  expect(s.record('mau', 'easy').plays).toBe(1);
});
