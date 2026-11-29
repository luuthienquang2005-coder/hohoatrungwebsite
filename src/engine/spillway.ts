/**
 * spillway.ts — lưu lượng qua tràn và hình học dòng chảy, port từ `bim3D()`.
 *
 * Nguồn: `reference/js/03-app-main.js` — khối `FL` (dòng ~1612–1655 của bản tách) và phần
 * "Nước chảy qua tràn (động)" của tài liệu phân tích §3.3.
 *
 * Công thức, y bản gốc:
 *   q  = m·√(2g)·H^1,5           (lưu lượng trên 1 m rộng)
 *   Q  = q·B
 *   hc = ∛(q²/g)                 (độ sâu phân giới)
 *   H  = wl − nguong             (ngưỡng tính Q: 41,10 — D2)
 *   wl' = wl + (z_nguong − nguong)  (hạ 0,095 m cho khớp hình học — D10)
 *
 * Độ sâu mặt nước theo từng mặt cắt dọc tràn:
 *   - k = 0 (kênh dẫn vào): h = H
 *   - k = 1 (qua ngưỡng):   h = H + (hc − H)·clamp((s − s1a)/(s1b − s1a), 0, 1)
 *   - k ≥ 2 (dốc nước):     v = 0,88·√(2g·max(0,3; wl' − z_đáy)); h = clamp(q_l/v, 0,12, hc)
 *   với q_l = Q / bề rộng mặt cắt.
 * Cao độ đỉnh mặt nước = z_đáy + h + 0,03.
 *
 * Module chỉ trả số/mảng; lớp viewer dựng mesh + vân nước + hạt tia phun.
 */
import type { BimFlowParams } from './types.ts';

/** Một mặt cắt dọc tràn đã nội suy (bước ~1 m), toạ độ cục bộ. */
export interface SpillSection {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  zBed: number;
  /** Chỉ số mặt cắt gốc `k` trong `flow.st`. */
  k: number;
  /** Cự ly luỹ tiến theo tim mặt cắt (m). */
  s: number;
  /** Bề rộng mặt cắt (m). */
  w: number;
}

/** Kết quả dựng mặt nước dọc tràn tại một mực nước hồ. */
export interface SpillWater {
  on: boolean;
  /** Lưu lượng tổng Q (m³/s). */
  Q: number;
  /** Độ sâu phân giới hc (m). */
  hc: number;
  /** Vận tốc đầu dốc (m/s) — dùng cho vân nước. */
  v0: number;
  /** Độ dày tia phun tại mũi phun (m). */
  hj: number;
  /** Cao độ mặt nước tại từng mặt cắt (m, toạ độ tuyệt đối). */
  zTop: Float32Array;
  /** Toạ độ 2 mép mặt nước cho từng mặt cắt: [x1,y1,zTop, x2,y2,zTop] (m, cục bộ). */
  position: Float32Array;
  uv: Float32Array;
  index: Uint32Array;
  sections: SpillSection[];
}

/** Bộ hình học tĩnh của tràn (nội suy 12 mặt cắt, s, mũi phun, hướng tia). */
export interface SpillPath {
  sections: SpillSection[];
  /** Tim mũi phun (mặt cắt cuối). */
  lip: { x: number; y: number; zBed: number };
  /** Hướng dòng chảy tại mũi phun (đơn vị). */
  dir: readonly [number, number];
  /** Véc-tơ ngang mặt cắt tại mũi phun (chưa chuẩn hoá). */
  side: readonly [number, number];
  /** Bề rộng mặt cắt mũi phun (m). */
  lipWidth: number;
  /** Cự ly (theo s) bắt đầu/kết thúc đoạn chuyển tiếp qua ngưỡng. */
  s1a: number;
  s1b: number;
  /** Góc mũi phun (radian). */
  ang: number;
  /** Tâm mũi phun (x, y). */
  lipCenter: readonly [number, number];
}

/**
 * Dựng đường dẫn tràn từ `flow.st` — nguyên văn vòng nội suy của bản gốc:
 * mỗi đoạn nối 2 mặt cắt, số bước = `round(khoảng cách tâm)`, mỗi bước nội suy tuyến tính
 * 5 toạ độ; mặt cắt cuối được thêm lần nữa với chỉ số `ST.length−2`.
 */
