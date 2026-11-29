# PROMPTS.md — Bộ prompt cho Claude Code (VS Code) làm website HT-HydroTwin

Tài liệu này dành cho **bạn** (chủ dự án). Claude Code tự đọc `CLAUDE.md`; bạn chỉ cần dán lần lượt các prompt dưới đây.

---

## A. Chuẩn bị (làm một lần, khoảng 10 phút)

1. Cài **Node.js 22 LTS** (hoặc ≥ 20), **Git**, **VS Code** và tiện ích **Claude Code**.
2. Tạo thư mục `website/` và đặt đúng như sau:

   ```text
   website/
   ├── CLAUDE.md
   ├── PROMPTS.md
   ├── HoaTrung-Twin_DiaHinh_mucnuoc.html      ← file web gốc của bạn (giữ nguyên tên)
   ├── docs/PHAN_TICH_FILE_GOC.md
   └── tools/extract-source.mjs, tools/verify-reference.mjs
   ```

3. Mở thư mục `website/` trong VS Code, mở terminal, chạy thử:

   ```text
   node tools/extract-source.mjs
   node tools/verify-reference.mjs
   ```

   Kết quả đúng: "dựng lại khớp 100%" và "reference/ hợp lệ: 43 file…". (Nếu bạn quên, giai đoạn 0 Claude Code sẽ tự chạy.)
4. Mở Claude Code trong VS Code.

### Mẹo dùng Claude Code cho dự án lớn này

- Mỗi giai đoạn một phiên. Xong giai đoạn → gõ `/clear` rồi mới dán prompt giai đoạn sau (Claude Code đọc lại `CLAUDE.md` và `docs/TIEN_DO.md` nên không mất mạch).
- Với giai đoạn lớn, bật **Plan mode** (Shift+Tab) để Claude Code trình kế hoạch trước, bạn duyệt rồi mới cho làm.
- **Không chạy `/init`** — lệnh này ghi đè `CLAUDE.md`.
- Sau mỗi giai đoạn, tự mở site xem bằng mắt (`npm run dev`), thử trên điện thoại cùng mạng LAN và trên máy chiếu nếu có.
- Khi Claude Code hỏi về số liệu (D1–D11), trả lời dứt khoát; nó sẽ ghi vào `docs/QUYET_DINH.md`.

---

## B. Prompt mở đầu (dán đầu tiên — chỉ làm Giai đoạn 0)

