import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TAI_LIEU } from '../../server/content-store.ts';

/**
 * Bước 10.2 — API nội dung qua HTTP: bản nháp → xuất bản (ghi `content/*.json`) → so sánh →
 * khôi phục. Dùng thư mục content sao chép để KHÔNG đụng `content/` thật của repo.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const MAT_KHAU = 'mat-khau-rat-dai-12+';

async function dungMoiTruong() {
  const dir = fs.mkdtempSync(path.join(import.meta.dirname, 'tmp-api-'));
  for (const k of TAI_LIEU) fs.copyFileSync(path.join(ROOT, 'content', `${k}.json`), path.join(dir, `${k}.json`));
  const { taoServer } = await import('../../server/api.ts');
  const app = await taoServer({ contentDir: dir, dbFile: ':memory:' });
  await app.inject({ method: 'POST', url: '/api/admin', payload: { ten: 'admin', mat_khau: MAT_KHAU } });
  const login = await app.inject({ method: 'POST', url: '/api/login', payload: { ten: 'admin', mat_khau: MAT_KHAU } });
  const csrf = (login.json() as { csrf: string }).csrf;
  const sid = login.cookies.find((c) => c.name === 'ht_sid')?.value as string;
  return { app, dir, csrf, sid };
}

describe('API nội dung — đủ vòng', () => {
  it('sửa nháp → xuất bản ghi tệp → lịch sử → so sánh → khôi phục', async () => {
    const { app, dir, csrf, sid } = await dungMoiTruong();
    try {
      const draft = (await app.inject({ method: 'GET', url: '/api/draft', cookies: { ht_sid: sid } })).json() as {
        noi_dung: Record<string, Record<string, unknown>>;
      };
      const goc = JSON.parse(fs.readFileSync(path.join(dir, 'ui.json'), 'utf8')).chung.trinh_chieu as string;

      /* Sửa một chữ trong nháp. */
      (draft.noi_dung.ui as { chung: { trinh_chieu: string } }).chung.trinh_chieu = 'Trình chiếu thử nghiệm';
      const luu = await app.inject({
        method: 'PUT',
        url: '/api/draft',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': csrf },
        payload: draft.noi_dung,
      });
      expect(luu.statusCode).toBe(200);
      /* Lưu nháp KHÔNG ghi lên content/. */
      expect(fs.readFileSync(path.join(dir, 'ui.json'), 'utf8')).not.toContain('Trình chiếu thử nghiệm');

      /* Xuất bản → ghi ra content/*.json. */
      const xb = await app.inject({
        method: 'POST',
        url: '/api/publish',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': csrf },
        payload: { noi_dung: draft.noi_dung, nhan: 'Thử xuất bản' },
      });
      expect(xb.statusCode).toBe(200);
      const xbj = xb.json() as { id: number };
      expect(fsb(path.join(dir, 'ui.json'))).toContain('Trình chiếu thử nghiệm');

      /* Nội dung công khai trả bản mới. */
      const cong = (await app.inject({ method: 'GET', url: '/api/content/ui' })).json() as {
        chung: { trinh_chieu: string };
      };
      expect(cong.chung.trinh_chieu).toBe('Trình chiếu thử nghiệm');

      /* Lịch sử có 2 bản. */
      const ls = (await app.inject({ method: 'GET', url: '/api/versions', cookies: { ht_sid: sid } })).json() as {
        versions: Array<{ id: number; nhan: string }>;
      };
      expect(ls.versions.length).toBe(2);
      expect(ls.versions[0]?.nhan).toBe('Thử xuất bản');

      /* So sánh bản 1 và bản 2. */
      const ss = (await app.inject({ method: 'GET', url: '/api/versions/1/2', cookies: { ht_sid: sid } })).json() as {
        khac_biet: Array<{ tai_lieu: string; duong: string }>;
      };
      expect(ss.khac_biet.map((k) => `${k.tai_lieu}.${k.duong}`)).toContain('ui.chung.trinh_chieu');

      /* Khôi phục bản 1 → giá trị gốc trở lại, thêm bản thứ 3. */
      const kp = await app.inject({
        method: 'POST',
        url: '/api/restore/1',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': csrf },
      });
      expect(kp.statusCode).toBe(200);
      expect(fsb(path.join(dir, 'ui.json'))).toContain(`"trinh_chieu": "${goc}"`);
      const ls2 = (await app.inject({ method: 'GET', url: '/api/versions', cookies: { ht_sid: sid } })).json() as {
        versions: unknown[];
      };
      expect(ls2.versions.length).toBe(3);

      /* Nhật ký có các thao tác. */
      const nk = (await app.inject({ method: 'GET', url: '/api/audit', cookies: { ht_sid: sid } })).json() as {
        nhat_ky: Array<{ hanh_dong: string }>;
      };
      const hanh = nk.nhat_ky.map((r) => r.hanh_dong);
      expect(hanh).toContain('luu-nhap');
      expect(hanh).toContain('xuat-ban');
      expect(hanh).toContain('khoi-phuc');

      /* Khôi phục bản không có ⇒ 404; khôi phục thiếu CSRF ⇒ 403. */
      expect(
        (await app.inject({ method: 'POST', url: '/api/restore/999', cookies: { ht_sid: sid }, headers: { 'x-csrf-token': csrf } }))
          .statusCode,
      ).toBe(404);
      expect((await app.inject({ method: 'POST', url: '/api/restore/1', cookies: { ht_sid: sid } })).statusCode).toBe(403);

      /* Sao lưu zip có chữ ký PK. */
      const zip = await app.inject({ method: 'GET', url: '/api/backup', cookies: { ht_sid: sid } });
      expect(zip.statusCode).toBe(200);
      expect(zip.rawPayload.subarray(0, 2).toString('latin1')).toBe('PK');

      void xbj;
    } finally {
      await app.close();
    }
  });

  it('xuất bản nội dung sai schema bị chặn 422, tệp giữ nguyên', async () => {
    const { app, dir, csrf, sid } = await dungMoiTruong();
    try {
      const truoc = fs.readFileSync(path.join(dir, 'site.json'), 'utf8');
      const r = await app.inject({
        method: 'POST',
        url: '/api/publish',
        cookies: { ht_sid: sid },
        headers: { 'x-csrf-token': csrf },
        payload: { noi_dung: { site: {} }, nhan: 'hỏng' },
      });
      expect(r.statusCode).toBe(422);
      expect(fs.readFileSync(path.join(dir, 'site.json'), 'utf8')).toBe(truoc);
    } finally {
      await app.close();
    }
  });
});

function fsb(p: string): string {
  return fs.readFileSync(p, 'utf8');
}
