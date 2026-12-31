import type { GameModule } from '../../core/types';
import './style.css';
import { createView } from './view';

export const gameModule: GameModule = {
  mount: async (el, ctx) => createView(el, ctx),
};
