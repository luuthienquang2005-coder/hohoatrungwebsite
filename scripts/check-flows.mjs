#!/usr/bin/env node
/**
 * check-flows.mjs — Kiểm tra các luồng nghiệp vụ bằng trình duyệt thật.
 *
 *  1. Đăng nhập Admin qua giao diện
 *  2. Sửa nội dung → Lưu → xác nhận trang chính đổi ngay
 *  3. Khôi phục bản gốc → xác nhận trở lại
 *  4. Đăng xuất → /admin bị chặn
 *  5. Chế độ Trình diễn: mở, chuyển bước bằng bàn phím, thoát bằng Esc
 *  6. Trang 3D: đổi mực nước, chuyển tab mặt cắt — không lỗi console
 *
 * Chạy: node scripts/check-flows.mjs [baseUrl]
 */

import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
];

const IGNORE = [/DevTools/i, /SwiftShader/i, /GroupMarkerNotSet/i, /Automatic fallback/i, /favicon/i];

let failures = 0;
const ok = (m) => process.stdout.write(`OK  ${m}\n`);
const bad = (m) => {
  failures++;
  process.stdout.write(`!!  ${m}\n`);
};

async function findChrome() {
  const fs = await import("node:fs/promises");
  for (const p of CHROME) {
    try {
      await fs.access(p);
      return p;
    } catch {
      /* thử tiếp */
    }
  }
  throw new Error("Không tìm thấy Chrome/Edge");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const browser = await puppeteer.launch({
    executablePath: await findChrome(),
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 950 });

  const errors = [];
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !IGNORE.some((re) => re.test(t))) errors.push(t.slice(0, 180));
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + String(e).slice(0, 180)));

  /* ---------------------------- 1. Đăng nhập ---------------------------- */
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle2" });
  await page.type('input[autocomplete="username"]', "admin");
  await page.type('input[autocomplete="current-password"]', "HoaTrung@2026");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await sleep(1200);
  if (page.url().includes("/admin") && !page.url().includes("/login")) ok("Đăng nhập → vào được /admin");
  else bad(`Đăng nhập thất bại (url=${page.url()})`);

  /* --------------------------- 2. Sửa + Lưu ----------------------------- */
  const marker = `KIEM-TRA-${Date.now().toString().slice(-6)}`;
  // Tab (a) đang mở sẵn: sửa ô "Dòng nhãn nhỏ"
  const field = await page.$("input.input");
  if (!field) {
    bad("Không thấy ô nhập ở tab Thông tin chung");
  } else {
    const inputs = await page.$$("input.input");
    // Ô đầu tiên là "Tên hệ thống"; ô thứ 6 là kicker (sau 6 ô định danh).
    // An toàn hơn: cuộn tới nhãn "Dòng nhãn nhỏ" và lấy input kế tiếp.
    const kicker = await page.evaluateHandle(() => {
      const labels = [...document.querySelectorAll("label.field")];
      const l = labels.find((x) => x.textContent?.includes("Dòng nhãn nhỏ"));
      return l ? l.querySelector("input") : null;
    });
    const el = kicker.asElement();
    if (!el) {
      bad("Không thấy ô 'Dòng nhãn nhỏ'");
    } else {
      await el.evaluate((n) => {
        n.value = "";
      });
      await el.type(marker);
      await sleep(300);
      const saveBtn = await page.evaluateHandle(() => {
        const btns = [...document.querySelectorAll("button")];
        return btns.find((b) => b.textContent?.includes("Lưu thay đổi")) ?? null;
      });
      const sb = saveBtn.asElement();
      if (!sb) bad("Không thấy nút Lưu thay đổi");
      else {
        await sb.click();
        await sleep(2200);
        const saved = await page.evaluate(async () => {
          const r = await fetch("/api/cms", { cache: "no-store" });
          const j = await r.json();
          return j.cms?.homepage?.hero?.kicker ?? "";
        });
        if (saved === marker) ok("Lưu CMS thành công");
        else bad(`Lưu CMS không khớp (nhận "${saved.slice(0, 40)}")`);

        // Trang chính phải hiện ngay
        const home = await browser.newPage();
        await home.goto(`${BASE}/`, { waitUntil: "networkidle2" });
        await sleep(800);
        const txt = await home.evaluate(() => document.body.innerText);
        if (txt.includes(marker)) ok("Trang chính cập nhật ngay sau khi lưu");
        else bad("Trang chính KHÔNG cập nhật sau khi lưu");
        await home.close();
      }
    }
    void inputs;
    void field;
  }

  /* ------------------------- 3. Khôi phục gốc --------------------------- */
  // Hộp thoại xác nhận 2 bước: dùng handler bền (không dùng once hai lần).
  page.on("dialog", (d) => {
    void d.accept().catch(() => {});
  });
  await page.evaluate(() => {
    document.querySelectorAll("button").forEach((b) => {
      if (b.textContent?.includes("Khôi phục bản gốc")) b.click();
    });
  });
  await sleep(2500);
  const afterReset = await page.evaluate(async () => {
    const r = await fetch("/api/cms", { cache: "no-store" });
    const j = await r.json();
    return j.cms?.homepage?.hero?.kicker ?? "";
  });
  if (!afterReset.includes(marker)) ok("Khôi phục bản gốc thành công");
  else bad("Khôi phục bản gốc không có tác dụng");

  /* ---------------------------- 4. Đăng xuất ---------------------------- */
  await page.evaluate(() => {
    document.querySelectorAll("button").forEach((b) => {
      if (b.textContent?.includes("Đăng xuất")) b.click();
    });
  });
  await sleep(1800);
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle2" });
  await sleep(600);
  if (page.url().includes("/admin/login")) ok("Sau đăng xuất, /admin bị chặn về trang đăng nhập");
  else bad(`Sau đăng xuất vẫn vào được /admin (url=${page.url()})`);

  /* ------------------------ 5. Chế độ Trình diễn ------------------------ */
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await sleep(800);
  await page.evaluate(() => {
    document.querySelectorAll("button").forEach((b) => {
      if (b.textContent?.includes("Trình diễn")) b.click();
    });
  });
  await sleep(1200);
  let bar = await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Chế độ trình diễn hội đồng"]');
    return el ? el.textContent?.slice(0, 60) : null;
  });
  if (bar) ok(`Mở được thanh trình diễn: "${bar.replace(/\s+/g, " ").trim().slice(0, 42)}…"`);
  else bad("Không mở được thanh trình diễn");

  await page.keyboard.press("ArrowRight");
  await sleep(1500);
  const step2 = await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Chế độ trình diễn hội đồng"]');
    return el?.textContent?.includes("2/6") ?? false;
  });
  if (step2) ok("Phím → chuyển sang bước 2");
  else bad("Phím → không chuyển bước");

  await page.keyboard.press("Escape");
  await sleep(700);
  const closed = await page.evaluate(() => !document.querySelector('[aria-label="Chế độ trình diễn hội đồng"]'));
  if (closed) ok("Phím Esc thoát chế độ trình diễn");
  else bad("Esc không thoát được");

  /* ------------------------- 6. Trang 3D tương tác ---------------------- */
  errors.length = 0;
  await page.goto(`${BASE}/twin-3d`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas", { timeout: 30000 }).catch(() => {});
  await sleep(9000);

  const gl = await page.evaluate(() => {
    const c = document.querySelector("canvas");
    if (!c) return false;
    const ctx = c.getContext("webgl2") || c.getContext("webgl");
    return Boolean(ctx) && c.width > 0;
  });
  if (gl) ok("WebGL khởi tạo thành công trên trang 3D");
  else bad("Không có WebGL context trên trang 3D");

  // Bấm lần lượt các tab mặt cắt
  for (const label of ["Ngang đập", "Dọc tim đập", "Dọc tràn", "Dọc cống", "Tổng thể"]) {
    const clicked = await page.evaluate((lb) => {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === lb);
      if (b) {
        b.click();
        return true;
      }
      return false;
    }, label);
    if (!clicked) bad(`Không thấy tab mặt cắt "${label}"`);
    await sleep(700);
  }
  ok("Đã chuyển qua 5 tab mặt cắt");

  // Đổi mực nước bằng nút preset MNDBT
  const preset = await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === "MNDBT");
    if (b) {
      b.click();
      return true;
    }
    return false;
  });
  if (preset) ok("Đặt mực nước về MNDBT trên 3D");
  else bad("Không thấy nút MNDBT trên 3D");
  await sleep(1400);

  if (errors.length === 0) ok("Không có lỗi console trên trang 3D");
  else {
    bad(`Có ${errors.length} lỗi console trên trang 3D`);
    for (const e of errors.slice(0, 5)) process.stdout.write(`      ${e}\n`);
  }

  await browser.close();
  process.stdout.write(`\n${failures === 0 ? "✓ TẤT CẢ LUỒNG ĐẠT" : `✗ ${failures} mục cần xử lý`}\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  process.stderr.write("\nLỖI: " + (e?.stack || e) + "\n");
  process.exit(2);
});
