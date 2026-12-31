import { afterAll, beforeAll, vi } from 'vitest';
import { checkGameContract } from '../../core/testing/contract';
import { definition } from './definition';

// happy-dom không có canvas 2D.
beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D);
});
afterAll(() => vi.restoreAllMocks());

checkGameContract(definition);