```text
Bạn là kỹ sư frontend/3D chính của dự án HT-HydroTwin — website bản sao số song sinh hồ chứa nước Hòa Trung, dự thi cấp quốc gia. Đây là công trình thủy lợi đang được giám sát thật: sai một con số hay một công thức là hỏng toàn bộ.

Nhiệm vụ tổng thể: làm lại website từ A–Z dựa trên file gốc HoaTrung-Twin_DiaHinh_mucnuoc.html — đẹp, hiện đại, công nghệ, chuyển cảnh mượt, không giật, không lỗi vặt, tương phản tốt ở cả chế độ sáng và tối khi chiếu bằng máy chiếu, tối ưu cho PC, laptop, tablet, điện thoại; thêm chế độ trình chiếu (xem 360° từng công trình, 3D kèm bản đồ…) và trang quản trị có đăng nhập để sửa mọi nội dung. Số liệu, thuật toán và mô hình 3D phải giữ đúng bản gốc.

Trước khi làm gì:
1. Đọc toàn bộ CLAUDE.md và docs/PHAN_TICH_FILE_GOC.md.
2. Chỉ làm GIAI ĐOẠN 0 dưới đây. Không cài framework, không viết giao diện ở phiên này.

GIAI ĐOẠN 0 — Khảo sát và xác nhận
a) git init (nếu chưa có), tạo .gitignore (node_modules, dist, release, .env, server/*.db, reference/ KHÔNG bỏ qua), .gitattributes (eol=lf cho mã, binary cho *.gz *.jpg *.webp *.png *.html gốc).
b) Chạy node tools/extract-source.mjs (thêm --force nếu reference/ đã có) rồi node tools/verify-reference.mjs. Báo kết quả.
c) Tự kiểm chứng tài liệu phân tích: mở reference/js/*, reference/data/*, reference/golden/golden-values.json; đối chiếu ngẫu nhiên ít nhất 15 con số trong docs/PHAN_TICH_FILE_GOC.md với nguồn. Nếu thấy chỗ nào tài liệu sai, ghi lại (reference/ là đúng).
d) Tạo package.json tối thiểu, cài Playwright làm devDependency (npx playwright install chromium). Mở file gốc bằng Playwright (Chromium headless, WebGL bật: --use-gl=swiftshader --enable-unsafe-swiftshader) ở 1920×1080, chụp từng màn (#gioithieu, #webgis, #antoan, #ct3d, #mucnuoc, #mophonglu, #dulieu, #hadu) ở cả sáng và tối, lưu vào docs/anh-goc/ để làm mốc đối chiếu về sau. Ghi lại lỗi console.
e) Tạo docs/TIEN_DO.md (bảng giai đoạn 0–11, trạng thái, ghi chú) và docs/QUYET_DINH.md (bảng D1–D11 + các câu hỏi dưới, cột "Quyết định của chủ dự án" để trống).
f) Hỏi tôi, gọn trong một tin nhắn, có đánh số:
   - Từng mục D1–D11 (tóm tắt 1–2 dòng mỗi mục, kèm phương án mặc định là "giữ như bản gốc").
   - Nơi triển khai: online có quản trị (máy chủ nào?), hosting tĩnh, hay chỉ offline + chạy trên laptop trình chiếu?
   - Có cho phép: bảng "Mô hình ↔ Thiết kế" (dùng REP có sẵn), bản đồ chênh cao giữa các năm (dữ liệu suy ra), đánh dấu 10 điểm mực nước nghi vấn trên biểu đồ (không sửa dữ liệu)?
   - Máy trình chiếu ngày thi (độ phân giải, có mạng không, trình duyệt gì)?
g) Commit "chore: khởi tạo dự án, tách dữ liệu gốc". Dừng lại chờ tôi trả lời.
```

---

## C. Prompt theo giai đoạn (mỗi giai đoạn một phiên, `/clear` giữa các phiên)

### Giai đoạn 1 — Khung dự án, hệ thiết kế, nội dung

