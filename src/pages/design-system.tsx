import { Coffee } from 'lucide-react';

/**
 * dv.tsx — trang thử thiết kế `#/_ds`, CHỈ có ở môi trường phát triển.
 * Hiển thị: bảng màu 3 chế độ, thang chữ, chuỗi dấu tiếng Việt ở mọi độ đậm (kiểm glyph),
 * nút, ô nhập, thanh trượt, tab, tooltip, bảng thông số kiểu khung tên bản vẽ.
 */
import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import * as Tooltip from '@radix-ui/react-tooltip';
import * as Slider from '@radix-ui/react-slider';
import { useTheme } from '../state/theme.ts';

const TOKENS = [
  ['--bg', 'nền'],
  ['--surface', 'bề mặt'],
  ['--surface-2', 'bề mặt 2'],
  ['--line', 'đường kẻ'],
  ['--ink', 'chữ'],
  ['--ink-2', 'chữ phụ'],
  ['--ink-3', 'chữ mờ'],
  ['--accent', 'nhấn (nước)'],
  ['--earth', 'đất/công trình'],
  ['--c-tuong', 'tường chắn sóng'],
  ['--c-dinh', 'đỉnh đập'],
  ['--c-mndgc', 'MNDGC'],
  ['--c-mndbt', 'MNDBT'],
  ['--c-mnc', 'MNC'],
  ['--c-qden', 'Q đến'],
  ['--c-qxa', 'Q xả'],
  ['--c-zho', 'Z hồ'],
];

const GLYPHS = 'Ầ Ẫ Ậ Ẳ Ặ Ễ Ệ Ố Ộ Ờ Ỡ Ợ Ứ Ự Ử Ữ Ỳ Ỵ Ỷ Ỹ Đ đ ₫ ³ ² ⁶ ‰ ° ± … · „ “ »';

const WEIGHTS = [
  [400, '400 · thường'],
  [500, '500 · vừa'],
  [600, '600 · bán đậm'],
  [700, '700 · đậm'],
] as const;

