import type { GameContext, GameDefinition, GameInstance, GameModule } from '../types';

export interface FakeInstance extends GameInstance {
  calls: string[];
  ctx: GameContext;
  el: HTMLElement;
  state: unknown;
}

export function fakeGame(overrides: Partial<GameDefinition> = {}) {
  const instances: FakeInstance[] = [];
  const module: GameModule = {
    async mount(el, ctx) {
      const instance: FakeInstance = {
        calls: [],
        ctx,
        el,
        state: ctx.savedState ?? null,
        getState: () => instance.state,
        pause: () => void instance.calls.push('pause'),
        resume: () => void instance.calls.push('resume'),
        destroy: () => void instance.calls.push('destroy'),
      };
      instances.push(instance);
      el.append(document.createElement('div'));
      await game.gate;
      return instance;
    },
  };
  const def: GameDefinition = {
    id: 'fake',
    kind: '2d',
    name: { vi: 'Giả', en: 'Fake' },
    tagline: { vi: '', en: '' },
    difficultyNotes: { vi: { easy: '', medium: '', hard: '' }, en: { easy: '', medium: '', hard: '' } },
    cover: '',
    coverColor: '#FFC53D',
    metric: 'score',
    better: 'higher',
    realtime: false,
    scoreDisplay: 'bar',
    saveVersion: 1,
    onAbandon: 'record',
    loadHelp: () => Promise.reject(new Error('fake: không có hướng dẫn')),
    load: async () => module,
    ...overrides,
  };
  const game = {
    def,
    module,
    instances,
    /** mount() chờ Promise này trước khi trả instance. */
    gate: undefined as Promise<unknown> | undefined,
    get last(): FakeInstance {
      return instances[instances.length - 1]!;
    },
  };
  return game;
}
