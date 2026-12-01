# CLAUDE.md — HT-HydroTwin · Bản sao số song sinh hồ Hòa Trung

Tài liệu này là luật làm việc cho Claude Code trong dự án. Đọc hết trước khi làm bất cứ việc gì, và đọc lại mục 1 mỗi khi định đụng tới số liệu.

## 0. Bối cảnh

- Dự án dự thi **cấp quốc gia**: website trình bày bản sao số (digital twin) của **hồ chứa nước Hòa Trung** — một công trình thủy lợi thật đang được giám sát. Người xem: hội đồng giám khảo, chuyên gia thủy lợi, khán giả xem qua máy chiếu.
- Nguồn duy nhất về số liệu, thuật toán và mô hình 3D: file gốc **`HoaTrung-Twin_DiaHinh_mucnuoc.html`** ở thư mục gốc dự án (9,46 MB, tự chứa, Three.js r160 + Leaflet 1.9.4 nhúng sẵn).
- Phân tích chi tiết file gốc (cấu trúc, dữ liệu, thuật toán, giao diện, mã ngủ, lỗi, điểm cần xác nhận, giá trị đối chiếu): **`docs/PHAN_TICH_FILE_GOC.md`**. Đọc mục liên quan trước khi làm từng màn.
- Mục tiêu: làm lại website từ A–Z cho đẹp, hiện đại, mượt, không lỗi vặt, chạy tốt trên PC/laptop/tablet/điện thoại và máy chiếu (cả sáng lẫn tối), có chế độ trình chiếu và trang quản trị để sửa mọi nội dung — **mà không đổi một con số, một công thức hay một mô hình 3D nào của bản gốc**.

## 1. Nguyên tắc bất di bất dịch (đọc lại trước mọi việc dính tới số liệu)

1. **Không bịa số liệu.** Mọi con số, bảng, chuỗi thời gian, tọa độ, mô hình hiển thị trên site phải truy được về `reference/` (sinh từ file gốc), hoặc được tính bằng **thuật toán của bản gốc** từ dữ liệu đó, hoặc do chủ dự án nhập qua trang quản trị. Phép đo người dùng tự thực hiện (đo dài, đo diện tích, trắc dọc, mặt cắt) là tính toán hình học trên dữ liệu gốc — được phép. Không thêm số "minh họa", không làm tròn lại, không "sửa cho đẹp", không tự suy ra số mới để hiển thị như dữ kiện.
2. **Không bịa mục nội dung mới mang tính dữ kiện.** Không thêm cảm biến, quan trắc thời gian thực, SCADA, camera thật, cảnh báo, ngưỡng, dự báo, AI dự báo… mà file gốc không có dữ liệu. Tôn trọng mục "Hệ thống không làm" của bản gốc: không điều khiển thiết bị, không tự đặt ngưỡng hay tự ban hành cảnh báo, không thay quy trình vận hành, không thay kiểm định an toàn đập.
3. **Port nguyên văn thuật toán.** Giải mã địa hình/BIM, loang mặt nước, tra Z~F~V, mô phỏng lũ, thống kê mực nước, Q qua tràn, chiếu VN-2000… phải cho **kết quả trùng** bản gốc (xem `reference/golden/golden-values.json`). Được viết lại bằng TypeScript, tách module, chuyển sang Web Worker — nhưng không đổi phép tính, thứ tự phép tính, bước thời gian, cách nội suy/ngoại suy, quy tắc làm tròn khi hiển thị.
4. **Không sửa file gốc. Không sửa tay `reference/`.** `reference/` chỉ được sinh lại bằng `node tools/extract-source.mjs --force`. Kiểm tra bằng `node tools/verify-reference.mjs`.
5. **Chỗ lệch số liệu trong bản gốc thì giữ nguyên và hỏi.** Danh sách D1–D11 ở `docs/PHAN_TICH_FILE_GOC.md` mục 7. Chưa có quyết định của chủ dự án → hành vi phải y như bản gốc; ghi nhận trong `docs/QUYET_DINH.md`. Không tự chọn một giá trị "đúng".
6. **Nhãn nguồn rõ ràng.** Khi cùng một đại lượng có nhiều nguồn (ví dụ dung tích ở MNDBT: hồ sơ 11,01 / Z~F~V 2014 / Z~F~V 2023 / loang DEM 2023 / loang DEM 2026), mỗi nơi hiển thị phải nói rõ con số đó lấy từ đâu hoặc tính bằng cách nào.
7. **Giữ nguyên văn tiếng Việt chuyên môn** của bản gốc (tên mục, nhãn mốc, ghi chú nguồn). Được viết nhãn mới cho nút/điều khiển mới (ví dụ "Trình chiếu", "Xem 360°"), nhưng nhãn mới không được khẳng định dữ kiện.
8. **Định dạng số kiểu Việt Nam**: dấu thập phân là dấu phẩy, nghìn là dấu chấm, giữ đúng số chữ số lẻ như bản gốc; tọa độ VN-2000 ghi **X = Northing, Y = Easting**.
9. **Hỏi trước khi**: thay đổi bất kỳ số liệu/câu chữ chuyên môn; bỏ một tính năng của bản gốc; thêm thư viện ngoài danh sách mục 3; dùng dịch vụ mạng mới; triển khai lên Internet; xóa dữ liệu.

