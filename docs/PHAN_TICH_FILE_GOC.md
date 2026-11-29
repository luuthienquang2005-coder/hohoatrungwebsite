# Phân tích file gốc `HoaTrung-Twin_DiaHinh_mucnuoc.html`

> Tài liệu tham chiếu cho Claude Code khi xây dựng bản mới. Mọi con số ở đây đã được kiểm bằng cách chạy
> lại mã gốc (xem `tools/extract-source.mjs`). **Nếu tài liệu này và `reference/` khác nhau thì `reference/` đúng.**
> Số dòng ghi theo file gốc (sha256 `0fd8f053…91e56`, 9 918 044 byte, 7 020 dòng).

---

## 0. Tóm tắt nhanh

- Một file HTML tự chứa, chạy offline (trừ ảnh nền bản đồ Esri/OSM). Nhúng sẵn Leaflet 1.9.4 và Three.js **r160** (bundle esbuild, gán `window.THREE`, `window.OrbitControls`). Không dùng framework.
- Lõi dữ liệu `<script id="core">` (8,6 MB) chứa **4 bộ địa hình** (UAV + đo sâu) và **mô hình BIM Revit** (1 172 cấu kiện, 231 165 tam giác). Ngoài ra có 4 khối JSON nhỏ: chuỗi mực nước 1990–2025, Z~F~V 2014/2023, 5 đường quá trình lũ, mặt cắt đại diện đập (DXF).
- Ứng dụng có **hai nhánh**: `start(C)` (bản đầy đủ, cần `lv`, `v02.zfv`, `v02.mn`, `v02.gis`) và `blank(C)` (mẫu trống). Vì `core.lv.MNDBT = null` nên `hasData()` trả `false` → **chỉ nhánh `blank()` chạy**. Toàn bộ `start()` (~1 050 dòng) cùng động cơ `HTSIM` là **mã ngủ** — không có dữ liệu để chạy.
- Nhiều thông số hiển thị **viết cứng trong mã** chứ không nằm trong JSON (trang Giới thiệu, các mốc mực nước của từng biểu đồ, danh sách lũ…). Tool đã lấy nguyên văn ra `reference/data/hardcoded-constants.json`.

### Các màn đang thực sự hiển thị

| Hash | Menu | Nội dung |
|---|---|---|
| `#gioithieu` | Tổng quan → Giới thiệu | Hero + ảnh UAV 2026/bản đồ vệ tinh, Vị trí công trình (8 ô), Thông số hồ chứa (thước mực nước SVG + 6 KPI), Công trình đầu mối (3 thẻ, nút "Xem 3D") |
| `#webgis` | Công trình → WebGIS | Leaflet: nền Esri/OSM, 2 lớp phủ địa hình 2023 (ảnh màu, cao độ + đồng mức 5 m), đọc X/Y/Z VN-2000 |
| `#antoan` (bí danh `#congtrinh`) | Công trình → Địa hình 3D | 4 bộ địa hình, mặt nước loang theo mực nước, F/W, lớp màu, đồng mức, phóng đại đứng, độ chi tiết lưới, ghim điểm, mặt cắt địa hình nhiều năm + CSV |
| `#ct3d` | Công trình → Công trình 3D | BIM: tách hạng mục, ViewCube + 7 hướng nhìn, thời điểm trong ngày, xoay tự động, mặt cắt công trình (cắt 3D, PNG), mực nước + F/W/Q, nước chảy qua tràn (động), địa hình 2023 |
| `#mucnuoc` | Điều hành → Điều tiết hồ | Z~F~V + mặt cắt ngang đập (SVG); Mực nước thực đo (theo năm / toàn chuỗi / so sánh thông số theo năm) |
| `#mophonglu` | Điều hành → Mô phỏng lũ | 5 trận lũ, điều tiết qua tràn tự do, phát lại có tốc độ, biểu đồ 2 trục |
| `#dulieu` | Dữ liệu → Dữ liệu & độ tin cậy | Bảng nguồn địa hình, mức trưởng thành, các ô trống "chưa có" |
| (drawer) | Dữ liệu → Sổ mâu thuẫn | Ngăn kéo bảng mâu thuẫn — hiện rỗng |
| `#hadu` | (không có trên menu) | Cổng thông tin hạ du — chỉ mở được bằng hash |

---

## 1. Bản đồ file

