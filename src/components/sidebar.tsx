/**
 * sidebar.tsx — thanh điều hướng trái (CLAUDE.md §7).
 *
 * - ≥ 1024 px: cột cố định.
 * - < 1024 px: ngăn kéo (đóng/mở bằng nút top bar), có lớp phủ, Esc đóng, khoá cuộn nền.
 * - Nhóm mục như bản gốc: Tổng quan / Giám sát / Dữ liệu; mục cha "Công trình" và "Điều hành"
 *   nhớ mục con cuối (bản gốc `_ctLast`).
 * - Mọi chữ lấy từ `content/site.json`; icon lucide-react, không dùng ký tự Unicode.
 */
import { useEffect } from 'react';
import * as Icons from 'lucide-react';
import { NavLink } from 'react-router';
import { useApp } from '../app/app-ctx.ts';
import { useContentMany } from '../content/useContentMany.ts';
import { dataUrl } from '../content/content-registry.ts';
import { useUi } from '../state/ui.ts';
import { CleanLink } from './site-link.tsx';
import type { NhomMenuT, MucMenuT } from '@shared/primitives.ts';

/**
 * Bảng icon TĨNH ở mức module. Không tra bằng hàm trả về component trong lúc render
 * (React coi đó là tạo component mới mỗi lần render → mất state, và lint chặn đúng).
 */
const ICONS = {
  Info: Icons.Info,
  Layers: Icons.Layers,
  Map: Icons.Map,
  Mountain: Icons.Mountain,
  Box: Icons.Box,
  Gauge: Icons.Gauge,
  Waves: Icons.Waves,
  TrendingUp: Icons.TrendingUp,
  Table: Icons.Table,
  AlertTriangle: Icons.AlertTriangle,
  Circle: Icons.Circle,
} as const;

type IconName = keyof typeof ICONS;

/** Component ổn định khai báo ở mức module — nhận tên icon qua prop, không tạo component lúc render. */
function IconByName({ name, size = 16 }: { name: string; size?: number }) {
  const C = ICONS[name as IconName] ?? ICONS.Circle;
  return <C size={size} strokeWidth={1.9} aria-hidden />;
}

function Muc({ m, depth, soMauThuan }: { m: MucMenuT; depth: number; soMauThuan: number }) {
  const ui = useUi();
  const hasChildren = m.con.length > 0;
  const last = ui.lastChild[m.id];
  const setMt = useUi((s) => s.setMt);

  /* Sổ mâu thuẫn mở NGĂN KÉO tại chỗ (bản gốc `#mtDrawer`) thay vì đổi màn. */
  if (m.id === 'so-mau-thuan') {
    return (
      <li>
        <button
          type="button"
          className="sb-link sb-link-btn"
          onClick={() => {
            setMt(true);
            ui.setDrawer(false);
          }}
          aria-haspopup="dialog"
        >
          {depth === 0 && <IconByName name={m.icon} />}
          <span>{m.nhan}</span>
          <span className="sb-dem" aria-hidden>
            {soMauThuan}
          </span>
        </button>
      </li>
    );
  }

  return (
    <li>
      <NavLink
        to={`/${m.duong_dan}`}
        className={({ isActive }) => `sb-link${isActive ? ' on' : ''}`}
        style={depth > 0 ? { paddingLeft: '1.9rem' } : undefined}
        onClick={() => ui.setDrawer(false)}
        aria-haspopup={hasChildren || undefined}
        title={hasChildren ? `Mở mục con cuối: ${last ?? m.duong_dan}` : undefined}
      >
        {depth === 0 && <IconByName name={m.icon} />}
        <span>{m.nhan}</span>
      </NavLink>
      {hasChildren && (
        <ul className="sb-sub">
          {m.con.map((c) => (
            <Muc key={c.id} m={c} depth={depth + 1} soMauThuan={soMauThuan} />
          ))}
        </ul>
      )}
      {hasChildren && last && last !== m.duong_dan && (
        <NavLink
          to={`/${last}`}
          className="sb-child-memory"
          onClick={() => ui.setDrawer(false)}
          aria-label={`Mở lại mục con đã xem: ${last}`}
        >
          Mục con đã xem
        </NavLink>
      )}
    </li>
  );
}

export function Sidebar() {
  const { site, ui } = useApp();
  const { data: smtData } = useContentMany(['so-mau-thuan'] as const);
  const soMauThuan = smtData?.['so-mau-thuan'].muc.length ?? 0;
  const drawerOpen = useUi((s) => s.drawerOpen);
  const setDrawer = useUi((s) => s.setDrawer);

  // Esc đóng ngăn kéo; khoá cuộn nền khi mở.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen, setDrawer]);

  return (
    <>
      <div
        className={`sb-backdrop${drawerOpen ? ' on' : ''}`}
        onClick={() => setDrawer(false)}
        aria-hidden
      />
      <aside className={`sb${drawerOpen ? ' open' : ''}`} aria-label="Điều hướng chính">
        <div className="sb-head">
          <CleanLink href={site.logo.lien_ket.url} className="sb-logo" blank={site.logo.lien_ket._blank}>
            <img src={dataUrl(site.logo.duong_dan)} alt={site.logo.alt} width={34} height={34} />
          </CleanLink>
          <div className="sb-title">
            <b>{site.ten}</b>
            <span>{site.ten_en}</span>
          </div>
          <button
            type="button"
            className="btn ghost sm sb-close"
            onClick={() => setDrawer(false)}
            aria-label={ui.chung.dong_menu}
          >
            <Icons.X size={18} aria-hidden />
          </button>
        </div>

        <nav className="sb-nav" aria-label="Menu chính">
          {site.menu.map((nhom: NhomMenuT) => (
            <div key={nhom.tieu_de} className="sb-group">
              <h2 className="sb-gh">{nhom.tieu_de}</h2>
              <ul>
                {nhom.muc.filter((m) => !m.an).map((m) => (
                  <Muc key={m.id} m={m} depth={0} soMauThuan={soMauThuan} />
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sb-foot">{site.ten_en} · v{site.phien_ban}</div>
      </aside>
    </>
  );
}