## 2. Cấu trúc thư mục

```text
website/                                   ← mở thư mục này trong VS Code
├── CLAUDE.md
├── PROMPTS.md                             ← các prompt theo giai đoạn (cho người dùng)
├── HoaTrung-Twin_DiaHinh_mucnuoc.html     ← FILE GỐC – CHỈ ĐỌC
├── docs/
│   ├── PHAN_TICH_FILE_GOC.md              ← phân tích file gốc (đọc kỹ)
│   ├── anh-goc/                           ← ảnh chụp bản gốc từng màn (giai đoạn 0) để đối chiếu
│   ├── TIEN_DO.md                         ← Claude Code tạo và cập nhật sau mỗi phiên
│   ├── QUYET_DINH.md                      ← quyết định của chủ dự án về D1–D11 và các lựa chọn khác
│   └── HUONG_DAN_QUAN_TRI.md              ← viết ở giai đoạn quản trị
├── tools/
│   ├── extract-source.mjs                 ← tách file gốc → reference/ (đã có, đã kiểm thử)
│   ├── verify-reference.mjs               ← kiểm tra reference/ nguyên vẹn (đã có)
│   └── seed-content.mjs                   ← (tự viết) reference/ → content/ + public/data/
├── reference/                             ← SINH TỰ ĐỘNG – CHỈ ĐỌC
├── content/                               ← nội dung đã xuất bản (JSON, kiểm bằng zod) – nguồn của site
├── public/data/                           ← dữ liệu nặng: địa hình, BIM, ảnh, chuỗi mực nước + manifest sha256
├── shared/                                ← zod schema + kiểu dùng chung front/back
├── src/
│   ├── app/                               ← khung ứng dụng, router, provider, layout
│   ├── pages/                             ← gioi-thieu, webgis, dia-hinh-3d, cong-trinh-3d, dieu-tiet, mo-phong-lu, du-lieu, ha-du, trinh-chieu, quan-tri
│   ├── engine/                            ← logic thuần (không React, không DOM): format, terrain, flood-fill, zfv, routing, wl-stats, spillway, vn2000, bim, section
│   ├── viewers/                           ← lớp imperative bọc three/leaflet/canvas: TerrainViewer, BimViewer, MapView, charts/*
│   ├── workers/                           ← giải nén + loang nước + cắt mặt cắt chạy nền
│   ├── components/                        ← UI primitive (bọc Radix), icon, layout
│   ├── content/                           ← loader, hook đọc nội dung, bind dữ liệu
│   ├── state/                             ← store Zustand (theme, máy chiếu, mực nước đang xem, trình chiếu)
│   └── styles/                            ← tokens.css, fonts, base
├── server/                                ← API quản trị (Fastify + SQLite)
├── tests/                                 ← unit, golden, e2e, visual
└── release/                               ← bản offline 1 file (không commit)
```

## 3. Công nghệ (đã chốt — muốn thêm gì ngoài danh sách thì hỏi)

| Mảng | Lựa chọn | Ghi chú |
|---|---|---|
| Runtime | Node.js ≥ 20 LTS, npm | script đa nền tảng (người dùng có thể dùng Windows): không dùng lệnh bash trong `package.json`, dùng script Node/`cross-env` |
| Frontend | Vite + React + TypeScript `strict` | phiên bản ổn định mới nhất lúc cài, khóa trong lockfile |
| Router | react-router, **HashRouter** | bắt buộc để bản offline chạy bằng `file://`; giữ tên hash cũ (`#gioithieu`, `#webgis`, `#antoan`, `#ct3d`, `#mucnuoc`, `#mophonglu`, `#dulieu`, `#hadu`, bí danh `#congtrinh`) |
| Giao diện | Tailwind CSS v4 + CSS variables (design token) + Radix UI primitives + lucide-react | không dùng bộ UI kit dựng sẵn làm hỏng bản sắc riêng |
| Chuyển động | `motion` (Framer Motion) + CSS | tôn trọng `prefers-reduced-motion` |
| State | Zustand | |
| 3D | **three `~0.160`** (khớp r160 của bản gốc), addons từ `three/examples/jsm` (OrbitControls, CSS2DRenderer, EffectComposer…) | chỉ nâng phiên bản khi chủ dự án đồng ý và ảnh đối chiếu không đổi |
| Bản đồ | **leaflet 1.9.4** (gọi imperative trong component, không cần react-leaflet) | |
| Biểu đồ | port canvas của bản gốc sang TS (không dùng thư viện biểu đồ) | để giữ đúng ngữ nghĩa: ngày thiếu, năm nhuận, trục kép |
| Giải nén | `DecompressionStream` gốc; dự phòng `fflate` | |
| Kiểm dữ liệu | zod (dùng chung front/back) | |
| Làm sạch HTML | DOMPurify, chỉ cho `<sub> <sup> <b> <i> <br>` | nội dung gốc có `W<sub>tb</sub>`… |
| Font | tự host qua `@fontsource/*` (không gọi CDN) | xem mục 7 |
| Kiểm thử | Vitest, Playwright, @axe-core/playwright | |
| Chất lượng | ESLint (typescript-eslint), Prettier | |
| Backend | Fastify + @fastify/cookie, helmet, rate-limit, multipart, static; better-sqlite3; @node-rs/argon2 | |
| Bản offline | vite-plugin-singlefile (cấu hình build riêng) | |
| Bộ nhớ đệm | vite-plugin-pwa (Service Worker cho bản online) | để Wi-Fi hội trường chập chờn vẫn chạy |

