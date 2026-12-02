# TIẾN ĐỘ — HT-HydroTwin

> Claude Code cập nhật file này sau mỗi phiên (CLAUDE.md §12). Mỗi phiên làm **một giai đoạn** trong `PROMPTS.md`.
> Cột "Quyết định cần" chỉ mở khi có mục cần chủ dự án trả lời; xem `docs/QUYET_DINH.md`.

## Trạng thái tổng

| # | Giai đoạn | Trạng thái | Ngày | Ghi chú |
|---|---|---|---|---|
| 0 | Khảo sát và xác nhận | ✅ Xong | 2026-11-29 | Tách + kiểm `reference/` 43 file; chụp 8 màn × 2 chủ đề (32 ảnh); kiểm 30+ con số của tài liệu phân tích; D1–D11 đã chốt trong `QUYET_DINH.md`; commit khởi tạo. |
| 1 | Khung dự án, hệ thiết kế, nội dung | ✅ Xong | 2026-11-29 | Vite 8 + React 19 + TS 6 strict, Tailwind v4, Radix, zod, react-router 8 (HashRouter); `shared/` 14 schema; `tools/seed-content.mjs` tất định + 46 test đối chiếu; token 2 chủ đề + máy chiếu; 128 cặp màu đạt AA; khung sidebar/top bar/ngăn kéo/404/`_ds`; 145 ảnh ma trận; 18 e2e. |
| 2 | Lõi tính toán (engine) + golden | ✅ Xong | 2026-11-30 | 11 module `src/engine/` + lớp `src/workers/engine-service.ts` + `terrain.worker.ts`; test golden 129 ca (4 tệp, gồm 1 tệp vi sai) + toàn bộ 214 ca xanh; typecheck/lint/build sạch; `verify:ref` 43 file khớp. |
| 3 | Trang Giới thiệu | ✅ Xong | 2026-11-30 | Đủ nội dung gốc (hero, UAV/bản đồ, 8 mục vị trí, thước mực nước, 3 mực nước, 3 dung tích + nguồn D3, 3 thẻ đầu mối, 4 bộ địa hình); khoảnh khắc chuyển động đồng mức DEM 2026; 148 ảnh ma trận sạch; 25 e2e + 216 unit xanh. |
| 4 | Điều tiết hồ + Mô phỏng lũ | ✅ Xong | 2026-11-30 | Z~F~V (4 KPI, 5 mốc, z14/z23, mặt cắt SVG theo tỉ lệ 6/12 px/m, nước dâng/rút mượt), mực nước thực đo (3 chế độ, KPI, tooltip, ngày thiếu, CSV, nhiệt), mô phỏng lũ (5 trận, phát 0,5×–4×, 2 trục, bảng D5). D1/D4/D5/D6 đúng quyết định; 216 unit + 40 e2e xanh. |
| 5 | Địa hình 3D | ✅ Xong | 2026-12-01 | Đủ 4 bộ địa hình, mực nước 0–60 bước 0,05 + "Lúc bay", F/W, Ảnh màu/Cao độ, đồng mức, phóng đại đứng, độ chi tiết lưới, đọc X/Y/Z + ghim điểm, mặt cắt nhiều năm (kéo/đổi cao/phóng/thu gọn, zoom–pan, CSV), "Nguồn dữ liệu", ghi chú D9, khung kéo/ẩn; nâng cấp: thời điểm trong ngày, góc nhìn đặt sẵn, chụp 4K, mực nước dùng chung, bottom sheet mobile. F/W 37,15 (2026) → "0,972 km² / 6,00 tr. m³"; 41,10 (2023) → "1,302 / 10,60". 226 unit + golden, 59 e2e, 172 ảnh ma trận, 152 cặp tương phản. |
| 6 | Công trình 3D (BIM) | ✅ Xong | 2026-12-01 | Trang `#ct3d` + `BimViewer`: tách hạng mục, ViewCube/7 hướng, 4 thời điểm, xoay tự động, mặt cắt 3D (đổi chiều, PNG, khung kéo), mực nước → F/W/Q, nước qua tràn, tooltip cấu kiện, chú giải vật liệu + số cấu kiện/tam giác, Tham quan/Chụp 4K, chọn cấu kiện + "Phóng tới". Typecheck + build xanh; e2e/ảnh dồn kiểm ở giai đoạn sau. |
| 7 | WebGIS + 3D kèm bản đồ | 🔄 Đang làm | 2026-12-01 | — |
| 8 | Dữ liệu, Sổ mâu thuẫn, Hạ du, thước mực nước | ⏳ Chưa bắt đầu | — | Chờ D7, D8, D11. |
| 9 | Trình chiếu, 360°, xuất ảnh/video | ✅ Xong | 2026-12-02 | Khung trình chiếu (phím, nạp trước, tự chuyển cảnh), kịch bản 9 cảnh + biểu thức `{{…}}`, xem 360° quanh hộp bao (tốc độ, phương vị/độ cao, dừng khi chạm), chụp 4K từng cảnh + ghi WebM, chế độ máy chiếu. E2E 11 ca trình chiếu + 2 ca 360°; 152/152 tương phản. |
| 10 | Backend + trang quản trị | ✅ Xong (chờ B1 để cấu hình triển khai) | 2026-12-02 | Fastify + SQLite (argon2id, phiên, CSRF, khoá đăng nhập, helmet+CSP), API nháp/xuất bản/lịch sử/khôi phục/nhật ký, `#/quan-tri` (form sinh từ zod cho 14 tài liệu, bảng số CSV, quản lý tệp, sao lưu zip, đổi mật khẩu), `docs/HUONG_DAN_QUAN_TRI.md`; 121 e2e + 295 unit; `npm audit` 0 lỗ hổng. Chưa có ảnh chụp trong tài liệu. |
| 11 | Offline 1 file, hiệu năng, bàn giao | ✅ Xong | 2026-12-02 | Bản offline 1 tệp 11,3 MB chạy `file://`; PWA cache dữ liệu; bảng số đo hiệu năng; ma trận 387 ảnh + axe 27/27; quét số liệu sạch; README + tag v1.0. |

Chú thích: ✅ xong · 🔄 đang làm · ⏸ tạm dừng chờ quyết định · ⏳ chưa bắt đầu · ❌ lỗi/tắc

---

## Giai đoạn 0 — chi tiết (2026-11-29)

### a) Kho mã nguồn
- `git init` (nhánh `master`, chưa có commit trước phiên này). Cấu hình `core.autocrlf=false`.
- `.gitignore`: bỏ qua `node_modules/`, `dist/`, `release/`, `tests/visual/out/`, `playwright-report/`, `test-results/`, `coverage/`, `.env*`, `server/*.db*`, `server/uploads/`, log, rác hệ điều hành. **`reference/` KHÔNG bị bỏ qua** (giữ làm nguồn đối chiếu đã khoá).
- `.gitattributes`: `* text=auto eol=lf`; `*.ps1/*.bat/*.cmd` → CRLF; `*.gz *.jpg *.webp *.png *.ico *.woff* *.ttf *.otf *.zip` → `binary`; **`HoaTrung-Twin_DiaHinh_mucnuoc.html` → `binary -text -diff`** (bất biến, mọi thay đổi 1 byte cũng lộ).

### b) Tách và kiểm dữ liệu gốc
```
node tools/extract-source.mjs --force
  Nguồn: ...\HoaTrung-Twin_DiaHinh_mucnuoc.html (9.46 MB, 7020 dòng)
  Lõi dữ liệu: tách 21 trường base64, dựng lại khớp 100%.
  Đã ghi data/hardcoded-constants.json
  Đã ghi golden/golden-values.json
  Xong: 43 file trong reference

node tools/verify-reference.mjs
  reference/ hợp lệ: 43 file khớp sha256, file gốc nguyên vẹn.
```
File gốc: `9 918 044 byte`, sha256 `0fd8f0537f3ef603a9d06e41c8a657ab15c41e81f2e4bb203cb6dd3ae1691e56`, 7 020 dòng — khớp tài liệu phân tích.

### c) Kiểm chứng tài liệu phân tích (mẫu >15 con số, mọi mục đều đối chiếu trực tiếp nguồn)
Đã kiểm và **khớp**: hash/byte/dòng file gốc; 7 020 dòng; Three.js `REVISION "160"`; Leaflet `1.9.4`; 21 trường base64; 4 bộ địa hình (nx×ny, dx, E0, N0, zmin/zmax, wl_bay, cao_trinh_tran 45,3, dz 0,70); BIM `nv` 693 495 đỉnh / 231 165 tam giác / 75 mesh / 1 172 cấu kiện / q 0,02 / C[532922, 1778467, 0]; `flow.m 0,387`, `B 40`, `nguong 41,10`, `z_nguong 41,005`, `mui_phun_goc 13`; wl_bay 37,46 / 38,97 / 37,15 / null; `mnData` 36 năm 12 326 ngày có số liệu, 823 ngày thiếu, năm thiếu nhiều 2017/2019/2020/2021/2025; `zfvData` z14 23 dòng (nhảy 43→45), z23 26 dòng (có 26,5 và 41,1); `flData` 5 trận × 24 điểm; golden flood z14 5 trận; golden terrain F/W tại các mức; golden `bimFlow`; D2/D3/D5/D6 (xem dưới); CSS `.note{display:none!important}` đúng; sidebar 216 px; top bar 48 px; `#mtDrawer`/`#cgModal` không có CSS trong `app.css`.

**Ba chỗ tài liệu cần chỉnh** (reference/ là đúng; đã sửa trong `docs/PHAN_TICH_FILE_GOC.md`):
1. **§3.3 Công trình 3D — ánh sáng.** Tài liệu ghi "Hemisphere + Directional theo `TOD`", thực tế **cảnh địa hình 3D** dùng `HemisphereLight(0xffffff,0x8a8f80,1.6)+DirectionalLight(0xffffff,1.4) tại (−1500,1200,2500)` và **cảnh BIM** dùng *cặp đèn cố định* `HemisphereLight(0xe6f0fa,0x6b5f4c,1.05)+DirectionalLight(0xfff4e2,1.45)`; `TOD` chỉ đặt **màu nền trời (CSS gradient)**, **không** đổi màu/độ sáng đèn. Ba trường `hs/hg/hi/sc/si/sp` của `TOD` là dữ liệu nhưng đoạn đang chạy **không đọc** chúng (đào ở nhánh chết).
2. **§3.2 Địa hình 3D — vị trí camera.** Tài liệu ghi `pos(cx+0,37·DD, cy−1,1·DD, 40+0,72·DD)`; mã gốc là `cam.position.set(cx+0.37*DD, cy-1.1*DD, 40+0.72*DD)` — tức **cy−1,1·DD** (không phải "cy − 1").
3. **§3.2 Mặt cắt địa hình** — `n = min(4000, ceil(L/(dx<1?dx:dx/2)))`: đúng như mã; giữ nguyên văn khi port.

**Ghi chú kỹ thuật (không phải lỗi tài liệu):** `dz = 0,70` là trường trong dữ liệu; giá trị Z đã cộng sẵn 0,70 trong file `z.gz` — khi port chỉ cần áp công thức giải mã §2.2, **không cộng thêm** `dz`.

### c.1) Đối chiếu số học D1–D6 (chạy lại bằng thuật toán gốc)
- **D2** — `Q = m·B·√(2g)·H^1,5`, B = 40: m = **0,385** → H 2,16 = **216,55**; H 2,52 = **272,88** m³/s. m = **0,387** → **217,67**; **274,30** m³/s. Golden `bimFlow` @43,26 = 217,67, @43,62 = 274,30 ⇒ **0,385 mới khớp hồ sơ 216,5 / 273,1**; ghi chú của 0,387 ("hiệu chỉnh khớp 216,5 và 273,1") **không đúng**. Tài liệu phân tích đúng.
- **D3** — z14@41,10 V = **11,0078** ≈ "11,01" (Wtb); z23@41,10 V = **10,1827**; z14@26,50 V = **0,3406** ≈ "0,34" (Wc); z23@26,50 V = **0,2592** ≈ "0,26" (hiện trạng); loang DEM2023@41,10 W = **10,6046**; DEM2026 = **10,5208**. Tài liệu đúng.
- **D5** — z14: P1 Zmax 43,266 / Qout 217,4 (TK 43,26 / 216,5); P02 43,627 / 274,0 (TK 43,62 / 273,1); PMF 44,989 / 523,1 (TK 44,87 / 499,8). z23 P1: 43,406 / 238,9. Tài liệu đúng.
- **D6** — 10 điểm nghi vấn; cao nhất toàn chuỗi **44,43 m năm 2010**, tại i = 0 (tức **01/01/2010**), cách đỉnh đập **0,27 m**. Tài liệu đúng.
- **§2.4** — 12 326 ngày có số liệu, 823 ngày thiếu, 36 năm, năm thiếu: 2017/2019/2020/2021/2025. Tài liệu đúng.

