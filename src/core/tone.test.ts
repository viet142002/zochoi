import { expect, test } from 'vitest';
import { tone } from './tone';

test('tone tạo WAV một kênh 8 bit 22050 Hz đúng độ dài và kết thúc bằng im lặng', () => {
  const uri = tone(440, 100); expect(uri).toMatch(/^data:audio\/wav;base64,/);
  const bytes = Uint8Array.from(atob(uri.split(',')[1]!), (c) => c.charCodeAt(0));
  const v = new DataView(bytes.buffer);
  expect(String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12))).toBe('RIFFWAVE');
  expect([v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true), v.getUint32(40, true)]).toEqual([1, 22050, 8, 2205]);
  expect(bytes.length).toBe(44 + 2205 + 1);                   // dữ liệu lẻ có một byte đệm
  expect(v.getUint32(4, true)).toBe(bytes.length - 8);
  expect(Math.abs(bytes[44 + 2204]! - 128)).toBeLessThanOrEqual(1);
});
