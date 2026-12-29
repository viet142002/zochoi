import { useLayoutEffect, useState } from 'preact/hooks';
import { findGame } from '../games';

export type Route = { name: 'home' } | { name: 'records' } | { name: 'settings' } | { name: 'install' }
  | { name: 'setup'; gameId: string } | { name: 'play'; gameId: string };

const pages = { 'ky-luc': 'records', 'cai-dat': 'settings', 'cai-web': 'install' } as const;

export function parseHash(hash: string, isGame: (id: string) => boolean): Route {
  const [first = '', second, ...rest] = hash.replace(/^#\/?/, '').split('/');
  if (!rest.length) {
    if (second === undefined && Object.hasOwn(pages, first)) return { name: pages[first as keyof typeof pages] };
    if (isGame(first)) {
      if (second === undefined) return { name: 'setup', gameId: first };
      if (second === 'choi') return { name: 'play', gameId: first };
    }
  }
  return { name: 'home' };
}

export function toHash(route: Route): string {
  if (route.name === 'home') return '#/';
  if (route.name === 'setup') return `#/${route.gameId}`;
  if (route.name === 'play') return `#/${route.gameId}/choi`;
  return `#/${Object.entries(pages).find(([, name]) => name === route.name)![0]}`;
}

const read = () => parseHash(location.hash, (id) => findGame(id) !== undefined);
let current = read();
let backGuard: (() => boolean) | null = null;
const listeners = new Set<(route: Route) => void>();

function show(route: Route): void {
  current = route;
  listeners.forEach((fn) => fn(route));
}

// Chỉ nghe hashchange: nút quay lại và liên kết đều bắn, pushState thì không.
addEventListener('hashchange', () => {
  const next = read();
  if (toHash(next) === toHash(current)) return;
  if (backGuard?.()) history.pushState(null, '', toHash(current));
  else show(next);
});

export function navigate(route: Route, o: { replace?: boolean } = {}): void {
  history[o.replace ? 'replaceState' : 'pushState'](null, '', toHash(route));
  show(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(current);
  useLayoutEffect(() => {
    listeners.add(setRoute);
    setRoute(current);
    return () => void listeners.delete(setRoute);
  }, []);
  return route;
}

export function setBackGuard(guard: (() => boolean) | null): void {
  backGuard = guard;
}
