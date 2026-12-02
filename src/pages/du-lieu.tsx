/**
 * du-lieu.tsx — màn "Dữ liệu & độ tin cậy" (`#/dulieu`).
 *
 * Nội dung lấy nguyên văn từ `content/du-lieu.json` + bảng nguồn địa hình sinh từ
 * `content/dia-hinh.json` (mỗi bộ: Trên cạn / Dưới nước / Ghép, tên tệp và ghi chú xử lý).
 *
 * Sửa hai lỗi của bản gốc:
 *  1. "Hệ thống không làm" bị ẩn do `.note{display:none!important}` → nay hiển thị đầy đủ
 *     (theo `he_thong_khong_lam.bat`).
 *  2. Các bảng "chưa có" của bản gốc là bảng trống không chú thích → nay có trạng thái rỗng
 *     rõ ràng (`bang_trong`) để người xem biết là chưa có dữ liệu, không phải lỗi tải.
 *
 * Không có chuỗi tiếng Việt viết cứng: mọi chữ lấy từ `content/`.
 */
import { useContentMany } from '../content/useContentMany.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { SafeHtml } from '../components/safe-html.tsx';
import type { DuLieuT } from '@shared/du-lieu.ts';
import type { DiaHinhT } from '@shared/dia-hinh.ts';
import '../styles/du-lieu.css';

export default function DuLieuPage() {
  const { data, loading, error } = useContentMany(['du-lieu', 'dia-hinh'] as const);
  if (loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data) return <div className="page"><PageError error={error} /></div>;
  return <DuLieuKhoi dl={data['du-lieu']} dh={data['dia-hinh']} />;
}

function DuLieuKhoi({ dl, dh }: { dl: DuLieuT; dh: DiaHinhT }) {
  const mt = dl.muc_truong_thanh;
  return (
    <div className="page dl">
      <header className="dl-hero">
        <h1>{dl.tieu_de}</h1>
      </header>

      <div className="dl-luoi">
        <section className="dl-sec" aria-labelledby="dl-nguon-dh">
          <h2 id="dl-nguon-dh">{dl.bang_nguon.tieu_de}</h2>
          {dl.bang_nguon.hien_thi ? (
            dh.bo.map((bo) => (
              <div key={bo.id} className="dl-bo">
                <h3>{bo.ten}</h3>
                <table className="dl-bang">
                  <thead>
                    <tr>
                      {dl.bang_nguon.cot.map((c) => (
                        <th key={c} scope="col">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bo.nguon.map((n, i) => (
                      <tr key={`${bo.id}-${i}`}>
                        <th scope="row">{n.k}</th>
                        <td>
                          {n.f && <code className="dl-f">{n.f}</code>}
                          <span>{n.ghi}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          ) : (
            <p className="dl-rong">{dl.bang_trong.kiem_ke}</p>
          )}
        </section>

        <section className="dl-sec" aria-labelledby="dl-bim">
          <h2 id="dl-bim">{dl.nguon_bim.tieu_de}</h2>
          <dl className="dl-dl">
            <dt>{dl.nhan?.nguon}</dt>
            <dd>{dl.nguon_bim.nguon}</dd>
            <dt>{dl.nhan?.dinh_vi}</dt>
            <dd>{dl.nguon_bim.dinh_vi}</dd>
          </dl>
        </section>

        <section className="dl-sec" aria-labelledby="dl-mt">
          <h2 id="dl-mt">{mt.tieu_de}</h2>
          <table className="dl-bang dl-mt">
            <thead>
              <tr>
                {mt.cot.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mt.dong.map((d) => (
                <tr key={d.muc} data-chon={mt.muc_de_xuat === Number(d.muc) ? '1' : '0'}>
                  <th scope="row">{d.muc}</th>
                  <td>
                    <SafeHtml html={d.noi_dung} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="dl-ghi">{mt.ghi_chu_hien_tai}</p>
          {mt.muc_de_xuat_can_cu.length > 0 && (
            <ul className="dl-can-cu">
              {mt.muc_de_xuat_can_cu.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="dl-sec" aria-labelledby="dl-khong-lam">
          <h2 id="dl-khong-lam">{dl.he_thong_khong_lam.tieu_de}</h2>
          {dl.he_thong_khong_lam.bat ? (
            <ul className="dl-khong-lam">
              {dl.he_thong_khong_lam.dong.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          ) : (
            <p className="dl-rong">{dl.bang_trong.thong_so}</p>
          )}
        </section>

        <section className="dl-sec dl-sec-rong" aria-labelledby="dl-trong">
          <h2 id="dl-trong">{dl.nhan?.chua_co}</h2>
          <ul className="dl-trong">
            <li>{dl.bang_trong.kiem_ke}</li>
            <li>{dl.bang_trong.thong_so}</li>
            <li>{dl.bang_trong.kiem_tra_mo_hinh}</li>
            <li>{dl.bang_trong.danh_muc_du_lieu}</li>
          </ul>
          {dl.ghi_chu && <p className="dl-ghi">{dl.ghi_chu}</p>}
        </section>
      </div>
    </div>
  );
}
