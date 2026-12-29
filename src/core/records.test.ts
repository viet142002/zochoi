import { expect, test } from 'vitest';
import { applyEnd, emptyRecord } from './records';

const base = emptyRecord('mau', 'easy');
const time = { metric: 'timeMs', better: 'lower' } as const;
const score = { metric: 'score', better: 'higher' } as const;
const streak = { metric: 'streak', better: 'higher' } as const;

test('ván thua của game tính giờ tăng số ván nhưng không xét kỷ lục', () => {
  const s = applyEnd({ ...base, best: 72000, plays: 3 }, time, { value: 5000, outcome: 'lost' }, 1);
  expect(s.record).toMatchObject({ best: 72000, plays: 4, wins: 0 });
  expect(s.isNewBest).toBe(false);
});

test('thời gian ngắn hơn thành kỷ lục mới và giữ kỷ lục cũ để hiện', () => {
  const s = applyEnd({ ...base, best: 72000 }, time, { value: 60000, outcome: 'won' }, 9);
  expect(s).toMatchObject({ isNewBest: true, previousBest: 72000 });
  expect(s.record).toMatchObject({ best: 60000, achievedAt: 9, wins: 1 });
});

test('bằng kỷ lục cũ thì không phải kỷ lục mới', () => {
  expect(applyEnd({ ...base, best: 10 }, score, { value: 10, outcome: 'ended' }, 1).isNewBest).toBe(false);
});

test('0 điểm không thành kỷ lục', () => {
  expect(applyEnd(base, score, { value: 0, outcome: 'ended' }, 1).record.best).toBeNull();
});

test('chuỗi thắng: thắng cộng, hòa giữ, thua về 0, chuỗi dài nhất giữ nguyên', () => {
  let r = base;
  for (const o of ['won', 'won', 'draw', 'won', 'lost'] as const) r = applyEnd(r, streak, { value: 0, outcome: o }, 1).record;
  expect(r).toMatchObject({ currentStreak: 0, best: 3, plays: 5, wins: 3 });
});

test('EndSummary.value của streak là chuỗi sau ván, metric khác giữ currentStreak 0', () => {
  expect(applyEnd({ ...base, currentStreak: 2 }, streak, { value: 0, outcome: 'won' }, 1).value).toBe(3);
  expect(applyEnd(base, score, { value: 7, outcome: 'won' }, 1)).toMatchObject({ value: 7, record: { currentStreak: 0 } });
});
