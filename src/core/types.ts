import type { ComponentType } from 'preact';

export type Locale = 'vi' | 'en';
export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];
export type Metric = 'score' | 'timeMs' | 'distance' | 'streak' | 'floors';
export type Outcome = 'won' | 'lost' | 'draw' | 'ended';
export type AbandonPolicy = 'record' | 'discard' | 'loss';

export interface GameDefinition {
  id: string;
  kind: '2d' | '3d';
  name: Record<Locale, string>;
  tagline: Record<Locale, string>;                               // [+] một câu ở màn chọn độ khó
  difficultyNotes: Record<Locale, Record<Difficulty, string>>;   // [+] mô tả ngắn từng mức
  cover: string;                                                 // URL do Vite trả về khi import ảnh
  coverColor: string;                                            // [+] nền phía sau bìa, một trong 5 màu game
  metric: Metric;
  better: 'higher' | 'lower';
  realtime: boolean;                                             // [+] true: tự lưu mỗi 5 giây, đếm ngược 3 giây khi chơi tiếp
  scoreDisplay: 'bar' | 'center';                                // [+] 'center': khung vẽ giá trị hiện tại thật to giữa màn (Tháp Chồng)
  saveVersion: number;                                           // bắt đầu từ 1
  onAbandon: AbandonPolicy;
  loadHelp(): Promise<Record<Locale, HelpContent>>;
  load(): Promise<GameModule>;
}

export interface GameModule {
  mount(el: HTMLElement, ctx: GameContext): Promise<GameInstance>;
  migrateSave?(state: unknown, fromVersion: number): unknown | null;
}

export interface HelpContent {
  illustration: ComponentType;
  goal: string;
  touch: { action: string; result: string }[];
  keyboard: { action: string; result: string }[];
  tip: string;
}

export interface Settings {
  locale: Locale;
  theme: 'system' | 'light' | 'dark';
  sound: boolean;
  vibration: boolean;
  quality3d: 'auto' | 'high' | 'low';
}

export interface AudioService {
  load(sounds: Record<string, string>): Promise<void>;  // tên -> URL, kể cả data URI của tone(); thay bộ âm thanh của game trước
  play(name: string): void;                             // tên lạ, chưa tải xong hoặc đã tắt tiếng thì im lặng
}

export interface GameContext {
  locale: Locale;                     // không đổi trong suốt một lần mount
  difficulty: Difficulty;
  seed: number;                       // số nguyên 0 đến 2^32 - 1
  savedState?: unknown;               // đã ở đúng saveVersion hiện tại
  settings: Settings;
  reducedMotion: boolean;             // [+]
  audio: AudioService;
  vibrate(ms: number): void;          // [+] không làm gì khi máy không hỗ trợ hoặc người chơi đã tắt
  announce(text: string): void;       // [+] đọc cho trình đọc màn hình qua vùng aria-live của khung
  gameData: { get(): unknown; set(value: unknown): void };  // [+] dữ liệu nhỏ sống qua nhiều ván, ví dụ đề Sudoku đã chơi
  onScore(value: number): void;
  onSave(): void;
  onEnd(result: { value: number; outcome: Outcome }): void;
  onError(error: unknown): void;
}

export interface GameInstance {
  getState(): unknown | null;
  pause(): void;
  resume(): void;
  destroy(): void;
}

export interface GameRecord {
  gameId: string; difficulty: Difficulty;
  best: number | null; achievedAt: number | null;
  plays: number; wins: number; currentStreak: number;
}

export interface GameSave {
  gameId: string; difficulty: Difficulty; saveVersion: number;
  value: number; state: unknown; updatedAt: number;
}
