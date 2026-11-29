/**
 * gunzip.ts — giải nén gzip bằng `DecompressionStream` (gốc, không thư viện).
 *
 * Bản gốc: `new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()`.
 * Giữ đúng đường đó để kết quả byte-for-byte y hệt; `fflate` chỉ là đường dự phòng khi trình duyệt
 * thiếu `DecompressionStream` (CLAUDE.md §3 "Giải nén").
 */

/** Giải nén một buffer gzip → Uint8Array. Ném lỗi nếu dữ liệu hỏng. */
export async function gunzip(src: Uint8Array): Promise<Uint8Array> {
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
