# HT-HydroTwin — Bản sao số song sinh hồ chứa nước Hòa Trung

Nền tảng web hỗ trợ ra quyết định vận hành hồ chứa, xây dựng trên hồ sơ kỹ thuật gốc
của hồ Hòa Trung (Đà Nẵng) và mô hình số địa hình UAV + BIM.

> **Ranh giới trách nhiệm.** Hệ thống là công cụ hỗ trợ ra quyết định (DSS).
> Hệ thống **không** tự động điều khiển cống/cửa van, **không** phát bản tin cảnh báo
> chính thức, và **không** thay thế quy trình vận hành đã được cấp có thẩm quyền phê duyệt.

---

## 1. Chạy dự án

```bash
npm install            # cài phụ thuộc
npm run dev            # chế độ phát triển → http://localhost:3000
```

Bản dựng production:

```bash
npm run build
npm run start          # http://localhost:3000
```

### Kiểm tra chất lượng

```bash
npm run typecheck      # tsc --noEmit — 0 lỗi
npm run lint           # ESLint — 0 lỗi, 0 cảnh báo
npm run test           # Vitest — 115 test
```

Kiểm tra bằng trình duyệt thật (cần Chrome/Edge và server đang chạy):

```bash
npm run start                    # cửa sổ 1
npm run check:runtime            # cửa sổ 2 — mọi route, desktop + mobile, lỗi console/WebGL
npm run check:flows              # luồng Admin, Trình diễn, tương tác 3D
```

`check:runtime` mở từng trang ở 1440×900 và 390×844, ghi lại lỗi console, cảnh báo
hydration, tài nguyên 404 và tràn ngang. `check:flows` đi hết luồng đăng nhập → sửa
nội dung → lưu → kiểm tra trang chính → khôi phục gốc → đăng xuất, rồi kiểm tra
Chế độ Trình diễn và 5 tab mặt cắt trên trang 3D.

---

## 2. Đăng nhập quản trị

| Trường | Giá trị mặc định |
|---|---|
| Đường dẫn | `/admin/login` |
| Tài khoản | `admin` |
| Mật khẩu | `HoaTrung@2026` |

Cấu hình nằm trong `.env.local` (xem `.env.example`):

```ini
ADMIN_USER=admin
ADMIN_PASSWORD=HoaTrung@2026
SESSION_SECRET=<chuỗi ngẫu nhiên 32 byte>
COOKIE_SECURE=0     # đặt =1 khi chạy sau HTTPS
```

> **Trước khi triển khai thật:** đổi `ADMIN_PASSWORD` và `SESSION_SECRET`.
> Sinh khoá mới: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

Phiên đăng nhập là cookie `httpOnly` ký HMAC-SHA256, hết hạn sau 8 giờ.
Middleware bảo vệ toàn bộ `/admin/*` (trừ trang đăng nhập).

---

## 3. Cấu trúc dữ liệu

Toàn bộ dữ liệu nằm trong `data/`, không cần cơ sở dữ liệu ngoài — chạy offline hoàn toàn.

| Tệp | Vai trò | Admin sửa? |
|---|---|---|
| `baseline-data.json` | Dữ liệu nhúng bóc nguyên trạng từ HTML gốc (kèm SHA-256) | **Không** (bất biến) |
| `recovered-parameters.json` | Thông số kỹ thuật phục dựng từ hồ sơ PDF, mỗi số có nguồn trang | Không (sửa qua script) |
| `monitoring-levels.json` | 13.150 ngày mực nước 07h00 (1990-01-01 → 2026-01-01) | Không (dữ liệu đã kiểm chứng) |
| `era5-rainfall.json` | Mưa ERA5 3 ngày lớn nhất mỗi năm, 36 năm | Không |
| `cms-content.json` | Nội dung đang hoạt động của website | **Có** |
| `cms-seed.json` | Bản chuẩn để khôi phục | Không (bất biến) |
| `decision-log.json` | Nhật ký người vận hành xác nhận (ghi qua API) | Chỉ thêm, qua trang Điều hành |

Ghi dữ liệu dùng **atomic write** (ghi tệp tạm rồi `rename`) và **validate zod** trước khi
ghi — dữ liệu hỏng không bao giờ vào được đĩa.

### Tái tạo dữ liệu từ nguồn gốc

```bash
npm run data:all     # bóc HTML + lấy ERA5 + sinh CMS seed
```

hoặc từng bước:

```bash
npm run extract      # HTML → data/baseline-data.json + public/twin-data/
npm run fetch:era5   # Open-Meteo Archive API → data/era5-rainfall.json
npm run seed:cms     # sinh cms-seed.json + cms-content.json
npm run parse:docs   # Excel → data/monitoring-levels.json (cần Python + xlrd)
```

---

## 4. Trình tự chuẩn bị cho buổi thuyết trình

