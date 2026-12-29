// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { contrast } from '../../core/testing/contrast';

const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
const tileColors = [...css.matchAll(/\.gop-so-face(\[data-value='\d+'\])?\s*\{[^}]*?--tile:\s*(#[0-9A-F]{6});\s*--tile-ink:\s*(#[0-9A-F]{6})/g)]
  .map((m) => [m[1] ?? 'mặc định', m[2]!, m[3]!] as const);

test('đọc đủ 11 giá trị và màu mặc định', () => expect(tileColors).toHaveLength(12));

test.each(tileColors)('ô %s: chữ đạt tương phản 4,5', (_, bg, ink) => expect(contrast(bg, ink)).toBeGreaterThanOrEqual(4.5));