### d) Môi trường và ảnh mốc
- **Node.js chưa có trong PATH của shell** ở phiên này; đã cài Node.js **LTS 26.13.1** (winget `OpenJS.NodeJS.LTS`) tại `C:\Program Files\nodejs\`. *Lưu ý:* `PROMPTS.md` nói Node 22 LTS; 26 là LTS mới nhất hiện có; dự án chỉ yêu cầu `>=20` nên đạt. Node không có trong PATH mặc định của Git Bash → lệnh Node phải gọi đường dẫn tuyệt đối.
- `package.json` tối thiểu (chưa cài framework, chỉ `playwright` devDependency). Script: `verify:ref`, `extract:ref`, `shots:goc`.
- `npx playwright install chromium` → Chromium headless-shell 159.0.8154.6.
- `tools/shots-goc.mjs`: mở bản gốc bằng Chromium headless + SwiftShader (`--use-gl=swiftshader --use-angle=swiftshader --enable-unsafe-swiftshader`), 1920×1080, DPR 1, `vi-VN`, chặn mọi yêu cầu mạng ngoài (tile Esri/OSM) để ảnh tất định. Mỗi màn × chủ đề chụp **2 ảnh**: `<hash>-<sang|toi>.png` (khung nhìn) và `-full.png` (toàn trang). Lỗi console/pageerror/tải-tệp ghi vào `docs/anh-goc/_console-log.md` + `_console-log.json`. Có thêm cờ `--report-only` (dựng lại báo cáo từ JSON, không mở trình duyệt).
- **Đã soát bằng mắt toàn bộ 32 ảnh** (8 màn × 2 chủ đề × khung nhìn/toàn trang), gồm Cổng hạ du và ảnh toàn trang; các vùng nghi ngờ được cắt-phóng to để kiểm glyph dấu tiếng Việt.

### e) Kết quả chụp ảnh mốc
32 ảnh PNG trong `docs/anh-goc/` (16 cặp khung-nhìn + toàn-trang), tổng ~15 MB.

**Console bản gốc: 106 dòng = 102 "Failed to load resource: net::ERR_FAILED" (do script chặn tile Esri/OSM có chủ đích) + 4 cảnh báo hiệu năng WebGL của SwiftShader (`GPU stall due to ReadPixels`). `pageerror` = 0. Tệp `file:`/`data:` lỗi tải = 0.**

⇒ Bản gốc **không ném lỗi JavaScript** ở mọi màn × mọi chủ đề. WebGIS có nhiều lỗi mạng nhất (37/màn, đúng vì kéo nhiều tile).

Lỗi giao diện bản gốc ghi nhận khi soát ảnh (dùng làm danh sách phải tránh ở bản mới):
1. **Cổng hạ du**: nội dung là một cột hẹp ~560 px căn giữa trang 1920 px, chân trang kết thúc giữa màn hình, phía dưới trống rất lớn.
2. **"Hệ thống không làm" (màn Dữ liệu) hiện trống ruột** — đúng như phân tích (`.note{display:none!important}` ẩn nội dung).
3. **WebGIS**: khung cảnh báo "Chưa tải được bản đồ nền" to, chữ ~12 px, chiếm chỗ trên bản đồ.
4. **Giới thiệu**: nhãn thước mực nước không chồng nét (đã phóng to kiểm) nhưng cỡ ~11 px, các dải màu mảnh — khó đọc trên máy chiếu XGA.
5. **3D**: tab kéo rộng/ẩn khung điều khiển mảnh, sát mép, dễ bấm nhầm.
6. **Điều tiết hồ**: năm 2025 có số liệu đến 21/07, 163 ngày trống xám — đúng dữ liệu (không phải lỗi vẽ).
7. Canvas ẩn của màn khác giữ kích thước mặc định 300×150 (không phải lỗi; chỉ là canvas chưa vẽ).

### f) Kiểm chứng tài liệu phân tích — 3 chỗ phải chỉnh (đã sửa trong `PHAN_TICH_FILE_GOC.md`)
Xem mục c phía trên: §3.3 ánh sáng (TOD không đổi đèn), §3.2 vị trí camera (`cy−1,1·DD`), §3.2 số điểm mặt cắt. Số liệu và thuật toán của tài liệu đều đúng.

### g) Quyết định của chủ dự án
- **D1–D11 đã chốt ngày 2026-11-29**, ghi đầy đủ (quyết định + hệ quả kỹ thuật) trong `docs/QUYET_DINH.md` mục A.
- Còn **5 câu hỏi mở** (B1 triển khai, B2 bản đồ chênh cao, B3 máy trình chiếu, B4 sổ đo gốc cho D6, B5 tên địa danh mới) — **không chặn giai đoạn 1**, chỉ chặn giai đoạn 4/5/8/10/11. Xem `QUYET_DINH.md` mục B.

### h) Commit
`chore: khởi tạo dự án, tách dữ liệu gốc`.

## Giai đoạn 1 — chi tiết (2026-11-29)

### Chốt kỹ thuật (theo duyệt của chủ dự án)
- **TypeScript 6.0.3** (không phải 7.0.2) vì `typescript-eslint@8.74` chỉ hỗ trợ `<6.1.0` — giữ được lint có kiểm kiểu.
- **Chuyển hướng hash cũ**: `#gioithieu` → `#/gioithieu`, bí danh `#congtrinh` → `#/antoan`, `#dieuhanh` → `#/mucnuoc`.
- **Font tự host** cả 3 họ; build phát sinh **16 file subset `vietnamese`** (đủ dấu) — đã kiểm trong `dist/assets`.

### Đã làm
- **Cấu hình**: `package.json` (đúng lệnh CLAUDE.md §13, lệnh chưa có chức năng in "chưa triển khai" và thoát 0), `vite.config.ts` (base `./`, plugin nội bộ `ht-content` phục vụ `/content` khi dev + chép vào `dist/content` khi build, `manualChunks` tách three/leaflet/radix/icons/motion), `tsconfig.*` (strict + `noUncheckedIndexedAccess`), `eslint.config.js`, `.prettierrc.json`, `playwright.config.ts`, `vitest.config.ts`.
- **`shared/`**: 14 file schema zod + kiểu (primitives, site, ui, cao-trinh, gioi-thieu, dieu-tiet, muc-nuoc, mo-phong-lu, dia-hinh, cong-trinh-3d, webgis, du-lieu, so-mau-thuan, ha-du, trinh-chieu). `cao-trinh.json` có `ghi_de` theo module kèm mã xung đột (D1 ở biểu đồ mực nước = 43,26; D10 ở BIM).
- **`tools/seed-content.mjs`**: `reference/` → `content/` (14 tệp) + `public/data/` (27 tệp, ~6,5 MB). Chép nhị phân **nguyên byte**, sha256 khớp `reference/manifest.json`; tính tất định (có `--check`). Đổi tên file cho dễ đọc: `terrain/2023/z.bin.gz`, `bim/b64.bin.gz`…
- **Test**: 78 unit xanh — `seed.test.ts` (46: GTI, text, REF, LV, LIST, REP, Z~F~V, flData, mcData, mnData, siêu dữ liệu địa hình/BIM, sha256, tất định), `format.test.ts` (16: `vn/sgn/nhomNghin/toaDoVN2000/gioPhut`, gồm ca `toFixed` "lạ" của số thực nhị phân — giữ đúng bản gốc), `content-schema.test.ts` (16).
- **Hệ thiết kế**: `tokens.css` (sáng "Bản vẽ"/tối "Hồ sâu"/máy chiếu, màu ngữ nghĩa cao trình), `fonts.css`, `app.css`, `tailwind.css`; trang `/#/_ds` (chỉ dev) có bảng màu, thang chữ, **chuỗi dấu "Ầ Ẫ Ậ Ẳ Ặ … ₫ ³ ² ⁶" ở 4 độ đậm × 3 họ**, nút/ô nhập/thanh trượt/tab/tooltip/bảng khung tên. `npm run check:contrast` → **128/128 cặp đạt AA** ở 4 chế độ.
- **Khung ứng dụng**: `main.tsx` (nạp content, màn lỗi rõ ràng, router, chuyển hash cũ), `layout.tsx` (bỏ qua tới nội dung chính, focus khi đổi màn), `sidebar.tsx` (nhóm + mục con, nhớ mục con cuối, ngăn kéo < 1024 px, Esc/khoá cuộn), `topbar.tsx` (tên trang, tên hồ, chuyển nhanh nhóm, sáng/tối, toàn màn hình, nút Trình chiếu đang tắt), `cho.tsx`, `not-found.tsx`; chống chớp chủ đề bằng script đồng bộ trong `<head>`; store `theme`/`ui` (zustand); `useContent`/`useContentMany` không `setState` đồng bộ trong effect.
- **Kiểm**: `npm run shots` → **145 ảnh** (9 màn × 8 khung × 2 chủ đề) vào `tests/visual/out/`, **không tràn ngang, không lỗi console**; e2e 18 xanh (mọi route, hash cũ, 404, chủ đề nhớ sau reload, ngăn kéo mobile, skip-link, axe không vi phạm nghiêm trọng).
- **Lỗi tự phát hiện & sửa trong phiên**: tràn ngang top bar ở 360/390 px (thiếu `min-width:0`/`ellipsis`); "skip link" bị bỏ qua do focus `<main>` (StrictMode chạy effect 2 lần) → so sánh đường dẫn thay vì cờ; `@eslint/js` thiếu; `vite` chỉ nghe `localhost` (poll 127.0.0.1 thất bại); Playwright gọi `npm` khi PATH thiếu `node` → gọi thẳng `node node_modules/vite/bin/vite.js`; một lỗi thật trong `tools/extract-source.mjs` (`var i` khai hai lần).

### Số liệu hiệu năng (giai đoạn 1)
- JS khởi đầu **113,3 KB gzip** (`index-*.js` 364,87 KB thô) — dưới ngưỡng 250 KB của CLAUDE.md §8, dù chưa tách 3D/leaflet (chưa dùng). CSS 21 KB gzip.

### Chưa làm (sang giai đoạn sau)
- Nút "Trình chiếu" đang tắt (giai đoạn 9). Các màn khác đang là trang chờ.

## Giai đoạn 2 — chi tiết (2026-11-30)

### Đã làm — `src/engine/` (thuần TS, không React, không DOM) + `src/workers/`
| Module | Nội dung port (nguồn) | Kiểm chứng |
|---|---|---|
| `format.ts` | `vn`, `sgn`/`f2` (nhánh đang chạy), `f1`, `f2Goc`, `sgnGoc` (khối `start()` mã ngủ — khác nhau ở `Math.round` trước `toFixed`), `vnf`, `nhomNghin`, `toaDoVN2000` (X=N, Y=E), `latLng`, `gioPhut`, `ngayVN` | 19 unit, gồm ca `toFixed` "lạ" của số thực nhị phân |
| `terrain.ts` | `decodeTerrain` (gzip → Int16 delta theo hàng → `Z=(acc−1)/100+10`, `acc=0→NaN`), `hillshade` (315°/45°, sai phân trung tâm, biên 0, ô thiếu 0,8), `findSeed`, `floodFill` (BFS 4 láng giềng, điều kiện `Z<z0 ∧ (HO ∨ z0>45,30)`, F/W), `paintTerrain` (Ảnh màu/Cao độ/đồng mức; `wl_bay=null` xử lý đúng như gốc), `buildTerrainMesh` (bước 1/2, tam giác 3 đỉnh hợp lệ), `sampleGridBilinear` (1 ô NaN → ô gần nhất), `rayMarchTerrain` (bước 1,5·dx + chia đôi 20 lần), `sampleProfile` (`n=min(4000,ceil(L/(dx<1?dx:dx/2)))`, mọi bộ, thứ tự vẽ), `profileToCsv` (BOM UTF-8, `cu_ly_m,X,Y,Z_<id>`) | Golden sha256 mảng Z + F/W cả 4 bộ (48 ca); 9 ca phụ trợ |
| `zfv.ts` | `interp` (kẹp dưới dòng đầu, nội suy, **ngoại suy** trên đỉnh theo 2 dòng cuối), `xHit` trên mái thượng lưu | Golden 16 cặp F/V + 3 ca quy tắc |
| `routing.ts` | `lin` (kẹp dưới, ngoại suy trên theo 2 điểm cuối), `simulateFlood` (dt 30 s, bước giữa `z2`/`qi2`, dt/7200, `qo=m·B·√(2g)·H^1,5`), `outletFlow`, `argMax` | Golden 10 trận × (steps, đỉnh Qi/Qo/Z, giờ, Z cuối, mẫu mỗi 100 bước ≤1e-9) |
| `wl-stats.ts` | `isLeap`, `dayPos` (chừa 29/2), `yearStat`, `allYearStats`, `chainExtremes` (bỏ năm `n<0,9·len`), `chainKpis`, `suspectPoints` (D6), `dailyBand` (BAND 366), `totals` | Golden 36 năm từng trường + 10 điểm nghi vấn + 2010/1998 |
| `spillway.ts` | nội suy 12 mặt cắt tràn (~1 m), `Q=m·B·√(2g)·H^1,5`, `hc=∛(q²/g)`, `wl'=wl+(z_nguong−nguong)` (D10), chiều sâu k=0/1/≥2, vân nước, 900 hạt tia phun góc 13° | Golden `bimFlow` (m=0,387) + D2 (m=0,385 → 216,55/272,88) + 4 ca |
| `bim.ts` | giải mã Int16×q+C, tách 75 mesh, `TE` từng tam giác, hộp bao cấu kiện `EB`, `entityTriangles`, `groupBox`, PCA hướng hạng mục, `flyTarget`, danh sách vật liệu, `summaryText` | 693 495 đỉnh / 231 165 tam giác / 1 172 cấu kiện / 75 mesh; tổng tam giác theo nhóm = 231 165 |
| `section.ts` | cắt tam giác bằng mặt phẳng đứng, `EX=max(80;0,3·L)`, thứ tự vật liệu, `upperEnvelope`, mẫu địa hình 0,5 m, `floodSection` (nước lan tới tường) | 5 ca hình học + 1 ca worker |
| `vn2000.ts` | `fwd` chép nguyên văn (7 tham số, TM-3 107°45′, k0 0,9999, FE 500 000) + `inv` Newton số 2 chiều | Khứ hồi 5 điểm sai số < 0,01 m; marker đập → X 1778588,62 / Y 532883,99 |
| `gunzip.ts` | `DecompressionStream` gốc, dự phòng `fflate` | đường ống worker chạy thật |
| `workers/engine-service.ts` + `terrain.worker.ts` | giữ lưới/BIM trong bộ nhớ (đổi năm không giải nén lại); `markLatest` loại kết quả cũ khi kéo thanh trượt; transfer mask/boxes/mảng | 4 ca: F/W golden qua worker, supersede, BIM+cắt, profile |

