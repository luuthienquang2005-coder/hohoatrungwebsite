/**
 * api.ts — máy chủ Fastify: xác thực, API nội dung, phục vụ site.
 *
 * Routes (CLAUDE.md §9):
 *   GET  /api/session           — trạng thái đăng nhập + token CSRF (nếu có phiên)
 *   POST /api/login             — đăng nhập (giới hạn IP + lùi dần)
 *   POST /api/logout            — đăng xuất
 *   POST /api/password          — đổi mật khẩu (cần CSRF + mật khẩu cũ)
 *   GET  /api/content/:k        — một tài liệu đã xuất bản (công khai)
 *   GET  /api/draft             — toàn bộ bản nháp (cần đăng nhập)
 *   PUT  /api/draft             — lưu bản nháp (cần đăng nhập + CSRF + zod)
 *   POST /api/publish           — xuất bản (cần đăng nhập + CSRF + zod)
 *   GET  /api/versions          — danh sách phiên bản
 *   GET  /api/versions/:id      — nội dung một phiên bản
 *   GET  /api/versions/:a/:b    — khác biệt giữa hai bản
 *   POST /api/restore/:id       — khôi phục một bản
 *   GET  /api/audit             — nhật ký
 *   GET  /api/backup            — tải zip sao lưu nội dung
 *
 * Khác với trang quản trị: `#/quan-tri` là bundle front-end tải lười, **không có trong bản offline**.
 */
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import helmetPlugin from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import type { FastifyPluginAsync } from 'fastify';
import type {} from './fastify.d.ts';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { moDb } from './db.ts';
import {
  SESSION_TTL_MS,
  conPhaiCho,
  dangNhap,
  docPhien,
  ghiSai,
  ngauNhien,
  kiemMatKhau,
  bam,
  taoPhien,
  xoaPhien,
  xoaSai,
} from './auth.ts';
import { ContentStore, TAI_LIEU, type NoiDung, type TenTaiLieu } from './content-store.ts';
import { kiemAnh, kiemTepBim, kiemTepDiaHinh, moZip, type MetaDiaHinh, type TepTai } from './files.ts';
import {
  CaoTrinhSchema,
  CongTrinh3dSchema,
  DiaHinhSchema,
  DieuTietSchema,
  DuLieuSchema,
  GioiThieuSchema,
  HaDuSchema,
  MoPhongLuSchema,
  MucNuocSchema,
  SiteSchema,
  SoMauThuanSchema,
  TrinhChieuSchema,
  UiSchema,
  WebgisSchema,
} from '../shared/index.ts';

/** Schema zod theo từng tài liệu — kiểm ở server (CLAUDE.md §9: "kiểm mọi input bằng zod"). */
export const SCHEMA: Record<TenTaiLieu, { safeParse: (v: unknown) => { success: boolean; error?: { issues: unknown[] }; data?: unknown } }> = {
  site: SiteSchema,
  ui: UiSchema,
  'cao-trinh': CaoTrinhSchema,
  'gioi-thieu': GioiThieuSchema,
  'dieu-tiet': DieuTietSchema,
  'muc-nuoc': MucNuocSchema,
  'mo-phong-lu': MoPhongLuSchema,
  'dia-hinh': DiaHinhSchema,
  'cong-trinh-3d': CongTrinh3dSchema,
  webgis: WebgisSchema,
  'du-lieu': DuLieuSchema,
  'so-mau-thuan': SoMauThuanSchema,
  'ha-du': HaDuSchema,
  'trinh-chieu': TrinhChieuSchema,
};

