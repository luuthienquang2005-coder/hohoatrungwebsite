import { create } from 'zustand';

/**
 * muc-nuoc.ts — mực nước hồ đang xem, dùng chung giữa các màn (CLAUDE.md §6.4).
 *
 * Giai đoạn 4 mới nối màn Điều tiết hồ; màn Địa hình 3D / Công trình 3D sẽ đọc cùng store
 * ở giai đoạn 5–6. Store KHÔNG tự quyết định giá trị mặc định: trang khởi tạo bằng
 * `content/dieu-tiet.json → thanh_truot.value` rồi ghi vào đây. Mỗi màn vẫn tính F/W theo
 * phương pháp của mình và ghi rõ nguồn.
 */

interface MucNuocState {
  /** Mực nước đang xem (m); `null` = chưa có màn nào đặt. */
  z: number | null;
  setZ: (z: number) => void;
}

export const useMucNuoc = create<MucNuocState>((set) => ({
  z: null,
  setZ: (z) => set({ z }),
}));

/** Khoá lưu lựa chọn trên máy người xem (chỉ là tiện ích, đọc/ghi đều bọc lỗi). */
export const KHOA = {
  z: 'ht-muc-nuoc-z',
  bangZfv: 'ht-muc-nuoc-bang-zfv',
  nam: 'ht-muc-nuoc-nam',
  cheDo: 'ht-muc-nuoc-che-do',
  tranLu: 'ht-mo-phong-lu-tran',
} as const;

/** Đọc số đã lưu; trả `null` khi không có/không hợp lệ/trình duyệt chặn. */
export function docSo(key: string, min: number, max: number): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return null;
    const v = Number(raw);
    return Number.isFinite(v) && v >= min && v <= max ? v : null;
  } catch {
    return null;
  }
}

/** Đọc chuỗi đã lưu nếu thuộc danh sách cho phép. */
export function docChu(key: string, choPhep: readonly string[]): string | null {
  try {
    const v = localStorage.getItem(key);
    return v != null && choPhep.includes(v) ? v : null;
  } catch {
    return null;
  }
}

/** Ghi lựa chọn; lỗi (chế độ riêng tư, chặn lưu trữ) thì bỏ qua. */
export function luu(key: string, value: string | number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* chỉ có hiệu lực trong phiên */
  }
}