### Trước buổi (có mạng)

```bash
npm install
npm run data:all
npm run build
npm run test
```

### Tại phòng thi (không cần mạng)

```bash
npm run start
```

Mở `http://localhost:3000`. Tất cả các trang đều hoạt động offline **trừ**:

- Nền bản đồ vệ tinh Esri trong WebGIS (ảnh trực giao UAV vẫn hiển thị)
- Chuỗi "Mưa dự báo Open-Meteo" trong trang Điều hành — giao diện sẽ báo rõ
  "không có kết nối" thay vì hiển thị số bịa

Font được `next/font` tải lúc build và phục vụ từ chính ứng dụng, nên không phụ thuộc
Google Fonts khi chạy. Toàn bộ tài nguyên 3D/UAV/BIM (≈ 23 MB) nằm trong `public/twin-data/`
và chỉ được tải khi mở `/twin-3d` hoặc `/webgis`.

### Kịch bản thuyết trình

Bấm nút **Trình diễn** trên thanh trên cùng. Chế độ này tự điều hướng qua 6 bước
với thanh chú thích kính ở đáy màn hình. Điều khiển bằng phím `←` `→` `Space`, thoát bằng `Esc`.

1. Tổng quan & hồ Hòa Trung
2. Địa hình UAV & Biến động 2023–2026
3. X-Ray & Mặt cắt BIM
4. Không gian Đa chiều 3D ↔ Vệ tinh
5. Mô phỏng lũ cực hạn & CAP 1.2
6. Minh bạch khoa học & Sổ mâu thuẫn

---

## 5. Các phân hệ

| Đường dẫn | Phân hệ | Nội dung chính |
|---|---|---|
| `/` | Giới thiệu & Hồ sơ | Hero toàn cảnh (ảnh trực giao UAV), 6 thẻ KPI động, trạm kiểm tra cao trình đập, 3 hạng mục đầu mối, kiến trúc 4 tầng |
| `/twin-3d` | Địa hình 3D & BIM | Địa hình UAV, mô hình Revit, mặt nước, hoạt ảnh lũ, 5 mặt cắt, lưới camera |
| `/webgis` | Bản đồ WebGIS | Ảnh trực giao, trục tim công trình, đo dài/diện tích/trắc dọc, xuất GeoJSON |
| `/dieu-hanh` | Điều hành & Kịch bản lũ | Kịch bản lũ/mưa, ma trận vận hành, chuỗi quan trắc, cân bằng nước, CAP 1.2 |
| `/so-sanh` | So sánh A/B | Hai kịch bản độc lập, chồng lớp đồ thị, bảng chênh lệch KPI |
| `/du-lieu` | Dữ liệu & Độ tin cậy | 9 thành phần, thông số chốt, tái lập kiểm chứng, bồi lắng, thư viện hồ sơ |
| `/portal` | Cổng thông tin hạ du | Giao diện công khai tối giản cho người dân |
| `/admin` | Quản trị | 7 nhóm nội dung, sao lưu/khôi phục |

---

## 6. Kiểm chứng mô hình

Engine thủy văn trong `src/lib/hydrology/` được chuyển từ động cơ JavaScript nhúng
trong file HTML gốc. Để bảo toàn khả năng đối chiếu:

- `legacy-engine.cjs` là bản **nguyên văn** bóc từ HTML gốc (kèm SHA-256).
- `hydrology.test.ts` so sánh từng giá trị giữa bản gốc và bản TypeScript.
- `deviation.test.ts` đo sai lệch tuyệt đối lớn nhất — hiện là **0.000e+0** — và có
  một phép thử đối chứng cố ý gây nhiễu để chứng minh bộ đo hoạt động đúng.

Ngoài ra, chạy engine với tham số phục dựng tái lập được số công bố trong báo cáo 2014:

| Kịch bản | Mô hình | Công bố | Lệch |
|---|---|---|---|
| Mực nước đỉnh lũ P=1% | 43,265 m | 43,34 m | −0,075 |
| Mực nước đỉnh lũ P=0,2% | 43,626 m | 43,64 m | −0,014 |
| Dung tích tại MNDBT | 11,0078 tr.m³ | 11,01 tr.m³ | −0,002 |

---

## 7. Những điểm cần biết khi bảo vệ

### Hai file HTML gốc là bản mẫu trống

Khối `<script id="core">` trong cả hai file HTML có toàn bộ thông số thủy văn là `null`
(`lv`, `zfv`, `lu`, `mn`, `p85`, `gis`). Công thức đầy đủ, nhưng **số liệu không có**.
Toàn bộ thông số trong hệ thống này được phục dựng từ 9 báo cáo PDF và 1 sổ Excel trong
`website/Du lieu Web/`, mỗi con số gắn tên tệp và số trang.

### Tám mâu thuẫn dữ liệu được ghi công khai

