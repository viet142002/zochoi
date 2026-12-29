import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { useGridFocus } from './useGridFocus';

type Options = Partial<Parameters<typeof useGridFocus>[0]>;
let el: HTMLElement;
let grid: ReturnType<typeof useGridFocus>;

function Board(o: Options) {
  grid = useGridFocus({ rows: 3, cols: 4, ...o });
  return (
    <>
      <div {...grid.gridProps}>
        {[0, 1, 2].map((r) => (
          <div role="row" key={r}>
            {[0, 1, 2, 3].map((c) => <div key={c} {...grid.cellProps(r, c)} data-at={`${r},${c}`} />)}
          </div>
        ))}
      </div>
      <button>ngoài bàn</button>
    </>
  );
}

function mount(o: Options = {}) {
  el = document.body.appendChild(document.createElement('div'));
  act(() => render(<Board {...o} />, el));
}
const cell = (at: string) => el.querySelector<HTMLElement>(`[data-at="${at}"]`)!;
const button = () => el.querySelector('button')!;
const tabStops = () => [...el.querySelectorAll<HTMLElement>('[tabindex="0"]')].map((c) => c.dataset.at);
const focusedAt = () => (document.activeElement as HTMLElement).dataset.at;
const focusAutofocus = () => act(() => el.querySelector<HTMLElement>('[data-autofocus]')!.focus());
function key(k: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? el).dispatchEvent(e);
  return e;
}

afterEach(() => {
  render(null, el);
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('chỉ một ô nhận phím Tab và có data-autofocus, theo initial', () => {
  mount({ initial: { row: 1, col: 2 } });
  expect(tabStops()).toEqual(['1,2']);
  expect(el.querySelectorAll('[data-autofocus]').length).toBe(1);
});

test('ba phím bấm liền trước khi vẽ lại vẫn đi đủ ba bước', () => {
  mount();
  focusAutofocus();
  act(() => {
    key('ArrowRight');
    key('ArrowRight');
    key('ArrowDown');
  });
  expect(focusedAt()).toBe('1,2');
  expect(tabStops()).toEqual(['1,2']);
});

test.each(['ArrowLeft', 'ArrowUp'])('%s ở góc trên trái đứng yên và vẫn chặn cuộn trang', (k) => {
  mount();
  focusAutofocus();
  let e!: KeyboardEvent;
  act(() => {
    e = key(k);
  });
  expect(focusedAt()).toBe('0,0');
  expect(e.defaultPrevented).toBe(true);
});

test.each(['ArrowRight', 'ArrowDown'])('%s ở góc dưới phải đứng yên', (k) => {
  mount({ initial: { row: 2, col: 3 } });
  focusAutofocus();
  act(() => void key(k));
  expect(focusedAt()).toBe('2,3');
});

test('paused thì phím mũi tên không đổi ô, data-autofocus vẫn còn', () => {
  mount({ paused: true });
  focusAutofocus();
  act(() => void key('ArrowRight'));
  expect(focusedAt()).toBe('0,0');
  expect(el.querySelectorAll('[data-autofocus]').length).toBe(1);
});

test('mount, bấm phím rồi gỡ: không còn requestAnimationFrame nào đang chờ', () => {
  const pending = new Set<number>();
  vi.stubGlobal('requestAnimationFrame', () => {
    pending.add(pending.size + 1);
    return pending.size;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => pending.delete(id));
  mount();
  focusAutofocus();
  act(() => void key('ArrowRight'));
  render(null, el);
  expect(pending.size).toBe(0);
});

test('Alt+mũi tên và phím khác không bị chặn', () => {
  mount();
  focusAutofocus();
  expect(key('ArrowRight', { altKey: true }).defaultPrevented).toBe(false);
  expect(key('Enter').defaultPrevented).toBe(false);
  expect(focusedAt()).toBe('0,0');
});

test('ô nhận focus bằng chạm trở thành ô đang chọn', () => {
  mount();
  act(() => cell('2,3').focus());
  expect(tabStops()).toEqual(['2,3']);
});

test('setActive ép vào trong bàn và không cướp focus của nút bên ngoài', () => {
  mount();
  button().focus();
  act(() => grid.setActive(9, 9));
  expect(tabStops()).toEqual(['2,3']);
  expect(document.activeElement).toBe(button());
});

test('setActive khi focus đang ở trong bàn thì chuyển focus và cuộn đúng một lần', () => {
  mount();
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
  focusAutofocus();
  act(() => grid.setActive(1, 1));
  expect(focusedAt()).toBe('1,1');
  expect(scroll).toHaveBeenCalledTimes(1);
});