```text
Đọc CLAUDE.md, docs/TIEN_DO.md, docs/QUYET_DINH.md. Làm GIAI ĐOẠN 1. Trình kế hoạch ngắn trước khi làm.

1. Khởi tạo dự án theo CLAUDE.md mục 2–3: Vite + React + TS strict, Tailwind v4, Radix, lucide-react, motion, zustand, react-router (HashRouter), three ~0.160, leaflet 1.9.4, zod, DOMPurify, Vitest, Playwright, ESLint, Prettier. Tạo đủ các lệnh ở CLAUDE.md mục 13 (lệnh chưa có chức năng thì in "chưa triển khai" chứ không lỗi). Script đa nền tảng (người dùng có thể dùng Windows).
2. shared/: zod schema cho từng file nội dung ở CLAUDE.md mục 4.2.
3. tools/seed-content.mjs: sinh content/*.json và public/data/* (+ manifest sha256) từ reference/ một cách tất định. Test: nội dung seed bằng đúng giá trị gốc (GTI, text giới thiệu, REF, LV, LIST, REP, Z~F~V, flData, mcData, mnData, siêu dữ liệu địa hình/BIM); sha256 file nhị phân khớp reference/manifest.json. content/cao-trinh.json phải có ghi đè theo module cho các chỗ lệch (D1, D2) đúng như bản gốc, trừ khi docs/QUYET_DINH.md đã có quyết định khác.
4. Hệ thiết kế theo CLAUDE.md mục 7: src/styles/tokens.css (2 chủ đề + chế độ máy chiếu), font tự host. Làm trang thử /#/_ds (chỉ ở môi trường dev) hiển thị: bảng màu, thang chữ, chuỗi thử dấu tiếng Việt ở mọi độ đậm, nút, ô nhập, thanh trượt, tab, tooltip, bảng thông số kiểu khung tên bản vẽ. Viết npm run check:contrast kiểm mọi cặp chữ/nền ≥ 4,5:1 và thành phần UI ≥ 3:1 ở cả hai chủ đề + máy chiếu.
5. Khung ứng dụng: sidebar (nhóm Tổng quan / Giám sát / Điều hành / Dữ liệu, mục con như bản gốc, nhớ mục con cuối), top bar mảnh (tên trang, tên hồ, nút sáng/tối, nút Trình chiếu, nút toàn màn hình), ngăn kéo menu cho < 1024 px, chân trang, route đủ các hash cũ (trang chưa làm hiển thị khung chờ), không chớp chủ đề khi tải, trang 404 thân thiện. Mọi chữ lấy từ content/.
6. npm run shots: Playwright chụp ma trận khung hình ở CLAUDE.md mục 11 × 2 chủ đề vào tests/visual/out/. Chạy, MỞ ẢNH RA XEM, sửa mọi chỗ tràn/chồng/lệch.
Tiêu chí xong: lint, typecheck, test, check:contrast xanh; ảnh đã soát; cập nhật docs/TIEN_DO.md; commit.
```

### Giai đoạn 2 — Lõi tính toán (engine) + test golden

```text
Đọc CLAUDE.md (đặc biệt mục 1 và 11), docs/PHAN_TICH_FILE_GOC.md mục 2–3 và 8. Làm GIAI ĐOẠN 2: port toàn bộ logic thuần sang src/engine/ (TypeScript, không React, không DOM), viết test golden. CHƯA làm giao diện.

Module cần có (đọc đúng đoạn mã gốc trong reference/js/ theo số dòng ở tài liệu phân tích, port nguyên văn phép tính):
- format: các hàm định dạng số tiếng Việt của từng module gốc (vn, vnf, m2, sgn, f1, f2, dmy, tọa độ X=N/Y=E).
- terrain: giải mã z/src/ho (gzip → Int16 delta theo hàng), hillshade, tô màu (Ảnh màu/Cao độ/đồng mức), dựng lưới theo bước, đọc cao độ bilinear, ray-march dò cao độ, lấy mẫu mặt cắt nhiều năm, xuất CSV.
- flood-fill: loang mặt nước (hạt giống đo sâu sâu nhất, BFS 4 láng giềng, điều kiện HO và cao_trinh_tran), trả mask + F + W.
- zfv: interp (kẹp dưới, ngoại suy trên), xHit trên mái thượng lưu.
- routing: mô phỏng lũ y hệt sim() (dt 30 s, bước giữa, lin() ngoại suy hai đầu, M 0,385, B 40, ZBT 41,10, bảng mặc định z14).
- wl-stats: chuẩn hóa 366 ngày, KPI theo năm, KPI toàn chuỗi, thống kê năm với quy tắc năm thiếu n < 0,9·len.
- spillway: Q = m·B·√(2g)·H^1,5 (tham số lấy từ content, không viết cứng), đường mặt nước dọc tràn và tia mũi phun như bim3D gốc.
- bim: giải mã vị trí Int16 × q + C, bảng tam giác → cấu kiện, hộp bao cấu kiện, PCA hướng hạng mục.
- section: cắt tam giác BIM bằng mặt phẳng đứng, tô chẵn–lẻ theo cột, bao trên, nước lan trong mặt cắt.
- vn2000: hàm thuận nguyên văn + hàm nghịch (giải lặp), test khứ hồi sai số < 0,01 m.
Web Worker: giải nén + loang nước + cắt mặt cắt (dùng chung engine), có hủy tác vụ cũ khi kéo thanh trượt liên tục.

Test golden so với reference/golden/golden-values.json: mọi bộ địa hình (valid, zmin, zmax, sha256 mảng Z, src, F/W các mức), mọi trận lũ × z14/z23, Z~F~V, thống kê mực nước từng năm, Q qua tràn; thêm test chuỗi hiển thị (ví dụ F 0,97192 → "0,972 km²", W → "6,00 tr. m³"). Sai số mảng ≤ 1e-9.
Tiêu chí xong: npm run test:golden xanh 100 %, không ngoại lệ nào bị bỏ qua; cập nhật TIEN_DO; commit.
```