| Dòng | Nội dung | File tách ra (`reference/`) |
|---|---|---|
| 1–6 | `<head>`, `<title>HT-HydroTwin · Bản sao số song sinh hồ Hòa Trung</title>` | `html/head.html` |
| 7–687 | CSS Leaflet 1.9.4 | `css/leaflet-1.9.4.css` |
| 688–935 | CSS ứng dụng (biến màu sáng/tối, bố cục v0.9) | `css/app.css` |
| 937–1110 | Markup `<body>` (sidebar, top bar, 8 `section.view`, drawer, modal camera) | `html/body.original.html`, `html/body.readable.html` |
| 1111–1116 | Leaflet 1.9.4 | `js/00-leaflet-1.9.4.js` |
| 1117–4808 | Three.js r160 + OrbitControls | `js/01-three-r160-orbitcontrols.bundle.js` |
| 4809 | `<script id="core">` lõi dữ liệu | `data/core.slim.json` + `binary/` + `assets/` |
| 4810–4859 | `HTSIM` động cơ điều tiết (NGỦ) | `js/02-htsim-engine.DORMANT.js` |
| 4860–6703 | Ứng dụng chính | `js/03-app-main.js` |
| 4864–5912 | ↳ `start(C,HDR)` (NGỦ) | |
| 5913–5918 | ↳ `gunzip`, `decodeTerrain` | |
| 5919–6128 | ↳ `terrain3D()` — Địa hình 3D (đang chạy) | |
| 6024 | ↳↳ mặt cắt địa hình kiểu Path Profile | |
| 6130–6521 | ↳ `bim3D()` — Công trình 3D (đang chạy) | |
| 6174 / 6315 / 6448 / 6466 | ↳↳ mặt cắt công trình / ViewCube / bối cảnh địa hình / dòng chảy qua tràn | |
| 6523 | ↳ `VN2K` WGS84 → VN-2000 | |
| 6532 | ↳ `mapTerrain()` lớp phủ WebGIS | |
| 6551–6698 | ↳ `hasData()`, `blank(C)` (khởi tạo giao diện, điều hướng, trang Giới thiệu; `GTI` ở dòng 6635) | |
| 6700–6701 | ↳ `CORE=JSON.parse(...)`; `hasData(CORE)?start:blank` | |
| 6704 | `<script id="mnData">` | `data/mnData.json` |
| 6705–6840 | Biểu đồ mực nước thực đo | `js/04-mucnuoc-chart.js` |
| 6841–6897 | So sánh thông số mực nước theo năm | `js/05-mucnuoc-stats.js` |
| 6898 | `<script id="mcData">` | `data/mcData.json` |
| 6899 | `<script id="zfvData">` | `data/zfvData.json` |
| 6900–6946 | Z~F~V + mặt cắt ngang đập | `js/06-zfv-cross-section.js` |
| 6947 | `<script id="flData">` | `data/flData.json` |
| 6948–7017 | Mô phỏng lũ | `js/07-flood-routing-sim.js` |

---

## 2. Dữ liệu

### 2.1 Lõi `core` (đã tách thành `core.slim.json`)

| Trường | Giá trị trong file gốc | Ghi chú |
|---|---|---|
| `name` | "Bản sao số song sinh hồ Hòa Trung" | tên ứng dụng (sidebar, footer) |
| `name_en` | "HT-HydroTwin" | dòng phụ sidebar |
| `ten` | "Hồ Hòa Trung" | top bar, cổng hạ du |
| `ver` | "1.0-mau" | |
| `lv`, `gia_dinh`, `v02`, `dac_trung`, `MT`, `TP`, `inv`, `fc`, `era`… | **null / rỗng** | khung cho nhánh `start()`; bản mới KHÔNG được tự điền |
| `terrains[4]` | địa hình 2023, 2025, 2026, đập 2026 | §2.2 |
| `bim` | mô hình Revit | §2.3 |
| `gt_anh` (+ `gt_anh_mime` = image/webp) | ảnh UAV 2026 đã tách nền, mặt nước tô theo lòng hồ lúc bay | `assets/gt_anh.webp`, 1036×1098 RGBA |

### 2.2 Địa hình (`terrains[]`)

Hệ tọa độ: **VN-2000 / TM-3 107°45′ (EPSG:5899)**. Lưới đều, hàng 0 ở phía Bắc. Ô (c, r) có E = E0 + c·dx, N = N0 − r·dx. Cao độ đã cộng **+0,70 m** (`dz`) về hệ cao độ thuyết minh.

| id | ten | nx × ny | dx (m) | E0 | N0 | zmin…zmax | wl_bay | nhom |
|---|---|---|---|---|---|---|---|---|
| 2023 | Địa hình năm 2023 | 1545 × 1493 | 2 | 530023 | 1780023 | 18,05…259,01 | 37,46 | toan_ho |
| 2025 | Địa hình năm 2025 | 1006 × 577 | 2 | 531221 | 1779293 | 14,37…110,44 | 38,97 | toan_ho |
| 2026 | Địa hình năm 2026 | 1036 × 1098 | 2 | 531083 | 1779343 | 17,27…127,84 | 37,15 | toan_ho |
| dap2026 | Đập đất năm 2026 | 598 × 2052 | 0,5 | 532738,25 | 1779093,75 | 23,11…71,80 | null | dap |

Mọi bộ có `cao_trinh_tran = 45,3` — **không phải ngưỡng tràn**: đây là cao trình mà thuật toán loang nước cho phép nước vượt ra ngoài ranh lòng hồ (`ho`). Giao diện gốc ghi: "Mặt nước giữ trong lòng hồ đến cao trình +45,30 m; vượt mức này nước tràn ra ngoài hồ."

Mỗi bộ có `nguon[]` (3 dòng: Trên cạn / Dưới nước / Ghép, hoặc Thân đập / Nắn cao độ / Phạm vi với `dap2026`) — hiển thị nguyên văn ở "Nguồn dữ liệu" và trang Dữ liệu. Bộ 2023 có thêm `map` (ảnh phủ WebGIS đã nắn sang WGS84): `map.anh` (ảnh màu), `map.cao` (cao độ + đồng mức 5 m), `map.bounds`, `map.ghi`.

**Mã hóa (bắt buộc giải mã y hệt):**

| Trường | File tách | Định dạng |
|---|---|---|
| `z` | `binary/terrains/<id>/z.gz` | gzip → `2·N` byte: N byte thấp rồi N byte cao. `d = lo \| hi<<8`, `d>32767 → d−65536`. Theo **từng hàng**: `acc = (acc + d) & 65535`; `Z = acc ? (acc−1)/100 + 10 : NaN` (m) |
| `src` | `binary/terrains/<id>/src.gz` | gzip → N byte: 0 = UAV trên cạn, 1 = đo sâu, 2 = nội suy khe trống, 255 = không có số liệu |
| `ho` | `binary/terrains/<id>/ho.gz` | gzip → bitmask ranh lòng hồ, MSB trước: `(HB[i>>3] >> (7-(i&7))) & 1`; thiếu `ho` → coi như 1 |
| `rgb` | `assets/terrains/<id>/rgb.jpg` | JPEG nx×ny, màu thật UAV theo đúng lưới |

