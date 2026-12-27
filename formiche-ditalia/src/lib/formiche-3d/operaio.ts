/** Web worker: calcola un modello e lo spedisce alla pagina senza copiare gli array grandi. */
import { prepara, type ModelKey } from './prepara';

self.onmessage = (e: MessageEvent<{ key: ModelKey; quality: number }>) => {
  const data = prepara(e.data.key, e.data.quality);
  const { pos, nor, col, scu, dir, ao, rug, idx, idxF, owner } = data;
  self.postMessage({ key: e.data.key, data }, { transfer: [pos, nor, col, scu, dir, ao, rug, idx, idxF, owner].map((a) => a.buffer) });
};