## 4. Dữ liệu và nội dung

### 4.1 Luồng dữ liệu

```text
File gốc ──extract-source.mjs──► reference/ (chỉ đọc, có golden)
                                     │
                                seed-content.mjs (tự viết, tất định, có test)
                                     ▼
              content/*.json  +  public/data/* (+ manifest sha256)
                     ▲                         │
     Trang quản trị (bản nháp → xuất bản)      ▼
                     └──────────────── Site đọc nội dung đã xuất bản
```

- `seed-content.mjs` đọc `reference/data/*.json`, `reference/data/hardcoded-constants.json`, `reference/data/core.slim.json`, sao chép `reference/binary` + `reference/assets` sang `public/data/` **giữ nguyên byte** (đổi tên file cho dễ hiểu được, sha256 phải khớp). Có test khẳng định nội dung seed bằng đúng giá trị gốc (ví dụ GTI deep-equal).
- Dữ liệu nặng giữ **đúng định dạng mã hóa gốc** (gzip + base64 → file nhị phân), giải mã y hệt §2.2–2.3 của tài liệu phân tích.

### 4.2 Các tài liệu nội dung (mỗi file một zod schema trong `shared/`)

| File | Nội dung (nguồn) |
|---|---|
| `site.json` | tên ứng dụng, tên tiếng Anh, tên hồ, logo + link TLU, footer, menu (nhãn, thứ tự, ẩn/hiện — `#hadu` mặc định ẩn như bản gốc) |
| `ui.json` | mọi chuỗi giao diện chung (nút, trạng thái tải, thông báo lỗi, trạng thái rỗng) |
| `cao-trinh.json` | **sổ đăng ký các mốc cao trình** (MNDBT, MNC, MNDGC, MN lũ kiểm tra, đỉnh đập, tường chắn sóng, ngưỡng cống, đáy) + **ghi đè theo module** có gắn mã xung đột (ví dụ biểu đồ mực nước dùng MNDGC 43,30 → `override: {value: 43.30, conflict: "D1"}`) để hành vi y bản gốc cho tới khi chủ dự án quyết |
| `gioi-thieu.json` | `gioi_thieu.text`, `gioi_thieu.GTI`, ảnh UAV, bản đồ nhỏ, cấu hình thước mực nước |
| `dieu-tiet.json` | bảng Z~F~V z14, z23; mặt cắt đại diện (mcData); mốc và mặc định của màn Z~F~V; nhãn |
| `muc-nuoc.json` | ghi chú nguồn sổ đo, đường tham chiếu, nhãn KPI, quy tắc năm thiếu; chuỗi số liệu để ở `public/data/mucnuoc.json` (sửa bằng trình sửa bảng) |
| `mo-phong-lu.json` | 5 trận lũ (tên + đường quá trình), B, m, ZBT, dt, bảng Z~F~V đang dùng (z14), REP thiết kế, tốc độ phát |
| `dia-hinh.json` | siêu dữ liệu 4 bộ địa hình + `nguon`, thang màu, mặc định hiển thị, màu tuyến mặt cắt từng năm |
| `cong-trinh-3d.json` | siêu dữ liệu BIM, tên/màu nhóm, TOD, tham số `flow`, góc bay camera, nội dung điểm nóng (lấy từ GTI) |
| `webgis.json` | lớp nền (Esri, OSM + ghi công), lớp phủ, độ đục mặc định |
| `du-lieu.json` | bảng mức trưởng thành, "Hệ thống không làm", ghi chú, văn bản trạng thái rỗng |
| `so-mau-thuan.json` | các mục mâu thuẫn — bản gốc rỗng; chỉ thêm mục khi chủ dự án đồng ý |
| `ha-du.json` | nội dung cổng hạ du, số khẩn cấp, miễn trừ |
| `trinh-chieu.json` | kịch bản trình chiếu (mục 6.1) |

