# HT-HydroTwin v2 — Hợp đồng Design System "Spatial Hydro-Command Twin"

> Tài liệu này là **chuẩn bắt buộc** cho mọi thay đổi giao diện trong Đợt 1.
> Nguồn sự thật duy nhất: `src/app/globals.css` + `src/components/ui/primitives.tsx`.
> **KHÔNG sửa** hai file này khi làm phân hệ — chỉ dùng.

---

## 1. Bảng màu (đã định nghĩa bằng CSS variable)

| Biến | Dark Command (mặc định) | Light Auditorium | Dùng cho |
|---|---|---|---|
| `--canvas` | `#060b14` | `#ecf2f7` | nền trang |
| `--canvas-2` | `#0b1526` | `#e2ebf3` | nền gradient giữa |
| `--canvas-deep` | `#04080f` | `#dbe6f0` | nền canvas 3D/map |
| `--surface` | `rgba(12,21,36,.74)` | `rgba(255,255,255,.88)` | card kính |
| `--surface-solid` | `#0c1524` | `#ffffff` | panel đặc, tooltip |
| `--surface-2` | `rgba(9,16,28,.62)` | `rgba(247,251,254,.9)` | nền phụ |
| `--line` | `rgba(56,189,248,.16)` | `#d3dfea` | viền |
| `--line-strong` | `rgba(56,189,248,.32)` | `#aec4d6` | viền nhấn |
| `--line-soft` | `rgba(148,197,231,.1)` | `#e4ecf3` | đường kẻ bảng |
| `--ink` | `#e8f2f9` | `#0f172a` | chữ chính |
| `--muted` | `#9cb2c6` | `#475569` | chữ phụ |
| `--faint` | `#6b8197` | `#7c8ea3` | chữ mờ |
| `--accent` | `#06b6d4` | `#0284c7` | Hydro Cyan |
| `--accent-2` | `#38bdf8` | `#0e7490` | cyan sáng |
| `--accent-glow` | `rgba(56,189,248,.38)` | `rgba(2,132,199,.22)` | quầng phát sáng |
| `--ok` | `#10b981` | `#0f766e` | thực đo / an toàn |
| `--warn` | `#f59e0b` | `#b45309` | mô phỏng / cảnh báo |
| `--bad` | `#ef4444` | `#b91c1c` | nguy hiểm / PMF |
| `--hydro` | `#38bdf8` | `#0369a1` | mực nước |
| `--bim` | `#6366f1` | `#4f46e5` | lớp BIM / đa chiều |

Màu nền/chữ **luôn** dùng `var(--…)`, không hard-code hex trong component
(ngoại lệ: gradient trong `<defs>` SVG cần mã hex cụ thể vì không resolve var trong một số trình duyệt — dùng hex tương ứng bảng trên).

## 2. Lớp tiện ích CSS (từ globals.css)

- `.card` — panel kính: `--surface`, blur 20px, viền `--line`, radius 12px, hover sáng viền.
- `.hud` — panel HUD đậm (dùng cho cụm công cụ nổi, pill telemetry, banner trình diễn).
- `.glass`, `.glass-strong`, `.glow-edge` (viền gradient động), `.surface`.
- `.chip`, `.chip-ok|warn|bad|info|neutral|bim`.
- `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-sm`, `.btn-command` (viền chuyển sắc).
- `.field`, `.input`, `.select`, `.tbl`, `.scroll`, `.num`, `.mono-label`, `.tiny`, `.muted`, `.faint`.
- `.grid-lines`, `.contour-bg`, `.pulse-ring`, `.scan-line`, `.flow-dash`, `.float-slow`, `.glow-breathe`, `.wave-shift`, `.spin`.
- Responsive: `.hero-grid`, `.ops-grid`, `.gis-grid`, `.admin-grid`, `.two-grid`, `.three-grid`, `.four-grid`
  (tự về 1 cột < 980px).

## 3. Component nguyên thuỷ (`@/components/ui/primitives`)

```tsx
import {
  Chip, TrustChip, Card, Metric, KpiTile, Section, Note, Tabs, KV, Empty, HudDock, StatusDot,
  type Tone, // "ok" | "warn" | "bad" | "info" | "neutral" | "bim"
} from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
```

- `<Card title subtitle actions glow hud padding>` — panel kính.
- `<KpiTile label value unit note tone icon delay />` — thẻ KPI có dải màu trên đỉnh.
- `<Metric label value unit note tone size="sm|md|lg|xl" icon />` — số liệu đơn.
- `<Section eyebrow title lead actions id>` — tiêu đề phân mục có gạch cyan.
- `<Note tone="info|ok|warn|bad" label>` — khối ghi chú viền trái.
- `<Tabs value onChange options={[{value,label,icon}]} size="sm|md" />`.
- `<HudDock title icon defaultOpen width>` — `<details>` kính thu/mở cho cụm công cụ nổi.
- `<StatusDot tone pulse size />`.
- `<AnimatedNumber value format={(v)=>fmt(v,2)} />` — số chạy mượt.

