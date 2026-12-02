/**
 * bang-so.ts — trình sửa bảng số bằng CSV (bước 10.4), phần THUẦN (không React, không DOM).
 *
 * Ba bảng được hỗ trợ, mỗi bảng một kiểu dòng:
 *  - `zfv`    — quan hệ Z~F~V: [Z (m), F (km²), V (triệu m³)]; Z và V phải tăng dần, F ≥ 0.
 *  - `flood`  — đường quá trình lũ: [t (giờ), Q (m³/s)]; t phải tăng dần.
 *  - `mucnuoc`— mực nước thực đo theo năm: một dòng = một năm, mỗi cột = một ngày trong năm;
 *               ô trống = ngày thiếu (không phải 0).
 *
 * CSV: dấu phân cách `;` (tiếng Việt dùng dấu phẩy thập phân), BOM UTF-8 khi xuất để Excel mở đúng,
 * dòng đầu là tiêu đề. `phanTichCsv` chấp nhận cả `,` phân cách khi tệp không có `;`.
 *
 * KIỂM TRA là **cảnh báo**, không tự sửa số (CLAUDE.md §9: "cảnh báo chứ không tự sửa").
 */

export type LoaiBang = 'zfv' | 'flood' | 'mucnuoc';

export interface KetQuaCsv {
  /** Dòng đã đọc; `null` = ô trống/không đọc được. */
  dong: Array<Array<number | null>>;
  /** Lỗi cấu trúc khiến không dùng được tệp. */
  loi: string[];
}

