#!/usr/bin/env node
/**
 * check-runtime.mjs — Kiểm tra ứng dụng đang chạy bằng trình duyệt thật.
 *
 * Với mỗi route, mở trang trong Chrome headless và ghi lại:
 *   · lỗi console (console.error, pageerror)
 *   · cảnh báo hydration / React
 *   · yêu cầu mạng thất bại (404, 500)
 *   · tràn ngang (scrollWidth > clientWidth + 1)
 *   · sự hiện diện của chữ tiếng Việt có dấu
 *
 * Dùng Chrome sẵn có trên máy nên không phải tải Chromium.
 * Chạy: node scripts/check-runtime.mjs [baseUrl]
 */

import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://localhost:3000";

const CHROME_CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

const ROUTES = [
  { path: "/", name: "Giới thiệu", mustSee: "Hồ Hòa Trung" },
  { path: "/dieu-hanh", name: "Điều hành", mustSee: "Mực nước đỉnh" },
  { path: "/so-sanh", name: "So sánh A/B", mustSee: "Kịch bản" },
  { path: "/du-lieu", name: "Dữ liệu", mustSee: "thành phần" },
  { path: "/twin-3d", name: "3D & BIM", mustSee: null, wait: 9000 },
  { path: "/webgis", name: "WebGIS", mustSee: null, wait: 7000 },
  { path: "/portal", name: "Cổng hạ du", mustSee: "Hòa Trung" },
  { path: "/admin/login", name: "Đăng nhập", mustSee: "Quản trị" },
];

/** Bỏ qua các cảnh báo không hành động được (font, dev overlay, WebGL software). */
const IGNORE = [
  /Download the React DevTools/i,
  /SwiftShader/i,
  /GroupMarkerNotSet/i,
  /Automatic fallback to software WebGL/i,
  /Failed to load resource: net::ERR_(CONNECTION|BLOCKED)/i,
  /favicon/i,
  /net::ERR_ABORTED/i,
];

async function findChrome() {
  const fs = await import("node:fs/promises");
  for (const p of CHROME_CANDIDATES) {
    try {
      await fs.access(p);
      return p;
    } catch {
      /* thử tiếp */
    }
  }
  throw new Error("Không tìm thấy Chrome/Edge trên máy");
}

async function main() {
  const executablePath = await findChrome();
  process.stdout.write(`  · Trình duyệt: ${executablePath.split("/").slice(-1)[0]}\n`);

  const browser = await puppeteer.launch({
    executablePath,
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--enable-unsafe-swiftshader",
      "--use-gl=swiftshader",
      "--window-size=1440,900",
    ],
  });

  let failures = 0;

  for (const route of ROUTES) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

    const errors = [];
    const warnings = [];
    const netFails = [];

    page.on("console", (msg) => {
      const text = msg.text();
      if (IGNORE.some((re) => re.test(text))) return;
      if (msg.type() === "error") errors.push(text.slice(0, 200));
      else if (msg.type() === "warning" && /hydrat|did not match|validateDOMNesting/i.test(text)) {
        warnings.push(text.slice(0, 200));
      }
    });
    page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));
    page.on("requestfailed", (r) => netFails.push(`${r.url().slice(0, 120)} ${r.failure()?.errorText ?? ""}`));
    page.on("response", (r) => {
      if (r.status() >= 400 && !r.url().includes("favicon")) netFails.push(`${r.status()} ${r.url().slice(0, 120)}`);
    });

    let status = 0;
    try {
      const resp = await page.goto(`${BASE}${route.path}`, {
        // Trang 3D nạp nhiều tài nguyên lớn và có vòng lặp render liên tục,
        // "networkidle2" khó đạt → dùng domcontentloaded rồi chờ canvas.
        waitUntil: route.path === "/twin-3d" ? "domcontentloaded" : "networkidle2",
        timeout: 45000,
      });
      if (route.path === "/twin-3d") {
        await page.waitForSelector("canvas", { timeout: 30000 }).catch(() => {});
      }
      status = resp?.status() ?? 0;
      await new Promise((r) => setTimeout(r, route.wait ?? 1400));
    } catch (e) {
      errors.push(`goto: ${e?.message ? String(e.message).slice(0, 160) : String(e).slice(0, 160)}`);
    }

    const info = await page.evaluate(() => {
      const de = document.documentElement;
      const overflow = de.scrollWidth - de.clientWidth;
      const bodyText = document.body.innerText || "";
      // Đếm canvas có context WebGL sống.
      const canvases = [...document.querySelectorAll("canvas")].map((c) => {
        const gl = c.getContext("webgl2") || c.getContext("webgl");
        return { w: c.width, h: c.height, gl: Boolean(gl) };
      });
      return {
        overflow,
        text: bodyText.slice(0, 20000),
        canvases,
        title: document.title,
        buttons: document.querySelectorAll("button").length,
      };
    });

    const visible = route.mustSee
      ? info.text.toLocaleLowerCase("vi").includes(route.mustSee.toLocaleLowerCase("vi"))
      : true;
    const glOk = route.path === "/twin-3d" ? info.canvases.some((c) => c.gl && c.w > 0) : true;
    const ok = status === 200 && errors.length === 0 && warnings.length === 0 && netFails.length === 0 && info.overflow <= 1 && visible && glOk;

    if (!ok) failures++;

    const mark = ok ? "OK " : "!! ";
    process.stdout.write(
      `${mark}${route.path.padEnd(14)} status=${status} overflow=${info.overflow}px ` +
        `canvas=${info.canvases.length}${route.path === "/twin-3d" ? `(webgl=${glOk ? "yes" : "no"})` : ""} ` +
        `err=${errors.length} warn=${warnings.length} net=${netFails.length}` +
        `${!visible ? " THIEU_NOI_DUNG" : ""}\n`,
    );

    for (const e of errors.slice(0, 4)) process.stdout.write(`      ERROR  ${e}\n`);
    for (const w of warnings.slice(0, 4)) process.stdout.write(`      WARN   ${w}\n`);
    for (const n of netFails.slice(0, 4)) process.stdout.write(`      NET    ${n}\n`);

    await page.close();
  }

  // Kiểm tra mobile 390×844 cho các trang chính
  process.stdout.write("\n  — Kiểm tra mobile 390×844 —\n");
  for (const route of ["/", "/dieu-hanh", "/du-lieu", "/portal"]) {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle2", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 900));
    const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const ok = o <= 1;
    if (!ok) failures++;
    process.stdout.write(`${ok ? "OK " : "!! "}${route.padEnd(14)} overflow=${o}px\n`);
    await page.close();
  }

  await browser.close();
  process.stdout.write(`\n${failures === 0 ? "✓ TẤT CẢ ĐẠT" : `✗ ${failures} mục cần xử lý`}\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  process.stderr.write("\nLỖI KIỂM TRA: " + (e?.stack || e) + "\n");
  process.exit(2);
});
