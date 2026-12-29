import type { HelpContent, Locale } from '../../core/types';
import { FlagIcon } from './icons';
import './style.css'; // trang hướng dẫn mở được khi game chưa nạp

const SAMPLE = ['flag', 0, 0, 0, 2, 0, 0, 'flag', 0] as const;

const illustration = (text: string) => () => (
  <div class="do-min-sample">
    <div class="do-min-sample-grid" aria-hidden="true">
      {SAMPLE.map((view, i) => (
        <div class="do-min-cell" data-view={view} key={i}>
          {view === 'flag' ? <FlagIcon /> : <span>{view || ''}</span>}
        </div>
      ))}
    </div>
    <p>{text}</p>
  </div>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: illustration('Số 2 nghĩa là có đúng 2 mìn trong 8 ô xung quanh.'),
    goal: 'Mở hết các ô không có mìn',
    touch: [
      { action: 'Chạm', result: 'Mở ô' },
      { action: 'Chạm giữ', result: 'Cắm hoặc gỡ cờ' },
      { action: 'Kéo bảng', result: 'Xem phần bị che' },
    ],
    keyboard: [
      { action: 'Chuột trái', result: 'Mở ô' },
      { action: 'Chuột phải', result: 'Cắm hoặc gỡ cờ' },
      { action: 'Phím mũi tên', result: 'Di chuyển' },
      { action: 'Enter', result: 'Mở ô' },
      { action: 'F', result: 'Cắm hoặc gỡ cờ' },
    ],
    tip: 'Số bằng đúng số ô chưa mở xung quanh thì các ô đó đều là mìn',
  },
  en: {
    illustration: illustration('A 2 means exactly 2 of the 8 tiles around it are mines.'),
    goal: 'Open every tile that has no mine',
    touch: [
      { action: 'Tap', result: 'Open' },
      { action: 'Hold', result: 'Add or remove a flag' },
      { action: 'Drag the board', result: 'See the hidden part' },
    ],
    keyboard: [
      { action: 'Left click', result: 'Open' },
      { action: 'Right click', result: 'Add or remove a flag' },
      { action: 'Arrow keys', result: 'Move' },
      { action: 'Enter', result: 'Open' },
      { action: 'F', result: 'Add or remove a flag' },
    ],
    tip: 'If a number equals the closed tiles around it, they are all mines',
  },
};