Giá trị kiểm tra giải mã (số ô hợp lệ, zmin/zmax, sha256 của mảng Float32) nằm trong `reference/golden/golden-values.json → terrain`.

### 2.3 BIM (`core.bim`)

| Trường | Ý nghĩa |
|---|---|
| `C` = [532922, 1778467, 0] | gốc tọa độ cục bộ (E, N, Z) của mô hình |
| `q` = 0,02 | bước lượng tử tọa độ (m) |
| `b64` → `binary/bim/b64.gz` | Int16Array tọa độ đỉnh, **tam giác không chỉ mục**: x = q·i16, y = q·i16, z = q·i16 + C[2]; 693 495 đỉnh = 231 165 tam giác |
| `eb64` → `binary/bim/eb64.gz` | Uint16Array, mỗi tam giác → chỉ số cấu kiện trong `els` |
| `meshes[]` | `{g, m, c:[r,g,b], t, o, n}`: nhóm, tên vật liệu Revit, màu, độ trong suốt %, offset đỉnh, số đỉnh. 75 mesh: dap 18, nql 45, cong 8, tran 3, nen 1 |
| `els[1172]` | `[nhóm, Category, Family, Type, Tên, ID Revit, Mô hình]` |
| `nhom` | `{dap:'Đập đất', cong:'Cống + tháp van', tran:'Tràn xả lũ', nql:'Nhà quản lý'}` |
| `nguon`, `dinh_vi.ghi` | ghi chú nguồn và định vị (hiển thị nguyên văn) |
| `flow` | `st[12]` mặt cắt dọc tràn `[x1,y1,x2,y2,z_đáy]` (tọa độ cục bộ), `nguong` 41,1, `z_nguong` 41,005, `B` 40, `m` 0,387, `mui_phun_goc` 13°, `ghi` (công thức) |

Vật liệu: `MeshLambertMaterial`, `transparent = t>0`, `opacity = 1−t/100`, `depthWrite = t<50`, `DoubleSide`; vật liệu tên chứa "phat sang" là đèn (emissive vàng, 0,15 ban ngày / 1,6 ban đêm). Màu nhóm (thẻ, chip): `dap #8d6e63, tran #607d8b, cong #455a64, nql #c49a3a`.

### 2.4 Các khối JSON nhỏ

- **`mnData`** `{y0:1990, d:[36 mảng]}` — mực nước 07h00 hằng ngày, **đơn vị cm**, `null` = thiếu. 1990–2025 (năm nhuận 366 phần tử). Nguồn ghi trong mã: `MN_HoaTrung_1990-2025_HD_Full.xls`. Tổng 12 326 ngày có số liệu, 823 ngày thiếu. Năm thiếu nhiều (n < 0,9·len): 2017, 2019, 2020, 2021, 2025.
- **`zfvData`** `{z14:[[Z,F,V]…], z23:[…]}` — F (10⁶ m²), V (10⁶ m³). z14: 22→45 m (23 dòng, nhảy 43→45); z23: 22→45 m (26 dòng, có 26,5 và 41,1).
- **`flData`** `{dh1999, p1, p02, pmf, p10}` — `[[giờ, Q m³/s]…]`, 24 điểm mỗi trận; thời lượng 23 / 12,89 / 12,5 / 11,64 / 13,96 h.
- **`mcData`** `{src:"7.CN DAI DIEN.dxf", poly:[7 khối], top:[…]}` — mặt cắt đại diện đập: Đất đắp, Gia cố mái thượng lưu, Khung BTCT chân khay, Mặt đập BT M250, Gờ chắn bánh, Tường chắn sóng, Cỏ mái hạ lưu. `top` = đường mái thượng lưu để tìm điểm nước chạm.

### 2.5 Số liệu viết cứng (đầy đủ trong `reference/data/hardcoded-constants.json`)

| Khóa | Nội dung |
|---|---|
| `gioi_thieu.GTI` | toàn bộ số liệu trang Giới thiệu: 8 dòng "Vị trí công trình", 3 mực nước, 3 dung tích, đỉnh đập 44,70 / tường 45,60 / ngưỡng cống 24,50, 3 thẻ đầu mối (đập, tràn, cống) |
| `gioi_thieu.text` | kicker, tiêu đề, đoạn "Giới thiệu chung", 2 danh sách "Nhiệm vụ", "Cụm công trình đầu mối", link Google Earth |
| `gioi_thieu.ban_do_nho` | tâm [16.0781, 108.052] zoom 14; marker "Đập Hòa Trung" [16.0812, 108.0592]; nhãn "Hồ Hòa Trung" [16.0781, 108.048] |
| `mucnuoc_chart` | đường tham chiếu REF, trục 20–46 m, thang màu bản đồ nhiệt |
| `mucnuoc_stats` | quy tắc năm thiếu, nhãn |
| `zfv_section`, `zfv_section.mac_dinh` | 6 mốc LV, tỉ lệ vẽ (6 px/m ngang, 12 px/m đứng), mặc định Z 41,10 / bảng z23, thanh trượt 22–45,6 |
| `flood_sim` | 5 trận lũ, REP thiết kế, ZBT 41,10, B 40, M 0,385, mốc vẽ, mặc định bảng **z14** |
| `bim.mau_hang_muc`, `bim.TOD` | màu nhóm; 4 thời điểm trong ngày (màu trời, đèn bán cầu, mặt trời, vị trí) |
| `dia_hinh.thang_mau` | thang màu cao độ HY, thang màu độ sâu nước WS, hillshade 315°/45° |

**Bảng các mốc cao trình theo từng nơi dùng (giữ đúng như vậy, xem §7 về chỗ lệch):**

