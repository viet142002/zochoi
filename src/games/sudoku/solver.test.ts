import { expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { grade, makePuzzle, PEERS, solutions, UNITS } from './solver';

const EASY = '075230690000807423000001507040003256206098010010000839002010908403000002680409005';
const EASY_SOLUTION = '875234691169857423324961587948173256236598714517642839752316948493785162681429375';
const EMPTY = '0'.repeat(81);

test('mỗi ô có 20 ô liên quan và không gồm chính nó', () => {
  PEERS.forEach((p, c) => {
    expect(p).toHaveLength(20);
    expect(p).not.toContain(c);
  });
  expect(UNITS[26]).toEqual([60, 61, 62, 69, 70, 71, 78, 79, 80]);
});
test('tìm đúng lời giải duy nhất', () => expect(solutions(EASY, 2)).toEqual([EASY_SOLUTION]));
test('đề nhiều lời giải thì dừng ở max', () => expect(solutions(EMPTY, 2)).toHaveLength(2));
test('đề có số trùng thì không có lời giải', () => expect(solutions('55' + '0'.repeat(79), 2)).toEqual([]));
test.each([
  [1, EASY],
  [2, '040003050600850010500090020820009670400000200010602540060904780007000460090000030'],
  [3, '250004100300061000940000000630100450120000060009600720010456000000013580003078000'],
  [4, '000070004251940000000008006800039701720500800006000000070001000008000000312050000'],
  [5, '800000000003600000070090200050007000000045700000100030001000068008500010090000400'],
])('phân bậc %d', (g, p) => expect(grade(p)).toBe(g));
test('makePuzzle trả đề đúng số ô, đúng bậc, một lời giải, và lặp lại được', () => {
  const make = () => {
    const rng = createRng(1);
    let p: string | null = null;
    while (!p) p = makePuzzle(rng, 40, 1);
    return p;
  };
  const p = make();
  expect(p.replaceAll('0', '')).toHaveLength(40);
  expect(solutions(p, 2)).toHaveLength(1);
  expect(grade(p)).toBe(1);
  expect(make()).toBe(p);
});
