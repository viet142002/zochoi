import type { GameModule } from '../../core/types';
import { en } from './en';
import { createTowerScene } from './scene';
import './style.css';
import { vi } from './vi';

export const gameModule: GameModule = {
  mount: async (el, ctx) => createTowerScene(el, ctx, { vi, en }[ctx.locale]),
};
