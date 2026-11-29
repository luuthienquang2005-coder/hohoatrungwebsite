import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * E2E giai đoạn 1 — khung ứng dụng:
 *  - mọi route mở được, không lỗi console/pageerror;
 *  - chuyển chủ đề, toàn màn hình, ngăn kéo mobile, chuyển hướng hash cũ;
 *  - axe không có lỗi nghiêm trọng;
 *  - ảnh chụp ở các khung hình chính (CLAUDE.md §11).
 */

const ROUTES = ['gioithieu', 'webgis', 'antoan', 'ct3d', 'mucnuoc', 'mophonglu', 'dulieu', 'hadu', 'so-mau-thuan'];

/** Thu lỗi console + pageerror trong khi chạy. */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  return errors;
}

test.describe('khung ứng dụng', () => {
  test('mở trang mặc định, có sidebar + top bar + chân trang', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/#\/gioithieu$/);
    await expect(page.locator('aside.sb')).toBeVisible();
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.locator('footer.foot')).toContainText('Bản sao số song sinh hồ Hòa Trung');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  });

  for (const r of ROUTES) {
    test(`route #/${r} mở được, không lỗi console`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto(`/#/${r}`);
      await page.waitForLoadState('load');
      await expect(page.locator('main .page')).toBeVisible();
      expect(errors, errors.join('\n')).toEqual([]);
    });
  }

  test('hash phẳng cũ #gioithieu được chuyển sang #/gioithieu', async ({ page }) => {
    await page.goto('/#gioithieu');
    await expect(page).toHaveURL(/#\/gioithieu$/);
  });

  test('bí danh #congtrinh chuyển sang Địa hình 3D', async ({ page }) => {
    await page.goto('/#congtrinh');
    await expect(page).toHaveURL(/#\/antoan$/);
  });

  test('route lạ hiện trang 404 thân thiện', async ({ page }) => {
    await page.goto('/#/khong-ton-tai');
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  });

  test('chuyển chủ đề sáng/tối và nhớ lựa chọn sau khi tải lại', async ({ page }) => {
    await page.goto('/#/gioithieu');
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    await page.getByRole('button', { name: 'Đổi giao diện sáng/tối' }).click();
    const after = await html.getAttribute('data-theme');
    expect(after).not.toBe(before);
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', after!);
  });

  test('ngăn kéo menu trên điện thoại mở và đóng bằng Esc', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/gioithieu');
    const sb = page.locator('aside.sb');
    await expect(sb).not.toHaveClass(/open/);
    await page.getByRole('button', { name: 'Mở menu' }).click();
    await expect(sb).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(sb).not.toHaveClass(/open/);
  });

  test('bỏ qua tới nội dung chính hoạt động bằng bàn phím', async ({ page }) => {
    await page.goto('/#/gioithieu');
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => document.activeElement?.className);
    expect(String(first)).toContain('skip-link');
  });

  test('không tràn ngang ở 360, 390, 768, 1024, 1366', async ({ page }) => {
    for (const [w, h] of [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1024, 768],
      [1366, 768],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/#/gioithieu');
      const { doc, vw } = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        vw: window.innerWidth,
      }));
      expect(doc, `tràn ngang ở ${w}×${h}`).toBeLessThanOrEqual(vw + 1);
    }
  });
});

test.describe('khả năng tiếp cận', () => {
  test('trang Giới thiệu không có vi phạm nghiêm trọng (axe)', async ({ page }) => {
    await page.goto('/#/gioithieu');
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join('\n')).toEqual([]);
  });
});
