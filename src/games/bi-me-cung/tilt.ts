import type { Vec } from './logic';

/** Trục x sang phải, y lên, z ra khỏi màn hình. */
export type Vec3 = readonly [number, number, number];

const RAD = Math.PI / 180;
const DEAD = Math.sin(1.5 * RAD);
const FULL = Math.sin(15 * RAD);
const WAIT_MS = 1000;

export function gravity(beta: number, gamma: number, screenAngle: number): Vec3 {
  const b = beta * RAD, g = gamma * RAD, a = screenAngle * RAD;
  const x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), z = -Math.cos(b) * Math.cos(g);
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Bỏ phần song song với `n` rồi chuẩn hóa. */
function level(axis: Vec3, n: Vec3): Vec3 {
  const k = dot(axis, n);
  const v = [axis[0] - k * n[0], axis[1] - k * n[1], axis[2] - k * n[2]] as const;
  const len = Math.hypot(...v);
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Sin của góc nghiêng so với mốc; y dương là xuống dưới màn. */
export function lean(neutral: Vec3, now: Vec3): Vec {
  // Máy dựng nghiêng hẳn sang bên thì trục x gần trùng mốc: dựng từ trục y.
  const side = Math.abs(neutral[0]) > 0.7;
  const first = level(side ? [0, 1, 0] : [1, 0, 0], neutral);
  let right = side ? cross(neutral, first) : first;
  let up = side ? first : cross(right, neutral);
  if (neutral[2] > 0.5) { // máy đang úp xuống: đảo trục được suy ra
    if (side) right = [-right[0], -right[1], -right[2]];
    else up = [-up[0], -up[1], -up[2]];
  }
  return { x: dot(now, right), y: -dot(now, up) };
}

export function toInput({ x, y }: Vec): Vec {
  const len = Math.hypot(x, y);
  if (len <= DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (len - DEAD) / (FULL - DEAD)) / len;
  return { x: x * k, y: y * k };
}

export type TiltResult = 'ok' | 'gesture' | 'denied' | 'silent';
export interface Tilt {
  /** Xin quyền nếu cần, rồi chờ số liệu đầu tiên tối đa 1000 ms. */
  enable(): Promise<TiltResult>;
  /** Nghe sự kiện và lấy mốc mới ở số liệu kế tiếp. */
  start(): void;
  stop(): void;
  recenter(): void;
  input(): Vec;
  /** Như stop(), và hủy mọi lần chờ số liệu. */
  destroy(): void;
}

export function tiltAvailable(): boolean {
  return typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches;
}

const angle = () => screen.orientation?.angle ?? 0;

export function createTilt(): Tilt {
  let neutral: Vec3 | null = null;
  let now: Vec3 | null = null;
  let neutralAngle = 0;
  let destroyed = false;
  const waits = new Set<() => void>();

  const onReading = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const a = angle();
    now = gravity(e.beta, e.gamma, a);
    if (!neutral || a !== neutralAngle) {
      neutral = now;
      neutralAngle = a;
    }
  };

  function firstReading(): Promise<TiltResult> {
    if (destroyed) return Promise.resolve('silent');
    return new Promise((done) => {
      const finish = (result: TiltResult) => {
        clearTimeout(timer);
        removeEventListener('deviceorientation', listen);
        waits.delete(cancel);
        done(result);
      };
      const listen = (e: DeviceOrientationEvent) => {
        if (e.beta !== null && e.gamma !== null) finish('ok');
      };
      const cancel = () => finish('silent');
      const timer = setTimeout(cancel, WAIT_MS);
      waits.add(cancel);
      addEventListener('deviceorientation', listen);
    });
  }

  const stop = () => {
    removeEventListener('deviceorientation', onReading);
    neutral = now = null;
  };

  return {
    enable() {
      // Không await gì trước lời gọi này: iOS chỉ nhận nó trong lần chạm.
      const api = DeviceOrientationEvent as unknown as { requestPermission?(): Promise<string> };
      const permission = api.requestPermission ? api.requestPermission() : Promise.resolve('granted');
      return permission.then(
        (state) => (state === 'granted' ? firstReading() : 'denied'),
        (e: unknown) => ((e as Error | undefined)?.name === 'NotAllowedError' ? 'gesture' : 'denied'),
      );
    },
    start() {
      neutral = now = null;
      addEventListener('deviceorientation', onReading);
    },
    stop,
    recenter() {
      neutral = now = null;
    },
    input: () => (neutral && now ? toInput(lean(neutral, now)) : { x: 0, y: 0 }),
    destroy() {
      destroyed = true;
      stop();
      for (const cancel of [...waits]) cancel();
    },
  };
}
