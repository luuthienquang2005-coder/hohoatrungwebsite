/**
 * gunzip.ts — giải nén gzip bằng `DecompressionStream` (gốc, không thư viện).
 *
 * Bản gốc: `new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()`.
 * Giữ đúng đường đó để kết quả byte-for-byte y hệt; `fflate` chỉ là đường dự phòng khi trình duyệt
 * thiếu `DecompressionStream` (CLAUDE.md §3 "Giải nén").
 */

/** Ba byte đầu của mọi luồng gzip đúng chuẩn (`ID1 = 0x1f`, `ID2 = 0x8b`, `CM = 8` = deflate). */
function laGzip(src: Uint8Array): boolean {
  return src.length >= 3 && src[0] === 0x1f && src[1] === 0x8b && src[2] === 0x08;
}

/** Giải nén một buffer gzip → Uint8Array. Ném lỗi nếu dữ liệu hỏng. */
export async function gunzip(src: Uint8Array): Promise<Uint8Array> {
  // Máy chủ tĩnh (Vite dev, nginx với `gzip_static`, CDN…) thường gắn `Content-Encoding: gzip`
  // cho file tên `*.gz`, nên trình duyệt đã giải nén xong trước khi tới đây. Nhận diện bằng
  // magic header để không giải nén lần hai — dữ liệu gốc vẫn nguyên byte, chỉ khác lớp vận chuyển.
  if (!laGzip(src)) return src;
  if (typeof DecompressionStream === 'function') {
    const stream = new Blob([src as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  const { gunzipSync } = await import('fflate');
  return gunzipSync(src);
}

/** Trình duyệt có `DecompressionStream` không (để chọn đường dự phòng ở UI). */
export function hasDecompressionStream(): boolean {
  return typeof DecompressionStream === 'function';
}
