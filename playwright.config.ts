import { defineConfig, devices } from '@playwright/test';

/**
 * Cấu hình Playwright cho e2e + ảnh chụp.
 * Dev server do Playwright tự bật (vite preview sau build, hoặc vite dev).
 * Chạy: npm run test:e2e   |   npm run shots
 */
export default defineConfig({
  testDir: './tests',
  testMatch: ['e2e/**/*.spec.ts', 'visual/**/*.spec.ts'],
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  /* Quản trị cần máy chủ thật (API + content/) — chạy trên `vite preview` của bản build. */
  projects: [
    {
      name: 'chromium',
      testIgnore: ['**/quan-tri.spec.ts'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'server',
      testMatch: ['**/quan-tri.spec.ts'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 }, baseURL: 'http://127.0.0.1:4390' },
    },
  ],
  webServer: {
    // Gọi thẳng Node + vite (không qua npm) để chạy được cả khi npm không có trong PATH (Windows).
    command: 'node node_modules/vite/bin/vite.js --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
