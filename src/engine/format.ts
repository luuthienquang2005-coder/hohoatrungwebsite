/**
 * format.ts — định dạng số kiểu Việt Nam, ĐÚNG như bản gốc (CLAUDE.md §1.8, §3.1).
 *
 * Hàm gốc tương ứng:
 *  - `vn(x, n)`   = x.toFixed(n).replace('.', ',')   — biểu đồ mực nước, Z~F~V, lũ (mặc định 2).
 *  - `f2(x)`      = dấu '+' khi ≥ 0, 2 số lẻ            — trang Giới thiệu.
 *  - `sgn(x)`     = dấu '+' khi ≥ 0, 2 số lẻ            — cùng khuôn.
 *  - `vnf(x, n)`  = toFixed(n) + dấu phẩy               — camera/địa hình.
 *  - hàng nghìn   = dấu chấm (toLocaleString('vi-VN')).
 *  - tọa độ       = X = Northing, Y = Easting, 2 chữ số lẻ.
 *
 * KHÔNG đổi cách làm tròn, KHÔNG dùng toLocaleString cho số cần khớp bản gốc
 * (Intl có thể đổi dấu hoặc nhóm khác nhau giữa môi trường).
 */

/** Số kiểu Việt Nam: dấu thập phân là dấu phẩy. Giữ đúng `toFixed`. */
export function vn(x: number, n = 2): string {
  return x.toFixed(n).replace('.', ',');
}

/** Như bản gốc `f2`/`sgn`: dấu '+' khi ≥ 0, 2 chữ số lẻ. */
export function sgn(x: number, n = 2): string {
  const s = x.toFixed(n).replace('.', ',');
  return (x >= 0 ? '+' : '') + s;
}

/** Alias rõ nghĩa cho trang Giới thiệu. */
export const f2 = sgn;

/** `vnf(x, n)` của bản gốc — cùng kết quả với `vn`, giữ tên để port dễ đối chiếu. */
export const vnf = vn;

/** Nhóm hàng nghìn bằng dấu chấm, phần thập phân bằng dấu phẩy. */
export function nhomNghin(x: number, n = 0): string {
  const s = Math.abs(x).toFixed(n);
  const [nguyenRaw = '0', le] = s.split('.');
  const nguyen = nguyenRaw.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dau = x < 0 ? '-' : '';
  return le ? `${dau}${nguyen},${le}` : `${dau}${nguyen}`;
}

/** Tọa độ VN-2000: X = Northing, Y = Easting (quy ước trắc địa Việt Nam), 2 số lẻ. */
export function toaDoVN2000(N: number, E: number): { X: string; Y: string } {
  return { X: vn(N, 2), Y: vn(E, 2) };
}

/** WGS84 hiển thị 6 số lẻ như bản gốc. */
export function latLng(lat: number, lon: number): string {
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}

/** Giờ dạng "N giờ MM phút" như bản gốc `hm(t)` của mô phỏng lũ. */
export function gioPhut(t: number): string {
  const m = Math.round(t * 60);
  const h = Math.floor(m / 60);
  const mm = ('0' + (m % 60)).slice(-2);
  return `${h} giờ ${mm} phút`;
}

/** Ngày dd/mm/yyyy từ 'YYYY-MM-DD'. */
export function ngayVN(iso: string): string {
  const [y = '', m = '', d = ''] = iso.split('-');
  return `${d}/${m}/${y}`;
}
