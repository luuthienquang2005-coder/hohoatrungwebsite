/**
 * ha-du.tsx — Cổng hạ du (`#/hadu`).
 *
 * Giữ nguyên văn nội dung của bản gốc (`html/body.readable.html` dòng 135–148):
 * dòng "Thông báo xả lũ và cấp báo động" (chưa có), ghi chú vì sao không hiển thị cấp báo động,
 * dòng "Xã, phường bị ảnh hưởng" (chưa có), mực nước hồ đo gần nhất và dự báo mưa 72 giờ
 * (bản gốc đều không có số → hiện "—"), danh sách số khẩn cấp, và câu miễn trừ.
 *
 * Không bịa số: hai dòng "gần nhất"/"72 giờ" không có dữ liệu trong `reference/` nên giữ "—"
 * đúng như bản gốc — không lấy mực nước đang xem hay bất kỳ số suy ra nào.
 *
 * Màn này **mặc định ẩn khỏi menu** (`site.json`), mở được bằng URL như bản gốc.
 */
import { Phone } from 'lucide-react';
import { useContentMany } from '../content/useContentMany.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { SafeHtml } from '../components/safe-html.tsx';
import type { HaDuT } from '@shared/ha-du.ts';
import '../styles/ha-du.css';

export default function HaDuPage() {
  const { data, loading, error } = useContentMany(['ha-du'] as const);
  if (loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data) return <div className="page"><PageError error={error} /></div>;
  return <HaDuKhoi hd={data['ha-du']} />;
}

function HaDuKhoi({ hd }: { hd: HaDuT }) {
  return (
    <div className="page hd">
      <header className="hd-hero">
        <h1>{hd.tieu_de}</h1>
        <p className="hd-phu">{hd.phu}</p>
      </header>

      <div className="hd-luoi">
        <section className="hd-sec" aria-labelledby="hd-tt">
          <h2 id="hd-tt">{hd.dong_thong_bao.nhan}</h2>
          <p className="hd-gia-tri hd-chua">{hd.dong_thong_bao.gia_tri}</p>
          <p className="hd-ghi">{hd.ghi_chu_bao_dong}</p>
        </section>

        <section className="hd-sec" aria-labelledby="hd-xa">
          <h2 id="hd-xa">{hd.dong_xa_huong.nhan}</h2>
          <p className="hd-gia-tri hd-chua">{hd.dong_xa_huong.gia_tri}</p>
        </section>

        <section className="hd-sec" aria-labelledby="hd-mn">
          <h2 id="hd-mn">{hd.dong_muc_nuoc.nhan}</h2>
          <p className="hd-gia-tri">{hd.dong_muc_nuoc.gia_tri_khong_co}</p>
        </section>

        <section className="hd-sec" aria-labelledby="hd-db">
          <h2 id="hd-db">{hd.dong_du_bao.nhan}</h2>
          <p className="hd-gia-tri">{hd.dong_du_bao.gia_tri_khong_co}</p>
        </section>

        <section className="hd-sec hd-sec-so" aria-labelledby="hd-so">
          <h2 id="hd-so">{hd.so_khan_cap.tieu_de}</h2>
          <ul className="hd-so">
            {hd.so_khan_cap.so.map((s) => (
              <li key={s.so}>
                <a className="hd-goi" href={`tel:${s.so}`}>
                  <Phone size={14} aria-hidden />
                  <b>{s.so}</b>
                  <span>{s.nhan}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="hd-mien-tru">
        <SafeHtml html={hd.mien_tru} />
      </p>
    </div>
  );
}
