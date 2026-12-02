import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import path from 'node:path';
import { moDb } from '../../server/db.ts';
import { bam, conPhaiCho, datLaiDem, ghiSai, kiemMatKhau, taoAdmin, taoPhien, docPhien, xoaPhien } from '../../server/auth.ts';

/**
 * Bước 10.1 — xác thực: argon2id, phiên, CSRF, giới hạn đăng nhập.
 * Chạy server thật qua `fastify.inject()` với CSDL trong bộ nhớ.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');

async function taoApp() {
  const { taoServer } = await import('../../server/api.ts');
  return taoServer({ contentDir: path.join(ROOT, 'content'), dbFile: ':memory:' });
}

const MAT_KHAU = 'mat-khau-rat-dai-12+';

describe('auth — argon2id và phiên', () => {
  it('băm khác mật khẩu gốc và kiểm đúng/sai', async () => {
    const db = moDb(':memory:');
    await taoAdmin(db, 'admin', MAT_KHAU);
    const row = db.prepare('SELECT mat_khau FROM admin WHERE ten_dang_nhap = ?').get('admin') as { mat_khau: string };
    expect(row.mat_khau).not.toBe(MAT_KHAU);
    expect(row.mat_khau.startsWith('$argon2id$')).toBe(true);
    expect(await kiemMatKhau(row.mat_khau, MAT_KHAU)).toBe(true);
    expect(await kiemMatKhau(row.mat_khau, `${MAT_KHAU}x`)).toBe(false);
    db.close();
  });

  it('từ chối mật khẩu ngắn hơn 12 ký tự và tên trùng', async () => {
    const db = moDb(':memory:');
    await expect(taoAdmin(db, 'a', 'ngan')).rejects.toThrow(/12/);
    await taoAdmin(db, 'a', MAT_KHAU);
    await expect(taoAdmin(db, 'a', MAT_KHAU)).rejects.toThrow(/đã tồn tại/);
    db.close();
  });

  it('phiên đổi ID mỗi lần đăng nhập, hết hạn thì không đọc được', () => {
    const db = moDb(':memory:');
    const id = db
      .prepare('INSERT INTO admin (ten_dang_nhap, mat_khau, tao_luc) VALUES (?, ?, ?)')
      .run('a', 'x', new Date().toISOString()).lastInsertRowid as number;
    const p1 = taoPhien(db, id);
    expect(docPhien(db, p1.id)?.csrf).toBe(p1.csrf);
    const p2 = taoPhien(db, id);
    expect(p2.id).not.toBe(p1.id);
    expect(docPhien(db, p1.id)).toBeNull();
    db.prepare('UPDATE session SET het_han = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), p2.id);
    expect(docPhien(db, p2.id)).toBeNull();
    xoaPhien(db, p2.id);
    db.close();
  });
});

describe('auth — giới hạn đăng nhập', () => {
  beforeEach(() => datLaiDem());
  afterEach(() => datLaiDem());

  it('5 lần sai liên tiếp chưa chặn; lần thứ 6 bị chặn và lùi dần', () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i += 1) expect(ghiSai('1.1.1.1', t)).toBe(0);
    expect(conPhaiCho('1.1.1.1', t)).toBe(0);
    const chan = ghiSai('1.1.1.1', t);
    expect(chan).toBeGreaterThan(0);
    expect(conPhaiCho('1.1.1.1', t)).toBe(chan);
    /* IP khác không bị ảnh hưởng. */
    expect(conPhaiCho('2.2.2.2', t)).toBe(0);
  });

  it('cửa sổ 1 phút làm mới số lần đếm', () => {
    const t = 2_000_000;
    for (let i = 0; i < 4; i += 1) ghiSai('3.3.3.3', t);
    expect(ghiSai('3.3.3.3', t + 61_000)).toBe(0); // 4 lần cũ nằm ngoài cửa sổ
  });
});

