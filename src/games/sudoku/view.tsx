import type { VNode } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Difficulty, Locale } from '../../core/types';
import type { Messages } from '../../i18n';
import { DifficultyBadge } from '../../ui/DifficultyBadge';
import { useGridFocus } from '../_shared/useGridFocus';
import { conflicts, emptyCount, isGiven, type Move, type SudokuState } from './logic';
import type { vi } from './vi';
import './style.css';

export type SudokuStrings = Messages<typeof vi>;

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const noted = (mask: number) => DIGITS.filter((d) => mask & (1 << (d - 1)));

export function cellLabel(t: SudokuStrings, state: SudokuState, cell: number, duplicates = conflicts(state.values)): string {
  const value = state.values[cell]!;
  const notes = noted(state.notes[cell]!);
  const parts = [
    t.position(Math.floor(cell / 9) + 1, (cell % 9) + 1),
    value ? t.number(value) : notes.length ? t.noteList(notes.join(', ')) : t.empty,
  ];
  if (isGiven(state, cell)) parts.push(t.given);
  if (duplicates.has(cell)) parts.push(t.duplicate);
  return parts.join(', ');
}

export function SudokuView({ state, phase, t, locale, difficulty, onMove, announce }: {
  state: SudokuState; phase: 'paused' | 'running' | 'ended';
  t: SudokuStrings; locale: Locale; difficulty: Difficulty; onMove(move: Move): void; announce(text: string): void;
}): VNode {
  const running = phase === 'running';
  const first = Math.max(0, state.values.indexOf(0));
  const grid = useGridFocus({
    rows: 9, cols: 9, paused: !running, initial: { row: Math.floor(first / 9), col: first % 9 },
  });
  const active = grid.active.row * 9 + grid.active.col;
  // Ref giữ giá trị mới nhất cho phím N rồi phím số liền nhau; state chỉ để vẽ lại.
  const noting = useRef(false);
  const [notesOn, setNotesOn] = useState(false);
  const down = useRef<[number, number] | undefined>(undefined);
  const second = useRef(false);
  const duplicates = conflicts(state.values);
  const empty = emptyCount(state.values);

  function toggleNotes() {
    if (!running) return;
    noting.current = !noting.current;
    setNotesOn(noting.current);
  }
  const send = (move: Move) => {
    if (running) onMove(move);
  };
  const enter = (digit: number, cell: number) => send({ type: noting.current ? 'note' : 'digit', cell, digit });

  function onKeyDown(e: KeyboardEvent) {
    // Giữ Enter trên nút thì trình duyệt bắn click liên tục, số trong ô nhấp nháy.
    if (e.key === 'Enter' && e.repeat && (e.target as Element).closest('.sudoku-pad')) e.preventDefault();
    if (!running || e.altKey) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.shiftKey || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      return send({ type: 'undo' });
    }
    const digit = /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
    const erase = e.key === 'Backspace' || e.key === 'Delete' || e.key === '0';
    const note = e.key === 'n' || e.key === 'N' || e.code === 'KeyN'; // code: bộ gõ tiếng Việt đổi key
    if (!digit && !erase && !note) return;
    e.preventDefault();
    if (e.repeat) return;
    if (note) {
      toggleNotes();
      return announce(`${t.notes} ${noting.current ? t.notesOn : t.notesOff}`);
    }
    // Lấy ô từ sự kiện: grid.active có thể còn là giá trị của lần vẽ trước.
    const from = (e.target as Element).closest('[data-cell]');
    const cell = from ? Number(from.getAttribute('data-cell')) : active;
    if (digit) enter(digit, cell);
    else send({ type: 'erase', cell });
  }

  // Ngón trượt đi hoặc có ngón thứ hai thì không chọn ô, không điền số. detail 0 là bàn phím, trình đọc màn hình.
  function onClickCapture(e: MouseEvent) {
    const slid = down.current && Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 10;
    if (e.detail && (second.current || slid)) e.stopPropagation();
  }

  const digitButton = (d: number) => (
    <button type="button" key={d} class="btn btn-secondary sudoku-digit" onClick={() => enter(d, active)}>{d}</button>
  );

  return (
    <div
      class={phase === 'paused' ? 'sudoku-root sudoku-hidden' : 'sudoku-root'} onKeyDown={onKeyDown}
      onClickCapture={onClickCapture}
      // Bấm ngoài các ô (nút, dòng trạng thái, khoảng trống) không kéo focus khỏi ô đang chọn.
      onMouseDown={(e) => {
        if (!(e.target as Element).closest('[data-cell]')) e.preventDefault();
      }}
      onPointerDown={(e) => {
        second.current = !e.isPrimary;
        if (e.isPrimary) down.current = [e.clientX, e.clientY];
      }}
    >
      <div class="sudoku-info">
        <p class="sudoku-status">
          {!state.history.length ? t.hint : empty ? t.remaining(empty) : duplicates.size ? t.fullWithDuplicates : ''}
        </p>
        <DifficultyBadge difficulty={difficulty} locale={locale} />
      </div>
      <div class="sudoku-board" aria-label={t.board} {...grid.gridProps}>
        {NINE.map((row) => (
          <div class="sudoku-row" role="row" key={row}>
            {NINE.map((col) => {
              const cell = row * 9 + col;
              const value = state.values[cell]!;
              const mask = state.notes[cell]!;
              const given = isGiven(state, cell);
              const cls = ['sudoku-cell', given && 'sudoku-given', duplicates.has(cell) && 'sudoku-duplicate'];
              return (
                <div
                  class={cls.filter(Boolean).join(' ')} key={col} {...grid.cellProps(row, col)}
                  data-cell={cell} aria-label={cellLabel(t, state, cell, duplicates)}
                  aria-selected={cell === active ? 'true' : 'false'} aria-readonly={given ? 'true' : undefined}
                  onClick={() => grid.setActive(row, col)}
                >
                  <span class="sudoku-text" aria-hidden="true">
                    {value || (mask ? (
                      <span class="sudoku-notes">
                        {DIGITS.map((d) => <span key={d}>{mask & (1 << (d - 1)) ? d : ''}</span>)}
                      </span>
                    ) : '')}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div class="sudoku-pad" role="group" aria-label={t.pad}>
        {DIGITS.slice(0, 5).map(digitButton)}
        <button type="button" class="btn btn-secondary" onClick={() => send({ type: 'erase', cell: active })}>{t.erase}</button>
        {DIGITS.slice(5).map(digitButton)}
        <button
          type="button" class={`btn ${notesOn ? 'btn-primary' : 'btn-secondary'} sudoku-notes-toggle`}
          aria-label={t.notes} aria-pressed={notesOn ? 'true' : 'false'} onClick={toggleNotes}
        >
          <span>{t.notes}</span>
          <span>{notesOn ? t.notesOn : t.notesOff}</span>
        </button>
        <button type="button" class="btn btn-secondary" onClick={() => send({ type: 'undo' })}>{t.undo}</button>
      </div>
    </div>
  );
}
