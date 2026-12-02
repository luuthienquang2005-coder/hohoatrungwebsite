import { create } from 'zustand';

/**
 * trinh-chieu.ts — trạng thái chế độ trình chiếu (CLAUDE.md §6.1).
 *
 * Chỉ giữ vị trí cảnh hiện tại và các cờ giao diện; việc đọc kịch bản, nạp trước dữ liệu
 * và chuyển màn nằm ở component `TrinhChieu`.
 */

interface TrinhChieuState {
  /** Đang bật chế độ trình chiếu. */
  bat: boolean;
  /** Chỉ số cảnh đang chiếu trong kịch bản. */
  i: number;
  /** Màn đen (phím B) — tắt tạm hình trong khi vẫn giữ chế độ trình chiếu. */
  den: boolean;
  /** Tạm dừng đồng hồ tự chuyển cảnh. */
  dung: boolean;
  /** Bảng phím tắt (phím ?). */
  phim: boolean;
  /** Đã nạp trước xong kịch bản. */
  sanSang: boolean;
  /** Tiến độ nạp trước 0..1. */
  tienDo: number;
  batDau: () => void;
  thoat: () => void;
  datCanh: (i: number) => void;
  setDen: (v: boolean) => void;
  setDung: (v: boolean) => void;
  setPhim: (v: boolean) => void;
  setSanSang: (v: boolean, tienDo?: number) => void;
}

export const useTrinhChieu = create<TrinhChieuState>((set) => ({
  bat: false,
  i: 0,
  den: false,
  dung: false,
  phim: false,
  sanSang: false,
  tienDo: 0,
  batDau: () => set({ bat: true, i: 0, den: false, dung: false, phim: false }),
  thoat: () => set({ bat: false, den: false, phim: false }),
  datCanh: (i) => set({ i, den: false }),
  setDen: (v) => set({ den: v }),
  setDung: (v) => set({ dung: v }),
  setPhim: (v) => set({ phim: v }),
  setSanSang: (v, tienDo) => set((s) => ({ sanSang: v, tienDo: tienDo ?? s.tienDo })),
}));
