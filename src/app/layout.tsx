/**
 * layout.tsx — khung ứng dụng: sidebar + top bar + nội dung + chân trang.
 * Có "bỏ qua tới nội dung chính" cho bàn phím (CLAUDE.md §11).
 */
import { Outlet, useLocation } from 'react-router';
import { useEffect, useRef } from 'react';
import { Sidebar } from '../components/sidebar.tsx';
import { SoMauThuanNganKeo } from '../components/so-mau-thuan-ngan-keo.tsx';
import { ThuocMucNuoc } from '../components/thuoc-muc-nuoc.tsx';
import { TrinhChieuFrame } from '../components/trinh-chieu-frame.tsx';
import { TopBar } from '../components/topbar.tsx';
import { useApp } from './app-ctx.ts';
import { useUi } from '../state/ui.ts';

export function Layout() {
  const { site, ui } = useApp();
  const setView = useUi((s) => s.setView);
  const loc = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  // Đường dẫn đã xử lý lần trước. Khởi tạo bằng đường dẫn hiện tại để lần tải đầu
  // KHÔNG focus vào <main> (giữ phím Tab đầu tiên tới được "bỏ qua tới nội dung chính").
  // Dùng so sánh đường dẫn thay vì cờ "lần đầu" vì StrictMode chạy effect hai lần ở dev.
  const daXuLy = useRef(loc.pathname);

  useEffect(() => {
    const id = loc.pathname.replace(/^\//, '') || site.trang_mac_dinh;
    setView(id);
    const nhan = site.menu
      .flatMap((n) => n.muc)
      .flatMap((m) => [m, ...m.con])
      .find((m) => m.duong_dan === id)?.nhan;
    document.title = id === site.trang_mac_dinh ? site.tieu_de_tab : `${nhan ?? site.tieu_de_tab} · ${site.ten_en}`;
    window.scrollTo({ top: 0 });
    if (daXuLy.current === loc.pathname) return;
    daXuLy.current = loc.pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [loc.pathname, setView, site]);

  return (
    <div className="shell">
      <a className="skip-link" href="#noi-dung">
        {ui.a11y.bo_qua_noi_dung}
      </a>
      <Sidebar />
      <TopBar />
      <main id="noi-dung" className="main" tabIndex={-1} ref={mainRef}>
        {/* Đổi tham số tìm kiếm (`?bo=`, `?z=`, `?g=`, `?tod=`, …) = mở lại trang với trạng thái mới.
            Nhiều trang (3D, điều tiết, mô phỏng lũ) chỉ đọc tham số trong `useState` khởi tạo; nếu
            không remount, chuyển cảnh trình chiếu sẽ giữ nguyên trạng thái cũ của lần xem trước. */}
        <Outlet key={`${loc.pathname}${loc.search}`} />
      </main>
      <ThuocMucNuoc />
      <SoMauThuanNganKeo />
      <TrinhChieuFrame />
      <footer className="foot">
        <span>{site.chan_trang.dong_chinh}</span>
        {site.chan_trang.ghi_nguon.length > 0 && <span className="foot-src">{site.chan_trang.ghi_nguon.join(' · ')}</span>}
      </footer>
    </div>
  );
}
