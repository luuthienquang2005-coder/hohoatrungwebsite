import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 4 — màn Mô phỏng lũ.
 *
 * Giá trị đỉnh kỳ vọng đọc từ `reference/golden/golden-values.json → flood` (bảng z14),
 * nhãn đọc từ `content/`. Kiểm: 5 trận, chạy/dừng/chạy lại, tốc độ, thanh thời gian,
 * pha + 4 KPI, ghi chú D4, bảng Mô hình ↔ Thiết kế (D5).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'golden', 'golden-values.json'), 'utf8')) as {
  flood: Record<string, { Qin_max: number; Qout_max: number; Z_max: number }>;
};
const ml = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'mo-phong-lu.json'), 'utf8')) as {
  nhan_bang_zfv: string;
  tran: Array<{ khoa: string; nhan: string }>;
  rep_thiet_ke: Record<string, [number, number]>;
  phat_lai: { toc_do: number[] };
  nhan: { pha: Record<string, string> };
};
const ui = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'ui.json'), 'utf8')) as {
  mo_phong_lu: {
    chay: string;
    dung: string;
    chay_lai: string;
    bang_title: string;
    cot_tran: string;
    cot_z_mo_hinh: string;
    cot_z_thiet_ke: string;
    cot_q_mo_hinh: string;
    cot_q_thiet_ke: string;
  };
};

function vn(x: number, n = 2): string {
  return x.toFixed(n).replace('.', ',');
}

async function mo(page: Page): Promise<void> {
  await page.goto('/#/mophonglu');
  await expect(page.locator('main .page.mo-phong-lu')).toBeVisible();
  await expect(page.locator('#flQi')).toBeVisible();
}

/** Chạy mô phỏng tới hết (bấm Chạy lại rồi tua thanh thời gian khi đang phát). */
async function chayHet(page: Page): Promise<void> {
  await page.getByRole('button', { name: ui.mo_phong_lu.chay_lai }).click();
  await expect(page.getByRole('button', { name: ui.mo_phong_lu.dung })).toBeVisible();
  await page.locator('#flR').evaluate((el: HTMLInputElement) => {
    const dat = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    dat?.call(el, '1000');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#flPh')).toHaveText(ml.nhan.pha.ket_thuc!);
}

test.describe('Mô phỏng lũ', () => {
  test('đủ 5 trận, có ghi chú D4 về bảng Z~F~V 2014', async ({ page }) => {
    await mo(page);
    for (const t of ml.tran) {
      await expect(page.getByRole('button', { name: t.nhan, exact: true })).toBeVisible();
    }
    await expect(page.locator('.fl-nguon')).toHaveText(ml.nhan_bang_zfv);
  });

  test('KPI đầu trận khớp golden z14.p1 (thời điểm 0)', async ({ page }) => {
    await mo(page);
    const t = golden.flood['z14.p1']!;
    await expect(page.locator('#flQi')).toContainText('97,2');
    await expect(page.locator('#flZ')).toContainText('+41,10');
    await expect(page.locator('#flPh')).toHaveText(ml.nhan.pha.bat_dau!);
    // Đỉnh lũ đến ghi ở chú thích phụ, lấy từ kết quả mô phỏng.
    await expect(page.locator('#flQiM')).toContainText(vn(t.Qin_max, 1));
    await expect(page.locator('#flQoM')).toContainText(vn(t.Qout_max, 1));
    await expect(page.locator('#flZM')).toContainText(vn(t.Z_max));
  });

  test('chạy, dừng bằng phím, chạy lại và tốc độ phát', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: ui.mo_phong_lu.chay, exact: true }).click();
    await expect(page.getByRole('button', { name: ui.mo_phong_lu.dung })).toBeVisible();
    await page.waitForTimeout(900);
    const tp = Number(await page.locator('.fl-gio').textContent().then((s) => (s ?? '').replace(',', '.').replace(/[^\d.]/g, '')));
    expect(tp).toBeGreaterThan(0);

    await page.getByRole('button', { name: ui.mo_phong_lu.dung }).click();
    await expect(page.getByRole('button', { name: ui.mo_phong_lu.chay, exact: true })).toBeVisible();

    for (const v of ml.phat_lai.toc_do) {
      const nut = page.getByRole('group', { name: /tốc độ/i }).getByRole('button', { name: `${vn(v, 1)}×` });
      await nut.click();
      await expect(nut).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('tua hết: pha kết thúc, Q xả lớn nhất và Z cao nhất khớp golden', async ({ page }) => {
    await mo(page);
    await chayHet(page);
    const t = golden.flood['z14.p1']!;
    await expect(page.locator('#flQoM')).toContainText(vn(t.Qout_max, 1));
    await expect(page.locator('#flZM')).toContainText(vn(t.Z_max));
    await expect(page.getByRole('button', { name: ui.mo_phong_lu.chay_lai }).first()).toBeVisible();
  });

  test('đổi trận: số liệu sang Lũ PMF, có tự phát lại', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: ml.tran.find((t) => t.khoa === 'pmf')!.nhan }).click();
    await expect(page.getByRole('button', { name: ui.mo_phong_lu.dung })).toBeVisible();
    const t = golden.flood['z14.pmf']!;
    await expect(page.locator('#flQiM')).toContainText(vn(t.Qin_max, 1));
    await expect(page.locator('#flQoM')).toContainText(vn(t.Qout_max, 1));
    await expect(page.locator('#flZM')).toContainText(vn(t.Z_max));
  });

  test('bảng Mô hình ↔ Thiết kế (D5): Z/Q mô hình khớp golden, cột thiết kế lấy REP', async ({ page }) => {
    await mo(page);
    const bang = page.locator('section.fl-so-sanh');
    await expect(bang.getByRole('heading')).toHaveText(ui.mo_phong_lu.bang_title);
    for (const [khoa, gk] of [
      ['p1', 'z14.p1'],
      ['p02', 'z14.p02'],
      ['pmf', 'z14.pmf'],
    ] as const) {
      const g = golden.flood[gk]!;
      const rep = ml.rep_thiet_ke[khoa]!;
      const dong = bang.locator('tbody tr', { hasText: ml.tran.find((t) => t.khoa === khoa)!.nhan });
      await expect(dong).toHaveCount(1);
      await expect(dong).toContainText(`+${vn(g.Z_max)}`);
      await expect(dong).toContainText(`+${vn(rep[0])}`);
      await expect(dong).toContainText(vn(g.Qout_max, 1));
      await expect(dong).toContainText(vn(rep[1], 1));
    }
  });
});