### Giai đoạn 3 — Trang Giới thiệu

```text
Đọc CLAUDE.md mục 5, 7 và docs/PHAN_TICH_FILE_GOC.md §3.8, §2.5. Làm GIAI ĐOẠN 3: trang Giới thiệu.

Giữ đủ nội dung bản gốc (lấy từ content/gioi-thieu.json): kicker, tiêu đề, đoạn giới thiệu, Nhiệm vụ, Cụm công trình đầu mối; tab Ảnh UAV 2026 (caption nguyên văn, mực nước lúc bay +37,15 m) / Vị trí trên ảnh vệ tinh (Leaflet, marker "Đập Hòa Trung", nhãn "Hồ Hòa Trung", link Google Earth); Vị trí công trình (8 mục); Thông số hồ chứa (thước mực nước SVG đúng các dải và mốc, 3 mực nước, 3 dung tích có <sub>); Công trình đầu mối (3 thẻ, "Xem 3D" mở #ct3d và tách đúng hạng mục).
Nâng cấp: hero có khung 3D địa hình 2026 xoay chậm (lưới thưa, tự dừng khi ra khỏi màn hình hoặc FPS thấp → ảnh UAV) hoặc ảnh UAV nếu thiết bị yếu; khoảnh khắc chuyển động duy nhất: đồng mức thật (sinh từ DEM 2026 lúc build) vẽ dần + nước dâng tới MNDBT rồi tiêu đề hiện (tắt khi reduced-motion); thông số trình bày như khung tên bản vẽ thay vì lưới thẻ giống nhau; danh sách 4 bộ địa hình với "Xem 3D"; nút "Xem 360°" cho từng hạng mục (tạm dẫn tới #ct3d, giai đoạn 9 hoàn thiện).
Ghi chú nguồn cho dung tích (D3): hiển thị đúng chữ bản gốc, thêm ⓘ nói rõ "theo hồ sơ" — không thêm số mới.
Kiểm: so từng chữ/số với bản gốc (viết test so text của trang với content/), ảnh chụp ma trận khung hình 2 chủ đề, đọc được trên 1024×768. Cập nhật TIEN_DO; commit.
```

### Giai đoạn 4 — Điều tiết hồ và Mô phỏng lũ