| Mốc | Giới thiệu (GTI) | Biểu đồ mực nước | Z~F~V / mặt cắt | Mô phỏng lũ | BIM 3D |
|---|---|---|---|---|---|
| Tường chắn sóng | 45,60 | — | 45,60 | 45,60 | 45,6 (fallback) |
| Đỉnh đập | 44,70 | — | 44,70 | 44,70 | 44,7 (fallback) |
| MN lũ kiểm tra | (Qkt, Hkt 2,52) | — | 43,62 | REP p02 43,62 | — |
| MNDGC | **43,26** | **43,30** (chỉ ở chế độ toàn chuỗi) | **43,26** | REP p1 43,26 | — |
| MNDBT / ngưỡng tràn | 41,10 | 41,10 | 41,10 | 41,10 | 41,10 (`flow.nguong`) |
| MNC | 26,50 | 26,50 | 26,50 | — | — |
| Ngưỡng cống | 24,50 | — | — | — | — |
| Đáy | — | 22,00 | trục từ 22 | — | — |

---

## 3. Thuật toán — PORT NGUYÊN VĂN, KHÔNG "CẢI TIẾN" CÔNG THỨC

### 3.1 Định dạng số (tiếng Việt)

Dấu thập phân là **dấu phẩy**. Mỗi module có hàm riêng, giữ đúng số chữ số:

- `vn(x,n)` = `x.toFixed(n).replace('.',',')` (biểu đồ mực nước, Z~F~V, lũ; mặc định 2 số lẻ).
- Trang Giới thiệu `f2(x)` = dấu `+` khi ≥ 0, 2 số lẻ. Dung tích ghi sẵn dạng chuỗi ("11,01").
- Phân tách hàng nghìn bằng dấu chấm ("10.000 m³/ngày đêm", `toLocaleString('vi-VN')` cho số tam giác).
- Tọa độ VN-2000: **X = Northing, Y = Easting** (quy ước trắc địa Việt Nam), 2 số lẻ.
- F địa hình: km², 3 số lẻ; W: "tr. m³", 2 số lẻ. F/V Z~F~V: 4 số lẻ, đơn vị 10⁶ m² / 10⁶ m³.

### 3.2 Địa hình 3D (`terrain3D`, dòng 5919)