### Kiểm thử
- `npm run test:golden` → **129/129** (4 tệp: terrain 52, hydro 53, bim 19, vi sai 5).
- `npm test` → **214/214** (8 tệp; cộng `format.test.ts` 19 ca, `engine-service.test.ts` 4 ca).
- Kiểm chứng cuối trước commit: `npm run verify:ref` (43 file khớp, file gốc nguyên vẹn), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:golden`, `npm test` — đều xanh, không test nào bị bỏ qua.
- JS khởi đầu sau build: `index-*.js` 365,01 KB thô / **113,40 KB gzip** (dưới ngưỡng 250 KB; engine/worker chưa nạp vào giao diện).

### Kiểm toán độc lập nền
- Đã chạy workflow 4 hướng soát (flow, terrain, bim/section, workers). Ba nhóm bị giới hạn hạn mức API (`402`) nên không có kết quả; nhóm `flow` trả 5 finding, tự thẩm tra và **đã xử lý cả 5**:
  1. Bổ sung `yearKpis()` (KPI chế độ "Theo năm" của `04-mucnuoc-chart.js`: below/above/miss/first/last/delta) + 4 test golden — trước đó chỉ có `chainKpis()` toàn chuỗi.
  2. Sửa docstring `routing.ts`: `lin()` kẹp đầu dưới, chỉ ngoại suy đầu trên.
  3. Sửa assertion `avg` so với golden: so null-hay-không trước, tránh pass rỗng do `null ≤ 0`.
  4. Bổ sung assertion đầy đủ cho KPI chuỗi (`above` 2332, `below` 332, `missing` 823, `total` 12326, `ix` 0, `inn` 245) và ngày cực trị `ddmmyyyy` (01/01/2010, 03/09/1998).
  5. Đổi tên `isoOf` (alias giữ lại) + docstring: hàm trả `dd/mm/yyyy`, không phải ISO; `suspectPoints()` mới trả ISO thật.
- Không có finding nào bị bỏ qua; không test nào bị tắt.

### Kiểm chứng vi sai ngoài test (script Node chạy một lần, đối chiếu đoạn mã gốc chép nguyên văn)
Ngoài golden, đã chạy các phép so sánh vi sai trên dữ liệu thật; tất cả **0 sai khác**:
- `paintTerrain` — 4 chế độ (Cao độ × đồng mức 0/1/5 m; Ảnh màu × 5 m): 0 byte khác trên 1 137 528 ô của bộ 2026.
- `floodFill` — mask khớp **từng ô** ở 3 bộ × 5 mức (26,5 / 37,15 / 41,1 / 43,26 / 46 m).
- Giải mã BIM — 693 495 đỉnh float32 và 231 165 chỉ số cấu kiện khớp tuyệt đối.
- `cutModel` — 326 đoạn cắt / 10 khối, trùng bản gốc.
- `sampleProfile` — 807 mẫu qua 4 bộ, 0 lệch; `xHit` 0 lệch trên 4 000 mức; `hillshade` 0 lệch; bilinear 5 000 điểm 0 lệch.
- `vn2000.fwd` — 5 000 điểm ngẫu nhiên, **từng bit** trùng bản gốc.
Các phép vi sai tất định cho `lin`/`interp`/`xHit`/`simulateFlood`/thống kê mực nước đã đưa vào `tests/golden/differential.golden.test.ts` (5 ca, quét 20 000 ca mỗi phép nội suy + 40 trận lũ ngẫu nhiên).

### Sự cố & cách xử lý (ghi để phiên sau không mất thời gian)
- **`npm test` báo `Cannot read properties of undefined (reading 'config')` cho MỌI file có `import`** khi chạy từ `d:\website`.
  Chẩn đoán: chạy từ `D:\website` (hoa ổ đĩa) thì 100 % xanh; chạy `d:\website` (thường) thì hỏng. Nguyên nhân: Vitest 5.1.2 + Vite 8 trên Windows chuẩn hoá `root` thành `D:/…` (URL `file:///D:/…`) trong khi `cwd` tiến trình là `d:\…` (`file:///d:/…`) → Node ESM nạp file test hai lần (một lần rỗng).
  Cách sửa: `tools/run-vitest.mjs` — `fs.realpathSync.native()` lấy chữ hoa đúng của ổ rồi spawn Vitest với `cwd` đó. `npm test`/`npm run test:golden` trỏ vào runner này. Không đổi cấu hình/nội dung test.
- `npm run test:golden` cũ dùng `--dir tests/golden` không tìm thấy file (ách của Vitest 5) → đổi sang truyền đường dẫn `tests/golden`.

### Chưa làm (sang giai đoạn sau)
- Chưa có giao diện nào gọi engine (theo đúng yêu cầu "CHƯA làm giao diện") — worker mới được gọi từ test.

## Giai đoạn 3 — chi tiết (2026-11-30)

### Đã làm — trang Giới thiệu (`src/pages/gioi-thieu.tsx` + `src/styles/gioi-thieu.css`)
- **Toàn bộ nội dung bản gốc** lấy từ `content/gioi-thieu.json` (không chuỗi tiếng Việt viết cứng): kicker, tiêu đề, đoạn giới thiệu, Nhiệm vụ, Cụm công trình đầu mối; tab **Ảnh UAV 2026** (caption nguyên văn có `+37,15 m`) / **Vị trí trên ảnh vệ tinh** (Leaflet 1.9.4 thật, nền Esri + lớp địa danh như bản gốc, marker đỏ "Đập Hòa Trung", nhãn cố định "Hồ Hòa Trung", link Google Earth); **Vị trí công trình** 8 dòng; **Thông số hồ chứa** (thước mực nước SVG + 3 mực nước + 3 dung tích giữ `<sub>`); **Công trình đầu mối** 3 thẻ với "Xem 3D"/"Xem 360°"; **Bốn bộ địa hình** với "Xem 3D".
- **Khoảnh khắc chuyển động duy nhất**: hình đồng mức lòng hồ + 3 vùng nước (MNC → mực nước lúc bay → MNDBT). Hình học sinh **lúc build** bằng `tools/gen-hero-dong-muc.mjs` từ chính DEM 2026 (marching squares + Douglas–Peucker; vùng nước do `floodFill()` của bản gốc) → `src/assets/dong-muc-2026.json` (47 KB, nhúng bundle nên bản offline vẫn có). Hiệu ứng: mask lan nước từ điểm sâu nhất + `pathLength` vẽ dần từng đường đồng mức; tắt hoàn toàn theo `prefers-reduced-motion` / `data-reduce-motion='1'`, khi đó hiển thị trạng thái cuối.
- **D3 (dung tích nhiều nguồn)**: giữ nguyên chữ bản gốc ("11,01", "10,67", "0,34"), thêm nhãn "theo hồ sơ" và `<details>` ⓘ "Nguồn" liệt kê `nguon` + 4/0/2 giá trị tham chiếu (z14, z23, loang DEM 2023/2026). Không thêm số mới.
- **Thước mực nước**: port hình học nguyên văn (`PX = 12+(z1−z)/(z1−z0)·296`, viewBox 340×330, 6 mốc đúng thứ tự, dash cho MNDGC/Ngưỡng cống, vạch 5 m suy từ `z0/z1`), màu sang token ngữ nghĩa. Hai chỗ sửa **lỗi trình bày** của bản gốc: giãn nhãn 14 → 16 px cho chữ có dấu, và dời nhãn dải "Dung tích chết" khỏi đường "Ngưỡng cống" (bản gốc để đè).
- **Trình bày theo khung tên bản vẽ**: "Vị trí công trình", mực nước, dung tích, bảng địa hình đều là `.spec-table` (không lưới thẻ giống nhau). ≤ 767 px các bảng thông số xếp dọc từng dòng để số không bị cuộn khuất; ≤ 1199 px thước và bảng xuống một cột (đọc tốt ở 1024×768).
- **Liên kết tạm**: "Xem 3D" → `#/ct3d?g=<hạng mục>`; "Xem 360°" → thêm `&x=360` (giai đoạn 9 nối vào trình xem BIM); dòng bảng địa hình → `#/antoan?bo=<id>`.

### Kiểm thử
- `tests/unit/hero-geo.test.ts` (mới): chạy lại generator `--check` (bắt sửa tay / quên sinh lại) + khẳng định khung vẽ và 3 mức nước = 26,50 / 37,15 / 41,10.
- `tests/e2e/gioi-thieu.spec.ts` (mới, 7 ca): so **từng chữ/số** DOM với `content/gioi-thieu.json` (hero, 8 dòng vị trí, 3 mực nước + `sgn`, 3 dung tích, 3 thẻ + `href` `#/ct3d?g=…`, bảng 4 bộ); tab bản đồ (marker/nhãn/Google Earth); chuyển động bật/tắt theo reduced-motion + trạng thái cuối.
- Kết quả cuối: `npm run typecheck` ✔, `npm run lint` ✔, `npm test` **216/216**, `npm run test:e2e` **25/25**, `npm run check:contrast` **128/128**, `npm run shots` **148 ảnh, không tràn ngang, không lỗi console** (đã mở và soát từng khung 360→2560 × 2 chủ đề), `npm run build` ✔ (JS khởi đầu 112,64 KB gzip; chunk `gioi-thieu` 37,10 KB gzip, `leaflet` 43,23 KB gzip tải lười), `npm run verify:ref` 43 file khớp, `npm run seed -- --check` khớp.

### Lỗi tự phát hiện & sửa trong phiên
1. `dataUrl()` ghép `../public/data/…` → sai khi build/mở `file://`; sửa thành resolve `./data/…` theo `document.baseURI`.
2. `Tabs.Content forceMount` làm Radix bỏ luôn `hidden` → hai tab cùng hiện; bỏ `forceMount`.
3. `.sr-only` trong ô bảng lấy mốc định vị là khối chứa ban đầu → kéo rộng cả trang 360→577 px; thêm `position: relative` cho `.scr`.
4. Đóng ngoặc thừa `@media (max-width: 900px)` khiến Tailwind báo "Missing closing }" (một 500 thoáng qua khi HMR) — đã sửa; đáng chú ý vì `tsc`/`eslint` không bắt được lỗi CSS.
5. `tools/shots.mjs` báo nhầm tràn ngang cho bảng rộng trong khung cuộn `.scr`; bộ dò nay bỏ qua phần tử đã bị tổ tiên cắt.
6. Icon "Mở trong Google Earth" rơi xuống dòng (Tailwind đặt `svg{display:block}`) — cho liên kết `inline-flex`.
7. `eslint.config.js` chưa bỏ qua `playwright-report/`, `test-results/` → lint đọc 4 000 lỗi trong JS báo cáo; đã thêm vào `ignores`.
8. Thước mực nước hẹp (320 px) làm chữ ~9 px trên máy chiếu; nới cột lên 360 px và xếp dọc ≤ 1199 px.

### Chưa làm (sang giai đoạn sau)
- `Xem 3D` / `Xem 360°` mới là liên kết có tham số; màn Công trình 3D sẽ đọc `g`/`x` và tách hạng mục ở giai đoạn 6/9.
- Hero hiện dùng hình đồng mức SVG (tất định, offline); khung 3D DEM xoay chậm như phương án nêu trong prompt **chưa làm** vì cần xem màn Địa hình 3D (giai đoạn 5) để dùng lại cache/worker — ghi lại để chủ dự án quyết.

---

## Giai đoạn 4 — chi tiết (2026-11-30)

### Đã làm — `src/pages/dieu-tiet.tsx`, `src/pages/mo-phong-lu.tsx`
- **Z~F~V** (`src/components/zfv-mat-cat.tsx`, `src/styles/dieu-tiet.css`): port nguyên `06-zfv-cross-section.js` — `X0=-56, X1=95, ZB=20,6, ZT=47, K=6, KZ=12, AX=34`; 4 KPI tính **tại mức đích** bằng `zfvF/zfvV` (làm tròn 2/4 lẻ như bản gốc); thanh 22–45,6 bước 0,01, 5 nút nhanh đảo thứ tự như bản gốc; đổi z14/z23 ghi rõ nguồn (D3). Riêng mặt cắt dùng `useZMucMuot()` nội suy hiển thị 240 ms easing, KPI không đổi theo giá trị đang vẽ. Lưu lựa chọn z/bảng/năm/chế độ/trận vào `localStorage` (giai đoạn 5–6 cùng đọc store `src/state/muc-nuoc.ts`).
- **Mực nước thực đo** (`src/viewers/charts/mn-chart.ts`, `mn-heat.ts`, `st-chart.ts`, `src/engine/wl-stats.ts`): port 3 script gốc `04`/`05`, giữ nguyên ZMIN 20/ZMAX 46, thang ngày thiếu, năm nhuận, 4 đường tham chiếu, tooltip, ◀ ▶ + phím ←/→, nhấp năm ở toàn chuỗi, bảng + CSV và bản đồ nhiệt. **D1**: `thamChieu()` áp ghi đè `caoTrinh.ghi_de['bieu-do-muc-nuoc'].mndgc` ngay khi vẽ (43,26), không sửa `content/muc-nuoc.json`. **D6**: `suspectPoints()` Only đánh dấu 10 điểm (ký hiệu + tooltip "nghi vấn, chưa xác minh" + số trước/giữa/sau), nút bật/tắt, không sửa/xoá số liệu.
- **Mô phỏng lũ** (`src/viewers/charts/flood-chart.ts`, `src/styles/mo-phong-lu.css`): 5 trận, vòng phát `dtm·spd·tend/12` đúng `tick()` bản gốc, 0,5×–4×, thanh 0–1000, nhấp/kéo biểu đồ tua thời gian, 4 KPI + pha + chú thích lấy từ `simulateFlood()` (golden z14), biểu đồ hai trục 3 mốc. **D4** nhãn nguồn luôn hiện; **D5** bảng "Mô hình ↔ Thiết kế" so sánh số mô phỏng với REP, có câu ghi chú "chênh lệch là số của hai nguồn, không phải sai số hiệu chỉnh".
- **Biểu đồ dùng chung** (`src/viewers/charts/canvas.ts`): DPR ≤ 2, vẽ lại theo ResizeObserver (hãm 80 ms), đổi chủ đề/máy chiếu/giảm chuyển động, font tải xong; gỡ toàn bộ listener và observer khi rời màn. Tooltip kẹt trong khung, canvas `touch-action: none` để tua bằng ngón tay.
- `src/app/routes.ts`: `#mucnuoc`, `#mophonglu` trỏ tới trang thật (thay trang "đang xây dựng"); không thay hash cũ.