Quy tắc kiểu: giá trị nào bản gốc lưu dạng chuỗi hiển thị (ví dụ `"11,01"`, `"216,50 m³/s"`) thì giữ dạng chuỗi; giá trị dạng số (41.1) giữ số + quy tắc định dạng. Không có chuỗi tiếng Việt viết cứng trong component — trừ thông báo lỗi kỹ thuật dành cho nhà phát triển.

## 5. Bản đồ chức năng: bản gốc → bản mới

Làm đủ mọi thứ ở cột "Bản gốc" (chi tiết thuật toán: tài liệu phân tích §3), rồi mới làm phần nâng cấp.

| Màn | Bản gốc (phải giữ) | Nâng cấp được phép |
|---|---|---|
| **Giới thiệu** | Hero (kicker, tiêu đề, đoạn giới thiệu, Nhiệm vụ, Cụm công trình đầu mối); tab Ảnh UAV 2026 / Vị trí trên ảnh vệ tinh (marker, nhãn, link Google Earth); Vị trí công trình (8 mục); Thông số hồ chứa (thước mực nước SVG + 3 mực nước + 3 dung tích); Công trình đầu mối (3 thẻ, "Xem 3D" mở Công trình 3D đúng hạng mục) | hero 3D địa hình 2026 xoay chậm (dự phòng ảnh UAV); bảng thông số kiểu khung tên bản vẽ; điểm vào nhanh "Xem 360°" từng hạng mục; danh sách 4 bộ địa hình với nút "Xem 3D" (mảng `rows` có sẵn trong mã gốc) |
| **WebGIS** | nền Esri/OSM; 2 lớp phủ 2023 + độ đục; đọc X/Y/Z VN-2000; popup; thước tỉ lệ; thông báo mất mạng | kích hoạt lại công cụ đã có nút trong bản gốc: đo dài, đo diện tích, trắc dọc địa hình (DEM 2023), xuất GeoJSON các phép đo; đồng bộ với 3D (mục 6.3) |
| **Địa hình 3D** | 4 bộ địa hình; mực nước + nút "Lúc bay"; loang nước → F, W; Ảnh màu / Cao độ; đồng mức tắt/1 m/5 m; phóng đại đứng; độ chi tiết lưới; rê chuột đọc X/Y/Z; ghim điểm + nguồn ô; mặt cắt địa hình nhiều năm + CSV; nguồn dữ liệu; khung điều khiển kéo rộng/ẩn | loang nước trong Worker; thời điểm trong ngày (dùng `bim.TOD`); bookmark camera; 3D trên nền ảnh vệ tinh; minimap; so sánh hai năm kiểu thanh trượt (mục 6.4); chụp 4K |
| **Công trình 3D** | tách hạng mục; ViewCube + 7 hướng nhìn; Sáng/Trưa/Chiều/Đêm; xoay tự động; mặt cắt công trình (cắt 3D, đổi chiều, PNG, khung kéo thả); mực nước → F, W, Q; nước chảy qua tràn động; địa hình 2023; tooltip cấu kiện | kích hoạt "Tham quan" và "Chụp ảnh 4K" (có sẵn, đang ẩn); chọn cấu kiện + bảng thuộc tính Revit + "Phóng tới" (`select()` có sẵn); danh sách vật liệu bật/tắt + "N cấu kiện · M tam giác" (`buildMats`, `sumTxt` có sẵn); **Xem 360°** (mục 6.2); điểm nóng có nhãn; bóng đổ/viền chọn nếu đủ hiệu năng |
| **Điều tiết hồ** | Z~F~V (KPI Z/F/V/cách đỉnh, thanh trượt, 5 nút nhanh, chọn 2023/2014, mặt cắt SVG từ DXF); Mực nước thực đo (theo năm, toàn chuỗi, so sánh thông số; KPI; tooltip; ◀ ▶ và phím ←/→; bảng) | mặt cắt có nước dâng/rút mượt; nút "Xem mực nước này trong 3D"; tải CSV bảng; bản đồ nhiệt nhiều năm (mã gốc có sẵn `mnHeat`/`STOPS`) |
| **Mô phỏng lũ** | 5 trận; chạy/dừng/chạy lại; 0,5×–4×; thanh thời gian; 4 KPI + pha; biểu đồ 2 trục với 3 mốc | ghi rõ "Quan hệ Z~F~V dùng: 2014"; xem đồng thời trong 3D (mực nước hồ + nước qua tràn chạy theo thời gian mô phỏng — ý tưởng có sẵn ở nhánh cũ "Diễn biến lũ"; số Q/Z hiển thị lấy từ kết quả mô phỏng, không tính lại bằng m của cảnh BIM, xem D2); bảng "Mô hình ↔ Thiết kế" dùng `REP` **chỉ khi chủ dự án đồng ý (D5)** |
| **Dữ liệu & độ tin cậy** | bảng nguồn địa hình; mức trưởng thành; các bảng trống "chưa có"; "Hệ thống không làm" | hiển thị lại "Hệ thống không làm" (bản gốc ẩn do lỗi CSS); trạng thái rỗng rõ ràng; thêm nguồn BIM (`bim.nguon`, `bim.dinh_vi`) |
| **Sổ mâu thuẫn** | ngăn kéo bảng (rỗng) | ngăn kéo có kiểu dáng, sửa được ở quản trị |
| **Cổng hạ du** | màn ẩn `#hadu` | giữ ẩn, bật được trong quản trị |

