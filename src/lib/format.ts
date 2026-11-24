/**
 * Định dạng số liệu theo quy ước Việt Nam.
 *
 * Mọi số kỹ thuật trong giao diện đều đi qua đây để bảo đảm:
 *   - dấu phẩy thập phân (41,10 m) và dấu chấm phân cách nghìn (1.234,56)
 *   - số chữ số thập phân cố định → cột số thẳng hàng khi dùng tabular-nums
 *   - không bao giờ hiển thị "NaN" hay "undefined" ra giao diện
 */

/** Số hữu hạn? (loại NaN và ±Infinity) */
export function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Định dạng số thập phân kiểu Việt Nam, cố định `dp` chữ số. */
export function fmt(v: number | null | undefined, dp = 2): string {
  if (!isNum(v)) return "—";
  return v.toFixed(dp).replace(".", ",");
}

/** Định dạng số nguyên có phân cách nghìn. */
export function fmtInt(v: number | null | undefined): string {
  if (!isNum(v)) return "—";
  return Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Cao trình có dấu: +41,10 */
export function fmtSigned(v: number | null | undefined, dp = 2): string {
  if (!isNum(v)) return "—";
  const s = fmt(Math.abs(v), dp);
  return (v < 0 ? "−" : "+") + s;
}

/** Giá trị kèm đơn vị, ví dụ "41,10 m". */
export function fmtUnit(v: number | null | undefined, unit: string, dp = 2): string {
  if (!isNum(v)) return "—";
  return `${fmt(v, dp)}${unit ? " " + unit : ""}`;
}

/** Triệu m³ (10⁶ m³) — đơn vị dung tích chuẩn của hồ sơ. */
export function fmtMillionM3(m3: number | null | undefined, dp = 3): string {
  if (!isNum(m3)) return "—";
  return `${fmt(m3 / 1e6, dp)} tr.m³`;
}

/** Ngày ISO "1990-01-01" → "01/01/1990". */
export function fmtDateISO(iso: string | null | undefined): string {
  if (!iso || typeof iso !== "string") return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

/** Ngày ISO → "01/1990". */
export function fmtMonthYear(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m] = iso.split("-");
  return m && y ? `${m}/${y}` : iso;
}

/** Độ lệch có dấu, dùng cho bảng so sánh A/B. */
export function fmtDelta(v: number | null | undefined, dp = 2, unit = ""): string {
  if (!isNum(v)) return "—";
  const s = `${fmt(Math.abs(v), dp)}${unit ? " " + unit : ""}`;
  if (Math.abs(v) < Math.pow(10, -dp) / 2) return `0${unit ? " " + unit : ""}`;
  return (v > 0 ? "+" : "−") + s;
}

/** Rút gọn số lớn để ghi nhãn trục: 1234 → "1.234", 12500 → "12,5k". */
export function fmtAxis(v: number): string {
  const a = Math.abs(v);
  if (a >= 10000) return fmt(v / 1000, 0) + "k";
  if (a >= 1000) return fmtInt(v);
  if (a >= 10) return fmt(v, 0);
  if (a >= 1) return fmt(v, 1);
  return fmt(v, 2);
}

/**
 * Dấu thời gian ISO → "dd/mm/yyyy HH:MM" theo giờ địa phương.
 *
 * Dùng thay cho `toLocaleString()` trong component: máy chủ (SSR) và máy khách
 * có thể khác locale/múi giờ → lệch hydration. Hàm này chỉ đọc các thành phần
 * của chuỗi ISO và một Date duy nhất ở CẢ hai phía nên luôn khớp nhau.
 */
export function fmtDateTimeISO(iso: string | null | undefined): string {
  if (!iso || typeof iso !== "string") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p2 = (n: number) => String(n).padStart(2, "0");
  // Dùng UTC: máy chủ và máy khách có thể khác múi giờ → phải cùng một kết quả.
  return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} UTC`;
}
