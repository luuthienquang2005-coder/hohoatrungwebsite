/**
 * files.ts — kiểm tệp tải lên (bước 10.5), phần THUẦN (không Fastify, không React).
 *
 * Quy tắc (CLAUDE.md §9: "thay bộ địa hình/BIM: kiểm giải nén được, kích thước khớp siêu dữ liệu"):
 *  - **Địa hình**: ba tệp `z`, `src`, `ho` (gzip). Giải nén phải được; `z` dài đúng `nx·ny·2`
 *    byte (Int16 delta — định dạng gốc), `src` dài đúng `nx·ny` byte (1 byte/ô).
 *  - **BIM**: `b64` giải nén dài đúng `nv·3·2` byte (Int16 × q), `eb64` giải nén được và khác rỗng.
 *  - **Ảnh**: nhận PNG/JPEG/WebP qua magic bytes, giới hạn dung lượng.
 *  - **Zip khôi phục**: đọc bằng `fflate`, mỗi tệp phải là JSON của đúng tài liệu trong danh sách.
 *
 * Mọi hàm trả danh sách lỗi dạng chuỗi tiếng Việt để hiện thẳng ở quản trị.
 */
import { gunzipSync, unzipSync } from 'fflate';

export interface TepTai {
  ten: string;
  data: Uint8Array;
}

export interface MetaDiaHinh {
  id: string;
  nx: number;
  ny: number;
  z: { bytes: number };
  src: { bytes: number };
  ho: { bytes: number };
}

/** Giải nén gzip; `null` nếu tệp không phải gzip hợp lệ. */
export function giaiNen(data: Uint8Array): Uint8Array | null {
  /* Dữ liệu đã bị tầng vận chuyển giải nén sẵn thì dùng nguyên (cùng quy tắc với client). */
  if (!(data.length >= 3 && data[0] === 0x1f && data[1] === 0x8b && data[2] === 0x08)) return data;
  try {
    return gunzipSync(data);
  } catch {
    return null;
  }
}

/** Kiểm bộ ba tệp địa hình so với siêu dữ liệu (`content/dia-hinh.json → bo[i]`). */
export function kiemTepDiaHinh(tep: TepTai[], meta: MetaDiaHinh): string[] {
  const loi: string[] = [];
  /* Nhận tên gốc (`z`), có đuôi (`z.bin.gz`) hoặc có thư mục (`terrain/2026/z.bin.gz`). */
  const lay = (k: string) => tep.find((t) => t.ten === k || t.ten === `${k}.bin.gz` || t.ten.endsWith(`/${k}`) || t.ten.endsWith(`/${k}.bin.gz`));
  for (const k of ['z', 'src', 'ho'] as const) {
    const t = lay(k);
    if (!t) {
      loi.push(`Thiếu tệp ${k}`);
      continue;
    }
    const g = giaiNen(t.data);
    if (!g) {
      loi.push(`${k}: không giải nén được (không phải gzip hợp lệ)`);
      continue;
    }
    if (k === 'z' && g.length !== meta.nx * meta.ny * 2) {
      loi.push(`z: dài ${g.length} byte, cần ${meta.nx * meta.ny * 2} (nx·ny·2 của lưới ${meta.nx}×${meta.ny})`);
    }
    if (k === 'src' && g.length !== meta.nx * meta.ny) {
      loi.push(`src: dài ${g.length} byte, cần ${meta.nx * meta.ny} (1 byte/ô)`);
    }
    if (k === 'ho' && g.length === 0) loi.push('ho: giải nén ra rỗng');
  }
  return loi;
}

/** Kiểm tệp BIM so với siêu dữ liệu (`content/cong-trinh-3d.json → bim`). */
export function kiemTepBim(tep: TepTai[], meta: { nv: number; so_cau_kien: number }): string[] {
  const loi: string[] = [];
  /* Nhận tên gốc (`z`), có đuôi (`z.bin.gz`) hoặc có thư mục (`terrain/2026/z.bin.gz`). */
  const lay = (k: string) => tep.find((t) => t.ten === k || t.ten === `${k}.bin.gz` || t.ten.endsWith(`/${k}`) || t.ten.endsWith(`/${k}.bin.gz`));
  const b = lay('b64');
  if (!b) loi.push('Thiếu tệp b64');
  else {
    const g = giaiNen(b.data);
    if (!g) loi.push('b64: không giải nén được (không phải gzip hợp lệ)');
    else if (g.length !== meta.nv * 3 * 2) {
      loi.push(`b64: dài ${g.length} byte, cần ${meta.nv * 3 * 2} (nv·3·2 của ${meta.nv} đỉnh)`);
    }
  }
  const e = lay('eb64');
  if (!e) loi.push('Thiếu tệp eb64');
  else {
    const g = giaiNen(e.data);
    if (!g) loi.push('eb64: không giải nén được (không phải gzip hợp lệ)');
    else if (g.length === 0) loi.push('eb64: giải nén ra rỗng');
  }
  return loi;
}

/** Ảnh hợp lệ: PNG / JPEG / WebP qua magic bytes. */
export function kiemAnh(data: Uint8Array, toiDaByte = 12 * 1024 * 1024): { loi: string[]; loai: 'png' | 'jpeg' | 'webp' | null } {
  const loi: string[] = [];
  if (data.length === 0) return { loi: ['Tệp rỗng'], loai: null };
  if (data.length > toiDaByte) loi.push(`Tệp lớn hơn ${Math.round(toiDaByte / 1024 / 1024)} MB`);
  const laPng = data.length > 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47;
  const laJpeg = data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  const bonMa = (i: number) => (data.length >= i + 4 ? String.fromCharCode(data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!) : '');
  const laWebp = data.length >= 12 && bonMa(0) === 'RIFF' && bonMa(8) === 'WEBP';
  if (!laPng && !laJpeg && !laWebp) loi.push('Không phải ảnh PNG/JPEG/WebP');
  return { loi, loai: laPng ? 'png' : laJpeg ? 'jpeg' : laWebp ? 'webp' : null };
}

export interface TepZip {
  ten: string;
  data: Uint8Array;
}

/**
 * Mở zip khôi phục: chỉ nhận tệp `.json` nằm trong `content/` (không đường dẫn lạ),
 * trả map tài liệu → bytes JSON để lớp API kiểm zod rồi ghi.
 */
export function moZip(data: Uint8Array, taiLieu: readonly string[]): { tep: Map<string, Uint8Array>; loi: string[] } {
  const loi: string[] = [];
  const tep = new Map<string, Uint8Array>();
  let giai: Record<string, Uint8Array>;
  try {
    giai = unzipSync(data);
  } catch (e) {
    return { tep, loi: [`Không mở được zip: ${(e as Error).message}`] };
  }
  for (const [duong, noiDung] of Object.entries(giai)) {
    if (duong.endsWith('/')) continue;
    const ten = duong.replace(/\\/g, '/').split('/').pop() ?? '';
    if (!ten.endsWith('.json')) {
      loi.push(`${duong}: bỏ qua (không phải .json)`);
      continue;
    }
    const khoa = ten.slice(0, -5);
    if (!taiLieu.includes(khoa)) {
      loi.push(`${duong}: không phải tài liệu nội dung đã biết`);
      continue;
    }
    tep.set(khoa, noiDung);
  }
  if (!tep.size) loi.push('Zip không có tệp nội dung hợp lệ nào');
  return { tep, loi };
}
