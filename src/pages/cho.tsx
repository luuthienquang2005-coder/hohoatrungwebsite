/**
 * cho.tsx — trang chờ cho các màn chưa làm (giai đoạn 2–8).
 * Mọi chữ lấy từ `content/ui.json`; không bịa nội dung dữ kiện.
 */
import { Construction } from 'lucide-react';
import { useApp } from '../app/app-ctx.ts';
import { MAN_MAP } from '../app/routes.ts';
import { useLocation } from 'react-router';

export default function Cho() {
  const { ui } = useApp();
  const loc = useLocation();
  const id = loc.pathname.replace(/^\//, '');
  const man = MAN_MAP.get(id);
  return (
    <div className="page page-center">
      <div className="card empty-card">
        <Construction size={36} strokeWidth={1.5} aria-hidden className="empty-icon" />
        <h1>{ui.trang_chua_lam.tieu_de}</h1>
        {man && <p className="empty-man">{man.ten}</p>}
        <p className="note">{ui.trang_chua_lam.mo_ta}</p>
      </div>
    </div>
  );
}