Không dựng lại các phần của nhánh `start()` (tài liệu phân tích §5) vì không có dữ liệu.

## 6. Tính năng trình chiếu mới (chỉ dùng dữ liệu đã có)

### 6.1 Chế độ trình chiếu

- Bật bằng nút "Trình chiếu" hoặc phím `P`. Toàn màn hình (Fullscreen API), ẩn sidebar/top bar, chữ và nét biểu đồ to hơn, thanh tiến độ cảnh.
- Kịch bản trong `content/trinh-chieu.json`: mỗi cảnh = `{id, man, tham_so, tieu_de, chu_thich, thoi_luong_s}`; `tham_so` gồm năm địa hình, mực nước, bookmark camera, hạng mục tách lẻ, thời điểm trong ngày, trận lũ, tự chạy… Chú thích chỉ được **trích** nội dung/số liệu có sẵn bằng biểu thức gắn khóa (ví dụ `{{cao_trinh.MNDBT}}`), không viết khẳng định mới. Kịch bản mặc định chỉ dùng tiêu đề có sẵn; chủ dự án tự viết chú thích trong quản trị.
- Phím: `→`/`PageDown`/`Space` cảnh sau; `←`/`PageUp` cảnh trước (bút trình chiếu gửi PageUp/PageDown); `Home`/`End`; số 1–9 nhảy cảnh; `B` màn đen; `F` toàn màn hình; `Esc` thoát; `?` bảng phím tắt.
- Chuyển cảnh: camera bay có easing, giao diện mờ dần chéo; nạp trước dữ liệu của cả kịch bản (màn hình chờ có tiến độ) để không khựng giữa chừng.
- Ghi hình kịch bản ra WebM (MediaRecorder từ canvas) làm video dự phòng; chụp ảnh 4K từng cảnh.

### 6.2 Xem 360° từng công trình

- Mỗi hạng mục (Đập đất, Tràn xả lũ, Cống + tháp van, Nhà quản lý) và Toàn bộ: tách lẻ → bay tới → quay vòng 360° quanh tâm hộp bao (tốc độ chỉnh được, dừng khi người dùng chạm), cho phép nhìn từ dưới khi tách lẻ (như bản gốc), có thanh góc phương vị/độ cao để kéo thủ công.
- Điểm nóng (CSS2D) cho từng hạng mục, mở thẻ thông số lấy nguyên văn từ GTI (thẻ "Nhà quản lý" chỉ có tên và số cấu kiện vì bản gốc không có thông số).

### 6.3 3D kèm bản đồ

- **Minimap** Leaflet góc màn 3D: tâm nhìn và hình quạt hướng nhìn của camera (đổi VN-2000 ↔ WGS84 bằng `VN2K` + phép nghịch giải lặp, kiểm tra sai số < 0,01 m), nhấp minimap → camera bay tới.
- **Nền ảnh vệ tinh trong 3D** (khi có mạng): ghép tile Esri quanh vùng địa hình thành mặt phẳng nền ở cao độ thấp hơn zmin, nắn đúng tọa độ; mất mạng thì ẩn êm.
- **Đồng bộ con trỏ**: rê trên bản đồ hiện điểm trong 3D và ngược lại (tùy chọn).

### 6.4 Khác

- **Mực nước đang xem dùng chung** (store): kéo ở Z~F~V, Địa hình 3D, Công trình 3D đều đồng bộ; mỗi màn vẫn tính F/W bằng phương pháp của mình và ghi rõ nguồn (nguyên tắc 6).
- **Thước mực nước** (dấu hiệu nhận diện): dải đứng mảnh cạnh sidebar hiển thị các mốc cao trình và mực nước đang xem; chỉ là chỉ báo, không phải cảnh báo.
- **So sánh địa hình hai năm**: thanh trượt chia đôi khung 3D (scissor) cùng một camera. Bản đồ chênh cao giữa hai năm là dữ liệu suy ra → chỉ làm khi chủ dự án đồng ý, phải ghi "tính từ DEM".
- **Chế độ máy chiếu**: tăng tương phản, cỡ chữ +12–15 %, nét biểu đồ dày hơn, panel đặc (không trong suốt).

## 7. Thiết kế (bản sắc riêng, không dùng khuôn mẫu chung)

**Ý tưởng:** "hồ sơ số của một công trình thủy lợi" — ngôn ngữ của bản đồ địa hình, bản vẽ kỹ thuật và thước đo mực nước. Màu, đường nét, chuyển động đều lấy từ chính dữ liệu của hồ.