```text
Đọc CLAUDE.md và docs/PHAN_TICH_FILE_GOC.md §3.5–3.7. Làm GIAI ĐOẠN 4.

Điều tiết hồ:
- Z~F~V: 4 KPI (Z, F 4 số lẻ, V 4 số lẻ, Cách đỉnh đập), thanh trượt 22–45,6, 5 nút nhanh (MNC, MNDBT, MNDGC, MN lũ kiểm tra, Đỉnh đập), chọn 2023/2014, mặt cắt SVG từ mcData đúng tỉ lệ 6/12 px/m, nước đến điểm chạm mái, kích thước ΔZ; nhớ lựa chọn. Nước dâng/rút mượt khi đổi mức (nội suy hiển thị, số vẫn tính đúng tại giá trị đích).
- Mực nước thực đo: port canvas gốc (Theo năm / Toàn chuỗi 1990–2025 / So sánh thông số; KPI; tooltip; tô ngày thiếu; ◀ ▶, phím ←/→, nhấp năm ở toàn chuỗi; bảng). Đường tham chiếu lấy từ content/cao-trinh.json kể cả ghi đè D1 nếu chưa quyết. Thêm tải CSV; bản đồ nhiệt nhiều năm (mã gốc có sẵn) nếu không rối.
- Nếu docs/QUYET_DINH.md cho phép: đánh dấu điểm nghi vấn (golden.mucnuoc.nghi_van_1_ngay) bằng ký hiệu nhỏ + tooltip "nghi vấn, chưa xác minh" — KHÔNG sửa hay loại số liệu.
Mô phỏng lũ: 5 trận, chạy/dừng/chạy lại, 0,5×–4×, thanh thời gian, 4 KPI + pha + chú thích phụ, biểu đồ 2 trục với 3 mốc; ghi rõ "Quan hệ Z~F~V: năm 2014" (D4). Bảng "Mô hình ↔ Thiết kế" chỉ khi QUYET_DINH cho phép (D5).
Biểu đồ: vẽ lại theo token chủ đề, DPR, đổi kích thước, chủ đề; tooltip không tràn mép; chạm được trên điện thoại.
Kiểm: số trên KPI khớp golden; e2e thao tác; ảnh chụp; commit.
```

### Giai đoạn 5 — Địa hình 3D

```text
Đọc CLAUDE.md và docs/PHAN_TICH_FILE_GOC.md §2.2, §3.2. Làm GIAI ĐOẠN 5: src/viewers/TerrainViewer + trang Địa hình 3D.

Giữ đủ bản gốc: 4 bộ địa hình (giữ camera khi cùng nhóm), mực nước 0–60 bước 0,05 + nút "Lúc bay ≈ …", hiện/ẩn mặt nước, F (km², 3 số lẻ) và W (tr. m³, 2 số lẻ), Ảnh màu/Cao độ, đồng mức Tắt/1 m/5 m, phóng đại đứng ×1–×4, độ chi tiết lưới, rê chuột X/Y/Z, ghim điểm (X, Y, Z, Nguồn), mặt cắt địa hình nhiều năm (khung nổi kéo/đổi cao/phóng to/thu gọn, zoom/pan, đồng bộ điểm dò, CSV), "Nguồn dữ liệu" nguyên văn, ghi chú +45,30 m (đặt tên rõ là giới hạn giữ nước khi loang — D9), khung điều khiển kéo rộng/ẩn.
Kỹ thuật: dữ liệu giải mã cache trong bộ nhớ; loang nước trong Worker (kéo thanh trượt mượt, kết quả cuối khớp golden); render theo yêu cầu; DPR ≤ 2; gỡ hết listener khi đổi năm/rời trang; xử lý thiếu WebGL.
Nâng cấp: thời điểm trong ngày (preset TOD của bim3D), bookmark camera (Toàn hồ + vùng đập; đặt tên rõ, lưu trong content/dia-hinh.json), chụp ảnh 4K, mặt nước đồng bộ với "mực nước đang xem" toàn site, bảng điều khiển thành bottom sheet trên điện thoại.
Kiểm: F/W ở 37,15 (2026) ra "0,972 km²" và "6,00 tr. m³"; ở 41,10 (2023) ra "1,302" và "10,60"; ảnh chụp so với docs/anh-goc/ (góc nhìn mặc định phải giống); đo FPS; commit.
```

### Giai đoạn 6 — Công trình 3D (BIM)

