import { currentPlatform } from '../core/platform';
import type { EndSummary } from '../core/records';
import type { Difficulty, GameDefinition } from '../core/types';
import { formatValue } from '../i18n';
import { DifficultyBadge } from '../ui/DifficultyBadge';
import { InstallHint } from './InstallHint';
import { UpdatePrompt } from './OfflineStatus';
import { Sheet } from './PauseMenu';
import { useStorage, useText } from './services';

export function ResultSheet(p: {
  def: GameDefinition; level: Difficulty; summary: EndSummary;
  onAgain(): void; onChangeLevel(): void; onHome(): void;
}) {
  const storage = useStorage();
  const { t, locale } = useText();
  const { outcome, value, isNewBest, previousBest, record } = p.summary;
  const format = (n: number) => formatValue(p.def.metric, n, locale, 'unit');
  const { standalone, inApp } = currentPlatform();
  return (
    <Sheet class="result" describedBy="result-body">
      <h2 id="sheet-title">{t[outcome]}</h2>
      <div id="result-body">
        {(p.def.metric !== 'timeMs' || outcome === 'won') && (
          <p class="result-value" data-testid="result-value">{format(value)}</p>
        )}
        <p><DifficultyBadge difficulty={p.level} locale={locale} /></p>
        {isNewBest && <p><span class="new-best">{t.newBest}</span></p>}
        {previousBest !== null && <p>{`${isNewBest ? t.previousBest : t.best}: ${format(previousBest)}`}</p>}
        <p>{`${t.gamesPlayed}: ${record.plays}`}</p>
        {!storage.available && <p class="warning">{t.storageOff}</p>}
      </div>
      <button type="button" class="btn btn-primary" onClick={p.onAgain}>{t.playAgain}</button>
      <button type="button" class="btn btn-secondary" onClick={p.onChangeLevel}>{t.changeLevel}</button>
      <button type="button" class="btn btn-secondary" onClick={p.onHome}>{t.home}</button>
      {!standalone && !inApp && !storage.meta.installHintDismissed && (
        <InstallHint onSkip={() => void storage.setMeta({ installHintDismissed: true })} />
      )}
      {/* Rời /choi trước khi tải lại, nếu không ván mới tự bắt đầu. */}
      <UpdatePrompt before={p.onChangeLevel} />
    </Sheet>
  );
}