export default function DesignSystem() {
  const theme = useTheme((s) => s.theme);
  const projector = useTheme((s) => s.projector);
  const [slider, setSlider] = useState([41.1]);
  const [text, setText] = useState('Hồ chứa nước Hòa Trung');

  const label = `chủ đề ${theme === 'dark' ? 'tối' : 'sáng'}${projector ? ' · máy chiếu' : ''}`;

  return (
    <div className="page">
      <h1>Hệ thiết kế</h1>
      <p className="note">
        Trang thử chỉ có ở môi trường phát triển. Đang xem <b>{label}</b>. Đổi bằng nút sáng/tối và
        công tắc máy chiếu trên thanh trên.
      </p>

      <h2>Bảng màu</h2>
      <div className="ds-grid">
        {TOKENS.map(([token, name]) => (
          <div className="swatch" key={token}>
            <i style={{ background: `var(${token})` }} />
            <b style={{ fontSize: 'var(--fs-1)' }}>{name}</b>
            <code>{token}</code>
          </div>
        ))}
      </div>

      <h2>Thang chữ</h2>
      <div className="card">
        <p style={{ fontSize: 'var(--fs-8)', fontFamily: 'var(--font-display)', margin: 0 }}>Hồ Hòa Trung 41,10 m</p>
        <p style={{ fontSize: 'var(--fs-7)', fontFamily: 'var(--font-display)', margin: 0 }}>Z~F~V lòng hồ</p>
        <p style={{ fontSize: 'var(--fs-6)', margin: 0 }}>Điều tiết hồ và mô phỏng lũ</p>
        <p style={{ fontSize: 'var(--fs-5)', margin: 0 }}>Mực nước thực đo của hồ 1990–2025</p>
        <p style={{ fontSize: 'var(--fs-4)', margin: 0 }}>Dung tích hữu ích 10,67 triệu m³</p>
        <p style={{ fontSize: 'var(--fs-3)', margin: 0 }}>Nội dung đoạn văn cấp 3 — 16 px.</p>
        <p style={{ fontSize: 'var(--fs-2)', margin: 0 }}>Nội dung cấp 2 — 14 px, dùng cho phần lớn giao diện.</p>
        <p style={{ fontSize: 'var(--fs-1)', margin: 0 }}>Nội dung cấp 1 — 13 px, ghi chú bảng.</p>
        <p style={{ fontSize: 'var(--fs-0)', margin: 0 }}>Nội dung cấp 0 — 12 px, nhãn nhỏ.</p>
      </div>

      <h2>Kiểm glyph dấu tiếng Việt ở mọi độ đậm</h2>
      <div className="card">
        {WEIGHTS.map(([w, name]) => (
          <div key={w} style={{ marginBottom: 'var(--sp-3)' }}>
            <div className="note">{name}</div>
            <div className="glyph-line" style={{ fontWeight: w }}>
              {GLYPHS}
            </div>
          </div>
        ))}
        <div className="note">Tiêu đề (Barlow Semi Condensed)</div>
        <div className="glyph-line display" style={{ fontWeight: 600 }}>
          {GLYPHS}
        </div>
        <div className="note">Số & tọa độ (JetBrains Mono)</div>
        <div className="glyph-line mono">
          1778467,00 · 532922,00 · 41,10 · 43,26 · 216,50 · 273,10 · 1981–1983
        </div>
      </div>

      <h2>Thành phần</h2>
      <div className="ds-grid">
        <div className="card">
          <h3>Nút</h3>
          <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
            <button className="btn">Nút thường</button>
            <button className="btn on">Đang chọn</button>
            <button className="btn" disabled>
              Vô hiệu
            </button>
            <button className="btn sm">Nút nhỏ</button>
          </div>
          <h3 style={{ marginTop: 'var(--sp-4)' }}>Nhóm phân đoạn</h3>
          <div className="seg">
            <button className="btn sm on">Theo năm</button>
            <button className="btn sm">Toàn chuỗi</button>
            <button className="btn sm">So sánh</button>
          </div>
        </div>

        <div className="card">
          <h3>Ô nhập</h3>
          <label style={{ display: 'grid', gap: 'var(--sp-1)' }}>
            <span className="note">Tên công trình</span>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              style={{
                padding: '0.45rem 0.6rem',
                border: '1px solid var(--line-strong)',
                borderRadius: 'var(--r-2)',
                background: 'var(--surface)',
                color: 'var(--ink)',
                font: 'inherit',
              }}
            />
          </label>
          <h3 style={{ marginTop: 'var(--sp-4)' }}>Thanh trượt mực nước</h3>
          <Slider.Root
            value={slider}
            onValueChange={setSlider}
            min={22}
            max={45.6}
            step={0.01}
            style={{ display: 'flex', alignItems: 'center', height: 22, position: 'relative' }}
          >
            <Slider.Track style={{ background: 'var(--line)', height: 4, flex: 1, borderRadius: 3 }}>
              <Slider.Range style={{ background: 'var(--accent)', height: 4, borderRadius: 3 }} />
            </Slider.Track>
            <Slider.Thumb
              style={{
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: 'var(--accent)',
                border: '2px solid var(--surface)',
                display: 'block',
              }}
              aria-label="Mực nước hồ"
            />
          </Slider.Root>
          <div className="mono" style={{ marginTop: 'var(--sp-1)' }}>
            +{slider[0]!.toFixed(2).replace('.', ',')} m
          </div>
        </div>

        <div className="card">
          <h3>Tab</h3>
          <Tabs.Root defaultValue="uav">
            <Tabs.List className="seg">
              <Tabs.Trigger className="btn sm" value="uav">
                Ảnh UAV 2026
              </Tabs.Trigger>
              <Tabs.Trigger className="btn sm" value="vt">
                Vị trí trên ảnh vệ tinh
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="uav" style={{ paddingTop: 'var(--sp-2)' }}>
              Ảnh trực giao UAV.
            </Tabs.Content>
            <Tabs.Content value="vt" style={{ paddingTop: 'var(--sp-2)' }}>
              Vị trí trên ảnh vệ tinh.
            </Tabs.Content>
          </Tabs.Root>
        </div>

        <div className="card">
          <h3>Tooltip</h3>
          <Tooltip.Provider>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button className="btn">
                  <Coffee size={15} aria-hidden /> Rê để xem
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  sideOffset={6}
                  style={{
                    background: 'var(--surface)',
                    color: 'var(--ink)',
                    border: '1px solid var(--line-strong)',
                    borderRadius: 'var(--r-2)',
                    padding: '4px 8px',
                    fontSize: 'var(--fs-1)',
                    boxShadow: 'var(--shadow-2)',
                  }}
                >
                  Ghi chú `.note` của bản gốc đưa vào đây.
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        </div>
      </div>

      <h2>Bảng thông số kiểu khung tên bản vẽ</h2>
      <div className="card">
        <table className="spec-table">
          <thead>
            <tr>
              <th>Hạng mục</th>
              <th>Ký hiệu</th>
              <th className="n">Giá trị</th>
              <th>Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Chiều dài đỉnh đập</th>
              <td>Lđ</td>
              <td className="n">896,64 m</td>
              <td className="ghi-chu">Tuyến đập đất đồng chất</td>
            </tr>
            <tr>
              <th>Cao trình ngưỡng tràn</th>
              <td>Ztr</td>
              <td className="n">+41,10 m</td>
              <td className="ghi-chu">Kết cấu bê tông cốt thép</td>
            </tr>
            <tr>
              <th>Lưu lượng xả lũ thiết kế</th>
              <td>Qtk</td>
              <td className="n">216,50 m³/s</td>
              <td className="ghi-chu">Cột nước trên tràn Htr = 2,16 m</td>
            </tr>
          </tbody>
        </table>
        <div className="spec-strip" style={{ marginTop: 'var(--sp-4)' }}>
          <div>
            <span className="l">MNDBT</span>
            <b>
              +41,10 <small>m</small>
            </b>
          </div>
          <div>
            <span className="l">Dung tích toàn bộ</span>
            <b>
              11,01 <small>triệu m³</small>
            </b>
          </div>
          <div>
            <span className="l">Diện tích lưu vực</span>
            <b>
              16,50 <small>km²</small>
            </b>
          </div>
        </div>
      </div>
    </div>
  );
}
