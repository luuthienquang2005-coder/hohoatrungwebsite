import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Bước 11.4 — axe trên MỌI màn công khai, ở cả hai chủ đề và chế độ máy chiếu.
 * Chỉ chặn vi phạm `serious`/`critical` (CLAUDE.md §11: "axe không lỗi nghiêm trọng").
 */

const MAN = ['gioithieu', 'webgis', 'antoan', 'ct3d', 'mucnuoc', 'mophonglu', 'dulieu', 'hadu', 'so-mau-thuan'];
const CHE_DO = [
  { ten: 'sáng', theme: 'light', projector: false },
  { ten: 'tối', theme: 'dark', projector: false },
  { ten: 'máy chiếu', theme: 'light', projector: true },
];

for (const cd of CHE_DO) {
  test.describe(`axe — ${cd.ten}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.addInitScript(
        ([theme, mc]) => {
          try {
            localStorage.setItem('ht-theme', String(theme));
            const mcB = Boolean(mc);
            if (mcB) localStorage.setItem('ht-projector', '1');
            else localStorage.removeItem('ht-projector');
          } catch {
            /* ignore */
          }
        },
        [cd.theme, cd.projector],
      );
    });

    for (const man of MAN) {
      test(`${man}: không vi phạm nghiêm trọng`, async ({ page }) => {
        await page.goto(`/#/${man}`);
        /* Màn 3D cần thời gian dựng; chờ trạng thái tải biến mất để axe quét DOM ổn định. */
        await page.waitForTimeout(man === 'antoan' || man === 'ct3d' ? 6000 : 800);
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(
          serious,
          `${man} (${cd.ten}):\n${serious.map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`).join('\n')}`,
        ).toEqual([]);
      });
    }
  });
}