- **Điểm nhấn duy nhất:** đường đồng mức thật của lòng hồ (sinh từ DEM 2026 lúc build, SVG nhẹ) và mặt nước dâng. Trang Giới thiệu có **một** khoảnh khắc chuyển động khi tải: đồng mức vẽ dần từ điểm sâu nhất ra ngoài trong lúc "nước" dâng tới MNDBT, rồi tiêu đề hiện. Các phần còn lại tĩnh và kỷ luật.
- **Hai chủ đề** (đều đạt WCAG 2.2 AA: chữ ≥ 4,5:1, thành phần UI ≥ 3:1 — viết script kiểm tra tự động), bảng màu nền tảng ở bảng ngay dưới.
- **Màu ngữ nghĩa** thống nhất toàn site (biểu đồ, thước, 3D): đỉnh đập/tường chắn sóng (đỏ thẫm), MNDGC (cam đất — bản sáng dùng `#9C4A0A` để đạt 4,5:1), MNDBT (xanh lục), MNC (tím), Q đến (xanh dương), Q xả (cam), Z hồ (xanh ngọc), thang độ sâu nước `WS` của bản gốc. Màu nhóm công trình giữ như bản gốc. Màu được phép đổi; số liệu thì không.

| Token | Sáng "Bản vẽ" | Tối "Hồ sâu" |
|---|---|---|
| nền | `#EEF3F6` | `#051427` |
| bề mặt | `#FFFFFF` | `#0A2140` |
| đường kẻ | `#C3D2DE` | `#1F3D62` |
| chữ | `#0C2340` | `#E6F0F7` |
| chữ phụ | `#4A5F73` | `#9FB6CA` |
| nhấn (nước) | `#1A5F9F` | `#5FB9CD` |
| đất/công trình | `#7A5A4E` | `#C9A27E` |

- **Chữ:** *Be Vietnam Pro* cho giao diện và nội dung (thiết kế cho tiếng Việt); *Barlow Semi Condensed* cho tiêu đề lớn và con số lớn (tinh thần chữ kỹ thuật, tiết kiệm bề ngang); *JetBrains Mono* chỉ cho ô đọc tọa độ X/Y/Z. Trước khi chốt, dựng trang thử glyph "Ầ Ẫ Ậ Ẳ Ặ ỗ ự ữ ỹ Đ đ ₫ ³ ² ⁶" ở mọi độ đậm, chụp ảnh kiểm tra; font nào lỗi dấu thì thay. Bật `font-variant-numeric: tabular-nums` cho mọi số. Cỡ chữ theo thang tỉ lệ (ví dụ 1,25), dòng tối đa ~75 ký tự.
- **Tránh** các dấu hiệu khuôn mẫu: nhãn chữ IN HOA giãn chữ trên mọi tiêu đề (dùng chữ thường câu); lưới thẻ giống hệt nhau cùng bóng mờ; một bán kính bo cho mọi thứ; gradient trang trí; mũi tên "→" gắn vào mọi nút; mono cho mọi nhãn nhỏ. Thông số kỹ thuật trình bày như bảng/khung tên bản vẽ, không băm thành thẻ.
- **Bố cục:** khung ứng dụng có sidebar (≥ 1024 px), top bar mảnh; nội dung căn trái; màn 3D/bản đồ chiếm trọn chiều cao, khung điều khiển nổi bên phải (kéo rộng/ẩn như bản gốc). < 1024 px: sidebar thành ngăn kéo; < 768 px: khung điều khiển thành bottom sheet kéo được, nút chạm ≥ 44 px.
- **Chuyển động:** phản hồi thao tác (mở/đóng, đổi tab, camera bay) 150–300 ms, easing mềm; không fade-slide-up cho mọi section; số đếm lên chỉ ở KPI trang Giới thiệu lần đầu; `prefers-reduced-motion` → tắt hết trừ thay đổi trạng thái.
- **Biểu tượng:** lucide-react thay ký tự Unicode (ⓘ ◈ ◷ ☰ ⚠).
- **Ghi chú `.note` bị ẩn ở bản gốc** → đưa vào nút ⓘ/tooltip; bật/tắt được trong quản trị.
- **Không chớp chủ đề khi tải**: script nhỏ trong `<head>` đặt `data-theme` trước khi vẽ. Biểu đồ/canvas vẽ lại khi đổi chủ đề.

## 8. Hiệu năng và độ ổn định

