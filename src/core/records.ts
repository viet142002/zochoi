import type { Difficulty, GameDefinition, GameRecord, Outcome } from './types';

export function emptyRecord(gameId: string, difficulty: Difficulty): GameRecord {
  return { gameId, difficulty, best: null, achievedAt: null, plays: 0, wins: 0, currentStreak: 0 };
}

export interface EndSummary {
  value: number;
  outcome: Outcome;
  isNewBest: boolean;
  previousBest: number | null;
  record: GameRecord;
}

export function applyEnd(
  record: GameRecord,
  def: Pick<GameDefinition, 'metric' | 'better'>,
  result: { value: number; outcome: Outcome },
  now: number,
): EndSummary {
  const { outcome } = result;
  const streak = def.metric === 'streak';
  const currentStreak = !streak || outcome === 'lost' ? 0 : record.currentStreak + (outcome === 'won' ? 1 : 0);
  const value = streak ? currentStreak : result.value;
  const previousBest = record.best;
  const eligible = def.metric === 'timeMs' ? outcome === 'won' : def.better === 'lower' || value > 0;
  const isNewBest =
    eligible && (previousBest === null || (def.better === 'higher' ? value > previousBest : value < previousBest));
  return {
    value,
    outcome,
    isNewBest,
    previousBest,
    record: {
      ...record,
      best: isNewBest ? value : previousBest,
      achievedAt: isNewBest ? now : record.achievedAt,
      plays: record.plays + 1,
      wins: record.wins + (outcome === 'won' ? 1 : 0),
      currentStreak,
    },
  };
}