```text
Đọc CLAUDE.md và docs/PHAN_TICH_FILE_GOC.md §2.3, §3.3, §5. Làm GIAI ĐOẠN 6: src/viewers/BimViewer + trang Công trình 3D.

Giữ đủ bản gốc: giải mã BIM đúng màu/độ trong suốt/đèn; tách hạng mục (Toàn bộ, Đập đất, Tràn xả lũ, Cống + tháp van, Nhà quản lý) với bay camera như fly(); ViewCube kiểu Revit (mặt/cạnh/góc, 4 mũi tên lật, PCA, FRONT hướng hồ) + nút 3D/Top/Bottom/Front/Back/Left/Right; Sáng/Trưa/Chiều/Đêm (đèn phát sáng ban đêm); xoay tự động; mặt cắt công trình A→B (cắt tam giác, tô chẵn–lẻ, thứ tự vật liệu, địa hình 2023, nước lan, mốc thiết kế, zoom Shift/Ctrl, Cắt 3D, Đổi chiều, Xuất PNG, khung kéo thả); mực nước → F, W, Q (m lấy từ content, theo quyết định D2); nước chảy qua tràn động + tia mũi phun; địa hình 2023 bật/tắt; tooltip cấu kiện.
Kích hoạt phần có sẵn nhưng bị ẩn: "Tham quan", "Chụp ảnh 4K", chọn cấu kiện + bảng thuộc tính Revit + "Phóng tới", danh sách vật liệu bật/tắt theo hạng mục, "N cấu kiện · M tam giác".
Nâng cấp: điểm nóng CSS2D cho 4 hạng mục (thẻ thông số lấy từ GTI), viền chọn/bóng đổ nhẹ nếu vẫn ≥ 50 FPS, nhãn đồng bộ "mực nước đang xem".
Kiểm: Q ở 43,26 khớp golden.bimFlow theo tham số đang dùng; ảnh so với docs/anh-goc/; e2e chọn cấu kiện, cắt, xuất PNG; commit.
```

### Giai đoạn 7 — WebGIS và 3D kèm bản đồ

```text
Đọc CLAUDE.md mục 5, 6.3 và docs/PHAN_TICH_FILE_GOC.md §3.4. Làm GIAI ĐOẠN 7.

WebGIS: nền Esri (mặc định) / OSM có ghi công; 2 lớp phủ 2023 + thanh độ đục; ô đọc X/Y/Z VN-2000; popup; thước tỉ lệ; thông báo mất mạng như bản gốc; kích hoạt công cụ có sẵn nút ở bản gốc: đo dài, đo diện tích (m, m², ha), trắc dọc địa hình từ DEM 2023 (dùng engine terrain), xuất GeoJSON (WGS84) các phép đo; panel thu gọn; điện thoại dùng bottom sheet.
3D kèm bản đồ: minimap trong Địa hình 3D và Công trình 3D (vị trí + hình quạt hướng nhìn, nhấp để bay tới); nền ảnh vệ tinh trong 3D khi có mạng (ghép tile Esri, nắn đúng VN-2000 bằng hàm nghịch đã test, ẩn êm khi mất mạng); nút "Mở vị trí này trên bản đồ" từ 3D và "Xem điểm này trong 3D" từ bản đồ.
Kiểm: sai số đổi tọa độ khứ hồi < 0,01 m; điểm đập trên minimap trùng marker "Đập Hòa Trung"; ảnh chụp; commit.
```

### Giai đoạn 8 — Dữ liệu, Sổ mâu thuẫn, Hạ du, thước mực nước

```text
Làm GIAI ĐOẠN 8 theo CLAUDE.md mục 5–7.
- Dữ liệu & độ tin cậy: bảng nguồn địa hình (nguyên văn), nguồn và định vị BIM, mức trưởng thành, các bảng "chưa có" với trạng thái rỗng rõ ràng, "Hệ thống không làm" hiển thị đầy đủ.
- Sổ mâu thuẫn: ngăn kéo có kiểu dáng, đọc content/so-mau-thuan.json; số mục trên menu.
- Cổng hạ du (#hadu): giữ nội dung gốc, ẩn khỏi menu theo content/site.json.
- Thước mực nước cạnh sidebar: các mốc từ content/cao-trinh.json + mực nước đang xem; nhấp mốc → đặt mực nước đang xem; không phải cảnh báo.
- Ghi chú .note của bản gốc → nút ⓘ/tooltip ở đúng chỗ.
Kiểm: axe, bàn phím, ảnh chụp; commit.
```