- **Tọa độ cục bộ**: trừ tâm của bộ tham chiếu `RF = TRS[0]` (bộ 2023): `Ec = E0 + (nx−1)·dx/2`, `Nc = N0 − (ny−1)·dx/2` → đổi năm không nhảy camera.
- **Lưới**: bước `st.step` (1 hoặc 2 ô); đỉnh không hợp lệ đặt `z = zmin`, tam giác chỉ tạo khi cả 3 đỉnh hợp lệ; `computeVertexNormals`; UV theo ô. `group.scale.z = phóng đại đứng` (1–4, bước 0,5; mặc định ×1).
- **Hillshade**: az 315°, alt 45°, gradient sai phân trung tâm; ô thiếu láng giềng = 0,8.
- **Tô màu `paint()`**: chế độ "Ảnh màu": ô `src=0` lấy RGB thật; ô ướt (`src=1` hoặc `src=2 && z < wl_bay`) tô thang màu đáy `BL(z)` × (0,62 + 0,5·hs). Chế độ "Cao độ" (và ô nội suy khô ở chế độ Ảnh màu): thang `HY` × (0,5 + 0,6·hs). Hàng/cột biên giữ hs = 0. Đồng mức: tô tối ô có biến đổi bậc qua `floor(z/iv)` sang phải/xuống; đường cái (bội 5·iv) hệ số 0,42, đường con 0,68.
- **Loang mặt nước `flood()`**: hạt giống = ô đo sâu (`src=1`) thấp nhất; nếu không có ô đo sâu (đập 2026) → gieo mọi ô `HO=1 && Z<z0`. BFS 4 láng giềng qua ô `Z < z0 && (HO=1 || z0 > cao_trinh_tran)`. **F = số ô·dx²; W = Σ(z0 − Z)·dx²**. Màu nước theo độ sâu `WS` (RGBA), mặt phẳng nước đặt ở z = z0, `MeshPhongMaterial` shininess 90. Thanh trượt 0–60 m, bước 0,05, mặc định = `wl_bay` (36,5 nếu null); có nút "Lúc bay ≈ …".
- **Đọc cao độ**: bilinear 4 ô (nếu 1 ô NaN thì lấy ô gần nhất); rê chuột dùng ray-march bước 1,5·dx + chia đôi 20 lần trên lưới cao độ (không raycast mesh) → tooltip X/Y/Z; nhấp để ghim điểm (cầu đỏ) + bảng X, Y, Z, Nguồn.
- **Camera**: PerspectiveCamera fov 40, near 5, far 40 000, `up = Z`; vị trí đầu `target(cx,cy,40)`, `pos(cx+0,37·DD, cy−1,1·DD, 40+0,72·DD)`, DD = max(nx,ny)·dx; `maxPolarAngle 0,49π`. Đèn: Hemisphere(0xffffff, 0x8a8f80, 1,6) + Directional(0xffffff, 1,4) tại (−1500, 1200, 2500). Nền `#93a5b1`. Đổi năm giữ camera nếu cùng `nhom`. <!-- đã kiểm 2026-11-29: mã gốc `cam.position.set(cx+0.37*DD, cy-1.1*DD, 40+0.72*DD)` -->
- **Mặt cắt địa hình (Path Profile)**: chọn A → B trên địa hình; tuyến vẽ phủ lên mặt đất (Line + Tube); lấy mẫu `n = min(4000, ceil(L/(dx<1?dx:dx/2)))` trên **mọi bộ địa hình** (màu: 2023 #8e44ad, 2025 #e67e22, 2026 #c0392b, đập 2026 #1f6feb, bộ đang xem #2f7d32), vùng nước theo mask hiện tại; khung nổi kéo/thả/đổi cao/phóng to/thu gọn; cuộn để zoom, kéo để dịch, nhấp đúp xem toàn tuyến; điểm dò đồng bộ cầu xanh trong 3D; **Xuất CSV** (BOM UTF-8, cột `cu_ly_m, X, Y, Z_<id>…`, tên `MatCat_<id>.csv`).

### 3.3 Công trình 3D (`bim3D`, dòng 6130)

- Giải mã §2.3; mỗi mesh một `BufferGeometry`; vật liệu dùng chung theo khóa màu/độ trong suốt.
- **Camera** fov 38, near 1, far 30 000; Hemisphere + Directional theo `TOD` (sáng/trưa/chiều/đêm qua `setTod()`: đổi màu/độ sáng đèn + nền trời CSS gradient; đèn "phat sang" đổi emissiveIntensity 1,6 ban đêm / 0,15 ban ngày). `maxPolarAngle 0,495π` (mở tới π khi đang tách lẻ hạng mục hoặc nhìn từ dưới). <!-- đã kiểm 2026-11-29: setTod dòng 1302 -->
- **Bay tới hạng mục `fly(g)`**: hộp bao → hướng nhìn theo nhóm `{dap:[1,0], tran:[−0,3,−1], cong:[0,2,−1], nql:[0,7,−0,7], '':[0,75,−0,65]}`, z = 0,62 (hạng mục) / 0,75 (toàn bộ); khoảng cách `max(Lh/(tan·aspect), sz.z/tan, 0,9·Lh/tan)·1,25`; 1 100 ms easeInOutQuad.
- **ViewCube kiểu Revit** (canvas 140×140, góc phải trên): mặt/cạnh/góc + 4 mũi tên lật 90°; trục hạng mục tính bằng PCA mặt bằng các đỉnh, mặt FRONT luôn quay về phía hồ; nút ⌂ 3D; nút Top/Bottom/Front/Back/Left/Right; chuyển cảnh 800 ms nội suy cầu.
- **Mặt cắt công trình**: chọn A → B trên mô hình/địa hình; cắt mọi tam giác đang hiện bằng mặt phẳng đứng (lấy cả phần công trình nhô quá A–B tới `max(80, 0,3L)`), tô từng khối theo cột điểm ảnh chẵn–lẻ (chịu được mô hình ghép nhiều khối); thứ tự vẽ Đất đắp → Tầng lọc → Cát → Dăm → Đá → Cỏ; địa hình 2023 dọc tuyến; nước hồ lan từ ô ướt sang hai phía tới khi gặp mái đập/mặt đất cao hơn mực nước; đường cao trình thiết kế Tường chắn sóng / Đỉnh đập khi có đập; zoom (Shift = chỉ đứng, Ctrl/Alt = chỉ ngang); **◧ Cắt 3D** (clipping plane, giữ phía camera); **Xuất PNG**; vết cắt đỏ trong 3D.
- **Mực nước**: thanh trượt 0–60 m (mặc định 41,10) → loang nước trên địa hình 2023 (cùng thuật toán §3.2) → F, W; **Q qua tràn = m·B·√(2g)·H^1,5** với `m = flow.m = 0,387`, `B = 40`, `H = Z − 41,10` (0 khi H ≤ 0,005; hiển thị "0 (dưới ngưỡng tràn +41,10)").
- **Nước chảy qua tràn (động)**: nội suy 12 mặt cắt `flow.st` thành dải ~1 m; độ sâu: đoạn dẫn vào = H; qua ngưỡng chuyển dần H → hc = ∛(q²/g); dốc nước: v = 0,88·√(2g·(Z − z_đáy)), h = clamp(q_l/v, 0,12, hc); vân nước trôi theo vận tốc; 900 hạt tia phun ở mũi phun góc 13°, rơi tới cao độ ~23,5 m. Chỉ hiện khi bật nước và (toàn bộ hoặc đang tách "Tràn xả lũ").
- **Rê chuột** trên cấu kiện: tooltip Type/Tên, nhóm · vật liệu, X/Y/Z.
- **Xoay tự động** (`autoRotateSpeed 0,9`).

### 3.4 WebGIS (`mapTerrain`, dòng 6532) và VN-2000 (dòng 6523)

- `VN2K.fwd(lat, lon)` → `{E, N}`: WGS84 → (Helmert 7 tham số nghịch) → VN-2000, TM-3 kinh tuyến trục 107°45′, k0 = 0,9999, FE = 500 000. Tham số: `[-191.90441429, -39.30318279, -111.45032835, -0.00928836″, 0.01975479″, -0.00427372″, 0.252906278e-6]`. Chỉ có chiều thuận; ảnh phủ đã nắn sẵn sang WGS84.
- Bản đồ: nền **Esri World Imagery** (mặc định) / OSM; lớp "Địa hình năm 2023 – ảnh màu" (đục 100 %, bật) và "– cao độ, đồng mức 5 m" (85 %, tắt), mỗi lớp có thanh độ đục; thước tỉ lệ mét; ô đọc X/Y/Z góc trái dưới (Z = bilinear từ bộ 2023); nhấp → popup. Thông báo "Chưa tải được bản đồ nền" khi sau 6 s chưa có tile hoặc > 3 lỗi tile.

### 3.5 Z~F~V và mặt cắt ngang đập (dòng 6900)

- `interp(tab, z, col)`: kẹp dưới bằng dòng đầu; nội suy tuyến tính; **ngoại suy tuyến tính** trên đỉnh bảng theo 2 dòng cuối. KPI: Z ("+41,10 m"), F (4 số lẻ, `max(0,·)`), V (4 số lẻ), "Cách đỉnh đập" = 44,70 − Z (nếu vượt: "+…").
- SVG từ `mcData`: 6 px/m ngang, 12 px/m đứng (phóng đứng ×2), trục 22–46; nước là đa giác từ mép trái tới điểm chạm mái thượng lưu `xHit(z)`; kích thước ΔZ cạnh đỉnh; nút nhanh MNC, MNDBT, MNDGC, MN lũ kiểm tra, Đỉnh đập; chọn bảng 2023/2014; nhớ Z trong `localStorage.mcZ`.

### 3.6 Mực nước thực đo (dòng 6705) và thống kê năm (dòng 6841)

- Trục ngày chuẩn hóa 366 vị trí: năm không nhuận bỏ trống vị trí 29/2 (`pos(y,i) = i ≥ 59 ? i+1 : i`).
- Chế độ **Theo năm**: đường mực nước, đánh dấu cao nhất/thấp nhất, tô xám ngày thiếu, đường MNDBT/MNC/Đáy; KPI: Cao nhất (+"vượt MNDBT … m"), Thấp nhất (+"dưới MNC … m"), Ngày dưới MNC, Ngày trên MNDBT, Cuối kỳ so với đầu kỳ, Ngày thiếu số liệu; năm mặc định 2025, nhớ `localStorage.mnYear`; ◀ ▶ và phím ←/→.
- **Toàn chuỗi 1990–2025**: thêm đường MNDGC +43,30; KPI toàn chuỗi; nhấp vào năm → xem năm đó.
- **So sánh thông số**: cột theo năm cho Cao nhất / Thấp nhất / Trung bình; năm thiếu (n < 0,9·len) tô nhạt và **không tính** vào Lớn nhất / Nhỏ nhất / Trung bình; đường trung bình nét đứt; chế độ Bảng; nhấp cột → xem năm.

### 3.7 Mô phỏng lũ (dòng 6948)

```text
V0 = V(41,10) theo bảng Z~F~V (mặc định z14)      dt = 30 s, n = round(tend·3600/dt)
qo(z) = z > 41,10 ? 0,385·40·√(2·9,81)·(z−41,10)^1,5 : 0
lặp k = 0..n:  t = k·dt/3600; z = Z(V); qi = Q(t); q = qo(z); ghi (t, qi, q, z)
               z2 = Z(V + (qi−q)·dt/2); qi2 = Q(t + dt/7200); V += (qi2 − qo(z2))·dt
```

`lin()` ngoại suy tuyến tính ở cả hai đầu. Phát lại: cả trận chạy trong 12 s ở 1× (0,5×/1×/2×/4×); chọn trận khác tự chạy. KPI: Thời điểm, Lưu lượng lũ đến (+ đỉnh và giờ đạt), Xả qua tràn (+ lớn nhất), Mực nước hồ (+ cao nhất); pha: "Bắt đầu, hồ ở MNDBT +41,10" / "Lũ đang lên" / "Lũ đang rút" / "Kết thúc trận lũ". Biểu đồ 2 trục: Q bên trái, Z bên phải (đỉnh trục cố định 46 m), đường Tường chắn sóng / Đỉnh đập / MNDBT.

### 3.8 Trang Giới thiệu (dòng 6629)

Thước mực nước SVG: trục 22–47 m; dải "Dung tích chết" (22→MNC, #355c7d), "Dung tích hữu ích" (MNC→MNDBT, #2a7fb8), "Gia cường" (MNDBT→MNDGC, #7fb8de); bóng thân đập; vạch Tường chắn sóng, Đỉnh đập, MNDGC (nét đứt), MNDBT, MNC, Ngưỡng cống (nét đứt), tự giãn nhãn tối thiểu 14 px. Nút "Xem 3D ▸" ở thẻ đầu mối → mở `#ct3d` và tách lẻ đúng hạng mục.

---

## 4. Kiểm kê giao diện đang chạy (để không bỏ sót khi làm lại)

- **Sidebar** (216 px, nền #141B2A): logo Trường ĐH Thủy lợi (link <https://tlu.edu.vn/>), "Bản sao số song sinh hồ Hòa Trung", "HT-HydroTwin"; nhóm TỔNG QUAN / GIÁM SÁT / DỮ LIỆU; mục con WebGIS · Địa hình 3D · Công trình 3D · Điều tiết hồ · Mô phỏng lũ; mục cha nhớ mục con cuối (`_ctLast`).
- **Top bar** 48 px: tên trang, "Hồ Hòa Trung", nút sáng/tối ☾.
- **Footer**: "Bản sao số song sinh hồ Hòa Trung · HT-HydroTwin".
- **Khung điều khiển 3D bên phải** kéo được độ rộng (240 px … 60 % màn hình), nút ▶/◀ ẩn hiện, nhấp đúp về 330 px; nhớ trong `localStorage` (`dtPanelW/Hid`, `dtBimW/Hid`, `dtCutH`).
- **Chủ đề**: theo hệ thống, nút chuyển sáng/tối ghi `data-theme` trên `<html>`; biểu đồ vẽ lại bằng MutationObserver.
- **Thông báo trạng thái**: "Đang giải nén địa hình…", "Đang dựng lưới…", "Đang giải nén mô hình…", "Kéo để xoay · cuộn để phóng · rê chuột để xem cao độ · nhấp để ghim điểm".

---

## 5. Mã ngủ, phần tử ẩn, tính năng có sẵn nhưng chưa nối

**Không có dữ liệu → KHÔNG được dựng lại (trừ khi chủ dự án cung cấp dữ liệu):** toàn bộ `start()` — KPI vận hành, thước mực nước nhấp nháy, mưa dự báo 72 h (`fc`), chuỗi mưa ERA (`era`), cân bằng nước tháng P = 85 %, ma trận kịch bản/surrogate, bản tin CAP, nhật ký quyết định, kiểm kê 9 thành phần, danh mục dữ liệu, thiết bị quan trắc, DEM 31/10 + 50 m + mặt nước lúc bay, kênh hạ lưu, các bảng mặt cắt theo lý trình (cọc), "Đến nhanh" của nhánh cũ.

**Có trong mã nhánh đang chạy nhưng bị ẩn / chưa nối — được phép kích hoạt lại (dữ liệu đã đủ):**

- `bTour` "▶ Tham quan" (lần lượt từng hạng mục, 6,5 s/hạng mục, chú thích nổi) và `bShot` "📷 Chụp ảnh 4K" (3840 px, nền trời theo thời điểm, tên `CongTrinh3D_<hạng mục>_<thời điểm>.png`) — đang `display:none`.
- `select()` chọn cấu kiện (tô vàng, bảng Hạng mục/Loại/Family/Type/Tên/ID Revit/Mô hình/Kích thước/Cao trình/Tâm X,Y, nút Phóng tới) — thiếu phần tử `#bInfo` nên chưa dùng được.
- `buildMats()` danh sách vật liệu bật/tắt theo hạng mục và `sumTxt()` "N cấu kiện · M tam giác" — thiếu `#bMats`, `#bSum`.
- Công cụ WebGIS: Đo chiều dài, Đo diện tích, Trắc dọc địa hình, Xuất GeoJSON — bị `disabled` ở chế độ mẫu trống; có thể làm lại trên DEM 2023 hiện có.
- Bảng địa hình trong trang Giới thiệu (`rows`, nút "Xem 3D ▸" theo từng năm) — tạo ra nhưng không chèn vào trang.
- `REP` (kết quả thiết kế p1/p02/pmf) trong mô phỏng lũ — khai báo nhưng không hiển thị.
- Nút chọn bảng Z~F~V cho mô phỏng lũ (`#flSrc`) — có xử lý sự kiện nhưng không có markup → luôn dùng **z14**.
- Bản đồ nhiệt nhiều năm `#mnHeat` + thang màu `#mnScale` — có mã, thiếu phần tử.
- Cổng hạ du `#v-hadu` — có màn, không có mục menu.
- Lưới 9 camera dựng từ mô hình (`#cgModal`, ghi rõ "mô phỏng, chưa nối camera thật") và Thời điểm trong ngày/Chụp 4K của màn địa hình cũ — thuộc nhánh cũ, khung `#v-antoan .card` bị ẩn toàn bộ.

**Ghi chú `.note` bị ẩn có chủ đích (v0.9):** quy tắc `p.note, div.note, ul.note {display:none!important}` ẩn mọi đoạn mô tả nhỏ, gồm cả danh sách **"Hệ thống không làm"** ở trang Dữ liệu, nguồn sổ đo mực nước, ghi chú thang màu, "Mặt nước giữ trong lòng hồ đến +45,30 m", gợi ý "Nhấp lên địa hình để đọc cao độ". Bản mới nên đưa các nội dung này vào nút ⓘ / tooltip (không mất thông tin, giao diện vẫn gọn).

---

## 6. Lỗi và điểm yếu quan sát được (bản mới phải khắc phục)

1. `#mtDrawer` (Sổ mâu thuẫn) và `#cgModal` **không có CSS** → mở ra hiện thô ở cuối trang.
2. Danh sách "Hệ thống không làm" bị ẩn bởi quy tắc `.note` (mục 5).
3. Sidebar `position:fixed` nhưng nền chỉ cao bằng khung nhìn; khi chụp toàn trang để lộ khoảng trắng.
4. Mobile (< 900 px): menu thành các nút xuống dòng lộn xộn; khung 3D/biểu đồ không có bố cục riêng.
5. `setPixelRatio(devicePixelRatio)` không giới hạn → máy DPR 3 rất nặng.
6. Mỗi lần đổi năm địa hình lại thêm `keydown`/`resize` listener vào `document`/`window` mà không gỡ → rò rỉ, xử lý lặp.
7. Loang mặt nước (tới 2,3 triệu ô) chạy trên luồng chính, chỉ trễ 40 ms → giật khi kéo thanh trượt.
8. Biểu tượng menu dùng ký tự Unicode (ⓘ ◈ ◷ ☰ ⚠) — hiển thị khác nhau giữa máy.
9. Không có trạng thái tải có tiến độ; không có xử lý khi thiếu WebGL/DecompressionStream (chỉ một ghi chú ở nhánh cũ).
10. Các con số ở mô-đun khác nhau dùng hằng số riêng → dễ lệch (mục 7).

---

## 7. Điểm số liệu cần chủ dự án xác nhận — KHÔNG TỰ SỬA

| ID | Vấn đề | Vị trí / giá trị | Kiểm chứng |
|---|---|---|---|
| D1 | **MNDGC hai giá trị** | 43,26 (Giới thiệu, Z~F~V, REP P = 1 %) và 43,30 (đường tham chiếu biểu đồ mực nước, chế độ toàn chuỗi) | — |
| D2 | **Hệ số lưu lượng tràn m hai giá trị** | 0,385 (mô phỏng lũ) và 0,387 (nước chảy qua tràn 3D; ghi chú nói đã hiệu chỉnh khớp 216,5 và 273,1 m³/s) | B = 40 m: H = 2,16 → m = 0,385 cho **216,55**; 0,387 cho **217,67** m³/s. H = 2,52 → 272,88 và 274,30 m³/s. Tức **0,385 mới khớp hồ sơ**; ghi chú của 0,387 chưa đúng |
| D3 | Dung tích ở MNDBT có 4 con số theo 4 nguồn | Wtb 11,01 (Giới thiệu); Z~F~V 2023: 10,1827; DEM 2023 loang nước: 10,60; DEM 2026: 10,52 triệu m³ | 11,01 ≈ Z~F~V **2014** tại 41,10 (11,0078). Wc 0,34 ≈ Z~F~V 2014 tại 26,50 (0,3406); "hiện trạng còn 0,26" ≈ Z~F~V 2023 tại 26,50 (0,2592). Không sai, nhưng **mỗi chỗ hiển thị phải ghi rõ nguồn/phương pháp** |
| D4 | Mô phỏng lũ cố định Z~F~V **2014**, màn Z~F~V mặc định **2023**, không ghi chú | | Nếu dùng z23: P = 1 % cho Zmax 43,41 / Qxả 238,9 thay vì 43,27 / 217,4 |
| D5 | Kết quả mô phỏng so với hồ sơ thiết kế | P = 1 %: 43,27 m / 217,4 m³/s (TK 43,26 / 216,5); P = 0,2 %: 43,63 / 274,0 (TK 43,62 / 273,1); PMF: 44,99 / 523,1 (TK 44,87 / 499,8) | chênh nhỏ; có thể hiển thị bảng "Mô hình ↔ Thiết kế" dùng `REP` có sẵn — cần đồng ý |
| D6 | **10 điểm nhảy 1 ngày bất thường** trong sổ mực nước | 28/04/1991 30,45; 29/12/1996 31,21; 03/06/2000 31,15; 23/06/2001 39,96; 02/06/2002 37,61; 07/06/2003 39,79; 25/06/2007 38,64; 18/12/2008 44,37; **01/01/2010 44,43**; **01/12/2010 44,43** (m) | Hai ngày kề hai bên chênh < 0,3 m. KPI "Cao nhất 1990–2025 = 44,43 (01/01/2010)" và "Lớn nhất = 44,43 năm 2010" ở màn so sánh **đến từ các điểm này** — chỉ cách đỉnh đập 0,27 m. Danh sách đầy đủ: `golden.mucnuoc.nghi_van_1_ngay` |
| D7 | Địa danh hành chính | "xã Hòa Liên, huyện Hòa Vang"; "Xã Hòa Liên & Hòa Ninh, H. Hòa Vang" | Từ 01/7/2025 đã sắp xếp lại đơn vị hành chính (bỏ cấp huyện) — chủ dự án cập nhật qua trang quản trị nếu cần |
| D8 | "Mức trưởng thành — Hiện tại: chưa có dữ liệu (mức 0)" | văn bản của chế độ mẫu trống | trong khi trang đã có hình học + số liệu đo |
| D9 | `cao_trinh_tran = 45,3` trong dữ liệu địa hình | dễ nhầm với ngưỡng tràn 41,10 | đặt tên hiển thị "giới hạn giữ nước trong lòng hồ khi loang" |
| D10 | BIM: `z_nguong = 41,005` (hình học ngưỡng trong Revit) khác `nguong = 41,10` | Q tính theo 41,10; mặt nước vẽ hạ 0,095 m cho khớp hình | giữ nguyên |
| D11 | "Năm xây dựng 1981–1983" và đoạn văn "xây dựng từ năm 1981, đưa vào khai thác năm 1985" | | không mâu thuẫn, xác nhận câu chữ |

---

## 8. Giá trị đối chiếu (golden) — trích từ `reference/golden/golden-values.json`

**Loang mặt nước (F km², W triệu m³):**

| Bộ | Z | F | W |
|---|---|---|---|
| 2026 | 37,15 (lúc bay) | 0,97192 | 6,0002 |
| 2026 | 41,10 | 1,259504 | 10,5208 |
| 2023 | 37,46 (lúc bay) | 1,004656 | 6,3222 |
| 2023 | 41,10 | 1,301976 | 10,6046 |
| 2025 | 41,10 | 0,672572 | 6,8853 (bộ 2025 chỉ phủ nửa Bắc hồ) |

**Mô phỏng lũ với bảng z14 (mặc định):**

| Trận | Qđến max (m³/s) @ giờ | Qxả max | Zmax @ giờ | Z cuối |
|---|---|---|---|---|
| P = 1 % | 537,378 @ 4,483 | 217,382 | 43,266 @ 6,300 | 42,758 |
| P = 0,2 % | 664,700 @ 4,350 | 274,028 | 43,627 @ 6,100 | 43,017 |
| PMF | 1184,100 @ 4,050 | 523,100 | 44,989 @ 5,642 | 43,891 |
| Điển hình 1999 | 313,630 @ 8,000 | 166,880 | 42,916 @ 10,617 | 42,218 |
| P = 10 % | 340,096 @ 4,858 | 132,285 | 42,655 @ 6,858 | 42,325 |

**Z~F~V:** z14 @ 41,10 → F 1,4396 / V 11,0078; z23 @ 41,10 → F 1,2641 / V 10,1827; z14 @ 26,50 → V 0,3406; z23 @ 26,50 → V 0,2592.

**Q qua tràn (cảnh BIM, m = 0,387):** Z 42,00 → 58,54; 43,26 → 217,67; 43,62 → 274,30; 44,70 → 468,35 m³/s.

**Mực nước:** 36 năm, 12 326 ngày có số liệu, 823 ngày thiếu; năm thiếu nhiều: 2017, 2019, 2020, 2021, 2025.

So sánh số thực: dùng sai số tuyệt đối ≤ 1e-9 cho mảng tính lại bằng cùng thuật toán; với số đã làm tròn để hiển thị thì chuỗi phải trùng ký tự.
