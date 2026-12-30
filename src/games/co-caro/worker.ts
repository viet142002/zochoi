import { createRng } from '../../core/rng';
import { chooseMove } from './engine';
import type { MachineReply, MachineRequest } from './machine';

self.onmessage = (e: MessageEvent<MachineRequest>) => {
  const rng = createRng(e.data.rng);
  const cell = chooseMove(e.data.moves, e.data.params, rng);
  self.postMessage({ cell, rng: rng.state() } satisfies MachineReply);
};
