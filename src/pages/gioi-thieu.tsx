/**
 * gioi-thieu.tsx — trang Giới thiệu (giai đoạn 3).
 *
 * Nội dung: `content/gioi-thieu.json` (nguyên văn bản gốc), bảng địa hình lấy
 * `content/dia-hinh.json`, nền bản đồ nhỏ lấy `content/webgis.json`.
 * Mọi nhãn giao diện khác lấy `content/ui.json` — không có chuỗi tiếng Việt viết cứng ở đây.
 *
 * Hình đồng mức + vùng nước ở phần đầu là HÌNH HỌC sinh từ DEM 2026 lúc build
 * (`tools/gen-hero-dong-muc.mjs` → `src/assets/dong-muc-2026.json`): đường đồng mức
 * marching squares, vùng nước do `floodFill()` của bản gốc. Đây là khoảnh khắc chuyển
 * động duy nhất của trang (CLAUDE.md §7); tắt hoàn toàn khi người dùng giảm chuyển động.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import * as Tabs from '@radix-ui/react-tabs';
import { Box, ExternalLink, Info, Rotate3d } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useApp } from '../app/app-ctx.ts';
import { useContentMany } from '../content/useContentMany.ts';
import { dataUrl } from '../content/content-registry.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { SafeHtml } from '../components/safe-html.tsx';
import { CleanLink } from '../components/site-link.tsx';
import { MapNho } from '../viewers/map-nho.tsx';
import { sgn, vn } from '../engine/format.ts';
import type { GioiThieuT } from '@shared/gioi-thieu.ts';
import type { CaoTrinhT } from '@shared/cao-trinh.ts';
import type { DiaHinhT } from '@shared/dia-hinh.ts';
import type { UiT } from '@shared/ui.ts';
import heroGeo from '../assets/dong-muc-2026.json';
import '../styles/gioi-thieu.css';

type GtUi = UiT['gioi_thieu'];

/** Kiểu hình học do `tools/gen-hero-dong-muc.mjs` ghi ra (không sửa tay). */
interface HeroGeo {
  viewbox: { w: number; h: number };
  diem_sau: number[];
  dong_muc: { z: number; d: string }[];
  nuoc: { z: number; nhan: string; ten: string; d: string }[];
}
const GEO = heroGeo as HeroGeo;

/** Độ đậm của từng lớp nước: càng sâu càng đậm (ba đa giác lồng nhau). */
const NUOC_OPACITY = [0.5, 0.3, 0.18];

