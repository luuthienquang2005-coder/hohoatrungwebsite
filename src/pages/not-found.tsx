/**
 * not-found.tsx — trang 404 thân thiện, chữ từ `content/ui.json`.
 */
import { NavLink } from 'react-router';
import { Compass } from 'lucide-react';
import { useApp } from '../app/app-ctx.ts';

export default function NotFound() {
  const { ui, site } = useApp();
  return (
    <div className="page page-center">
      <div className="card empty-card">
        <Compass size={36} strokeWidth={1.5} aria-hidden className="empty-icon" />
        <h1>{ui.trang_404.tieu_de}</h1>
        <p className="note">{ui.trang_404.mo_ta}</p>
        <NavLink className="btn" to={`/${site.trang_mac_dinh}`}>
          {ui.chung.quay_lai}
        </NavLink>
      </div>
    </div>
  );
}
