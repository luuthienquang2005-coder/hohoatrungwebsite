/**
 * zfv-mat-cat.tsx — mặt cắt ngang đập theo đúng tỉ lệ của bản gốc (6 px/m ngang, 12 px/m đứng).
 *
 * Port trực tiếp `reference/js/06-zfv-cross-section.js`: khung svg viewBox, thứ tự lớp,
 * đường nước chạm mái (`xHit`), thước cao trình 22…46 bước 2, nhãn TCS/đỉnh đập có đường
 * dẫn, chấm nước và kích thước ΔZ. Ở đây `zHien` là cao độ ĐANG VẼ (nội suy mượt), trong khi
 * KPI của trang luôn tính tại giá trị đích — đúng yêu cầu "số vẫn tính đúng tại giá trị đích".
 */
import { useMemo } from 'react';
import type { DieuTietT, MatCatT } from '@shared/dieu-tiet.ts';
type MocT = DieuTietT['moc'][number];
import { vn } from '../engine/format.ts';
import { dienMau } from '../engine/template.ts';
import { xHit } from '../engine/zfv.ts';

interface KetQua {
  AX: number;
  x0: number;
  W: number;
  H: number;
  px: (x: number) => number;
  pz: (z: number) => number;
  xi: number;
  duongNuoc: string;
  xC: number;
  xDz: number;
  zDay: number;
  onDz: boolean;
}

function tinhHinhHoc(
  kh: DieuTietT['mat_cat'],
  top: ReadonlyArray<readonly [number, number]>,
  z: number,
  crest: number,
): KetQua {
  const K = kh.px_per_m_ngang;
  const KZ = kh.px_per_m_dung;
  const AX = kh.ax;
  const W = (kh.x1 - kh.x0) * K + AX;
  const H = (kh.zt - kh.zb) * KZ;
  const px = (x: number) => AX + (x - kh.x0) * K;
  const pz = (zz: number) => (kh.zt - zz) * KZ;
  const xi = xHit(top, z);
  const zDay = top[0]?.[1] ?? kh.zb;
  const xC = top.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  return {
    AX,
    x0: kh.x0,
    W,
    H,
    px,
    pz,
    xi,
    duongNuoc: `M${AX},${pz(z).toFixed(1)}L${px(xi).toFixed(1)},${pz(z).toFixed(1)}L${px(xi).toFixed(1)},${pz(zDay).toFixed(1)}L${AX},${pz(zDay).toFixed(1)}Z`,
    xC,
    xDz: px(xC) - 26,
    zDay,
    onDz: z < crest - 0.3,
  };
}

export interface ZfvMatCatProps {
  /** Mặt cắt đại diện (nguyên văn mcData). */
  duLieu: MatCatT;
  /** Cấu hình khung vẽ gốc: 6 px/m ngang, 12 px/m đứng, AX = 34. */
  cauHinh: DieuTietT['mat_cat'];
  /** Các mốc cao trình (từ `content/dieu-tiet.json → moc`). */
  moc: readonly MocT[];
  /** Khuôn câu kích thước ΔZ từ `ui.dieu_tiet.mau.delta` (`{z}` = hiệu cao độ). */
  mauDelta: string;
  /** Khuôn câu mô tả SVG cho trình đọc màn hình (`{tieu_de}`, `{z}`). */
  mauAria: string;
  /** Cao độ đỉnh đập (m). */
  dinh: number;
  /** Cao độ đang vẽ (m) — có thể khác giá trị đích trong lúc chuyển động. */
  zHien: number;
  tieuDe: string;
}

