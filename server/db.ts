/**
 * db.ts — SQLite (better-sqlite3) cho phiên đăng nhập, lịch sử nội dung, nhật ký.
 *
 * Ba bảng:
 *  - `admin`   — tài khoản quản trị (mật khẩu argon2id; KHÔNG có mật khẩu mặc định).
 *  - `session` — phiên đăng nhập (ID ngẫu nhiên 256 bit, hết hạn 8 giờ, xoá khi đăng xuất).
 *  - `version` — mỗi lần xuất bản ghi một bản: nhãn, thời điểm, người làm, toàn bộ nội dung JSON
 *                (để xem/so sánh/khôi phục), và số thứ tự.
 *  - `audit`   — nhật ký thao tác (đăng nhập, lưu nháp, xuất bản, khôi phục, đổi mật khẩu…).
 *  - `draft`   — bản nháp hiện tại (một hàng duy nhất).
 *
 * Chỉ dùng SQLite đồng bộ của better-sqlite3 — mọi thao tác ghi ngắn, không chặn vòng sự kiện.
 */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface AdminRow {
  id: number;
  ten_dang_nhap: string;
  mat_khau: string;
  tao_luc: string;
}

export interface SessionRow {
  id: string;
  admin_id: number;
  het_han: string;
  csrf: string;
}

export interface VersionRow {
  id: number;
  nhan: string;
  thoi_diem: string;
  nguoi: string;
  noi_dung: string;
}

export interface DraftRow {
  id: number;
  thoi_diem: string;
  nguoi: string;
  noi_dung: string;
}

export interface AuditRow {
  id: number;
  thoi_diem: string;
  nguoi: string;
  hanh_dong: string;
  chi_tiet: string;
}

export type Db = ReturnType<typeof moDb>;

/** Mở (hoặc tạo) cơ sở dữ liệu tại `tep`; `:memory:` dùng cho test. */
export function moDb(tep: string) {
  if (tep !== ':memory:') fs.mkdirSync(path.dirname(tep), { recursive: true });
  const db = new Database(tep);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ten_dang_nhap TEXT NOT NULL UNIQUE,
      mat_khau TEXT NOT NULL,
      tao_luc TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS session (
      id TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL REFERENCES admin(id) ON DELETE CASCADE,
      het_han TEXT NOT NULL,
      csrf TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS version (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nhan TEXT NOT NULL,
      thoi_diem TEXT NOT NULL,
      nguoi TEXT NOT NULL,
      noi_dung TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS draft (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      thoi_diem TEXT NOT NULL,
      nguoi TEXT NOT NULL,
      noi_dung TEXT NOT NULL
    );
    /* Bản nháp dữ liệu nặng (mực nước theo năm) — tách khỏi content/ vì tệp nằm ở public/data. */
    CREATE TABLE IF NOT EXISTS draft_data (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      thoi_diem TEXT NOT NULL,
      nguoi TEXT NOT NULL,
      noi_dung TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thoi_diem TEXT NOT NULL,
      nguoi TEXT NOT NULL,
      hanh_dong TEXT NOT NULL,
      chi_tiet TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ix_session_admin ON session(admin_id);
    CREATE INDEX IF NOT EXISTS ix_audit_time ON audit(thoi_diem);
  `);
  return db;
}
