/**
 * topbar.tsx — thanh trên cùng mảnh (48 px): nút mở menu (mobile), tên trang, tên hồ,
 * chuyển nhanh trong nhóm Công trình, nút sáng/tối, nút toàn màn hình, nút Trình chiếu.
 *
 * Mọi nhãn lấy từ `content/site.json` + `content/ui.json`.
 */
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { Moon, Sun, Maximize, Minimize, Play, Projector, Menu as MenuIcon } from 'lucide-react';
import { useApp } from '../app/app-ctx.ts';
import { useTheme } from '../state/theme.ts';
import { useUi } from '../state/ui.ts';
import { useTrinhChieu } from '../state/trinh-chieu.ts';
import { MAN, MAN_MAP } from '../app/routes.ts';

function useFullscreen() {
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const on = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* trình duyệt từ chối — bỏ qua */
    }
  };
  return { fs, toggle };
}

export function TopBar() {
  const { site, ui } = useApp();
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggleTheme);
  const projector = useTheme((s) => s.projector);
  const toggleDrawer = useUi((s) => s.toggleDrawer);
  const loc = useLocation();
  const { fs, toggle: toggleFullscreen } = useFullscreen();

  const id = loc.pathname.replace(/^\//, '');
  const cur = MAN_MAP.get(id);
  const group = cur?.nhom;
  const groupItems = group ? MAN.filter((m) => m.nhom === group) : [];

  return (
    <header className="tb" role="banner">
      <button type="button" className="btn ghost tb-menu" onClick={toggleDrawer} aria-label={ui.chung.mo_menu}>
        <MenuIcon size={20} aria-hidden />
      </button>

      <span className="tb-title">{cur?.ten ?? site.ten}</span>
      <span className="tb-sub">{site.ten_ho}</span>

      {groupItems.length > 1 && (
        <nav className="seg tb-seg" aria-label="Chuyển nhanh">
          {groupItems.map((m) => (
            <NavLink
              key={m.id}
              to={`/${m.id}`}
              className={({ isActive }) => `btn sm${isActive ? ' on' : ''}`}
              aria-current={m.id === id ? 'page' : undefined}
            >
              {m.ten}
            </NavLink>
          ))}
        </nav>
      )}

      <div className="tb-right">
        <button
          type="button"
          className="btn ghost tb-icon"
          onClick={toggleTheme}
          aria-label={ui.chung.doi_chu_de}
          title={theme === 'dark' ? ui.chung.sang : ui.chung.toi}
        >
          {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
        <button
          type="button"
          className="btn ghost tb-icon"
          onClick={toggleFullscreen}
          aria-label={fs ? ui.chung.thoat_toan_man_hinh : ui.chung.toan_man_hinh}
          title={fs ? ui.chung.thoat_toan_man_hinh : ui.chung.toan_man_hinh}
        >
          {fs ? <Minimize size={18} aria-hidden /> : <Maximize size={18} aria-hidden />}
        </button>
        <button
          type="button"
          className="btn ghost tb-icon"
          onClick={() => useTheme.getState().toggleProjector()}
          aria-label={projector ? ui.trinh_chieu.may_chieu_tat : ui.trinh_chieu.may_chieu_bat}
          aria-pressed={projector}
          title={projector ? ui.trinh_chieu.may_chieu_tat : ui.trinh_chieu.may_chieu_bat}
        >
          <Projector size={18} aria-hidden />
        </button>
        <button
          type="button"
          className="btn sm tb-play"
          onClick={() => useTrinhChieu.getState().batDau()}
          aria-keyshortcuts="P"
          title={ui.chung.trinh_chieu}
        >
          <Play size={15} aria-hidden />
          <span>{ui.chung.trinh_chieu}</span>
        </button>
      </div>
    </header>
  );
}