export default function GioiThieu() {
  const { ui, caoTrinh } = useApp();
  const { data, loading, error } = useContentMany(['gioi-thieu', 'dia-hinh', 'webgis'] as const);
  const [tab, setTab] = useState<'uav' | 'vt'>('uav');

  if (loading) {
    return (
      <div className="page">
        <PageLoading inline />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="page">
        <PageError error={error ?? null} />
      </div>
    );
  }

  const gt = data['gioi-thieu'];
  const dh = data['dia-hinh'];
  const nen = data['webgis'].lop_nen.find((l) => l.mac_dinh) ?? data['webgis'].lop_nen[0];
  const uiGt = ui.gioi_thieu;

  return (
    <div className="page gt">
      <section className="gt-hero" aria-labelledby="gt-tieu-de">
        <div className="gt-hero-text">
          <p className="gt-kicker">{gt.hero.kicker}</p>
          <h1 id="gt-tieu-de">{gt.hero.tieu_de}</h1>
          <h2 className="gt-lead-h">{gt.hero.lead_heading}</h2>
          <SafeHtml className="gt-lead" html={gt.hero.lead} />
          <div className="gt-lists">
            <div>
              <h3>{uiGt.nhiem_vu}</h3>
              <ul>
                {gt.hero.nhiem_vu.map((x) => (
                  <li key={x}>
                    <SafeHtml html={x} />
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>{uiGt.cum_cong_trinh}</h3>
              <ul>
                {gt.hero.cum_cong_trinh.map((x) => (
                  <li key={x}>
                    <SafeHtml html={x} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <BanVeHero nhan={uiGt.dong_muc_chu} chuThich={gt.hero.chu_thich_ban_do} />
      </section>

      <figure className="gt-fig">
        <Tabs.Root value={tab} onValueChange={(v) => setTab(v === 'vt' ? 'vt' : 'uav')}>
          <Tabs.List className="seg gt-tabs">
            <Tabs.Trigger className="btn sm" value="uav">
              {uiGt.tab_anh_uav}
            </Tabs.Trigger>
            <Tabs.Trigger className="btn sm" value="vt">
              {uiGt.tab_ban_do}
            </Tabs.Trigger>
          </Tabs.List>
          {/* Không dùng `forceMount`: Radix khi đó bỏ luôn `hidden`, cả hai tab cùng hiện. */}
          <Tabs.Content value="uav" className="gt-panel">
            <img className="gt-anh" src={dataUrl(gt.anh.duong_dan)} alt={gt.anh.alt} />
            <figcaption>{gt.anh.chu_thich_mau}</figcaption>
          </Tabs.Content>
          <Tabs.Content value="vt" className="gt-panel">
            {nen && (
              <MapNho
                tam={gt.anh.ban_do.tam}
                zoom={gt.anh.ban_do.zoom}
                markers={gt.anh.ban_do.markers}
                nenUrl={nen.url}
                ghiCong={nen.ghi_cong}
                nhanTruyCap={uiGt.tab_ban_do}
                dangHien={tab === 'vt'}
              />
            )}
            <figcaption>
              {gt.anh.chu_thich_ban_do_nho} ·{' '}
              <CleanLink href={gt.anh.google_earth_url}>
                {uiGt.mo_google_earth} <ExternalLink size={13} aria-hidden />
              </CleanLink>
            </figcaption>
          </Tabs.Content>
        </Tabs.Root>
      </figure>

      <section className="gt-sec" aria-labelledby="gt-vitri">
        <h2 id="gt-vitri">{gt.tong_quan.tieu_de}</h2>
        <div className="scr gt-bang">
          <table className="spec-table">
            <tbody>
              {gt.tong_quan.rows.map((r) => (
                <tr key={r[0]}>
                  <th scope="row">
                    <SafeHtml html={r[0]} />
                  </th>
                  <td>
                    <SafeHtml html={r[1]} />
                  </td>
                  <td className="ghi-chu">
                    <SafeHtml html={r[2]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="gt-sec" aria-labelledby="gt-ho">
        <h2 id="gt-ho">{gt.ho.tieu_de}</h2>
        <div className="gt-ho">
          <ThuocMucNuoc ho={gt.ho} nhan={uiGt.thuoc_muc_nuoc} caoTrinh={caoTrinh} uiGt={uiGt} />
          <div className="gt-kpi">
            <h3>{uiGt.muc_nuoc}</h3>
            <div className="scr gt-bang">
              <table className="spec-table">
                <tbody>
                  {gt.ho.muc.map((m) => (
                    <tr key={m[1]}>
                      <th scope="row">
                        <SafeHtml html={m[0]} /> <em className="gt-kyhieu">{m[1]}</em>
                      </th>
                      <td className="n">
                        {sgn(m[2])} <small>m</small>
                      </td>
                      <td className="ghi-chu">
                        <SafeHtml html={m[3]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>{uiGt.dung_tich}</h3>
            <div className="scr gt-bang">
              <table className="spec-table">
                <tbody>
                  {gt.ho.dung_tich.map((d) => (
                    <tr key={d.ky_hieu}>
                      <th scope="row">
                        <SafeHtml html={d.ten} /> <em className="gt-kyhieu">
                          <SafeHtml html={d.ky_hieu} />
                        </em>
                      </th>
                      <td className="n">
                        {d.gia_tri} <small>{d.don_vi}</small>
                        <span className="gt-the">{uiGt.the_ho_so}</span>
                      </td>
                      <td className="ghi-chu">
                        <SafeHtml html={d.ghi_chu} />
                        <NguonDungTich d={d} uiGt={uiGt} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="gt-sec" aria-labelledby="gt-dau-moi">
        <h2 id="gt-dau-moi">{gt.dau_moi.tieu_de}</h2>
        <div className="gt-dm">
          {gt.dau_moi.cards.map((c) => (
            <article key={c.g} className="gt-dmc" style={{ '--c': c.mau } as CSSProperties}>
              <header className="gt-dmh">
                <b>{c.ten}</b>
                <span>{c.phu}</span>
              </header>
              <div className="gt-act">
                <Link className="btn sm" to={`/ct3d?g=${encodeURIComponent(c.g)}`}>
                  <Box size={14} aria-hidden />
                  {uiGt.xem_3d}
                </Link>
                <Link className="btn sm ghost" to={`/ct3d?g=${encodeURIComponent(c.g)}&x=360`}>
                  <Rotate3d size={14} aria-hidden />
                  {uiGt.xem_360}
                </Link>
              </div>
              <table className="gt-dmt">
                <tbody>
                  {c.rows.map((r) => (
                    <tr key={r[1]}>
                      <th scope="row">
                        <SafeHtml html={r[0]} /> <em className="gt-kyhieu">
                          <SafeHtml html={r[1]} />
                        </em>
                        <i>
                          <SafeHtml html={r[3]} />
                        </i>
                      </th>
                      <td className="n">
                        <SafeHtml html={r[2]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
          ))}
        </div>
      </section>

      {gt.dia_hinh.hien_thi && <BangDiaHinh dh={dh} tieuDe={gt.dia_hinh.tieu_de} uiGt={uiGt} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** Hình đồng mức + nước dâng — khoảnh khắc chuyển động duy nhất của trang. */
function BanVeHero({ nhan, chuThich }: { nhan: string; chuThich: string }) {
  const [cx = 0, cy = 0] = GEO.diem_sau;
  // Bán kính đủ phủ hết khung vẽ tính từ điểm sâu nhất (tâm lan nước).
  const rMax =
    Math.hypot(Math.max(cx, GEO.viewbox.w - cx), Math.max(cy, GEO.viewbox.h - cy)) * 1.02;

  return (
    <figure className="gt-banve">
      <svg
        viewBox={`0 0 ${GEO.viewbox.w} ${GEO.viewbox.h}`}
        role="img"
        aria-label={nhan}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <mask id="gt-lan-nuoc" maskUnits="userSpaceOnUse">
            <circle className="gt-lan" cx={cx} cy={cy} r={rMax} fill="#fff" />
          </mask>
        </defs>
        <g className="gt-nuoc" mask="url(#gt-lan-nuoc)">
          {GEO.nuoc.map((n, i) => (
            <path key={n.z} d={n.d} style={{ opacity: NUOC_OPACITY[i] ?? 0.2 }} />
          ))}
        </g>
        <g className="gt-dong-muc">
          {GEO.dong_muc.map((l, i) => (
            <path
              key={l.z}
              className="gt-draw"
              d={l.d}
              pathLength={1}
              style={{ animationDelay: `${i * 90}ms` }}
            />
          ))}
        </g>
      </svg>
      <ul className="gt-legend">
        {GEO.nuoc.map((n, i) => (
          <li key={n.z}>
            <span className="gt-sw" style={{ opacity: NUOC_OPACITY[i] ?? 0.2 }} aria-hidden />
            {n.ten} <b>{sgn(n.z)} m</b>
          </li>
        ))}
      </ul>
      <figcaption>{chuThich}</figcaption>
    </figure>
  );
}

/**
 * Thước mực nước — port từ bản gốc (`reference/js/03-app-main.js` dòng ~1814):
 * cùng `PX()` (12 + (z1−z)/(z1−z0)·296 trong khung 340×330), cùng thứ tự nhãn và quy tắc
 * giãn nhãn 14 px (bản mới nới 16 px để chữ có dấu không chạm nhau). Màu đổi sang token ngữ
 * nghĩa, hình học và con số giữ nguyên.
 */
function ThuocMucNuoc({
  ho,
  nhan,
  caoTrinh,
  uiGt,
}: {
  ho: GioiThieuT['ho'];
  nhan: string;
  caoTrinh: CaoTrinhT;
  uiGt: GtUi;
}) {
  const { z0, z1 } = ho.thuoc;
  const PX = (z: number) => 12 + ((z1 - z) / (z1 - z0)) * 296;
  const muc = (kyHieu: string): number => {
    const m = ho.muc.find((x) => x[1] === kyHieu);
    if (!m) throw new Error(`gioi-thieu: thiếu mốc "${kyHieu}" trong content/gioi-thieu.json`);
    return m[2];
  };
  const mnc = muc('MNC');
  const mndbt = muc('MNDBT');
  const mndgc = muc('MNDGC');

  /** Các mốc ghi bên phải thước, đúng thứ tự bản gốc. */
  const moc = [
    { z: ho.tuong, ten: 'tuong_chan_song', mau: 'var(--c-tuong)', dash: false },
    { z: ho.dinh_dap, ten: 'dinh_dap', mau: 'var(--c-dinh)', dash: false },
    { z: mndgc, ten: 'MNDGC', mau: 'var(--c-mndgc)', dash: true },
    { z: mndbt, ten: 'MNDBT', mau: 'var(--c-mndbt)', dash: false },
    { z: mnc, ten: 'MNC', mau: 'var(--c-mnc)', dash: false },
    { z: ho.nguong_cong, ten: 'nguong_cong', mau: 'var(--c-nguong-cong)', dash: true },
  ];
  // Giãn nhãn 16 px như tinh thần hàm `spread()` của bản gốc (14 px), nới thêm cho dấu tiếng Việt.
  const Y: number[] = moc.map((m) => PX(m.z));
  for (let i = 1; i < Y.length; i++) {
    const truoc = Y[i - 1];
    const nay = Y[i];
    if (truoc != null && nay != null && nay - truoc < 16) Y[i] = truoc + 16;
  }

  const dai = [
    { a: z0, b: mnc, tenKey: 'dai_dung_tich_chet', fill: 'var(--surface-3)', ink: 'var(--ink-2)' },
    { a: mnc, b: mndbt, tenKey: 'dai_dung_tich_huu_ich', fill: 'var(--accent-soft)', ink: 'var(--ink)' },
    { a: mndbt, b: mndgc, tenKey: 'dai_gia_cuong', fill: 'var(--accent)', ink: 'var(--accent-ink)' },
  ] as const;

  const nhanMoc = mocNhan(caoTrinh, uiGt);

  /**
   * Nhãn dải nằm giữa dải; nếu trùng một đường mốc (bản gốc để "Dung tích chết" đè lên
   * đường Ngưỡng cống) thì dời lên/xuống trong dải — chỉ là né chữ, không đổi cao trình.
   */
  const nhanDaiY = (a: number, b: number): number => {
    const giua = (PX(a) + PX(b)) / 2 + 4;
    const cacDuong = moc.map((m) => PX(m.z));
    const va = cacDuong.find((y) => Math.abs(y - giua) < 10);
    if (va == null) return giua;
    return giua > va ? Math.min(PX(a) - 3, va + 11) : Math.max(PX(b) + 11, va - 11);
  };

  return (
    <svg className="gt-gauge" viewBox="0 0 340 330" role="img" aria-label={nhan}>
      <rect x={40} y={PX(z1)} width={120} height={PX(z0) - PX(z1)} fill="var(--surface-2)" />
      {dai.map((d) => {
        const y = PX(d.b);
        const h = PX(d.a) - PX(d.b);
        return (
          <g key={d.tenKey}>
            <rect x={40} y={y} width={120} height={h} fill={d.fill} />
            {h > 16 && (
              <text x={100} y={nhanDaiY(d.a, d.b)} textAnchor="middle" fontSize={11} fill={d.ink} fontWeight={600}>
                {nhanMoc(d.tenKey)}
              </text>
            )}
          </g>
        );
      })}
      <polygon
        points={`160,${PX(ho.tuong)} 166,${PX(ho.tuong)} 166,${PX(ho.dinh_dap)} 186,${PX(z0)} 160,${PX(z0)}`}
        fill="var(--earth)"
        opacity={0.85}
      />
      {moc.map((m, i) => {
        const py = PX(m.z);
        const yy = Y[i] ?? py;
        return (
          <g key={m.ten}>
            <line
              x1={34}
              x2={166}
              y1={py}
              y2={py}
              stroke={m.mau}
              strokeWidth={1.6}
              strokeDasharray={m.dash ? '5 3' : undefined}
            />
            {Math.abs(yy - py) > 1 && <line x1={166} x2={172} y1={py} y2={yy} stroke={m.mau} />}
            <text x={174} y={yy + 4} fontSize={11.5} fill="currentColor">
              <tspan fontWeight={700}>{nhanMoc(m.ten)}</tspan> {sgn(m.z)}
            </text>
          </g>
        );
      })}
      {ticks(z0, z1).map((z) => (
        <g key={z}>
          <text x={30} y={PX(z) + 4} fontSize={10} textAnchor="end" fill="var(--ink-3)">
            {z}
          </text>
          <line x1={34} x2={40} y1={PX(z)} y2={PX(z)} stroke="var(--ink-3)" />
        </g>
      ))}
    </svg>
  );
}

/** Vạch chia 5 m trong khoảng cao trình của thước — suy từ z0/z1, không gõ số tay. */
function ticks(z0: number, z1: number): number[] {
  const out: number[] = [];
  for (let z = Math.ceil(z0 / 5) * 5; z <= z1; z += 5) out.push(z);
  return out;
}

/**
 * Nhãn mốc trên thước: dùng ký hiệu nếu là chữ viết tắt (MNDGC/MNDBT/MNC), còn lại dùng tên
 * đầy đủ — đúng cách bản gốc đặt nhãn và cách `tools/gen-hero-dong-muc.mjs` đặt tên lớp nước.
 */
function mocNhan(caoTrinh: CaoTrinhT, uiGt: GtUi): (khoa: string) => string {
  const tenDai: Record<string, string> = {
    dai_dung_tich_chet: uiGt.dai_dung_tich_chet,
    dai_dung_tich_huu_ich: uiGt.dai_dung_tich_huu_ich,
    dai_gia_cuong: uiGt.dai_gia_cuong,
  };
  return (khoa: string) => {
    if (tenDai[khoa]) return tenDai[khoa];
    const m = caoTrinh.moc.find((x) => x.khoa === khoa.toLowerCase() || x.ky_hieu === khoa);
    if (!m) return khoa;
    return /^[A-Z]{2,}$/.test(m.ky_hieu) ? m.ky_hieu : m.ten;
  };
}

/** Ghi chú nguồn D3: số hiển thị giữ nguyên chữ bản gốc, ⓘ mở ra nguồn + các giá trị tham chiếu. */
function NguonDungTich({ d, uiGt }: { d: GioiThieuT['ho']['dung_tich'][number]; uiGt: GtUi }) {
  return (
    <details className="gt-nguon">
      <summary>
        <Info size={13} aria-hidden />
        {uiGt.nguon}
      </summary>
      <p>{d.nguon}</p>
      {d.tham_chieu.length > 0 && (
        <>
          <b>{uiGt.tham_chieu}</b>
          <ul>
            {d.tham_chieu.map((t) => (
              <li key={t.nhan}>
                {t.nhan} <span className="num">{t.gia_tri}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

/** Bảng 4 bộ địa hình (mảng `rows` có sẵn trong mã gốc) — mỗi dòng mở đúng bộ ở màn Địa hình 3D. */
function BangDiaHinh({ dh, tieuDe, uiGt }: { dh: DiaHinhT; tieuDe: string; uiGt: GtUi }) {
  return (
    <section className="gt-sec" aria-labelledby="gt-dia-hinh">
      <h2 id="gt-dia-hinh">{tieuDe}</h2>
      <div className="scr gt-bang">
        <table className="spec-table gt-ter">
          <thead>
            <tr>
              <th scope="col">{uiGt.bo_dia_hinh}</th>
              <th scope="col">{uiGt.nguon_dia_hinh}</th>
              <th scope="col" className="n">
                {uiGt.do_phan_giai}
              </th>
              <th scope="col" className="n">
                {uiGt.cao_do_min_max}
              </th>
              <th scope="col">
                <span className="sr-only">{uiGt.xem_3d}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {dh.bo.map((b) => {
              const f = b.nguon[0];
              return (
                <tr key={b.id}>
                  <th scope="row">{b.ten}</th>
                  <td>{f?.f ?? ''}</td>
                  <td className="n">{vn(b.dx, Number.isInteger(b.dx) ? 0 : 1)} m</td>
                  <td className="n">
                    {vn(b.zmin, 1)} … {vn(b.zmax, 1)}
                  </td>
                  <td>
                    <Link className="btn sm" to={`/antoan?bo=${encodeURIComponent(b.id)}`}>
                      {uiGt.xem_3d}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
