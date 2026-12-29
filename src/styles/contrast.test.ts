// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contrast } from '../core/testing/contrast';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function tokens(selector: string): Record<string, string> {
  const block = css.split(`${selector} {`)[1]?.split('}')[0] ?? '';
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
}

const text = [['ink','bg'],['ink','card'],['ink','surface-2'],['muted','bg'],['muted','card'],['muted','surface-2'],
  ['accent','bg'],['accent','card'],['ok','bg'],['ok','card'],['danger','bg'],['danger','card'],['on-primary','primary']];
const shape = [['line','bg'],['line','card'],['mine','bg'],['mine','card'],['mine-flag','mine'],['primary','bg'],['primary','card']];
// Viền focus hai vòng: khi ink và card đạt 9 với nhau thì trên nền bất kỳ, một trong hai đạt ít nhất 3.
const ring = [['ink','card']];

describe.each([':root', ":root[data-theme='dark']"])('%s', (selector) => {
  const t = tokens(selector);
  test.each([
    ...text.map(([a, b]) => [a!, b!, 4.5] as const),
    ...shape.map(([a, b]) => [a!, b!, 3] as const),
    ...ring.map(([a, b]) => [a!, b!, 9] as const),
  ])('%s trên %s đạt %s', (a, b, min) => {
    expect(contrast(t[a]!, t[b]!)).toBeGreaterThanOrEqual(min);
  });
});
