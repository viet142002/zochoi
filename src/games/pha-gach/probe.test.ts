import { expect, test } from 'vitest';
import { createProbe, summarize } from './probe';

test('tính fps, tỷ lệ khung dài hơn 25 ms và p95', () => {
  const frames = Array.from({ length: 100 }, (_, i) => ({ dt: i < 98 ? 0.016 : 0.032, workMs: i < 90 ? 1 : 5 }));
  const r = summarize(frames);
  expect(r.fps).toBeCloseTo(100 / 1.632, 1);
  expect(r.slowPct).toBe(2);
  expect(r.workP95).toBe(5);
});

test('chỉ giữ 60 giây gần nhất và cập nhật dòng chữ mỗi giây', () => {
  const root = document.createElement('div');
  const probe = createProbe(root);
  const line = root.querySelector('[data-pha-gach-probe]')!;
  for (let i = 0; i < 5; i++) probe.frame(0.1, 1); // chưa đủ một giây
  expect(line.textContent).toBe('');
  for (let i = 0; i < 700; i++) probe.frame(0.1, 1);
  for (let i = 0; i < 600; i++) probe.frame(0.125, 1); // đẩy hết khung 0,1 giây ra ngoài cửa sổ
  expect(line.textContent).toContain('8.0 fps');
  expect(line.textContent).toContain('60 s');
});
