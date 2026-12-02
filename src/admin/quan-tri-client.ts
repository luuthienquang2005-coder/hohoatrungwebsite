/**
 * quan-tri-client.ts — lớp gọi API quản trị từ trình duyệt.
 *
 * Không giữ trạng thái nào ngoài token CSRF (lấy từ `/api/session` và cập nhật sau mỗi lần
 * đăng nhập/đổi mật khẩu). Mọi lỗi trả về dạng `QuanTriError` có `status` để giao diện xử lý
 * (401 ⇒ về màn đăng nhập, 403 ⇒ nhắc thiếu CSRF, 422 ⇒ hiện danh sách lỗi zod).
 */

export class QuanTriError extends Error {
  constructor(
    readonly status: number,
    readonly chiTiet: string[] = [],
  ) {
    super(`Lỗi ${status}`);
    this.name = 'QuanTriError';
  }
}

let csrf = '';

export interface Phien {
  dang_nhap: boolean;
  ten?: string;
  csrf?: string;
}

async function goi<T>(duong: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (init.method && init.method !== 'GET') {
    /* Chỉ gắn Content-Type khi CÓ body — Fastify từ chối 400 nếu header json mà body rỗng. */
    if (init.body != null) headers['Content-Type'] = 'application/json';
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }
  const res = await fetch(duong, { ...init, headers, credentials: 'same-origin' });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* 204 / không phải JSON */
  }
  if (!res.ok) {
    const o = (body ?? {}) as { loi?: string; chi_tiet?: string[] };
    throw new QuanTriError(res.status, o.chi_tiet ?? (o.loi ? [o.loi] : []));
  }
  return body as T;
}

export async function docPhien(): Promise<Phien> {
  const p = await goi<Phien>('/api/session');
  csrf = p.csrf ?? '';
  return p;
}

export async function dangNhap(ten: string, matKhau: string): Promise<Phien> {
  const p = await goi<Phien>('/api/login', { method: 'POST', body: JSON.stringify({ ten, mat_khau: matKhau }) });
  csrf = p.csrf ?? '';
  return p;
}

export async function dangXuat(): Promise<void> {
  await goi('/api/logout', { method: 'POST' });
  csrf = '';
}

export async function doiMatKhau(cu: string, moi: string): Promise<void> {
  const r = await goi<{ csrf: string }>('/api/password', { method: 'POST', body: JSON.stringify({ cu, moi }) });
  csrf = r.csrf;
}

export type TaiLieuKey =
  | 'site'
  | 'ui'
  | 'cao-trinh'
  | 'gioi-thieu'
  | 'dieu-tiet'
  | 'muc-nuoc'
  | 'mo-phong-lu'
  | 'dia-hinh'
  | 'cong-trinh-3d'
  | 'webgis'
  | 'du-lieu'
  | 'so-mau-thuan'
  | 'ha-du'
  | 'trinh-chieu';

export type ToanBoNoiDung = Record<TaiLieuKey, unknown>;

export interface BanNhap {
  noi_dung: ToanBoNoiDung;
  thoi_diem: string;
  nguoi: string;
}

export const docBanNhap = () => goi<BanNhap>('/api/draft');

export const luuBanNhap = (noiDung: ToanBoNoiDung) =>
  goi<{ ok: boolean; thoi_diem: string }>('/api/draft', { method: 'PUT', body: JSON.stringify(noiDung) });

/** Lưu bản nháp dữ liệu nặng (mực nước theo năm, tệp ngoài `content/`). */
export const luuBanNhapDuLieu = (v: { y0: number; d: Array<Array<number | null>> }) =>
  goi<{ ok: boolean }>('/api/draft/data', { method: 'PUT', body: JSON.stringify(v) });

export const xuatBan = (noiDung: ToanBoNoiDung, nhan: string) =>
  goi<{ ok: boolean; id: number; nhan: string }>('/api/publish', {
    method: 'POST',
    body: JSON.stringify({ noi_dung: noiDung, nhan }),
  });

export interface PhienBanTomTat {
  id: number;
  nhan: string;
  thoi_diem: string;
  nguoi: string;
}

export const danhSachPhienBan = () => goi<{ versions: PhienBanTomTat[] }>('/api/versions');

export const layPhienBan = (id: number) =>
  goi<{ id: number; nhan: string; thoi_diem: string; nguoi: string; noi_dung: ToanBoNoiDung }>(`/api/versions/${id}`);

export const soSanhPhienBan = (a: number, b: number) =>
  goi<{ khac_biet: Array<{ tai_lieu: string; duong: string; a: unknown; b: unknown }> }>(`/api/versions/${a}/${b}`);

export const khoiPhucPhienBan = (id: number) => goi<{ ok: boolean }>(`/api/restore/${id}`, { method: 'POST' });

export interface NhatKyDong {
  id: number;
  thoi_diem: string;
  nguoi: string;
  hanh_dong: string;
  chi_tiet: unknown;
}

export const docNhatKy = () => goi<{ nhat_ky: NhatKyDong[] }>('/api/audit');

/* ---------- quản lý tệp (bước 10.5) ---------- */

export const docDanhMucTep = () => goi<{ dia_hinh: unknown[]; bim: unknown }>('/api/files');

/** Gửi multipart; trả lỗi kèm `chi_tiet` khi server từ chối tệp. */
async function guiTep<T>(duong: string, form: FormData): Promise<T> {
  const res = await fetch(duong, {
    method: 'POST',
    body: form,
    credentials: 'same-origin',
    headers: csrf ? { 'X-CSRF-Token': csrf } : undefined,
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* không phải JSON */
  }
  if (!res.ok) {
    const o = (body ?? {}) as { loi?: string; chi_tiet?: string[] };
    throw new QuanTriError(res.status, o.chi_tiet ?? (o.loi ? [o.loi] : []));
  }
  return body as T;
}

export const taiTepDiaHinh = (id: string, tep: { z?: File; src?: File; ho?: File }) => {
  const f = new FormData();
  if (tep.z) f.append('z', tep.z);
  if (tep.src) f.append('src', tep.src);
  if (tep.ho) f.append('ho', tep.ho);
  return guiTep<{ ok: boolean }>(`/api/files/terrain/${encodeURIComponent(id)}`, f);
};

export const taiTepBim = (tep: { b64?: File; eb64?: File }) => {
  const f = new FormData();
  if (tep.b64) f.append('b64', tep.b64);
  if (tep.eb64) f.append('eb64', tep.eb64);
  return guiTep<{ ok: boolean }>('/api/files/bim', f);
};

export const taiTepAnh = (anh: File) => {
  const f = new FormData();
  f.append('anh', anh);
  return guiTep<{ ok: boolean; loai: string; bytes: number }>('/api/files/anh', f);
};

export const khoiPhucZip = (zip: File) => {
  const f = new FormData();
  f.append('zip', zip);
  return guiTep<{ ok: boolean; id: number; tai_lieu: string[]; canh_bao: string[] }>('/api/restore-zip', f);
};

export const taiSaoLuu = async (): Promise<Blob> => {
  const res = await fetch('/api/backup', { credentials: 'same-origin' });
  if (!res.ok) throw new QuanTriError(res.status);
  return res.blob();
};
