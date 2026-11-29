import { z } from 'zod';
import { Htmlish, LatLng, Menu } from './primitives.ts';

/**
 * site.json — danh tính ứng dụng, menu, chân trang.
 * Nguồn: `core.slim.json` (name, name_en, ten), `html/body.readable.html` (cấu trúc menu),
 * `reference/data/hardcoded-constants.json` nếu có chuỗi liên quan.
 */

export const LienKet = z.object({
  nhan: z.string(),
  url: z.string(),
  /** 'noopener' + 'noreferrer' luôn thêm khi mở tab mới. */
  _blank: z.boolean().default(false),
});

export const SiteSchema = z.object({
  /** Tên ứng dụng hiển thị ở sidebar (core.name). */
  ten: Htmlish,
  /** Dòng phụ sidebar (core.name_en). */
  ten_en: z.string(),
  /** Tên hồ, hiện ở top bar và cổng hạ du (core.ten). */
  ten_ho: z.string(),
  /** Phiên bản hiển thị ở chân trang (core.ver). */
  phien_ban: z.string(),
  logo: z.object({
    duong_dan: z.string(),
    alt: z.string(),
    lien_ket: LienKet,
  }),
  menu: Menu,
  chan_trang: z.object({
    dong_chinh: z.string(),
    ghi_nguon: z.array(z.string()),
    /** Nhãn chip độ tin cậy, giữ nguyên văn bản gốc. */
    nhan_tin_cay: z.array(z.string()),
  }),
  /** Route mặc định khi mở site không có hash. */
  trang_mac_dinh: z.string().default('gioithieu'),
  /** Tiêu đề tab trình duyệt. */
  tieu_de_tab: z.string(),
});

export type SiteT = z.infer<typeof SiteSchema>;

export const SITE_DEFAULT: SiteT = {
  ten: 'Bản sao số song sinh hồ Hòa Trung',
  ten_en: 'HT-HydroTwin',
  ten_ho: 'Hồ Hòa Trung',
  phien_ban: '1.0-mau',
  logo: {
    duong_dan: './data/logo-tlu.png',
    alt: 'Trường Đại học Thủy lợi',
    lien_ket: { nhan: 'Trường Đại học Thủy lợi', url: 'https://tlu.edu.vn/', _blank: true },
  },
  menu: [
    {
      tieu_de: 'Tổng quan',
      muc: [{ id: 'gioithieu', nhan: 'Giới thiệu', duong_dan: 'gioithieu', icon: 'Info', an: false, con: [] }],
    },
    {
      tieu_de: 'Giám sát',
      muc: [
        {
          id: 'cong-trinh',
          nhan: 'Công trình',
          duong_dan: 'antoan',
          icon: 'Layers',
          an: false,
          con: [
            { id: 'webgis', nhan: 'WebGIS', duong_dan: 'webgis', icon: 'Map', an: false, con: [] },
            { id: 'dia-hinh-3d', nhan: 'Địa hình 3D', duong_dan: 'antoan', icon: 'Mountain', an: false, con: [] },
            { id: 'cong-trinh-3d', nhan: 'Công trình 3D', duong_dan: 'ct3d', icon: 'Box', an: false, con: [] },
          ],
        },
        {
          id: 'dieu-hanh',
          nhan: 'Điều hành',
          duong_dan: 'mucnuoc',
          icon: 'Gauge',
          an: false,
          con: [
            { id: 'dieu-tiet', nhan: 'Điều tiết hồ', duong_dan: 'mucnuoc', icon: 'Waves', an: false, con: [] },
            { id: 'mo-phong-lu', nhan: 'Mô phỏng lũ', duong_dan: 'mophonglu', icon: 'TrendingUp', an: false, con: [] },
          ],
        },
      ],
    },
    {
      tieu_de: 'Dữ liệu',
      muc: [
        { id: 'du-lieu', nhan: 'Dữ liệu & độ tin cậy', duong_dan: 'dulieu', icon: 'Table', an: false, con: [] },
        { id: 'so-mau-thuan', nhan: 'Sổ mâu thuẫn', duong_dan: 'so-mau-thuan', icon: 'AlertTriangle', an: false, con: [] },
      ],
    },
  ],
  chan_trang: {
    dong_chinh: 'Bản sao số song sinh hồ Hòa Trung · HT-HydroTwin',
    ghi_nguon: [],
    nhan_tin_cay: ['Thật', 'Mô phỏng', 'Minh họa', 'Chưa có'],
  },
  trang_mac_dinh: 'gioithieu',
  tieu_de_tab: 'HT-HydroTwin · Bản sao số song sinh hồ Hòa Trung',
};

export { LatLng };
