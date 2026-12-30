import { beforeEach, expect, test, vi } from 'vitest';
import { PARAMS } from './difficulty';
import { FakeWorker } from './fake-worker';
import { createMachine } from './machine';

const request = { moves: [112], params: PARAMS.easy, rng: 1 };
const reply = { cell: 113, rng: 2 };
const onReply = vi.fn();
const onError = vi.fn();
const make = () => createMachine({ onReply, onError });

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.clearAllMocks();
});

test('createMachine chưa tạo worker; ask lần đầu mới tạo', () => {
  const machine = make();
  expect(FakeWorker.instances).toHaveLength(0);
  machine.ask(request);
  expect(FakeWorker.instances).toHaveLength(1);
});
test('ask lần hai sau khi có trả lời dùng lại worker cũ', () => {
  const machine = make();
  machine.ask(request);
  FakeWorker.instances[0]!.onmessage!({ data: reply });
  expect(onReply).toHaveBeenCalledExactlyOnceWith(reply);
  machine.ask(request);
  expect(FakeWorker.instances).toHaveLength(1);
  expect(FakeWorker.instances[0]!.posted).toHaveLength(2);
});
test('ask hai lần liền chỉ gửi một câu hỏi', () => {
  const machine = make();
  machine.ask(request);
  machine.ask(request);
  expect(FakeWorker.instances[0]!.posted).toHaveLength(1);
});
test('stop thì terminate, và trả lời đến muộn bị bỏ qua', () => {
  const machine = make();
  machine.ask(request);
  const worker = FakeWorker.instances[0]!;
  const late = worker.onmessage!;
  machine.stop();
  machine.stop();
  expect(worker.terminated).toBe(true);
  expect(worker.onmessage).toBeNull();
  late({ data: reply }); // sự kiện đã nằm trong hàng đợi
  expect(onReply).not.toHaveBeenCalled();
});
test('ask sau stop tạo worker mới', () => {
  const machine = make();
  machine.ask(request);
  machine.stop();
  machine.ask(request);
  expect(FakeWorker.instances).toHaveLength(2);
  expect(FakeWorker.instances[1]!.posted).toEqual([request]);
});
test('worker lỗi thì gọi onError một lần và worker bị terminate', () => {
  const machine = make();
  machine.ask(request);
  const worker = FakeWorker.instances[0]!;
  const fail = worker.onerror!;
  fail('hỏng');
  fail('hỏng');
  expect(onError).toHaveBeenCalledExactlyOnceWith('hỏng');
  expect(worker.terminated).toBe(true);
});
