/**
 * routes.ts — danh sách màn, giữ ĐÚNG tên hash cũ của bản gốc (CLAUDE.md §3).
 *
 * Bản gốc dùng hash phẳng `#gioithieu`; bản mới dùng HashRouter `#/gioithieu`, đồng thời
 * chuyển hướng tự động `#gioithieu` → `#/gioithieu` và bí danh `#congtrinh` → `#/antoan`.
 */

export interface Man {
  /** Khoá route (dùng trong URL). */
  id: string;
  /** Tiêu đề hiện ở top bar. */
  ten: string;
  /** Page component — tải lười. */
  load: () => Promise<{ default: React.ComponentType }>;
  /** Có nằm trong nhóm "Công trình" ở top bar (đổi nhanh 3D/Bản đồ). */
  nhom?: string;
}

export const MAN: Man[] = [
  { id: 'gioithieu', ten: 'Giới thiệu', load: () => import('../pages/gioi-thieu.tsx') },
  { id: 'webgis', ten: 'WebGIS', load: () => import('../pages/webgis.tsx'), nhom: 'cong-trinh' },
  { id: 'antoan', ten: 'Địa hình 3D', load: () => import('../pages/dia-hinh-3d.tsx'), nhom: 'cong-trinh' },
  { id: 'ct3d', ten: 'Công trình 3D', load: () => import('../pages/cong-trinh-3d.tsx'), nhom: 'cong-trinh' },
  { id: 'mucnuoc', ten: 'Điều tiết hồ', load: () => import('../pages/dieu-tiet.tsx'), nhom: 'dieu-hanh' },
  { id: 'mophonglu', ten: 'Mô phỏng lũ', load: () => import('../pages/mo-phong-lu.tsx'), nhom: 'dieu-hanh' },
  { id: 'dulieu', ten: 'Dữ liệu & độ tin cậy', load: () => import('../pages/du-lieu.tsx') },
  { id: 'hadu', ten: 'Cổng hạ du', load: () => import('../pages/ha-du.tsx') },
  { id: 'so-mau-thuan', ten: 'Sổ mâu thuẫn', load: () => import('../pages/so-mau-thuan.tsx') },
];

/** Bí danh hash cũ → route mới. */
export const BI_DANH: Record<string, string> = {
  congtrinh: 'antoan',
  dieuhanh: 'mucnuoc',
  'so-mau-thuan': 'so-mau-thuan',
};

export const MAN_MAP = new Map(MAN.map((m) => [m.id, m]));
