import { expect, test } from 'vitest';
import { checkGameContract } from '../../core/testing/contract';
import { definition } from './definition';

checkGameContract(definition);

test('khai báo đúng bảng thông số của khung', () => {
  expect(definition).toMatchObject({
    id: 'co-caro', kind: '2d', metric: 'streak', better: 'higher', realtime: false,
    scoreDisplay: 'bar', onAbandon: 'loss', coverColor: '#8FD3FF', saveVersion: 1,
    name: { vi: 'Cờ Caro', en: 'Gomoku' },
  });
});
