# HT-HydroTwin

Bản sao số song sinh hồ chứa nước **Hòa Trung** (thành phố Đà Nẵng) — website trình bày địa hình 3D,
mô hình BIM công trình đầu mối, quan hệ Z~F~V, mô phỏng lũ, chuỗi mực nước đo 1990–2025, và chế độ
trình chiếu cho hội đồng.

- Toàn bộ số liệu, thuật toán và mô hình 3D port từ file gốc `HoaTrung-Twin_DiaHinh_mucnuoc.html`
  (giữ trong thư mục gốc, **chỉ đọc**). Không có số nào được thêm hoặc làm tròn lại.
- Ba chế độ chạy: **online có quản trị**, **tĩnh chỉ đọc**, **offline 1 tệp**.

---

## 1. Yêu cầu

| Thành phần | Phiên bản |
|---|---|
| Node.js | ≥ 20 LTS (đã kiểm với 26.13.1) |
| npm | ≥ 10 |
| Trình duyệt | Chrome/Edge/Firefox/Safari mới; cần WebGL cho các màn 3D |

Cài đặt:

```bash
npm install
```

---

## 2. Chạy khi phát triển

```bash
npm run dev      # Vite dev server (http://localhost:5173)
```

Chạy cả API quản trị (cần cho `#/quan-tri`):

```bash
npm run build
npm start        # http://localhost:3000 — phục vụ dist/ + API
```

Tài khoản quản trị chưa có sẵn (không có mật khẩu mặc định):

```bash
npm run admin:create
```

Lệnh hỏi tên đăng nhập và mật khẩu (gõ ẩn, ≥ 12 ký tự). Không chạy lệnh này cho script tự động
nếu bạn không muốn mật khẩu nằm trong biến môi trường; có thể truyền
`HT_ADMIN_TEN=... HT_ADMIN_MAT_KHAU=... npm run admin:create` khi cần.

---

## 3. Ba cách triển khai

### 3.1 Online có quản trị

```bash
npm run build
npm start
```

- Site lấy nội dung từ `content/*.json` **đọc trực tiếp từ đĩa** — xuất bản trong trang quản trị
  là trang công khai đổi ngay, không cần build lại.
- API quản trị ở `/api/*`; trang quản trị là bundle front-end tải lười của `#/quan-tri`.
- Biến môi trường: `HT_PORT` (mặc định 3000), `HT_HOST` (mặc định `0.0.0.0`),
  `HT_HTTPS=1` (bật cookie `Secure` khi đứng sau proxy HTTPS).
- Cơ sở dữ liệu SQLite ở `server/data.db` (đã `.gitignore`); sao lưu định kỳ tệp này cùng `content/`.

### 3.2 Tĩnh chỉ đọc

```bash
npm run build
```

Đặt nội dung thư mục `dist/` lên hosting tĩnh bất kỳ. Trang quản trị không có trong bản này.
Bản build đã bật **Service Worker (PWA)**: sau lần tải đầu, mất mạng vẫn mở được các màn, kể cả 3D.

### 3.3 Offline 1 tệp (dự phòng ngày thi)

```bash
npm run build:offline
```

Tạo **`release/HoaTrung-Twin_TrinhChieu.html`** — một tệp duy nhất (~11 MB) chứa toàn bộ nội dung,
dữ liệu địa hình/BIM, font và mã worker. Mở bằng cách nhấp đúp (`file://`) là chạy, không cần mạng,
không cần máy chủ. Bản này không có trang quản trị và không có nền bản đồ online.

Có thể chép tệp này vào USB để mang đi trình chiếu.

---

## 4. Kiểm thử và chất lượng

| Lệnh | Việc |
|---|---|
| `npm run verify` | lint + typecheck + unit + golden (dùng trước khi commit) |
| `npm test` | unit test (Vitest) |
| `npm run test:golden` | đối chiếu thuật toán với `reference/golden/` |
| `npm run test:e2e` | Playwright: mọi màn, trình chiếu, 360°, quản trị, PWA, bản offline |
| `npm run shots` | chụp ma trận ảnh 10 màn × 8 khung × 2 chủ đề vào `tests/visual/out/` |
| `npm run shots --` `--projector` | thêm bộ ảnh chế độ máy chiếu |
| `npm run check:contrast` | kiểm 152 cặp màu chữ/nền ở 4 chế độ (WCAG AA) |
| `node tools/quet-so-lieu.mjs` | quét mọi số hiển thị, đối chiếu `content/` + golden |
| `npm run verify:ref` | kiểm `reference/` còn nguyên vẹn so với file gốc |

Bản offline và PWA được kiểm tự động: `tests/e2e/offline.spec.ts` mở tệp bằng `file://`,
`tests/e2e/pwa.spec.ts` tắt mạng rồi tải lại.

---

## 5. Cấu trúc dự án

```text
content/            nội dung đã xuất bản (JSON, kiểm bằng zod) — nguồn của site
  shared/           schema zod + kiểu dùng chung front/back
public/data/        dữ liệu nặng: địa hình, BIM, ảnh, chuỗi mực nước + manifest sha256
reference/          dữ liệu gốc đã tách, CHỈ ĐỌC, có golden
src/
  engine/           logic thuần (không React, không DOM): format, terrain, flood, zfv, routing…
  viewers/          lớp bọc three.js / Leaflet / canvas
  workers/          giải nén + loang nước chạy nền
  pages/, components/, state/, styles/, admin/
server/             Fastify + SQLite: xác thực, API nội dung, kiểm tệp
tools/              script trích xuất, seed, build offline, chụp ảnh, quét số liệu
tests/              unit, golden, e2e, visual
```

Chi tiết luật làm việc và ràng buộc số liệu: **`CLAUDE.md`**.

---

## 6. Cập nhật dữ liệu gốc

Nếu có bản mới của file gốc hoặc muốn sinh lại dữ liệu tham chiếu:

```bash
node tools/extract-source.mjs --force   # tách lại reference/ từ file gốc
npm run verify:ref                      # xác nhận 43 tệp khớp sha256
npm run seed                            # reference/ → content/ + public/data/
npm run test:golden                     # thuật toán phải khớp golden
```

`reference/` **không được sửa tay** — chỉ sinh lại bằng lệnh trên.

---

## 7. Sửa nội dung hằng ngày

Xem **`docs/HUONG_DAN_QUAN_TRI.md`** (tiếng Việt): đăng nhập, sửa nội dung, sửa bảng số bằng CSV,
thay tệp địa hình/BIM, lịch sử phiên bản, sao lưu.

Nguyên tắc bất di bất dịch: **không bịa số**, chỗ hai nguồn lệch nhau thì ghi cả hai kèm nguồn vào
Sổ mâu thuẫn (`docs/QUYET_DINH.md`, `content/so-mau-thuan.json`).

---

## 8. Giấy phép và ghi công

Dữ liệu và mô hình thuộc hồ sơ công trình hồ Hòa Trung. Ảnh nền bản đồ: © Esri, © OpenStreetMap
(ghi công hiển thị trên bản đồ).