- JS ban đầu (không tính dữ liệu) ≤ 250 KB gzip; tách chunk theo màn (3D, bản đồ, quản trị tải lười).
- Dữ liệu nặng tải theo màn, có tiến độ; cache trong bộ nhớ (đổi năm không giải nén lại) và Service Worker (bản online).
- Giải nén + loang nước + cắt mặt cắt chạy trong Web Worker; kéo thanh trượt mực nước không làm rớt khung hình.
- Render theo yêu cầu (chỉ vẽ khi có thay đổi), vòng lặp liên tục chỉ khi có hoạt ảnh; tạm dừng khi tab ẩn hoặc màn không hiển thị.
- `setPixelRatio(min(devicePixelRatio, 2))`, giảm chất lượng thích ứng khi FPS < 30; giải phóng geometry/texture/renderer khi rời màn; gỡ mọi listener (bản gốc rò rỉ listener — đừng lặp lại).
- Mục tiêu: ≥ 50 FPS khi xoay cảnh ở 1080p trên GPU tích hợp (Intel Iris Xe); khung hình đầu ≤ 3 s sau khi dữ liệu đã cache.
- Phải xử lý êm: thiếu WebGL, thiếu `DecompressionStream`, mất mạng (nền bản đồ), màn hình rất nhỏ, xoay ngang/dọc, đổi kích thước liên tục.

## 9. Trang quản trị và bảo mật

- Route `#/quan-tri`, tải lười, **không có trong bản offline**.
- Tài khoản: tạo bằng `npm run admin:create` (nhập mật khẩu ≥ 12 ký tự); **không có mật khẩu mặc định**, không ghi bí mật vào repo (`.env` trong `.gitignore`). Băm argon2id. Phiên lưu SQLite, cookie `HttpOnly; SameSite=Strict; Secure` (khi HTTPS), hết hạn 8 giờ, đổi ID khi đăng nhập. Chống CSRF (token kép) cho mọi request thay đổi dữ liệu. Giới hạn đăng nhập 5 lần/phút/IP + lùi dần. Helmet + CSP (cho phép tile Esri/OSM). Kiểm mọi input bằng zod phía server.
- Chức năng: bảng điều khiển; trình sửa theo từng tài liệu nội dung (form sinh từ zod schema, nhãn tiếng Việt, đơn vị, số lẻ); trình sửa bảng số (Z~F~V, đường quá trình lũ, mực nước theo năm) có nhập/xuất CSV và kiểm tra (Z tăng dần, F ≥ 0, V tăng dần, thời gian tăng dần — cảnh báo chứ không tự sửa); quản lý ảnh/tệp (thay bộ địa hình/BIM: kiểm giải nén được, kích thước khớp siêu dữ liệu); **bản nháp → xem trước → xuất bản**; lịch sử phiên bản + so sánh khác biệt + khôi phục; nhật ký thao tác; sao lưu/khôi phục (zip); đổi mật khẩu.
- Lần chạy đầu: nhập seed làm phiên bản 1 "Dữ liệu gốc từ HoaTrung-Twin_DiaHinh_mucnuoc.html".
- Xuất bản ghi ra `content/*.json` (để build tĩnh/offline luôn lấy nội dung mới nhất).

## 10. Chế độ chạy / triển khai

1. **Online có quản trị**: `npm run build && npm start` — Fastify phục vụ site + API (máy chủ, VPS hoặc laptop trong mạng LAN).
2. **Tĩnh chỉ đọc**: thư mục `dist/` đặt lên hosting tĩnh bất kỳ; quản trị ẩn.
3. **Offline 1 file**: `npm run build:offline` → `release/HoaTrung-Twin_TrinhChieu.html` nhúng toàn bộ dữ liệu (như bản gốc), chạy bằng cách mở file, dùng làm bản dự phòng trên USB trong ngày thi.

Hỏi chủ dự án nơi triển khai trước khi viết cấu hình triển khai cụ thể.

## 11. Kiểm thử và tiêu chí hoàn thành

- **Golden (bắt buộc, chạy trước khi làm giao diện của module):** so với `reference/golden/golden-values.json` — giải mã địa hình (số ô hợp lệ, zmin/zmax, sha256 mảng Z), loang nước F/W ở các mức có sẵn, Z~F~V, mô phỏng lũ (mọi trận × z14/z23), thống kê mực nước theo năm, Q qua tràn. Mảng số: sai số ≤ 1e-9; chuỗi hiển thị: trùng từng ký tự với cách bản gốc làm tròn.
- **Unit:** định dạng số tiếng Việt, VN-2000 (thuận/nghịch), schema nội dung, seed.
- **E2E (Playwright):** mọi route mở không lỗi console; thao tác chính từng màn; trình chiếu chạy hết kịch bản; quản trị: đăng nhập, sửa, xem trước, xuất bản, khôi phục.
- **Ảnh chụp (Playwright) ở 2 chủ đề × các khung:** 360×800, 390×844, 768×1024, 1024×768 (máy chiếu XGA), 1280×720, 1366×768, 1920×1080, 2560×1440. Sau mỗi thay đổi giao diện: chụp, **mở ảnh ra xem**, sửa chỗ tràn chữ/chồng lấn/lệch.
- **Khả năng tiếp cận:** axe không lỗi nghiêm trọng; điều khiển được bằng bàn phím; focus hiện rõ; `lang="vi"`; canvas 3D có mô tả văn bản trạng thái hiện tại; biểu đồ có bảng/CSV thay thế.
- **Tương phản:** script kiểm mọi cặp token chữ/nền ở cả hai chủ đề và chế độ máy chiếu.
- **Trình duyệt:** Chrome, Edge, Firefox, Safari (macOS/iOS) bản mới; Chrome Android.
- **Hoàn thành một giai đoạn khi:** `npm run lint && npm run typecheck && npm test && npm run test:e2e` xanh; ảnh chụp đã xem và sửa; `docs/TIEN_DO.md` cập nhật; commit.

