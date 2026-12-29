import { useState } from 'preact/hooks';
import { DIFFICULTIES, type Difficulty, type GameDefinition } from '../core/types';
import { formatValue, type Strings } from '../i18n';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DifficultyBadge } from '../ui/DifficultyBadge';
import { Icon } from '../ui/Icon';
import { HelpView } from './HelpView';
import { Cover } from './Home';
import { navigate } from './router';
import { useStorage, useText } from './services';

/** Câu trong hộp hỏi bỏ ván: nói rõ ván cũ được tính thế nào. */
export function abandonBody(def: GameDefinition, t: Strings, level: Difficulty, value: string): string {
  if (def.onAbandon === 'record') return t.abandonRecord(value);
  if (def.onAbandon === 'discard') return t.abandonDiscard;
  return t.abandonLoss(t[level]);
}

export function GameSetup({ def }: { def: GameDefinition }) {
  const storage = useStorage();
  const { t, locale } = useText();
  const [level, setLevel] = useState<Difficulty>(storage.meta.lastDifficulty[def.id] ?? 'easy');
  const [dialog, setDialog] = useState<'help' | 'abandon' | null>(null);
  const save = storage.save(def.id);
  const value = save ? formatValue(def.metric, save.value, locale, 'unit') : '';

  function play(difficulty: Difficulty) {
    void storage.setMeta({ lastDifficulty: { ...storage.meta.lastDifficulty, [def.id]: difficulty } });
    navigate({ name: 'play', gameId: def.id });
  }
  async function abandon() {
    setDialog(null);
    await storage.abandonSave(def, 'user');
    play(level);
  }

  return (
    <main class="setup">
      <div class="hero">
        <a class="round" href="#/" aria-label={t.back}><Icon name="back" /></a>
        <Cover def={def} />
      </div>
      <div class="page">
        <h1>{def.name[locale]}</h1>
        <p>{def.tagline[locale]}</p>
        <fieldset class="levels">
          <legend class="sr-only">{t.difficulty}</legend>
          {DIFFICULTIES.map((d) => {
            const best = storage.record(def.id, d).best;
            return (
              <label key={d} class="level">
                <input type="radio" name="level" value={d} checked={d === level} onChange={() => setLevel(d)} />
                <span class="level-name">
                  <DifficultyBadge difficulty={d} locale={locale} />
                  <small>{def.difficultyNotes[locale][d]}</small>
                </span>
                <span class="level-best">{best === null ? t.notPlayed : formatValue(def.metric, best, locale, 'unit')}</span>
                <span class="level-check"><Icon name="check" /></span>
              </label>
            );
          })}
        </fieldset>
        {save ? (
          <>
            <button type="button" class="btn btn-primary" onClick={() => play(save.difficulty)}>
              {`${t.resume} · ${t[save.difficulty]} · ${value}`}
            </button>
            <button type="button" class="btn btn-secondary" onClick={() => setDialog('abandon')}>{t.playNew}</button>
          </>
        ) : (
          <button type="button" class="btn btn-primary" onClick={() => play(level)}>{t.play}</button>
        )}
        <button type="button" class="btn btn-secondary" onClick={() => setDialog('help')}>
          <Icon name="help" />
          {t.howToPlay}
        </button>
      </div>
      {dialog === 'help' && <HelpView def={def} onClose={() => setDialog(null)} />}
      {dialog === 'abandon' && save && (
        <ConfirmDialog
          title={t.abandonTitle}
          body={abandonBody(def, t, save.difficulty, value)}
          confirm={t.abandonConfirm}
          danger
          onConfirm={() => void abandon()}
          onCancel={() => setDialog(null)}
        />
      )}
    </main>
  );
}
