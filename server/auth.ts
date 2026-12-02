/**
 * auth.ts — tài khoản quản trị, phiên đăng nhập, CSRF (CLAUDE.md §9).
 *
 * Quy tắc bảo mật:
 *  - **Không mật khẩu mặc định**: tài khoản chỉ tạo bằng `npm run admin:create` (≥ 12 ký tự).
 *  - Băm argon2id (`@node-rs/argon2`), tham số mặc định của thư viện (đủ cho máy chủ LAN/VPS).
 *  - Phiên lưu SQLite: ID 256 bit ngẫu nhiên, hết hạn 8 giờ, **đổi ID mỗi lần đăng nhập**.
 *  - Token CSRF kép: sinh lúc đăng nhập, lưu cùng phiên; mọi request thay đổi dữ liệu phải gửi
 *    header `X-CSRF-Token` trùng.
 *  - Giới hạn đăng nhập: đếm trong bộ nhớ theo IP — 5 lần/phút, sau đó lùi dần (30 s × số lần
 *    vượt, tối đa 15 phút). Đủ chống dò mật khẩu, không cần Redis cho một quản trị viên.
 */
import crypto from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import type { Db } from './db.ts';

export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
export const MAT_KHAU_TOI_THIEU = 12;

/** Sinh ID ngẫu nhiên dạng hex (`byte` byte → 2·byte ký tự). */
export function ngauNhien(byte = 32): string {
  return crypto.randomBytes(byte).toString('hex');
}

/** Băm mật khẩu — argon2id, tham số mặc định của thư viện. */
export async function bam(matKhau: string): Promise<string> {
  return hash(matKhau);
}

export async function kiemMatKhau(bamSan: string, matKhau: string): Promise<boolean> {
  try {
    return await verify(bamSan, matKhau);
  } catch {
    return false;
  }
}

/** Tạo tài khoản; ném lỗi nếu mật khẩu ngắn hơn 12 ký tự hoặc trùng tên. */
export async function taoAdmin(db: Db, ten: string, matKhau: string): Promise<number> {
  if (matKhau.length < MAT_KHAU_TOI_THIEU) {
    throw new Error(`Mật khẩu phải có ít nhất ${MAT_KHAU_TOI_THIEU} ký tự`);
  }
  const daCo = db.prepare('SELECT id FROM admin WHERE ten_dang_nhap = ?').get(ten);
  if (daCo) throw new Error(`Tài khoản "${ten}" đã tồn tại`);
  const r = db
    .prepare('INSERT INTO admin (ten_dang_nhap, mat_khau, tao_luc) VALUES (?, ?, ?)')
    .run(ten, await bam(matKhau), new Date().toISOString());
  return Number(r.lastInsertRowid);
}

/** Kiểm tên/mật khẩu; trả bản ghi admin khi đúng. */
export async function dangNhap(db: Db, ten: string, matKhau: string) {
  const row = db.prepare('SELECT id, ten_dang_nhap, mat_khau FROM admin WHERE ten_dang_nhap = ?').get(ten) as
    | { id: number; ten_dang_nhap: string; mat_khau: string }
    | undefined;
  if (!row) return null;
  return (await kiemMatKhau(row.mat_khau, matKhau)) ? row : null;
}

/** Tạo phiên mới (xoá phiên cũ của cùng tài khoản — đổi ID mỗi lần đăng nhập). */
export function taoPhien(db: Db, adminId: number): { id: string; csrf: string; hetHan: string } {
  db.prepare('DELETE FROM session WHERE admin_id = ?').run(adminId);
  const id = ngauNhien(32);
  const csrf = ngauNhien(24);
  const hetHan = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare('INSERT INTO session (id, admin_id, het_han, csrf) VALUES (?, ?, ?, ?)').run(id, adminId, hetHan, csrf);
  return { id, csrf, hetHan };
}

/** Đọc phiên còn hiệu lực (dọn phiên hết hạn luôn). */
export function docPhien(db: Db, sid: string | undefined) {
  if (!sid) return null;
  const now = new Date().toISOString();
  db.prepare('DELETE FROM session WHERE het_han <= ?').run(now);
  const row = db
    .prepare(
      `SELECT s.id, s.csrf, s.het_han, a.id AS admin_id, a.ten_dang_nhap
       FROM session s JOIN admin a ON a.id = s.admin_id
       WHERE s.id = ? AND s.het_han > ?`,
    )
    .get(sid, now) as { id: string; csrf: string; het_han: string; admin_id: number; ten_dang_nhap: string } | undefined;
  return row ?? null;
}

export function xoaPhien(db: Db, sid: string | undefined): void {
  if (sid) db.prepare('DELETE FROM session WHERE id = ?').run(sid);
}

/* -------------------------------------------------------------------------- */
/* Giới hạn đăng nhập theo IP                                                  */
/* -------------------------------------------------------------------------- */

interface Dem {
  lan: number[];
  chanToi: number;
}

const demTheoIp = new Map<string, Dem>();
const CUA_SO_MS = 60_000;
const TOI_DA = 10;

/**
 * Kiểm IP có đang bị chặn tạm không; trả số giây còn phải chờ (0 = được thử).
 * Sai quá 5 lần trong 1 phút ⇒ chặn 30 s × số lần vượt (tối đa 15 phút).
 */
export function conPhaiCho(ip: string, now = Date.now()): number {
  if (demTheoIp.size > TOI_DA * 20) {
    /* Dọn bớt để map không phình vô hạn khi bị quét diện rộng. */
    for (const [k, v] of demTheoIp) if (v.chanToi <= now && v.lan.every((t) => now - t > CUA_SO_MS)) demTheoIp.delete(k);
  }
  const d = demTheoIp.get(ip);
  if (!d) return 0;
  if (d.chanToi > now) return Math.ceil((d.chanToi - now) / 1000);
  return 0;
}

/** Ghi nhận một lần đăng nhập sai; trả số giây bị chặn (0 = chưa chặn). */
export function ghiSai(ip: string, now = Date.now()): number {
  const d = demTheoIp.get(ip) ?? { lan: [], chanToi: 0 };
  d.lan = d.lan.filter((t) => now - t <= CUA_SO_MS);
  d.lan.push(now);
  let chan = 0;
  if (d.lan.length > 5) {
    const vuot = d.lan.length - 5;
    const giay = Math.min(15 * 60, 30 * giayVuot(vuot));
    d.chanToi = now + giay * 1000;
    chan = giay;
  }
  demTheoIp.set(ip, d);
  return chan;
}

function giayVuot(vuot: number): number {
  return 2 ** Math.min(vuot - 1, 5);
}

/** Thành công ⇒ xoá lịch sử sai của IP. */
export function xoaSai(ip: string): void {
  demTheoIp.delete(ip);
}

/** Chỉ dùng trong test. */
export function datLaiDem(): void {
  demTheoIp.clear();
}
