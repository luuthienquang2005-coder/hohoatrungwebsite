/**
 * nhung.ts — kho dữ liệu nhúng cho bản offline 1 tệp (giai đoạn 11.1).
 *
 * Bản online/`file://` thường đọc `content/*.json` và `public/data/*` bằng `fetch`. Bản **offline
 * 1 tệp** không có tệp phụ, nên lúc build một plugin Vite sinh ra module ảo
 * `virtual:ht-nhung` chứa toàn bộ nội dung + dữ liệu dưới dạng chuỗi base64; module này đăng ký
 * chúng vào đây và `dataUrl()`/`contentUrl()` trả URL `blob:`/`data:` tương ứng.
 *
 * Ở bản thường, `virtual:ht-nhung` là module rỗng — không tốn byte nào.
 */

export interface KhoNhung {
  /** `content/<tên>` → nội dung JSON thô (chuỗi). */
  content: Record<string, string>;
  /** `data/<đường dẫn>` → base64 của tệp. */
  data: Record<string, string>;
  /** Kiểu MIME cho từng đường dẫn dữ liệu (để `blob:` đúng loại). */
  mime: Record<string, string>;
}

let kho: KhoNhung | null = null;
const blobUrl = new Map<string, string>();

export function datKhoNhung(k: KhoNhung): void {
  kho = k;
}

/** Bản build offline có kho nhúng hay không. */
export function coNhung(): boolean {
  return kho != null;
}

/** Nội dung JSON đã nhúng cho một tài liệu, hoặc `null`. */
export function noiDungNhung(ten: string): string | null {
  return kho?.content[ten] ?? null;
}

/**
 * URL dùng được cho một đường dẫn dữ liệu: `blob:` khi đã nhúng, `null` khi không có
 * (nơi gọi dùng `dataUrl()` như thường).
 */
export function urlDuLieuNhung(rel: string): string | null {
  if (!kho) return null;
  const khoa = rel.replace(/^\.\//, '');
  const b64 = kho.data[khoa];
  if (!b64) return null;
  const da = blobUrl.get(khoa);
  if (da) return da;
  const bytes = base64RaBytes(b64);
  const mime = kho.mime[khoa] ?? 'application/octet-stream';
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
  blobUrl.set(khoa, url);
  return url;
}

/** Giải base64 → `Uint8Array` (không dùng `atob` để chạy được cả khi chuỗi lớn). */
function base64RaBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const ra = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) ra[i] = s.charCodeAt(i);
  return ra;
}