## 4. Bố cục & điều hướng

- `AppShell` lo toàn bộ khung: `Sidebar` (248px ↔ 72px rail) + `Topbar` (56px) + `main`.
- `/twin-3d` và `/webgis` được **full-bleed**: `main` không padding; chiều cao khả dụng
  `calc(100vh - 56px - 0)`. Các trang khác maxWidth 1480 px, padding 20px 22px.
- **Không** tự tạo topbar/sidebar riêng. **Không** đặt `position: fixed` toàn trang trừ HUD.
- Trạng thái dùng chung qua `useApp()`: `waterLevel/setWaterLevel`, `levels`, `latest`,
  `terrainYear/setTerrainYear` ("2023"|"2025"|"2026"), `conflicts/setConflictOpen`,
  `presenting/startPresentation/exitPresentation/steps/step/goStep`, `toast/showToast`.

## 5. Typography & số liệu

- Tiêu đề: `Be Vietnam Pro` (var `--font-display`), weight 600–700, `letter-spacing: -0.02…-0.035em`.
- Thân: `Inter` (var `--font-body`).
- **Mọi số kỹ thuật** bọc `.num` (JetBrains Mono + tabular-nums).
- Định dạng số **luôn** qua `@/lib/format`: `fmt(v, dp)` → `41,10`; `fmtSigned` → `+41,10`;
  `fmtInt`, `fmtDateISO`, `fmtDelta`, `fmtAxis`. Không tự `.toFixed()` trong JSX.

## 6. Chuyển động

- `framer-motion` cho vào/ra & stagger: `initial={{opacity:0,y:12}}`,
  `transition={{duration:.45,ease:[0.22,1,0.36,1]}}`, delay theo index `0.05 + i*0.06`.
- `whileInView` + `viewport={{once:true, margin:"-40px"}}` cho section dài.
- Chuyển trang đã do `AppShell` xử lý (0,25 s) — **không** bọc thêm AnimatePresence ở page.
- `gsap` (đã cài) chỉ dùng cho hiệu ứng scroll phức tạp trong 1 component và **phải** dọn dẹp
  trong `useEffect` return (`ScrollTrigger.getAll().forEach(t=>t.kill())`).
- Tôn trọng `prefers-reduced-motion` (globals.css đã tắt animation toàn cục; đừng dựa vào animation để hiển thị nội dung).

## 7. Quy tắc số liệu & trung thực khoa học (BẤT KHẢ XÂM PHẠM)

1. **Không sửa** `src/lib/hydrology/**` — 115 test phải PASS, sai lệch = 0.
2. Giữ nguyên 8 mục `MT-01`…`MT-08` trong `data/cms-content.json` (`conflicts`).
3. Không bịa số. Nếu thiếu dữ liệu → hiện "—" hoặc `<Empty>`.
4. Nhãn độ tin cậy: `Thật` / `Một phần` / `Minh họa` / `Chưa có` qua `<TrustChip>`.
5. CAP 1.2 luôn `status=Exercise`, `severity=Unknown`; không tự đặt cấp báo động.
6. Hệ thống **không** tự điều khiển cống/cửa van. Mọi nhãn "mô phỏng" phải hiện rõ.

## 8. Tài nguyên tĩnh (đã chuyển sang `public/twin-data/`)

```
/twin-data/terrain/index.json           # chỉ số 4 lưới
/twin-data/terrain/{id}.z.i16le.bin     # 2023 | 2025 | 2026 | dap2026
/twin-data/terrain/{id}.ho.bin          # mặt nạ hồ
/twin-data/terrain/{id}.src.u8.bin      # nguồn ô
/twin-data/terrain/{id}.rgb.jpg         # ảnh trực giao theo lưới
/twin-data/bim/meta.json                # C, q, meshes, els, nhom, flow
/twin-data/bim/Tong_the_CT.mesh.i16le.bin
/twin-data/bim/axes.json                # tim đập/cống/tràn/nql (VN-2000)
/twin-data/orthophoto/toan_canh.webp    # ảnh trực giao tổng thể (hero + 3D)
/twin-data/brand/tlu-logo.png
```
Mọi `fetch` dùng `cache: "force-cache"` và **lazy** (chỉ khi vào trang 3D/GIS).

## 9. Kiểm định bắt buộc trước khi bàn giao

```bash
npx tsc --noEmit     # 0 lỗi
npm run test         # 115/115 PASS
npm run build        # thành công, không lỗi SSR/Hydration
```

## 10. Next.js 15 — bẫy đã biết

- `export const dynamic = "force-dynamic"` phải đặt ở **từng page** đọc CMS (không chỉ layout).
- Server Component **không** dùng được `next/dynamic` với `ssr:false` → phải có wrapper `"use client"`.
- Three.js/Leaflet chỉ import trong client component; dọn dẹp renderer/listener khi unmount.
- Leaflet CSS import **trong** client component: `import "leaflet/dist/leaflet.css"`.
