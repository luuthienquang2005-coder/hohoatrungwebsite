/**
 * admin-create.ts — tạo tài khoản quản trị (`npm run admin:create`).
 *
 * Không có mật khẩu mặc định: tên + mật khẩu do người chạy lệnh nhập (mật khẩu ≥ 12 ký tự,
 * gõ ẩn nếu chạy trong terminal). Có thể truyền qua biến môi trường cho script không tương tác:
 *   HT_ADMIN_TEN=admin HT_ADMIN_MAT_KHAU='…' npm run admin:create
 */
import readline from 'node:readline';
import path from 'node:path';
import { moDb } from './db.ts';
import { MAT_KHAU_TOI_THIEU, taoAdmin } from './auth.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function hoi(cau: string, an: boolean): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((res) => {
    if (an) {
      /* Gõ ẩn mật khẩu: bỏ echo của readline. */
      const out = process.stdout;
      const goc = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
        if (s.includes('\n') || s.includes('\r')) out.write('\n');
      };
      rl.question(cau, (v) => {
        void goc;
        rl.close();
        res(v);
      });
      return;
    }
    rl.question(cau, (v) => {
      rl.close();
      res(v);
    });
  });
}

const ten = process.env.HT_ADMIN_TEN ?? (await hoi('Tên đăng nhập: ', false)).trim();
const matKhau =
  process.env.HT_ADMIN_MAT_KHAU ??
  (await hoi(`Mật khẩu (≥ ${MAT_KHAU_TOI_THIEU} ký tự): `, true));

if (!ten) {
  console.error('Thiếu tên đăng nhập.');
  process.exit(1);
}
if (matKhau.length < MAT_KHAU_TOI_THIEU) {
  console.error(`Mật khẩu phải có ít nhất ${MAT_KHAU_TOI_THIEU} ký tự.`);
  process.exit(1);
}

const db = moDb(path.join(ROOT, 'server', 'data.db'));
try {
  const id = await taoAdmin(db, ten, matKhau);
  console.info(`Đã tạo tài khoản "${ten}" (id ${id}).`);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  db.close();
}
