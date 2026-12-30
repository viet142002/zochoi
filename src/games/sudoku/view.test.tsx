import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, expect, test } from 'vitest';
import { en } from './en';
import { applyMove, newState, type Move, type SudokuState } from './logic';
import { SudokuView } from './view';
import { vi } from './vi';

const EASY = '075230690000807423000001507040003256206098010010000839002010908403000002680409005';
const EASY_SOLUTION = '875234691169857423324961587948173256236598714517642839752316948493785162681429375';
const s0 = newState(EASY, 0);

let el: HTMLElement;
let moves: Move[];
let said: string[];

function show(state: SudokuState = s0, phase: 'paused' | 'running' | 'ended' = 'running') {
  if (!el) {
    el = document.body.appendChild(document.createElement('div'));
    moves = [];
    said = [];
  }
  act(() => render(
    <SudokuView state={state} phase={phase} t={vi} locale="vi" difficulty="easy" onMove={(m) => moves.push(m)}
      announce={(s) => said.push(s)} />,
    el,
  ));
}
afterEach(() => {
  if (el) render(null, el);
  document.body.replaceChildren();
  el = undefined as unknown as HTMLElement;
});

const cell = (n: number) => el.querySelector<HTMLElement>(`[data-cell="${n}"]`)!;
const root = () => el.querySelector<HTMLElement>('.sudoku-root')!;
const status = () => el.querySelector('.sudoku-status')!.textContent;
const buttons = () => [...el.querySelectorAll('button')];
const button = (name: string) => buttons().find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)!;
const click = (target: HTMLElement, init: MouseEventInit = {}) =>
  act(() => void target.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init })));
function key(k: string, target: Element = document.activeElement ?? root(), init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  act(() => void target.dispatchEvent(e));
  return e;
}
const pointer = (target: HTMLElement, x: number, isPrimary = true) =>
  act(() => void target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: 0, isPrimary })));

