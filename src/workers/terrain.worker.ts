/// <reference lib="webworker" />
/**
 * terrain.worker.ts — Web Worker chạy giải nén + loang nước + cắt mặt cắt bằng engine.
 *
 * Chỉ là lớp mỏng: nhận `EngineRequest` qua `postMessage`, gọi `EngineService`, trả
 * `EngineResponse`. Mọi phép tính nằm ở `src/engine/` (thuần, test được trong Node).
 *
 * "Hủy tác vụ cũ": `EngineService.markLatest` — kéo thanh trượt liên tục thì kết quả của yêu
 * cầu cũ trả `superseded` để UI bỏ qua; lưới đã giải mã giữ trong bộ nhớ nên không giải nén lại.
 */
import { EngineService, type EngineRequest, type EngineResponse } from './engine-service.ts';

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const service = new EngineService();

/** Gửi kèm `transfer` cho mask/boxes/mảng lớn (tránh sao chép). */
function reply(res: EngineResponse, transfer: Transferable[] = []): void {
  ctx.postMessage(res, transfer);
}

ctx.addEventListener('message', (ev: MessageEvent<EngineRequest>) => {
  const req = ev.data;
  switch (req.type) {
    case 'load-terrain':
      void service.loadTerrain(req).then((res) => {
        if (res.type === 'loaded') {
          const p = res.payload;
          reply(res, [p.z.buffer, p.src.buffer, p.ho.buffer, p.hs.buffer]);
        } else reply(res);
      });
      break;
    case 'flood': {
      const res = service.flood(req);
      if (res.type === 'flooded' && (res.mask || res.tex)) {
        const transfer: Transferable[] = [];
        if (res.mask) transfer.push(res.mask.buffer);
        if (res.tex) transfer.push(res.tex.buffer);
        reply(res, transfer);
      } else reply(res);
      break;
    }
    case 'load-bim':
      void service.loadBim(req).then((res) => {
        if (res.type === 'bim-loaded') reply(res, [res.boxes.buffer, res.vertices.buffer, res.TE.buffer]);
        else reply(res);
      });
      break;
    case 'cut': {
      const res = service.cut(req);
      if (res.type === 'cut') {
        // Các mảng của kết quả cắt đều dựng mới trong lần gọi này — transfer để khỏi chép.
        const transfer: Transferable[] = [res.env.buffer];
        for (const p of res.cut.polys) transfer.push(p.s.buffer);
        if (res.water) transfer.push(res.water.bot.buffer, res.water.wet.buffer);
        reply(res, transfer);
      } else reply(res);
      break;
    }
    case 'profile': {
      const res = service.profile(req);
      if (res.type === 'profile') {
        const transfer: Transferable[] = [res.wet.buffer];
        for (const s of res.series) transfer.push(s.z.buffer);
        reply(res, transfer);
      } else reply(res);
      break;
    }
    default:
      reply({ type: 'error', id: -1, message: 'Yêu cầu không hợp lệ' });
  }
});