export function buildSpillPath(flow: BimFlowParams): SpillPath {
  const ST = flow.st;
  const P: Array<{ x1: number; y1: number; x2: number; y2: number; zBed: number; k: number }> = [];
  for (let k = 0; k < ST.length - 1; k++) {
    const a0 = ST[k] as readonly [number, number, number, number, number];
    const a1 = ST[k + 1] as readonly [number, number, number, number, number];
    const cx0 = (a0[0] + a0[2]) / 2;
    const cy0 = (a0[1] + a0[3]) / 2;
    const cx1 = (a1[0] + a1[2]) / 2;
    const cy1 = (a1[1] + a1[3]) / 2;
    const cnt = Math.max(1, Math.round(Math.hypot(cx1 - cx0, cy1 - cy0)));
    for (let j = 0; j < cnt; j++) {
      const u = j / cnt;
      P.push({
        x1: a0[0] + (a1[0] - a0[0]) * u,
        y1: a0[1] + (a1[1] - a0[1]) * u,
        x2: a0[2] + (a1[2] - a0[2]) * u,
        y2: a0[3] + (a1[3] - a0[3]) * u,
        zBed: a0[4] + (a1[4] - a0[4]) * u,
        k,
      });
    }
  }
  const last = ST[ST.length - 1] as readonly [number, number, number, number, number];
  P.push({ x1: last[0], y1: last[1], x2: last[2], y2: last[3], zBed: last[4], k: ST.length - 2 });
  const sections: SpillSection[] = P.map((p) => ({
    x1: p.x1,
    y1: p.y1,
    x2: p.x2,
    y2: p.y2,
    zBed: p.zBed,
    k: p.k,
    s: 0,
    w: Math.hypot(p.x2 - p.x1, p.y2 - p.y1),
  }));
  // s luỹ tiến theo tâm mặt cắt — đúng thứ tự cộng của bản gốc.
  let acc = 0;
  for (let i = 0; i < sections.length; i++) {
    const cur = sections[i] as SpillSection;
    if (i > 0) {
      const prev = sections[i - 1] as SpillSection;
      const c0 = [(prev.x1 + prev.x2) / 2, (prev.y1 + prev.y2) / 2] as const;
      const c1 = [(cur.x1 + cur.x2) / 2, (cur.y1 + cur.y2) / 2] as const;
      acc += Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
    }
    cur.s = acc;
  }
  const n = sections.length;
  const lp = sections[n - 1] as SpillSection;
  const pp = sections[n - 12] ?? (sections[n - 2] as SpillSection);
  const lc: readonly [number, number] = [(lp.x1 + lp.x2) / 2, (lp.y1 + lp.y2) / 2];
  const pc: readonly [number, number] = [(pp.x1 + pp.x2) / 2, (pp.y1 + pp.y2) / 2];
  const dl = Math.hypot(lc[0] - pc[0], lc[1] - pc[1]);
  const dir: readonly [number, number] = [(lc[0] - pc[0]) / dl, (lc[1] - pc[1]) / dl];
  const side: readonly [number, number] = [lp.x2 - lp.x1, lp.y2 - lp.y1];
  let s1a = 0;
  let s1b = 0;
  for (let j = 0; j < n; j++) {
    const sec = sections[j] as SpillSection;
    if (sec.k === 1 && !s1a) s1a = sec.s;
    if (sec.k === 2) {
      s1b = sec.s;
      break;
    }
  }
  return {
    sections,
    lip: { x: lc[0], y: lc[1], zBed: lp.zBed },
    dir,
    side,
    lipWidth: lp.w,
    s1a,
    s1b,
    ang: ((flow.mui_phun_goc || 13) * Math.PI) / 180,
    lipCenter: lc,
  };
}

/**
 * Dựng mặt nước dọc tràn tại mực nước hồ `wl` — nguyên văn `build(wl)` của bản gốc.
 * Trả `on=false` khi `H ≤ 0,005 m` (dưới ngưỡng tràn).
 */
