import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createTilt, gravity, lean, tiltAvailable, toInput, type Vec3 } from './tilt';

type Angles = [number, number, number];
const at = (from: Angles, to: Angles) => lean(gravity(...from), gravity(...to));
const S10 = 0.1736;

test.each<[string, Angles, Angles, number, number]>([
  ['nằm phẳng, cạnh phải thấp xuống', [0, 0, 0], [0, 10, 0], S10, 0],
  ['nằm phẳng, đầu máy cao lên', [0, 0, 0], [10, 0, 0], 0, S10],
  ['cầm nghiêng 45 độ, đầu máy cao thêm', [45, 0, 0], [55, 0, 0], 0, S10],
  ['dựng đứng, đầu máy ngả ra xa', [90, 0, 0], [80, 0, 0], 0, -S10],
  ['úp xuống, đầu máy thấp hơn', [180, 0, 0], [-170, 0, 0], 0, -S10],
  ['úp xuống, đầu máy cao hơn', [180, 0, 0], [170, 0, 0], 0, S10],
  ['màn xoay 90 độ', [0, 40, 90], [10, 40, 90], S10, 0],
  ['màn xoay 270 độ', [0, -40, 270], [10, -40, 270], -S10, 0],
])('%s', (_n, from, to, x, y) => {
  const v = at(from, to);
  expect(v.x).toBeCloseTo(x, 3);
  expect(v.y).toBeCloseTo(y, 3);
});

const deg = (d: number) => Math.sin((d * Math.PI) / 180);

// Nằm nghiêng: góc ±90 là màn dựng đứng trên cạnh, ±117 là mặt màn chúc xuống 27 độ.
describe.each([50, 70, 90, 110, 117, -50, -70, -90, -110, -117])('nằm nghiêng, máy ở góc %d độ', (g) => {
  const at90 = (angle: number): Vec3 => [deg(angle), 0, -deg(90 - angle)];
  test('hạ thêm cạnh phải thì bi lăn sang phải', () => {
    const v = lean(at90(g), at90(g + 10));
    expect(v.x).toBeCloseTo(deg(10), 3);
    expect(v.y).toBeCloseTo(0, 3);
  });
  test('hạ cạnh dưới thì bi lăn xuống', () => {
    const [x, , z] = at90(g);
    const v = lean(at90(g), [x * deg(80), -deg(10), z * deg(80)]);
    expect(v.x).toBeCloseTo(0, 3);
    expect(v.y).toBeCloseTo(deg(10), 3);
  });
});

test('nghiêng 1 độ không có lực, 15 độ là 1, 40 độ vẫn là 1', () => {
  expect(toInput({ x: deg(1), y: 0 })).toEqual({ x: 0, y: 0 });
  expect(toInput({ x: deg(15), y: 0 }).x).toBeCloseTo(1, 6);
  expect(toInput({ x: 0, y: -deg(40) }).y).toBeCloseTo(-1, 6);
});

test('nghiêng chéo 40 độ cả hai trục: độ dài không quá 1', () => {
  const v = toInput(at([0, 0, 0], [40, 40, 0]));
  expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 6);
});

describe('createTilt', () => {
  let angle = 0;
  let permission: (() => Promise<string>) | undefined;
  class Orientation extends Event {
    beta: number | null;
    gamma: number | null;
    constructor(beta: number | null, gamma: number | null) {
      super('deviceorientation');
      this.beta = beta;
      this.gamma = gamma;
    }
    static get requestPermission() {
      return permission;
    }
  }
  const send = (beta: number | null, gamma: number | null) => window.dispatchEvent(new Orientation(beta, gamma));

  beforeEach(() => {
    angle = 0;
    permission = undefined;
    vi.useFakeTimers();
    vi.stubGlobal('DeviceOrientationEvent', Orientation);
    vi.stubGlobal('screen', { orientation: { get angle() { return angle; } } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test('tiltAvailable cần cả sự kiện và máy cảm ứng', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(tiltAvailable()).toBe(false);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(tiltAvailable()).toBe(true);
  });

  test('không có requestPermission: có số liệu thì ok', async () => {
    const result = createTilt().enable();
    await vi.advanceTimersByTimeAsync(10);
    send(0, 0);
    await expect(result).resolves.toBe('ok');
    expect(vi.getTimerCount()).toBe(0);
  });

  test('granted thì ok, denied thì denied', async () => {
    permission = async () => 'granted';
    const yes = createTilt().enable();
    await vi.advanceTimersByTimeAsync(10);
    send(1, 2);
    await expect(yes).resolves.toBe('ok');
    permission = async () => 'denied';
    await expect(createTilt().enable()).resolves.toBe('denied');
  });

  test('requestPermission ném NotAllowedError thì gesture', async () => {
    permission = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    await expect(createTilt().enable()).resolves.toBe('gesture');
  });

  test('beta là null hoặc không có sự kiện trong 1000 ms thì silent', async () => {
    const result = createTilt().enable();
    await vi.advanceTimersByTimeAsync(10);
    send(null, 5);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toBe('silent');
  });

  test('start lấy số liệu đầu tiên làm mốc nên input bắt đầu từ 0', () => {
    const t = createTilt();
    t.start();
    expect(t.input()).toEqual({ x: 0, y: 0 });
    send(30, 10);
    expect(t.input()).toEqual({ x: 0, y: 0 });
    send(30, 30);
    expect(t.input().x).toBeGreaterThan(0.9);
  });

  test('recenter lấy mốc mới', () => {
    const t = createTilt();
    t.start();
    send(0, 0);
    send(0, 20);
    t.recenter();
    expect(t.input()).toEqual({ x: 0, y: 0 });
    send(0, 20);
    expect(t.input()).toEqual({ x: 0, y: 0 });
  });

  test('góc màn hình đổi thì tự lấy mốc mới', () => {
    const t = createTilt();
    t.start();
    send(0, 0);
    send(0, 20);
    angle = 90;
    send(0, 20);
    expect(t.input()).toEqual({ x: 0, y: 0 });
  });

  test('stop gỡ sự kiện; start hai lần chỉ nghe một lần', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const t = createTilt();
    t.start();
    t.start();
    expect(new Set(add.mock.calls.map(([, fn]) => fn)).size).toBe(1); // cùng một hàm thì trình duyệt chỉ nghe một lần
    t.stop();
    expect(remove).toHaveBeenCalledWith('deviceorientation', add.mock.calls[0]![1]);
    send(0, 0);
    send(0, 30);
    expect(t.input()).toEqual({ x: 0, y: 0 });
    add.mockRestore();
    remove.mockRestore();
  });

  test('destroy gỡ cả sự kiện và hẹn giờ đang chờ', async () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const t = createTilt();
    const result = t.enable();
    await vi.advanceTimersByTimeAsync(10);
    t.destroy();
    await expect(result).resolves.toBe('silent');
    expect(remove).toHaveBeenCalledWith('deviceorientation', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
    await expect(t.enable()).resolves.toBe('silent');
    expect(vi.getTimerCount()).toBe(0);
    remove.mockRestore();
  });
});
