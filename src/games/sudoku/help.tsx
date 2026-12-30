import type { HelpContent, Locale } from '../../core/types';

// Một khối 3×3: tám số và một ô trống đang chọn.
const BLOCK = [5, 3, 4, 6, 0, 2, 1, 9, 8];

const Illustration = () => (
  <svg viewBox="0 0 144 144" width="144" height="144" aria-hidden="true">
    <rect width="144" height="144" fill="var(--card)" />
    {BLOCK.map((d, i) => (
      <g key={i} transform={`translate(${(i % 3) * 48} ${Math.floor(i / 3) * 48})`}>
        <rect width="48" height="48" fill="none" stroke="var(--line)" />
        {d ? (
          <text x="24" y="33" text-anchor="middle" font-size="26" font-weight="700" fill="var(--ink)">{d}</text>
        ) : (
          <rect x="2" y="2" width="44" height="44" fill="none" stroke="var(--accent)" stroke-width="4" />
        )}
      </g>
    ))}
  </svg>
);

export const help: Record<Locale, HelpContent> = {
  vi: {
    illustration: Illustration,
    goal: 'Mỗi hàng, cột và khối 3×3 có đủ số 1 đến 9',
    touch: [
      { action: 'Chạm ô, rồi chạm số', result: 'Điền số' },
      { action: 'Bật “Nháp”, rồi chạm số', result: 'Ghi số có thể đúng' },
    ],
    keyboard: [
      { action: 'Mũi tên', result: 'Đổi ô' },
      { action: '1 đến 9', result: 'Điền số' },
      { action: 'N', result: 'Bật hoặc tắt nháp' },
      { action: 'Backspace', result: 'Xóa ô' },
      { action: 'Ctrl+Z', result: 'Hoàn tác' },
    ],
    tip: 'Bắt đầu từ hàng hoặc khối còn ít ô trống nhất',
  },
  en: {
    illustration: Illustration,
    goal: 'Fill each row, column and 3×3 box with 1 to 9',
    touch: [
      { action: 'Tap a cell, then a number', result: 'Fill it in' },
      { action: 'Turn on “Notes”, then tap a number', result: 'Note a possible number' },
    ],
    keyboard: [
      { action: 'Arrows', result: 'Move' },
      { action: '1 to 9', result: 'Fill in a number' },
      { action: 'N', result: 'Turn notes on or off' },
      { action: 'Backspace', result: 'Erase' },
      { action: 'Ctrl+Z', result: 'Undo' },
    ],
    tip: 'Start where the fewest cells are empty',
  },
};
