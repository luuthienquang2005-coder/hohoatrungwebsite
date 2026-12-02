/**
 * so-mau-thuan-ngan-keo.tsx — ngăn kéo "Sổ mâu thuẫn dữ liệu" (`#mtDrawer` của bản gốc).
 *
 * Bản gốc là ngăn kéo trượt từ phải, mở bằng nút menu, nội dung đọc từ dữ liệu.
 * Bản mới dựng lại đúng dạng ngăn kéo, có nút đóng, Esc đóng, khoá cuộn nền, trả focus
 * về nút đã mở — theo đúng mẫu ngăn kéo menu ở `< 1024 px`.
 *
 * Nội dung: `content/so-mau-thuan.json`; bản gốc RỖNG nên chỉ hiện câu "chưa có mục nào"
 * (chính là `ghi_chu`). Chỉ thêm mục khi chủ dự án đồng ý (CLAUDE.md §4.2).
 */
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useContentMany } from '../content/useContentMany.ts';
import { useApp } from '../app/app-ctx.ts';
import { useUi } from '../state/ui.ts';
import '../styles/so-mau-thuan.css';

export function SoMauThuanNganKeo() {
  const { ui } = useApp();
  const mo = useUi((s) => s.mtOpen);
  const setMt = useUi((s) => s.setMt);
  const { data } = useContentMany(['so-mau-thuan'] as const);
  const hopRef = useRef<HTMLDivElement>(null);
  const nutDong = useRef<HTMLButtonElement>(null);
  const truoc = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mo) return;
    truoc.current = document.activeElement as HTMLElement | null;
    nutDong.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMt(false);
        return;
      }
      /* Bẫy focus trong ngăn kéo. */
      if (e.key !== 'Tab') return;
      const hop = hopRef.current;
      if (!hop) return;
      const ds = Array.from(hop.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]'));
      if (!ds.length) return;
      const dau = ds[0] as HTMLElement;
      const cuoi = ds[ds.length - 1] as HTMLElement;
      if (e.shiftKey && document.activeElement === dau) {
        e.preventDefault();
        cuoi.focus();
      } else if (!e.shiftKey && document.activeElement === cuoi) {
        e.preventDefault();
        dau.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      truoc.current?.focus?.();
    };
  }, [mo, setMt]);

  if (!mo) return null;
  const smt = data?.['so-mau-thuan'];

  return (
    <>
      <div className="mtl-backdrop" onClick={() => setMt(false)} aria-hidden />
      <div
        className="mtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mtl-tieu-de"
        ref={hopRef}
      >
        <div className="mtl-h">
          <h2 id="mtl-tieu-de">{smt?.tieu_de ?? ''}</h2>
          <button
            type="button"
            className="btn sm"
            onClick={() => setMt(false)}
            aria-label={ui.chung.dong}
            ref={nutDong}
          >
            <X size={16} aria-hidden />
          </button>
        </div>

        {!smt ? null : smt.muc.length === 0 ? (
          <div className="mtl-rong" role="status">
            <span className="smt-rong-dau" aria-hidden>
              ∅
            </span>
            <p>{smt.ghi_chu}</p>
          </div>
        ) : (
          <>
            <p className="smt-ghi">{smt.ghi_chu}</p>
            <ol className="smt-ds">
              {smt.muc.map((m) => (
                <li key={`${m.ma}-${m.dai_luong}`} className="smt-muc">
                  <h3>
                    {m.dai_luong}
                    {m.ma && <span className="smt-ma">{m.ma}</span>}
                  </h3>
                  <table className="smt-bang">
                    <tbody>
                      {m.cac_gia_tri.map((g) => (
                        <tr key={g.nguon}>
                          <th scope="row">{g.nguon}</th>
                          <td>{g.gia_tri}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="smt-cach">{m.cach_xu_ly}</p>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </>
  );
}