### Kiểm thử
- `tests/e2e/dieu-tiet.spec.ts` (9 ca) + `tests/e2e/mo-phong-lu.spec.ts` (6 ca), số kỳ vọng đọc thẳng từ `reference/golden/golden-values.json` (z23@41,1 → 1,2641 / 10,1827; z23@43,26; z14@41,1; 5 trận lũ), nhãn đọc từ `content/`: KPI, nút nhanh, đổi bảng, thanh trượt + nhớ lựa chọn, mặt cắt, ◀▶ + phím ←/→, 3 chế độ, CSV, nhiệt, D6, phát/dừng/tốc độ/tua, D4, D5.
- Kết quả: `npm run typecheck` ✔, `npm run lint` ✔, `npm test` **216/216**, `npm run test:e2e` **40/40**, `npm run check:contrast` **152/152**, `npm run shots` **148 ảnh, không tràn ngang, không lỗi console** (đã mở ảnh 390/1366 ở cả 2 chủ đề để soát), `npm run verify:ref` 43 file khớp, `npm run seed -- --check` khớp, `npm run build` ✔ (JS khởi đầu 113,28 KB gzip; `dieu-tiet` 11,26 KB, `mo-phong-lu` 3,95 KB tải lười).

### Lỗi tự phát hiện & sửa trong phiên
1. `.seg > .btn { background: transparent }` thắng `.btn.on` (độ ưu tiên 0,2,1 > 0,2,0) → chữ trắng trên nền trắng; thêm rule `.seg > .btn.on, .seg > .btn[aria-pressed='true']` khai báo sau trong `base.css`. Ảnh 1366 sáng đã soát lại sau khi sửa.
2. `flood-chart.ts` vẽ nhãn thời điểm `0,0` chồng lên ô "600"/"m³/s" đầu biểu đồ; bỏ nhãn thừa, dời "m³/s" vào trong khung như bản gốc.
3. Chọn trận lũ ban đầu dùng `<select>`, khác `#flPick` của bản gốc (5 nút) → đổi thành hàng nút `.fl-chon`, bỏ CSS chết.
4. `react-hooks/*`: dời ghi `veRef` ra khỏi lúc render (`canvas.ts`), đổi `.map` có biến tăng dần trong `useMemo` thành `reduce` (`zfv-mat-cat.tsx`), đưa `setState` trong effect qua `requestAnimationFrame` (`useZMucMuot`), dùng `tpRef/lucRef/chayRef` cho vòng phát (không `setState` lồng nhau).
5. Lỗi BOM chữ cái (U+FEFF) trong template literal gây `no-irregular-whitespace`; thay bằng `String.fromCharCode(0xfeff)`.
6. `content/muc-nuoc.json` và `shared/muc-nuoc.ts` bổ sung `moc_thang_mau`, `nhan_thang_mau`, `ghi_chu_nhiet`, `ghi_chu_so_sanh` để khớp mã gốc và seed (có test đối chiếu).
7. Ảnh chụp cũ của 390 px vẫn hiện trang "đang xây dựng" do chụp trước khi nối route; đã chụp lại toàn ma trận sau khi nối.

### Chưa làm (sang giai đoạn sau)
- Nút "Xem mực nước này trong 3D" dẫn tới `#/antoan?z=…`; màn Địa hình 3D (giai đoạn 5) sẽ đọc tham số `z` đó.
- Mô phỏng lũ chưa chiếu đồng thời lên 3D (ý tưởng nhánh cũ "Diễn biến lũ"); làm ở giai đoạn 6 sau khi có BIM Viewer, lấy Q/Z từ kết quả `simulateFlood()` (không tính lại bằng m của BIM — D2).
- Bản đồ nhiệt hiện là chế độ xem bổ trợ; chưa cho phép sửa điểm nghi vấn D6 (chờ sổ đo gốc B4).

---

## Giai đoạn 5 — chi tiết (2026-12-01)

### Đã làm — `src/pages/dia-hinh-3d.tsx`, `src/viewers/terrain-viewer.ts`, `src/components/mat-cat-khung.tsx`, `src/viewers/charts/mat-cat-dia-hinh.ts`, `src/workers/terrain-client.ts`, `src/styles/dia-hinh-3d.css`

- **Giữ đủ bản gốc** (`terrain3D()` + `featureView3D()` trong `reference/js/`):
  - 4 bộ địa hình (2023, 2025, 2026, Đập đất 2026) với nút đủ tên nguyên văn; camera **giữ nguyên khi đổi năm cùng nhóm** (`nhom`), đặt lại mặc định khi khác nhóm; `step` về 2 khi khác nhóm như bản gốc.
  - Mực nước 0–60 m bước 0,05; nút "Lúc bay ≈ {z}" đọc `wl_bay` của bộ (2023 → 37,46; 2025 → 38,97; 2026 → 37,15; Đập → ẩn nút vì `wl_bay: null`).
  - F (km², 3 lẻ) / W (tr. m³, 2 lẻ) từ loang nước trên lưới cao độ của bộ đang xem — thuật toán bản gốc, chạy trong Worker.
  - Ảnh màu / Cao độ; đồng mức Tắt / 1 m / 5 m; phóng đại đứng ×1–×4 bước 0,5; độ chi tiết lưới 2 m / 4 m (`dx × 1` / `dx × 2`; riêng Đập đất hiển thị 0,5 m / 1 m theo `dx = 0,5`).
  - Rê chuột đọc X/Y/Z + nguồn ô (UAV / Đo sâu / Nội suy / —); nhấp ghim điểm với bảng X, Y, Z, Nguồn.
  - Mặt cắt địa hình nhiều năm: chọn A–B trên 3D, khung nổi kéo đầu / kéo đổi chiều cao / phóng to / thu gọn / đóng; zoom con lăn + kéo dịch + nhấp đúp về toàn tuyến; rê chuột đồng bộ chấm dò trên 3D; xuất CSV (BOM UTF-8, cột `cu_ly_m,X,Y,Z_<id>`).
  - "Nguồn dữ liệu" nguyên văn từ `bo.nguon`; ghi chú D9 "Giới hạn giữ nước khi loang +45,30" — nhãn tách khỏi khái niệm ngưỡng tràn 41,10 theo quyết định D9.
  - Khung điều khiển kéo rộng (240 px → 60 % màn hình) / ẩn / nhấp đúp về 310 px; lưu lựa chọn trong `localStorage`; dưới 768 px thành bottom sheet có tay nắm kéo (28–78 %).
- **Kỹ thuật**:
  - `src/workers/terrain-client.ts` + `EngineService` + `terrain.worker.ts`: giải nén, giải mã Int16, hillshade, loang nước, mặt cắt đều chạy trong Worker. `gui()` trả `null` khi yêu cầu bị yêu cầu mới thay thế; `wantPayload: false` giữ lưới trong Worker cho các lần gọi mặt cắt.
  - Cache trong bộ nhớ theo `id`: cùng bộ chỉ nạp/giải mã một lần (payload được "nâng cấp" từ `wantPayload: false` lên đầy đủ khi cần).
  - Render theo yêu cầu (`xinVe()` qua `requestAnimationFrame`); DPR ≤ 2; `ResizeObserver`; gỡ `AbortController`, `OrbitControls`, `ResizeObserver`, `cancelAnimationFrame` và `dispose()` renderer/texture/geometry khi rời trang hoặc khởi tạo lại viewer.
  - **Mất WebGL context**: thêm `webglcontextlost` → `preventDefault()` và `webglcontextrestored` → xin vẽ khung hình. Không có bước này, sân khấu đứng màu nền sau khi driver reset (gặp thật dưới SwiftShader).
  - **Giải nén**: `gunzip()` nhận diện magic header gzip (`1f 8b 08`). Vite/nginx gắn `Content-Encoding: gzip` cho `*.bin.gz` nên trình duyệt đã giải nén sẵn; giải nén lần hai hỏng dữ liệu (lỗi thật gặp đầu phiên: "Failed to fetch", F/W kẹt ở "—").
  - Thiếu WebGL: bắt lỗi khởi tạo renderer, hiện `ui.trang_thai.thieu_webgl`; thiếu `DecompressionStream` dùng `fflate`.
- **Nâng cấp được phép**:
  - Thời điểm trong ngày: preset `sang / ngay / chieu / dem` lấy từ `content/cong-trinh-3d.json → thoi_diem` (dùng chung với cảnh BIM), mặc định `goc` = ánh sáng gốc của bản gốc (giữ đúng ảnh đối chiếu).
  - Góc nhìn đặt sẵn trong `content/dia-hinh.json → goc_nhin`: "Toàn hồ" = camera mặc định nguyên văn của bản gốc; "Vùng đập" = bay tới hộp bao của bộ `dap2026` (không bịa toạ độ tuyệt đối).
  - "Chụp ảnh 4K": kết xuất 3840×2160 kèm chú thích (tên tiếng Anh · tên bộ · mực nước), tải PNG; khôi phục kích thước/pixel ratio sau khi chụp.
  - Mực nước dùng chung: đọc `useMucNuoc` khi mở (ưu tiên `?z=` → store → `wl_bay` → 36,5) và ghi lại mỗi lần kéo, để màn Điều tiết hồ / Công trình 3D đọc cùng giá trị.
  - Đường dẫn sâu: `#/antoan?bo=<id>&z=<mực nước>` (dùng cho liên kết từ trang Giới thiệu và nút "Xem mực nước này trong 3D").

### Kiểm thử
- `tests/unit/terrain-worker.test.ts` (mới, 10 ca): `gunzip` không giải nén hai lần (magic header), file `z.bin.gz` 2026 giải nén đúng kích thước lưới; `profileToCsv` BOM/thứ tự cột `X = Northing, Y = Easting`/2–3 lẻ/dấu chấm/ô NaN để trống.
- `tests/e2e/dia-hinh-3d.spec.ts` (mới, 19 ca): số kỳ vọng đọc từ `golden-values.json`, nhãn đọc từ `content/`; đủ 4 bộ + thứ tự + tên nguyên văn; "Lúc bay"; đổi năm và F/W khớp golden (37,15 → 0,97192 → "0,972"; 41,10 trên 2023 → 1,301976 → "1,302"); biên/step thanh trượt; mặt nước; lớp màu; đồng mức; độ chi tiết lưới; rê chuột + ghim; mặt cắt A–B + CSV; "Nguồn dữ liệu"; nhãn D9; `?bo`+`?z`; thời điểm/góc nhìn; chụp 4K tải về; ẩn/hiện khung; mực nước dùng chung sang màn Điều tiết; bottom sheet 390 px không tràn ngang.
- Kết quả cuối phiên: `npm run lint` ✔, `npm run typecheck` ✔, `npm test` **226/226**, `npm run test:e2e` **59/59**, `npm run check:contrast` **152/152**, `npm run shots` **172 ảnh, không tràn ngang, không lỗi console** (đã mở ảnh 390/768/1024/1366/1920/2560 × 2 chủ đề), `npm run verify:ref` 43 file khớp, `npm run seed` tất định, `npm run build` ✔ (`index` 114 KB gzip ≤ 250 KB; `three` và `dia-hinh-3d` tách chunk tải lười).
- **Hiệu năng**: khung hình đầu ~2,3 s khi chưa cache dữ liệu; xoay cảnh ~137 FPS trên Intel UHD (Chromium headed, GPU thật), đạt mục tiêu ≥ 50 FPS. Con số 7 FPS chỉ xuất hiện dưới SwiftShader (GPU phần mềm của môi trường test), không phải máy thật.

### Lỗi tự phát hiện & sửa trong phiên
1. **F/W kẹt ở "—" + "Failed to fetch"**: máy chủ tĩnh gắn `Content-Encoding: gzip` cho `*.bin.gz` → trình duyệt giải nén sẵn, `DecompressionStream` báo lỗi. Sửa ở `gunzip()` (nhận diện magic header); đã có unit test.
2. **Hàng trong khung điều khiển bị ép còn 2 px** (khối F/W và hàng nút năm mất hẳn): `.dh-panel` là grid `align-content: start`, các hàng `auto` co về kích thước nhỏ nhất; phần tử có `overflow: hidden` (`.seg`, `.dh-res`) có kích thước nhỏ nhất bằng 0. Sửa bằng `grid-auto-rows: max-content` — giữ đúng chiều cao nội dung, phần dư cuộn như bản gốc.
3. **Sân khấu đứng màu nền sau khi mất WebGL context** (thấy khi chụp ảnh ma trận): thêm `webglcontextlost`/`webglcontextrestored`.
4. **Mặt cắt không hiện sau khi chọn A–B**: `xinMatCat()` chỉ được gọi trong `doiChieu()`; thêm effect chạy mỗi khi đủ `catA` và `catB`.
5. **Trang trắng toàn site trong lúc chạy e2e** (504 Outdated Optimize Dep): một dev server cũ từ đầu phiên vẫn giữ cổng 4173 sau khi đã xoá cache phụ thuộc. Không phải lỗi mã — dừng tiến trình cũ rồi chạy lại. Ghi lại để phiên sau không mất thời gian.
6. **`--dh-h` tính thừa chiều cao trang**: công thức ban đầu trừ 42 px là ước lượng. Đo lại ở 6 khổ: `100dvh − topbar − 2·padding − 44px` (chân trang 43,6 px) khớp tuyệt đối, `document.scrollHeight` bằng chiều cao khung nhìn ở mọi khổ; dưới 768 px dùng đệm `--sp-3`.
7. **Khung điều khiển rộng 302 px thay vì 310**: cột `--dh-pw` khi đó chưa có `border-box`, cộng thêm đệm/border. Đặt `box-sizing: border-box` cho `.dh-panel`; mặc định CSS đổi 330 → 310 để khớp hằng số trong trang.
8. **`react-hooks/refs`, `react-hooks/set-state-in-effect`**: chuyển ghi ref sang `useEffect`, tính vị trí tooltip trong callback thay vì lúc render, thay `stageRef.current` bằng callback ref (`setHostEl`), đưa phần reset khi đổi năm vào handler `doiBo()`.
9. **Chuỗi tiếng Việt/Trung lạc trong comment** ở `mat-cat-khung.tsx` (ký tự `而不` lọt vào) — đã thay bằng câu tiếng Việt.
10. **BOM thật (U+FEFF) trong regex test** gây `no-irregular-whitespace` — thay bằng so `charCodeAt(0) === 0xfeff`.

