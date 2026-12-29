import type { VNode } from 'preact';
import type { SwipeDirection } from '../../core/swipe';
import type { Difficulty, Locale } from '../../core/types';
import { formatNumber, type Messages } from '../../i18n';
import { DifficultyBadge } from '../../ui/DifficultyBadge';
import { STONE, type GameState } from './logic';
import type { Tile } from './tiles';
import type { vi } from './vi';
import './style.css';

export type Text = Messages<typeof vi>;

const DIRS: [SwipeDirection, number][] = [['left', 270], ['up', 0], ['right', 90], ['down', 180]];

export function GameView({ t, locale, difficulty, size, state, tiles, onMove, onUndo }: {
  t: Text; locale: Locale; difficulty: Difficulty; size: number; state: GameState; tiles: readonly Tile[];
  onMove(dir: SwipeDirection): void; onUndo(): void;
}): VNode {
  const range = Array.from({ length: size }, (_, i) => i);
  const content = (v: number) => (v === STONE ? t.stone : v ? formatNumber(v, locale) : t.empty);
  return (
    <div class="gop-so-root">
      <div class="gop-so-play">
        <div class="gop-so-board" style={{ '--gop-so-size': size }}>
          <div class="gop-so-inner">
            <div class="gop-so-grid" role="grid" aria-label={t.board(size)} tabIndex={0} data-autofocus>
              {range.map((row) => (
                <div class="gop-so-row" role="row" key={row}>
                  {range.map((col) => (
                    <div
                      class="gop-so-cell" role="gridcell" key={col}
                      aria-label={t.cell(row + 1, col + 1, content(state.cells[row * size + col]!))}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div class="gop-so-tiles" aria-hidden="true">
              {tiles.map((tile) => (
                <div
                  key={tile.id} class={`gop-so-tile gop-so-${tile.kind}`}
                  style={{ transform: `translate(${(tile.index % size) * 100}%, ${Math.floor(tile.index / size) * 100}%)` }}
                >
                  <div class="gop-so-face" data-value={tile.value} data-digits={Math.min(String(tile.value).length, 6)}>
                    {tile.value === STONE ? '' : tile.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p class="gop-so-hint">{state.reachedGoal ? t.goal : t.hint}</p>
      </div>
      <div class="gop-so-bar">
        <button
          type="button" class="btn btn-secondary gop-so-undo"
          aria-disabled={state.undosLeft === 0 || state.history.length === 0 ? 'true' : 'false'} onClick={onUndo}
        >
          {t.undo(state.undosLeft)}
        </button>
        <DifficultyBadge difficulty={difficulty} locale={locale} />
      </div>
      <div class="gop-so-dirs" role="group" aria-label={t.moves}>
        {DIRS.map(([dir, turn]) => (
          <button type="button" class="btn btn-secondary" key={dir} aria-label={t[dir]} onClick={() => onMove(dir)}>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M8 3l6 9H2z" transform={`rotate(${turn} 8 8)`} />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