### Giai đoạn 9 — Chế độ trình chiếu, 360°, xuất ảnh/video

```text
Đọc CLAUDE.md mục 6. Làm GIAI ĐOẠN 9.
- Chế độ trình chiếu đầy đủ mục 6.1: toàn màn hình, ẩn khung, thanh tiến độ, phím tắt (kể cả PageUp/PageDown của bút trình chiếu, B màn đen, ? bảng phím), nạp trước dữ liệu, chuyển cảnh mượt.
- Kịch bản mặc định trong content/trinh-chieu.json chỉ dùng tiêu đề/nội dung có sẵn, gợi ý thứ tự: Giới thiệu → Vị trí trên ảnh vệ tinh → Địa hình 2026 ở mực nước lúc bay → nâng tới MNDBT → Công trình 3D toàn cảnh → 360° từng hạng mục → mặt cắt ngang đập → nước qua tràn ở MNDGC → Mô phỏng lũ P = 1 % → Mực nước thực đo 1990–2025 → Dữ liệu & độ tin cậy. Chú thích dùng biểu thức gắn khóa {{...}}.
- Xem 360° (mục 6.2) cho từng hạng mục và toàn bộ; thanh phương vị/độ cao; dừng khi chạm.
- Ghi WebM cả kịch bản; chụp 4K từng cảnh.
- Chế độ máy chiếu (tương phản cao, chữ to, panel đặc).
Kiểm: chạy hết kịch bản ở 1024×768 và 1920×1080 không khựng, không lỗi console; video xuất mở được; commit.
```

### Giai đoạn 10 — Backend và trang quản trị

```text
Đọc CLAUDE.md mục 9. Làm GIAI ĐOẠN 10: server/ (Fastify + SQLite) và #/quan-tri.
- Bảo mật đúng mục 9: argon2id, phiên SQLite, cookie HttpOnly/SameSite=Strict/Secure, CSRF, giới hạn đăng nhập, helmet + CSP, zod ở server, không mật khẩu mặc định (npm run admin:create).
- Trình sửa cho MỌI tài liệu trong content/ (form sinh từ zod, nhãn tiếng Việt, đơn vị, số lẻ, xem trước <sub>); trình sửa bảng số có CSV và kiểm tra hợp lệ; quản lý tệp (thay ảnh, thay bộ địa hình/BIM có kiểm tra); bản nháp → xem trước → xuất bản; lịch sử + so sánh + khôi phục; nhật ký; sao lưu/khôi phục zip; đổi mật khẩu.
- Lần chạy đầu nhập seed làm phiên bản 1. Xuất bản ghi ra content/*.json.
- Viết docs/HUONG_DAN_QUAN_TRI.md (tiếng Việt, có ảnh chụp).
Kiểm: e2e đăng nhập sai/đúng, khóa tạm khi sai nhiều lần, sửa → xem trước → xuất bản → site đổi → khôi phục; thử CSRF thiếu token bị từ chối; npm audit không lỗi cao; commit.
```

### Giai đoạn 11 — Bản offline, hiệu năng, kiểm tra tổng, bàn giao

```text
Làm GIAI ĐOẠN 11.
1. npm run build:offline → release/HoaTrung-Twin_TrinhChieu.html: 1 file, nhúng dữ liệu + font, mở bằng file:// chạy đủ mọi màn (trừ nền bản đồ online và quản trị), có màn chờ tiến độ.
2. PWA/Service Worker cho bản online (cache dữ liệu sau lần đầu).
3. Hiệu năng theo CLAUDE.md mục 8: đo bundle, FPS 3D, thời gian khung hình đầu; tối ưu tới khi đạt.
4. Kiểm tra tổng: toàn bộ test, ảnh chụp ma trận khung hình × 2 chủ đề × chế độ máy chiếu, axe, tương phản, Chrome/Edge/Firefox/Safari, điện thoại thật. Rà lại từng con số trên site với reference/ (viết script quét DOM các màn và so với content/ + golden).
5. Rà lỗi vặt: tràn chữ, nháy, giật khi chuyển cảnh, focus, tooltip ra ngoài khung, cuộn kép, chữ bị cắt dấu tiếng Việt, đổi chủ đề giữa chừng, xoay màn hình điện thoại.
6. README.md (cài đặt, chạy, build, triển khai, cập nhật dữ liệu gốc), cập nhật TIEN_DO và QUYET_DINH. Commit + tag v1.0.
```