/** Đọc số kiểu Việt Nam (phẩy thập phân, chấp nhận cả dấu chấm). */
export function docSo(o: string): number | null {
  const t = o.trim().replace(/\s/g, '');
  if (t === '') return null;
  const v = Number(t.replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

/** Tách CSV → mảng dòng (đã bỏ tiêu đề nếu có). */
export function phanTichCsv(text: string): KetQuaCsv {
  const loi: string[] = [];
  const tho = text.replace(new RegExp('^' + String.fromCharCode(0xfeff)), '').replace(/\r\n?/g, '\n').split('\n');
  const khongRong = tho.filter((l) => l.trim() !== '');
  if (!khongRong.length) return { dong: [], loi: ['Tệp rỗng'] };

  const dongDau = khongRong[0] as string;
  const phanCach = dongDau.includes(';') ? ';' : dongDau.includes('\t') ? '\t' : ',';
  /* Dòng đầu là tiêu đề nếu ô đầu không phải số. */
  const coTieuDe = docSo(dongDau.split(phanCach)[0] ?? '') == null;
  const than = coTieuDe ? khongRong.slice(1) : khongRong;

  const dong: Array<Array<number | null>> = [];
  than.forEach((l, i) => {
    const o = l.split(phanCach);
    const so = o.map(docSo);
    const coSai = o.some((x, j) => x.trim() !== '' && so[j] == null);
    if (coSai) loi.push(`Dòng ${i + 1 + (coTieuDe ? 1 : 0)}: có ô không phải số`);
    dong.push(so);
  });
  return { dong, loi };
}

/** Ghi CSV (BOM + `;`), giữ `null` thành ô trống. */
export function ghiCsv(tieuDe: string[], dong: Array<Array<number | null>>, soLe: number): string {
  const fmt = (v: number | null) => (v == null ? '' : v.toFixed(soLe).replace('.', ','));
  return `${String.fromCharCode(0xfeff)}${[tieuDe.join(';'), ...dong.map((r) => r.map(fmt).join(';'))].join('\r\n')}\r\n`;
}

export interface CanhBao {
  dong: number;
  noi_dung: string;
}

/** Kiểm bảng kiểu `zfv` (Z, F, V). Không sửa số — chỉ trả danh sách cảnh báo. */
export function kiemZfv(dong: Array<Array<number | null>>): CanhBao[] {
  const ra: CanhBao[] = [];
  let zTruoc: number | null = null;
  let vTruoc: number | null = null;
  dong.forEach((r, i) => {
    const [z, f, v] = r;
    if (z == null || f == null || v == null) {
      ra.push({ dong: i + 1, noi_dung: 'Thiếu một trong ba giá trị Z, F, V' });
      return;
    }
    if (f < 0) ra.push({ dong: i + 1, noi_dung: `F âm (${f})` });
    if (zTruoc != null && z <= zTruoc) ra.push({ dong: i + 1, noi_dung: `Z không tăng (${zTruoc} → ${z})` });
    if (vTruoc != null && v <= vTruoc) ra.push({ dong: i + 1, noi_dung: `V không tăng (${vTruoc} → ${v})` });
    if (f > 0 && v <= 0) ra.push({ dong: i + 1, noi_dung: 'F > 0 nhưng V ≤ 0' });
    zTruoc = z;
    vTruoc = v;
  });
  return ra;
}

/** Kiểm đường quá trình (t, Q): thời gian tăng dần, Q ≥ 0. */
export function kiemQuaTrinh(dong: Array<Array<number | null>>): CanhBao[] {
  const ra: CanhBao[] = [];
  let tTruoc: number | null = null;
  dong.forEach((r, i) => {
    const [t, q] = r;
    if (t == null || q == null) {
      ra.push({ dong: i + 1, noi_dung: 'Thiếu thời gian hoặc lưu lượng' });
      return;
    }
    if (q < 0) ra.push({ dong: i + 1, noi_dung: `Q âm (${q})` });
    if (tTruoc != null && t <= tTruoc) ra.push({ dong: i + 1, noi_dung: `Thời gian không tăng (${tTruoc} → ${t})` });
    tTruoc = t;
  });
  return ra;
}

/** Kiểm bảng mực nước theo năm: mỗi dòng một năm, cột ngày; ô trống = ngày thiếu. */
export function kiemMucNuoc(dong: Array<Array<number | null>>, soNgayMoiNam: (nam: number) => number, namDau: number): CanhBao[] {
  const ra: CanhBao[] = [];
  dong.forEach((r, i) => {
    const nam = r[0];
    if (nam == null) {
      ra.push({ dong: i + 1, noi_dung: 'Thiếu năm' });
      return;
    }
    if (i === 0 && nam !== namDau) ra.push({ dong: i + 1, noi_dung: `Năm đầu là ${nam}, khác năm gốc ${namDau}` });
    const can = soNgayMoiNam(nam);
    const soO = r.length - 1;
    if (soO !== can) ra.push({ dong: i + 1, noi_dung: `Năm ${nam}: ${soO} ngày, cần ${can}` });
    r.slice(1).forEach((v, j) => {
      if (v != null && (v < 15 || v > 60)) ra.push({ dong: i + 1, noi_dung: `Ngày ${j + 1}: mực nước ${v} ngoài khoảng 15–60` });
    });
  });
  return ra;
}

/* -------------------------------------------------------------------------- */
/* Chuyển đổi giữa bảng số và dữ liệu nội dung                                 */
/* -------------------------------------------------------------------------- */

/** `[[z,f,v], …]` ↔ CSV có tiêu đề. */
export function zfvRaCsv(rows: number[][], soLe = 4): string {
  return ghiCsv(['Z_m', 'F_km2', 'V_trieu_m3'], rows.map((r) => [r[0] ?? null, r[1] ?? null, r[2] ?? null]), soLe);
}

export function csvRaZfv(dong: Array<Array<number | null>>): number[][] {
  return dong
    .filter((r) => r[0] != null && r[1] != null && r[2] != null)
    .map((r) => [r[0] as number, r[1] as number, r[2] as number]);
}

/** Đường quá trình `[[t,q], …]` ↔ CSV. */
export function quaTrinhRaCsv(rows: number[][], soLe = 2): string {
  return ghiCsv(['t_gio', 'Q_m3s'], rows.map((r) => [r[0] ?? null, r[1] ?? null]), soLe);
}

export function csvRaQuaTrinh(dong: Array<Array<number | null>>): number[][] {
  return dong
    .filter((r) => r[0] != null && r[1] != null)
    .map((r) => [r[0] as number, r[1] as number]);
}

/** Bảng mực nước: `{y0, d: [[…], …]}` ↔ CSV (cột đầu là năm). */
export function mucNuocRaCsv(y0: number, d: Array<Array<number | null>>, laNhuan: (nam: number) => boolean): string {
  const maxNgay = 366;
  const tieuDe = ['Nam', ...Array.from({ length: maxNgay }, (_, i) => `N${i + 1}`)];
  const dong = d.map((r, i) => {
    const nam = y0 + i;
    const can = laNhuan(nam) ? 366 : 365;
    return [nam, ...Array.from({ length: maxNgay }, (_, j) => (j < can ? (r[j] ?? null) : null))];
  });
  /* Mực nước của bản gốc lưu bằng cm (số nguyên); xuất theo cm để khứ hồi không đổi số. */
  return ghiCsv(tieuDe, dong, 0);
}

export function csvRaMucNuoc(dong: Array<Array<number | null>>, y0: number, laNhuan: (nam: number) => boolean): { y0: number; d: Array<Array<number | null>> } {
  const ra: Array<Array<number | null>> = [];
  dong.forEach((r, i) => {
    const nam = r[0] ?? y0 + i;
    const can = laNhuan(nam) ? 366 : 365;
    const ngay = r.slice(1, 1 + can);
    while (ngay.length < can) ngay.push(null);
    ra.push(ngay);
  });
  return { y0: dong[0]?.[0] ?? y0, d: ra };
}
