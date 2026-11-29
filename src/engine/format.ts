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

/**
 * `f1(x)` của khối `start()` (mã ngủ): làm tròn 1 số lẻ rồi mới định dạng.
 * Bản gốc: `f1 = function(x){return (Math.round(x*10)/10).toFixed(1);}` — KHÁC `vn(x,1)` ở
 * cách làm tròn (Math.round trước, toFixed sau). Giữ nguyên văn, kèm quy đổi dấu phẩy.
 * (Nhánh đang chạy dùng nó ở bảng lý trình cọc / mặt cắt — chưa nối trong bản mẫu trống.)
 */
export function f1(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
}

/**
 * `f2` của khối `start()` (mã ngủ, dòng 8 của `03-app-main.js`):
 *   `f2 = function(x){return (Math.round(x*100)/100).toFixed(2);}`
 *   `m2 = function(x){return vn(f2(x));}`  → đổi dấu chấm sang phẩy
 *   `sgn = function(x){return (x>=0?'+':'')+m2(x);}`
 * Tức dấu '+' dựa trên x GỐC, còn giá trị đã `Math.round` trước `toFixed` (làm tròn HAI bước).
 * Trang Giới thiệu đang chạy KHÔNG dùng hàm này — nó tự định nghĩa `f2` một bước (xem `sgn`).
 */
export function f2Goc(x: number): string {
  return (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
}

/** `sgn(x)` của khối `start()` (mã ngủ): dấu '+' khi x ≥ 0 (theo x gốc), giá trị qua `f2Goc`. */
export function sgnGoc(x: number): string {
  return (x >= 0 ? '+' : '') + f2Goc(x);
}

/**
 * `f2`/`sgn` của nhánh đang chạy (`blank()`, dòng ~1810): dấu '+' khi x ≥ 0, rồi `toFixed(2)`
 * một bước. Đây là hàm trang Giới thiệu dùng thật.
 */
export function sgn(x: number, n = 2): string {
  const s = x.toFixed(n).replace('.', ',');
  return (x >= 0 ? '+' : '') + s;
}

/** Alias rõ nghĩa cho trang Giới thiệu (giữ tên `f2` như bản gốc). */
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