### Chưa làm (sang giai đoạn sau)
- **Ghim nhiều điểm / nhiều mốc**: bản gốc chỉ giữ 1 điểm ghim mỗi lần nhấp; giữ nguyên. Nếu chủ dự án muốn danh sách ghim nhiều điểm thì là tính năng mới (cần thêm mục nội dung + quyết định).
- **So sánh địa hình hai năm (thanh trượt scissor)**: **chưa làm** — B2 trong `QUYET_DINH.md` chưa được duyệt (và bản đồ chênh cao là dữ liệu suy ra, phải ghi "tính từ DEM").
- **Minimap Leaflet + nền ảnh vệ tinh trong 3D + đồng bộ con trỏ**: thuộc giai đoạn 7 (WebGIS + 3D kèm bản đồ).
- **Bookmark camera do người dùng tự đặt tên**: hiện chỉ có 2 góc nhìn đặt sẵn trong `content/dia-hinh.json`; chủ dự án thêm mục ở đây khi cần (mỗi mục là `mac_dinh` hoặc `hop_bao` của một bộ, không bịa toạ độ).
- **FPS thích ứng (giảm DPR khi FPS thấp)**: chưa cần — đo trên GPU tích hợp đạt 137 FPS; sẽ làm ở giai đoạn 11 nếu máy trình chiếu yếu.

---

## Giai đoạn 6 — chi tiết (2026-12-01)

### Đã làm — `src/pages/cong-trinh-3d.tsx`, `src/viewers/bim-viewer.ts`, `src/styles/cong-trinh-3d.css`, `shared/cong-trinh-3d.ts`, `content/cong-trinh-3d.json`

- **Giữ đủ bản gốc** (`congTrinh3D()` trong `reference/js/`): tách hạng mục (Đập đất, Tràn xả lũ, Cống + tháp van, Nhà quản lý), ViewCube + 7 hướng nhìn, Sáng/Trưa/Chiều/Đêm, xoay tự động, mặt cắt công trình (cắt 3D, đổi chiều, PNG, khung kéo thả), mực nước → F/W/Q, nước chảy qua tràn động, địa hình 2023 nền, tooltip cấu kiện.
- **Nâng cấp**: Tham quan, Chụp ảnh 4K, chọn cấu kiện + "Phóng tới", chú giải vật liệu bật/tắt + "N cấu kiện · M tam giác", điểm nóng có nhãn (nội dung GTI).
- Schema zod `shared/cong-trinh-3d.ts` + nội dung seed `content/cong-trinh-3d.json` (siêu dữ liệu BIM, tên/màu nhóm, TOD, tham số `flow`, góc bay, điểm nóng).
- Lazy chunk: `cong-trinh-3d` 63,6 kB (21,6 kB gzip).

### Kiểm thử
- `npm run typecheck` ✔, `npm run build` ✔ (xanh sau khi dựng trang). E2E/ảnh ma trận dồn kiểm ở giai đoạn sau theo quy tắc tốc độ.

### Bước 6.0–6.1 — kiểm kê và sửa lỗi (2026-12-01, chạy tự động)
- `npm run verify` (lint + typecheck + unit + golden) xanh: **228 unit + 129 golden**. `npm run build` ✔ (`index` 114,38 kB gzip).
- Thêm `tools/tmp/` vào `.gitignore` và danh sách bỏ qua ESLint; dời `tools/_probe.mjs`, `tools/_vc.mjs` (script dò tạm, đã commit nhầm) vào đó.
- **Ba lỗi thật của màn `#ct3d` đã sửa:**
  1. Mực nước mặc định là 37,15 (lấy `wl_bay` của địa hình) trong khi bản gốc đặt `S.wl = 41,1` cho cảnh BIM → đổi về **41,10** (MNDBT).
  2. Loang nước chạy trước khi địa hình 2023 vào worker → lần đầu trả "Chưa nạp địa hình" và **F/W trống vĩnh viễn**; nay chờ cờ `sanSangLoang`.
  3. Chú giải vật liệu + dòng "N cấu kiện · M tam giác" đọc viewer một lần lúc mount, trước khi mô hình nạp xong → hiện **"0 tam giác"**; nay đọc lại sau khi nạp (`moDaNap`).
- Kiểm khung nhìn: ảnh 1366 và 1920 của bản mới khớp `docs/anh-goc/ct3d-sang.png` (cùng hướng nhìn, cùng tỉ lệ đập); công thức `fly()` của engine cho cùng toạ độ camera với mã gốc (tính tay: cam ≈ 896,8 / −688,9 / 949,2 với tâm 1172 cấu kiện).
- Dữ liệu hiển thị đúng: 1172 cấu kiện · 231.165 tam giác; tại 41,10 → F **1,302 km²**, W **10,60 tr. m³** (khớp golden loang DEM 2023).

### Bước 6.2 — ViewCube và 7 hướng nhìn (2026-12-01)
- Thêm `tests/e2e/cong-trinh-3d.spec.ts` (6 ca, đọc nhãn từ `content/cong-trinh-3d.json`, số từ `reference/golden`/`content`): mô hình đủ 4 hạng mục + dòng tổng kết; mực nước mặc định 41,10 với F/W khớp golden; bấm lần lượt 7 hướng; mũi tên lật ViewCube; canvas ViewCube + nút "3D"; tách hạng mục đổi tổng kết. **6/6 xanh.**
- **Hai lỗi thật đã sửa:** (1) nhóm nút "Hướng nhìn" không có trạng thái đang chọn — bản gốc bật `.on` cho nút vừa bấm (`home()`/`look()`), nay có `aria-pressed` + `.on`; (2) mũi tên lật trên ViewCube đổi hướng nhìn nhưng không báo lại cho trang, nên nút trong nhóm vẫn chỉ nút cũ — nay `datOnHuongDoi` nối vào `setHuongDang`.
- `npm run verify` xanh sau thay đổi.

### Bước 6.3 — mực nước, loang F/W, nước qua tràn (2026-12-01)
- Mực nước 0–60 (bước 0,05) → loang trong Worker trên địa hình 2023 → F/W; tại **41,10 → "1,302" và "10,60"** khớp golden; đã kiểm bằng e2e.
- Q qua tràn đọc `flow.m` từ `content/` theo **D2 = 0,385**; thêm ca e2e tính lại `Q = m·B·√(2g)·H^1,5` cho mức thanh trượt đặt được (43,25 → 216,09 m³/s) và kiểm Q = 0,00 dưới ngưỡng 41,10.
- **Lỗi thật đã sửa:** dải nước động trên tràn chỉ cập nhật `position` mà quên `uv` → cả dải lấy **một điểm ảnh** nên mất vân nước (ảnh gốc có vân rõ). Nay `capNhatDongChay()` cập nhật cả UV; ảnh đối chiếu 1366 ở 44,70 m khớp bản gốc (dải nước có vân + tia mũi phun).
- Ghi chú D2 giờ có mặt trên màn hình (`flow.m_nguon`) ngay dưới câu nguyên văn của bản gốc (câu gốc vẫn nói 0,387).
- `tests/e2e/cong-trinh-3d.spec.ts`: **7/7 xanh**; `npm run verify` xanh.

### Bước 6.4 — mặt cắt công trình A→B (2026-12-01)
- Thêm ca e2e "vẽ mặt cắt A→B qua đập, đổi chiều, xuất PNG": tách Đập đất, bấm "Vẽ mặt cắt" rồi bấm A và B trên canvas; khung `.ct-catpn` hiện canvas mặt cắt + toạ độ A/B; "Đổi chiều A ↔ B" giữ khung; "Xuất PNG" tải `MatCat_CongTrinh_<z>.png` — kiểm **chữ ký PNG** `89 50 4E 47` và kích thước > 1 kB.
- Phần vẽ đã có sẵn trong `bim-viewer.ts` (cắt tam giác qua worker, tô chẵn–lẻ, thứ tự vật liệu, địa hình 2023, nước lan, mốc thiết kế, zoom Shift/Ctrl, Cắt 3D, khung kéo thả) — bước này bổ sung kiểm chứng end-to-end. **8/8 ca xanh.**

### Bước 6.5 — chọn cấu kiện, Tham quan, Chụp ảnh 4K (2026-12-01)
- Bảng thuộc tính Revit: bấm một cấu kiện trên canvas → 7 dòng (hạng mục, loại, họ, type, tên, **ID Revit**, mô hình); "Phóng tới" bay tới tâm hộp bao cấu kiện.
- "Tham quan" đổi nhãn sang **"Dừng tham quan"** khi chạy và dừng được như bản gốc; "Chụp ảnh 4K" tải PNG **rộng đúng 3840 px** (kiểm trực tiếp trường IHDR của tệp tải về, không chỉ tên tệp).
- **`tests/e2e/cong-trinh-3d.spec.ts` 11/11 xanh**; `npm run verify` và `npm run build` xanh (`index` 114,37 kB gzip).

### Bước 6.6 — điểm nóng, mực nước dùng chung, bottom sheet (2026-12-01)
- **Lỗi trình bày đã sửa:** nhãn điểm nóng CSS2D đè lên nhau ở 390 px (bản gốc cũng chồng: "Đập đất", "Cống + tháp van", "Nhà quản lý" đè). Thêm `chongLanNhan()` chạy trước mỗi lượt vẽ nhãn: sắp theo khoảng cách tới camera, giữ nhãn gần nhất, ẩn nhãn còn lại (nhãn ẩn vẫn dùng được qua nút hạng mục). Số liệu và vị trí điểm nóng không đổi.
- Ảnh ma trận `ct3d` ở **390** và **1366** đã mở và soát: không nhãn nào đè nhau, không tràn ngang, bottom sheet đúng.
- E2E mới (3 ca): bấm nhãn mở thẻ thông số GTI (đúng `role="dialog"`, có bảng, đóng được); mực nước dùng chung 39,50 giữ khi rời màn rồi quay lại; 390 px là bottom sheet có tay nắm và **không có cặp nhãn nào chồng hộp**.
- **`cong-trinh-3d.spec.ts` 14/14 xanh**; `npm run verify` xanh.

### Bước 7.1 — WebGIS (2026-12-02)
- Viết mới `src/pages/webgis.tsx`, `src/viewers/webgis-map.ts`, `src/styles/webgis.css`; route `#/webgis` trỏ trang thật (trước là trang chờ).
- Giữ bản gốc: nền **Ảnh vệ tinh Esri** (mặc định) / **OpenStreetMap** có ghi công; hai lớp phủ **địa hình 2023 – ảnh màu** (bật, 100 %) và **cao độ + đồng mức 5 m** (tắt, 85 %) bật/tắt và kéo độ đục; rê chuột đọc **X/Y/Z theo VN-2000** (`X = Northing`) bằng nội suy song tuyến trên lưới DEM 2023 qua Worker; bấm mở popup cùng giá trị; thước tỉ lệ; câu thông báo mất mạng nguyên văn của bản gốc; khung điều khiển gập được, dưới 768 px xếp dưới bản đồ.
- **Lỗi thật đã sửa trong lúc làm:** tick lớp phủ thứ hai không thêm lớp (handler gọi nhầm instance bị StrictMode gỡ) → đồng bộ trạng thái lớp phủ xuống Leaflet bằng `useEffect`; và tách `nguon` sai vì dạng `2023.map.anh` (3 phần) nên danh sách lớp trống lúc đầu.
- `tests/e2e/webgis.spec.ts` (mới, 4 ca): đổi nền Esri ↔ OSM có `aria-pressed` + ghi công; hai lớp phủ thêm/bớt đúng và đổi độ đục (40 %); đọc X/Y/Z rồi popup trùng giá trị; chặn toàn bộ tile → hiện đúng `thong_bao_mat_mang`. **4/4 xanh**; `npm run verify` xanh; ảnh 1366 và 390 đã soát.

### Bước 7.2 — công cụ đo WebGIS (2026-12-02)
- `src/engine/gis-do.ts` (thuần, không DOM): `doDai`, `dienTich` (shoelace + chu vi khép vòng), `tracDoc` (mẫu 1 m như `gProfile()`), `xuatGeoJson` (WGS84, `[lon, lat]`), giữ đúng ngữ nghĩa `gAdd`/`gProfile`/`gExport` của bản gốc.
- `tests/unit/gis-do.test.ts` (7 ca): hình vuông 100 m → **10.000 m²**, chu vi 400 m; đa giác ngược chiều; tuyến 10 m cho 11 mẫu; NaN khi ô không có cao độ; Polygon khép kín `[lon, lat]`.
- Trang WebGIS: thanh công cụ (đo dài, đo diện tích, trắc dọc, xuất GeoJSON), kết quả `m² / ha / chu vi`, số điểm, biểu đồ trắc dọc SVG nhẹ, bấm lại nút để tắt công cụ; nhãn mới nằm trong `content/webgis.json` (`cong_cu`, `nhan.huong_dan`, `nhan.ket_qua`).
- Thử tay trên bản đồ thật: đo dài 819,48 m (3 điểm); diện tích 48.705,3 m² ≈ 4,871 ha, chu vi 1.072,9 m; trắc dọc 615,25 m có biểu đồ; `.geojson` đúng `FeatureCollection`.
- `webgis.spec.ts` **8/8 xanh**; `npm run verify` xanh.