/** Kiểm toàn bộ; trả danh sách lỗi (rỗng = hợp lệ) kèm dữ liệu đã chuẩn hoá. */
export function kiemNoiDung(input: unknown): { loi: string[]; duLieu: NoiDung | null } {
  if (!input || typeof input !== 'object') return { loi: ['Nội dung phải là một đối tượng'], duLieu: null };
  const obj = input as Record<string, unknown>;
  const loi: string[] = [];
  const ra = {} as NoiDung;
  for (const k of TAI_LIEU) {
    if (!(k in obj)) {
      loi.push(`${k}: thiếu tài liệu`);
      continue;
    }
    const r = SCHEMA[k].safeParse(obj[k]);
    if (!r.success) {
      const issues = (r.error?.issues ?? []) as Array<{ path?: Array<string | number>; message?: string }>;
      const noi = issues
        .slice(0, 4)
        .map((i) => `${(i.path ?? []).join('.') || '(gốc)'}: ${i.message ?? 'không hợp lệ'}`)
        .join('; ');
      loi.push(`${k}: ${noi}`);
    } else {
      (ra as Record<string, unknown>)[k] = r.data;
    }
  }
  return { loi, duLieu: loi.length ? null : ra };
}

/** Nén zip không phụ thuộc thư viện ngoài — sao lưu nội dung (chỉ tệp JSON, không bị zip64). */
export function taoZip(files: Array<{ ten: string; noiDung: Buffer }>): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  const thoi = new Date();
  const gio =
    ((thoi.getHours() & 0x1f) << 11) | ((thoi.getMinutes() & 0x3f) << 5) | (Math.floor(thoi.getSeconds() / 2) & 0x1f);
  const ngay = (((thoi.getFullYear() - 1980) & 0x7f) << 9) | (((thoi.getMonth() + 1) & 0xf) << 5) | (thoi.getDate() & 0x1f);

  for (const f of files) {
    const ten = Buffer.from(f.ten, 'utf8');
    const nen = zlib.deflateRawSync(f.noiDung);
    const crc = zlib.crc32 ? zlib.crc32(f.noiDung) : crc32(f.noiDung);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(gio, 10);
    local.writeUInt16LE(ngay, 12);
    local.writeUInt32LE(crc >>> 0, 14);
    local.writeUInt32LE(nen.length, 18);
    local.writeUInt32LE(f.noiDung.length, 22);
    local.writeUInt16LE(ten.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, ten, nen);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(gio, 12);
    cen.writeUInt16LE(ngay, 14);
    cen.writeUInt32LE(crc >>> 0, 16);
    cen.writeUInt32LE(nen.length, 20);
    cen.writeUInt32LE(f.noiDung.length, 24);
    cen.writeUInt16LE(ten.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, ten);
    offset += 30 + ten.length + nen.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i] as number;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

export interface ServerOptions {
  /** Thư mục `content/`. */
  contentDir: string;
  /** Tệp SQLite (mặc định `server/data.db`; `:memory:` cho test). */
  dbFile?: string;
  /** Thư mục tĩnh `dist/` (rỗng = không phục vụ site). */
  distDir?: string;
  /** Bật cookie Secure (HTTPS). */
  secure?: boolean;
  /** Nguồn tile bản đồ được phép trong CSP. */
  mapOrigins?: string[];
  /** Giới hạn request/phút toàn cục (mặc định 300). Test nâng lên để không đụng trần. */
  rateLimitMax?: number;
  logger?: boolean;
}

const COOKIE = 'ht_sid';

