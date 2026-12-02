/**
 * thuoc-muc-nuoc.tsx — thước mực nước dọc cạnh sidebar (CLAUDE.md §6.4, "dấu hiệu nhận diện").
 *
 * Chỉ là **chỉ báo**, không phải cảnh báo: hiện các mốc cao trình từ `content/cao-trinh.json`
 * và mực nước đang xem trong store dùng chung. Nhấp một mốc để đặt mực nước đang xem về mốc đó
 * (đồng bộ sang Z~F~V, Địa hình 3D, Công trình 3D).
 *
 * Không có số nào do component này sinh ra: cao trình đọc từ content, mực nước đọc từ store.
 */
import { useId } from 'react';
import { useContentMany } from '../content/useContentMany.ts';
import { useMucNuoc } from '../state/muc-nuoc.ts';
import { vn } from '../engine/format.ts';
import type { CaoTrinhT } from '@shared/cao-trinh.ts';
import '../styles/thuoc-muc-nuoc.css';

/** Thứ tự và màu ngữ nghĩa như bản gốc / trang Giới thiệu (không có mốc nào bị bỏ). */
const MAU: Record<string, string> = {
  tuong_chan_song: 'var(--c-tuong)',
  dinh_dap: 'var(--c-dinh)',
  mn_lu_kiem_tra: 'var(--c-mndgc)',
  mndgc: 'var(--c-mndgc)',
  mndbt: 'var(--c-mndbt)',
  mnc: 'var(--c-mnc)',
  nguong_cong: 'var(--c-nguong-cong)',
  day: 'var(--c-nguong-cong)',
  muc_nuoc_luc_bay: 'var(--accent)',
};

/** Mốc hiển thị trên thước: bỏ "mực nước lúc bay" vì không phải mốc thiết kế. */
const AN = new Set(['muc_nuoc_luc_bay']);

export function ThuocMucNuoc() {
  const { data } = useContentMany(['cao-trinh'] as const);
  const z = useMucNuoc((s) => s.z);
  const setZ = useMucNuoc((s) => s.setZ);
  const id = useId();
  if (!data) return null;

  const ct = data['cao-trinh'] as CaoTrinhT;
  const moc = ct.moc.filter((m) => !AN.has(m.khoa)).sort((a, b) => b.z - a.z);
  if (!moc.length) return null;
  const cao = moc.map((m) => m.z);
  const zTop = Math.max(...cao, z ?? -Infinity) + 1;
  const zBot = Math.min(...cao, z ?? Infinity) - 1;
  const H = 232;
  /** Cao độ → toạ độ dọc (0 ở trên). */
  const Y = (v: number) => ((zTop - v) / (zTop - zBot)) * H;
  /* Mốc thiết kế nằm sát nhau (45,60 / 44,70 / 43,62 / 43,26) nên nhãn phải giãn ra —
     giữ nguyên hàm `spread()` của bản gốc: mỗi nhãn cách nhãn trên ít nhất 13 px. */
  const nhanY: number[] = moc.map((m) => Y(m.z));
  for (let i = 1; i < nhanY.length; i++) {
    const truoc = nhanY[i - 1] as number;
    const nay = nhanY[i] as number;
    if (nay - truoc < 13) nhanY[i] = truoc + 13;
  }

  return (
    <div className="tn" role="group" aria-labelledby={`${id}-h`}>
      <p className="tn-h" id={`${id}-h`}>
        Mực nước
      </p>
      {z != null && (
        <p className="tn-hien-gia" aria-live="polite">
          {vn(z)} m
        </p>
      )}
      <svg className="tn-svg" viewBox={`0 0 96 ${H}`} role="group" aria-label="Thước mốc cao trình">
        <line className="tn-truc" x1={26} x2={26} y1={0} y2={H} />
        {moc.map((m, i) => {
          const y = Y(m.z);
          const ny = nhanY[i] ?? y;
          return (
            <g key={m.khoa} className="tn-moc">
              {/* Vạch giữ đúng cao độ thật; chỉ nhãn được giãn để không chồng chữ. */}
              <line x1={20} x2={26} y1={y} y2={y} stroke={MAU[m.khoa] ?? 'var(--line-strong)'} strokeWidth={2} />
              {Math.abs(ny - y) > 1 && <line x1={26} x2={30} y1={y} y2={y} stroke="var(--line-strong)" strokeWidth={0.8} />}
              <text x={30} y={ny + 3.5} className="tn-nhan">
                {m.ky_hieu || m.ten}
              </text>
              <text x={94} y={ny + 3.5} className="tn-so" textAnchor="end">
                {vn(m.z)}
              </text>
              {/* Vùng bấm rộng 16 px để dùng được bằng chuột và cảm ứng. */}
              <rect
                className="tn-vung"
                x={0}
                y={ny - 8}
                width={96}
                height={16}
                role="button"
                tabIndex={0}
                aria-label={`${m.ten} ${vn(m.z)} m — đặt mực nước đang xem`}
                onClick={() => setZ(m.z)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setZ(m.z);
                  }
                }}
              />
            </g>
          );
        })}
        {z != null && (
          /* Chỉ vẽ đường chỉ báo; con số đặt dưới tiêu đề để không đè nhãn mốc. */
          <line className="tn-hien-duong" x1={6} x2={90} y1={Y(z)} y2={Y(z)} />
        )}
      </svg>
    </div>
  );
}
