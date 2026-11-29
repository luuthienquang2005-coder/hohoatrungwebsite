import { z } from 'zod';

/**
 * Kiểu dùng chung cho mọi tài liệu nội dung.
 * CLAUDE.md §4.2: giá trị nào bản gốc lưu dạng chuỗi hiển thị thì giữ chuỗi;
 * giá trị dạng số giữ số + quy tắc định dạng. Không bịa số.
 */

/** Chuỗi có thể chứa <sub>/<sup>/<b>/<i>/<br> — lọc bằng DOMPurify khi hiển thị, không lọc ở đây. */
export const Htmlish = z.string().min(1);

/** Như Htmlish nhưng được phép rỗng (ví dụ ô ghi chú trống của bảng gốc). */
export const HtmlishHoacRong = z.string();

/** Một dòng "nhãn — giá trị (đơn vị) — ghi chú" của bảng thông số kiểu khung tên bản vẽ.
 *  Ô cuối (ghi chú) được phép rỗng — bản gốc có dòng ghi chú trống (vd "Năm xây dựng"). */
export const DongThongSo = z.tuple([Htmlish, Htmlish, HtmlishHoacRong]);
export const DongThongSo4 = z.tuple([Htmlish, Htmlish, Htmlish, HtmlishHoacRong]);
export const DongThongSo5 = z.tuple([Htmlish, Htmlish, Htmlish, Htmlish, HtmlishHoacRong]);

/**
 * Số liệu kèm nguồn. Bắt buộc mỗi chỗ hiển thị nói rõ con số lấy từ đâu
 * (CLAUDE.md §1.6) khi cùng đại lượng có nhiều nguồn.
 */
export const SoLieuCoNguon = z.object({
  gia_tri: z.union([z.number(), z.string()]),
  don_vi: z.string().default(''),
  nguon: z.string(),
  ghi_chu: z.string().default(''),
});

/** Tọa độ WGS84 [lat, lon]. */
export const LatLng = z.tuple([z.number(), z.number()]);

/** Một mục menu điều hướng. */
export interface MucMenuT {
  id: string;
  nhan: string;
  /** Đường dẫn hash không kèm '#/' — ví dụ 'gioithieu'. Mục cha dùng đường dẫn mặc định của nó. */
  duong_dan: string;
  /** Icon lucide-react (tên export), không dùng ký tự Unicode. */
  icon: string;
  /** Ẩn khỏi menu nhưng route vẫn mở được (ví dụ 'hadu' như bản gốc). */
  an: boolean;
  /** Mục con (như "Công trình" chứa WebGIS / Địa hình 3D / Công trình 3D). */
  con: MucMenuT[];
}

export const MucMenu: z.ZodType<MucMenuT> = z.lazy(() =>
  z.object({
    id: z.string(),
    nhan: Htmlish,
    duong_dan: z.string(),
    icon: z.string(),
    an: z.boolean().default(false),
    con: z.array(MucMenu).default([]),
  }),
);

export const NhomMenu = z.object({
  tieu_de: z.string(),
  muc: z.array(MucMenu),
});

export const Menu = z.array(NhomMenu);

/** Một mốc cao trình trong sổ đăng ký dùng chung. */
export const MocCaoTrinh = z.object({
  khoa: z.string(),
  ten: z.string(),
  ky_hieu: z.string().default(''),
  z: z.number(),
  nguon: z.string(),
});

/** Ghi đè có gắn mã xung đột, để hành vi y bản gốc tới khi chủ dự án quyết (CLAUDE.md §4.2). */
export const GhiDeCaoTrinh = z.object({
  gia_tri: z.number(),
  /** Mã D1–D11 nếu là điểm lệch; rỗng nếu là ghi đè thường. */
  conflict: z.string().default(''),
  ghi_chu: z.string().default(''),
});

export type SoLieuCoNguonT = z.infer<typeof SoLieuCoNguon>;
export type MenuT = z.infer<typeof Menu>;
export type NhomMenuT = z.infer<typeof NhomMenu>;
export type MocCaoTrinhT = z.infer<typeof MocCaoTrinh>;
export type GhiDeCaoTrinhT = z.infer<typeof GhiDeCaoTrinh>;
export type LatLngT = z.infer<typeof LatLng>;