export async function taoServer(o: ServerOptions) {
  const db = moDb(o.dbFile ?? path.join(import.meta.dirname, 'data.db'));
  const store = new ContentStore(db, o.contentDir);
  /* Chuẩn hoá seed qua zod trước khi lưu phiên bản 1 — để bản gốc và mọi bản nháp dùng CÙNG
     dạng (giá trị mặc định của zod đã điền), so sánh không báo khác biệt giả. */
  store.khoiTao(process.env.HT_ADMIN_TEN ?? 'Hệ thống', (nd) => kiemNoiDung(nd).duLieu);

  const app = Fastify({ logger: o.logger ?? false, bodyLimit: 32 * 1024 * 1024 });

  await app.register(cookie);
  await app.register(helm, { secure: o.secure, mapOrigins: o.mapOrigins });
  await app.register(rateLimit, { max: o.rateLimitMax ?? 300, timeWindow: '1 minute' });
  await app.register(multipart, { limits: { fileSize: 200 * 1024 * 1024 } });

  /* `content/` phục vụ TRỰC TIẾP từ đĩa (xuất bản xong là site đổi ngay, không cần build lại).
     `dist/content` (bản chép lúc build) KHÔNG được dùng ở bản online. */
  await app.register(fastifyStatic, { root: o.contentDir, prefix: '/content/', decorateReply: false });

  if (o.distDir && fs.existsSync(o.distDir)) {
    await app.register(fastifyStatic, { root: o.distDir, prefix: '/' });
  }

  /* ---------- trạng thái phiên ---------- */
  app.get('/api/session', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.send({ dang_nhap: false });
    return reply.send({ dang_nhap: true, ten: p.ten_dang_nhap, csrf: p.csrf });
  });

  /* ---------- đăng nhập ---------- */
  app.post('/api/login', async (req, reply) => {
    const ip = req.ip;
    const cho = conPhaiCho(ip);
    if (cho > 0) return reply.code(429).send({ loi: `Thử lại sau ${cho} giây` });
    const b = (req.body ?? {}) as { ten?: string; mat_khau?: string };
    if (!b.ten || !b.mat_khau) return reply.code(400).send({ loi: 'Thiếu tên hoặc mật khẩu' });
    const admin = await dangNhap(db, b.ten, b.mat_khau);
    if (!admin) {
      const chan = ghiSai(ip);
      store.ghiNhatKy(b.ten, 'dang-nhap-that-bai', { ip });
      return reply.code(401).send({ loi: chan ? `Sai tên hoặc mật khẩu. Chờ ${chan} giây.` : 'Sai tên hoặc mật khẩu' });
    }
    xoaSai(ip);
    const ph = taoPhien(db, admin.id);
    reply.setCookie(COOKIE, ph.id, {
      httpOnly: true,
      sameSite: 'strict',
      secure: !!o.secure,
      path: '/',
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
    store.ghiNhatKy(admin.ten_dang_nhap, 'dang-nhap', { ip });
    return reply.send({ dang_nhap: true, ten: admin.ten_dang_nhap, csrf: ph.csrf });
  });

  app.post('/api/logout', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    xoaPhien(db, p?.id);
    reply.clearCookie(COOKIE, { path: '/' });
    return reply.send({ ok: true });
  });

  /* ---------- đổi mật khẩu ---------- */
  app.post('/api/password', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const b = (req.body ?? {}) as { cu?: string; moi?: string };
    if (!b.cu || !b.moi) return reply.code(400).send({ loi: 'Thiếu mật khẩu cũ hoặc mới' });
    if (b.moi.length < 12) return reply.code(400).send({ loi: 'Mật khẩu mới phải có ít nhất 12 ký tự' });
    const row = db.prepare('SELECT mat_khau FROM admin WHERE id = ?').get(p.admin_id) as { mat_khau: string } | undefined;
    if (!row || !(await kiemMatKhau(row.mat_khau, b.cu))) return reply.code(400).send({ loi: 'Mật khẩu cũ không đúng' });
    db.prepare('UPDATE admin SET mat_khau = ? WHERE id = ?').run(await bam(b.moi), p.admin_id);
    /* Đổi ID phiên để đăng xuất mọi nơi khác. */
    const ph = taoPhien(db, p.admin_id);
    reply.setCookie(COOKIE, ph.id, { httpOnly: true, sameSite: 'strict', secure: !!o.secure, path: '/', maxAge: Math.floor(SESSION_TTL_MS / 1000) });
    store.ghiNhatKy(p.ten_dang_nhap, 'doi-mat-khau', {});
    return reply.send({ ok: true, csrf: ph.csrf });
  });

  /* ---------- nội dung công khai ---------- */
  app.get('/api/content/:k', async (req, reply) => {
    const k = (req.params as { k: string }).k;
    if (!(TAI_LIEU as readonly string[]).includes(k)) return reply.code(404).send({ loi: 'Không có tài liệu này' });
    const nd = store.daXuatBan() as unknown as Record<string, unknown>;
    return reply.send(nd[k]);
  });

  /* ---------- nháp / xuất bản ---------- */
  app.get('/api/draft', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    const d = store.banNhap();
    /* Bản nháp dữ liệu nặng (mực nước) đi kèm để trình sửa bảng hiện bản nháp thay vì bản xuất bản. */
    const duLieu = store.banNhapDuLieu();
    return reply.send({ ...d, du_lieu: duLieu ? duLieu.noi_dung : null });
  });

  /** Lưu bản nháp dữ liệu nặng (mực nước theo năm) — kiểm schema tối thiểu. */
  app.put('/api/draft/data', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const b = req.body as { y0?: unknown; d?: unknown } | null;
    if (!b || typeof b.y0 !== 'number' || !Array.isArray(b.d)) {
      return reply.code(422).send({ loi: 'Dữ liệu mực nước không hợp lệ', chi_tiet: ['y0: số', 'd: mảng'] });
    }
    const bad = (b.d as unknown[]).some((r) => !Array.isArray(r) || r.some((v) => v != null && typeof v !== 'number'));
    if (bad) return reply.code(422).send({ loi: 'Dữ liệu mực nước không hợp lệ', chi_tiet: ['d: mỗi dòng là mảng số hoặc null'] });
    store.luuNhapDuLieu(b, p.ten_dang_nhap);
    store.ghiNhatKy(p.ten_dang_nhap, 'luu-nhap', { du_lieu: 'mucnuoc', nam: (b.d as unknown[]).length });
    return reply.send({ ok: true });
  });

  app.put('/api/draft', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const { loi, duLieu } = kiemNoiDung(req.body);
    if (loi.length || !duLieu) return reply.code(422).send({ loi: 'Nội dung không hợp lệ', chi_tiet: loi });
    store.luuNhap(duLieu, p.ten_dang_nhap);
    store.ghiNhatKy(p.ten_dang_nhap, 'luu-nhap', {});
    return reply.send({ ok: true, thoi_diem: new Date().toISOString() });
  });

  app.post('/api/publish', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const b = (req.body ?? {}) as { noi_dung?: unknown; nhan?: string };
    const { loi, duLieu } = kiemNoiDung(b.noi_dung);
    if (loi.length || !duLieu) return reply.code(422).send({ loi: 'Nội dung không hợp lệ', chi_tiet: loi });
    const nhan = (b.nhan ?? '').trim() || `Xuất bản ${new Date().toLocaleString('vi-VN')}`;
    const id = store.xuatBan(duLieu, p.ten_dang_nhap, nhan);
    store.luuNhap(duLieu, p.ten_dang_nhap);
    /* Xuất bản kèm dữ liệu nặng đang có trong bản nháp (nếu trình sửa bảng đã sửa). */
    const duLieuNang = store.banNhapDuLieu();
    if (duLieuNang) store.xuatBanDuLieu(duLieuNang.noi_dung);
    store.ghiNhatKy(p.ten_dang_nhap, 'xuat-ban', { id, nhan });
    return reply.send({ ok: true, id, nhan });
  });

  app.get('/api/versions', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    return reply.send({ versions: store.danhSach() });
  });

  app.get('/api/versions/:a/:b', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    const { a, b } = req.params as { a: string; b: string };
    const ra = store.soSanh(Number(a), Number(b));
    if (!ra) return reply.code(404).send({ loi: 'Không có phiên bản' });
    return reply.send({ khac_biet: ra });
  });

  app.get('/api/versions/:id', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    const ban = store.layBan(Number((req.params as { id: string }).id));
    if (!ban) return reply.code(404).send({ loi: 'Không có phiên bản' });
    return reply.send(ban);
  });

  app.post('/api/restore/:id', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const id = Number((req.params as { id: string }).id);
    if (!store.khoiPhuc(id, p.ten_dang_nhap)) return reply.code(404).send({ loi: 'Không có phiên bản' });
    store.ghiNhatKy(p.ten_dang_nhap, 'khoi-phuc', { id });
    return reply.send({ ok: true });
  });

  app.get('/api/audit', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    return reply.send({ nhat_ky: store.nhatKy() });
  });

  app.get('/api/backup', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    const zip = taoZip(store.tepDeSaoLuu());
    store.ghiNhatKy(p.ten_dang_nhap, 'sao-luu', { bytes: zip.length });
    return reply
      .header('Content-Type', 'application/zip')
      .header('Content-Disposition', 'attachment; filename="HoaTrung-Twin_NoiDung.zip"')
      .send(zip);
  });

  /* ---------- khôi phục từ zip ---------- */
  app.post('/api/restore-zip', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const tep = await docMultipart(req);
    const zipTep = tep.get('zip');
    if (!zipTep) return reply.code(400).send({ loi: 'Thiếu tệp zip' });
    const { tep: noiDungZip, loi: loiZip } = moZip(zipTep.data, TAI_LIEU);
    if (!noiDungZip.size) return reply.code(422).send({ loi: 'Zip không dùng được', chi_tiet: loiZip });
    /* Zip có thể chỉ chứa một phần tài liệu — ghép lên bản đang xuất bản rồi kiểm cả bộ. */
    const hienTai = store.daXuatBan() as unknown as Record<string, unknown>;
    const ghep: Record<string, unknown> = { ...hienTai };
    for (const [k, bytes] of noiDungZip) {
      try {
        ghep[k] = JSON.parse(new TextDecoder().decode(bytes));
      } catch {
        return reply.code(422).send({ loi: `Tệp ${k}.json không phải JSON hợp lệ` });
      }
    }
    const { loi, duLieu } = kiemNoiDung(ghep);
    if (loi.length || !duLieu) return reply.code(422).send({ loi: 'Nội dung trong zip không hợp lệ', chi_tiet: loi });
    const id = store.xuatBan(duLieu, p.ten_dang_nhap, `Khôi phục từ zip (${noiDungZip.size} tài liệu)`);
    store.luuNhap(duLieu, p.ten_dang_nhap);
    store.ghiNhatKy(p.ten_dang_nhap, 'khoi-phuc-zip', { id, tai_lieu: [...noiDungZip.keys()], canh_bao: loiZip });
    return reply.send({ ok: true, id, tai_lieu: [...noiDungZip.keys()], canh_bao: loiZip });
  });

  /* ---------- quản lý tệp ---------- */
  app.get('/api/files', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    const dh = store.daXuatBan() as unknown as { 'dia-hinh'?: { bo?: unknown[] } };
    const ct = store.daXuatBan() as unknown as { 'cong-trinh-3d'?: { bim?: unknown } };
    return reply.send({ dia_hinh: dh['dia-hinh']?.bo ?? [], bim: ct['cong-trinh-3d']?.bim ?? null });
  });

  app.post('/api/files/terrain/:id', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const id = (req.params as { id: string }).id;
    const dh = store.daXuatBan()['dia-hinh'] as unknown as { bo: MetaDiaHinh[] };
    const meta = dh.bo.find((b) => b.id === id);
    if (!meta) return reply.code(404).send({ loi: 'Không có bộ địa hình này' });
    const tep = await docMultipart(req);
    const ds: TepTai[] = [...tep.values()].map((t) => ({ ten: t.ten, data: t.data }));
    const loi = kiemTepDiaHinh(ds, meta);
    if (loi.length) return reply.code(422).send({ loi: 'Bộ địa hình không dùng được', chi_tiet: loi });
    store.ghiNhatKy(p.ten_dang_nhap, 'thay-tep', { loai: 'dia-hinh', id });
    return reply.send({ ok: true, id });
  });

  app.post('/api/files/bim', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const ct = store.daXuatBan()['cong-trinh-3d'] as unknown as { bim: { nv: number; so_cau_kien: number } };
    const tep = await docMultipart(req);
    const ds: TepTai[] = [...tep.values()].map((t) => ({ ten: t.ten, data: t.data }));
    const loi = kiemTepBim(ds, ct.bim);
    if (loi.length) return reply.code(422).send({ loi: 'Bộ BIM không dùng được', chi_tiet: loi });
    store.ghiNhatKy(p.ten_dang_nhap, 'thay-tep', { loai: 'bim' });
    return reply.send({ ok: true });
  });

  app.post('/api/files/anh', async (req, reply) => {
    const p = docPhien(db, req.cookies[COOKIE]);
    if (!p) return reply.code(401).send({ loi: 'Chưa đăng nhập' });
    if (!kiemCsrf(req, p.csrf)) return reply.code(403).send({ loi: 'Thiếu hoặc sai token CSRF' });
    const tep = await docMultipart(req);
    const anh = tep.get('anh');
    if (!anh) return reply.code(400).send({ loi: 'Thiếu tệp ảnh' });
    const kq = kiemAnh(anh.data);
    if (kq.loi.length) return reply.code(422).send({ loi: 'Ảnh không dùng được', chi_tiet: kq.loi });
    store.ghiNhatKy(p.ten_dang_nhap, 'thay-tep', { loai: 'anh', ten: anh.ten, loai_anh: kq.loai });
    return reply.send({ ok: true, loai: kq.loai, bytes: anh.data.length });
  });

  /**
   * KHÔNG có route tạo tài khoản: tài khoản chỉ tạo tại máy chủ bằng `npm run admin:create`
   * (CLAUDE.md §9). Một route như vậy sẽ cho bất kỳ ai trên mạng tự tạo quyền quản trị.
   */

  /** Phiên + CSRF dùng chung cho các route quản trị (test gọi trực tiếp). */
  app.decorate('htStore', store);
  app.decorate('htDb', db);
  return app;
}

