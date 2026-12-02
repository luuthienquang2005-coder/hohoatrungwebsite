/**
 * content-registry.ts — ánh xạ tài liệu nội dung → file JSON + schema zod.
 *
 * Nguồn dữ liệu runtime: site đọc `content/*.json` (đã xuất bản). Ở môi trường dev,
 * Vite phục vụ chúng từ thư mục gốc `content/`; bản build chép vào `dist/content/`.
 * Dữ liệu nặng nằm ở `public/data/` và tải theo màn.
 */

import {
  CaoTrinhSchema,
  CongTrinh3dSchema,
  DiaHinhSchema,
  DieuTietSchema,
  DuLieuSchema,
  GioiThieuSchema,
  HaDuSchema,
  MoPhongLuSchema,
  MucNuocSchema,
  SiteSchema,
  SoMauThuanSchema,
  TrinhChieuSchema,
  UiSchema,
  WebgisSchema,
} from '@shared/index.ts';
import type { z } from 'zod';
import { urlDuLieuNhung } from './nhung.ts';

export const CONTENT_DOCS = {
  site: { file: 'site.json', schema: SiteSchema },
  ui: { file: 'ui.json', schema: UiSchema },
  'cao-trinh': { file: 'cao-trinh.json', schema: CaoTrinhSchema },
  'gioi-thieu': { file: 'gioi-thieu.json', schema: GioiThieuSchema },
  'dieu-tiet': { file: 'dieu-tiet.json', schema: DieuTietSchema },
  'muc-nuoc': { file: 'muc-nuoc.json', schema: MucNuocSchema },
  'mo-phong-lu': { file: 'mo-phong-lu.json', schema: MoPhongLuSchema },
  'dia-hinh': { file: 'dia-hinh.json', schema: DiaHinhSchema },
  'cong-trinh-3d': { file: 'cong-trinh-3d.json', schema: CongTrinh3dSchema },
  webgis: { file: 'webgis.json', schema: WebgisSchema },
  'du-lieu': { file: 'du-lieu.json', schema: DuLieuSchema },
  'so-mau-thuan': { file: 'so-mau-thuan.json', schema: SoMauThuanSchema },
  'ha-du': { file: 'ha-du.json', schema: HaDuSchema },
  'trinh-chieu': { file: 'trinh-chieu.json', schema: TrinhChieuSchema },
} as const;

export type ContentKey = keyof typeof CONTENT_DOCS;

export type ContentTypes = {
  [K in ContentKey]: z.infer<(typeof CONTENT_DOCS)[K]['schema']>;
};

/** Thư mục gốc chứa content/ — Vite base './' nên dùng URL tương đối của trang. */
export function contentUrl(key: ContentKey): string {
  return `./content/${CONTENT_DOCS[key].file}`;
}

/** Tên tệp nội dung (`site.json`…) — dùng để tra kho nhúng của bản offline. */
export function contentFile(key: ContentKey): string {
  return CONTENT_DOCS[key].file;
}

/**
 * Thư mục dữ liệu nặng.
 *
 * `rel` trong nội dung đã ở dạng `./data/<tên>` — tương đối với document (index.html),
 * đúng cả khi chạy dev lẫn bản build `base: './'` / mở bằng `file://`.
 * Không ghép `../public/`: thư mục `public/` chỉ tồn tại lúc dev, không có trong `dist/`.
 */
export function dataUrl(rel: string): string {
  /* Bản offline 1 tệp: dữ liệu đã nhúng sẵn → trả `blob:` thay vì đường dẫn tệp. */
  const nhung = urlDuLieuNhung(rel);
  if (nhung) return nhung;
  return new URL(rel.replace(/^\.\//, ''), document.baseURI).toString();
}
