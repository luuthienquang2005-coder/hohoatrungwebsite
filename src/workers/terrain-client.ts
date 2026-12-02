/**
 * terrain-client.ts — client promise cho `terrain.worker.ts` (luồng chính).
 *
 * Worker là một máy trạng thái đơn luồng: mỗi yêu cầu có `id`, kết quả trả về cùng `id`.
 * Lớp này chỉ làm ba việc: phát id, nhớ promise đang chờ, và hủy sạch khi rời màn.
 * Mọi phép tính nằm ở `EngineService` (`src/workers/engine-service.ts`), không nằm ở đây.
 *
 * `superseded` là kết quả HỢP LỆ của yêu cầu cũ bị yêu cầu mới hơn lấn (kéo thanh trượt),
 * promise trả `null` để nơi gọi bỏ qua — KHÔNG phải lỗi.
 */
import type { EngineRequest, EngineResponse } from '../workers/engine-service.ts';
import TerrainWorker from '../workers/terrain.worker.ts?worker&inline';

/** `EngineRequest` không có `id` — id do client cấp. */
type BoId<T> = T extends unknown ? Omit<T, 'id'> : never;
export type YeuCauWorker = BoId<EngineRequest>;

/** Kết quả superseded được trả về `null` (xem ghi chú ở đầu file). */
export type KetQuaWorker<R extends EngineResponse> = R | null;

export class TerrainClient {
  private worker: Worker | null = null;
  private idTiep = 1;
  private dangCho = new Map<number, (res: EngineResponse) => void>();

  private get w(): Worker {
    if (this.worker) return this.worker;
    /* `?worker&inline`: Vite đóng gói mã worker vào chính bundle và tạo Blob URL lúc chạy —
       cần cho bản offline 1 tệp (không có tệp .js phụ bên cạnh HTML). */
    const w = new TerrainWorker();
    w.addEventListener('message', (ev: MessageEvent<EngineResponse>) => {
      const cb = this.dangCho.get(ev.data.id);
      if (!cb) return;
      this.dangCho.delete(ev.data.id);
      cb(ev.data);
    });
    w.addEventListener('error', (ev: ErrorEvent) => {
      for (const cb of this.dangCho.values()) cb({ type: 'error', id: -1, message: ev.message || 'Worker lỗi' });
      this.dangCho.clear();
    });
    this.worker = w;
    return w;
  }

  /** Gửi một yêu cầu; `transfer` dùng cho buffer giải nén (không sao chép byte). */
  gui<R extends EngineResponse>(req: YeuCauWorker, transfer: Transferable[] = []): Promise<KetQuaWorker<R>> {
    const id = this.idTiep++;
    return new Promise<KetQuaWorker<R>>((resolve) => {
      this.dangCho.set(id, (res) => resolve(res.type === 'superseded' ? null : (res as R)));
      try {
        this.w.postMessage({ ...req, id }, transfer);
      } catch (err) {
        const cb = this.dangCho.get(id);
        this.dangCho.delete(id);
        cb?.({ type: 'error', id, message: String(err) });
      }
    });
  }

  /** Hủy worker + mọi promise đang chờ (gọi khi rời màn). */
  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const cb of this.dangCho.values()) cb({ type: 'superseded', id: -1 });
    this.dangCho.clear();
  }
}