Mở **Sổ mâu thuẫn** từ bất kỳ trang nào. Ví dụ:

- **MT-01**: Bảng Z–F–V tại Z = 37 m in `F = 0,1057`, theo quy luật phải là `≈1,1057`.
  Giá trị gốc được giữ nguyên văn, không tự sửa.
- **MT-08**: Động cơ gốc chỉ mô hình một ngưỡng tràn. Hồ sơ ghi có **tràn sự cố**
  B = 47 m tại +42,50 m. Thiếu hạng mục này khiến PMF cho mực nước vượt đỉnh đập.

### Tuyến tim đập là dẫn xuất, không phải số liệu khảo sát

Trục tim trong 3D và WebGIS được suy từ hình học mô hình BIM bằng phân tích trục chính.
Chiều dài suy ra 916 m, xấp xỉ 870 m (BCATD) và 896,64 m (BCCT) trong hồ sơ — nhưng đây
là **dẫn xuất**, điều này được ghi rõ ngay trên giao diện.

---

## 8. Công nghệ

- Next.js 15 (App Router) · React 19 · TypeScript strict
- Tailwind CSS + CSS variables cho **Dark Command Mode** (mặc định) / **Light Auditorium Mode**
- Hiệu ứng: `framer-motion` + `gsap` (scroll) + Lenis-ready easing
- Three.js (địa hình 3D + BIM) · Leaflet (WebGIS)
- zod (validate) · Vitest (test)
- Font: Be Vietnam Pro (tiêu đề) · Inter (thân) · JetBrains Mono (số liệu kỹ thuật)

Ngôn ngữ thị giác mới — **"Spatial Hydro-Command Twin"** — được đặc tả đầy đủ trong
[`docs/DESIGN-SYSTEM-V2.md`](docs/DESIGN-SYSTEM-V2.md). Bảng kiểm kê tài nguyên 3D/UAV/BIM/WebGIS
nằm trong [`docs/ASSET-INVENTORY.md`](docs/ASSET-INVENTORY.md).

Biểu đồ kỹ thuật được vẽ bằng **SVG tự viết**, không phụ thuộc thư viện biểu đồ — để nét
sắc ở mọi tỉ lệ màn hình và tooltip đọc được số tới 0,01.

---

## 9. Cấu trúc thư mục

```text
.
├── data/                      # dữ liệu JSON (xem mục 3)
├── public/twin-data/          # tài nguyên nặng, fetch lazy khi vào 3D/GIS
│   ├── brand/tlu-logo.png     # logo Trường Đại học Thủy lợi (trích từ HTML gốc)
│   ├── terrain/               # 4 lưới DEM + mặt nạ + ảnh màu + nền WebGIS 2023
│   ├── bim/                   # lưới Revit + metadata + trục tim
│   └── orthophoto/            # ảnh trực giao UAV tổng thể
├── scripts/
│   ├── extract-legacy.mjs     # bóc HTML → data/ + public/twin-data/
│   ├── parse-docs.py          # bóc Excel → monitoring-levels.json
│   ├── fetch-era5.mjs         # lấy mưa ERA5 thật
│   └── seed-cms.mjs           # sinh nội dung CMS
├── src/
│   ├── app/                   # route (App Router)
│   ├── components/
│   │   ├── layout/            # Sidebar, Topbar, Sổ mâu thuẫn, Trình diễn
│   │   ├── overview/          # mặt cắt đập, tổng quan
│   │   ├── operations/        # điều hành lũ
│   │   ├── twin3d/            # engine Three.js + UI 3D
│   │   ├── webgis/            # Leaflet
│   │   ├── data-trust/        # dữ liệu & độ tin cậy
│   │   ├── admin/             # quản trị
│   │   ├── charts/            # biểu đồ SVG
│   │   └── ui/                # nguyên thuỷ giao diện
│   └── lib/
│       ├── hydrology/         # engine thủy văn + test đối chiếu
│       ├── data.ts            # nạp dữ liệu phía máy chủ
│       ├── store.ts           # đọc/ghi atomic + zod
│       ├── auth.ts            # phiên HMAC-SHA256
│       └── format.ts          # định dạng số kiểu Việt Nam
├── tests/                     # kiểm tra toàn vẹn dữ liệu
└── website/                   # [CHỈ ĐỌC] hồ sơ gốc
```

---

## 10. Ghi chú vận hành

- Mọi trang đọc CMS tại thời điểm request (`force-dynamic`), nên sửa trong Admin là
  hiện ngay, không cần build lại.
- Ghi tệp chỉ xảy ra trong `data/`; thư mục `website/` luôn ở chế độ chỉ đọc.
- Nhật ký quyết định giới hạn 500 bản ghi gần nhất.
- Khi triển khai thật: chạy sau reverse proxy HTTPS và đặt `COOKIE_SECURE=1`.