export function ZfvMatCat({ duLieu, cauHinh, moc, mauDelta, mauAria, dinh, zHien, tieuDe }: ZfvMatCatProps) {
  const g = useMemo(() => tinhHinhHoc(cauHinh, duLieu.top, zHien, dinh), [cauHinh, duLieu, zHien, dinh]);
  const lb = 190;
  const chiNhom = useMemo(() => {
    const ds = moc.filter((m) => m.k === 'tcs' || m.k === 'dinh');
    return ds.reduce<Array<{ moc: MocT; y: number; ty: number; coDay: boolean }>>((dsXep, m) => {
      const y = g.pz(m.z);
      const truoc = dsXep.length ? (dsXep[dsXep.length - 1]?.ty ?? 0) : -1e9;
      const ty = Math.max(y + 4, truoc + 14);
      dsXep.push({ moc: m, y, ty, coDay: Math.abs(ty - y - 4) > 1 });
      return dsXep;
    }, []);
  }, [moc, g]);

  return (
    <svg
      className="dt-mat-cat"
      viewBox={`0 0 ${g.W + lb} ${g.H + 4}`}
      role="img"
      aria-label={dienMau(mauAria, { tieu_de: tieuDe, z: vn(zHien) })}
    >
      <g className="dt-nuoc">
        <path className="dt-nuoc-fill" d={g.duongNuoc} />
        <line className="dt-nuoc-mat" x1={g.AX} x2={g.px(g.xi)} y1={g.pz(zHien)} y2={g.pz(zHien)} />
      </g>

      <g className="dt-dap">
        {duLieu.poly.map((p) => (
          <path
            key={p.m}
            d={`M${p.p.map((q) => `${g.px(q[0]).toFixed(1)},${g.pz(q[1]).toFixed(1)}`).join('L')}Z`}
            fill={p.c}
            stroke="rgba(0,0,0,.35)"
            strokeWidth={0.6}
            strokeLinejoin="round"
          >
            <title>{p.m}</title>
          </path>
        ))}
        <line className="dt-day" x1={g.px(g.x0)} x2={g.W} y1={g.pz(g.zDay)} y2={g.pz(g.zDay)} />
      </g>

      <g className="dt-moc">
        {chiNhom.map(({ moc: m, y, ty, coDay }) => (
          <g key={m.k}>
            <line
              x1={g.px(g.x0)}
              x2={g.W}
              y1={y}
              y2={y}
              style={{ stroke: `var(${m.c})` }}
              strokeDasharray={m.d || undefined}
              className="dt-moc-line"
            />
            {coDay && (
              <line x1={g.W} x2={g.W + 6} y1={y} y2={ty - 4} style={{ stroke: `var(${m.c})` }} className="dt-moc-line" />
            )}
            <text x={g.W + 9} y={ty} style={{ fill: `var(${m.c})` }} className="dt-moc-nhan">
              {m.t}
            </text>
          </g>
        ))}
        {Array.from({ length: 13 }, (_, i) => 22 + 2 * i).map((z) => (
          <g key={z}>
            <text x={g.px(g.x0) - 8} y={g.pz(z) + 4} className="dt-thoc-nhan" textAnchor="end">
              {z}
            </text>
            <line x1={g.px(g.x0) - 4} x2={g.px(g.x0)} y1={g.pz(z)} y2={g.pz(z)} className="dt-thoc-vach" />
          </g>
        ))}
        <line x1={g.px(g.x0)} x2={g.px(g.x0)} y1={0} y2={g.H} className="dt-thoc-vach" />
      </g>

      <g className="dt-do" style={{ display: g.onDz ? undefined : 'none' }}>
        <line x1={g.xDz} x2={g.xDz} y1={g.pz(dinh)} y2={g.pz(zHien)} />
        <line x1={g.xDz - 5} x2={g.xDz + 5} y1={g.pz(dinh)} y2={g.pz(dinh)} />
        <line x1={g.xDz - 5} x2={g.xDz + 5} y1={g.pz(zHien)} y2={g.pz(zHien)} />
        <text x={g.xDz - 8} y={(g.pz(dinh) + g.pz(zHien)) / 2 + 4} textAnchor="end">
          {dienMau(mauDelta, { z: vn(dinh - zHien) })}
        </text>
      </g>
      <circle className="dt-cham" cx={g.px(g.xi)} cy={g.pz(zHien)} r={5} />
    </svg>
  );
}