describe('server API — đăng nhập, CSRF, khóa tạm', () => {
  it('đăng nhập sai bị từ chối; thiếu CSRF khi lưu nháp bị 403; đúng CSRF và zod hợp lệ thì 200', async () => {
    const app = await taoApp();
    try {
      await app.inject({ method: 'POST', url: '/api/admin', payload: { ten: 'admin', mat_khau: MAT_KHAU } });

      const sai = await app.inject({ method: 'POST', url: '/api/login', payload: { ten: 'admin', mat_khau: 'sai-mat-khau' } });
      expect(sai.statusCode).toBe(401);

      const ok = await app.inject({ method: 'POST', url: '/api/login', payload: { ten: 'admin', mat_khau: MAT_KHAU } });
      expect(ok.statusCode).toBe(200);
      const body = ok.json() as { csrf: string };
      const sid = ok.cookies.find((c) => c.name === 'ht_sid')?.value as string;
      expect(sid).toBeTruthy();
      expect(body.csrf).toHaveLength(48);
      /* Cookie HttpOnly + SameSite=Strict. */
      const raw = ok.headers['set-cookie'] as string;
      expect(raw).toMatch(/HttpOnly/i);
      expect(raw).toMatch(/SameSite=Strict/i);

      const draft = (await app.inject({ method: 'GET', url: '/api/draft', cookies: { ht_sid: sid } })).json() as {
        noi_dung: Record<string, unknown>;
      };
      expect(draft.noi_dung.site).toBeTruthy();

      /* Thiếu CSRF ⇒ 403. */
      const thieu = await app.inject({
        method: 'PUT',
        url: '/api/draft',
        cookies: { ht_sid: sid },
        payload: draft.noi_dung,
      });
      expect(thieu.statusCode).toBe(403);

      /* Sai CSRF ⇒ 403. */
      const saiCsrf = await app.inject({
        method: 'PUT',
        url: '/api/draft',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': 'khong-dung' },
        payload: draft.noi_dung,
      });
      expect(saiCsrf.statusCode).toBe(403);

      /* Đúng CSRF + nội dung hợp lệ ⇒ 200. */
      const dung = await app.inject({
        method: 'PUT',
        url: '/api/draft',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': body.csrf },
        payload: draft.noi_dung,
      });
      expect(dung.statusCode).toBe(200);

      /* Nội dung hỏng (sai site) ⇒ 422 kèm danh sách lỗi. */
      const hong = await app.inject({
        method: 'PUT',
        url: '/api/draft',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': body.csrf },
        payload: { ...draft.noi_dung, site: { sai: 1 } },
      });
      expect(hong.statusCode).toBe(422);
      const hj = hong.json() as { chi_tiet: string[] };
      expect(hj.chi_tiet.join(' ')).toContain('site:');
    } finally {
      await app.close();
    }
  });

  it('sai 6 lần liên tiếp ⇒ lần 7 bị 429 (khóa tạm)', async () => {
    datLaiDem();
    const app = await taoApp();
    try {
      await app.inject({ method: 'POST', url: '/api/admin', payload: { ten: 'admin', mat_khau: MAT_KHAU } });
      let cuoi = 0;
      for (let i = 0; i < 6; i += 1) {
        const r = await app.inject({ method: 'POST', url: '/api/login', payload: { ten: 'admin', mat_khau: 'sai' } });
        cuoi = r.statusCode;
      }
      expect(cuoi).toBe(401);
      const khoa = await app.inject({ method: 'POST', url: '/api/login', payload: { ten: 'admin', mat_khau: MAT_KHAU } });
      expect(khoa.statusCode).toBe(429);
    } finally {
      datLaiDem();
      await app.close();
    }
  });

  it('chưa đăng nhập: các route quản trị trả 401', async () => {
    const app = await taoApp();
    try {
      for (const u of ['/api/draft', '/api/versions', '/api/audit']) {
        expect((await app.inject({ method: 'GET', url: u })).statusCode).toBe(401);
      }
      expect((await app.inject({ method: 'GET', url: '/api/content/site' })).statusCode).toBe(200);
      expect((await app.inject({ method: 'GET', url: '/api/content/khong-co' })).statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });
});

/* Giữ import để kiểm tra kiểu không báo thừa. */
void bam;