export function buildSpillWater(path: SpillPath, flow: BimFlowParams, wlIn: number): SpillWater {
  const g = 9.81;
  const zn = flow.nguong || flow.z_nguong;
  const H = wlIn - zn;
  const dzg = flow.z_nguong - zn;
  const wl = wlIn + dzg;
  const sections = path.sections;
  const n = sections.length;
  const position = new Float32Array(n * 2 * 3);
  const zTop = new Float32Array(n);
  const uv = new Float32Array(n * 2 * 2);
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const base: SpillWater = {
    on: false,
    Q: 0,
    hc: 0,
    v0: 0,
    hj: 0,
    zTop,
    position,
    uv,
    index: new Uint32Array(idx),
    sections,
  };
  if (H <= 0.005) return base;
  const B = flow.B || 40;
  const q = (flow.m || 0.36) * Math.sqrt(2 * g) * Math.pow(H, 1.5);
  const Q = q * B;
  const hc = Math.cbrt((q * q) / g);
  for (let i = 0; i < n; i++) {
    const sec = sections[i] as SpillSection;
    const ql = Q / sec.w;
    let h: number;
    if (sec.k === 0) {
      h = H;
    } else if (sec.k === 1) {
      const u = (sec.s - path.s1a) / Math.max(1, path.s1b - path.s1a);
      h = H + (hc - H) * Math.min(1, Math.max(0, u));
    } else {
      const v = 0.88 * Math.sqrt(2 * g * Math.max(0.3, wl - sec.zBed));
      h = Math.max(0.12, Math.min(hc, ql / v));
    }
    const z = sec.zBed + h + 0.03;
    zTop[i] = z;
    position[i * 6] = sec.x1;
    position[i * 6 + 1] = sec.y1;
    position[i * 6 + 2] = z;
    position[i * 6 + 3] = sec.x2;
    position[i * 6 + 4] = sec.y2;
    position[i * 6 + 5] = z;
    uv[i * 4] = 0;
    uv[i * 4 + 1] = sec.s / 10;
    uv[i * 4 + 2] = sec.w / 10;
    uv[i * 4 + 3] = sec.s / 10;
  }
  const v0 = 0.88 * Math.sqrt(2 * g * Math.max(0.5, wl - path.lip.zBed));
  const hj = Math.max(0.12, Q / Math.hypot(path.side[0], path.side[1]) / v0);
  return { ...base, on: true, Q, hc, v0, hj };
}

/** Trạng thái hạt tia phun (pha 0..1 và 2 độ lệch ngang/đứng trong [−0,5; 0,5]). */
export interface JetParticles {
  /** Pha rơi 0..1 của từng hạt (được tăng dần theo thời gian). */
  t: Float32Array;
  /** Độ lệch ngang `−0,5..0,5`. */
  ox: Float32Array;
  /** Độ lệch đứng `−0,5..0,5`. */
  oy: Float32Array;
}

/** Tạo `n` hạt với bộ sinh ngẫu nhiên do nơi gọi cấp (engine thuần, không dùng Math.random). */
export function createJetParticles(n: number, rand: () => number): JetParticles {
  const t = new Float32Array(n);
  const ox = new Float32Array(n);
  const oy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    t[i] = rand();
    ox[i] = rand() - 0.5;
    oy[i] = rand() - 0.5;
  }
  return { t, ox, oy };
}

/**
 * Bước tiến hạt tia phun theo `dt` giây — nguyên văn `jetStep()`.
 * `T` là thời gian rơi tới cao độ ~23,5 m; vận tốc đầu `v0 · (cos, sin)(góc mũi phun)`.
 * Trả mảng vị trí `[x,y,z]` mỗi hạt (toạ độ cục bộ).
 */
export function stepJet(path: SpillPath, particles: JetParticles, water: SpillWater, dt: number): Float32Array {
  const g = 9.81;
  const v0 = water.v0;
  const vh = v0 * Math.cos(path.ang);
  const vz = v0 * Math.sin(path.ang);
  const T = (vz + Math.sqrt(vz * vz + 2 * g * Math.max(1, path.lip.zBed - 23.5))) / g;
  const n = particles.t.length;
  const out = new Float32Array(n * 3);
  const lc = path.lipCenter;
  const dir = path.dir;
  const side = path.side;
  for (let i = 0; i < n; i++) {
    let tt = (particles.t[i] as number) + (dt / T) * (0.9 + 0.2 * Math.abs(particles.ox[i] as number));
    if (tt > 1) tt -= 1;
    particles.t[i] = tt;
    const t = tt * T;
    const sp = 1 + t * 0.18;
    const o = (particles.ox[i] as number) * sp;
    const e = (particles.oy[i] as number) * water.hj * 1.6 * sp;
    out[i * 3] = lc[0] + dir[0] * vh * t + side[0] * o;
    out[i * 3 + 1] = lc[1] + dir[1] * vh * t + side[1] * o;
    out[i * 3 + 2] = path.lip.zBed + 0.15 + vz * t - (g * t * t) / 2 + e;
  }
  return out;
}