---

## D. Prompt kiểm tra chất lượng (dùng bất cứ lúc nào)

```text
Đọc CLAUDE.md. Rà soát chất lượng toàn site, KHÔNG thêm tính năng:
1. Chạy lint, typecheck, test, test:golden, test:e2e, check:contrast, verify:ref; báo cáo lỗi.
2. Chạy npm run shots, mở từng ảnh, liệt kê mọi lỗi hiển thị (tràn, chồng, lệch, mất dấu tiếng Việt, tương phản kém, khoảng trắng thừa) theo màn × khung hình × chủ đề.
3. Quét số liệu: so mọi con số đang hiển thị với content/ và reference/golden; liệt kê chỗ lệch.
4. Kiểm tra rò rỉ: mở/đóng các màn 3D 20 lần, đo bộ nhớ và số WebGL context.
Sửa những gì chắc chắn; mục nào chạm số liệu thì hỏi tôi. Cập nhật TIEN_DO; commit.
```

## E. Mẫu prompt sửa lỗi

```text
Lỗi: [mô tả ngắn]. Ở màn [#...], khung hình [rộng×cao], chủ đề [sáng/tối/máy chiếu], trình duyệt [...].
Cách tái hiện: [các bước]. Mong muốn: [...]. Ảnh/đoạn log: [...].
Hãy tìm nguyên nhân gốc (không vá triệu chứng), viết test tái hiện trước, sửa, chạy lại toàn bộ test + ảnh chụp màn liên quan, cập nhật TIEN_DO, commit.
```

## F. Mẫu prompt khi đã quyết các điểm số liệu

```text
Tôi quyết định như sau: D1 = [...], D2 = [...], D3 = [...], D4 = [...], D5 = [...], D6 = [...], D7 = [...], D8 = [...], D9 = [...], D10 = [...], D11 = [...].
Ghi vào docs/QUYET_DINH.md (ngày, người quyết, lý do). Cập nhật content/ (bỏ ghi đè theo module nếu đã thống nhất một giá trị), test golden/thử nghiệm liên quan (ghi rõ test nào đổi vì quyết định nào), chạy lại toàn bộ test và ảnh chụp các màn bị ảnh hưởng. Không đổi gì ngoài các mục tôi vừa quyết. Commit.
```

---

## G. Danh sách kiểm tra trước ngày thi

- [ ] `docs/QUYET_DINH.md` đã có quyết định cho D1–D11.
- [ ] Đã chạy toàn bộ test + `npm run shots` lần cuối, không lỗi.
- [ ] Đã chạy thử trên **chính máy trình chiếu** và máy chiếu (1024×768 nếu là máy chiếu XGA), cả chủ đề sáng và tối, chế độ máy chiếu.
- [ ] Có bản offline `release/HoaTrung-Twin_TrinhChieu.html` trên USB + video WebM kịch bản làm dự phòng.
- [ ] Đã thử bút trình chiếu (PageUp/PageDown), phím `B`, `F`, `Esc`.
- [ ] Đã tắt thông báo hệ điều hành, chế độ ngủ màn hình; trình duyệt cập nhật mới; zoom trình duyệt 100 %.
- [ ] Tài khoản quản trị dùng mật khẩu mạnh, không đăng nhập sẵn trên máy trình chiếu.