## 12. Cách làm việc của Claude Code

1. Đầu mỗi phiên: đọc `CLAUDE.md`, `docs/TIEN_DO.md`, `docs/QUYET_DINH.md` và phần liên quan của `docs/PHAN_TICH_FILE_GOC.md`.
2. Mỗi phiên làm **một giai đoạn** trong `PROMPTS.md`: lập kế hoạch ngắn → chờ chủ dự án đồng ý → làm → kiểm thử → chụp ảnh và tự soát → cập nhật `TIEN_DO.md` → commit (Conventional Commits, mô tả tiếng Việt).
3. Khi port một module: đọc đoạn mã gốc trong `reference/js/` (số dòng ở tài liệu phân tích), viết bản TS trong `src/engine/`, viết test golden, chỉ sau đó mới làm giao diện.
4. Gặp con số không có trong `reference/`/`content/`, hoặc chạm D1–D11 → dừng và hỏi.
5. Không tắt/bỏ qua test để cho xanh. Không để `console.log` thừa, code chết, TODO không ghi vào `TIEN_DO.md`.
6. Không chạy `/init` (sẽ ghi đè file này). Nếu thấy cần sửa `CLAUDE.md`, đề xuất nội dung sửa và chờ đồng ý.

## 13. Lệnh (tạo ở giai đoạn 1, giữ đúng tên)

| Lệnh | Việc |
|---|---|
| `node tools/extract-source.mjs [--force]` | tách file gốc → `reference/` |
| `npm run verify:ref` | kiểm `reference/` nguyên vẹn |
| `npm run seed` | `reference/` → `content/` + `public/data/` |
| `npm run dev` | chạy web + API song song |
| `npm run build` / `npm start` | build và chạy bản online |
| `npm run build:offline` | bản 1 file vào `release/` |
| `npm test` / `npm run test:golden` | unit / chỉ golden |
| `npm run test:e2e` / `npm run shots` | e2e / chụp ảnh ma trận khung hình |
| `npm run lint` / `npm run typecheck` / `npm run check:contrast` | chất lượng |
| `npm run admin:create` | tạo tài khoản quản trị |

## 14. Thuật ngữ

MNDBT: mực nước dâng bình thường (= ngưỡng tràn 41,10). MNC: mực nước chết. MNDGC: mực nước dâng gia cường (lũ thiết kế P = 1 %). MN lũ kiểm tra: ứng với P = 0,2 %. PMF: lũ cực hạn. Z~F~V: quan hệ cao trình – diện tích mặt hồ – dung tích. Q: lưu lượng (m³/s); H: cột nước trên ngưỡng tràn; m: hệ số lưu lượng; B: bề rộng tràn. UAV: bay chụp không người lái; DEM: mô hình số độ cao; đo sâu: bathymetry. VN-2000 / TM-3 107°45′: hệ tọa độ quốc gia, múi 3°. BIM/Revit: mô hình thông tin công trình. Mái thượng lưu/hạ lưu, tường chắn sóng, tràn đỉnh rộng, dốc nước, mũi phun, tháp van, cống lấy nước: các bộ phận công trình đầu mối.


## QUY TẮC TỐC ĐỘ & CHỐNG TRÀN NGỮ CẢNH (BẮT BUỘC)
- KHÔNG chạy `npm run shots`, KHÔNG mở file ảnh để xem, KHÔNG viết/chạy Playwright E2E trong lúc đang code tính năng (để dồn chạy 1 lần ở cuối cùng).
- KHÔNG đọc trọn file dài quá 200 dòng bằng 1 lệnh. Dùng Grep tìm đúng dòng cần sửa rồi chỉ đọc đúng đoạn 80–120 dòng đó.
- KHÔNG đọc lại các file đã xong ở giai đoạn trước trừ khi cần import type/hàm.
- Ưu tiên dùng công cụ đọc/sửa file trực tiếp (Read/Edit/Write), hạn chế gọi Bash trừ khi chạy build/test/git.
- Khi chạy lệnh kiểm tra, chỉ chạy lệnh nhanh và giới hạn log: `npx tsc --noEmit 2>&1 | tail -n 30` và `npm run build 2>&1 | tail -n 30`.
- Không giải thích dài dòng, không lập kế hoạch dài. Code trực tiếp, xong mỗi mốc nhỏ (Mốc 6, 7, 8, 9, 10, 11) thì kiểm tra `tsc` + `build` xanh, cập nhật `docs/TIEN_DO.md` và `git commit` ngay lập tức.