/** Đọc mọi phần multipart của request thành map `trường → {ten, data}`. */
async function docMultipart(req: { parts: () => AsyncIterable<unknown> }): Promise<Map<string, { ten: string; data: Uint8Array }>> {
  const ra = new Map<string, { ten: string; data: Uint8Array }>();
  for await (const p of req.parts() as AsyncIterable<{ type: string; fieldname: string; filename?: string; toBuffer: () => Promise<Buffer> }>) {
    if (p.type !== 'file') continue;
    const buf = await p.toBuffer();
    ra.set(p.fieldname, { ten: p.filename ?? p.fieldname, data: new Uint8Array(buf) });
  }
  return ra;
}

/** CSRF token kép: header phải trùng token lưu trong phiên. */
function kiemCsrf(req: { headers: Record<string, unknown> }, csrf: string): boolean {
  const h = req.headers['x-csrf-token'];
  return typeof h === 'string' && h.length > 0 && h === csrf;
}

/* -------------------------------------------------------------------------- */
/* helmet                                                                      */
/* -------------------------------------------------------------------------- */

interface HelmOpts {
  secure?: boolean;
  mapOrigins?: string[];
}

const helm: FastifyPluginAsync<HelmOpts> = async (app, o) => {
  const map = (o.mapOrigins ?? ['https://server.arcgisonline.com', 'https://*.tile.openstreetmap.org']).join(' ');
  await app.register(helmetPlugin, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', map],
        connectSrc: ["'self'", map],
        fontSrc: ["'self'", 'data:'],
        workerSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: o.secure ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  });
};

export { ngauNhien };
