import type { EngineParams } from './engine';
import EngineWorker from './worker?worker&inline';

export interface MachineRequest { moves: number[]; params: EngineParams; rng: number }
export interface MachineReply { cell: number; rng: number } // rng: trạng thái sau khi tính
export interface Machine { ask(request: MachineRequest): void; stop(): void }

export function createMachine(o: { onReply(reply: MachineReply): void; onError(error: unknown): void }): Machine {
  let worker: Worker | undefined;
  let busy = false;

  function stop() {
    if (worker) {
      worker.onmessage = worker.onerror = null;
      worker.terminate();
      worker = undefined;
    }
    busy = false;
  }

  function start(): Worker {
    // Inline: file worker riêng bị xóa khỏi cache khi web cập nhật, còn tab đang chơi vẫn cần tạo worker mới.
    const next = new EngineWorker();
    // Sự kiện của worker đã bị stop() có thể còn trong hàng đợi.
    next.onmessage = (e: MessageEvent<MachineReply>) => {
      if (worker !== next) return;
      busy = false;
      o.onReply(e.data);
    };
    next.onerror = (e) => {
      if (worker !== next) return;
      stop();
      o.onError(e);
    };
    return next;
  }

  return {
    ask(request) {
      if (busy) return;
      worker ??= start();
      busy = true;
      worker.postMessage(request);
    },
    stop,
  };
}