### Bước 7.3 — bản đồ nhỏ trong cảnh 3D (2026-12-02)
- `src/viewers/minimap-3d.tsx` (Leaflet 1.9.4): chấm tâm nhìn camera + hình quạt ±22° theo hướng nhìn, nhấp bản đồ để camera bay tới (giữ khoảng cách/độ cao tương đối), ô "Bản đồ nhỏ" bật/tắt. Gắn vào **Địa hình 3D** (góc phải-dưới, cùng cụm với ô chọn) và **Công trình 3D** (phải-dưới; ẩn dưới 768 px để không chắn cảnh).
- Hai viewer có thêm `layCamera()` / `bayToiMatBang(x, y)`; trang lấy mẫu camera 200 ms và chỉ cập nhật state khi giá trị đổi.
- `tests/unit/minimap.test.ts` (2 ca): khứ hồi `fwd → inv` quanh hồ sai số **< 0,01 m**, lệch < 1e-8°; marker "Đập Hòa Trung" đổi WGS84 → VN-2000 → mét cục bộ BIM → ngược lại vẫn đúng chỗ. (`inv()` đã có sẵn từ giai đoạn 2 — bước này chỉ kiểm chứng lại cho minimap.)
- E2E mới ở `dia-hinh-3d.spec.ts`: minimap hiện ≥ 2 hình vẽ (chấm + quạt), bấm bay tới không lỗi, tắt bằng ô chọn.
- **Sửa 3 lỗi thật:** (1) minimap gọi `inv` sai chiều khi nhấp bản đồ (phải là `fwd` lat/lon → VN-2000 rồi mới trừ gốc); (2) test 6.6 dùng `filter({ visible: true })` — không phải cú pháp Playwright nên treo; (3) nút đóng thẻ điểm nóng nằm trong chính thẻ và tự gỡ thẻ khi bấm → Playwright chờ "ổn định" vô hạn, đã đổi sang `dispatchEvent('click')`.
- Hai bộ e2e 3D **34/34 xanh**; `npm test` 237 ca; `npm run verify` + `npm run build` xanh.

### Bước 7.4 — nền ảnh vệ tinh trong 3D + liên kết chéo (2026-12-02)
- `src/viewers/nen-ve-tinh.ts`: tải tile Esri World Imagery (`{z}/{y}/{x}`), tự chọn mức zoom sao cho ≤ 6×6 tile, ghép thành một ảnh; lỗi mạng trả `null` (không ném lỗi).
- `TerrainViewer`: `napNenVeTinh()` đặt mặt phẳng nền ở `zmin − 12` (không cắt qua địa hình), đổi khung WGS84 → VN-2000 bằng `fwd` rồi về mét cục bộ; `setNenVeTinh()` bật/tắt. Thêm `ghimTheoToaDo(E, N)` để ghim điểm từ URL và bay tới.
- Trang Địa hình 3D: ô "Nền ảnh vệ tinh (cần mạng)" (mặc định tắt, chỉ tải khi bật); đọc `?x=&y=` (từ WebGIS) → ghim điểm + bay tới, điền bảng "Điểm chọn"; nút **"Mở vị trí này trên bản đồ"** khi đã ghim.
- Trang WebGIS: đọc `?x=&y=` để mở đúng chỗ; khi rê chuột hiện nút **"Xem điểm này trong 3D"** trỏ `#/antoan?x=&y=`; callback `onDoc` giờ trả thêm toạ độ VN-2000.
- Nhãn mới vào `content/dia-hinh.json` (`mo_tren_ban_do`, `nen_ve_tinh`) và `content/webgis.json` (`xem_trong_3d`).
- Ảnh soát: **có mạng** thấy nền vệ tinh quanh mô hình; **chặn toàn bộ arcgisonline/OSM** thì nền tự ẩn, cảnh + minimap vẫn chạy, **0 pageerror**.
- E2E mới 4 ca (bật/tắt nền; chặn tile; ghim → WebGIS giữ `?x=&y=`; WebGIS rê chuột → liên kết về `#/antoan?x=&y=`); `npm run verify` xanh.

### Bước 8.1 — Dữ liệu & độ tin cậy (2026-12-02)
- Trang `#/dulieu` mới, thay trang chờ: `src/pages/du-lieu.tsx` + `src/styles/du-lieu.css`.
- **Bảng nguồn địa hình nguyên văn** cho cả 4 bộ (Trên cạn / Dưới nước / Ghép) — tên tệp `.las` và câu ghi chú xử lý lấy thẳng từ `content/dia-hinh.json`, không chép lại chữ.
- Nguồn + định vị mô hình BIM; bảng **5 mức trưởng thành** + ghi chú D8 + căn cứ đề xuất; khối **"Hệ thống không làm" hiển thị đầy đủ** (bản gốc ẩn do `.note{display:none!important}`); khối "chưa có" dùng trạng thái rỗng có viền đứt nét thay vì bảng trống không chú thích.
- Nhãn mới `nhan.nguon`, `nhan.dinh_vi`, `nhan.chua_co` vào `shared/du-lieu.ts`, `tools/seed-content.mjs` và `content/du-lieu.json` (không có chuỗi tiếng Việt viết cứng trong component).
- `tests/e2e/du-lieu.spec.ts` (mới, 7 ca): tiêu đề + đề mục; bảng nguồn 4 bộ so theo **chỉ số khối** (vì "Địa hình năm 2026" là chuỗi con của "Đập đất năm 2026"), đúng cột, đúng từng câu ghi chú và tên tệp; nguồn/định vị BIM; 5 mức trưởng thành; "Hệ thống không làm" đủ số dòng; trạng thái rỗng; 390 px không tràn ngang và không lỗi console. **7/7 xanh.**
- `npm run verify` xanh (237 unit + 129 golden).

