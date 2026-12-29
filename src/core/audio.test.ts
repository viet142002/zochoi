import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createAudio } from './audio';

let contexts: FakeContext[];

class FakeContext {
  state = 'suspended';
  destination = {};
  played: unknown[] = [];
  constructor() { contexts.push(this); }
  resume = vi.fn(async () => { this.state = 'running'; });
  decodeAudioData = vi.fn(async (data: ArrayBuffer) => new TextDecoder().decode(data));
  createBufferSource() {
    const source = { buffer: null as unknown, connect() {}, start: () => { this.played.push(source.buffer); } };
    return source;
  }
}

beforeEach(() => {
  contexts = [];
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === 'hong') throw new Error('mạng');
    return new Response(url, { status: url === 'thieu' ? 404 : 200 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

test('play trước lần chạm đầu tiên không tạo AudioContext', async () => {
  const audio = createAudio(() => true);
  await audio.load({ a: 'A' });
  audio.play('a');
  expect(contexts).toHaveLength(0);
});

test('âm load trước lần chạm đầu tiên phát được sau khi unlock', async () => {
  const audio = createAudio(() => true);
  await audio.load({ a: 'A' });
  audio.unlock();
  audio.unlock();
  await vi.waitFor(() => { audio.play('a'); expect(contexts[0]!.played).toContain('A'); });
  expect(contexts).toHaveLength(1);
});

test('tắt tiếng thì play không phát', async () => {
  let enabled = false;
  const audio = createAudio(() => enabled);
  audio.unlock();
  await audio.load({ a: 'A' });
  audio.play('a');
  expect(contexts[0]!.played).toEqual([]);
  enabled = true;
  audio.play('a');
  expect(contexts[0]!.played).toEqual(['A']);
});

test.each(['interrupted', 'suspended'])('context bị %s thì lần chạm kế tiếp gọi resume', (state) => {
  const audio = createAudio(() => true);
  audio.unlock();
  contexts[0]!.state = state;
  contexts[0]!.resume.mockClear();
  audio.unlock();
  expect(contexts[0]!.resume).toHaveBeenCalledOnce();
});

test('một file tải lỗi không làm load bị từ chối', async () => {
  const audio = createAudio(() => true);
  audio.unlock();
  await expect(audio.load({ x: 'hong', y: 'thieu', a: 'A' })).resolves.toBeUndefined();
  audio.play('x');
  audio.play('y');
  audio.play('a');
  expect(contexts[0]!.played).toEqual(['A']);
});

test('load bộ mới thì tên cũ không còn phát được', async () => {
  const audio = createAudio(() => true);
  audio.unlock();
  const old = audio.load({ a: 'A' });
  await audio.load({ b: 'B' });
  await old;
  audio.play('a');
  audio.play('b');
  expect(contexts[0]!.played).toEqual(['B']);
});