test('bàn có 9 hàng, 81 ô, nhãn đúng cho ô đề cho, ô nháp, ô trống', () => {
  show(applyMove(applyMove(s0, { type: 'note', cell: 0, digit: 4 }), { type: 'note', cell: 0, digit: 9 }));
  expect(el.querySelectorAll('[role="row"]')).toHaveLength(9);
  expect(el.querySelectorAll('[role="gridcell"]')).toHaveLength(81);
  expect(cell(1).getAttribute('aria-label')).toBe('Hàng 1, cột 2, số 7, đề cho');
  expect(cell(1).getAttribute('aria-readonly')).toBe('true');
  expect(cell(0).getAttribute('aria-label')).toBe('Hàng 1, cột 1, nháp 4, 9');
  expect(cell(5).getAttribute('aria-label')).toBe('Hàng 1, cột 6, trống');
});
test('ô trống đầu tiên được chọn sẵn và có data-autofocus', () => {
  show(applyMove(s0, { type: 'digit', cell: 0, digit: 8 }));
  expect(cell(5).getAttribute('aria-selected')).toBe('true');
  expect(cell(5).hasAttribute('data-autofocus')).toBe(true);
});
test('chạm ô 8 rồi chạm số 4 gửi digit cho ô 8', () => {
  show();
  click(cell(8));
  click(button('4'));
  expect(moves).toEqual([{ type: 'digit', cell: 8, digit: 4 }]);
});
test('12 nút đúng thứ tự; Xóa và Hoàn tác gửi đúng nước đi', () => {
  show();
  expect(buttons().map((b) => b.getAttribute('aria-label') ?? b.textContent))
    .toEqual(['1', '2', '3', '4', '5', 'Xóa', '6', '7', '8', '9', 'Nháp', 'Hoàn tác']);
  click(button('Xóa'));
  click(button('Hoàn tác'));
  expect(moves).toEqual([{ type: 'erase', cell: 0 }, { type: 'undo' }]);
});
test('bật Nháp thì chạm số và phím số đều gửi note; nút có aria-pressed true', () => {
  show();
  expect(button('Nháp').textContent).toBe('Nháptắt');
  click(button('Nháp'));
  expect(button('Nháp').getAttribute('aria-pressed')).toBe('true');
  expect(button('Nháp').textContent).toBe('Nhápbật');
  click(button('4'));
  key('5', cell(0));
  expect(moves).toEqual([{ type: 'note', cell: 0, digit: 4 }, { type: 'note', cell: 0, digit: 5 }]);
});
test('phím 5, Backspace, Delete, 0, Ctrl+Z, Cmd+Z gửi đúng nước đi', () => {
  show();
  for (const k of ['5', 'Backspace', 'Delete', '0']) expect(key(k, cell(0)).defaultPrevented).toBe(true);
  key('z', cell(0), { ctrlKey: true });
  key('z', cell(0), { metaKey: true });
  key('z', cell(0), { ctrlKey: true, shiftKey: true }); // làm lại: không phải hoàn tác
  const erase = { type: 'erase', cell: 0 };
  expect(moves).toEqual([{ type: 'digit', cell: 0, digit: 5 }, erase, erase, erase, { type: 'undo' }, { type: 'undo' }]);
});
test('phím n và N bật tắt Nháp, kể cả khi bộ gõ đổi key', () => {
  show();
  const pressed = () => button('Nháp').getAttribute('aria-pressed');
  key('n', cell(0));
  expect(pressed()).toBe('true');
  key('N', cell(0));
  expect(pressed()).toBe('false');
  key('Process', cell(0), { code: 'KeyN' });
  expect(pressed()).toBe('true');
});
test('bật tắt Nháp bằng phím thì đọc trạng thái; bằng nút thì không (đã có aria-pressed)', () => {
  show();
  key('n', cell(0));
  key('n', cell(0));
  click(button('Nháp'));
  expect(said).toEqual(['Nháp bật', 'Nháp tắt']);
});
test('giữ Enter trên nút của bàn phím số chỉ bấm một lần', () => {
  show();
  expect(key('Enter', button('4')).defaultPrevented).toBe(false);
  expect(key('Enter', button('4'), { repeat: true }).defaultPrevented).toBe(true);
  expect(key('Enter', button('Hoàn tác'), { repeat: true }).defaultPrevented).toBe(true);
});
test('bấm vào dòng trạng thái hay khoảng trống không kéo focus khỏi ô; bấm ô thì vẫn focus được', () => {
  show();
  const prevented = (target: Element) => {
    const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    target.dispatchEvent(e);
    return e.defaultPrevented;
  };
  expect(prevented(el.querySelector('.sudoku-status')!)).toBe(true);
  expect(prevented(root())).toBe(true);
  expect(prevented(cell(8))).toBe(false);
  expect(prevented(cell(8).querySelector('.sudoku-text')!)).toBe(false);
});
test('phím số có repeat: true bị bỏ qua; Ctrl+1 bị bỏ qua và không bị preventDefault', () => {
  show();
  key('5', cell(0), { repeat: true });
  expect(key('1', cell(0), { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(moves).toEqual([]);
});
test('mũi tên phải rồi phím 5 ngay, trước khi vẽ lại: số vào ô mới, không phải ô cũ', () => {
  show();
  cell(0).focus();
  act(() => {
    cell(0).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true }));
  });
  expect(moves).toEqual([{ type: 'digit', cell: 1, digit: 5 }]);
});
test('phím số vẫn chạy khi focus đang ở nút trên bàn phím số', () => {
  show();
  click(cell(8));
  button('4').focus();
  key('6');
  expect(moves).toEqual([{ type: 'digit', cell: 8, digit: 6 }]);
});
test('bàn phím số giữ focus ở ô: mousedown bị chặn', () => {
  show();
  const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  button('4').dispatchEvent(e);
  expect(e.defaultPrevented).toBe(true);
});
test('chạm bị trượt hoặc có ngón thứ hai thì không làm gì; chạm sau đó vẫn chạy', () => {
  show();
  pointer(button('4'), 0);
  click(button('4'), { detail: 1, clientX: 30 });
  pointer(button('5'), 0);
  pointer(cell(8), 100, false);
  click(button('5'), { detail: 1 });
  expect(moves).toEqual([]);
  pointer(button('6'), 0);
  click(button('6'), { detail: 1, clientX: 3 });
  expect(moves).toEqual([{ type: 'digit', cell: 0, digit: 6 }]);
});
test.each(['paused', 'ended'] as const)('phase %s: không phím hay nút nào gửi nước đi', (phase) => {
  show(s0, phase);
  for (const b of buttons()) click(b);
  for (const k of ['5', 'Backspace', 'n']) key(k, cell(0));
  key('z', cell(0), { ctrlKey: true });
  expect(moves).toEqual([]);
});
test('phase paused có class sudoku-hidden; running và ended thì không', () => {
  for (const [phase, hidden] of [['paused', true], ['running', false], ['ended', false]] as const) {
    show(s0, phase);
    expect(root().classList.contains('sudoku-hidden')).toBe(hidden);
  }
});
test('ô trùng có class sudoku-duplicate và nhãn “bị trùng”, kể cả ô đề cho', () => {
  show(applyMove(s0, { type: 'digit', cell: 0, digit: 2 }));
  for (const n of [0, 3]) {
    expect(cell(n).classList.contains('sudoku-duplicate')).toBe(true);
    expect(cell(n).getAttribute('aria-label')).toMatch(/bị trùng$/);
  }
  expect(cell(1).classList.contains('sudoku-duplicate')).toBe(false);
});
test('dòng trạng thái: hint trước nước đầu, rồi số ô trống, rồi fullWithDuplicates khi đầy mà còn trùng', () => {
  show();
  expect(status()).toBe('Chạm ô, rồi chạm số');
  show(applyMove(s0, { type: 'digit', cell: 0, digit: 8 }));
  expect(status()).toBe('Còn 40 ô trống');
  const values = Array.from(EASY_SOLUTION, Number).with(0, 2);
  show({ ...s0, values, history: [[0, 0, 0]] });
  expect(status()).toBe('Bàn đã đầy nhưng còn số trùng');
});
test('hai bản ngôn ngữ có cùng khóa', () => expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort()));
