/**
 * so-mau-thuan.tsx — Sổ mâu thuẫn dữ liệu (`#/so-mau-thuan`).
 *
 * Bản gốc là một ngăn kéo rỗng (`#mtDrawer`, chỉ hiện "Chưa có mục nào"). Bản mới trình bày
 * cùng nội dung dưới dạng trang có kiểu dáng, đọc `content/so-mau-thuan.json`.
 * **Chỉ thêm mục khi chủ dự án đồng ý** (CLAUDE.md §4.2) — seed giữ mảng rỗng.
 *
 * Mỗi mục (nếu có) hiện: đại lượng, bảng các giá trị đang khác nhau theo nguồn, cách mô hình
 * đang xử lý, và mã D# nếu thuộc danh sách điểm lệch D1–D11.
 */
import { useContentMany } from '../content/useContentMany.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import type { SoMauThuanT } from '@shared/so-mau-thuan.ts';
import '../styles/so-mau-thuan.css';

export default function SoMauThuanPage() {
  const { data, loading, error } = useContentMany(['so-mau-thuan'] as const);
  if (loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data) return <div className="page"><PageError error={error} /></div>;
  return <SoMauThuanKhoi smt={data['so-mau-thuan']} />;
}

function SoMauThuanKhoi({ smt }: { smt: SoMauThuanT }) {
  return (
    <div className="page smt">
      <header className="smt-hero">
        <h1>{smt.tieu_de}</h1>
        <p className="smt-ghi">{smt.ghi_chu}</p>
      </header>

      {smt.muc.length === 0 ? (
        <div className="smt-rong" role="status">
          <span className="smt-rong-dau" aria-hidden>
            ∅
          </span>
          <p>{smt.ghi_chu}</p>
        </div>
      ) : (
        <ol className="smt-ds">
          {smt.muc.map((m) => (
            <li key={`${m.ma}-${m.dai_luong}`} className="smt-muc">
              <h2>
                {m.dai_luong}
                {m.ma && <span className="smt-ma">{m.ma}</span>}
              </h2>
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
      )}
    </div>
  );
}
