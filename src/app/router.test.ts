import { h, render } from 'preact';
import { expect, test, vi } from 'vitest';
import { navigate, parseHash, setBackGuard, toHash, useRoute, type Route } from './router';

test.each([['', 'home'], ['#/', 'home'], ['#/ky-luc', 'records'], ['#/cai-dat', 'settings'], ['#/cai-web', 'install'],
  ['#/mau', 'setup'], ['#/mau/choi', 'play'], ['#/khong-co', 'home'], ['#/khong-co/choi', 'home'], ['#/constructor', 'home']])(
  '%s', (hash, name) => expect(parseHash(hash, (id) => id === 'mau').name).toBe(name),
);

test('toHash và parseHash khớp nhau', () => {
  const routes: Route[] = [{ name: 'home' }, { name: 'records' }, { name: 'settings' }, { name: 'install' },
    { name: 'setup', gameId: 'mau' }, { name: 'play', gameId: 'mau' }];
  for (const r of routes) expect(parseHash(toHash(r), (id) => id === 'mau')).toEqual(r);
});

let route: Route;
const Probe = () => ((route = useRoute()), null);
render(h(Probe, {}), document.createElement('div'));

/** Giả nút quay lại: hash đổi rồi trình duyệt bắn hashchange. */
function goBackTo(hash: string) {
  history.replaceState(null, '', hash);
  dispatchEvent(new Event('hashchange'));
}

test('guard trả true thì hash được đặt lại và route không đổi', async () => {
  navigate({ name: 'records' });
  await vi.waitFor(() => expect(route.name).toBe('records'));
  const guard = vi.fn(() => true);
  setBackGuard(guard);
  goBackTo('#/');
  await new Promise((done) => setTimeout(done, 20));
  expect(guard).toHaveBeenCalledTimes(1);
  expect(location.hash).toBe('#/ky-luc');
  expect(route.name).toBe('records');
  setBackGuard(null);
  goBackTo('#/');
  await vi.waitFor(() => expect(route.name).toBe('home'));
});

test('navigate không hỏi guard', async () => {
  const guard = vi.fn(() => true);
  setBackGuard(guard);
  navigate({ name: 'settings' });
  await vi.waitFor(() => expect(route.name).toBe('settings'));
  expect(location.hash).toBe('#/cai-dat');
  expect(guard).not.toHaveBeenCalled();
  setBackGuard(null);
});