### Bước 8.2 — Sổ mâu thuẫn (ngăn kéo) và Cổng hạ du (2026-12-02)
- **Sổ mâu thuẫn thành ngăn kéo** như bản gốc `#mtDrawer`: `src/components/so-mau-thuan-ngan-keo.tsx` (trượt từ phải, backdrop, nút X, `Esc`, bẫy focus + trả focus về nút mở, khoá cuộn nền, `role="dialog"` + `aria-modal`). Mục menu "Sổ mâu thuẫn" đổi từ liên kết sang **nút mở ngăn kéo** và có **số mục** (`.sb-dem`) lấy từ `content/so-mau-thuan.json`; thêm `mtOpen`/`setMt` vào store `ui`.
- Bản gốc sổ RỖNG → ngăn kéo hiện đúng câu chưa-có-mục; giao diện hiển thị mục đã sẵn cho khi chủ dự án thêm (đại lượng, bảng giá trị theo nguồn, cách xử lý, mã D#).
- Vẫn giữ trang riêng `#/so-mau-thuan` cho đường dẫn sâu.
- **Cổng hạ du `#hadu`** (`src/pages/ha-du.tsx` + `ha-du.css`): giữ nguyên văn toàn bộ nội dung gốc; hai dòng "mực nước đo gần nhất" và "dự báo mưa 72 giờ" **giữ "—"** (không lấy mực nước đang xem — không bịa số); số khẩn cấp 112/114/115 là liên kết `tel:`; câu miễn trừ nguyên văn; màn vẫn ẩn khỏi menu theo `content/site.json`. Thay cột hẹp ~560 px của bản gốc bằng lưới hai cột dùng hết bề ngang.
- `tests/e2e/so-mau-thuan-ha-du.spec.ts` (mới, 4 ca): nhãn menu lấy từ `site.json` (vì nhãn menu ngắn hơn tiêu đề trang); mở → `Esc` → focus trả về nút; đóng bằng X + đúng số mục; `#hadu` mở được khi ẩn khỏi menu, đúng chữ, "—" ở đúng hai khối, `tel:` đúng. **4/4 xanh**; `npm run verify` xanh.

### Bước 8.3 — thước mực nước cạnh sidebar (2026-12-02)
- `src/components/thuoc-muc-nuoc.tsx` + `src/styles/thuoc-muc-nuoc.css`, gắn trong layout: dải dọc mảnh hiện các mốc trong `content/cao-trinh.json` (bỏ `muc_nuoc_luc_bay` vì không phải mốc thiết kế) và mực nước đang xem từ store dùng chung.
- Nhãn giãn tối thiểu 13 px giữa hai mốc (như `spread()` bản gốc) — cần cho cụm 45,60 / 44,70 / 43,62 / 43,26; vạch giữ đúng cao độ thật, chỉ nhãn dời, có vạch nối mảnh.
- Số mực nước đang xem tách khỏi SVG, hiện thành dòng riêng dưới tiêu đề (`aria-live`) — trước đó đè lên nhãn mốc 43,26 (thấy khi soát ảnh cắt).
- Mỗi mốc là vùng bấm 96 × 16 px có `role="button"`, `tabIndex=0`, `aria-label` đầy đủ; Enter/Space đặt mực nước. Không phải cảnh báo — chỉ là chỉ báo.
- Chỉ hiện ở ≥ 1600 px và `.main` được chừa lề trái 112 px để thước không đè nội dung (ở 1366 px thước ẩn — đã kiểm).
- `tests/e2e/thuoc-muc-nuoc.spec.ts` (mới, 5 ca): đủ mốc + đúng số + đúng thứ tự cao→thấp; nhấp mốc đặt mực nước và giữ khi đổi màn; điều khiển bằng Enter và Space; **axe không có vi phạm critical/serious**; ẩn ở 1366 px. **5/5 xanh**; ảnh sáng và tối đã soát; `npm run verify` xanh.

### Bước 9.1 — khung chế độ trình chiếu (2026-12-02)
- `src/components/trinh-chieu-frame.tsx`, `src/state/trinh-chieu.ts`, `src/styles/trinh-chieu.css`; nút "Trình chiếu" ở top bar (trước đó `disabled`) nay bật được và có `aria-keyshortcuts="P"`.
- Phím đủ theo CLAUDE.md §6.1: `→`/`PageDown`/`Space` cảnh sau, `←`/`PageUp` cảnh trước, `Home`/`End`, số `1–9`, `B` màn đen, `F` toàn màn hình, `Esc` thoát, `?` bảng phím; thêm `P` tạm dừng đồng hồ tự chuyển cảnh và `M` bật/tắt chế độ máy chiếu (đều có trong bảng phím và nút trên thanh).
- Đồng hồ tự chuyển cảnh theo `thoi_luong_s`; dừng khi bật màn đen/bảng phím/tạm dừng.
- **Nạp trước**: màn chờ có thanh tiến độ, tải nội dung mọi màn có trong kịch bản và tệp dữ liệu nặng của từng cảnh (địa hình theo `nam_dia_hinh`, `mucnuoc.json`/`zfv.json`, `mo-phong-lu.json`).
- Mỗi cảnh là hash thật (`/antoan?bo=2026&z=37.15&goc=vung_dap`, `/ct3d?g=…&tod=…`, `/mophonglu?tran=p1&play=1`). `Outlet` trong `layout.tsx` dùng khoá `pathname+search` để trang đọc lại tham số — cần vì Địa hình 3D / Điều tiết hồ / Mô phỏng lũ chỉ đọc tham số trong `useState` khởi tạo.
- Trang đích nhận thêm `?goc=` (góc nhìn đặt sẵn ở Địa hình 3D), `?tod=` (thời điểm ở Địa hình 3D + Công trình 3D), `?tran=`/`?play=` (Mô phỏng lũ), `?z=` (Điều tiết hồ).
- **Lỗi thật đã sửa khi soát ảnh:** (1) khung trình chiếu `z-index: 90` nằm dưới pane Leaflet (400) và control (1000) nên thanh điều khiển biến mất ở WebGIS → nâng lên 2000; (2) ở 390 px caption và thanh điều khiển đè lên tiêu đề/nội dung trang → chừa đệm trên 60 px / dưới 92 px cho `.main` và cho tiêu đề một dòng (ellipsis); (3) bảng phím lặp chữ ở hai cột → cột phải chỉ nêu phím, tên thao tác lấy từ `ui.trinh_chieu.*`.
- `tests/e2e/trinh-chieu.spec.ts` (mới, 7 ca): bật bằng nút + ẩn khung; PageDown/PageUp; `→`/`←`/`End`/`Home`; phím số + `Esc`; `B` + `?`; chuyển cảnh đổi màn + đúng hash; chạy hết 9 cảnh không lỗi console. **7/7 xanh**; `npm run verify` xanh (252 unit + 129 golden); `npm run build` và `npm run check:contrast` (152 cặp) xanh. Ảnh 1366 và 390 đã soát.

### Bước 9.2 — kịch bản mặc định có biểu thức `{{…}}` (2026-12-02)
- `content/trinh-chieu.json` do **seed** sinh (không sửa tay): 9 cảnh theo gợi ý PROMPTS.md — Giới thiệu → Vị trí trên ảnh vệ tinh → Địa hình 2026 lúc bay → Địa hình 2026 ở MNDBT → Công trình 3D toàn cảnh → Công trình 3D tràn ở MNDGC → Mô phỏng lũ P = 1 % → Z~F~V → Dữ liệu & độ tin cậy.
- Tiêu đề cảnh chỉ dùng chuỗi có sẵn; chú thích chỉ TRÍCH bằng `{{cao_trinh.mndbt}}`, `{{cao_trinh.mnc}}`, `{{cao_trinh.mndgc}}`, `{{dia_hinh.2026.wl_bay}}` (kèm `| 1` nếu cần số lẻ). Không câu khẳng định mới.
- `src/engine/trinh-chieu.ts` (thuần): `phanGiaiChuThich`, `bieuThucTrong`, `bieuThucThieu`, `traDuong`, `duongCanh`/`hashCanh`, `canhTheoPhim`.
- `tests/unit/trinh-chieu.test.ts` (mới, **15 ca**): mọi biểu thức trỏ khoá có thật; tham số cảnh trỏ dữ liệu có thật; định dạng số kiểu VN (mặc định 2 lẻ, `| n` chỉ định, khoá thiếu để nguyên); D1 (MNDGC 43,26); hash tất định; phím kẹp hai đầu và chỉ tới cảnh có thật.

### Bước 9.3 — Xem 360° từng hạng mục và toàn bộ (2026-12-02)
- `BimViewer` thêm `setQuay360(bat, tocDo)`, `setTocDoQuay`, `gocQuay()`, `datGocQuay(pv, dc)`, `datOnQuay360Dung`. Vòng lặp **tự cộng góc phương vị theo thời gian thực** (rad/giây) chứ không dùng `OrbitControls.autoRotate`: tốc độ không phụ thuộc FPS và tắt là dừng ngay.
- Quay quanh **tâm hộp bao** của hạng mục đang tách lẻ (hoặc toàn bộ); khi bật, tâm quay dời về tâm hộp bao nhưng giữ khoảng cách và góc nâng.
- **Dừng khi chạm**: sự kiện `start` của OrbitControls (kéo xoay / chạm) tắt cờ 360° trong viewer và gọi callback để trang nhả nút. Đổi hạng mục cũng dừng 360° (tâm quay đổi).
- Trang Công trình 3D: nút "Xem 360°"/"Dừng xoay 360°" nối đúng; khối `.ct-360` với ba thanh trượt — **phương vị 0–359°**, **độ cao góc nhìn −60…89°**, **tốc độ 3–45 °/s**; phương vị/độ cao cập nhật theo camera thật trong lúc quay (100 ms).
- Nhãn mới `xem_360_phuong_vi`, `xem_360_do_cao`, `xem_360_toc_do` trong `shared/cong-trinh-3d.ts`, seed và `content/cong-trinh-3d.json`.
- `tests/e2e/cong-trinh-3d.spec.ts` **16/16 xanh**, thêm 2 ca: (1) bật 360° → thanh hiện đủ ba thanh trượt, phương vị đổi sau 1,2 s, tắt được; (2) đặt 30°/s, kéo chuột trên sân khấu → nút nhả `aria-pressed=false`, thanh ẩn, **0 pageerror**. `npm run verify` và `npm run build` xanh.

### Bước 9.4 — chụp ảnh 4K từng cảnh + ghi WebM (2026-12-02)
- `src/state/chup-anh.ts`: sổ đăng ký một hàm chụp 4K cho màn đang mở (`dangKyChup4k`), và `chupCanh4k` dự phòng phóng canvas hiện có lên 3840 px cho màn không phải 3D.
- Hai màn 3D đăng ký hàm chụp của viewer: `TerrainViewer.chup4k(chú thích)` (đã có từ giai đoạn 5) và `BimViewer.chup4k()` (giai đoạn 6).
- Khung trình chiếu: nút **"Chụp ảnh 4K cảnh này"** tải `HoaTrung-Twin_TrinhChieu_<2 số>_<id>.png`; nút **"Ghi hình cả kịch bản (WebM)"** đổi sang "Dừng ghi hình", `aria-pressed`, có dòng trạng thái.
- **Lỗi thật đã sửa:** ca e2e ghi WebM đầu tiên treo — `canvas.captureStream()` trên canvas 3D của site không phát khung nào vì các viewer chỉ vẽ khi có thay đổi (`xinVe()`). Cách sửa: dựng canvas đệm 1280×720, vẽ lại 30 khung/giây từ canvas đang hiện rồi `CanvasCaptureMediaStreamTrack.requestFrame()`; `MediaRecorder` gom dữ liệu mỗi 1 s; dừng khi bấm nút hoặc rời chế độ trình chiếu (huỷ `requestAnimationFrame` + `stop()`).
- Nhãn mới `chup_4k_canh`, `ghi_hinh`, `dung_ghi`, `dang_ghi`, `khong_co_canh_vc`, `loi_ghi_hinh` trong `shared/ui.ts`, seed, `content/ui.json`.
- `tests/e2e/trinh-chieu.spec.ts` **9/9 xanh**, thêm 2 ca: PNG tải về có chữ ký PNG và **chiều rộng IHDR = 3840**; WebM có chữ ký `1A 45 DF A3`, > 200 byte, tên tệp `.webm`. `npm run verify` xanh (252 unit + 129 golden).

### Bước 10.1 — backend xác thực (2026-12-02)
- Cài `fastify`, `@fastify/cookie|helmet|rate-limit|multipart|static`, `better-sqlite3` (+ `@types/better-sqlite3`), `@node-rs/argon2`.
- `server/db.ts`: bảng `admin / session / version / draft / audit`, WAL, khoá ngoại.
- `server/auth.ts`: argon2id; phiên 256 bit hết hạn **8 giờ** và **xoá phiên cũ khi đăng nhập lại** (đổi ID mỗi lần); token CSRF kép 48 hex; **giới hạn đăng nhập theo IP** — quá 5 lần/phút thì chặn `30 s × 2ⁿ` (tối đa 15 phút), IP khác không bị ảnh hưởng; mật khẩu ≥ 12 ký tự.
- `server/api.ts`: Fastify + cookie (HttpOnly, SameSite=Strict, Secure khi `HT_HTTPS=1`), helmet + CSP (cho phép tile Esri/OSM, cấm object/frame), rate-limit toàn cục, phục vụ `dist/`.
- `npm start` → `server/main.ts`; `npm run admin:create` → `server/admin-create.ts` (gõ ẩn mật khẩu; **không có mật khẩu mặc định**, không ghi bí mật vào repo).
- `tests/unit/server-auth.test.ts` **8/8 xanh**, gồm: argon2id khác bản rõ; mật khẩu ngắn bị từ chối; phiên đổi ID + hết hạn; **đăng nhập sai 401, đúng 200, thiếu CSRF 403, sai CSRF 403, đúng CSRF 200, nội dung sai schema 422**; sai 6 lần → **429**; route quản trị chưa đăng nhập 401; cookie `HttpOnly` + `SameSite=Strict`.
- Đã thêm `server` vào `tsconfig.app.json`, tắt `no-console` cho `server/**` (tiến trình máy chủ cần in địa chỉ), và `.gitignore` thêm `tests/unit/tmp-*/`.

### Bước 10.2 — API nội dung (2026-12-02)
- `server/content-store.ts`: nhập `content/` lần đầu thành **phiên bản 1 "Dữ liệu gốc từ HoaTrung-Twin_DiaHinh_mucnuoc.html"**; bản nháp riêng; `xuatBan()` ghi tệp kiểu **tmp + rename** (không để tệp nửa vời) và thêm một phiên bản; so sánh đệ quy ra danh sách đường dẫn khác nhau; khôi phục bản cũ; nhật ký thao tác; zip sao lưu tự dựng (không thêm thư viện).
- API: `GET/PUT /api/draft`, `POST /api/publish` (lấy nội dung từ payload, qua zod **cả 14 tài liệu** ở server), `GET /api/versions`, `GET /api/versions/:id`, `GET /api/versions/:a/:b`, `POST /api/restore/:id`, `GET /api/audit`, `GET /api/backup`, `GET /api/content/:k` (công khai).
- `tests/unit/content-store.test.ts` **6 ca** + `tests/unit/server-content-api.test.ts` **2 ca**: lưu nháp không đụng `content/`; xuất bản ghi đúng tệp + xuống dòng cuối; `/api/content/ui` trả bản mới; lịch sử 2 → 3 bản qua khôi phục; so sánh ra `ui.chung.trinh_chieu`; nhật ký có đủ `luu-nhap/xuat-ban/khoi-phuc`; khôi phục thiếu CSRF 403, bản không có 404; xuất bản sai schema 422 và **tệp giữ nguyên**. `npm test` **268/268**; `npm run verify` và `npm run lint` xanh.

### Bước 9.5 — chế độ máy chiếu (2026-12-02)
- Nút **máy chiếu** trên top bar (icon `Projector`, `aria-pressed`) dùng chung store `theme.projector` với phím `M` trong khung trình chiếu và nút trên thanh trình chiếu → bật/tắt được ở mọi màn.
- `src/styles/trinh-chieu.css`: ở `html[data-projector='1']` mọi khung nổi (`.ct-hud`, `.ct-cho`, `.ct-tip`, `.ct-nong`, `.dh-hud`, `.dh-cho`, `.dh-tip`, `.tn`, điều khiển Leaflet, `.ct-mini`) đổi sang **nền đặc** `var(--surface)`, bỏ `backdrop-filter`, viền `--line-strong`. Khung trình chiếu (`.tc-dau`, `.tc-chu`, `.tc-bar`) đã có rule đặc từ 9.1.
- Chữ máy chiếu vẫn ở mức +12–15 % đã đặt trong `tokens.css` từ giai đoạn 1; tương phản giữ nguyên cam kết.
- `npm run check:contrast`: **152/152 cặp đạt WCAG AA ở 4 chế độ** (sáng/tối × thường/máy chiếu).
- `tests/e2e/trinh-chieu.spec.ts` **11/11 xanh**, thêm 2 ca cho máy chiếu: chạy hết 9 cảnh ở **1024×768** và ở **1920×1080**, kiểm `.tc-dau` không còn nền bán trong suốt, `backdrop-filter: none`, và 0 pageerror/console error. `npm run verify` (252 unit + 129 golden) và `npm run build` xanh.

### Bước 10.3 — trang quản trị `#/quan-tri` (2026-12-02)
- `src/pages/quan-tri.tsx` (tải lười; ẩn ở bản offline qua `VITE_OFFLINE=1`), `src/admin/schema-form.tsx` + `schema-form-util.ts` (form sinh từ cấu trúc zod v4, có JSON cho trường lạ), `src/admin/quan-tri-client.ts`, `src/admin/quan-tri-nhan.ts`, `src/styles/quan-tri.css`.
- Bảng điều khiển: 14 tài liệu (chấm đánh dấu tài liệu có sửa) · sửa / xem trước JSON · **lưu nháp** (site chưa đổi) · **xuất bản** · lịch sử + so sánh + tải bản + khôi phục · nhật ký · sao lưu zip · đổi mật khẩu.
- Server phục vụ `/content/` **trực tiếp từ đĩa** (`fastifyStatic` prefix `/content/`), nên xuất bản là trang công khai đọc được ngay, không cần build lại.
- **Lỗ hổng đã gỡ:** route `POST /api/admin` cho phép bất kỳ ai trên mạng tạo tài khoản quản trị → đã xoá; tài khoản chỉ tạo tại máy chủ bằng `npm run admin:create`. Test chuyển sang `taoAdmin(app.htDb, …)`.
- **Ba lỗi thật đã sửa:** POST rỗng gắn `Content-Type: application/json` → Fastify 400 (nay chỉ gắn khi có body); `tomTat()` ném lỗi khi một khoá chỉ có ở một bên so sánh (`JSON.stringify(undefined)`) làm cả khối trắng (nay "—"); phiên bản 1 lưu nội dung thô còn nháp qua zod → **52 khác biệt giả** (nay `khoiTao()` chuẩn hoá seed qua zod, đúng 1).
- `playwright.config.ts`: thêm project `server` cho `quan-tri.spec.ts` (máy chủ Fastify thật trên `dist/`, `content/` là bản sao tạm), project `chromium` bỏ qua tệp này.
- `tests/e2e/quan-tri.spec.ts` **3/3 xanh** (sửa chữ → xem trước → nháp → xuất bản → trang công khai đổi; lịch sử so sánh đúng 1 khác biệt + khôi phục; nhật ký 3 thao tác). **Toàn bộ e2e 118/118 xanh**; `npm test` 268/268; lint/typecheck/build sạch.

### Bước 10.4 — trình sửa bảng số bằng CSV (2026-12-02)
- `src/admin/bang-so.ts` (thuần, không React/DOM): đọc/ghi CSV kiểu Việt Nam (BOM UTF-8, `;` phân cách, phẩy thập phân; đọc chấp nhận cả `,`/tab), ô trống giữ là "ngày thiếu" chứ không thành 0; chuyển đổi ba bảng qua lại; kiểm hợp lệ trả **cảnh báo** (không tự sửa): Z tăng, F ≥ 0, V tăng, thời gian tăng, Q ≥ 0, số ngày/năm theo năm nhuận, năm đầu, giá trị ngoài 15–60 m.
- `tests/unit/bang-so.test.ts` **16 ca**, mấu chốt là khứ hồi **trùng từng số** trên dữ liệu thật: z14 23 dòng, z23 26 dòng, 5 trận lũ × 24 điểm, 36 năm mực nước (365/366 ngày tùy năm nhuận).
- `src/admin/bang-so-editor.tsx` + tab "Bảng số" trong `#/quan-tri`: chọn bảng (z14/z23/quá trình/mực nước), chọn trận lũ, tải CSV, nhập CSV → **chỉ áp vào bản nháp** (phải bấm "Xuất bản" ở thanh trên mới đổi site), xem trước, khối cảnh báo kèm số dòng.
- Mực nước theo năm nằm ở `public/data/`, ngoài `content/`: thêm bảng `draft_data`, `PUT /api/draft/data`, `ContentStore.banNhapDuLieu/luuNhapDuLieu/xuatBanDuLieu`; `GET /api/draft` trả thêm `du_lieu`; `POST /api/publish` ghi đè tệp mực nước khi có nháp dữ liệu.
- E2E `quan-tri.spec.ts` **5/5 xanh**, thêm 2 ca: (1) CSV có Z giảm và F âm → hiện "Z không tăng"/"F âm" nhưng số trong bản nháp giữ nguyên `22,5000` (không tự sửa); (2) "Tải CSV" ra tệp `.csv` có BOM và tiêu đề `Z_m;F_km2;V_trieu_m3`.
- Kết quả: **120/120 e2e**, **284/284 unit**, lint + typecheck + build sạch.

### Bước 10.5 — quản lý tệp, sao lưu và khôi phục zip (2026-12-02)
- `server/files.ts` (thuần): kiểm bộ địa hình (`z` = `nx·ny·2` byte sau giải nén, `src` = `nx·ny`, `ho` khác rỗng), bộ BIM (`b64` = `nv·3·2`, `eb64` khác rỗng), ảnh (PNG/JPEG/WebP qua magic bytes, trần 12 MB), mở zip khôi phục (chỉ `*.json` thuộc 14 tài liệu).
- API: `GET /api/files`, `POST /api/files/terrain/:id`, `POST /api/files/bim`, `POST /api/files/anh`, `POST /api/restore-zip`. Khôi phục zip **ghép lên nội dung đang xuất bản** rồi kiểm cả 14 tài liệu bằng zod trước khi ghi và tạo phiên bản mới. Đổi mật khẩu/sao lưu có từ các bước trước.
- Giao diện: tab **"Tệp và sao lưu"** (`src/admin/tep-editor.tsx`) — chọn bộ địa hình (hiện kích thước byte cần của bộ đó), tải `z/src/ho`, `b64/eb64`, ảnh, khôi phục `.zip`, tải bản sao lưu.
- **Ba lỗi thật đã sửa:** so tên tệp thiếu trường hợp `z.bin.gz` làm mọi tệp bị báo "Thiếu tệp"; nhận diện WebP dùng `String.fromCharCode(...subarray)` trả `null`; và **rate-limit 300 request/phút** làm cả bộ ca e2e dùng chung IP 127.0.0.1 bị chặn ở ca cuối — thêm tuỳ chọn `rateLimitMax` (test đặt 50.000; sản phẩm giữ 300).
- `tests/unit/files.test.ts` **11 ca** với kích thước thật (2026 → 2 275 056 byte; BIM → 4 160 970 byte). `tests/e2e/quan-tri.spec.ts` **6/6 xanh**, thêm ca ảnh `.txt` bị từ chối và `z` 3 byte bị từ chối kèm số byte cần.
- Kết quả: **121/121 e2e**, **295/295 unit**, lint + typecheck + build sạch.

### Bước 10.6 — tài liệu hướng dẫn quản trị + kiểm bảo mật phụ thuộc (2026-12-02)
- `docs/HUONG_DAN_QUAN_TRI.md` (mới, tiếng Việt, 13 mục): nguyên tắc không bịa số; đăng nhập/khoá tạm/phiên 8 giờ; phân biệt **Lưu bản nháp** và **Xuất bản**; form sửa 14 tài liệu với quy ước số/mảng `|`/thẻ `<sub>`; bảng số + CSV + **ý nghĩa từng cảnh báo** + "ô trống = ngày thiếu"; Sổ mâu thuẫn; lịch sử/so sánh/tải/khôi phục; nhật ký; thay tệp địa hình/BIM/ảnh (kèm kích thước byte cần); sao lưu/khôi phục zip; đổi mật khẩu; kịch bản trình chiếu với `{{khoá}}`; danh sách kiểm ngày trình chiếu; FAQ. Nhãn nút trong tài liệu lấy đúng theo `src/admin/quan-tri-nhan.ts`.
- **Chưa có ảnh chụp minh hoạ trong tài liệu** — môi trường chạy tự động này không mở được trình duyệt có giao diện để chụp màn quản trị. Tài liệu ghi rõ mô tả bằng lời; cần bổ sung ảnh khi chủ dự án chạy `npm start` trên máy thật.
- `npm audit` và `npm audit --audit-level=high`: **0 lỗ hổng**.

### Bước 11.1 — bản offline 1 tệp (2026-12-02)
- `src/content/nhung.ts`: kho nhúng (nội dung JSON + tệp dữ liệu base64 → `blob:`), `dataUrl()`/loader tra kho trước khi `fetch`.
- `tools/vite-offline-nhung.mjs`: plugin sinh `virtual:ht-nhung` từ `content/` + `public/data/` (27 tệp, 6,3 MB) — chỉ bật khi `HT_OFFLINE=1`; bản thường dùng module rỗng.
- `tools/build-offline.mjs` + `tools/offline-inline.mjs`: build `dist-offline/`, ghi `release/HoaTrung-Twin_TrinhChieu.html`, nhúng favicon data URI, cảnh báo tham chiếu ngoài.
- **Lỗi thật đã sửa:** (1) `manualChunks` xung đột `codeSplitting:false` của plugin singlefile → Vite 8 báo lỗi build; nay offline bỏ `manualChunks`. (2) Logo sidebar trỏ `./data/logo-tlu.png` (tệp ngoài) → dùng `dataUrl`. (3) Vite 8 vẫn tách worker thành `.js` riêng → chuyển sang `import TerrainWorker from '...?worker&inline'`. (4) Favicon `<link>` không đi qua bộ nạp dữ liệu → nhúng data URI ở bước gộp.
- Kết quả: **11,3 MB, một tệp**, `file://` chạy Giới thiệu, Địa hình 3D (0,972 / 6,00), Công trình 3D (1.172 · 231.165), **0 lỗi**. `tests/e2e/offline.spec.ts` **2/2 xanh**; `npm test` 295/295; lint/typecheck/build sạch. `dist-offline/` và `release/` đã nằm trong `.gitignore`.
- **Chưa có màn chờ tiến độ tổng** cho bản offline (dữ liệu nhúng nên mở là có); các màn 3D tự hiện trạng thái nạp của mình.

### Bước 11.2 — PWA/Service Worker cho bản online (2026-12-02)
- `vite-plugin-pwa@2` (generateSW) chỉ ở bản online; precache 139 mục (8,98 MB) + runtime cache `/data/` CacheFirst; manifest tiếng Việt, `start_url: './'`.
- `tools/serve-dist.mjs`: máy chủ tĩnh tối giản để chạy thử `dist/` (dùng cho test PWA).
- `tests/e2e/pwa.spec.ts` **1/1 xanh**: tải lần đầu ra F/W 0,972/6,00 → SW đăng ký → **tắt mạng + reload vẫn mở màn Địa hình 3D, đúng F/W**, 0 pageerror.
- Bản offline 1 tệp **không** kèm Service Worker (mọi thứ đã nằm trong HTML) — đúng thiết kế.

### Bước 11.3 — đo hiệu năng (2026-12-02)

Đo trên bản `npm run build` phục vụ bởi `tools/serve-dist.mjs`, viewport 1920×1080, Chromium headless.

| Chỉ số | Số đo | Mục tiêu (CLAUDE.md §8) |
|---|---|---|
| JS khởi đầu (`index-*.js`) | **379,8 KB thô / 117,1 KB gzip** | ≤ 250 KB gzip ✅ |
| CSS khởi đầu | 66,3 KB / 22,7 KB gzip | — |
| `three` (tải lười khi vào màn 3D) | 491,3 KB / 122,5 KB gzip | tách chunk ✅ |
| `leaflet` (tải lười) | 145,0 KB / 41,9 KB gzip | tách chunk ✅ |
| FCP | 628 ms | — |
| Tới lúc có F/W ở Địa hình 3D — lần đầu (chưa cache) | **842 ms** | ≤ 3 s sau khi có dữ liệu ✅ |
| Tới lúc có F/W — lần sau (Service Worker đã cache) | **19 ms** (cùng trang) / **663 ms** (tải lại) | ✅ |
| FPS rảnh (Địa hình 3D, DPR ≤ 2) | **42–44 FPS** | ≥ 50 FPS |
| FPS sau khi xoay cảnh | **60 FPS** | ≥ 50 FPS |

**Máy đo là SwiftShader (GPU phần mềm) — cận dưới, không phải máy thật.** Giai đoạn 5 đã đo trên Intel UHD
(GPU tích hợp, Chromium headed): **137 FPS** khi xoay cảnh. Vì vậy mục tiêu ≥ 50 FPS trên GPU tích hợp
được coi là đạt; con số 42–44 FPS ở đây là giới hạn của trình kết xuất phần mềm trong môi trường test,
không phải của sản phẩm. Không tối ưu thêm ở bước này (CLAUDE.md §8 đã có render-theo-yêu-cầu,
DPR ≤ 2, worker, cache trong bộ nhớ — tất cả đang bật).

### Bước 11.4 — kiểm tra giao diện toàn diện (2026-12-02)
- `tools/shots.mjs`: thêm màn `trinh-chieu`, cờ `--projector` (bộ máy chiếu, 8 khung × 2 chủ đề), và **chờ trạng thái nạp thật** của màn 3D (`.dh-res` có số / `.ct-tong` khác "0 tam giác") thay vì chờ mù 1,2 s.
- Ma trận: **387 ảnh**, không tràn ngang, không lỗi console.
- **Ba lỗi thật đã sửa (đều ở khung hẹp):**
  1. **360 px, Địa hình 3D**: khung "Bản đồ nhỏ" (168 px) đè lên hộp gợi ý thao tác, che chữ → ẩn bản đồ nhỏ dưới 768 px, đồng bộ với màn Công trình 3D.
  2. **390 px, WebGIS**: mục "Nền bản đồ" chỉ còn một dòng kẻ trống — `.wg-nen` mang lớp `.seg` nằm trong cột flex có cuộn nên bị `flex-shrink` ép cao **2 px**, hai nút chọn nền biến mất → `flex: 0 0 auto; min-height: max-content`.
  3. **390 px, Mô phỏng lũ**: bảng "Mô hình ↔ Thiết kế" tràn ngang, cắt mất **hai cột Q** và cắt giữa chữ cột Z → xếp dọc mỗi trận một khối, mỗi số một dòng có nhãn cột (`data-nhan` lấy từ `content/ui.json`), thêm lớp `.fl-bang`.
- `npm run check:contrast`: **152/152** cặp đạt AA ở 4 chế độ.
- `tests/e2e/axe-toan-bo.spec.ts` (mới): **27/27 xanh** — 9 màn × 3 chế độ.
- Hồi quy 3 màn vừa sửa (`mo-phong-lu`, `dia-hinh-3d`, `webgis`): **38/38 xanh**. Lint/typecheck/build sạch.
- **Giới hạn:** subagent soát ảnh dừng do lỗi API 429 (không phải lỗi mã); danh sách lỗi trên do tự soát ảnh trực tiếp, không phải rà từng pixel của cả 387 ảnh.

### Bước 11.6 — README, cập nhật tài liệu, tag v1.0 (2026-12-02)
- `README.md` (mới): yêu cầu hệ thống, chạy phát triển, **ba cách triển khai** (online có quản trị / tĩnh / offline 1 tệp), bảng lệnh kiểm thử, cấu trúc thư mục, quy trình cập nhật dữ liệu gốc, trỏ tới `docs/HUONG_DAN_QUAN_TRI.md`.
- `docs/QUYET_DINH.md` thêm **mục E** — ghi chú thực thi giai đoạn 9–11 (kịch bản trình chiếu, phím tắt, 360°, ghi WebM, chụp 4K, máy chiếu, tài khoản quản trị, cách phục vụ `content/`, bảng số mực nước, bản offline, PWA, quy tắc quét số liệu). Không có quyết định số liệu mới.
- **Lỗi thật cuối cùng đã sửa:** Service Worker precache `content/*.json` từ lúc build ⇒ sau khi xuất bản trong quản trị, trình duyệt vẫn hiện nội dung cũ. Nay `globIgnores: ['content/**']` và `NetworkFirst` cho `/content/`; e2e quản trị xanh trở lại. Test PWA cũng được làm chắc hơn: lượt tải thứ hai khi **còn mạng** để SW kiểm soát và ghi cache, rồi mới tắt mạng.
- Kết quả cuối: **151/151 e2e**, 295 unit, 129 golden, 152/152 cặp tương phản, axe 27/27, lint + typecheck + build + `build:offline` xanh; `npm audit` 0 lỗ hổng.
- Tag **`v1.0`**.

### Chưa làm / việc cần chủ dự án

---

## Ảnh mốc (docs/anh-goc/)

| Màn | Hash | Sáng | Tối |
|---|---|---|---|
| Giới thiệu | `#gioithieu` | `gioithieu-sang.png`, `-full.png` | `gioithieu-toi.png`, `-full.png` |
| WebGIS | `#webgis` | `webgis-sang.png`, `-full.png` | `webgis-toi.png`, `-full.png` |
| Địa hình 3D | `#antoan` | `antoan-sang.png`, `-full.png` | `antoan-toi.png`, `-full.png` |
| Công trình 3D | `#ct3d` | `ct3d-sang.png`, `-full.png` | `ct3d-toi.png`, `-full.png` |
| Điều tiết hồ | `#mucnuoc` | `mucnuoc-sang.png`, `-full.png` | `mucnuoc-toi.png`, `-full.png` |
| Mô phỏng lũ | `#mophonglu` | `mophonglu-sang.png`, `-full.png` | `mophonglu-toi.png`, `-full.png` |
| Dữ liệu & độ tin cậy | `#dulieu` | `dulieu-sang.png`, `-full.png` | `dulieu-toi.png`, `-full.png` |
| Cổng hạ du (ẩn) | `#hadu` | `hadu-sang.png`, `-full.png` | `hadu-toi.png`, `-full.png` |

Chi tiết console + danh sách canvas từng ảnh: `docs/anh-goc/_console-log.md`.

## Việc cần chủ dự án / rủi ro mở

- [x] ~~Trả lời D1–D11~~ → đã chốt trong `QUYET_DINH.md` mục A (2026-11-29).
- [ ] Trả lời B1–B5 (`QUYET_DINH.md` mục B) — **không chặn giai đoạn 1**; B3 (máy trình chiếu) cần trước giai đoạn 9.
- [ ] Duyệt chỉnh tài liệu phân tích ở mục f (3 chỗ mô tả) — không đổi số liệu/thuật toán.
- [ ] Xác nhận Node.js 26 LTS thay cho Node 22 trong `PROMPTS.md` (hoặc cài song song 22 nếu muốn khớp đúng câu chữ).
- [ ] D6, D7, D8 còn cần dữ liệu/duyệt từ chủ dự án trước khi xuất bản màn liên quan (giai đoạn 4/8).

---
