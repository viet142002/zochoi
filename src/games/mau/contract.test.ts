import { expect, test } from 'vitest';
import { checkGameContract } from '../../core/testing/contract';
import { fakeContext } from '../../core/testing/fake-ctx';
import { definition } from './definition';

checkGameContract(definition);

test('nút và phím cách chỉ có tác dụng khi đang chạy; ván dở khôi phục đúng', async () => {
  const { mount } = await definition.load();
  const el = document.createElement('div');
  const ctx = fakeContext({ seed: 9 });
  const game = await mount(el, ctx);
  const [add, end, fail] = el.querySelectorAll('button');
  const space = () => el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }));

  expect(el.querySelector('[data-testid="mau-seed"]')!.textContent).toContain('9');
  add!.click();
  space();
  expect(game.getState()).toBeNull();

  game.resume();
  add!.click();
  space();
  expect(ctx.onScore).toHaveBeenLastCalledWith(2);
  expect(ctx.onSave).toHaveBeenCalledTimes(2);
  fail!.click();
  expect(ctx.onError).toHaveBeenCalledOnce();
  end!.click();
  expect(ctx.onEnd).toHaveBeenCalledWith({ value: 2, outcome: 'ended' });

  const saved = game.getState();
  game.destroy();
  const again = await mount(el, fakeContext({ savedState: saved }));
  expect(again.getState()).toEqual(saved);
  again.destroy();
  await expect(mount(el, fakeContext({ savedState: { count: 'x' } }))).rejects.toThrow();
  expect(el.childNodes).toHaveLength(0);
});
