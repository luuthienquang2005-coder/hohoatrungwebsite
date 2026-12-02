/**
 * chup-anh.ts — đăng ký hàm chụp 4K của màn đang mở.
 *
 * Mỗi màn 3D tự biết cách kết xuất ảnh 4K của mình (`TerrainViewer.chup4k`, `BimViewer.chup4k`);
 * khung trình chiếu chỉ cần gọi hàm đã đăng ký khi chụp cảnh. Màn không đăng ký (Giới thiệu,
 * WebGIS, Dữ liệu…) dùng phương án dự phòng: chụp canvas nếu có, không thì bỏ qua và báo trạng thái.
 */

type HamChup = () => Promise<Blob | null>;

let dangKy: HamChup | null = null;

/** Đăng ký hàm chụp 4K cho màn hiện tại; trả về hàm hủy đăng ký. */
export function dangKyChup4k(fn: HamChup): () => void {
  dangKy = fn;
  return () => {
    if (dangKy === fn) dangKy = null;
  };
}

/**
 * Chụp cảnh hiện tại ở ảnh 4K:
 *  - màn 3D: gọi hàm chụp 4K của viewer (đúng kích thước 3840 px, có chú thích);
 *  - màn khác: phóng canvas hiện có (nếu có) lên 3840 px, hoặc trả `null`.
 */
export async function chupCanh4k(chuThich: string): Promise<Blob | null> {
  if (dangKy) {
    try {
      const b = await dangKy();
      if (b) return b;
    } catch {
      /* rơi xuống phương án dự phòng */
    }
  }
  const cv = document.querySelector<HTMLCanvasElement>('main canvas');
  if (!cv || !cv.width || !cv.height) return null;
  const W = 3840;
  const H = Math.round((cv.height / cv.width) * W);
  const o = document.createElement('canvas');
  o.width = W;
  o.height = H;
  const g = o.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#0b1622';
  g.fillRect(0, 0, W, H);
  g.drawImage(cv, 0, 0, W, H);
  if (chuThich) {
    g.font = '600 40px "Be Vietnam Pro", system-ui, "Segoe UI", sans-serif';
    const tw = g.measureText(chuThich).width;
    g.fillStyle = 'rgba(10,16,24,.55)';
    g.fillRect(36, H - 96, tw + 48, 64);
    g.fillStyle = '#fff';
    g.fillText(chuThich, 60, H - 50);
  }
  return await new Promise<Blob | null>((res) => o.toBlob((b) => res(b), 'image/png'));
}
